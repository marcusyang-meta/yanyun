// Mechanic cheat-sheet derivation (variant B): the 说明 entry is
// demoted to a footer source note, the core entry becomes the
// one-line banner and leaves the table, every remaining entry
// splits into 看到什么 / 怎么做 / 注意 columns, and the danger
// level is a deterministic keyword heuristic over the guide text
// (CRITICAL > HIGH > KEY > NORMAL). Fixtures mirror the real guide
// shapes in production: 离思赋 (labeled, 核心： entry), 天涯客
// （说明 + 战前分工 + （核心） suffix), legacy half-width colons,
// unlabeled prose, and a boss with no core entry at all.
import { describe, it, expect } from 'vitest';
import {
  deriveMechanicTable,
  deriveDangerLevel,
  splitMechanicDescription,
  coreLineOf,
} from '../src/domains/dex/mechanic-table.ts';

const LISI_FU = [
  { phase: '', title: '说明', description: '以下机制按三六攻略组机制详解交叉整理，细节以游戏内为准。离思赋为侠境「白裳殁天狼」老一，全程绕"烛台明灭"打转。' },
  { phase: '', title: '核心：烛台对画屏', description: '看到什么：场上立着一排烛台，画屏显示每台烛该亮还是该灭。\n怎么做：全场所有动作都只为一件事：把每台烛台的状态修正到和画屏一致。任何阶段先抬头看屏，再动手修烛。' },
  { phase: '', title: '冰晶/萤火→踩圈换状态', description: '看到什么：地上轮流出冰晶圈和萤火圈。\n怎么做：带萤火点燃烛台，带冰晶熄灭烛台，开打前先分好谁负责哪几台。' },
  { phase: '', title: '画屏操纵→目标一变全场重修', description: '看到什么：目标整套换，烛台被随机打乱。\n怎么做：停手看新屏，从头逐台修正。这个阶段拼的是全团反应速度。' },
  { phase: '', title: '尖啸→按灭烛数量算伤害', description: '看到什么：Boss 蓄力尖啸，伤害按熄灭烛台的数量算，灭得越多全团掉血越狠。\n怎么做：结算前把所有烛台全部点燃，输出先放一放。' },
  { phase: '', title: '水袖舞→先破其盾，再救烛台', description: '看到什么：烛台被缠绕，Boss 同时套盾。\n怎么做：顺序别乱：先集火击破 Boss 的护盾，再转火被缠绕的烛台。\n注意：先打烛台是白费力气。' },
  { phase: '', title: '狂怒→尖啸前重燃全部烛台', description: '看到什么：全场烛火瞬间全灭，致命尖啸开始蓄势。\n怎么做：停输出重燃全部烛台，差一台都是团灭。这是生死线。' },
];

