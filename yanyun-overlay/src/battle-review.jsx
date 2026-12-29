import {Action,Surface} from './astryx-primitives.jsx';
import React,{useEffect,useMemo,useState} from 'react';
import {buildBattleReview,battleReviewCsv} from './battle-review.mjs';

const EMPTY=[];
const END={
 scene_left:'离开战斗',changed_scene:'切换场景',no_matching_labels:'场景未确认',focus_lost:'游戏切到后台',
 boss_changed:'识别到其他 Boss',boss_acquired:'从未确认转为已识别',boss_name_unavailable:'Boss 名称暂不可见',
 capture_error:'采集异常',capture_unavailable:'采集不可用',capture_paused:'采集中断',capture_resumed:'采集重新连接',
 no_recent_frame:'画面中断',user_stopped:'手动停止记录',closed:'窗口关闭',session_stopped:'会话结束',
 session_end_unclosed:'会话结束，战斗结尾未记录',scene_boundary:'场景边界',log_time_discontinuous:'记录时间不连续',
 ongoing:'仍在观察或记录未结束',
};
const OUTCOME={
 observed:'有画面佐证',expired_unconfirmed:'已过期 · 未见佐证',interrupted:'观察中断 · 无法确认',
 unknown_after_boundary:'已到观察边界 · 无法确认',observed_link_unconfirmed:'匹配证据缺失 · 无法确认',
 pending:'等待画面佐证',
};
const SOURCE={time:'历史时间',health:'历史血量',repeat:'本场重复间隔'};
const WARN={
 linked_advance_warning:'有匹配的提前预警',same_frame_warning:'同一采样帧 · 未提前',
 no_matching_advance_warning_logged:'未记录匹配的提前预警',not_assessable:'提前预警无法核对',
};
const EMPTY_SUMMARY={};
const clock = (value) => {
 const ms=Math.max(0,value||0),seconds=Math.floor(ms/1000);
 return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}.${Math.floor(ms%1000/100)}`;
};
const signed = (ms) => `${ms>0?'+':ms<0?'−':''}${(Math.abs(ms)/1000).toFixed(1)} 秒`;
const displayHp = r => `${r.metric==='boss_bar_fill_tenths'?'≈':''}${(r.value/10).toFixed(1)}%`;

function ReviewHp({pull}){
 const totalSegments=pull.hp_segments.length;
 const segmentStride=Math.max(1,Math.ceil(totalSegments/160));
 const renderedSegments=pull.hp_segments.filter((_,i)=>i%segmentStride===0||i===totalSegments-1);
 const total=renderedSegments.reduce((a,s)=>a+s.points.length,0);
 if(!total)return <p className="note">该片段未记录可用的 Boss 血量。</p>;
 const max=Math.max(1,pull.observation_span_ms);
 const x=ms=>40+Math.min(max,Math.max(0,ms-pull.start_elapsed_ms))/max*462;
 const y=v=>14+(1000-v)/1000*90;
 const stride=Math.max(1,Math.ceil(total/600));
 return <div className="timeline-chart">
  <div className="listhead"><strong>Boss 血量</strong><small>绿：明确数字 · 黄虚线：视觉估算 · 缺口不连线{(stride>1||segmentStride>1)?' · 图表抽样，导出不省略':''}</small></div>
  <svg viewBox="0 0 520 128" role="img" aria-label="本次片段 Boss 血量图">
   {[1000,500,0].map(v=><g key={v}><text x="1" y={y(v)+4} fontSize="11" fill="currentColor">{v/10}%</text><line x1="40" x2="502" y1={y(v)} y2={y(v)} stroke="currentColor" opacity=".14"/></g>)}
   {pull.phases.filter(p=>p.label).map((p,i)=><line key={i} x1={x(p.start_elapsed_ms)} x2={x(p.start_elapsed_ms)} y1="14" y2="104" stroke="currentColor" strokeDasharray="2 4" opacity=".4"><title>{p.label}</title></line>)}
   {renderedSegments.map((seg,i)=>{
     const points=seg.points.filter((_,j)=>j%stride===0||j===seg.points.length-1);
     const pixel=seg.metric==='boss_bar_fill_tenths', color=pixel?'#efb659':'#66cc9c';
     return <g key={i}>{points.length>1&&<polyline points={points.map(p=>`${x(p.elapsed_ms)},${y(p.value_tenths)}`).join(' ')} stroke={color} strokeWidth="2" strokeDasharray={pixel?'5 2':undefined} fill="none"/>}
      {points.map((p,j)=><circle key={j} cx={x(p.elapsed_ms)} cy={y(p.value_tenths)} fill={color} r={points.length>1?2:3}><title>{clock(p.elapsed_ms-pull.start_elapsed_ms)} · {displayHp({metric:seg.metric,value:p.value_tenths})}</title></circle>)}</g>;
   })}
   <text x="40" y="122" fontSize="11" fill="currentColor">00:00</text><text x="502" y="122" textAnchor="end" fontSize="11" fill="currentColor">{clock(max)}</text>
  </svg>
 </div>;
}
function Rows({label,children,count}){
 return <div className="review-list"><h4>{label}{count>100?'（最新 100 条）':''}</h4>{children}</div>;
}
export function BattleReview({summary,events=EMPTY,schemaVersion=null,complete,canCopy,copyText}){
 const review=useMemo(()=>buildBattleReview({summary:summary??EMPTY_SUMMARY,events,schema_version:schemaVersion},{inputComplete:complete}),[summary,events,schemaVersion,complete]);
 const [key,setKey]=useState(null),[copyNotice,setCopyNotice]=useState(''),[copyBusy,setCopyBusy]=useState(false);
 const sessionId=summary?.id;
 useEffect(()=>{setKey(null);setCopyNotice('');},[sessionId]);
 const active=review.pulls.find(p=>String(p.id)===key)??review.pulls.at(-1);
 const audit=review.prediction_audit==='recorded';
 const counts=active?.counts;
 const rel=t=>clock(t-active.start_elapsed_ms);
 async function copy(format){
   setCopyBusy(true);setCopyNotice('');
   try {
     await copyText(format==='csv'?battleReviewCsv(review):JSON.stringify(review,null,2));
     setCopyNotice(`已复制${review.partial?'当前片段的':''}复盘 ${format.toUpperCase()}。`);
   } catch{setCopyNotice('复制失败，未更改本地记录。');} finally{setCopyBusy(false);}
 }
 if(!summary)return null;
 return <section className="battle-review" aria-label="副本复盘">
  <div className="listhead"><div><div className="eyebrow">BATTLE REVIEW · 仅本机</div><h3>副本复盘</h3></div>{active&&<span className="review-chip">{active.end_reason==='ongoing'?'当前观察':'观察片段已结束'}</span>}</div>
  {review.partial&&<p className="note" role="status">当前记录不完整：报告仅使用已保留的画面事件。</p>}
  {active?<><label className="review-select">Boss 片段 <select aria-label="选择 Boss 片段" value={String(active.id)} onChange={e=>setKey(e.target.value)}>{review.pulls.map((p,i)=><option key={p.id} value={String(p.id)}>#{i+1} · {p.boss||'Boss 未确认'} · +{clock(p.start_elapsed_ms)}</option>)}</select></label>
  <p className="note">观察跨度 {clock(active.observation_span_ms)} · {END[active.end_reason]||'观察边界'}。切场景、Boss 名称中断或画面中断会切分片段，不代表确认团灭、击杀或重开。</p>
  <div className="companion-metrics timeline-summary"><div><span>可见机制</span><b>{counts.visible_mechanics}</b></div><div><span>估算预警 · 画面佐证</span><b>{counts.issued} / {counts.observed}</b></div><div><span>过期 / 中断 / 未确认</span><b>{counts.expired_unconfirmed+counts.interrupted+counts.unknown}</b></div></div>
  <ReviewHp pull={active}/>
  <Rows label="阶段耗时 · 可见锚点" count={active.phases.length}><ul>{active.phases.slice(-100).map((p,i)=><li key={i}><time>+{rel(p.start_elapsed_ms)}</time><span>{p.label||'阶段未确认'} <small>{p.end_basis==='next_visible_anchor'?'距下一可见锚点':'至最后可见边界'} {clock(p.observed_span_ms)}</small></span></li>)}</ul></Rows>
  <Rows label="可见机制时间轴" count={active.mechanics.length}>{active.mechanics.length?<ul>{active.mechanics.slice(-100).map((m,i)=><li key={i}><time>+{rel(m.elapsed_ms)}</time><span>{m.prompt}{m.reading?' · '+displayHp(m.reading):''}<small>{m.source==='visible_label'?'一般 OCR 标签，非确认机制':WARN[m.warning_status]}</small></span></li>)}</ul>:<p className="note">未识别到可用的画面机制提示。</p>}</Rows>
  <Rows label="预警对照 · 漏报与未知" count={active.predictions.length}>
   <p className="note">{audit?`有画面提示但无匹配提前预警记录：${counts.no_matching_advance_warning} 条。这不是实际漏报计数。`:'这一段没有完整的预警审计记录，不能从缺少记录推断漏报。'} 过期没看到提示，可能是 OCR 未识别、实际时机不同或机制没出现。日志不能证明语音播放或被听到。</p>
   {active.predictions.length?<ul>{active.predictions.slice(-100).map(p=><li key={p.prediction_id}><time>+{rel(p.issued_elapsed_ms)}</time><span><strong>{p.prompt}</strong> · {SOURCE[p.source]} · {OUTCOME[p.outcome]}<small>
    {p.expected_elapsed_ms!=null?`预计 +${rel(p.expected_elapsed_ms)} · `:p.expected_hp?`预计 ${displayHp(p.expected_hp)} · `:''}
    {p.observed_elapsed_ms!=null&&p.outcome==='observed'?`看到 +${rel(p.observed_elapsed_ms)} · `:''}
    {p.warning_lead_ms!=null?`提前 ${signed(p.warning_lead_ms)} · `:''}
    {p.timing_error_ms!=null?`时间差 ${signed(p.timing_error_ms)} · `:''}
    {p.hp_error_tenths!=null?`血量差 ${(p.hp_error_tenths/10).toFixed(1)} 个百分点 · `:''}
    {p.evidence!=null?`${p.evidence} 条支撑样本`:'无可用样本计数'}</small></span></li>)}</ul>:<p className="note">没有记录到估算预警。</p>}
  </Rows>
  <p className="note">{active.encounter_context_invalidated?'本场副本上下文冲突，不参与跨场学习。':active.encounter_context?`本场可见确认：${active.encounter_context.encounter} · ${active.encounter_context.players} 人 · ${active.encounter_context.difficulty}。`:'副本 / 人数 / 难度未确认，本场仅保留复盘和同场重复间隔，不参与跨场学习。'}</p>
  <p className="note">{active.encounter_context&&!active.encounter_context_invalidated?(active.calibration?active.calibration.learned_triggers>0?
   `同一上下文载入 ${active.calibration.learned_triggers} 条本机历史候选；并非本场准确性已验证。`:
   '本场未载入同一上下文的历史候选。':'本场没有保存该上下文的校准快照。')+(active.calibration_after_pull?` 结束后本机有 ${active.calibration_after_pull.learned_triggers} 条同上下文候选，可供下次预警尝试。`:''):'旧版/未知上下文的候选计数不作为当前可用预警证据。'} 只从完整、同一已确认上下文的可见记录学习，不把缺失记录当成机制样本。</p>
  <div className="timeline-control"><Action type="button" className="subtle" disabled={!canCopy||copyBusy} onClick={()=>copy('json')}>复制复盘 JSON</Action><Action type="button" className="subtle" disabled={!canCopy||copyBusy} onClick={()=>copy('csv')}>复制复盘 CSV</Action></div>
  {copyNotice&&<p role="status" className="note">{copyNotice}</p>}
  </>:<p className="note">还没有带画面证据的战斗片段。完成一段战斗观察后会自动整理，不需要手动计时。</p>}
  <p className="note">{review.limits} 仅在本机读取或复制，不自动上传。</p>
 </section>;
}
