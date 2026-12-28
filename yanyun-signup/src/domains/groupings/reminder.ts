import { sendDeparturePush, legacyTierGateLocked } from '../platform/index.ts';
import { logError } from '../platform/index.ts';
import { webhookIdentity } from '../guilds/index.ts';
import { getTenantRow, getGuildIdBySlug } from '../guilds/index.ts';
import { getSettingValue, setSettingValue, isGuildSubdomainEnabled, guildSubdomainOrigin, guildCustomDomainOrigin } from '../guilds/index.ts';
import { markReminderSent, markReminderError, listPendingReminderEvents, listPendingReminderEventRows, listSettledBeats, markBeatSent, markBeatError } from './events.ts';
 './signups.ts';
 './signups.ts';
import { listSignupSeatsForReminder } from './signups.ts';
import { getUsernameRow, listUsersDirectory, listNicksByGuild, getNickRow, getDiscordIdByUserId } from '../identity/index.ts';
import { upsertGuildMember as upsertGuildMemberRepo, listGuildMembers, getGuildMember } from '../identity/index.ts';

// Discord departure reminder.
// Shape: admins configure one channel webhook per guild in the
// portal (tenants.discord_webhook, the same one as the legacy
// "new grouping" notice); the toggle and state live in settings
// (tenant=slug). Before departure, each configured beat @s
// everyone seated. Scheduling is not a cron scan: the
// GuildHub DO alarm wakes at the set time (see guildhub), and D1
// is always the single source of truth — the alarm is just a bell.
// Sender identity: the webhook itself, with the username
// overridden per message to the platform brand + brand avatar; it
// never impersonates a member. The first copy line is a
// user-mandated quote, verbatim — do not alter it.

export const REMINDER_LEAD_SEC = 600;
export const REMINDER_USERNAME = '燕云百业';
export const REMINDER_AVATAR_URL = 'https://og.yanyun.app/og/hub.png';
export const WEBHOOK_RE = /^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/;

export const REMINDER_EMBED_COLOR = 0xC9A35C; // Site theme gold (same value as the web theme gold).
const SITE_URL = 'https://yanyun.app'; // Same canonical-domain definition as worker.js SITE_URL.
const OG_WORKER = 'https://og.yanyun.app'; // Same definition as worker.js OG_WORKER.
/* Grouping detail URL (same construction as carOgTags' og:url). */
export function carDetailUrl(slug: string, eventId: number): string {
  return `${SITE_URL}/${encodeURIComponent(slug)}/car/${eventId}`;
}
/* This grouping's OG image (same construction as carOgTags' og:image); used as the embed thumbnail. */
export function carOgImageUrl(slug: string, eventId: number): string {
  return `${OG_WORKER}/og/${encodeURIComponent(slug)}/car/${eventId}.png`;
}
/* The guild's weekly squad image on the OG worker (all of this
 * platform week's open cars on one card). */
export function guildWeekOgImageUrl(slug: string): string {
  return `${OG_WORKER}/og/${encodeURIComponent(slug)}/week.png`;
}

export async function upsertGuildMember(db: any, slug: string, discordId: unknown, nick: unknown, globalName: unknown) {
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  if (guildId == null) return;
  await upsertGuildMemberRepo(db, guildId, String(discordId), String(nick || ''), String(globalName || ''));
}

async function rosterPool(db: any, slug: string) {
  const pool = new Map();
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  const results = guildId == null ? [] : await listGuildMembers(db, guildId).catch(() => []);
  for (const r of results || []) {
    pool.set(String(r.discord_id), { globalName: String(r.global_name || ''), nick: String(r.nick || '') });
  }
  return pool;
}

/* The reminder module's public seam stays slug-addressed (the
 * GuildHub DO is named by slug); the slug resolves to the guild ID
 * here, once, before any data-layer call. */
