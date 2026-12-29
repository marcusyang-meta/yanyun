// Derive a local, visible-only report from the native observation log.
// Never treat OCR silence, a predicted deadline, or a scene transition as a missed game mechanic.
const HP = new Set(['boss_hp_tenths','boss_bar_fill_tenths']);
const BREAK = new Set(['capture_paused','capture_unavailable','session_stopped','capture_resumed']);
const MARKERS = new Map([
 ['Wayfarer|Artifice Halberd','风暴乘伞'],
 ['Wayfarer|Dragonspine Sunderer','盾阶段 · 第一轮挡枪'],
 ['Wayfarer|Dragonspine Sunderer - Supreme','盾阶段 · 第二轮挡枪'],
 ['Peng|Magnetic Pull','磁力护盾'], ['Peng|Lodestar- Extreme','四剑机制'],
 ['Rosy-Faced Swordsworn|Spectacle Puppet - Giant','巨型傀儡'],
 ["Yelu A'buli|Wolf Drum - Supreme",'狼灵破盾'], ["Yelu A'buli|Fox Trance - Supreme",'鹰灵显形'],
 ['Bai Chuyu|Illusion Gate Opens','幻境门'], ['Halcyon|Magnetic Pole Spread','极性机制'],
 ['Gilded Lament|Watersleeve Dance','水袖护盾'], ['Xiao Han|Cataclysm','破盾机制'],
 ['Lodestar Swordmaster|Wings Aflame','锁链翼火'], ['Bell Toller|Resonant Toll Mechanic','钟共鸣'],
 ['Cat Emperor|Here it comes!','猫皇护盾'], ['Inkpincer Scorpion|Absolute Suppression','上甲阻止'],
 ['Sleeping Daoist|Stampede of Donkeys','驴群机制'], ['Murong Yuan|Sea of Fire - Command','火海预备'],
 ['Murong Yuan|Sea of Fire','火海机制'], ['Ye Wanshan|Inferno Sweep','骑兵冲锋'],
]); // Fallback for v2 MechanicDetected, mirrors raid_triggers::phase_marker. New events carry the explicit anchor.
const VALID_OUTCOME = new Set(['observed','expired_unconfirmed','interrupted']);
const VALID_SOURCE = new Set(['health','time','repeat']);
const ms = n => Number.isSafeInteger(n) && n >= 0;
const label = v => typeof v === 'string' && v.trim().length ? v.trim() : null;
const hp = r => r && HP.has(r.metric) && ms(r.value) && r.value <= 1000 ? {metric:r.metric, value:r.value} : null;
const BOSSES = new Map([
 ['睡道人','Sleeping Daoist'],['容鸢','Murong Yuan'],['叶万山','Ye Wanshan'],['柏楚玉','Bai Chuyu'],
 ['司南剑客','Lodestar Swordmaster'],['打更人','Bell Toller'],['桃靨劍姬','Rosy-Faced Swordsworn'],
 ['桃靥剑姬','Rosy-Faced Swordsworn'],['耶律阿不里',"Yelu A'buli"],
]);
const bossLabel = value => {const t=label(value);return BOSSES.get(t)??t;};
const cueKey = (value,boss) => {
 const x=value.normalize('NFKC').toLowerCase().replace(/[\s\p{Punctuation}]+/gu,'');
 return boss==='Sleeping Daoist'&&['幻象驴','幻象驢'].includes(x)?'illusiondonkey':x;
};
const boundary = e => BREAK.has(e.kind)||e.kind==='scene_entered'||e.kind==='scene_left'||e.kind==='boss_name_unavailable';
const reportLimits = '仅基于本机可见 HUD/OCR；时长为观察跨度，不是服务端战斗计时。未确认不能作为实际漏报、伤害或胜负的证据。';

