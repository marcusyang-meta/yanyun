import { expect, it, vi } from 'vitest';
import { returnFromAccountPage } from './accountReturn';

it.each(['feedback', 'profile'] as const)('respects the previous screen from %s', (page) => {
  const router = { canGoBack: () => true, back: vi.fn(), replace: vi.fn() };
  returnFromAccountPage(router, page);
  expect(router.back).toHaveBeenCalledOnce();
  expect(router.replace).not.toHaveBeenCalled();
});

it('provides a finite return path when feedback opens without history', () => {
  const router = { canGoBack: () => false, back: vi.fn(), replace: vi.fn() };
  returnFromAccountPage(router, 'feedback');
  returnFromAccountPage(router, 'profile');
  expect(router.back).not.toHaveBeenCalled();
  expect(router.replace.mock.calls).toEqual([
    ['/profile'],
    [{ pathname: '/', params: { tab: 'account' } }],
  ]);
});