export async function getReminderSetting(db: any, slug: string, key: string) {
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  if (guildId == null) return '';
  return getSettingValue(db, guildId, key);
}
export async function setReminderSetting(db: any, slug: string, key: string, value: string) {
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  if (guildId == null) return;
  await setSettingValue(db, guildId, key, value);
}

export async function getReminderConfig(db: any, slug: string) {
const t = await getTenantRow(db, slug).catch(() => null);
if (!t) return null;
const enabled = (await getReminderSetting(db, slug, 'reminder_enabled')) === '1';
let offsets = await getReminderOffsets(db, slug);
let customText = await getReminderCustomText(db, slug);
/* P7 tier gate at runtime (T2, DESIGN §8): the stored advanced
 * settings are frozen, not deleted, but while the paygate is ON
 * a below-T2 guild runs the basic reminder — a single beat (the
 * shortest stored lead, so an explicit 'none' stays off and no
 * beat the guild never chose appears) and no custom line. The
 * admin read still shows the stored configuration verbatim.
 * Paygate OFF runs the stored settings as today. */
if (await legacyTierGateLocked(db, t.id, 2).catch(() => false)) {
  offsets = offsets.length ? [offsets[offsets.length - 1]] : [];
  customText = '';
}
return { webhook: String(t.discord_webhook || ''), guildName: String(t.guild_name || slug), enabled, offsets, customText, guildId: t.id, slug };
}

/* ---- Multi-offset configuration ----
 * Admins pick a subset of the preset lead times. The setting stores
 * a comma-joined descending list ("60,30,10"); absent = the legacy
 * default [10]; the literal 'none' = explicitly no reminder beats. */
export const REMINDER_OFFSET_PRESETS: number[] = [60, 30, 10, 5];
export const DEFAULT_REMINDER_OFFSETS: number[] = [10];

export function parseReminderOffsets(raw: unknown): number[] {
  const v = String(raw ?? '').trim();
  if (v === '') return [...DEFAULT_REMINDER_OFFSETS];
  if (v === 'none') return [];
  const out: number[] = [];
  for (const part of v.split(',')) {
    const n = parseInt(part.trim(), 10);
    if (REMINDER_OFFSET_PRESETS.includes(n) && !out.includes(n)) out.push(n);
  }
  out.sort((a, b) => b - a);
  return out.length ? out : [...DEFAULT_REMINDER_OFFSETS];
}

export function serializeReminderOffsets(list: unknown): string {
  const clean = [...new Set(
    (Array.isArray(list) ? list : [])
      .map((n) => parseInt(String(n), 10))
      .filter((n) => REMINDER_OFFSET_PRESETS.includes(n)),
  )].sort((a, b) => b - a);
  return clean.length ? clean.join(',') : 'none';
}

export async function getReminderOffsets(db: any, slug: string): Promise<number[]> {
  return parseReminderOffsets(await getReminderSetting(db, slug, 'reminder_offsets'));
}

/* Custom reminder line: one line of plain text shown inside the embed.
 * Newlines are stripped and the text is capped; mention sequences are
 * neutralized at compose time (see neutralizeMentions). */
export const REMINDER_CUSTOM_TEXT_MAX = 100;

export function sanitizeReminderCustomText(raw: unknown): string {
  const oneLine = String(raw ?? '').replace(/[\r\n]+/g, ' ').trim();
  return [...oneLine].slice(0, REMINDER_CUSTOM_TEXT_MAX).join('');
}

export async function getReminderCustomText(db: any, slug: string): Promise<string> {
  return sanitizeReminderCustomText(await getReminderSetting(db, slug, 'reminder_custom_text'));
}

/* Zero-width space after every '@': @everyone / @here / <@id> can never
 * parse as a mention, while the text still reads the same. */
export function neutralizeMentions(text: string): string {
  return String(text || '').replace(/@/g, '@\u200b');
}

