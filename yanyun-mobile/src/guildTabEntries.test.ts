import { describe, expect, it } from 'vitest';
import { buildGuildTabEntries, buildPersonalTabEntries } from './guildTabEntries';

const FULL_LABELS = [
  ['team', '组队'],
  ['reserved', '预约 / 固定车队'],
  ['allies', '盟友'],
  ['insights', '洞察'],
] as const;

describe('buildGuildTabEntries', () => {
  it('returns null without shell labels (no composed section set, no capsule)', () => {
    expect(buildGuildTabEntries({ sectionLabels: null, section: 'team' })).toBeNull();
  });

  it('mirrors the web sidebar names and order, no profile', () => {
    const entries = buildGuildTabEntries({ sectionLabels: FULL_LABELS, section: 'team' });
    expect(entries?.map((e) => e.key)).toEqual(['team', 'reserved', 'allies', 'insights']);
    expect(entries?.map((e) => e.label)).toEqual(['组队', '预约 / 固定车队', '盟友', '洞察']);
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
        ['reserved', '预约 / 固定车队'],
        ['allies', '盟友'],
      ],
      section: 'allies',
    });
    expect(entries?.map((e) => e.key)).toEqual(['team', 'reserved', 'allies', 'insights']);
    expect(entries?.find((e) => e.key === 'allies')?.active).toBe(true);
  });

});

describe('buildPersonalTabEntries', () => {
  it('same capsule method as guild: ordered sections, one active', () => {
    const entries = buildPersonalTabEntries({
      tab: 'logs',
      labels: { my: 'My', find: 'Find', logs: 'Logs', sect: 'Sect', dex: 'Dex', profile: 'Profile' },
    });
    expect(entries.map((e) => e.key)).toEqual(['my', 'find', 'logs', 'sect', 'dex', 'profile']);
    expect(entries.filter((e) => e.active).map((e) => e.key)).toEqual(['logs']);
  });
  it('drops entries whose server label is missing', () => {
    const entries = buildPersonalTabEntries({ tab: 'my', labels: { my: 'My', sect: null } });
    expect(entries.map((e) => e.key)).toEqual(['my']);
  });
});
