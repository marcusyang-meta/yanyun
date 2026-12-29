import React,{useEffect,useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {isTauri,invoke} from '@tauri-apps/api/core';
import {getCurrentWindow,LogicalSize} from '@tauri-apps/api/window';
import {writeText} from '@tauri-apps/plugin-clipboard-manager';
import {fetch as nativeFetch} from '@tauri-apps/plugin-http';
import {blankState,blankFixtureState,normalizeState,allCodes,queue,currentCode,markOutcome,markCopied,undoOutcome,importText,parseActiveCodes,FEED_URL,MAX_BODY} from './core.mjs';
import {steps,validCalibration,runBatch,startBlocker,nativeReason} from './automation.mjs';
import './style.css';
import {CompanionPanel} from './companion.jsx';
import {GroupAssistantPanel} from './group-assistant.jsx';
import {initializeGroupAccount} from './group-account.jsx';
import {RaidGuidePanel} from './raid-guide.jsx';
import {PortableUpdateControl} from './portable-update.jsx';
const KEY='yanyun-codes-v1';
const native=isTauri();
const initial=()=>{try{return normalizeState(JSON.parse(localStorage.getItem(KEY)||'null'))}catch{return blankState()}};
const STATUS={pending:'待领取',redeemed:'已领取',already:'已用过',expired:'已失效',skip:'稍后处理'};
export function App({initialTab="companion"}={}){
 const [tab,setTab]=useState(initialTab);
 useEffect(()=>{if(native)void initializeGroupAccount().catch(()=>{})},[]);
 const [guideBoss,setGuideBoss]=useState(null);
 function openGuide(boss=null){setGuideBoss(boss);setTab('guide')}
 const [realState,setRealState]=useState(initial),[fixtureMode,setFixtureMode]=useState(false),[fixtureState,setFixtureState]=useState(blankFixtureState);
 const [state,setState]=fixtureMode?[fixtureState,setFixtureState]:[realState,setRealState];
 const [compact,setCompact]=useState(false),[pin,setPin]=useState(false),[busy,setBusy]=useState(false),[copying,setCopying]=useState(false),[message,setMessage]=useState(''),[input,setInput]=useState(''),[showImport,setShowImport]=useState(false),[filter,setFilter]=useState('pending'),[search,setSearch]=useState('');
 const [calibration,setCalibration]=useState({}),[autoBusy,setAutoBusy]=useState(false),[configuring,setConfiguring]=useState(false),[showAuto,setShowAuto]=useState(true),[manual,setManual]=useState(false),[permitted,setPermitted]=useState(false);
 const busyRef=useRef(false),stopRef=useRef(false),stateRef=useRef(state);
 stateRef.current=state;
 const records=allCodes(state), pending=queue(state), current=currentCode(state);
 const blocker=startBlocker({native,pending:pending.length,busy:busy||copying||autoBusy||configuring,manual,calibration,permitted,fixture:fixtureMode});
 const completed=records.filter(x=>x.status!=='pending').length;
 const filtered=records.filter(x=>(filter==='all'||x.status===filter)&&x.code.toLowerCase().includes(search.toLowerCase()));
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(realState));}catch{setMessage('无法保存本地记录，请检查磁盘权限。')}},[realState]);
 useEffect(()=>{if(tab==="codes"&&native&&(!state.syncedAt||Date.now()-Date.parse(state.syncedAt)>6*60*60*1000))sync()},[tab]);
 async function sync(){
  if(fixtureMode||busy||busyRef.current)return;setBusy(true);setMessage('正在读取公开码表…');
  try{
   if(!native)throw Error('网页版预览仅支持手动导入；桌面版才能直接同步。');
   const res=await nativeFetch(FEED_URL,{method:'GET',credentials:'omit',maxRedirections:0,connectTimeout:10000,signal:AbortSignal.timeout(17000)});
   if(!res.ok)throw Error('来源暂时不可用（'+res.status+'）');
   const length=Number(res.headers.get('content-length'));if(length>MAX_BODY)throw Error('来源数据过大');
   const html=await res.text();const feed=parseActiveCodes(html);setState(s=>({...s,feed,syncedAt:new Date().toISOString()}));setMessage('已更新 '+feed.length+' 条社区候选码；以游戏内结果为准。');
  }catch(e){setMessage(e.message||String(e))}finally{setBusy(false)}
 }
 async function copy(code){
  if(!code||copying||busyRef.current)return;setCopying(true);
  try{if(native)await writeText(code);else await navigator.clipboard.writeText(code);setState(s=>markCopied(s,code));setMessage('已复制，请在游戏中粘贴并确认。')}
  catch(e){setMessage('复制失败，请手动复制当前兑换码。')}finally{setCopying(false)}
 }
 async function mark(code,result){if(!code||copying||busyRef.current)return;setCopying(true);const nextState=markOutcome(state,code,result),next=currentCode(nextState);setState(s=>markOutcome(s,code,result));setMessage('已记录：'+STATUS[result]);try{if(next){if(native)await writeText(next.code);else await navigator.clipboard.writeText(next.code);setState(s=>markCopied(s,next.code));setMessage('已记录 '+STATUS[result]+'，下一码已复制。')}}catch{setMessage('已记录 '+STATUS[result]+'，复制下一码失败。')}finally{setCopying(false)}}
 function importCodes(){if(fixtureMode||busyRef.current)return;try{const rows=importText(input);if(!rows.length)throw Error('请粘贴有效的兑换码，每行一个。');setState(s=>({...s,manual:[...new Map([...s.manual,...rows].map(x=>[x.code,x])).values()]}));setInput('');setShowImport(false);setMessage('已导入 '+rows.length+' 条候选码。')}catch(e){setMessage(e.message)}}
 async function calibrate(step){
  if(!native||busyRef.current||configuring||busy||copying)return;setConfiguring(true);busyRef.current=true;setMessage('5 秒内切回'+(fixtureMode?'离线测试页':'获准操作的兑换界面')+'，把鼠标停在 '+steps.find(x=>x[0]===step)[1]+'，不要点击。');
  try{await invoke('companion_stop');const result=await invoke('desktop_action',{payload:{action:'capture',step,fixture:fixtureMode}});if(!result?.hwnd)throw Error(result?.reason||'校准失败');setCalibration(c=>({...c,[step]:result}));setMessage('已记录 '+steps.find(x=>x[0]===step)[1]+'；切回助手继续。')}catch(e){setMessage(String(e.message||e))}finally{busyRef.current=false;setConfiguring(false)}
 }
 async function startAuto(){
  if(blocker||busyRef.current)return;
  busyRef.current=true;stopRef.current=false;setAutoBusy(true);setMessage(manual?'切换至已校准的界面；按住 Esc 或切走窗口停止。':'正在识别当前设置或兑换弹窗；按住 Esc 或切换窗口停止。');
  try{await invoke('companion_stop');const w=getCurrentWindow();await w.setAlwaysOnTop(false);setPin(false);await w.minimize();
   let reference=null;
   const result=await runBatch({autoDiscover:!manual,codes:pending.slice(0,200).map(x=>x.code),calibration,adapter:async(code,calibration,first)=>{const reply=await invoke('desktop_action',{payload:manual?{action:'redeem',code,calibration,first,fixture:fixtureMode}:{action:'auto',code,reference,first,fixture:fixtureMode}});if(reply?.window)reference=reply.window;return reply},stopped:()=>stopRef.current,onProgress:(code,index,total)=>setMessage('正在兑换 '+(index+1)+'/'+total+'：'+code),onResult:(code,outcome)=>{const next=markOutcome(stateRef.current,code,outcome);if(!fixtureMode)localStorage.setItem(KEY,JSON.stringify(next));stateRef.current=next;setState(next)}});
   if(result.status==='complete')setMessage('自动兑换结束：已确认 '+result.count+' 码。');
   else if(result.status==='stopped')setMessage('已停止：确认 '+result.count+' 码。');
   else {setPermitted(false);setMessage('已停止：确认 '+result.count+' 码。请先核实 '+result.code+' 的游戏提示再重试。'+nativeReason(result.reason));}
  }catch(e){setMessage('自动流程停止，请核实游戏结果：'+String(e.message||e));setPermitted(false)}finally{busyRef.current=false;setAutoBusy(false);try{await getCurrentWindow().unminimize()}catch{}}
 }
 function toggleFixture(){
  if(busy||copying||busyRef.current||autoBusy||configuring)return;
  setCalibration({});setPermitted(false);setManual(false);setFilter('pending');setSearch('');setShowImport(false);setInput('');
  if(!fixtureMode){setFixtureState(blankFixtureState());setMessage('已开启离线测试，仅 4 个模拟码，不会影响真实记录。');}
  else setMessage('已返回普通模式。');
  setFixtureMode(!fixtureMode);
 }
 async function toggleMode(){if(busyRef.current)return;
  const target=!compact;
  try{if(native){const w=getCurrentWindow();await w.setAlwaysOnTop(target||pin);if(!target)await w.setResizable(true);await w.setSize(new LogicalSize(target?370:880,target?275:650));if(target)await w.setResizable(false)};setCompact(target);if(target)setPin(true)}catch(e){setMessage('窗口切换失败：'+(e.message||String(e)))}
 }
 async function togglePin(){try{if(native)await getCurrentWindow().setAlwaysOnTop(!pin);setPin(!pin)}catch(e){setMessage('置顶失败')}}
 async function windowAction(action){if(!native)return;try{await getCurrentWindow()[action]()}catch{setMessage('窗口操作失败')}}
 const autoPanel=<section className="automation oneclick">
  <div className="listhead"><h2>{fixtureMode?'离线自动化测试':'一键自动兑换'}</h2><button className="subtle" disabled={autoBusy||configuring} onClick={()=>setShowAuto(!showAuto)}>{showAuto?'收起':'展开'}</button></div>
  {showAuto&&<>
   <div className="flowsteps"><span>1 自动识别页面</span><span>2 自动输入确认</span><span>3 识别结果并继续</span></div>
   <p className="note">{fixtureMode?'打开附带的 offline-redemption.html。无需校准，程序会识别兑换入口和弹窗。':'自动模式无需手动校准。打开获准自动操作的目标后即可开始，优先识别当前菜单、设置页或兑换弹窗。无法识别则停止。'}</p>
   {!fixtureMode&&<p className="warning">仅在目标明确允许自动化时开始。真实游戏尚未验证或获得游戏方许可；本工具不会绕过保护。</p>}
   <button className="primary start" disabled={!!blocker} onClick={startAuto}>{autoBusy?'正在处理…':fixtureMode?'运行离线自动测试':manual?'开始手动校准模式自动兑换':'确认目标已获授权 · 开始自动兑换'} {!autoBusy&&Math.min(pending.length,200)+' 码'}</button>
   {blocker&&<p className="note" role="status">{blocker}</p>}
   {autoBusy&&<button onClick={()=>{stopRef.current=true;setMessage('停止请求：不再开始下一码。')}}>停止自动兑换</button>}
   <p className="note">按住 Esc 或切换窗口停止。未找到输入或确认按钮、识别结果异常时不会猜测或盲目重试。</p>
   <button className="subtle" disabled={autoBusy||configuring||busy} onClick={()=>{setManual(!manual);setPermitted(false)}}>{manual?'返回自动识别':'高级选项 · 手动校准（可选）'}</button>
   {manual&&<>
    <p className="note">先在设置页校准入口和标题，再手动打开弹窗，校准其余六点。</p>
    <div className="calibration"><strong>1 · 设置页（弹窗关闭）</strong>{steps.slice(0,2).map(([key,label])=><button key={key} disabled={!native||autoBusy||configuring||busy} onClick={()=>calibrate(key)}>{calibration[key]?'✓ ':''}{label}</button>)}<strong>2 · 兑换弹窗</strong>{steps.slice(2).map(([key,label])=><button key={key} disabled={!native||autoBusy||configuring||busy} onClick={()=>calibrate(key)}>{calibration[key]?'✓ ':''}{label}</button>)}</div>
    <p className="note">{validCalibration(calibration)?'校准完成 · '+calibration.inputStart.title:'校准 '+Object.keys(calibration).length+'/8；窗口或分辨率改变后重新校准。'}</p>
    <button className="subtle" disabled={autoBusy||configuring} onClick={()=>{setCalibration({});setPermitted(false)}}>重新校准</button>
    {!fixtureMode&&<label className="permission"><input type="checkbox" checked={permitted} disabled={autoBusy||configuring||!native} onChange={e=>setPermitted(e.target.checked)}/>已确认目标允许此操作</label>}
   </>}
  </>}
 </section>;
 const dragRegion=native?{'data-tauri-drag-region':true}:{};
 const actionCard=<section className="current">
  <div className="eyebrow">{pending.length?'当前待领取':'本轮已处理'}</div>
  {current?<><div className="code">{current.code}</div><p className="note">{current.source} · {current.copied?'已复制，未确认领取':'兑换状态待确认'}</p>
   <button className="primary" disabled={copying||autoBusy||configuring} onClick={()=>copy(current.code)}>{current.copied?'再次复制':'复制兑换码'}</button>
   <div className="marks"><button disabled={copying||autoBusy||configuring} onClick={()=>mark(current.code,'redeemed')}>已领取 ✓</button><button disabled={copying||autoBusy||configuring} onClick={()=>mark(current.code,'already')}>已用过</button><button disabled={copying||autoBusy||configuring} onClick={()=>mark(current.code,'expired')}>已失效</button><button disabled={copying||autoBusy||configuring} onClick={()=>mark(current.code,'skip')}>跳过</button></div></>:<><div className="code">暂时没有待领码</div><p className="note">刷新公开码表或导入新码。</p><button className="primary" onClick={sync} disabled={fixtureMode||busy||autoBusy||configuring}>更新码表</button></>}
 </section>;
 if((tab==='companion'||tab==='groups'||tab==='guide')&&!compact)return <div className="shell"><header className="topbar" {...dragRegion}><div className="brand" {...dragRegion}><span className="logo">燕</span> Yanyun Companion <small>国际服</small></div><div className="windowButtons"><button disabled={tab==='companion'} onClick={()=>setTab('companion')}>游戏 Companion</button><button disabled={tab==='groups'||fixtureMode||autoBusy||configuring} onClick={()=>setTab('groups')}>双十组队</button><button disabled={tab==='guide'} onClick={()=>openGuide()}>副本攻略</button><button onClick={()=>setTab('codes')}>兑换码助手</button>{native&&<><button className="icon" aria-label="最小化" onClick={()=>windowAction('minimize')}>−</button><button className="icon" aria-label="关闭" onClick={()=>windowAction('close')}>×</button></>}</div></header><main>{tab==='groups'?<GroupAssistantPanel native={native}/>:tab==='guide'?<RaidGuidePanel native={native} initialBoss={guideBoss} onBack={()=>setTab('companion')}/>:<CompanionPanel native={native} disabled={autoBusy||configuring} onCodes={()=>setTab('codes')} onGuide={openGuide}/>}</main><footer>Yanyun Companion · 纯本地画面识别 <PortableUpdateControl native={native} disabled={autoBusy||configuring||fixtureMode}/><span>v0.4.7</span></footer></div>;
 if(compact)return <div className="compact"><header className="topbar" {...dragRegion}><span className="brand" {...dragRegion}>{fixtureMode?'燕云 · 离线测试':'燕云 · 兑换码'}</span><span className="badge">{pending.length} 待领</span><button className="icon" onClick={toggleMode} title="展开" aria-label="展开">↗</button><button className="icon" onClick={()=>windowAction('minimize')} title="最小化" aria-label="最小化">−</button></header>{actionCard}<div className="toast" aria-live="polite">{message||'在游戏中粘贴并确认'}</div></div>;
 return <div className="shell">
 <header className="topbar" {...dragRegion}><div className="brand" {...dragRegion}><span className="logo">燕</span>燕云工具箱 <small>{fixtureMode?'离线测试':'国际服'}</small></div><div className="windowButtons"><button disabled={autoBusy||configuring} onClick={()=>setTab('companion')}>游戏 Companion</button><button disabled={fixtureMode||autoBusy||configuring} onClick={()=>setTab('groups')}>双十组队</button><button disabled={autoBusy||configuring} onClick={()=>openGuide()}>副本攻略</button><button disabled={busy||copying||autoBusy||configuring} onClick={toggleFixture}>{fixtureMode?'退出离线测试':'离线测试'}</button><button onClick={togglePin}>{pin?'取消置顶':'置顶'}</button><button onClick={toggleMode}>浮窗模式 ↗</button>{native&&<><button className="icon" aria-label="最小化" onClick={()=>windowAction('minimize')}>−</button><button className="icon" aria-label="关闭" onClick={()=>windowAction('close')}>×</button></>}</div></header>
 <main><div className="heading"><div><div className="eyebrow">GIFT CODE · GLOBAL</div><h1>兑换码助手</h1><p>自动同步候选码 · 自动识别页面 · 无需手动校准。</p></div><button className="subtle" onClick={sync} disabled={fixtureMode||busy||autoBusy||configuring}>{busy?'同步中…':'⟳ 更新码表'}</button></div>
 <div className="stats"><div><b>{pending.length}</b><span>待领取</span></div><div><b>{completed}</b><span>已处理</span></div><div><b>{records.length}</b><span>候选码总数</span></div></div>
 <div className="grid"><div>{autoPanel}{actionCard}<p className="hint">{fixtureMode?'测试码和游戏账号完全隔离；预期处理 3 个，第 4 个停止。':'游戏内：设置 → 其他 → 兑换码。自动化只用于已获授权的目标，系统不会绕过游戏限制。'}</p><div className="toast" aria-live="polite">{message}</div></div>
 <section className="list"><div className="listhead"><h2>兑换记录</h2><button className="subtle" disabled={fixtureMode||autoBusy||configuring} onClick={()=>setShowImport(!showImport)}>＋ 导入</button></div>
 {showImport&&<div className="import"><textarea placeholder="一行一个兑换码" value={input} onChange={e=>setInput(e.target.value)}/><button className="primary" onClick={importCodes}>导入候选码</button></div>}
 <div className="filters"><select aria-label="状态筛选" value={filter} onChange={e=>setFilter(e.target.value)}>{['pending','all','redeemed','already','expired','skip'].map(x=><option key={x} value={x}>{x==='all'?'全部':STATUS[x]}</option>)}</select><input aria-label="搜索兑换码" placeholder="搜索码…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
 <div className="rows">{filtered.length?filtered.map(row=><div key={row.code} className="row"><div><strong>{row.code}</strong><small>{row.source} · {STATUS[row.status]}</small></div><button className="subtle" disabled={autoBusy||configuring} onClick={()=>row.status==='pending'?copy(row.code):setState(s=>undoOutcome(s,row.code))}>{row.status==='pending'?'复制':'重新加入'}</button></div>):<div className="empty">没有匹配的兑换码</div>}</div></section></div>
 </main><footer>{fixtureMode?'离线模拟 · 不提交真实兑换码':'公开码表：codes.yar.gg · 社区候选码不代表当前账号有效'} <PortableUpdateControl native={native} disabled={autoBusy||configuring||fixtureMode}/><span>{state.syncedAt?'上次同步 '+new Date(state.syncedAt).toLocaleString():'尚未同步'}</span></footer></div>
}
const root=document.getElementById('root');if(root)createRoot(root).render(<App/>);
