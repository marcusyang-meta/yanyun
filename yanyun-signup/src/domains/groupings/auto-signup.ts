/* ===================================================
 * Auto-signup opt-ins for weekly recurring groupings
 * (migration 0047): the repository plus the auto-seating service
 * run when a series materializes its next instance.
 *
 * A member opts in at signup time (join flow toggle) or from the
 * car detail toggle; the opt-in is per (series, user) and
 * snapshots the seat identity of the signup it was made from
 * (nickname / weapon / role + the true Discord ID stamped onto
 * seats for reminder mentions). Opting out deletes the row;
 * leaving one instance's seat does not touch it.
 *
 * Auto-seating rules, applied in opt-in order (created_at, then
 * id — first opted in, first seated):
 *  - Already seated in the new instance: skipped, no duplicate.
 *  - Already seated in another car in the new instance's week
 *    (the Monday 05:00 Beijing week frame): skipped for this
 *    instance — auto-signup never silently double-books, and the
 *    opt-in is kept for later weeks.
 *  - Capacity: seats go through the same atomic capacity guard as
 *    a manual signup, including the full-car healer rollback.
 *    Overflow members are not seated (there is no waitlist) and
 *    keep their opt-in for later weeks.
 *  - Custom-form answers are not carried over: an auto-seated
 *    member fills the new instance's form manually if it has one.
 * A stopped series materializes nothing, so its opt-ins are inert
 * until the member deletes them from a series car's detail page.
 * =================================================== */
import { sql } from 'drizzle-orm';
import { createDb, schema } from '../../db/client.ts';
import { mintPublicId } from '../platform/id-mint.ts';
import {
  findSeatByEventAndDiscord,
  insertSignupWithCapacityGuard,
} from './signups.ts';
import { findWeekDuplicateCar } from './week-duplicate.ts';

const { groupingRecurrenceAutoSignups } = schema;

/* Seat uid, same shape as the join path's (graphql-base newUid);
 * generated locally because importing the GraphQL base here would
 * close an import cycle through the domain barrels. */
const newSeatUid = () => 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const col = (name: string) => sql.identifier(name);

export interface AutoSignupRow {
  id: number;
  tenant: number;
  recurrence_id: number;
  user_id: number;
  discord_id: string;
  nickname: string;
  weapon: string;
  role: string;
  created_at: number;
  updated_at: number;
}

/* True when a D1 error is the opt-in table not existing yet. PR
 * previews share the production database before migration 0047 is
 * applied (migrations run post-merge, before deploy), so read
 * paths and materialization tolerate the missing table instead of
 * failing surfaces that predate the feature. */
export function isMissingAutoSignupTable(e: unknown): boolean {
  return String((e as { message?: unknown } | null)?.message || e)
    .includes('no such table: grouping_recurrence_auto_signups');
}

/* ---------------- repository ---------------- */

export async function getAutoSignupOptIn(
  d1: D1Database, recurrenceId: number, userId: number,
): Promise<AutoSignupRow | null> {
  const db = createDb(d1);
  const row = await db.get<AutoSignupRow>(
    sql`SELECT * FROM ${groupingRecurrenceAutoSignups}
        WHERE ${col('recurrence_id')} = ${recurrenceId} AND ${col('user_id')} = ${userId}`,
  );
  return row ?? null;
}

/** Opt-ins for one series in seating order: first opted in first. */
export async function listAutoSignupOptIns(
  d1: D1Database, recurrenceId: number,
): Promise<AutoSignupRow[]> {
  const db = createDb(d1);
  const rows = await db.all<AutoSignupRow>(
    sql`SELECT * FROM ${groupingRecurrenceAutoSignups}
        WHERE ${col('recurrence_id')} = ${recurrenceId}
        ORDER BY ${col('created_at')} ASC, ${col('id')} ASC`,
  );
  return rows || [];
}

/** Create or refresh one opt-in. Re-opting-in (or re-joining with
 * the toggle on) refreshes the seat-identity snapshot but keeps
 * the original created_at, so the member's place in the seating
 * order never moves. */
