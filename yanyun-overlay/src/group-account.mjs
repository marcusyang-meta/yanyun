import {cleanText,localStart,canRecruit,expiredRecruitment} from './group-assistant-core.mjs';
const ORIGIN='https://yanyun.app', CALLBACK='/oauth/callback';
const TOKEN=/^[A-Za-z0-9_-]{16,256}$/;
const slugOK=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
const idOK=x=>typeof x==='string'&&/^\d{1,20}$/.test(x);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export async function makePkce(cryptoImpl=globalThis.crypto) {
 const verifier=b64(cryptoImpl.getRandomValues(new Uint8Array(32)));
 const state=b64(cryptoImpl.getRandomValues(new Uint8Array(32)));
 const challenge=b64(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 return {verifier,state,challenge};
}
export function normalizeAccountGroup(g,guild) {
 if(g?.type!=='ACTIVITY'||g.maxSlots!==10||!idOK(g.id)||!['open','closed','completed','draft'].includes(g.status)||!Array.isArray(g.seats)||g.seats.length!==10)return null;
 const seats=[...g.seats].sort((a,b)=>a.index-b.index);
 if(seats.some((s,i)=>s.index!==i||typeof s.occupied!=='boolean'||typeof s.mine!=='boolean')||seats.filter(s=>s.occupied).length!==g.occupiedCount)return null;
 let healers=0,dps=0,unknown=0;
 for(const s of seats.filter(s=>s.occupied)) {
  if(/^(奶|治疗|healer|healing)$/i.test(s.role||''))healers++;
  else if(/^(输出|dps|damage)$/i.test(s.role||''))dps++;
  else unknown++;
 }
 // Backend scheduling rule is at least one healer + remaining DPS (not an invented 2-tank template).
 const gap=10-g.occupiedCount, healerGap=gap>0&&healers===0&&unknown===0?1:0;
 return {source:'account',id:g.id,slug:guild.slug,guildName:guild.name,title:cleanText(g.title,100)||'双十车',startsAt:cleanText(g.startsAt,80),status:g.status,occupied:g.occupiedCount,seats:seats.map(s=>s.occupied),mine:seats.some(s=>s.mine&&s.occupied),healers,dps,unknown,healerGap,roleHint:gap===0?'':unknown&&healers===0?'职责待确认':healerGap?('还需至少1奶'+(gap>1?'，其余'+(gap-1)+'位输出优先':'')):'缺'+gap+'位输出优先'};
}
export function accountGroupUrl(g) {return slugOK(g?.slug)&&idOK(g?.id)?ORIGIN+'/'+g.slug+'/car/'+g.id:ORIGIN+'/'}
// The platform's own seat says whether the user has registered. A full
// roster still permits an already-signed member to copy an in-game join
// request. No application is sent and no game party state is inferred.
export function accountJoinText(g,{character='',role='',now=Date.now()}={}) {
 if(!g||expiredRecruitment(g,now))return '';
 if(g.mine===true? !['open','closed'].includes(g.status):!canRecruit(g,now))return '';
 const title=cleanText(g.title,40), name=cleanText(character,24), duty=cleanText(role,24);
 return [g.mine?'你好，我已报名「'+title+'」':'你好，想报名「'+title+'」双十车',localStart(g.startsAt),
   name?'角色 '+name:null,duty?'流派/职责 '+duty:null,g.mine?'麻烦有空拉我进组，谢谢！':'还有位置的话麻烦拉一下，谢谢！'].filter(Boolean).join('｜');
}
export function reminderBucket(g,now) {
 if(!g.mine||!['open','closed'].includes(g.status)||!/^\d{10}$/.test(g.startsAt))return null;
 const minutes=(Number(g.startsAt)*1000-now)/60000;
 if(minutes>15||minutes< -1)return null;
 return minutes<=0?0:minutes<=5?5:15;
}
export function createGroupAccount({fetcher,invoke,cryptoImpl=globalThis.crypto,wait=sleep,clock=Date.now,notify=()=>{}}) {
 let token=null, clientId=null, generation=0, loadingEpoch=null, lastAttempt=0, refreshPromise=null, timer=null, remember=false, restoreAttempted=false, persistence=Promise.resolve();
 let view={status:'signedOut',guilds:[],groups:[],slug:null,fetchedAt:0,error:'',reminder:'',voice:false,remembered:false,storageWarning:'',restoreRetry:false};
 const watchers=new Set(), delivered=new Set();
 const emit=x=>{view={...view,...x};for(const f of watchers)f(view)};
 const request=async(path,options={},bearer=null)=>{
  // Endpoints are fixed, not discovered from untrusted responses; no cookies and no redirects.
  if(!['/oauth/register','/oauth/token','/graphql'].includes(path))throw Error('Unsupported endpoint');
  const response=await fetcher(ORIGIN+path,{method:'POST',credentials:'omit',maxRedirections:0,connectTimeout:10000,signal:AbortSignal.timeout(20000),...options,headers:{'accept':'application/json',...(options.headers||{}),...(bearer?{authorization:'Bearer '+bearer}:{})}});
  if(response.status===401&&path!=='/oauth/token')throw Object.assign(Error('登录已过期，请重新登录'),{auth:true});
  if(!response.ok){
   // A network outage is not an invalid grant: preserve an encrypted saved
   // grant so the user can retry. Only the issuer's explicit rejection clears it.
   if(path==='/oauth/token'&&[400,401].includes(response.status)){
    const body=await response.text();let err;try{err=JSON.parse(body)}catch{}
    if(err?.error==='invalid_grant'||err?.error==='invalid_scope'||err?.error==='invalid_client'||response.status===401)throw Object.assign(Error('登录已过期，请重新登录'),{invalidGrant:true});
   }
   throw Error('Yanyun 服务暂不可用（HTTP '+response.status+'）');
  }
  const text=await response.text();if(text.length>2000000)throw Error('服务响应过大');
  return JSON.parse(text);
 };
 function checkedToken(result) {
  if(result?.scope!=='read'||result.token_type!=='Bearer'||typeof result.access_token!=='string'||!result.access_token||typeof result.refresh_token!=='string'||!result.refresh_token||!Number.isFinite(result.expires_in)||result.expires_in<=0)throw Object.assign(Error('登录返回的权限或令牌不符合只读要求'),{invalidGrant:true});
  return {access:result.access_token,refresh:result.refresh_token,expires:clock()+result.expires_in*1000};
 }
 async function exchange(form) {return checkedToken(await request('/oauth/token',{headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(form).toString()}))}
 function credentialTask(run){const task=persistence.then(run);persistence=task.catch(()=>{});return task}
 function clearSaved(epoch=generation){
  return credentialTask(async()=>{try{await invoke('group_credentials_clear');if(epoch===generation)emit({remembered:false,restoreRetry:false});}
  catch{if(epoch===generation)emit({remembered:false,storageWarning:'无法删除系统保存的登录。请在 Windows 凭据管理器删除 Yanyun.Companion.OAuth.Read.v1，或在燕云百业账户设置撤销该授权。'});}});
 }
 async function persist(t,epoch){
  if(!remember||epoch!==generation)return;
  await credentialTask(async()=>{
   if(!remember||epoch!==generation)return;
   try{await invoke('group_credentials_save',{clientId,refreshToken:t.refresh});if(epoch===generation)emit({remembered:true,storageWarning:''});}
   catch{
    // Rotation invalidates the old refresh token. Don't retain a stale
    // encrypted token that could incorrectly appear to be resumable.
    try{await invoke('group_credentials_clear');if(epoch===generation)emit({remembered:false,storageWarning:'系统安全存储不可用，本次仅保持内存登录。'});}
    catch{if(epoch===generation)emit({remembered:false,storageWarning:'系统安全存储不可用，请退出后在 Windows 凭据管理器删除旧登录。'});}
    if(epoch===generation)remember=false;
   }
  });
 }
 async function refresh(){
  if(!token?.refresh||!clientId)throw Object.assign(Error('请先登录'),{auth:true});
  if(!refreshPromise){
   const epoch=generation;
   const current=exchange({grant_type:'refresh_token',client_id:clientId,refresh_token:token.refresh,scope:'read'}).then(async t=>{
    if(epoch!==generation)throw Error('登录已取消');token=t;await persist(t,epoch);if(epoch!==generation)throw Error('登录已取消');return t.access;
   }).catch(e=>{if(epoch===generation&&e.invalidGrant)void logout('登录已过期，请重新登录');throw e;}).finally(()=>{if(refreshPromise===current)refreshPromise=null});
   refreshPromise=current;
  }
  return refreshPromise;
 }
 async function access() {
  if(!token)throw Object.assign(Error('请先登录'),{auth:true});
  return token.expires>clock()+60000&&token.access?token.access:refresh();
 }
 async function restore(force=false) {
  if(token||view.status==='authorizing'||view.status==='restoring'||(restoreAttempted&&!force))return;
  restoreAttempted=true;const epoch=++generation;emit({status:'restoring',error:'',storageWarning:'',restoreRetry:false});
  try{
   const saved=await credentialTask(()=>invoke('group_credentials_load'));
   if(epoch!==generation)return;
   if(!saved){emit({status:'signedOut'});return;}
   if(!TOKEN.test(saved.clientId)||!TOKEN.test(saved.refreshToken)){await clearSaved(epoch);if(epoch===generation)emit({status:'signedOut',error:'保存的登录已损坏，请重新登录。'});return;}
   remember=true;clientId=saved.clientId;token={access:null,refresh:saved.refreshToken,expires:0};
   emit({remembered:true});await refresh();
   if(epoch!==generation)return;startTimer();await sync();
  }catch(e){
   if(epoch!==generation)return;
   token=null;clientId=null;remember=false;
   emit({status:'signedOut',error:'暂时不能恢复保存的登录，可重试或重新登录。',restoreRetry:true});
  }
 }
 async function query(name,variables={}) {
  const queries={
   CompanionGuilds:'query CompanionGuilds { viewer { guilds { slug name } } }',
   CompanionGroupings:'query CompanionGroupings($slug: String!) { viewer { guild(slug: $slug) { slug groupings(tab: ACTIVITY) { groupings { id title type startsAt status occupiedCount maxSlots seats { index occupied mine role } } } } } }'
  };
  if(!Object.hasOwn(queries,name))throw Error('只支持只读百业数据');
  const options={headers:{'content-type':'application/json','accept':'application/json','x-locale':'zh-CN'},body:JSON.stringify({operationName:name,query:queries[name],variables})};
  let data;try{data=await request('/graphql',options,await access())}catch(e){if(!e.auth)throw e;data=await request('/graphql',options,await refresh())}
  if(data?.errors?.length||!data?.data?.viewer)throw Error('无法读取已授权的百业数据');
  return data.data.viewer;
 }
 function publishReminder(groups=[]) {
  const g=groups.filter(g=>g.mine&&['open','closed'].includes(g.status)&&/^\d{10}$/.test(g.startsAt)&&Number(g.startsAt)*1000>=clock()-120000&&Number(g.startsAt)*1000<=clock()+30*86400000).sort((a,b)=>Number(a.startsAt)-Number(b.startsAt))[0];
  void invoke('companion_set_group_reminder',{title:g?.title??null,startsAtMs:g?Number(g.startsAt)*1000:null}).catch(()=>{});
 }
 function checkReminders() {
  if(view.status!=='ready'||!view.fetchedAt||clock()-view.fetchedAt>15*60000){if(view.reminder)emit({reminder:''});return}
  let current='';
  for(const g of view.groups){
   const bucket=reminderBucket(g,clock());if(bucket===null)continue;
   const key=g.slug+':'+g.id+':'+g.startsAt+':'+bucket;
   const msg=g.title+(bucket===0?'，计划开车时间到了':'，距离开车不足'+bucket+'分钟');
   if(!current)current=msg;
   if(delivered.has(key))continue;delivered.add(key);if(view.voice)notify(msg);
  }
  if(current!==view.reminder)emit({reminder:current});
 }
 async function sync(slug=view.slug) {
  if(!token||loadingEpoch===generation)return;
  const epoch=generation;loadingEpoch=epoch;lastAttempt=clock();emit({status:'syncing',error:'',reminder:'',...(slug!==view.slug?{groups:[],slug,fetchedAt:0}:{})});publishReminder();
  try {
   const guildData=await query('CompanionGuilds'); if(epoch!==generation)return;
   if(!Array.isArray(guildData.guilds))throw Error('百业列表无效');
   const guilds=guildData.guilds.filter(g=>slugOK(g.slug)).map(g=>({slug:g.slug,name:cleanText(g.name,60)||g.slug}));
   const guild=guilds.find(g=>g.slug===slug)||guilds[0];
   if(!guild){emit({status:'ready',guilds,groups:[],slug:null,fetchedAt:clock(),reminder:''});return}
   // Existing member-gated list contains the backend's scheduled activity groupings.
   const list=await query('CompanionGroupings',{slug:guild.slug});
   if(epoch!==generation)return;
   const byId=new Map();
   if(list.guild?.slug!==guild.slug||!Array.isArray(list.guild?.groupings?.groupings))throw Error('车队列表无效');
   for(const raw of list.guild.groupings.groupings){const g=normalizeAccountGroup(raw,guild);if(g&&g.status!=='draft'&&g.status!=='completed')byId.set(g.id,g)}
   const groups=[...byId.values()].sort((a,b)=>{const rank=g=>Number(g.startsAt)*1000>=clock()?0:1;return rank(a)-rank(b)||Number(a.startsAt)-Number(b.startsAt)});
   emit({status:'ready',guilds,slug:guild.slug,groups,fetchedAt:clock(),error:''});publishReminder(groups);checkReminders();
  }catch(e){if(epoch===generation){if(e.auth||e.invalidGrant)void logout('登录已过期，请重新登录');else emit({status:'error',groups:[],reminder:'',fetchedAt:0,error:'同步失败，请重试。旧数据不可用于招募。'})}}
  finally{if(loadingEpoch===epoch)loadingEpoch=null}
 }
 function startTimer(){clearInterval(timer);timer=setInterval(()=>{checkReminders();if(clock()-lastAttempt>=60_000)void sync()},15000)}
 async function login(keep=false) {
  if(view.status==='authorizing'||view.status==='restoring'||token)return;
  const epoch=++generation;restoreAttempted=true;remember=!!keep;emit({status:'authorizing',error:'',storageWarning:'',restoreRetry:false});
  await clearSaved(epoch);if(epoch!==generation)return;
  try {
   const {state,verifier,challenge}=await makePkce(cryptoImpl);
   if(epoch!==generation)return;
   const port=await invoke('group_login_begin',{state});if(epoch!==generation)return;
   if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid callback port');
   const redirect='http://127.0.0.1:'+port+CALLBACK;
   // Dynamic registration is an existing public OAuth server capability; read scope only.
   const reg=await request('/oauth/register',{headers:{'content-type':'application/json'},body:JSON.stringify({client_name:'Yanyun Companion Windows',redirect_uris:[redirect],scope:'read',grant_types:['authorization_code','refresh_token'],response_types:['code'],token_endpoint_auth_method:'none'})});
   if(epoch!==generation)return;
   if(!TOKEN.test(reg.client_id)||reg.scope!=='read'||reg.token_endpoint_auth_method!=='none'||!reg.redirect_uris?.includes(redirect))throw Error('OAuth registration rejected');
   clientId=reg.client_id;
   await invoke('group_login_open',{clientId,challenge,state,port});
   let code=null;const deadline=clock()+1800000;
   while(epoch===generation&&clock()<deadline&&!code){await wait(500);if(epoch!==generation)return;code=await invoke('group_login_poll',{state})}
   if(epoch!==generation)return;
   if(!TOKEN.test(code||''))throw Error('取消或超时');
   const session=await exchange({grant_type:'authorization_code',client_id:clientId,code,redirect_uri:redirect,code_verifier:verifier});
   if(epoch!==generation)return;token=session;await persist(session,epoch);if(epoch!==generation)return;startTimer();await sync();
  }catch{if(epoch===generation){token=null;clientId=null;emit({status:'signedOut',error:'登录未完成或服务不可用，请重试。'})}}
  finally{if(epoch===generation)await invoke('group_login_cancel').catch(()=>{})}
 }
 async function logout(error='') {
  const epoch=++generation;remember=false;restoreAttempted=true;token=null;clientId=null;refreshPromise=null;loadingEpoch=null;publishReminder();clearInterval(timer);timer=null;delivered.clear();void invoke('group_login_cancel').catch(()=>{});
  emit({status:'signedOut',guilds:[],groups:[],slug:null,fetchedAt:0,error,reminder:'',remembered:false,restoreRetry:false});
  await clearSaved(epoch);
 }
 return {login,logout,restore,sync,subscribe(f){watchers.add(f);f(view);return()=>watchers.delete(f)},getSnapshot:()=>view,setVoice(voice){emit({voice:!!voice})},checkReminders};
}
