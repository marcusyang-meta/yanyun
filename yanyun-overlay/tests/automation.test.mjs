import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyResult,validCalibration,runBatch,startBlocker,nativeReason} from '../src/automation.mjs';
const w={hwnd:100,pid:11,width:1920,height:1080,title:'Yanyun Offline Redemption Fixture'};
const pt=(x,y,extra={})=>({...w,x,y,...extra});
const cal={open:pt(800,150),baseAnchor:pt(150,150,{signature:Array(81).fill(0x00aabb)}),inputStart:pt(200,300),inputEnd:pt(500,350),submit:pt(700,400),anchor:pt(1000,200,{signature:Array(81).fill(0)}),resultStart:pt(400,500),resultEnd:pt(1000,570)};
const response=(after,before='')=>({observed:true,after,before});
test('recognizes only specific unambiguous status phrases',()=>{
 for(const line of ['Redeemed successfully','successfully redeemed','兑换成功','领取成功'])assert.equal(classifyResult(line),'redeemed');
 for(const line of ['Already redeemed','Already used','兑换码已使用'])assert.equal(classifyResult(line),'already');
 for(const line of ['Code has expired','Invalid gift code','兑换码已过期'])assert.equal(classifyResult(line),'expired');
 for(const line of ['Success','not redeemed successfully','Redeemed successfully. Network error','Already redeemed? Invalid gift code','Captcha','兑换失败','unknown',''])assert.equal(classifyResult(line),null,line);
});
test('only accepts coherent visible-window calibration',()=>{
 assert.ok(validCalibration(cal));
 for(const input of [{...cal,open:undefined},{...cal,baseAnchor:{...cal.baseAnchor,signature:[]}},{...cal,inputEnd:pt(220,310)},{...cal,submit:pt(250,325)},{...cal,anchor:{...cal.anchor,pid:99}},{...cal,resultEnd:pt(350,490)},{...cal,anchor:pt(1000,200)}])assert.equal(validCalibration(input),false);
});
test('batch submits each unique code once, records specific outcomes',async()=>{
 const called=[],results=[];
 const r=await runBatch({codes:['CodeA','CodeB','CodeA','CodeC'],calibration:cal,adapter:async(code,c,first)=>{called.push([code,first]);return response({'CodeA':'Redeemed successfully','CodeB':'Already redeemed','CodeC':'Code has expired'}[code]);},onResult:async(...args)=>results.push(args)});
 assert.deepEqual(called,[['CodeA',true],['CodeB',false],['CodeC',false]]);
 assert.deepEqual(results,[['CodeA','redeemed'],['CodeB','already'],['CodeC','expired']]);assert.equal(r.status,'complete');
});
test('unreadable or stale response stops before next code, never marks success',async()=>{
 for(const reply of [response('unknown'),response('Already redeemed','Already redeemed'),{observed:false,reason:'focus changed'}]){
  const called=[],results=[];
  const r=await runBatch({codes:['CodeA','CodeB'],calibration:cal,adapter:async c=>{called.push(c);return reply},onResult:(...args)=>results.push(args)});
  assert.deepEqual(called,['CodeA']);assert.deepEqual(results,[]);assert.equal(r.status,'uncertain');
 }
});
test('stopping during a step preserves its verified result and prevents next input',async()=>{
 let stop=false;const called=[],results=[];
 const r=await runBatch({codes:['CodeA','CodeB'],calibration:cal,adapter:async c=>{called.push(c);stop=true;return response('Redeemed successfully')},onResult:(...args)=>results.push(args),stopped:()=>stop});
 assert.deepEqual(called,['CodeA']);assert.deepEqual(results,[['CodeA','redeemed']]);assert.equal(r.status,'stopped');
});
test('native input/focus failure and invalid calibration never proceed',async()=>{
 const calls=[];
 const r=await runBatch({codes:['CodeA','CodeB'],calibration:cal,adapter:async c=>{calls.push(c);throw Error('focus changed')},onResult:()=>assert.fail('invented result')});
 assert.equal(r.status,'uncertain');assert.deepEqual(calls,['CodeA']);
 await assert.rejects(runBatch({codes:['CodeA'],calibration:{},adapter:()=>assert.fail('uncalibrated input'),onResult:()=>{}}));
});

import {blankFixtureState,fixtureCodes,queue,markOutcome,normalizeState} from '../src/core.mjs';
test('offline fixture queue is isolated from real candidate seed, cached feed and local history',async()=>{
 const live=normalizeState({version:1,feed:[{code:'REALFEED'}],manual:[{code:'REALMANUAL'}],outcomes:{REALFEED:'already'},fixture:true});
 assert.equal(live.fixture,undefined);
 assert.ok(queue(live,new Date('2026-12-27')).some(x=>x.code==='wwmUTD10'));
 let fixture={...blankFixtureState(),feed:live.feed,manual:live.manual};
 assert.deepEqual(queue(fixture).map(x=>x.code),fixtureCodes);
 const called=[];
 const replies={TESTSUCCESS:'Redeemed successfully',TESTALREADY:'Already redeemed',TESTEXPIRED:'Code has expired',TESTUNKNOWN:'Verification required'};
 const r=await runBatch({codes:queue(fixture).map(x=>x.code),calibration:cal,adapter:async c=>{called.push(c);return response(replies[c])},onResult:(c,o)=>{fixture=markOutcome(fixture,c,o)}});
 assert.deepEqual(called,fixtureCodes);
 assert.equal(r.status,'uncertain');assert.equal(r.count,3);
 assert.deepEqual(queue(fixture).map(x=>x.code),['TESTUNKNOWN']);
 assert.deepEqual(live.outcomes,{REALFEED:'already'});
});

test('fresh native auto mode has no eight-point or checkbox blocker',()=>{
 const initial={native:true,pending:2,busy:false,manual:false,calibration:{},permitted:false,fixture:false};
 assert.equal(startBlocker(initial),'');
 assert.match(startBlocker({...initial,manual:true}),/8/);
 assert.match(startBlocker({...initial,native:false}),/EXE/);
 assert.match(startBlocker({...initial,pending:0}),/没有待兑换码/);
 assert.match(startBlocker({...initial,busy:true}),/稍候/);
 assert.match(nativeReason('INPUT_NOT_VERIFIED'),/未点击确认/);
});
test('auto discovery dispatches without calibration and stops on first unknown result',async()=>{
 const called=[];
 const result=await runBatch({autoDiscover:true,codes:['AAAA','BBBB'],calibration:{},adapter:async(code)=>{called.push(code);return {observed:false,reason:'SCREEN_NOT-RECOGNIZED'}},onResult:()=>assert.fail('unverified result')});
 assert.equal(result.status,'uncertain');assert.deepEqual(called,['AAAA']);assert.equal(result.count,0);
});
