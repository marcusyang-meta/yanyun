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
    '--color-accent': modes('#4a42d4', '#585be6'),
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
    '--color-overlay-pressed': modes('rgba(74,66,212,.10)', 'rgba(165,180,252,.13)'),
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

// React Native projection of the same modern tokens: semantic
// palette per mode, derived from the mode pairs above so web and
// mobile can never drift apart. Mobile consumes this; the CSS
// variable names stay the web/desktop surface.
export type ModernMode = 'light' | 'dark';

const token = (name: keyof typeof modernThemeDefinition.tokens, mode: ModernMode): string =>
  modernThemeDefinition.tokens[name][mode === 'light' ? 0 : 1];

export interface ModernPalette {
  bg: string;
  surface: string;
  card: string;
  popover: string;
  mutedBg: string;
  neutral: string;
  text: string;
  textSecondary: string;
  textDisabled: string;
  accent: string;
  accentMuted: string;
  onAccent: string;
  accentText: string;
  border: string;
  borderEmphasized: string;
  borderControl: string;
  danger: string;
  success: string;
  overlayPressed: string;
  inputBg: string;
  scrim: string;
}

export function modernPalette(mode: ModernMode): ModernPalette {
  return {
    bg: token('--color-background-body', mode),
    surface: token('--color-background-surface', mode),
    card: token('--color-background-card', mode),
    popover: token('--color-background-popover', mode),
    mutedBg: token('--color-background-muted', mode),
    neutral: token('--color-neutral', mode),
    text: token('--color-text-primary', mode),
    textSecondary: token('--color-text-secondary', mode),
    textDisabled: token('--color-text-disabled', mode),
    accent: token('--color-accent', mode),
    accentMuted: token('--color-accent-muted', mode),
    onAccent: token('--color-on-accent', mode),
    accentText: token('--color-text-accent', mode),
    border: token('--color-border', mode),
    borderEmphasized: token('--color-border-emphasized', mode),
    borderControl: token('--color-border-control', mode),
    // Status hues have no Astryx token pair; these match the web
    // status line / danger button register in both modes.
    danger: mode === 'light' ? '#b3261e' : '#f2b8b5',
    success: mode === 'light' ? '#1e7d32' : '#8fd694',
    overlayPressed: token('--color-overlay-pressed', mode),
    inputBg: token('--color-background-card', mode),
    scrim: mode === 'light' ? 'rgba(43,40,32,.45)' : 'rgba(0,0,0,.55)',
  };
}

// Control-layer chrome (bars / tab capsule / sheets) in the modern
// register, per mode. Classic is opaque; glass is translucent with
// blur (Reduce Transparency falls back to classic on the client).
export interface ModernChrome {
  barFill: string;
  tabsFill: string;
  sheetFill: string;
  border: string;
  sheetBorder: string;
  highlight: string;
  blur: number;
  radius: number;
}

export function modernChrome(mode: ModernMode, variant: 'classic' | 'glass'): ModernChrome {
  const p = modernPalette(mode);
  if (variant === 'classic') {
    return {
      barFill: p.surface,
      tabsFill: p.mutedBg,
      sheetFill: p.popover,
      border: p.border,
      sheetBorder: p.borderEmphasized,
      highlight: 'rgba(0,0,0,0)',
      blur: 0,
      radius: 12,
    };
  }
  return {
    barFill: mode === 'light' ? 'rgba(250,247,240,.55)' : 'rgba(34,34,43,.55)',
    tabsFill: mode === 'light' ? 'rgba(250,247,240,.45)' : 'rgba(34,34,43,.45)',
    sheetFill: mode === 'light' ? 'rgba(250,247,240,.68)' : 'rgba(34,34,43,.68)',
    border: p.borderEmphasized,
    sheetBorder: p.borderControl,
    highlight: mode === 'light' ? 'rgba(255,255,255,.65)' : 'rgba(255,255,255,.18)',
    blur: 20,
    radius: 22,
  };
}

// Deterministic per-person avatar tones — the same six pairs the
// web card avatar stack uses (app.css .avatar-tone-*), so a member
// keeps their color across clients.
export const modernAvatarTones: Record<ModernMode, readonly { bg: string; fg: string }[]> = {
  light: [
    { bg: '#d3d8ee', fg: '#4338ca' },
    { bg: '#c2e2d8', fg: '#0f766e' },
    { bg: '#eccfd2', fg: '#be123c' },
    { bg: '#eee0b8', fg: '#b45309' },
    { bg: '#ddd3ee', fg: '#6d28d9' },
    { bg: '#c0dde2', fg: '#0e7490' },
  ],
  dark: [
    { bg: 'rgba(99,102,241,.50)', fg: '#c7d2fe' },
    { bg: 'rgba(20,184,166,.48)', fg: '#99f6e4' },
    { bg: 'rgba(244,63,94,.48)', fg: '#fecdd3' },
    { bg: 'rgba(245,158,11,.48)', fg: '#fde68a' },
    { bg: 'rgba(139,92,246,.50)', fg: '#ddd6fe' },
    { bg: 'rgba(6,182,212,.48)', fg: '#a5f3fc' },
  ],
};

export function avatarToneIndex(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0x5bd1e995) >>> 0;
  hash ^= hash >>> 15;
  return (hash >>> 0) % modernAvatarTones.light.length;
}
