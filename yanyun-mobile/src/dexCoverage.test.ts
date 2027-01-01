import { expect, it } from 'vitest';
import { dexCoverage } from '../../packages/dexCoverage';

it('uses current dungeon IDs, even when a category includes older guides', () => {
  const rows = [
    { id: 'old', bosses: [{ talents: [{}] }] },
    { id: 'now', bosses: [{ mechanics: [1, 2], shouts: ['Ready'] }, { mechanics: [3] }] },
  ];
  expect(dexCoverage([{ id: 'now' }], rows)).toEqual({ total: 2, mechanics: 2, shouts: 1, talents: 0 });
  expect(dexCoverage([], rows).total).toBe(0);
});
