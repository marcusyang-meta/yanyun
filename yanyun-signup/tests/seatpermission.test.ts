// Seat-modify permission acceptance: real yoga + graphql.ts
// resolvers + FakeDB (in-memory tables).
// Rule (marcus ruling): a seat may be modified — cancelled
// (leaveGrouping) or its sect changed (updateSeatWeapon) — only
// by the car's leader, the seated member themselves, or the
// person who proxy-signed them up (signups.created_by_discord_id,
// migration 0048). The platform super-admin car-management lane
// (PR #132) also passes, including from outside the guild. A
// guild admin/officer who is not the leader does NOT pass.
// Coverage: the pure verdict -> join signer stamps (self/proxy)
// -> leave + change-sect matrices (leader / self / proxy /
// random member / guild admin / super admin / legacy null
// signer) -> Seat.actions presence matching the verdict.
import { describe, it, expect, beforeEach } from 'vitest';
import { yoga } from '../src/graphql.ts';
import {
  seatModifyVerdict, getSeatModifyVerdict,
} from '../src/domains/platform/graphql-base.ts';

function check(name: string, ok: boolean, extra = '') {
  expect(ok, extra ? `${name} — ${extra}` : name).toBe(true);
}
function eq(name: string, got: unknown, want: unknown) {
  check(name, got === want, `got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
}

/* ---------------- pure verdict ---------------- */
describe('seatModifyVerdict', () => {
  const seat = { discord_id: 'OWNER', created_by_discord_id: 'PROXY' };
  const ctx = (over: Record<string, unknown> = {}) => ({
    isLeader: false, isPlatformAdmin: false, isOmniscient: false,
    viewerDiscordId: 'RANDOM', ...over,
  });

  it('leader, owner, proxy signer, platform admin pass; random member does not', () => {
    eq('leader', seatModifyVerdict(ctx({ isLeader: true }), seat).canModify, true);
    eq('owner', seatModifyVerdict(ctx({ viewerDiscordId: 'OWNER' }), seat).canModify, true);
    eq('proxy signer', seatModifyVerdict(ctx({ viewerDiscordId: 'PROXY' }), seat).canModify, true);
    eq('platform admin', seatModifyVerdict(ctx({ isPlatformAdmin: true }), seat).canModify, true);
    eq('random member', seatModifyVerdict(ctx(), seat).canModify, false);
    eq('anonymous', seatModifyVerdict(ctx({ viewerDiscordId: '' }), seat).canModify, false);
  });

  it('markers name the lane that passed', () => {
    const v = seatModifyVerdict(ctx({ viewerDiscordId: 'PROXY' }), seat);
    eq('isProxySigner', v.isProxySigner, true);
    eq('isSelf false for proxy', v.isSelf, false);
    eq('isLeader false for proxy', v.isLeader, false);
  });

  it('a null signer stamp (pre-0048 row) matches nobody', () => {
    const legacy = { discord_id: 'OWNER', created_by_discord_id: null };
    eq('would-be proxy denied', seatModifyVerdict(ctx({ viewerDiscordId: 'PROXY' }), legacy).canModify, false);
    eq('owner still passes', seatModifyVerdict(ctx({ viewerDiscordId: 'OWNER' }), legacy).canModify, true);
    eq('leader still passes', seatModifyVerdict(ctx({ isLeader: true }), legacy).canModify, true);
  });

  it('an unstamped seat (no owner) is leader/platform only', () => {
    const placeholder = { discord_id: null, created_by_discord_id: 'PROXY' };
    eq('proxy signer passes', seatModifyVerdict(ctx({ viewerDiscordId: 'PROXY' }), placeholder).canModify, true);
    eq('random denied', seatModifyVerdict(ctx(), placeholder).canModify, false);
  });
});

/* ---------------- FakeDB: in-memory tables routed by SQL shape ---------------- */
const SLUG = 'seatpermtest';
const GID = 1030100001;
// U1 leader, U2 seat owner, U3 proxy signer, U4 random member,
// U5 guild admin (not leader), U6 platform admin (member),
// U7 platform admin (not a guild member), U8 second owner.
const UID: Record<string, number> = {};
const users: any[] = [];
const MEMBER_SERVERS = JSON.stringify([{ id: 'G123', name: 'G', permissions: '0', owner: false }]);
const ADMIN_SERVERS = JSON.stringify([{ id: 'G123', name: 'G', permissions: '8', owner: false }]);
for (let i = 1; i <= 8; i++) {
  UID['U' + i] = 2030100000 + i;
  users.push({
    id: UID['U' + i], discord_id: 'U' + i, username: '队员' + i,
    guilds_json: i === 5 ? ADMIN_SERVERS : MEMBER_SERVERS,
  });
}
const tables: any = { events: [], signups: [], guild_members: [], users, mint: new Map() };
const tenants = [{ id: GID, slug: SLUG, guild_name: '座位权限测试百业', slogan: '', announcement: '' }];
const settings = new Map([[`${GID}|discord_guild_id`, 'G123']]);
let nextId = 100;
const unknownSql = new Set<string>();

function toRawRows(sqlText, rows) {
  if (!rows || !rows.length) return [];
  let cols = null;
  const m = /select\s+([\s\S]+?)\s+from\s/i.exec(sqlText);
  if (m) {
    const parts = m[1].split(',').map((s) => s.trim()).filter(Boolean);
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

function insertRow(table, cols, vals) {
  const row = { id: nextId++ };
  cols.forEach((c, i) => { row[c] = vals[i]; });
  (tables[table] ||= []).push(row);
  return row;
}
function parseInsert(sql) {
  const m = sql.match(/INSERT INTO (\w+) \(([^)]+)\)/);
  if (!m) return null;
  return { table: m[1], cols: m[2].split(',').map((x) => x.trim()) };
}
function splitTokens(body, binds) {
  const toks: string[] = [];
  let cur = '', inQ = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (inQ) {
      cur += ch;
      if (ch === "'") { if (body[i + 1] === "'") { cur += "'"; i++; } else inQ = false; }
    } else if (ch === "'") { inQ = true; cur += ch; }
    else if (ch === ',') { toks.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  if (cur.trim()) toks.push(cur.trim());
  let bi = 0;
  return toks.map((t) => {
    if (t === '?') return binds[bi++];
    if (/^'.*'$/s.test(t)) return t.slice(1, -1).replace(/''/g, "'");
    if (/^NULL$/i.test(t)) return null;
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    return t;
  });
}
function parseValues(sql, binds) {
  const vm = sql.match(/VALUES\s*\(([\s\S]*?)\)\s*(?:ON CONFLICT|RETURNING|$|;)/);
  if (vm) return splitTokens(vm[1], binds);
  const alt = sql.match(/VALUES\s*\(([\s\S]*)\)/);
  return alt ? splitTokens(alt[1], binds) : null;
}

function stmt(sql) {
  sql = sql.replace(/"/g, '').replace(/settings\./g, '');
  const q = {
    _binds: [] as any[],
    bind(...a) { this._binds = a; return this; },
    async raw() { const res = await this.all(); return toRawRows(sql, (res && res.results) || []); },
    async first() { const res = await this.all(); return (res.results && res.results[0]) || null; },
    async all() {
      const b = this._binds;
      if (/INSERT INTO id_mint_counters/.test(sql)) {
        const key = `${b[0]}|${b[1]}`;
        const seq = (tables.mint.get(key) || 0) + 1;
        tables.mint.set(key, seq);
        return { results: [{ seq }] };
      }
      if (/FROM tenants\s+WHERE (?:tenants\.)?slug IN/.test(sql)) return { results: tenants.filter((t) => b.map(String).includes(t.slug)) };
      if (/FROM tenants\s+WHERE (?:tenants\.)?id IN/.test(sql)) return { results: tenants.filter((t) => b.map(Number).includes(t.id)) };
      if (/FROM settings\s+WHERE tenant = 0 AND key IN/.test(sql)) {
        const rows = [];
        for (const key of b.map(String)) {
          const v = settings.get(`0|${key}`);
          if (v !== undefined) rows.push({ tenant: 0, key, value: v });
        }
        return { results: rows };
      }
      if (/FROM settings\s+WHERE tenant IN/.test(sql)) {
        const groups = [...sql.matchAll(/IN \(([^)]*)\)/gi)].map((g) => (g[1].match(/\?/g) || []).length);
        const tenantIds = b.slice(0, groups[0]).map(Number);
        const keys = b.slice(groups[0], groups[0] + (groups[1] || 0)).map(String);
        const rows = [];
        for (const [k, v] of settings) {
          const at = k.indexOf('|');
          const tenant = Number(k.slice(0, at));
          const key = k.slice(at + 1);
          if (tenantIds.includes(tenant) && keys.includes(key)) rows.push({ tenant, key, value: v });
        }
        return { results: rows };
      }
      if (/FROM users/.test(sql) && /\b(?:users\.)?id IN/.test(sql)) return { results: tables.users.filter((x) => b.map(Number).includes(x.id)) };
      if (/FROM users/.test(sql) && /(?:users\.)?discord_id IN/.test(sql)) return { results: tables.users.filter((x) => b.map(String).includes(String(x.discord_id))) };
      if (/FROM events\s+WHERE (?:events\.)?id IN/.test(sql)) return { results: tables.events.filter((e) => b.map(Number).includes(e.id)) };
      if (/FROM signups\s+WHERE (?:signups\.)?event_id IN/.test(sql)) return { results: tables.signups.filter((x) => b.map(Number).includes(Number(x.event_id))).sort((x, y) => x.id - y.id) };
      if (/FROM guild_members\s+WHERE (?:guild_members\.)?tenant IN/.test(sql)) {
        const groups = [...sql.matchAll(/IN \(([^)]*)\)/gi)].map((g) => (g[1].match(/\?/g) || []).length);
        const tenantIds = b.slice(0, groups[0]).map(Number);
        const discordIds = groups[1] ? b.slice(groups[0], groups[0] + groups[1]).map(String) : null;
        let rows = tables.guild_members.filter((x) => tenantIds.includes(Number(x.tenant)));
        if (discordIds) rows = rows.filter((x) => discordIds.includes(String(x.discord_id)));
        return { results: rows };
      }
      if (/FROM users/.test(sql) && /WHERE id = \?/.test(sql)) {
        const u = tables.users.find((x) => x.id === Number(b[0])) || null;
        return { results: u ? [u] : [] };
      }
      if (/FROM users/.test(sql) && /discord_id = \?/.test(sql)) {
        const u = tables.users.find((x) => x.discord_id === String(b[0])) || null;
        return { results: u ? [u] : [] };
      }
      if (/FROM settings/.test(sql)) {
        if (/tenant = \?/.test(sql)) {
          const v = settings.get(`${b[0]}|${b[1]}`);
          return { results: v === undefined ? [] : [{ value: v }] };
        }
        const rows: any[] = [];
        for (const [k, v] of settings) {
          const [t, key] = k.split('|');
          if (key === b[0]) rows.push({ tenant: t, value: v });
        }
        return { results: rows };
      }
      if (/FROM grouping_custom_fields/.test(sql)) return { results: [] };
      if (/FROM user_guild_nicks/.test(sql)) return { results: [] };
      if (/officer_grants/.test(sql)) return { results: [] };
      if (/FROM guild_members/.test(sql)) {
        const row = tables.guild_members.find((m) => m.tenant === Number(b[0]) && m.discord_id === String(b[1])) || null;
        return { results: row ? [row] : [] };
      }
      if (/AS weapon/.test(sql) && /ORDER BY signups.id DESC/.test(sql)) {
        // getLastUsedWeapon: binds [discordId, tenant]
        const rows = tables.signups
          .filter((r) => r.discord_id === String(b[0]) && r.weapon)
          .map((r) => ({ r, ev: tables.events.find((e) => e.id === r.event_id) }))
          .filter((x) => x.ev)
          .sort((x, y) => y.r.id - x.r.id)
          .slice(0, 1)
          .map((x) => ({ weapon: x.r.weapon }));
        return { results: rows };
      }
      if (/FROM signups JOIN events/.test(sql) && /discord_id = \?/.test(sql)) {
        const rows = tables.signups
          .filter((r) => r.discord_id === String(b[0]))
          .map((r) => {
            const ev = tables.events.find((e) => e.id === r.event_id);
            return ev ? {
              event_id: ev.id, event_title: ev.title, event_status: ev.status,
              starts_at: ev.starts_at, starts_at_utc: ev.starts_at_utc,
            } : null;
          })
          .filter(Boolean)
          .sort((x, y) => x.event_id - y.event_id);
        return { results: rows };
      }
      if (/AS c,/.test(sql) && /FROM signups/.test(sql)) {
        const gid = Number(b[0]);
        const rows = tables.signups.filter((r) => r.event_id === gid);
        const ev = tables.events.find((e) => e.id === gid);
        return { results: [{ c: rows.length, h: rows.filter((r) => r.role === '奶' || r.role === '治疗').length, m: ev ? ev.max_slots : 0 }] };
      }
      if (/FROM signups WHERE event_id\s*=\s*\? AND uid\s*=\s*\?/.test(sql)) {
        const row = tables.signups.find((r) => r.event_id === Number(b[0]) && r.uid === String(b[1])) || null;
        return { results: row ? [row] : [] };
      }
      if (/FROM signups WHERE event_id\s*=\s*\?/.test(sql)) {
        return { results: tables.signups.filter((r) => r.event_id === Number(b[0])) };
      }
      if (/FROM events WHERE id = \?/.test(sql)) {
        const row = tables.events.find((e) => e.id === Number(b[0])) || null;
        return { results: row ? [row] : [] };
      }
      if (/FROM tenants/.test(sql) && /slug = \?/.test(sql)) {
        const row = tenants.find((x) => x.slug === b[0]) || null;
        return { results: row ? [row] : [] };
      }
      if (/FROM tenants/.test(sql) && /WHERE id = \?/.test(sql)) {
        const row = tenants.find((x) => x.id === Number(b[0])) || null;
        return { results: row ? [row] : [] };
      }
      if (/CREATE|ALTER|PRAGMA/.test(sql)) return { results: [] };
      unknownSql.add('all: ' + sql.slice(0, 90));
      return { results: [] };
    },
    async run() {
      const b = this._binds;
      if (/CREATE|ALTER/.test(sql)) return { meta: { changes: 0 } };
      if (/^INSERT INTO/.test(sql)) {
        const ins = parseInsert(sql);
        if (!ins) { unknownSql.add('run-insert: ' + sql.slice(0, 90)); return { meta: { changes: 0 } }; }
        if (/INSERT INTO signups/.test(sql) && /COUNT\(\*\) FROM signups/.test(sql) && !/VALUES/.test(sql)) {
          const v: any = {};
          ins.cols.forEach((c, i) => { v[c] = b[i]; });
          const gid = Number(v.event_id);
          const ev = tables.events.find((e) => e.id === gid);
          const cnt = tables.signups.filter((r) => r.event_id === gid).length;
          if (!ev || ev.status !== 'open' || cnt >= ev.max_slots) return { meta: { changes: 0 } };
          const row = insertRow(ins.table, ins.cols, b.slice(0, ins.cols.length));
          return { meta: { changes: 1, last_row_id: row.id } };
        }
        const vals = parseValues(sql, b);
        if (!vals) { unknownSql.add('run-values: ' + sql.slice(0, 90)); return { meta: { changes: 0 } }; }
        const row = insertRow(ins.table, ins.cols, vals);
        return { meta: { changes: 1, last_row_id: row.id } };
      }
      if (/^DELETE FROM signup_answers/.test(sql)) return { meta: { changes: 0 } };
      if (/^DELETE FROM signups WHERE event_id = \? AND uid = \?/.test(sql)) {
        const i = tables.signups.findIndex((r) => r.event_id === Number(b[0]) && r.uid === String(b[1]));
        if (i >= 0) tables.signups.splice(i, 1);
        return { meta: { changes: i >= 0 ? 1 : 0 } };
      }
      if (/^DELETE FROM signups WHERE id = \?/.test(sql)) {
        const i = tables.signups.findIndex((r) => r.id === Number(b[0]));
        if (i >= 0) tables.signups.splice(i, 1);
        return { meta: { changes: i >= 0 ? 1 : 0 } };
      }
      if (/^UPDATE signups SET weapon = \?, role = \? WHERE event_id = \? AND uid = \?/.test(sql)) {
        const row = tables.signups.find((r) => r.event_id === Number(b[2]) && r.uid === String(b[3]));
        if (row) { row.weapon = b[0]; row.role = b[1]; }
        return { meta: { changes: row ? 1 : 0 } };
      }
      if (/^UPDATE/.test(sql)) return { meta: { changes: 1 } };
      unknownSql.add('run: ' + sql.slice(0, 90));
      return { meta: { changes: 0 } };
    },
  };
  return q;
}
const db = {
  prepare: (sql) => stmt(sql),
  async batch(stmts) { const out = []; for (const s of stmts) out.push(await s.run()); return out; },
};
// U6/U7 are platform admins via the env floor (Discord IDs).
const env = { DB: db, PLATFORM_ADMIN_DISCORD_IDS: 'U6 U7' };

const asUser = (n: number) => ({
  userId: UID['U' + n], discordId: 'U' + n, name: '队员' + n,
  guilds: n === 7 ? [] : ['G123'],
});
const leader = asUser(1), owner = asUser(2), proxy = asUser(3),
  random = asUser(4), guildAdmin = asUser(5), superAdmin = asUser(6),
  superOutsider = asUser(7);

let ipSeq = 0;
async function gql(query, { user = leader, locale = 'zh-CN', variables }: any = {}) {
  ipSeq += 1;
  const req = new Request('http://local/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '10.0.2.' + ipSeq },
    body: JSON.stringify({ query, variables }),
  });
  const ctx = { env, request: req, user, locale, browserLocale: locale, tz: 'Asia/Shanghai', executionCtx: undefined };
  const res = await yoga.fetch(req, ctx);
  return res.json();
}

const joinMut = `mutation($input: JoinGroupingInput!) {
  joinGrouping(input: $input) { ok error errorCode seats { nickname occupied actions { cancelLabel changeSectLabel } } }
}`;
const leaveMut = `mutation($input: LeaveGroupingInput!) {
  leaveGrouping(input: $input) { ok error errorCode }
}`;
const weaponMut = `mutation($input: UpdateSeatWeaponInput!) {
  updateSeatWeapon(input: $input) { ok error errorCode }
}`;
const detailQuery = `query($slug: String, $id: ID!) {
  groupingDetailPage(slug: $slug, id: $id) {
    detailMoreActionsLabel
    detailOpenHint
    detailCompletedHint
    seatModalSubtitle
    grouping { seats { nickname occupied mine actions { cancelLabel changeSectLabel } } }
  }
}`;

let carSeq = 5000;
function seedCar() {
  const id = ++carSeq;
  tables.events.push({
    id, tenant: GID, title: '权限车', type: 'activity', description: '',
    starts_at: '', meet_info: '', max_slots: 10, status: 'open',
    starts_at_utc: Math.floor(Date.now() / 1000) + 86400, origin: 'member',
    created_by: '队员1', manage_code: '', dungeon: '', creator_user_id: UID.U1,
    created_tz: 'Asia/Shanghai', reminder_sent_at: null, reminder_error: null,
    ally_visible: 0, visitor_slots: 0,
  });
  return id;
}
let seatSeq = 9000;
function seedSeat(eventId: number, discordId: string | null, createdBy: string | null, nickname = '队员2') {
  const id = ++seatSeq;
  tables.signups.push({
    id, event_id: eventId, nickname, uid: 'seed-uid-' + id, role: '输出',
    weapon: '破竹·樽', contact: '', note: '', team_name: null, members: null,
    created_at: '', discord_id: discordId, created_by_discord_id: createdBy,
    ready_at: null, is_visitor: 0,
  });
  return 'seed-uid-' + id;
}
const seatRow = (uid: string) => tables.signups.find((r) => r.uid === uid);
const leave = (user: any, car: number, uid: string) =>
  gql(leaveMut, { user, variables: { input: { groupingId: String(car), uid } } });
const changeSect = (user: any, car: number, uid: string, weapon = '牵丝·霖') =>
  gql(weaponMut, { user, variables: { input: { groupingId: String(car), uid, weapon } } });

beforeEach(() => {
  tables.events.length = 0;
  tables.signups.length = 0;
  tables.guild_members.length = 0;
  for (let i = 1; i <= 8; i++) {
    tables.guild_members.push({ tenant: GID, discord_id: 'U' + i, nick: '队员' + i, global_name: '队员' + i });
  }
});

describe('joinGrouping signer stamp', () => {
  it('self signup stamps signer = owner', async () => {
    const car = seedCar();
    const r = await gql(joinMut, {
      user: owner,
      variables: { input: { groupingId: String(car), nickname: '队员2', weapon: '破竹·樽', seatIndex: 0 } },
    });
    eq('join ok', r.data?.joinGrouping?.ok, true);
    const row = tables.signups.find((x) => x.event_id === car);
    eq('owner stamp', row?.discord_id, 'U2');
    eq('signer stamp = self', row?.created_by_discord_id, 'U2');
  });

  it('proxy signup stamps signer = the acting member, owner = target', async () => {
    const car = seedCar();
    const r = await gql(joinMut, {
      user: proxy,
      variables: { input: { groupingId: String(car), nickname: '队员2', weapon: '破竹·樽', seatIndex: 0, forDiscordId: 'U2' } },
    });
    eq('proxy join ok', r.data?.joinGrouping?.ok, true);
    const row = tables.signups.find((x) => x.event_id === car);
    eq('owner stamp = target', row?.discord_id, 'U2');
    eq('signer stamp = proxy', row?.created_by_discord_id, 'U3');
  });
});

describe('leaveGrouping permission matrix', () => {
  it('random member is denied and the seat stays', async () => {
    const car = seedCar();
    const uid = seedSeat(car, 'U2', 'U3');
    const r = await leave(random, car, uid);
    eq('denied', r.data?.leaveGrouping?.ok, false);
    eq('error code', r.data?.leaveGrouping?.errorCode, 'seatModifyNotAllowed');
    check('message names the lanes', (r.data?.leaveGrouping?.error || '').includes('车头'), r.data?.leaveGrouping?.error);
    check('seat remains', !!seatRow(uid));
  });

  it('guild admin who is not the leader is denied', async () => {
    const car = seedCar();
    const uid = seedSeat(car, 'U2', 'U3');
    const r = await leave(guildAdmin, car, uid);
    eq('denied', r.data?.leaveGrouping?.ok, false);
    eq('error code', r.data?.leaveGrouping?.errorCode, 'seatModifyNotAllowed');
    check('seat remains', !!seatRow(uid));
  });

  it('proxy signer may cancel the seat they signed up', async () => {
    const car = seedCar();
    const uid = seedSeat(car, 'U2', 'U3');
    const r = await leave(proxy, car, uid);
    eq('ok', r.data?.leaveGrouping?.ok, true);
    check('seat gone', !seatRow(uid));
  });

  it('seat owner may cancel their own seat', async () => {
    const car = seedCar();
    const uid = seedSeat(car, 'U2', 'U3');
    const r = await leave(owner, car, uid);
    eq('ok', r.data?.leaveGrouping?.ok, true);
    check('seat gone', !seatRow(uid));
  });

  it('car leader may cancel any seat', async () => {
    const car = seedCar();
    const uid = seedSeat(car, 'U2', 'U3');
    const r = await leave(leader, car, uid);
    eq('ok', r.data?.leaveGrouping?.ok, true);
    check('seat gone', !seatRow(uid));
  });

  it('platform super-admin may cancel any seat, even from outside the guild', async () => {
    const car = seedCar();
    const uidA = seedSeat(car, 'U2', 'U3');
    const rA = await leave(superAdmin, car, uidA);
    eq('super-admin member ok', rA.data?.leaveGrouping?.ok, true);
    const uidB = seedSeat(car, 'U8', 'U3', '队员8');
    const rB = await leave(superOutsider, car, uidB);
    eq('super-admin outsider ok (write gate skipped)', rB.data?.leaveGrouping?.ok, true);
    check('both seats gone', !seatRow(uidA) && !seatRow(uidB));
  });

  it('legacy seat with unknown signer: only leader/owner/super-admin', async () => {
    const car = seedCar();
    const uid = seedSeat(car, 'U2', null);
    const denied = await leave(proxy, car, uid);
    eq('unprovable proxy denied', denied.data?.leaveGrouping?.errorCode, 'seatModifyNotAllowed');
    check('seat remains', !!seatRow(uid));
    const ok = await leave(owner, car, uid);
    eq('owner ok', ok.data?.leaveGrouping?.ok, true);
  });

  it('missing seat still reads seatNotFound; non-member still hits the write gate first', async () => {
    const car = seedCar();
    const missing = await leave(random, car, 'no-such-uid');
    eq('seatNotFound', missing.data?.leaveGrouping?.errorCode, 'seatNotFound');
    const uid = seedSeat(car, 'U2', 'U3');
    const outsider = { userId: UID.U8, discordId: 'U8', name: '队员8', guilds: [] };
    const r = await leave(outsider, car, uid);
    eq('memberOnly before verdict', r.data?.leaveGrouping?.errorCode, 'memberOnly');
    check('seat remains', !!seatRow(uid));
  });
});

describe('updateSeatWeapon permission matrix', () => {
  it('random member and non-leader guild admin are denied, sect unchanged', async () => {
    const car = seedCar();
    const uid = seedSeat(car, 'U2', 'U3');
    const r1 = await changeSect(random, car, uid);
    eq('random denied', r1.data?.updateSeatWeapon?.errorCode, 'seatModifyNotAllowed');
    const r2 = await changeSect(guildAdmin, car, uid);
    eq('guild admin denied', r2.data?.updateSeatWeapon?.errorCode, 'seatModifyNotAllowed');
    eq('weapon unchanged', seatRow(uid)?.weapon, '破竹·樽');
  });

  it('proxy signer, owner, leader, super-admin may change the sect', async () => {
    const car = seedCar();
    const uid = seedSeat(car, 'U2', 'U3');
    eq('proxy ok', (await changeSect(proxy, car, uid, '牵丝·霖')).data?.updateSeatWeapon?.ok, true);
    eq('weapon changed by proxy', seatRow(uid)?.weapon, '牵丝·霖');
    eq('owner ok', (await changeSect(owner, car, uid, '破竹·樽')).data?.updateSeatWeapon?.ok, true);
    eq('leader ok', (await changeSect(leader, car, uid, '牵丝·霖')).data?.updateSeatWeapon?.ok, true);
    eq('super-admin ok', (await changeSect(superAdmin, car, uid, '破竹·樽')).data?.updateSeatWeapon?.ok, true);
    eq('super-admin outsider ok', (await changeSect(superOutsider, car, uid, '牵丝·霖')).data?.updateSeatWeapon?.ok, true);
    eq('final weapon', seatRow(uid)?.weapon, '牵丝·霖');
  });

  it('denial message is localized (en)', async () => {
    const car = seedCar();
    const uid = seedSeat(car, 'U2', 'U3');
    const r = await gql(weaponMut, {
      user: random, locale: 'en',
      variables: { input: { groupingId: String(car), uid, weapon: '牵丝·霖' } },
    });
    eq('error code', r.data?.updateSeatWeapon?.errorCode, 'seatModifyNotAllowed');
    check('en message', (r.data?.updateSeatWeapon?.error || '').includes('squad leader'), r.data?.updateSeatWeapon?.error);
  });
});

describe('Seat.actions affordance matches the verdict', () => {
  async function actionsByViewer(user: any, car: number, locale = 'zh-CN') {
    const r = await gql(detailQuery, { user, locale, variables: { slug: SLUG, id: String(car) } });
    const seats = r.data?.groupingDetailPage?.grouping?.seats || [];
    return seats.filter((s: any) => s.occupied).map((s: any) => ({
      nickname: s.nickname, hasActions: !!s.actions, actions: s.actions,
    }));
  }

  it('leader and super-admin see actions on every seat; others only on their lanes', async () => {
    const car = seedCar();
    seedSeat(car, 'U1', 'U1', '队员1');       // leader's own seat
    seedSeat(car, 'U2', 'U3', '队员2');       // owner U2, proxy U3
    seedSeat(car, 'U8', null, '队员8');       // legacy, signer unknown

    const flags = (rows: any[]) => rows.map((r) => r.hasActions);
    eq('leader: all', JSON.stringify(flags(await actionsByViewer(leader, car))), '[true,true,true]');
    eq('super-admin: all', JSON.stringify(flags(await actionsByViewer(superAdmin, car))), '[true,true,true]');
    eq('owner U2: own only', JSON.stringify(flags(await actionsByViewer(owner, car))), '[false,true,false]');
    eq('proxy U3: proxied only', JSON.stringify(flags(await actionsByViewer(proxy, car))), '[false,true,false]');
    eq('random member: none', JSON.stringify(flags(await actionsByViewer(random, car))), '[false,false,false]');
    eq('guild admin non-leader: none', JSON.stringify(flags(await actionsByViewer(guildAdmin, car))), '[false,false,false]');
  });

  it('action labels are backend copy in the viewer locale', async () => {
    const car = seedCar();
    seedSeat(car, 'U2', 'U3', '队员2');
    const zh = await actionsByViewer(owner, car, 'zh-CN');
    eq('zh cancel label', zh[0]?.actions?.cancelLabel, '取消报名');
    eq('zh change-sect label', zh[0]?.actions?.changeSectLabel, '修改流派');
    const en = await actionsByViewer(owner, car, 'en');
    eq('en cancel label', en[0]?.actions?.cancelLabel, 'Cancel Signup');
    eq('en change-sect label', en[0]?.actions?.changeSectLabel, 'Change Sect');
    const zhPage = await gql(detailQuery, { user: owner, locale: 'zh-CN', variables: { slug: SLUG, id: String(car) } });
    eq('zh more-actions label', zhPage.data?.groupingDetailPage?.detailMoreActionsLabel, '更多操作');
    const enPage = await gql(detailQuery, { user: owner, locale: 'en', variables: { slug: SLUG, id: String(car) } });
    eq('en more-actions label', enPage.data?.groupingDetailPage?.detailMoreActionsLabel, 'More actions');
  });

  it('getSeatModifyVerdict resolves the platform-admin lane independently', async () => {
    const seat = { discord_id: 'U2', created_by_discord_id: 'U3' };
    const v = await getSeatModifyVerdict(superAdmin, null, { creator_user_id: UID.U1 }, seat, env);
    eq('super-admin canModify', v.canModify, true);
    eq('isPlatformAdmin marker', v.isPlatformAdmin, true);
    const denied = await getSeatModifyVerdict(guildAdmin, null, { creator_user_id: UID.U1 }, seat, env);
    eq('guild admin denied at verdict level', denied.canModify, false);
  });

  it('regular members get actions=null on every seat, empty seats included', async () => {
    const car = seedCar();
    seedSeat(car, 'U2', 'U3', '队员2');
    for (const viewer of [random, guildAdmin]) {
      const r = await gql(detailQuery, { user: viewer, variables: { slug: SLUG, id: String(car) } });
      const seats = r.data?.groupingDetailPage?.grouping?.seats || [];
      eq('all ten seats present', seats.length, 10);
      check('every actions is null', seats.every((x: any) => x.actions === null),
        JSON.stringify(seats.map((x: any) => x.actions)));
    }
  });

  it('no unknown SQL was routed', async () => {
    await new Promise((r) => setTimeout(r, 10));
    eq('unknownSql empty', unknownSql.size, 0);
    if (unknownSql.size) console.log('\n[FakeDB 未路由 SQL]\n' + [...unknownSql].join('\n'));
  });
});

describe('detail hint follows car state', () => {
  async function hintFor(car: number, locale = 'zh-CN') {
    const r = await gql(detailQuery, { user: random, locale, variables: { slug: SLUG, id: String(car) } });
    return r.data?.groupingDetailPage;
  }
  const setCar = (car: number, patch: Record<string, unknown>) => {
    Object.assign(tables.events.find((e: any) => e.id === car), patch);
  };

  it('open with an empty seat invites joining; modal subtitle stays neutral', async () => {
    const car = seedCar();
    seedSeat(car, 'U2', 'U3', '队员2');
    const page = await hintFor(car);
    eq('open hint', page?.detailOpenHint, '点空位即可落座');
    eq('modal subtitle', page?.seatModalSubtitle, '确认名字与流派后落座');
    const en = await hintFor(car, 'en');
    eq('en open hint', en?.detailOpenHint, 'Tap an empty seat to join');
    eq('en modal subtitle', en?.seatModalSubtitle, 'Confirm your name and sect to take the seat');
  });

  it('open and full reports full instead of inviting', async () => {
    const car = seedCar();
    setCar(car, { max_slots: 2 });
    seedSeat(car, 'U1', 'U1', '队员1');
    seedSeat(car, 'U2', 'U3', '队员2');
    eq('full hint', (await hintFor(car))?.detailOpenHint, '已满员');
  });

  it('closed and completed cars get no open hint', async () => {
    const closed = seedCar();
    setCar(closed, { status: 'closed' });
    eq('closed hint null', (await hintFor(closed))?.detailOpenHint, null);
    const completed = seedCar();
    setCar(completed, { status: 'completed' });
    const page = await hintFor(completed);
    eq('completed hint null', page?.detailOpenHint, null);
    check('completed keeps its own hint', String(page?.detailCompletedHint || '').includes('已完成'),
      page?.detailCompletedHint);
  });
});

/* List-card fields (variant B): avatar-stack members, the viewer's
 * own seat state, and the inline sign-up action object. Presence
 * of joinAction is the verdict — open + seat free + viewer not
 * seated + viewer may write; every other state resolves null and
 * no sign-up button renders. */
describe('list card seatedMembers / viewerSeated / joinAction', () => {
  const cardQuery = `query($slug: String, $id: ID!) {
    groupingDetailPage(slug: $slug, id: $id) {
      grouping {
        seatedMembers { nickname }
        viewerSeated
        joinAction { seatIndex defaultWeapon autoSignup { enabled label } }
        leaveAction { uid nickname }
        proxyAction { seatIndex }
      }
    }
  }`;
  const setCar = (car: number, patch: Record<string, unknown>) => {
    Object.assign(tables.events.find((e) => e.id === car), patch);
  };
  const cardFor = async (car: number, user: any = random) => {
    const r = await gql(cardQuery, { user, variables: { slug: SLUG, id: String(car) } });
    return r.data?.groupingDetailPage?.grouping ?? null;
  };

  it('caps the avatar stack at five seats in seat order', async () => {
    const car = seedCar();
    for (let i = 1; i <= 7; i++) seedSeat(car, 'U' + ((i % 8) + 1), null, '队员甲' + i);
    const g = await cardFor(car);
    eq('stack length capped', g.seatedMembers.length, 5);
    eq('stack order is seat order', g.seatedMembers[0].nickname, '队员甲1');
    eq('stack last shown', g.seatedMembers[4].nickname, '队员甲5');
  });

  it('joinAction present for an unseated member, seatIndex is first empty', async () => {
    const car = seedCar();
    seedSeat(car, 'U2', 'U2', '队员2');
    seedSeat(car, 'U3', 'U3', '队员3');
    const g = await cardFor(car);
    eq('viewer not seated', g.viewerSeated, false);
    eq('join seat index', g.joinAction?.seatIndex, 2);
    eq('unseated: no leave action', g.leaveAction, null);
    eq('unseated: proxy action present without self seat', g.proxyAction?.seatIndex, 2);
    eq('non-series car has no auto-signup control', g.joinAction?.autoSignup, null);
  });

  it('already-seated viewer gets viewerSeated and no joinAction', async () => {
    const car = seedCar();
    seedSeat(car, 'U4', 'U4', '队员4');
    const g = await cardFor(car);
    eq('viewer seated', g.viewerSeated, true);
    eq('no join action', g.joinAction, null);
    eq('leave action uid is own seat', g.leaveAction?.nickname, '队员4');
    eq('seated: proxy action still present', g.proxyAction?.seatIndex, 1);
  });

  it('full and closed cars compose no joinAction', async () => {
    const full = seedCar();
    setCar(full, { max_slots: 1 });
    seedSeat(full, 'U2', 'U2', '队员2');
    eq('full: no join action', (await cardFor(full))?.joinAction, null);
    eq('full: no proxy action', (await cardFor(full))?.proxyAction, null);
    const closed = seedCar();
    setCar(closed, { status: 'closed' });
    eq('closed: no join action', (await cardFor(closed))?.joinAction, null);
    eq('closed: no proxy action', (await cardFor(closed))?.proxyAction, null);
    const completed = seedCar();
    setCar(completed, { status: 'completed' });
    eq('completed: no join action', (await cardFor(completed))?.joinAction, null);
    // Seated viewer: full car still offers cancel, closed does not.
    const fullMine = seedCar();
    setCar(fullMine, { max_slots: 1 });
    seedSeat(fullMine, 'U4', 'U4', '队员4');
    eq('full seated: leave action present', (await cardFor(fullMine))?.leaveAction?.nickname, '队员4');
    const closedMine = seedCar();
    setCar(closedMine, { status: 'closed' });
    seedSeat(closedMine, 'U4', 'U4', '队员4');
    eq('closed seated: no leave action', (await cardFor(closedMine))?.leaveAction, null);
  });

  it('defaultWeapon is most recently used sect, null when none', async () => {
    // Viewer U4 has no stamped seat yet in a fresh car: null.
    const fresh = seedCar();
    eq('no history: null default', (await cardFor(fresh))?.joinAction?.defaultWeapon, null);
    // Cross-guild seat is the most recent: it wins.
    const other = seedCar();
    Object.assign(tables.events.find((e) => e.id === other), { tenant: 999 });
    const sameGuildCar = seedCar();
    const uid = seedSeat(sameGuildCar, 'U4', 'U4', '队员4');
    Object.assign(seatRow(uid), { weapon: '牵丝·霖' });
    const uid2 = seedSeat(other, 'U4', 'U4', '队员4');
    Object.assign(seatRow(uid2), { weapon: '裂石·威' });
    const target = seedCar();
    eq('most recent sect wins', (await cardFor(target))?.joinAction?.defaultWeapon, '裂石·威');
  });

  it('anonymous viewer gets no joinAction', async () => {
    const car = seedCar();
    const g = await cardFor(car, null);
    check('no join action for anonymous', !g || g.joinAction === null, JSON.stringify(g));
    check('no proxy action for anonymous', !g || g.proxyAction === null, JSON.stringify(g));
  });
});
