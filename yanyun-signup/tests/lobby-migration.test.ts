import { readFileSync } from 'node:fs';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { expect, it } from 'vitest';
import { splitSqlStatements } from '../scripts/ci/schema-shape.mjs';

it('preserves public rides and guests and rejects private-only ride types', async () => {
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response("ok"); } }',
    d1Databases: { DB: 'lobby-migration' },
  }));
  try {
    const db = await mf.getD1Database('DB');
    async function migrate(file: string) {
      const sql = readFileSync(new URL('../migrations/' + file, import.meta.url), 'utf8');
      for (const stmt of splitSqlStatements(sql)) await db.prepare(stmt).run();
    }
    await migrate('0054_public_lobby.sql');
    await db.prepare("INSERT INTO lobby_rides VALUES ('old',1,'Run','Host',100,3)").run();
    await db.prepare("INSERT INTO lobby_guests VALUES ('old',2,'Guest')").run();
    await migrate('0055_lobby_ride_type.sql');
    expect(await db.prepare('SELECT capacity,ride_type,dungeon_id,nickname FROM lobby_rides JOIN lobby_guests ON ride=code').first())
      .toEqual({ capacity: 3, ride_type: null, dungeon_id: null, nickname: 'Guest' });
    const update = (type: string, dungeon: number | null) =>
      db.prepare('UPDATE lobby_rides SET ride_type=?, dungeon_id=?').bind(type, dungeon).run();
    for (const type of ['ACTIVITY', 'TOWER']) await expect(update(type, null)).rejects.toThrow(/CHECK/);
    await expect(update('EXPLORE', 2)).rejects.toThrow(/CHECK/);
    await update('TALENT', 2);
    await update('RACE', 2);
    await update('EXPLORE', null);
  } finally {
    await mf.dispose();
  }
}, 30000);
