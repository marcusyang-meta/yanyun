// Per-request entity loaders (platform/loaders.ts): canonical
// DataLoader semantics — same-tick coalescing, per-request dedup,
// per-key error isolation, batch-failure eviction, clear/prime,
// numeric/string key normalization, D1 bind-limit chunking — plus
// registry isolation (one registry per HTTP request; batched
// operations inherit it, separate requests never share).
import { describe, it, expect } from 'vitest';
import { Loader, createLoaders, loadersOf, pairKey, splitPairKey } from '../src/domains/platform/loaders.ts';
import { buildContext } from '../src/domains/platform/context.ts';

describe('Loader core semantics', () => {
  it('coalesces same-tick loads into one batch call, aligned by key', async () => {
    const calls: number[][] = [];
    const loader = new Loader<number, string>(async (keys) => {
      calls.push([...keys]);
      return keys.map((k) => `v${k}`);
    });
    const [a, b, c] = await Promise.all([loader.load(3), loader.load(1), loader.load(2)]);
    expect([a, b, c]).toEqual(['v3', 'v1', 'v2']);
    expect(calls).toEqual([[3, 1, 2]]);
  });

  it('dedups the same key within a request, across ticks', async () => {
    let calls = 0;
    const loader = new Loader<number, number>(async (keys) => {
      calls++;
      return keys.map((k) => k * 10);
    });
    expect(await loader.load(5)).toBe(50);
    expect(await loader.load(5)).toBe(50);
    expect(calls).toBe(1);
  });

  it('loads in later ticks form a new batch', async () => {
    const calls: number[][] = [];
    const loader = new Loader<number, number>(async (keys) => {
      calls.push([...keys]);
      return keys.map((k) => k);
    });
    await loader.load(1);
    await loader.load(2);
    expect(calls).toEqual([[1], [2]]);
  });

  it('normalizes numeric and string forms of an ID key to one slot', async () => {
    const calls: unknown[][] = [];
    const loader = new Loader<number, string>(async (keys) => {
      calls.push([...keys]);
      return keys.map((k) => `row${Number(k)}`);
    }, { cacheKeyFn: (id) => String(Number(id)) });
    const [a, b] = await Promise.all([
      loader.load(1030100001),
      loader.load('1030100001' as unknown as number),
    ]);
    expect(a).toBe('row1030100001');
    expect(b).toBe(a);
    expect(calls).toEqual([[1030100001]]);
  });

  it('isolates per-key errors: siblings resolve, the bad key rejects', async () => {
    const loader = new Loader<number, string>(async (keys) =>
      keys.map((k) => (k === 2 ? new Error('bad key') : `v${k}`)));
    const results = await loader.loadMany([1, 2, 3]);
    expect(results[0]).toBe('v1');
    expect(results[1]).toBeInstanceOf(Error);
    expect(results[2]).toBe('v3');
    // Per-key rejection stays cached (canonical behavior).
    await expect(loader.load(2)).rejects.toThrow('bad key');
  });

  it('batch-level throw rejects all keys and evicts them for retry', async () => {
    let attempts = 0;
    const loader = new Loader<number, string>(async (keys) => {
      attempts++;
      if (attempts === 1) throw new Error('D1 unavailable');
      return keys.map((k) => `v${k}`);
    });
    await expect(Promise.all([loader.load(1), loader.load(2)])).rejects.toThrow('D1 unavailable');
    expect(await loader.load(1)).toBe('v1');
    expect(attempts).toBe(2);
  });

  it('wrong-length batch result is a batch failure, not silent misalignment', async () => {
    const loader = new Loader<number, string>(async () => ['only-one']);
    await expect(loader.loadMany([1, 2])).resolves.toEqual([
      expect.any(Error), expect.any(Error),
    ]);
  });

  it('clear evicts one key; clearAll evicts everything', async () => {
    let generation = 0;
    const loader = new Loader<number, number>(async (keys) => {
      generation++;
      return keys.map((k) => k + generation * 100);
    });
    expect(await Promise.all([loader.load(1), loader.load(2)])).toEqual([101, 102]);
    loader.clear(1);
    expect(await loader.load(1)).toBe(201);
    expect(await loader.load(2)).toBe(102);
    loader.clearAll();
    expect(await loader.load(2)).toBe(302);
  });

  it('prime fills only an empty slot and never overwrites', async () => {
    let calls = 0;
    const loader = new Loader<number, string>(async (keys) => {
      calls++;
      return keys.map((k) => `db${k}`);
    });
    loader.prime(1, 'primed');
    expect(await loader.load(1)).toBe('primed');
    expect(calls).toBe(0);
    loader.prime(1, 'overwrite attempt');
    expect(await loader.load(1)).toBe('primed');
    expect(await loader.load(2)).toBe('db2');
    loader.prime(2, 'too late');
    expect(await loader.load(2)).toBe('db2');
  });

  it('chunks batches at maxBatchSize (D1 bind-limit headroom)', async () => {
    const sizes: number[] = [];
    const loader = new Loader<number, number>(async (keys) => {
      sizes.push(keys.length);
      return keys.map((k) => k);
    }, { maxBatchSize: 3 });
    const out = await loader.loadMany([1, 2, 3, 4, 5, 6, 7]);
    expect(out).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(sizes).toEqual([3, 3, 1]);
  });

  it('pairKey round-trips composite keys', () => {
    expect(splitPairKey(pairKey(1030100001, 'discord_guild_id'))).toEqual(['1030100001', 'discord_guild_id']);
    expect(splitPairKey(pairKey(5, 'DG-1'))).toEqual(['5', 'DG-1']);
  });
});

describe('loader registry isolation', () => {
  const fakeDb = { prepare: () => { throw new Error('no DB in registry test'); } } as unknown as D1Database;
  const makeCtx = () => buildContext(
    { env: { DB: fakeDb } as never, request: new Request('http://local/graphql'), executionCtx: undefined },
    { user: null, locale: 'zh-CN', browserLocale: 'zh-CN', tz: null },
  );

  it('one registry per request; batched-op child inherits it', () => {
    const ctx = makeCtx();
    const registry = loadersOf(ctx);
    expect(loadersOf(ctx)).toBe(registry);
    // Yoga runs batched operations on Object.create(serverContext).
    const opChild = Object.create(ctx);
    expect(loadersOf(opChild)).toBe(registry);
  });

  it('separate requests never share a registry', () => {
    expect(loadersOf(makeCtx())).not.toBe(loadersOf(makeCtx()));
  });

  it('plain-object test contexts get a registry attached on first use', () => {
    const ctx = { env: { DB: fakeDb } } as never;
    const registry = loadersOf(ctx);
    expect(loadersOf(ctx)).toBe(registry);
    expect(registry.tenantById).toBeInstanceOf(Loader);
  });

  it('createLoaders builds independent registries over one DB handle', () => {
    expect(createLoaders(fakeDb)).not.toBe(createLoaders(fakeDb));
  });
});
