import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearSessionConfirmedTheme,
  confirmThemePref,
  getSessionConfirmedTheme,
  guardedServerThemePref,
  readThemeMirror,
  resolveThemePref,
  syncThemeFromServer,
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


describe('session-confirmed anchor (stale-snapshot guard)', () => {
  afterEach(() => {
    clearSessionConfirmedTheme();
  });

  it('without an anchor the server value rules, mirror included', () => {
    const { storage, map } = fakeStorage();
    expect(getSessionConfirmedTheme()).toBeNull();
    expect(guardedServerThemePref('glass')).toBe('glass');
    expect(guardedServerThemePref('classic')).toBe('classic');
    expect(guardedServerThemePref(null)).toBe('classic');
    expect(syncThemeFromServer('glass', storage)).toBe('glass');
    expect(map.get('yy_theme_pref')).toBe('glass');
    expect(syncThemeFromServer('classic', storage)).toBe('classic');
    expect(map.get('yy_theme_pref')).toBe('classic');
  });

  it('a stale pre-save snapshot cannot regress a confirmed glass save', () => {
    const { storage, map } = fakeStorage({ yy_theme_pref: 'glass' });
    confirmThemePref('glass');
    expect(getSessionConfirmedTheme()).toBe('glass');
    // The late AppViewerQuery / SettingsDialogQuery snapshot still
    // says classic: the anchor wins and the mirror holds glass.
    expect(guardedServerThemePref('classic')).toBe('glass');
    expect(syncThemeFromServer('classic', storage)).toBe('glass');
    expect(map.get('yy_theme_pref')).toBe('glass');
    // A snapshot agreeing with the anchor passes through as usual.
    expect(guardedServerThemePref('glass')).toBe('glass');
    expect(syncThemeFromServer('glass', storage)).toBe('glass');
  });

  it('a stale glass snapshot cannot regress a confirmed classic save', () => {
    const { storage, map } = fakeStorage({ yy_theme_pref: 'classic' });
    confirmThemePref('classic');
    expect(guardedServerThemePref('glass')).toBe('classic');
    expect(syncThemeFromServer('glass', storage)).toBe('classic');
    expect(map.get('yy_theme_pref')).toBe('classic');
  });

  it('the anchor moves with the most recent confirmed save', () => {
    confirmThemePref('glass');
    expect(guardedServerThemePref('classic')).toBe('glass');
    confirmThemePref('classic');
    expect(getSessionConfirmedTheme()).toBe('classic');
    expect(guardedServerThemePref('glass')).toBe('classic');
    expect(guardedServerThemePref('classic')).toBe('classic');
  });

  it('confirming a dirty value anchors the resolved classic default', () => {
    expect(confirmThemePref('neon')).toBe('classic');
    expect(guardedServerThemePref('glass')).toBe('classic');
  });

  it('clearing the anchor (fresh page load) lets the server rule again', () => {
    confirmThemePref('glass');
    clearSessionConfirmedTheme();
    expect(getSessionConfirmedTheme()).toBeNull();
    expect(guardedServerThemePref('classic')).toBe('classic');
  });
});
