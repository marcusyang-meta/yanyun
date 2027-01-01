import { accountGuilds } from '../../../packages/accountGuilds';
import { itinerary, itineraryPage } from '../../../packages/itinerary';
import { checkSeat, readSeat, receiptLine } from '../signupReceipt';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, AppState, BackHandler, Image, Linking, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { PageBackdrop, AccentFill, GuildMark } from '../components/ui';
import { useSession } from '../session';
import {
  fetchToolLinks, fetchHomeAnnouncement, joinGrouping, leaveGrouping,
  type PersonalHomeCar,
} from '../api';
import { Ionicons } from '@expo/vector-icons';
import { recentSect } from '../recentSect';
import GearQuick from '../gear/GearQuick';
import { GearToastHost } from '../gear/bits';
import { AsyncBoundary, LoadingView } from '../components/AsyncBoundary';
import { usePublicSchedule } from '../usePublicSchedule';
import { useHomeData } from '../useHomeData';
import { copy } from '../copy';
import { effectiveLocaleTag } from '../locale';
import { dateRange, departure, type DateFilter } from '../homeSchedule';
import { BookingCard, LeaderCard } from './SquadDashboard';
import { myNameInGuild } from '../modeSwitch';
import { isWeekDuplicateRefusal } from '../weekDuplicate';
import HomeRecruitSection from './HomeRecruitSection';
import GearLibraryDialog from './GearLibraryDialog';
import DexView from './DexView';
import ProfileScreen from './ProfileScreen';
import { GuildTabBar, TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { TabContent } from '../components/TabContent';
import { buildPersonalTabEntries, personalRoot } from '../guildTabEntries';
import { useStyles } from '../appearance';

function HomeAnnouncement() {
  const s = useStyles(createStyles);
  const { text } = useSession();
  const [item, setItem] = useState<Awaited<ReturnType<typeof fetchHomeAnnouncement>>>();
  const [expanded, setExpanded] = useState<string>();
  useFocusEffect(useCallback(() => {
    let generation = 0;
    const load = async () => {
      const request = ++generation;
      const latest = await fetchHomeAnnouncement().catch(() => undefined);
      if (generation === request) setItem(latest);
    };
    void load();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void load(); });
    return () => { generation++; listener.remove(); };
  }, []));
  if (!item) return null;
  const open = expanded === item.id;
  const date = new Date(item.updatedAt * 1000).toLocaleDateString(effectiveLocaleTag(), {
    year: 'numeric', month: 'short', day: 'numeric',
  });
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} style={s.card}
      onPress={() => setExpanded(open ? undefined : item.id)}>
      <View style={s.cardMain}>
        <Text style={s.cardMeta}>{text.siteTitle} · {date}</Text>
        <Text style={s.cardTitle}>{item.title}</Text>
        {open && <Text style={s.announcementBody}>{item.body}</Text>}
      </View>
      <Text style={[s.actionTextSecondary, { transform: [{ rotate: open ? '-90deg' : '90deg' }] }]}>›</Text>
    </Pressable>
  );
}

