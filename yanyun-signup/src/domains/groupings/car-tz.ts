/* ===================================================
 * Car home timezone: which zone a car's start time is PRINTED in
 * on share surfaces (OG card image + og:description).
 *
 * Ruling (marcus, 2026-11-01): the card time follows the timezone
 * of the guild's people — never a bare UTC wall clock. Two captures
 * feed the resolution: the car's own framing zone, stamped onto the
 * row at creation (events.created_tz, migration 0039), and each
 * member's latest zone, persisted on the users row from the x-tz
 * header of their signed-in requests (users.last_tz, migration
 * 0040). Resolution, first hit wins:
 *
 *   1. the car's own created_tz — the zone of the person who set
 *      this car's time, captured at that moment;
 *   2. the creator's zone — their persisted member zone first (the
 *      freshest capture of that person), then their latest captured
 *      created_tz on another car in the SAME guild (the pre-0040
 *      capture of the same signal; kept so fleets framed before
 *      member capture existed still resolve to their leader's zone
 *      until the leader's next signed-in request lands ring 2's
 *      first half — same-guild only, never borrowed across guilds);
 *   3. the guild's mode zone — the zone held by the most members of
 *      this guild's roster who have a captured zone (deterministic
 *      tie-breaks in pickGuildModeTz below);
 *   4. Asia/Shanghai — the platform-wide default zone (the same
 *      fallback fmtStartsAt / localDayParts / the week window use).
 *
 * Display ruling (marcus, 2026-12-26, superseding the interim
 * dual-zone printing): start times print in ONE zone with NO zone
 * label — never 美东/美西 text. Surfaces with a viewer (car list,
 * detail header, mobile cards, nudge copy) print the viewer's
 * local time (ctx.tz from the x-tz header, Asia/Shanghai when
 * absent or invalid). Share surfaces have no viewer (OG card
 * image, og:description, weekly image), so they print the car's
 * home zone from the chain above, label-free with date + weekday.
 * The formatters below are the single source both consume, so the
 * surfaces can never drift apart.
 * =================================================== */
import { getCreatorLatestCarTz, type EventRow } from './events.ts';
import { getUserLastTz, listGuildMemberTzStats, type GuildMemberTzStat } from '../identity/index.ts';

export const CAR_HOME_TZ_FALLBACK = 'Asia/Shanghai';

/* Accept only strings the runtime's tz database actually knows —
 * the value rides in on a client header, so it is untrusted input:
 * anything unparseable is treated as "not captured". */
export function isValidIanaTz(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/* The capture rule for write paths: the request's zone, or null
 * (leave the row unstamped) when the client presented none. */
export function capturedTzOrNull(tz: unknown): string | null {
  return isValidIanaTz(tz) ? tz : null;
}

/* ---------- guild mode zone ---------- */

/** The guild's mode zone from its roster's zone distribution
 * (listGuildMemberTzStats rows). Deterministic, in this order:
 *   1. the highest member count wins;
 *   2. among zones tied at that count, the car creator's own zone
 *      wins when it is one of the tied zones (creatorTz, when the
 *      caller knows it — inside resolveCarHomeTz the creator ring
 *      has normally already claimed a known creator zone, so this
 *      step is the mode computation's own contract, exercised
 *      directly in tests);
 *   3. among the still-tied zones, the one whose members were
 *      active most recently (latest_active_at) wins;
 *   4. still tied: the lexicographically first zone name wins.
 * Rows carrying a zone the tz database does not know, or a
 * non-positive count, never vote. Null when nobody voted. */
export function pickGuildModeTz(
  stats: GuildMemberTzStat[], creatorTz?: string | null,
): string | null {
  const valid = (stats || []).filter((s) => s && isValidIanaTz(s.tz) && s.member_count > 0);
  if (!valid.length) return null;
  const top = Math.max(...valid.map((s) => s.member_count));
  let tied = valid.filter((s) => s.member_count === top);
  if (tied.length === 1) return tied[0].tz;
  if (isValidIanaTz(creatorTz)) {
    const hit = tied.find((s) => s.tz === creatorTz);
    if (hit) return hit.tz;
  }
  const latest = Math.max(...tied.map((s) => s.latest_active_at || 0));
  tied = tied.filter((s) => (s.latest_active_at || 0) === latest);
  if (tied.length === 1) return tied[0].tz;
  return tied.map((s) => s.tz).sort()[0];
}

export async function resolveCarHomeTz(db: D1Database, ev: EventRow): Promise<string> {
  if (isValidIanaTz(ev.created_tz)) return ev.created_tz;
  let creatorTz: string | null = null;
  if (ev.creator_user_id) {
    creatorTz = await getUserLastTz(db, ev.creator_user_id).catch(() => null);
    if (isValidIanaTz(creatorTz)) return creatorTz;
    const inherited = await getCreatorLatestCarTz(db, ev.tenant, ev.creator_user_id, ev.id)
      .catch(() => null);
    if (isValidIanaTz(inherited)) return inherited;
    creatorTz = inherited;
  }
  const stats = await listGuildMemberTzStats(db, ev.tenant).catch(() => [] as GuildMemberTzStat[]);
  const mode = pickGuildModeTz(stats, creatorTz);
  if (mode) return mode;
  return CAR_HOME_TZ_FALLBACK;
}

/* The zone's UTC offset in minutes at one instant, from the tz
 * database: format the instant in the zone, reinterpret the wall
 * clock as UTC, and diff. (Clone default-time math consumes it.) */
export function tzOffsetMinutes(epochSec: number, tz: string): number {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  const parts: Record<string, number> = {};
  for (const p of fmt.formatToParts(new Date(epochSec * 1000))) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) / 1000;
  return Math.round((asUtc - epochSec) / 60);
}

