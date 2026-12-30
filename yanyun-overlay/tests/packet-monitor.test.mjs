import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPacketView,
  formatNumber,
  numericValue,
  shortHash,
} from '../src/packet-monitor.mjs';

const NOW = 1798500005000;
const iso = (offset = 0) => new Date(NOW + offset).toISOString();

function observingStatus(overrides = {}) {
  return {
    enabled: true,
    state: 'running',
    runtime_available: true,
    npcap_available: true,
    runtime_root: 'C:/packet-runtime',
    manifest: { source: { sessionId: 'session-1234567890abcdef' } },
    latest: {
      publishedAt: iso(-500),
      source: { mode: 'live', sessionId: 'session-1234567890abcdef' },
      localActor: 'a000000000000001',
      actors: [
        { idHash: 'a000000000000001', name: '本地角色', damage: 1000, heal: 0, absorbDmg: 0 },
        { idHash: 'b000000000000002', damage: 2000, heal: 300, absorbDmg: 10 },
      ],
      health: { status: 'healthy', stale: false, session: 'valid', gap: false },
    },
    health: {
      status: 'healthy',
      stale: false,
      session: 'valid',
      gap: false,
      packets: 42,
      statistics: 3,
      damageEvents: 4,
      rejectedEvents: 0,
      at: iso(-500),
    },
    buffs: {
      status: 'observing',
      publishedAt: NOW - 200,
      actorNames: { a000000000000001: '本地角色' },
      localCharacter: { name: '本地角色' },
      bossActor: 'b000000000000002',
      bossDebuffs: [
        { actor: 'b000000000000002', buffNo: 200172, expiresAt: NOW + 5000, stacks: 2 },
      ],
      buffs: [
        {
          actor: 'a000000000000001',
          slot: 'blood',
          buffNo: 1870156,
          expiresAt: NOW + 12500,
          durationSeconds: 12.5,
          stacks: 1,
          healingQualified: true,
        },
      ],
    },
    action_events: [
      {
        actionKind: 'cast',
        rawSkillId: 10001,
        sourceActorHash: 'a000000000000001',
        targetActorHash: 'b000000000000002',
        observedAt: iso(-300),
        transportRecordOrdinal: 4,
        sequence: 1,
      },
    ],
    damage_events: [
      {
        amount: 1234,
        hurt: 1234,
        rawSkillId: 10001,
        sourceActorHash: 'a000000000000001',
        targetActorHash: 'b000000000000002',
        sourceActorName: '本地角色',
        observedAt: iso(-200),
        transportRecordOrdinal: 5,
        sequence: 1,
      },
    ],
    ...overrides,
  };
}

test('reports missing runtime without enabling start', () => {
  const view = buildPacketView(
    {
      enabled: false,
      state: 'runtime_missing',
      runtime_available: false,
      runtime_hint: '未找到 packet 运行时。',
    },
    NOW,
  );
  assert.equal(view.phase, 'runtime_missing');
  assert.equal(view.can_start, false);
  assert.equal(view.ready, false);
  assert.match(view.warning, /未找到 packet 运行时/);
});

test('allows start only when runtime is available and service is off', () => {
  const view = buildPacketView(
    {
      enabled: false,
      state: 'off',
      runtime_available: true,
      npcap_available: true,
      runtime_root: 'C:/runtime',
    },
    NOW,
  );
  assert.equal(view.phase, 'off');
  assert.equal(view.can_start, true);
  assert.equal(view.can_stop, false);
});

test('reports missing Npcap before starting the capture service', () => {
  const view = buildPacketView(
    {
      enabled: false,
      state: 'off',
      runtime_available: true,
      npcap_available: false,
      runtime_root: 'C:/runtime',
    },
    NOW,
  );
  assert.equal(view.phase, 'npcap_missing');
  assert.equal(view.can_start, false);
  assert.match(view.warning, /Npcap/);
});

