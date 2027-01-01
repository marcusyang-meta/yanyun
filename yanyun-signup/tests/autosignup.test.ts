// Auto-signup opt-ins for weekly recurring groupings (migration
// 0047): a member who opts in at signup time is auto-seated into
// the next materialized instance with their original seat
// identity. Rules pinned:
//  1) Join with autoSignupNext=true on a series car records the
//     opt-in; the detail page autoSignup control reports it
//     enabled; materialization seats the member (nickname /
//     weapon / role / Discord stamp from the original signup).
//  2) The control is null and nothing persists for a non-series
//     car; proxy signups never create an opt-in (consent belongs
//     to the seated member).
//  3) Opt-out: unchecking on re-join deletes the opt-in; the
//     standalone toggle deletes it even after leaving the seat;
//     enabling without a seat in the car is refused (notSeated).
//  4) Capacity: opt-ins seat in opt-in order until the car is
//     full; overflow is not seated, there is no waitlist, and
//     the opt-in is kept for later weeks.
//  5) Week duplicate: a seat in another car that week does not
//     block auto-seating (marcus ruling 2026-12-28).
//  6) Already seated in the target car: skipped, no duplicate.
//  7) A stopped series materializes nothing and seats nobody.
//
// Real Miniflare D1 from the migration chain (recurrence.test.ts
// precedent): the opt-in table, its unique index and the guarded
// seat insert are exactly what a shape-fake cannot validate.
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { describe, it, expect } from 'vitest';

const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } }',
  d1Databases: { DB: 'harness-autosignup' },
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

const DGID = '555111222333444666';
const NOW = Math.floor(Date.now() / 1000);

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

const GID = await guilds.insertTenant(db, { slug: 'autotest', guildName: '自动报名百业', passwordHash: 'x' });
await guilds.setSettingValue(db, GID, 'discord_guild_id', DGID);

const leader = await makeMember('700000000000000201', 'LeaderUser', '甲队长');
const memberB = await makeMember('700000000000000202', 'BUser', '乙队员');
const memberC = await makeMember('700000000000000203', 'CUser', '丙队员');
const memberD = await makeMember('700000000000000204', 'DUser', '丁队员');
const memberE = await makeMember('700000000000000205', 'EUser', '戊队员');

async function gql(user: any, query: string, variables: any = {}, hub?: unknown) {
  const ctx = {
    env: { DB: db, SEAT_HUB: hub }, request: new Request('http://local/graphql'), user,
    locale: 'zh-CN', browserLocale: 'zh-CN', tz: 'Asia/Shanghai',
    executionCtx: { waitUntil() {} },
  };
  const res = await yoga.fetch(new Request('http://local/graphql', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  }), ctx as any);
  return res.json();
}

const JOIN = `mutation($input: JoinGroupingInput!) {
  joinGrouping(input: $input) { ok error errorCode seats { nickname weapon role occupied } }
}`;
const DETAIL = `query($slug: String, $id: ID!) {
  groupingDetailPage(slug: $slug, id: $id) {
    autoSignup { enabled label hint toastEnabled toastDisabled }
    grouping { id }
  }
}`;
const SET_AUTO = `mutation($input: SetGroupingAutoSignupInput!) {
  setGroupingAutoSignup(input: $input) { ok error errorCode }
}`;

/* Wednesday 2026-01-07 20:00 Asia/Shanghai; each scenario uses its
 * own week offset so week-duplicate checks never cross-talk. */
const T0 = Date.UTC(2026, 0, 7, 12, 0, 0) / 1000;
const WEEK = 7 * 86400;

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

async function plainCar(title: string, startsAtUtc: number) {
  const r = await groupings.insertEvent(db, {
    tenant: GID, title, type: 'activity', description: '',
    starts_at: '', starts_at_utc: startsAtUtc, max_slots: 10, status: 'open',
    origin: 'member', created_by: '热心侠客', dungeon: '',
    creator_user_id: leader.userId, created_tz: 'Asia/Shanghai',
  });
  return r.last_row_id;
}

async function optInRows(ruleId: number) {
  const r = await db.prepare(
    'SELECT * FROM grouping_recurrence_auto_signups WHERE recurrence_id = ? ORDER BY created_at ASC, id ASC',
  ).bind(ruleId).all<any>();
  return r.results;
}

