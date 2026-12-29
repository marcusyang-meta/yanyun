// @vitest-environment jsdom
import React from 'react';
import {describe,it,expect,beforeEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {App} from '../src/main.jsx';
import {appearanceKey,readAppearance,writeAppearance,desktopTheme} from '../src/desktop-theme.mjs';
describe('shared Astryx desktop shell',()=>{
 beforeEach(()=>{cleanup();localStorage.clear()});
 it('uses the shared theme and persists a selected appearance',async()=>{
  const app=render(<App/>);
  expect(desktopTheme.name??desktopTheme.id??desktopTheme.slug??document.documentElement.dataset.astryxTheme).toBeTruthy();
  expect(document.documentElement.dataset.astryxTheme).toBe('yanyun-modern');
  expect(document.documentElement.dataset.theme).toBe('light');
  fireEvent.click(screen.getByRole('radio',{name:'深色'}));
  await waitFor(()=>expect(document.documentElement.dataset.theme).toBe('dark'));
  expect(readAppearance()).toBe('dark');
  app.unmount();render(<App/>);
  expect(document.documentElement.dataset.theme).toBe('dark');
 });
 it('rejects invalid appearance and keeps the saved choice',()=>{
  writeAppearance('system');writeAppearance('neon');
  expect(localStorage.getItem(appearanceKey)).toBe('system');
  localStorage.setItem(appearanceKey,'invalid');
  expect(readAppearance()).toBe('light');
 });
 it('navigates through the same shell without replacing theme',async()=>{
  render(<App/>);
  fireEvent.click(screen.getByRole('button',{name:'副本攻略',exact:true}));
  await waitFor(()=>expect(screen.getByRole('heading',{name:'副本攻略'})).toBeTruthy());
  fireEvent.click(screen.getByRole('button',{name:'兑换码助手',exact:true}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'＋ 导入'})).toBeTruthy());
  expect(document.documentElement.dataset.astryxTheme).toBe('yanyun-modern');
 });
});