/* Fallback label for a configured webhook URL that does not match
 * the standard Discord webhook shape. The service layer is
 * locale-free, so this zh-CN literal doubles as the sentinel:
 * locale-carrying surfaces (the platform admin shells) substitute
 * the catalog text (platformAdmin_webhookCustomAddressText) when
 * they render it. */
export const WEBHOOK_CUSTOM_ADDRESS_LABEL = '已配置（自定义地址）';

// Portal display mask: only host + webhook id + last 4 chars of the token are shown.
export function maskWebhook(url: string): string {
const m = String(url || '').match(/^https:\/\/discord\.com\/api\/webhooks\/(\d+)\/([\w-]+)$/);
if (!m) return url? WEBHOOK_CUSTOM_ADDRESS_LABEL: '';
const tail = m[2].slice(-4);
return `discord.com/api/webhooks/${m[1]}/…${tail}`;
}

/* ---------- Scheduling math (D1 is the single source of truth) ----------
 * Scheduling is per (grouping, offset): a beat is due when
 * starts_at_utc - offset has passed and that beat has no settlement
 * row yet. The pending-grouping definition (published open/closed,
 * has a start time, legacy marks unsettled) lives in the events
 * repository; settled beats come from event_reminders. */

async function settledBeatMap(db: any, eventIds: number[]): Promise<Map<number, Set<number>>> {
const rows = await listSettledBeats(db, eventIds).catch(() => []);
const map = new Map<number, Set<number>>();
for (const r of rows || []) {
const set = map.get(Number(r.event_id)) || new Set<number>();
set.add(Number(r.offset_min));
map.set(Number(r.event_id), set);
}
return map;
}

/* Earliest future (or overdue) unsettled beat time across pending
 * groupings, for the GuildHub alarm. Null = nothing to wake for. */
export async function nextReminderAt(db: any, slug: string, nowSec: number, offsets?: number[]): Promise<number | null> {
// An explicit empty list means "admin turned every offset off" —
// only an omitted argument falls back to the stored setting.
const offs = offsets !== undefined ? offsets : await getReminderOffsets(db, slug);
if (!offs.length) return null;
const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
if (guildId == null) return null;
const pending = await listPendingReminderEvents(db, guildId, nowSec);
if (!pending.length) return null;
const settled = await settledBeatMap(db, pending.map((p) => p.id));
let best: number | null = null;
for (const p of pending) {
const done = settled.get(p.id);
for (const off of offs) {
if (done && done.has(off)) continue;
const at = Number(p.starts_at_utc) - off * 60;
if (best == null || at < best) best = at;
}
}
return best;
}

export interface DueBeat {
  ev: any;
  offsetMin: number;
  superseded: number[];
  isLast: boolean;
}

/* Due beats at fire time. Per grouping only the LATEST due beat is
 * sent; larger due beats in the same pass (the alarm slept through
 * them, or the grouping appeared inside several lead windows at
 * once) settle as superseded instead of spamming the channel.
 * Every beat @s everyone seated. */
export async function dueReminderBeats(db: any, slug: string, nowSec: number, offsets?: number[]): Promise<DueBeat[]> {
const offs = offsets !== undefined ? offsets : await getReminderOffsets(db, slug);
if (!offs.length) return [];
const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
if (guildId == null) return [];
const pending = await listPendingReminderEvents(db, guildId, nowSec);
if (!pending.length) return [];
const settled = await settledBeatMap(db, pending.map((p) => p.id));
const plan = new Map<number, { due: number[] }>();
for (const p of pending) {
const done = settled.get(p.id) || new Set<number>();
const due = offs.filter((off) => !done.has(off) && Number(p.starts_at_utc) - off * 60 <= nowSec);
if (due.length) plan.set(p.id, { due });
}
if (!plan.size) return [];
const rows = await listPendingReminderEventRows(db, guildId, [...plan.keys()]);
const smallest = Math.min(...offs);
const out: DueBeat[] = [];
for (const ev of rows) {
const info = plan.get(Number(ev.id));
if (!info) continue;
// Re-verify at fire time (the row was fetched fresh): still
// remindable — published, has a future start, legacy unsettled.
if (!ev || (ev.status !== 'open' && ev.status !== 'closed')) continue;
if (!ev.starts_at_utc || Number(ev.starts_at_utc) <= nowSec) continue;
if (ev.reminder_sent_at || ev.reminder_error) continue;
const sendOffset = Math.min(...info.due);
out.push({
ev,
offsetMin: sendOffset,
superseded: info.due.filter((o) => o !== sendOffset),
isLast: sendOffset === smallest,
});
}
return out;
}

