import { TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { LoginGate } from '../screens/LoginScreen';
import { loginWithDiscord } from '../auth';
import { saveLobbyReturn, type LobbyPosition } from '../loginReturn';
import { returnFromLobby } from '../lobbyReturn';
import { useLobbyLive } from '../live';
import LobbyAction from '../components/LobbyAction';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { personalInsets } from '../personalLayout';
import { rideDescription, type LobbyCatalog } from '../../../packages/lobbyRide';
import { fetchLobby, fetchLobbyCatalog } from '../api';
import { useStyles } from '../appearance';
import { onLocaleChanged } from '../locale';
import { copy } from '../copy';
import { useSession } from '../session';
import type { Palette } from '../theme';

// Activity keeps the account-keyed editor in memory but disconnects
// back handlers, focus listeners and subscriptions while another tab is visible.
export function LobbyTab({ visible }: { visible: boolean }) {
  return <React.Activity mode={visible ? 'visible' : 'hidden'}><Lobby embedded /></React.Activity>;
}

export default function Lobby({ embedded = false }: { embedded?: boolean } = {}) {
  const { user, refresh } = useSession();
  const params = useLocalSearchParams<LobbyPosition & { mine?: string }>();
  const mine = !embedded && params.mine === '1';
  const [position, setPosition] = useState<LobbyPosition>(embedded ? {} : params);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function login(target: LobbyPosition) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await saveLobbyReturn(target);
      await loginWithDiscord();
      setPosition(target);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : copy('Could not connect. Check your connection.'));
    } finally {
      await saveLobbyReturn(null);
      setBusy(false);
    }
  }
  const directory = <Directory embedded={embedded} key={JSON.stringify([user?.discordId, mine])} mine={mine} signedIn={!!user}
    position={user ? position : {}} login={login} busy={busy} error={error} />;
  return mine ? <LoginGate page="mine">{directory}</LoginGate> : directory;
}