async function seatsOf(eventId: number) {
  const r = await db.prepare('SELECT * FROM signups WHERE event_id = ? ORDER BY id ASC')
    .bind(eventId).all<any>();
  return r.results;
}

describe('auto-signup opt-in at join', () => {
  it('records the opt-in, shows it enabled, and auto-seats the next instance', async () => {
    // A future start: the detail reads below are lazy
    // materialization triggers (recurrence-lazy.test.ts), so an
    // overdue series would materialize its next instance before
    // the opt-in exists. This scenario pins the opt-in ->
    // auto-seat path, so the series must not be overdue yet.
    const start = NOW + 2 * 86400;
    const { eventId, ruleId } = await seriesCar({ title: '自动报名车', startsAtUtc: start });

    const before = await gql(memberB, DETAIL, { slug: 'autotest', id: String(eventId) });
    expect(before.data.groupingDetailPage.autoSignup.enabled).toBe(false);
    expect(before.data.groupingDetailPage.autoSignup.label).toBe('下周也自动报名');

    const joined = await gql(memberB, JOIN, {
      input: {
        groupingId: String(eventId), nickname: 'ignored', weapon: '裂石·威',
        seatIndex: 0, autoSignupNext: true,
      },
    });
    expect(joined.data.joinGrouping.ok).toBe(true);

    const rows = await optInRows(ruleId);
    expect(rows.length).toBe(1);
    expect(rows[0].user_id).toBe(memberB.userId);
    expect(rows[0].discord_id).toBe(memberB.discordId);
    expect(rows[0].nickname).toBe('乙队员');
    expect(rows[0].weapon).toBe('裂石·威');
    expect(rows[0].role).toBe('输出');
    // Typed ID: type code 19 prefix.
    expect(String(rows[0].id).slice(0, 2)).toBe('19');

    const after = await gql(memberB, DETAIL, { slug: 'autotest', id: String(eventId) });
    expect(after.data.groupingDetailPage.autoSignup.enabled).toBe(true);

    const m = await groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, start + 3600);
    expect(m.createdEventId).toBeTruthy();
    expect(m.autoSeatedCount).toBe(1);
    expect(m.autoSkippedCount).toBe(0);
    const seats = await seatsOf(m.createdEventId!);
    expect(seats.length).toBe(1);
    expect(seats[0].nickname).toBe('乙队员');
    expect(seats[0].weapon).toBe('裂石·威');
    expect(seats[0].role).toBe('输出');
    expect(seats[0].discord_id).toBe(memberB.discordId);
  });

  it('non-series car: control is null and the flag persists nothing', async () => {
    const eventId = await plainCar('普通车', T0 + 4 * WEEK);
    const detail = await gql(memberC, DETAIL, { slug: 'autotest', id: String(eventId) });
    expect(detail.data.groupingDetailPage.autoSignup).toBeNull();
    const joined = await gql(memberC, JOIN, {
      input: {
        groupingId: String(eventId), nickname: 'x', weapon: '裂石·威',
        seatIndex: 0, autoSignupNext: true,
      },
    });
    expect(joined.data.joinGrouping.ok).toBe(true);
    const count = await db.prepare(
      'SELECT COUNT(*) AS c FROM grouping_recurrence_auto_signups WHERE user_id = ?',
    ).bind(memberC.userId).first<any>();
    expect(count.c).toBe(0);
  });

  it('proxy signup never creates an opt-in', async () => {
    const start = T0 + 8 * WEEK;
    const { eventId, ruleId } = await seriesCar({ title: '代报名车', startsAtUtc: start });
    const joined = await gql(leader, JOIN, {
      input: {
        groupingId: String(eventId), nickname: 'x', weapon: '裂石·威',
        seatIndex: 0, forDiscordId: memberD.discordId, autoSignupNext: true,
      },
    });
    expect(joined.data.joinGrouping.ok).toBe(true);
    expect((await optInRows(ruleId)).length).toBe(0);
  });

  it('unchecking on re-join deletes the opt-in', async () => {
    const start = T0 + 12 * WEEK;
    const { eventId, ruleId } = await seriesCar({ title: '取消勾选车', startsAtUtc: start });
    const join = (autoSignupNext: boolean) => gql(memberE, JOIN, {
      input: {
        groupingId: String(eventId), nickname: 'x', weapon: '裂石·威',
        seatIndex: 0, autoSignupNext, confirmWeekDuplicate: true,
      },
    });
    expect((await join(true)).data.joinGrouping.ok).toBe(true);
    expect((await optInRows(ruleId)).length).toBe(1);
    const seat = (await seatsOf(eventId))[0];
    await groupings.deleteSignupByEventUid(db, eventId, seat.uid);
    expect((await join(false)).data.joinGrouping.ok).toBe(true);
    expect((await optInRows(ruleId)).length).toBe(0);
  });
});

