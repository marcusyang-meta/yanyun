/* ===================================================
 * Weekly recurring groupings ("every week at the same time",
 * migration 0044): the rule repository plus the materialization
 * service — run for a single rule inside the request when one of
 * its instances is completed or disbanded, so the next instance
 * appears at once. There is no scheduled sweep (marcus ruling:
 * no daily cron for this); instead the read paths carry the
 * backstop — a guild list read materializes every overdue
 * series in that guild and a series car's detail read
 * materializes its own series, so an instance nobody completed
 * or disbanded (the car simply ran, or was missed entirely)
 * cannot silently stall the series past the next time anyone
 * looks at the guild.
 *
 * A rule is a configuration snapshot of the car its leader created
 * with the weekly switch on (the clone-copy set: title / type /
 * dungeon / capacity / ally-sharing + the F7 custom-field
 * definitions), the weekday and home timezone of the first
 * instance, and a chain pointer (last_starts_at_utc). Instances are
 * ordinary events rows linked back by events.recurrence_id and
 * start with empty seats — except members who opted into
 * auto-signup for the series (migration 0047, auto-signup.ts),
 * who are seated into the new instance under the capacity guard
 * and the same-week duplicate rule.
 *
 * Materialization is rolling one-ahead: a run guarantees exactly
 * one future instance exists per active rule. The next start is
 * the previous start + 7 days at the same wall-clock reading in
 * the rule's timezone (DST seams shift the UTC instant, never the
 * local reading). Weeks whose instance was disbanded (the row is
 * deleted) or sat untouched past its start are skipped, never
 * backfilled into the past. Idempotency is stated in the schema
 * (unique (recurrence_id, starts_at_utc)) and re-checked here
 * before inserting, so a repeated run is a no-op.
 * =================================================== */
import { sql } from 'drizzle-orm';
import { createDb, schema } from '../../db/client.ts';
import { mintPublicId } from '../platform/id-mint.ts';
import { recordGuildAudit } from '../guilds/guild-audit.ts';
import { getUserIdentityById } from '../identity/users.ts';
import { CAR_HOME_TZ_FALLBACK, isValidIanaTz } from './car-tz.ts';
import { zonedParts, zonedToUtc } from './clone.ts';
import {
  GROUPING_DEFAULT_CREATED_BY,
  insertEvent,
  listEventsByRecurrence,
  updateEventFields,
} from './events.ts';
import { replaceCustomFields, type CustomFieldDef } from './customfields.ts';
import { autoSeatOptIns, type AutoSeatOutcome } from './auto-signup.ts';
import { notifyAutoSignupSkips } from './recurrence-notify.ts';

const { groupingRecurrences, events } = schema;
const col = (name: string) => sql.identifier(name);

export interface RecurrenceRuleRow {
  id: number;
  tenant: number;
  source_event_id: number;
  title: string;
  type: string;
  dungeon: string;
  max_slots: number;
  ally_visible: number;
  visitor_slots: number;
  custom_fields_json: string;
  weekday: number;
  tz: string | null;
  last_starts_at_utc: number;
  status: string;
  creator_user_id: number;
  created_at: number;
  updated_at: number;
}

/* ---------------- repository ---------------- */

export async function insertRecurrenceRule(
  d1: D1Database,
  row: {
    tenant: number; sourceEventId: number; title: string; type: string;
    dungeon: string; maxSlots: number; allyVisible: number; visitorSlots: number;
    customFieldsJson: string; weekday: number; tz: string | null;
    lastStartsAtUtc: number; creatorUserId: number; nowSec: number;
  },
): Promise<number> {
  const db = createDb(d1);
  // The recurrence rule ID (type code 18) is minted in the data layer.
  const id = await mintPublicId(d1, 'groupingRecurrence');
  await db.run(
    sql`INSERT INTO ${groupingRecurrences} (${col('id')}, ${col('tenant')}, ${col('source_event_id')}, ${col('title')}, ${col('type')}, ${col('dungeon')}, ${col('max_slots')}, ${col('ally_visible')}, ${col('visitor_slots')}, ${col('custom_fields_json')}, ${col('weekday')}, ${col('tz')}, ${col('last_starts_at_utc')}, ${col('status')}, ${col('creator_user_id')}, ${col('created_at')}, ${col('updated_at')})
        VALUES (${id}, ${row.tenant}, ${row.sourceEventId}, ${row.title}, ${row.type}, ${row.dungeon}, ${row.maxSlots}, ${row.allyVisible}, ${row.visitorSlots}, ${row.customFieldsJson}, ${row.weekday}, ${row.tz}, ${row.lastStartsAtUtc}, ${'active'}, ${row.creatorUserId}, ${row.nowSec}, ${row.nowSec})`,
  );
  return id;
}

