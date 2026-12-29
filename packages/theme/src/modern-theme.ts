// Shared Yanyun modern Astryx theme. The web theme and desktop theme both consume this exact definition.
// Extracted from the existing web theme, not the retired ink-gold tokens.
const modes = (light: string, dark: string): [string, string] => [light, dark];
export const modernThemeDefinition = {
  name: 'yanyun-modern',
  typography: {
    body: {family: '"PingFang SC"', fallbacks: '"Microsoft YaHei", system-ui, sans-serif'},
    heading: {family: '"PingFang SC"', fallbacks: '"Microsoft YaHei", system-ui, sans-serif'},
  },
  tokens: {
    '--color-accent': modes('#4a42d4', '#6366f1'),
    '--color-accent-muted': modes('#e4e2f0', '#23233f'),
    '--color-on-accent': modes('#ffffff', '#ffffff'),
    '--color-text-accent': modes('#4038b8', '#a5b4fc'),
    '--color-icon-accent': modes('#4a42d4', '#a5b4fc'),
    '--color-background-body': modes('#e9e6df', '#0b0b0f'),
    '--color-background-surface': modes('#f1eee7', '#131318'),
    '--color-background-card': modes('#f7f4ec', '#1a1a21'),
    '--color-background-popover': modes('#faf7f0', '#22222b'),
    '--color-background-muted': modes('#ddd8cc', '#1e1e26'),
    '--color-background-inverted': modes('#2b2820', '#f4f4f6'),
    // Colored token/chip fills inherited from neutral are bright
    // pastels; pull them down to the same warm, muted register.
    '--color-background-gray': modes('#dcd7ca', '#303030'),
    '--color-background-blue': modes('#bccde6', '#253c5a'),
    '--color-background-cyan': modes('#a8d4de', '#274046'),
    '--color-background-green': modes('#bfd8bd', '#2b422b'),
    '--color-background-orange': modes('#eec9a8', '#503424'),
    '--color-background-pink': modes('#eec3d2', '#572b3d'),
    '--color-background-purple': modes('#e2cfee', '#4a2f51'),
    '--color-background-red': modes('#eec2bb', '#5b2b28'),
    '--color-background-teal': modes('#b3d8cd', '#28413c'),
    '--color-background-yellow': modes('#ead9a4', '#453a1c'),
    '--color-text-primary': modes('#2b2820', '#f4f4f6'),
    '--color-text-secondary': modes('#686257', '#a1a1ad'),
    '--color-text-disabled': modes('#99927f', '#6e6e7a'),
    '--color-icon-primary': modes('#2b2820', '#f4f4f6'),
    '--color-icon-secondary': modes('#686257', '#a1a1ad'),
    '--color-icon-disabled': modes('#99927f', '#6e6e7a'),
    '--color-border': modes('rgba(74,64,48,.10)', 'rgba(255,255,255,.08)'),
    '--color-border-emphasized': modes('rgba(74,64,48,.18)', 'rgba(255,255,255,.16)'),
    '--color-border-control': modes('rgba(74,64,48,.26)', 'rgba(255,255,255,.22)'),
    '--color-neutral': modes('rgba(43,40,32,.07)', 'rgba(244,244,246,.08)'),
    '--color-overlay-hover': modes('rgba(74,66,212,.05)', 'rgba(165,180,252,.08)'),
    '--color-overlay-pressed': modes('rgba(74,66,212,.10)', 'rgba(165,180,252,.16)'),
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
};
