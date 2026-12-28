import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {fixtureCodes} from '../src/core.mjs';
import {classifyResult,runBatch} from '../src/automation.mjs';
test('isolated fixture requires reopening the popup for every code and closes after confirm',()=>{
 const dom=new JSDOM(readFileSync(new URL('../samples/offline-redemption.html',import.meta.url),'utf8'),{runScripts:'dangerously'});
 try {
 const d=dom.window.document, open=d.querySelector('#open'),dialog=d.querySelector('#dialog'),input=d.querySelector('#code'),submit=d.querySelector('#submit');
 assert.equal(dialog.hidden,true);submit.click();assert.equal(d.querySelector('#attempts').textContent,'Attempts: 0');
 const expected=['redeemed','already','expired',null];
 for(const [i,code] of fixtureCodes.entries()){
  open.click();assert.equal(dialog.hidden,false);assert.equal(open.disabled,true);
  input.value=code;submit.click();assert.equal(dialog.hidden,true);assert.equal(input.value,'');
  assert.equal(classifyResult(d.querySelector('#status').textContent),expected[i]);
  assert.equal(d.querySelector('#attempts').textContent,'Attempts: '+(i+1));
  assert.equal(d.querySelector('#opens').textContent,'Opened: '+(i+1));
  submit.click();assert.equal(d.querySelector('#attempts').textContent,'Attempts: '+(i+1));
 }
 } finally {dom.window.close()}
});

test('end-to-end fixture queue opens one dialog per candidate and stops on verification',async()=>{
 const dom=new JSDOM(readFileSync(new URL('../samples/offline-redemption.html',import.meta.url),'utf8'),{runScripts:'dangerously'});
 const w={hwnd:1,pid:2,width:1920,height:1080};const pt=(x,y,signature)=>({...w,x,y,signature});
 const cal={open:pt(800,150),baseAnchor:pt(100,100,Array(81).fill(0x00aabb)),inputStart:pt(200,300),inputEnd:pt(500,350),submit:pt(600,330),anchor:pt(250,200,Array(81).fill(0x123456)),resultStart:pt(100,600),resultEnd:pt(600,650)};
 try {
 const d=dom.window.document,dialog=d.querySelector('#dialog'),status=d.querySelector('#status'),outcomes=[];
 const r=await runBatch({codes:fixtureCodes,calibration:cal,adapter:async code=>{
  assert.equal(dialog.hidden,true);status.textContent=''; // emulate elapsed toast-clear wait
  d.querySelector('#open').click();assert.equal(dialog.hidden,false);
  d.querySelector('#code').value=code;d.querySelector('#submit').click();
  return {observed:true,before:'',after:status.textContent};
 },onResult:(code,outcome)=>outcomes.push([code,outcome])});
 assert.equal(r.status,'uncertain');assert.equal(r.count,3);assert.equal(r.code,'TESTUNKNOWN');
 assert.deepEqual(outcomes,[['TESTSUCCESS','redeemed'],['TESTALREADY','already'],['TESTEXPIRED','expired']]);
 assert.equal(d.querySelector('#attempts').textContent,'Attempts: 4');
 assert.equal(d.querySelector('#opens').textContent,'Opened: 4');
 } finally {dom.window.close()}
});
