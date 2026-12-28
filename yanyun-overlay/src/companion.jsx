import React,{useEffect,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {TimelinePanel,valueOf} from './timeline.jsx';
import {getCurrentWindow} from '@tauri-apps/api/window';
const PHASE={off:'未开启',waiting:'等待燕云窗口',connecting:'正在连接',observing:'正在识别',stale:'画面暂未更新',error:'采集暂不可用'};
export const emptyStatus={enabled:false,phase:'off',scene:'unknown',label:'未识别当前场景',hint:'等待可识别画面',samples:0,last_sample_ms:null,processing_ms:null,observed_seconds:0,error:null,recent:[],session:null,recent_events:[],readings:[],storage_error:null};
export function CompanionPanel({native,onCodes,disabled=false}){
 const [status,setStatus]=useState(emptyStatus),[pending,setPending]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!native)return;let live=true;let busy=false;async function refresh(){if(!live||busy||document.hidden)return;busy=true;try{const s=await invoke('companion_status');if(live)setStatus(s)}catch(e){if(live)setError(String(e))}finally{busy=false}}refresh();const id=setInterval(refresh,1200);document.addEventListener('visibilitychange',refresh);return()=>{live=false;clearInterval(id);document.removeEventListener('visibilitychange',refresh)}},[native]);
 async function toggle(){if(!native||pending||disabled)return;setPending(true);setError('');try{await invoke(status.enabled?'companion_stop':'companion_start');setStatus(await invoke('companion_status'));if(!status.enabled)await getCurrentWindow().minimize()}catch(e){setError(String(e))}finally{setPending(false)}}
 async function openTools(){if(!native)return;try{await invoke('companion_open_tools')}catch(e){setError(String(e))}}
 const fresh=status.last_sample_ms!=null&&Date.now()-status.last_sample_ms<5000&&status.phase==='observing';
 return <div className="companion-page">
 <div className="heading"><div><div className="eyebrow">YANYUN COMPANION · GLOBAL</div><h1>燕云游戏助手</h1><p>在游戏里看信息，不再切来切去。</p></div><span className={'comp-status '+(status.enabled?'live':'')}>{PHASE[status.phase]||'未知状态'}</span></div>
 <section className="companion-hero"><div className="eyebrow">只读 · 本地识别 · 原生 HUD</div><h2>{status.enabled?fresh?status.label:PHASE[status.phase]:'游戏悬浮窗'}</h2><p>{status.enabled?(fresh?status.hint:status.error||'切回燕云游戏即可自动识别；切走便暂停。'):'自动发现燕云窗口并显示轻量浮窗。开启后设置窗口最小化，浮窗不接管键鼠。'}</p><button className="primary start" disabled={!native||pending||disabled} onClick={toggle}>{pending?'正在切换…':status.enabled?'停止 Companion':'开启游戏 Companion'}</button>{!native&&<p className="note">仅 Windows 桌面版支持原生 HUD 与窗口采集。</p>}{disabled&&<p className="note">等待兑换码操作结束后再启动。</p>}{error&&<p className="warning" role="alert">{error}</p>}</section>
 <div className="companion-metrics"><div><span>当前场景</span><b>{fresh?status.label:'尚未识别'}</b></div><div><span>识别样本</span><b>{status.samples||0}</b></div><div><span>最近处理时间</span><b>{fresh&&status.processing_ms!=null?status.processing_ms+' ms':'—'}</b></div></div>
 <div className="companion-tools"><section><div className="eyebrow">战斗 · 可见状态</div><h3>战斗观察</h3><p>{fresh&&status.scene==='combat'?`已识别战斗界面 ${status.observed_seconds} 秒`:'识别到战斗相关明确标签才显示状态。'}</p>{fresh&&status.readings?.length>0&&<div className="comp-visible">{status.readings.map(r=><span key={r.metric}>{r.metric==='boss_hp_tenths'?'Boss HP':r.metric==='visible_damage_total'?'总伤害':'计时'} <b>{valueOf(r)}</b></span>)}</div>}<small>不将未知或屏幕外的信息计作 DPS。</small></section><section><div className="eyebrow">配装 · 探索 · 百业</div><h3>燕云工具箱</h3><p>根据当前场景提示相关工具；完整配装和百业功能沿用网站。</p><button disabled={!native} className="subtle" onClick={openTools}>打开 yanyun.app ↗</button></section><section><div className="eyebrow">兑换 · 已有模块</div><h3>兑换码助手</h3><p>保留原有候选码和领取记录，不影响 Companion。</p><button className="subtle" onClick={onCodes}>打开兑换码</button></section></div>
 <TimelinePanel native={native} status={status}/>
 <p className="note">仅捕获处于前台、符合已知游戏标题和进程名的窗口。截图与 OCR 文本不保存、不上传。当前只识别少量明确界面标签，尚未适配全部国际服界面；若采集被系统或游戏禁止，会停止，不绕过限制。建议无边框全屏。</p>
 </div>
}