describe('standalone toggle', () => {
  it('enabling requires a seat; disabling works after leaving it', async () => {
    const start = T0 + 16 * WEEK;
    const { eventId, ruleId } = await seriesCar({ title: '开关车', startsAtUtc: start });

    const refused = await gql(memberB, SET_AUTO, {
      input: { groupingId: String(eventId), enabled: true },
    });
    expect(refused.data.setGroupingAutoSignup.ok).toBe(false);
    expect(refused.data.setGroupingAutoSignup.errorCode).toBe('notSeated');

    const joined = await gql(memberB, JOIN, {
      input: {
        groupingId: String(eventId), nickname: 'x', weapon: '牵丝·霖',
        seatIndex: 0, confirmWeekDuplicate: true,
      },
    });
    expect(joined.data.joinGrouping.ok).toBe(true);
    // No flag sent: no opt-in yet.
    expect((await optInRows(ruleId)).length).toBe(0);

    const enabled = await gql(memberB, SET_AUTO, {
      input: { groupingId: String(eventId), enabled: true },
    });
    expect(enabled.data.setGroupingAutoSignup.ok).toBe(true);
    const rows = await optInRows(ruleId);
    expect(rows.length).toBe(1);
    expect(rows[0].weapon).toBe('牵丝·霖');
    expect(rows[0].role).toBe('奶');

    // Leave the seat, then opt out: still allowed.
    const seat = (await seatsOf(eventId))[0];
    await groupings.deleteSignupByEventUid(db, eventId, seat.uid);
    const disabled = await gql(memberB, SET_AUTO, {
      input: { groupingId: String(eventId), enabled: false },
    });
    expect(disabled.data.setGroupingAutoSignup.ok).toBe(true);
    expect((await optInRows(ruleId)).length).toBe(0);

    const m = await groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, start + 3600);
    expect(m.autoSeatedCount).toBe(0);
    expect((await seatsOf(m.createdEventId!)).length).toBe(0);
  });
});

