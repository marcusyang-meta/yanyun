// UI unify B-card fields on GroupingCardBlock: the mobile card
// renders the same time block / leader meta / avatar stack /
// seats-left the web card does, composed server-side from the
// grouping shell. These tests pin the composition rules: parts
// pass through from the grouping, leader text is label + name
// (null without a creator), the stack is nicknames in seat
// order, and seats-left prints only for an open car with room.
import { describe, expect, it } from 'vitest';
import { GroupingCardBlockShell } from '../src/domains/platform/graphql.ts';

function card(over: Record<string, any> = {}, occupied = 3) {
  const g = {
    ev: { status: 'open', max_slots: 10, ...over.ev },
    genStartWeekdayText: () => over.weekday ?? '周六',
    genStartClockText: () => over.clock ?? '20:00',
    genStartDateText: () => over.date ?? '1月3日',
    genCreatorName: async () => ('creator' in over ? over.creator : '车头甲'),
    genSeatedMembers: async () => (over.members ?? ['甲', '乙', '丙']).map((nickname: string) => ({ nickname })),
  };
  const ctx: any = { locale: 'zh-CN', tz: 'Asia/Shanghai', env: {}, user: null };
  return new GroupingCardBlockShell(ctx, { g, occupied });
}

describe('GroupingCardBlock B-card fields', () => {
  it('passes the viewer-local time parts through for the time block', () => {
    const c = card();
    expect(c.genWeekdayText()).toBe('周六');
    expect(c.genClockText()).toBe('20:00');
    expect(c.genDateText()).toBe('1月3日');
    expect(c.genUndatedText()).toBe('未定时间');
  });

  it('composes leader meta as label + creator name, null without a creator', async () => {
    expect(await card().genLeaderText()).toContain('车头甲');
    expect(await card({ creator: null }).genLeaderText()).toBeNull();
  });

  it('serves the avatar stack as seated nicknames in seat order', async () => {
    expect(await card().genSeatedNicknames()).toEqual(['甲', '乙', '丙']);
    expect(await card({ members: [] }).genSeatedNicknames()).toEqual([]);
  });

  it('prints seats-left only for an open car with room', () => {
    expect(card({}, 3).genSeatsLeftText()).toContain('7');
    expect(card({}, 10).genSeatsLeftText()).toBe('');
    expect(card({ ev: { status: 'closed' } }, 3).genSeatsLeftText()).toBe('');
    expect(card({ ev: { status: 'completed' } }, 3).genSeatsLeftText()).toBe('');
  });
});
