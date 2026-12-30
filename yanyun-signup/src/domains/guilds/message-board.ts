/* Guild message board repository (P1): the guild_messages
 * entity's row operations. Every read and write is tenant-scoped —
 * a message id alone never crosses a guild boundary. Validation,
 * the member verdict and rate limits live in the GraphQL caller;
 * this file owns the statements only. */
import { sql } from 'drizzle-orm';
import { createDb, schema } from '../../db/client.ts';
import { mintPublicId } from '../platform/id-mint.ts';

const { guildMessages } = schema;
const col = (name: string) => sql.identifier(name);

/** Body cap in characters, enforced by the post mutation. */
export const MESSAGE_MAX_BODY = 500;
/** Page size of the member-facing board (newest first). */
export const MESSAGE_LIST_LIMIT = 50;

export interface GuildMessageRow {
  id: number;
  tenant: number;
  author_user_id: number;
  author_name: string;
  body: string;
  created_at: number;
}

const COLS = sql`${col('id')}, ${col('tenant')}, ${col('author_user_id')}, ${col('author_name')}, ${col('body')}, ${col('created_at')}`;

/** Newest-first messages of one guild. */
export async function listGuildMessages(
  d1: D1Database, tenant: number, limit = MESSAGE_LIST_LIMIT,
): Promise<GuildMessageRow[]> {
  const db = createDb(d1);
  const rows = await db.all<GuildMessageRow>(
    sql`SELECT ${COLS} FROM ${guildMessages}
        WHERE ${guildMessages.tenant} = ${tenant}
        ORDER BY ${guildMessages.id} DESC LIMIT ${limit}`,
  );
  return rows || [];
}

/** Insert one message; returns the stored row. */
export async function insertGuildMessage(
  d1: D1Database,
  row: { tenant: number; authorUserId: number; authorName: string; body: string; createdAt: number },
): Promise<GuildMessageRow> {
  const db = createDb(d1);
  const id = await mintPublicId(d1, 'guildMessage');
  await db.run(
    sql`INSERT INTO ${guildMessages} (${col('id')}, ${col('tenant')}, ${col('author_user_id')}, ${col('author_name')}, ${col('body')}, ${col('created_at')})
        VALUES (${id}, ${row.tenant}, ${row.authorUserId}, ${row.authorName}, ${row.body}, ${row.createdAt})`,
  );
  const stored = await db.get<GuildMessageRow>(
    sql`SELECT ${COLS} FROM ${guildMessages} WHERE ${guildMessages.id} = ${id}`,
  );
  if (!stored) throw new Error('guild message insert did not land');
  return stored;
}

/** One message of one guild; null when it does not exist THERE. */
export async function getGuildMessage(
  d1: D1Database, tenant: number, id: number,
): Promise<GuildMessageRow | null> {
  const db = createDb(d1);
  const row = await db.get<GuildMessageRow>(
    sql`SELECT ${COLS} FROM ${guildMessages}
        WHERE ${guildMessages.tenant} = ${tenant} AND ${guildMessages.id} = ${id}`,
  );
  return row ?? null;
}

/** Delete one message of one guild; true when a row went away. */
export async function deleteGuildMessage(
  d1: D1Database, tenant: number, id: number,
): Promise<boolean> {
  const db = createDb(d1);
  const r = await db.run(
    sql`DELETE FROM ${guildMessages}
        WHERE ${guildMessages.tenant} = ${tenant} AND ${guildMessages.id} = ${id}`,
  );
  const changes = (r as { meta?: { changes?: number } } | null)?.meta?.changes ?? 0;
  return changes > 0;
}