test('renders decoded actors, buffs and both event streams only when healthy', () => {
  const view = buildPacketView(observingStatus(), NOW);
  assert.equal(view.phase, 'observing');
  assert.equal(view.ready, true);
  assert.equal(view.session_id, 'session-1234567890abcdef');
  assert.equal(view.local_character.name, '本地角色');

  assert.equal(view.actors.length, 2);
  assert.equal(view.actors[0].hash, 'b000000000000002');
  assert.equal(view.actors[0].name, 'Boss');
  assert.equal(view.actors[0].damage, 2000);
  assert.equal(view.actors[1].name, '本地角色');
  assert.equal(view.actors[1].local, true);
  assert.deepEqual(view.stats, { damage: 3000, heal: 300, absorb: 10, actors: 2 });

  assert.equal(view.boss_debuffs.length, 1);
  assert.equal(view.boss_debuffs[0].remainingSeconds, 5);
  assert.equal(view.boss_debuffs[0].name, '气竭层数标记');
  assert.equal(view.buff_status, 'observing');
  assert.equal(view.buffs.length, 1);
  assert.equal(view.buffs[0].remainingSeconds, 12.5);
  assert.equal(view.buffs[0].healingQualified, true);

  assert.equal(view.events.length, 2);
  assert.equal(view.events[0].kindLabel, '伤害');
  assert.match(view.events[0].text, /^本地角色 → Boss · 1,234 伤害 · 技能 10001$/);
  assert.match(view.events[0].tooltip, /b000000000000002/);
  assert.equal(view.events[1].kindLabel, '动作');
  assert.match(view.events[1].text, /^本地角色 施放 技能 10001 → Boss$/);
  assert.equal(view.counters.packets, 42);
  assert.equal(view.counters.statistics, 3);
});

test('a capture gap hides every previously decoded statistic', () => {
  const status = observingStatus();
  status.health = { ...status.health, gap: true, status: 'invalid', session: 'invalid' };
  status.latest = {
    ...status.latest,
    health: { ...status.latest.health, gap: true, status: 'invalid', session: 'invalid' },
  };
  const view = buildPacketView(status, NOW);
  assert.equal(view.phase, 'recovering');
  assert.equal(view.ready, false);
  assert.deepEqual(view.actors, []);
  assert.deepEqual(view.buffs, []);
  assert.deepEqual(view.boss_debuffs, []);
  assert.deepEqual(view.events, []);
  assert.match(view.warning, /传输缺口/);
});

test('stale snapshots are never presented as current combat data', () => {
  const status = observingStatus();
  status.latest = {
    ...status.latest,
    publishedAt: iso(-9000),
    health: { status: 'healthy', stale: true, session: 'valid', gap: false },
  };
  status.health = { ...status.health, stale: true, at: iso(-9000) };
  const view = buildPacketView(status, NOW);
  assert.equal(view.phase, 'stale');
  assert.equal(view.ready, false);
  assert.equal(view.actors.length, 0);
  assert.equal(view.events.length, 0);
  assert.match(view.warning, /超过 8 秒/);
});

test('shows live buffs while the first statistics snapshot is still pending', () => {
  const status = observingStatus();
  status.latest = {
    ...status.latest,
    publishedAt: iso(-100),
    actors: [],
    localActor: null,
    health: { status: 'waiting', stale: true, session: 'valid', gap: false },
  };
  status.health = { ...status.health, status: 'waiting', stale: true, at: iso(-100) };
  status.action_events = [];
  status.damage_events = [];
  status.buffs = { ...status.buffs, publishedAt: NOW - 100 };
  const view = buildPacketView(status, NOW);
  assert.equal(view.phase, 'waiting');
  assert.equal(view.ready, false);
  assert.equal(view.buff_ready, true);
  assert.equal(view.actors.length, 0);
  assert.equal(view.events.length, 0);
  assert.equal(view.buffs.length, 1);
  assert.equal(view.boss_debuffs.length, 1);
  assert.match(view.warning, /等待进入战斗/);
});

