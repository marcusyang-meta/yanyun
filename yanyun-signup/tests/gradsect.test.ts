// Graduation sect honesty: the thirteenth sect (裂石·霄) resolves by
// slug, an unknown sect is an error (never a silent fallback to
// another sect), and a sect without a target recipe says so in the
// result instead of presenting a no-penalty count score as
// recipe-backed. Runs the real resolver against a real local D1
// (Miniflare) bootstrapped from the migration chain.
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { describe, it, expect, afterAll } from 'vitest';
import { gearResolvers } from '../src/domains/gear/graphql.ts';

const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } }',
  d1Databases: { DB: 'harness-gradsect' },
}));
const db = await mf.getD1Database('DB');

{
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const { splitSqlStatements } = await import('../scripts/ci/schema-shape.mjs');
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    for (const stmt of splitSqlStatements(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      await db.prepare(stmt).run();
    }
  }
}

afterAll(async () => { await mf.dispose(); });

const ctx: any = {
  env: { DB: db },
  locale: 'zh-CN',
  user: null,
  request: new Request('http://localhost/graphql', {
    headers: { 'cf-connecting-ip': '203.0.113.7' },
  }),
};
const calc = (sectSlug: string) => gearResolvers.Mutation.calcGraduation(
  null,
  { input: { sectSlug, items: [{ slot: 'mainWeapon', affixes: [{ key: 'power', value: 57.4, resonance: false }] }], precision: 100, crit: 80, affinity: 40 } },
  ctx,
);

describe('calcGraduation sect resolution', () => {
  it('migration chain seeds 裂石·霄 as lieshi-xiao', async () => {
    const row = await db.prepare("SELECT name, slug, family FROM schools WHERE slug = 'lieshi-xiao'").first();
    expect(row).toMatchObject({ name: '裂石·霄', slug: 'lieshi-xiao', family: '裂石' });
  });

  it('scores 裂石·霄 under its own name and flags the missing recipe', async () => {
    const r = await calc('lieshi-xiao');
    expect(r.sectName).toBe('裂石·霄');
    expect(r.hasTargetRecipe).toBe(false);
    expect(r.total).toBeGreaterThan(0);
  });

  it('rejects an unknown sect instead of falling back', async () => {
    await expect(calc('lieshi-nope')).rejects.toThrow('未知流派');
    await expect(calc('mingjin-hongg')).rejects.toThrow('未知流派');
    await expect(calc('')).rejects.toThrow('未知流派');
  });

  it('still accepts the canonical Chinese name from legacy clients', async () => {
    const r = await calc('裂石·霄');
    expect(r.sectName).toBe('裂石·霄');
  });
});
