// @vitest-environment jsdom
import React, { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { LobbyTab } from './app/lobby';

const fixture = vi.hoisted(() => ({
  id: 'A', change: vi.fn(), alert: vi.fn(), back: new Set<() => void>(),
}));
vi.mock('./session', () => ({ useSession: () => ({ user: { discordId: fixture.id } }) }));
vi.mock('./auth', () => ({}));
vi.mock('./live', () => ({ useLobbyLive() {} }));
vi.mock('./api', () => ({
  fetchLobby: async () => [{ code: 'ride', title: 'Trip', departure: 1900000000, occupied: 1, capacity: 5 }],
  fetchLobbyCatalog: async () => ({ lobbyForm: { formCancelLabel: 'Cancel', formTitleTemplate: '{nickname}' } }),
  changeLobby: fixture.change,
}));
vi.mock('./components/GuildTabBar', () => ({ TAB_BAR_CLEARANCE: 0 }));
vi.mock('./components/LobbyRidePicker', () => ({ default: () => null }));
vi.mock('./screens/LoginScreen', () => ({}));
vi.mock('./appearance', () => ({ useStyles: () => ({ note: {}, publishLabel: {} }) }));
vi.mock('./copy', () => ({ copy: (key: string) => key }));
vi.mock('./locale', () => ({ effectiveLocaleTag: () => 'en', onLocaleChanged() {} }));
vi.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
vi.mock('expo-router', () => ({
  useFocusEffect: (focus: () => () => void) => useEffect(focus, [focus]),
  useRouter: () => ({}), useLocalSearchParams: () => ({}), usePreventRemove() {},
}));
vi.mock('react-native', () => {
  const box = ({ children }: React.PropsWithChildren) => <div>{children}</div>;
  return {
    View: box, Text: box, ScrollView: box, ActivityIndicator: () => null,
    Alert: { alert: fixture.alert },
    BackHandler: { addEventListener(_: string, fn: () => void) {
      fixture.back.add(fn);
      return { remove: () => fixture.back.delete(fn) };
    } },
    Pressable: ({ onPress, children }: React.PropsWithChildren<{ onPress: () => void }>) =>
      <button onClick={onPress}>{children}</button>,
    TextInput: ({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) =>
      <input value={value} onInput={event => onChangeText(event.currentTarget.value)} readOnly />,
  };
});

it('suspends Back, restores the draft and ignores an earlier join after opening another editor', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const node = document.createElement('div');
  const root = createRoot(node);
  const show = (visible: boolean) => act(async () => root.render(<LobbyTab visible={visible} />));
  const click = (label: string) => act(async () => {
    Array.from(node.querySelectorAll('button')).find(b => b.textContent === label)!.click();
  });
  const input = (index: number) => node.querySelectorAll('input')[index];
  const fill = (index: number, value: string) => act(async () => {
    input(index).value = value;
    input(index).dispatchEvent(new Event('input', { bubbles: true }));
  });
  let finish!: (response: { ok: boolean }) => void;
  fixture.change.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  try {
    await show(true);
    await click('Join');
    await fill(0, 'Guest');
    await click('Join');
    expect(fixture.change).toHaveBeenCalledTimes(1);
    await click('Publish a squad');
    await fill(1, 'Weekend');
    await act(async () => finish({ ok: true }));
    expect(input(1).value).toBe('Weekend');
    expect(fixture.back.size).toBe(1);
    await show(false);
    expect(fixture.back.size).toBe(0);
    await show(true);
    expect(input(1).value).toBe('Weekend');
    expect(fixture.back.size).toBe(1);
    await click('Join');
    await fill(0, 'Guest');
    fixture.change.mockResolvedValueOnce({ ok: false, errorCode: 'alreadyBookedThisWeek' });
    await click('Join');
    const confirm = fixture.alert.mock.calls[0][2][1].onPress;
    await show(false);
    await act(async () => confirm());
    expect(fixture.change).toHaveBeenCalledTimes(2);
    fixture.id = 'B';
    await show(true);
    expect(fixture.back.size).toBe(0);
    await click('Publish a squad');
    expect(input(1).value).toBe('');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
