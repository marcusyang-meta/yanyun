/* ===================================================
 * Data-layer access (Repository) for the signups entity.
 *
 * Business code must not hand-roll SQL against signups;
 * everything goes through this file. Rows keep the legacy
 * snake_case keys; writes return the D1 meta (changes /
 * last_row_id), same shape as the old .run() results.
 *
 * Red-line unit: the capacity guard's atomic INSERT ... SELECT
 * ... WHERE COUNT < max_slots, together with its last-seat healer
 * eligibility check, is one atomicity unit, encapsulated in
 * insertSignupWithCapacityGuard (shared by GraphQL joinGrouping
 * and the REST signup path).
 * =================================================== */
import { sql } from 'drizzle-orm';
import { createDb, schema } from '../../db/client.ts';
import { mintPublicId } from '../platform/id-mint.ts';

const { signups, events } = schema;
const col = (name: string) => sql.identifier(name);

export interface SignupRow {
  id: number;
  event_id: number;
  nickname: string;
  uid: string;
  role: string;
  weapon: string;
  contact: string;
  note: string;
  team_name: string | null;
  members: string | null;
  created_at: string;
  discord_id: string | null;
  /* Signer stamp (migration 0048): who created this seat row —
   * the member on a self signup, the proxy signer otherwise.
   * Null on rows predating the stamp (signer unknown). */
  created_by_discord_id: string | null;
  confirmed_at?: number | null;
  is_visitor: number;
}

interface RunMeta {
  changes: number;
  last_row_id: number;
}

function metaOf(r: unknown): RunMeta {
  const m = (r as { meta?: { changes?: number; last_row_id?: number } } | null)?.meta;
  return { changes: m?.changes ?? 0, last_row_id: m?.last_row_id ?? 0 };
}




export async function listSignupsByEvent(d1: D1Database, eventId: number): Promise<SignupRow[]> {
  const db = createDb(d1);
  const rows = await db.all<SignupRow>(
    sql`SELECT * FROM ${signups} WHERE ${col('event_id')} = ${eventId} ORDER BY ${col('id')} ASC`,
  );
  return rows || [];
}

export async function listSignupDetailRows(d1: D1Database, eventId: number): Promise<{
  id: number; nickname: string; role: string; weapon: string;
  team_name: string | null; members: string | null; note: string; created_at: string;
}[]> {
  const db = createDb(d1);
  const rows = await db.all<{
    id: number; nickname: string; role: string; weapon: string;
    team_name: string | null; members: string | null; note: string; created_at: string;
  }>(
    sql`SELECT ${col('id')}, ${col('nickname')}, ${col('role')}, ${col('weapon')}, ${col('team_name')}, ${col('members')}, ${col('note')}, ${col('created_at')} FROM ${signups} WHERE ${col('event_id')} = ${eventId} ORDER BY ${col('id')} ASC`,
  );
  return rows || [];
}

export async function listSignupSeats(d1: D1Database, eventId: number): Promise<{
  id: number; nickname: string; uid: string; role: string; weapon: string;
  discord_id: string | null; created_by_discord_id: string | null;
}[]> {
  const db = createDb(d1);
  const rows = await db.all<{
    id: number; nickname: string; uid: string; role: string; weapon: string;
    discord_id: string | null; created_by_discord_id: string | null;
  }>(
    sql`SELECT ${col('id')}, ${col('nickname')}, ${col('uid')}, ${col('role')}, ${col('weapon')}, ${col('discord_id')}, ${col('created_by_discord_id')} FROM ${signups} WHERE ${col('event_id')} = ${eventId} ORDER BY ${col('id')} ASC`,
  );
  return rows || [];
}

/* One seat by its uid within a car: the seat-modify mutations
 * (leaveGrouping / updateSeatWeapon) read the row first so the
 * seat-modify verdict can compare the viewer against the seat's
 * owner stamp (discord_id) and signer stamp
 * (created_by_discord_id) before anything is written. */
export async function getSignupByEventUid(
  d1: D1Database, eventId: number, uid: string,
): Promise<SignupRow | null> {
  const db = createDb(d1);
  const row = await db.get<SignupRow>(
    sql`SELECT * FROM ${signups} WHERE ${col('event_id')} = ${eventId} AND ${col('uid')} = ${uid} LIMIT 1`,
  );
  return row ?? null;
}

