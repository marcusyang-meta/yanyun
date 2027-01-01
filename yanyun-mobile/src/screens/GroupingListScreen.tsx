import { readSeat, receiptLine } from '../signupReceipt';
import { copy } from '../copy';
import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLazyLoadQuery } from 'react-relay';
import { type Palette } from '../theme';
import { PageBackdrop } from '../components/ui';
import { ModeSwitcher } from '../components/ModeSwitcher';
import { GuildTabBar, TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { buildGuildTabEntries, visibleGuildSection } from '../guildTabEntries';
import { BLOCKS_VERSION } from '../config';
import {
  CreateGroupingFormQuery, GroupingListBlocksQuery, ListPageTextQuery,
} from '../documents';
import type { documentsCreateGroupingFormQuery } from '../__generated__/documentsCreateGroupingFormQuery.graphql';
import { FormNode1View } from '../blocks/modules/FormBlockView';
import { prefillForm } from '../blocks/formContext';
import { registerDialogPage } from '../infra/dialog';
import GuildInsightsSection from './GuildInsightsSection';
import GuildReservedSection from './GuildReservedSection';
import { TabContent } from '../components/TabContent';
import GuildAlliesSection from './GuildAlliesSection';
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
import { useTheme, useStyles } from '../appearance';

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
// capsule (GuildTabBar): 组队/攻略/流派攻略/盟友/洞察/我的 —
// same names and order as the web sidebar, built from the Guild
// shell's homeTab*Label fields (gated labels simply absent).
// Grouping panel = new-grouping secondary button (right-aligned)
// -> type segmented chips -> week nav row -> the
// server-supplied typed block tree (GroupingListPage.blocks). The
// surfaces switch in-page (like Web's in-page tabs), not via routing,
// so session and current guild persist.
// Refresh (WS ping / pull) refetches over the network into the store via
// the same imperative path; mounted queries re-render from store
// updates without flashing the Suspense fallback.
type TabKey = 'ALL' | 'ACTIVITY' | 'TALENT' | 'RACE' | 'TOWER' | 'EXPLORE';
type Props = {
  slug: string; name: string; nick: string;
  gameVersion?: string; avatarUrl?: string; routeSection?: string; unavailable?: string;
};

type SectionKey = 'team' | 'reserved' | 'allies' | 'insights';

export default function GroupingListScreen({
  slug, name, nick, gameVersion, avatarUrl, routeSection, unavailable,
}: Props) {
  const s = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { guilds, text } = useSession();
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

  // Section labels: the shell labels for this guild in the session
  // (same fields and order as the web sidebar); tabs render only
  // when the team label is present (never fake it) --
  // otherwise only the grouping surface shows. Allies/insights
  // labels are null when the surface does not exist for this
  // guild (paygate verdict), and no entry renders then.
  const guildItem = guilds.find((g) => g.slug === slug);
  // Keep a newer denial across tab switches until the session supplies
  // a fresh guild snapshot. Never share the verdict across memberships.
  const [denied, setDenied] = useState({ guildItem, keys: [] as string[] });
  const onUnavailable = useCallback(() => {
    if (!routeSection || routeSection === 'team') return;
    setDenied(previous => ({
      guildItem,
      keys: [...(previous.guildItem === guildItem ? previous.keys : []), routeSection],
    }));
  }, [guildItem, routeSection]);
  const insightsLabel = guildItem?.raceSeasonBoard?.__typename === 'RaceSeasonBoard'
    ? guildItem.homeTabInsightsLabel
    : null;
  const sectionLabels: [SectionKey, string][] | null =
    guildItem?.homeTabTeamLabel
      ? [
        ['team', guildItem.homeTabTeamLabel],
        ...(text.personalNavReservedLabel
          ? [['reserved', text.personalNavReservedLabel] as [SectionKey, string]]
          : []),
        ...(guildItem.homeTabAlliesLabel
          ? [['allies', guildItem.homeTabAlliesLabel] as [SectionKey, string]]
          : []),
        ...(insightsLabel
          ? [['insights', insightsLabel] as [SectionKey, string]]
          : []),
      ]
      : null;

  // Floating capsule entries (IG-style main navigation): built from
  // the same shell labels the section pills used; null when the shell
  // composed no section set, in which case no capsule renders.
  const labels = sectionLabels?.filter(([key]) => guildItem !== denied.guildItem || !denied.keys.includes(key)) ?? null;
  const section = visibleGuildSection(routeSection || 'team', labels);
  useEffect(() => {
    if (routeSection && routeSection !== section) {
      router.setParams({ section: 'team', sectionNotice: routeSection });
    }
  }, [section, routeSection, router]);
  const tabEntries = buildGuildTabEntries({ sectionLabels: labels, section });
  const onTabSelect = (entry: { key: string }) => {
    router.setParams({ section: entry.key, sectionNotice: undefined });
  };

  return (
    <View style={s.root}>
      <PageBackdrop />
      <View style={[s.headZone, { paddingTop: 12 + insets.top }]}>
        {/* Guild mode corner: switch back to personal or another
            guild; names me by this guild's server nick. */}
        <View style={s.guildHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel={copy('Back')} style={s.back}
            onPress={() => router.canGoBack() ? router.back() : router.replace({ pathname: '/', params: { tab: 'guilds' } })}>
            <Text style={s.chevron}>‹</Text>
          </Pressable>
          <View style={s.switcher}><ModeSwitcher mode="guild" guildSlug={slug} /></View>
        </View>
        {unavailable && guildItem && section === 'team' && (
          <Text accessibilityRole="alert" style={s.sectionNotice}>{text.commonGuildSectionUnavailableText}</Text>
        )}
        <Suspense fallback={null}>
          <GuildVersionLive slug={slug} fallbackVersion={gameVersion} />
        </Suspense>
      </View>

      <TabContent
        tabKey={section}
        index={['team', 'reserved', 'allies', 'insights'].indexOf(section)}
      >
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



      {section === 'reserved' && (
        <GuildReservedSection slug={slug} refreshTick={refreshTick} />
      )}

      {section === 'allies' && (
        <AsyncBoundary key={`allies:${epoch}`} onRetry={retry} retrySignal={refreshTick}>
          <Suspense fallback={<LoadingView />}>
            <GuildAlliesSection slug={slug} onUnavailable={onUnavailable} />
          </Suspense>
        </AsyncBoundary>
      )}

      {section === 'insights' && (
        <AsyncBoundary key={`insights:${epoch}`} onRetry={retry} retrySignal={refreshTick}>
          <Suspense fallback={<LoadingView />}>
            <GuildInsightsSection slug={slug} onUnavailable={onUnavailable} />
          </Suspense>
        </AsyncBoundary>
      )}

      </TabContent>
      {tabEntries && (
        <GuildTabBar entries={tabEntries} onSelect={onTabSelect} />
      )}

    </View>
  );
}

// Version line only: the switcher above already names the guild
// (and me in it), so no second guild-name header. Version prefers
// the list shell's currentVersion; route params are fallback.
function GuildVersionLive({ slug, fallbackVersion }: { slug: string; fallbackVersion?: string }) {
  const s = useStyles(createStyles);
  const data = useLazyLoadQuery<documentsListPageTextQuery>(
    ListPageTextQuery,
    { slug, tab: 'ACTIVITY' },
    // The version is decorative. A separate network failure here would
    // unmount even sections with their own offline recovery controls.
    { fetchPolicy: 'store-only' },
  );
  const version = data.viewer?.guild?.groupings?.currentVersion ?? fallbackVersion;
  return version ? <Text style={s.versionLine}>{version}</Text> : null;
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
  const theme = useTheme(); const s = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const variables = { slug, tab, weekOffset, blocksVersion: BLOCKS_VERSION };
  const { data, key: blocksKey } = useComponentQuery(groupingListBlocks, variables);
  const pageText = useScreenQuery(groupingListScreen, { slug, tab });
  const router = useRouter();
  const { text } = useSession();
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
  const joining = useRef(new Set<string>());
  const doCardJoin = async (
    a: Parameters<ActionHandlers['join']>[0],
    confirmWeekDuplicate = false,
  ) => {
    const form = () => router.push({
      pathname: '/guild/[slug]/grouping/[id]',
      params: { slug, id: a.groupingId, nick, joinSeat: String(a.seatIndex) },
    });
    if (!a.defaultWeapon) { form(); return; }
    if (joining.current.has(a.groupingId)) return;
    joining.current.add(a.groupingId);
    const showReceipt = (title: string, line: string) => {
      const open = () => router.push({
        pathname: '/guild/[slug]/grouping/[id]', params: { slug, id: a.groupingId, nick },
      });
      Alert.alert(page?.seatToastJoined ?? '', line, [
        { text: page?.confirmCancelLabel, style: 'cancel' },
        { text: title || page?.confirmOkLabel, onPress: open },
      ]);
    };
    try {
      const r = await joinGrouping('guild',
        a.groupingId, nick, a.defaultWeapon, a.seatIndex, undefined, [], confirmWeekDuplicate,
      );
      if (!r.ok) {
        if (r.errorCode === 'signupAnswerRequired') { form(); return; }
        if (!confirmWeekDuplicate && isWeekDuplicateRefusal(r)) {
          Alert.alert(page?.seatWeekDuplicateTitle ?? '', r.error ?? '', [
            { text: page?.confirmCancelLabel ?? '', style: 'cancel' },
            { text: page?.confirmOkLabel ?? '', onPress: () => { void doCardJoin(a, true); } },
          ], { cancelable: true });
          return;
        }
        Alert.alert('', r.error ?? '');
        return;
      }
      refresh();
      const seat = r.seats?.find(row => row.mine);
      showReceipt(a.card?.title ?? '', [seat?.weapon || a.defaultWeapon, a.card?.timeText].filter(Boolean).join(' · '));
    } catch {
      const car = await readSeat(slug, a.groupingId);
      refresh();
      if (car) showReceipt(car.title, receiptLine(car));
      else Alert.alert('', copy('Refresh to check your seat'));
    } finally {
      joining.current.delete(a.groupingId);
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
      } catch { refresh(); Alert.alert('', copy('Refresh to check your seat')); }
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
  useEffect(() => { leafHandlersRef.current = leafHandlers; });
  useEffect(() => registerDialogPage('grouping-create', () => (
    <Suspense fallback={<LoadingView />}>
      <CreateFormDialogPage
        slug={slug}
        tab={tab === 'ALL' ? 'ACTIVITY' : tab}
        handlers={leafHandlersRef.current}
      />
    </Suspense>
  )), [slug, tab]);

  // The viewer's picker omits unbound guilds. Only the query result
  // decides whether this link can be opened.
  if (!pageText.viewer?.guild || !data.viewer?.guild) {
    return (
      <View style={{ padding: 24, gap: 12 }}>
        <Text accessibilityRole="alert" style={{ color: theme.text }}>{text.commonGuildAccessText}</Text>
        <Pressable accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}
          onPress={() => router.replace({ pathname: '/', params: { tab: 'guilds' } })}>
          <Text style={{ color: theme.accentText }}>{text.pickerMyGuildsLabel}</Text>
        </Pressable>
      </View>
    );
  }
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
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); refresh(); }}
            tintColor={theme.accent}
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

const createStyles = (theme: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  guildHeader: { flexDirection: 'row', alignItems: 'center' },
  back: { width: 44, minHeight: 44, justifyContent: 'center' },
  chevron: { color: theme.accent, fontSize: 26 },
  switcher: { flex: 1 },
  headZone: { paddingHorizontal: 16 },
  sectionNotice: { color: theme.textSecondary, fontSize: 14, marginTop: 8 },
  versionLine: { color: theme.textSecondary, fontSize: 12, marginTop: 6, marginLeft: 2 },
  chromeZone: { paddingHorizontal: 16, marginTop: 12, gap: 10 },
});
