import test from 'node:test';
import assert from 'node:assert/strict';
import {parseShareCode,signupUrl,parseSharedGrouping,manualGrouping,buildRecruit,buildJoin,loadSharedGrouping,localStart,groupingCountdown,GROUP_API,GROUP_QUERY} from '../src/group-assistant-core.mjs';
const code='Ab1c2D3';
const seats=Array.from({length:10},(_,index)=>({index,occupied:index<7,nickname:'private'}));
const fixture={data:{sharedGrouping:{exists:true,title:'周日双十',guildName:'测试百业',type:'ACTIVITY',startsAt:'1798848000',status:'open',occupiedCount:7,maxSlots:10,seats}}};
const fresh=()=>structuredClone(fixture);

test('only accepts documented capability links, never arbitrary domains/paths/credentials',()=>{
 assert.equal(parseShareCode(code),code);
 assert.equal(parseShareCode('https://yanyun.app/c/'+code),code);
 assert.equal(parseShareCode('https://yanyun.app/s/'+code),code);
 for(const value of ['https://evil.test/c/'+code,'https://yanyun.app.evil.test/c/'+code,'http://yanyun.app/c/'+code,'https://abc@yanyun.app/c/'+code,'https://yanyun.app/c/'+code+'?x=1','https://yanyun.app/abc/car/123','xxx','https://yanyun.app/c/'+code+'/more']) assert.equal(parseShareCode(value),null,value);
 assert.equal(signupUrl(code),'https://yanyun.app/c/'+code);
 assert.equal(signupUrl('https://evil.test'),'https://yanyun.app/');
});
test('parses the exact public projection and drops all hidden/private extra fields',()=>{
 const parsed=parseSharedGrouping(fixture,code);
 assert.deepEqual(parsed,{source:'share',code,title:'周日双十',guildName:'测试百业',startsAt:'1798848000',status:'open',occupied:7,seats:[true,true,true,true,true,true,true,false,false,false]});
 assert.ok(!JSON.stringify(parsed).includes('private'));
 assert.throws(()=>parseSharedGrouping({data:{sharedGrouping:{exists:false}}},code),/不存在/);
 assert.throws(()=>parseSharedGrouping({errors:[{message:'private'}]},code),/暂不可用/);
 for(const mut of [x=>x.type='TALENT',x=>x.maxSlots=5,x=>x.status='draft',x=>x.occupiedCount=12,x=>x.occupiedCount=6,x=>x.seats[0].index=9]){const a=fresh();mut(a.data.sharedGrouping);assert.throws(()=>parseSharedGrouping(a,code))}
});
test('anonymous transport submits only sharedGrouping query with fixed endpoint and no auth',async()=>{
 const parsed=await loadSharedGrouping(async(url,opts)=>{
  assert.equal(url,GROUP_API);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');assert.equal(opts.maxRedirections,0);assert.equal(opts.headers.authorization,undefined);
  assert.deepEqual(JSON.parse(opts.body),{operationName:'CompanionSharedGrouping',query:GROUP_QUERY,variables:{code}});
  assert.ok(!GROUP_QUERY.includes('mutation')&&!GROUP_QUERY.includes('nickname')&&!GROUP_QUERY.includes('uid'));
  return {ok:true,headers:{get:()=>null},text:async()=>JSON.stringify(fixture)};
 },code);
 assert.equal(parsed.occupied,7);
 await assert.rejects(loadSharedGrouping(async()=>({ok:false,status:401}),code),/401/);
 await assert.rejects(loadSharedGrouping(async()=>{throw Error('不应访问')},'invalid format'),/分享链接/);
});
test('recruit and join text use reported data, not invented guild or in-game player names',()=>{
 const group=parseSharedGrouping(fixture,code); const now=Number(group.startsAt)*1000-60000;
 assert.match(buildRecruit(group,{requirements:'来奶',leader:'车头A',timeZone:'Asia/Shanghai',now}),/已报 7\/10，缺 3 人.*来奶.*车头A/);
 assert.ok(!buildRecruit(group,{now}).includes('https://'));
 assert.match(buildRecruit(group,{link:true,now}),new RegExp('https://yanyun.app/c/'+code));
 assert.match(buildJoin(group,{role:'奶',character:'角色A',now}),/角色A.*流派\/职责 奶.*麻烦拉一下/);
 assert.equal(buildRecruit({...group,status:'closed'}),'');
 assert.equal(buildJoin({...group,occupied:10}),'');
 assert.equal(groupingCountdown('1798848000',1798848000000),'计划开车时间已到');
 assert.equal(groupingCountdown('1798848000',1798847400000),'距离计划开车 10 分钟');
 assert.equal(localStart('周末晚上'),'周末晚上');
});
test('manual mode fails closed if count omitted/invalid; allows intentional 0/10, no fake seat occupants',()=>{
 for(const occupied of ['',-1,11,'3.5','10e0','1\n2']) assert.equal(manualGrouping({occupied}),null);
 const manual=manualGrouping({title:'自定义\n双十车', startsAt:'今晚八点', occupied:0});
 assert.equal(manual.occupied,0);assert.equal(manual.seats,null);
 assert.match(buildRecruit(manual,{link:true}),/自定义 双十车.*缺 10 人/);assert.ok(!buildRecruit(manual,{link:true}).includes('https://'));
});

test('a day-old open signup cannot silently generate a fresh recruitment or join request',()=>{
 const g=parseSharedGrouping(fixture,code);
 const start=Number(g.startsAt)*1000;
 assert.ok(buildRecruit(g,{now:start+15*60_000}));
 assert.equal(buildRecruit(g,{now:start+24*60*60_000}),'');
 assert.equal(buildJoin(g,{now:start+24*60*60_000}),'');
});
