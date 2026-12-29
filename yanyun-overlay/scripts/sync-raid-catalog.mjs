// The native runtime is the source of truth. Export its explicitly declared
// rules for the offline guide; fail closed if declarations change shape.
// No game access, network or dynamic evaluation occurs.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const native=read('src-tauri/companion/src/assistant.rs');
const triggers=read('src-tauri/companion/src/raid_triggers.rs');
const literal='"(?:[^"\\\\]|\\\\.)*"';
const macro=new RegExp('rule!\\(\\s*('+literal+')\\s*,\\s*('+literal+')\\s*,\\s*('+literal+')\\s*,\\s*('+literal+')\\s*\\),','g');
const exception=new RegExp('Rule\\s*\\{\\s*boss:\\s*('+literal+'),\\s*cue:\\s*('+literal+'),\\s*action:\\s*('+literal+'),\\s*voice:\\s*('+literal+'),\\s*learns:\\s*(true|false),\\s*\\},','g');
const raw=native.split('const RULES: &[Rule] = &[')[1]?.split('];')[0];
if(!raw)throw Error('Native rules not found');
const rules=[];
const parse=(match,learns)=>{const [boss,cue,action,voice]=match.slice(1,5).map(JSON.parse);rules.push({boss,cue,action,voice,learns});return ''};
const rest=raw.replace(macro,(...m)=>parse(m,true)).replace(exception,(...m)=>parse(m,m[5]==='true')).replace(/\/\/[^\n]*/g,'').trim();
if(rest||!rules.length)throw Error('Unparsed native rule declarations: '+rest);
const packs={};
const groups=native.split('pub fn group_pack')[1]?.split('fn get_rule')[0];
for(const m of groups.matchAll(/((?:"[^"]+"(?:\s*\|\s*)?)+)\s*=>\s*Some\((".*?")\)/g)){
 for(const b of m[1].matchAll(/"([^"]+)"/g))packs[b[1]]=JSON.parse(m[2]);
}
if(Object.keys(packs).length!==new Set(rules.filter(r=>r.boss!=='*').map(r=>r.boss)).size||rules.some(r=>r.boss!=='*'&&!packs[r.boss]))throw Error('Native packs/rules mismatch');
const phases={};
for(const m of triggers.split('pub fn phase_marker')[1].split('pub fn phase_window')[0].matchAll(/\("([^"]+)",\s*"([^"]+)"\)\s*=>\s*"([^"]+)"/g)){
 const [,boss,cue,phase]=m; if(!rules.some(r=>r.boss===boss&&r.cue===cue))throw Error('Unknown phase cue'); (phases[boss]??={})[cue]=phase;
}
const windows={};
for(const m of triggers.split('pub fn phase_window')[1].split('pub fn health')[0].matchAll(/\("([^"]+)",\s*"([^"]+)"\)\s*=>\s*Some\(\("([^"]+)",\s*([\d_]+)\)\)/g)){
 const [,boss,cue,label,ms]=m;if(!rules.some(r=>r.boss===boss&&r.cue===cue))throw Error('Unknown window cue');(windows[boss]??={})[cue]={label,ms:Number(ms.replaceAll('_',''))};
}
const result={packs,rules,phases,windows};
const out=new URL('src/raid-catalog.generated.json',root);
const serialized=JSON.stringify(result,null,2)+'\n';
if(process.argv.includes('--check')){
 if(readFileSync(out,'utf8').replace(/\r\n/g,'\n')!==serialized)throw Error('Native DBM guide catalog drift; run npm run sync:raids');
}else writeFileSync(out,serialized);
console.log('Guide catalog:',Object.keys(packs).length,'bosses,',rules.length,'mechanics');
