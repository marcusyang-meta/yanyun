import { describe, expect, it } from 'vitest';
import { guildRowDescription, modeTriggerLines, myNameInGuild } from './modeSwitch';

const alpha = { slug: 'alpha', name: 'Alpha Guild', memberCount: 3, viewerNick: 'AlphaNick' };
const beta = { slug: 'beta', name: 'Beta Guild', memberCount: 5, viewerNick: null };

describe('personal/guild mode switch', () => {
  it('personal mode names the mode and the global name', () => {
    expect(modeTriggerLines({
      mode: 'personal', personalModeLabel: '个人', guildModeLabel: '百业',
      globalName: '路怀', guild: alpha,
    })).toEqual({ primary: '个人', secondary: '路怀' });
  });

  it('guild mode names the guild and my nick in that server', () => {
    expect(modeTriggerLines({
      mode: 'guild', personalModeLabel: '个人', guildModeLabel: '百业',
      globalName: '路怀', guild: alpha,
    })).toEqual({ primary: 'Alpha Guild', secondary: '百业 · AlphaNick' });
  });

  it('guild without a server nick falls back to the global name', () => {
    expect(myNameInGuild(beta, '路怀')).toBe('路怀');
    expect(myNameInGuild({ viewerNick: '  ' }, '路怀')).toBe('路怀');
    expect(modeTriggerLines({
      mode: 'guild', personalModeLabel: '个人', guildModeLabel: '百业',
      globalName: '路怀', guild: beta,
    }).secondary).toBe('百业 · 路怀');
  });

  it('guild rows describe my per-server name only when it differs', () => {
    expect(guildRowDescription(alpha, '路怀')).toBe('AlphaNick');
    expect(guildRowDescription(beta, '路怀')).toBeNull();
    expect(guildRowDescription({ viewerNick: '路怀' }, '路怀')).toBeNull();
  });
});