export async function getRecurrenceRule(d1: D1Database, id: number): Promise<RecurrenceRuleRow | null> {
  const db = createDb(d1);
  const row = await db.get<RecurrenceRuleRow>(sql`SELECT * FROM ${groupingRecurrences} WHERE ${col('id')} = ${id}`);
  return row ?? null;
}

export async function setRecurrenceRuleStatus(
  d1: D1Database, id: number, status: 'active' | 'stopped', atSec: number,
): Promise<void> {
  const db = createDb(d1);
  await db.run(sql`UPDATE ${groupingRecurrences} SET ${col('status')} = ${status}, ${col('updated_at')} = ${atSec} WHERE ${col('id')} = ${id}`);
}

/** Active rules in one guild with no future instance — the
 * overdue set the list-read backstop materializes. Judged on
 * the instances themselves, not the chain pointer: a future
 * instance that was disbanded while its lifecycle trigger
 * failed leaves the pointer in the future with nothing on the
 * calendar, and only the instance check sees that stall. The
 * (tenant, status) index narrows to the guild's live rules and
 * the unique (recurrence_id, starts_at_utc) index answers the
 * existence probe per rule. Oldest chain first, capped by the
 * caller so one list read never does unbounded work. */
export async function listOverdueActiveRecurrenceRules(
  d1: D1Database, tenant: number, nowSec: number, limit: number,
): Promise<RecurrenceRuleRow[]> {
  const db = createDb(d1);
  const rows = await db.all<RecurrenceRuleRow>(
    sql`SELECT * FROM ${groupingRecurrences}
        WHERE ${col('tenant')} = ${tenant} AND ${col('status')} = 'active'
          AND NOT EXISTS (
            SELECT 1 FROM ${events}
            WHERE ${events.recurrenceId} = ${groupingRecurrences.id}
              AND ${events.startsAtUtc} > ${nowSec}
          )
        ORDER BY ${col('last_starts_at_utc')} ASC, ${col('id')} ASC
        LIMIT ${limit}`,
  );
  return rows || [];
}

async function advanceRecurrenceRule(
  d1: D1Database, id: number, lastStartsAtUtc: number, atSec: number,
): Promise<void> {
  const db = createDb(d1);
  await db.run(sql`UPDATE ${groupingRecurrences} SET ${col('last_starts_at_utc')} = ${lastStartsAtUtc}, ${col('updated_at')} = ${atSec} WHERE ${col('id')} = ${id}`);
}

/* ---------------- time math (pure) ---------------- */

/** The frame a rule's wall-clock readings live in: the stored zone
 * when it is a valid IANA name, else the platform home fallback —
 * the same resolution the clone default start applies. */
export function resolveRuleTz(tzRaw: string | null | undefined): string {
  return tzRaw && isValidIanaTz(tzRaw) ? tzRaw : CAR_HOME_TZ_FALLBACK;
}

/** Weekday (0 = Sunday) of an instant read in the rule's zone. */
export function weekdayInTz(epochSec: number, tzRaw: string | null | undefined): number {
  return zonedParts(epochSec, resolveRuleTz(tzRaw)).weekday;
}

/** The same wall-clock reading seven days later: take the previous
 * start's zoned parts, move the calendar date +7, and convert back
 * — across a DST seam the UTC instant shifts so the local reading
 * (weekday + time of day) is preserved exactly. */
export function nextWeeklyStartUtc(prevUtc: number, tzRaw: string | null | undefined): number {
  const tz = resolveRuleTz(tzRaw);
  const p = zonedParts(prevUtc, tz);
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day + 7));
  return zonedToUtc(
    d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(),
    p.hour, p.minute, p.second, tz,
  );
}

/* ---------------- field-definition snapshot ---------------- */

/** The rule's copy of the car's F7 field definitions, stored as a
 * JSON document (configuration data in the template's shape). */
export function snapshotFieldDefsJson(defs: CustomFieldDef[]): string {
  return JSON.stringify((defs || []).map((d) => ({
    label: d.label,
    fieldType: d.fieldType === 'choice' ? 'choice' : 'text',
    options: Array.isArray(d.options) ? d.options.map((o) => String(o)) : [],
    required: !!d.required,
  })));
}

/** Read a snapshot back into definitions; malformed entries are
 * dropped rather than failing the whole materialization. */
