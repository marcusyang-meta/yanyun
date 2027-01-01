import React, { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { changeLobby, type fetchLobby } from '../api';
import { useStyles } from '../appearance';
import { copy } from '../copy';
import { dateStripDays, startOfLocalDay } from '../groupingTime';
import { lobbyTime } from '../lobbyTime';
import { isWeekDuplicateRefusal } from '../weekDuplicate';
import type { Palette } from '../theme';

type Ride = Awaited<ReturnType<typeof fetchLobby>>[number];
type Input = Parameters<typeof changeLobby>[0];

export default function LobbyAction({ ride, done, open, setOpen }: {
  ride?: Ride;
  done: (message: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const s = useStyles(styles);
  const [nickname, setNickname] = useState('');
  const [title, setTitle] = useState('');
  const [size, setSize] = useState('5');
  const [clock, setClock] = useState('');
  const [day, setDay] = useState(() => startOfLocalDay(new Date()));
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const action = !ride ? 'PUBLISH' : ride.hosting ? 'CANCEL' : ride.joined ? 'LEAVE' : 'JOIN';
  const secondary = action === 'CANCEL' || action === 'LEAVE';
  const label = {
    PUBLISH: copy('Publish a squad'), JOIN: copy('Join'),
    LEAVE: copy('Leave this ride'), CANCEL: copy('Cancel this ride'),
  }[action];
  const submit = async (input: Input) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await changeLobby(input);
      if (result.ok) {
        setOpen(false);
        setTitle(''); setClock(''); setNickname('');
        done({ PUBLISH: copy('Published'), JOIN: copy('Joined'),
          LEAVE: copy('Booking removed'), CANCEL: copy('Ride cancelled') }[action]);
      } else if (isWeekDuplicateRefusal(result) && !input.confirmWeekDuplicate) {
        Alert.alert(copy('Already booked this week. Continue?'), result.conflict ?? '', [
          { text: copy('Cancel'), style: 'cancel' },
          { text: copy('Continue'), onPress: () => void submit({ ...input, confirmWeekDuplicate: true }) },
        ]);
      } else {
        Alert.alert(result.errorCode === 'hostLimit' ? copy('You can host three upcoming rides at different times.')
          : result.errorCode === 'invalid' ? copy('Check your name, title and party size.')
          : result.errorCode === 'rateLimited' ? copy('Please try again later.')
          : copy('Ride unavailable. Refresh and check your bookings.'));
      }
    } catch {
      Alert.alert(copy('Check your bookings before trying again.'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const press = () => {
    if (ride && secondary) {
      Alert.alert(label, [ride.title, new Date(ride.departure * 1000).toLocaleString(),
        action === 'CANCEL' && copy('This removes the ride for everyone.')].filter(Boolean).join('\n'), [
        { text: copy('Cancel'), style: 'cancel' },
        { text: label, style: 'destructive', onPress: () => void submit({ action, code: ride.code }) },
      ]);
      return;
    }
    if (!open) { setOpen(true); return; }
    const capacity = Number(size);
    if (!nickname.trim() || (!ride && (!title.trim() || !Number.isInteger(capacity) || capacity < 2 || capacity > 30))) {
      Alert.alert(copy('Check your name, title and party size.'));
      return;
    }
    if (ride) { void submit({ action, nickname, code: ride.code }); return; }
    const departure = lobbyTime(day, clock);
    if (!departure) { Alert.alert(copy('Enter a valid future departure.')); return; }
    void submit({ action, nickname, title, capacity, departure });
  };
  const field = (name: string, value: string, change: (v: string) => void, length: number, numeric = false) => (
    <TextInput style={s.field} editable={!busy} accessibilityLabel={name} placeholder={name}
      placeholderTextColor={s.note.color} value={value} onChangeText={change}
      maxLength={length} keyboardType={numeric ? 'number-pad' : 'default'} />
  );
  if (ride && action === 'JOIN' && ride.occupied >= ride.capacity) return <Text style={s.note}>{copy('Full')}</Text>;
  return <View style={s.stack}>
    {open && <>
      <Text style={s.note}>{ride ? copy('Only the host can see your game name.') : copy('Your title, game name and departure will be public.')}</Text>
      {field(copy('In-game name'), nickname, setNickname, 24)}
      {!ride && <>
        {field(copy('Squad title'), title, setTitle, 48)}
        <Text style={s.note}>{copy('Party size including you (2–30)')}</Text>
        {field(copy('Party size including you (2–30)'), size, setSize, 2, true)}
        <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={s.line}>
          {dateStripDays(new Date(), day, 30).map(date => (
            <Pressable key={+date} accessibilityRole="button" accessibilityState={{ selected: +date === +day }}
              disabled={busy} onPress={() => setDay(date)} style={[s.day, +date === +day && s.active]}>
              <Text style={s.link}>{date.toLocaleDateString([], { month: 'numeric', day: 'numeric', weekday: 'short' })}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {field(copy('Local departure (24h, e.g. 1930)'), clock, setClock, 5, true)}
      </>}
    </>}
    <View style={s.line}>
      <Pressable accessibilityRole="button" accessibilityLabel={ride ? [label, ride.title, ride.host, new Date(ride.departure * 1000).toLocaleString()].join(' · ') : label}
        style={s.day} disabled={busy} onPress={press}><Text style={secondary ? s.note : s.link}>{busy ? '…' : label}</Text></Pressable>
      {open && <Pressable accessibilityRole="button" disabled={busy} style={s.day} onPress={() => setOpen(false)}>
        <Text style={s.note}>{copy('Cancel')}</Text>
      </Pressable>}
    </View>
  </View>;
}

const styles = (t: Palette) => StyleSheet.create({
  stack: { gap: 10 },
  line: { flexDirection: 'row', gap: 8 },
  field: { backgroundColor: t.mutedBg, color: t.text, paddingHorizontal: 12, minHeight: 46, borderRadius: 12 },
  note: { color: t.textSecondary, fontSize: 14 },
  link: { color: t.accentText, fontWeight: '600', fontSize: 15 },
  day: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: t.surface, borderRadius: 12 },
  active: { backgroundColor: t.accentMuted, borderWidth: 1, borderColor: t.accent },
});