/* ---------- Name & @ resolution ----------
 * Resolved per seat at send time: (a) the signups.discord_id
 * identity stamp (stamped on self signups) @s precisely; (b) with
 * no stamp, match the nickname against the bound server's known
 * users — a hit on the global name (users.username) or the server
 * nickname snapshot (user_guild_nicks) makes a candidate, and only
 * a unique candidate becomes <@id>; (c) ambiguous / not found
 * stays plain text. The candidate pool is limited to that server's
 * members (has a nickname snapshot, or users.guilds_json contains
 * the server id). */
async function memberPool(db: any, dgid: string) {
const pool = new Map(); // discord_id -> { globalName, nick}
if (!dgid) return pool;
const nicks = await listNicksByGuild(db, dgid).catch(() => []);
for (const r of nicks || []) {
pool.set(String(r.discord_id), { globalName: '', nick: String(r.nick || '')});
}
const users = await listUsersDirectory(db).catch(() => []);
for (const u of users || []) {
let member = pool.has(String(u.discord_id));
if (!member) {
try {
const gs = JSON.parse(u.guilds_json || '[]');
member = Array.isArray(gs) && gs.some((g) => String(g.id) === String(dgid));
} catch { /* unparseable -> not a member */}
}
if (!member) continue;
const cur = pool.get(String(u.discord_id)) || { globalName: '', nick: ''};
cur.globalName = String(u.username || '');
pool.set(String(u.discord_id), cur);
}
return pool;
}

function resolveUnique(pool: Map<string, { globalName: string; nick: string }>, nickname: string): string | null {
const hits = [];
for (const [id, u] of pool) {
if ((u.globalName && u.globalName === nickname) || (u.nick && u.nick === nickname)) hits.push(id);
}
return hits.length === 1? hits[0]: null;
}

/* Leader display name: creator_discord_id -> that server's
 * nickname (preferred) -> global name; legacy groupings with no
 * leader record -> the created_by text; failing that, the guild
 * name. */
export async function leaderDisplayName(db: any, ev: any, slug: string, dgid: string, guildName: string): Promise<string> {
const creatorDiscordId = ev.creator_user_id
  ? await getDiscordIdByUserId(db, Number(ev.creator_user_id)).catch(() => null)
  : null;
if (creatorDiscordId) {
const id = creatorDiscordId;
// Roster first: if the leader has entered this guild, their roster nickname is their display name in this guild's context.
const rm = await getGuildMember(db, ev.tenant, id).catch(() => null);
if (rm && String(rm.nick || '').trim()) return String(rm.nick).trim();
if (rm && String(rm.global_name || '').trim()) return String(rm.global_name).trim();
if (dgid) {
const nickRow = await getNickRow(db, id, dgid).catch(() => null);
if (nickRow && String(nickRow.nick || '').trim()) return String(nickRow.nick).trim();
}
const u = await getUsernameRow(db, id).catch(() => null);
if (u && String(u.username || '').trim()) return String(u.username).trim();
}
const cb = String(ev.created_by?? '').trim();
if (cb) return cb;
return guildName || '车头';
}

