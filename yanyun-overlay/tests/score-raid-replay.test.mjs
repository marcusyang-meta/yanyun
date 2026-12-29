import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {scoreReplay} from '../scripts/score-raid-replay.mjs';
function sample(){
 const m=Buffer.from(JSON.stringify({mode:'timed',width:1280,height:720,frames:Array.from({length:20},(_,i)=>({offset_ms:i*250,display_ms:250,file:'frame'+i+'.bgra'}))}));
 const ids=Array.from({length:20},(_,i)=>i);
 const quiet={boss:'Wayfarer',guide_rows:3,guide_text:['a','b','c'],visible_action:null,warning_action:null,prediction_action:null};
 const fire={...quiet,visible_action:'碰伞',warning_action:'碰伞'};
 const t={source_kind:'public_real_video',reviewed_full_fight:true,manifest_sha256:createHash('sha256').update(m).digest('hex'),source_duration_ms:5000,max_latency_ms:1000,predictions:[],
  guides:[{id:'g',boss:'Wayfarer',start_ms:0,end_ms:4800,min_rows:3}],
  mechanics:[{id:'a',boss:'Wayfarer',action:'碰伞',start_ms:1000,end_ms:1600,clear_by_ms:1800},{id:'b',boss:'Wayfarer',action:'碰伞',start_ms:3000,end_ms:3600,clear_by_ms:4100}]};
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

test('rejects a warning that never clears despite 100% observed onset recall',()=>{
 const {m,r,t,fire}=sample();r.hud_trace=[r.hud_trace[0],{at_ms:1200,state:fire}];
 t.mechanics=[t.mechanics[0]];
 const out=scoreReplay(m,r,t);assert.equal(out.recall,1);assert.equal(out.pass,false);
 assert.deepEqual(out.overdue_alerts,[{id:'a',cleared_ms:null,clear_by_ms:1800}]);
});
test('rejects a guide that disappears between first paint and acquisition deadline',()=>{
 const {m,r,t,quiet}=sample();r.hud_trace.splice(1,0,{at_ms:400,state:{...quiet,guide_rows:0,guide_text:null}},{at_ms:900,state:quiet});
 const out=scoreReplay(m,r,t);assert.equal(out.recall,1);assert.equal(out.pass,false);assert.deepEqual(out.guide_failures,['g']);
});
test('allows warning clears exactly at the independent deadline, rejects late clears',()=>{
 const {m,r,t}=sample();r.hud_trace[2].at_ms=1800;assert.equal(scoreReplay(m,r,t).pass,true);
 r.hud_trace[2].at_ms=1801;const out=scoreReplay(m,r,t);assert.equal(out.pass,false);assert.equal(out.overdue_alerts.length,1);
});
test('prediction lane requires independent annotation and does not inflate visible recall',()=>{
 const {m,r,t,quiet}=sample();r.hud_trace.splice(1,0,{at_ms:500,state:{...quiet,prediction_action:'预计碰伞'}},{at_ms:800,state:quiet});
 let out=scoreReplay(m,r,t);assert.equal(out.recall,1);assert.equal(out.pass,false);assert.equal(out.predictions.false_alerts.length,1);
 t.predictions=[{id:'p1',boss:'Wayfarer',action:'预计碰伞',start_ms:400,end_ms:600,clear_by_ms:800}];
 out=scoreReplay(m,r,t);assert.equal(out.pass,true);assert.equal(out.predictions.hits.length,1);
 r.hud_trace[2].at_ms=801;out=scoreReplay(m,r,t);assert.equal(out.pass,false);assert.equal(out.predictions.overdue_alerts.length,1);
});
test('old traces and missing independent clear or prediction annotations cannot pass',()=>{
 const {m,r,t}=sample();const old={...r,hud_trace:r.hud_trace.map(x=>({...x,state:Object.fromEntries(Object.entries(x.state).filter(([k])=>k!=='prediction_action'))}))};
 assert.throws(()=>scoreReplay(m,old,t),/预测预警绘制记录/);
 assert.throws(()=>scoreReplay(m,r,{...t,predictions:undefined}),/预测预警/);
 assert.throws(()=>scoreReplay(m,r,{...t,mechanics:t.mechanics.map(x=>({...x,clear_by_ms:undefined}))}),/清除期限/);
});

test('does not silently drop a painted warning without a boss',()=>{
 const {m,r,t,quiet}=sample();r.hud_trace.splice(1,0,{at_ms:500,state:{...quiet,boss:null,prediction_action:'未知预警'}});
 assert.throws(()=>scoreReplay(m,r,t),/无归属/);
});