test('uses readable actor/skill labels and drops zero-damage noise', () => {
  const status = observingStatus();
  status.identities = {
    names: [
      { idHash: 'd0f210ff00000000', name: '队友甲' },
    ],
  };
  status.latest = {
    ...status.latest,
    localActor: 'e08a676c70e8ac81',
    actors: [{ idHash: 'e08a676c70e8ac81', damage: 10, heal: 0, absorbDmg: 0 }],
    health: { status: 'healthy', stale: false, session: 'valid', gap: false },
  };
  status.buffs = {
    ...status.buffs,
    buffs: [],
    actorNames: {},
    localCharacter: { actor: 'e08a676c70e8ac81', basis: 'dungeon-statistic-recipient' },
    bossActor: 'b000000000000002',
  };
  status.action_events = [
    {
      actionKind: 'cast',
      rawSkillId: 2300058,
      sourceActorHash: 'e08a676c70e8ac81',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-70),
      transportRecordOrdinal: 4,
      sequence: 4,
    },
    {
      actionKind: 'boundary',
      rawSkillId: 24910022,
      sourceActorHash: 'e08a676c70e8ac81',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-60),
      transportRecordOrdinal: 5,
      sequence: 5,
    },
    {
      actionKind: 'cast',
      rawSkillId: 20201010,
      sourceActorHash: 'c0ffee0000000000',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-50),
      transportRecordOrdinal: 6,
      sequence: 6,
    },
  ];
  status.damage_events = [
    {
      amount: 45293,
      rawSkillId: 20201010,
      sourceActorHash: 'e08a676c70e8ac81',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-100),
      transportRecordOrdinal: 1,
      sequence: 1,
    },
    {
      amount: 1234,
      rawSkillId: 24910022,
      sourceActorHash: 'd0f210ff00000000',
      targetActorHash: 'e08a676c70e8ac81',
      observedAt: iso(-90),
      transportRecordOrdinal: 2,
      sequence: 2,
    },
    {
      amount: 0,
      rawSkillId: 24910022,
      sourceActorHash: 'd0f210ff00000000',
      targetActorHash: 'e08a676c70e8ac81',
      observedAt: iso(-80),
      transportRecordOrdinal: 3,
      sequence: 3,
    },
    {
      amount: 999,
      rawSkillId: 20201010,
      sourceActorHash: 'c0ffee0000000000',
      targetActorHash: 'e08a676c70e8ac81',
      observedAt: iso(-40),
      transportRecordOrdinal: 4,
      sequence: 4,
    },
  ];
  const view = buildPacketView(status, NOW);
  assert.equal(view.local_character.name, '本人');
  assert.equal(view.actors[0].name, '本人');
  assert.equal(view.events.length, 3);
  assert.equal(view.events[0].text, '本人 施放 骑龙回马 → Boss');
  assert.equal(view.events[1].text, '队友甲 → 本人 · 1,234 伤害 · 技能 24910022');
  assert.equal(view.events[2].text, '本人 → Boss · 45,293 伤害 · 剑·闪避');
  assert.match(view.events[1].tooltip, /d0f210ff00000000/);
  assert.equal(view.events.some((event) => /0 伤害/.test(event.text)), false);
  assert.equal(view.events.some((event) => /未知|可见性|边界/.test(event.text)), false);
});

test('resolves damage labels through yyls calcpoint effects and ownership', () => {
  const status = observingStatus();
  status.action_events = [];
  status.damage_events = [
    {
      amount: 999.7636443851784,
      rawSkillId: -1,
      rawCalcpointId: 5700200105,
      sourceActorHash: 'a000000000000001',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-10),
      transportRecordOrdinal: 1,
      sequence: 1,
    },
    {
      amount: 28185,
      rawSkillId: 20201006,
      rawCalcpointId: 2020110207,
      sourceActorHash: 'a000000000000001',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-20),
      transportRecordOrdinal: 2,
      sequence: 2,
    },
    {
      amount: 7,
      rawSkillId: -1,
      rawCalcpointId: 999999999999,
      sourceActorHash: 'a000000000000001',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-30),
      transportRecordOrdinal: 3,
      sequence: 3,
    },
  ];
  const view = buildPacketView(status, NOW);
  assert.equal(view.events.length, 3);
  assert.equal(view.events[0].text, '本地角色 → Boss · 999.764 伤害 · 燃烧');
  assert.match(view.events[0].tooltip, /伤害名称：燃烧/);
  assert.match(view.events[0].tooltip, /计算点：5700200105/);
  assert.match(view.events[0].tooltip, /原始技能 ID：-1/);
  assert.equal(view.events[1].text, '本地角色 → Boss · 28,185 伤害 · 无以为家');
  assert.match(view.events[1].tooltip, /原始技能：剑·重击（ID 20201006）/);
  assert.match(view.events[1].tooltip, /计算点：2020110207/);
  assert.equal(view.events[2].text, '本地角色 → Boss · 7 伤害 · 未识别伤害');
  assert.match(view.events[2].tooltip, /计算点：999999999999/);
  assert.equal(view.events.some((event) => /未知技能/.test(event.text)), false);
});