export async function listSignupSeatsBasic(d1: D1Database, eventId: number): Promise<{
  id: number; nickname: string; uid: string; role: string; weapon: string;
}[]> {
  const db = createDb(d1);
  const rows = await db.all<{
    id: number; nickname: string; uid: string; role: string; weapon: string;
  }>(
    sql`SELECT ${col('id')}, ${col('nickname')}, ${col('uid')}, ${col('role')}, ${col('weapon')} FROM ${signups} WHERE ${col('event_id')} = ${eventId} ORDER BY ${col('id')} ASC`,
  );
  return rows || [];
}

/* Edit-page roster read (nickname + identity stamp, unordered — matches the legacy query). */
export async function listSignupNamesStamps(d1: D1Database, eventId: number): Promise<{
  nickname: string; discord_id: string | null;
}[]> {
  const db = createDb(d1);
  const rows = await db.all<{ nickname: string; discord_id: string | null }>(
    sql`SELECT ${col('nickname')}, ${col('discord_id')} FROM ${signups} WHERE ${col('event_id')} = ${eventId}`,
  );
  return rows || [];
}

export async function listSignupSeatsForReminder(d1: D1Database, eventId: number): Promise<{
  nickname: string; discord_id: string | null; weapon: string;
}[]> {
  const db = createDb(d1);
  const rows = await db.all<{ nickname: string; discord_id: string | null; weapon: string }>(
    sql`SELECT ${col('nickname')}, ${col('discord_id')}, ${col('weapon')} FROM ${signups} WHERE ${col('event_id')} = ${eventId} ORDER BY ${col('id')} ASC`,
  );
  return rows || [];
}

export async function countSignupsByEvent(d1: D1Database, eventId: number): Promise<number> {
  const db = createDb(d1);
  const row = await db.get<{ c: number }>(
    sql`SELECT COUNT(*) AS c FROM ${signups} WHERE ${col('event_id')} = ${eventId}`,
  );
  return row ? Number(row.c) || 0 : 0;
}

/* Triple count for the full-car healer check (total seats /
 * healers / capacity cap), paired with the guard insert's
 * rollback decision (the same legacy query in graphql.js /
 * worker.js). */
export async function getSignupCapacityStats(
  d1: D1Database, eventId: number,
): Promise<{ c: number; h: number; m: number | null } | null> {
  const db = createDb(d1);
  const row = await db.get<{ c: number; h: number; m: number | null }>(
    sql`SELECT (SELECT COUNT(*) FROM ${signups} WHERE ${col('event_id')} = ${eventId}) AS c, (SELECT COUNT(*) FROM ${signups} WHERE ${col('event_id')} = ${eventId} AND ${col('role')} IN ('奶', '治疗')) AS h, (SELECT ${col('max_slots')} FROM ${events} WHERE ${col('id')} = ${eventId}) AS m`,
  );
  return row ?? null;
}

/* ---------- Red-line unit: atomic capacity and healer guard ----------
 * Capacity check and insert complete in a single statement
 * (SQLite runs one statement atomically, so concurrent signups
 * cannot oversell); an unfilled healer requirement blocks the
 * final seat before writing a row. UNIQUE conflicts (same uid signing
 * up twice) still propagate to the caller for copy mapping. */
export type GuardedSignupOutcome =
  | { outcome: 'inserted'; signupId: number }
  | { outcome: 'full' }
  | { outcome: 'alreadySeated' }
  | { outcome: 'needsHealer' };