function Directory({ embedded, mine, signedIn, position, login, busy, error }: {
  embedded: boolean; mine: boolean; signedIn: boolean; position: LobbyPosition;
  login: (target: LobbyPosition) => void; busy: boolean; error: string;
}) {
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const located = useRef(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const s = useStyles(styles);
  const [catalog, setCatalog] = useState<LobbyCatalog | null>(null);
  const [catalogTry, setCatalogTry] = useState(0);
  const [catalogError, setCatalogError] = useState(false);
  const retryCatalog = useCallback(() => {
    setCatalogError(false);
    setCatalogTry(value => value + 1);
  }, []);
  useEffect(() => onLocaleChanged(retryCatalog), [retryCatalog]);
  useEffect(() => {
    let active = true;
    fetchLobbyCatalog().then(value => { if (active) setCatalog(value); })
      .catch(() => { if (active) setCatalogError(true); });
    return () => { active = false; };
  }, [catalogTry]);
  const [rides, setRides] = useState<Awaited<ReturnType<typeof fetchLobby>>>([]);
  // Keep one inline editor active so the header, Android Back and stack
  // gestures all dismiss the same form before leaving the directory.
  const [editor, setEditor] = useState<string | null>(null);
  const dismiss = useCallback(() => setEditor(null), []);
  usePreventRemove(editor !== null, dismiss);
  useFocusEffect(useCallback(() => {
    if (embedded && !editor) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () =>
      returnFromLobby(router, mine, editor === null ? null : dismiss, 'hardware'));
    return () => listener.remove();
  }, [router, mine, editor, dismiss, embedded]));
  const [history, setHistory] = useState<string[]>([]);
  const [request, setRequest] = useState<string[]>(() => position.after ? [position.after] : []);
  const [pending, setPending] = useState(true);
  const loadPage = (page: string[]) => { dismiss(); setPending(true); setRequest(page); };
  const [failed, setFailed] = useState(false);
  // Background invalidations must not unmount an open signup form.
  const refresh = useCallback(() => setRequest(page => [...page]), []);
  useLobbyLive(refresh);
  const departure = rides[0]?.departure;
  useEffect(() => {
    if (!departure) return;
    const timer = setTimeout(refresh, Math.min(2147483647, Math.max(1000, departure * 1000 - Date.now() + 500)));
    return () => clearTimeout(timer);
  }, [departure, refresh]);
  useFocusEffect(useCallback(() => {
    let active = true;

    setFailed(false);
    fetchLobby(mine, request.at(-1)).then(rows => {
      if (!active) return;
      setEditor(current => current === 'publish' || rows.some(ride =>
        current === 'join:' + ride.code && !ride.hosting && !ride.joined && ride.occupied < ride.capacity
      ) ? current : null);
      setRides(rows);
      setHistory(request);
    }).catch(() => { if (active) { setFailed(true); setEditor(current => current === 'publish' ? current : null); } })
      .finally(() => { if (active) setPending(false); });
    return () => { active = false; };
  }, [mine, request]));
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [message, request]);
  const done = (notice: string) => {
    setMessage(notice);
    loadPage([]);
  };
  const next = rides.at(-1)?.next;
  const Card = signedIn ? View : Pressable;
  const signIn = (ride?: string) => login({ ride, after: history.at(-1) });
  const editorProps = (id: string) => ({
    catalog,
    editor,
    open: editor === id,
    setOpen: (open: boolean) => setEditor(current => open ? id : current === id ? null : current),
    done: editor && editor !== id ? refresh : done,
  });
  const publishing = editor === 'publish';
  const timeHint = <Text style={s.meta}>{copy('Times shown in your local time')}</Text>;
  const back = () => returnFromLobby(router, mine, editor === null ? null : dismiss, 'header');
  const button = (label: string, press: () => void) => (
    <Pressable accessibilityRole="button" style={s.button} onPress={press}>
      <Text style={s.link}>{label}</Text>
    </Pressable>
  );
  return (
    <ScrollView ref={list} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets style={s.root} contentContainerStyle={{ ...personalInsets(insets, embedded ? TAB_BAR_CLEARANCE : 20), gap: 12 }}>
      {!embedded && <View style={s.line}>
        {button('‹ ' + copy('Back'), back)}
      </View>}
      <View style={s.headingGroup}>
        <View style={publishing ? s.editor : s.header}>
          <Text accessibilityRole="header" style={s.heading}>{mine ? copy('My public squads') : copy('Public squads')}</Text>
          {publishing && timeHint}
          {signedIn && !mine && <LobbyAction {...editorProps('publish')} catalogError={catalogError}
            retryCatalog={retryCatalog} />}
        </View>
        {!publishing && timeHint}
      </View>
      {!!message && <Text accessibilityLiveRegion="polite" style={s.link}>{message}</Text>}
      {!signedIn && (busy ? <ActivityIndicator /> : button(copy('Sign in to join or host'), () => signIn()))}
      {!signedIn && !!error && <Text accessibilityRole="alert" style={s.meta}>{error}</Text>}
      {pending ? <ActivityIndicator /> : failed
        ? button(copy('Unable to load') + ' · ' + copy('Retry'), () => loadPage([...request]))
        : <>
          {!rides.length && <Text style={s.meta}>{copy('No upcoming public squads')}</Text>}
          {rides.map(ride => {
            const description = rideDescription(ride, catalog);
            const active = position.ride === ride.code;
            const badge = !signedIn ? null : ride.hosting ? copy('Hosting') : ride.joined ? copy('Joined') : null;
            const action = signedIn && <LobbyAction ride={ride} {...editorProps('join:' + ride.code)} />;
            return (
              <Card key={ride.code} style={[s.card, active && s.selected]}
                {...(!signedIn && { disabled: busy, accessibilityRole: 'link' as const,
                  accessibilityHint: copy('Sign in to join or host'), onPress: () => signIn(ride.code) })}
                onLayout={active ? event => {
                  if (located.current) return;
                  located.current = true;
                  list.current?.scrollTo({ y: Math.max(0, event.nativeEvent.layout.y - insets.top - 12), animated: false });
                } : undefined}>
                <View style={s.line}>
                  {badge && <Text style={[s.link, s.badge]}>{badge}</Text>}
                  <Text style={s.time}>{new Date(ride.departure * 1000).toLocaleString([], {
                    month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit',
                  })}</Text>
                </View>
                <View style={s.line}>
                  <Text style={s.title}>{ride.title}</Text>
                  <Text style={s.meta}>{ride.occupied}/{ride.capacity}</Text>
                </View>
                {!!description && <Text style={s.meta}>{description}</Text>}
                {signedIn && ride.hosting && ride.guestNames.length > 0 &&
                  <Text style={s.meta}>{ride.guestNames.join(' · ')}</Text>}
                <View style={s.line}>
                  <Text style={s.meta}>{copy('Host')} · {ride.host}</Text>
                  {badge && action}
                </View>
                {!badge && action}
              </Card>
            );
          })}
          <View style={s.line}>
            {!!history.length && button(copy('Previous page'), () => loadPage(history.slice(0, -1)))}
            {!!next && button(copy('Next page'), () => loadPage([...history, next]))}
          </View>
        </>}
    </ScrollView>
  );
}

const styles = (t: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: t.bg },
  header: { minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  headingGroup: { gap: 4, marginBottom: 4 },
  editor: { gap: 12 },
  heading: { flexShrink: 1, fontSize: 24, fontWeight: '700', color: t.text },
  title: { fontSize: 18, fontWeight: '700', color: t.text, flexShrink: 1 },
  time: { fontSize: 16, fontWeight: '600', color: t.text },
  badge: { backgroundColor: t.accentMuted, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
  link: { fontSize: 15, fontWeight: '600', color: t.accentText },
  meta: { fontSize: 14, color: t.textSecondary },
  button: { minHeight: 44, justifyContent: 'center' },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  selected: { borderColor: t.accent },
  card: { padding: 16, gap: 8, backgroundColor: t.surface, borderRadius: 16, borderWidth: 1, borderColor: t.border },
});