test('records boss casts, incoming damage and local recast intervals', () => {
  const status = observingStatus();
  status.latest = {
    ...status.latest,
    localActor: 'a000000000000001',
    bossHealth: { rows: [] },
    bossResources: { qi: 0.75, hpCurrent: 800, hpMax: 1000 },
    battleTimer: { phase: 'active' },
    encounterIdentity: {
      npcs: [
        {
          actorHash: 'b000000000000002',
          entityClass: 'Npc',
          npcTemplateNo: 22000000,
          dungeonSerialId: 1,
        },
        {
          actorHash: 'd000000000000004',
          entityClass: 'Npc',
          npcTemplateNo: 2300112,
          dungeonSerialId: 5,
        },
      ],
    },
  };
  status.action_events = [
    {
      actionKind: 'cast',
      rawSkillId: 77031211,
      sourceActorHash: 'b000000000000002',
      targetActorHash: 'a000000000000001',
      observedAt: iso(-40),
      transportRecordOrdinal: 10,
      sequence: 1,
    },
    {
      actionKind: 'cast',
      rawSkillId: 10001,
      sourceActorHash: 'a000000000000001',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-50000),
      transportRecordOrdinal: 9,
      sequence: 2,
    },
    {
      actionKind: 'cast',
      rawSkillId: 10001,
      sourceActorHash: 'a000000000000001',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-30000),
      transportRecordOrdinal: 11,
      sequence: 3,
    },
    {
      actionKind: 'cast',
      rawSkillId: 10001,
      sourceActorHash: 'a000000000000001',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-20000),
      transportRecordOrdinal: 12,
      sequence: 4,
    },
    {
      actionKind: 'cast',
      rawSkillId: 20201010,
      sourceActorHash: 'a000000000000001',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-10000),
      transportRecordOrdinal: 13,
      sequence: 5,
    },
    {
      actionKind: 'cast',
      rawSkillId: 20201006,
      sourceActorHash: 'd000000000000004',
      targetActorHash: 'a000000000000001',
      observedAt: iso(-15),
      transportRecordOrdinal: 14,
      sequence: 6,
    },
  ];
  status.damage_events = [
    {
      amount: 13,
      rawSkillId: 77031211,
      sourceActorHash: 'b000000000000002',
      targetActorHash: 'a000000000000001',
      observedAt: iso(-30),
      transportRecordOrdinal: 20,
      sequence: 1,
    },
    {
      amount: 5,
      rawSkillId: 10001,
      sourceActorHash: 'd000000000000004',
      targetActorHash: 'a000000000000001',
      observedAt: iso(-25),
      transportRecordOrdinal: 21,
      sequence: 2,
    },
    {
      amount: 100,
      rawSkillId: 10001,
      sourceActorHash: 'a000000000000001',
      targetActorHash: 'b000000000000002',
      observedAt: iso(-24),
      transportRecordOrdinal: 22,
      sequence: 3,
    },
    {
      amount: 0,
      rawSkillId: 24910022,
      sourceActorHash: 'd000000000000004',
      targetActorHash: 'a000000000000001',
      observedAt: iso(-23),
      transportRecordOrdinal: 23,
      sequence: 4,
    },
  ];
  status.storage_root = 'C:/data/packet';
  status.capture_dir = 'C:/data/packet/sessions/one/capture';
  status.archive_root = 'C:/data/packet/archive';
  status.health = {
    ...status.health,
    actionEvents: 6,
    damageEvents: 4,
    syncEvents: 2,
    settlements: 1,
  };
  const view = buildPacketView(status, NOW);
  assert.equal(view.boss.in_battle, true);
  assert.deepEqual(view.boss.hp, { current: 800, max: 1000 });
  assert.equal(view.boss.qi, 0.75);
  assert.equal(view.boss.cast_count, 1);
  assert.equal(view.boss.casts[0].kindLabel, '动作');
  assert.equal(view.boss.casts[0].text, 'Boss 施放 风云无相 → 本地角色');
  assert.match(view.boss.casts[0].tooltip, /ID 77031211/);

  assert.equal(view.incoming.count, 2);
  assert.equal(view.incoming.total, 18);
  assert.equal(view.incoming.events[0].text, '敌方 1 → 本地角色 · 5 承伤 · 技能 10001');
  assert.equal(view.incoming.events[1].text, 'Boss → 本地角色 · 13 承伤 · 风云无相');

  assert.equal(view.skill_cadence.rows.length, 2);
  assert.equal(view.skill_cadence.rows[0].name, '剑·闪避');
  assert.equal(view.skill_cadence.rows[0].count, 1);
  assert.equal(view.skill_cadence.rows[0].intervalSeconds, null);
  assert.equal(view.skill_cadence.rows[1].name, '技能 10001');
  assert.equal(view.skill_cadence.rows[1].count, 3);
  assert.equal(view.skill_cadence.rows[1].intervalSeconds, 10);

  assert.deepEqual(view.storage, {
    root: 'C:/data/packet',
    capture: 'C:/data/packet/sessions/one/capture',
    archive: 'C:/data/packet/archive',
  });
  assert.equal(view.counters.actionEvents, 6);
  assert.equal(view.counters.syncEvents, 2);
  assert.equal(view.counters.settlements, 1);
});

