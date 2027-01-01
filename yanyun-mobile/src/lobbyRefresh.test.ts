import { expect, it, vi } from 'vitest';
import { fetchLobby } from './api';

function page(title: string) {
  return { json: async () => ({ data: { lobbyRides: [{
    code: 'one', title, host: 'Host', departure: 1800000000, occupied: 2, capacity: 4,
    rideType: null, dungeonId: null, joined: false, hosting: false, guestNames: [], next: null,
  }] } }) };
}

it.each([false, true])('fetches an invalidated page even while its prior request is pending (mine=%s)', async mine => {
  let finish!: (response: ReturnType<typeof page>) => void;
  const pending = new Promise(resolve => { finish = resolve; });
  const fetch = vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(page('current'));
  vi.stubGlobal('fetch', fetch);
  try {
    const prior = fetchLobby(mine, 'cursor');
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    const next = fetchLobby(mine, 'cursor');
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect((await next)[0].title).toBe('current');
    finish(page('prior'));
    expect((await prior)[0].title).toBe('prior');
  } finally {
    finish(page('prior'));
    vi.unstubAllGlobals();
  }
});
