// Test-only acceptance scorer. Never treats synthetic fixtures/stills as a
// public-video pass; timing comes from the annotated source and painted HUD,
// not a guessed boss rotation or expected gameplay timestamps.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const invalid=m=>{throw new Error(m)};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const stateAt=(trace,t)=>trace.findLast(x=>x.at_ms<=t)?.state??{};
const allIndices=(arr,n)=>Array.isArray(arr)&&arr.length===n&&arr.every((x,i)=>x===i);
// Each painted action is one episode until it disappears or changes.
// A final uncleared state is not evidence of a timely clear.
function partition(trace,key) {
 const episodes=[];let active=new Map();
 for(const entry of trace) {
  const now=new Map(key(entry.state).map(x=>[JSON.stringify(x),x]));
  for(const [id,episode] of active)if(!now.has(id)){episode.end_ms=entry.at_ms;active.delete(id);}
  for(const [id,v] of now)if(!active.has(id)){
   const episode={at_ms:entry.at_ms,end_ms:null,...v};episodes.push(episode);active.set(id,episode);
  }
 }
 return episodes;
}
function matchEpisodes(episodes,expected,maxDelay,prediction=false){
 const consumed=new Set(),hits=[],missed=[],overdue_alerts=[];
 for(const ex of [...expected].sort((a,b)=>a.start_ms-b.start_ms)){
  const latest=prediction?ex.end_ms:Math.min(ex.end_ms+maxDelay,ex.start_ms+maxDelay);
  const ix=episodes.findIndex((o,i)=>!consumed.has(i)&&o.boss===ex.boss&&o.action===ex.action&&o.at_ms>=ex.start_ms&&o.at_ms<=latest);
  if(ix<0){missed.push(ex.id);continue;}
  consumed.add(ix);
  const e=episodes[ix];
  hits.push({id:ex.id,at_ms:e.at_ms,latency_ms:e.at_ms-ex.start_ms,cleared_ms:e.end_ms});
  if(e.end_ms===null||e.end_ms>ex.clear_by_ms)overdue_alerts.push({id:ex.id,cleared_ms:e.end_ms,clear_by_ms:ex.clear_by_ms});
 }
 return {hits,missed,overdue_alerts,false_alerts:episodes.filter((_,i)=>!consumed.has(i))};
}
export function scoreReplay(manifestBytes,report,truth){
 const m=JSON.parse(manifestBytes.toString());
 if(m.mode!=='timed'||report.mode!=='Timed'||truth.source_kind!=='public_real_video'||truth.reviewed_full_fight!==true)invalid('需要经人工标注的完整真实录像，不接受模拟、截帧或剪辑');
 if(truth.manifest_sha256!==sha(manifestBytes)||truth.source_duration_ms!==report.source_duration_ms)invalid('标注与回放来源不一致');
 const n=m.frames?.length;
 if(!integer(n)||n===0||report.scheduled_frames!==n||!allIndices(report.submitted_frame_indices,n)||!allIndices(report.painted_frame_indices,n)||
   report.gdi_paint_error!==false||report.unexpected_focus_losses!==0||report.hud_trace_truncated!==false||
   !integer(report.capture_samples_started_while_picture_painted)||report.capture_samples_started_while_picture_painted<1)invalid('实际回放输送或 HUD 采集不完整');
 let end=0;
 if(m.width!==report.width||m.height!==report.height||m.width<960||m.height<540)invalid('录像分辨率不适合机制文字验收');
 // Reject sparse snapshots: at most 250ms between source frames and no gaps.
 for(const f of m.frames){
  if(!integer(f.offset_ms)||!integer(f.display_ms)||f.display_ms<1||f.display_ms>250||f.offset_ms!==end)invalid('录像存在时间间隙或过度抽帧');
  end+=f.display_ms;
 }
 const maxDelay=truth.max_latency_ms;
 if(end!==report.source_duration_ms||!integer(maxDelay)||maxDelay<100||maxDelay>1500)invalid('录像时长或延迟上限不合格');
 const tr=report.hud_trace;
 if(!Array.isArray(tr)||!tr.length||tr.some((x,i)=>!integer(x.at_ms)||!x.state||typeof x.state!=='object'||(i>0&&x.at_ms<tr[i-1].at_ms)))invalid('缺少 HUD 实际绘制记录');
 const expected=truth.mechanics,guides=truth.guides,predictions=truth.predictions;
 if(!Array.isArray(expected)||!expected.length||!Array.isArray(guides)||!guides.length||!Array.isArray(predictions))invalid('必须事先标注所有机制事件、预测预警及攻略可见区间（无预测时填写空数组）');
 if(tr.some(x=>!Object.hasOwn(x.state,'prediction_action')||(x.state.prediction_action!==null&&typeof x.state.prediction_action!=='string')))invalid('缺少独立预测预警绘制记录');
 if(tr.some(x=>!x.state.boss&&[x.state.visible_action,x.state.warning_action,x.state.prediction_action].some(a=>typeof a==='string'&&a.length)))invalid('存在无归属的已绘制预警');
 const ids=new Set();
 for(const x of [...expected,...guides,...predictions]){
  if(typeof x.id!=='string'||!x.id||ids.has(x.id)||typeof x.boss!=='string'||!x.boss||!integer(x.start_ms)||!integer(x.end_ms)||x.start_ms>=x.end_ms||x.end_ms>end)invalid('标注区间或唯一 ID 不合格');
  ids.add(x.id);
 }
 for(const x of [...expected,...predictions])if(typeof x.action!=='string'||!x.action||!integer(x.clear_by_ms)||x.clear_by_ms<x.end_ms||x.clear_by_ms>end)invalid('每个机制及预测预警必须有独立审核的操作文案及清除期限');
 for(const x of guides)if(!integer(x.min_rows)||x.min_rows<1)invalid('每段攻略必须要求可见的实际内容');
 // Match onscreen actions, not timers. If the same warning and visible
 // action are painted at once they are one event. A reappearance after a
 // clear is a new event and counts as a duplicate unless independently labelled.
 const episodes=partition(tr.filter(x=>x.at_ms<=end+maxDelay),s=>{
  if(!s.boss)return [];
  const actions=[s.visible_action,s.warning_action].filter(x=>typeof x==='string'&&x.length);
  return [...new Set(actions)].map(action=>({boss:s.boss,action}));
 });
 const {hits,missed,overdue_alerts,false_alerts}=matchEpisodes(episodes,expected,maxDelay);
 const prediction_episodes=partition(tr.filter(x=>x.at_ms<=end+maxDelay),s=>
  s.boss&&s.prediction_action?[{boss:s.boss,action:s.prediction_action}]:[]);
 const prediction_results=matchEpisodes(prediction_episodes,predictions,maxDelay,true);
 // Every labelled guide must appear by the deadline and remain correct
 // continuously after its first correct paint, even during acquisition grace.
 const guide_failures=[];
 for(const g of guides){
  const deadline=Math.min(g.start_ms+maxDelay,g.end_ms);
  const correct=s=>s.boss===g.boss&&Number.isInteger(s.guide_rows)&&s.guide_rows>=g.min_rows&&Array.isArray(s.guide_text)&&s.guide_text.length>=g.min_rows;
  const first=correct(stateAt(tr,g.start_ms))?g.start_ms:
   tr.find(x=>x.at_ms>=g.start_ms&&x.at_ms<=deadline&&x.at_ms<g.end_ms&&correct(x.state))?.at_ms;
  if(first===undefined||tr.some(x=>x.at_ms>=first&&x.at_ms<g.end_ms&&!correct(x.state)))guide_failures.push(g.id);
 }
 // Guides outside annotated windows or for the wrong boss are also failures.
 // A transition's state persists until the next transition, including
 // the last state through the end of the recording. Check uncovered
 // positive-duration ranges, not just the timestamps of transitions.
 const wrong_guides=[];
 const orderedGuides=[...guides].sort((a,b)=>a.start_ms-b.start_ms);
 for(let i=0;i<tr.length;i++){
  const {at_ms,state}=tr[i];
  const until=Math.min(end,tr[i+1]?.at_ms??end);
  if(!(state.guide_rows>0)||until<=at_ms)continue;
  let cursor=at_ms;
  for(const g of orderedGuides){
   if(g.boss!==state.boss||g.end_ms<=cursor||g.start_ms>=until)continue;
   if(g.start_ms>cursor)wrong_guides.push({at_ms:cursor,end_ms:g.start_ms,boss:state.boss});
   cursor=Math.min(until,Math.max(cursor,g.end_ms));
   if(cursor>=until)break;
  }
  if(cursor<until)wrong_guides.push({at_ms:cursor,end_ms:until,boss:state.boss});
 }
 return {pass:missed.length===0&&false_alerts.length===0&&overdue_alerts.length===0&&guide_failures.length===0&&wrong_guides.length===0&&prediction_results.missed.length===0&&prediction_results.false_alerts.length===0&&prediction_results.overdue_alerts.length===0,
  expected_mechanics:expected.length,hits,missed,false_alerts,overdue_alerts,guide_failures,wrong_guides,predictions:prediction_results,
  recall: hits.length/expected.length,max_latency_ms:maxDelay,
  scope:'Only this entire annotated recording; not a guarantee for unseen footage or invisible game events'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [manifest,report,truth]=process.argv.slice(2);
  if(!manifest||!report||!truth)invalid('Usage: node scripts/score-raid-replay.mjs manifest.json report.json annotations.json');
  const r=scoreReplay(readFileSync(manifest),JSON.parse(readFileSync(report,'utf8')),JSON.parse(readFileSync(truth,'utf8')));
  console.log(JSON.stringify(r,null,2));process.exitCode=r.pass?0:1;
 }catch(e){console.error(String(e.message||e));process.exitCode=2;}
}
