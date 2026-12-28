// Recurring-car edge safeguards: lazy on-read materialization
// plus auto-signup skip notifications.
//
// The lifecycle trigger (complete/disband) has a blind spot: an
// instance that simply runs its course — nobody completes or
// disbands it — never surfaces the next instance, and the
// series silently stalls. There is no scheduled sweep (marcus
// ruling), so the read paths carry the backstop. Rules pinned:
//  1) A guild list read materializes overdue series before
//     answering: the next instance is in the very list being
//     read, exactly once (a repeat read creates nothing).
//  2) A series car's detail read materializes its overdue
//     series; a stopped or not-yet-due series creates nothing
//     on either read.
//  3) A disbanded future instance whose lifecycle trigger
//     failed (chain pointer in the future, nothing on the
//     calendar) is still caught by the list read — overdue is
//     judged on instances, not the pointer — and its week is
//     skipped, not resurrected.
//  4) One series' materialization failure never fails the
//     list read or blocks the guild's other series.
//  5) Concurrent triggers for the same series create exactly
//     one instance; the per-read cap bounds backlog work.
//  6) Auto-signup skips are never silent: full and same-week
//     duplicate skips notify the skipped member over the
//     existing channels (guild Discord webhook mention + Expo
//     push), grouped by reason in one message; seated members
//     get no notice; a failed send never fails materialization.
//
// Real Miniflare D1 from the migration chain (recurrence.test.ts
// precedent); Discord/Expo sends are captured by a fetch stub.
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } }',
  d1Databases: { DB: 'harness-recurrence-lazy' },
}));
const db = await mf.getD1Database('DB');

{ // Bootstrap from the migration chain, like the drift gate.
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
const identity = await import('../src/domains/identity/index.ts');
const guilds = await import('../src/domains/guilds/index.ts');
const groupings = await import('../src/domains/groupings/index.ts');
const { savePushToken } = await import('../src/domains/platform/push.ts');

const DGID = '555111222333444777';
const NOW = Math.floor(Date.now() / 1000);
const WEEK = 7 * 86400;
const WEBHOOK = 'https://discord.com/api/webhooks/123456/abcdef';

const GID = await guilds.insertTenant(db, { slug: 'lazytest', guildName: '兜底测试百业', passwordHash: 'x', announcement: '' });
await guilds.setSettingValue(db, GID, 'discord_guild_id', DGID);

async function makeMember(discordId: string, username: string, nick: string) {
  const userId = await identity.upsertUserOnLogin(db, {
    discordId, username, avatar: '',
    guildsJson: JSON.stringify([{ id: DGID, name: 'Server', icon: '', owner: false }]),
    checkedAtSec: NOW,
  });
  await identity.upsertOAuthOnLogin(db, {
    userId, refreshToken: 'rt-' + discordId, scope: 'identify guilds guilds.members.read', nowSec: NOW,
  });
  await identity.upsertGuildMember(db, GID, discordId, nick, username);
  await identity.upsertNick(db, discordId, DGID, nick, NOW);
  return { userId, discordId, name: username, guilds: [DGID] as string[] };
}

const leader = await makeMember('700000000000000301', 'LeaderUser', '甲队长');
const memberB = await makeMember('700000000000000302', 'BUser', '乙队员');
const memberC = await makeMember('700000000000000303', 'CUser', '丙队员');
const memberD = await makeMember('700000000000000304', 'DUser', '丁队员');
const memberE = await makeMember('700000000000000305', 'EUser', '戊队员');
// Extra members so notify scenarios never week-duplicate each
// other: every series here materializes into the same week.
const memberF = await makeMember('700000000000000306', 'FUser', '己队员');
const memberG = await makeMember('700000000000000307', 'GUser', '庚队员');
const memberH = await makeMember('700000000000000308', 'HUser', '辛队员');

/* waitUntil work (skip notifications, roster touch) is collected
 * so a test can flush it before asserting on sends. */
const pending: Promise<unknown>[] = [];
async function flushWaitUntil() {
  while (pending.length) {
    await Promise.all(pending.splice(0).map((p) => Promise.resolve(p).catch(() => {})));
  }
}

async function gql(user: any, query: string, variables: any = {}) {
  const ctx = {
    env: { DB: db }, request: new Request('http://local/graphql'), user,
    locale: 'zh-CN', browserLocale: 'zh-CN', tz: 'Asia/Shanghai',
    executionCtx: { waitUntil(p: Promise<unknown>) { pending.push(p); } },
  };
  const res = await yoga.fetch(new Request('http://local/graphql', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  }), ctx as any);
  return res.json();
}

