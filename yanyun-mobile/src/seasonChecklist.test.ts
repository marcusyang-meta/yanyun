import { expect, it } from 'vitest';
import { pendingFirst } from '../../packages/seasonChecklist';

it('retains task order and identity within pending and completed groups', () => {
  const items = Object.freeze([true, false, false, true].map((checked, key) => ({ key, checked })));
  const result = pendingFirst(items);
  expect(result.map(item => item.key)).toEqual([1, 2, 0, 3]);
  expect(result[0]).toBe(items[1]);
  expect(pendingFirst([])).toEqual([]);
});
