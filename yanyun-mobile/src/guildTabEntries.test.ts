import { describe, expect, it } from 'vitest';
import { buildGuildTabEntries, buildPersonalTabEntries } from './guildTabEntries';

const FULL_LABELS = [
  ['team', '组队'],
  ['dex', '攻略'],
  ['sect', '流派攻略'],
  ['allies', '盟友'],
  ['insights', '洞察'],
] as const;

describe('buildGuildTabEntries', () => {
  it('returns null without shell labels (no composed section set, no capsule)', () => {
    expect(buildGuildTabEntries({ sectionLabels: null, section: 'team' })).toBeNull();
  });

  it('mirrors the web sidebar names and order, profile last', () => {
    const entries = buildGuildTabEntries({ sectionLabels: FULL_LABELS, section: 'team', profileLabel: '个人设置' });
    expect(entries?.map((e) => e.key)).toEqual(['team', 'dex', 'sect', 'allies', 'insights', 'profile']);
    expect(entries?.map((e) => e.label)).toEqual(['组队', '攻略', '流派攻略', '盟友', '洞察', '个人设置']);
    expect(entries?.map((e) => e.icon)).toEqual(['team', 'dex', 'sect', 'allies', 'insights', 'profile']);
  });

  it('gives sect its own entry instead of folding it into dex', () => {
    const entries = buildGuildTabEntries({ sectionLabels: FULL_LABELS, section: 'sect' });
    expect(entries?.find((e) => e.key === 'sect')?.active).toBe(true);
    expect(entries?.find((e) => e.key === 'dex')?.active).toBe(false);
  });

  it('omits gated sections whose labels the shell did not carry', () => {
    const entries = buildGuildTabEntries({
      sectionLabels: [
        ['team', '组队'],
        ['dex', '攻略'],
        ['sect', '流派攻略'],
      ],
      section: 'dex',
    });
    expect(entries?.map((e) => e.key)).toEqual(['team', 'dex', 'sect', 'profile']);
  });

  it('orders entries by the canonical section order, not label order', () => {
    const entries = buildGuildTabEntries({
      sectionLabels: [
        ['insights', '洞察'],
        ['team', '组队'],
        ['allies', '盟友'],
        ['sect', '流派攻略'],
        ['dex', '攻略'],
      ],
      section: 'allies',
    });
    expect(entries?.map((e) => e.key)).toEqual(['team', 'dex', 'sect', 'allies', 'insights', 'profile']);
    expect(entries?.find((e) => e.key === 'allies')?.active).toBe(true);
  });

  it('never marks the profile entry active (it routes, it is not a section)', () => {
    const entries = buildGuildTabEntries({ sectionLabels: FULL_LABELS, section: 'profile' });
    expect(entries?.find((e) => e.key === 'profile')?.active).toBe(false);
  });
});

describe('buildPersonalTabEntries', () => {
  it('same capsule method as guild: ordered sections, one active', () => {
    const entries = buildPersonalTabEntries({
      tab: 'reserved',
      labels: { home: 'Home', my: 'My', find: 'Find', reserved: 'Reserved', sect: 'Sect', dex: 'Dex' },
    });
    expect(entries.map((e) => e.key)).toEqual(['home', 'my', 'find', 'reserved', 'sect', 'dex']);
    expect(entries.filter((e) => e.active).map((e) => e.key)).toEqual(['reserved']);
  });
  it('drops entries whose server label is missing', () => {
    const entries = buildPersonalTabEntries({ tab: 'home', labels: { home: 'Home', sect: null } });
    expect(entries.map((e) => e.key)).toEqual(['home']);
  });
});
