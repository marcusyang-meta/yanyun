import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLazyLoadQuery } from 'react-relay';
import { fonts, theme } from '../theme';
import { Backdrop, GuildHeader, SiteChrome, TabFill } from '../components/ui';
import { GuildTabBar, TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { buildGuildTabEntries } from '../guildTabEntries';
import { BLOCKS_VERSION } from '../config';
import {
  CreateGroupingFormQuery, GroupingListBlocksQuery, ListPageTextQuery,
} from '../documents';
import type { documentsCreateGroupingFormQuery } from '../__generated__/documentsCreateGroupingFormQuery.graphql';
import { FormNode1View } from '../blocks/modules/FormBlockView';
import { prefillForm } from '../blocks/formContext';
import { registerDialogPage } from '../infra/dialog';
import DexView from './DexView';
import SectView from './SectView';
import AnnouncementsView from './AnnouncementsView';
import ScheduleView from './ScheduleView';
import GuildInsightsSection from './GuildInsightsSection';
import { useSession } from '../session';
import type { documentsListPageTextQuery } from '../__generated__/documentsListPageTextQuery.graphql';
import { BlockNode1View } from '../blocks/BlockRenderer';
import type { ActionHandlers } from '../blocks/actions';
import { AsyncBoundary, LoadingView } from '../components/AsyncBoundary';
import { useGuildLive } from '../live';
import { createGrouping, joinGrouping, leaveGrouping } from '../api';
import { isWeekDuplicateRefusal } from '../weekDuplicate';
import type { documentsGroupingListBlocksQuery } from '../__generated__/documentsGroupingListBlocksQuery.graphql';
import { ScreenQuery, useScreenQuery } from '../infra/ScreenQuery';
import { ComponentQuery, useComponentQuery, refetchComponentQueries } from '../infra/ComponentQuery';

// App-infra migration (Phase 0): page shell copy is the screen query,
// the block tree is a refetchable component. Same documents,
// variables, and fetch policies as the hand-written calls they
// replace; WS/pull refresh now refetches the component by key.
const groupingListScreen = new ScreenQuery<documentsListPageTextQuery>('grouping-list', ListPageTextQuery);
const groupingListBlocks = new ComponentQuery<documentsGroupingListBlocksQuery>('grouping-list-blocks', GroupingListBlocksQuery);

// Page skeleton mirrors Web GuildHome: header row (back link only —
// no page renders a top-right avatar; the capsule's profile line
// icon is this screen's one personal entry) -> guild name
// (calligraphy 42) + version row -> the active
// section panel. Section switching lives in the floating bottom
// capsule (GuildTabBar, IG-style): 组队/攻略/公告/排期/我的, built
// from the Guild shell's homeTab*Label fields (same source as Web);
// 攻略 covers both guide sections, with an opaque in-section switch
// between DexView and SectView. Grouping panel = new-grouping gold
// button (right-aligned) -> type ghost chips -> week nav row -> the
// server-supplied typed block tree (GroupingListPage.blocks). The
// surfaces switch in-page (like Web's in-page tabs), not via routing,
// so session and current guild persist.
// Refresh (WS ping / pull) refetches over the network into the store via
// the same imperative path; mounted queries re-render from store
// updates without flashing the Suspense fallback.
type TabKey = 'ALL' | 'ACTIVITY' | 'TALENT' | 'RACE' | 'TOWER' | 'EXPLORE';
type Props = { slug: string; name: string; nick: string; gameVersion?: string; avatarUrl?: string };

type SectionKey = 'team' | 'dex' | 'sect' | 'announcements' | 'schedule' | 'insights';

export default function GroupingListScreen({ slug, name, nick, gameVersion, avatarUrl }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { guilds, text } = useSession();
  const [section, setSection] = useState<SectionKey>('team');
  const [tab, setTab] = useState<TabKey>('ALL');
  const [weekOffset, setWeekOffset] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);
  const [epoch, setEpoch] = useState(0);
  const refresh = useCallback(() => setRefreshTick((k) => k + 1), []);
  const retry = useCallback(() => { setEpoch((e) => e + 1); setRefreshTick((k) => k + 1); }, []);

  // WS live: grouping-changed ping -> same refetch path as pull-to-refresh
  useGuildLive(slug, refresh);

  const handlers: ActionHandlers = {
    navigate: (a) => router.push({
      pathname: '/guild/[slug]/grouping/[id]',
      params: {
        slug: a.slug,
        id: a.groupingId,
        name: a.name,
        nick: a.nick,
        version: gameVersion ?? '',
        guildName: name,
      },
    }),
    // Card join/leave are composed in ListBlocks (page copy lives
    // there); these placeholders are overridden before rendering.
    join: () => {},
    // Proxy signup from the card: land on the detail page with
    // the join dialog already in proxy mode — no self seat needed.
    proxyJoin: (a) => router.push({
      pathname: '/guild/[slug]/grouping/[id]',
      params: {
        slug, id: a.groupingId, name: '', nick,
        version: gameVersion ?? '', guildName: name,
        proxySeat: String(a.seatIndex),
      },
    }),
    leave: () => {},
    disband: () => {},
    edit: () => {},
    complete: () => {},
    uncomplete: () => {},
  };

  // Section pill labels: the shell labels for this guild in the session
  // (same fields as Web GuildHome); tabs render only when all three are
  // present (never fake them) -- otherwise only the grouping surface shows.
  const guildItem = guilds.find((g) => g.slug === slug);
  const sectionLabels: [SectionKey, string][] | null =
    guildItem?.homeTabTeamLabel && guildItem?.homeTabDexLabel && guildItem?.homeTabSectLabel
      ? [
        ['team', guildItem.homeTabTeamLabel],
        ['dex', guildItem.homeTabDexLabel],
        ['sect', guildItem.homeTabSectLabel],
        // Announcements tab: label is backend-supplied like the other
        // three; a guild payload without it simply omits the tab.
        ...(guildItem.homeTabAnnouncementsLabel
          ? [['announcements', guildItem.homeTabAnnouncementsLabel] as [SectionKey, string]]
          : []),
        // Schedule tab (F5 summary + F13 polls): the label is carried
        // only by the member shell, so its presence is the gate.
        ...(guildItem.homeTabScheduleLabel
          ? [['schedule', guildItem.homeTabScheduleLabel] as [SectionKey, string]]
          : []),
        // Insights tab (P15 board + own P9 status): exists only when
        // the session payload's board composed the full variant —
        // the tier verdict is the type, exactly like Web's home tab.
        ...(guildItem.raceSeasonBoard?.__typename === 'RaceSeasonBoard' && guildItem.homeInsightsRaceTitle
          ? [['insights', guildItem.homeInsightsRaceTitle] as [SectionKey, string]]
          : []),
      ]
      : null;

  // Floating capsule entries (IG-style main navigation): built from
  // the same shell labels the section pills used; null when the shell
  // composed no section set, in which case no capsule renders.
  const tabEntries = buildGuildTabEntries({
    sectionLabels,
    section,
    profileLabel: text.userBarSettingsLabel,
  });
  const onTabSelect = (entry: { key: string }) => {
    if (entry.key === 'profile') {
      router.push('/profile');
    } else {
      setSection(entry.key as SectionKey);
    }
  };
  const dexLabel = sectionLabels?.find(([k]) => k === 'dex')?.[1];
  const sectLabel = sectionLabels?.find(([k]) => k === 'sect')?.[1];

  return (
    <View style={s.root}>
      <Backdrop />
      <View style={[s.headZone, { paddingTop: 12 + insets.top }]}>
        <SiteChrome solid backLabel={guildItem?.pageBackLabel} />
        <Suspense fallback={<GuildHeader name={name} version={gameVersion} avatarUrl={avatarUrl} />}>
          <GuildHeaderLive slug={slug} name={name} fallbackVersion={gameVersion} avatarUrl={avatarUrl} />
        </Suspense>
      </View>

      {(section === 'dex' || section === 'sect') && dexLabel && sectLabel && (
        // The 攻略 capsule entry covers both guide sections; switching
        // between them is this in-section control — an opaque row in
        // both themes (the capsule is the screen's only glass surface).
        <View style={s.tabsZone}>
          <View style={s.guideSwitch}>
            {([['dex', dexLabel], ['sect', sectLabel]] as [SectionKey, string][]).map(([key, label]) => {
              const on = section === key;
              return (
                <Pressable key={key} onPress={() => setSection(key)} style={[s.tab, on && s.tabOn]}>
                  {on && <TabFill />}
                  <Text style={[s.tabText, on && s.tabTextOn]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {section === 'team' && (
        <AsyncBoundary key={`${tab}:${weekOffset}:${epoch}`} onRetry={retry}>
          <Suspense fallback={<LoadingView />}>
            <ListBlocks
              slug={slug}
              tab={tab}
              weekOffset={weekOffset}
              onTabChange={setTab}
              onWeekChange={setWeekOffset}
              refreshTick={refreshTick}
              refresh={refresh}
              handlers={handlers}
              nick={nick}
            />
          </Suspense>
        </AsyncBoundary>
      )}

      {section === 'dex' && (
        <AsyncBoundary key={`dex:${epoch}`} onRetry={retry}>
          <Suspense fallback={<LoadingView />}>
            <DexView />
          </Suspense>
        </AsyncBoundary>
      )}

      {section === 'sect' && (
        <AsyncBoundary key={`sect:${epoch}`} onRetry={retry}>
          <Suspense fallback={<LoadingView />}>
            <SectView />
          </Suspense>
        </AsyncBoundary>
      )}

      {section === 'announcements' && (
        <AnnouncementsView key={`announcements:${epoch}`} slug={slug} />
      )}

      {section === 'schedule' && (
        <AsyncBoundary key={`schedule:${epoch}`} onRetry={retry}>
          <ScheduleView slug={slug} defaultNickname={nick} refreshTick={refreshTick} />
        </AsyncBoundary>
      )}

      {section === 'insights' && (
        <AsyncBoundary key={`insights:${epoch}`} onRetry={retry}>
          <Suspense fallback={<LoadingView />}>
            <GuildInsightsSection slug={slug} />
          </Suspense>
        </AsyncBoundary>
      )}

      {tabEntries && (
        <GuildTabBar entries={tabEntries} onSelect={onTabSelect} />
      )}

    </View>
  );
}

// Guild name + version row: version prefers the list shell's
// currentVersion (same source as Web GuildHome); route params are only
// a first-frame fallback.
function GuildHeaderLive({ slug, name, fallbackVersion, avatarUrl }: { slug: string; name: string; fallbackVersion?: string; avatarUrl?: string }) {
  const data = useLazyLoadQuery<documentsListPageTextQuery>(
    ListPageTextQuery,
    { slug, tab: 'ACTIVITY' },
    { fetchPolicy: 'store-or-network' },
  );
  return <GuildHeader name={name} version={data.viewer?.guild?.groupings?.currentVersion ?? fallbackVersion} avatarUrl={avatarUrl} />;
}

// Create-car dialogPage content: the FormBlock tree the server
// composed for this guild/tab. Null form (not writable) renders
// nothing -- the chrome entry that opened it was verdict-gated, so
// this is only a race guard.
function CreateFormDialogPage({ slug, tab, handlers }: {
  slug: string;
  tab: 'ACTIVITY' | 'TALENT' | 'RACE' | 'TOWER' | 'EXPLORE';
  handlers: ActionHandlers;
}) {
  const data = useLazyLoadQuery<documentsCreateGroupingFormQuery>(
    CreateGroupingFormQuery,
    { slug, tab, blocksVersion: BLOCKS_VERSION },
    { fetchPolicy: 'network-only' },
  );
  const form = data.viewer?.guild?.groupings?.createForm;
  if (!form) return null;
  return <FormNode1View FormNode1={form} handlers={handlers} />;
}

function ListBlocks({
  slug, tab, weekOffset, onTabChange, onWeekChange, refreshTick, refresh, handlers, nick,
}: {
  slug: string;
  tab: TabKey;
  weekOffset: number;
  onTabChange: (t: TabKey) => void;
  onWeekChange: (n: number) => void;
  refreshTick: number;
  refresh: () => void;
  handlers: ActionHandlers;
  nick: string;
}) {
  const insets = useSafeAreaInsets();
  const variables = { slug, tab, weekOffset, blocksVersion: BLOCKS_VERSION };
  const { data, key: blocksKey } = useComponentQuery(groupingListBlocks, variables);
  const pageText = useScreenQuery(groupingListScreen, { slug, tab });
  const page = pageText.viewer?.guild?.groupings;
  const blocks = data.viewer?.guild?.groupings?.blocks ?? [];
  const chromeBlocks = data.viewer?.guild?.groupings?.chromeBlocks ?? [];
  const [refreshing, setRefreshing] = useState(false);

  const firstTick = useRef(true);
  useEffect(() => {
    if (firstTick.current) { firstTick.current = false; return; }
    let live = true;
    refetchComponentQueries([blocksKey])
      .catch(() => { /* On refresh failure, keep current content */ })
      .finally(() => { if (live) setRefreshing(false); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTick]);

  // Card inline signup/cancel (web sync): one-click with the
  // last-used sect from the action object; no default sect (or a
  // refusal the card cannot resolve, e.g. required custom fields)
  // falls through to the detail page dialog. Week-duplicate asks
  // first, exactly like the detail dialog.
  const doCardJoin = async (
    a: { groupingId: string; seatIndex: number; defaultWeapon?: string | null },
    confirmWeekDuplicate = false,
  ) => {
    if (!a.defaultWeapon) {
      handlers.navigate({ slug, groupingId: a.groupingId, name: '', nick });
      return;
    }
    try {
      const r = await joinGrouping(
        a.groupingId, nick, a.defaultWeapon, a.seatIndex, undefined, [], confirmWeekDuplicate,
      );
      if (!r.ok) {
        if (!confirmWeekDuplicate && isWeekDuplicateRefusal(r)) {
          Alert.alert(page?.seatWeekDuplicateTitle ?? '', r.error ?? '', [
            { text: page?.confirmCancelLabel ?? '', style: 'cancel' },
            { text: page?.confirmOkLabel ?? '', onPress: () => { void doCardJoin(a, true); } },
          ]);
          return;
        }
        Alert.alert('', r.error ?? '');
        return;
      }
      refresh();
    } catch {
      Alert.alert('', page?.seatToastJoinFailedTemplate ?? '');
    }
  };
  const appliedCustomFields = useRef<
    { label: string; fieldType: 'TEXT' | 'CHOICE'; options: string[]; required: boolean }[]
  >([]);
  const leafHandlers: ActionHandlers = {
    ...handlers,
    join: (a) => { void doCardJoin(a); },
    leave: async (a) => {
      try {
        const r = await leaveGrouping(a.groupingId, a.uid);
        if (!r.ok) { Alert.alert('', r.error ?? ''); return; }
        refresh();
      } catch { /* keep current content */ }
    },
    // Chrome tree landings: tab/week are screen-local state the
    // server composed as LocalState parameters.
    localState: ({ key, value }) => {
      if (key === 'tab') onTabChange(value as TabKey);
      else if (key === 'weekOffset') onWeekChange(Number(value) || 0);
    },
    // Template rows inside the create form prefill its engine; the
    // template's custom signup fields ride along to submit.
    applyTemplate: ({ templateId }) => {
      const tpl = (page?.groupingTemplates ?? []).find((t) => t.id === templateId);
      if (!tpl) return;
      appliedCustomFields.current = (tpl.customFields ?? []).map((f) => ({
        label: f.label,
        fieldType: f.fieldType === 'CHOICE' ? 'CHOICE' : 'TEXT',
        options: [...(f.options ?? [])],
        required: !!f.required,
      }));
      const target = new Date();
      target.setDate(target.getDate() + (tpl.startDaysAhead || 0));
      target.setHours(tpl.startHour, tpl.startMinute, 0, 0);
      prefillForm('grouping-create', {
        type: tpl.type,
        title: tpl.title,
        dungeonId: tpl.dungeonId ?? '',
        exploreSize: String(tpl.maxSlots),
        startsAt: String(Math.floor(target.getTime() / 1000)),
      });
    },
    // FormBlock submit landing: map the tree's values to the known
    // create mutation (the server re-verifies everything).
    submitForm: async (formId, values) => {
      if (formId !== 'grouping-create') return { ok: false };
      const type = String(values.type || 'ACTIVITY') as
        'ACTIVITY' | 'TALENT' | 'RACE' | 'TOWER' | 'EXPLORE';
      const typeShorts: Record<string, string | undefined> = {
        ACTIVITY: page?.typeShortActivity,
        TALENT: page?.typeShortTalent,
        RACE: page?.typeShortRace,
        TOWER: page?.typeShortTower,
        EXPLORE: page?.typeShortCoopExplore,
      };
      const title = String(values.title || '').trim()
        || (page?.formTitleTemplate ?? '')
          .split('{nickname}').join(nick)
          .split('{type}').join(typeShorts[type] ?? '');
      try {
        const r = await createGrouping({
          slug,
          title,
          type,
          startsAt: String(values.startsAt || ''),
          dungeonId: type === 'TALENT' || type === 'RACE'
            ? (String(values.dungeonId || '') || null)
            : null,
          ...(type === 'EXPLORE' ? { maxSlots: Number(values.exploreSize) || 10 } : {}),
          ...(values.weekly ? { weeklyRecurring: true } : {}),
          seats: [{ nickname: nick, weapon: String(values.sect || '') }],
          customFields: appliedCustomFields.current,
        });
        if (!r.ok) {
          return {
            ok: false,
            error: (page?.formToastCreateFailedTemplate ?? '')
              .split('{error}').join(r.error || pageText.viewer?.commonUnknownErrorText || ''),
          };
        }
        refresh();
        return { ok: true };
      } catch (e) {
        return {
          ok: false,
          error: (page?.formToastCreateFailedTemplate ?? '')
            .split('{error}').join(
              e instanceof Error ? e.message : (pageText.viewer?.commonUnknownErrorText ?? ''),
            ),
        };
      }
    },
  };
  // Dialog registry: the chrome tree's create entry opens this
  // dialogPage; its content is the server-composed FormBlock tree.
  const leafHandlersRef = useRef(leafHandlers);
  useEffect(() => { leafHandlersRef.current = leafHandlers; }, [leafHandlers]);
  useEffect(() => registerDialogPage('grouping-create', () => (
    <Suspense fallback={<LoadingView />}>
      <CreateFormDialogPage
        slug={slug}
        tab={tab === 'ALL' ? 'ACTIVITY' : tab}
        handlers={leafHandlersRef.current}
      />
    </Suspense>
  )), [slug, tab]);
  return (
    <>
      {/* Chrome tree (Phase 1): create/admin entries, tab set, and
          week navigation composed server-side; entry presence is
          the verdict, tab/week land as LocalState. */}
      <View style={s.chromeZone}>
        {chromeBlocks.map((b, i) => (
          <BlockNode1View key={i} block={b} handlers={leafHandlers} />
        ))}
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); refresh(); }}
            tintColor={theme.gold}
          />
        }
      >
        {blocks.map((b, i) => (
          <BlockNode1View key={i} block={b} handlers={leafHandlers} />
        ))}
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  headZone: { paddingHorizontal: 20 },
  // Guide switch (dex/sect inside 攻略): same geometry as the old
  // section pills (padding 4/gap 4, tabs 9/16 at 15px, active = gold
  // gradient + bright gold text 600 + inner border) but an opaque
  // ink surface in both themes — never glass.
  tabsZone: { paddingHorizontal: 20, marginTop: 20, flexDirection: 'row' },
  guideSwitch: {
    flexDirection: 'row', gap: 4, padding: 4,
    backgroundColor: theme.ink2, borderWidth: 1, borderColor: theme.border, borderRadius: 999,
  },
  tab: { position: 'relative', overflow: 'hidden', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 16 },
  tabOn: { borderWidth: 1, borderColor: 'rgba(60,42,12,.55)' },
  tabText: { fontFamily: fonts.serif, color: theme.muted, fontSize: 15 },
  tabTextOn: { color: theme.goldHi, fontWeight: '600' },
  chromeZone: { paddingHorizontal: 20, marginTop: 14, gap: 10 },
});
