/* ===================================================
 * Plan limits: the single source every quota check reads.
 *
 * One key space, one value table per tier. Enforcement points never
 * hardcode a number and never read storage directly for a limit —
 * they ask this service, passing the caller context, and get the
 * EFFECTIVE limit back. The free-tier constants below are sized from
 * measured production usage (see the PR that introduced them: each
 * sits far above the largest real workload).
 *
 * Resolution is by EFFECTIVE TIER (P25): when the caller's context
 * names a guild, the guild's tier — read from the billing service's
 * EffectiveEntitlement.tier, with read-time expiry already applied
 * there, and the legacy 'premium' plan reading as tier 3 — selects
 * the table (DESIGN §8 values). Tier 0 (no entitlement, a lapsed
 * entitlement, an unrecognized tier) is the free table.
 *
 * Personal contexts (the gear library and its OCR import, which
 * belong to a user, not a guild) attribute by MEMBERSHIP: the
 * caller passes the Discord server IDs from the viewer's session
 * snapshot — the same membership fact the write gate and the hub
 * directory judge by — and the quota tier is the highest
 * effective tier among the guilds bound to those servers. A
 * member of a T2 guild therefore carries the T2 gear capacity
 * (2000) into their personal library wherever they open it, and
 * leaving the guild (visible at the next login snapshot) drops
 * the quota back, freeze-not-delete: stored items stay, new
 * ones refuse past the lower cap. An unbound guild confers no
 * personal quota — it has no membership verdict to attribute
 * by — and a context with neither guild nor servers (anonymous,
 * guild-less service calls) reads the free table exactly as
 * before.
 *
 * CONTRACT CHANGE (P25, superseding the binary plan resolution):
 * quota resolution is a pure entitlement read. It does NOT consult
 * the paygate master switch — isPremiumActive keeps that verdict
 * for its other consumers and this service no longer calls it. The
 * fidelity the old note promised ("the paygate's launch day moves
 * nobody's quota") is preserved where it was aimed: FREE guilds,
 * whose table below is value-for-value identical to before. A guild
 * holding a tier entitlement — today only hub-granted test guilds —
 * resolves at its tier straight away; that is precisely how the
 * build-but-do-not-enable phase verifies tier behaviour while the
 * paygate stays OFF and gates no surface.
 * =================================================== */
import { getUsageCount, incrementUsage } from './usageCounters.ts';
import { getEffectiveEntitlement } from './billing-service.ts';
import { listNonEmptySettingsByKey } from '../guilds/settings.ts';

export type LimitKey =
  | 'gearItemCapacity'    // stored gear items per user (gear library)
  | 'ocrBatchImages'      // screenshots in one batch-OCR import
  | 'ocrBatchesPerDay'    // batch-OCR imports per user per day
  | 'announcementsPerDay' // guild announcements per guild per day (F9)
  | 'urgentCallsPerDay'   // urgent rally calls per guild per day (F18)
  | 'aiRecapsPerDay'      // AI recap generations per guild per day (P18)
  | 'combatImportsPerDay'; // combat report imports per guild per day

export interface LimitContext {
  userId?: number;
  /** Guild-scoped context: this guild's tier selects the table. */
  guildId?: number | null;
  /** Personal context: the viewer's Discord server IDs (session
   *  snapshot). The quota tier is the highest effective tier
   *  among guilds bound to those servers; see the header. Only
   *  consulted when guildId is absent. */
  serverIds?: readonly string[] | null;
}