export function buildBattleReview({summary={}, events=[], schema_version=null}={}, {inputComplete=true}={}) {
 const ordered = events.filter(e => e && ms(e.elapsed_ms) && typeof e.kind==='string');
 const malformed = ordered.length !== events.length;
 const missingPrefix = summary.dropped_events > 0 || ordered.some((e,i) => ms(e.seq) && (i===0 ? e.seq > 1 : ms(ordered[i-1].seq) && e.seq!==ordered[i-1].seq+1));
 const partial = !inputComplete || malformed || missingPrefix ||
   (ms(summary.event_count) && summary.event_count > ordered.length);
 const audited = (schema_version>=3 || ordered.some(e=>e.kind==='prediction_audit_started'))&&!partial;
 const pulls=[],deferredHp=new Map();
 let pull=null, combat=false, sceneSince=null, sequence=0, lastT=0, lastClosed=null, modeScope=null, modeInvalidated=false;
 function newPull(t,boss=null,why='scene_entered'){
   pull={id:++sequence,boss,start_elapsed_ms:t,end_elapsed_ms:null,end_reason:null,start_reason:why,
     last_visible_elapsed_ms:t,hp_segments:[],mechanics:[],phases:[],predictions:[],calibration:null, calibration_after_pull:null, encounter_context:modeScope, encounter_context_invalidated:modeInvalidated, pending:new Map(), textual:[], hpCurrent:new Map()};
 }
 function head(){return pull?.phases.at(-1);}
 function phase(t,prompt,display,source){
   if(!pull||head()?.label===display)return;
   pull.phases.push({start_elapsed_ms:t,label:display,prompt,source});
 }
 function finish(reason, observedEnd=null) {
   if(!pull)return;
   const p=pull;
   pull=null;
   if(!p.boss&&!p.hp_segments.length&&!p.mechanics.length&&!p.textual.length&&!p.predictions.length)return;
   if(observedEnd!==null)p.last_visible_elapsed_ms=Math.max(p.last_visible_elapsed_ms,observedEnd);
   p.end_elapsed_ms=p.last_visible_elapsed_ms;
   p.end_reason=reason;
   p.observation_span_ms=p.last_visible_elapsed_ms-p.start_elapsed_ms;
   if(!p.phases.length||p.phases[0].start_elapsed_ms>p.start_elapsed_ms){
     p.phases.unshift({start_elapsed_ms:p.start_elapsed_ms,label:null,prompt:null,source:'not_identified'});
   }
   for(const [i,ph] of p.phases.entries()){
     const next=p.phases[i+1];
     ph.observed_span_ms=Math.max(0,(next?.start_elapsed_ms??p.last_visible_elapsed_ms)-ph.start_elapsed_ms);
     ph.end_basis=next?'next_visible_anchor':'last_visible_boundary';
   }

   const exact = new Map();
   const key=(m)=>cueKey(m.prompt,p.boss);
   const sameSample=new Map(), timesByCue=new Map();
   for(const m of p.mechanics){
     exact.set(m.seq,m);
     const c=key(m);
     sameSample.set(`${m.elapsed_ms}|${c}`,m);
     if(!timesByCue.has(c))timesByCue.set(c,[]);
     timesByCue.get(c).push(m.elapsed_ms);
   }
   for(const m of p.textual){
     // The debounced OCR label can follow its exact recognized cue by a frame.
     const times=timesByCue.get(key(m))||[];
     let lo=0, hi=times.length;
     while(lo<hi){const mid=(lo+hi)>>>1;if(times[mid]<m.elapsed_ms-1750)lo=mid+1;else hi=mid;}
     if(times[lo]===undefined||times[lo]>m.elapsed_ms+1750)p.mechanics.push(m);
   }
   p.mechanics.sort((a,b)=>a.elapsed_ms-b.elapsed_ms||(a.seq??0)-(b.seq??0));
   for(const m of p.mechanics) {
     m.warning_status=m.source==='visible_cue'&&audited?'no_matching_advance_warning_logged':'not_assessable';
   }
   const claimed=new Set();
   for(const pr of p.predictions) {
     if(pr.outcome==='observed'){
       const t=pr.observed_elapsed_ms??pr.resolved_elapsed_ms;
       const m=(pr.observed_seq!==null?exact.get(pr.observed_seq):null)??sameSample.get(`${t}|${key(pr)}`);
       if(m&&key(m)===key(pr)&&m.elapsed_ms===t&&m.elapsed_ms>=pr.issued_elapsed_ms){
         pr.observed_elapsed_ms=m.elapsed_ms;pr.observed_seq=m.seq;
         pr.warning_lead_ms=m.elapsed_ms-pr.issued_elapsed_ms;
         if(pr.expected_elapsed_ms!==null)pr.timing_error_ms=m.elapsed_ms-pr.expected_elapsed_ms;
         if(pr.expected_hp&&m.reading?.metric===pr.expected_hp.metric)pr.hp_error_tenths=m.reading.value-pr.expected_hp.value;
         if(!claimed.has(m)){m.warning_status=pr.warning_lead_ms>0?'linked_advance_warning':'same_frame_warning';m.prediction_id=pr.prediction_id;claimed.add(m);}
       }else{pr.outcome='observed_link_unconfirmed';}
     }else if(pr.outcome==='pending'){
       pr.outcome=reason==='ongoing'?'pending':'unknown_after_boundary';
     }
   }
   const byStatus=(items,k,v)=>items.reduce((a,x)=>a+(x[k]===v),0);
   p.counts={
    visible_mechanics:byStatus(p.mechanics,'source','visible_cue'),
    other_ocr_labels:byStatus(p.mechanics,'source','visible_label'),
    issued:p.predictions.length,observed:byStatus(p.predictions,'outcome','observed'),
    expired_unconfirmed:byStatus(p.predictions,'outcome','expired_unconfirmed'),
    interrupted:byStatus(p.predictions,'outcome','interrupted'),
    unknown:byStatus(p.predictions,'outcome','unknown_after_boundary')+byStatus(p.predictions,'outcome','observed_link_unconfirmed'),
    no_matching_advance_warning:byStatus(p.mechanics,'warning_status','no_matching_advance_warning_logged')
   };
   delete p.pending;delete p.textual;delete p.hpCurrent;
   pulls.push(p);
 }
 function identity(b,t,why){
   if(!label(b))return;
   if(!pull)newPull(t,b,why);
   else if(!pull.boss) {
     if(pull.hp_segments.length||pull.textual.length){finish('boss_acquired');newPull(t,b,why);}
     else{pull.boss=b;pull.start_elapsed_ms=t;pull.start_reason=why;}
   }else if(pull.boss!==b){finish('boss_changed');newPull(t,b,'boss_changed');}
 }
 function addHp(t,reading,seq) {
   const r=hp(reading);
   if(!r||!pull)return;
   let segment=pull.hpCurrent.get(r.metric);
   const previous=segment?.points.at(-1);
   if(previous?.elapsed_ms===t&&previous.value_tenths===r.value)return;
   if(!previous||t-previous.elapsed_ms>5000){
     segment={metric:r.metric,points:[]};
     pull.hpCurrent.set(r.metric,segment);
     pull.hp_segments.push(segment);
   }
   segment.points.push({elapsed_ms:t,value_tenths:r.value,seq:seq??null});
 }
 for(let i=0;i<ordered.length;i++){
   const e=ordered[i], t=e.elapsed_ms, {kind}=e;
   if(t<lastT){finish('log_time_discontinuous');combat=false;sceneSince=null;continue;}
   lastT=t;
   if(kind==='scene_entered'){
     finish('scene_boundary');modeScope=null;modeInvalidated=false;combat=e.scene==='combat';sceneSince=combat?t:null;
     if(combat)newPull(t);
     continue;
   }
   if(kind==='scene_left'){
     if(e.scene==='combat'){
       const end=sceneSince!==null&&ms(e.observed_ms)?Math.min(t,sceneSince+e.observed_ms):null;
       const before=pulls.length;
       finish(e.reason||'scene_left',end);
       lastClosed=pulls.length>before?{time:t,pull:pulls.at(-1)}:null;
       combat=false;sceneSince=null;modeScope=null;modeInvalidated=false;
     }
     continue;
   }
   if(BREAK.has(kind)){finish(e.reason||kind);combat=false;sceneSince=null;modeScope=null;modeInvalidated=false;continue;}
   const boss=bossLabel(e.boss);
   if(kind==='encounter_context_observed'&&combat&&e.source==='visible'&&!modeInvalidated
        && label(e.context?.encounter)&&[5,10].includes(e.context?.players)&&label(e.context?.difficulty)){
     const ctx={encounter:e.context.encounter,players:e.context.players,difficulty:e.context.difficulty,source:e.source,elapsed_ms:t};
     if(modeScope&&(modeScope.encounter!==ctx.encounter||modeScope.players!==ctx.players||modeScope.difficulty!==ctx.difficulty)){
       modeInvalidated=true;
       if(pull)pull.encounter_context_invalidated=true;
     }else{
       modeScope??=ctx;
       if(pull){pull.encounter_context=modeScope;pull.calibration=null;}
     }
     continue;
   }
   if(kind==='encounter_context_invalidated'&&combat){
     modeInvalidated=true;
     if(pull)pull.encounter_context_invalidated=true;
     continue;
   }
   if(kind==='calibration_snapshot'&&boss&&ms(e.learned_triggers)){
     const snapshot={learned_triggers:e.learned_triggers,source:'local_history',elapsed_ms:t};
     if(combat&&pull?.boss===boss)pull.calibration??=snapshot;
     else if(!combat&&lastClosed?.time===t&&lastClosed.pull.boss===boss)lastClosed.pull.calibration_after_pull=snapshot;
     continue;
   }
   if(!combat){
     // Do not synthesize a pull from a tail fragment that lacks a scene entry.
     continue;
   }
   if(kind==='boss_name_unavailable'){finish('boss_name_unavailable');newPull(t,null,'boss_name_unavailable');continue;}
   if(kind==='boss_identified'){
     identity(boss,t,'boss_identified');
     const queued=deferredHp.get(i);
     if(queued&&pull){
       for(const m of queued)addHp(t,m.reading,m.seq);
       pull.last_visible_elapsed_ms=t;
       deferredHp.delete(i);
     }
     continue;
   }
   if(kind==='metric_observed'&&hp(e.reading)){
     // Recorder emits metrics then closes old estimates before naming a boss.
     // Hold same-frame readings until that identity is known; process closures first.
     let nextIdentity=null;
     for(let j=i+1; j<ordered.length&&ordered[j].elapsed_ms===t;j++){
       const next=ordered[j];
       if(boundary(next))break;
       if(next.kind==='boss_identified'&&bossLabel(next.boss)){nextIdentity=j;break;}
     }
     if(nextIdentity!==null){
       if(!deferredHp.has(nextIdentity))deferredHp.set(nextIdentity,[]);
       deferredHp.get(nextIdentity).push(e);
       continue;
     }
     if(!pull)newPull(t);
     addHp(t,e.reading,e.seq);pull.last_visible_elapsed_ms=t;
   } else if(kind==='metric_unavailable'&&HP.has(e.metric)&&pull){
     pull.hpCurrent.delete(e.metric);
   } else if(kind==='mechanic_detected'&&boss&&label(e.prompt)){
     // A same-frame confirmed mechanic can identify the boss even when clipped.
     if(pull?.boss&&pull.boss!==boss)continue;
     identity(boss,t,'mechanic_detected');
     const display=MARKERS.get(`${boss}|${e.prompt}`);
     if(display)phase(t,e.prompt,display,'recognized_visible_cue');
     pull.mechanics.push({seq:e.seq??null,elapsed_ms:t,prompt:e.prompt,source:'visible_cue',reading:hp(e.reading),phase:head()?.label??null});
     pull.last_visible_elapsed_ms=t;
   } else if(kind==='phase_observed'&&pull?.boss&&boss===pull.boss&&label(e.phase)){
     if(head()?.start_elapsed_ms===t&&head()?.label===e.phase)head().source='visible_phase_anchor';
     else phase(t,label(e.prompt),e.phase,'visible_phase_anchor');
     if(pull.mechanics.at(-1)?.elapsed_ms===t)pull.mechanics.at(-1).phase=e.phase;
     pull.last_visible_elapsed_ms=t;
   } else if(kind==='prompt_observed'&&pull&&label(e.prompt)){
     pull.textual.push({seq:e.seq??null,elapsed_ms:t,prompt:e.prompt,source:'visible_label',reading:null,phase:head()?.label??null});
     pull.last_visible_elapsed_ms=t;
   } else if(kind==='prediction_issued'&&pull?.boss&&boss===pull.boss&&label(e.prompt)&&VALID_SOURCE.has(e.source)&&ms(e.prediction_id)&&!pull.pending.has(e.prediction_id)){
     const pr={prediction_id:e.prediction_id,issued_elapsed_ms:t,prompt:e.prompt,source:e.source,phase:head()?.label??null,
       expected_elapsed_ms:ms(e.expected_elapsed_ms)?e.expected_elapsed_ms:null,expected_hp:hp(e.reading),
       evidence:ms(e.evidence)?e.evidence:null,outcome:'pending',resolved_elapsed_ms:null,observed_elapsed_ms:null,observed_seq:null,
       warning_lead_ms:null,timing_error_ms:null,hp_error_tenths:null};
     pull.predictions.push(pr);
     pull.pending.set(pr.prediction_id,pr);
   } else if(kind==='prediction_resolved'&&pull?.boss&&boss===pull.boss){
     const pr=pull.pending.get(e.prediction_id);
     if(pr?.outcome==='pending'&&pr.prompt===e.prompt&&pr.source===e.source&&VALID_OUTCOME.has(e.outcome)){
       pr.outcome=e.outcome;pr.resolved_elapsed_ms=t;
       pr.observed_elapsed_ms=ms(e.observed_elapsed_ms)?e.observed_elapsed_ms:null;
       pr.observed_seq=ms(e.observed_seq)?e.observed_seq:null;
     }
   }
 }
 finish(summary.ended_at_ms!=null?'session_end_unclosed':'ongoing');
 return {schema_version:1,session_id:summary.id??null,started_at_ms:summary.started_at_ms??null,ended_at_ms:summary.ended_at_ms??null,
   timeline_schema_version:schema_version,partial,prediction_audit:audited?'recorded':partial?'incomplete_log':'unsupported_or_unknown',
   limits:reportLimits,pulls};
}

