import { expect, it, vi } from 'vitest';
import { saveLobbyReturn, saveLoginReturn, takeLoginReturn } from './loginReturn';

let stored: string | null;
vi.mock('expo-secure-store', () => ({
  getItemAsync: async () => stored,
  setItemAsync: async (_key: string, value: string) => { stored = value; },
  deleteItemAsync: async () => { stored = null; },
}));

it('restores only a public list position once after a cold login', async () => {
  await saveLobbyReturn({ ride: 'two', after: 'page' });
  expect(await takeLoginReturn()).toEqual({ pathname: '/lobby', params: { ride: 'two', after: 'page' } });
  expect(await takeLoginReturn()).toBeNull();
  stored = JSON.stringify({ expires: Date.now() + 10000, mine: '1', action: 'JOIN', path: '/private' });
  expect(await takeLoginReturn()).toEqual({ pathname: '/lobby', params: {} });
});

it('ignores stale, cancelled and unreadable lobby returns', async () => {
  stored = JSON.stringify({ expires: Date.now() - 1, ride: 'one' });
  expect(await takeLoginReturn()).toBeNull();
  await saveLobbyReturn({ ride: 'two' });
  await saveLobbyReturn(null);
  expect(await takeLoginReturn()).toBeNull();
  stored = '{';
  expect(await takeLoginReturn()).toBeNull();
});

it.each(['feedback', 'profile', 'create'] as const)('restores %s instead of an earlier lobby visit', async page => {
  await saveLobbyReturn({ ride: 'old' });
  await saveLoginReturn({ page, slug: 'ignored' });
  expect(stored).not.toContain('ignored');
  expect(await takeLoginReturn()).toEqual('/' + page);
  expect(await takeLoginReturn()).toBeNull();
});

it('only restores safe guild destinations and ignores action parameters', async () => {
  const slug = 'alpha';
  await saveLoginReturn({ page: 'guild', slug, section: 'allies' });
  expect(await takeLoginReturn()).toEqual({ pathname: '/guild/[slug]', params: { slug, section: 'allies' } });
  await saveLoginReturn({ page: 'admin', slug });
  expect(await takeLoginReturn()).toEqual({ pathname: '/guild/[slug]/admin', params: { slug } });
  const expires = Date.now() + 10000;
  stored = JSON.stringify({ expires, page: 'grouping', slug, id: '42', nick: 'guest', joinSeat: 1, proxySeat: 2 });
  expect(await takeLoginReturn()).toEqual({ pathname: '/guild/[slug]/grouping/[id]', params: { slug, id: '42' } });
  for (const target of [{ page: 'admin', slug: '../other' }, { page: 'grouping', slug, id: '3?joinSeat=1' }, { page: '/external' }]) {
    stored = JSON.stringify({ expires, ...target });
    expect(await takeLoginReturn()).toBeNull();
  }
});

it('restores only the public recruitment slug and never replays an application', async () => {
  await saveLoginReturn({ page: 'recruit', slug: 'alpha', id: '42', section: 'reserved' });
  expect(await takeLoginReturn()).toEqual({ pathname: '/home-recruit/[slug]', params: { slug: 'alpha' } });
  expect(await takeLoginReturn()).toBeNull();
  await saveLoginReturn({ page: 'recruit', slug: '../admin' });
  expect(await takeLoginReturn()).toBeNull();
});

it('restores joined squads only for an explicit signed-in list visit', async () => {
  const ride = '1a5152d9-0173-4290-8155-124ddbda14c9';
  const after = '1888888888:' + ride;
  await saveLoginReturn({ page: 'mine', ride, after, slug: 'ignored' });
  expect(await takeLoginReturn()).toEqual({ pathname: '/lobby', params: { mine: '1', ride, after } });
  await saveLoginReturn({ page: 'mine', ride: '/admin', after: 'next?join=1' });
  expect(await takeLoginReturn()).toEqual({ pathname: '/lobby', params: { mine: '1' } });
});

it.each(['profile', 'discord', 'events', 'guides', 'stats', 'insights', 'tools', 'season', 'recruit', 'roster', 'reminders'])(
  'restores the admin %s panel after login', async tab => {
    await saveLoginReturn({ page: 'admin', slug: 'alpha', tab, section: 'allies' });
    expect(await takeLoginReturn()).toEqual({ pathname: '/guild/[slug]/admin', params: { slug: 'alpha', tab } });
  },
);

it('drops unknown panel names and action parameters without losing the admin page', async () => {
  stored = JSON.stringify({
    expires: Date.now() + 10000, page: 'admin', slug: 'alpha', tab: 'events?action=delete', action: 'delete',
  });
  expect(await takeLoginReturn()).toEqual({ pathname: '/guild/[slug]/admin', params: { slug: 'alpha' } });
});

it('restores the guild directory without a stale guild or action', async () => {
  await saveLoginReturn({ page: 'guilds', slug: 'old', tab: 'events', ride: 'old' });
  expect(stored).not.toContain('old');
  expect(await takeLoginReturn()).toEqual({ pathname: '/', params: { tab: 'guilds' } });
  expect(await takeLoginReturn()).toBeNull();
});
