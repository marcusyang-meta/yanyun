import { describe, expect, it, vi } from 'vitest';
import {
  readThemeMirror,
  resolveThemePref,
  writeThemeMirror,
  type ThemeStorage,
} from './theme';

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  const storage: ThemeStorage = {
    getItem: vi.fn((key: string) => map.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { map.set(key, value); }),
    removeItem: vi.fn((key: string) => { map.delete(key); }),
  };
  return { storage, map };
}

describe('resolveThemePref', () => {
  it('keeps glass, resolves everything else to classic', () => {
    expect(resolveThemePref('glass')).toBe('glass');
    expect(resolveThemePref('classic')).toBe('classic');
    expect(resolveThemePref(null)).toBe('classic');
    expect(resolveThemePref(undefined)).toBe('classic');
    expect(resolveThemePref('')).toBe('classic');
    expect(resolveThemePref('GLASS')).toBe('classic');
    expect(resolveThemePref('neon')).toBe('classic');
    expect(resolveThemePref(42)).toBe('classic');
  });
});

describe('theme mirror', () => {
  it('reads back a stored valid theme', () => {
    const { storage } = fakeStorage({ yy_theme_pref: 'glass' });
    expect(readThemeMirror(storage)).toBe('glass');
    const classic = fakeStorage({ yy_theme_pref: 'classic' });
    expect(readThemeMirror(classic.storage)).toBe('classic');
  });

  it('treats a missing or dirty mirror value as no mirror', () => {
    expect(readThemeMirror(fakeStorage().storage)).toBeNull();
    expect(readThemeMirror(fakeStorage({ yy_theme_pref: 'neon' }).storage)).toBeNull();
  });

  it('survives a throwing storage (private mode) as no mirror', () => {
    const throwing: ThemeStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    expect(readThemeMirror(throwing)).toBeNull();
    expect(() => writeThemeMirror('glass', throwing)).not.toThrow();
  });

  it('writes the theme under the mirror key', () => {
    const { storage, map } = fakeStorage();
    writeThemeMirror('glass', storage);
    expect(map.get('yy_theme_pref')).toBe('glass');
    writeThemeMirror('classic', storage);
    expect(map.get('yy_theme_pref')).toBe('classic');
  });
});

