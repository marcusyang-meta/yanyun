// Mobile visual theme — the modern register shared with web
// (UI unify 2026-12-29, option B). Tokens come from
// @yanyun/theme's modern definition (the same mode pairs the web
// Astryx theme consumes); the ink-gold palette, serif/calligraphy
// fonts and seal marks are retired. Text renders in the system
// sans (no fontFamily anywhere — PingFang / Roboto by platform).
//
// Appearance is light / dark / system, stored on-device, seeded
// from the account theme preference until the member picks
// locally (glass -> dark, classic -> light) — the exact web rule
// (yanyun-web/src/lib/appearance.ts). The account preference
// itself (classic / glass chrome) is unchanged and still syncs
// through Viewer.myThemePref; it now only chooses the control-
// layer chrome material, in whichever mode is showing.
import {
  modernAvatarTones, modernChrome, modernPalette,
  type ModernChrome, type ModernMode, type ModernPalette,
} from '@yanyun/theme';

export type Palette = ModernPalette;
export type Mode = ModernMode;
export type Appearance = 'light' | 'dark' | 'system';

export const palettes: Record<Mode, Palette> = {
  light: modernPalette('light'),
  dark: modernPalette('dark'),
};

export function isAppearance(value: unknown): value is Appearance {
  return value === 'light' || value === 'dark' || value === 'system';
}

/** Seed appearance from the account theme preference (web rule). */
export function appearanceForThemePref(themePref: unknown): Appearance {
  return resolveThemeVariant(themePref) === 'glass' ? 'dark' : 'light';
}

/** Resolve the showing mode from appearance + system scheme + seed. */
export function resolveMode(
  appearance: Appearance | null,
  systemScheme: string | null | undefined,
  themePref: unknown,
): Mode {
  const effective = appearance ?? appearanceForThemePref(themePref);
  if (effective === 'system') return systemScheme === 'dark' ? 'dark' : 'light';
  return effective;
}

// User-selectable chrome material (account preference, synced):
// classic is the opaque default, glass the translucent blurred
// control layer. Content surfaces read the palette in both.
export type ThemeVariant = 'classic' | 'glass';
export type ChromeTokens = ModernChrome;

export function resolveThemeVariant(value: unknown): ThemeVariant {
  return value === 'glass' ? 'glass' : 'classic';
}

// Reduce Transparency (system accessibility setting): glass chrome
// falls back to the opaque classic chrome.
export function effectiveThemeVariant(variant: ThemeVariant, reduceTransparency: boolean): ThemeVariant {
  return reduceTransparency ? 'classic' : variant;
}

export function chromeFor(
  variant: ThemeVariant,
  mode: Mode,
  reduceTransparency = false,
): ChromeTokens {
  return modernChrome(mode, effectiveThemeVariant(variant, reduceTransparency));
}

// The chrome blur is a CSS-style blur radius (glass: 20); expo-blur's
// intensity is a 1..100 scale, so the radius maps linearly (x3, capped)
// onto it: glass 20 -> 60. Classic carries blur 0 -> no BlurView at all.
export function blurIntensityFor(chrome: ChromeTokens): number {
  if (!chrome.blur) return 0;
  return Math.min(100, Math.max(1, chrome.blur * 3));
}

export function isGlassChrome(chrome: ChromeTokens): boolean {
  return blurIntensityFor(chrome) > 0;
}

export { modernAvatarTones };

// Canonical sect names used by the mobile grouping and signup pickers.
// Note: this is domain vocabulary, not a design token, so it stays out of @yanyun/theme; extraction candidate: see repo-root README (packages/domain).
export const SECTS = [
  '鸣金·虹', '鸣金·影', '鸣金·霆', '牵丝·玉', '牵丝·霖', '牵丝·翊',
  '裂石·威', '裂石·钧', '破竹·樽', '破竹·鸢', '破竹·尘', '破竹·风',
];
export const HEALER_SECT = '牵丝·霖';
