// Guild reserved section (marcus 2026-12-31): the
// weekly fixed series of THIS guild that I lead or auto-sign-up
// for. Same server composition as personal (Viewer.personalHome
// reservedCars), filtered to this guild. Series rows only: the
// guild car list already carries the next instance with
// join/leave, so no duplicate instance cards here; a row opens
// the car, where the auto-signup toggle lives.
import React, { useRef, useState } from 'react';
import {
  Alert, ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { useSession } from '../session';
import {
  setGroupingAutoSignup, stopGroupingRecurrence,
  type PersonalHomeCar,
} from '../api';
import { useHomeData } from '../useHomeData';
import { copy } from '../copy';
import { useStyles } from '../appearance';
import MyGoalList from './MyGoalList';

export default function GuildReservedSection({ slug, refreshTick }: { slug: string; refreshTick: number }) {
  const s = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { guilds, text } = useSession();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const { home, load, failed, pending, pages: { reserved: pages = [] }, requestPages } =
    useHomeData({ seriesOnly: true, guild: slug }, refreshTick);
  const setPages = (reserved: string[]) => requestPages({ reserved });
  const changeSeries = async (car: PersonalHomeCar) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = car.cancelReservedKind === 'stop'
        ? await stopGroupingRecurrence(car.grouping.id)
        : await setGroupingAutoSignup(car.grouping.id, false);
      if (!result.ok) Alert.alert(car.cancelReservedLabel ?? '', result.error || text.commonUnknownErrorText || '');
      if (pages.length) setPages([]);
      else await load();
    } catch {
      Alert.alert('', home?.page.verifySeat ?? copy('Check seat status'));
      await load();
    } finally { lock.current = false; setBusy(false); }
  };

  const guild = guilds.find((g) => g.slug === slug);
  const cars = (home?.reservedCars ?? []).filter((c) => c.guildSlug === slug);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingBottom: TAB_BAR_CLEARANCE + insets.bottom,
      }}
    >
      {failed && (
        <View style={s.section}>
          <Text accessibilityRole="alert" style={s.cardMeta}>{copy('Could not connect. Check your connection.')}</Text>
          <Pressable accessibilityRole="button" style={s.retry} disabled={pending} onPress={() => void load()}>
            <Text style={s.stateText}>{home?.page.retryHome || copy('Retry')}</Text>
          </Pressable>
        </View>
      )}
      {!home ? (
        !failed && <ActivityIndicator style={s.loading} />
      ) : (
        <View style={s.section}>
          <Text style={s.sectionTitle}>{home.reservedTitle}</Text>
          <Text style={s.sectionSub}>{home.reservedSubtitle}</Text>
          {cars.length > 0 ? (
            <View style={s.cards}>
              {cars.map((car) => {
                const g = car.grouping;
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
                    <Text style={s.cardTitle} numberOfLines={1}>{g.title}</Text>
                    <Text style={s.cardMeta} numberOfLines={1}>
                      {[g.startDateText, g.startWeekdayText, g.startClockText]
                        .filter(Boolean).join(' ')}
                    </Text>
                    <Text style={s.attendance}>{car.seatsText}</Text>
                    <View style={s.cardFoot}>
                      {!!car.seriesStateText && <Text style={s.stateText}>{car.seriesStateText}</Text>}
                      {car.cancelReservedLabel ? (
                        <Pressable
                          disabled={busy || pending || failed}
                          accessibilityRole="button"
                          hitSlop={8}
                          onPress={(e) => {
                            e.stopPropagation();
                            Alert.alert(car.cancelReservedLabel ?? '', [g.title, car.cancelReservedHint].join('\n'), [
                              { text: home.page.confirmCancelLabel, style: 'cancel' },
                              { text: car.cancelReservedLabel ?? '', style: 'destructive', onPress: () => { void changeSeries(car); } },
                            ]);
                          }}
                        >
                          <Text style={s.cancelText}>{car.cancelReservedLabel}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            !failed && <Text style={s.emptyText}>{home.reservedEmptyText}</Text>
          )}
          <View style={s.cardFoot}>
            {pages.length > 0 && <Pressable disabled={pending} style={{ padding: 14 }} onPress={() => setPages(pages.slice(0,-1))}><Text style={s.cardMeta}>{home.page.previousPage}</Text></Pressable>}
            {cars.at(-1)?.nextCursor && <Pressable disabled={pending} style={{ padding: 14 }} onPress={() => setPages([...pages, cars.at(-1)!.nextCursor!])}><Text style={s.cardMeta}>{home.page.nextPage}</Text></Pressable>}
          </View>
          <MyGoalList slug={slug} />
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  retry: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44, minWidth: 44 },
  loading: { marginTop: 48 },
  section: { marginTop: 18 },
  sectionTitle: { color: theme.text, fontSize: 20, fontWeight: '700' },
  sectionSub: { color: theme.textSecondary, fontSize: 13, marginTop: 4, marginBottom: 14 },
  cards: { gap: 12 },
  card: {
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
    borderRadius: 16, paddingVertical: 16, paddingHorizontal: 18, gap: 6,
  },
  attendance: { color: theme.text, fontSize: 14, marginTop: 4 },
  stateText: { color: theme.accentText, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  cardFoot: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginTop: 6, flexWrap: 'wrap', gap: 10,
  },
  cardTitle: { color: theme.text, fontSize: 17, fontWeight: '700' },
  cardMeta: { color: theme.textSecondary, fontSize: 13, marginTop: 3 },
  emptyText: { color: theme.textSecondary, fontSize: 14 },
  cancelText: { color: theme.danger, fontSize: 14, fontWeight: '600' },
});
