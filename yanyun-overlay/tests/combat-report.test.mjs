import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, queryEvents, abilityBreakdown, priorityBuffReport } from '../src/combat-report.mjs';

const T = s => new Date(Date.UTC(2026, 11, 30, 0, 0, s)).toISOString();
function battle(id, dur = 100) {
  return {
    battle: {
      id, status: 'finished',
      clock: { startObservedAt: T(0), endObservedAt: T(dur), endReason: 'server-dungeon-finish' },
      identities: [{ idHash: 'h1', name: '甲' }, { idHash: 'h2', name: '乙奶' }],
      statistics: {
        battleTimer: { durationSeconds: dur },
        bossHealth: { rows: [{ npcTemplateNo: 24900001, actorHash: 'boss', currentHp: 0, maxHp: 1000 }] },
        actors: [
          { name: '甲', damage: 5000000, heal: 0, absorbDmg: 0 },
          { name: '乙奶', damage: 1000000, heal: 2000000, absorbDmg: 0 },
        ],
      },
    },
    streams: {
      damage: [
        { observedAt: T(10), sourceActorHash: 'h1', sourceActorName: '甲', targetActorHash: 'boss', targetActorName: null, amount: 100000, hurt: 100000, rawSkillId: 20601001 },
        { observedAt: T(60), sourceActorHash: 'boss', sourceActorName: null, targetActorHash: 'h1', targetActorName: '甲', amount: 50000, hurt: 40000, rawSkillId: 21000000109 },
        { observedAt: T(20), sourceActorHash: 'h2', sourceActorName: '乙奶', targetActorHash: 'h1', targetActorName: '甲', amount: 30000, hurt: 20000, rawSkillId: 1 },
      ],
      action: [{ observedAt: T(11), actionKind: 'cast', sourceActorHash: 'h1', sourceActorName: '甲', targetActorHash: 'boss', rawSkillId: 20601001 }],
      buff: [
        { observedAt: T(5), kind: 'apply_candidate', buffNo: 200243, buffInstanceHash: 'a', targetActorHash: 'h1', targetActorName: '甲', sourceActorHash: 'h1', sourceActorName: '甲', durationSeconds: 20 },
        { observedAt: T(25), kind: 'remove_candidate', buffNo: 200243, buffInstanceHash: 'a', targetActorHash: 'h1', targetActorName: '甲' },
        { observedAt: T(5), kind: 'apply_candidate', buffNo: 1058032, buffInstanceHash: 'b', targetActorHash: 'h1', targetActorName: '甲', sourceActorHash: 'h2', sourceActorName: '乙奶' },
        { observedAt: T(17), kind: 'remove_candidate', buffNo: 1058032, buffInstanceHash: 'b', targetActorHash: 'h1', targetActorName: '甲' },
        { observedAt: T(5), kind: 'apply_candidate', buffNo: 10208119, buffInstanceHash: 'c', targetActorHash: 'h1', targetActorName: '甲' },
        { observedAt: T(95), kind: 'remove_candidate', buffNo: 10208119, buffInstanceHash: 'c', targetActorHash: 'h1', targetActorName: '甲' },
      ],
      encounter: [
        { kind: 'npc-health', observedAt: T(30), npcTemplateNo: 24900001, actorHash: 'boss', currentHp: 700, maxHp: 1000 },
        { kind: 'npc-health', observedAt: T(50), npcTemplateNo: 24900001, actorHash: 'boss', currentHp: 400, maxHp: 1000 },
        { kind: 'npc-health', observedAt: T(80), npcTemplateNo: 24900001, actorHash: 'boss', currentHp: 200, maxHp: 1000 },
        { kind: 'member-health', observedAt: T(60), actorHash: 'h1', currentHp: 0, maxHp: 100 },
        { kind: 'member-health', observedAt: T(65), actorHash: 'h1', currentHp: 50, maxHp: 100 },
      ],
    },
  };
}

test('insights, speedrun and priority buffs without 易水', () => {
  const report = buildReport({ battles: [battle('b1'), battle('b2', 90)] });
  assert.equal(report.insights.kills, 2);
  assert.equal(report.insights.ranking[0].name, '甲');
  assert.equal(report.insights.deaths.length, 2);
  const speed = report.insights.speedrun[0];
  assert.equal(speed.best, 90);
  assert.ok(speed.theoretical <= speed.best);
  const fight = report.fights[0];
  assert.ok(!fight.buff_cov.some(b => b.buff === 10208119), '易水 excluded');
  assert.ok(!fight.rows.some(r => r[4] === 10208119), '易水 rows excluded');
  const pri = priorityBuffReport(fight);
  assert.deepEqual(pri.map(p => p.label), ['鼓增', '伞增', '血祭']);
  assert.equal(pri[0].byTarget['甲'].cov_pct, 20);
  assert.equal(pri[1].byTarget['甲'].cov_pct, 12);
  assert.equal(pri[2].byTarget['甲'], null);
});

test('WCL events scope, phase, saved query and ability drilldown', () => {
  const fight = buildReport({ battles: [battle('b1')] }).fights[0];
  const bySource = queryEvents(fight, { source: 0, types: [0] });
  assert.equal(bySource.count, 1);
  assert.equal(bySource.total, 100000);
  const taken = queryEvents(fight, { target: 0, types: [2] });
  assert.equal(taken.count, 1);
  const enemies = queryEvents(fight, { side: 'enemies' });
  assert.ok(enemies.rows.every(r => fight.faction[r[2]] === 'enemy'));
  const p3 = queryEvents(fight, { phase: 'p3' });
  assert.ok(p3.rows.every(r => r[0] / 10 >= 50 && r[0] / 10 <= 80));
  const saved = queryEvents(fight, { saved: [{ minAmount: 60000 }] });
  assert.ok(saved.rows.every(r => Math.abs(r[5]) >= 60000));
  const drill = abilityBreakdown(fight, 20601001);
  assert.equal(drill.hits, 1);
  assert.equal(drill.bySource[0].name, '甲');
});