test('labels unnamed party members and falls back to enemy casts without boss identity', () => {
  const status = observingStatus();
  status.latest = {
    ...status.latest,
    localActor: 'a000000000000001',
    actors: [
      { idHash: 'a000000000000001', name: '本地角色', damage: 1000, heal: 0, absorbDmg: 0 },
      { idHash: 'b000000000000002', damage: 200, heal: 0, absorbDmg: 0 },
      { idHash: 'c000000000000003', damage: 100, heal: 0, absorbDmg: 0 },
    ],
    bossHealth: { rows: [] },
    encounterIdentity: undefined,
    encounterClock: null,
  };
  status.buffs = {
    ...status.buffs,
    bossActor: null,
    bossDebuffs: [],
    buffs: [],
  };
  const enemy = 'd000000000000004';
  status.action_events = [
    {
      actionKind: 'cast',
      rawSkillId: 77031211,
      sourceActorHash: enemy,
      targetActorHash: 'a000000000000001',
      observedAt: iso(-100000),
      transportRecordOrdinal: 1,
      sequence: 1,
    },
    {
      actionKind: 'cast',
      rawSkillId: 20201110,
      sourceActorHash: 'b000000000000002',
      targetActorHash: enemy,
      observedAt: iso(-90000),
      transportRecordOrdinal: 2,
      sequence: 2,
    },
    {
      actionKind: 'cast',
      rawSkillId: 20201010,
      sourceActorHash: 'a000000000000001',
      targetActorHash: enemy,
      observedAt: iso(-80000),
      transportRecordOrdinal: 3,
      sequence: 3,
    },
  ];
  status.damage_events = [
    {
      amount: 13,
      rawSkillId: 77031211,
      sourceActorHash: enemy,
      targetActorHash: 'a000000000000001',
      observedAt: iso(-70000),
      transportRecordOrdinal: 4,
      sequence: 1,
    },
    {
      amount: 100,
      rawSkillId: 20201010,
      sourceActorHash: 'a000000000000001',
      targetActorHash: enemy,
      observedAt: iso(-60000),
      transportRecordOrdinal: 5,
      sequence: 2,
    },
    {
      amount: 50,
      rawSkillId: 20201110,
      sourceActorHash: 'b000000000000002',
      targetActorHash: enemy,
      observedAt: iso(-50000),
      transportRecordOrdinal: 6,
      sequence: 3,
    },
  ];

  const view = buildPacketView(status, NOW);
  assert.deepEqual(
    view.actors.map((actor) => actor.name),
    ['本地角色', '队友 1', '队友 2'],
  );
  assert.equal(view.boss.cast_count, 1);
  assert.equal(view.boss.casts[0].text, '敌方 1 施放 风云无相 → 本地角色');
  assert.equal(view.incoming.events[0].text, '敌方 1 → 本地角色 · 13 承伤 · 风云无相');
  assert.equal(
    view.events.some((event) => event.text === '队友 1 施放 退亦有方 → 敌方 1'),
    true,
  );
  assert.equal(view.events.some((event) => /Boss/.test(event.text)), false);
});

