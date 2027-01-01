import { describe, expect, it } from 'vitest';
import {
  appearanceForThemePref,
  blurIntensityFor,
  chromeFor,
  effectiveThemeVariant,
  isAppearance,
  isGlassChrome,
  palettes,
  resolveMode,
  resolveThemeVariant,
  type ChromeTokens,
} from './theme';

// The modern theme pipeline: appearance (light/dark/system, local)
// seeded from the account chrome preference (classic/glass) until
// the member picks locally — the web rule — plus the chrome
// material tokens per mode and the Reduce Transparency fallback.

describe('resolveThemeVariant', () => {
  it('accepts glass, everything else resolves to classic', () => {
    expect(resolveThemeVariant('glass')).toBe('glass');
    expect(resolveThemeVariant('classic')).toBe('classic');
    expect(resolveThemeVariant(null)).toBe('classic');
    expect(resolveThemeVariant(undefined)).toBe('classic');
    expect(resolveThemeVariant('GLASS')).toBe('classic');
    expect(resolveThemeVariant('dirty-stored-value')).toBe('classic');
    expect(resolveThemeVariant(42)).toBe('classic');
  });
});

describe('appearance seeding and mode resolution', () => {
  it('seeds dark from glass and light from classic/anonymous (web rule)', () => {
    expect(appearanceForThemePref('glass')).toBe('dark');
    expect(appearanceForThemePref('classic')).toBe('light');
    expect(appearanceForThemePref(null)).toBe('light');
    expect(appearanceForThemePref('bogus')).toBe('light');
  });

  it('recognizes only the three appearances', () => {
    expect(isAppearance('light')).toBe(true);
    expect(isAppearance('dark')).toBe(true);
    expect(isAppearance('system')).toBe(true);
    expect(isAppearance('classic')).toBe(false);
    expect(isAppearance(null)).toBe(false);
  });

  it('a stored local choice wins over the seed; system follows the scheme', () => {
    expect(resolveMode(null, 'dark', 'classic')).toBe('light');
    expect(resolveMode(null, 'light', 'glass')).toBe('dark');
    expect(resolveMode('dark', 'light', 'classic')).toBe('dark');
    expect(resolveMode('light', 'dark', 'glass')).toBe('light');
    expect(resolveMode('system', 'dark', 'classic')).toBe('dark');
    expect(resolveMode('system', 'light', 'glass')).toBe('light');
    expect(resolveMode('system', null, 'glass')).toBe('light');
  });
});

describe('modern palettes', () => {
  it('carries the web modern tokens in both modes', () => {
    expect(palettes.light.accent).toBe('#4a42d4');
    expect(palettes.dark.accent).toBe('#585be6');
    expect(palettes.light.bg).toBe('#e9e6df');
    expect(palettes.dark.bg).toBe('#0b0b0f');
    expect(palettes.light.card).toBe('#f7f4ec');
    expect(palettes.dark.card).toBe('#1a1a21');
    expect(palettes.light.text).toBe('#2b2820');
    expect(palettes.dark.text).toBe('#f4f4f6');
  });
});

describe('chromeFor', () => {
  it('classic is opaque modern surface in both modes, no blur', () => {
    for (const mode of ['light', 'dark'] as const) {
      const chrome = chromeFor('classic', mode);
      expect(chrome.blur).toBe(0);
      expect(chrome.sheetFill).toBe(palettes[mode].popover);
      expect(isGlassChrome(chrome)).toBe(false);
    }
  });

  it('glass is translucent with blur and the large radius', () => {
    const chrome = chromeFor('glass', 'dark');
    expect(chrome.blur).toBe(20);
    expect(chrome.radius).toBe(22);
    expect(isGlassChrome(chrome)).toBe(true);
  });

  it('falls back to opaque classic chrome under Reduce Transparency', () => {
    expect(effectiveThemeVariant('glass', true)).toBe('classic');
    const chrome = chromeFor('glass', 'light', true);
    expect(chrome).toEqual(chromeFor('classic', 'light'));
    expect(chrome.blur).toBe(0);
  });
});

describe('blurIntensityFor', () => {
  it('maps the 20px glass radius onto the 1..100 scale, caps at 100', () => {
    expect(blurIntensityFor(chromeFor('classic', 'dark'))).toBe(0);
    expect(blurIntensityFor(chromeFor('glass', 'dark'))).toBe(60);
    const oversized = { ...chromeFor('glass', 'dark'), blur: 80 } as ChromeTokens;
    expect(blurIntensityFor(oversized)).toBe(100);
  });
});
