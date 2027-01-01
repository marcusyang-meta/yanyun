import { describe, expect, it } from 'vitest';
import { buildGuildTabEntries, buildPersonalTabEntries, tabCaption, visibleGuildSection } from './guildTabEntries';

const FULL_LABELS = [
  ['team', '组队'],
  ['reserved', '固定车'],
  ['allies', '盟友'],
  ['insights', '洞察'],
] as const;

describe('buildGuildTabEntries', () => {
  it('resolves a requested section against the current guild only', () => {
    expect(visibleGuildSection('allies', FULL_LABELS)).toBe('allies');
    expect(visibleGuildSection('allies', [['team', '组队']])).toBe('team');
    expect(visibleGuildSection('insights', null)).toBe('team');
  });

  it('returns null without shell labels (no composed section set, no capsule)', () => {
    expect(buildGuildTabEntries({ sectionLabels: null, section: 'team' })).toBeNull();
  });

  it('mirrors the web sidebar names and order, no profile', () => {
    const entries = buildGuildTabEntries({ sectionLabels: FULL_LABELS, section: 'team' });
    expect(entries?.map((e) => e.key)).toEqual(['team', 'reserved', 'allies', 'insights']);
    expect(entries?.map((e) => e.label)).toEqual(['组队', '固定车', '盟友', '洞察']);
    expect(entries?.map((e) => e.icon)).toEqual(['team', 'reserved', 'allies', 'insights']);
  });

  it('guides are personal-only: dex/sect labels never enter guild nav', () => {
    const entries = buildGuildTabEntries({
      sectionLabels: [...FULL_LABELS, ['dex', '攻略'], ['sect', '流派攻略']] as const,
      section: 'team',
    });
    expect(entries?.map((e) => e.key)).toEqual(['team', 'reserved', 'allies', 'insights']);
  });

  it('omits gated sections whose labels the shell did not carry', () => {
    const entries = buildGuildTabEntries({
      sectionLabels: [
        ['team', '组队'],
      ],
      section: 'team',
    });
    expect(entries?.map((e) => e.key)).toEqual(['team']);
  });

  it('orders entries by the canonical section order, not label order', () => {
    const entries = buildGuildTabEntries({
      sectionLabels: [
        ['insights', '洞察'],
        ['team', '组队'],
        ['reserved', '固定车'],
        ['allies', '盟友'],
      ],
      section: 'allies',
    });
    expect(entries?.map((e) => e.key)).toEqual(['team', 'reserved', 'allies', 'insights']);
    expect(entries?.find((e) => e.key === 'allies')?.active).toBe(true);
  });

});

describe('buildPersonalTabEntries', () => {
  const labels = { home: 'Home', tools: 'Guides', lobby: 'Public squads', guilds: 'Guilds', account: 'Me' };
  it('keeps the home shortcut selected while viewing upcoming trips', () => {
    const entries = buildPersonalTabEntries({ tab: 'my', tripOrigin: 'home', labels });
    expect(entries.filter(entry => entry.active).map(entry => entry.key)).toEqual(['home']);
  });
  it('returns to the guild directory when recruitment was opened there', () => {
    const entries = buildPersonalTabEntries({ tab: 'recruit', recruitOrigin: 'guilds', labels });
    expect(entries.filter(entry => entry.active).map(entry => entry.key)).toEqual(['guilds']);
  });
  it.each([
    ['home', 'home'], ['lobby', 'lobby'], ['recruit', 'home'], ['dex', 'tools'], ['quick', 'tools'], ['find', 'guilds'],
    ['my', 'account'], ['logs', 'account'], ['profile', 'account'],
  ])('keeps five destinations and selects the parent of %s', (tab, parent) => {
    const entries = buildPersonalTabEntries({ tab, labels });
    expect(entries.map(entry => entry.key)).toEqual(['home', 'tools', 'lobby', 'guilds', 'account']);
    expect(entries.filter(entry => entry.active).map(entry => entry.key)).toEqual([parent]);
  });
});

describe('tabCaption', () => {
  it.each([
    ['组队大厅', '大厅', 54, 1, '组队大厅'],
    ['组队大厅', '大厅', 54, 2, '大厅'],
    ['组队大厅', '大厅', 68, 1.6, '大厅'],
    ['Public squads', 'Lobby', 54, 1, 'Lobby'],
    ['Public squads', 'Lobby', 68, 2, 'Lobby'],
    ['Public squads', 'Lobby', 150, 2, 'Public squads'],
  ] as const)('fits %s in a measured tab without changing its accessible name', (label, short, width, scale, expected) => {
    const entry = { key: 'lobby', icon: 'lobby', label, active: true } as const;
    const caption = tabCaption(entry, width, scale, short);
    expect(caption.text).toBe(expected);
    expect(entry.label).toBe(label);
    expect(caption.maxScale).toBeGreaterThan(1);
    expect(caption.maxScale).toBeLessThanOrEqual(1.5);
  });

  it('keeps both distinct English G labels readable in narrow slots', () => {
    for (const label of ['Guilds', 'Guides']) {
      const entry = { key: 'tools', icon: 'dex', label, active: false } as const;
      const caption = tabCaption(entry, 54, 2, 'Lobby');
      expect(caption.text).toBe(label);
      expect(caption.maxScale * 40).toBeLessThanOrEqual(50);
    }
  });
});