export function battleReviewCsv(review){
 const rows=[['session_id','pull','boss','pull_start_elapsed_ms','pull_end_reason','type','elapsed_ms','offset_in_pull_ms','source','label','visible_span_ms','metric','value_tenths','prediction_id','expected_elapsed_ms','observed_elapsed_ms','warning_lead_ms','timing_error_ms','hp_error_tenths','evidence','outcome','log_scope']];
 for(const p of review.pulls){
   function row(kind,t,source,name,span,r,pr,outcome,observed=null){
     rows.push([review.session_id,p.id,p.boss,p.start_elapsed_ms,p.end_reason,kind,t,
       ms(t)?t-p.start_elapsed_ms:null,source,name,span,r?.metric,r?.value,pr?.prediction_id,
       pr?.expected_elapsed_ms,observed,pr?.warning_lead_ms,pr?.timing_error_ms,pr?.hp_error_tenths,pr?.evidence,outcome,
       review.partial?'partial_visible_only':'visible_only']);
   }
   row('pull',p.start_elapsed_ms,p.start_reason,null,p.observation_span_ms,null,null,p.end_reason);
   const mc=p.encounter_context;
   row('encounter_context',mc?.elapsed_ms??p.start_elapsed_ms,mc?.source??'unknown',mc?`${mc.encounter} | ${mc.players} players | ${mc.difficulty}`:null,null,null,null,
     p.encounter_context_invalidated?'conflicting_context':mc?'visible_context':'context_unknown');
   for(const [key,name] of [['calibration','loaded_at_pull'],['calibration_after_pull','available_after_pull']]){
     const snapshot=p[key];
     if(snapshot)row('calibration',snapshot.elapsed_ms,snapshot.source,name,null,null,{evidence:snapshot.learned_triggers},'candidates_not_verified');
   }
   for(const phase of p.phases)row('phase',phase.start_elapsed_ms,phase.source,phase.label,phase.observed_span_ms,null,null,phase.end_basis);
   for(const seg of p.hp_segments)for(const point of seg.points)row('hp',point.elapsed_ms,'visible_hud',null,null,{metric:seg.metric,value:point.value_tenths});
   for(const m of p.mechanics)row('mechanic',m.elapsed_ms,m.source,m.prompt,null,m.reading,{prediction_id:m.prediction_id},m.warning_status,m.elapsed_ms);
   for(const q of p.predictions)row('prediction',q.issued_elapsed_ms,q.source,q.prompt,null,q.expected_hp,q,q.outcome,q.observed_elapsed_ms);
 }
 // Spreadsheet CSV treats a leading formula character as executable.
 return rows.map(row=>row.map(v=>{
   let s=String(v??'');
   if(typeof v==='string'&&/^[\s\uFEFF]*[=+\-@]/.test(s))s="'"+s;
   return '"'+s.replace(/"/g,'""')+'"';
 }).join(',')).join('\r\n')+'\r\n';
}

export function mergeTimelineTail(snapshot,recent,summary){
 if(!summary?.id||snapshot?.summary?.id!==summary.id||!Array.isArray(snapshot.events)||!snapshot.events.length)return recent;
 if(!recent.length)return snapshot.events;
 const first=recent[0]?.seq,end=recent.at(-1)?.seq;
 const last=snapshot.events.at(-1)?.seq;
 if(!ms(first)||!ms(last)||!ms(end)||first>last+1)return recent;
 // A snapshot capture can be newer than the status poll. Never regress it.
 if(end<=last)return snapshot.events;
 const keepFrom=ms(summary.dropped_events)?summary.dropped_events+1:1;
 return [...snapshot.events.filter(e=>e.seq>=keepFrom&&e.seq<first),...recent];
}
