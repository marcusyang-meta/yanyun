import React,{useEffect,useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {isTauri,invoke} from '@tauri-apps/api/core';
import {getCurrentWindow,LogicalSize} from '@tauri-apps/api/window';
import {writeText} from '@tauri-apps/plugin-clipboard-manager';
import {fetch as nativeFetch} from '@tauri-apps/plugin-http';
import {blankState,blankFixtureState,normalizeState,allCodes,queue,currentCode,markOutcome,markCopied,undoOutcome,importText,parseActiveCodes,FEED_URL,MAX_BODY,pendingMailboxCodes,acknowledgeMailbox} from './core.mjs';
import {steps,validCalibration,runBatch} from './automation.mjs';
import './style.css';
const KEY='yanyun-codes-v1';
const native=isTauri();
const initial=()=>{try{return normalizeState(JSON.parse(localStorage.getItem(KEY)||'null'))}catch{return blankState()}};
const STATUS={pending:'待领取',redeemed:'兑换成功',already:'已用过',expired:'已失效',skip:'稍后处理'};
export function App(){
 const [realState,setRealState]=useState(initial),[fixtureMode,setFixtureMode]=useState(false),[fixtureState,setFixtureState]=useState(blankFixtureState);
 const [state,setState]=fixtureMode?[fixtureState,setFixtureState]:[realState,setRealState];
 const [compact,setCompact]=useState(false),[pin,setPin]=useState(false),[busy,setBusy]=useState(false),[copying,setCopying]=useState(false),[message,setMessage]=useState(''),[input,setInput]=useState(''),[showImport,setShowImport]=useState(false),[filter,setFilter]=useState('pending'),[search,setSearch]=useState('');
 const [calibration,setCalibration]=useState({}),[autoBusy,setAutoBusy]=useState(false),[configuring,setConfiguring]=useState(false),[showAuto,setShowAuto]=useState(false),[permitted,setPermitted]=useState(false);
 const busyRef=useRef(false),stopRef=useRef(false),stateRef=useRef(state);
 stateRef.current=state;
 const records=allCodes(state), pending=queue(state), current=currentCode(state);
 const mailPending=pendingMailboxCodes(state);
 const completed=records.filter(x=>x.status!=='pending').length;
 const filtered=records.filter(x=>(filter==='all'||x.status===filter)&&x.code.toLowerCase().includes(search.toLowerCase()));
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(realState));}catch{setMessage('无法保存本地记录，请检查磁盘权限。')}},[realState]);
 useEffect(()=>{if(native&&(!state.syncedAt||Date.now()-Date.parse(state.syncedAt)>6*60*60*1000))sync()},[]);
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
  try{if(native)await writeText(code);else await navigator.clipboard.writeText(code);setState(s=>markCopied(s,code));setMessage('已复制，请在游戏中粘贴并确认。兑换完按实际结果记录。')}
  catch(e){setMessage('复制失败，请手动复制当前兑换码。')}finally{setCopying(false)}
 }
 async function mark(code,result){if(!code||copying||busyRef.current)return;setCopying(true);const nextState=markOutcome(state,code,result),next=currentCode(nextState);setState(s=>markOutcome(s,code,result));setMessage('已记录：'+STATUS[result]);try{if(next){if(native)await writeText(next.code);else await navigator.clipboard.writeText(next.code);setState(s=>markCopied(s,next.code));setMessage('已记录 '+STATUS[result]+'，下一码已复制。请重新打开兑换弹窗。')}}catch{setMessage('已记录 '+STATUS[result]+'，复制下一码失败。')}finally{setCopying(false)}}
 function importCodes(){if(fixtureMode||busyRef.current)return;try{const rows=importText(input);if(!rows.length)throw Error('请粘贴有效的兑换码，每行一个。');setState(s=>({...s,manual:[...new Map([...s.manual,...rows].map(x=>[x.code,x])).values()]}));setInput('');setShowImport(false);setMessage('已导入 '+rows.length+' 条候选码。')}catch(e){setMessage(e.message)}}
 async function calibrate(step){
  if(!native||busyRef.current||configuring||busy||copying)return;setConfiguring(true);busyRef.current=true;setMessage('5 秒内切回游戏，把鼠标停在 '+steps.find(x=>x[0]===step)[1]+'，不要点击。');
  try{const result=await invoke('desktop_action',{payload:{action:'capture',step,fixture:fixtureMode}});if(!result?.hwnd)throw Error(result?.reason||'校准失败');setCalibration(c=>({...c,[step]:result}));setMessage('已记录 '+steps.find(x=>x[0]===step)[1]+'；切回助手继续。')}catch(e){setMessage(String(e.message||e))}finally{busyRef.current=false;setConfiguring(false)}
 }
 async function startAuto(){
  if(!native||!permitted||!validCalibration(calibration)||busyRef.current||busy||copying||!pending.length)return;
  busyRef.current=true;stopRef.current=false;setAutoBusy(true);setMessage('5 秒内切换至已校准的兑换界面；按住 Esc 或切走窗口即可停止。');
  try{const w=getCurrentWindow();await w.setAlwaysOnTop(false);setPin(false);await w.minimize();
   const result=await runBatch({codes:pending.slice(0,200).map(x=>x.code),calibration,adapter:(code,calibration,first)=>invoke('desktop_action',{payload:{action:'redeem',code,calibration,first,fixture:fixtureMode}}),stopped:()=>stopRef.current,onProgress:(code,index,total)=>setMessage('正在兑换 '+(index+1)+'/'+total+'：'+code),onResult:(code,outcome)=>{const next=markOutcome(stateRef.current,code,outcome);if(!fixtureMode)localStorage.setItem(KEY,JSON.stringify(next));stateRef.current=next;setState(next)}});
   if(result.status==='complete')setMessage('自动兑换结束：已确认 '+result.count+' 码。');
   else if(result.status==='stopped')setMessage('已停止：确认 '+result.count+' 码。');
   else {setPermitted(false);setMessage('已停止：确认 '+result.count+' 码。请先核实 '+result.code+' 的游戏提示再重试。'+result.reason);}
  }catch(e){setMessage('自动流程停止，请核实游戏结果：'+String(e.message||e));setPermitted(false)}finally{busyRef.current=false;setAutoBusy(false);}
 }
 function toggleFixture(){
  if(busy||copying||busyRef.current||autoBusy||configuring)return;
  setCalibration({});setPermitted(false);setShowAuto(!fixtureMode);setFilter('pending');setSearch('');setShowImport(false);setInput('');
  if(!fixtureMode){setFixtureState(blankFixtureState());setMessage('已开启离线测试，仅 4 个模拟码，不会影响真实记录。');}
  else setMessage('已返回普通模式。');
  setFixtureMode(!fixtureMode);
 }
 async function toggleMode(){if(busyRef.current)return;
  const target=!compact;
  try{if(native){const w=getCurrentWindow();await w.setAlwaysOnTop(target||pin);if(!target)await w.setResizable(true);await w.setSize(new LogicalSize(target?370:880,target?350:650));if(target)await w.setResizable(false)};setCompact(target);if(target)setPin(true)}catch(e){setMessage('窗口切换失败：'+(e.message||String(e)))}
 }
 async function togglePin(){try{if(native)await getCurrentWindow().setAlwaysOnTop(!pin);setPin(!pin)}catch(e){setMessage('置顶失败')}}
 async function windowAction(action){if(!native)return;try{await getCurrentWindow()[action]()}catch{setMessage('窗口操作失败')}}
 const autoPanel=<section className="automation">
  <div className="listhead"><h2>{fixtureMode?'离线测试':'实验自动化（需授权）'}</h2><button className="subtle" disabled={autoBusy||configuring} onClick={()=>setShowAuto(!showAuto)}>{showAuto?'收起':'展开'}</button></div>
  {showAuto&&<><p className="note">{fixtureMode?'在浏览器中打开附带的 offline-redemption.html。':'仅用于允许自动操作的目标；正式服默认使用上方兑换助手。'}第一次校准六个位置（鼠标停留 5 秒）。输入框区域需覆盖完整码文字。固定标题应远离输入框和按钮，结果区域只包含兑换提示。</p>
   <div className="calibration">{steps.map(([key,label])=><button key={key} disabled={!native||autoBusy||configuring||busy} onClick={()=>calibrate(key)}>{calibration[key]?'✓ ':''}{label}</button>)}</div>
   <p className="note">{validCalibration(calibration)?'校准完成 · '+calibration.inputStart.title:'校准 '+Object.keys(calibration).length+'/6；窗口或分辨率改变后重新校准。'}</p>
   <label className="permission"><input type="checkbox" checked={permitted} disabled={autoBusy||configuring||!native} onChange={e=>setPermitted(e.target.checked)}/>{fixtureMode?'确认前台窗口是附带的离线测试页。':'仅在确认游戏允许该操作时启动；自动输入可能受游戏规则限制。'}</label>
   <button className="primary" disabled={!native||!permitted||!validCalibration(calibration)||autoBusy||configuring||busy||copying||!pending.length} onClick={startAuto}>{fixtureMode?'运行离线测试':'一键自动兑换'} {Math.min(pending.length,200)} 码</button>
   {autoBusy&&<button onClick={()=>{stopRef.current=true;setMessage('停止请求：不再开始下一码。')}}>停止自动兑换</button>}
   <p className="note">{native?'按住 Esc 或切换窗口终止；无法识别提示会停止，不盲目重试。':'桌面自动兑换仅在 Windows 原生版可用。'}</p>
  </>}
 </section>;
 function confirmMailbox(){
  if(fixtureMode||busyRef.current||!mailPending.length)return;
  const reviewed=[...mailPending];setState(s=>acknowledgeMailbox(s,reviewed));
  setMessage('已记录 '+reviewed.length+' 个兑换结果的邮件核对。');
 }
 const mailboxCard=!fixtureMode&&<section className="mailbox" aria-label="邮件奖励">
  <div><b>邮件奖励</b><p className="note">{mailPending.length?mailPending.length+' 个成功兑换尚未核对邮件':'暂无未核对的成功兑换记录'}</p></div>
  {mailPending.length>0&&<button className="subtle" disabled={copying||autoBusy||configuring} onClick={confirmMailbox}>已核对邮件</button>}
 </section>;
 const guide=!fixtureMode&&<section className="flow" aria-label="国际服兑换流程">
  <h2>游戏内兑换流程</h2>
  <ol><li><b>找到入口</b>　Esc → 设置 → 其他（Other）→ 账号信息 → 兑换码（Exchange Code）。</li>
  <li><b>逐码兑换</b>　复制当前码，打开兑换弹窗，粘贴并确认；看见提示后记录结果，助手自动复制下一码。</li>
  <li><b>检查邮件</b>　回到游戏主菜单，在邮件中查看并领取奖励；成功兑换不等于已经领取附件。</li></ol>
  <p className="note">正式服默认不注入、不模拟游戏输入；在游戏中确认每一项结果。</p>
 </section>;
 const dragRegion=native?{'data-tauri-drag-region':true}:{};
 const actionCard=<section className="current">
  <div className="eyebrow">{pending.length?'当前待兑换':'本轮已处理'}</div>
  {current?<><div className="code">{current.code}</div><p className="note">{current.source} · {current.copied?'已复制，等结果':fixtureMode?'在测试页粘贴并确认':'打开兑换弹窗，粘贴并确认'}</p>
   <button className="primary" disabled={copying||autoBusy||configuring} onClick={()=>copy(current.code)}>{current.copied?'再次复制':'复制兑换码'}</button>
   <div className="marks"><button disabled={copying||autoBusy||configuring} onClick={()=>mark(current.code,'redeemed')}>兑换成功 ✓</button><button disabled={copying||autoBusy||configuring} onClick={()=>mark(current.code,'already')}>已用过</button><button disabled={copying||autoBusy||configuring} onClick={()=>mark(current.code,'expired')}>已失效</button><button disabled={copying||autoBusy||configuring} onClick={()=>mark(current.code,'skip')}>跳过</button></div></>:<><div className="code">暂时没有待领码</div><p className="note">刷新公开码表或导入新码。</p><button className="primary" onClick={sync} disabled={fixtureMode||busy||autoBusy||configuring}>更新码表</button></>}
 </section>;
 if(compact)return <div className="compact"><header className="topbar" {...dragRegion}><span className="brand" {...dragRegion}>{fixtureMode?'燕云 · 离线测试':'燕云 · 兑换码'}</span><span className="badge">{pending.length} 待领</span><button className="icon" onClick={toggleMode} title="展开" aria-label="展开">↗</button><button className="icon" onClick={()=>windowAction('minimize')} title="最小化" aria-label="最小化">−</button></header>{actionCard}{mailboxCard}<div className="toast" aria-live="polite">{message||'设置 → 其他 → 兑换码；每码确认后记录结果'}</div></div>;
 return <div className="shell">
 <header className="topbar" {...dragRegion}><div className="brand" {...dragRegion}><span className="logo">燕</span>燕云工具箱 <small>{fixtureMode?'离线测试':'国际服'}</small></div><div className="windowButtons"><button disabled={busy||copying||autoBusy||configuring} onClick={toggleFixture}>{fixtureMode?'退出离线测试':'离线测试'}</button><button onClick={togglePin}>{pin?'取消置顶':'置顶'}</button><button onClick={toggleMode}>浮窗模式 ↗</button>{native&&<><button className="icon" aria-label="最小化" onClick={()=>windowAction('minimize')}>−</button><button className="icon" aria-label="关闭" onClick={()=>windowAction('close')}>×</button></>}</div></header>
 <main><div className="heading"><div><div className="eyebrow">GIFT CODE · GLOBAL</div><h1>兑换码助手</h1><p>自动同步候选码 · 游戏内兑换引导 · 本地结果与邮件核对。</p></div><button className="subtle" onClick={sync} disabled={fixtureMode||busy||autoBusy||configuring}>{busy?'同步中…':'⟳ 更新码表'}</button></div>
 <div className="stats"><div><b>{pending.length}</b><span>待领取</span></div><div><b>{completed}</b><span>已处理</span></div><div><b>{records.length}</b><span>候选码总数</span></div></div>
 <div className="grid"><div>{fixtureMode?autoPanel:guide}{actionCard}{mailboxCard}{!fixtureMode&&autoPanel}<p className="hint">{fixtureMode?'测试码和游戏账号完全隔离；预期处理 3 个，第 4 个停止。':'候选码是否适用当前账号，以实际游戏结果为准。'}</p><div className="toast" aria-live="polite">{message}</div></div>
 <section className="list"><div className="listhead"><h2>兑换记录</h2><button className="subtle" disabled={fixtureMode||autoBusy||configuring} onClick={()=>setShowImport(!showImport)}>＋ 导入</button></div>
 {showImport&&<div className="import"><textarea placeholder="一行一个兑换码" value={input} onChange={e=>setInput(e.target.value)}/><button className="primary" onClick={importCodes}>导入候选码</button></div>}
 <div className="filters"><select aria-label="状态筛选" value={filter} onChange={e=>setFilter(e.target.value)}>{['pending','all','redeemed','already','expired','skip'].map(x=><option key={x} value={x}>{x==='all'?'全部':STATUS[x]}</option>)}</select><input aria-label="搜索兑换码" placeholder="搜索码…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
 <div className="rows">{filtered.length?filtered.map(row=><div key={row.code} className="row"><div><strong>{row.code}</strong><small>{row.source} · {STATUS[row.status]}</small></div><button className="subtle" disabled={autoBusy||configuring} onClick={()=>row.status==='pending'?copy(row.code):setState(s=>undoOutcome(s,row.code))}>{row.status==='pending'?'复制':'重新加入'}</button></div>):<div className="empty">没有匹配的兑换码</div>}</div></section></div>
 </main><footer>{fixtureMode?'离线模拟 · 不提交真实兑换码':'公开码表：codes.yar.gg · 社区候选码不代表当前账号有效'} <span>{state.syncedAt?'上次同步 '+new Date(state.syncedAt).toLocaleString():'尚未同步'}</span></footer></div>
}
const root=document.getElementById('root');if(root)createRoot(root).render(<App/>);
