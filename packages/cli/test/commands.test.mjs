import { test } from 'node:test';
import assert from 'node:assert/strict';
import { main } from '../src/main.mjs';

const nowSec = Math.floor(Date.now() / 1000);

function grouping(overrides = {}) {
  return {
    id: '42',
    title: '阿明的天赋车队',
    type: 'TALENT',
    startsAt: String(nowSec + 3600),
    status: 'open',
    occupiedCount: 1,
    maxSlots: 5,
    dungeon: { id: '7', name: '测试副本', playerCount: 5 },
    customFields: [],
    joinAction: { seatIndex: 1, defaultWeapon: '破竹·樽' },
    seats: [
      { index: 0, uid: 'u-leader', nickname: '阿明', weapon: '破竹·樽', role: '输出', occupied: true, mine: false },
      { index: 1, uid: null, nickname: null, weapon: null, role: null, occupied: false, mine: false },
    ],
    ...overrides,
  };
}

/** Fake GraphQL client routing on the pinned document names. */
function fakeClient(handlers) {
  const calls = [];
  return {
    calls,
    server: async () => 'https://yanyun.app',
    authInfo: async () => ({
      server: 'https://yanyun.app', scope: 'read signup proxy create',
      viaEnvToken: false, loggedIn: true,
    }),
    request: async (query, variables = {}) => {
      const name = query.match(/(?:query|mutation) (Cli\w+)/)?.[1];
      calls.push({ name, variables });
      const handler = handlers[name];
      if (!handler) throw new Error(`unhandled document ${name}`);
      return handler(variables);
    },
  };
}

async function run(argv, client) {
  const out = [];
  const err = [];
  const code = await main(argv, {
    env: { YANYUN_CONFIG: '/nonexistent-dir-xyz/config.json' },
    client,
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  });
  return { code, out: out.join('\n'), err: err.join('\n') };
}

const GUILDS = {
  CliGuilds: () => ({ viewer: { guilds: [{ slug: 'guild-a', name: '甲百业', viewerNick: '阿明' }] } }),
};

test('cars list defaults to the only guild and filters by week', async () => {
  const client = fakeClient({
    ...GUILDS,
    CliListGroupings: ({ slug, tab }) => {
      assert.equal(slug, 'guild-a');
      assert.equal(tab, 'ACTIVITY');
      return {
        viewer: {
          guild: {
            slug, name: '甲百业',
            groupings: {
              groupings: [
                grouping({ id: '1', startsAt: String(nowSec + 3600) }),
                grouping({ id: '2', startsAt: String(nowSec + 8 * 86400) }),
              ],
            },
          },
        },
      };
    },
  });
  const { code, out } = await run(['cars', 'list', '--json'], client);
  assert.equal(code, 0);
  const payload = JSON.parse(out);
  assert.equal(payload.guild, 'guild-a');
  assert.deepEqual(payload.groupings.map((g) => g.id), ['1']);
  assert.equal(typeof payload.groupings[0].startsAt, 'number');
});

test('cars signup uses defaultWeapon and surfaces needsConfirmation', async () => {
  let joinInput = null;
  const client = fakeClient({
    CliGroupingDetail: () => ({ groupingDetailPage: { grouping: grouping() } }),
    CliJoin: ({ input }) => {
      joinInput = input;
      return {
        joinGrouping: {
          ok: false,
          error: '你本周已经在「另一辆车」报名了',
          errorCode: 'alreadyBookedThisWeek',
          seats: null,
        },
      };
    },
  });
  const { code, out } = await run(['cars', 'signup', '42', '--json'], client);
  assert.equal(code, 1);
  const payload = JSON.parse(out);
  assert.equal(payload.ok, false);
  assert.equal(payload.needsConfirmation, true);
  assert.equal(payload.errorCode, 'alreadyBookedThisWeek');
  assert.equal(joinInput.weapon, '破竹·樽');
  assert.equal(joinInput.nickname, '');
  assert.equal(joinInput.confirmWeekDuplicate, undefined);
});

test('cars signup --confirm sends confirmWeekDuplicate and reads back', async () => {
  let joinInput = null;
  const seated = grouping({
    seats: [
      { index: 0, uid: 'u-leader', nickname: '阿明', weapon: '破竹·樽', role: '输出', occupied: true, mine: false },
      { index: 1, uid: 'u-me', nickname: '我', weapon: '牵丝·霖', role: '奶', occupied: true, mine: true },
    ],
  });
  const client = fakeClient({
    CliGroupingDetail: () => ({ groupingDetailPage: { grouping: seated } }),
    CliJoin: ({ input }) => {
      joinInput = input;
      return { joinGrouping: { ok: true, error: null, errorCode: null, seats: seated.seats } };
    },
  });
  const { code, out } = await run(
    ['cars', 'signup', '42', '--sect', '牵丝·霖', '--confirm', '--json'], client,
  );
  assert.equal(code, 0);
  assert.equal(joinInput.confirmWeekDuplicate, true);
  assert.equal(joinInput.weapon, '牵丝·霖');
  assert.deepEqual(JSON.parse(out).mySeatIndexes, [1]);
});

