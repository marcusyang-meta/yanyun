// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { useRelayEnvironment } from 'react-relay';
import { getRequest } from 'relay-runtime';
import { expect, it, vi } from 'vitest';
import { useFeedbackDraft } from '../../packages/feedbackDraft';
import { ViewerQuery } from './documents';
import { relayEnvironment, setRelayViewer } from './relay';
import { SessionProvider, useSession } from './session';
import { getToken, setToken } from './storage';

vi.mock('./auth', () => ({ logout: () => setToken(null) }));
vi.mock('./push', () => ({
  invalidatePushSession: vi.fn(), startPushSession: vi.fn(), unregisterCurrentPushToken: vi.fn(),
}));
vi.mock('./theme', () => ({ resolveThemeVariant: () => 'classic' }));

function viewer(id: string | null) {
  const viewer: Record<string, unknown> = {};
  for (const root of getRequest(ViewerQuery).operation.selections) {
    if (root.kind !== 'LinkedField' || root.name !== 'viewer') continue;
    for (const field of root.selections) {
      if (field.kind === 'ScalarField' || field.kind === 'LinkedField') viewer[field.name] = null;
    }
  }
  viewer.user = id && { discordId: id, name: id, avatar: null };
  viewer.guilds = [];
  return { json: async () => ({ data: { viewer, settingsPage: { feedbackEntryLabel: 'Feedback' } } }) };
}

it('isolates overlapping viewer checks, expiration and logout without a restart', async () => {
  let finish!: (result: ReturnType<typeof viewer>) => void;
  const pending = new Promise(resolve => { finish = resolve; });
  const fetch = vi.fn().mockResolvedValueOnce(viewer('A')).mockReturnValueOnce(pending)
    .mockResolvedValueOnce(viewer('B')).mockResolvedValueOnce(viewer(null)).mockResolvedValueOnce(viewer('C'));
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let session!: ReturnType<typeof useSession>;
  let environment!: ReturnType<typeof useRelayEnvironment>;
  function Probe() {
    session = useSession();
    environment = useRelayEnvironment();
    return null;
  }
  const root = createRoot(document.createElement('div'));
  try {
    await setToken('fixtureA');
    await act(async () => root.render(<SessionProvider><Probe /></SessionProvider>));
    expect(session.user?.discordId).toBe('A');
    expect(session.text.feedbackEntryLabel).toBe('Feedback');
    const initial = environment;
    const delayed = session.refresh();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    await setToken('fixtureB');
    await act(async () => {
      const current = session.refresh();
      await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
      await current;
    });
    expect(fetch.mock.calls[1][1].headers.authorization).toBe('Bearer fixtureA');
    expect(fetch.mock.calls[2][1].headers.authorization).toBe('Bearer fixtureB');
    expect(session.user?.discordId).toBe('B');
    finish(viewer('A'));
    await delayed;
    expect(session.user?.discordId).toBe('B');
    expect(environment).not.toBe(initial);
    expect(environment).toBe(relayEnvironment);
    const second = environment;
    await act(() => session.refresh());
    expect(await getToken()).toBeNull();
    expect(session.user).toBeNull();
    expect(environment).not.toBe(second);
    await setToken('fixtureC');
    await act(() => session.refresh());
    expect(session.user?.discordId).toBe('C');
    const third = environment;
    await act(() => session.signOut());
    expect(session.user).toBeNull();
    expect(environment).not.toBe(third);
    expect(environment).toBe(relayEnvironment);
  } finally {
    finish(viewer('A'));
    await act(async () => root.unmount());
    setRelayViewer(null);
    await setToken(null);
    vi.unstubAllGlobals();
  }
});

it('keeps unsent feedback only for the current session and ignores a prior send', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let id: string | null = 'A';
  vi.stubGlobal('fetch', vi.fn(async () => viewer(id)));
  let session!: ReturnType<typeof useSession>;
  let draft!: ReturnType<typeof useFeedbackDraft>;
  function Probe() {
    session = useSession();
    draft = useFeedbackDraft();
    return null;
  }
  const root = createRoot(document.createElement('div'));
  try {
    await setToken('A');
    await act(async () => root.render(<SessionProvider><Probe /></SessionProvider>));
    await act(() => { draft.setCategory('OTHER'); draft.setText('private A'); });
    await act(() => session.refresh());
    expect(draft).toMatchObject({ text: 'private A', category: 'OTHER' });
    await act(async () => { await draft.send(async () => ({ ok: false })); });
    expect(draft).toMatchObject({ text: 'private A', category: 'OTHER', busy: false });
    let finish!: () => void;
    const delayed = new Promise<{ ok: boolean }>(resolve => { finish = () => resolve({ ok: true }); });
    let request!: Promise<unknown>;
    await act(() => { request = draft.send(() => delayed); });
    expect(draft.busy).toBe(true);
    id = 'B';
    await setToken('B');
    await act(() => session.refresh());
    expect(draft).toMatchObject({ text: '', category: 'PROBLEM', busy: false });
    await act(() => draft.setText('private B'));
    await act(async () => { finish(); await request; });
    expect(draft.text).toBe('private B');
    await act(() => session.signOut());
    await setToken('B');
    await act(() => session.refresh());
    expect(draft.text).toBe('');
    await act(() => draft.setText('new message'));
    await act(async () => { await draft.send(async () => ({ ok: true })); });
    expect(draft.text).toBe('');
    await act(() => draft.setText('expired'));
    id = null;
    await act(() => session.refresh());
    expect(draft.text).toBe('');
  } finally {
    await act(() => root.unmount());
    setRelayViewer(null);
    await setToken(null);
    vi.unstubAllGlobals();
  }
});