/* ---------- local-time rendering (no zone labels) ---------- */

const WEEK_ZH: Record<string, string> = {
  Sun: '周日', Mon: '周一', Tue: '周二', Wed: '周三', Thu: '周四', Fri: '周五', Sat: '周六',
};

/* Normalise the accepted epoch inputs; 0 = "no usable instant". */
function parseEpochSec(epochSec: number | string | null | undefined): number {
  const n = typeof epochSec === 'string' ? parseInt(epochSec, 10) : Math.floor(Number(epochSec ?? 0));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return isNaN(new Date(n * 1000).getTime()) ? 0 : n;
}

/* The zone a start time prints in: the viewer's captured zone
 * when it is a real IANA name, else the platform default. */
export function carDisplayTz(tz: string | null | undefined): string {
  return isValidIanaTz(tz) ? tz : CAR_HOME_TZ_FALLBACK;
}

/* Structured local start-time parts for styled surfaces (the list
 * card time block): weekday, calendar date and wall clock, each
 * in the display zone's own calendar. Empty strings when there is
 * no usable instant (undated car). */
export interface CarStartLocalParts {
  weekdayText: string;
  dateText: string;
  clockText: string;
}

export function fmtCarStartLocalParts(
  epochSec: number | string | null | undefined,
  tz?: string | null,
): CarStartLocalParts {
  const empty = { weekdayText: '', dateText: '', clockText: '' };
  const n = parseEpochSec(epochSec);
  if (!n) return empty;
  const zone = carDisplayTz(tz);
  const parts: Record<string, string> = {};
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, weekday: 'short', month: 'numeric', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  for (const p of fmt.formatToParts(new Date(n * 1000))) parts[p.type] = p.value;
  const p2 = (x: string) => String(x).padStart(2, '0');
  // Some ICU builds report midnight as hour 24 under h23; normalize.
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return {
    weekdayText: WEEK_ZH[parts.weekday] || '',
    dateText: `${parts.month}月${parts.day}日`,
    clockText: `${p2(hour)}:${p2(parts.minute)}`,
  };
}

/* "16:30" — the bare local wall clock (list rows under a day
 * header, mobile cards). */
export function fmtCarClockText(
  epochSec: number | string | null | undefined,
  tz?: string | null,
): string {
  return fmtCarStartLocalParts(epochSec, tz).clockText;
}

/* "12月27日 周日 16:30" — the full local start line (detail
 * header, share surfaces in the car's home zone, nudge copy).
 * Date + weekday + clock, no zone label, no relative label. */
export function fmtCarStartTimeText(
  epochSec: number | string | null | undefined,
  tz?: string | null,
): string {
  const { weekdayText, dateText, clockText } = fmtCarStartLocalParts(epochSec, tz);
  if (!clockText) return '';
  return `${dateText} ${weekdayText} ${clockText}`;
}
