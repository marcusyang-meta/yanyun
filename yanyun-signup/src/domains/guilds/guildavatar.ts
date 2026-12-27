// Custom guild avatars (admins upload directly; until the
// platform has an official logo, each guild uses its own). Image
// blobs are stored in a D1 table, guild_avatars (not R2: enabling
// it needs a dashboard action, and this surface must not depend
// on it); the main Worker's public read path
// /api/guilds/:slug/avatar serves the image (avatars are public
// brand images, like OG share images — anonymously readable).
// The GraphQL avatarUrl, the webhook sender identity, and OG card
// rendering all take this table as truth: an avatar means a URL
// exists; none means null / default fallback everywhere.

import { getGuildAvatarMetaRow, getGuildAvatarRow, putGuildAvatarRow, deleteGuildAvatarRow } from './guildAvatars.ts';
import { getTenantRow, getGuildIdBySlug } from './tenants.ts';
import { getSettingValue, setSettingValue, listSettingsByKey } from './settings.ts';

export const AVATAR_MAX_BYTES = 400 * 1024; // Stored-blob cap (the frontend already crops square and scales to <=512).
export const AVATAR_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const SITE_ORIGIN = 'https://yanyun.app'; // Same canonical-domain definition as worker.js SITE_URL.

/* ---------- Type sniffing: magic bytes only — never trust the client-declared content-type ---------- */
export function sniffAvatarType(buf: any): string | null {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
      b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'image/png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}

export async function sha256hex(bytes: any): Promise<string> {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const d = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/* Versioned path: ?v= is the first 8 chars of the content hash —
 * a new avatar changes the URL, so long caching never serves a
 * stale image; no avatar returns null (callers fall back to the
 * default brand surface). */
export function avatarPath(slug: string, hash: string | null | undefined): string | null {
  if (!hash) return null;
  return `/guilds/${encodeURIComponent(slug)}/avatar?v=${String(hash).slice(0, 8)}`;
}
export function avatarPublicUrl(slug: string, hash: string | null | undefined): string | null {
  const p = avatarPath(slug, hash);
  return p ? SITE_ORIGIN + p : null;
}

/* Metadata (no blob): the cheap query for GraphQL fields / webhook identity. */
export async function getGuildAvatarMeta(db: any, tenant: string) {
  const guildId = await getGuildIdBySlug(db, tenant).catch(() => null);
  if (guildId == null) return null;
  return getGuildAvatarMetaRow(db, guildId).catch(() => null);
}

/* Full row (with blob bytes): for the public image route. D1 reads BLOBs back as ArrayBuffer. */
export async function getGuildAvatar(db: any, tenant: string) {
  const guildId = await getGuildIdBySlug(db, tenant).catch(() => null);
  if (guildId == null) return null;
  return getGuildAvatarRow(db, guildId).catch(() => null);
}

export async function putGuildAvatar(db: any, tenant: string, contentType: string, bytes: any) {
  const hash = await sha256hex(bytes);
  const nowSec = Math.floor(Date.now() / 1000);
  const guildId = await getGuildIdBySlug(db, tenant).catch(() => null);
  if (guildId == null) throw new Error('guild not found');
  await putGuildAvatarRow(db, guildId, contentType, bytes, hash, nowSec);
  return { hash, updatedAt: nowSec };
}

export async function deleteGuildAvatar(db: any, tenant: string) {
  const guildId = await getGuildIdBySlug(db, tenant).catch(() => null);
  if (guildId == null) return;
  await deleteGuildAvatarRow(db, guildId);
}

/* ---------- Bound Discord server icon ----------
 * The guild identity chain: a custom upload wins; otherwise the
 * bound Discord server's icon (persisted at guild level in the
 * discord_guild_icon setting, refreshed whenever a member logs
 * in or the binding is made); otherwise null and clients render
 * their designed monogram. The icon hash arrives with the login
 * guild list (users/@me/guilds) — before this it lived only in
 * each user's guilds_json, so a guild with no upload had no mark
 * at all. Settings are the data layer here (tenant key/value,
 * same home as discord_guild_id itself). */
export const DISCORD_GUILD_ICON_KEY = 'discord_guild_icon';

/* Discord CDN icon URL; animated hashes (a_ prefix) serve as gif.
 * Both halves are validated — a stored value that is not a plain
 * snowflake + hash never becomes a URL. */
export function discordGuildIconUrl(serverId: string, hash: string): string | null {
  if (!/^\d{5,25}$/.test(serverId) || !/^[A-Za-z0-9_]+$/.test(hash)) return null;
  const ext = hash.startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/icons/${serverId}/${hash}.${ext}?size=128`;
}

/* The one avatarUrl resolution every guild surface shares:
 * custom upload > bound Discord server icon > null. `origin`
 * prefixes the custom-upload path (request origin on GraphQL
 * surfaces, the canonical site origin for webhooks). The admin
 * avatar-management surface deliberately does NOT use this — it
 * must see custom-only state to offer upload/replace/remove. */
export async function resolveGuildAvatarUrl(db: D1Database, slug: string, origin = ''): Promise<string | null> {
  const meta = await getGuildAvatarMeta(db, slug).catch(() => null);
  if (meta) return origin + avatarPath(slug, meta.hash);
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  if (guildId == null) return null;
  const [serverId, hash] = await Promise.all([
    getSettingValue(db, guildId, 'discord_guild_id').catch(() => ''),
    getSettingValue(db, guildId, DISCORD_GUILD_ICON_KEY).catch(() => ''),
  ]);
  return discordGuildIconUrl(String(serverId || ''), String(hash || ''));
}

/* Persist one guild's bound-server icon hash ('' clears it, e.g.
 * on unbind). Callers with request loaders invalidate the setting
 * cache themselves via setTenantSetting where that matters; this
 * is the plain data-layer write for login/bind paths. */
export async function setBoundServerIcon(db: D1Database, tenantId: number, hash: string): Promise<void> {
  await setSettingValue(db, tenantId, DISCORD_GUILD_ICON_KEY, /^[A-Za-z0-9_]*$/.test(hash) ? hash : '');
}

/* Login refresh: the viewer's Discord guild list carries every
 * server's current icon hash; stamp it onto each guild bound to
 * one of those servers (several guilds may share a server).
 * Unchanged hashes write nothing. Best-effort by contract —
 * callers swallow failures so login never blocks on branding. */
export async function recordBoundServerIcons(
  db: D1Database, servers: Array<{ id: string; icon?: string }>,
): Promise<void> {
  const byServer = new Map(servers.map((g) => [String(g.id), String(g.icon || '')]));
  if (!byServer.size) return;
  const [bindRows, iconRows] = await Promise.all([
    listSettingsByKey(db, 'discord_guild_id'),
    listSettingsByKey(db, DISCORD_GUILD_ICON_KEY).catch(() => []),
  ]);
  const current = new Map((iconRows || []).map((r) => [Number(r.tenant), String(r.value || '')]));
  const writes: Array<Promise<void>> = [];
  for (const r of bindRows || []) {
    const hash = byServer.get(String(r.value || ''));
    if (hash === undefined) continue;
    if (current.get(Number(r.tenant)) === hash) continue;
    writes.push(setBoundServerIcon(db, Number(r.tenant), hash));
  }
  await Promise.all(writes);
}

/* Webhook sender identity (shared by reminders and heirloom
 * postWebhook): with a resolved guild mark (custom upload or
 * bound-server icon) -> username = the guild's display name,
 * avatar_url = that mark; without one -> null, and the caller
 * falls back to the platform default identity (platform brand
 * name + OG hub image). */
export async function webhookIdentity(db: any, slug: string) {
  const avatarUrl = await resolveGuildAvatarUrl(db, slug, SITE_ORIGIN).catch(() => null);
  if (!avatarUrl) return null;
  const t = await getTenantRow(db, slug).catch(() => null);
  const name = t && String(t.guild_name || '').trim();
  return { username: name || undefined, avatarUrl };
}