export async function upsertAutoSignupOptIn(
  d1: D1Database,
  row: {
    tenant: number; recurrenceId: number; userId: number;
    discordId: string; nickname: string; weapon: string; role: string;
    nowSec: number;
  },
): Promise<void> {
  const db = createDb(d1);
  const existing = await getAutoSignupOptIn(d1, row.recurrenceId, row.userId);
  if (existing) {
    await db.run(
      sql`UPDATE ${groupingRecurrenceAutoSignups}
          SET ${col('tenant')} = ${row.tenant}, ${col('discord_id')} = ${row.discordId},
              ${col('nickname')} = ${row.nickname}, ${col('weapon')} = ${row.weapon},
              ${col('role')} = ${row.role}, ${col('updated_at')} = ${row.nowSec}
          WHERE ${col('id')} = ${existing.id}`,
    );
    return;
  }
  // The opt-in ID (type code 19) is minted in the data layer.
  const id = await mintPublicId(d1, 'groupingRecurrenceAutoSignup');
  try {
    await db.run(
      sql`INSERT INTO ${groupingRecurrenceAutoSignups}
            (${col('id')}, ${col('tenant')}, ${col('recurrence_id')}, ${col('user_id')},
             ${col('discord_id')}, ${col('nickname')}, ${col('weapon')}, ${col('role')},
             ${col('created_at')}, ${col('updated_at')})
          VALUES (${id}, ${row.tenant}, ${row.recurrenceId}, ${row.userId},
                  ${row.discordId}, ${row.nickname}, ${row.weapon}, ${row.role},
                  ${row.nowSec}, ${row.nowSec})`,
    );
  } catch (e) {
    // A concurrent opt-in for the same (series, user) won the
    // unique index; refresh its snapshot instead of failing.
    if (!String((e as { message?: unknown }).message).includes('UNIQUE')) throw e;
    await upsertAutoSignupOptIn(d1, row);
  }
}

/** Opt out: the row is deleted; later instances seat nobody. */
export async function deleteAutoSignupOptIn(
  d1: D1Database, recurrenceId: number, userId: number,
): Promise<void> {
  const db = createDb(d1);
  await db.run(
    sql`DELETE FROM ${groupingRecurrenceAutoSignups}
        WHERE ${col('recurrence_id')} = ${recurrenceId} AND ${col('user_id')} = ${userId}`,
  );
}

/* ---------------- auto-seating service ---------------- */

export type AutoSeatOutcome =
  | 'seated' | 'alreadySeated' | 'weekDuplicate' | 'full' | 'needsHealer' | 'conflict' | 'error';

export interface AutoSeatResult {
  seatedCount: number;
  skippedCount: number;
  outcomes: { userId: number; discordId: string; outcome: AutoSeatOutcome }[];
}

/** Seat every opted-in member into a freshly materialized
 * instance, in opt-in order, under the rules in the header. One
 * member's failure never blocks the rest. A missing opt-in table
 * (preview before migration 0047) seats nobody. */
export async function autoSeatOptIns(
  d1: D1Database,
  input: { recurrenceId: number; eventId: number; startsAtUtc: number },
): Promise<AutoSeatResult> {
  const result: AutoSeatResult = { seatedCount: 0, skippedCount: 0, outcomes: [] };
  let optIns: AutoSignupRow[];
  try {
    optIns = await listAutoSignupOptIns(d1, input.recurrenceId);
  } catch (e) {
    if (isMissingAutoSignupTable(e)) return result;
    throw e;
  }
  for (const optIn of optIns) {
    const record = (outcome: AutoSeatOutcome) => {
      result.outcomes.push({ userId: optIn.user_id, discordId: optIn.discord_id, outcome });
      if (outcome === 'seated') result.seatedCount += 1;
      else result.skippedCount += 1;
    };
    try {
      const seated = await findSeatByEventAndDiscord(d1, input.eventId, optIn.discord_id);
      if (seated) { record('alreadySeated'); continue; }
      const dup = await findWeekDuplicateCar(
        d1, optIn.discord_id, input.eventId, input.startsAtUtc,
      );
      if (dup) { record('weekDuplicate'); continue; }
      const r = await insertSignupWithCapacityGuard(d1, {
        event_id: input.eventId,
        nickname: optIn.nickname,
        uid: newSeatUid(),
        role: optIn.role,
        weapon: optIn.weapon,
        discord_id: optIn.discord_id,
        // Auto-seating is the member's own opt-in acting: signer
        // = owner, the self lane of the seat-modify verdict.
        created_by_discord_id: optIn.discord_id,
      });
      record(r.outcome === 'inserted' ? 'seated' : r.outcome);
    } catch (e) {
      if (String((e as { message?: unknown }).message).includes('UNIQUE')) {
        record('conflict');
      } else {
        console.error('[auto-signup] auto-seat failed for one opt-in', e);
        record('error');
      }
    }
  }
  return result;
}