const LIST = `query($slug: String!, $tab: GroupingTab!) {
  groupingListPage(slug: $slug, tab: $tab) { groupings { id title startsAt } }
}`;
const DETAIL = `query($slug: String, $id: ID!) {
  groupingDetailPage(slug: $slug, id: $id) { grouping { id } }
}`;

async function seriesCar(opts: { title: string; startsAtUtc: number; maxSlots?: number }) {
  const maxSlots = opts.maxSlots ?? 10;
  const r = await groupings.insertEvent(db, {
    tenant: GID, title: opts.title, type: 'activity', description: '',
    starts_at: '', starts_at_utc: opts.startsAtUtc, max_slots: maxSlots, status: 'open',
    origin: 'member', created_by: '热心侠客', dungeon: '',
    creator_user_id: leader.userId, created_tz: 'Asia/Shanghai',
  });
  const eventId = r.last_row_id;
  const ruleId = await groupings.createRecurrenceRuleForEvent(db, {
    tenant: GID, eventId, title: opts.title, type: 'activity', dungeon: '',
    maxSlots, fieldDefs: [], startsAtUtc: opts.startsAtUtc,
    tz: 'Asia/Shanghai', creatorUserId: leader.userId, nowSec: NOW,
  });
  return { eventId, ruleId };
}

async function instancesOf(ruleId: number) {
  const r = await db.prepare('SELECT * FROM events WHERE recurrence_id = ? ORDER BY starts_at_utc ASC')
    .bind(ruleId).all<any>();
  return r.results;
}

async function optIn(ruleId: number, m: typeof memberB, nickname: string, weapon: string, role: string, at: number) {
  await groupings.upsertAutoSignupOptIn(db, {
    tenant: GID, recurrenceId: ruleId, userId: m.userId, discordId: m.discordId,
    nickname, weapon, role, nowSec: at,
  });
}

