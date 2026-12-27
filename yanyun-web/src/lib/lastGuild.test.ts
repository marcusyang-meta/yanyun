import { describe, expect, it } from 'vitest';
import {
  LAST_GUILD_STORAGE_KEY,
  readLastGuildSlug,
  resolveLandingGuildSlug,
  writeLastGuildSlug,
} from './lastGuild';

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); },
    map,
  };
}

describe('last guild mirror', () => {
  it('round-trips the selected slug', () => {
    const storage = fakeStorage();
    expect(readLastGuildSlug(storage)).toBeNull();
    writeLastGuildSlug('alpha', storage);
    expect(storage.map.get(LAST_GUILD_STORAGE_KEY)).toBe('alpha');
    expect(readLastGuildSlug(storage)).toBe('alpha');
  });

  it('treats missing or empty storage as no hint', () => {
    expect(readLastGuildSlug(null)).toBeNull();
    expect(readLastGuildSlug(fakeStorage({ [LAST_GUILD_STORAGE_KEY]: '' }))).toBeNull();
    expect(() => writeLastGuildSlug('alpha', null)).not.toThrow();
  });
});

describe('resolveLandingGuildSlug', () => {
  const guilds = [{ slug: 'alpha' }, { slug: 'beta' }];

  it('prefers the last selected guild while still a member', () => {
    expect(resolveLandingGuildSlug(guilds, 'beta')).toBe('beta');
  });

  it('falls back to the first guild when the hint is stale or absent', () => {
    expect(resolveLandingGuildSlug(guilds, 'gamma')).toBe('alpha');
    expect(resolveLandingGuildSlug(guilds, null)).toBe('alpha');
  });

  it('returns null with no guilds so the onboarding hub renders', () => {
    expect(resolveLandingGuildSlug([], 'alpha')).toBeNull();
    expect(resolveLandingGuildSlug([], null)).toBeNull();
  });
});