describe('auto-seating rules', () => {
  it('capacity: first opt-ins seat, overflow is skipped and kept', async () => {
    const start = T0 + 20 * WEEK;
    const { ruleId } = await seriesCar({ title: '满员车', startsAtUtc: start, maxSlots: 2 });
    const optIn = (m: typeof memberB, nickname: string, weapon: string, role: string, at: number) =>
      groupings.upsertAutoSignupOptIn(db, {
        tenant: GID, recurrenceId: ruleId, userId: m.userId, discordId: m.discordId,
        nickname, weapon, role, nowSec: at,
      });
    await optIn(memberB, '乙队员', '牵丝·霖', '奶', NOW);
    await optIn(memberC, '丙队员', '裂石·威', '输出', NOW + 1);
    await optIn(memberD, '丁队员', '裂石·威', '输出', NOW + 2);

    const m = await groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, start + 3600);
    expect(m.autoSeatedCount).toBe(2);
    expect(m.autoSkippedCount).toBe(1);
    const seats = await seatsOf(m.createdEventId!);
    expect(seats.map((s: any) => s.nickname)).toEqual(['乙队员', '丙队员']);
    // Overflow keeps the opt-in for later weeks; nobody is waitlisted.
    expect((await optInRows(ruleId)).length).toBe(3);
  });

  it('week duplicate: other car that week does not block auto-seating', async () => {
    const start = T0 + 24 * WEEK;
    const { ruleId } = await seriesCar({ title: '同周车', startsAtUtc: start });
    await groupings.upsertAutoSignupOptIn(db, {
      tenant: GID, recurrenceId: ruleId, userId: memberE.userId,
      discordId: memberE.discordId, nickname: '戊队员', weapon: '裂石·威', role: '输出',
      nowSec: NOW,
    });
    // Another car the day after the next instance (same Mon-05:00
    // Beijing week), with memberE already seated in it.
    const otherId = await plainCar('同周另一辆', start + WEEK + 86400);
    await groupings.insertSignup(db, {
      event_id: otherId, nickname: '戊队员', uid: 'u-week-dup',
      role: '输出', weapon: '裂石·威', discord_id: memberE.discordId,
    });

    const m = await groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, start + 3600);
    expect(m.autoSeatedCount).toBe(1);
    expect(m.autoSkippedCount).toBe(0);
    expect((await seatsOf(m.createdEventId!)).length).toBe(1);
    expect((await optInRows(ruleId)).length).toBe(1);
  });

  it('already seated in the target car: skipped without a duplicate', async () => {
    const start = T0 + 28 * WEEK;
    const { eventId, ruleId } = await seriesCar({ title: '已落座车', startsAtUtc: start });
    await groupings.upsertAutoSignupOptIn(db, {
      tenant: GID, recurrenceId: ruleId, userId: memberC.userId,
      discordId: memberC.discordId, nickname: '丙队员', weapon: '裂石·威', role: '输出',
      nowSec: NOW,
    });
    await groupings.insertSignup(db, {
      event_id: eventId, nickname: '丙队员', uid: 'u-already',
      role: '输出', weapon: '裂石·威', discord_id: memberC.discordId,
    });
    const r = await groupings.autoSeatOptIns(db, {
      recurrenceId: ruleId, eventId, startsAtUtc: start,
    });
    expect(r.seatedCount).toBe(0);
    expect(r.outcomes).toEqual([
      { userId: memberC.userId, discordId: memberC.discordId, outcome: 'alreadySeated' },
    ]);
    expect((await seatsOf(eventId)).length).toBe(1);
  });

  it('stopped series materializes nothing and seats nobody', async () => {
    const start = T0 + 32 * WEEK;
    const { ruleId } = await seriesCar({ title: '停掉的自动车', startsAtUtc: start });
    await groupings.upsertAutoSignupOptIn(db, {
      tenant: GID, recurrenceId: ruleId, userId: memberD.userId,
      discordId: memberD.discordId, nickname: '丁队员', weapon: '裂石·威', role: '输出',
      nowSec: NOW,
    });
    await groupings.stopRecurrenceRule(db, ruleId, NOW);
    const m = await groupings.materializeRecurrenceForEvent(db, { recurrence_id: ruleId }, start + 3600);
    expect(m.createdEventId).toBeNull();
    expect(m.autoSeatedCount).toBe(0);
    const instances = await db.prepare('SELECT COUNT(*) AS c FROM events WHERE recurrence_id = ?')
      .bind(ruleId).first<any>();
    expect(instances.c).toBe(1);
  });
});

describe('atomic booking', () => {
  it('rolls back the seat on answer failure and supports a clean retry', async () => {
    const { eventId } = await seriesCar({title:'confirmation', startsAtUtc:T0 + WEEK * 60});
    const { insertSignupWithCapacityGuard } = await import('../src/domains/groupings/signups.ts');
    const row = { event_id:eventId, nickname:'Test', uid:'confirm-test', discord_id:memberB.discordId,
      role:'输出', weapon:'裂石·威' };
    const answer = { fieldId: 987, value:'test' };
    await expect(insertSignupWithCapacityGuard(db, row, [answer, answer])).rejects.toThrow(/UNIQUE/i);
    expect(await seatsOf(eventId)).toHaveLength(0);
    await insertSignupWithCapacityGuard(db, row, [answer]);
    expect(await seatsOf(eventId)).toHaveLength(1);
  });
});

describe('seat identity', () => {
  it('prevents retrying the same identity with another UID', async () => {
    const { eventId } = await seriesCar({ title: 'Retry', startsAtUtc: T0 + 75 * WEEK });
    const { insertSignupWithCapacityGuard } = await import('../src/domains/groupings/signups.ts');
    const row = { event_id: eventId, discord_id: memberB.discordId, nickname: 'Test', weapon: '裂石·威', role: '输出' };
    const attempts = await Promise.all(['first', 'retry'].map(uid =>
      insertSignupWithCapacityGuard(db, { ...row, uid })));
    expect(attempts.map(a => a.outcome).sort()).toEqual(['alreadySeated', 'inserted']);
    expect(await seatsOf(eventId)).toHaveLength(1);
  });
});

