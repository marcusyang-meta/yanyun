import React, { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { PersonalHomeCar, PersonalHomeData } from '../api';
import { useStyles } from '../appearance';
import { ensurePushRegistration, usePushStatus } from '../push';
import { departure } from '../homeSchedule';
import type { Palette } from '../theme';

type Props = {
  car: PersonalHomeCar;
  page: PersonalHomeData['page'];
  open: () => void;
  refresh: () => Promise<unknown>;
};

function clock(value: number) {
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function BookingCard({ car, page, open, refresh, leave, disabled, featured = false }: Props & {
  leave: () => void;
  disabled: boolean;
  featured?: boolean;
}) {
  const s = useStyles(styles);
  const router = useRouter();
  const [now, setNow] = useState(Date.now);
  const status = usePushStatus();
  const g = car.grouping;
  const seat = g.seats?.find(row => row.mine);
  const at = departure(g.startsAt);
  const reminder = at && car.reminderMinutes != null ? at - car.reminderMinutes * 60000 : null;
  useEffect(() => {
    if (!featured) return;
    const timer = setInterval(() => setNow(Date.now()), 30000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') { setNow(Date.now()); void ensurePushRegistration(); }
    });
    return () => { clearInterval(timer); sub.remove(); };
  }, [featured]);
  useEffect(() => {
    if (!featured || !at) return;
    const delay = at - Date.now();
    if (delay < 0) return;
    const timer = setTimeout(() => { void refresh(); }, Math.min(2147483647, delay + 100));
    return () => clearTimeout(timer);
  }, [featured, at, refresh]);
  return (
    <View style={[s.hero, !featured && s.compact]}>
      {featured && <View style={s.line}>
        <Text style={s.eyebrow}>{at && at <= now ? page.departed : page.upcoming}</Text>
        {at && at > now && <Text style={s.note}>{page.inMinutes} · {Math.max(0, Math.ceil((at - now) / 60000))}</Text>}
      </View>}
      <Pressable accessibilityRole="button" onPress={open}>
        {featured && <Text style={s.clock}>{g.startClockText}</Text>}
        <Text style={s.note}>{[g.startDateText, g.startWeekdayText, !featured && g.startClockText, car.guildName].filter(Boolean).join(' · ')}</Text>
        <Text style={s.title}>{g.title}</Text>
        <Text style={s.body}>{[seat?.weapon, seat?.role, car.seatsText].filter(Boolean).join(' · ')}</Text>
      </Pressable>
      {car.autoEnrolled && <Text style={s.note}>{page.reservedNext}</Text>}
      <View style={s.rule} />
      <Text style={s.body}>{reminder ? page.planned + ' · ' + new Date(reminder).toLocaleDateString() + ' ' + clock(reminder) : page.noReminder}</Text>
      {featured && <View style={s.line}>
        <Pressable accessibilityRole="button" disabled={status === 'pushOn' || status === 'pending'}
          onPress={() => status === 'pushOff' ? void Linking.openSettings().catch(() => Alert.alert('', page.pushOff)) : void ensurePushRegistration()}>
          <Text style={s.link}>{status === 'pending' ? '…' : page[status]}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/profile')}>
          <Text style={s.link}>{page.calendar}</Text>
        </Pressable>
      </View>}
      {seat && <Text style={s.eyebrow}>✓ {page.confirmed}</Text>}
      <View style={s.line}>
        <Pressable accessibilityRole="button" onPress={open}><Text style={s.link}>{page.editSeat} ›</Text></Pressable>
        {g.leaveAction && <Pressable accessibilityRole="button" disabled={disabled} onPress={leave}>
          <Text style={s.link}>{page.leaveLabel}</Text>
        </Pressable>}
      </View>
    </View>
  );
}

export function LeaderCard({ car, page, open }: Omit<Props, 'refresh'>) {
  const s = useStyles(styles);
  const g = car.grouping;
  const seated = g.seats?.filter(row => row.occupied) ?? [];
  const free = Math.max(0, g.maxSlots - g.occupiedCount);
  const needsHealer = !seated.some(row => row.healer);
  const share = async () => {
    const message = [
      [car.guildName, g.title, g.startDateText, g.startClockText].filter(Boolean).join(' · '),
      [page.openSeats + ' ' + free, needsHealer && page.needHealer].filter(Boolean).join(' · '),
      'https://yanyun.app/' + encodeURIComponent(car.guildSlug) + '/car/' + encodeURIComponent(g.id),
    ].join('\n');
    try { await Share.share({ message }); } catch { Alert.alert('', message); }
  };
  return (
    <View style={s.hero}>
      <Pressable accessibilityRole="button" onPress={open}>
        <Text style={s.eyebrow}>{[g.startDateText, g.startClockText, car.guildName].filter(Boolean).join(' · ')}</Text>
        <Text style={s.title}>{g.title} ›</Text>
        <Text style={s.body}>{g.occupiedCount}/{g.maxSlots} · {page.openSeats} {free}{needsHealer ? ' · ' + page.needHealer : ''}</Text>
      </Pressable>
      <View style={s.line}>
        {free > 0 && <Pressable accessibilityRole="button"
          accessibilityLabel={[page.recruit, car.guildName || car.guildSlug, g.title, g.startDateText, g.startClockText].filter(Boolean).join(' · ')}
          onPress={() => void share()}>
          <Text style={s.link}>{page.recruit}</Text>
        </Pressable>}
      </View>
    </View>
  );
}

const styles = (theme: Palette) => StyleSheet.create({
  compact: { marginTop: 0, padding: 14 },
  hero: { marginTop: 16, padding: 18, borderRadius: 18, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, gap: 6 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10 },
  eyebrow: { color: theme.accentText, fontSize: 14, fontWeight: '700' },
  note: { color: theme.textSecondary, fontSize: 14, lineHeight: 22 },
  clock: { color: theme.text, fontWeight: '700', fontVariant: ['tabular-nums'], fontSize: 42 },
  title: { color: theme.text, fontWeight: '700', fontSize: 20, marginVertical: 6 },
  body: { color: theme.text, fontSize: 15, lineHeight: 23 },
  rule: { backgroundColor: theme.border, height: StyleSheet.hairlineWidth, marginVertical: 6 },
  link: { color: theme.accentText, fontWeight: '600', paddingVertical: 13, minHeight: 44 },
});
