/* ===================================================
 * Data-layer access (Repository) for the cross-guild network line
 * (P20 guild alliances; the P19 fill-in market was removed
 * 2026-12-28, its tables stay as lazy-deletion residue).
 *
 * Placement: this line's entities are guild-to-guild relations, so
 * the repositories live in the guilds domain; grouping facts
 * (events, seats) are read and written only through the groupings
 * repositories, never from SQL here.
 *
 * P20 symmetry rule: an alliance pair is stored ONCE, with the two
 * guild IDs in numeric order (guild_low < guild_high) — the
 * canonical pair key every function below derives via pairKey().
 * Sharing reads consult the CURRENT alliance status on every call,
 * so ending an alliance revokes sharing at read time; nothing here
 * caches a verdict.
 *
 * Rows keep snake_case keys; writes return D1 meta, same shape as
 * the other repositories. Status transitions carry their
 * still-in-state guard in the WHERE clause, so a raced second
 * transition reports changes = 0 instead of rewriting history.
 * =================================================== */
import { sql } from 'drizzle-orm';
import { createDb } from '../../db/client.ts';
import { guildAlliances } from './schema.ts';
import { mintPublicId } from '../platform/id-mint.ts';

const col = (name: string) => sql.identifier(name);

interface RunMeta {
  changes: number;
  last_row_id: number;
}

function metaOf(r: unknown): RunMeta {
  const m = (r as { meta?: { changes?: number; last_row_id?: number } } | null)?.meta;
  return { changes: m?.changes ?? 0, last_row_id: m?.last_row_id ?? 0 };
}

const nowSec = () => Math.floor(Date.now() / 1000);

/* ================= P20: alliances ================= */

export interface GuildAllianceRow {
  id: number;
  guild_low: number;
  guild_high: number;
  status: string;
  requested_by_tenant: number;
  requested_by_user_id: number;
  requested_by_name: string;
  created_at: number;
  responded_at: number | null;
  ended_at: number | null;
  ended_by_tenant: number;
}

const ALLIANCE_COLS = sql`${guildAlliances.id}, ${guildAlliances.guildLow}, ${guildAlliances.guildHigh}, ${guildAlliances.status}, ${guildAlliances.requestedByTenant}, ${guildAlliances.requestedByUserId}, ${guildAlliances.requestedByName}, ${guildAlliances.createdAt}, ${guildAlliances.respondedAt}, ${guildAlliances.endedAt}, ${guildAlliances.endedByTenant}`;

/** The canonical pair key: the two guild IDs in numeric order. */
export function alliancePairKey(a: number, b: number): { low: number; high: number } {
  return a < b ? { low: a, high: b } : { low: b, high: a };
}

/** The other side of a pair, from one guild's point of view. */
export function allianceOtherGuildId(row: GuildAllianceRow, guildId: number): number {
  return row.guild_low === guildId ? row.guild_high : row.guild_low;
}

export async function insertAlliance(
  d1: D1Database,
  row: { fromTenant: number; toTenant: number; requestedByUserId: number; requestedByName: string; at: number },
): Promise<number> {
  const { low, high } = alliancePairKey(row.fromTenant, row.toTenant);
  const db = createDb(d1);
  const id = await mintPublicId(d1, 'alliance');
  await db.run(
    sql`INSERT INTO ${guildAlliances} (${col('id')}, ${col('guild_low')}, ${col('guild_high')}, ${col('requested_by_tenant')}, ${col('requested_by_user_id')}, ${col('requested_by_name')}, ${col('created_at')})
        VALUES (${id}, ${low}, ${high}, ${row.fromTenant}, ${row.requestedByUserId}, ${row.requestedByName}, ${row.at})`,
  );
  return id;
}

export async function getAllianceById(
  d1: D1Database, id: number,
): Promise<GuildAllianceRow | null> {
  const db = createDb(d1);
  const row = await db.get<GuildAllianceRow>(
    sql`SELECT ${ALLIANCE_COLS} FROM ${guildAlliances} WHERE ${guildAlliances.id} = ${id}`,
  );
  return row ?? null;
}

