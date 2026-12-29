/* ===================================================
 * Agent GraphQL edge acceptance (the yanyun CLI surface,
 * replacing the MCP resource server removed 2026-12-28).
 * Runs the REAL gate/resolver/audit module and the REAL yoga
 * pipeline against a REAL local D1 (Miniflare) bootstrapped
 * from the migration chain, with grants issued by the REAL
 * agent-oauth data layer.
 *
 * Chain under test:
 *   token resolution (valid / revoked / garbage) -> scope gate
 *   allowlist (query roots, denied viewer subfields incl. through
 *   fragments, mutation atoms, proxy target needs the proxy atom
 *   in variables and inline, subscriptions, batches, malformed
 *   bodies fail closed) -> execution under the grant viewer
 *   (member gate inherited: another guild's car is invisible) ->
 *   self join + proxy join land on the right identity stamps ->
 *   audit rows agent.join / agent.proxy / agent.create.
 * =================================================== */
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { describe, it, expect, afterAll } from 'vitest';

function check(name: string, ok: boolean, extra = '') {
  expect(ok, extra ? `${name} — ${extra}` : name).toBe(true);
}
function eq(name: string, got: unknown, want: unknown) {
  check(name, JSON.stringify(got) === JSON.stringify(want),
    `got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
}

const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } }',
  d1Databases: { DB: 'harness-agent-graphql' },
}));
const db = await mf.getD1Database('DB');

{ // Bootstrap from the migration chain, like the drift gate / verifier.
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

const { yoga } = await import('../src/graphql.ts');
const agentGql = await import('../src/domains/platform/agent-graphql.ts');
const svc = await import('../src/domains/identity/agent-oauth.ts');
const identity = await import('../src/domains/identity/index.ts');
const guilds = await import('../src/domains/guilds/index.ts');
const groupings = await import('../src/domains/groupings/index.ts');
const { weekWindowUtc } = await import('../src/domains/platform/blocks.ts');
const { buildContext } = await import('../src/domains/platform/context.ts');
const { loadersOf } = await import('../src/domains/platform/loaders.ts');
const env = { DB: db, SESSION_SECRET: 'agent-graphql-test-secret' };
const DGID = '555000111222333444';
const DGID2 = '555999888777666555';
const NOW = Math.floor(Date.now() / 1000);
const [weekStart] = weekWindowUtc(0);
const CAR_START = weekStart + 3600;

async function makeMember(discordId: string, username: string, serverIds: string[]) {
  const userId = await identity.upsertUserOnLogin(db, {
    discordId, username, avatar: '',
    guildsJson: JSON.stringify(serverIds.map((id) => ({ id, name: 'Server', icon: '', owner: false }))),
    checkedAtSec: NOW,
  });
  await identity.upsertOAuthOnLogin(db, {
    userId, refreshToken: 'rt-' + discordId, scope: 'identify guilds guilds.members.read', nowSec: NOW,
  });
  return userId;
}

const GID = await guilds.insertTenant(db, { slug: 'cliguild', guildName: 'CLI测试百业', passwordHash: 'x' });
await guilds.setSettingValue(db, GID, 'discord_guild_id', DGID);
const GID2 = await guilds.insertTenant(db, { slug: 'otherguild', guildName: '别人百业', passwordHash: 'x' });
await guilds.setSettingValue(db, GID2, 'discord_guild_id', DGID2);

const DISCORD_A = '700000000000000001';
const DISCORD_B = '700000000000000002';
const DISCORD_C = '700000000000000003';
const userA = await makeMember(DISCORD_A, 'AUser', [DGID]);
const userB = await makeMember(DISCORD_B, 'BUser', [DGID]);
const userC = await makeMember(DISCORD_C, 'CUser', [DGID2]);
await groupings.upsertGuildMember(db, 'cliguild', DISCORD_A, '甲队员', 'AUser');
await groupings.upsertGuildMember(db, 'cliguild', DISCORD_B, '乙队员', 'BUser');
await identity.upsertNick(db, DISCORD_A, DGID, '甲队员', NOW);
await identity.upsertNick(db, DISCORD_B, DGID, '乙队员', NOW);

const EV1 = 10030100001; // self-join target: B seated, A joins
const EV2 = 10030100002; // proxy target: A proxy-seats B
const EV_OTHER = 10030100009; // a car in the other guild
await db.batch([
  db.prepare(`INSERT INTO events (id, tenant, title, type, status, created_by, starts_at_utc, max_slots) VALUES
    (${EV1}, ${GID}, 'CLI报名车', 'activity', 'open', '${DISCORD_B}', ${CAR_START}, 10),
    (${EV2}, ${GID}, 'CLI代报车', 'activity', 'open', '${DISCORD_A}', ${CAR_START}, 10),
    (${EV_OTHER}, ${GID2}, '别人家的车', 'activity', 'open', '${DISCORD_C}', ${CAR_START}, 10)`),
  db.prepare(`INSERT INTO signups (event_id, nickname, uid, discord_id, weapon) VALUES
    (${EV1}, '乙队员', 'uid-b-1', '${DISCORD_B}', '破竹·樽'),
    (${EV_OTHER}, '外人', 'uid-c-9', '${DISCORD_C}', '破竹·樽')`),
]);

const grantRead = await svc.issueAgentTokens(db, { userId: userA, clientId: 'yyc_test', clientName: 'yanyun CLI', scopes: 'read' });
const grantSignup = await svc.issueAgentTokens(db, { userId: userA, clientId: 'yyc_test', clientName: 'yanyun CLI', scopes: 'read signup' });
const grantFull = await svc.issueAgentTokens(db, { userId: userA, clientId: 'yyc_test', clientName: 'yanyun CLI', scopes: 'read signup proxy create' });

const body = (query: string, variables?: Record<string, unknown>) =>
  JSON.stringify({ query, variables });

async function executeAs(agent: Awaited<ReturnType<typeof agentGql.resolveAgentViewer>>, query: string, variables?: Record<string, unknown>) {
  const req = new Request('https://yanyun.app/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body(query, variables),
  });
  const ctx = buildContext(
    { env, request: req, executionCtx: undefined },
    { user: agent!.user, locale: agent!.locale, browserLocale: agent!.locale, tz: agent!.tz },
  );
  loadersOf(ctx);
  const res = await yoga.fetch(req, ctx);
  return res.json() as Promise<any>;
}

async function auditCount(action: string): Promise<number> {
  const row = await db.prepare(
    `SELECT COUNT(*) AS n FROM guild_audit_events WHERE action = ? AND tenant = ?`,
  ).bind(action, GID).first<{ n: number }>();
  return row?.n || 0;
}

describe('agent token resolution', () => {
  it('resolves a live grant to the member viewer; revoked/garbage refuse', async () => {
    const agent = await agentGql.resolveAgentViewer(env, grantFull.accessToken);
    check('live token resolves', !!agent);
    eq('viewer is the grant owner', agent?.user.discordId, DISCORD_A);
    eq('viewer guild snapshot rides along', agent?.user.guilds, [DGID]);
    eq('garbage token refuses', await agentGql.resolveAgentViewer(env, 'yyag_garbage'), null);
    const dead = await svc.issueAgentTokens(db, { userId: userA, clientId: 'yyc_test', clientName: 'yanyun CLI', scopes: 'read' });
    await svc.revokeAgentToken(db, userA, dead.grant.id);
    eq('revoked token refuses', await agentGql.resolveAgentViewer(env, dead.accessToken), null);
    eq('session-shaped bearer is not an agent token', agentGql.agentBearerToken('Bearer abc.def.ghi'), null);
    eq('agent bearer extracted', agentGql.agentBearerToken(`Bearer ${grantFull.accessToken}`), grantFull.accessToken);
  });
});

describe('agent scope gate', () => {
  const gate = agentGql.gateAgentOperation;
  it('allows the read surface and refuses everything past it', () => {
    check('viewer guilds query ok', gate(body('{ viewer { guilds { slug } } }'), 'read').ok);
    check('detail query ok', gate(body('query($id: ID!) { groupingDetailPage(id: $id) { grouping { id } } }', { id: '1' }), 'read').ok);
    check('dex query ok', gate(body('{ dexPage { currentVersion } }'), 'read').ok);
    check('calc mutation is read', gate(body('mutation($i: TiaolvInput!) { calcTiaolv(input: $i) { rows { key } } }', { i: {} }), 'read').ok);
    check('settings page denied', !gate(body('{ viewer { settingsPage { agentGrants { grants { id } } } } }'), 'read signup proxy create').ok);
    check('platform admin denied through fragment',
      !gate(body('{ viewer { ...F } } fragment F on Viewer { platformAdmin { __typename } }'), 'read signup proxy create').ok);
    check('unknown query root denied', !gate(body('{ guildAdminPage { x } }'), 'read').ok);
    check('subscription denied', !gate(body('subscription { viewer { guilds { slug } } }'), 'read').ok);
    check('malformed body fails closed', !gate('not json', 'read').ok);
    check('unparseable document fails closed', !gate(body('{ viewer {'), 'read').ok);
  });

  it('keys mutations to their atoms, proxy target to the proxy atom', () => {
    const join = 'mutation($input: JoinGroupingInput!) { joinGrouping(input: $input) { ok } }';
    check('read grant cannot join', !gate(body(join, { input: { groupingId: '1' } }), 'read').ok);
    check('signup grant joins self', gate(body(join, { input: { groupingId: '1' } }), 'read signup').ok);
    check('signup grant cannot proxy (variables)',
      !gate(body(join, { input: { groupingId: '1', forDiscordId: DISCORD_B } }), 'read signup').ok);
    check('proxy grant proxies (variables)',
      gate(body(join, { input: { groupingId: '1', forDiscordId: DISCORD_B } }), 'read signup proxy').ok);
    const joinInline = `mutation { joinGrouping(input: { groupingId: "1", nickname: "", weapon: "x", seatIndex: 0, forDiscordId: "${DISCORD_B}" }) { ok } }`;
    check('signup grant cannot proxy (inline literal)', !gate(body(joinInline), 'read signup').ok);
    check('null forDiscordId is self signup',
      gate(body(join, { input: { groupingId: '1', forDiscordId: null } }), 'read signup').ok);
    const create = 'mutation($input: CreateGroupingInput!) { createGrouping(input: $input) { ok } }';
    check('signup grant cannot create', !gate(body(create, { input: {} }), 'read signup').ok);
    check('create grant creates', gate(body(create, { input: {} }), 'read create').ok);
    check('management mutation denied even at full scope',
      !gate(body('mutation { disbandGrouping(id: "1") { ok } }'), 'read signup proxy create').ok);
    check('account mutation denied even at full scope',
      !gate(body('mutation { revokeAgentGrant(id: "1") { ok } }'), 'read signup proxy create').ok);
    const batch = JSON.stringify([
      { query: '{ viewer { guilds { slug } } }' },
      { query: join, variables: { input: { groupingId: '1' } } },
    ]);
    const verdict = gate(batch, 'read signup');
    check('batch judged as a whole', verdict.ok && verdict.write && verdict.mutations.includes('joinGrouping'));
    check('batch with one denied op refuses all', !gate(batch, 'read').ok);
  });
});

describe('agent execution + audit', () => {
  it('member gate inherited: another guild car is invisible', async () => {
    const agent = await agentGql.resolveAgentViewer(env, grantRead.accessToken);
    const out = await executeAs(agent,
      'query($id: ID!) { groupingDetailPage(id: $id) { grouping { id title } } }',
      { id: String(EV_OTHER) });
    eq('other guild grouping reads as not found', out.data?.groupingDetailPage?.grouping ?? null, null);
  });

  it('self join lands on the caller stamp and audits agent.join', async () => {
    const agent = await agentGql.resolveAgentViewer(env, grantSignup.accessToken);
    const query = 'mutation($input: JoinGroupingInput!) { joinGrouping(input: $input) { ok errorCode } }';
    const variables = { input: { groupingId: String(EV1), nickname: '', weapon: '裂石·威', seatIndex: 0 } };
    const verdict = agentGql.gateAgentOperation(body(query, variables), agent!.grant.scopes);
    check('gate passes self join', verdict.ok);
    const out = await executeAs(agent, query, variables);
    eq('join ok', out.data?.joinGrouping?.ok, true);
    const row = await db.prepare(
      `SELECT discord_id FROM signups WHERE event_id = ? AND discord_id = ?`,
    ).bind(EV1, DISCORD_A).first<{ discord_id: string }>();
    check('seat stamped with caller identity', !!row);
    await agentGql.auditAgentWrites(env, agent!, body(query, variables), verdict, JSON.stringify(out));
    eq('agent.join audited', await auditCount('agent.join'), 1);
  });

  it('proxy join seats the fellow member and audits agent.proxy', async () => {
    const agent = await agentGql.resolveAgentViewer(env, grantFull.accessToken);
    const query = 'mutation($input: JoinGroupingInput!) { joinGrouping(input: $input) { ok errorCode } }';
    const variables = {
      input: { groupingId: String(EV2), nickname: '', weapon: '破竹·樽', seatIndex: 0, forDiscordId: DISCORD_B },
    };
    const verdict = agentGql.gateAgentOperation(body(query, variables), agent!.grant.scopes);
    check('gate passes proxy join at proxy scope', verdict.ok && verdict.proxy);
    const out = await executeAs(agent, query, variables);
    check('proxy join ok', out.data?.joinGrouping?.ok === true, JSON.stringify(out));
    const row = await db.prepare(
      `SELECT discord_id, created_by_discord_id FROM signups WHERE event_id = ? AND discord_id = ?`,
    ).bind(EV2, DISCORD_B).first<{ discord_id: string; created_by_discord_id: string | null }>();
    check('seat landed on the proxied member', !!row);
    eq('proxy signer recorded', row?.created_by_discord_id, DISCORD_A);
    await agentGql.auditAgentWrites(env, agent!, body(query, variables), verdict, JSON.stringify(out));
    eq('agent.proxy audited', await auditCount('agent.proxy'), 1);
  });

  it('create lands led by the grant owner and audits agent.create', async () => {
    const agent = await agentGql.resolveAgentViewer(env, grantFull.accessToken);
    const query = 'mutation($input: CreateGroupingInput!) { createGrouping(input: $input) { ok errorCode grouping { id title } } }';
    const variables = {
      input: {
        slug: 'cliguild', title: 'CLI建车', type: 'ACTIVITY',
        startsAt: String(NOW + 7200), seats: [{ nickname: '', weapon: '裂石·威' }],
      },
    };
    const verdict = agentGql.gateAgentOperation(body(query, variables), agent!.grant.scopes);
    check('gate passes create at create scope', verdict.ok);
    const out = await executeAs(agent, query, variables);
    check('create ok', out.data?.createGrouping?.ok === true, JSON.stringify(out));
    await agentGql.auditAgentWrites(env, agent!, body(query, variables), verdict, JSON.stringify(out));
    eq('agent.create audited', await auditCount('agent.create'), 1);
  });
});

afterAll(async () => { await mf.dispose(); });