export function parseFieldDefsSnapshot(json: string | null | undefined): CustomFieldDef[] {
  let raw: unknown;
  try { raw = JSON.parse(json || '[]'); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  const out: CustomFieldDef[] = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const label = String((e as { label?: unknown }).label || '').trim();
    if (!label) continue;
    const ft = (e as { fieldType?: unknown }).fieldType;
    const opts = (e as { options?: unknown }).options;
    out.push({
      label,
      fieldType: ft === 'choice' ? 'choice' : 'text',
      options: Array.isArray(opts) ? opts.map((o) => String(o)) : [],
      required: !!(e as { required?: unknown }).required,
    });
  }
  return out;
}

/* ---------------- rule lifecycle ---------------- */

/** Switch a freshly created car into a weekly series: snapshot its
 * configuration into a new rule and link the car as the first
 * instance. Called by the create mutation only, in the same
 * request that created the car. */
export async function createRecurrenceRuleForEvent(
  d1: D1Database,
  input: {
    tenant: number; eventId: number; title: string; type: string;
    dungeon: string; maxSlots: number; fieldDefs: CustomFieldDef[];
    startsAtUtc: number; tz: string | null; creatorUserId: number; nowSec: number;
  },
): Promise<number> {
  const ruleId = await insertRecurrenceRule(d1, {
    tenant: input.tenant,
    sourceEventId: input.eventId,
    title: input.title,
    type: input.type,
    dungeon: input.dungeon,
    maxSlots: input.maxSlots,
    allyVisible: 0,
    visitorSlots: 0,
    customFieldsJson: snapshotFieldDefsJson(input.fieldDefs),
    weekday: weekdayInTz(input.startsAtUtc, input.tz),
    tz: input.tz,
    lastStartsAtUtc: input.startsAtUtc,
    creatorUserId: input.creatorUserId,
    nowSec: input.nowSec,
  });
  await updateEventFields(d1, input.eventId, null, { recurrence_id: ruleId });
  return ruleId;
}

/** The active rule behind one instance car, or null when the car
 * is not part of a live series (no link, or the series stopped). */
export async function getActiveRecurrenceForEvent(
  d1: D1Database, ev: { recurrence_id?: number | null },
): Promise<RecurrenceRuleRow | null> {
  const ruleId = ev && ev.recurrence_id ? Number(ev.recurrence_id) : 0;
  if (!ruleId) return null;
  const rule = await getRecurrenceRule(d1, ruleId).catch(() => null);
  return rule && rule.status === 'active' ? rule : null;
}

/** Stop a series: future materialization ends; instances already
 * on the calendar are untouched ordinary cars. */
export async function stopRecurrenceRule(d1: D1Database, ruleId: number, atSec: number): Promise<void> {
  await setRecurrenceRuleStatus(d1, ruleId, 'stopped', atSec);
}

/* ---------------- materialization ---------------- */

export interface MaterializeOptions {
  /** Hand the skip-notification send to the request's waitUntil
   * so a slow Discord/Expo round-trip never delays the read or
   * mutation that triggered materialization. Without it the
   * send is awaited inline (direct service callers, tests). */
  defer?: (promise: Promise<unknown>) => void;
  /** Expo push base override (local stub testing only, the same
   * env seam the reminder push uses). */
  expoBase?: string;
}

export interface MaterializeResult {
  createdEventId: number | null;
  autoSeatedCount: number;
  autoSkippedCount: number;
  /** Per-member auto-seat outcomes for the members who were not
   * seated (empty when nothing was created). */
  autoSkipped: { discordId: string; outcome: AutoSeatOutcome }[];
}

const NO_MATERIALIZATION: MaterializeResult = {
  createdEventId: null, autoSeatedCount: 0, autoSkippedCount: 0, autoSkipped: [],
};

/** True when an insert failed on the one-instance-per-week
 * unique index (events.recurrence_id, events.starts_at_utc) —
 * the concurrent-materialization race, wherever in the wrapped
 * error chain D1 put the constraint text. */
function isRecurrenceStartUniqueError(e: unknown): boolean {
  let cur: unknown = e;
  for (let depth = 0; cur && depth < 5; depth++) {
    const message = String((cur as { message?: unknown }).message || cur);
    if (message.includes('UNIQUE constraint failed: events.recurrence_id')) return true;
    cur = (cur as { cause?: unknown }).cause;
  }
  return false;
}

/** Guarantee the rule's one future instance. Returns the created
 * event's ID (null when the invariant already held — a future
 * instance exists — or the week's slot was already filled) plus
 * how many auto-signup opt-ins were seated into it / skipped
 * (capacity overflow, same-week duplicate, already seated).
 * Skipped opt-ins are notified here, inside the one
 * materialization path every trigger shares, so no trigger —
 * lifecycle or lazy read — can leave a skip silent. */