/** The pair's live (pending/active) relation, if one exists. */
export async function getLiveAllianceBetween(
  d1: D1Database, a: number, b: number,
): Promise<GuildAllianceRow | null> {
  const { low, high } = alliancePairKey(a, b);
  const db = createDb(d1);
  const row = await db.get<GuildAllianceRow>(
    sql`SELECT ${ALLIANCE_COLS} FROM ${guildAlliances}
        WHERE ${guildAlliances.guildLow} = ${low} AND ${guildAlliances.guildHigh} = ${high}
          AND ${guildAlliances.status} IN ('pending', 'active')`,
  );
  return row ?? null;
}

/** The ACTIVE relation between two guilds, if one exists — THE sharing
 * verdict, consulted at read time on every shared read/signup. */
export async function getActiveAllianceBetween(
  d1: D1Database, a: number, b: number,
): Promise<GuildAllianceRow | null> {
  const { low, high } = alliancePairKey(a, b);
  const db = createDb(d1);
  const row = await db.get<GuildAllianceRow>(
    sql`SELECT ${ALLIANCE_COLS} FROM ${guildAlliances}
        WHERE ${guildAlliances.guildLow} = ${low} AND ${guildAlliances.guildHigh} = ${high}
          AND ${guildAlliances.status} = 'active'`,
  );
  return row ?? null;
}

/** Alliance list cap (browse surface). */
export const ALLIANCE_LIST_LIMIT = 100;

/** Every live relation touching one guild (its alliance page). */
export async function listAlliancesForGuild(
  d1: D1Database, guildId: number, limit: number = ALLIANCE_LIST_LIMIT,
): Promise<GuildAllianceRow[]> {
  const db = createDb(d1);
  const rows = await db.all<GuildAllianceRow>(
    sql`SELECT ${ALLIANCE_COLS} FROM ${guildAlliances}
        WHERE (${guildAlliances.guildLow} = ${guildId} OR ${guildAlliances.guildHigh} = ${guildId})
          AND ${guildAlliances.status} IN ('pending', 'active')
        ORDER BY ${guildAlliances.id} DESC LIMIT ${limit}`,
  );
  return rows || [];
}

/** Guild IDs of the guilds ACTIVELY allied with this one (the
 * sharing scope for ally-visible groupings; read fresh on every call). */
export async function listActiveAllyIds(
  d1: D1Database, guildId: number,
): Promise<number[]> {
  const rows = await listAlliancesForGuild(d1, guildId);
  return rows.filter((r) => r.status === 'active').map((r) => allianceOtherGuildId(r, guildId));
}

/** Target side settles a pending invitation. Guards: still pending
 * AND the responder is not the requesting side. */
export async function respondAlliance(
  d1: D1Database, id: number, responderTenant: number, accept: boolean, at: number,
): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(
    sql`UPDATE ${guildAlliances}
        SET ${col('status')} = ${accept ? 'active' : 'rejected'}, ${col('responded_at')} = ${at}
        WHERE ${col('id')} = ${id} AND ${col('status')} = 'pending'
          AND ${col('requested_by_tenant')} != ${responderTenant}
          AND (${col('guild_low')} = ${responderTenant} OR ${col('guild_high')} = ${responderTenant})`,
  );
  return metaOf(r);
}

/** Either side dissolves an active alliance (read-time revocation
 * does the rest — no sharing rows exist to clean up). */
export async function endAlliance(
  d1: D1Database, id: number, byTenant: number, at: number,
): Promise<RunMeta> {
  const db = createDb(d1);
  const r = await db.run(
    sql`UPDATE ${guildAlliances}
        SET ${col('status')} = 'ended', ${col('ended_at')} = ${at}, ${col('ended_by_tenant')} = ${byTenant}
        WHERE ${col('id')} = ${id} AND ${col('status')} = 'active'
          AND (${col('guild_low')} = ${byTenant} OR ${col('guild_high')} = ${byTenant})`,
  );
  return metaOf(r);
}

export { nowSec as networkNowSec };
