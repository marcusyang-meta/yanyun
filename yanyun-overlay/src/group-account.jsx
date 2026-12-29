import {Action,Surface} from './astryx-primitives.jsx';
import React,{useEffect,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {fetch as nativeFetch} from '@tauri-apps/plugin-http';
import {writeText} from '@tauri-apps/plugin-clipboard-manager';
import {createGroupAccount,accountGroupUrl,accountJoinText} from './group-account.mjs';
import {localStart,groupingCountdown,buildRecruit,canRecruit,expiredRecruitment,GROUP_STATUSES} from './group-assistant-core.mjs';

let service=null;
function accountService(){return service??=createGroupAccount({fetcher:nativeFetch,invoke,notify:async text=>{
 try{const status=await invoke('companion_status');if(status?.voice_enabled===false)return;
 const voice=new SpeechSynthesisUtterance(text);voice.lang='zh-CN';speechSynthesis.speak(voice)}catch{}
}})}
export function initializeGroupAccount(){return accountService().restore()}
export function AccountGroups({native,account,copyText}){
 const api=account||(native?accountService():null);
 const [state,setState]=useState(()=>api?.getSnapshot()||{status:'signedOut',guilds:[],groups:[]});
 const [selected,setSelected]=useState(''),[requirements,setRequirements]=useState(''),[character,setCharacter]=useState(''),[role,setRole]=useState(''),[now,setNow]=useState(Date.now()),[message,setMessage]=useState(''),[keepLogin,setKeepLogin]=useState(true);
 useEffect(()=>{const unsub=api?.subscribe(setState);if(native&&!account)void api.restore();return unsub},[api,native,account]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),10000);return()=>clearInterval(t)},[]);
 const group=state.groups.find(g=>g.id===selected)||state.groups[0];
 const stale=state.status==='error'||state.status==='syncing'||now-state.fetchedAt>15*60000;
 const canCopy=!stale&&canRecruit(group,now);
 const recruit=canCopy?buildRecruit(group,{requirements:[group.roleHint,requirements].filter(Boolean).join('，'),now}):'';
 const join=stale?'':accountJoinText(group,{character,role,now});
 async function copy(text){try{if(copyText)await copyText(text);else if(native)await writeText(text);else await navigator.clipboard.writeText(text);setMessage('已复制，请自行粘贴发送。')}catch{setMessage('复制失败，请手动复制。')}}
 async function open(g){try{if(native)await invoke('group_open_roster',{slug:g.slug,id:g.id});else window.open(accountGroupUrl(g),'_blank','noopener,noreferrer')}catch{setMessage('打开报名失败，请通过 yanyun.app 查看该车。')}}
 if(!api)return <p className="note">请在 Windows Companion 登录已有燕云百业账号，读取自己的报名数据。</p>;
 return <div className="ga-account">
 <p className="note">使用原来的燕云百业账号。通过系统浏览器 Discord 登录并明确授权只读；不会自动报名或发游戏消息。勾选记住登录后，只将刷新凭据保存到 Windows 凭据管理器（系统加密、本机当前用户）；下次启动自动恢复。未勾选或系统安全存储不可用时，仅保留本次运行。退出登录会清除保存凭据。已报名车队在原生 HUD 显示开车提醒；可选系统语音依赖 Windows 语音库，最小化时可能延迟。</p>
 {['signedOut','authorizing','restoring'].includes(state.status)?<div className="ga-actions">
 {state.status==='authorizing'?<><Action disabled>等待浏览器授权…</Action><Action onClick={()=>api.logout()}>取消</Action></>:state.status==='restoring'?<><Action disabled>正在恢复登录…</Action><Action onClick={()=>api.logout()}>取消并清除</Action></>:<><label><input type="checkbox" checked={keepLogin} onChange={e=>setKeepLogin(e.target.checked)}/>记住登录（Windows 本机）</label><Action className="primary" onClick={()=>api.login(keepLogin)}>登录并同步我的百业 ↗</Action>{state.restoreRetry&&<><Action onClick={()=>api.restore(true)}>重试自动登录</Action><Action onClick={()=>api.logout()}>清除保存的登录</Action></>}</>}
 </div>:<>
 <div className="ga-actions"><Action onClick={()=>api.sync()} disabled={state.status==='syncing'}>{state.status==='syncing'?'同步中…':'刷新报名'}</Action><Action onClick={()=>api.logout()}>退出登录</Action><span className="note">{state.remembered?'已记住登录':'仅本次登录'}</span><label><input type="checkbox" checked={!!state.voice} onChange={e=>api.setVoice(e.target.checked)}/>我的车队系统语音提醒（15/5/0分钟，可选）</label></div>
 <label>我的百业<select aria-label="我的百业" value={state.slug||''} onChange={e=>{setSelected('');setRequirements('');void api.sync(e.target.value)}} disabled={state.status==='syncing'}>{state.guilds.map(g=><option key={g.slug} value={g.slug}>{g.name}</option>)}</select></label>
 <p className="note">{state.fetchedAt?'上次同步 '+new Date(state.fetchedAt).toLocaleTimeString('zh-CN')+' · 每分钟刷新（软件开启时）':'等待读取报名'}</p>
 {state.status==='ready'&&!state.guilds.length&&<p>此账号没有可访问的百业。</p>}
 {state.status==='ready'&&state.guilds.length>0&&!state.groups.length&&<p>当前没有可见双十车。</p>}
 {state.reminder&&<p role="status" className="ga-card">🔔 {state.reminder}</p>}
 {state.groups.length>0&&<div className="ga-grid">{state.groups.map(g=><Action key={g.id} aria-pressed={group?.id===g.id} onClick={()=>{setSelected(g.id);setRequirements('')}}>{g.mine?'我的报名 · ':''}{g.title}<br/>{localStart(g.startsAt)} · {g.occupied}/10</Action>)}</div>}
 {group&&<div className="ga-card">
 <h3>{group.title} {group.mine&&'· 已报名'}</h3><p>{group.guildName} · {localStart(group.startsAt)} · {GROUP_STATUSES[group.status]}</p>
 <p><strong>{group.occupied}/10</strong> · 剩余 {10-group.occupied} 位 · 奶 {group.healers} / 输出 {group.dps}{group.unknown>0?' / 未确认 '+group.unknown:''}</p>
 <p>{groupingCountdown(group.startsAt,now)} {group.roleHint&&' · '+group.roleHint}</p>
 <div className="ga-grid">{group.seats.map((o,i)=><span className={'ga-seat'+(o?' occupied':'')} key={i}>{i+1} {o?'已报':'空位'}</span>)}</div>
 <Action onClick={()=>open(group)}>打开本车报名 ↗</Action>
 <p className="note">报名数据不代表游戏实际进组。职责建议遵循平台至少 1 奶规则；不会读取游戏内成员数据。</p>
 {stale&&<p className="ga-error">等待最新报名，暂不生成喊话。</p>}
 {expiredRecruitment(group,now)&&<p className="ga-error">计划时间超过 30 分钟，请先在报名页面核对或更新车队时间。</p>}
 {join&&<><div className="ga-row"><label>我的角色（可选）<input value={character} onChange={e=>setCharacter(e.target.value)} maxLength={24}/></label><label>职责（可选）<input value={role} onChange={e=>setRole(e.target.value)} maxLength={24}/></label></div><textarea aria-label="百业入队申请" readOnly value={join}/><div className="ga-actions"><Action onClick={()=>copy(join)}>一键复制入队申请</Action></div></>}
 {canCopy&&<><label>附加招募要求<input value={requirements} onChange={e=>setRequirements(e.target.value)} maxLength={80}/></label><textarea aria-label="百业招募喊话" readOnly value={recruit}/><div className="ga-actions"><Action className="primary" onClick={()=>copy(recruit)}>一键复制百业喊话</Action><Action onClick={()=>copy(recruit+'｜'+accountGroupUrl(group))}>复制喊话＋报名链接</Action></div></>}
 </div>}
 </>}
 {state.storageWarning&&<p role="status" className="ga-error">{state.storageWarning}</p>}{state.error&&<p role="alert" className="ga-error">{state.error}</p>}{message&&<p aria-live="polite">{message}</p>}
 </div>
}
