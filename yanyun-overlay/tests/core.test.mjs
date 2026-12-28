import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankState,parseActiveCodes,importText,allCodes,queue,currentCode,markOutcome,markCopied,undoOutcome,updateFeed,normalizeState} from '../src/core.mjs';
const page=(rows)=>'<html><title>Where Winds Meet</title>'+rows.map(([cls,code])=>'<article class="'+cls+'" data-code="'+code+'"></article>').join('')+'</html>';
const date=new Date('2026-12-27T00:00:00Z');
test('only published active cards, excludes expired and unsafe strings',()=>assert.deepEqual(parseActiveCodes(page([['code-card is-unused','Abcd123'],['code-card is-unused','Abcd123'],['code-card is-expired','Expired8'],['code-card is-unused','<bad>']])).map(x=>x.code),['Abcd123']));
test('empty or unrelated page fails closed',()=>assert.throws(()=>parseActiveCodes('<html>not a feed</html>')));
test('bounds input size',()=>assert.throws(()=>parseActiveCodes('x'.repeat(2_000_001))));
test('import dedup preserves case',()=>assert.deepEqual(importText('AbCd123\nAbCd123, ABCD123\nnot!').map(x=>x.code),['AbCd123','ABCD123']));
test('issuer spelling is preserved',()=>assert.deepEqual(allCodes({...blankState(),feed:[{code:'WWMUTD10',kind:'community'}]},date).map(x=>x.code),['wwmUTD10']));
test('expired known issuer not readded as uppercase community code',()=>assert.equal(allCodes({...blankState(),feed:[{code:'WWMUTD10'}]},new Date('2027-01-02')).length,0));
test('copy is not redemption',()=>{const s=markCopied(blankState(),'wwmUTD10');assert.equal(queue(s,date).length,1);assert.equal(currentCode(s,date).copied,true);});
test('record outcome and move to next',()=>{const s=markOutcome({...blankState(),feed:[{code:'OtherCode'}]},'wwmUTD10','redeemed');assert.equal(currentCode(s,date).code,'OtherCode');});
test('expired and already used not queued; undo restores',()=>{let s=markOutcome(blankState(),'wwmUTD10','already');assert.equal(queue(s,date).length,0);s=undoOutcome(s,'wwmUTD10');assert.equal(queue(s,date).length,1)});
test('refresh preserves personal outcomes and manual codes',()=>{const s={...markOutcome(blankState(),'Abcd123','already'),manual:[{code:'Manual123'}]};const n=updateFeed(s,page([['code-card is-unused','Abcd123']]),date);assert.equal(n.outcomes.Abcd123,'already');assert.equal(n.manual[0].code,'Manual123');assert.equal(n.syncedAt,date.toISOString())});
test('invalid state recovers, invalid rows removed',()=>{assert.deepEqual(normalizeState({version:99}),blankState());assert.equal(normalizeState({version:1,feed:[{code:'<bad>'},{code:'Good123'}]}).feed.length,1)});


test('successful exchanges remain separate from mailbox confirmation and survive reload', async()=>{
 const {blankState,markOutcome,normalizeState,pendingMailboxCodes,acknowledgeMailbox,undoOutcome,blankFixtureState}=await import('../src/core.mjs');
 let s=markOutcome(blankState(),'DemoCode','redeemed');
 s=markOutcome(s,'OtherCode','already');
 assert.deepEqual(pendingMailboxCodes(normalizeState(JSON.parse(JSON.stringify(s)))),['DemoCode']);
 s=acknowledgeMailbox(s,['DemoCode','OtherCode','Missing']);
 assert.deepEqual(s.mailChecked,{DemoCode:true});
 assert.deepEqual(pendingMailboxCodes(normalizeState(JSON.parse(JSON.stringify(s)))),[]);
 s=undoOutcome(s,'DemoCode');
 s=markOutcome(s,'DemoCode','redeemed');
 assert.deepEqual(pendingMailboxCodes(s),['DemoCode']);
 const f=markOutcome(blankFixtureState(),'TESTSUCCESS','redeemed');
 assert.deepEqual(pendingMailboxCodes(f),[]);
 assert.deepEqual(acknowledgeMailbox(f,['TESTSUCCESS']),f);
});
