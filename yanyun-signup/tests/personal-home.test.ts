// Personal home acceptance (Viewer.personalHome): the signed-in
// root composition — find cars / my cars / past combat logs across
// the viewer's member guilds, guilds secondary.
//  - anonymous: personalHome is null (landing page stays);
//  - member of two guilds: find = open future cars with a free
//    seat the viewer is not in (full / closed / long-departed /
//    non-member-guild cars excluded), my = seated or led cars;
//  - past logs: uploaded-by-me and took-part parsed encounters in
//    member guilds whose combat-report surface is open; a guild
//    below tier (paygate OFF = absent) withholds its logs, and
//    non-member / failed rows never appear;
//  - copy is backend-served (title carries the viewer name).
// Real yoga + real resolvers + FakeDB routed by SQL shape (the
// recruit pattern).
import { describe, it, expect } from 'vitest';
import { yoga } from '../src/graphql.ts';

function eq(name: string, got: any, want: any) {
  expect(JSON.stringify(got) === JSON.stringify(want), `${name} — got=${JSON.stringify(got)} want=${JSON.stringify(want)}`).toBe(true);
}

function toRawRows(sqlText: string, rows: any[]) {
  if (!rows || !rows.length) return [];
  let cols: string[] | null = null;
  const m = /select\s+([\s\S]+?)\s+from\s/i.exec(sqlText);
  if (m) {
    const parts = m[1].split(',').map((x) => x.trim()).filter(Boolean);
    if (parts.length && parts.every((p) => !p.includes('(') && !p.includes(')'))) {
      cols = parts.map((p) => {
        const as = /\bas\s+"?([A-Za-z0-9_]+)"?\s*$/i.exec(p);
        if (as) return as[1];
        const clean = p.replace(/"/g, '');
        const dot = clean.lastIndexOf('.');
        return (dot >= 0 ? clean.slice(dot + 1) : clean).trim();
      });
      if (cols.some((c) => !c || c === '*')) cols = null;
    }
  }
  return rows.map((r) => (cols
    ? cols.map((c) => (r[c] === undefined ? null : r[c]))
    : Object.values(r)));
}

const DGID_A = '111111111111111111';
const DGID_B = '222222222222222222';
const DGID_C = '333333333333333333';
const GID = { alpha: 1030100001, beta: 1030100002, gamma: 1030100003 };
const ME = { userId: 2030100001, discordId: 'UME', name: '我', guilds: [DGID_A, DGID_B] };
const NOW = Math.floor(Date.now() / 1000);

function makeDb() {
  const tenants = [
    { id: GID.alpha, slug: 'alpha', guild_name: '甲百业', slogan: '', discord_webhook: '', recruit_open: 0, created_at: '2026-01-01 00:00:00' },
    { id: GID.beta, slug: 'beta', guild_name: '乙百业', slogan: '', discord_webhook: '', recruit_open: 0, created_at: '2026-01-01 00:00:00' },
    { id: GID.gamma, slug: 'gamma', guild_name: '丙百业', slogan: '', discord_webhook: '', recruit_open: 0, created_at: '2026-01-01 00:00:00' },
  ];
  const settings = new Map([
    [`${GID.alpha}|discord_guild_id`, DGID_A],
    [`${GID.beta}|discord_guild_id`, DGID_B],
    [`${GID.gamma}|discord_guild_id`, DGID_C],
  ]);
  const ev = (id: number, tenant: number, title: string, extra: any = {}) => ({
    id, tenant, title, type: 'daily', description: '', starts_at: null,
    meet_info: '', max_slots: 5, status: 'open', starts_at_utc: NOW + 86400,
    origin: '', created_by: '车头甲', manage_code: '', dungeon: '白裳殁天狼',
    creator_user_id: 2030100099, created_tz: null, ally_visible: 0,
    visitor_slots: 0, recurrence_id: null, ...extra,
  });
  const events = [
    ev(101, GID.alpha, '找车甲'),
    ev(102, GID.alpha, '满员车', { max_slots: 1 }),
    ev(103, GID.beta, '我的报名车'),
    ev(104, GID.alpha, '我带的车', { creator_user_id: ME.userId, recurrence_id: 1801 }),
    ev(105, GID.alpha, '已关闭车', { status: 'closed' }),
    ev(106, GID.alpha, '早就出发车', { starts_at_utc: NOW - 86400 }),
    ev(107, GID.gamma, '非成员车'),
    ev(108, GID.beta, '找车乙', { starts_at_utc: NOW + 3600 }),
    ev(109, GID.alpha, '打过的车', { status: 'completed', starts_at_utc: NOW - 3600 }),
    ev(110, GID.beta, '参加过的车', { status: 'completed', starts_at_utc: NOW - 7200 }),
    ev(111, GID.gamma, '丙业打过的车', { status: 'completed', starts_at_utc: NOW - 3600 }),
    ev(112, GID.alpha, '我已报名的固定车', {
      creator_user_id: ME.userId, recurrence_id: 1802, starts_at_utc: NOW + 2 * 86400,
    }),
    ev(113, GID.alpha, '下期自动报名的车', { recurrence_id: 1803, starts_at_utc: NOW + 8 * 86400 }),
  ];
  const signups = [
    { id: 1, event_id: 102, nickname: '别人', uid: 's1', weapon: '破竹·樽', discord_id: 'UOTHER', created_by_discord_id: 'UOTHER' },
    { id: 2, event_id: 103, nickname: '我', uid: 's2', weapon: '牵丝·玉', discord_id: 'UME', created_by_discord_id: 'UME' },
    { id: 3, event_id: 110, nickname: '我', uid: 's3', weapon: '牵丝·玉', discord_id: 'UME', created_by_discord_id: 'UME' },
    { id: 4, event_id: 112, nickname: '我', uid: 's4', weapon: '牵丝·玉', discord_id: 'UME', created_by_discord_id: 'UME' },
  ];
  const enc = (id: number, tenant: number, eventId: number, extra: any = {}) => ({
    id, tenant, event_id: eventId, uploader_user_id: 2030100099,
    boss_name: '离思赋', started_at_ms: (NOW - 3600) * 1000, duration_ms: 222600,
    result: 'kill', source: 'overlay', format_version: 1, model_version: 1,
    status: 'parsed', last_error: '', snapshot_json: '{}', actor_map_json: '{}',
    events_json: '[]', created_at: NOW - 3500, ...extra,
  });
  const encounters = [
    enc(201, GID.alpha, 109, { uploader_user_id: ME.userId }),
    enc(202, GID.beta, 110, { boss_name: '笃墨蝎', result: 'wipe' }),
    enc(203, GID.gamma, 111, { uploader_user_id: ME.userId }),
    enc(204, GID.alpha, 109, { status: 'failed', uploader_user_id: ME.userId }),
  ];
  // alpha entitled t2 (combat surface open); beta free (absent
  // while the paygate is off, so its logs are withheld).
  const entitlements = [
    { tenant: GID.alpha, plan: 't2', source: 'manual', current_period_end: null, past_due_since: null },
  ];
  const users = [
    { id: ME.userId, discord_id: 'UME', username: '我', guilds_json: '[]' },
    { id: 2030100099, discord_id: 'ULEAD', username: '车头甲', guilds_json: '[]' },
  ];

  function norm(sql: string) {
    return sql.replace(/"/g, '').replace(/\s+/g, ' ').trim();
  }
  const seenSql: string[] = [];
  function route(kind: string, rawSql: string, b: any[]) {
    const sql = norm(rawSql);
    seenSql.push(sql);
    if (/^INSERT INTO error_log/i.test(sql)) return { meta: { changes: 1 } };
    if (/^(INSERT|UPDATE|DELETE)/i.test(sql)) return { meta: { changes: 0 } };
    const first = (row: any) => (kind === 'first' ? (row ?? null) : { results: row ? [row] : [] });
    const all = (rows: any[]) => ({ results: rows });
    // Personal-home car read: open cars across member tenants with
    // seat facts (the repository SQL shape).
    if (/FROM events e/i.test(sql) && /signup_count/i.test(sql)) {
      const discordId = String(b[0]);
      const find = /max_slots - signup_count/i.test(sql);
      const tenantIds = b.slice(5, find ? -3 : -2).map(Number);
      const fromUtc = Number(b[b.length - (find ? 3 : 2)]);
      const rows = events
        .filter((e) => tenantIds.includes(e.tenant) && e.status === 'open'
          && (e.starts_at_utc == null || e.starts_at_utc >= fromUtc))
        .sort((x, y) => (x.starts_at_utc ?? 9999999999) - (y.starts_at_utc ?? 9999999999) || y.id - x.id)
        .map((e) => ({
          ...e,
          signup_count: signups.filter((s) => s.event_id === e.id).length,
          viewer_seated: signups.some((s) => s.event_id === e.id && s.discord_id === discordId) ? 1 : 0,
          viewer_reserved: [1801, 1802, 1803].includes(e.recurrence_id) ? 1 : 0,
          viewer_auto_signup: [1802, 1803].includes(e.recurrence_id) ? 1 : 0,
          viewer_series_leader: e.recurrence_id === 1801 ? 1 : 0,
        }));
      return all(rows.filter(e => find ? !e.viewer_seated && !e.viewer_reserved && e.signup_count < e.max_slots
        : /viewer_reserved = 1/.test(sql) ? e.viewer_reserved : e.viewer_seated));
    }
    // Personal-home log read: parsed encounters uploaded or seated.
    if (/FROM combat_encounters c/i.test(sql)) {
      const userId = Number(b[0]);
      const tenantIds = b.slice(1, -3).map(Number);
      const discordId = String(b[b.length - 2]);
      const rows = encounters
        .filter((c) => tenantIds.includes(c.tenant) && c.status === 'parsed'
          && (c.uploader_user_id === userId
            || signups.some((s) => s.event_id === c.event_id && s.discord_id === discordId)))
        .sort((x, y) => y.started_at_ms - x.started_at_ms || y.id - x.id)
        .map((c) => ({ ...c, uploaded_by_viewer: c.uploader_user_id === userId ? 1 : 0 }));
      return all(rows);
    }
    if (/FROM guild_entitlements/i.test(sql)) {
      return all(entitlements.filter((r) => b.map(Number).includes(r.tenant)));
    }
    if (/FROM tenants WHERE slug IN/i.test(sql)) return all(tenants.filter((t) => b.map(String).includes(t.slug)));
    if (/FROM tenants WHERE id IN/i.test(sql)) return all(tenants.filter((t) => b.map(Number).includes(t.id)));
    if (/FROM tenants WHERE slug/i.test(sql)) return first(tenants.find((t) => t.slug === b[0]));
    if (/FROM tenants/i.test(sql) && /id = \?/i.test(sql)) return first(tenants.find((t) => t.id === Number(b[0])));
    if (/FROM tenants/i.test(sql)) return all(tenants);
    if (/FROM settings/i.test(sql)) {
      if (/tenant IN/i.test(sql)) {
        const groups = [...sql.matchAll(/IN \(([^)]*)\)/gi)].map((g) => (g[1].match(/\?/g) || []).length);
        const tenantIds = b.slice(0, groups[0]).map(Number);
        const keys = b.slice(groups[0], groups[0] + (groups[1] || 0)).map(String);
        const rows: any[] = [];
        for (const [k, v] of settings) {
          const at = k.indexOf('|');
          if (tenantIds.includes(Number(k.slice(0, at))) && keys.includes(k.slice(at + 1))) {
            rows.push({ tenant: Number(k.slice(0, at)), key: k.slice(at + 1), value: v });
          }
        }
        return all(rows);
      }
      if (/key IN/i.test(sql)) {
        const rows: any[] = [];
        for (const key of b.map(String)) {
          const v = settings.get(`0|${key}`);
          if (v !== undefined) rows.push({ tenant: 0, key, value: v });
        }
        return all(rows);
      }
      const v = settings.get(`${b[0]}|${b[1]}`) ?? settings.get(`0|${b[0]}`);
      return first(v === undefined ? null : { value: v });
    }
    if (/FROM events WHERE id IN/i.test(sql)) return all(events.filter((e) => b.map(Number).includes(e.id)));
    if (/FROM events/i.test(sql)) return kind === 'first' ? null : all([]);
    if (/FROM signups WHERE event_id IN/i.test(sql)) {
      return all(signups.filter((s) => b.map(Number).includes(Number(s.event_id))).sort((x, y) => x.id - y.id));
    }
    if (/FROM signups/i.test(sql)) return kind === 'first' ? null : all([]);
    if (/FROM users/i.test(sql)) {
      if (/id IN/i.test(sql)) return all(users.filter((u) => b.map(Number).includes(u.id)));
      if (/discord_id IN/i.test(sql)) return all(users.filter((u) => b.map(String).includes(u.discord_id)));
      if (/discord_id = \?/i.test(sql)) return first(users.find((u) => u.discord_id === String(b[0])));
      if (/id = \?/i.test(sql)) return first(users.find((u) => u.id === Number(b[0])));
      return kind === 'first' ? (users[0] ?? null) : all(users);
    }
    if (/FROM user_guild_nicks/i.test(sql)) return kind === 'first' ? null : all([]);
    if (/FROM guild_members/i.test(sql)) return kind === 'first' ? null : all([]);
    if (/FROM guild_avatars/i.test(sql)) return kind === 'first' ? null : all([]);
    return kind === 'first' ? null : (kind === 'all' ? { results: [] } : { meta: { changes: 0 } });
  }
  function stmt(rawSql: string) {
    const q: any = {
      _binds: [] as any[],
      bind(...a: any[]) { this._binds = a; return this; },
      async raw() { const res = await this.all(); return toRawRows(rawSql, (res && res.results) || []); },
      async first() { return route('first', rawSql, this._binds); },
      async all() { return route('all', rawSql, this._binds); },
      async run() { return route('run', rawSql, this._binds); },
    };
    return q;
  }
  return {
    seenSql,
    prepare: (sql: string) => stmt(sql),
    async batch(stmts: any[]) { const out = []; for (const s of stmts) out.push(await s.run()); return out; },
  };
}

const db = makeDb();
const env = { DB: db, ASSETS: { fetch: async () => new Response('not found', { status: 404 }) } };

async function gql(query: string, user: any = null) {
  const ctx = { env, request: new Request('http://local/graphql'), user, locale: 'zh-CN', browserLocale: 'zh-CN', tz: 'Asia/Shanghai', executionCtx: undefined };
  const res = await yoga.fetch(new Request('http://local/graphql', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  }), ctx);
  return res.json();
}

