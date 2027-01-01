import { expect, it } from 'vitest';
import { searchMembers } from '../../packages/members';

it('matches member names across full-width characters and case without mutating roster order', () => {
  const members = [{ displayName: '白Ａ' }, { displayName: 'Alpha' }, { displayName: '乙' }];
  expect(searchMembers(members, ' a ')).toEqual(members.slice(0, 2));
  expect(searchMembers(members, '乙')).toEqual([members[2]]);
  expect(searchMembers(members, 'unknown')).toEqual([]);
  expect(searchMembers(members, ' ')).toBe(members);
});
