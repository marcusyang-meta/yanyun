import {defineTheme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryxThemes';

// Modern product theme (2026-12-26 ruling: ink-gold retired).
// Extends Astryx neutral; overrides only the palette so every component
// keeps spec geometry/density. Surface layering per the site design
// draft (2026-12-27): body < surface < card < popover, adjacent
// layers separated by lightness, not borders — light cards read by
// shadow + hairline, dark cards by the lightness step alone. Accent
// is scarce: primary actions, selected states, key numbers.
export const appTheme = defineTheme({
  name: 'yanyun-modern',
  extends: themes[defaultThemeSlug] as never,
  typography: {
    body: {family: '"PingFang SC"', fallbacks: '"Microsoft YaHei", system-ui, sans-serif'},
    heading: {family: '"PingFang SC"', fallbacks: '"Microsoft YaHei", system-ui, sans-serif'},
  },
  tokens: {
    '--color-accent': ['#4f46e5', '#6366f1'],
    '--color-accent-muted': ['#eef0ff', '#23233f'],
    '--color-on-accent': ['#ffffff', '#ffffff'],
    '--color-text-accent': ['#4338ca', '#a5b4fc'],
    '--color-icon-accent': ['#4f46e5', '#a5b4fc'],
    '--color-background-body': ['#f7f7f8', '#0b0b0f'],
    '--color-background-surface': ['#ffffff', '#131318'],
    '--color-background-card': ['#ffffff', '#1a1a21'],
    '--color-background-popover': ['#ffffff', '#22222b'],
    '--color-background-muted': ['#f0f0f2', '#1e1e26'],
    '--color-background-inverted': ['#17171c', '#f4f4f6'],
    '--color-text-primary': ['#17171c', '#f4f4f6'],
    '--color-text-secondary': ['#5c5c66', '#a1a1ad'],
    '--color-text-disabled': ['#8e8e99', '#6e6e7a'],
    '--color-icon-primary': ['#17171c', '#f4f4f6'],
    '--color-icon-secondary': ['#5c5c66', '#a1a1ad'],
    '--color-icon-disabled': ['#8e8e99', '#6e6e7a'],
    '--color-border': ['rgba(0,0,0,.07)', 'rgba(255,255,255,.08)'],
    '--color-border-emphasized': ['rgba(0,0,0,.14)', 'rgba(255,255,255,.16)'],
    '--color-border-control': ['rgba(0,0,0,.18)', 'rgba(255,255,255,.22)'],
    '--color-neutral': ['rgba(23,23,28,.06)', 'rgba(244,244,246,.08)'],
    '--color-overlay-hover': ['rgba(79,70,229,.06)', 'rgba(165,180,252,.08)'],
    '--color-overlay-pressed': ['rgba(79,70,229,.12)', 'rgba(165,180,252,.16)'],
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
