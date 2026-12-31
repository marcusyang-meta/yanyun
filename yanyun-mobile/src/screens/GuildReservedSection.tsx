// Guild reserved section (marcus 2026-12-31): the
// weekly fixed series of THIS guild that I lead or auto-sign-up
// for. Same server composition as personal (Viewer.personalHome
// reservedCars), filtered to this guild. Series rows only: the
// guild car list already carries the next instance with
// join/leave, so no duplicate instance cards here; a row opens
// the car, where the auto-signup toggle lives.
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { useSession } from '../session';
import {
  fetchPersonalHome, setGroupingAutoSignup, stopGroupingRecurrence,
  type PersonalHomeData,
} from '../api';
import { useStyles } from '../appearance';

export default function GuildReservedSection({ slug }: { slug: string }) {
  const s = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { guilds, text } = useSession();
  const [home, setHome] = useState<PersonalHomeData | null>(null);
  const [failed, setFailed] = useState(false);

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
                      <Text style={s.cardMeta} numberOfLines={1}>{car.seriesStateText ?? car.metaText}</Text>
                      <Text style={s.cardMeta} numberOfLines={1}>{car.seatsText}</Text>
                    </View>
                    {car.cancelReservedLabel ? (
                      <Pressable
                        style={s.cancelBtn}
                        onPress={(e) => {
                          e.stopPropagation();
                          void (car.cancelReservedKind === 'stop'
                            ? stopGroupingRecurrence(g.id)
                            : setGroupingAutoSignup(g.id, false)
                          ).then(() => load()).catch(() => {});
                        }}
                      >
                        <Text style={s.cancelText}>{car.cancelReservedLabel}</Text>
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
  timeBlock: { alignItems: 'center', width: 68, flexShrink: 0 },
  timeWeekday: { color: theme.accentText, fontSize: 12, fontWeight: '600' },
  timeClock: { color: theme.text, fontSize: 18, fontWeight: '700', lineHeight: 23, flexShrink: 0 },
  timeDate: { color: theme.textSecondary, fontSize: 12 },
  cardMain: { flex: 1, minWidth: 0 },
  cardTitle: { color: theme.text, fontSize: 16, fontWeight: '600' },
  cardMeta: { color: theme.textSecondary, fontSize: 13, marginTop: 3 },
  emptyText: { color: theme.textSecondary, fontSize: 14 },
  cancelBtn: {
    borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14,
    backgroundColor: theme.mutedBg, flexShrink: 0,
  },
  cancelText: { color: theme.text, fontSize: 14, fontWeight: '600' },
});