describe('home car pagination', () => {
  it('applies membership and seat filters before the limit and seeks through ties', async () => {
    const { listPersonalHomeEvents } = await import('../src/domains/groupings/events.ts');
    const time = T0 + WEEK * 100;
    const base = await seriesCar({title:'late seat',startsAtUtc:time+1});
    await groupings.insertSignup(db,{event_id:base.eventId,nickname:'Test',uid:'late',discord_id:memberD.discordId,role:'输出',weapon:'裂石·威'});
    await db.batch(Array.from({length:61},(_,i)=>db.prepare(
      "INSERT INTO events (id,tenant,title,type,starts_at_utc,max_slots,status) VALUES (?,?,?,'activity',?,10,'open')"
    ).bind(5000+i,GID,'test'+i,time)));
    const query = { tenants:[GID],discordId:memberD.discordId,userId:memberD.userId,fromUtc:time,filters:{},limit:12 };
    const leading = await listPersonalHomeEvents(db, { ...query, lane: 'leading', userId: leader.userId });
    expect(leading.map(row => row.id)).toEqual([base.eventId]);
    expect(await listPersonalHomeEvents(db, { ...query, lane: 'leading' })).toEqual([]);
    const mine = await listPersonalHomeEvents(db,{...query,lane:'mine'});
    expect(mine.map(e=>e.id)).toEqual([base.eventId]);
    const find = await listPersonalHomeEvents(db,{...query,lane:'find'});
    const more = await listPersonalHomeEvents(db,{...query,lane:'find',filters:{after:time+':'+find[11].id}});
    expect(new Set([...find,...more].map(e=>e.id)).size).toBe(24);
    const { homeConflicts } = await import('../src/domains/groupings/events.ts');
    expect(await homeConflicts(db, [GID], memberD.discordId, [time+1])).toHaveLength(1);
    expect(await homeConflicts(db, [GID+1000], memberD.discordId, [time+1])).toEqual([]);
    for (const filters of [{ minFree: 11 }, { fromUtc: time+1 }, { untilUtc: time }, { dungeon: 'missing' }]) {
      expect(await listPersonalHomeEvents(db, { ...query, lane: 'find', filters })).toEqual([]);
    }
  });
});

describe('attendance', () => {
  it('confirms signup immediately and rejects legacy attempts to undo attendance', async () => {
    const { eventId } = await seriesCar({ title: 'Confirmation', startsAtUtc: T0 + WEEK * 60 });
    await groupings.insertSignup(db, {
      event_id: eventId, nickname: 'Test', uid: 'confirm-test', discord_id: memberB.discordId,
      role: '输出', weapon: '裂石·威',
    });
    const toggle = `mutation($id: ID!, $confirmed: Boolean!) {
      confirmAttendance(groupingId: $id, uid: "confirm-test", confirmed: $confirmed) {
        ok seats { mine confirmed }
      }
    }`;
    const input = { id: String(eventId), confirmed: true };
    const query = DETAIL.replace('grouping { id }', 'grouping { seats { confirmed } }');
    const args = { slug: 'autotest', id: input.id };
    const visible = async (user: typeof leader) =>
      (await gql(user, query, args)).data.groupingDetailPage.grouping.seats[0].confirmed;
    expect(await visible(leader)).toBe(true);
    expect(await visible(memberC)).toBeNull();
    expect(await visible(memberB)).toBe(true);
    expect((await gql(memberC, toggle, input)).data.confirmAttendance.ok).toBe(false);
    const own = await gql(memberB, toggle, input);
    expect(own.data.confirmAttendance.seats[0]).toEqual({ mine: true, confirmed: true });
    const undo = await gql(memberB, toggle, { ...input, confirmed: false });
    expect(undo.data.confirmAttendance.ok).toBe(false);
    expect(await visible(leader)).toBe(true);
  });
});

it('matches reminder preferences to seat holders without sending notifications', async () => {
  const { setUserLocalePref } = await import('../src/domains/identity/users.ts');
  const { upsertPushToken } = await import('../src/domains/platform/pushTokens.ts');
  const { pushTokensForUsers } = await import('../src/domains/platform/push.ts');
  await setUserLocalePref(db, memberC.userId, 'en');
  await upsertPushToken(db, memberC.userId, 'fixture-c', 'ios', NOW);
  await upsertPushToken(db, memberD.userId, 'fixture-d', 'android', NOW);
  const locales = new Map<string, string>();
  const tokens = await pushTokensForUsers(db, [memberD.discordId, memberC.discordId], locales);
  expect(tokens.get(memberC.discordId)).toEqual(['fixture-c']);
  expect(tokens.get(memberD.discordId)).toEqual(['fixture-d']);
  expect(locales.get(memberC.discordId)).toBe('en');
  expect(locales.has(memberD.discordId)).toBe(false);
});

