// Live nickname display resolution: the name shown for a person in
// a guild is their nickname in the guild's bound Discord server
// (user_guild_nicks snapshot), resolved at display time — seats and
// roster rows keep their frozen snapshot only as fallback. Also
// pins the roster upsert: an empty incoming nick/global name never
// overwrites the stored snapshot. Real SQLite behind a D1-shaped
// double (node:sqlite), so the exact production SQL runs.
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { GroupingShell } from '../src/domains/groupings/graphql.ts';
import {
  liveNickMapForGuild, rosterDisplayName, upsertGuildMember, listGuildMembers,
} from '../src/domains/identity/index.ts';
import { createLoaders, liveNicksForTenant } from '../src/domains/platform/loaders.ts';
import { listRosterActivity } from '../src/domains/groupings/signups.ts';

function makeD1Double(db: DatabaseSync): D1Database {
  const prepare = (query: string) => {
    let params: unknown[] = [];
    const stmt: Record<string, unknown> = {
      bind(...values: unknown[]) { params = values; return stmt; },
      async run() {
        const r = db.prepare(query).run(...(params as never[]));
        return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
      },
      async first(column?: string) {
        const row = db.prepare(query).get(...(params as never[])) as Record<string, unknown> | undefined;
        if (!row) return null;
        return column ? row[column] : row;
      },
      async all() {
        return { success: true, results: db.prepare(query).all(...(params as never[])) };
      },
      async raw() {
        const rows = db.prepare(query).all(...(params as never[])) as Array<Record<string, unknown>>;
        return rows.map((row) => Object.values(row));
      },
    };
    return stmt;
  };
  return {
    prepare,
    async batch(statements: Array<{ run: () => Promise<unknown> }>) {
      const out = [];
      for (const s of statements) out.push(await s.run());
      return out;
    },
    async exec(query: string) { db.exec(query); return { count: 0, duration: 0 }; },
  } as unknown as D1Database;
}

const TENANT = 1030100001;
const DGID = '1198824071899644024';

