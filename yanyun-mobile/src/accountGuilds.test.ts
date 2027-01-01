import { expect, it } from 'vitest';
import { accountGuilds } from '../../packages/accountGuilds';

it('limits the account preview and shows distinct guild names for the same player', () => {
  expect(accountGuilds([
    { slug: 'aa', name: 'Alpha', viewerNick: ' Archer ' },
    { slug: 'bb', name: 'Beta', viewerNick: ' Member ' },
    { slug: 'cc' },
    { slug: 'dd' },
  ], 'Member', 'Empty')).toEqual(['Alpha · Archer', 'Beta  +2']);
  expect(accountGuilds([{ slug: 'aa', viewerNick: ' ' }], 'Member', 'Empty')).toEqual(['aa']);
  expect(accountGuilds([], 'Member', 'Empty')).toEqual(['Empty']);
});