const HOME_Q = `{ viewer { personalHomeNavLabel personalModeLabel guildModeLabel personalNavFindLabel personalNavReservedLabel personalNavLogsLabel guilds { slug viewerNick } personalHome {
  title findTitle logsTitle
  findCars { guildSlug metaText seatsText grouping { id title joinAction { seatIndex } } }
  myCars { guildSlug seatsText grouping { id title leaveAction { nickname } } }
  reservedCars { guildSlug metaText seatsText seriesStateText cancelReservedKind cancelReservedLabel grouping { id title joinAction { seatIndex } } }
  pastLogs { encounterId groupingId guildSlug bossName carTitle resultText sourceText metaText }
  page { joinLabel }
} } }`;

describe('personal home', () => {
  it('anonymous gets no personal home', async () => {
    const r: any = await gql(HOME_Q);
    eq('anonymous personalHome null', r.data?.viewer?.personalHome, null);
    eq('nav label still served', r.data?.viewer?.personalHomeNavLabel, '主页');
    eq('mode labels served', [r.data?.viewer?.personalModeLabel, r.data?.viewer?.guildModeLabel], ['个人', '百业']);
    eq('personal nav labels served', [r.data?.viewer?.personalNavFindLabel, r.data?.viewer?.personalNavReservedLabel, r.data?.viewer?.personalNavLogsLabel], ['组队大厅', '固定车', '战斗记录']);
  });

  it('member composition: find / my / logs across member guilds only', async () => {
    const r: any = await gql(HOME_Q, ME);
    const home = r.data?.viewer?.personalHome;
    eq('title carries viewer name', home?.title, '我 的主页');
    // One instance, one section: my fixed-series car lives in
    // reserved only, not duplicated into find.
    eq('find cars soonest first, full/closed/stale/non-member/reserved excluded',
      (home?.findCars || []).map((c: any) => c.grouping.title), ['找车乙', '找车甲']);
    eq('find car guilds', (home?.findCars || []).map((c: any) => c.guildSlug), ['beta', 'alpha']);
    eq('find car join action composed', home?.findCars?.[0]?.grouping?.joinAction?.seatIndex, 0);
    // Created but not signed up is joinable, not mine.
    eq('my cars seated only', (home?.myCars || []).map((c: any) => c.grouping.title),
      ['我的报名车', '我已报名的固定车']);
    // Reserved is the series view: every fixed series I lead,
    // seated or not — excluding seated ones left a single car.
    eq('reserved cars are every fixed series next instance',
      (home?.reservedCars || []).map((c: any) => c.grouping.title),
      ['我带的车', '我已报名的固定车', '下期自动报名的车']);
    eq('reserved meta names the series relationship',
      (home?.reservedCars?.[0]?.metaText || '').startsWith('固定车'), true);
    eq('reserved attendance is independent from the next opt-in',
      (home?.reservedCars || []).map((c: any) => c.seatsText), ['本期未报名 · 0/5', '本期已报名 · 1/5', '本期未报名 · 0/5']);
    eq('reserved series state and cancel semantics',
      (home?.reservedCars || []).map((c: any) => [c.seriesStateText, c.cancelReservedKind, c.cancelReservedLabel]),
      [
        ['我带队 · 下期自动报名未开启', 'stop', '停止每周固定'],
        ['下期自动报名已开启', 'auto', '关闭我的自动报名'],
        ['下期自动报名已开启', 'auto', '关闭我的自动报名'],
      ]);
    eq('reserved car still joinable in place',
      home?.reservedCars?.[0]?.grouping?.joinAction?.seatIndex, 0);
    eq('seated car leave action composed',
      (home?.myCars || []).find((c: any) => c.grouping.title === '我的报名车')?.grouping?.leaveAction?.nickname, '我');
    eq('past logs: only entitled-guild uploaded log survives',
      (home?.pastLogs || []).map((l: any) => l.encounterId), ['201']);
    eq('log source text', home?.pastLogs?.[0]?.sourceText, '我上传的');
    eq('log car title', home?.pastLogs?.[0]?.carTitle, '打过的车');
    eq('page copy bundle served', home?.page?.joinLabel, '报名');
    // The overdue-series backstop runs per member guild before the
    // car read, same as a guild list read: next week's fixed car
    // must surface here without a guild visit first.
    const recurrenceReads = (db as any).seenSql.filter((q: string) => /grouping_recurrences/i.test(q));
    eq('series backstop read per member guild', recurrenceReads.length >= 2, true);
  });
});