it('transfers a device even when the previous logout arrives late', async () => {
  const { upsertPushToken, deletePushTokenForUser, listPushTokensForUsers } =
    await import('../src/domains/platform/pushTokens.ts');
  const a = memberC.userId;
  const b = memberD.userId;
  await upsertPushToken(db, a, 'shared', 'ios', NOW);
  await upsertPushToken(db, a, 'tablet', 'android', NOW);
  await upsertPushToken(db, b, 'shared', 'ios', NOW + 1);
  const owners = async (token: string) => (await listPushTokensForUsers(db, [a, b]))
    .filter(row => row.token === token).map(row => row.user_id);
  expect(await owners('shared')).toEqual([b]);
  await deletePushTokenForUser(db, a, 'shared');
  expect(await owners('shared')).toEqual([b]);
  expect(await owners('tablet')).toEqual([a]);
});

it('isolates public rides, reserves the host seat and protects the last place', async () => {
  const { publishRide, joinRide, lobbyPage, exitRide, forgetLobbyUser, exportLobbyUser } =
    await import('../src/domains/groupings/lobby.ts');
  expect(await lobbyPage(db, null, NOW, false)).toEqual([]);
  const owner = memberC.userId;
  const code = (await publishRide(db, owner, NOW, 'First run', 'Host', NOW + 300, 2))!;
  expect(code).toBeTruthy();
  expect(await publishRide(db, owner, NOW, 'Retry', 'Host', NOW + 300, 2)).toBeNull();
  expect(await joinRide(db, owner, code, 'Double', NOW)).toBe(false);
  const players = [memberD.userId, memberE.userId];
  const wins = await Promise.all(players.map(user => joinRide(db, user, code, 'Guest', NOW)));
  expect(wins.filter(Boolean)).toHaveLength(1);
  const winner = players[wins.indexOf(true)];
  expect((await lobbyPage(db, null, NOW, false))[0]).toMatchObject({ occupied: 2, guestNames: [], hosting: false });
  expect((await lobbyPage(db, owner, NOW, true))[0].guestNames).toEqual(['Guest']);
  expect((await lobbyPage(db, winner, NOW, true))[0].joined).toBe(true);
  expect(await exitRide(db, winner, code, true)).toBe(false);
  expect(await exitRide(db, winner, code, false)).toBe(true);
  expect(await joinRide(db, winner, code, 'Guest', NOW + 300)).toBe(false);
  expect(await lobbyPage(db, null, NOW + 300, false)).toEqual([]);
  expect(await joinRide(db, winner, code, 'Guest', NOW)).toBe(true);
  expect((await exportLobbyUser(db, winner)).joined).toHaveLength(1);
  await forgetLobbyUser(db, owner);
  expect(await lobbyPage(db, winner, NOW, true)).toEqual([]);
  expect(await db.prepare('SELECT * FROM lobby_guests WHERE ride=?').bind(code).first()).toBeNull();
});

