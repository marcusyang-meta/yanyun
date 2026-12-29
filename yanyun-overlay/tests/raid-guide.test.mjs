import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {guides} from '../src/raid-guide-content.mjs';
const catalog=JSON.parse(readFileSync(new URL('../src/raid-catalog.generated.json',import.meta.url),'utf8'));
test('every native boss has one offline guide, role advice and cited source',()=>{
 assert.deepEqual(Object.keys(guides).sort(),Object.keys(catalog.packs).sort());
 assert.equal(Object.keys(guides).length,15);
 for(const [boss,g] of Object.entries(guides)){
  assert.ok(g.summary&&g.prep&&g.wipe&&g.zh);
  assert.deepEqual(Object.keys(g.roles),['tank','heal','dps']);
  assert.ok(Object.values(g.roles).every(Boolean));
  assert.ok(g.sources.every(s=>new URL(s).protocol==='https:'));
  assert.ok(g.phases.length>=3);
  for(const p of g.phases) if(p.cue)assert.ok(catalog.rules.some(r=>r.boss===boss&&r.cue===p.cue),boss+' '+p.cue);
  for(const e of g.extra)assert.ok(!catalog.rules.some(r=>r.boss===boss&&r.cue===e.cue),boss+' '+e.cue);
 }
});
test('native rule catalog includes shared challenge cues, phase anchors and actual window only',()=>{
 assert.equal(catalog.rules.length,104);assert.equal(catalog.rules.filter(r=>r.boss==='*').length,4);
 assert.equal(catalog.rules.find(r=>r.cue==='Bloodbath').learns,false);
 assert.equal(catalog.phases.Wayfarer['Dragonspine Sunderer'],'盾阶段 · 第一轮挡枪');
 assert.deepEqual(catalog.windows.Wayfarer['Artifice Umbrella'],{label:'碰伞窗口',ms:20000});
 assert.equal(Object.keys(catalog.windows).length,1);
});

test('native source opener permits precisely the bundled reference URLs',()=>{
 const native=readFileSync(new URL('../src-tauri/src/main.rs',import.meta.url),'utf8').split('fn companion_open_guide_source')[1].split('if !allowed')[0];
 const allowed=[...native.matchAll(/"(https:\/\/[^"]+)"/g)].map(m=>m[1]).sort();
 assert.deepEqual(allowed,[...new Set(Object.values(guides).flatMap(g=>g.sources))].sort());
});
