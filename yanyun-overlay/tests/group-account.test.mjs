import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {createGroupAccount,makePkce,normalizeAccountGroup,reminderBucket,accountGroupUrl,accountJoinText} from '../src/group-account.mjs';
const now=1760000000000;
const grouping={id:'123',title:'双十测试',type:'ACTIVITY',maxSlots:10,occupiedCount:3,status:'open',startsAt:String((now+300000)/1000),seats:Array.from({length:10},(_,i)=>({index:i,occupied:i<3,mine:i===0,role:i<3?'输出':null}))};
const guild={slug:'guild-one',name:'测试百业'};
test('normalizes real roster shape, role rule, route and countdown',()=>{
 const g=normalizeAccountGroup(grouping,guild);
 assert.equal(g.healerGap,1);assert.equal(g.dps,3);assert.equal(g.roleHint,'还需至少1奶，其余6位输出优先');
 assert.equal(g.mine,true); assert.equal(reminderBucket(g,now),5);assert.equal(accountGroupUrl(g),'https://yanyun.app/guild-one/car/123');
 assert.equal(normalizeAccountGroup({...grouping,occupiedCount:9},guild),null);
 assert.equal(reminderBucket({...g,mine:false},now),null);
});
test('PKCE is S256 and independent state',async()=>{
 const p=await makePkce(webcrypto);
 assert.equal(p.verifier.length,43);assert.notEqual(p.state,p.verifier);
 const expected=Buffer.from(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(p.verifier))).toString('base64url');
 assert.equal(p.challenge,expected);
});
test('mock existing OAuth read grant and direct GraphQL roster, refresh, logout; no credentials in storage',async()=>{
 const calls=[],notices=[],native=[];let t=now,verifierChallenge;
 const code='z'.repeat(43),clientId='yyc_'+'x'.repeat(24);
 const tokenResponse={scope:'read',token_type:'Bearer',access_token:'session1',refresh_token:'refresh1',expires_in:120};
 const fetcher=async(url,opts)=>{
  assert.equal(opts.credentials,'omit');assert.equal(opts.maxRedirections,0);calls.push({url,opts});
  if(url.endsWith('/oauth/register')){const req=JSON.parse(opts.body);assert.equal(req.scope,'read');assert.equal(req.redirect_uris[0],'http://127.0.0.1:54321/oauth/callback');return new Response(JSON.stringify({client_id:clientId,scope:'read',token_endpoint_auth_method:'none',redirect_uris:req.redirect_uris}),{status:201})}
  if(url.endsWith('/oauth/token')){const form=new URLSearchParams(opts.body);if(form.get('grant_type')==='authorization_code'){assert.equal(form.get('code'),code);assert.equal(Buffer.from(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(form.get('code_verifier')))).toString('base64url'),verifierChallenge)}else assert.equal(form.get('scope'),'read');return new Response(JSON.stringify(tokenResponse))}
  assert.equal(opts.headers.authorization,'Bearer session1');const body=JSON.parse(opts.body);assert.equal(url,'https://yanyun.app/graphql');assert.ok(body.query.startsWith('query '));
  const payload=body.operationName==='CompanionGuilds'?{guilds:[guild]}:{guild:{slug:guild.slug,groupings:{groupings:[grouping]}}};
  return new Response(JSON.stringify({data:{viewer:payload}}))
 };
 const api=createGroupAccount({fetcher,cryptoImpl:webcrypto,clock:()=>t,wait:async()=>{},notify:m=>notices.push(m),invoke:async(cmd,args)=>{native.push(cmd);if(cmd==='group_login_begin')return 54321;if(cmd==='group_login_open'){verifierChallenge=args.challenge;assert.equal(args.clientId,clientId)}if(cmd==='group_login_poll')return code;}});
 api.setVoice(true);await api.login();try {
 assert.equal(api.getSnapshot().status,'ready');assert.equal(api.getSnapshot().groups.length,1);assert.equal(notices.length,1);
 t+=1000;api.checkReminders();assert.equal(notices.length,1);
 t+=65000;await api.sync();assert.equal(calls.filter(c=>c.url.endsWith('/oauth/token')).length,2);
 assert.equal(JSON.stringify(api.getSnapshot()).includes('session1'),false);
 assert.deepEqual(native.filter(n=>n.startsWith('group_login_')).slice(0,3),['group_login_begin','group_login_open','group_login_poll']);
 }finally{api.logout()}
 assert.equal(api.getSnapshot().status,'signedOut');assert.equal(api.getSnapshot().groups.length,0);
});
test('rejects a broadened scope without exchanging code',async()=>{
 let open=false;
 const api=createGroupAccount({cryptoImpl:webcrypto,wait:async()=>{},invoke:async(n)=>{if(n==='group_login_begin')return 54321;if(n==='group_login_open')open=true},fetcher:async()=>new Response(JSON.stringify({client_id:'y'.repeat(32),scope:'read signup',redirect_uris:['http://127.0.0.1:54321/oauth/callback'],token_endpoint_auth_method:'none'}))});
 await api.login();assert.equal(open,false);assert.equal(api.getSnapshot().status,'signedOut');
});

