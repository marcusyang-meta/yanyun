// @vitest-environment jsdom
import React from 'react';
import {describe,it,expect,beforeEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {App} from '../src/main.jsx';
import {RaidGuidePanel,matchesRaid} from '../src/raid-guide.jsx';
import {RaidAssistantPanel} from '../src/companion.jsx';
beforeEach(()=>{cleanup();localStorage.clear()});
describe('offline raid guide',()=>{
 it('opens from actual App navigation, filters the dungeon, selects boss, role and returns',()=>{
  render(<App/>);fireEvent.click(screen.getByRole('button',{name:'副本攻略',exact:true}));
  expect(screen.getByRole('heading',{name:'副本攻略'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'10 人侠境',exact:true}));
  expect(screen.queryByRole('button',{name:/桃靥剑姬/})).toBeNull();
  fireEvent.change(screen.getByRole('textbox',{name:'搜索副本攻略'}),{target:{value:'Peng'}});
  fireEvent.click(screen.getByRole('button',{name:/鹏 · 电站机制/}));
  expect(screen.getByRole('heading',{name:'鹏 · 电站机制'})).toBeTruthy();
  expect(screen.getByText('磁力护盾',{selector:'.guide-chip'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'治疗',exact:true}));
  expect(screen.getByText(/笼中队友、磁力群伤/)).toBeTruthy();
  expect(screen.queryByText(/将 Boss 稳定在中部/)).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'返回游戏 Companion'}));expect(screen.getByText('燕云 Boss 助手')).toBeTruthy();
 });
 it('links a recognized boss to the same guide and labels only configured warning cues',()=>{
  render(<RaidGuidePanel initialBoss="Sleeping Daoist"/>);
  expect(screen.getByRole('heading',{name:'睡道人'})).toBeTruthy();
  expect(screen.getByText('Vine Prison',{selector:'strong'})).toBeTruthy();
  expect(screen.getByText('攻略补充 · 未配置自动提醒')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:/展开通用挑战提示/}));
  expect(screen.getByText('Bloodbath',{selector:'strong'})).toBeTruthy();
  expect(screen.getAllByRole('link').every(a=>a.href.startsWith('https://'))).toBe(true);
  expect(matchesRaid('Sleeping Daoist','5','睡道人')).toBe(true);
  expect(matchesRaid('Sleeping Daoist','10','睡道人')).toBe(true);
  expect(matchesRaid('Peng','10','鲲鹏图千山')).toBe(true);
 });
 it('opens a boss from live reminder and does not pass stale identity',()=>{
  const onGuide=vi.fn(),status={assistant:{active:true,boss:'Wayfarer',group_pack:"10 人侠境 · Horizon's Chart"},voice_enabled:true};
  const view=render(<RaidAssistantPanel native={false} status={status} fresh={true} onGuide={onGuide}/>);
  fireEvent.click(screen.getByRole('button',{name:'查看此 Boss 攻略'}));expect(onGuide).toHaveBeenCalledWith('Wayfarer');
  view.rerender(<RaidAssistantPanel native={false} status={status} fresh={false} onGuide={onGuide}/>);
  fireEvent.click(screen.getByRole('button',{name:'打开副本攻略库'}));expect(onGuide).toHaveBeenLastCalledWith(null);
 });
 it('shows empty state, resets and allows offline search across skills',()=>{
  render(<RaidGuidePanel initialBoss="Wayfarer"/>);
  fireEvent.change(screen.getByRole('textbox',{name:'搜索副本攻略'}),{target:{value:'Artifice Umbrella'}});
  expect(screen.getByText(/≈20s 碰伞窗口/)).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox',{name:'搜索副本攻略'}),{target:{value:'nonexistent'}});
  expect(screen.getByRole('heading',{name:'未找到攻略'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'清除筛选'}));
  expect(screen.getByRole('heading',{name:'天涯客 · 伞机制'})).toBeTruthy();
 });
});
it('shows an identified pre-pull Chinese boss and matched guide, not actual mode or running timer',()=>{
 const onGuide=vi.fn();const status={visible_boss:'Wayfarer',visible_dungeon:null,matched_dungeon:"Horizon's Chart",chinese_ocr_available:true,assistant:{active:false},voice_enabled:true};
 render(<RaidAssistantPanel native={false} status={status} fresh={true} onGuide={onGuide}/>);
 expect(screen.getByText('天涯客 · 伞机制')).toBeTruthy();
 expect(screen.getByText(/对应攻略：鲲鹏图千山/)).toBeTruthy();
 expect(screen.getByText(/等待战斗证据/)).toBeTruthy();
 expect(screen.queryByText(/本场可见确认/)).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'查看此 Boss 攻略'}));expect(onGuide).toHaveBeenCalledWith('Wayfarer');
});