export const FREE_LIMITS: Record<LimitKey, number> = {
  gearItemCapacity: 200,
  ocrBatchImages: 20,
  ocrBatchesPerDay: 10,
  /* Announcement metering is per GUILD, not per user (the abuse unit
   * is a guild's broadcast channel, whoever on its admin team posts).
   * 5/day sits far above a real guild's announcement cadence (a
   * busy guild posts a few per week) while capping a compromised or
   * careless admin account at five whole-guild pushes a day. Urgent
   * rally calls get their own stricter counter at 2/day: an emergency
   * channel that fires daily is no longer an emergency channel, and
   * urgent pushes must stay rare enough that members keep their
   * notifications on. These are abuse ceilings, not plan tiers: the
   * premium table deliberately carries the same values, so a paygate
   * launch never moves a communication quota. */
  announcementsPerDay: 5,
  urgentCallsPerDay: 2,
  /* AI recap generations are metered per GUILD per day (see the
   * metering section below). The free-table value is never actually
   * reachable — generation is a T3-gated action — but the key must
   * exist in both tables; it carries the same conservative ceiling
   * as the premium table so the number has exactly one meaning.
   * 10/day: a guild runs a handful of groupings a day at most, each
   * generation is one paid provider call, and regeneration is a
   * deliberate admin act — 10 leaves generous retry headroom while
   * capping a stuck loop or a careless admin at 10 provider calls
   * per guild per day. Conservative by design; raise it here (the
   * single source) if real usage ever presses against it. */
  aiRecapsPerDay: 10,
  /* Combat report imports are metered per GUILD per day (see the
   * metering section below). An abuse ceiling, not a plan tier:
   * the premium tables carry the same value. 20/day: a guild
   * imports the attempts of its evening runs — a busy guild's
   * whole week fits in one day's budget — while a stuck upload
   * loop stops at 20 stored documents per guild per day. */
  combatImportsPerDay: 20,
};

/* Per-tier tables (P25, values as decided in DESIGN §8; the numbers
 * move only when that decision changes). The metered axes scale with
 * tier; the communication quotas stay at the free values on every
 * tier — they are abuse ceilings, not plan tiers (see the free
 * table's note), and no tier buys more broadcasts. */
export const TIER1_LIMITS: Record<LimitKey, number> = {
  gearItemCapacity: 1000,
  ocrBatchImages: 50,
  ocrBatchesPerDay: 30,
  announcementsPerDay: 5,
  urgentCallsPerDay: 2,
  // AI recap ceiling: a real cost ceiling (per-call provider cost),
  // identical in both tables — see the free table's note.
  aiRecapsPerDay: 10,
  // Combat import ceiling: an abuse ceiling, identical in every
  // table — see the free table's note.
  combatImportsPerDay: 20,
};

export const TIER2_LIMITS: Record<LimitKey, number> = {
  gearItemCapacity: 2000,
  ocrBatchImages: 100,
  ocrBatchesPerDay: 50,
  announcementsPerDay: 5,
  urgentCallsPerDay: 2,  // AI recap ceiling: a real cost ceiling (per-call provider cost),
  // identical in both tables — see the free table's note.
  aiRecapsPerDay: 10,
  // Combat import ceiling: an abuse ceiling, identical in every
  // table — see the free table's note.
  combatImportsPerDay: 20,
};

export const TIER3_LIMITS: Record<LimitKey, number> = {
  gearItemCapacity: 5000,
  ocrBatchImages: 100,
  ocrBatchesPerDay: 100,
  announcementsPerDay: 5,
  urgentCallsPerDay: 2,  // AI recap ceiling: a real cost ceiling (per-call provider cost),
  // identical in both tables — see the free table's note.
  aiRecapsPerDay: 10,
  // Combat import ceiling: an abuse ceiling, identical in every
  // table — see the free table's note.
  combatImportsPerDay: 20,
};

/** The pre-P25 single premium table, kept as a name alias: its
 *  values are exactly the tier-2 table. Legacy 'premium' itself no
 *  longer resolves here — it reads as tier 3 (see the header). */
export const PREMIUM_LIMITS: Record<LimitKey, number> = TIER2_LIMITS;

/** Quota tiers: 0 = free, 1..3 = the paid tiers of DESIGN §8. */
export type QuotaTier = 0 | 1 | 2 | 3;

export const LIMITS_BY_TIER: Record<QuotaTier, Record<LimitKey, number>> = {
  0: FREE_LIMITS,
  1: TIER1_LIMITS,
  2: TIER2_LIMITS,
  3: TIER3_LIMITS,
};

/** The limit table for one tier (a fresh copy, like every read). */
export function limitsForTier(tier: QuotaTier): Record<LimitKey, number> {
  return { ...LIMITS_BY_TIER[tier] };
}

function tierFromToken(token: string): QuotaTier | null {
  const t = token.trim().toLowerCase();
  if (t === 'premium') return 3; // legacy plan reads as tier 3
  if (t === 'free') return 0;
  const m = /^(?:t(?:ier)?\s*)?([0-3])$/.exec(t);
  return m ? (Number(m[1]) as QuotaTier) : null;
}

