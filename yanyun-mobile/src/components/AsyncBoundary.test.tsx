// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { AsyncBoundary } from './AsyncBoundary';
import { UpdateRequiredError } from '../updateRequired';

vi.mock('expo-updates', () => ({}));
vi.mock('react-native', () => ({
  View: 'div', Text: 'span', Pressable: ({ children, onPress }: React.PropsWithChildren<{ onPress: () => void }>) =>
    <button onClick={onPress}>{children}</button>,
  StyleSheet: { create: Object },
}));
vi.mock('../appearance', () => ({ useStyles: () => ({}) }));
vi.mock('../copy', () => ({ copy: (key: string) => key }));
vi.mock('../session', () => ({ useSession: () => ({ text: {} }) }));

it('retries failed sections while preserving healthy inputs and required updates', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const node = document.createElement('div');
  const root = createRoot(node, { onCaughtError: () => {} });
  let error: Error | null = new TypeError('Network request failed');
  function Section() {
    if (error) throw error;
    return <input />;
  }
  const retry = vi.fn();
  const render = (tick: number) => act(async () => root.render(
    <AsyncBoundary onRetry={retry} retrySignal={tick}><Section /></AsyncBoundary>,
  ));
  try {
    await render(0);
    expect(node.textContent).toContain('Check your connection');
    node.querySelector('button')!.click();
    expect(retry).toHaveBeenCalledTimes(1);
    error = null;
    await render(1);
    const input = node.querySelector('input')!;
    input.value = 'draft';
    await render(2);
    expect(node.querySelector('input')?.value).toBe('draft');
    error = new UpdateRequiredError('Upgrade first');
    await render(2);
    error = null;
    await render(3);
    expect(node.textContent).toContain('Upgrade first');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
