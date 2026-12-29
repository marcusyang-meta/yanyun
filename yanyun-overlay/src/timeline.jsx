import {Action,Surface} from './astryx-primitives.jsx';
import React,{useEffect,useMemo,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {writeText} from '@tauri-apps/plugin-clipboard-manager';
import {BattleReview} from './battle-review.jsx';
import {mergeTimelineTail} from './battle-review.mjs';
import './battle-review.css';
export const SCENE={unknown:'待识别',combat:'战斗界面',gear:'装备界面',exploration:'任务 / 探索',activities:'活动界面'};
const REASONS={focus_lost:'游戏切到后台',capture_error:'采集停止或不可用',no_recent_frame:'5 秒内没有新画面',user_stopped:'手动停止记录',closed:'窗口关闭',no_matching_labels:'场景标签未确认',changed_scene:'确认了其他场景'};
export function duration(ms=0){const seconds=Math.max(0,Math.floor(ms/1000));return `${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`}
const METRIC={boss_hp_tenths:'Boss 血量（明确数值）',boss_bar_fill_tenths:'Boss 血条（视觉估算）',visible_timer_seconds:'画面计时',visible_damage_total:'画面总伤害',battle_clock_seconds:'画面战斗计时'};
export function valueOf(r){return ['boss_hp_tenths','boss_bar_fill_tenths'].includes(r.metric)?`${r.metric==='boss_bar_fill_tenths'?'≈':''}${(r.value/10).toFixed(1)}%`:['battle_clock_seconds','visible_timer_seconds'].includes(r.metric)?duration(r.value*1000):Number(r.value).toLocaleString('en-US')}
export function eventLabel(e){switch(e.kind){case 'session_started':return '开始记录';case 'session_stopped':return '结束记录';case 'capture_resumed':return '采集已连接 / 恢复';case 'capture_paused':return `采集中断 · ${REASONS[e.reason]||'无法继续观察'}`;case 'capture_unavailable':return '窗口采集不可用';case 'scene_entered':return `确认进入 · ${SCENE[e.scene]||'未知场景'}`;case 'scene_left':return `离开已识别场景 · ${SCENE[e.scene]||'未知'}（观察区间 ${duration(e.observed_ms)}；${REASONS[e.reason]||'未确认'}）`;case 'metric_observed':return `${METRIC[e.reading?.metric]||'可见指标'}：${e.reading?valueOf(e.reading):'—'}`;case 'metric_unavailable':return `${METRIC[e.metric]||'指标'} 暂不可见`;case 'boss_identified':return `识别到 Boss · ${e.boss}`;case 'boss_name_unavailable':return 'Boss 名称未确认';case 'prompt_observed':return `可见机制提示 · ${e.prompt}`;case 'mechanic_detected':return `机制识别 · ${e.boss} · ${e.prompt}${e.reading?' · '+valueOf(e.reading):''}`;case 'prompt_unavailable':return '机制提示暂不可见';case 'prediction_audit_started':return '本场启用预警核对';case 'encounter_context_observed':return `可见确认副本 · ${e.context?.encounter} · ${e.context?.players} 人 · ${e.context?.difficulty}`;case 'encounter_context_invalidated':return '本场上下文冲突 · 停用跨场估算';case 'prediction_issued':return `估算预警 · ${e.prompt}`;case 'prediction_resolved':return `预警对照 · ${e.prompt} · ${({observed:'有画面佐证',expired_unconfirmed:'到期未确认',interrupted:'观察中断'})[e.outcome]||'无法确认'}`;case 'phase_observed':return `可见阶段 · ${e.phase}`;case 'calibration_snapshot':return `本机历史候选 · ${e.boss} · ${e.learned_triggers} 条`;default:return '未知事件'}}
export function hpSegments(events){let segments=[],current=[],source=null;const flush=()=>{if(current.length)segments.push(current);current=[];source=null;};for(const e of events||[]){if(e.kind==='capture_paused'||e.kind==='capture_unavailable'||e.kind==='scene_left'||e.kind==='boss_name_unavailable'||e.kind==='boss_identified'||(e.kind==='metric_unavailable'&&['boss_hp_tenths','boss_bar_fill_tenths'].includes(e.metric)))flush();if(e.kind==='metric_observed'&&['boss_hp_tenths','boss_bar_fill_tenths'].includes(e.reading?.metric)){if(current.length&&(source!==e.reading.metric||e.elapsed_ms-current.at(-1)[0]>5000))flush();source=e.reading.metric;current.push([e.elapsed_ms,e.reading.value/10]);}}flush();return segments}
function HealthChart({events,elapsed}){const segments=hpSegments(events);if(!segments.length)return <p className="note">未确认 Boss 血条或明确血量数字，不绘制曲线。</p>;const width=520,height=118,maxTime=Math.max(elapsed||0,...segments.flat().map(x=>x[0]),1);const x=t=>38+t/maxTime*(width-54),y=v=>8+(100-v)/100*(height-30);return <div className="timeline-chart"><div className="listhead"><strong>Boss 血条 / 血量观察</strong><small>视觉估算与明确数值分开 · 缺失处断开</small></div><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Boss 血条 / 血量观察曲线">{[100,50,0].map(v=><g key={v}><text x="2" y={y(v)+3} fontSize="10" fill="currentColor">{v}%</text><line x1="38" y1={y(v)} x2={width-16} y2={y(v)} stroke="currentColor" opacity=".17"/></g>)}{segments.map((seg,i)=><g key={i}>{seg.length>1&&<polyline points={seg.map(([t,v])=>`${x(t)},${y(v)}`).join(' ')} stroke="#66cc9c" strokeWidth="2" fill="none"/>}{seg.map(([t,v],j)=><circle key={j} cx={x(t)} cy={y(v)} r="3" fill="#66cc9c"><title>{duration(t)} · {v.toFixed(1)}%</title></circle>)}</g>)}<text x="38" y={height-3} fontSize="10" fill="currentColor">00:00</text><text x={width-16} y={height-3} fontSize="10" textAnchor="end" fill="currentColor">{duration(maxTime)}</text></svg></div>}

const EMPTY_EVENTS=[];
export function TimelinePanel({native,status}){
 const [history,setHistory]=useState([]),[selected,setSelected]=useState('live'),[record,setRecord]=useState(null),[liveRecord,setLiveRecord]=useState(null),[filter,setFilter]=useState('all'),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[loadNotice,setLoadNotice]=useState(''),[all,setAll]=useState(false);
 const live=selected==='live', summary=live?status.session:record?.summary;
 const recent=status.recent_events||EMPTY_EVENTS;
 const sessionId=status.session?.id;
 const events=useMemo(()=>live?mergeTimelineTail(liveRecord,recent,status.session):record?.events||EMPTY_EVENTS,[live,liveRecord,recent,status.session,record]);
 const id=live?sessionId:selected;
 const schemaVersion=live?(liveRecord?.summary?.id===id?liveRecord?.schema_version??null:null):record?.schema_version;
 const complete=Boolean(summary&&events.length>=summary.event_count&&!(summary.dropped_events>0));
 const latestBoundary=recent.findLast(e=>e.kind==='session_stopped'||e.kind==='capture_paused'||(e.kind==='scene_left'&&e.scene==='combat'))?.seq??0;
 const tailGap=Boolean(live&&summary&&events.length<summary.event_count-(summary.dropped_events||0));
 const needsSnapshot=native&&live&&Boolean(sessionId)&&(tailGap||Boolean(summary?.ended_at_ms));
 async function refresh(){if(!native)return;try{setHistory(await invoke('companion_history'))}catch(e){setNotice(String(e))}}
 useEffect(()=>{refresh();},[native,sessionId,status.enabled]);
 useEffect(()=>{
   if(!needsSnapshot)return;
   let valid=true;
   invoke('companion_session',{id:sessionId}).then(s=>{if(valid){setLiveRecord(s);setLoadNotice('');}}).catch(()=>{if(valid)setLoadNotice('无法读取完整会话，先显示仍在本机的最近观察。');});
   return ()=>{valid=false;};
 },[needsSnapshot,sessionId,latestBoundary,summary?.ended_at_ms]);
 async function choose(value){
   setSelected(value);setRecord(null);setAll(value!=='live');setNotice('');setLoadNotice('');
   if(value==='live'||!native)return;
   setBusy(true);
   try{setRecord(await invoke('companion_session',{id:value}));}catch(e){setNotice(String(e));}finally{setBusy(false);}
 }
 async function full(){if(!native||!id)return;setBusy(true);try{setLiveRecord(await invoke('companion_session',{id}));setAll(true);setLoadNotice('');}catch(e){setNotice(String(e));}finally{setBusy(false);}}
 async function save(format){if(!native||!id)return;setBusy(true);setNotice('');try{const path=await invoke('companion_export',{id,format});setNotice(`已保存到下载目录：${path.split(/[\\/]/).pop()}`);}catch(e){setNotice(String(e));}finally{setBusy(false);}}
 async function copy(){if(!native||!id)return;setBusy(true);try{const s=await invoke('companion_session',{id});await writeText(JSON.stringify(s,null,2));setNotice('已复制完整时间轴 JSON。');}catch(e){setNotice(String(e));}finally{setBusy(false);}}
 const shown=useMemo(()=>events.filter(e=>filter==='all'||(filter==='scene'&&e.kind.startsWith('scene_'))||
  (filter==='metric'&&(e.kind.startsWith('metric_')||e.kind.startsWith('boss_')||e.kind.startsWith('prompt_')))||
  (filter==='mechanic'&&(e.kind.startsWith('prediction_')||e.kind.startsWith('encounter_context_')||e.kind==='mechanic_detected'||e.kind==='phase_observed'||e.kind==='calibration_snapshot'))||
  (filter==='capture'&&(e.kind.startsWith('capture_')||e.kind.startsWith('session_')))),[events,filter]);
 const liveHistory=history.filter(h=>h.id!==sessionId);
 return <section className="companion-history timeline-panel"><div className="listhead"><div><div className="eyebrow">LOCAL REPLAY · 只读观察</div><h3>战斗 / 场景时间轴</h3></div><Action className="subtle" onClick={refresh} disabled={!native||busy}>刷新历史</Action></div>
 <div className="timeline-control"><select aria-label="选择记录会话" value={selected} disabled={busy} onChange={e=>choose(e.target.value)}><option value="live">本次会话</option>{liveHistory.map(h=><option key={h.id} value={h.id}>{new Date(h.started_at_ms).toLocaleString()} · {h.ended_at_ms?'已结束':'未正常结束'} · {h.event_count} 事件</option>)}</select></div>
 <BattleReview summary={summary} events={events} schemaVersion={schemaVersion} complete={complete} copyText={writeText} canCopy={native&&!busy}/>
 {loadNotice&&live&&tailGap&&<p className="note" role="status">{loadNotice}</p>}
 <div className="timeline-control"><select aria-label="时间轴筛选" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">全部事件</option><option value="scene">场景变化</option><option value="metric">HUD 指标</option><option value="mechanic">机制 / 预警</option><option value="capture">连接 / 中断</option></select></div>
 {summary?<><div className="companion-metrics timeline-summary"><div><span>会话时长</span><b>{duration(summary.elapsed_ms)}</b></div><div><span>有效采样间隔</span><b>{duration(summary.sampled_ms)}</b></div><div><span>确认战斗观察</span><b>{duration(summary.combat_observed_ms)}</b></div></div><p className="note">{summary.samples} 个有效采样 · {summary.event_count} 条事件{summary.dropped_events?` · 已越过容量边界 ${summary.dropped_events} 条`:''}。确认战斗观察不是实际战斗总时长。</p><HealthChart events={events} elapsed={summary.elapsed_ms}/>{live&&summary.event_count>100&&<Action className="subtle" disabled={busy||!native} onClick={full}>{all?'刷新完整记录':'查看本次完整记录'}</Action>}</>:null}
 {shown.length?<ol className="timeline-events">{[...shown].reverse().slice(0,all||!live?2000:100).map(e=><li key={e.seq} className={e.kind.startsWith('capture_')?'capture-event':''}><time>+{duration(e.elapsed_ms)}</time><span>{eventLabel(e)}</span></li>)}</ol>:<p className="note">{summary?'没有符合筛选条件的事件。':'启动 Companion 后开始自动记录，历史会保存在本机。'}</p>}
 {shown.length>(all||!live?2000:100)&&<p className="note">原始列表只展示最近事件；导出包含所有已保留事件。</p>}
 <div className="timeline-control"><Action className="subtle" disabled={!native||!id||busy} onClick={()=>save('csv')}>导出 CSV</Action><Action className="subtle" disabled={!native||!id||busy} onClick={()=>save('json')}>导出 JSON</Action><Action className="subtle" disabled={!native||!id||busy} onClick={copy}>复制 JSON</Action></div>{notice&&<p role="status" className="note">{notice}</p>}{status.storage_error&&<p role="alert" className="warning">本地存储失败：{status.storage_error}。当前内存记录仍可复制。</p>}<p className="note">不保存截图或原始 OCR 文字；只保存已观察到的场景、指标、估算预警和采集中断。未观察到的技能、伤害、队友或 Buff 不会凭空补全。</p></section>;
}