test('uses validated battle stats when a trailing snapshot zeroes the local row', () => {
  const status = observingStatus();
  const start = iso(-500);
  status.latest = {
    ...status.latest,
    localActor: 'a000000000000001',
    battleTimer: { phase: 'finalized', startObservedAt: start },
    actors: [
      { idHash: 'a000000000000001', name: '本地角色', damage: 0, heal: 0, absorbDmg: 0 },
      { idHash: 'b000000000000002', name: '队友', damage: 2000, heal: 300, absorbDmg: 10 },
    ],
  };
  status.battle = {
    status: 'ended',
    clock: { startObservedAt: start },
    statistics: {
      actors: [
        { idHash: 'a000000000000001', name: '本地角色', damage: 1000, heal: 0, absorbDmg: 5 },
        { idHash: 'b000000000000002', name: '队友', damage: 2000, heal: 300, absorbDmg: 10 },
      ],
      bossHealth: { rows: [] },
    },
  };
  const view = buildPacketView(status, NOW);
  assert.equal(view.stats.damage, 3000);
  assert.equal(view.stats.heal, 300);
  assert.equal(view.actors.find((actor) => actor.local).damage, 1000);
  assert.equal(view.actors.find((actor) => actor.local).absorb, 5);
});

test('keeps friendly and self damage out of incoming damage', () => {
  const status = observingStatus();
  status.latest = {
    ...status.latest,
    localActor: 'a000000000000001',
    actors: [
      { idHash: 'a000000000000001', name: '本地角色', damage: 1000, heal: 0, absorbDmg: 0 },
      { idHash: 'e000000000000005', name: '队友', damage: 500, heal: 0, absorbDmg: 0 },
    ],
  };
  status.buffs = {
    ...status.buffs,
    bossActor: null,
    bossDebuffs: [],
    buffs: [],
  };
  status.action_events = [];
  status.damage_events = [
    {
      amount: 500,
      rawSkillId: 10001,
      sourceActorHash: 'e000000000000005',
      targetActorHash: 'a000000000000001',
      observedAt: iso(-20),
      transportRecordOrdinal: 1,
      sequence: 1,
    },
    {
      amount: 13,
      rawSkillId: 10001,
      sourceActorHash: 'f000000000000006',
      targetActorHash: 'a000000000000001',
      observedAt: iso(-10),
      transportRecordOrdinal: 2,
      sequence: 2,
    },
  ];
  const view = buildPacketView(status, NOW);
  assert.equal(view.incoming.total, 13);
  assert.equal(view.incoming.count, 1);
  assert.equal(view.incoming.friendly_total, 500);
  assert.equal(view.incoming.friendly_count, 1);
  assert.equal(view.incoming.events.length, 1);
  assert.equal(view.incoming.events[0].text, '敌方 1 → 本地角色 · 13 承伤 · 技能 10001');
});

