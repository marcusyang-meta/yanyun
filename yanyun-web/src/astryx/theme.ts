import {defineTheme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryxThemes';
import {modernThemeDefinition} from '../../../packages/theme/src/modern-theme';

// Web and desktop share the same modern brand definition. The underlying
// Astryx neutral base, geometry and density remain unchanged.
export const appTheme = defineTheme({
  ...modernThemeDefinition,
  extends: themes[defaultThemeSlug] as never,
} as Parameters<typeof defineTheme>[0]);