export async function insertSignupWithCapacityGuard(
  d1: D1Database, row: Record<string, unknown>,
  answers: { fieldId: number; value: string }[] = [],
  auto?: { recurrenceId: number; userId: number; enabled: boolean; tenant: number },
): Promise<GuardedSignupOutcome> {
  const db = createDb(d1);
  // The signup ID (type code 12) is minted before the guarded insert
  // and written as the explicit primary key; a rejected insert (full
  // car) simply burns the sequence.
  const signupId = await mintPublicId(d1, 'signup');
  const cols = ['id', ...checkedColumns(row)];
  const values: Record<string, unknown> = { id: signupId, ...row };
  const eventId = row.event_id;
  // The last seat must have a healer at the instant of insertion.
  // Guard related writes by the freshly minted ID, never by nickname.
  const healerGuard = row.role === '奶' || row.role === '治疗' ? sql`` : sql`
    AND ((SELECT COUNT(*) FROM ${signups} WHERE event_id = ${eventId}) + 1
          < (SELECT max_slots FROM ${events} WHERE id = ${eventId})
         OR EXISTS (SELECT 1 FROM ${signups} WHERE event_id = ${eventId} AND role IN ('奶','治疗')))`;
  const insert = db.run(sql`INSERT INTO ${signups} (${sql.join(cols.map((c) => col(c)), sql`, `)})
    SELECT ${sql.join(cols.map((c) => sql`${values[c]}`), sql`, `)}
    WHERE (SELECT COUNT(*) FROM ${signups} WHERE ${col('event_id')} = ${eventId})
        < (SELECT ${col('max_slots')} FROM ${events} WHERE ${col('id')} = ${eventId} AND ${col('status')} = 'open')
    ${healerGuard}
    ${row.discord_id ? sql`AND NOT EXISTS (
      SELECT 1 FROM ${signups} WHERE event_id = ${eventId} AND discord_id = ${row.discord_id}
    )` : sql``}`);
  const landed = sql`EXISTS (SELECT 1 FROM ${signups} WHERE id = ${signupId})`;
  const dependent = answers.map(a => db.run(sql`
    INSERT INTO ${schema.signupAnswers} (event_id, signup_uid, field_id, value)
    SELECT ${eventId}, ${row.uid}, ${a.fieldId}, ${a.value} WHERE ${landed}`));
  if (auto) {
    const table = schema.groupingRecurrenceAutoSignups;
    if (auto.enabled) {
      const id = await mintPublicId(d1, 'groupingRecurrenceAutoSignup');
      const now = Math.floor(Date.now() / 1000);
      dependent.push(db.run(sql`INSERT INTO ${table}
        (id, tenant, recurrence_id, user_id, discord_id, nickname, weapon, role, created_at, updated_at)
        SELECT ${id}, ${auto.tenant}, ${auto.recurrenceId}, ${auto.userId}, ${row.discord_id},
          ${row.nickname}, ${row.weapon}, ${row.role}, ${now}, ${now}
        WHERE ${landed}
        ON CONFLICT(recurrence_id, user_id) DO UPDATE SET discord_id=excluded.discord_id,
          nickname=excluded.nickname, weapon=excluded.weapon, role=excluded.role, updated_at=excluded.updated_at`));
    } else {
      dependent.push(db.run(sql`DELETE FROM ${table} WHERE recurrence_id=${auto.recurrenceId}
        AND user_id=${auto.userId} AND ${landed}`));
    }
  }
  // Drizzle's D1 batch adapter expects a .stmt on each prepared query.
  // SQLiteRaw has no .stmt. Bind its compiled SQL to the request's D1
  // session so the whole batch commits (or rolls back) together.
  const result = dependent.length ? (await d1.batch([insert, ...dependent].map(statement => {
    const query = statement.getQuery();
    return d1.prepare(query.sql).bind(...query.params);
  })))[0] : await insert;
  if (!metaOf(result).changes) {
    if (row.discord_id && await findSeatByEventAndDiscord(d1, Number(eventId), String(row.discord_id))) {
      return { outcome: 'alreadySeated' };
    }
    const stats = await getSignupCapacityStats(d1, Number(eventId));
    if (stats?.m && stats.c === stats.m - 1 && stats.h === 0) return { outcome: 'needsHealer' };
    return { outcome: 'full' };
  }
  return { outcome: 'inserted', signupId };
}

/* ---------- Red-line unit: member-count aggregate ----------
 * Guild member count = the number of distinct nicknames that have
 * appeared across all of the guild's groupings (the same legacy
 * query behind GuildShell memberCount and the HubPageShell guild
 * cards). */
export async function countDistinctNicknamesByTenant(
  d1: D1Database, tenant: number,
): Promise<number> {
  const db = createDb(d1);
  const row = await db.get<{ c: number }>(
    sql`SELECT COUNT(DISTINCT s.nickname) AS c FROM ${signups} s JOIN ${events} e ON s.event_id = e.id WHERE e.tenant = ${tenant}`,
  );
  return row ? Number(row.c) || 0 : 0;
}