/* Compose the message: returns { content, embeds, userIds }
 * (userIds = the set of discord_ids actually <@>-ed, deduped).
 * Structure (embed card since the 2026-10-26 redesign; two lines
 * are user-mandated and frozen verbatim — the literals in the code
 * below — everything else was rewritten in a wuxia tone):
 *   content (plain-text header above the card, two lines):
 *     frozen line 1, then the grouping name in brackets.
 *   embed (theme-gold border; title = grouping name, linked to
 *     the detail page; thumbnail = the grouping's OG image):
 *     description: frozen line 2, then — only when a dungeon
 *       exists — a dungeon line.
 *     field "roster (occupied/total)": one line per occupied seat,
 *       in seat order: {i}. {<@id>|nickname}[(leader)][ - school][ healer mark]
 *     footer: either the still-missing-K line or the all-aboard line.
 * @s are inline in the roster lines — there is no separate @ line;
 * time is relative minutes only, no absolute-time line.
 * Token resolution ladder, unchanged from the old version:
 * (a) identity stamp; (b) unique match in this guild's roster;
 * (c) unique match server-wide; (d) plain text.
 * One person in two seats = two lines (by seat); allowed_mentions
 * ids still dedupe.
 * Leader marker: first, a seat whose resolution is exactly
 * creator_discord_id (the first, if several); failing that, fall
 * back to the unique seat whose nickname equals the header's
 * leader display name (legacy groupings without a creator record
 * carry that name as created_by — same definition); else none. */
export async function buildReminderMessage(db: any, ev: any, slug: string, nowSec: number, opts?: { customText?: string }) {
// Custom line: sanitized again here (callers may pass raw config);
// empty after sanitizing = the legacy card, unchanged.
const customText = opts && opts.customText ? neutralizeMentions(sanitizeReminderCustomText(opts.customText)) : '';
const dgid = await getReminderSetting(db, slug, 'discord_guild_id');
const t = await getTenantRow(db, slug).catch(() => null);
const guildName = t? String(t.guild_name || slug): slug;
const leader = await leaderDisplayName(db, ev, slug, dgid, guildName);
const roster = await rosterPool(db, slug);
const pool = await memberPool(db, dgid);
const seats = await listSignupSeatsForReminder(db, ev.id);
const creatorId = ev.creator_user_id
  ? (await getDiscordIdByUserId(db, Number(ev.creator_user_id)).catch(() => null)) || ''
  : '';
const parsed = [];
const userIds: string[] = [];
const pushUserIds: string[] = [];
for (const seat of seats) {
const nick = String(seat.nickname || '').trim();
if (!nick) continue;
const stamped = seat.discord_id ? String(seat.discord_id) : '';
const id = stamped || resolveUnique(roster, nick) || resolveUnique(pool, nick);
// Every beat @s everyone seated; push (last beat only) targets
// the same seated set. There is no check-in state to filter on.
const pinged = !!id;
if (id && pinged && !userIds.includes(id)) userIds.push(id);
if (id && !pushUserIds.includes(id)) pushUserIds.push(id);
parsed.push({
nick,
token: pinged && id ? `<@${id}>` : nick,
sect: String(seat.weapon || '').trim(),
isCreator: !!(creatorId && id && id === creatorId),
});
}
// Leader-marker placement: a creator resolution hit wins; else the unique same-name fallback; else no marker.
let leaderIdx = parsed.findIndex((p) => p.isCreator);
if (leaderIdx < 0) {
const sameName = parsed.map((p, i) => (p.nick === leader ? i : -1)).filter((i) => i >= 0);
if (sameName.length === 1) leaderIdx = sameName[0];
}
const rows = parsed.map((p, i) => {
let line = `${i + 1}. ${p.token}`;
if (i === leaderIdx) line += '（车头）';
if (p.sect) line += ` · ${p.sect}`;
if (p.sect === '牵丝·霖') line += ' ✚'; // The game's only healer school.
return line;
});
const occupied = rows.length;
const total = Number(ev.max_slots) || occupied; // Capacity matches the site's toGrouping: events.max_slots.
const mins = Math.max(1, Math.round((Number(ev.starts_at_utc) - nowSec) / 60));
// Header (plain-text content): frozen line 1 verbatim + the grouping-name line — the two key facts a plain-text reader gets first, visible above the card.
const content = [
`${leader} 发起了发车提醒：你准备好了吗？`,
`【${ev.title}】`,
].join('\n');
// Card body: frozen line 2 verbatim; the dungeon line in wuxia tone;
// then the admin's custom line (when set) as its own line.
const descLines = [`还有 ${mins} 分钟就发车咯，笨笨要加油哦！`];
if (ev.dungeon && String(ev.dungeon).trim()) descLines.push(`此行险地：${String(ev.dungeon).trim()}`);
if (customText) descLines.push(customText);
// The embed's title link is this guild's canonical car URL: a guild
// with a live custom domain (white-label tier B) links there — its
// own domain outranks the platform subdomain (tier A); everyone
// else keeps the main-host URL, byte-identical.
const subOrigin = await isGuildSubdomainEnabled(db, slug).catch(() => false)
  ? guildSubdomainOrigin(slug) : null;
const brandedOrigin = await guildCustomDomainOrigin(db, (await getGuildIdBySlug(db, slug).catch(() => null)) ?? 0).catch(() => null) || subOrigin;
const embed = {
title: String(ev.title || ''),
url: brandedOrigin ? `${brandedOrigin}/car/${ev.id}` : carDetailUrl(slug, ev.id),
color: REMINDER_EMBED_COLOR,
thumbnail: { url: carOgImageUrl(slug, ev.id) },
description: descLines.join('\n'),
fields: [{
name: `同行名册（${occupied}/${total}）`,
// With an empty roster the field value cannot be an empty string (Discord rejects it) — a placeholder line keeps the shape.
value: rows.length ? rows.join('\n') : '虚位以待，静候同道',
inline: false,
}],
footer: {
text: occupied < total
? `尚缺 ${total - occupied} 位同道未至，江湖路远，望速来同行哦`
: '全员到齐，拔寨启程！',
},
};
return { content, embeds: [embed], userIds, pushUserIds };
}