/* Fetch stub capturing Discord webhook + Expo push sends. */
interface Sent { url: string; body: any }
const sent: Sent[] = [];
const realFetch = globalThis.fetch;
let fetchMode: 'ok' | 'webhook500' = 'ok';
beforeAll(() => {
  globalThis.fetch = (async (url: any, opts: any) => {
    const u = String(url);
    sent.push({ url: u, body: opts?.body ? JSON.parse(opts.body) : null });
    if (u.includes('discord.com/api/webhooks')) {
      return fetchMode === 'webhook500'
        ? new Response('boom', { status: 500 })
        : new Response(null, { status: 204 });
    }
    if (u.includes('/push/send')) {
      const msgs = JSON.parse(opts.body);
      return Response.json({ data: msgs.map(() => ({ status: 'ok', id: 'ticket-1' })) });
    }
    if (u.includes('/push/getReceipts')) return Response.json({ data: {} });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
});
afterAll(() => { globalThis.fetch = realFetch; });

const webhookSends = () => sent.filter((s) => s.url.includes('discord.com/api/webhooks'));
const pushSends = () => sent.filter((s) => s.url.includes('/push/send'));

describe('lazy materialization on read', () => {
  it('list read materializes a missed instance and shows it in the same response, exactly once', async () => {
    const start = NOW - 3600; // ran an hour ago; nobody completed/disbanded it
    const { ruleId } = await seriesCar({ title: '列表兜底车', startsAtUtc: start });
    expect((await instancesOf(ruleId)).length).toBe(1);

    const res = await gql(leader, LIST, { slug: 'lazytest', tab: 'ALL' });
    expect(res.errors).toBeUndefined();
    const rows = await instancesOf(ruleId);
    expect(rows.length).toBe(2);
    expect(rows[1].starts_at_utc).toBe(start + WEEK);
    expect(rows[1].status).toBe('open');
    // The new instance is in the very list that triggered it.
    const listed = res.data.groupingListPage.groupings.map((g: any) => g.id);
    expect(listed).toContain(String(rows[1].id));
    const audit = await db.prepare(
      "SELECT * FROM guild_audit_events WHERE tenant = ? AND action = 'event.recurrence' AND target_id = ?",
    ).bind(GID, String(rows[1].id)).all<any>();
    expect(audit.results.length).toBe(1);

    // A repeat read is a no-op: the future instance exists.
    await gql(leader, LIST, { slug: 'lazytest', tab: 'ALL' });
    expect((await instancesOf(ruleId)).length).toBe(2);
  });

  it('detail read materializes its overdue series, exactly once', async () => {
    const start = NOW - 7200;
    const { eventId, ruleId } = await seriesCar({ title: '详情兜底车', startsAtUtc: start });
    const res = await gql(memberB, DETAIL, { slug: 'lazytest', id: String(eventId) });
    expect(res.errors).toBeUndefined();
    const rows = await instancesOf(ruleId);
    expect(rows.length).toBe(2);
    expect(rows[1].starts_at_utc).toBe(start + WEEK);
    await gql(memberB, DETAIL, { slug: 'lazytest', id: String(eventId) });
    expect((await instancesOf(ruleId)).length).toBe(2);
  });

  it('stopped and not-yet-due series create nothing on list or detail reads', async () => {
    const stopped = await seriesCar({ title: '已停兜底车', startsAtUtc: NOW - 3600 });
    await groupings.stopRecurrenceRule(db, stopped.ruleId, NOW);
    const future = await seriesCar({ title: '未到期车', startsAtUtc: NOW + 2 * 86400 });

    await gql(leader, LIST, { slug: 'lazytest', tab: 'ALL' });
    await gql(leader, DETAIL, { slug: 'lazytest', id: String(stopped.eventId) });
    await gql(leader, DETAIL, { slug: 'lazytest', id: String(future.eventId) });
    expect((await instancesOf(stopped.ruleId)).length).toBe(1);
    expect((await instancesOf(future.ruleId)).length).toBe(1);
  });

  it('a disbanded future instance with a failed trigger is caught by the list read; its week is skipped', async () => {
    const start = NOW - 3600;
    const { ruleId } = await seriesCar({ title: '触发失败车', startsAtUtc: start });
    const m = await groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, NOW);
    expect(m.createdEventId).toBeTruthy();
    // Disband the future instance WITHOUT the lifecycle trigger
    // (the trigger failed after the disband succeeded): pointer
    // is in the future, nothing is on the calendar.
    await groupings.deleteEventCascade(db, m.createdEventId!, null);
    const rule = await groupings.getRecurrenceRule(db, ruleId);
    expect(rule!.last_starts_at_utc).toBe(start + WEEK);

    await gql(leader, LIST, { slug: 'lazytest', tab: 'ALL' });
    const rows = await instancesOf(ruleId);
    expect(rows.length).toBe(2);
    expect(rows[1].starts_at_utc).toBe(start + 2 * WEEK);
  });

  it('one series failing never fails the list read or blocks other series', async () => {
    const bad = await seriesCar({ title: '故障兜底车', startsAtUtc: NOW - 3600 });
    const good = await seriesCar({ title: '健康兜底车', startsAtUtc: NOW - 3600 });
    await db.prepare(
      `CREATE TRIGGER inject_lazy_fail BEFORE INSERT ON events
       WHEN NEW.title = '故障兜底车'
       BEGIN SELECT RAISE(ABORT, 'injected lazy failure'); END`,
    ).run();
    try {
      const res = await gql(leader, LIST, { slug: 'lazytest', tab: 'ALL' });
      expect(res.errors).toBeUndefined();
      expect(res.data.groupingListPage.groupings.length).toBeGreaterThan(0);
      expect((await instancesOf(bad.ruleId)).length).toBe(1);
      expect((await instancesOf(good.ruleId)).length).toBe(2);
    } finally {
      await db.prepare('DROP TRIGGER inject_lazy_fail').run();
    }
    // The next read retries the failed series and delivers it.
    await gql(leader, LIST, { slug: 'lazytest', tab: 'ALL' });
    expect((await instancesOf(bad.ruleId)).length).toBe(2);
  });

  it('concurrent triggers create exactly one instance', async () => {
    const { ruleId } = await seriesCar({ title: '并发兜底车', startsAtUtc: NOW - 3600 });
    const [a, b] = await Promise.all([
      groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, NOW),
      groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, NOW),
    ]);
    const created = [a.createdEventId, b.createdEventId].filter(Boolean);
    expect(created.length).toBe(1);
    expect((await instancesOf(ruleId)).length).toBe(2);
  });

  it('the per-read cap bounds backlog work; the rest materialize on the next pass', async () => {
    // A separate guild so only these series are overdue in it.
    const gid2 = await guilds.insertTenant(db, { slug: 'lazytest2', guildName: '积压百业', passwordHash: 'x', announcement: '' });
    const ruleIds: number[] = [];
    for (let i = 0; i < groupings.LAZY_MATERIALIZE_LIMIT + 1; i++) {
      const r = await groupings.insertEvent(db, {
        tenant: gid2, title: `积压车${i}`, type: 'activity', description: '',
        starts_at: '', starts_at_utc: NOW - 3600, max_slots: 10, status: 'open',
        origin: 'member', created_by: '热心侠客', dungeon: '',
        creator_user_id: leader.userId, created_tz: 'Asia/Shanghai',
      });
      ruleIds.push(await groupings.createRecurrenceRuleForEvent(db, {
        tenant: gid2, eventId: r.last_row_id, title: `积压车${i}`, type: 'activity',
        dungeon: '', maxSlots: 10, fieldDefs: [], startsAtUtc: NOW - 3600,
        tz: 'Asia/Shanghai', creatorUserId: leader.userId, nowSec: NOW,
      }));
    }
    const first = await groupings.materializeOverdueRecurrencesForTenant(db, gid2, NOW);
    expect(first.createdEventIds.length).toBe(groupings.LAZY_MATERIALIZE_LIMIT);
    const second = await groupings.materializeOverdueRecurrencesForTenant(db, gid2, NOW);
    expect(second.createdEventIds.length).toBe(1);
    for (const ruleId of ruleIds) {
      expect((await instancesOf(ruleId)).length).toBe(2);
    }
  });
});