/** Normalize an effective entitlement to a quota tier. The tier
 *  field is authoritative when the billing service carries one
 *  (numeric or token form); without it the plan decides, with the
 *  legacy 'premium' plan reading as tier 3 and 'free' as tier 0.
 *  Unrecognized values resolve to tier 0 — a quota must never be
 *  raised by a value this service does not understand. Expiry is
 *  not re-judged here: the entitlement handed in is already the
 *  effective (read-time) one, so a lapsed guild arrives as free. */
export function quotaTierOfEntitlement(
  eff: { plan?: unknown; tier?: unknown } | null | undefined,
): QuotaTier {
  if (!eff) return 0;
  if (typeof eff.tier === 'number' && Number.isFinite(eff.tier)) {
    return Math.max(0, Math.min(3, Math.trunc(eff.tier))) as QuotaTier;
  }
  if (typeof eff.tier === 'string') {
    const tier = tierFromToken(eff.tier);
    if (tier !== null) return tier;
  }
  if (typeof eff.plan === 'string') {
    const tier = tierFromToken(eff.plan);
    if (tier !== null) return tier;
  }
  return 0;
}

/** The base (free-tier) value of one limit key. */
export function getLimit(key: LimitKey): number {
  return FREE_LIMITS[key];
}

/** Effective limits for one caller: the table of the guild's
 *  effective tier (see the header for the contract), or the free
 *  table for a guild-less context. Async on purpose: the tier reads
 *  entitlement state through the data layer, and callers written
 *  against this shape never change. */
export async function getEffectiveLimits(
  db: D1Database,
  ctx: LimitContext,
): Promise<Record<LimitKey, number>> {
  if (ctx.guildId != null) {
    const eff = await getEffectiveEntitlement(db, ctx.guildId);
    return limitsForTier(quotaTierOfEntitlement(eff));
  }
  if (ctx.serverIds && ctx.serverIds.length) {
    return limitsForTier(await quotaTierForServerIds(db, ctx.serverIds));
  }
  return { ...FREE_LIMITS };
}

/** Personal quota attribution: the highest effective tier among
 *  the guilds bound to these Discord servers (the
 *  discord_guild_id binding is the membership seam — a viewer
 *  whose session snapshot lists the server is a member of the
 *  guild bound to it, the same verdict requireWrite applies).
 *  No bound guild, or only free/lapsed ones, resolves tier 0.
 *  Read failures degrade to the free table: a quota read must
 *  never break the library page, and free is the safe floor. */
export async function quotaTierForServerIds(
  db: D1Database,
  serverIds: readonly string[],
): Promise<QuotaTier> {
  const wanted = new Set(serverIds.map((id) => String(id)).filter(Boolean));
  if (!wanted.size) return 0;
  const bindings = await listNonEmptySettingsByKey(db, 'discord_guild_id').catch(() => []);
  const guildIds = [...new Set(
    bindings.filter((r) => wanted.has(String(r.value))).map((r) => Number(r.tenant)),
  )].filter((id) => id > 0);
  if (!guildIds.length) return 0;
  const tiers = await Promise.all(guildIds.map(async (guildId) => {
    const eff = await getEffectiveEntitlement(db, guildId).catch(() => null);
    return quotaTierOfEntitlement(eff);
  }));
  return Math.max(...tiers) as QuotaTier;
}

/* ---------- daily metering (metric keys + the day rule) ---------- */

/** Metric key for batch-OCR imports in usage_counters. */
export const METRIC_GEAR_OCR_BATCHES = 'gear_ocr_batches';

/** Day key for daily quotas: the Asia/Shanghai calendar date of the
 *  instant, 'YYYY-MM-DD'. Beijing keeps no DST, so a fixed +08:00
 *  shift is exact; the product's week boundary already runs on
 *  Beijing time, quotas follow the same clock. */
export function usageDayKey(nowMs: number): string {
  return new Date(nowMs + 8 * 3600_000).toISOString().slice(0, 10);
}

/** Batch-OCR imports one user has already consumed today. */
export async function getOcrBatchesUsedToday(
  db: D1Database,
  userId: number,
  nowMs: number,
): Promise<number> {
  return getUsageCount(db, userId, METRIC_GEAR_OCR_BATCHES, usageDayKey(nowMs));
}