/* ---------- Red-line unit: mention-resolution seat stamping ----------
 * Legacy seats (taken before the identity gating) have no
 * discord_id stamp: when the portal's backfill registration hits
 * a unique nickname match it stamps seat by seat, so reminder @
 * resolution can reach the person. The to-stamp seat list (a JOIN
 * across events) and the stamping UPDATE form one unit. */
export async function listUnstampedSeatsByTenant(
  d1: D1Database, tenant: number,
): Promise<{ id: number; nickname: string }[]> {
  const db = createDb(d1);
  return db.all<{ id: number; nickname: string }>(
    sql`SELECT s.id, s.nickname FROM ${signups} s JOIN ${events} e ON e.id = s.event_id WHERE e.tenant = ${tenant} AND (s.discord_id IS NULL OR s.discord_id = '')`,
  );
}

export async function stampSignupDiscordId(
  d1: D1Database, signupId: number, discordId: string,
): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(sql`UPDATE ${signups} SET ${col('discord_id')} = ${discordId} WHERE ${col('id')} = ${signupId}`);
  return metaOf(r);
}

export async function getSignupTenant(d1: D1Database, signupId: number, tenant: number): Promise<{ id: number; event_id: number } | null> {
  const db = createDb(d1);
  const row = await db.get<{ id: number; event_id: number }>(
    sql`SELECT s.id, s.event_id FROM ${signups} s JOIN ${events} e ON s.event_id = e.id WHERE s.id = ${signupId} AND e.tenant = ${tenant}`,
  );
  return row ?? null;
}


const SIGNUP_COLUMNS = new Set([
  'event_id', 'nickname', 'uid', 'role', 'weapon', 'contact', 'note',
  'team_name', 'members', 'discord_id', 'created_by_discord_id', 'is_visitor',
]);

function checkedColumns(row: Record<string, unknown>): string[] {
  const cols = Object.keys(row);
  for (const c of cols) {
    if (!SIGNUP_COLUMNS.has(c)) throw new Error(`signups repository: unknown column ${c}`);
  }
  if (!cols.length) throw new Error('signups repository: empty row');
  return cols;
}

/* Plain insert (non-guard paths: initial seating, proxy signups).
 * Mints the signup ID (type code 12); the meta's last_row_id is the
 * minted ID. */
export async function insertSignup(d1: D1Database, row: Record<string, unknown>): Promise<RunMeta> {
  const db = createDb(d1);
  const id = await mintPublicId(d1, 'signup');
  const full = { id, ...row };
  const cols = ['id', ...checkedColumns(row)];
  const r = await db.run(sql`INSERT INTO ${signups} (${sql.join(cols.map((c) => col(c)), sql`, `)})
    VALUES (${sql.join(cols.map((c) => sql`${full[c as keyof typeof full]}`), sql`,`)})`);
  const meta = metaOf(r);
  return { changes: meta.changes, last_row_id: id };
}

/* Batch seating: one D1 batch inside the repository (restores
 * the group atomicity lost when run statement-by-statement: any
 * failure rolls back the whole batch — no half-seated rows). */
