/* Live display-name resolution: the name shown for a person in a
 * guild is their nickname in the guild's bound Discord server
 * (user_guild_nicks snapshot, refreshed at login and lazily on
 * visit), resolved at display time — never the string frozen into
 * a seat or roster row when it was written. Roster nick/global
 * name and the seat snapshot remain fallbacks for members with no
 * snapshot (never logged in, unbound guild, empty nickname). */
import { getSettingValue } from '../guilds/settings.ts';
import { listNicksByGuild } from './users.ts';

/** discord_id -> non-empty trimmed server nickname for one guild's
 * bound Discord server; empty map when unbound or on read error. */
export async function liveNickMapForGuild(
  db: D1Database, tenantId: number,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const dgid = await getSettingValue(db, Number(tenantId), 'discord_guild_id').catch(() => '');
  if (!dgid) return out;
  const rows = await listNicksByGuild(db, dgid).catch(() => []);
  for (const r of rows || []) {
    const nick = String(r.nick || '').trim();
    if (nick) out.set(String(r.discord_id), nick);
  }
  return out;
}

/** Display name for one roster row: live server nickname first,
 * then the roster snapshot (nick, then global name). */
export function rosterDisplayName(
  liveNicks: Map<string, string>,
  row: { discord_id: string; nick?: string | null; global_name?: string | null },
): string {
  return liveNicks.get(String(row.discord_id))
    || String(row.nick || '').trim()
    || String(row.global_name || '').trim();
}