export async function postWebhook(webhook: string, content: string, userIds?: string[], parseTypes?: string[], identity?: any, embeds?: any[]) {
const body: any = {
content,
// Sender identity is per-guild: with a custom avatar, use the guild name + avatar URL; without one (identity=null) fall back to the platform default identity. Only identity fields change — never the copy.
username: (identity && identity.username) || REMINDER_USERNAME,
avatar_url: (identity && identity.avatarUrl) || REMINDER_AVATAR_URL,
allowed_mentions: { parse: parseTypes || [], users: userIds || []},
};
// Card (optional; only departure reminders pass one): omitting it means the payload has no embeds key — legacy callers (heirloom / test messages) keep their exact send shape.
if (Array.isArray(embeds) && embeds.length) body.embeds = embeds;
const ctl = new AbortController();
const timer = setTimeout(() => ctl.abort(), 8000);
try {
const r = await fetch(webhook, {
method: 'POST',
headers: { 'content-type': 'application/json'},
body: JSON.stringify(body),
signal: ctl.signal,
});
if (r.ok || r.status === 204) return { ok: true, status: r.status, error: ''};
let detail = '';
try { detail = (await r.text()).slice(0, 200);} catch { /* */}
const label = r.status === 429? 'Discord 限流 (429)': `Webhook 返回 ${r.status}`;
return { ok: false, status: r.status, error: detail? `${label}: ${detail}`: label};
} catch (e: any) {
return { ok: false, status: 0, error: 'Webhook 请求失败: ' + String(e && e.message || e).slice(0, 160)};
} finally {
clearTimeout(timer);
}
}

