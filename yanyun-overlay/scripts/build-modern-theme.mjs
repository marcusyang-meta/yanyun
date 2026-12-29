import {defineTheme,generateThemeCSS} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {modernThemeDefinition} from '../../packages/theme/src/modern-theme.ts';
import {writeFileSync,readFileSync} from 'node:fs';
const theme=defineTheme({...modernThemeDefinition,extends:neutralTheme});
const {prose,component}=generateThemeCSS(theme);
const css='/* Generated from packages/theme/src/modern-theme.ts; do not edit. */\n@layer reset, astryx-base, astryx-theme;\n@layer reset {\n'+(prose||'')+'\n}\n@layer astryx-theme {\n'+(component||'')+'\n}\n';
const p=new URL('../src/modern-theme.generated.css',import.meta.url);
if(process.argv.includes('--check')){if(readFileSync(p,'utf8').replace(/\r\n/g,'\n')!==css)throw Error('Shared Astryx theme CSS drift: npm run sync:theme');}
else writeFileSync(p,css);