export async function insertSignups(d1: D1Database, rows: Record<string, unknown>[]): Promise<void> {
  if (!rows.length) return;
  // One minted ID (type code 12) per row, minted before the batch;
  // the batch itself stays atomic as before. The column check runs
  // on the caller's row (without the minted id), as in insertSignup.
  const withIds: Array<{ id: number; row: Record<string, unknown> }> = [];
  for (const row of rows) {
    withIds.push({ id: await mintPublicId(d1, 'signup'), row });
  }
  const stmts = withIds.map(({ id, row }) => {
    const cols = ['id', ...checkedColumns(row)];
    const full: Record<string, unknown> = { id, ...row };
    return d1
      .prepare(`INSERT INTO signups (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
      .bind(...cols.map((c) => full[c]));
  });
  await d1.batch(stmts);
}

export async function deleteSignupById(d1: D1Database, id: number): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(sql`DELETE FROM ${signups} WHERE ${col('id')} = ${id}`);
  return metaOf(r);
}

export async function deleteSignupByIdAndEvent(d1: D1Database, id: number, eventId: number): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(sql`DELETE FROM ${signups} WHERE ${col('id')} = ${id} AND ${col('event_id')} = ${eventId}`);
  return metaOf(r);
}

/* Merge migration: a seat row changes cars in place. The row id and
 * uid survive the move, so everything keyed by the seat
 * (custom-field answers re-homed alongside) follows; the row's place in the surviving car is its
 * signup order, the same id ordering every seat read uses. */
export async function moveSignupToEvent(
  d1: D1Database, signupId: number, fromEventId: number, toEventId: number,
): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(
    sql`UPDATE ${signups} SET ${col('event_id')} = ${toEventId} WHERE ${col('id')} = ${signupId} AND ${col('event_id')} = ${fromEventId}`,
  );
  return metaOf(r);
}

export async function deleteSignupByEventNickUid(
  d1: D1Database, eventId: number, nickname: string, uid: string,
): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(
    sql`DELETE FROM ${signups} WHERE ${col('event_id')} = ${eventId} AND ${col('nickname')} = ${nickname} AND ${col('uid')} = ${uid}`,
  );
  return metaOf(r);
}

export async function deleteSignupByEventUid(d1: D1Database, eventId: number, uid: string): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(
    sql`DELETE FROM ${signups} WHERE ${col('event_id')} = ${eventId} AND ${col('uid')} = ${uid}`,
  );
  return metaOf(r);
}

export async function deleteSignupsByEvent(d1: D1Database, eventId: number): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(sql`DELETE FROM ${signups} WHERE ${col('event_id')} = ${eventId}`);
  return metaOf(r);
}

/* Change school (the school->role conversion happens in the caller; this writes only the two columns). */
export async function updateSignupWeaponRoleById(
  d1: D1Database, id: number, eventId: number, weapon: string, role: string,
): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(
    sql`UPDATE ${signups} SET ${col('weapon')} = ${weapon}, ${col('role')} = ${role} WHERE ${col('id')} = ${id} AND ${col('event_id')} = ${eventId}`,
  );
  return metaOf(r);
}

export async function updateSignupWeaponRoleByUid(
  d1: D1Database, eventId: number, uid: string, weapon: string, role: string,
): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(
    sql`UPDATE ${signups} SET ${col('weapon')} = ${weapon}, ${col('role')} = ${role} WHERE ${col('event_id')} = ${eventId} AND ${col('uid')} = ${uid}`,
  );
  return metaOf(r);
}

/* ---------- newcomer checklist facts (F24 derivation) ----------
 * One guild's seat facts for one member: every seat stamped with
 * their discord_id in this guild's groupings, with the weapon
 * （流派） they declared on it and the grouping's status. The F24
 * checklist derives its profile / first-run items from this read
 * and nothing else — no checklist state is stored anywhere. */
export interface UserSeatFactRow {
  weapon: string;
  event_status: string;
}

export async function listUserSeatFactsInGuild(
  d1: D1Database, tenant: number, discordId: string,
): Promise<UserSeatFactRow[]> {
  const db = createDb(d1);
  const rows = await db.all<UserSeatFactRow>(
    sql`SELECT ${signups.weapon} AS weapon, ${events.status} AS event_status
        FROM ${signups} JOIN ${events} ON ${events.id} = ${signups.eventId}
        WHERE ${events.tenant} = ${tenant} AND ${signups.discordId} = ${discordId}`,
  );
  return rows || [];
}

/* Viewer's most recent sect for one-click signup, resolved
 * from signup history (marcus ruling 2026-12-27: use the sect
 * from previous signups, no settings). Null when the viewer
 * has never held a stamped seat with a sect. */
export async function getLastUsedWeapon(
  d1: D1Database, _tenant: number, discordId: string,
): Promise<string | null> {
  const db = createDb(d1);
  const rows = await db.all<{ weapon: string }>(
    sql`SELECT ${signups.weapon} AS weapon
        FROM ${signups} JOIN ${events} ON ${events.id} = ${signups.eventId}
        WHERE ${signups.discordId} = ${discordId} AND ${signups.weapon} != ''
        ORDER BY ${signups.id} DESC
        LIMIT 1`,
  );
  const w = rows && rows[0] ? String(rows[0].weapon || '').trim() : '';
  return w || null;
}

/* Roster activity for the proxy-signup picker: per-member signup
 * count in this guild, most recent seat id, and the sect on that
 * most recent seat. The picker sorts recent/frequent members
 * first and prefills their usual sect. */
export interface RosterActivityRow {
  discord_id: string;
  signup_count: number;
  last_signup_id: number;
  last_weapon: string;
}

export async function listRosterActivity(
  d1: D1Database, tenant: number,
): Promise<RosterActivityRow[]> {
  const db = createDb(d1);
  const rows = await db.all<RosterActivityRow>(
    sql`SELECT ${signups.discordId} AS discord_id,
               COUNT(*) AS signup_count,
               MAX(${signups.id}) AS last_signup_id,
               (SELECT s2.weapon FROM ${signups} s2
                 JOIN ${events} e2 ON e2.id = s2.event_id
                 WHERE e2.tenant = ${tenant}
                   AND s2.discord_id = ${signups.discordId}
                   AND s2.weapon != ''
                 ORDER BY s2.id DESC LIMIT 1) AS last_weapon
        FROM ${signups} JOIN ${events} ON ${events.id} = ${signups.eventId}
        WHERE ${events.tenant} = ${tenant} AND ${signups.discordId} IS NOT NULL AND ${signups.discordId} != ''
        GROUP BY ${signups.discordId}`,
  );
  return rows || [];
}

/* ---------- account deletion / export (seat-stamp keyed) ---------- */

export interface UserSeatRow {
  id: number;
  event_id: number;
  tenant: number;
  event_title: string;
  event_starts_at: string | null;
  nickname: string;
  uid: string;
  role: string;
  weapon: string;
  note: string;
  created_at: string;
}

/** All seats stamped with this user's discord_id (export's seats). */
export async function listSignupsByDiscordId(d1: D1Database, discordId: string): Promise<UserSeatRow[]> {
  const db = createDb(d1);
  const rows = await db.all<UserSeatRow>(
    sql`SELECT ${signups.id} AS id, ${signups.eventId} AS event_id, ${events.tenant} AS tenant,
               ${events.title} AS event_title, ${events.startsAt} AS event_starts_at,
               ${signups.nickname} AS nickname, ${signups.uid} AS uid, ${signups.role} AS role,
               ${signups.weapon} AS weapon, ${signups.note} AS note, ${signups.createdAt} AS created_at
        FROM ${signups} JOIN ${events} ON ${events.id} = ${signups.eventId}
        WHERE ${signups.discordId} = ${discordId} ORDER BY ${signups.id} ASC`,
  );
  return rows || [];
}

export interface CalendarSeatRow {
  event_id: number;
  tenant: number;
  event_title: string;
  event_status: string;
  starts_at_utc: number | null;
}

/** Seats stamped with this user's discord_id, joined with the car
 * fields the personal calendar feed prints (title / start / status
 * / guild). Status and end-time filtering live in the caller (the
 * feed's "not yet ended" rule: start + the assumed 2h duration is
 * still ahead); this repo only reads. */
export async function listCalendarSeatsByDiscordId(d1: D1Database, discordId: string): Promise<CalendarSeatRow[]> {
  const db = createDb(d1);
  const rows = await db.all<CalendarSeatRow>(
    sql`SELECT ${events.id} AS event_id, ${events.tenant} AS tenant,
               ${events.title} AS event_title, ${events.status} AS event_status,
               ${events.startsAtUtc} AS starts_at_utc
        FROM ${signups} JOIN ${events} ON ${events.id} = ${signups.eventId}
        WHERE ${signups.discordId} = ${discordId} ORDER BY ${events.startsAtUtc} ASC`,
  );
  return rows || [];
}

export interface BookedCarRow {
  event_id: number;
  event_title: string;
  event_status: string;
  starts_at: string | null;
  starts_at_utc: number | null;
}

/** Every seat stamped with this user's discord_id, joined with the
 * car fields the weekly-duplicate signup check reads (title / status
 * / start). Which cars count (the target car itself, drafts, the
 * target's week window) is the caller's filter, mirroring
 * listCalendarSeatsByDiscordId; this repo only reads. Disbanded cars
 * have no rows at all (the disband cascade deletes them), so they can
 * never appear here. */
export async function listBookedCarsByDiscordId(d1: D1Database, discordId: string): Promise<BookedCarRow[]> {
  const db = createDb(d1);
  const rows = await db.all<BookedCarRow>(
    sql`SELECT ${events.id} AS event_id, ${events.title} AS event_title,
               ${events.status} AS event_status, ${events.startsAt} AS starts_at,
               ${events.startsAtUtc} AS starts_at_utc
        FROM ${signups} JOIN ${events} ON ${events.id} = ${signups.eventId}
        WHERE ${signups.discordId} = ${discordId} ORDER BY ${events.id} ASC`,
  );
  return rows || [];
}

/** Deletion Q2: seats are anonymized in place, never removed — the
 * car's roster history stays intact, only the identity link is cut:
 * nickname becomes the tombstone text, the discord stamp is nulled,
 * the seat's contact (the holder's own personal contact string) is
 * cleared, and uid becomes a per-seat tombstone ('__deleted__' + seat
 * id) so the (event_id, uid) unique index can never collide when a
 * user held several seats in one car. The signer stamp is cut the
 * same way: seats this user proxy-signed for others keep their
 * owner, but created_by_discord_id no longer names the deleted
 * account (the seat falls back to leader / owner modification). */
export async function anonymizeSignupsByDiscordId(
  d1: D1Database, discordId: string, tombstoneName: string,
): Promise<number> {
  const db = createDb(d1);
  const r = await db.run(
    sql`UPDATE ${signups}
        SET ${col('nickname')} = ${tombstoneName}, ${col('discord_id')} = NULL,
            ${col('created_by_discord_id')} = NULL,
            ${col('uid')} = '__deleted__' || ${col('id')}, ${col('contact')} = ''
        WHERE ${col('discord_id')} = ${discordId}`,
  );
  await db.run(
    sql`UPDATE ${signups}
        SET ${col('created_by_discord_id')} = NULL
        WHERE ${col('created_by_discord_id')} = ${discordId}`,
  );
  return metaOf(r).changes;
}

/* ---------- visitor seats (P20) ---------- */

/** Visitor seats already taken in one grouping (the quota count). */
export async function countVisitorSeatsByEvent(d1: D1Database, eventId: number): Promise<number> {
  const db = createDb(d1);
  const row = await db.get<{ c: number }>(
    sql`SELECT COUNT(*) AS c FROM ${signups} WHERE ${col('event_id')} = ${eventId} AND ${col('is_visitor')} = 1`,
  );
  return row ? Number(row.c) || 0 : 0;
}

/** This user's seat in one grouping, if one exists (duplicate-seat guard
 * for the visitor path and the fill-market seating action). */
export async function findSeatByEventAndDiscord(
  d1: D1Database, eventId: number, discordId: string,
): Promise<SignupRow | null> {
  const db = createDb(d1);
  const row = await db.get<SignupRow>(
    sql`SELECT * FROM ${signups} WHERE ${col('event_id')} = ${eventId} AND ${col('discord_id')} = ${discordId} LIMIT 1`,
  );
  return row ?? null;
}

/* Batch read for the per-request seats loader: full seat rows for a
 * set of groupings in one statement, id order within each grouping
 * (the loader groups by event_id; full rows are a superset of the
 * seats/basic column subsets the list surfaces read). */
export async function listSignupsByEventIds(d1: D1Database, eventIds: number[]): Promise<SignupRow[]> {
  if (!eventIds.length) return [];
  const db = createDb(d1);
  const idList = sql.join(eventIds.map((id) => sql`${id}`), sql`, `);
  const rows = await db.all<SignupRow>(
    sql`SELECT * FROM ${signups} WHERE ${col('event_id')} IN (${idList}) ORDER BY ${col('id')} ASC`,
  );
  return rows || [];
}

export async function setMyAttendance(d1: D1Database, eventId: number, uid: string, discordId: string, confirmed: boolean) {
  if (!discordId || !uid) return false;
  const result = await createDb(d1).run(sql`UPDATE ${signups}
    SET confirmed_at = ${confirmed ? Math.floor(Date.now() / 1000) : null}
    WHERE event_id = ${eventId} AND uid = ${uid} AND discord_id = ${discordId}
      AND EXISTS (SELECT 1 FROM ${events} WHERE id = ${eventId} AND status = 'open')`);
  return metaOf(result).changes === 1;
}