describe('deriveMechanicTable', () => {
  it('demotes 说明 to the footer and lifts the core entry into the banner', () => {
    const t = deriveMechanicTable(LISI_FU);
    expect(t.sourceNote).toContain('三六攻略组');
    expect(t.coreLine).toBe('全场所有动作都只为一件事：把每台烛台的状态修正到和画屏一致。');
    expect(t.rows.map((r) => r.title)).toEqual([
      '冰晶/萤火→踩圈换状态',
      '画屏操纵→目标一变全场重修',
      '尖啸→按灭烛数量算伤害',
      '水袖舞→先破其盾，再救烛台',
      '狂怒→尖啸前重燃全部烛台',
    ]);
  });

  it('splits rows into see/do/note columns', () => {
    const t = deriveMechanicTable(LISI_FU);
    const water = t.rows[3];
    expect(water.seeText).toBe('烛台被缠绕，Boss 同时套盾。');
    expect(water.doText).toContain('顺序别乱');
    expect(water.noteText).toBe('先打烛台是白费力气。');
    expect(t.rows[0].noteText).toBe('');
  });

  it('derives danger levels from guide wording only', () => {
    const t = deriveMechanicTable(LISI_FU);
    expect(t.rows.map((r) => r.dangerLevel)).toEqual([
      'NORMAL', // 踩圈换状态
      'KEY', // 画屏操纵： 反应
      'HIGH', // 尖啸： 全团掉血
      'KEY', // 水袖舞： 顺序
      'CRITICAL', // 狂怒： 团灭/致命/生死线
    ]);
  });

  it('handles （核心） suffix titles and unlabeled 战前分工 rows', () => {
    const t = deriveMechanicTable([
      { title: '说明', description: '鲲鹏图千山一号首领。整场围绕“伞”打：控伞、对撞、护伞、送伞破盾。以下机制按视频整理。' },
      { title: '战前分工', description: '- 全团带满10把伞进场。\n- 分 A/B 两队轮流接分摊伤害。' },
      { title: '控伞五操作（核心）', description: '看到什么：全场所有机制都靠伞解。\n怎么做：控伞对撞、风墙收伞、护伞、点名躲伞、送伞破盾，五件事轮着做。\n注意：伞碎了就没得打。' },
      { title: '龙脊碎岳 / 破 / 极（灭团技）', description: '看到什么：Boss 读条全屏高伤。\n怎么做：两组轮换进圈卸势破盾。' },
    ]);
    expect(t.coreLine).toContain('控伞对撞');
    expect(t.rows.map((r) => r.title)).toEqual(['战前分工', '龙脊碎岳 / 破 / 极（灭团技）']);
    // Unlabeled entry: whole text lands in the action column.
    expect(t.rows[0].seeText).toBe('');
    expect(t.rows[0].doText).toContain('带满10把伞');
    expect(t.rows[1].dangerLevel).toBe('CRITICAL');
    // The core entry wins over the source-note sentence; the note
    // keeps its full text.
    expect(t.sourceNote).toContain('整场围绕');
  });

  it('promotes a 整场围绕 sentence from the source note when no core entry exists', () => {
    const t = deriveMechanicTable([
      { title: '说明', description: '定极分更二号首领。整场围绕"锁链机关"打：四个机关交互投出锁链，打断 BOSS 所有黄条蓄力技。记住机关位置是基本功。' },
      { title: 'BOSS 读黄条蓄力。', description: '看到什么：BOSS 读黄条蓄力。\n怎么做：去机关交互投锁链拦截。\n注意：没人玩机关就灭。' },
    ]);
    expect(t.coreLine).toContain('锁链机关');
    expect(t.sourceNote).not.toContain('整场围绕');
    expect(t.sourceNote).toContain('定极分更二号首领');
    expect(t.rows).toHaveLength(1);
    expect(t.rows[0].dangerLevel).toBe('CRITICAL');
  });

  it('leaves coreLine null when neither a core entry nor a core sentence exists', () => {
    const t = deriveMechanicTable([
      { title: '战前分工', description: '- 跑门员2名。' },
      { title: '怒气开门', description: '看到什么:Boss血条旁怒气格。\n怎么做:门一开跑门员进门。\n注意:别全团挤去看门。' },
    ]);
    expect(t.coreLine).toBeNull();
    expect(t.sourceNote).toBeNull();
    expect(t.rows).toHaveLength(2);
    // Half-width colons split the same way.
    expect(t.rows[1].seeText).toBe('Boss血条旁怒气格。');
    expect(t.rows[1].noteText).toBe('别全团挤去看门。');
  });

  it('keeps a core entry in the table when it yields no banner text', () => {
    const t = deriveMechanicTable([
      { title: '核心规则', description: '' },
      { title: '明光', description: '看到什么：光圈。\n怎么做：站进去。' },
    ]);
    expect(t.coreLine).toBeNull();
    expect(t.rows.map((r) => r.title)).toEqual(['核心规则', '明光']);
  });

  it('accumulates terse opening sentences into the banner', () => {
    const t = deriveMechanicTable([
      { title: '核心规则', description: '颜色配对。场上6个舞者傀儡，全团只能永久杀2个——开局策略比输出重要，杀错=重开。' },
      { title: '先杀异色', description: '看到什么：6个傀儡颜色不一。\n怎么做：先杀异色。' },
    ]);
    expect(t.coreLine).toContain('颜色配对');
    expect(t.coreLine).toContain('杀错=重开');
    expect(t.rows).toHaveLength(1);
  });

  it('returns an empty table for no mechanics', () => {
    expect(deriveMechanicTable([])).toEqual({ coreLine: null, sourceNote: null, rows: [] });
  });
});

describe('splitMechanicDescription', () => {
  it('keeps continuation lines with their bucket and merges repeated notes', () => {
    const s = splitMechanicDescription(
      '看到什么：黄圈点名。\n第二段必杀。\n怎么做：两人集合。\n注意：别各躲各的。\n注意：只有伞下安全。',
    );
    expect(s.seeText).toBe('黄圈点名。\n第二段必杀。');
    expect(s.doText).toBe('两人集合。');
    expect(s.noteText).toBe('别各躲各的。\n只有伞下安全。');
  });

  it('puts pre-label context in the see column', () => {
    const s = splitMechanicDescription('开场阶段。\n看到什么：红线。\n怎么做：躲开。');
    expect(s.seeText).toBe('开场阶段。\n红线。');
    expect(s.doText).toBe('躲开。');
  });
});

describe('deriveDangerLevel precedence', () => {
  it('CRITICAL outranks HIGH and KEY wording in the same entry', () => {
    expect(deriveDangerLevel('x', '全屏高伤，顺序错了直接团灭，破盾窗口也没了')).toBe('CRITICAL');
    expect(deriveDangerLevel('x', '全屏高伤，破盾后进入爆发窗口')).toBe('HIGH');
    expect(deriveDangerLevel('x', '破盾后进入爆发窗口')).toBe('KEY');
    expect(deriveDangerLevel('x', '走位躲开地面圈')).toBe('NORMAL');
  });
});

describe('coreLineOf', () => {
  it('caps a run-on sentence', () => {
    const line = coreLineOf('做'.repeat(200) + '。');
    expect(line).not.toBeNull();
    expect(line!.length).toBeLessThanOrEqual(140);
    expect(line!.endsWith('…')).toBe(true);
  });
  it('returns null for empty text', () => {
    expect(coreLineOf('')).toBeNull();
    expect(coreLineOf('  \n ')).toBeNull();
  });
});
