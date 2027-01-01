import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { initialSelection, publicRideFields, rideDescription, suggestedTitle, type LobbyCatalog } from '../../../packages/lobbyRide';
import LobbyRidePicker from './LobbyRidePicker';
import { changeLobby, type fetchLobby } from '../api';
import { useStyles } from '../appearance';
import { copy } from '../copy';
import { dateStripDays, startOfLocalDay } from '../groupingTime';
import { lobbyTime } from '../lobbyTime';
import { effectiveLocaleTag } from '../locale';
import { isWeekDuplicateRefusal } from '../weekDuplicate';
import type { Palette } from '../theme';

type Ride = Awaited<ReturnType<typeof fetchLobby>>[number];
type Input = Parameters<typeof changeLobby>[0];

type Issues = Partial<Record<'nickname' | 'title' | 'clock', string>>;
const hasControls = (value: string) => /[\p{Cc}\p{Cf}]/u.test(value);

export default function LobbyAction({ ride, done, editor, open, setOpen, catalog, catalogError, retryCatalog }: {
  ride?: Ride;
  catalog: LobbyCatalog | null;
  catalogError?: boolean;
  retryCatalog?: () => void;
  done: (message: string) => void;
  editor: string | null;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const s = useStyles(styles);
  const [nickname, setNickname] = useState('');
  const [customTitle, setTitle] = useState<string | null>(null);
  const [selection, setSelection] = useState(initialSelection);
  const title = customTitle ?? suggestedTitle(nickname, selection.rideType, catalog?.lobbyForm);
  const description = ride && rideDescription(ride, catalog);
  const [clock, setClock] = useState('');
  const [day, setDay] = useState(() => startOfLocalDay(new Date()));
  const [issues, setIssues] = useState<Issues>({});
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const action = !ride ? 'PUBLISH' : ride.hosting ? 'CANCEL' : ride.joined ? 'LEAVE' : 'JOIN';
  const secondary = action === 'CANCEL' || action === 'LEAVE';
  const label = {
    PUBLISH: copy('Publish a squad'), JOIN: copy('Join'),
    LEAVE: copy('Leave this ride'), CANCEL: copy('Cancel this ride'),
  }[action];
  // A reply or an alert callback belongs to one visible editing session.
  // Closing and reopening the same action also invalidates older callbacks.
  const generation = useRef(0);
  React.useLayoutEffect(() => () => { generation.current++; }, [editor, action]);
  const submit = async (input: Input, origin = generation.current) => {
    if (lock.current || origin !== generation.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await changeLobby(input);
      if (result.ok) {
        setOpen(false);
        setTitle(null); setClock(''); setNickname('');
        setSelection(initialSelection); setDay(startOfLocalDay(new Date()));
        if (origin !== generation.current) return;
        done({ PUBLISH: copy('Published'), JOIN: copy('Joined'),
          LEAVE: copy('Booking removed'), CANCEL: copy('Ride cancelled') }[action]);
      } else if (origin !== generation.current) return;
      else if (isWeekDuplicateRefusal(result) && !input.confirmWeekDuplicate) {
        Alert.alert(copy('Already booked this week. Continue?'), result.conflict ?? '', [
          { text: copy('Cancel'), style: 'cancel' },
          { text: copy('Continue'), onPress: () => void submit({ ...input, confirmWeekDuplicate: true }, origin) },
        ], { cancelable: true });
      } else {
        Alert.alert(result.errorCode === 'hostLimit' ? copy('You can host three upcoming rides at different times.')
          : result.errorCode === 'invalid' ? copy('Check your name, title and party size.')
          : result.errorCode === 'rateLimited' ? copy('Please try again later.')
          : copy('Ride unavailable. Refresh and check your bookings.'));
      }
    } catch {
      if (origin === generation.current) Alert.alert(copy('Check your bookings before trying again.'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const when = ride && new Date(ride.departure * 1000).toLocaleString(effectiveLocaleTag(), {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  const press = () => {
    if (ride && secondary) {
      const origin = generation.current;
      Alert.alert(label, [ride.title, description, when,
        action === 'CANCEL' && copy('This removes the ride for everyone.')].filter(Boolean).join('\n'), [
        { text: copy('Cancel'), style: 'cancel' },
        { text: label, style: 'destructive', onPress: () => void submit({ action, code: ride.code }, origin) },
      ]);
      return;
    }
    if (!open) { setIssues({}); setOpen(true); return; }
    const invalid: Issues = {};
    if (!ride && !catalog) return;
    const departure = lobbyTime(day, clock);
    if (!nickname.trim()) invalid.nickname = copy('Enter your game name.');
    else if (hasControls(nickname.trim())) invalid.nickname = copy('Remove hidden characters.');
    if (!ride) {
      if (!title.trim()) invalid.title = copy('Enter a squad title.');
      else if (hasControls(title.trim())) invalid.title = copy('Remove hidden characters.');
      if (!departure) invalid.clock = copy('Choose a valid time in the next 30 days.');
    }
    setIssues(invalid);
    if (Object.keys(invalid).length) return;
    if (ride) void submit({ action, nickname: nickname.trim(), code: ride.code });
    else if (departure) void submit({ action, nickname: nickname.trim(), title: title.trim(), ...publicRideFields(selection), departure });
  };
  const clear = (key: keyof Issues) => {
    if (issues[key]) setIssues({ ...issues, [key]: undefined });
  };
  const field = (key: keyof Issues, name: string, value: string, change: (v: string) => void, length: number, numeric = false) => (
    <View>
      <TextInput style={s.field} editable={!busy} accessibilityLabel={name} placeholder={name}
        placeholderTextColor={s.note.color} value={value} onChangeText={text => { clear(key); change(text); }}
        maxLength={length} keyboardType={numeric ? 'number-pad' : 'default'} />
      {!!issues[key] && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.issue}>{issues[key]}</Text>}
    </View>
  );
  if (ride && action === 'JOIN' && ride.occupied >= ride.capacity) return <Text style={s.note}>{copy('Full')}</Text>;
  if (!ride && !open) {
    return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={press}
      style={({ pressed }) => [s.publish, pressed && s.pressed]}>
      <Ionicons name="add" size={18} color={s.publishLabel.color} />
      <Text style={s.publishLabel}>{label}</Text>
    </Pressable>;
  }
  return <View style={s.stack}>
    {open && <>
      {!ride && <Text accessibilityRole="header" style={s.heading}>{label}</Text>}
      <Text style={s.note}>{ride ? copy('Joining confirms attendance. Only the host sees your game name.')
        : copy('Everyone can see the squad title, your game name and departure.')}</Text>
      {!ride && (catalog
        ? <LobbyRidePicker catalog={catalog} selection={selection} onChange={setSelection} busy={busy} />
        : catalogError ? <Pressable accessibilityRole="button" style={[s.day, s.outline]} onPress={retryCatalog}>
          <Text style={s.link}>{copy('Unable to load')} · {copy('Retry')}</Text>
        </Pressable> : <ActivityIndicator />)}
      {field('nickname', copy('In-game name'), nickname, setNickname, 24)}
      {!ride && <>
        {field('title', copy('Squad title'), title, setTitle, 48)}
        <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={s.line}>
          {dateStripDays(new Date(), day, 31).map(date => (
            <Pressable key={+date} accessibilityRole="button" accessibilityState={{ selected: +date === +day }}
              disabled={busy} onPress={() => { clear('clock'); setDay(date); }} style={[s.day, +date === +day && s.active]}>
              <Text style={s.link}>{date.toLocaleDateString([], { month: 'numeric', day: 'numeric', weekday: 'short' })}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {field('clock', copy('Local departure (24h, e.g. 1930)'), clock, setClock, 5, true)}
      </>}
    </>}
    <View style={s.line}>
      <Pressable accessibilityRole="button" accessibilityLabel={ride ? [label, ride.title, description, ride.host, when].filter(Boolean).join(' · ') : label}
        style={[s.day, open ? s.active : s.outline]} disabled={busy || (!ride && !catalog)} onPress={press}><Text style={secondary ? s.note : s.link}>{busy ? '…' : label}</Text></Pressable>
      {open && <Pressable accessibilityRole="button" disabled={busy} style={[s.day, s.outline]} onPress={() => setOpen(false)}>
        <Text style={s.note}>{catalog?.lobbyForm.formCancelLabel ?? copy('Cancel')}</Text>
      </Pressable>}
    </View>
  </View>;
}

const styles = (t: Palette) => StyleSheet.create({
  publish: {
    marginStart: 'auto', maxWidth: '100%',
    minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: t.surface, borderWidth: 1, borderColor: t.borderControl, borderRadius: 12,
  },
  publishLabel: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: t.text },
  pressed: { backgroundColor: t.mutedBg },
  stack: { gap: 10 },
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  field: { backgroundColor: t.mutedBg, color: t.text, paddingHorizontal: 12, minHeight: 46, borderRadius: 12 },
  heading: { color: t.text, fontWeight: '600', fontSize: 17 },
  issue: { color: t.danger, fontSize: 14, marginTop: 4 },
  note: { color: t.textSecondary, fontSize: 14 },
  link: { color: t.accentText, fontWeight: '600', fontSize: 15 },
  day: { minHeight: 44, maxWidth: '100%', paddingVertical: 8, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: t.surface, borderRadius: 12 },
  outline: { borderWidth: 1, borderColor: t.borderControl },
  active: { backgroundColor: t.accentMuted, borderWidth: 1, borderColor: t.accent },
});
