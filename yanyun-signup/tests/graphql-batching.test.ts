// GraphQL request batching proofs (performance tier 2): the server
// accepts array payloads (GraphQL-over-HTTP batching RFC) so the web
// client can coalesce a page-load burst of queries into one HTTP
// request — session/locale entry work and the request context resolve
// once. These tests pin the safety properties that must hold inside a
// batch: per-operation results and error isolation, error masking,
// the introspection block, the batch-size cap, and per-mutation rate
// limiting counting every batched mutation. Single-object requests
// must stay byte-for-byte the old behavior.
import { describe, it, expect } from 'vitest';
import { yoga, GRAPHQL_BATCH_LIMIT } from '../src/graphql.ts';

const DUNGEONS = [
  { id: 34, name: '鲲鹏图千山', size: 10, is_current: 1, sort_order: 9, video_url: '', video_title: '', season: 'S5', category: '传薪', level: 100, version: 'intl-v2.4' },
  { id: 35, name: '霜催落月', size: 5, is_current: 1, sort_order: 11, video_url: '', video_title: '', season: 'S5', category: '传薪', level: 100, version: 'intl-v2.4' },
];
const BOSSES = [
  { id: 67, name: '天涯客', talent: '', source: '', note: '', sort_order: 66, dungeon: '鲲鹏图千山', guide: '', mechanics_json: '[]', talents_json: null, shouts_json: '[]' },
  { id: 65, name: '桃靥剑姬', talent: '', source: '', note: '', sort_order: 64, dungeon: '霜催落月', guide: '', mechanics_json: '[]', talents_json: null, shouts_json: '[]' },
];

