// Public rides have no tenant, Discord roster, guild short link or private event ID.
// The host occupies one seat and only the host may read guest-supplied game names.
import { and, eq, sql } from 'drizzle-orm';
import { createDb } from '../../db/client.ts';
import { lobbyGuests as guests, lobbyRides as rides } from './schema.ts';

export type PublicRideType = NonNullable<typeof rides.$inferSelect.rideType>;

export async function lobbyPage(d1: D1Database, viewer: number | null, now: number, mine: boolean, after?: string) {
  const db = createDb(d1);
  const cursor = after?.match(/^(\d{10}):([0-9a-f-]{36})$/);
  if ((after && !cursor) || (mine && !viewer)) return [];
  const seek = cursor ? sql`AND (departure,code) > (${Number(cursor[1])},${cursor[2]})` : sql``;
  const rows = await db.all<{
    code: string; title: string; host: string; departure: number; capacity: number;
    rideType: PublicRideType | null; dungeonId: number | null;
    guestNames: string; hosting: number; joined: number; occupied: number;
  }>(sql`SELECT code,title,host,departure,capacity, ride_type AS rideType, dungeon_id AS dungeonId, owner_id IS ${viewer} AS hosting,
    CASE WHEN owner_id = ${viewer} THEN
      (SELECT json_group_array(nickname) FROM ${guests} WHERE ride=code)
      ELSE '[]' END AS guestNames,
    1 + (SELECT count(*) FROM ${guests} WHERE ride=code) AS occupied,
    EXISTS (SELECT 1 FROM ${guests} WHERE ride=code AND user_id=${viewer}) AS joined
    FROM ${rides} WHERE departure > ${now} ${seek}
    ${mine ? sql`AND (hosting OR joined)` : sql``}
    ORDER BY departure,code LIMIT 21`);
  return rows.slice(0, 20).map((r, i) => ({
    ...r, hosting: !!r.hosting, joined: !!r.joined, guestNames: JSON.parse(r.guestNames),
    next: i === 19 && rows.length > 20 ? r.departure + ':' + r.code : null,
  }));
}

export async function publishRide(d1: D1Database, owner: number, now: number, title: string, host: string, departure: number, capacity: number,
  rideType: PublicRideType | null = null, dungeonId: number | null = null) {
  const code = crypto.randomUUID();
  const result = await createDb(d1).run(sql`INSERT INTO ${rides} (code,owner_id,title,host,departure,capacity,ride_type,dungeon_id)
    SELECT ${code},${owner},${title},${host},${departure},${capacity},${rideType},${dungeonId}
    WHERE (SELECT count(*) FROM ${rides} WHERE owner_id=${owner} AND departure>${now}) < 3
    AND NOT EXISTS (SELECT 1 FROM ${rides} WHERE owner_id=${owner} AND departure=${departure})`);
  return result.meta.changes ? code : null;
}

export async function joinRide(d1: D1Database, user: number, code: string, nickname: string, now: number) {
  // Capacity, ownership, departure and uniqueness are checked in the same write.
  const result = await createDb(d1).run(sql`INSERT OR IGNORE INTO ${guests} (ride,user_id,nickname)
    SELECT code,${user},${nickname} FROM ${rides}
    WHERE code=${code} AND owner_id != ${user} AND departure>${now}
    AND 1 + (SELECT count(*) FROM ${guests} WHERE ride=code) < capacity`);
  return result.meta.changes === 1;
}

export async function exitRide(d1: D1Database, user: number, code: string, cancel: boolean) {
  const db = createDb(d1);
  const result = cancel
    ? await db.delete(rides).where(and(eq(rides.code, code), eq(rides.ownerId, user))).run()
    : await db.delete(guests).where(and(eq(guests.ride, code), eq(guests.userId, user))).run();
  return result.meta.changes === 1;
}

export async function forgetLobbyUser(d1: D1Database, user: number) {
  const db = createDb(d1);
  await db.batch([db.delete(guests).where(eq(guests.userId, user)), db.delete(rides).where(eq(rides.ownerId, user))]);
}

export async function exportLobbyUser(d1: D1Database, user: number) {
  const db = createDb(d1);
  const hosted = await db.select({ title: rides.title, host: rides.host, departure: rides.departure, capacity: rides.capacity })
    .from(rides).where(eq(rides.ownerId, user));
  const joined = await db.select({ nickname: guests.nickname, departure: rides.departure, title: rides.title })
    .from(guests).innerJoin(rides, eq(guests.ride, rides.code)).where(eq(guests.userId, user));
  return { hosted, joined };
}

export async function lobbyDeparture(d1: D1Database, code: string) {
  const row = await createDb(d1).select({ departure: rides.departure }).from(rides).where(eq(rides.code, code)).get();
  return row?.departure;
}
