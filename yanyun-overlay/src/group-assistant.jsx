import {Action,Surface} from './astryx-primitives.jsx';
import React,{useEffect,useRef,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {writeText} from '@tauri-apps/plugin-clipboard-manager';
import {fetch as nativeFetch} from '@tauri-apps/plugin-http';
import {parseShareCode,signupUrl,loadSharedGrouping,manualGrouping,localStart,groupingCountdown,canRecruit,expiredRecruitment,buildRecruit,buildJoin,GROUP_STATUSES} from './group-assistant-core.mjs';
import './group-assistant.css';
import {AccountGroups} from './group-account.jsx';

export function GroupAssistantPanel({native=false, fetcher, copyText, openSignup, account}={}) {
 const [mode,setMode]=useState(native?'account':'share'),[link,setLink]=useState(''),[share,setShare]=useState(null);
 const [manual,setManual]=useState({title:'双十车',startsAt:'',occupied:''});
 const [requirements,setRequirements]=useState(''),[leader,setLeader]=useState(''),[role,setRole]=useState(''),[character,setCharacter]=useState('');
 const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[fetchedAt,setFetchedAt]=useState(0),[now,setNow]=useState(Date.now());
 const requestRef=useRef(null), generation=useRef(0), inFlight=useRef(false);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),15000);return()=>{clearInterval(timer);generation.current++;requestRef.current?.abort()}},[]);
 const sourceCode=parseShareCode(link);
 const group=mode==='share'&&share?.code===sourceCode?share:mode==='manual'?manualGrouping(manual):null;
 const ready=canRecruit(group,now);
 const recruit=buildRecruit(group,{requirements,leader,now});
 const recruitShare=buildRecruit(group,{requirements,leader,link:true,now});
 const join=buildJoin(group,{role,character,now});
 function invalidate(){generation.current++;requestRef.current?.abort();requestRef.current=null;inFlight.current=false;setBusy(false);setShare(null);setFetchedAt(0);setError('');setMessage('')}
 function editLink(value){invalidate();setLink(value)}
 function switchMode(value){invalidate();setMode(value)}
 async function refresh(){
  if(inFlight.current)return;
  setMessage('');setError('');
  if(!sourceCode){setError('请填写已有车队的 yanyun.app/c/…、/s/… 分享链接，或 7 位分享码。');return}
  if(!native&&!fetcher){setError('网页版预览不直接同步，桌面版可读取；也可切换手填模式。');return}
  const version=++generation.current, controller=new AbortController();requestRef.current=controller;inFlight.current=true;setBusy(true);setShare(null);setFetchedAt(0);
  const timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const data=await loadSharedGrouping(fetcher||nativeFetch,sourceCode,{signal:controller.signal});
   if(generation.current!==version)return;
   setShare(data);setFetchedAt(Date.now());setNow(Date.now());setMessage('已同步公开报名摘要；游戏内实际队伍人数可能不同。');
  }catch(e){
   if(generation.current===version)setError(controller.signal.aborted?'报名服务请求超时，请重试。':String(e?.message||e));
  }finally{clearTimeout(timeout);if(generation.current===version){setBusy(false);inFlight.current=false;requestRef.current=null}}
 }
 async function copy(value){
  if(!value)return;
  try{
   if(copyText)await copyText(value);else if(native)await writeText(value);else await navigator.clipboard.writeText(value);
   setMessage('已复制到剪贴板，请自行粘贴、发送或申请入队。');setError('');
  }catch{setError('复制失败，请选中下方喊话文本手动复制。')}
 }
 async function open(){
  try{
   if(openSignup)await openSignup(mode==='share'?sourceCode:null);
   else if(native)await invoke('companion_open_grouping',{code:mode==='share'?sourceCode:null});
   else window.open(signupUrl(mode==='share'?sourceCode:null),'_blank','noopener,noreferrer');
   setMessage('已请求打开报名页面，登录与报名由你在网页上完成。');setError('');
  }catch{setError('打开失败，可复制报名链接后在浏览器打开。')}
 }
 return <section className="group-assistant" aria-label="双十组队助手">
  <div className="listhead"><div><div className="eyebrow">GROUP · 双十</div><h2>双十组队助手</h2></div><Action className="subtle" onClick={open}>打开报名 ↗</Action></div>
  <p className="note">同步自己的百业报名，或查看公开报名摘要。只读数据，不发送游戏消息、不点击进组。</p>
  <div className="ga-actions ga-mode"><Action aria-pressed={mode==='account'} onClick={()=>switchMode('account')}>我的百业</Action><Action aria-pressed={mode==='share'} onClick={()=>switchMode('share')}>报名链接</Action><Action aria-pressed={mode==='manual'} onClick={()=>switchMode('manual')}>离线手填</Action></div>
  {mode==='account'?<AccountGroups native={native} account={account} copyText={copyText}/>:<>
  {mode==='share'?<div className="ga-row">
   <label>车队分享链接／分享码<input aria-label="车队分享链接" value={link} placeholder="https://yanyun.app/c/…" onChange={e=>editLink(e.target.value)} maxLength={512}/></label>
   <Action className="primary" disabled={!sourceCode||busy} onClick={refresh}>{busy?'正在同步…':'读取报名'}</Action>
   {sourceCode&&<Action className="subtle" onClick={()=>copy(signupUrl(sourceCode))}>复制报名链接</Action>}
  </div>:<div className="ga-row">
   <label>标题<input aria-label="车队标题" value={manual.title} onChange={e=>setManual(x=>({...x,title:e.target.value}))} maxLength={100}/></label>
   <label>计划开车时间<input aria-label="计划开车时间" placeholder="例如 今晚 8:30" value={manual.startsAt} onChange={e=>setManual(x=>({...x,startsAt:e.target.value}))} maxLength={80}/></label>
   <label>已报人数（0-10）<input aria-label="已报人数" type="number" min="0" max="10" step="1" value={manual.occupied} onChange={e=>setManual(x=>({...x,occupied:e.target.value}))}/></label>
  </div>}
  {group?<div className="ga-card">
   <h3>{group.title}</h3>
   <p>{group.guildName&&group.guildName+' · '}{localStart(group.startsAt)} · <strong>{GROUP_STATUSES[group.status]}</strong></p>
   <p><strong>已报 {group.occupied}/10</strong> · {group.occupied===10?'满人':'剩余 '+(10-group.occupied)+' 位'}</p>
   {group.source==='share'&&<p className="note">{groupingCountdown(group.startsAt,now)}{fetchedAt&&' · 同步时间 '+new Date(fetchedAt).toLocaleTimeString('zh-CN')}</p>}
   {group.seats&&<div className="ga-grid" aria-label="公开座位占用">{group.seats.map((taken,i)=><span key={i} className={'ga-seat'+(taken?' occupied':'')}>{i+1} {taken?'已报':'空位'}</span>)}</div>}
   <p className="note">{group.source==='manual'?'手填数据，非实时报名结果。':'公开名单只包含座位是否已报，不代表游戏实际已进组。'} {!ready&&(expiredRecruitment(group,now)?'计划时间超过30分钟，请先核对并更新车队时间。':'当前不生成招募和入队喊话。')}</p>
  </div>:<p className="note">{mode==='share'?'等待读取车队。若链接无效、鉴权失败或网络异常，可切换离线手填。':'填写有效人数后即可生成喊话。'}</p>}
  {ready&&<>
   <div className="ga-row"><label>招募需求（可选）<input aria-label="招募需求" placeholder="来奶 / 来输出 / 速通" value={requirements} onChange={e=>setRequirements(e.target.value)} maxLength={80}/></label><label>车头角色（可选）<input aria-label="车头角色" value={leader} onChange={e=>setLeader(e.target.value)} maxLength={24}/></label></div>
   <label>招募喊话（游戏聊天）<textarea aria-label="招募喊话" readOnly value={recruit}/></label>
   <div className="ga-actions"><Action className="primary" onClick={()=>copy(recruit)}>一键复制喊话</Action>{group.source==='share'&&<Action onClick={()=>copy(recruitShare)}>复制喊话＋报名链接</Action>}</div>
   <div className="ga-row"><label>我的角色名（可选）<input aria-label="我的角色名" value={character} onChange={e=>setCharacter(e.target.value)} maxLength={24}/></label><label>流派／职责（可选）<input aria-label="流派职责" placeholder="例如 破竹·风 / 奶" value={role} onChange={e=>setRole(e.target.value)} maxLength={24}/></label></div>
   <label>申请入队喊话<textarea aria-label="申请入队喊话" readOnly value={join}/></label>
   <div className="ga-actions"><Action onClick={()=>copy(join)}>一键复制入队申请</Action></div>
  </>}
  </>}
  {message&&<p aria-live="polite">{message}</p>}
  {error&&<p className="ga-error" role="alert">{error}</p>}
 </section>;
}