import {canRecruit} from '../src/group-assistant-core.mjs';

test('refresh respects full/canceled groups, rescheduling, switching guild and signing out',async()=>{
 const guild2={slug:'guild-two',name:'测试第二百业'};
 const r=structuredClone(grouping), events=[];
 r.startsAt=String((now+600000)/1000);r.occupiedCount=7;
 r.seats=r.seats.map((s,i)=>({...s,occupied:i<7,role:i<7?(i===0?'奶':'输出'):null,mine:i===0}));
 let rows=[r], second=[{...r,id:'456',title:'第二百业车',seats:r.seats.map(s=>({...s,mine:false}))}];
 let pendingResolve=null, holdSecond=false;
 const response=value=>new Response(JSON.stringify(value));
 const fetcher=async(url,opts)=>{
  if(url.endsWith('/oauth/register')){const data=JSON.parse(opts.body);return response({client_id:'x'.repeat(32),scope:'read',token_endpoint_auth_method:'none',redirect_uris:data.redirect_uris})}
  if(url.endsWith('/oauth/token'))return response({scope:'read',token_type:'Bearer',access_token:'session1',refresh_token:'refresh1',expires_in:3600});
  const body=JSON.parse(opts.body);
  if(body.operationName==='CompanionGuilds')return response({data:{viewer:{guilds:[guild,guild2]}}});
  if(body.variables.slug===guild2.slug&&holdSecond)await new Promise(resolve=>pendingResolve=resolve);
  const groups=body.variables.slug===guild2.slug?second:rows;
  return response({data:{viewer:{guild:{slug:body.variables.slug,groupings:{groupings:groups}}}}});
 };
 const api=createGroupAccount({fetcher,cryptoImpl:webcrypto,clock:()=>now,wait:async()=>{},invoke:async(cmd,args)=>{
   if(cmd==='group_login_begin')return 54321;
   if(cmd==='group_login_poll')return 'x'.repeat(43);
   if(cmd==='companion_set_group_reminder')events.push(args);
 }});
 try{
  await api.login();
  assert.equal(api.getSnapshot().groups[0].occupied,7);assert.equal(canRecruit(api.getSnapshot().groups[0],now),true);
  assert.equal(events.at(-1).startsAtMs,now+600000);
  rows=[{...r,occupiedCount:10,seats:r.seats.map(s=>({...s,occupied:true,role:s.role||'输出'}))}];
  await api.sync();assert.equal(canRecruit(api.getSnapshot().groups[0],now),false);
  // Full car retains the user's own departure reminder; canceled is absent.
  assert.equal(events.at(-1).startsAtMs,now+600000);
  rows=[];await api.sync();assert.equal(api.getSnapshot().groups.length,0);assert.equal(events.at(-1).startsAtMs,null);
  rows=[{...r,startsAt:String((now+1200000)/1000)}];await api.sync();assert.equal(events.at(-1).startsAtMs,now+1200000);
  holdSecond=true;const pending=api.sync(guild2.slug);
  assert.equal(api.getSnapshot().groups.length,0);assert.equal(events.at(-1).startsAtMs,null);
  for(let i=0;i<50&&!pendingResolve;i++)await new Promise(r=>setTimeout(r,0));
  assert.ok(pendingResolve);pendingResolve();await pending;assert.equal(api.getSnapshot().groups[0].slug,guild2.slug);assert.equal(events.at(-1).startsAtMs,null);
 } finally{api.logout()}
 assert.equal(api.getSnapshot().groups.length,0);assert.equal(events.at(-1).startsAtMs,null);
});

test('already enrolled members can copy join request on a full locked roster; outsiders cannot',()=>{
 const g={...normalizeAccountGroup(grouping,guild),status:'closed',occupied:10};
 assert.match(accountJoinText(g,{now,role:'奶'}),/已报名.*麻烦有空拉我进组/);
 assert.equal(accountJoinText({...g,mine:false},{now}),'');
 assert.equal(accountJoinText(g,{now:now+2*3600000}),'');
});

