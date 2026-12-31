// Personal mode (marcus rulings 2026-12-31): the signed-in entry
// is my cars; one section tab at a time (my / find / reserved /
// logs / sect / dex). The old overview duplicated every section
// and was deleted; guilds live in the switcher, the recruit
// directory rides under find. The top-left ModeSwitcher switches to
// guild mode; guild sections never mix into this screen. Copy and
// composition are server-served (Viewer.personalHome, same as web);
// car cards join/leave in place with the nickname of that car's
// guild server, and open the car detail on tap. Past logs open
// their car (mobile has no report screen yet).
import { useHomeData } from '../useHomeData';
import { copy } from '../copy';
import React, { useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { PageBackdrop, AccentFill, GuildMark } from '../components/ui';
import { ModeSwitcher } from '../components/ModeSwitcher';
import { useSession } from '../session';
import {
  joinGrouping, leaveGrouping,
  type PersonalHomeCar,
} from '../api';
import { myNameInGuild } from '../modeSwitch';
import { isWeekDuplicateRefusal } from '../weekDuplicate';
import HomeRecruitSection from './HomeRecruitSection';
import DexView from './DexView';
import ProfileScreen from './ProfileScreen';
import { GuildTabBar, TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { TabContent } from '../components/TabContent';
import { buildPersonalTabEntries } from '../guildTabEntries';
import { useStyles } from '../appearance';

export default function PersonalHomeScreen() {
  const s = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, guilds, homeRecruit, text } = useSession();
  const [pages, setPages] = useState<Record<string, string[]>>({});
  const { home, failed, load, pending } = useHomeData({
    mine: pages.mine?.at(-1), find: pages.find?.at(-1),
  });
  const page = home?.page;
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Same section-tab method as guild mode's bottom capsule.
  // Default my cars; ?tab=find is how join-other-guild lands.
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState(
    params.tab && ['find', 'logs', 'dex', 'profile'].includes(params.tab)
      ? params.tab
      : 'my',
  );
  const show = (key: string) => tab === key;

  const guildOf = (slug: string) => guilds.find((g) => g.slug === slug);
  const openCar = (slug: string, groupingId: string, joinSeat?: number) => {
    const g = guildOf(slug);
    router.push({
      pathname: '/guild/[slug]/grouping/[id]',
      params: {
        slug, id: groupingId, name: '', ...(joinSeat == null ? {} : { joinSeat: String(joinSeat) }),
        nick: g?.viewerNick || '', version: g?.gameVersion || '',
        guildName: g?.name || slug,
      },
    });
  };
  const act = async (car: PersonalHomeCar, confirmWeekDuplicate = false) => {
    const g = car.grouping;
    if (!home || busyId) return;
    const form = () => openCar(car.guildSlug, g.id, g.joinAction?.seatIndex);
    if (!g.leaveAction && g.joinAction && !g.joinAction.defaultWeapon) { form(); return; }
    if (g.leaveAction && !confirmWeekDuplicate) {
      Alert.alert(home.page.leaveLabel, g.title, [
        { text: home.page.confirmCancelLabel, style: 'cancel' },
        { text: home.page.confirmOkLabel, style: 'destructive', onPress: () => { void act(car, true); } },
      ]);
      return;
    }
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
        if (payload.errorCode === 'signupAnswerRequired') { form(); return; }
        if (isWeekDuplicateRefusal(payload) && !confirmWeekDuplicate) {
          Alert.alert('', payload.error || text.commonUnknownErrorText || '', [
            { text: home.page.confirmCancelLabel, style: 'cancel' },
            { text: home.page.confirmOkLabel, onPress: () => { void act(car, true); } },
          ]);
        } else {
          Alert.alert('', payload.error || text.commonUnknownErrorText || '');
        }
      }
      await load();
    } catch {
      await load();
      Alert.alert('', copy('Check seat status'));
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
            disabled={busyId != null || pending || failed}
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

  const pager = (lane: string, cars: readonly PersonalHomeCar[]) => {
    const history = pages[lane] ?? [];
    const cursor = cars.at(-1)?.nextCursor;
    if (!cursor && !history.length) return null;
    return <View style={s.filters}>
      {history.length > 0 && <Pressable accessibilityRole="button" style={s.chip} disabled={pending || failed} onPress={() => setPages({...pages,[lane]:history.slice(0,-1)})}>
        <Text style={s.actionTextSecondary}>{page?.previousPage}</Text>
      </Pressable>}
      {cursor && <Pressable accessibilityRole="button" style={s.chip} disabled={pending || failed} onPress={() => setPages({...pages,[lane]:[...history,cursor]})}>
        <Text style={s.actionTextSecondary}>{page?.nextPage}</Text>
      </Pressable>}
    </View>;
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
          {failed && <Pressable accessibilityRole="button" onPress={() => void load()}>
            <Text style={s.emptyText}>{copy('Unable to load')} · {copy('Retry')}</Text>
          </Pressable>}
          {!home ? (
            failed
              ? null
              : <ActivityIndicator style={s.loading} />
          ) : (
            <TabContent
              tabKey={tab}
              index={['my', 'find', 'logs', 'dex'].indexOf(tab)}
            >
              {show('my') && <>
                {section(home.myCarsTitle, home.myCarsSubtitle, home.myCarsEmptyText, home.myCars)}
                {pager('mine', home.myCars)}
                {!home.myCars.length && !pages.mine?.length && guilds.length > 0 &&
                  <Pressable accessibilityRole="button" style={s.chip} onPress={() => setTab('find')}>
                    <Text style={s.actionTextSecondary}>{home.page.findNow}</Text>
                  </Pressable>}
              </>}
              {show('find') && <>
                {section(home.findTitle, home.findSubtitle, home.findEmptyText, home.findCars)}
                {pager('find', home.findCars)}
              </>}
              {tab === 'dex' ? <DexView /> : null}
              {tab === 'profile' ? <ProfileScreen embedded /> : null}

              {tab === 'logs' ? (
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
              ) : null}

              {(tab === 'my' && guilds.length === 0) || tab === 'find' ? (<>
              {guilds.length === 0 ? (
              <View style={s.section}>
                <View style={s.emptyCard}>
                  <Text style={s.emptyTitle}>{text.pickerEmptyTitle ?? ''}</Text>
                  <Text style={s.emptyBody}>{text.pickerEmptyBody ?? ''}</Text>
                  <Pressable style={s.createBtn} onPress={() => router.push('/create')}>
                    <AccentFill />
                    <Text style={s.createBtnText}>{text.pickerCreateGuildLabel ?? ''}</Text>
                  </Pressable>
                </View>
              </View>
              ) : null}
              {tab === 'find' ? <HomeRecruitSection section={homeRecruit} /> : null}
              </>) : null}
            </TabContent>
          )}
        </View>
      </ScrollView>
      <GuildTabBar
        entries={buildPersonalTabEntries({
          tab,
          labels: {
            logs: text.personalNavLogsLabel,
            my: text.personalNavMyCarsLabel,
            find: text.personalNavFindLabel,
            dex: text.personalNavDexLabel,
            profile: text.userBarSettingsLabel,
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
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: theme.mutedBg, borderRadius: 12 },
  loading: { marginTop: 48 },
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
  timeBlock: { alignItems: 'center', width: 68, flexShrink: 0 },
  timeWeekday: { color: theme.accentText, fontSize: 12, fontWeight: '600' },
  timeClock: { color: theme.text, fontSize: 18, fontWeight: '700', lineHeight: 23, flexShrink: 0 },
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
