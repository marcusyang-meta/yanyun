/* Platform announcement feed repository (P1 hot update): the
 * platform_announcements entity's row operations. Clients poll
 * the feed and compare `version` — derived from the newest row's
 * id + updated_at — so posting or editing a notice hot-updates
 * every client without an app release. Authoring is platform-
 * admin only (enforced in the GraphQL caller); reads are public
 * platform notices. */
import { sql } from 'drizzle-orm';
import { createDb, schema } from '../../db/client.ts';
import { mintPublicId } from './id-mint.ts';

const { platformAnnouncements } = schema;
const col = (name: string) => sql.identifier(name);

export const ANNOUNCEMENT_MAX_TITLE = 80;
export const ANNOUNCEMENT_MAX_BODY = 2000;
export const ANNOUNCEMENT_LIST_LIMIT = 20;
export const ANNOUNCEMENT_LEVELS = ['info', 'important'] as const;

export interface PlatformAnnouncementRow {
  id: number;
  title: string;
  body: string;
  level: string;
  author_user_id: number;
  created_at: number;
  updated_at: number;
}

const COLS = sql`${col('id')}, ${col('title')}, ${col('body')}, ${col('level')}, ${col('author_user_id')}, ${col('created_at')}, ${col('updated_at')}`;

/** Feed version stamp: moves on every post/edit/delete. */
export function announcementFeedVersion(rows: PlatformAnnouncementRow[]): string {
  if (!rows.length) return 'empty';
  const newest = rows.reduce((a, b) => (b.updated_at > a.updated_at || (b.updated_at === a.updated_at && b.id > a.id) ? b : a));
  return `${newest.id}:${newest.updated_at}:${rows.length}`;
}

/** Newest-first platform announcements. */
export async function listPlatformAnnouncements(
  d1: D1Database, limit = ANNOUNCEMENT_LIST_LIMIT,
): Promise<PlatformAnnouncementRow[]> {
  const db = createDb(d1);
  const rows = await db.all<PlatformAnnouncementRow>(
    sql`SELECT ${COLS} FROM ${platformAnnouncements}
        ORDER BY ${platformAnnouncements.updatedAt} DESC, ${platformAnnouncements.id} DESC LIMIT ${limit}`,
  );
  return rows || [];
}

/** Insert one announcement; returns the stored row. */
export async function insertPlatformAnnouncement(
  d1: D1Database,
  row: { title: string; body: string; level: string; authorUserId: number; at: number },
): Promise<PlatformAnnouncementRow> {
  const db = createDb(d1);
  const id = await mintPublicId(d1, 'platformAnnouncement');
  await db.run(
    sql`INSERT INTO ${platformAnnouncements} (${col('id')}, ${col('title')}, ${col('body')}, ${col('level')}, ${col('author_user_id')}, ${col('created_at')}, ${col('updated_at')})
        VALUES (${id}, ${row.title}, ${row.body}, ${row.level}, ${row.authorUserId}, ${row.at}, ${row.at})`,
  );
  const stored = await db.get<PlatformAnnouncementRow>(
    sql`SELECT ${COLS} FROM ${platformAnnouncements} WHERE ${platformAnnouncements.id} = ${id}`,
  );
  if (!stored) throw new Error('platform announcement insert did not land');
  return stored;
}

/** Delete one announcement; true when a row went away. */
export async function deletePlatformAnnouncement(
  d1: D1Database, id: number,
): Promise<boolean> {
  const db = createDb(d1);
  const r = await db.run(
    sql`DELETE FROM ${platformAnnouncements} WHERE ${platformAnnouncements.id} = ${id}`,
  );
  const changes = (r as { meta?: { changes?: number } } | null)?.meta?.changes ?? 0;
  return changes > 0;
}