function ToolLinks({ userId, onQuick }: { userId: string; onQuick: () => void }) {
  const s = useStyles(createStyles);
  const router = useRouter();
  const [links, setLinks] = useState<{ quick?: string; last?: { name: string; slug: string } }>({});
  useFocusEffect(useCallback(() => {
    let active = true;
    void Promise.all([recentSect(userId), fetchToolLinks()]).then(([slug, data]) => {
      if (active) setLinks({
        quick: data?.gradPage.gearQuickTitle,
        last: data?.sectPage.sects.find(sect => sect.slug === slug),
      });
    }).catch(() => { if (active) setLinks({}); });
    return () => { active = false; };
  }, [userId]));
  const { quick, last } = links;
  return <>
    {last && <Pressable accessibilityRole="button" style={s.card}
      onPress={() => router.push({ pathname: '/sect', params: { sect: last.slug } })}>
      <Ionicons name="time-outline" size={20} color={s.actionTextSecondary.color} />
      <Text style={[s.cardTitle, s.cardMain]}>{last.name}</Text>
      <Text style={s.actionTextSecondary}>›</Text>
    </Pressable>}
    {quick && <Pressable accessibilityRole="button" style={s.card} onPress={onQuick}>
      <Text style={[s.cardTitle, s.cardMain]}>{quick}</Text>
      <Text style={s.actionTextSecondary}>›</Text>
    </Pressable>}
  </>;
}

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
  const { home, load, synced, failed, pending, matchesFilters, pages, requestPages } = useHomeData({
    ...dateRange(day), guild, free, dungeon,
  });
  const position = itineraryPage(pages.mine?.at(-1));
  const { rides, failed: publicFailed, refresh: refreshPublic } = usePublicSchedule({ account: user?.discordId }, position.lobby);
  const trips = itinerary(home?.myCars ?? [], rides ?? [], position,
    car => departure(car.grouping.startsAt), home?.myCars.at(-1)?.nextCursor);
  const page = home?.page;
  const resetFind = () => requestPages({ ...pages, find: [] });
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
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState(
    params.tab && ['my', 'find', 'logs', 'dex', 'profile', 'tools', 'quick', 'guilds', 'account', 'recruit'].includes(params.tab)
      ? params.tab : 'home',
  );
  useEffect(() => {
    if (tab !== 'my' && pages.mine?.length) requestPages(current => ({ ...current, mine: [] }));
  }, [tab, pages.mine, requestPages]);
  const [gearOpen, setGearOpen] = useState(false);
  const [quickEpoch, setQuickEpoch] = useState(0);
  const needsHome = ['my', 'find', 'logs'].includes(tab);
  const [recruitOrigin, setRecruitOrigin] = useState<'home' | 'guilds'>(params.tab === 'recruit' ? 'guilds' : 'home');
  const rootTab = personalRoot(tab, recruitOrigin);
  useFocusEffect(useCallback(() => {
    if (tab === rootTab || gearOpen) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setTab(rootTab);
      return true;
    });
    return () => listener.remove();
  }, [tab, rootTab, gearOpen, setTab]));
  const entries = buildPersonalTabEntries({
    tab, recruitOrigin, labels: { home: copy('Home'), tools: copy('Tools'), guilds: copy('Guilds'), account: copy('Me') },
  });
  const parent = entries.findIndex(entry => entry.active);
  const row = (label: string, press: () => void, key = label) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} style={s.card} onPress={press}>
      <Text style={[s.cardTitle, s.cardMain]}>{label}</Text>
      <Text style={s.actionTextSecondary}>›</Text>
    </Pressable>
  );
  const officialLink = (label: string, path: string) => (
    <Pressable accessibilityRole="link" accessibilityLabel={label} style={s.card}
      onPress={() => void Linking.openURL('https://www.wherewindsmeetgame.com/' + path)
        .catch(() => Alert.alert(copy('Could not open link'), label))}>
      <Text style={[s.cardTitle, s.cardMain]}>{label}</Text>
      <Text style={s.actionTextSecondary}>{copy('Official site')} ›</Text>
    </Pressable>
  );
  const recruit = () => {
    setRecruitOrigin(tab === 'guilds' ? 'guilds' : 'home');
    setTab('recruit');
  };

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
      requestPages(current => ({ ...current, mine: [] }));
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

  const [now, setNow] = useState(Date.now);
  const next = pages.mine?.length ? undefined : home?.myCars.find(car => (departure(car.grouping.startsAt) ?? 0) > now);
  const firstPublic = rides?.find(ride => ride.departure * 1000 > now);
  const publicAt = firstPublic ? firstPublic.departure * 1000 : Infinity;
  const guildAt = next && !failed ? departure(next.grouping.startsAt) ?? Infinity : Infinity;
  const start = Math.min(publicAt, guildAt);
  const minutes = Math.ceil((start - now) / 60000);
  const locale = effectiveLocaleTag();
  const countdown = tab === 'home' && Number.isFinite(minutes) && (
    typeof Intl.RelativeTimeFormat === 'function'
      ? new Intl.RelativeTimeFormat(locale, { style: 'short' }).format(
        minutes < 90 ? minutes : Math.round(minutes / 60), minutes < 90 ? 'minute' : 'hour')
      : page?.inMinutes && [page.inMinutes, minutes].join(' · ')
  );
  const showPublic = () => router.push('/lobby?mine=1');
  const preview = publicAt < guildAt && firstPublic
    ? { title: firstPublic.title, source: text.personalNavFindLabel, open: showPublic }
    : next && !failed && { title: next.grouping.title, source: next.guildName || next.guildSlug,
      open: () => openCar(next.guildSlug, next.grouping.id) };

  // No subscription event fires when a departure passes. Advance the
  // preview locally and catch up after the app or screen regains focus.
  useFocusEffect(useCallback(() => {
    if (tab !== 'home' && tab !== 'my') return;
    const tick = () => setNow(Date.now());
    tick();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') tick(); });
    return () => sub.remove();
  }, [tab]));
  useEffect(() => {
    if ((tab !== 'home' && tab !== 'my') || !Number.isFinite(start)) return;
    const boundary = start - (minutes - 1) * 60000;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, boundary - Date.now()));
    return () => clearTimeout(timer);
  }, [tab, start, minutes]);
  const pager = (lane: keyof typeof pages, cars: readonly PersonalHomeCar[]) => {
    const history = pages[lane] ?? [];
    const cursor = lane === 'mine' ? trips.next : cars.at(-1)?.nextCursor;
    if (!cursor && !history.length) return null;
    return <View style={s.filters}>
      {history.length > 0 && <Pressable style={s.chip} disabled={pending} onPress={() => requestPages({...pages,[lane]:history.slice(0,-1)})}>
        <Text style={s.actionTextSecondary}>{page?.previousPage}</Text>
      </Pressable>}
      {cursor && <Pressable style={s.chip} disabled={pending || (lane === 'mine' && !rides)} onPress={() => requestPages({...pages,[lane]:[...history,cursor]})}>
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

  // Tab changes remount the scroller. Restore each list once its rows
  // have a height, before the first scroll event can overwrite its offset.
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});
  const restore = useRef(false);
  const remember = tab === 'guilds' || tab === 'find';
  React.useLayoutEffect(() => { restore.current = remember; }, [tab, remember]);

  return (
    <View style={s.root}>
      <PageBackdrop />
      <ScrollView key={tab} ref={list}
        scrollEventThrottle={64}
        onScroll={remember ? event => {
          if (!restore.current) offsets.current[tab] = event.nativeEvent.contentOffset.y;
        } : undefined}
        onContentSizeChange={remember ? () => {
          if (!restore.current || (tab === 'find' && !matchesFilters)) return;
          restore.current = false;
          const y = offsets.current[tab];
          if (y) list.current?.scrollTo({ y, animated: false });
        } : undefined}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 12 + insets.top, paddingBottom: TAB_BAR_CLEARANCE + insets.bottom,
        }}
        refreshControl={(
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              refreshPublic();
              void load().finally(() => setRefreshing(false));
            }}
          />
        )}
      >
        <View style={s.body}>
          {needsHome && failed && <Pressable accessibilityRole="button" style={s.chip} onPress={() => void load()}>
            <Text style={s.warning}>{synced && page ? page.stale + ' ' + synced.toLocaleTimeString() : copy('Unable to load')} · {page?.retryHome ?? copy('Retry')}</Text>
          </Pressable>}
          <TabContent tabKey={tab} index={parent}>
              <View style={[s.section, s.cards]}>
                {rootTab === tab
                  ? <Text style={s.sectionTitle}>{entries[parent].label}</Text>
                  : <Pressable accessibilityRole="button" style={s.chip} onPress={() => setTab(rootTab)}>
                      <Text style={s.actionTextSecondary}>‹ {entries[parent].label}</Text>
                    </Pressable>}
                {tab === 'home' && <>
                  {preview && <Pressable accessibilityRole="button" style={s.card} onPress={preview.open}>
                    <View style={s.cardMain}>
                      <Text style={s.cardTitle}>{preview.title}</Text>
                      <Text style={s.cardMeta}>{[preview.source, new Date(start).toLocaleString(locale, {
                        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                      }), countdown].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <Text style={s.actionTextSecondary}>›</Text>
                  </Pressable>}
                  <HomeAnnouncement />
                  {officialLink(copy('Global news and updates'), 'news/')}
                  {officialLink(copy('Twitch Drops'), 'twitchdrops/')}
                  {row(copy('Public squads'), () => router.push('/lobby'))}
                  {row(homeRecruit?.directoryTitle ?? text.pickerJoinOtherGuildLabel ?? '', recruit)}
                </>}
                {tab === 'my' && <View style={s.tripHeader}>
                  <Text accessibilityRole="header" style={s.sectionTitle}>{text.personalNavMyCarsLabel ?? ''}</Text>
                  <Pressable accessibilityRole="button" style={s.chip} onPress={showPublic}>
                    <Text style={s.actionTextSecondary}>{copy('My public squads')} ›</Text>
                  </Pressable>
                </View>}
                {tab === 'tools' && <>
                  {row(text.personalNavDexLabel ?? '', () => router.push('/dex'))}
                  {row(text.personalNavGearLabel ?? '', () => router.push('/sect'))}
                  {user && <ToolLinks key={user.discordId} userId={user.discordId} onQuick={() => setTab('quick')} />}
                </>}
                {tab === 'quick' && <AsyncBoundary key={quickEpoch} onRetry={() => setQuickEpoch(n => n + 1)}>
                  <React.Suspense fallback={<LoadingView />}>
                    <GearQuick whites={null} standalone />
                  </React.Suspense>
                </AsyncBoundary>}
                {tab === 'guilds' && <>
                  {guilds.map(g => row(g.name || g.slug, () => router.push({
                    pathname: '/guild/[slug]', params: {
                      slug: g.slug, name: g.name || g.slug, nick: g.viewerNick || '',
                      version: g.gameVersion || '', avatar: g.avatarUrl || '',
                    },
                  }), g.slug))}
                  {!!guilds.length && row(copy('Guild squads'), () => setTab('find'))}
                  {row(homeRecruit?.directoryTitle ?? text.pickerJoinOtherGuildLabel ?? '', recruit)}
                </>}
                {tab === 'account' && user && <>
                  <View style={s.card}>
                    {user.avatar ? <Image source={{ uri: user.avatar }} style={s.avatar} /> : (
                      <View style={[s.avatar, s.avatarFallback]}>
                        <Text style={s.actionTextSecondary}>{Array.from(user.name)[0]}</Text>
                      </View>
                    )}
                    <View style={s.cardMain}>
                      <Text style={s.cardTitle}>{user.name}</Text>
                      {accountGuilds(guilds, user.name, text.pickerEmptyTitle ?? '').map((line, index) => (
                        <Text key={index} style={s.cardMeta}>{line}</Text>
                      ))}
                    </View>
                  </View>
                  {row(text.personalNavMyCarsLabel ?? '', () => setTab('my'))}
                  {row(copy('My gear'), () => setGearOpen(true))}
                  {row(text.personalNavLogsLabel ?? '', () => setTab('logs'))}
                  <View style={s.accountGap} />
                  {row(text.userBarSettingsLabel ?? '', () => setTab('profile'))}
                  {text.feedbackEntryLabel && row(text.feedbackEntryLabel, () => router.push('/feedback'))}
                </>}
              </View>
              {needsHome && pending && <ActivityIndicator />}
              {tab === 'my' && home && page && <>
                {receipt && <Pressable accessibilityRole="button" style={s.receipt}
                  onPress={() => { setReceipt(undefined); openCar(receipt.slug, receipt.id); }}>
                  <Text accessibilityLiveRegion="polite" style={s.receiptText}>{receiptText} · {home.viewCarLabel} ›</Text>
                </Pressable>}
                {publicFailed && <Pressable accessibilityRole="button" style={s.chip} onPress={refreshPublic}>
                  <Text style={s.warning}>{copy('Public squads')} · {page.retryHome}</Text>
                </Pressable>}
                {!rides && !publicFailed && <ActivityIndicator />}
                {!trips.rows.length && rides && !pending && !failed && <Text style={s.emptyText}>{home.myCarsEmptyText}</Text>}
                <View style={s.cards}>
                  {trips.rows.map(item => {
                    if ('car' in item) return item.car === next && guildAt <= publicAt
                      ? bookingCard(item.car, true) : carCard(item.car);
                    const { ride, at } = item;
                    const params = { mine: '1', ride: ride.code, ...(position.lobby && { after: position.lobby }) };
                    return (
                      <Pressable key={'public:' + ride.code} accessibilityRole="button" style={s.card}
                        onPress={() => router.push({ pathname: '/lobby', params })}>
                        <View style={s.cardMain}>
                          <Text style={s.cardMeta}>{new Date(at).toLocaleString(locale, {
                            month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit',
                          })} · {text.personalNavFindLabel}</Text>
                          <Text style={s.cardTitle}>{ride.title}</Text>
                          <Text style={s.cardMeta}>{ride.host} · {ride.occupied}/{ride.capacity}</Text>
                        </View>
                        <Text style={s.actionTextSecondary}>›</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {pager('mine',home.myCars)}
                {(!!home.leadingCars.length || !!pages.leading?.length) && <>
                  <Text style={[s.sectionTitle,s.section]}>{page.leading}</Text>
                  {home.leadingCars.map(car => <LeaderCard key={car.grouping.id} car={car} page={page} open={() => openCar(car.guildSlug,car.grouping.id)} />)}
                  {pager('leading',home.leadingCars)}
                </>}
              </>}
              {tab === 'find' && home && page && <>
                <Text accessibilityRole="header" style={s.sectionTitle}>{copy('Guild squads')}</Text>
                <Text style={s.scope}>{copy('Open seats in your guilds only, earliest departure first.')}</Text>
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
                  {filter(copy('Search'),false,() => setDungeon(search.trim()))}
                  {filter(page.clearFilters,false,() => { setSearch(''); setDungeon(''); setGuild(undefined); setFree(1); setDay('allDays'); })}
                </View>
                {matchesFilters && <View style={s.section}>
                  {home.findCars.length > 0
                    ? <View style={s.cards}>{home.findCars.map(carCard)}</View>
                    : <Text style={s.emptyText}>{home.findEmptyText}</Text>}
                </View>}
                {matchesFilters && pager('find',home.findCars)}
              </>}
              {tab === 'dex' ? <DexView /> : null}
              {tab === 'profile' ? <ProfileScreen embedded /> : null}

              {tab === 'logs' && home ? (
              <View style={s.section}>
                <Text style={[s.sectionTitle, s.logHeading]}>{home.logsTitle}</Text>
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
                <View style={[s.card, s.logGuide]}>
                  {home.logsSubtitle.split(/ (?=[①②③])/u).map((line, index) =>
                    <Text key={index} style={index === 0 ? s.cardTitle : s.guideStep}>{line}</Text>)}
                </View>
              </View>
              ) : null}

              {tab === 'guilds' && !guilds.length && <View style={s.emptyCard}>
                <Text style={s.emptyTitle}>{text.pickerEmptyTitle}</Text>
                <Text style={s.emptyBody}>{text.pickerEmptyBody}</Text>
              </View>}
              {tab === 'guilds' && <Pressable accessibilityRole="button" style={s.createBtn} onPress={() => router.push('/create')}>
                <AccentFill />
                <Text style={s.createBtnText}>{text.pickerCreateGuildLabel}</Text>
              </Pressable>}
              {tab === 'recruit' && <>
                <HomeRecruitSection section={homeRecruit} />
                {!homeRecruit?.guilds.length && row(text.pickerMyGuildsLabel ?? '', () => setTab('guilds'))}
              </>}
          </TabContent>
        </View>
      </ScrollView>
      <GuildTabBar entries={entries} onSelect={entry => setTab(entry.key)} />
      {tab === 'quick' && <GearToastHost />}
      {gearOpen && <GearLibraryDialog onClose={() => setGearOpen(false)} />}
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
  section: { marginTop: 30 },
  tripHeader: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    gap: 8, marginBottom: 12,
  },
  sectionTitle: { color: theme.text, fontSize: 20, fontWeight: '700' },
  scope: { color: theme.textSecondary, fontSize: 13, marginTop: 4 },
  sectionSub: { color: theme.textSecondary, fontSize: 13, marginTop: 4, marginBottom: 14 },
  cards: { gap: 12 },
  card: {
    position: 'relative', overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
    borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16,
  },
  logHeading: { marginBottom: 12 },
  logGuide: { flexDirection: 'column', alignItems: 'stretch', gap: 8, marginTop: 14 },
  guideStep: { fontSize: 14, lineHeight: 21, color: theme.textSecondary },
  timeBlock: { alignItems: 'center', width: 68, flexShrink: 0 },
  timeWeekday: { color: theme.accentText, fontSize: 12, fontWeight: '600' },
  timeClock: { color: theme.text, fontSize: 18, fontWeight: '700', lineHeight: 23, flexShrink: 0 },
  timeDate: { color: theme.textSecondary, fontSize: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: theme.accentMuted },
  accountGap: { height: 1, backgroundColor: theme.border, marginVertical: 2 },
  cardMain: { flex: 1, minWidth: 0 },
  announcementBody: { color: theme.text, marginTop: 10, fontSize: 15, lineHeight: 22 },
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
