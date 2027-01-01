import { expect, it, vi } from 'vitest';
import { returnFromGuildChild } from './guildReturn';

it.each([true, false])('returns from guild children with history=%s', (history) => {
  const router = { canGoBack: () => history, back: vi.fn(), replace: vi.fn() };
  returnFromGuildChild(router, 'beta');
  expect(router.back).toHaveBeenCalledTimes(history ? 1 : 0);
  expect(router.replace).toHaveBeenCalledTimes(history ? 0 : 1);
  if (!history) expect(router.replace).toHaveBeenCalledWith({
    pathname: '/guild/[slug]', params: { slug: 'beta' },
  });
});
