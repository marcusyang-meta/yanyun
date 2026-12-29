import React,{useEffect,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {TimelinePanel,valueOf} from './timeline.jsx';
import {getCurrentWindow} from '@tauri-apps/api/window';
const PHASE={off:'未开启',waiting:'等待燕云窗口',connecting:'正在连接',observing:'正在识别',stale:'画面暂未更新',error:'采集暂不可用'};
export const emptyStatus={enabled:false,phase:'off',scene:'unknown',label:'未识别当前场景',hint:'等待可识别画面',samples:0,last_sample_ms:null,processing_ms:null,observed_seconds:0,error:null,recent:[],session:null,recent_events:[],readings:[],storage_error:null,boss_name:null,mechanic_prompt:null,assistant:{active:false,boss:null,observed_seconds:0,warning:null,timers:[]},voice_enabled:true,voice_pack:"energetic",voice_available:false};
export function CompanionPanel({native,onCodes,disabled=false}){
 const [status,setStatus]=useState(emptyStatus),[pending,setPending]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!native)return;const pack=localStorage.getItem('companion-voice-pack');if(pack==='english'||pack==='xiaoyan'||pack==='energetic')invoke('companion_set_voice_pack',{pack}).catch(()=>{});const saved=localStorage.getItem('companion-voice');if(saved!==null)invoke('companion_set_voice_enabled',{enabled:saved==='true'}).catch(()=>{});},[native]);
 useEffect(()=>{if(!native)return;let live=true;let busy=false;async function refresh(){if(!live||busy||document.hidden)return;busy=true;try{const s=await invoke('companion_status');if(live)setStatus(s)}catch(e){if(live)setError(String(e))}finally{busy=false}}refresh();const id=setInterval(refresh,1200);document.addEventListener('visibilitychange',refresh);return()=>{live=false;clearInterval(id);document.removeEventListener('visibilitychange',refresh)}},[native]);
 async function toggle(){if(!native||pending||disabled)return;setPending(true);setError('');try{await invoke(status.enabled?'companion_stop':'companion_start');setStatus(await invoke('companion_status'));if(!status.enabled)await getCurrentWindow().minimize()}catch(e){setError(String(e))}finally{setPending(false)}}
 async function toggleVoice(){if(!native)return;const enabled=status.voice_enabled===false;try{await invoke('companion_set_voice_enabled',{enabled});localStorage.setItem('companion-voice',String(enabled));setStatus(s=>({...s,voice_enabled:enabled}))}catch(e){setError(String(e))}}
 async function selectVoice(pack){try{await invoke('companion_set_voice_pack',{pack});localStorage.setItem('companion-voice-pack',pack);setStatus(s=>({...s,voice_pack:pack}));setError('')}catch(e){setError(String(e))}}
 async function previewVoice(){try{await invoke('companion_preview_voice');setError('')}catch(e){setError(String(e))}}
 async function openTools(){if(!native)return;try{await invoke('companion_open_tools')}catch(e){setError(String(e))}}
 const fresh=status.last_sample_ms!=null&&Date.now()-status.last_sample_ms<5000&&status.phase==='observing';
 return <div className="companion-page">
 <div className="heading"><div><div className="eyebrow">YANYUN COMPANION · GLOBAL</div><h1>燕云 Boss 助手</h1><p>机制预警、自动计时和原生战斗浮窗。</p></div><span className={'comp-status '+(status.enabled?'live':'')}>{PHASE[status.phase]||'未知状态'}</span></div>
 <section className="companion-hero"><div className="eyebrow">只读 · 本地识别 · 原生 HUD</div><h2>{status.enabled?fresh?status.label:PHASE[status.phase]:'游戏悬浮窗'}</h2><p>{status.enabled?(fresh?status.hint:status.error||'切回燕云游戏即可自动识别；切走便暂停。'):'自动发现燕云窗口并显示轻量浮窗。开启后设置窗口最小化，浮窗不接管键鼠。'}</p><button className="primary start" disabled={!native||pending||disabled} onClick={toggle}>{pending?'正在切换…':status.enabled?'停止 Companion':'开启游戏 Companion'}</button>{!native&&<p className="note">仅 Windows 桌面版支持原生 HUD 与窗口采集。</p>}{disabled&&<p className="note">等待兑换码操作结束后再启动。</p>}{error&&<p className="warning" role="alert">{error}</p>}</section>
 <RaidAssistantPanel native={native} status={status} fresh={fresh} onToggleVoice={toggleVoice} onSelectVoice={selectVoice} onPreviewVoice={previewVoice}/>
 <div className="companion-metrics"><div><span>当前场景</span><b>{fresh?status.label:'尚未识别'}</b></div><div><span>识别样本</span><b>{status.samples||0}</b></div><div><span>最近处理时间</span><b>{fresh&&status.processing_ms!=null?status.processing_ms+' ms':'—'}</b></div></div>
 <div className="companion-tools"><section><div className="eyebrow">战斗 · 可见状态</div><h3>战斗观察</h3><p>{fresh&&status.scene==='combat'?`${status.boss_name||'Boss 名称未确认'} · 已观察 ${status.observed_seconds} 秒`:'检测到稳定 Boss 血条或明确战斗标签时显示状态。'}</p>{fresh&&status.readings?.length>0&&<div className="comp-visible">{status.readings.map(r=><span key={r.metric}>{{boss_hp_tenths:'Boss HP',boss_bar_fill_tenths:'Boss 血条估算',visible_damage_total:'总伤害',battle_clock_seconds:'战斗计时',visible_timer_seconds:'画面计时'}[r.metric]||'可见指标'} <b>{valueOf(r)}</b></span>)}</div>}{fresh&&status.mechanic_prompt&&<p className="note">可见机制提示：{status.mechanic_prompt}</p>}<small>血条比例是像素估算，不等于精确 HP；缺失时不显示猜测。</small></section><section><div className="eyebrow">配装 · 探索 · 百业</div><h3>燕云工具箱</h3><p>根据当前场景提示相关工具；完整配装和百业功能沿用网站。</p><button disabled={!native} className="subtle" onClick={openTools}>打开 yanyun.app ↗</button></section><section><div className="eyebrow">兑换 · 已有模块</div><h3>兑换码助手</h3><p>保留原有候选码和领取记录，不影响 Companion。</p><button className="subtle" onClick={onCodes}>打开兑换码</button></section></div>
 <TimelinePanel native={native} status={status}/>
 <p className="note">仅捕获处于前台、符合已知游戏标题和进程名的窗口。截图与 OCR 文本不保存、不上传。使用原生血条几何识别，OCR 辅助已知 Boss 名称、提示和计时，尚未实测全部国际服界面；若采集被系统或游戏禁止，会停止，不绕过限制。建议无边框全屏。</p>
 </div>
}