it('lets unaffiliated players publish and join while keeping public reads anonymous', async () => {
  const { SeatHub, openLobby } = await import('../src/domains/groupings/seathub.ts');
  const messages: string[] = [];
  const state = { getWebSockets: () => [{ send: (frame: string) => messages.push(frame) }] };
  const object = new SeatHub(state as any, {} as any);
  const hub = {
    idFromName: (name: string) => name,
    get: (id: string) => {
      expect(id).toBe('public:lobby');
      return { fetch: (url: string, init: RequestInit) => object.fetch(new Request(url, init)) };
    },
  };
  const spoof = new Request('https://local/ws/lobby', { method: 'POST' });
  expect((await openLobby(spoof, { SEAT_HUB: hub } as any)).status).toBe(426);
  const outsider = { ...memberE, guilds: [] };
  const change = async (user: typeof memberE | null, input: Record<string, unknown>) =>
    (await gql(user, 'mutation($input:LobbyRequest!){updateLobby(input:$input){ok code errorCode conflict}}', { input }, hub)).data.updateLobby;
  const list = '{ lobbyRides { code host joined hosting guestNames occupied } }';
  const input = { action: 'PUBLISH', nickname: 'Guide', title: 'Public', capacity: 3,
    departure: Math.floor(Date.now() / 1000) + 86400, confirmWeekDuplicate: true };
  expect((await change(null, input)).ok).toBe(false);
  expect((await change(outsider, { ...input, capacity: 1 })).ok).toBe(false);
  const { code } = await change(outsider, input);
  expect(code).toBeTruthy();
  expect((await change(outsider, { ...input, confirmWeekDuplicate: false })).errorCode).toBe('alreadyBookedThisWeek');
  const join = { action: 'JOIN', code, nickname: 'Visitor', confirmWeekDuplicate: true };
  expect((await change(null, join)).ok).toBe(false);
  expect((await change(memberD, join)).ok).toBe(true);
  expect((await gql(null, list)).data.lobbyRides).toEqual([
    { code, host: 'Guide', hosting: false, joined: false, guestNames: [], occupied: 2 },
  ]);
  expect((await gql(outsider, list)).data.lobbyRides[0].guestNames).toEqual(['Visitor']);
  expect((await change(memberD, { action: 'CANCEL', code })).ok).toBe(false);
  expect((await change(memberD, { action: 'LEAVE', code })).ok).toBe(true);
  expect((await change(outsider, { action: 'CANCEL', code })).ok).toBe(true);
  expect((await gql(null, list)).data.lobbyRides).toEqual([]);
  expect(messages).toEqual(Array(4).fill('{"type":"lobby-changed"}'));
});

it('derives public ride sizes and limits the catalog independently of guild rides', async () => {
  const { insertDungeonDex } = await import('../src/domains/dex/index.ts');
  const { last_row_id } = await insertDungeonDex(db, {
    name: 'Lobby test', size: 10, season: 'test', category: 'test', level: 1,
  });
  const dungeonId = String(last_row_id);
  const query = 'mutation($input:LobbyRequest!){updateLobby(input:$input){ok errorCode code}}';
  const publish = (options: Record<string, unknown>) => gql(memberC, query, { input: {
    action: 'PUBLISH', title: 'Test', nickname: 'Host', confirmWeekDuplicate: true,
    departure: Math.floor(Date.now() / 1000) + 7200, ...options,
  } });
  for (const rideType of ['TOWER', 'ACTIVITY']) {
    expect((await publish({ rideType, capacity: 10 })).errors).toBeTruthy();
  }
  for (const options of [
    { dungeonId, capacity: 5 }, { rideType: 'TALENT', dungeonId, capacity: 5 },
    { rideType: 'RACE', dungeonId: '12x' }, { rideType: 'RACE', dungeonId: '999999999' },
    { rideType: 'EXPLORE', capacity: 10, dungeonId }, { rideType: 'EXPLORE', capacity: 8 },
  ]) {
    expect((await publish(options)).data.updateLobby.errorCode).toBe('invalid');
  }
  for (const options of [
    { rideType: 'TALENT', capacity: 5 }, { rideType: 'RACE', capacity: 10 },
    { rideType: 'TALENT', dungeonId, capacity: 10 }, { rideType: 'EXPLORE', capacity: 5 },
  ]) {
    const { code } = (await publish(options)).data.updateLobby;
    expect(code).toBeTruthy();
    const rides = (await gql(null, '{ lobbyRides { code rideType dungeonId capacity } }')).data.lobbyRides;
    expect(rides).toContainEqual({ code, dungeonId: null, ...options });
    const cancel = await gql(memberC, query, { input: { action: 'CANCEL', code } });
    expect(cancel.data.updateLobby.ok).toBe(true);
  }
}, 30000);

it('serves localized public ride controls without guild membership', async () => {
  const result = await gql(null, `{ lobbyForm {
    formTypeLabel formTypeTalentLabel formTypeRaceLabel formTypeExploreLabel
    formDungeonLabel formDungeonNoneLabel formSizeLabel formSizeOptionTemplate
    formCapacityTemplate formCancelLabel formTitleTemplate typeShortTalent
    typeShortRace typeShortCoopExplore formHintTalent formHintRace
    formHintExplore formHintDungeonTemplate
  } }`);
  expect(result.errors).toBeUndefined();
  expect(result.data.lobbyForm.formTitleTemplate).toContain('{nickname}');
  expect(result.data.lobbyForm.formCapacityTemplate).toContain('{max}');
  expect(result.data.lobbyForm.formTypeExploreLabel).toBeTruthy();
});
