// Personal mode home (marcus rulings 2026-12-31): the signed-in
// entry is the member's own page — my cars, find cars across my
// guilds, past combat logs — with guilds secondary below and the
// recruit directory last. The top-left ModeSwitcher switches to
// guild mode; guild sections never mix into this screen. Copy and
// composition are server-served (Viewer.personalHome, same as web);
// car cards join/leave in place with the nickname of that car's
// guild server, and open the car detail on tap. Past logs open
// their car (mobile has no report screen yet).
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { PageBackdrop, AccentFill, GuildMark } from '../components/ui';
import { ModeSwitcher } from '../components/ModeSwitcher';
import { useSession } from '../session';
import {
  fetchPersonalHome, joinGrouping, leaveGrouping,
  type PersonalHomeCar, type PersonalHomeData,
} from '../api';
import { myNameInGuild } from '../modeSwitch';
import { isWeekDuplicateRefusal } from '../weekDuplicate';
import HomeRecruitSection from './HomeRecruitSection';
import SectView from './SectView';
import DexView from './DexView';
import { GuildTabBar, TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { buildPersonalTabEntries } from '../guildTabEntries';
import { useStyles } from '../appearance';

export default function PersonalHomeScreen() {
  const s = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, guilds, homeRecruit, text } = useSession();
  const [home, setHome] = useState<PersonalHomeData | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Same section-tab method as guild mode's bottom capsule.
  const [tab, setTab] = useState('home');
  const show = (key: string) => tab === 'home' || tab === key;

  const load = useCallback(async () => {
    try {
      setHome(await fetchPersonalHome());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const guildOf = (slug: string) => guilds.find((g) => g.slug === slug);
  const openCar = (slug: string, groupingId: string) => {
    const g = guildOf(slug);
    router.push({
      pathname: '/guild/[slug]/grouping/[id]',
      params: {
        slug, id: groupingId, name: '',
        nick: g?.viewerNick || '', version: g?.gameVersion || '',
        guildName: g?.name || slug,
      },
    });
  };
  const openGuild = (slug: string, section?: string) => {
    const g = guildOf(slug);
    router.replace({
      pathname: '/guild/[slug]',
      params: {
        slug, name: g?.name || slug, nick: g?.viewerNick || '',
        version: g?.gameVersion || '', avatar: g?.avatarUrl || '',
        ...(section ? { section } : {}),
      },
    });
  };

  const act = async (car: PersonalHomeCar, confirmWeekDuplicate = false) => {
    const g = car.grouping;
    setBusyId(g.id);
    try {
      const payload = g.leaveAction
        ? await leaveGrouping(g.id, g.leaveAction.uid)
        : g.joinAction
          ? await joinGrouping(
            g.id,
            myNameInGuild(guildOf(car.guildSlug), user?.name ?? ''),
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

  const carCard = (car: PersonalHomeCar) => {
    const g = car.grouping;
    const actionLabel = g.leaveAction
      ? home?.page.leaveLabel
      : g.joinAction
        ? home?.page.joinLabel
        : null;
    return (
      <Pressable
        key={`${car.guildSlug}-${g.id}`}
        style={s.card}
        onPress={() => openCar(car.guildSlug, g.id)}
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
  };

  const section = (
    title: string, subtitle: string, emptyText: string, cars: readonly PersonalHomeCar[],
  ) => (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      <Text style={s.sectionSub}>{subtitle}</Text>
      {cars.length > 0
        ? <View style={s.cards}>{cars.map(carCard)}</View>
        : <Text style={s.emptyText}>{emptyText}</Text>}
    </View>
  );


  return (
    <View style={s.root}>
      <PageBackdrop />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 12 + insets.top, paddingBottom: TAB_BAR_CLEARANCE + insets.bottom,
        }}
        refreshControl={(
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load().finally(() => setRefreshing(false));
            }}
          />
        )}
      >
        <View style={s.body}>
          <ModeSwitcher mode="personal" />
          {!home ? (
            failed
              ? <Text style={s.emptyText}>{text.commonUnknownErrorText ?? ''}</Text>
              : <ActivityIndicator style={s.loading} />
          ) : (
            <>
              <Text style={s.title}>{home.title}</Text>
              <Text style={s.subtitle}>{home.subtitle}</Text>
              {/* Sect/dex are personal: never a guild context. */}
              <View style={s.shortcutRow}>
                <Pressable style={s.shortcut} onPress={() => setTab('sect')}>
                  <Text style={s.shortcutText}>{home.gearLabel}</Text>
                </Pressable>
                <Pressable style={s.shortcut} onPress={() => setTab('dex')}>
                  <Text style={s.shortcutText}>{home.dexLabel}</Text>
                </Pressable>
              </View>

              {show('my') && (tab !== 'home' || home.myCars.length > 0)
                ? section(home.myCarsTitle, home.myCarsSubtitle, home.myCarsEmptyText, home.myCars)
                : null}
              {show('find')
                ? section(home.findTitle, home.findSubtitle, home.findEmptyText, home.findCars)
                : null}
              {show('reserved')
                ? section(home.reservedTitle, home.reservedSubtitle, home.reservedEmptyText, home.reservedCars)
                : null}
              {tab === 'home' && home.myCars.length === 0
                ? section(home.myCarsTitle, home.myCarsSubtitle, home.myCarsEmptyText, home.myCars)
                : null}
              {tab === 'sect' ? <SectView /> : null}
              {tab === 'dex' ? <DexView /> : null}

              {tab === 'home' ? (<>
              <View style={s.section}>
                <Text style={s.sectionTitle}>{home.logsTitle}</Text>
                <Text style={s.sectionSub}>{home.logsSubtitle}</Text>
                {home.pastLogs.length > 0 ? (
                  <View style={s.cards}>
                    {home.pastLogs.map((log) => (
                      <Pressable
                        key={log.encounterId}
                        style={s.card}
                        onPress={() => openCar(log.guildSlug, log.groupingId)}
                      >
                        {log.guildAvatarUrl ? (
                          <Image source={{ uri: log.guildAvatarUrl }} style={s.logAvatar} />
                        ) : (
                          <GuildMark char={log.guildName.slice(0, 1)} size={40} />
                        )}
                        <View style={s.cardMain}>
                          <Text style={s.cardTitle} numberOfLines={1}>{log.bossName}</Text>
                          <Text style={s.cardMeta} numberOfLines={1}>
                            {`${log.metaText} · ${log.startedAtText} · ${log.durationText}`}
                          </Text>
                        </View>
                        <Text style={s.resultText}>{log.resultText}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  <Text style={s.emptyText}>{home.logsEmptyText}</Text>
                )}
              </View>

              <View style={s.section}>
                <Text style={s.sectionTitle}>{home.guildsTitle}</Text>
                <Text style={s.sectionSub}>{home.guildsSubtitle}</Text>
                {guilds.length > 0 ? (
                  <View style={s.cards}>
                    {guilds.map((g) => {
                      const mine = myNameInGuild(g, user?.name ?? '');
                      return (
                        <Pressable
                          key={g.slug}
                          style={s.card}
                          onPress={() => openGuild(g.slug)}
                        >
                          {g.avatarUrl ? (
                            <Image source={{ uri: g.avatarUrl }} style={s.logAvatar} />
                          ) : (
                            <GuildMark char={(g.name || g.slug).slice(0, 1)} size={40} />
                          )}
                          <View style={s.cardMain}>
                            <Text style={s.cardTitle} numberOfLines={1}>{g.name || g.slug}</Text>
                            {!!g.slogan && (
                              <Text style={s.cardMeta} numberOfLines={1}>{g.slogan}</Text>
                            )}
                            {mine !== user?.name ? (
                              <Text style={s.cardMeta} numberOfLines={1}>{mine}</Text>
                            ) : null}
                          </View>
                          <Text style={s.arrow}>›</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <View style={s.emptyCard}>
                    <Text style={s.emptyTitle}>{text.pickerEmptyTitle ?? ''}</Text>
                    <Text style={s.emptyBody}>{text.pickerEmptyBody ?? ''}</Text>
                    <Pressable style={s.createBtn} onPress={() => router.push('/create')}>
                      <AccentFill />
                      <Text style={s.createBtnText}>{text.pickerCreateGuildLabel ?? ''}</Text>
                    </Pressable>
                  </View>
                )}
                <Pressable style={s.moreWrap} onPress={() => router.push('/create')}>
                  <Text style={s.moreText}>{text.pickerCreateGuildMoreLabel ?? ''}</Text>
                </Pressable>
              </View>

              <HomeRecruitSection section={homeRecruit} />
              </>) : null}
            </>
          )}
        </View>
      </ScrollView>
      <GuildTabBar
        entries={buildPersonalTabEntries({
          tab,
          labels: {
            home: text.personalHomeNavLabel,
            my: text.personalNavMyCarsLabel,
            find: text.personalNavFindLabel,
            reserved: text.personalNavReservedLabel,
            sect: text.personalNavGearLabel,
            dex: text.personalNavDexLabel,
          },
        })}
        onSelect={(entry) => setTab(entry.key)}
      />
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  body: { paddingHorizontal: 20 },
  loading: { marginTop: 48 },
  title: { color: theme.text, fontSize: 28, fontWeight: '700', marginTop: 18 },
  subtitle: { color: theme.textSecondary, fontSize: 14, lineHeight: 20, marginTop: 6 },
  shortcutRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  shortcut: {
    backgroundColor: theme.mutedBg, borderRadius: 999,
    paddingVertical: 8, paddingHorizontal: 14,
  },
  shortcutText: { color: theme.text, fontSize: 14, fontWeight: '600' },
  section: { marginTop: 30 },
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
  logAvatar: {
    width: 40, height: 40, borderRadius: 20,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.accentMuted,
  },
  resultText: { color: theme.textSecondary, fontSize: 13, fontWeight: '600' },
  arrow: { color: theme.accent, fontSize: 22 },
  emptyText: { color: theme.textSecondary, fontSize: 14 },
  emptyCard: {
    position: 'relative', overflow: 'hidden', alignItems: 'center',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
    borderRadius: 12, paddingVertical: 36, paddingHorizontal: 24,
  },
  emptyTitle: { color: theme.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  emptyBody: {
    color: theme.textSecondary, fontSize: 14, lineHeight: 27,
    textAlign: 'center', marginTop: 10,
  },
  createBtn: {
    position: 'relative', overflow: 'hidden', borderRadius: 10,
    marginTop: 22, paddingVertical: 12, paddingHorizontal: 32, alignItems: 'center',
  },
  createBtnText: { color: theme.onAccent, fontSize: 15, fontWeight: '700' },
  moreWrap: { alignItems: 'center', marginTop: 16, paddingVertical: 4 },
  moreText: { color: theme.textSecondary, fontSize: 13.5 },
});
