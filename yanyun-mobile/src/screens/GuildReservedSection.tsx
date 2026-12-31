// Guild reserved section (marcus 2026-12-31): the
// weekly fixed series of THIS guild that I lead or auto-sign-up
// for. Same server composition as personal (Viewer.personalHome
// reservedCars), filtered to this guild; cards join/leave in
// place and open the car detail on tap.
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { AccentFill } from '../components/ui';
import { TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { useSession } from '../session';
import {
  fetchPersonalHome, joinGrouping, leaveGrouping,
  type PersonalHomeCar, type PersonalHomeData,
} from '../api';
import { myNameInGuild } from '../modeSwitch';
import { isWeekDuplicateRefusal } from '../weekDuplicate';
import { useStyles } from '../appearance';

export default function GuildReservedSection({ slug }: { slug: string }) {
  const s = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, guilds, text } = useSession();
  const [home, setHome] = useState<PersonalHomeData | null>(null);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setHome(await fetchPersonalHome());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const guild = guilds.find((g) => g.slug === slug);
  const cars = (home?.reservedCars ?? []).filter((c) => c.guildSlug === slug);

  const act = async (car: PersonalHomeCar, confirmWeekDuplicate = false) => {
    const g = car.grouping;
    setBusyId(g.id);
    try {
      const payload = g.leaveAction
        ? await leaveGrouping(g.id, g.leaveAction.uid)
        : g.joinAction
          ? await joinGrouping(
            g.id,
            myNameInGuild(guild, user?.name ?? ''),
            g.joinAction.defaultWeapon || '',
            g.joinAction.seatIndex,
            undefined, [], confirmWeekDuplicate,
          )
          : null;
      if (payload && !payload.ok) {
        if (isWeekDuplicateRefusal(payload) && !confirmWeekDuplicate) {
          Alert.alert('', payload.error || text.commonUnknownErrorText || '', [
            { text: '✕', style: 'cancel' },
            { text: '✓', onPress: () => { void act(car, true); } },
          ]);
        } else {
          Alert.alert('', payload.error || text.commonUnknownErrorText || '');
        }
      }
      await load();
    } catch {
      Alert.alert('', text.commonUnknownErrorText || '');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingBottom: TAB_BAR_CLEARANCE + insets.bottom,
      }}
    >
      {!home ? (
        failed
          ? <Text style={s.emptyText}>{text.commonUnknownErrorText ?? ''}</Text>
          : <ActivityIndicator style={s.loading} />
      ) : (
        <View style={s.section}>
          <Text style={s.sectionTitle}>{home.reservedTitle}</Text>
          <Text style={s.sectionSub}>{home.reservedSubtitle}</Text>
          {cars.length > 0 ? (
            <View style={s.cards}>
              {cars.map((car) => {
                const g = car.grouping;
                const actionLabel = g.leaveAction
                  ? home.page.leaveLabel
                  : g.joinAction
                    ? home.page.joinLabel
                    : null;
                return (
                  <Pressable
                    key={g.id}
                    style={s.card}
                    onPress={() => router.push({
                      pathname: '/guild/[slug]/grouping/[id]',
                      params: {
                        slug, id: g.id, name: '', nick: guild?.viewerNick || '',
                        version: guild?.gameVersion || '',
                        guildName: guild?.name || slug,
                      },
                    })}
                  >
                    <View style={s.timeBlock}>
                      {!!g.startWeekdayText && <Text style={s.timeWeekday}>{g.startWeekdayText}</Text>}
                      {!!g.startClockText && <Text style={s.timeClock}>{g.startClockText}</Text>}
                      {!!g.startDateText && <Text style={s.timeDate}>{g.startDateText}</Text>}
                    </View>
                    <View style={s.cardMain}>
                      <Text style={s.cardTitle} numberOfLines={1}>{g.title}</Text>
                      <Text style={s.cardMeta} numberOfLines={1}>{car.metaText}</Text>
                      <Text style={s.cardMeta} numberOfLines={1}>{car.seatsText}</Text>
                    </View>
                    {actionLabel ? (
                      <Pressable
                        style={[s.actionBtn, g.leaveAction ? s.actionBtnSecondary : null]}
                        disabled={busyId === g.id}
                        onPress={(e) => { e.stopPropagation(); void act(car); }}
                      >
                        {!g.leaveAction ? <AccentFill /> : null}
                        <Text style={g.leaveAction ? s.actionTextSecondary : s.actionText}>
                          {actionLabel}
                        </Text>
                      </Pressable>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={s.emptyText}>{home.reservedEmptyText}</Text>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  loading: { marginTop: 48 },
  section: { marginTop: 18 },
  sectionTitle: { color: theme.text, fontSize: 20, fontWeight: '700' },
  sectionSub: { color: theme.textSecondary, fontSize: 13, marginTop: 4, marginBottom: 14 },
  cards: { gap: 12 },
  card: {
    position: 'relative', overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
    borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16,
  },
  timeBlock: { alignItems: 'center', minWidth: 52 },
  timeWeekday: { color: theme.accentText, fontSize: 12, fontWeight: '600' },
  timeClock: { color: theme.text, fontSize: 20, fontWeight: '700', lineHeight: 24 },
  timeDate: { color: theme.textSecondary, fontSize: 12 },
  cardMain: { flex: 1, minWidth: 0 },
  cardTitle: { color: theme.text, fontSize: 16, fontWeight: '600' },
  cardMeta: { color: theme.textSecondary, fontSize: 13, marginTop: 3 },
  actionBtn: {
    position: 'relative', overflow: 'hidden', borderRadius: 10,
    paddingVertical: 9, paddingHorizontal: 16, alignItems: 'center',
  },
  actionBtnSecondary: { backgroundColor: theme.mutedBg },
  actionText: { color: theme.onAccent, fontSize: 14, fontWeight: '700' },
  actionTextSecondary: { color: theme.text, fontSize: 14, fontWeight: '600' },
  emptyText: { color: theme.textSecondary, fontSize: 14 },
});
