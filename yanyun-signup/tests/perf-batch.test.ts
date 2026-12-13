// Performance batching proofs (parallelize + batch tier): the dex
// page resolves its version code and dungeon list in one wave and
// every dungeon's bosses in ONE batched read, with boss mechanics
// served from the already-fetched row (no per-boss fetch). Statement
// counts are asserted against a routing FakeDB; response content is
// asserted identical to the pre-batch composition.
import { describe, it, expect } from 'vitest';
import { yoga } from '../src/graphql.ts';
import { deriveVersionCode } from '../src/domains/dex/graphql.ts';

function check(name: string, ok: boolean, extra = '') {
  expect(ok, extra ? `${name} — ${extra}` : name).toBe(true);
}

// Split binds across col IN (?,...) groups in SQL order, for the
// batched per-request loader reads.
function inBinds(sql, b) {
  const groups = {};
  let at = 0;
  for (const m of sql.matchAll(/(\w+) IN \(([^)]*)\)/gi)) {
    const n = (m[2].match(/\?/g) || []).length;
    groups[m[1]] = b.slice(at, at + n);
    at += n;
  }
  return groups;
}

describe('deriveVersionCode', () => {
  it('empty and legacy-only rows derive nothing', () => {
    expect(deriveVersionCode([])).toBeNull();
    expect(deriveVersionCode([{ id: 5, version: 'legacy' }, { id: 9, version: null }, { id: 12, version: '' }])).toBeNull();
  });
  it('the newest dungeon carrying a real version decides', () => {
    // Mirrors GROUP BY version ORDER BY MAX(id) DESC: intl-v2.4's
    // newest dungeon (id 35) beats intl-v2.3's (id 30), even though
    // a legacy row is newer than both.
    const rows = [
      { id: 10, version: 'intl-v2.3' },
      { id: 30, version: 'intl-v2.3' },
      { id: 34, version: 'intl-v2.4' },
      { id: 35, version: 'intl-v2.4' },
      { id: 99, version: 'legacy' },
    ];
    expect(deriveVersionCode(rows)).toBe('intl-v2.4');
  });
  it('a single version derives itself regardless of row order', () => {
    expect(deriveVersionCode([{ id: 3, version: 'intl-v2.4' }, { id: 1, version: 'intl-v2.4' }])).toBe('intl-v2.4');
  });
});

/* ---------------- dex page statement budget ---------------- */
const DUNGEONS = [
  { id: 34, name: '鲲鹏图千山', size: 10, is_current: 1, sort_order: 9, video_url: '', video_title: '', season: 'S5', category: '传薪', level: 100, version: 'intl-v2.4' },
  { id: 35, name: '霜催落月', size: 5, is_current: 1, sort_order: 11, video_url: '', video_title: '', season: 'S5', category: '传薪', level: 100, version: 'intl-v2.4' },
  { id: 4, name: '玉魄染青苍', size: 10, is_current: 0, sort_order: 7, video_url: '', video_title: '', season: 'S5', category: '传薪', level: 100, version: 'intl-v2.3' },
];
const BOSSES = [
  { id: 67, name: '天涯客', talent: '', source: '', note: '', sort_order: 66, dungeon: '鲲鹏图千山', guide: '', mechanics_json: '[{"phase":"","title":"机制甲","description":"躲开"}]', talents_json: null, shouts_json: '[{"text":"喊话甲","copyable":true}]' },
  { id: 68, name: '鹏', talent: '', source: '', note: '', sort_order: 67, dungeon: '鲲鹏图千山', guide: '', mechanics_json: '[]', talents_json: null, shouts_json: '[]' },
  { id: 65, name: '桃靥剑姬', talent: '', source: '', note: '', sort_order: 64, dungeon: '霜催落月', guide: '', mechanics_json: '[]', talents_json: null, shouts_json: '[]' },
  { id: 66, name: '耶律阿不里', talent: '', source: '', note: '', sort_order: 65, dungeon: '霜催落月', guide: '', mechanics_json: '[]', talents_json: null, shouts_json: '[]' },
  { id: 50, name: '旧首领', talent: '', source: '', note: '', sort_order: 40, dungeon: '玉魄染青苍', guide: '', mechanics_json: '[]', talents_json: null, shouts_json: '[]' },
];