test('uses the full-session summary beyond the bounded event tail', () => {
  const status = observingStatus();
  status.buffs = {
    ...status.buffs,
    bossActor: 'e000000000000005',
    bossDebuffs: [],
  };
  status.damage_events = [
    {
      amount: 7,
      rawSkillId: 10001,
      sourceActorHash: 'c000000000000003',
      targetActorHash: 'a000000000000001',
      observedAt: iso(-50),
      transportRecordOrdinal: 50,
      sequence: 50,
    },
  ];
  status.action_events = [];
  status.event_summary = {
    schema_version: 1,
    scope: 'session',
    session_wide: true,
    local_actor: 'a000000000000001',
    local_casts: [
      {
        rawSkillId: 77031211,
        count: 2,
        lastObservedAt: iso(-20000),
        previousObservedAt: iso(-30000),
      },
      {
        rawSkillId: 10001,
        count: 5,
        lastObservedAt: iso(-10000),
        previousObservedAt: iso(-16000),
      },
    ],
    incoming_by_source: [
      { sourceActorHash: 'b000000000000002', amount: 500, count: 2 },
      { sourceActorHash: 'c000000000000003', amount: 300, count: 3 },
    ],
  };
  const view = buildPacketView(status, NOW);
  assert.equal(view.incoming.total, 300);
  assert.equal(view.incoming.count, 3);
  assert.equal(view.incoming.friendly_total, 500);
  assert.equal(view.incoming.friendly_count, 2);
  assert.equal(view.incoming.sources.length, 1);
  assert.equal(view.incoming.sources[0].name, '敌方 1');
  assert.equal(view.incoming.sources[0].amount, 300);
  assert.equal(view.incoming.sources[0].count, 3);
  assert.equal(view.incoming.full_summary, true);
  assert.equal(view.incoming.summary_scope, 'session');
  assert.equal(view.incoming.events.length, 1);
  assert.equal(view.incoming.events[0].text, '敌方 1 → 本地角色 · 7 承伤 · 技能 10001');
  assert.equal(view.skill_cadence.full_summary, true);
  assert.equal(view.skill_cadence.total_skills, 2);
  assert.equal(view.skill_cadence.rows.length, 2);
  assert.equal(view.skill_cadence.rows[0].skillId, 10001);
  assert.equal(view.skill_cadence.rows[0].count, 5);
  assert.equal(view.skill_cadence.rows[0].intervalSeconds, 6);
  assert.equal(view.skill_cadence.rows[1].skillId, 77031211);
  assert.equal(view.skill_cadence.rows[1].count, 2);
  assert.equal(view.skill_cadence.rows[1].intervalSeconds, 10);
});

test('merges earlier-battle bosses under Boss and keeps other sources as enemies', () => {
  const status = observingStatus();
  status.buffs = {
    ...status.buffs,
    bossActor: 'eeeeeeeeeeeeeeee',
    bossDebuffs: [],
  };
  status.action_events = [];
  status.damage_events = [];
  status.event_summary = {
    schema_version: 1,
    scope: 'session',
    local_actor: 'a000000000000001',
    local_casts: [],
    boss_hashes: ['c000000000000003', 'd000000000000004'],
    incoming_by_source: [
      { sourceActorHash: 'c000000000000003', amount: 300, count: 1 },
      { sourceActorHash: 'd000000000000004', amount: 100, count: 1 },
      { sourceActorHash: 'f000000000000006', amount: 50, count: 1 },
    ],
  };
  const view = buildPacketView(status, NOW);
  assert.equal(view.incoming.total, 450);
  assert.equal(view.incoming.sources.length, 2);
  assert.equal(view.incoming.sources[0].name, 'Boss');
  assert.equal(view.incoming.sources[0].amount, 400);
  assert.equal(view.incoming.sources[0].count, 2);
  assert.deepEqual(view.incoming.sources[0].hashes, [
    'c000000000000003',
    'd000000000000004',
  ]);
  assert.equal(view.incoming.sources[1].name, '敌方 1');
  assert.equal(view.incoming.sources[1].amount, 50);
});

test('a terminal unsupported-build code is an error, not a waiting state', () => {
  const status = observingStatus();
  status.status_code = 'unsupported_client_build';
  status.message = '当前客户端版本未适配。';
  const view = buildPacketView(status, NOW);
  assert.equal(view.phase, 'error');
  assert.equal(view.ready, false);
  assert.equal(view.actors.length, 0);
  assert.match(view.warning, /未适配/);
});

test('rejected decoded events surface a partial-coverage warning', () => {
  const status = observingStatus();
  status.health = { ...status.health, rejectedEvents: 3 };
  const view = buildPacketView(status, NOW);
  assert.equal(view.phase, 'observing');
  assert.equal(view.ready, true);
  assert.match(view.warnings.join('\n'), /3 条事件未通过解码校验/);
});

test('numeric helpers keep event values bounded and readable', () => {
  assert.equal(numericValue({ type: 'integer64', value: '1234' }), 1234);
  assert.equal(numericValue({ type: 'msgpack-string-bytes', base64: 'AAAA' }), null);
  assert.equal(formatNumber(1234567), '1,234,567');
  assert.equal(formatNumber(null), '—');
  assert.equal(shortHash('0123456789abcdef'), '01234567…');
});