export function RaidAssistantPanel({native,status,fresh,onToggleVoice,onSelectVoice,onPreviewVoice}) {
 const raid=fresh&&status.assistant?.active?status.assistant:null;
 return (
 <section className="raid-assistant"><div className="raid-head"><div><div className="eyebrow">BOSS ASSISTANT · 机制预警</div><h2>{raid?.boss||'自动识别 Boss'}</h2></div><button className="subtle" disabled={!native} onClick={onToggleVoice}>{status.voice_enabled===false?'语音关闭 · 开启':'语音开启 · 静音'}</button></div>
 <p>{raid?`已观察 ${raid.observed_seconds||0} 秒${raid.phase?' · 阶段：'+raid.phase:''}`:'开启后切回游戏，自动识别可见 Boss 名称和已配置的机制。'}</p>
 {raid?.group_pack?<p className="note">匹配团本模块：{raid.group_pack}（并非已识别当前副本或难度）</p>:raid?.boss?<p className="note">该 Boss 暂未配置 5 / 10 人模块，不猜测机制。</p>:null}
 {raid?.warning&&<div className={'raid-warning '+(raid.warning.estimated?'estimated':'observed')} role="status"><span>{raid.warning.source==='health'?'血量估算预警':raid.warning.estimated?'时间估算预警':'画面机制'}</span><strong>{raid.warning.text}</strong><small>{raid.warning.cue}</small></div>}
 {raid?.next_phase_hint&&<p className="note">{raid.next_phase_hint}（依据已出现的阶段）</p>}
 {raid?.learned_triggers>0&&<p className="note">本机历史校准：{raid.learned_triggers} 条时间/血量候选规律</p>}
 {raid?.timers?.length>0?<div className="raid-timers">{raid.timers.map(t=><div className="raid-timer" key={t.cue}><div className="raid-timer-fill" style={{width:Math.min(100,Math.max(0,(t.remaining_permille||0)/10))+'%'}}/><span>≈ {t.cue}{t.source==='phase'?' · 机制窗口':''}</span><b>{t.health?`HP ${(t.health[0]/10).toFixed(1)}% → ${(t.health[1]/10).toFixed(1)}%`:`${t.remaining_seconds}s`}</b></div>)}</div>:<p className="note">等待已知阶段或稳定的本机战斗历史。至少三次可比较完整战斗后才能自动学习不同血量/时间触发；重复机制也可在当前战斗内估算。</p>}
 <div className="voice-controls"><label>语音包 <select aria-label="语音包" value={status.voice_pack||'energetic'} disabled={!native} onChange={e=>onSelectVoice?.(e.target.value)}><option value="energetic">热血小燕 · 默认战斗语音</option><option value="xiaoyan">软萌小燕 · 轻柔语音</option><option value="english">系统英文语音</option></select></label><button className="subtle" disabled={!native} onClick={onPreviewVoice}>试听小燕</button></div>
 <small>{status.enabled&&status.voice_available===false?'语音尚未确认可用，仍显示视觉预警。':status.voice_pack==='english'?'使用本机 Windows 英文语音。':'小燕语音文件内置，离线播放，无需中文语音库。'} 当前机制来自可见文字；≈ 血量及时间为估算。副本难度未自动确认。</small></section>
 );
}
