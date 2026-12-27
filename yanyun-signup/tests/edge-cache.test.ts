// Anonymous hub/dex edge cache: allowlist shape, bypass rules, key
// separation, and the manual fresh/stale windows. The pins that
// matter most: signed-in, mutation, batched, bookmark-anchored and
// error responses are NEVER cached, and a HIT never hands back a
// stale D1 bookmark.
import { describe, it, expect } from 'vitest';
import {
  anonymousCacheKey,
  serveAnonymousCached,
  EDGE_CACHE_FRESH_MS,
  EDGE_CACHE_STALE_MS,
  type EdgeCacheLike,
} from '../src/domains/platform/edge-cache.ts';

const HUB_QUERY = 'query AppViewerQuery { viewer { user { name } guilds { slug } } }';
const DEX_QUERY = 'query BossDexQuery { dexPage { currentVersion } }';

function gqlRequest(
  body: unknown,
  headers: Record<string, string> = {},
  url = 'https://yanyun.app/graphql',
): { request: Request; bodyText: string } {
  const bodyText = typeof body === 'string' ? body : JSON.stringify(body);
  const request = new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: bodyText,
  });
  return { request, bodyText };
}

async function keyFor(body: unknown, headers: Record<string, string> = {}, url?: string) {
  const { request, bodyText } = gqlRequest(body, headers, url);
  return anonymousCacheKey(request, bodyText);
}

describe('anonymousCacheKey allowlist', () => {
  it('anonymous hub (AppViewerQuery) and dex surfaces are cacheable', async () => {
    expect(await keyFor({ query: HUB_QUERY })).not.toBeNull();
    expect(await keyFor({ query: DEX_QUERY })).not.toBeNull();
    expect(await keyFor({ query: '{ hubPage { guilds { slug } } }' })).not.toBeNull();
    expect(await keyFor({ query: 'query Q($id: ID!) { bossPage(bossId: $id) { boss { id } } }', variables: { id: '1' } }))
      .not.toBeNull();
    // Root-level fragment spreads expand before the allowlist check.
    expect(await keyFor({ query: 'query Q { ...HubBits } fragment HubBits on Query { hubPage { guilds { slug } } }' }))
      .not.toBeNull();
  });

  it('signed-in requests never cache (session cookie or bearer)', async () => {
    expect(await keyFor({ query: HUB_QUERY }, { cookie: 'yy_session=abc' })).toBeNull();
    expect(await keyFor({ query: DEX_QUERY }, { cookie: 'other=1; yy_session=abc' })).toBeNull();
    expect(await keyFor({ query: DEX_QUERY }, { authorization: 'Bearer abc' })).toBeNull();
    // An unrelated cookie does not block the anonymous cache.
    expect(await keyFor({ query: DEX_QUERY }, { cookie: 'other=1' })).not.toBeNull();
  });

  it('bookmark-anchored requests bypass (read-your-writes)', async () => {
    expect(await keyFor({ query: HUB_QUERY }, { 'x-d1-bookmark': 'bm-1' })).toBeNull();
  });

  it('mutations, batches and non-allowlisted roots never cache', async () => {
    expect(await keyFor({ query: 'mutation M { hubPage { guilds { slug } } }' })).toBeNull();
    expect(await keyFor([{ query: DEX_QUERY }, { query: HUB_QUERY }])).toBeNull();
    // viewer-rooted queries in general carry seat data: not cacheable
    // unless they are exactly the hub operation.
    expect(await keyFor({ query: '{ viewer { guild(slug: "demo") { slug } } }' })).toBeNull();
    expect(await keyFor({ query: 'query OtherQuery { viewer { guilds { slug } } }' })).toBeNull();
    // Mixing an allowlisted root with anything else bypasses.
    expect(await keyFor({ query: '{ dexPage { currentVersion } viewer { guilds { slug } } }' })).toBeNull();
    expect(await keyFor({ query: '{ guildPage(slug: "demo") { slug } }' })).toBeNull();
    expect(await keyFor({ query: '{ __typename }' })).toBeNull();
    expect(await keyFor({ query: 'not graphql {' })).toBeNull();
    expect(await keyFor('not json')).toBeNull();
  });

  it('key separates locale, tz, variables and hostname; identical requests share', async () => {
    const base = await keyFor({ query: DEX_QUERY }, { 'x-locale': 'zh-CN', 'x-tz': 'Asia/Shanghai' });
    expect(await keyFor({ query: DEX_QUERY }, { 'x-locale': 'zh-CN', 'x-tz': 'Asia/Shanghai' })).toBe(base);
    expect(await keyFor({ query: DEX_QUERY }, { 'x-locale': 'en', 'x-tz': 'Asia/Shanghai' })).not.toBe(base);
    expect(await keyFor({ query: DEX_QUERY }, { 'x-locale': 'zh-CN', 'x-tz': 'UTC' })).not.toBe(base);
    expect(await keyFor({ query: DEX_QUERY }, { 'x-locale': 'zh-CN', 'x-tz': 'Asia/Shanghai' },
      'https://demo.yanyun.app/graphql')).not.toBe(base);
    const boss = { query: 'query Q($id: ID!) { bossPage(bossId: $id) { boss { id } } }' };
    expect(await keyFor({ ...boss, variables: { id: '1' } }))
      .not.toBe(await keyFor({ ...boss, variables: { id: '2' } }));
    // Variable key order does not fragment the cache.
    expect(await keyFor({ query: DEX_QUERY, variables: { a: 1, b: 2 } }))
      .toBe(await keyFor({ query: DEX_QUERY, variables: { b: 2, a: 1 } }));
  });
});

