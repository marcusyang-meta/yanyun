// @vitest-environment jsdom
import React from 'react';
import {describe,it,expect,vi,beforeEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {App} from '../src/main.jsx';
const KEY='yanyun-codes-v1';
const writeText=vi.fn(async()=>{});
beforeEach(()=>{cleanup();localStorage.clear();writeText.mockClear();Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}})});
describe('desktop preview',()=>{
it('imports, copies, records result then copies next; outcome survives reload',async()=>{
  const first=render(<App initialTab="codes"/>);
  fireEvent.click(screen.getByRole('button',{name:'＋ 导入'}));
  fireEvent.change(screen.getByPlaceholderText('一行一个兑换码'),{target:{value:'SampleCode123\nOtherCode456\nSampleCode123'}});
  fireEvent.click(screen.getByRole('button',{name:'导入候选码'}));
  const initial=first.container.querySelector('.code').textContent;
  fireEvent.click(screen.getByRole('button',{name:'复制兑换码',exact:true}));
  await waitFor(()=>expect(writeText).toHaveBeenCalledWith(initial));
  await waitFor(()=>expect(screen.getByText(/已复制，请在游戏中粘贴/)).toBeTruthy());
  fireEvent.click(screen.getByRole('button',{name:'已领取 ✓'}));
  await waitFor(()=>expect(first.container.querySelector('.code').textContent).not.toEqual(initial));
  const next=first.container.querySelector('.code').textContent;
  await waitFor(()=>expect(writeText).toHaveBeenLastCalledWith(next));
  expect(JSON.parse(localStorage.getItem(KEY)).outcomes[initial]).toBe('redeemed');
  first.unmount();render(<App initialTab="codes"/>);
  expect(screen.getByText(next,{selector:'.code'})).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox',{name:'状态筛选'}),{target:{value:'redeemed'}});
  expect(screen.getByText(initial,{selector:'strong'})).toBeTruthy();
});
it('switches to compact mode and returns',async()=>{
const result=render(<App initialTab="codes"/>);fireEvent.click(screen.getByRole('button',{name:'浮窗模式 ↗'}));await waitFor(()=>expect(result.container.querySelector('.compact')).toBeTruthy());
fireEvent.click(screen.getByRole('button',{name:'展开'}));await waitFor(()=>expect(result.container.querySelector('.shell')).toBeTruthy());
});
it('failed clipboard write never marks copied or redeemed',async()=>{
writeText.mockRejectedValueOnce(new Error('test failure'));render(<App initialTab="codes"/>);
fireEvent.click(screen.getByRole('button',{name:'＋ 导入'}));fireEvent.change(screen.getByPlaceholderText('一行一个兑换码'),{target:{value:'SampleCode123'}});fireEvent.click(screen.getByRole('button',{name:'导入候选码'}));
fireEvent.click(screen.getByRole('button',{name:'复制兑换码',exact:true}));await waitFor(()=>expect(screen.getByText(/复制失败/)).toBeTruthy());
const state=JSON.parse(localStorage.getItem(KEY));expect(state.copied).toBe(null);expect(state.outcomes).toEqual({});
});
});

describe('isolated offline mode',()=>{
it('uses only fixture codes, keeps real state untouched and disables import/sync',async()=>{
 localStorage.setItem(KEY,JSON.stringify({version:1,feed:[{code:'RealFeed',source:'community'}],manual:[{code:'RealManual',source:'manual'}],outcomes:{RealFeed:'already'}}));
 render(<App initialTab="codes"/>);
 await waitFor(()=>expect(screen.getByText('RealManual',{selector:'strong'})).toBeTruthy());
 fireEvent.click(screen.getByRole('button',{name:'离线测试',exact:true}));
 await waitFor(()=>expect(screen.getByText('TESTSUCCESS',{selector:'.code'})).toBeTruthy());
 expect(screen.queryByText('RealManual',{selector:'strong'})).toBeNull();
 expect(screen.getByRole('button',{name:'＋ 导入'}).disabled).toBe(true);
 expect(screen.getByRole('button',{name:'⟳ 更新码表'}).disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'已领取 ✓'}));
 await waitFor(()=>expect(screen.getByText('TESTALREADY',{selector:'.code'})).toBeTruthy());
 expect(JSON.parse(localStorage.getItem(KEY)).outcomes).toEqual({RealFeed:'already'});
 fireEvent.click(screen.getByRole('button',{name:'退出离线测试',exact:true}));
 await waitFor(()=>expect(screen.getByText('RealManual',{selector:'strong'})).toBeTruthy());
 expect(screen.queryByText('TESTALREADY',{selector:'.code'})).toBeNull();
});
});

describe('Companion landing',()=>{it('defaults to read-only companion and retains access to codes',()=>{render(<App/>);expect(screen.getByText('燕云 Boss 助手')).toBeTruthy();expect(screen.getByRole('button',{name:'开启游戏 Companion'}).disabled).toBe(true);fireEvent.click(screen.getByRole('button',{name:'兑换码助手',exact:true}));expect(screen.getByRole('button',{name:'＋ 导入'})).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'游戏 Companion'}));expect(screen.getByText('燕云 Boss 助手')).toBeTruthy()})});

