// Frontend mirror of the account UI theme preference (chrome variant).
// The truth lives on the server: users.theme_pref (account-level,
// 'classic' | 'glass', NULL = classic), delivered via GraphQL
// viewer.myThemePref / settingsPage.themePref and written through
// updateMyTheme (lib/useThemeSave.ts). Unlike the locale preference
// there is no "automatic" state: the effective theme is always one of
// the two values, and 'classic' is the default for anonymous viewers
// and members without a stored choice alike.
//
// The Astryx shell maps the preference onto its own appearance
// (glass -> dark, classic -> light, lib/appearance.ts); html[data-theme]
// is Astryx's light/dark attribute, never the classic/glass marker the
// legacy Relay surfaces used. The localStorage mirror exists only to
// avoid a first-frame flash: the inline script in index.html seeds the
// appearance from it before first paint, and the shell then reconciles
// the mirror against the server value, which always wins.
export type ThemePref = 'classic' | 'glass';

const PREF_KEY = 'yy_theme_pref';

// Any value that is not exactly 'glass' resolves to 'classic': stored
// values can be dirty (older builds, manual edits) and the shipped
// default must win over an unknown string, never the other way round.
export function resolveThemePref(value: unknown): ThemePref {
  return value === 'glass' ? 'glass' : 'classic';
}

export function isThemePref(value: unknown): value is ThemePref {
  return value === 'classic' || value === 'glass';
}

// Minimal storage seam so the mirror logic can be unit-tested in plain
// Node without a DOM; production callers omit it and get
// window.localStorage.
export interface ThemeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): ThemeStorage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch { return null; }
}

export function readThemeMirror(storage: ThemeStorage | null = defaultStorage()): ThemePref | null {
  try {
    const v = storage?.getItem(PREF_KEY) ?? null;
    return isThemePref(v) ? v : null;
  } catch { return null; }
}

export function writeThemeMirror(theme: ThemePref, storage: ThemeStorage | null = defaultStorage()) {
  try {
    storage?.setItem(PREF_KEY, theme);
  } catch { /* if the write fails (e.g. private mode), ignore it — the server is still the truth */ }
}