let statements: string[] = [];
function stmt(sql: string) {
  const clean = sql.replace(/"/g, '');
  statements.push(clean);
  const q = {
    _binds: [] as unknown[],
    bind(...a: unknown[]) { this._binds = a; return this; },
    async raw() { const res = await this.all(); return (res.results || []).map((r: any) => Object.values(r)); },
    async first() { const res = await this.all(); return (res.results || [])[0] || null; },
    async all() {
      /* Batched loader reads: IN lists, binds split by inBinds. */
      if (/FROM settings\s+WHERE (?:\w+\.)?tenant IN \(/.test(clean)) {
        const g = inBinds(clean, this._binds);
        const rows: { tenant: number; key: string; value: string }[] = [];
        if (g.tenant.map(Number).includes(0) && g.key.map(String).includes('game_version')) {
          rows.push({ tenant: 0, key: 'game_version', value: '国际服 V2.4「滹沱」' });
        }
        return { results: rows };
      }
      if (/FROM dungeons WHERE (?:\w+\.)?name IN \(/.test(clean)) return { results: DUNGEONS.filter((d) => inBinds(clean, this._binds).name.map(String).includes(d.name)) };
      if (/FROM dungeons WHERE (?:\w+\.)?id IN \(/.test(clean)) return { results: DUNGEONS.filter((d) => inBinds(clean, this._binds).id.map(Number).includes(Number(d.id))) };
      if (/FROM settings/.test(clean)) {
        // game_version display string configured; game_version_code unset
        // (production state: the code derives from dungeon rows).
        return { results: this._binds[1] === 'game_version' ? [{ value: '国际服 V2.4「滹沱」' }] : [] };
      }
      if (/FROM dungeons/.test(clean)) return { results: DUNGEONS };
      if (/FROM bosses/.test(clean)) return { results: BOSSES };
      return { results: [] };
    },
    async run() { return { meta: { changes: 0 } }; },
  };
  return q;
}
const env = { DB: { prepare: (sql: string) => stmt(sql) } };

async function gql(query: string) {
  statements = [];
  const ctx = {
    env, request: new Request('http://local/graphql'), user: null,
    locale: 'zh-CN', browserLocale: 'zh-CN', tz: 'Asia/Shanghai', executionCtx: undefined,
  };
  const res = await (yoga as any).fetch(new Request('http://local/graphql', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }),
  }), ctx);
  return res.json();
}

describe('dex page batching', () => {
  it('current + categories + mechanics: one bosses read, content intact', async () => {
    const r = await gql(`{ dexPage {
      currentVersion
      current { name size version bosses { name mechanics { title } shouts { text } } }
      categories { category dungeons { name bosses { name } } }
    } }`);
    check('dex: no errors', !r.errors, JSON.stringify(r.errors || '').slice(0, 200));
    const page = r.data.dexPage;
    check('dex: currentVersion display string', page.currentVersion === '国际服 V2.4「滹沱」', page.currentVersion);
    const currentNames = page.current.map((d: any) => d.name).sort();
    check('dex: current is the v2.4 pair (derived code)', JSON.stringify(currentNames) === JSON.stringify(['霜催落月', '鲲鹏图千山']), JSON.stringify(currentNames));
    const kunpeng = page.current.find((d: any) => d.name === '鲲鹏图千山');
    check('dex: kunpeng bosses in sort order', JSON.stringify(kunpeng.bosses.map((b: any) => b.name)) === JSON.stringify(['天涯客', '鹏']));
    check('dex: mechanics served from batched row', kunpeng.bosses[0].mechanics[0].title === '机制甲');
    check('dex: shouts served from batched row', kunpeng.bosses[0].shouts[0].text === '喊话甲');
    const bossReads = statements.filter((s) => /FROM bosses/.test(s)).length;
    check('dex: exactly one bosses statement', bossReads === 1, `got ${bossReads}: ${statements.join(' | ')}`);
    const dungeonReads = statements.filter((s) => /FROM dungeons/.test(s)).length;
    check('dex: exactly one dungeons statement (no derivation query)', dungeonReads === 1, `got ${dungeonReads}`);
  });

  it('bosses unselected: no bosses read at all (laziness preserved)', async () => {
    const r = await gql(`{ dexPage { current { name } } }`);
    check('dex light: response ok', !r.errors && r.data.dexPage.current.length === 2, JSON.stringify(r).slice(0, 200));
    const bossReads = statements.filter((s) => /FROM bosses/.test(s)).length;
    check('dex light: zero bosses statements', bossReads === 0, `got ${bossReads}`);
  });
});

/* ---------------- session entry: one parallel wave, same verdicts ---------------- */
import { getSessionUserChecked, signJwt, validateLocalePref } from '../src/domains/identity/auth.ts';

describe('getSessionUserChecked', () => {
  const SECRET = 'perf-test-secret';
  const USER_ID = 2029600001;
  function sessionEnv(grant: any, localePref: any) {
    const db = {
      prepare(sql: string) {
        const clean = sql.replace(/"/g, '');
        const q = {
          _binds: [] as unknown[],
          bind(...a: unknown[]) { this._binds = a; return this; },
          async raw() { const res = await this.all(); return (res.results || []).map((r: any) => Object.values(r)); },
          async first() { const res = await this.all(); return (res.results || [])[0] || null; },
          async all() {
            if (/FROM user_oauth/.test(clean)) return { results: grant ? [grant] : [] };
            if (/locale_pref/.test(clean)) return { results: [{ locale_pref: localePref }] };
            if (/FROM users/.test(clean)) return { results: [{ discord_id: '371484811430461442' }] };
            return { results: [] };
          },
          async run() { return { meta: { changes: 0 } }; },
        };
        return q;
      },
    };
    return { DB: db, SESSION_SECRET: SECRET };
  }
  async function requestWithSession() {
    const jwt = await signJwt(SECRET, { sub: USER_ID, name: 'tester', guilds: ['G1'] });
    return new Request('http://local/graphql', { headers: { cookie: `yy_session=${jwt}` } });
  }

  it('complete grant: user composed, raw locale pref rides along', async () => {
    const env = sessionEnv({ refresh_token: 'r', scope: 'identify guilds guilds.members.read', refresh_state: 'ok' }, 'en');
    const checked = await getSessionUserChecked(await requestWithSession(), env);
    check('session: user present', !!checked.user && checked.user.userId === USER_ID);
    check('session: discord id resolved', checked.user.discordId === '371484811430461442');
    check('session: cookie kept', checked.clearCookie === false);
    check('session: raw locale pref returned', checked.localePref === 'en');
    check('session: validated pref usable', validateLocalePref(checked.localePref) === 'en');
  });

  it('incomplete grant: session voided, no locale pref leaks', async () => {
    const env = sessionEnv({ refresh_token: 'r', scope: 'identify guilds', refresh_state: 'ok' }, 'en');
    const checked = await getSessionUserChecked(await requestWithSession(), env);
    check('session voided: user null', checked.user === null);
    check('session voided: cookie cleared', checked.clearCookie === true);
    check('session voided: locale pref null', checked.localePref === null);
  });

  it('dirty stored locale stays raw; validation rejects it', async () => {
    const env = sessionEnv({ refresh_token: 'r', scope: 'guilds.members.read', refresh_state: 'ok' }, 'xx-dirty');
    const checked = await getSessionUserChecked(await requestWithSession(), env);
    check('dirty locale: raw preserved for memo consumers', checked.localePref === 'xx-dirty');
    check('dirty locale: validation nulls it', validateLocalePref(checked.localePref) === null);
  });

  it('no cookie: signed out, nothing read', async () => {
    const env = sessionEnv(null, null);
    const checked = await getSessionUserChecked(new Request('http://local/graphql'), env);
    check('anon: user null, cookie kept, pref null',
      checked.user === null && checked.clearCookie === false && checked.localePref === null);
  });
});

/* ---------------- viewer guilds + hub: overlapped verdicts/counts ---------------- */
describe('viewer guilds and hub batching', () => {
  const TENANTS = [
    { id: 1030100001, slug: 'alpha', guild_name: '甲百业', slogan: '', announcement: '', recruit_open: 1 },
    { id: 1030100002, slug: 'beta', guild_name: '乙百业', slogan: '', announcement: '', recruit_open: 1 },
    { id: 1030100003, slug: 'gamma', guild_name: '丙百业', slogan: '', announcement: '', recruit_open: 1 },
  ];
  const SETTINGS = new Map<string, string>([
    ['1030100001|discord_guild_id', 'G1'],
    ['1030100002|discord_guild_id', 'G2'],
    // gamma unbound
  ]);
  let hubStatements: string[] = [];
  function stmt2(sql: string) {
    const clean = sql.replace(/"/g, '').replace(/settings\./g, '');
    hubStatements.push(clean);
    const q = {
      _binds: [] as unknown[],
      bind(...a: unknown[]) { this._binds = a; return this; },
      async raw() { const res = await this.all(); return (res.results || []).map((r: any) => Object.values(r)); },
      async first() { const res = await this.all(); return (res.results || [])[0] || null; },
      async all() {
        const b = this._binds;
        /* Batched loader reads: IN lists, binds split by inBinds. */
        if (/FROM settings\s+WHERE (?:\w+\.)?tenant IN \(/.test(clean)) {
          const g = inBinds(clean, this._binds);
          const rows: { tenant: number; key: string; value: string }[] = [];
          for (const [k, v] of SETTINGS) {
            const at = k.indexOf('|');
            const tenant = Number(k.slice(0, at)); const key = k.slice(at + 1);
            if (g.tenant.map(Number).includes(tenant) && g.key.map(String).includes(key)) rows.push({ tenant, key, value: v });
          }
          return { results: rows };
        }
        if (/FROM tenants WHERE (?:\w+\.)?slug IN \(/.test(clean)) return { results: TENANTS.filter((t) => inBinds(clean, this._binds).slug.map(String).includes(t.slug)) };
        if (/FROM tenants WHERE (?:\w+\.)?id IN \(/.test(clean)) return { results: TENANTS.filter((t) => inBinds(clean, this._binds).id.map(Number).includes(Number(t.id))) };
        if (/FROM settings/.test(clean)) {
          if (/key = \?/.test(clean) && !/tenant = \?/.test(clean)) {
            // listSettingsByKey scan
            const rows = [...SETTINGS.entries()]
              .filter(([k]) => k.endsWith('|' + b[0]))
              .map(([k, value]) => ({ tenant: Number(k.split('|')[0]), value }));
            return { results: rows };
          }
          const v = SETTINGS.get(`${b[0]}|${b[1]}`);
          return { results: v === undefined ? [] : [{ value: v }] };
        }
        if (/FROM tenants WHERE slug/.test(clean)) {
          const t = TENANTS.find((x) => x.slug === b[0]);
          return { results: t ? [t] : [] };
        }
        if (/FROM tenants/.test(clean)) return { results: TENANTS };
        if (/COUNT\(DISTINCT/.test(clean)) return { results: [{ c: 7 }] };
        return { results: [] };
      },
      async run() { return { meta: { changes: 0 } }; },
    };
    return q;
  }
  const env2 = { DB: { prepare: (sql: string) => stmt2(sql) } };
  const member = { userId: 2029600001, discordId: 'U1', name: 'tester', guilds: ['G1'] };
  async function gql2(query: string, user: any) {
    hubStatements = [];
    const ctx = {
      env: env2, request: new Request('http://local/graphql'), user,
      locale: 'zh-CN', browserLocale: 'zh-CN', tz: 'Asia/Shanghai', executionCtx: undefined,
    };
    const res = await (yoga as any).fetch(new Request('http://local/graphql', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }),
    }), ctx);
    return res.json();
  }

  it('viewer.guilds: only bound+member guilds, directory order', async () => {
    const r = await gql2(`{ viewer { guilds { slug name } } }`, member);
    check('viewer guilds: no errors', !r.errors, JSON.stringify(r.errors || '').slice(0, 200));
    const slugs = r.data.viewer.guilds.map((g: any) => g.slug);
    check('viewer guilds: alpha only (beta non-member, gamma unbound)',
      JSON.stringify(slugs) === JSON.stringify(['alpha']), JSON.stringify(slugs));
  });

  it('hubPage.guilds: cards with member counts, order preserved', async () => {
    const r = await gql2(`{ hubPage { guilds { slug memberCount } } }`, member);
    check('hub: no errors', !r.errors, JSON.stringify(r.errors || '').slice(0, 200));
    const cards = r.data.hubPage.guilds;
    check('hub: cards composed for signed-in viewer', cards.length >= 1, JSON.stringify(cards));
    check('hub: counts composed', cards.every((c: any) => c.memberCount === 7), JSON.stringify(cards));
  });

  /* Loader budget: verdict reads for every guild in the directory
   * collapse into one tenants IN read and one settings IN read,
   * however many guilds there are. Before loaders this surface
   * read tenant + two settings per guild (3 guilds = 9 reads). */
  it('viewer.guilds: verdict reads batch across guilds', async () => {
    await gql2(`{ viewer { guilds { slug name } } }`, member);
    const tenantReads = hubStatements.filter((x) => /FROM tenants/.test(x));
    const settingReads = hubStatements.filter((x) => /FROM settings/.test(x));
    check('viewer guilds: tenants read in <=2 statements (directory + one IN batch)',
      tenantReads.length <= 2, hubStatements.join(' | '));
    check('viewer guilds: exactly one batched settings statement for all guilds',
      settingReads.length === 1 && /tenant IN/.test(settingReads[0]), hubStatements.join(' | '));
  });

  it('hubPage: member verdict settings batch; counts stay per-card probes', async () => {
    await gql2(`{ hubPage { guilds { slug memberCount } } }`, member);
    const batched = hubStatements.filter((x) => /FROM settings[\s\S]*tenant IN/.test(x));
    check('hub: exactly one batched settings statement', batched.length === 1, hubStatements.join(' | '));
  });
});