describe('auto-signup skip notifications', () => {
  it('full skip notifies the skipped member by webhook mention and push; seated members get nothing', async () => {
    await guilds.updateTenantWebhook(db, 'lazytest', WEBHOOK);
    await savePushToken(db, memberD.userId, 'ExponentPushToken[skip-notify-d]', 'ios');
    const start = NOW - 3600;
    const { ruleId } = await seriesCar({ title: '满员通知车', startsAtUtc: start, maxSlots: 2 });
    await optIn(ruleId, memberB, '乙队员', '牵丝·霖', '奶', NOW);
    await optIn(ruleId, memberC, '丙队员', '裂石·威', '输出', NOW + 1);
    await optIn(ruleId, memberD, '丁队员', '裂石·威', '输出', NOW + 2);

    sent.length = 0;
    // Trigger through the list read: lazy materialization and
    // the skip notice ride the same request (notice deferred
    // to waitUntil, flushed here).
    await gql(leader, LIST, { slug: 'lazytest', tab: 'ALL' });
    await flushWaitUntil();

    const rows = await instancesOf(ruleId);
    expect(rows.length).toBe(2);
    const hooks = webhookSends();
    expect(hooks.length).toBe(1);
    expect(hooks[0].url).toBe(WEBHOOK);
    expect(hooks[0].body.allowed_mentions).toEqual({ parse: [], users: [memberD.discordId] });
    expect(hooks[0].body.content).toContain('满员通知车');
    expect(hooks[0].body.content).toContain('满员');
    expect(hooks[0].body.content).toContain(`<@${memberD.discordId}>`);
    expect(hooks[0].body.content).not.toContain(`<@${memberB.discordId}>`);
    expect(hooks[0].body.content).toContain(`/lazytest/car/${rows[1].id}`);

    const pushes = pushSends();
    expect(pushes.length).toBe(1);
    expect(pushes[0].body.length).toBe(1);
    expect(pushes[0].body[0].to).toBe('ExponentPushToken[skip-notify-d]');
    expect(pushes[0].body[0].body).toContain('满员');
    expect(pushes[0].body[0].data).toMatchObject({ groupingId: String(rows[1].id), kind: 'auto_signup_skip' });
  });

  it('same-week duplicate skip notifies with its reason', async () => {
    const start = NOW - 3600;
    const { ruleId } = await seriesCar({ title: '同周通知车', startsAtUtc: start });
    await optIn(ruleId, memberE, '戊队员', '裂石·威', '输出', NOW);
    // Another car at the next instance's exact start (same
    // week by construction) with memberE already seated.
    const other = await groupings.insertEvent(db, {
      tenant: GID, title: '同周另一辆', type: 'activity', description: '',
      starts_at: '', starts_at_utc: start + WEEK, max_slots: 10, status: 'open',
      origin: 'member', created_by: '热心侠客', dungeon: '',
      creator_user_id: leader.userId, created_tz: 'Asia/Shanghai',
    });
    await groupings.insertSignup(db, {
      event_id: other.last_row_id, nickname: '戊队员', uid: 'u-lazy-week-dup',
      role: '输出', weapon: '裂石·威', discord_id: memberE.discordId,
    });

    sent.length = 0;
    const m = await groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, NOW);
    expect(m.autoSeatedCount).toBe(0);
    expect(m.autoSkipped).toEqual([{ discordId: memberE.discordId, outcome: 'weekDuplicate' }]);
    const hooks = webhookSends();
    expect(hooks.length).toBe(1);
    expect(hooks[0].body.allowed_mentions.users).toEqual([memberE.discordId]);
    expect(hooks[0].body.content).toContain('本周已报名其他车队');
  });

  it('no notice when every opt-in is seated', async () => {
    const { ruleId } = await seriesCar({ title: '全员落座车', startsAtUtc: NOW - 3600 });
    await optIn(ruleId, memberF, '己队员', '牵丝·霖', '奶', NOW);
    sent.length = 0;
    const m = await groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, NOW);
    expect(m.autoSeatedCount).toBe(1);
    expect(m.autoSkipped).toEqual([]);
    expect(webhookSends().length).toBe(0);
    expect(pushSends().length).toBe(0);
  });

  it('a failed webhook send never fails materialization', async () => {
    const { ruleId } = await seriesCar({ title: '通知失败车', startsAtUtc: NOW - 3600, maxSlots: 1 });
    await optIn(ruleId, memberG, '庚队员', '牵丝·霖', '奶', NOW);
    await optIn(ruleId, memberH, '辛队员', '裂石·威', '输出', NOW + 1);
    fetchMode = 'webhook500';
    try {
      const m = await groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, NOW);
      expect(m.createdEventId).toBeTruthy();
      expect(m.autoSeatedCount).toBe(1);
      expect(m.autoSkippedCount).toBe(1);
    } finally {
      fetchMode = 'ok';
    }
    expect((await instancesOf(ruleId)).length).toBe(2);
  });

  it('message composition groups by reason and neutralizes title mentions', () => {
    const { content, userIds } = groupings.buildAutoSignupSkipMessage({
      title: '周常 @everyone <@999>',
      detailUrl: 'https://yanyun.app/lazytest/car/42',
      skips: [
        { discordId: '111', outcome: 'full' },
        { discordId: '222', outcome: 'full' },
        { discordId: '333', outcome: 'weekDuplicate' },
      ],
    });
    expect(userIds).toEqual(['111', '222', '333']);
    expect(content).toContain('满员：<@111> <@222>');
    expect(content).toContain('本周已报名其他车队：<@333>');
    // The member-authored title cannot ping anyone: every @ in
    // it is zero-width-space neutralized.
    expect(content).not.toContain('@everyone');
    expect(content).not.toContain('<@999>');
    expect(content).toContain('https://yanyun.app/lazytest/car/42');
  });
});
