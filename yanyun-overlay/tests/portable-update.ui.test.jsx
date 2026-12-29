// @vitest-environment jsdom
import React from 'react';
import {afterEach, expect, test, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {PortableUpdateControl} from '../src/portable-update.jsx';

afterEach(cleanup);

test('portable check explains an unconfigured signed channel and never offers install', async () => {
  const command = vi.fn(async c => c === 'portable_update_check' ? {status:'disabled', current:'0.4.7'} : null);
  render(<PortableUpdateControl native command={command}/>);
  expect(await screen.findByText(/未配置签名更新渠道/)).toBeTruthy();
  expect(screen.queryByText('下载并重启更新')).toBeNull();
  expect(command).toHaveBeenCalledWith('portable_update_rendered');
  expect(command.mock.calls.some(([c]) => c === 'portable_update_install')).toBe(false);
});

test('launch checks once across remounts and explicit click sends only displayed version', async () => {
  const command = vi.fn(async c => c === 'portable_update_check' ? {status:'available', current:'0.4.7', version:'0.4.8'} : null);
  const first = render(<PortableUpdateControl native command={command}/>);
  expect(await screen.findByText('有新版本 v0.4.8')).toBeTruthy();
  first.unmount();
  render(<PortableUpdateControl native command={command}/>);
  const install = await screen.findByText('下载并重启更新');
  expect(command.mock.calls.filter(([c]) => c === 'portable_update_check')).toHaveLength(1);
  expect(command.mock.calls.some(([c]) => c === 'portable_update_install')).toBe(false);
  fireEvent.click(install);
  await waitFor(() => expect(command).toHaveBeenCalledWith('portable_update_install', {version:'0.4.8'}));
});

test('web preview never invokes native updater', () => {
  const command = vi.fn();
  render(<PortableUpdateControl native={false} command={command}/>);
  expect(screen.queryByText('应用更新')).toBeNull();
  expect(command).not.toHaveBeenCalled();
});
