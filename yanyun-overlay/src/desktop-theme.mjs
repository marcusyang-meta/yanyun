// Same exact definition as yanyun-web; CSS is generated statically so the
// desktop WebView maintains the existing restrictive script/style CSP.
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {modernThemeDefinition} from '../../packages/theme/src/modern-theme.ts';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';
import './modern-theme.generated.css';
export const desktopTheme={...defineTheme({...modernThemeDefinition,extends:neutralTheme}),__built:true};
export const appearanceKey='yanyun-appearance';
export const validAppearance=value=>['light','dark','system'].includes(value);
export function readAppearance(){try{const x=localStorage.getItem(appearanceKey);return validAppearance(x)?x:'light'}catch{return 'light'}}
export function writeAppearance(value){if(validAppearance(value)){try{localStorage.setItem(appearanceKey,value)}catch{}}}
