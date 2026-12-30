// Account-synced graduation plans: owner isolation, per-account
// cap, verbatim round-trip of a sect slug this server does not know
// yet (never relabeled), shape rejection for non-slugs, and the
// agent-grant gate admitting the Companion operations under the
// scopes its grant already carries (read + signup). Real service +
// repository against Miniflare D1 from the migration chain.
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { describe, it, expect, afterAll } from 'vitest';
import { gearResolvers } from '../src/domains/gear/graphql.ts';
import {
  listGraduationPlans, saveGraduationPlan, deleteGraduationPlan,
  sanitizeGraduationPlan, GRADUATION_PLAN_LIMIT,
} from '../src/domains/gear/gradplans.ts';
import { gateAgentOperation } from '../src/domains/platform/agent-graphql.ts';

const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } }',
  d1Databases: { DB: 'harness-gradplans' },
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

const U1 = 20000000001;
const U2 = 20000000002;

describe('graduation plan sync', () => {
  it('saves and lists own plans with typed IDs', async () => {
    const r = await saveGraduationPlan(db, U1, {
      name: '裂石·霄方案', sectSlug: 'lieshi-xiao', text: '大外功 90.6',
      precision: 100, crit: 56, affinity: 15,
      resultTotal: 88.5, resultSource: 'server',
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(String(r.plan.id)).toMatch(/^33\d{9}$/);
    const mine = await listGraduationPlans(db, U1);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({
      name: '裂石·霄方案', sectSlug: 'lieshi-xiao', text: '大外功 90.6',
      precision: 100, crit: 56, affinity: 15,
      resultTotal: 88.5, resultSource: 'server',
    });
  });

  it('isolates owners: another user sees and deletes nothing', async () => {
    expect(await listGraduationPlans(db, U2)).toEqual([]);
    const mine = await listGraduationPlans(db, U1);
    expect(await deleteGraduationPlan(db, U2, mine[0].id)).toBe(false);
    expect(await listGraduationPlans(db, U1)).toHaveLength(1);
    expect(await deleteGraduationPlan(db, U1, mine[0].id)).toBe(true);
    expect(await listGraduationPlans(db, U1)).toEqual([]);
  });

  it('round-trips an unknown sect slug verbatim', async () => {
    const r = await saveGraduationPlan(db, U1, {
      sectSlug: 'future-sect-9', text: '劲 57.4', resultTotal: 50, resultSource: 'local-estimate',
    });
    expect(r.ok).toBe(true);
    const mine = await listGraduationPlans(db, U1);
    expect(mine[0].sectSlug).toBe('future-sect-9');
    await deleteGraduationPlan(db, U1, mine[0].id);
  });

  it('rejects non-slug sect values and clamps the rest', async () => {
    expect(sanitizeGraduationPlan({ sectSlug: '裂石·霄' })).toBeNull();
    expect(sanitizeGraduationPlan({ sectSlug: '' })).toBeNull();
    expect(sanitizeGraduationPlan({ sectSlug: 'x'.repeat(41) })).toBeNull();
    const clean = sanitizeGraduationPlan({
      sectSlug: 'lieshi-wei', name: 'n'.repeat(60), text: 't'.repeat(21000),
      precision: 150, crit: -1, affinity: Number.NaN,
      resultTotal: 101, resultSource: 'bogus',
    });
    expect(clean?.name).toHaveLength(40);
    expect(clean?.text).toHaveLength(20000);
    expect(clean?.precision).toBeNull();
    expect(clean?.crit).toBeNull();
    expect(clean?.affinity).toBeNull();
    expect(clean?.resultTotal).toBeNull();
    expect(clean?.resultSource).toBeNull();
  });

  it('enforces the per-account cap', async () => {
    for (let i = 0; i < GRADUATION_PLAN_LIMIT; i++) {
      const r = await saveGraduationPlan(db, U2, { sectSlug: 'lieshi-wei', text: `plan ${i}` });
      expect(r.ok).toBe(true);
    }
    const over = await saveGraduationPlan(db, U2, { sectSlug: 'lieshi-wei', text: 'one too many' });
    expect(over).toEqual({ ok: false, errorCode: 'graduationPlanLimit' });
    expect(await listGraduationPlans(db, U2)).toHaveLength(GRADUATION_PLAN_LIMIT);
  });

  it('resolvers require login and scope to the caller', async () => {
    const anon: any = { env: { DB: db }, locale: 'zh-CN', user: null, request: new Request('http://localhost/graphql') };
    expect(await gearResolvers.Query.myGraduationPlans(null, {}, anon)).toEqual([]);
    const denied = await gearResolvers.Mutation.saveGraduationPlan(
      null, { input: { sectSlug: 'lieshi-xiao' } }, anon);
    expect(denied).toMatchObject({ ok: false, errorCode: 'loginRequired' });
  });

  it('agent gate admits plan sync under read + signup, denies read-only writes', () => {
    const query = JSON.stringify({ query: 'query { myGraduationPlans { id sectSlug } }' });
    expect(gateAgentOperation(query, 'read signup').ok).toBe(true);
    const save = JSON.stringify({
      query: 'mutation($input: GraduationPlanInput!) { saveGraduationPlan(input: $input) { ok } }',
      variables: { input: { sectSlug: 'lieshi-xiao' } },
    });
    expect(gateAgentOperation(save, 'read signup').ok).toBe(true);
    expect(gateAgentOperation(save, 'read').ok).toBe(false);
    const del = JSON.stringify({ query: 'mutation { deleteGraduationPlan(id: "1") { ok } }' });
    expect(gateAgentOperation(del, 'read signup').ok).toBe(true);
    expect(gateAgentOperation(del, 'read').ok).toBe(false);
  });
});