test('cars signup without sect or default explains --sect', async () => {
  const client = fakeClient({
    CliGroupingDetail: () => ({
      groupingDetailPage: { grouping: grouping({ joinAction: null }) },
    }),
  });
  const { code, err } = await run(['cars', 'signup', '42'], client);
  assert.equal(code, 1);
  assert.match(err, /--sect/);
});

test('cars cancel leaves only my seats and is idempotent', async () => {
  const mine = grouping({
    seats: [
      { index: 0, uid: 'u-leader', nickname: '阿明', weapon: '破竹·樽', role: '输出', occupied: true, mine: false },
      { index: 1, uid: 'u-me', nickname: '我', weapon: '牵丝·霖', role: '奶', occupied: true, mine: true },
    ],
  });
  const leaves = [];
  const client = fakeClient({
    CliGroupingDetail: () => ({ groupingDetailPage: { grouping: mine } }),
    CliLeave: ({ input }) => {
      leaves.push(input);
      return { leaveGrouping: { ok: true, error: null, errorCode: null, seats: [] } };
    },
  });
  const { code, out } = await run(['cars', 'cancel', '42', '--json'], client);
  assert.equal(code, 0);
  assert.deepEqual(leaves, [{ groupingId: '42', uid: 'u-me' }]);
  assert.equal(JSON.parse(out).left, 1);

  const idle = fakeClient({
    CliGroupingDetail: () => ({ groupingDetailPage: { grouping: grouping() } }),
  });
  const again = await run(['cars', 'cancel', '42', '--json'], idle);
  assert.equal(again.code, 0);
  assert.equal(JSON.parse(again.out).left, 0);
});

test('cars proxy resolves member and defaults to their lastWeapon', async () => {
  let joinInput = null;
  const client = fakeClient({
    ...GUILDS,
    CliMemberRoster: () => ({
      viewer: {
        guild: {
          slug: 'guild-a',
          memberRoster: [
            { discordId: 'd1', displayName: '小红', globalName: 'Hong', lastWeapon: '牵丝·霖', signupCount: 3 },
            { discordId: 'd2', displayName: '阿强', globalName: 'Qiang', lastWeapon: null, signupCount: 0 },
          ],
        },
      },
    }),
    CliGroupingDetail: () => ({ groupingDetailPage: { grouping: grouping() } }),
    CliJoin: ({ input }) => {
      joinInput = input;
      return { joinGrouping: { ok: true, error: null, errorCode: null, seats: [] } };
    },
  });
  const { code, out } = await run(['cars', 'proxy', '42', '--member', '小红', '--json'], client);
  assert.equal(code, 0);
  assert.equal(joinInput.forDiscordId, 'd1');
  assert.equal(joinInput.weapon, '牵丝·霖');
  assert.equal(JSON.parse(out).url, 'https://yanyun.app/guild-a/car/42');
});

test('cars create composes the form default title and input shape', async () => {
  let createInput = null;
  const client = fakeClient({
    ...GUILDS,
    CliCreateGrouping: ({ input }) => {
      createInput = input;
      return {
        createGrouping: {
          ok: true, error: null, errorCode: null,
          grouping: grouping({ id: '99', title: input.title }),
        },
      };
    },
  });
  const { code, out } = await run([
    'cars', 'create', '--type', 'talent', '--at', '2026-12-30T20:00+08:00',
    '--dungeon', '7', '--sect', '破竹·樽', '--weekly', '--json',
  ], client);
  assert.equal(code, 0);
  assert.equal(createInput.slug, 'guild-a');
  assert.equal(createInput.title, '阿明的天赋车队');
  assert.equal(createInput.type, 'TALENT');
  assert.equal(createInput.dungeonId, '7');
  assert.equal(createInput.weeklyRecurring, true);
  assert.deepEqual(createInput.seats, [{ nickname: '', weapon: '破竹·樽' }]);
  assert.equal(JSON.parse(out).url, 'https://yanyun.app/guild-a/car/99');
});

test('cars create rejects --slots/--dungeon on the wrong type as usage', async () => {
  const client = fakeClient({ ...GUILDS });
  const slots = await run(
    ['cars', 'create', '--type', 'talent', '--at', '1798761600', '--slots', '5'], client,
  );
  assert.equal(slots.code, 2);
  const dungeon = await run(
    ['cars', 'create', '--type', 'activity', '--at', '1798761600', '--dungeon', '7'], client,
  );
  assert.equal(dungeon.code, 2);
});

test('usage errors exit 2, unknown commands too', async () => {
  const client = fakeClient({});
  assert.equal((await run(['cars', 'fly'], client)).code, 2);
  assert.equal((await run(['cars', 'show'], client)).code, 2);
  assert.equal((await run(['guilds', '--bogus'], client)).code, 2);
});