export async function materializeRecurrenceRule(
  d1: D1Database, rule: RecurrenceRuleRow, nowSec: number,
  opts: MaterializeOptions = {},
): Promise<MaterializeResult> {
  const instances = await listEventsByRecurrence(d1, rule.id);
  let latestExisting = 0;
  for (const ev of instances) {
    latestExisting = Math.max(latestExisting, Number(ev.starts_at_utc) || 0);
  }
  if (latestExisting > nowSec) {
    // A future instance already exists — the invariant holds; just
    // keep the chain pointer honest (the leader may have moved it).
    if (rule.last_starts_at_utc !== latestExisting) {
      await advanceRecurrenceRule(d1, rule.id, latestExisting, nowSec);
    }
    return { ...NO_MATERIALIZATION };
  }
  // Walk whole weeks forward from the later of the pointer and the
  // latest surviving instance until the start is in the future.
  // Past weeks are skipped, never backfilled: their instance either
  // already ran, was disbanded, or sat untouched past its start —
  // none of those should produce a car in the past.
  let cursor = Math.max(Number(rule.last_starts_at_utc) || 0, latestExisting);
  let next = nextWeeklyStartUtc(cursor, rule.tz);
  while (next <= nowSec) {
    cursor = next;
    next = nextWeeklyStartUtc(cursor, rule.tz);
  }
  let createdEventId: number | null = null;
  let autoSeatedCount = 0;
  let autoSkippedCount = 0;
  let autoSkipped: MaterializeResult['autoSkipped'] = [];
  const alreadyThere = instances.some((ev) => Number(ev.starts_at_utc) === next);
  if (!alreadyThere) {
    let insertedId: number;
    try {
      const r = await insertEvent(d1, {
        tenant: rule.tenant, title: rule.title, type: rule.type, description: '',
        starts_at: '', starts_at_utc: next,
        max_slots: rule.max_slots, status: 'open', origin: 'member',
        created_by: GROUPING_DEFAULT_CREATED_BY,
        dungeon: rule.dungeon || '', creator_user_id: rule.creator_user_id || null,
        created_tz: rule.tz ?? null,
        ally_visible: rule.ally_visible ? 1 : 0, visitor_slots: Number(rule.visitor_slots) || 0,
        recurrence_id: rule.id,
      });
      insertedId = r.last_row_id;
    } catch (e) {
      // A concurrent trigger (two list reads, or a read racing a
      // completion) materialized the same week first: the unique
      // (recurrence_id, starts_at_utc) index is the arbiter and
      // the loser is a clean no-op — the winner seats the
      // opt-ins, writes the audit row and sends the skip notice.
      // Drizzle wraps the D1 error, so the constraint text lives
      // down the cause chain, not on the top message.
      if (isRecurrenceStartUniqueError(e)) {
        return { ...NO_MATERIALIZATION };
      }
      throw e;
    }
    createdEventId = insertedId;
    const defs = parseFieldDefsSnapshot(rule.custom_fields_json);
    if (defs.length) {
      await replaceCustomFields(d1, 'event', createdEventId, defs);
    }
    // Auto-signup: seat the series' opted-in members into the new
    // instance (opt-in order; capacity overflow is skipped, a
    // seat in another car that week does not block — see
    // auto-signup.ts). Runs before the audit row so the instance
    // is complete when it is announced.
    const auto = await autoSeatOptIns(d1, {
      recurrenceId: rule.id, eventId: createdEventId, startsAtUtc: next,
    });
    autoSeatedCount = auto.seatedCount;
    autoSkippedCount = auto.skippedCount;
    autoSkipped = auto.outcomes
      .filter((o) => o.outcome !== 'seated')
      .map((o) => ({ discordId: o.discordId, outcome: o.outcome }));
    // The series' audit trail: one row per materialized instance,
    // recorded in the name of the member who set the series up.
    const actor = rule.creator_user_id
      ? await getUserIdentityById(d1, rule.creator_user_id).catch(() => null)
      : null;
    await recordGuildAudit(d1, {
      tenant: rule.tenant,
      actor: actor ? { discordId: actor.discordId, name: actor.name } : null,
      action: 'event.recurrence', targetType: 'event', targetId: createdEventId,
      targetLabel: rule.title, at: nowSec,
    });
    // A skip is never silent: opted-in members who did not get
    // a seat are told over the existing channels (Discord
    // webhook mention + Expo push, recurrence-notify.ts).
    // Best-effort — the send never fails materialization — and
    // deferred to waitUntil when the caller has one, so the
    // triggering read/mutation is not held by Discord/Expo.
    if (autoSkipped.length) {
      const notify = notifyAutoSignupSkips(d1, {
        tenant: rule.tenant, title: rule.title,
        eventId: createdEventId, skips: autoSkipped,
        expoBase: opts.expoBase,
      }).catch((e) => {
        console.error('[recurrence] auto-signup skip notification failed', e);
      });
      if (opts.defer) opts.defer(notify);
      else await notify;
    }
  }
  if (Number(rule.last_starts_at_utc) !== next) {
    await advanceRecurrenceRule(d1, rule.id, next, nowSec);
  }
  return { createdEventId, autoSeatedCount, autoSkippedCount, autoSkipped };
}

