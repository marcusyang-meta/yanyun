import {defineTheme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryxThemes';

// Modern product theme (2026-12-26 ruling: ink-gold retired).
// Extends Astryx neutral; overrides only the palette so every component
// keeps spec geometry/density. Real accent (indigo), layered surfaces:
// body < surface < card < popover in both modes, blue-tinted neutrals
// instead of flat charcoal, sans headings (no serif, no game-feel).
export const appTheme = defineTheme({
  name: 'yanyun-modern',
  extends: themes[defaultThemeSlug] as never,
  typography: {
    body: {family: '"PingFang SC"', fallbacks: '"Microsoft YaHei", system-ui, sans-serif'},
    heading: {family: '"PingFang SC"', fallbacks: '"Microsoft YaHei", system-ui, sans-serif'},
  },
  tokens: {
    '--color-accent': ['#4f46e5', '#6366f1'],
    '--color-accent-muted': ['#e0e7ff', 'rgba(99,102,241,.28)'],
    '--color-on-accent': ['#ffffff', '#ffffff'],
    '--color-text-accent': ['#4338ca', '#a5b4fc'],
    '--color-icon-accent': ['#4f46e5', '#a5b4fc'],
    '--color-background-body': ['#f4f5f7', '#0e1015'],
    '--color-background-surface': ['#ffffff', '#161922'],
    '--color-background-card': ['#ffffff', '#1b1f2a'],
    '--color-background-popover': ['#ffffff', '#222736'],
    '--color-background-muted': ['#eceef2', '#1e232f'],
    '--color-background-inverted': ['#171a21', '#f4f5f7'],
    '--color-text-primary': ['#171a21', '#f2f4f8'],
    '--color-text-secondary': ['#5b6270', '#a7adbb'],
    '--color-text-disabled': ['#9aa1af', '#6b7280'],
    '--color-icon-primary': ['#171a21', '#f2f4f8'],
    '--color-icon-secondary': ['#5b6270', '#a7adbb'],
    '--color-icon-disabled': ['#9aa1af', '#6b7280'],
    '--color-border': ['#e2e5ec', '#2a2f3d'],
    '--color-border-emphasized': ['#c9cedb', '#3d4457'],
    '--color-border-control': ['#b6bccb', '#4a5268'],
    '--color-neutral': ['rgba(23,26,33,.06)', 'rgba(242,244,248,.08)'],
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