async function recordStatus(db: any, slug: string, st: { ok: boolean; error?: string; atSec: number; eventTitle?: string; test?: boolean }) {
const { ok, error, atSec, eventTitle, test } = st;
await setReminderSetting(db, slug, 'reminder_last_at', String(atSec));
await setReminderSetting(db, slug, 'reminder_last_status', test? (ok? 'test-ok': 'test-error'): (ok? 'ok': 'error'));
await setReminderSetting(db, slug, 'reminder_last_error', ok? '': String(error || '未知错误').slice(0, 300));
if (eventTitle) await setReminderSetting(db, slug, 'reminder_last_event', String(eventTitle).slice(0, 60));
}

/* Send one beat of a grouping's reminder and settle it:
 * success/failure lands in event_reminders for (event, offset);
 * a failed beat never blocks the later beats of the same grouping.
 * When every configured beat has settled, the legacy whole-grouping
 * marks follow (one success -> reminder_sent_at; all failed ->
 * reminder_error), so every existing "settled" predicate keeps
 * working. Push fires only on the LAST beat, to everyone seated.
 * Returns the send result. */
export async function sendReminderBeat(db: any, slug: string, ev: any, beat: { offsetMin: number; isLast?: boolean; superseded?: number[] }, cfg: any, nowSec: number, expoBase?: string) {
for (const off of beat.superseded || []) {
await markBeatError(db, ev.id, off, 'superseded');
}
const { content, embeds, userIds, pushUserIds } = await buildReminderMessage(db, ev, slug, nowSec, { customText: cfg && cfg.customText });
const identity = await webhookIdentity(db, slug).catch(() => null);
const res = await postWebhook(cfg.webhook, content, userIds, undefined, identity, embeds);
if (res.ok) {
await markBeatSent(db, ev.id, beat.offsetMin, nowSec);
} else {
await markBeatError(db, ev.id, beat.offsetMin, String(res.error || '发送失败').slice(0, 300));
// Site-wide error sink (audit A7): alongside the beat error, for the hub portal's unified board.
void logError(db, { source: 'reminder', name: 'WebhookError', message: String(res.error || '发送失败'), tenant: slug, context: { eventId: ev.id, offsetMin: beat.offsetMin } });
}
await recordStatus(db, slug, { ok: res.ok, error: res.error, atSec: nowSec, eventTitle: ev.title, test: false});
// Whole-grouping legacy settlement once all configured beats settled.
const offsets: number[] = cfg && Array.isArray(cfg.offsets) && cfg.offsets.length ? cfg.offsets : [beat.offsetMin];
const settledRows = await listSettledBeats(db, [ev.id]).catch(() => []);
const settledOffsets = new Set((settledRows || []).map((r: any) => Number(r.offset_min)));
if (offsets.every((o) => settledOffsets.has(o))) {
const anySent = (settledRows || []).some((r: any) => r.sent_at != null);
if (anySent) {
await markReminderSent(db, ev.id, nowSec);
} else if (!res.ok) {
await markReminderError(db, ev.id, String(res.error || '发送失败').slice(0, 300));
}
}
// App push channel: last beat only, everyone seated.
// Fully isolated: a push failure never changes settlement state.
if (beat.isLast) {
try { await sendDeparturePush(db, slug, ev, cfg, pushUserIds, nowSec, expoBase); } catch { /* Push failures are silent. */ }
}
return res;
}

/* Legacy single-beat entry (kept for callers/tests written against
 * the one-shot shape): the default 10-minute beat, first and last. */
export async function sendReminderForEvent(db: any, slug: string, ev: any, cfg: any, nowSec: number, expoBase?: string) {
const c = cfg && Array.isArray(cfg.offsets) ? cfg : { ...(cfg || {}), offsets: [REMINDER_LEAD_SEC / 60], customText: cfg ? cfg.customText : '' };
return sendReminderBeat(db, slug, ev, { offsetMin: REMINDER_LEAD_SEC / 60, isLast: true, superseded: [] }, c, nowSec, expoBase);
}
