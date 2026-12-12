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
