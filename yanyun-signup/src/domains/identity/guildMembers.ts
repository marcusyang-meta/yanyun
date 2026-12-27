/* guild_members repository: per-guild roster — distinct from the
 * per-Discord-server users/user_guild_nicks (two guilds may bind the same
 * server with different rosters). Rows keep snake_case keys. */
import { sql } from 'drizzle-orm';
import { createDb, schema } from '../../db/client.ts';

const { guildMembers } = schema;
const col = (name: string) => sql.identifier(name);

export interface GuildMemberRow {
  discord_id: string;
  nick: string;
  global_name: string;
}

/* ---------- Reads / writes ---------- */

export async function upsertGuildMember(
  d1: D1Database, tenant: number, discordId: string, nick: string, globalName: string,
): Promise<void> {
  const db = createDb(d1);
  const now = Math.floor(Date.now() / 1000);
  // An empty incoming nick/global name means "not fetched this
  // time", never "cleared": preserve the stored snapshot instead
  // of overwriting it with '' (the roster touch path passes ''
  // whenever the nick snapshot is missing or stale-empty).
  await db.run(
    sql`INSERT INTO ${guildMembers} (${col('tenant')}, ${col('discord_id')}, ${col('nick')}, ${col('global_name')}, ${col('updated_at')})
        VALUES (${tenant}, ${discordId}, ${nick}, ${globalName}, ${now})
        ON CONFLICT (${col('tenant')}, ${col('discord_id')}) DO UPDATE SET
          ${col('nick')} = CASE WHEN excluded.nick = '' THEN ${guildMembers.nick} ELSE excluded.nick END,
          ${col('global_name')} = CASE WHEN excluded.global_name = '' THEN ${guildMembers.globalName} ELSE excluded.global_name END,
          ${col('updated_at')} = excluded.updated_at`,
  );
}

export async function listGuildMembers(d1: D1Database, tenant: number): Promise<GuildMemberRow[]> {
  const db = createDb(d1);
  const rows = await db.all<GuildMemberRow>(
    sql`SELECT ${col('discord_id')}, ${col('nick')}, ${col('global_name')} FROM ${guildMembers} WHERE ${col('tenant')} = ${tenant}`,
  );
  return rows || [];
}

export async function getGuildMember(
  d1: D1Database, tenant: number, discordId: string,
): Promise<{ nick: string; global_name: string } | null> {
  const db = createDb(d1);
  const row = await db.get<{ nick: string; global_name: string }>(
    sql`SELECT ${col('nick')}, ${col('global_name')} FROM ${guildMembers} WHERE ${col('tenant')} = ${tenant} AND ${col('discord_id')} = ${discordId}`,
  );
  return row ?? null;
}

export async function hasGuildMember(
  d1: D1Database, tenant: number, discordId: string,
): Promise<boolean> {
  const db = createDb(d1);
  const row = await db.get<{ discord_id: string }>(
    sql`SELECT ${col('discord_id')} FROM ${guildMembers} WHERE ${col('tenant')} = ${tenant} AND ${col('discord_id')} = ${discordId}`,
  );
  return !!row;
}

/** One user's roster rows across all guilds (export + deletion cascade). */
export async function listGuildMembersByUser(
  d1: D1Database, discordId: string,
): Promise<Array<{ tenant: number; nick: string; global_name: string }>> {
  const db = createDb(d1);
  const rows = await db.all<{ tenant: number; nick: string; global_name: string }>(
    sql`SELECT ${col('tenant')}, ${col('nick')}, ${col('global_name')} FROM ${guildMembers} WHERE ${col('discord_id')} = ${discordId}`,
  );
  return rows || [];
}


interface RunMeta {
  changes: number;
  last_row_id: number;
}

function metaOf(r: unknown): RunMeta {
  const m = (r as { meta?: { changes?: number; last_row_id?: number } } | null)?.meta;
  return { changes: m?.changes ?? 0, last_row_id: m?.last_row_id ?? 0 };
}

export async function deleteGuildMembersByUser(d1: D1Database, discordId: string): Promise<number> {
  const db = createDb(d1);
  const r = await db.run(sql`DELETE FROM ${guildMembers} WHERE ${col('discord_id')} = ${discordId}`);
  return metaOf(r).changes;
}

export interface GuildMemberTenantRow extends GuildMemberRow { tenant: number }

/* Batch reads for the per-request roster/member loaders. Rows carry
 * tenant so the loader can group/exact-map; single-tenant consumers
 * keep using listGuildMembers/getGuildMember shapes. */
export async function listGuildMembersByTenants(
  d1: D1Database, tenants: number[],
): Promise<GuildMemberTenantRow[]> {
  if (!tenants.length) return [];
  const db = createDb(d1);
  const idList = sql.join(tenants.map((t) => sql`${t}`), sql`, `);
  const rows = await db.all<GuildMemberTenantRow>(
    sql`SELECT ${col('tenant')}, ${col('discord_id')}, ${col('nick')}, ${col('global_name')} FROM ${guildMembers} WHERE ${col('tenant')} IN (${idList})`,
  );
  return rows || [];
}

export async function listGuildMembersByPairs(
  d1: D1Database,
  pairs: { tenant: number; discordId: string }[],
): Promise<GuildMemberTenantRow[]> {
  if (!pairs.length) return [];
  const db = createDb(d1);
  const tenantList = sql.join([...new Set(pairs.map((p) => p.tenant))].map((t) => sql`${t}`), sql`, `);
  const discordList = sql.join([...new Set(pairs.map((p) => p.discordId))].map((d) => sql`${d}`), sql`, `);
  const rows = await db.all<GuildMemberTenantRow>(
    sql`SELECT ${col('tenant')}, ${col('discord_id')}, ${col('nick')}, ${col('global_name')} FROM ${guildMembers} WHERE ${col('tenant')} IN (${tenantList}) AND ${col('discord_id')} IN (${discordList})`,
  );
  return rows || [];
}