/* In-memory Cache API stand-in honoring the stored headers verbatim. */
function fakeCache() {
  const map = new Map<string, Response>();
  const cache: EdgeCacheLike = {
    match: async (request) => map.get(request.url)?.clone(),
    put: async (request, response) => { map.set(request.url, response.clone()); },
  };
  return { cache, map };
}

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
    ...init,
  });
}

describe('serveAnonymousCached', () => {
  it('MISS then HIT: produce runs once, HIT carries no D1 bookmark', async () => {
    const { cache } = fakeCache();
    let now = 1_000_000;
    let produced = 0;
    const background: Promise<unknown>[] = [];
    const serve = () => serveAnonymousCached({
      cache,
      keyUrl: 'https://edge-cache.yanyun.internal/graphql/test',
      now: () => now,
      waitUntil: (p) => { background.push(p); },
      produce: async () => {
        produced += 1;
        return jsonResponse(
          { data: { dexPage: { currentVersion: 'v1' } } },
          { headers: { 'x-d1-bookmark': 'bm-1' } },
        );
      },
    });

    const miss = await serve();
    expect(miss.headers.get('x-cache')).toBe('MISS');
    expect(miss.headers.get('x-d1-bookmark')).toBe('bm-1');
    await Promise.all(background);

    now += EDGE_CACHE_FRESH_MS - 1;
    const hit = await serve();
    expect(hit.headers.get('x-cache')).toBe('HIT');
    expect(hit.headers.get('x-d1-bookmark')).toBeNull();
    expect(await hit.json()).toEqual({ data: { dexPage: { currentVersion: 'v1' } } });
    expect(produced).toBe(1);
  });

  it('STALE window serves stale and refreshes in the background', async () => {
    const { cache } = fakeCache();
    let now = 1_000_000;
    let version = 'v1';
    const background: Promise<unknown>[] = [];
    const serve = () => serveAnonymousCached({
      cache,
      keyUrl: 'https://edge-cache.yanyun.internal/graphql/test',
      now: () => now,
      waitUntil: (p) => { background.push(p); },
      produce: async () => jsonResponse({ data: { dexPage: { currentVersion: version } } }),
    });

    await serve();
    await Promise.all(background.splice(0));

    version = 'v2';
    now += EDGE_CACHE_FRESH_MS + 1;
    const stale = await serve();
    expect(stale.headers.get('x-cache')).toBe('STALE');
    expect(await stale.json()).toEqual({ data: { dexPage: { currentVersion: 'v1' } } });
    await Promise.all(background.splice(0));

    const hit = await serve();
    expect(hit.headers.get('x-cache')).toBe('HIT');
    expect(await hit.json()).toEqual({ data: { dexPage: { currentVersion: 'v2' } } });
  });

  it('past the stale window the request re-produces synchronously', async () => {
    const { cache } = fakeCache();
    let now = 1_000_000;
    let produced = 0;
    const background: Promise<unknown>[] = [];
    const serve = () => serveAnonymousCached({
      cache,
      keyUrl: 'https://edge-cache.yanyun.internal/graphql/test',
      now: () => now,
      waitUntil: (p) => { background.push(p); },
      produce: async () => {
        produced += 1;
        return jsonResponse({ data: { ok: produced } });
      },
    });
    await serve();
    await Promise.all(background.splice(0));
    now += EDGE_CACHE_FRESH_MS + EDGE_CACHE_STALE_MS + 1;
    const res = await serve();
    expect(res.headers.get('x-cache')).toBe('MISS');
    expect(await res.json()).toEqual({ data: { ok: 2 } });
  });

  it('error, set-cookie and non-200 responses are never stored', async () => {
    const cases: Array<() => Response> = [
      () => jsonResponse({ data: null, errors: [{ message: 'boom' }] }),
      () => jsonResponse({ data: { dexPage: {} } }, { headers: { 'set-cookie': 'yy_session=x' } }),
      () => jsonResponse({ data: { dexPage: {} } }, { status: 500 }),
    ];
    for (const make of cases) {
      const { cache, map } = fakeCache();
      const background: Promise<unknown>[] = [];
      const res = await serveAnonymousCached({
        cache,
        keyUrl: 'https://edge-cache.yanyun.internal/graphql/test',
        waitUntil: (p) => { background.push(p); },
        produce: async () => make(),
      });
      expect(res.headers.get('x-cache')).toBe('MISS');
      await Promise.all(background);
      expect(map.size).toBe(0);
    }
  });

  it('cache failures fall through to produce', async () => {
    const broken: EdgeCacheLike = {
      match: async () => { throw new Error('cache down'); },
      put: async () => { throw new Error('cache down'); },
    };
    const res = await serveAnonymousCached({
      cache: broken,
      keyUrl: 'https://edge-cache.yanyun.internal/graphql/test',
      waitUntil: () => {},
      produce: async () => jsonResponse({ data: { ok: true } }),
    });
    expect(res.headers.get('x-cache')).toBe('MISS');
    expect(await res.json()).toEqual({ data: { ok: true } });
  });
});
