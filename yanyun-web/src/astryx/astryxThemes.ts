// Astryx theme registry (the v2 preview's generated astryx-themes.js,
// as TypeScript): the neutral base theme our modern theme extends.
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import '@astryxdesign/theme-neutral/theme.css';
import '@astryxdesign/theme-neutral/fonts.css';

export const themes = {
  neutral: neutralTheme,
};

export const defaultThemeSlug = 'neutral' as const;
