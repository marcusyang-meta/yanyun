import { afterEach, expect, it, vi } from 'vitest';
import { fetchQuery, getRequest } from 'relay-runtime';
import { refetchQueriesAfterLocaleChange, relayEnvironment, setRelayViewer } from './relay';
import { ProfilePageQuery } from './documents';
import type { documentsProfilePageQuery } from './__generated__/documentsProfilePageQuery.graphql';

// Supply a complete profile so Relay can actually take its cached path.
function profile(account: string) {
  const fields = getRequest(ProfilePageQuery).operation.selections;
  function fixture(selections: typeof fields) {
    const data: Record<string, unknown> = {};
    for (const field of selections) {
      if (field.kind === 'LinkedField') data[field.name] = field.plural ? [] : fixture(field.selections);
      if (field.kind === 'ScalarField') data[field.name] = field.name === 'calendarUrl' ? account : null;
    }
    return data;
  }
  return { json: async () => ({ data: fixture(fields) }) };
}

const read = async () => (await fetchQuery<documentsProfilePageQuery>(
  relayEnvironment, ProfilePageQuery, {}, { fetchPolicy: 'store-or-network' },
).toPromise())?.settingsPage.calendarFeed?.calendarUrl;

afterEach(() => {
  setRelayViewer(null);
  vi.unstubAllGlobals();
});

it('reuses a profile only for the current account and forgets its locale queries on logout', async () => {
  const mock = vi.fn().mockResolvedValueOnce(profile('first')).mockResolvedValueOnce(profile('second'));
  vi.stubGlobal('fetch', mock);
  const first = setRelayViewer('1');
  expect(await read()).toBe('first');
  expect(setRelayViewer('1')).toBe(first);
  expect(await read()).toBe('first');
  setRelayViewer(null);
  await refetchQueriesAfterLocaleChange();
  expect(mock).toHaveBeenCalledTimes(1);
  setRelayViewer('2');
  expect(await read()).toBe('second');
  expect(mock).toHaveBeenCalledTimes(2);
});

it('keeps an earlier in-flight response out of the next account', async () => {
  let finish!: (value: ReturnType<typeof profile>) => void;
  const pending = new Promise(resolve => { finish = resolve; });
  const mock = vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(profile('second'));
  vi.stubGlobal('fetch', mock);
  setRelayViewer('1');
  const old = read();
  await vi.waitFor(() => expect(mock).toHaveBeenCalledOnce());
  setRelayViewer('2');
  const current = read();
  finish(profile('first'));
  expect(await old).toBe('first');
  expect(await current).toBe('second');
  expect(await read()).toBe('second');
  expect(mock).toHaveBeenCalledTimes(2);
});

it('replays only the active account’s profile on a locale change', async () => {
  const mock = vi.fn().mockResolvedValueOnce(profile('first'))
    .mockResolvedValueOnce(profile('second')).mockResolvedValueOnce(profile('localized'));
  vi.stubGlobal('fetch', mock);
  setRelayViewer('1');
  await read();
  const current = setRelayViewer('2');
  await refetchQueriesAfterLocaleChange();
  expect(mock).toHaveBeenCalledTimes(1);
  expect(await read()).toBe('second');
  await refetchQueriesAfterLocaleChange();
  expect(await read()).toBe('localized');
  expect(relayEnvironment).toBe(current);
  expect(mock).toHaveBeenCalledTimes(3);
});