function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE settings (tenant INTEGER NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL,
      PRIMARY KEY (tenant, key));
    CREATE TABLE user_guild_nicks (discord_id TEXT NOT NULL, guild_id TEXT NOT NULL,
      nick TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (discord_id, guild_id));
    CREATE TABLE guild_members (tenant INTEGER NOT NULL, discord_id TEXT NOT NULL,
      nick TEXT NOT NULL DEFAULT '', global_name TEXT NOT NULL DEFAULT '',
      updated_at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (tenant, discord_id));
    CREATE TABLE signups (id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL,
      nickname TEXT NOT NULL, uid TEXT NOT NULL, role TEXT NOT NULL DEFAULT '',
      weapon TEXT NOT NULL DEFAULT '', discord_id TEXT);
  `);
  sqlite.prepare('INSERT INTO settings VALUES (?, ?, ?)').run(TENANT, 'discord_guild_id', DGID);
  return { sqlite, db: makeD1Double(sqlite) };
}

describe('live nickname display resolution', () => {
  it('seat display overrides the frozen snapshot with the live server nick', async () => {
    const { sqlite, db } = makeDb();
    // Seat frozen at signup under the old name; nick snapshot moved on.
    sqlite.prepare('INSERT INTO signups VALUES (1, 10, ?, ?, ?, ?, ?)')
      .run('旧名字', 'u1', '输出', '鸣金', '111');
    // Empty nick snapshot: frozen seat string stays.
    sqlite.prepare('INSERT INTO signups VALUES (2, 10, ?, ?, ?, ?, ?)')
      .run('冻结名', 'u2', '输出', '鸣金', '222');
    // Placeholder seat, no stamp: untouched.
    sqlite.prepare('INSERT INTO signups VALUES (3, 10, ?, ?, ?, ?, NULL)')
      .run('占位', 'u3', '输出', '鸣金');
    sqlite.prepare('INSERT INTO user_guild_nicks VALUES (?, ?, ?, 0)').run('111', DGID, '服务器新昵称');
    sqlite.prepare('INSERT INTO user_guild_nicks VALUES (?, ?, ?, 0)').run('222', DGID, '');
    // Same person, different server: must not leak into this guild.
    sqlite.prepare('INSERT INTO user_guild_nicks VALUES (?, ?, ?, 0)').run('222', '999', '别的服务器名');

    const ctx = { env: { DB: db }, user: null, locale: 'zh-CN' } as never;
    const shell = new GroupingShell(ctx, { id: 10, tenant: TENANT, max_slots: 5 });
    const seats = await shell.genSeats();
    expect(seats.map((s: { nickname: string | null }) => s.nickname))
      .toEqual(['服务器新昵称', '冻结名', '占位', null, null]);
  });

  it('unbound guild keeps frozen seat names', async () => {
    const { sqlite, db } = makeDb();
    sqlite.prepare("DELETE FROM settings WHERE key = 'discord_guild_id'").run();
    sqlite.prepare('INSERT INTO signups VALUES (1, 10, ?, ?, ?, ?, ?)')
      .run('冻结名', 'u1', '输出', '鸣金', '111');
    sqlite.prepare('INSERT INTO user_guild_nicks VALUES (?, ?, ?, 0)').run('111', DGID, '服务器昵称');
    const ctx = { env: { DB: db }, user: null, locale: 'zh-CN' } as never;
    const seats = await new GroupingShell(ctx, { id: 10, tenant: TENANT, max_slots: 1 }).genSeats();
    expect(seats[0].nickname).toBe('冻结名');
  });

  it('roster display prefers live nick, then roster nick, then global name', async () => {
    const { sqlite, db } = makeDb();
    sqlite.prepare('INSERT INTO user_guild_nicks VALUES (?, ?, ?, 0)').run('111', DGID, '实时昵称');
    const live = await liveNickMapForGuild(db, TENANT);
    expect(rosterDisplayName(live, { discord_id: '111', nick: '旧名册名', global_name: 'Global' }))
      .toBe('实时昵称');
    expect(rosterDisplayName(live, { discord_id: '222', nick: '名册名', global_name: 'Global' }))
      .toBe('名册名');
    expect(rosterDisplayName(live, { discord_id: '333', nick: '', global_name: 'Global' }))
      .toBe('Global');
    expect(rosterDisplayName(live, { discord_id: '444', nick: '', global_name: '' })).toBe('');
  });

  it('loader path batches and returns only non-empty nicks', async () => {
    const { sqlite, db } = makeDb();
    sqlite.prepare('INSERT INTO user_guild_nicks VALUES (?, ?, ?, 0)').run('111', DGID, '甲');
    sqlite.prepare('INSERT INTO user_guild_nicks VALUES (?, ?, ?, 0)').run('222', DGID, '  ');
    const live = await liveNicksForTenant(createLoaders(db), TENANT, ['111', '222', '333', null, '111']);
    expect([...live.entries()]).toEqual([['111', '甲']]);
  });

  it('roster upsert with empty nick/global never overwrites the snapshot', async () => {
    const { db } = makeDb();
    await upsertGuildMember(db, TENANT, '111', '服务器昵称', 'GlobalName');
    // Touch path with a missing/empty snapshot fetch.
    await upsertGuildMember(db, TENANT, '111', '', '');
    let rows = await listGuildMembers(db, TENANT);
    expect(rows).toEqual([{ discord_id: '111', nick: '服务器昵称', global_name: 'GlobalName' }]);
    // A real new nick still lands; empty global keeps the old one.
    await upsertGuildMember(db, TENANT, '111', '新昵称', '');
    rows = await listGuildMembers(db, TENANT);
    expect(rows).toEqual([{ discord_id: '111', nick: '新昵称', global_name: 'GlobalName' }]);
  });

  it('roster activity counts signups and resolves the last sect per member', async () => {
    const { sqlite, db } = makeDb();
    sqlite.exec('CREATE TABLE events (id INTEGER PRIMARY KEY, tenant INTEGER NOT NULL)');
    sqlite.prepare('INSERT INTO events VALUES (10, ?)').run(TENANT);
    sqlite.prepare('INSERT INTO events VALUES (11, ?)').run(TENANT);
    sqlite.prepare('INSERT INTO events VALUES (12, 999)').run();
    const seat = sqlite.prepare('INSERT INTO signups VALUES (?, ?, ?, ?, ?, ?, ?)');
    seat.run(1, 10, '甲', 'u1', '输出', '鸣金', '111');
    seat.run(2, 11, '甲', 'u2', '输出', '裂石', '111');
    seat.run(3, 11, '乙', 'u3', '奶', '牵丝', '222');
    // Other guild's seat must not count toward this roster.
    seat.run(4, 12, '甲', 'u4', '输出', '破竹', '111');
    const rows = await listRosterActivity(db, TENANT);
    const byId = new Map(rows.map((r) => [r.discord_id, r]));
    expect(byId.get('111')).toMatchObject({ signup_count: 2, last_signup_id: 2, last_weapon: '裂石' });
    expect(byId.get('222')).toMatchObject({ signup_count: 1, last_signup_id: 3, last_weapon: '牵丝' });
  });
});
