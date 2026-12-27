import {defineTheme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryxThemes';

// Modern product theme (2026-12-26 ruling: ink-gold retired).
// Extends Astryx neutral; overrides only the palette so every component
// keeps spec geometry/density. Surface layering per the site design
// draft (2026-12-27): body < surface < card < popover, adjacent
// layers separated by lightness, not borders — light cards read by
// shadow + hairline, dark cards by the lightness step alone. Accent
// is scarce: primary actions, selected states, key numbers.
// Light mode is warm gray, never pure white (2026-12-27 ruling:
// too bright) — body is a warm mid-gray, cards sit one soft step
// above it in off-white, text is warm near-black so contrast stays
// readable without glare. Dark values unchanged.
export const appTheme = defineTheme({
  name: 'yanyun-modern',
  extends: themes[defaultThemeSlug] as never,
  typography: {
    body: {family: '"PingFang SC"', fallbacks: '"Microsoft YaHei", system-ui, sans-serif'},
    heading: {family: '"PingFang SC"', fallbacks: '"Microsoft YaHei", system-ui, sans-serif'},
  },
  tokens: {
    '--color-accent': ['#4a42d4', '#6366f1'],
    '--color-accent-muted': ['#e4e2f0', '#23233f'],
    '--color-on-accent': ['#ffffff', '#ffffff'],
    '--color-text-accent': ['#4038b8', '#a5b4fc'],
    '--color-icon-accent': ['#4a42d4', '#a5b4fc'],
    '--color-background-body': ['#e9e6df', '#0b0b0f'],
    '--color-background-surface': ['#f1eee7', '#131318'],
    '--color-background-card': ['#f7f4ec', '#1a1a21'],
    '--color-background-popover': ['#faf7f0', '#22222b'],
    '--color-background-muted': ['#ddd8cc', '#1e1e26'],
    '--color-background-inverted': ['#2b2820', '#f4f4f6'],
    // Colored token/chip fills inherited from neutral are bright
    // pastels; pull them down to the same warm, muted register.
    '--color-background-gray': ['#dcd7ca', '#303030'],
    '--color-background-blue': ['#bccde6', '#253c5a'],
    '--color-background-cyan': ['#a8d4de', '#274046'],
    '--color-background-green': ['#bfd8bd', '#2b422b'],
    '--color-background-orange': ['#eec9a8', '#503424'],
    '--color-background-pink': ['#eec3d2', '#572b3d'],
    '--color-background-purple': ['#e2cfee', '#4a2f51'],
    '--color-background-red': ['#eec2bb', '#5b2b28'],
    '--color-background-teal': ['#b3d8cd', '#28413c'],
    '--color-background-yellow': ['#ead9a4', '#453a1c'],
    '--color-text-primary': ['#2b2820', '#f4f4f6'],
    '--color-text-secondary': ['#686257', '#a1a1ad'],
    '--color-text-disabled': ['#99927f', '#6e6e7a'],
    '--color-icon-primary': ['#2b2820', '#f4f4f6'],
    '--color-icon-secondary': ['#686257', '#a1a1ad'],
    '--color-icon-disabled': ['#99927f', '#6e6e7a'],
    '--color-border': ['rgba(74,64,48,.10)', 'rgba(255,255,255,.08)'],
    '--color-border-emphasized': ['rgba(74,64,48,.18)', 'rgba(255,255,255,.16)'],
    '--color-border-control': ['rgba(74,64,48,.26)', 'rgba(255,255,255,.22)'],
    '--color-neutral': ['rgba(43,40,32,.07)', 'rgba(244,244,246,.08)'],
    '--color-overlay-hover': ['rgba(74,66,212,.05)', 'rgba(165,180,252,.08)'],
    '--color-overlay-pressed': ['rgba(74,66,212,.10)', 'rgba(165,180,252,.16)'],
  },
  components: {
    // Layered surfaces: page sections read as raised panels on the
    // body/surface ground in both modes, not flat same-color blocks.
    section: {
      base: {
        backgroundColor: 'var(--color-background-card)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-container, 12px)',
      },
    },
  },
});
