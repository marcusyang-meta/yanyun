// @vitest-environment jsdom
import React from 'react';
import {describe,it,expect,vi,beforeEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {App} from '../src/main.jsx';
const KEY='yanyun-codes-v1';
const writeText=vi.fn(async()=>{});
beforeEach(()=>{cleanup();localStorage.clear();writeText.mockClear();Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}})});
describe('desktop preview',()=>{
it('defaults to the real in-game instructions, not auto input',()=>{
 const result=render(<App/>);
 expect(screen.getByRole('region',{name:'国际服兑换流程'})).toBeTruthy();
 expect(screen.getByText(/Esc → 设置 → 其他/)).toBeTruthy();
 expect(result.queryByRole('button',{name:/一键自动兑换/})).toBeNull();
});
it('imports, copies, records result then copies next; outcome survives reload',async()=>{
  const first=render(<App/>);
  fireEvent.click(screen.getByRole('button',{name:'＋ 导入'}));
  fireEvent.change(screen.getByPlaceholderText('一行一个兑换码'),{target:{value:'SampleCode123\nOtherCode456\nSampleCode123'}});
  fireEvent.click(screen.getByRole('button',{name:'导入候选码'}));
  const initial=first.container.querySelector('.code').textContent;
  fireEvent.click(screen.getByRole('button',{name:'复制兑换码',exact:true}));
  await waitFor(()=>expect(writeText).toHaveBeenCalledWith(initial));
  await waitFor(()=>expect(screen.getByText(/已复制，请在游戏中粘贴/)).toBeTruthy());
  fireEvent.click(screen.getByRole('button',{name:'兑换成功 ✓'}));
  await waitFor(()=>expect(first.container.querySelector('.code').textContent).not.toEqual(initial));
  const next=first.container.querySelector('.code').textContent;
  await waitFor(()=>expect(writeText).toHaveBeenLastCalledWith(next));
  expect(JSON.parse(localStorage.getItem(KEY)).outcomes[initial]).toBe('redeemed');
  expect(screen.getByText('1 个成功兑换尚未核对邮件')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'已核对邮件'}));
  await waitFor(()=>expect(JSON.parse(localStorage.getItem(KEY)).mailChecked[initial]).toBe(true));
  first.unmount();render(<App/>);
  expect(screen.getByText(next,{selector:'.code'})).toBeTruthy();
  expect(screen.getByText('暂无未核对的成功兑换记录')).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox',{name:'状态筛选'}),{target:{value:'redeemed'}});
  expect(screen.getByText(initial,{selector:'strong'})).toBeTruthy();
});
it('switches to compact mode and returns',async()=>{
const result=render(<App/>);fireEvent.click(screen.getByRole('button',{name:'浮窗模式 ↗'}));await waitFor(()=>expect(result.container.querySelector('.compact')).toBeTruthy());
fireEvent.click(screen.getByRole('button',{name:'展开'}));await waitFor(()=>expect(result.container.querySelector('.shell')).toBeTruthy());
});
it('failed clipboard write never marks copied or redeemed',async()=>{
writeText.mockRejectedValueOnce(new Error('test failure'));render(<App/>);
fireEvent.click(screen.getByRole('button',{name:'＋ 导入'}));fireEvent.change(screen.getByPlaceholderText('一行一个兑换码'),{target:{value:'SampleCode123'}});fireEvent.click(screen.getByRole('button',{name:'导入候选码'}));
fireEvent.click(screen.getByRole('button',{name:'复制兑换码',exact:true}));await waitFor(()=>expect(screen.getByText(/复制失败/)).toBeTruthy());
const state=JSON.parse(localStorage.getItem(KEY));expect(state.copied).toBe(null);expect(state.outcomes).toEqual({});
});
});

describe('isolated offline mode',()=>{
it('uses only fixture codes, keeps real state untouched and disables import/sync',async()=>{
 localStorage.setItem(KEY,JSON.stringify({version:1,feed:[{code:'RealFeed',source:'community'}],manual:[{code:'RealManual',source:'manual'}],outcomes:{RealFeed:'already'}}));
 render(<App/>);
 await waitFor(()=>expect(screen.getByText('RealManual',{selector:'strong'})).toBeTruthy());
 fireEvent.click(screen.getByRole('button',{name:'离线测试',exact:true}));
 await waitFor(()=>expect(screen.getByText('TESTSUCCESS',{selector:'.code'})).toBeTruthy());
 expect(screen.queryByText('RealManual',{selector:'strong'})).toBeNull();
 expect(screen.getByRole('button',{name:'＋ 导入'}).disabled).toBe(true);
 expect(screen.getByRole('button',{name:'⟳ 更新码表'}).disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'兑换成功 ✓'}));
 await waitFor(()=>expect(screen.getByText('TESTALREADY',{selector:'.code'})).toBeTruthy());
 expect(JSON.parse(localStorage.getItem(KEY)).outcomes).toEqual({RealFeed:'already'});
 fireEvent.click(screen.getByRole('button',{name:'退出离线测试',exact:true}));
 await waitFor(()=>expect(screen.getByText('RealManual',{selector:'strong'})).toBeTruthy());
 expect(screen.queryByText('TESTALREADY',{selector:'.code'})).toBeNull();
});
});