/** The lifecycle materialization trigger: run the shared
 * materialization for the single rule behind one instance car.
 * Called by the complete and disband mutations right after the
 * lifecycle change succeeds, so finishing a series car surfaces
 * its next instance immediately. This resolves the car's rule
 * through the active check and hands it to
 * materializeRecurrenceRule — so a car outside a live series (no
 * link, or the rule has stopped) is a no-op, completing an old
 * instance while a future one exists creates nothing, and a
 * disbanded future instance skips its week rather than reviving. */
export async function materializeRecurrenceForEvent(
  d1: D1Database,
  ev: { recurrence_id?: number | null },
  nowSec: number = Math.floor(Date.now() / 1000),
  opts: MaterializeOptions = {},
): Promise<MaterializeResult> {
  const rule = await getActiveRecurrenceForEvent(d1, ev);
  if (!rule) return { ...NO_MATERIALIZATION };
  return materializeRecurrenceRule(d1, rule, nowSec, opts);
}

/* ---------------- lazy on-read backstop ----------------
 * No scheduled sweep exists for series (marcus ruling), so the
 * read paths are the backstop for the lifecycle trigger's blind
 * spot: an instance that simply ran its course — nobody
 * completed or disbanded it — or a lifecycle trigger that
 * failed after its mutation succeeded. The next guild list read
 * (or a series car's detail read) materializes the overdue
 * series before answering, so the next instance is on the
 * calendar the first time anyone looks. Missed weeks keep the
 * established semantics: skipped, never backfilled, exactly
 * one future instance at the first future weekly slot. */

/** How many overdue series one list read materializes. A guild
 * runs a handful of series; the cap only bounds a pathological
 * backlog (the rest materialize on the next reads, oldest
 * first) so a read never does unbounded write work. */
export const LAZY_MATERIALIZE_LIMIT = 10;

/** Materialize every overdue active series in one guild (the
 * list-read backstop). One series' failure never blocks the
 * others or the read: it is logged and the series stays
 * overdue for the next read. Returns the created instance IDs
 * so the caller can publish them on the realtime channel. */
export async function materializeOverdueRecurrencesForTenant(
  d1: D1Database, tenant: number, nowSec: number,
  opts: MaterializeOptions = {},
): Promise<{ createdEventIds: number[] }> {
  const rules = await listOverdueActiveRecurrenceRules(
    d1, tenant, nowSec, LAZY_MATERIALIZE_LIMIT,
  );
  const createdEventIds: number[] = [];
  for (const rule of rules) {
    try {
      const r = await materializeRecurrenceRule(d1, rule, nowSec, opts);
      if (r.createdEventId) createdEventIds.push(r.createdEventId);
    } catch (e) {
      console.error('[recurrence] lazy materialization failed for one series', e);
    }
  }
  return { createdEventIds };
}

/** Materialize the series behind one car when it is overdue
 * (the detail-read backstop). The chain pointer gates the
 * common case — a future pointer means the next instance was
 * already materialized, so a detail read of a healthy series
 * costs one rule row and nothing else. A pointer at or before
 * now hands off to the shared materialization, which re-checks
 * the instances themselves (a leader-moved future instance
 * no-ops and heals the pointer). The one stall this gate
 * cannot see — future pointer, disbanded instance, failed
 * lifecycle trigger — is caught by the list-read backstop,
 * which judges on instances, not the pointer. */
export async function materializeRecurrenceIfOverdueForEvent(
  d1: D1Database,
  ev: { recurrence_id?: number | null },
  nowSec: number = Math.floor(Date.now() / 1000),
  opts: MaterializeOptions = {},
): Promise<MaterializeResult> {
  const rule = await getActiveRecurrenceForEvent(d1, ev);
  if (!rule) return { ...NO_MATERIALIZATION };
  if (Number(rule.last_starts_at_utc) > nowSec) return { ...NO_MATERIALIZATION };
  return materializeRecurrenceRule(d1, rule, nowSec, opts);
}
