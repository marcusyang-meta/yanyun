import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {scoreReplay} from '../scripts/score-raid-replay.mjs';
function sample(){
 const m=Buffer.from(JSON.stringify({mode:'timed',width:1280,height:720,frames:Array.from({length:20},(_,i)=>({offset_ms:i*250,display_ms:250,file:'frame'+i+'.bgra'}))}));
 const ids=Array.from({length:20},(_,i)=>i);
 const quiet={boss:'Wayfarer',guide_rows:3,guide_text:['a','b','c'],visible_action:null,warning_action:null};
 const fire={...quiet,visible_action:'碰伞',warning_action:'碰伞'};
 const t={source_kind:'public_real_video',reviewed_full_fight:true,manifest_sha256:createHash('sha256').update(m).digest('hex'),source_duration_ms:5000,max_latency_ms:1000,
  guides:[{id:'g',boss:'Wayfarer',start_ms:0,end_ms:4800,min_rows:3}],
  mechanics:[{id:'a',boss:'Wayfarer',action:'碰伞',start_ms:1000,end_ms:1600},{id:'b',boss:'Wayfarer',action:'碰伞',start_ms:3000,end_ms:3600}]};
 const r={mode:'Timed',width:1280,height:720,source_duration_ms:5000,scheduled_frames:20,submitted_frame_indices:ids,painted_frame_indices:ids,gdi_paint_error:false,unexpected_focus_losses:0,hud_trace_truncated:false,capture_samples_started_while_picture_painted:9,
 hud_trace:[{at_ms:300,state:quiet},{at_ms:1200,state:fire},{at_ms:1750,state:quiet},{at_ms:3200,state:fire},{at_ms:4000,state:quiet},{at_ms:4800,state:{...quiet,guide_rows:0,guide_text:null}}]};
 return {m,r,t,quiet,fire};
}
test('one-to-one matching: repeated identical mechanics; simultaneous action and warning count once',()=>{const {m,r,t}=sample();const out=scoreReplay(m,r,t);assert.equal(out.pass,true);assert.equal(out.recall,1);assert.equal(out.hits.length,2);});
test('fails missing, early, duplicate and wrong-boss guide instead of inflating recall',()=>{
 const {m,r,t,quiet,fire}=sample();r.hud_trace.splice(2,0,{at_ms:1300,state:quiet},{at_ms:1400,state:fire});
 r.hud_trace[5]={at_ms:3200,state:{...quiet,boss:'Peng'}};
 const out=scoreReplay(m,r,t);assert.equal(out.pass,false);assert.equal(out.missed.length,1);assert.equal(out.false_alerts.length,1);assert.equal(out.guide_failures.length,1);assert.ok(out.wrong_guides.length);
});
test('cannot declare 100% when no event annotations or when replay is synthetic, sparse, incomplete or mismatched',()=>{
 const {m,r,t}=sample();assert.throws(()=>scoreReplay(m,r,{...t,mechanics:[]}),/标注/);
 assert.throws(()=>scoreReplay(m,{...r,mode:'StillProbe'},t),/真实录像/);
 assert.throws(()=>scoreReplay(m,{...r,painted_frame_indices:[0]},t),/不完整/);
 assert.throws(()=>scoreReplay(m,r,{...t,manifest_sha256:'x'}),/来源不一致/);
 const sparse=Buffer.from(JSON.stringify({mode:'timed',width:1280,height:720,frames:[{offset_ms:0,display_ms:5000}]}));assert.throws(()=>scoreReplay(sparse,{...r,scheduled_frames:1,submitted_frame_indices:[0],painted_frame_indices:[0]},{...t,manifest_sha256:createHash('sha256').update(sparse).digest('hex')}),/过度抽帧/);
});

test('rejects the final carried guide beyond its annotated interval',()=>{
 const {m,r,t}=sample();
 r.hud_trace.pop();
 const out=scoreReplay(m,r,t);
 assert.equal(out.pass,false);
 assert.equal(out.recall,1);
 assert.deepEqual(out.wrong_guides,[{at_ms:4800,end_ms:5000,boss:'Wayfarer'}]);
});
test('detects a guide held across a gap between same-boss windows',()=>{
 const {m,r,t}=sample();t.guides=[
  {...t.guides[0],id:'a-guide',end_ms:2000},
  {...t.guides[0],id:'b-guide',start_ms:2500},
 ];
 const out=scoreReplay(m,r,t);
 assert.equal(out.pass,false);
 assert.deepEqual(out.wrong_guides,[{at_ms:2000,end_ms:2500,boss:'Wayfarer'}]);
});
test('allows a continuous guide across touching or overlapping same-boss windows',()=>{
 const {m,r,t}=sample();
 t.guides=[{...t.guides[0],id:'a-guide',end_ms:2500},{...t.guides[0],id:'b-guide',start_ms:2400}];
 assert.equal(scoreReplay(m,r,t).pass,true);
 t.guides[1].start_ms=2500;
 assert.equal(scoreReplay(m,r,t).pass,true);
});
