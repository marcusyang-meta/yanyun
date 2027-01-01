import { expect, it, vi } from 'vitest';
import { saveLobbyReturn, takeLobbyReturn } from './lobbyReturn';

let stored: string | null;
vi.mock('expo-secure-store', () => ({
  getItemAsync: async () => stored,
  setItemAsync: async (_key: string, value: string) => { stored = value; },
  deleteItemAsync: async () => { stored = null; },
}));

it('restores only a public list position once after a cold login', async () => {
  await saveLobbyReturn({ ride: 'two', after: 'page' });
  expect(await takeLobbyReturn()).toEqual({ ride: 'two', after: 'page' });
  expect(await takeLobbyReturn()).toBeNull();
  stored = JSON.stringify({ expires: Date.now() + 10000, mine: '1', action: 'JOIN', path: '/private' });
  expect(await takeLobbyReturn()).toEqual({});
});

it('ignores stale, cancelled and unreadable lobby returns', async () => {
  stored = JSON.stringify({ expires: Date.now() - 1, ride: 'one' });
  expect(await takeLobbyReturn()).toBeNull();
  await saveLobbyReturn({ ride: 'two' });
  await saveLobbyReturn(null);
  expect(await takeLobbyReturn()).toBeNull();
  stored = '{';
  expect(await takeLobbyReturn()).toBeNull();
});
