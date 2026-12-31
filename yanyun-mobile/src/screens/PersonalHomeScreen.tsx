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
import { checkSeat, readSeat, receiptLine } from '../signupReceipt';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View,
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
import { useHomeData } from '../useHomeData';
import { copy } from '../copy';
import { dateRange, departure, type DateFilter } from '../homeSchedule';
import { BookingCard, LeaderCard } from './SquadDashboard';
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
  const [day, setDay] = useState<DateFilter>('allDays');
  const [guild, setGuild] = useState<string>();
  const [free, setFree] = useState(1);
  const [search, setSearch] = useState('');
  const [dungeon, setDungeon] = useState('');
  const [pages, setPages] = useState<Record<string, string[]>>({});
  const { home, load, synced, failed, pending, matchesFilters } = useHomeData({
    ...dateRange(day), guild, free, dungeon,
    mine: pages.mine?.at(-1), leading: pages.leading?.at(-1), find: pages.find?.at(-1),
  });
  const page = home?.page;
  const resetFind = () => setPages(current => ({...current, find: []}));
  const [receipt, setReceipt] = useState<{ slug: string; id: string; message: string }>();
  const [verified, setVerified] = useState<{ at?: Date; id: string; seated: boolean }>();
  const matchesReceipt = (car: PersonalHomeCar) =>
    car.guildSlug === receipt?.slug && car.grouping.id === receipt.id;
  const booked = home?.myCars.some(matchesReceipt);
  const available = home?.findCars.some(car => matchesReceipt(car) && !!car.grouping.joinAction);
  useEffect(() => {
    if (!receipt || booked || available || pending || failed) return;
    // Missing from the current page does not imply cancellation.
    let active = true;
    void checkSeat(receipt.slug, receipt.id).then(result => {
      if (active && result !== null) setVerified({ at: synced, id: receipt.id, seated: !!result });
    });
    return () => { active = false; };
  }, [receipt, booked, available, pending, failed, synced]);
  const seated = booked ? true : available ? false
    : verified && verified.at === synced && verified.id === receipt?.id ? verified.seated : undefined;
  const receiptText = failed || pending || seated == null ? page?.verifySeat
    : seated ? receipt?.message : copy('You no longer have this seat');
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
    if (busyId || !page) return;
    if (g.joinAction && !g.joinAction.defaultWeapon) {
      openCar(car.guildSlug, g.id, g.joinAction.seatIndex);
      return;
    }
    setBusyId(g.id);
    setReceipt(undefined);
    setVerified(undefined);
    const showReceipt = (weapon?: string | null) => {
      setReceipt({ slug: car.guildSlug, id: g.id, message: page.seatToastJoined + ' · ' + receiptLine(g, weapon) });
      setPages(current => ({ ...current, mine: [] }));
      setTab('my');
    };
    try {
      const payload = g.leaveAction
        ? await leaveGrouping(g.id, g.leaveAction.uid)
        : g.joinAction
          ? await joinGrouping('home',
            g.id,
            myNameInGuild(guildOf(car.guildSlug), user?.name ?? ''),
            g.joinAction.defaultWeapon || '',
            g.joinAction.seatIndex,
            undefined, [], confirmWeekDuplicate,
          )
          : null;
      if (payload && !payload.ok) {
        if (payload.errorCode === 'signupAnswerRequired' && g.joinAction) {
          openCar(car.guildSlug, g.id, g.joinAction.seatIndex);
          return;
        }
        if (isWeekDuplicateRefusal(payload) && !confirmWeekDuplicate) {
          Alert.alert('', payload.error || text.commonUnknownErrorText || '', [
            { text: page.keepSeat, style: 'cancel' },
            { text: page.joinAgain, onPress: () => { void act(car, true); } },
          ]);
        } else {
          Alert.alert('', payload.error || text.commonUnknownErrorText || '');
        }
      } else if (payload?.ok && g.joinAction) {
        showReceipt(payload.seats?.find(row => row.mine)?.weapon || g.joinAction.defaultWeapon);
      }
      await load();
    } catch {
      if (!g.leaveAction && await readSeat(car.guildSlug, g.id)) showReceipt();
      else Alert.alert(g.title, page.verifySeat);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const confirmLeave = (car: PersonalHomeCar) => {
    if (!page || busyId || pending || failed) return;
    const g = car.grouping;
    Alert.alert(page.leaveSeat, [g.title,g.startDateText,g.startClockText].join(' · '), [
      { text: page.confirmCancelLabel, style: 'cancel' },
      { text: page.leaveLabel, style: 'destructive', onPress: () => { void act(car); } },
    ]);
  };
  const bookingCard = (car: PersonalHomeCar, featured = false) => page && (
    <BookingCard key={car.grouping.id} car={car} page={page} featured={featured}
      refresh={load} disabled={pending || failed || !!busyId}
      leave={() => confirmLeave(car)} open={() => openCar(car.guildSlug, car.grouping.id)} />
  );
  const carCard = (car: PersonalHomeCar) => {
    if (car.grouping.seats?.some(seat => seat.mine)) return bookingCard(car);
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
          <Text style={s.cardMeta}>{car.seatsText}</Text>
          {car.conflictTitle && <Text style={s.warning}>{page?.conflict} · {car.conflictTitle}</Text>}
        </View>
        {actionLabel ? (
          <Pressable
            style={[s.actionBtn, g.leaveAction ? s.actionBtnSecondary : null]}
            accessibilityRole="button"
            accessibilityLabel={actionLabel + ' · ' + g.title}
            disabled={!!busyId || pending || failed}
            onPress={(e) => {
              e.stopPropagation();
              if (!page) return;
              if (!g.leaveAction) { void act(car); return; }
              confirmLeave(car);
            }}
          >
            {!g.leaveAction ? <AccentFill /> : null}
            <Text style={g.leaveAction ? s.actionTextSecondary : s.actionText}>
              {busyId === g.id ? '…' : actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </Pressable>
    );
  };

  const next = pages.mine?.length ? undefined : home?.myCars.find(car => (departure(car.grouping.startsAt) ?? 0) > (synced?.getTime() ?? 0));
  const remaining = home?.myCars.filter(car => car !== next) ?? [];
  const pager = (lane: string, cars: readonly PersonalHomeCar[]) => {
    const history = pages[lane] ?? [];
    const cursor = cars.at(-1)?.nextCursor;
    if (!cursor && !history.length) return null;
    return <View style={s.filters}>
      {history.length > 0 && <Pressable style={s.chip} disabled={pending} onPress={() => setPages({...pages,[lane]:history.slice(0,-1)})}>
        <Text style={s.actionTextSecondary}>{page?.previousPage}</Text>
      </Pressable>}
      {cursor && <Pressable style={s.chip} disabled={pending} onPress={() => setPages({...pages,[lane]:[...history,cursor]})}>
        <Text style={s.actionTextSecondary}>{page?.nextPage}</Text>
      </Pressable>}
    </View>;
  };
  const filter = (label: string, selected: boolean, press: () => void, key = label) => (
    <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected }}
      style={[s.chip,selected && s.chipOn]} onPress={() => { resetFind(); press(); }}>
      <Text style={selected ? s.timeWeekday : s.actionTextSecondary}>{label}</Text>
    </Pressable>
  );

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
          {failed && <Pressable accessibilityRole="button" style={s.chip} onPress={() => void load()}>
            <Text style={s.warning}>{synced && page ? page.stale + ' ' + synced.toLocaleTimeString() : copy('Unable to load')} · {page?.retryHome ?? copy('Retry')}</Text>
          </Pressable>}
          {!home || !page ? (
            failed ? null : <ActivityIndicator style={s.loading} />
          ) : (
            <TabContent tabKey={tab} index={['my','find','logs','dex','profile'].indexOf(tab)}>
              {pending && <ActivityIndicator />}
              {show('my') && <>
                {receipt && <Pressable accessibilityRole="button" style={s.receipt}
                  onPress={() => { setReceipt(undefined); openCar(receipt.slug, receipt.id); }}>
                  <Text accessibilityLiveRegion="polite" style={s.receiptText}>{receiptText} · {home.viewCarLabel} ›</Text>
                </Pressable>}
                {next && bookingCard(next, true)}
                {(!next || remaining.length > 0) && section(home.myCarsTitle,home.myCarsSubtitle,home.myCarsEmptyText,remaining)}
                {pager('mine',home.myCars)}
                {!home.myCars.length && !pages.mine?.length && guilds.length > 0 && <>
                  <Pressable accessibilityRole="button" style={s.createBtn} onPress={() => setTab('find')}>
                    <AccentFill /><Text style={s.createBtnText}>{page.findNow}</Text>
                  </Pressable>
                  {matchesFilters && !!home.findCars.length && <View style={s.filters}>{carCard(home.findCars[0])}</View>}
                </>}
                {(!!home.leadingCars.length || !!pages.leading?.length) && <>
                  <Text style={[s.sectionTitle,s.section]}>{page.leading}</Text>
                  {home.leadingCars.map(car => <LeaderCard key={car.grouping.id} car={car} page={page} open={() => openCar(car.guildSlug,car.grouping.id)} />)}
                  {pager('leading',home.leadingCars)}
                </>}
              </>}
              {show('find') && <>
                <View style={s.filters}>
                  {(['allDays','today','tomorrow','thisWeek'] as const).map(value =>
                    filter(page[value], day === value, () => setDay(value)))}
                  {filter(page.twoSeats,free > 1,() => setFree(free === 1 ? 2 : 1))}
                </View>
                {guilds.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.guildFilters}>
                  {filter(page.allGuilds,!guild,() => setGuild(undefined))}
                  {guilds.map(g => filter(g.name || g.slug,guild === g.slug,() => setGuild(g.slug),g.slug))}
                </ScrollView>}
                <TextInput accessibilityLabel={page.dungeonSearch} placeholder={page.dungeonSearch} value={search}
                  style={s.search} returnKeyType="search" onChangeText={setSearch}
                  onSubmitEditing={() => { resetFind(); setDungeon(search.trim()); }} />
                <View style={s.filters}>
                  {filter(page.dungeonSearch,false,() => setDungeon(search.trim()))}
                  {filter(page.clearFilters,false,() => { setSearch(''); setDungeon(''); setGuild(undefined); setFree(1); setDay('allDays'); })}
                </View>
                {matchesFilters && section(home.findTitle,home.findSubtitle,home.findEmptyText,home.findCars)}
                {matchesFilters && pager('find',home.findCars)}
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
                  {tab === 'my' && <Pressable accessibilityRole="button" style={s.chip} onPress={() => setTab('find')}>
                    <Text style={s.actionTextSecondary}>{page.joinGuild}</Text>
                  </Pressable>}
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
  guildFilters: { gap: 8, marginTop: 10 },
  search: { minHeight: 46, paddingHorizontal: 14, borderRadius: 12, backgroundColor: theme.surface, color: theme.text, marginTop: 12 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: theme.mutedBg, borderRadius: 12 },
  chipOn: { backgroundColor: theme.accentMuted, borderWidth: 1, borderColor: theme.accent },
  warning: { color: theme.danger, fontSize: 14 },
  receiptText: { color: theme.accentText },
  receipt: { marginTop: 16, backgroundColor: theme.accentMuted, padding: 14, borderRadius: 12 },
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
    minHeight: 44, justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 16, alignItems: 'center',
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
