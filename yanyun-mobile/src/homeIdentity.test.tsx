// @vitest-environment jsdom
import React, { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import Home from './app/index';
import Guild from './app/guild/[slug]/index';
import { useHomeData } from './useHomeData';

const fixture = vi.hoisted(() => ({ id: 'A', fetch: vi.fn(), refresh: vi.fn() }));
vi.mock('./session', () => ({
  useSession: () => ({ ready: true, user: { discordId: fixture.id }, refresh: fixture.refresh }),
}));
vi.mock('react-native', () => ({
  AppState: { addEventListener: () => ({ remove() {} }) }, Platform: { OS: 'web' },
  ActivityIndicator: () => null, View: () => null,
}));
vi.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ slug: 'alpha' }),
  useFocusEffect: (focus: () => () => void) => useEffect(focus, [focus]),
}));
vi.mock('./api', () => ({ fetchPersonalHome: fixture.fetch }));
vi.mock('./appearance', () => ({ useTheme: () => ({}) }));
vi.mock('./screens/LoginScreen', () => ({
  default: () => null,
  LoginGate: ({ children }: React.PropsWithChildren) => children,
  GuildLoginGate: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('./screens/PersonalHomeScreen', () => ({ default: () => <Trips /> }));
vi.mock('./screens/GroupingListScreen', () => ({ default: () => <Trips guild="alpha" /> }));

function Trips({ guild }: { guild?: string }) {
  const { home } = useHomeData({ guild });
  return <div>{home?.myCarsTitle}</div>;
}

it.each([Home, Guild])('clears private trips immediately on a direct account switch in %s', async Screen => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const node = document.createElement('div');
  const root = createRoot(node);
  let finish!: (home: { myCarsTitle: string }) => void;
  fixture.id = 'A';
  fixture.fetch.mockReset().mockResolvedValueOnce({ myCarsTitle: 'A trips' })
    .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  try {
    await act(async () => root.render(<Screen />));
    expect(node.textContent).toBe('A trips');
    fixture.id = 'B';
    await act(async () => root.render(<Screen />));
    expect(node.textContent).toBe('');
    await act(async () => finish({ myCarsTitle: 'B trips' }));
    expect(node.textContent).toBe('B trips');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('retries fixed squads on a guild reconnect and ignores an older response', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const node = document.createElement('div');
  const root = createRoot(node);
  function Reserved({ tick }: { tick: number }) {
    const { home, failed } = useHomeData({ guild: 'alpha', seriesOnly: true }, tick);
    return <div>{failed ? 'offline' : home?.reservedTitle}</div>;
  }
  let finish!: (home: { reservedTitle: string }) => void;
  fixture.fetch.mockReset().mockRejectedValueOnce(new TypeError('Network request failed'))
    .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ reservedTitle: 'current' });
  try {
    await act(async () => root.render(<Reserved tick={0} />));
    expect(node.textContent).toBe('offline');
    await act(async () => root.render(<Reserved tick={1} />));
    await act(async () => root.render(<Reserved tick={2} />));
    expect(node.textContent).toBe('current');
    await act(async () => finish({ reservedTitle: 'stale' }));
    expect(node.textContent).toBe('current');
    expect(fixture.fetch).toHaveBeenCalledTimes(3);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
