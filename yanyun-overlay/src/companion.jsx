import {Action,Surface} from './astryx-primitives.jsx';
import React,{useEffect,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {TimelinePanel,valueOf} from './timeline.jsx';
import {PacketMonitorPanel} from './packet-monitor.jsx';
import {guides,packAliases} from './raid-guide-content.mjs';
import {getCurrentWindow} from '@tauri-apps/api/window';
const bossTitle=b=>guides[b]?.zh||b;
const dungeonTitle=d=>packAliases[d]?packAliases[d]+' · '+d:d;
const PHASE={off:'未开启',waiting:'等待燕云窗口',connecting:'正在连接',observing:'正在识别',stale:'画面暂未更新',error:'采集暂不可用'};
export const emptyStatus={enabled:false,phase:'off',scene:'unknown',label:'未识别当前场景',hint:'等待可识别画面',samples:0,last_sample_ms:null,processing_ms:null,observed_seconds:0,error:null,recent:[],session:null,recent_events:[],readings:[],storage_error:null,boss_name:null,mechanic_prompt:null,assistant:{active:false,boss:null,observed_seconds:0,warning:null,timers:[]},voice_enabled:true,voice_pack:"energetic",voice_available:false};
export function CompanionPanel({native,onCodes,onGuide,disabled=false}){
 const [status,setStatus]=useState(emptyStatus),[pending,setPending]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!native)return;let live=true;invoke('companion_status').then(s=>{if(!live||s.enabled)return;const pack=localStorage.getItem('companion-voice-pack');if(pack==='english'||pack==='xiaoyan'||pack==='energetic')invoke('companion_set_voice_pack',{pack}).catch(()=>{});const saved=localStorage.getItem('companion-voice');if(saved!==null)invoke('companion_set_voice_enabled',{enabled:saved==='true'}).catch(()=>{});}).catch(()=>{});return()=>{live=false};},[native]);
 useEffect(()=>{if(!native)return;let live=true;let busy=false;async function refresh(){if(!live||busy||document.hidden)return;busy=true;try{const s=await invoke('companion_status');if(live){setStatus(s);if(s.enabled&&typeof s.voice_enabled==='boolean')localStorage.setItem('companion-voice',String(s.voice_enabled));}}catch(e){if(live)setError(String(e))}finally{busy=false}}refresh();const id=setInterval(refresh,1200);document.addEventListener('visibilitychange',refresh);return()=>{live=false;clearInterval(id);document.removeEventListener('visibilitychange',refresh)}},[native]);
 async function toggle(){if(!native||pending||disabled)return;setPending(true);setError('');try{await invoke(status.enabled?'companion_stop':'companion_start');setStatus(await invoke('companion_status'));if(!status.enabled)await getCurrentWindow().minimize()}catch(e){setError(String(e))}finally{setPending(false)}}
 async function toggleVoice(){if(!native)return;const enabled=status.voice_enabled===false;try{await invoke('companion_set_voice_enabled',{enabled});localStorage.setItem('companion-voice',String(enabled));setStatus(s=>({...s,voice_enabled:enabled}))}catch(e){setError(String(e))}}
 async function selectVoice(pack){try{await invoke('companion_set_voice_pack',{pack});localStorage.setItem('companion-voice-pack',pack);setStatus(s=>({...s,voice_pack:pack}));setError('')}catch(e){setError(String(e))}}
 async function previewVoice(){try{await invoke('companion_preview_voice');setError('')}catch(e){setError(String(e))}}
 async function openTools(){if(!native)return;try{await invoke('companion_open_tools')}catch(e){setError(String(e))}}
 const fresh=status.last_sample_ms!=null&&Date.now()-status.last_sample_ms<5000&&status.phase==='observing';
 return <div className="companion-page">
 <div className="heading"><div><div className="eyebrow">YANYUN COMPANION · GLOBAL</div><h1>燕云 Boss 助手</h1><p>机制预警、自动计时和原生战斗浮窗。</p></div><span className={'comp-status '+(status.enabled?'live':'')}>{PHASE[status.phase]||'未知状态'}</span></div>
 <Surface className="companion-hero"><div className="eyebrow">只读 · 本地识别 · 原生 HUD</div><h2>{status.enabled?fresh?status.label:PHASE[status.phase]:'游戏悬浮窗'}</h2><p>{status.enabled?(fresh?status.hint:status.error||'切回燕云游戏即可自动识别；切走便暂停。'):'自动发现燕云窗口并显示轻量浮窗。开启后设置窗口最小化，浮窗不接管键鼠。'}</p><Action className="primary start" disabled={!native||pending||disabled} onClick={toggle}>{pending?'正在切换…':status.enabled?'停止 Companion':'开启游戏 Companion'}</Action>{!native&&<p className="note">仅 Windows 桌面版支持原生 HUD 与窗口采集。</p>}{disabled&&<p className="note">等待兑换码操作结束后再启动。</p>}{error&&<p className="warning" role="alert">{error}</p>}</Surface>
 <Surface className="quick-controls"><div className="eyebrow">快捷操作 · 游戏前台</div><h3>不离开游戏的快捷键</h3><p>Ctrl + Alt + F9：显示/隐藏 HUD（{status.hud_visible===false?'已隐藏':'已显示'}） · Ctrl + Alt + F10：语音静音/开启。</p><small>{status.enabled&&status.hud_hotkey_available&&status.voice_hotkey_available?'两组快捷键已注册。':status.enabled?'游戏前台时自动注册；冲突时不抢占其他应用快捷键。':'开启 Companion 后，切回游戏即可使用；切走或停止时释放。'}</small></Surface>
 {status.group_reminder&&<p className="note" role="status">下一已报名车队：{status.group_reminder.title} · {status.group_reminder.due?'计划时间已到':`${status.group_reminder.minutes_until} 分钟后`}</p>}
 <RaidAssistantPanel native={native} status={status} fresh={fresh} onToggleVoice={toggleVoice} onSelectVoice={selectVoice} onPreviewVoice={previewVoice} onGuide={onGuide}/>
 <div className="companion-metrics"><div><span>当前场景</span><b>{fresh?status.label:'尚未识别'}</b></div><div><span>识别样本</span><b>{status.samples||0}</b></div><div><span>最近处理时间</span><b>{fresh&&status.processing_ms!=null?status.processing_ms+' ms':'—'}</b></div></div>
 <div className="companion-tools"><section><div className="eyebrow">战斗 · 可见状态</div><h3>战斗观察</h3><p>{fresh&&status.scene==='combat'?`${bossTitle(status.boss_name||status.visible_boss)||'Boss 名称未确认'} · 已观察 ${status.observed_seconds} 秒`:'检测到稳定 Boss 血条或明确战斗标签时显示状态。'}</p>{fresh&&status.readings?.length>0&&<div className="comp-visible">{status.readings.map(r=><span key={r.metric}>{{boss_hp_tenths:'Boss HP',boss_bar_fill_tenths:'Boss 血条估算',visible_damage_total:'总伤害',battle_clock_seconds:'战斗计时',visible_timer_seconds:'画面计时'}[r.metric]||'可见指标'} <b>{valueOf(r)}</b></span>)}</div>}{fresh&&status.mechanic_prompt&&<p className="note">可见机制提示：{status.mechanic_prompt}</p>}<small>血条比例是像素估算，不等于精确 HP；缺失时不显示猜测。</small></section><section><div className="eyebrow">配装 · 探索 · 百业</div><h3>燕云工具箱</h3><p>根据当前场景提示相关工具；完整配装和百业功能沿用网站。</p><Action disabled={!native} className="subtle" onClick={openTools}>打开 yanyun.app ↗</Action></section><section><div className="eyebrow">兑换 · 已有模块</div><h3>兑换码助手</h3><p>保留原有候选码和领取记录，不影响 Companion。</p><Action className="subtle" onClick={onCodes}>打开兑换码</Action></section></div>
 <PacketMonitorPanel native={native} disabled={disabled}/>
 <TimelinePanel native={native} status={status}/>
 <p className="note">仅捕获处于前台、符合已知游戏标题和进程名的窗口。截图与 OCR 文本不保存、不上传。使用原生血条几何识别，OCR 辅助已知 Boss 名称、提示和计时，尚未实测全部国际服界面；若采集被系统或游戏禁止，会停止，不绕过限制。数据包监控是独立的只读入站通道，用于更完整的战斗统计与 Buff/动作监控，不计入画面识别结果。建议无边框全屏。</p>
 </div>
}