// Routing FakeDB in the perf-batch.test.ts shape. `explode` makes every
// statement throw an internal-looking error, to prove masking holds
// inside a batch.
let explode = false;
function stmt(sql: string) {
  const clean = sql.replace(/"/g, '');
  const q = {
    _binds: [] as unknown[],
    bind(...a: unknown[]) { this._binds = a; return this; },
    async raw() { const res = await this.all(); return (res.results || []).map((r: any) => Object.values(r)); },
    async first() { const res = await this.all(); return (res.results || [])[0] || null; },
    async all() {
      if (explode) throw new Error('D1_ERROR: internal table layout detail');
      if (/FROM settings/.test(clean) && /tenant IN \(/.test(clean)) {
        // Batched setting loader: binds are tenant ids (deduped) then keys (deduped).
        const n = (clean.match(/tenant IN \(([^)]*)\)/)[1].match(/\?/g) || []).length;
        const tenantIds = this._binds.slice(0, n);
        const keys = this._binds.slice(n);
        const rows = keys.includes('game_version')
          ? tenantIds.map((tenant) => ({ tenant, key: 'game_version', value: '国际服 V2.4「滹沱」' }))
          : [];
        return { results: rows };
      }
      if (/FROM settings/.test(clean)) {
        return { results: this._binds[1] === 'game_version' ? [{ value: '国际服 V2.4「滹沱」' }] : [] };
      }
      if (/FROM dungeons WHERE name IN \(/.test(clean)) {
        return { results: DUNGEONS.filter((d) => this._binds.map(String).includes(d.name)) };
      }
      if (/FROM dungeons WHERE id IN \(/.test(clean)) {
        return { results: DUNGEONS.filter((d) => this._binds.map(Number).includes(d.id)) };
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

let ipCounter = 0;
async function post(body: unknown, ip?: string) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (ip) headers['cf-connecting-ip'] = ip;
  const request = new Request('http://local/graphql', {
    method: 'POST', headers, body: JSON.stringify(body),
  });
  // Mirror worker.ts assembly: one context (with its memo map) per HTTP
  // request, shared by every operation in the batch.
  const ctx = {
    env, request, user: null,
    locale: 'zh-CN', browserLocale: 'zh-CN', tz: 'Asia/Shanghai',
    executionCtx: undefined, _memo: new Map(),
  };
  const res = await (yoga as any).fetch(request, ctx);
  return { status: res.status, json: await res.json() };
}

const DEX_QUERY = '{ dexPage { currentVersion current { name bosses { name } } } }';

describe('graphql batching', () => {
  it('array payload returns one result per operation, in order', async () => {
    const { status, json } = await post([
      { query: '{ __typename }' },
      { query: DEX_QUERY },
    ]);
    expect(status).toBe(200);
    expect(Array.isArray(json)).toBe(true);
    expect(json).toHaveLength(2);
    expect(json[0].data.__typename).toBe('Query');
    expect(json[1].data.dexPage.currentVersion).toBe('国际服 V2.4「滹沱」');
    expect(json[1].data.dexPage.current.map((d: any) => d.name)).toEqual(['鲲鹏图千山', '霜催落月']);
    expect(json[1].errors).toBeUndefined();
  });

  it('single-object payload is unchanged (object, not array)', async () => {
    const { status, json } = await post({ query: DEX_QUERY });
    expect(status).toBe(200);
    expect(Array.isArray(json)).toBe(false);
    expect(json.data.dexPage.current).toHaveLength(2);
  });

  it('a failing operation does not poison its siblings', async () => {
    const { status, json } = await post([
      { query: '{ __typename }' },
      { query: '{ noSuchField }' },
      { query: DEX_QUERY },
    ]);
    expect(status).toBe(200);
    expect(json[0].data.__typename).toBe('Query');
    expect(json[1].errors?.length).toBeGreaterThan(0);
    expect(json[2].data.dexPage.current).toHaveLength(2);
  });

  it('unexpected resolver errors stay masked inside a batch', async () => {
    explode = true;
    try {
      const { json } = await post([
        { query: DEX_QUERY },
        { query: '{ __typename }' },
      ]);
      // The dex operation fails against the exploding DB; whatever
      // error surface it takes, internal detail must not leak, and the
      // sibling still succeeds.
      const dexText = JSON.stringify(json[0]);
      expect(dexText).not.toContain('internal table layout detail');
      expect(dexText).not.toContain('D1_ERROR');
      expect(json[1].data.__typename).toBe('Query');
    } finally {
      explode = false;
    }
  });

  it('introspection stays blocked inside a batch', async () => {
    const { json } = await post([
      { query: '{ __schema { queryType { name } } }' },
      { query: '{ __typename }' },
    ]);
    // Blocked at parse, masked exactly like the single-operation path:
    // an error item with no schema data, sibling unaffected.
    expect(json[0].data?.__schema).toBeUndefined();
    expect(json[0].errors?.length).toBeGreaterThan(0);
    expect(JSON.stringify(json[0])).not.toContain('queryType');
    expect(json[1].data.__typename).toBe('Query');
  });

  it('batch at the cap succeeds, over the cap is rejected whole', async () => {
    const atCap = Array.from({ length: GRAPHQL_BATCH_LIMIT }, () => ({ query: '{ __typename }' }));
    const okRes = await post(atCap);
    expect(okRes.status).toBe(200);
    expect(okRes.json).toHaveLength(GRAPHQL_BATCH_LIMIT);

    const overCap = Array.from({ length: GRAPHQL_BATCH_LIMIT + 1 }, () => ({ query: '{ __typename }' }));
    const overRes = await post(overCap);
    expect(overRes.status).toBe(413);
    expect(JSON.stringify(overRes.json)).toContain(`limited to ${GRAPHQL_BATCH_LIMIT} operations`);
  });

  it('per-mutation rate limiting counts every batched mutation', async () => {
    // createGrouping rate-limits first thing in the resolver
    // (10/min/IP) before the write gate, so an anonymous batch of 10
    // consumes the whole allowance and the 11th — sent solo — is
    // rate-limited. A unique IP isolates the in-memory counter.
    const ip = `203.0.113.${++ipCounter}`;
    const mutation = {
      query: 'mutation { createGrouping(input: { slug: "nope", title: "t", type: ACTIVITY, startsAt: "2999-01-01T00:00:00Z" }) { ok errorCode } }',
    };
    const batch = Array.from({ length: 10 }, () => mutation);
    const { status, json } = await post(batch, ip);
    expect(status).toBe(200);
    expect(json).toHaveLength(10);
    for (const item of json) {
      expect(item.data.createGrouping.ok).toBe(false);
      expect(item.data.createGrouping.errorCode).not.toBe('rateLimited');
    }
    const eleventh = await post(mutation, ip);
    expect(eleventh.json.data.createGrouping.errorCode).toBe('rateLimited');
  });
});
