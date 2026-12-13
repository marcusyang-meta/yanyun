// OG cache-warmer slug enumeration visibility: ogGuildSlugs carries
// the retired /api/tenants list's rule — dev_only guilds are
// enumerated only from dev origins (preview / localhost), never
// from production origins. Settings rows key by numeric guild ID
// since migration 0036, so the dev_only set must be tested against
// the directory row's id, not its slug (the slug lookup always
// missed and dev_only guilds leaked into the production
// enumeration). FakeDB routes by SQL shape (same pattern as
// tests/shareaccess).
import { describe, it, expect } from 'vitest';
import { yoga } from '../src/graphql.ts';

function check(name: string, ok: boolean, extra = '') {
  expect(ok, extra ? `${name} — ${extra}` : name).toBe(true);
}
function eq(name: string, got: any, want: any) {
  check(name, JSON.stringify(got) === JSON.stringify(want),
    `got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
}

/* Drizzle query-builder channel helper (same as tests/shareaccess). */
function toRawRows(sqlText: string, rows: any[]) {
  if (!rows || !rows.length) return [];
  let cols: string[] | null = null;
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

/* ---------------- FakeDB ---------------- */
const GID = { devonly: 1030200001, normal: 1030200002, cleared: 1030200003 };
function makeDb() {
  const state = {
    tenants: [
      { id: GID.devonly, slug: 'devonlytest', guild_name: '仅开发百业', slogan: '', announcement: '', created_at: '2026-01-01', recruit_open: 0 },
      { id: GID.normal, slug: 'normaltest', guild_name: '普通百业', slogan: '', announcement: '', created_at: '2026-01-02', recruit_open: 0 },
      // dev_only toggled back off: the setting row stays with an
      // empty value and must not filter the guild out.
      { id: GID.cleared, slug: 'clearedtest', guild_name: '已恢复百业', slogan: '', announcement: '', created_at: '2026-01-03', recruit_open: 0 },
    ],
    settings: [
      { tenant: GID.devonly, key: 'dev_only', value: '1' },
      { tenant: GID.cleared, key: 'dev_only', value: '' },
    ],
  };
  function route(kind: string, sql: string, b: any[]) {
    sql = sql.replace(/"/g, '').replace(/tenants\./g, '').replace(/settings\./g, '');
    if (/FROM tenants/.test(sql)) {
      if (!/WHERE/.test(sql)) return kind === 'first' ? (state.tenants[0] || null) : { results: state.tenants };
      if (/WHERE id = \?/.test(sql)) {
        const t = state.tenants.find((x) => x.id === Number(b[0])) || null;
        return kind === 'first' ? t : { results: t ? [t] : [] };
      }
      const t = state.tenants.find((x) => x.slug === b[0]) || null;
      return kind === 'first' ? t : { results: t ? [t] : [] };
    }
    if (/FROM settings/.test(sql)) {
      if (/WHERE key = \?/.test(sql)) {
        const rows = state.settings.filter((x) => x.key === b[0]);
        return kind === 'first' ? (rows[0] || null) : { results: rows };
      }
      if (/WHERE tenant = \? AND key = \?/.test(sql)) {
        const r = state.settings.find((x) => x.tenant === b[0] && x.key === b[1]) || null;
        return kind === 'first' ? (r ? { value: r.value } : null) : { results: r ? [{ value: r.value }] : [] };
      }
      return kind === 'first' ? null : { results: state.settings };
    }
    if (/PRAGMA/.test(sql)) return { results: [] };
    if (kind === 'first') return null;
    if (kind === 'all') return { results: [] };
    return { meta: {} };
  }
  const stmt = (sql: string) => ({
    _b: [] as any[], bind(...a: any[]) { this._b = a; return this; },
    async raw() { const res: any = await route('all', sql, this._b); return toRawRows(sql, (res && res.results) || []); },
    async first() { return route('first', sql, this._b); },
    async all() { return route('all', sql, this._b); },
    async run() { return route('run', sql, this._b); },
  });
  return { db: { prepare: (sql: string) => stmt(sql) }, state };
}

const { db } = makeDb();

async function ogSlugs(origin: string) {
  // The Origin header rides the actual HTTP request (as in
  // production): Yoga injects that request into the resolver
  // context, shadowing any request placed on the server context.
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (origin) headers.origin = origin;
  const request = new Request('http://local/graphql', {
    method: 'POST', headers,
    body: JSON.stringify({ query: '{ ogGuildSlugs }' }),
  });
  const gctx = {
    env: { DB: db },
    request,
    user: null, locale: 'zh-CN', browserLocale: 'zh-CN', tz: 'Asia/Shanghai',
    executionCtx: undefined,
  };
  const res = await yoga.fetch(request, gctx);
  const body: any = await res.json();
  return body?.data?.ogGuildSlugs;
}

describe('ogGuildSlugs: dev_only filtering', () => {
  it('production origin excludes dev_only guilds', async () => {
    eq('prod origin', await ogSlugs('https://yanyun.app'), ['normaltest', 'clearedtest']);
  });

  it('no origin header is treated as production', async () => {
    eq('no origin', await ogSlugs(''), ['normaltest', 'clearedtest']);
  });

  it('dev origin enumerates every guild', async () => {
    eq('localhost origin', await ogSlugs('http://localhost:5173'),
      ['devonlytest', 'normaltest', 'clearedtest']);
    eq('preview origin', await ogSlugs('https://yanyun-web-preview.tbdlab.workers.dev'),
      ['devonlytest', 'normaltest', 'clearedtest']);
  });
});