import {TimelinePanel,hpSegments,eventLabel} from '../src/timeline.jsx';
describe('timeline replay',()=>{
 const e=(seq,kind,fields={})=>({seq,kind,at_ms:1000+seq*1000,elapsed_ms:seq*1000,...fields});
 const events=[e(1,'session_started'),e(2,'scene_entered',{scene:'combat'}),e(3,'metric_observed',{reading:{metric:'boss_hp_tenths',value:750}}),e(4,'capture_paused',{reason:'focus_lost'}),e(5,'capture_resumed'),e(6,'metric_observed',{reading:{metric:'boss_hp_tenths',value:500}})];
 it('never connects HP observations across a capture gap',()=>{expect(hpSegments(events)).toEqual([[[3000,75]],[[6000,50]]]);expect(eventLabel(events[3])).toContain('游戏切到后台')});
 it('shows timeline, explicit gap, and filters metrics',()=>{render(<TimelinePanel native={false} status={{session:{id:'1-1',elapsed_ms:6000,sampled_ms:4000,combat_observed_ms:2000,samples:5,event_count:6},recent_events:events}}/>);expect(screen.getByRole('img',{name:'Boss 血条 / 血量观察曲线'})).toBeTruthy();expect(screen.getByText(/采集中断 · 游戏切到后台/)).toBeTruthy();fireEvent.change(screen.getByRole('combobox',{name:'时间轴筛选'}),{target:{value:'metric'}});expect(screen.queryByText(/采集中断 · 游戏切到后台/)).toBeNull();expect(screen.getByText(/Boss 血量（明确数值）：50.0%/)).toBeTruthy()});
});

it('labels visual HP as estimated and records named HUD prompts',()=>{expect(eventLabel({kind:'metric_observed',reading:{metric:'boss_bar_fill_tenths',value:656}})).toContain('≈65.6%');expect(eventLabel({kind:'boss_identified',boss:'Sleeping Daoist'})).toContain('Sleeping Daoist');expect(eventLabel({kind:'prompt_observed',prompt:'Illusion Donkey'})).toContain('Illusion Donkey');expect(hpSegments([{kind:'metric_observed',elapsed_ms:0,reading:{metric:'boss_bar_fill_tenths',value:650}},{kind:'metric_observed',elapsed_ms:1000,reading:{metric:'boss_hp_tenths',value:600}}])).toEqual([[[0,65]],[[1000,60]]]);});

import {RaidAssistantPanel} from '../src/companion.jsx';
it('renders DBM observed warning, estimated timer, and suppresses stale display',()=>{
 const onToggleVoice=vi.fn(),onSelectVoice=vi.fn(),onPreviewVoice=vi.fn();
 const status={enabled:true,voice_enabled:true,voice_available:true,assistant:{active:true,boss:'Wayfarer',group_pack:"10 人侠境 · Horizon's Chart",observed_seconds:41,warning:{cue:'Dragon Rise',text:'看点名，利用伞规避伤害',estimated:false},timers:[{cue:'Hailbloom',remaining_seconds:5,remaining_permille:250,estimated:true}]}};
 const ui=render(<RaidAssistantPanel native={true} status={status} fresh={true} onToggleVoice={onToggleVoice} onSelectVoice={onSelectVoice} onPreviewVoice={onPreviewVoice}/>);
 expect(screen.getByText('Wayfarer')).toBeTruthy();expect(screen.getByText(/匹配团本模块：10 人侠境/)).toBeTruthy();expect(screen.getByText('画面机制')).toBeTruthy();
 expect(screen.getByText('≈ Hailbloom')).toBeTruthy();expect(screen.getByText('5s')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'语音开启 · 静音'}));expect(onToggleVoice).toHaveBeenCalledTimes(1);
 expect(screen.getByLabelText('语音包').value).toBe('energetic');fireEvent.change(screen.getByLabelText('语音包'),{target:{value:'english'}});expect(onSelectVoice).toHaveBeenCalledWith('english');fireEvent.click(screen.getByRole('button',{name:'试听小燕'}));expect(onPreviewVoice).toHaveBeenCalledTimes(1);
 ui.rerender(<RaidAssistantPanel native={true} status={status} fresh={false} onToggleVoice={onToggleVoice}/>);
 expect(screen.queryByText('≈ Hailbloom')).toBeNull();expect(screen.queryByText('Dragon Rise')).toBeNull();
});

it('renders health estimates separately from stage and time predictions',()=>{
 const status={enabled:true,assistant:{active:true,boss:'Wayfarer',observed_seconds:32,phase:'盾阶段',next_phase_hint:'下一环节：放伞',learned_triggers:2,
 warning:{cue:'Dragon Rise',text:'血量预计',estimated:true,source:'health'},timers:[{cue:'Hailbloom',source:'health',health:[745,700],remaining_seconds:0,remaining_permille:150},{cue:'碰伞窗口',source:'phase',remaining_seconds:7,remaining_permille:350}]}};
 const ui=render(<RaidAssistantPanel native={true} status={status} fresh={true}/>);
 expect(screen.getByText('血量估算预警')).toBeTruthy();
 expect(screen.getByText('HP 74.5% → 70.0%')).toBeTruthy();
 expect(screen.getByText('下一环节：放伞（依据已出现的阶段）')).toBeTruthy();
 expect(screen.getByText('≈ 碰伞窗口 · 机制窗口')).toBeTruthy();
 expect(screen.getByText('7s')).toBeTruthy();
 expect(eventLabel({kind:'mechanic_detected',boss:'Wayfarer',prompt:'Dragon Rise',reading:{metric:'boss_bar_fill_tenths',value:745}})).toContain('≈74.5%');
 ui.rerender(<RaidAssistantPanel native={true} status={status} fresh={false}/>);
 expect(screen.queryByText('HP 74.5% → 70.0%')).toBeNull();
});
