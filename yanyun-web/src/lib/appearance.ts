// Local appearance (Astryx light / dark / system) versus the account
// theme preference (classic / glass, viewer.myThemePref, written by
// updateMyTheme). The two are deliberately separate in this chunk:
//
// - The toggle in the shell is local-only (localStorage), light by
//   default; it never calls updateMyTheme.
// - Until the member toggles locally, the account preference seeds the
//   appearance: glass maps to dark, classic (and anonymous) to light.
//   A stored local choice then wins over the seed on later loads.
// - The yy_theme_pref mirror (lib/theme.ts) still tracks the server
//   value so the settings chunk can reconcile; only the DOM attribute
//   is no longer ours to set — Astryx owns html[data-theme] as
//   light/dark, so the classic/glass marker must never be written
//   to it.
import { resolveThemePref, type ThemePref } from './theme';

export type Appearance = 'light' | 'dark' | 'system';

export const APPEARANCE_STORAGE_KEY = 'yanyun-appearance';

export function isAppearance(value: unknown): value is Appearance {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function readStoredAppearance(
  storage: Pick<Storage, 'getItem'> | null = defaultStorage(),
): Appearance | null {
  try {
    const value = storage?.getItem(APPEARANCE_STORAGE_KEY);
    return isAppearance(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeStoredAppearance(
  appearance: Appearance,
  storage: Pick<Storage, 'setItem'> | null = defaultStorage(),
): void {
  try {
    storage?.setItem(APPEARANCE_STORAGE_KEY, appearance);
  } catch { /* private mode: the choice just does not persist */ }
}

/** Seed appearance from the account theme preference. */
export function appearanceForThemePref(themePref: unknown): Appearance {
  return resolveThemePref(themePref) === 'glass' ? 'dark' : 'light';
}

export type { ThemePref };

function defaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}
