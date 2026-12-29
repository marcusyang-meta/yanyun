import test from 'node:test';
import assert from 'node:assert/strict';
import {battleReviewCsv,buildBattleReview,mergeTimelineTail} from '../src/battle-review.mjs';

const row=(elapsed_ms,kind,fields={})=>({kind,elapsed_ms,...fields});
const exact=value=>({metric:'boss_hp_tenths',value});
const pixel=value=>({metric:'boss_bar_fill_tenths',value});
const hpRow=(t,reading)=>row(t,'metric_observed',{reading});
const enter=t=>row(t,'scene_entered',{scene:'combat'});
const exit=(t,observed_ms,reason='changed_scene')=>row(t,'scene_left',{scene:'combat',observed_ms,reason});
const boss=(t,boss='Wayfarer')=>row(t,'boss_identified',{boss});
const mechanic=(t,prompt,boss='Wayfarer',reading)=>row(t,'mechanic_detected',{boss,prompt,reading});
const prediction=(t,prediction_id,prompt,source,extra={})=>row(t,'prediction_issued',{boss:'Wayfarer',prediction_id,prompt,source,...extra});
const resolve=(t,prediction_id,prompt,source,outcome)=>row(t,'prediction_resolved',{boss:'Wayfarer',prediction_id,prompt,source,outcome});
const session=(events,opt={})=>({schema_version:3,summary:{id:'1-1',event_count:events.length,dropped_events:0,...opt},events:events.map((e,i)=>({seq:i+1,...e}))});
const begin=[row(0,'session_started'),row(0,'prediction_audit_started'),enter(1000),hpRow(1250,pixel(980)),boss(1250)];
test('makes a local per-boss review: named HP, phase spans, linked time/HP estimates, OCR-only labels and next calibration',()=>{
 const s=session([...begin,
  row(1250,'calibration_snapshot',{boss:'Wayfarer',learned_triggers:2}),
  prediction(1500,3,'Artifice Halberd','time',{expected_elapsed_ms:2700,evidence:4}),
  prediction(1600,4,'Dragon Rise','health',{reading:exact(770),evidence:3}),
  row(1900,'prompt_observed',{prompt:'Dragon Rise'}),
  resolve(2000,4,'Dragon Rise','health','observed'),mechanic(2000,'Dragon Rise','Wayfarer',exact(783)),
  row(2100,'prompt_observed',{prompt:'Unreadable effect'}),
  resolve(2450,3,'Artifice Halberd','time','observed'),
  row(2450,'phase_observed',{boss:'Wayfarer',prompt:'Artifice Halberd',phase:'风暴乘伞'}),
  mechanic(2450,'Artifice Halberd','Wayfarer',pixel(730)),
  mechanic(3900,'Hailbloom'),
  exit(4500,3100),
  row(4500,'calibration_snapshot',{boss:'Wayfarer',learned_triggers:3}),
 ]);
 const r=buildBattleReview(s);const [p]=r.pulls;
 assert.equal(r.prediction_audit,'recorded');
 assert.equal(p.boss,'Wayfarer');
 assert.equal(p.start_elapsed_ms,1250);
 assert.equal(p.end_elapsed_ms,4100);
 assert.equal(p.observation_span_ms,2850);
 assert.deepEqual(p.phases.map(s=>[s.label,s.observed_span_ms,s.source]),[[null,1200,'not_identified'],['风暴乘伞',1650,'visible_phase_anchor']]);
 assert.equal(p.calibration.learned_triggers,2);
 assert.equal(p.calibration_after_pull.learned_triggers,3);
 assert.equal(p.predictions[0].timing_error_ms,-250);
 assert.equal(p.predictions[0].warning_lead_ms,950);
 assert.equal(p.predictions[1].hp_error_tenths,13);
 assert.equal(p.predictions[1].expected_elapsed_ms,null);
 assert.deepEqual(p.mechanics.map(m=>m.warning_status),['linked_advance_warning','not_assessable','linked_advance_warning','no_matching_advance_warning_logged']);
 assert.equal(p.counts.no_matching_advance_warning,1);
 assert.equal(p.counts.other_ocr_labels,1);
});
test('does not connect or cross-match bosses, including metrics before the name and resolved warning in the switching frame',()=>{
 const s=session([...begin, prediction(1400,5,'Dragon Rise','repeat',{expected_elapsed_ms:3200}),
  hpRow(2200,exact(1000)),
  resolve(2200,5,'Dragon Rise','repeat','interrupted'),boss(2200,'睡道人'),
  mechanic(2250,'Illusion Donkey','Sleeping Daoist',exact(990)),
  row(2600,'boss_name_unavailable'),hpRow(2700,pixel(601)),
  boss(2800,'Sleeping Daoist'),hpRow(2820,pixel(568)),exit(3300,2100)
 ]);
 const r=buildBattleReview(s);
 assert.deepEqual(r.pulls.map(p=>p.boss),['Wayfarer','Sleeping Daoist',null,'Sleeping Daoist']);
 assert.equal(r.pulls[0].predictions[0].outcome,'interrupted');
 assert.equal(r.pulls[0].end_reason,'boss_changed');
 assert.deepEqual(r.pulls[0].hp_segments.flatMap(s=>s.points.map(p=>p.value_tenths)),[980]);
 assert.deepEqual(r.pulls[1].hp_segments.flatMap(s=>s.points.map(p=>p.value_tenths)),[1000]);
 assert.equal(r.pulls[1].counts.visible_mechanics,1);
 assert.equal(r.pulls[2].hp_segments[0].points[0].value_tenths,601);
});
test('splits even the same boss at scene/capture boundaries and disconnects HP over metric gaps',()=>{
 const r=buildBattleReview(session([...begin,
  hpRow(1600,pixel(960)),row(1750,'metric_unavailable',{metric:'boss_bar_fill_tenths'}),hpRow(1900,pixel(900)),
  hpRow(1950,exact(910)),hpRow(2000,pixel(890)),hpRow(2050,exact(905)),
  exit(2500,1100,'focus_lost'),row(2500,'capture_paused',{reason:'focus_lost'}),
  row(3500,'capture_resumed'),enter(3600),boss(3700),hpRow(4000,exact(900)),
  hpRow(9300,exact(805)),exit(9700,5750),row(11000,'session_stopped')
 ]));
 assert.equal(r.pulls.length,2);
 assert.deepEqual(r.pulls[0].hp_segments.map(s=>s.points.map(p=>p.value_tenths)),[[980,960],[900,890],[910,905]]);
 assert.equal(r.pulls[0].end_reason,'focus_lost');
 assert.deepEqual(r.pulls[1].hp_segments.map(s=>s.points.map(p=>p.value_tenths)),[[900],[805]]);
});
test('keeps expired, interrupted, missing-links, and outstanding warnings distinct and never fabricates actual misses',()=>{
 const s=session([...begin,
   prediction(1400,1,'Hailbloom','time',{expected_elapsed_ms:2000}),prediction(1450,2,'Dragon Rise','health',{reading:exact(600)}),
   resolve(2100,1,'Hailbloom','time','expired_unconfirmed'),resolve(2150,2,'Dragon Rise','health','observed'),
   mechanic(2200,'Artifice Halberd'),
   prediction(2250,3,'Dragonspine Sunderer','time',{expected_elapsed_ms:3400}),
   exit(3000,1600,'capture_error')
 ]);
 const r=buildBattleReview(s);const p=r.pulls[0];
 assert.deepEqual(p.predictions.map(x=>x.outcome),['expired_unconfirmed','observed_link_unconfirmed','unknown_after_boundary']);
 assert.equal(p.counts.observed,0);
 assert.equal(p.counts.expired_unconfirmed,1);
 assert.equal(p.counts.unknown,2);
 assert.equal(p.mechanics[0].warning_status,'no_matching_advance_warning_logged');
 const incomplete=buildBattleReview({...s,events:s.events.slice(3)},{inputComplete:false});
 assert.equal(incomplete.prediction_audit,'incomplete_log');assert.equal(incomplete.pulls.length,0);
 const old=buildBattleReview({...session([enter(1000),boss(1200),mechanic(1500,'Artifice Halberd'),exit(1700,600)]),schema_version:2});
 assert.equal(old.prediction_audit,'unsupported_or_unknown');
 assert.equal(old.pulls[0].mechanics[0].warning_status,'not_assessable');
 assert.equal(old.pulls[0].phases.at(-1).source,'recognized_visible_cue');
});
test('serializes all retained structured evidence to harmless spreadsheet-compatible CSV',()=>{
 const r=buildBattleReview(session([...begin,row(2000,'prompt_observed',{prompt:' =HYPERLINK("foo")'}),exit(2600,1400)]));
 const csv=battleReviewCsv(r);
 assert.match(csv,/"session_id","pull","boss"/);
 assert.match(csv,/"' =HYPERLINK\(""foo""\)"/);
 assert.match(csv,/"visible_label"/);
 assert.doesNotMatch(csv,/actual_miss|fake_dps/i);
});
test('merges snapshots and adjacent live suffix without duplicate or invalid old-session data',()=>{
 const event=seq=>({seq});
 const previous={summary:{id:'x'},events:[1,2,3,4].map(event)};
 assert.deepEqual(mergeTimelineTail(previous,[3,4,5,6].map(event),{id:'x',dropped_events:1}).map(e=>e.seq),[2,3,4,5,6]);
 assert.deepEqual(mergeTimelineTail(previous,[4,5].map(event),{id:'y'}).map(e=>e.seq),[4,5]);
 assert.deepEqual(mergeTimelineTail(previous,[7,8].map(event),{id:'x'}).map(e=>e.seq),[7,8]);
 assert.deepEqual(mergeTimelineTail(previous,[1,2].map(event),{id:'x'}).map(e=>e.seq),[1,2,3,4]);
});

test('review exports confirmed context and conflicts while retaining unknown-pull observations',()=>{
 const context={encounter:"Horizon's Chart",players:10,difficulty:'Hard'};
 const s=session([...begin,row(1300,'encounter_context_observed',{source:'visible',context}),mechanic(1430,'Dragon Rise'),
   row(2000,'encounter_context_invalidated',{source:'visible',reason:'conflicting_visible_context'}),exit(2300,1150),
   enter(3000),boss(3100),mechanic(3500,'Dragon Rise'),exit(4000,700)]);
 const r=buildBattleReview(s);const [first,second]=r.pulls;
 assert.deepEqual(first.encounter_context,{...context,source:'visible',elapsed_ms:1300});
 assert.equal(first.encounter_context_invalidated,true);
 assert.equal(second.encounter_context,null);assert.equal(second.counts.visible_mechanics,1);
 assert.match(battleReviewCsv(r),/"conflicting_context"/);
 assert.match(battleReviewCsv(r),/"context_unknown"/);
});
