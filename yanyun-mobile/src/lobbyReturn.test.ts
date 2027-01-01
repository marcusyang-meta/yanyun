import { expect, it, vi } from 'vitest';
import { returnFromLobby } from './lobbyReturn';

it.each(['header', 'hardware'] as const)('closes an editor before leaving a cold lobby via %s', source => {
  const router = { canGoBack: () => false, back: vi.fn(), replace: vi.fn() };
  const dismiss = vi.fn();
  expect(returnFromLobby(router, false, dismiss, source)).toBe(true);
  expect(dismiss).toHaveBeenCalledOnce();
  expect(router.replace).not.toHaveBeenCalled();
  expect(returnFromLobby(router, false, null, source)).toBe(true);
  expect(returnFromLobby(router, true, null, source)).toBe(true);
  expect(router.replace.mock.calls).toEqual([['/'], [{ pathname: '/', params: { tab: 'my' } }]]);
  expect(router.back).not.toHaveBeenCalled();
});

it('leaves an existing stack to Android and pops explicitly from the header', () => {
  const router = { canGoBack: () => true, back: vi.fn(), replace: vi.fn() };
  expect(returnFromLobby(router, true, null, 'hardware')).toBe(false);
  expect(router.back).not.toHaveBeenCalled();
  expect(returnFromLobby(router, true, null, 'header')).toBe(true);
  expect(router.back).toHaveBeenCalledOnce();
  expect(router.replace).not.toHaveBeenCalled();
});