test('opt-in remembers only refresh grant, restart restores without browser, rotates, then logout clears',async()=>{
 let saved=null,t=now,rotations=0,browser=0;const clientId='yyc_'+ 'C'.repeat(24);
 const refreshToken=i=>'yygr_'+String(i).repeat(40);
 const native=async(cmd,args)=>{
  if(cmd==='group_credentials_save'){assert.deepEqual(Object.keys(args).sort(),['clientId','refreshToken']);saved={...args};return}
  if(cmd==='group_credentials_load')return saved;
  if(cmd==='group_credentials_clear'){saved=null;return}
  if(cmd==='group_login_begin'){browser++;return 54321}
  if(cmd==='group_login_poll')return 'c'.repeat(43);
 };
 const fetcher=async(url,opts)=>{
  if(url.endsWith('/oauth/register')){const d=JSON.parse(opts.body);return Response.json({client_id:clientId,scope:'read',token_endpoint_auth_method:'none',redirect_uris:d.redirect_uris})}
  if(url.endsWith('/oauth/token')){const d=new URLSearchParams(opts.body);assert.equal(d.get('client_id'),clientId);if(d.get('grant_type')==='refresh_token'){assert.equal(d.get('refresh_token'),refreshToken(rotations));assert.equal(d.get('scope'),'read')}rotations++;return Response.json({scope:'read',token_type:'Bearer',access_token:'memory_access_'+rotations,refresh_token:refreshToken(rotations),expires_in:120})}
  return Response.json({data:{viewer:{guilds:[]}}});
 };
 const make=()=>createGroupAccount({fetcher,invoke:native,cryptoImpl:webcrypto,wait:async()=>{},clock:()=>t});
 const first=make(),restarted=make();try{
  await first.login(true);assert.equal(first.getSnapshot().remembered,true);assert.equal(saved.refreshToken,refreshToken(1));assert.equal(browser,1);
  await restarted.restore();assert.equal(restarted.getSnapshot().status,'ready');assert.equal(saved.refreshToken,refreshToken(2));assert.equal(browser,1);
  t+=65000;await restarted.sync();assert.equal(saved.refreshToken,refreshToken(3));assert.equal(JSON.stringify(restarted.getSnapshot()).includes('yygr_'),false);
  await restarted.logout();assert.equal(saved,null);
 }finally{await first.logout();await restarted.logout()}
});

test('offline restore preserves encrypted grant; issuer invalid_grant clears; no browser opened',async()=>{
 const record={clientId:'yyc_'+ 'x'.repeat(24),refreshToken:'yygr_'+ 'x'.repeat(43)};let saved=record,mode='offline',browser=0;
 const api=createGroupAccount({invoke:async(cmd)=>{if(cmd==='group_credentials_load')return saved;if(cmd==='group_credentials_clear')saved=null;if(cmd==='group_login_begin')browser++},fetcher:async()=>{if(mode==='offline')throw Error('offline');return Response.json({error:'invalid_grant'},{status:400})}});
 await api.restore();assert.equal(api.getSnapshot().restoreRetry,true);assert.deepEqual(saved,record);
 mode='denied';await api.restore(true);await new Promise(r=>setTimeout(r,0));assert.equal(api.getSnapshot().status,'signedOut');assert.equal(saved,null);assert.equal(browser,0);
});

test('credential storage failure leaves working memory-only login', async()=>{
 const clientId='yyc_'+ 'x'.repeat(24);
 const api=createGroupAccount({cryptoImpl:webcrypto,wait:async()=>{},invoke:async(cmd)=>{if(cmd==='group_login_begin')return 54321;if(cmd==='group_login_poll')return 'c'.repeat(43);if(cmd==='group_credentials_save')throw Error('unavailable')},fetcher:async(url,opts)=>{
  if(url.endsWith('/oauth/register'))return Response.json({client_id:clientId,scope:'read',token_endpoint_auth_method:'none',redirect_uris:JSON.parse(opts.body).redirect_uris});
  if(url.endsWith('/oauth/token'))return Response.json({scope:'read',token_type:'Bearer',access_token:'memory_access',refresh_token:'yygr_'+ 'r'.repeat(43),expires_in:3600});
  return Response.json({data:{viewer:{guilds:[]}}});
 }});
 try{await api.login(true);assert.equal(api.getSnapshot().status,'ready');assert.equal(api.getSnapshot().remembered,false);assert.match(api.getSnapshot().storageWarning,/内存登录/)}finally{await api.logout()}
});

test('logout during a delayed credential write serializes clearing after save',async()=>{
 let stored=null,finishSave,saveReached;
 const reached=new Promise(r=>saveReached=r);
 const api=createGroupAccount({cryptoImpl:webcrypto,wait:async()=>{},invoke:async(cmd,args)=>{
  if(cmd==='group_login_begin')return 54321;if(cmd==='group_login_poll')return 'c'.repeat(43);
  if(cmd==='group_credentials_clear'){stored=null;return}
  if(cmd==='group_credentials_save'){saveReached();await new Promise(r=>finishSave=r);stored=args}
 },fetcher:async(url,opts)=>{
  if(url.endsWith('/oauth/register'))return Response.json({client_id:'yyc_'+ 'x'.repeat(24),scope:'read',token_endpoint_auth_method:'none',redirect_uris:JSON.parse(opts.body).redirect_uris});
  return Response.json({scope:'read',token_type:'Bearer',access_token:'memory_access',refresh_token:'yygr_'+ 'r'.repeat(43),expires_in:3600});
 }});
 const login=api.login(true);await reached;const logout=api.logout();finishSave();await Promise.all([login,logout]);assert.equal(stored,null);assert.equal(api.getSnapshot().status,'signedOut');
});