export function RaidAssistantPanel({native,status,fresh,onToggleVoice,onSelectVoice,onPreviewVoice,onGuide}) {
 const raid=fresh&&status.assistant?.active?status.assistant:null;
 const visible=fresh?status.visible_boss:null;
 const last=!fresh&&status.last_visible_boss?status.last_visible_boss:null;
 const target=raid?.boss||visible||last;
 const actualDungeon=fresh?status.visible_dungeon:null;
 const matchedDungeon=fresh?status.matched_dungeon:null;
 return (
 <Surface className="raid-assistant"><div className="raid-head"><div><div className="eyebrow">BOSS ASSISTANT · 机制预警</div><h2>{target?bossTitle(target):'自动识别 Boss'}</h2>{target&&bossTitle(target)!==target&&<small>{target}</small>}</div><Action className="subtle" disabled={!native} onClick={onToggleVoice}>{status.voice_enabled===false?'语音关闭 · 开启':'语音开启 · 静音'}</Action></div>
 <p>{raid?`已观察 ${raid.observed_seconds||0} 秒${raid.phase?' · 阶段：'+raid.phase:''}`:visible?'已识别画面目标，等待战斗证据；不会提前启动计时。':last?'最近识别目标（已暂停；不是当前战斗状态）。':'开启后切回游戏，自动识别可见 Boss 名称和已配置的机制。'}</p>
 {actualDungeon&&<p className="note">画面可见副本：{dungeonTitle(actualDungeon)}（人数与难度需另行确认）</p>}
 {!actualDungeon&&matchedDungeon&&<p className="note">对应攻略：{dungeonTitle(matchedDungeon)} · 根据 Boss 匹配，实际副本未确认。</p>}
 {fresh&&status.game_ocr_language&&<p className="note">游戏文字识别：{status.game_ocr_language==='zh'?'中文':'英文'}（根据游戏画面自动判断）</p>}
 {fresh&&status.chinese_ocr_available===false&&<p className="note">当前 Windows 未提供可用中文 OCR；中文名称可能无法识别。</p>}
 {raid?.group_pack&&!matchedDungeon?<p className="note">匹配团本模块：{raid.group_pack}（并非已识别当前副本或难度）</p>:raid?.boss&&!raid.group_pack?<p className="note">该 Boss 暂未配置 5 / 10 人模块，不猜测机制。</p>:null}
 {raid?.encounter_context?<p className="note">本场可见确认：{raid.encounter_context.encounter} · {raid.encounter_context.players} 人 · {raid.encounter_context.difficulty}。只使用完全相同上下文的历史。</p>:raid?<p className="note">实际副本人数 / 难度未确认：不使用跨场历史预警，本场可见机制及重复间隔估算照常。</p>:null}
 {raid?.warning&&<div className={'raid-warning '+(raid.warning.estimated?'estimated':'observed')} role="status"><span>{raid.warning.source==='health'?'血量估算预警':raid.warning.estimated?'时间估算预警':'画面机制'}</span><strong>{raid.warning.text}</strong><small>{raid.warning.cue}</small></div>}
 {raid?.next_phase_hint&&<p className="note">{raid.next_phase_hint}（依据已出现的阶段）</p>}
 {raid?.learned_triggers>0&&<p className="note">本机历史校准：{raid.learned_triggers} 条时间/血量候选规律</p>}
 {raid?.timers?.length>0?<div className="raid-timers">{raid.timers.map(t=><div className="raid-timer" key={t.cue}><div className="raid-timer-fill" style={{width:Math.min(100,Math.max(0,(t.remaining_permille||0)/10))+'%'}}/><span>≈ {t.cue}{t.source==='phase'?' · 机制窗口':''}</span><b>{t.health?`HP ${(t.health[0]/10).toFixed(1)}% → ${(t.health[1]/10).toFixed(1)}%`:`${t.remaining_seconds}s`}</b></div>)}</div>:<p className="note">等待已知阶段或稳定的本机战斗历史。相同可见副本、人数、难度至少三次可比较完整战斗后，才可自动学习血量/时间候选；未知上下文仅保留复盘和本场重复估算。</p>}
 {onGuide&&<Action className="subtle" onClick={()=>onGuide(target||null)}>{target?'查看此 Boss 攻略':'打开副本攻略库'}</Action>}
 <div className="voice-controls"><label>语音包 <select aria-label="语音包" value={status.voice_pack||'energetic'} disabled={!native} onChange={e=>onSelectVoice?.(e.target.value)}><option value="energetic">热血小燕 · 默认战斗语音</option><option value="xiaoyan">软萌小燕 · 轻柔语音</option><option value="english">系统英文语音</option></select></label><Action className="subtle" disabled={!native} onClick={onPreviewVoice}>试听小燕</Action></div>
 <small>{status.enabled&&status.voice_available===false?'语音尚未确认可用，仍显示视觉预警。':status.voice_pack==='english'?'使用本机 Windows 英文语音。':'小燕语音文件内置，离线播放，无需中文语音库。'} 当前机制来自可见文字；≈ 血量及时间为估算。实际副本人数/难度只根据明确可见文本确认，不从 Boss 名称猜测。</small></Surface>
 );
}
