// Pure domain helpers: grouping types, the platform week window,
// member resolution, --at parsing, default titles. No I/O here so
// every rule is unit-testable.

import { CliError, UsageError } from './errors.mjs';

/** CLI type key -> GraphQL enum + Chinese labels. Short labels mirror
 * the backend catalog (groupingType_short*) used by the create form's
 * default title template "{nickname}的{type}车队". */
export const TYPES = {
  activity: { enum: 'ACTIVITY', label: '双十人本', short: '双十' },
  talent: { enum: 'TALENT', label: '天赋组队', short: '天赋' },
  race: { enum: 'RACE', label: '竞速报名', short: '竞速' },
  tower: { enum: 'TOWER', label: '爬塔', short: '爬塔' },
  explore: { enum: 'EXPLORE', label: '联机探索', short: '联机探索' },
};

export const TYPE_KEYS = Object.keys(TYPES);

/** Accept the lowercase CLI key or the uppercase GraphQL enum. */
export function normalizeType(input) {
  if (!input) return null;
  const key = String(input).trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(TYPES, key) ? key : null;
}

export function requireType(input, flagName = 'type') {
  const key = normalizeType(input);
  if (!key) {
    throw new UsageError(
      `--${flagName} 需要是 ${TYPE_KEYS.join(' / ')} 之一，收到「${input ?? ''}」`,
    );
  }
  return key;
}

/**
 * The platform week: Monday 05:00 Beijing time to the next Monday
 * 05:00. Mirrors weekWindowUtc in the backend (blocks.ts) exactly so
 * the CLI filters list results into the same weeks the app shows.
 * Returns [startEpochSec, endEpochSec).
 */
export function weekWindowUtc(weekOffset = 0, nowSec = Math.floor(Date.now() / 1000)) {
  const cst = nowSec + 8 * 3600;
  const d = new Date(cst * 1000);
  const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000;
  let monday = dayStart - ((d.getUTCDay() + 6) % 7) * 86400 + 5 * 3600;
  if (cst < monday) monday -= 7 * 86400;
  const startUtc = monday - 8 * 3600;
  const shift = (weekOffset | 0) * 7 * 86400;
  return [startUtc + shift, startUtc + shift + 7 * 86400];
}

/** Grouping.startsAt is an epoch-seconds string; tolerate ISO too. */
export function startsAtEpoch(grouping) {
  const raw = String(grouping?.startsAt ?? '');
  if (/^\d+$/.test(raw)) return Number(raw);
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

/**
 * Parse a --at value into epoch seconds. Accepts epoch seconds,
 * epoch milliseconds (12+ digits), ISO 8601 with offset/Z, and naive
 * "YYYY-MM-DD[ T]HH:mm[:ss]" read in the local timezone.
 */
export function parseAtInput(input) {
  const raw = String(input ?? '').trim();
  if (!raw) throw new UsageError('--at 缺少值（ISO 8601 时间或 epoch 秒）');
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    return raw.length >= 12 ? Math.floor(n / 1000) : n;
  }
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw)
    ? raw.replace(' ', 'T')
    : raw;
  const ms = Date.parse(normalized);
  if (!Number.isFinite(ms)) {
    throw new UsageError(
      `--at 无法解析「${input}」：请用 ISO 8601（如 2026-12-30T20:00+08:00）或 epoch 秒`,
    );
  }
  return Math.floor(ms / 1000);
}

/** The create form's default title: "{nick}的{typeShort}车队".
 * Without a known nick, fall back to "{typeShort}车队 MM-DD" (local). */
export function composeDefaultTitle(nick, typeKey, startsAtSec) {
  const short = TYPES[typeKey]?.short || typeKey;
  if (nick) return `${nick}的${short}车队`;
  const d = new Date(startsAtSec * 1000);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${short}车队 ${mm}-${dd}`;
}

/**
 * Resolve a --member name against the guild roster: exact displayName,
 * then exact globalName, then case-insensitive exact, then a unique
 * substring match. Ambiguity and misses are errors that name the
 * candidates so the caller can retry with a fuller name.
 */
export function resolveMember(roster, name) {
  const want = String(name ?? '').trim();
  if (!want) throw new UsageError('--member 缺少成员名字');
  const members = Array.isArray(roster) ? roster : [];
  const lower = want.toLowerCase();

  const exact = members.filter((m) => m.displayName === want);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) throw ambiguousMember(want, exact);

  const exactGlobal = members.filter((m) => m.globalName && m.globalName === want);
  if (exactGlobal.length === 1) return exactGlobal[0];
  if (exactGlobal.length > 1) throw ambiguousMember(want, exactGlobal);

  const ci = members.filter(
    (m) => m.displayName?.toLowerCase() === lower
      || (m.globalName && m.globalName.toLowerCase() === lower),
  );
  if (ci.length === 1) return ci[0];
  if (ci.length > 1) throw ambiguousMember(want, ci);

  const partial = members.filter(
    (m) => m.displayName?.toLowerCase().includes(lower)
      || (m.globalName && m.globalName.toLowerCase().includes(lower)),
  );
  if (partial.length === 1) return partial[0];
  if (partial.length > 1) throw ambiguousMember(want, partial);

  throw new CliError(
    `名册里找不到成员「${want}」。请确认名字与他在该 Discord 服务器里的昵称一致。`,
  );
}

function ambiguousMember(want, candidates) {
  const list = candidates
    .map((m) => (m.globalName && m.globalName !== m.displayName
      ? `${m.displayName}（${m.globalName}）`
      : m.displayName))
    .join('、');
  return new CliError(`「${want}」匹配到多位成员：${list}。请写全名再试。`, {
    payload: { candidates: candidates.map((m) => m.displayName) },
  });
}

/** Parse repeatable --answer fieldId=value flags. */
export function parseAnswers(list) {
  if (!list) return [];
  return list.map((item) => {
    const eq = String(item).indexOf('=');
    if (eq <= 0) {
      throw new UsageError(`--answer 需要 fieldId=value 形式，收到「${item}」`);
    }
    return { fieldId: item.slice(0, eq), value: item.slice(eq + 1) };
  });
}

/**
 * Guild defaulting shared by guild-scoped commands: an explicit slug
 * wins; otherwise the viewer's only guild; otherwise an error listing
 * the slugs to choose from.
 */
export function resolveGuildSlug(explicit, guilds) {
  if (explicit) return explicit;
  const list = Array.isArray(guilds) ? guilds : [];
  if (list.length === 1) return list[0].slug;
  if (list.length === 0) {
    throw new CliError('你还没有加入任何百业（或当前授权看不到百业），无法确定目标百业。');
  }
  const slugs = list.map((g) => g.slug).join('、');
  throw new CliError(`你有多个百业，请用 --guild 指定：${slugs}`, {
    payload: { guilds: list.map((g) => g.slug) },
  });
}

/** Week label for list headers: 本周 / 下周 / 上周 / +2 周 / -2 周. */
export function weekLabel(offset) {
  if (offset === 0) return '本周';
  if (offset === 1) return '下周';
  if (offset === -1) return '上周';
  return offset > 0 ? `+${offset} 周` : `${offset} 周`;
}