/** Record one consumed batch-OCR import for one user (today). */
export async function recordOcrBatch(
  db: D1Database,
  userId: number,
  nowMs: number,
): Promise<number> {
  return incrementUsage(db, userId, METRIC_GEAR_OCR_BATCHES, usageDayKey(nowMs), 1, nowMs);
}

/* ---------- guild announcement metering (per guild per day) ------- */

/** Metric keys for guild broadcasts in usage_counters. Standard and
 *  urgent posts are metered separately so urgent calls keep their own
 *  stricter budget even on a day the standard budget is untouched. */
export const METRIC_GUILD_ANNOUNCEMENTS = 'guild_announcements';
export const METRIC_GUILD_URGENT_CALLS = 'guild_urgent_calls';

/** Counter scope for guild-scoped metering: usage_counters keys rows
 *  by the typed ID of the owning entity — a guild's broadcasts meter
 *  under its guild ID (01xx…), a user's under their user ID (02xx…);
 *  the type codes keep the two namespaces collision-free in one
 *  INTEGER column. */
export function guildUsageScope(guildId: number): number {
  return guildId;
}

function announcementMetric(kind: string): string {
  return kind === 'urgent' ? METRIC_GUILD_URGENT_CALLS : METRIC_GUILD_ANNOUNCEMENTS;
}

/** Broadcasts of one kind one guild has already consumed today. */
export async function getAnnouncementsUsedToday(
  db: D1Database,
  guildId: number,
  kind: string,
  nowMs: number,
): Promise<number> {
  return getUsageCount(db, guildUsageScope(guildId), announcementMetric(kind), usageDayKey(nowMs));
}

/** Record one consumed broadcast of one kind for one guild (today). */
export async function recordAnnouncementUse(
  db: D1Database,
  guildId: number,
  kind: string,
  nowMs: number,
): Promise<number> {
  return incrementUsage(db, guildUsageScope(guildId), announcementMetric(kind), usageDayKey(nowMs), 1, nowMs);
}

/* ---------- AI recap metering (per guild per day, P18) ------------ */

/** Metric key for AI recap generations in usage_counters. Metered
 *  under the guild scope (guildUsageScope), like announcements:
 *  the cost unit is the guild's provider usage, whoever on its
 *  admin team pressed generate. Every generation ATTEMPT that
 *  reaches the provider is metered (success or failure) — the
 *  provider call is the cost, not the stored result. */
export const METRIC_AI_RECAP_GENERATIONS = 'ai_recap_generations';

/** Recap generations one guild has already consumed today. */
export async function getAiRecapsUsedToday(
  db: D1Database,
  guildId: number,
  nowMs: number,
): Promise<number> {
  return getUsageCount(db, guildUsageScope(guildId), METRIC_AI_RECAP_GENERATIONS, usageDayKey(nowMs));
}

/** Record one consumed recap generation for one guild (today). */
export async function recordAiRecapUse(
  db: D1Database,
  guildId: number,
  nowMs: number,
): Promise<number> {
  return incrementUsage(db, guildUsageScope(guildId), METRIC_AI_RECAP_GENERATIONS, usageDayKey(nowMs), 1, nowMs);
}

/* ---------- combat report import metering (per guild per day) --- */

/** Metric key for combat report imports in usage_counters.
 *  Metered under the guild scope, like announcements and recaps:
 *  the cost unit is the guild's stored report documents, whoever
 *  on the team uploaded them. Every import ATTEMPT that passes
 *  validation is metered (success or processing failure) — the
 *  stored document is the cost. */
export const METRIC_COMBAT_REPORT_IMPORTS = 'combat_report_imports';

/** Combat report imports one guild has already consumed today. */
export async function getCombatImportsUsedToday(
  db: D1Database,
  guildId: number,
  nowMs: number,
): Promise<number> {
  return getUsageCount(db, guildUsageScope(guildId), METRIC_COMBAT_REPORT_IMPORTS, usageDayKey(nowMs));
}

/** Record one consumed combat report import for one guild. */
export async function recordCombatImportUse(
  db: D1Database,
  guildId: number,
  nowMs: number,
): Promise<number> {
  return incrementUsage(db, guildUsageScope(guildId), METRIC_COMBAT_REPORT_IMPORTS, usageDayKey(nowMs), 1, nowMs);
}
