// @vitest-environment jsdom
// Render smoke for the Astryx shell: routing parity + login gate +
// backend-copy rendering, with GraphQL stubbed at fetch. Copy values
// are sentinels proving the text comes from the payload, not the
// frontend.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from './App.tsx';
import { currentGuildSlug, shellMode } from './astryx/GuildSwitcher.tsx';
import { clearSessionConfirmedTheme, confirmThemePref } from './lib/theme';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NAV_LABELS = {
  homeTabTeamLabel: 'TeamTab', homeTabDexLabel: 'DexTab',
  homeTabSectLabel: 'SectTab',
  homeTabAlliesLabel: null, homeTabInsightsLabel: null,
  homeAdminLabel: 'AdminLabel', homeRailProfileLabel: 'ProfileLabel',
};
const ALPHA = { slug: 'alpha', name: 'Alpha Guild', slogan: 'slogan', gameVersion: 'V1', memberCount: 3, avatarUrl: null, viewerNick: 'AlphaNick', ...NAV_LABELS };
const BETA = { slug: 'beta', name: 'Beta Guild', slogan: 'slogan', gameVersion: 'V1', memberCount: 5, avatarUrl: null, viewerNick: 'BetaNick', ...NAV_LABELS };

function viewerPayload(user: unknown, guilds?: unknown[]) {
  return {
    settingsPage: { feedbackEntryLabel: 'FeedbackEntry' },
    viewer: {
      user,
      guilds: guilds ?? (user ? [ALPHA] : []),
      siteTitle: 'SiteTitle',
      siteSubtitle: 'SiteSubtitle',
      siteHeroAlt: 'hero',
      siteSealText: 'S',
      loginCardTitle: 'LoginCardTitle',
      loginCardBody1: 'Body1',
      loginCardBody2: 'Body2',
      loginButtonLabel: 'DiscordLoginLabel',
      loginPrivacyText: 'PrivacyText',
      loginSessionExpiredTitle: 'SessionExpiredTitle',
      loginSessionExpiredBody: 'SessionExpiredBody',
      loginSessionExpiredStayLabel: 'SessionExpiredStay',
      landingFeaturesTitle: 'FeaturesTitle',
      landingGroupingTitle: 'GroupingTitle',
      landingGroupingBody: 'GroupingBody',
      landingReminderTitle: 'ReminderTitle',
      landingReminderBody: 'ReminderBody',
      landingDexTitle: 'DexTitle',
      landingDexBody: 'DexBody',
      landingGearTitle: 'GearTitle',
      landingGearBody: 'GearBody',
      footerDisclaimerText: 'Disclaimer',
      footerTermsLabel: 'TermsLabel',
      footerPrivacyLabel: 'PrivacyLabel',
      userBarLogoutLabel: 'LogoutLabel',
      userBarLoggingOutLabel: 'LoggingOutLabel',
      userBarSettingsLabel: 'SettingsLabel',
      myLocalePref: null,
      myEffectiveLocale: 'zh-CN',
      myThemePref: 'classic',
      pickerMyGuildsLabel: 'MyGuildsLabel',
      commonGuildAccessText: 'MemberNotice', commonBackToHubLabel: 'ReturnToHub',
      pickerMyGuildsEnLabel: 'MyGuildsEn',
      pickerEmptyTitle: 'EmptyTitle',
      pickerEmptyBody: 'EmptyBody',
      pickerCreateGuildLabel: 'CreateGuildLabel',
      pickerCreateGuildMoreLabel: 'CreateMoreLabel',
      pickerJoinOtherGuildLabel: 'JoinOtherLabel',
      commonUnknownErrorText: 'UnknownError',
      personalHomeNavLabel: 'HomeNavLabel',
      personalModeLabel: 'PersonalModeLabel',
      guildModeLabel: 'GuildModeLabel',
      personalNavMyCarsLabel: 'NavMyCarsLabel',
      personalNavFindLabel: 'NavFindLabel',
      personalNavReservedLabel: 'NavReservedLabel',
      personalNavLogsLabel: 'NavLogsLabel',
      personalNavGearLabel: 'NavGearLabel',
      personalNavDexLabel: 'NavDexLabel',
      personalNavGuildsLabel: 'NavGuildsLabel',
      homeRecruit: {
        directoryTitle: 'DirectoryTitle',
        newcomerTitle: 'NewcomerTitle',
        homeBody: 'HomeBody',
        homeLoginHint: 'HomeLoginHint',
        applySectionTitle: 'ApplyTitle',
        messageLabel: 'MessageLabel',
        messagePlaceholder: 'MessagePlaceholder',
        submitLabel: 'SubmitLabel',
        submittingLabel: 'SubmittingLabel',
        myApplicationTitle: 'MyApplicationTitle',
        pendingHint: 'PendingHint',
        approvedNextStepText: 'ApprovedText',
        rejectedHint: 'RejectedHint',
        checklistTitle: 'ChecklistTitle',
        guilds: [{
          slug: 'beta',
          name: 'Beta Guild',
          slogan: 'beta slogan',
          avatarUrl: null,
          myApplicationSection: user ? { application: null } : null,
        }],
        myNewcomer: [],
      },
    },
  };
}

const USER = { discordId: '42', name: 'Member Name', avatar: null };

let lobbyNext: string | undefined;
let announcements: { id: string; title: string; body: string; updatedAt: number }[] = [];

const manageableServers = [{ id: '70000', name: 'Server Seven', icon: null }];
function installFetch(user: unknown, guilds?: unknown[], sessionCheckUser?: unknown, servers = manageableServers) {
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const parsed = JSON.parse(init.body) as { query: string } | Array<{ query: string }>;
    const items = Array.isArray(parsed) ? parsed : [parsed];
    const results = items.map(({ query }) => {
      if (query.includes('query HomeAnnouncementQuery')) return { data: { platformAnnouncements: { items: announcements } } };
      if (query.includes('query AppViewerQuery')) return { data: viewerPayload(user, guilds) };
      if (query.includes('query SessionCheckQuery')) {
        return { data: { viewer: { user: sessionCheckUser === undefined ? user : sessionCheckUser } } };
      }
      if (query.includes('query SectDetailQuery')) return { data: { sectPage: {
        sectStatsLabel: 'Stats reference', sectRateAccuracyLabel: 'Accuracy',
        sectRateCritLabel: 'Crit', sectRateCritDamageLabel: 'Damage',
        sectNotRecordedText: 'Missing', sectNoRotationText: 'No rotation',
        sectGuideHint: 'ChooseSectFirst', sectGroups: [{ key: 'melee', label: 'Melee' }],
        sectTabBisLabel: 'BiS', sectTabAffixLabel: 'Builds', sectTabRotationLabel: 'Rotation',
        sectTabRatesLabel: 'Rates', sectNoBisText: 'EmptyBiS',
        sectAffixSetLabel: 'Set', sectAffixColAffixLabel: 'Affix',
        sects: [{ slug: 'blade', groupKey: 'melee', name: 'Blade guide', buildType: 'Attack', weapons: 'Sword',
          rateTargets: { note: 'Reference only' },
          gradBuilds: [{ name: 'Build', setName: 'Frost', recipe: 'Recipe', totalBars: 40,
            targets: [{ label: 'Power', count: 2, maxValue: 3.85, unit: '%', cyValue: null }] }],
        }],
      } } };
      if (query.includes('query ToolLinksQuery')) return { data: {
        gradPage: { gearQuickTitle: 'Rate calculator' },
        sectPage: { sects: [{ slug: 'blade', name: 'Blade guide' }] },
      } };
      if (query.includes('query GearQuickQuery')) return { data: { gradPage: {
        gearQuickTitle: 'Rate calculator', gearQuickSyncLabel: 'Sync bench', gearCalcLabel: 'Calculate',
      } } };
      if (query.includes('query MyGuildGoalsQuery')) return { data: { settingsPage: { seasonGoals: {
        entryLabel: 'Personal targets', goals: [
          { id: 'a', guildSlug: 'alpha', title: 'Alpha target' },
          { id: 'b', guildSlug: 'beta', title: 'Beta target' },
        ],
      } } } };
      if (query.includes('query BossDexQuery')) return { data: { dexPage: {
        current: [{ id: '12' }], currentVersion: 'Version 2', dexPartMechanicsLabel: 'Mechanics',
        dexPartShoutsLabel: 'Calls', dexPartTalentsLabel: 'Talents',
        categories: [{ category: 'Raid', dungeons: [{ id: '12', name: 'Mountain', bosses: [
          { id: '3', name: 'Tiger' }, { id: '4', name: 'Dragon' },
        ] }] }],
      } } };
      if (query.includes('query BossDexBossQuery')) return { data: { bossPage: {
        boss: { name: 'Tiger', dungeon: { name: 'Mountain' } },
        bossTabMechanicsLabel: 'Mechanics', bossTabTalentsLabel: 'Talents',
      } } };
      if (query.includes('query LobbyCatalogQuery')) return { data: {
        lobbyForm: {
          formTypeLabel: 'Type', formTypeTalentLabel: 'Talent', formTypeRaceLabel: 'Race', formTypeExploreLabel: 'Explore',
          formDungeonLabel: 'Dungeon', formDungeonNoneLabel: 'Any', formSizeLabel: 'Size', formSizeOptionTemplate: '{n} players',
          formCapacityTemplate: '{max} slots ({hint})', formCancelLabel: 'Cancel', formTitleTemplate: '{nickname} · {type}',
          typeShortTalent: 'Talent', typeShortRace: 'Race', typeShortCoopExplore: 'Explore',
          formHintTalent: 'talent', formHintRace: 'race', formHintExplore: 'explore', formHintDungeonTemplate: '{name} {max}',
        },
        dexPage: { current: [{ id: '7', name: 'Mountain', size: 10 }], past: [] },
      } };
      if (query.includes('mutation LobbyMutation')) return { data: { updateLobby: {
        ok: false, errorCode: 'alreadyBookedThisWeek', conflict: 'Booked elsewhere',
      } } };
      if (query.includes('query LobbyQuery')) return { data: { lobbyRides: [
        { code: 'one', rideType: 'RACE', dungeonId: '7', title: 'Open raid', host: 'Guide', capacity: 5, occupied: 1, departure: Math.floor(Date.now() / 1000) + 7200 },
        // Even stale membership fields must stay hidden from a signed-out viewer.
        { code: 'two', title: 'Booked raid', host: 'Guide', capacity: 5, occupied: 2, joined: true,
          departure: Math.floor(Date.now() / 1000) + 8100, guestNames: ['HiddenName'] },
        { code: 'three', next: lobbyNext, title: 'Hosted raid', host: 'Me', capacity: 5, occupied: 2, hosting: true,
          departure: Math.floor(Date.now() / 1000) + 9000, guestNames: ['RosterName'] },
      ] } };
      if (query.includes('query PersonalHomeQuery')) {
        const car = (id: string, title: string, guildSlug: string, extra: object) => ({
          guildSlug, guildName: guildSlug === 'alpha' ? 'Alpha Guild' : 'Beta Guild',
          guildAvatarUrl: null, metaText: 'MetaText', seatsText: 'SeatsText',
          grouping: {
            id, title, type: 'ACTIVITY', startsAt: String(Math.floor(Date.now() / 1000) + 3600),
            startClockText: '20:00', startWeekdayText: 'Weekday',
            startDateText: '1/1', seatedMembers: [], customFields: [],
            occupiedCount: 3, maxSlots: 10, status: 'open', ...extra,
          },
        });
        return {
          data: {
            viewer: {
              commonUnknownErrorText: 'UnknownError',
              personalHome: {
                title: 'PersonalTitle', subtitle: 'PersonalSubtitle',
                findTitle: 'FindTitle', findSubtitle: 'FindSubtitle',
                findEmptyText: 'FindEmpty',
                myCarsTitle: 'MyCarsTitle', myCarsSubtitle: 'MyCarsSubtitle',
                myCarsEmptyText: 'MyCarsEmpty',
                reservedTitle: 'ReservedTitle', reservedSubtitle: 'ReservedSubtitle',
                reservedEmptyText: 'ReservedEmpty',
                logsTitle: 'LogsTitle', logsSubtitle: 'Upload guide ① Companion ② Upload ③ View',
                logsEmptyText: 'LogsEmpty',
                guildsTitle: 'GuildsTitle', guildsSubtitle: 'GuildsSubtitle',
                viewCarLabel: 'ViewCar', viewReportLabel: 'ViewReport',
                gearLabel: 'GearLabel', dexLabel: 'DexQuickLabel',
                findCars: [car('11', 'FindCarTitle', 'beta', {
                  joinAction: { seatIndex: 3, defaultWeapon: null, autoSignup: null },
                  leaveAction: null, proxyAction: { seatIndex: 3 },
                })],
                myCars: [car('12', 'MyCarTitle', 'alpha', {
                  joinAction: null,
                  leaveAction: { uid: 'u1', nickname: 'Member Name' },
                  proxyAction: { seatIndex: 3 },
                })],
                reservedCars: [{ ...car('13', 'ReservedCarTitle', 'alpha', {
                  joinAction: { seatIndex: 3, defaultWeapon: null, autoSignup: null },
                  leaveAction: null, proxyAction: { seatIndex: 3 },
                }), seriesStateText: 'NextRunOff', cancelReservedKind: 'stop', cancelReservedLabel: 'StopSeries', cancelReservedHint: 'StopHint' }],
                pastLogs: [{
                  encounterId: '21', groupingId: '9', guildSlug: 'alpha',
                  guildName: 'Alpha Guild', guildAvatarUrl: null,
                  bossName: 'BossName', carTitle: 'OldCarTitle',
                  startedAtText: 'StartedText', durationText: 'DurationText',
                  resultText: 'KillText', sourceText: 'SourceText',
                  metaText: 'LogMeta',
                }],
                page: {
                  joinLabel: 'JoinLabel', leaveLabel: 'LeaveLabel',
                  confirmCancelLabel: 'KeepCar', confirmOkLabel: 'ConfirmAction',
                  leaveConfirmTitle: 'LeaveTitle', leaveConfirmMessageTemplate: 'Leave {nickname}?',
                  seatProxyTabLabel: 'ProxyLabel', fullLabel: 'FullLabel',
                  statusClosedLabel: 'ClosedLabel', undatedGroupLabel: 'Undated',
                  allDays: 'AllDays', today: 'Today', tomorrow: 'Tomorrow', thisWeek: 'ThisWeek',
                  allGuilds: 'AllGuilds', twoSeats: 'TwoSeats', dungeonSearch: 'DungeonSearch', clearFilters: 'ClearFilters',
                  peopleTemplate: '{occupied}/{max}',
                  seatsLeftTemplate: 'Left {n}', leaderLabel: 'Leader',
                  typeShortActivity: 'TypeActivity', typeShortTalent: 'TypeTalent',
                  typeShortRace: 'TypeRace', typeShortTower: 'TypeTower',
                  typeShortGather: 'TypeGather', typeShortCoopExplore: 'TypeExplore',
                },
              },
            },
          },
        };
      }
      if (query.includes('query CarSharePageQuery')) {
        return { data: { sharedGrouping: { exists: false, shareNotFoundTitle: 'MissingCar' } } };
      }
      if (query.includes('query BuildSharePageQuery')) {
        return { data: { sharedBuild: { exists: false, buildShareNotFoundTitle: 'MissingBuild' }, gradPage: {} } };
      }
      if (query.includes('query LegalPageQuery')) {
        return {
          data: {
            legalPage: {
              kind: 'PRIVACY',
              title: 'LegalTitle',
              updatedText: 'UpdatedText',
              backLabel: 'BackLabel',
              sections: [{ heading: 'Heading1', body: 'BodyText1' }],
            },
          },
        };
      }
      if (query.includes('query GuildRouteQuery')) {
        return {
          data: {
            viewer: {
              commonLoadingGuildText: 'LoadingGuild',
              guild: {
                slug: 'alpha', name: 'Alpha Guild', slogan: 'slogan', avatarUrl: null,
                gameVersion: 'V1', viewerNick: 'Nick', pageBackLabel: 'BackLabel',
                homeTabTeamLabel: 'TeamTab', homeTabDexLabel: 'DexTab',
                homeTabSectLabel: 'SectTab',
                homeTabAlliesLabel: null, homeTabInsightsLabel: null,
                homeAdminLabel: null,
                raceSeasonBoard: { __typename: 'GuildInsightsLocked', premiumTitle: 'Locked' },
                gearSelfStatus: null,
              },
            },
          },
        };
      }
      if (query.includes('query ViewerGuildGroupingsQuery')) {
        return {
          data: {
            viewer: {
              commonUnknownErrorText: 'UnknownError',
              guild: {
                __typename: 'Guild',
                groupings: {
                  tabAllLabel: 'AllTab', tabActivityLabel: 'ActivityTab',
                  tabTalentLabel: 'TalentTab', tabRaceLabel: 'RaceTab',
                  tabTowerLabel: 'TowerTab', tabExploreLabel: 'ExploreTab',
                  dayGroupHeaderTemplate: '{month}/{day} {weekday}',
                  weekdayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                  emptyInteractiveText: 'NoCarsText', newCarLabel: 'NewCarLabel', createAudience: 'AudienceLabel',
                  crossCarAdvice: null, groupingTemplates: [],
                  groupings: [],
                },
              },
            },
          },
        };
      }
      if (query.includes('query CreateGuildPageQuery')) {
        return {
          data: {
            viewer: {
              discordServers: servers,
              createBackLinkLabel: 'CreateBack',
              createTitle: 'CreateTitle',
              createSubtitle: 'CreateSubtitle',
              createNameLabel: 'NameLabel',
              createNamePlaceholder: 'NamePlaceholder',
              createSlugLabel: 'SlugLabel',
              createSlugPlaceholder: 'SlugPlaceholder',
              createSlugCheckingText: 'Checking',
              createSlugTakenText: 'Taken',
              createSlugNote: 'SlugNote',
              createServerLabel: 'ServerLabel',
              createNoServers1: 'NoServers1',
              createNoServers2: 'NoServers2',
              createSubmitLabel: 'CreateSubmit',
              createSubmittingLabel: 'Creating',
              createToastNameShort: 'NameShort',
              createToastSlugRequired: 'SlugRequired',
              createToastSlugBad: 'SlugBad',
              createToastServerRequired: 'ServerRequired',
              createToastCreated: 'Created',
              createToastFailed: 'CreateFailed',
            },
          },
        };
      }
      return { data: {} };
    });
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => (Array.isArray(parsed) ? results : results[0]),
    };
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

let container: HTMLDivElement;
let root: Root;
let lastFetch: ReturnType<typeof installFetch> | null = null;

// Only the shell's mobile breakpoint matches; every other media
// query (AppShell internals included) stays in its desktop state.
function setMobileViewport(mobile: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: mobile && query === '(max-width: 767px)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  })) as typeof window.matchMedia;
}

async function renderAt(path: string, user: unknown, guilds?: unknown[], sessionCheckUser?: unknown, servers = manageableServers) {
  lastFetch = installFetch(user, guilds, sessionCheckUser, servers);
  window.history.pushState({}, '', path);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<App />);
  });
  // Let the shell fetch (and any page fetch) settle.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  return container.textContent ?? '';
}

beforeEach(() => {
  window.matchMedia = window.matchMedia || ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  }) as MediaQueryList);
  globalThis.ResizeObserver = globalThis.ResizeObserver || class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function showModal(this: HTMLDialogElement) { this.open = true; };
  proto.close = function close(this: HTMLDialogElement) { this.open = false; };
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  setMobileViewport(false);
  clearSessionConfirmedTheme();
  announcements = [];
  lobbyNext = undefined;
});

describe('Astryx shell', () => {
  it('logged-out / renders the landing page with the Discord login card', async () => {
    const text = await renderAt('/', null);
    expect(text).toContain('SiteTitle');
    expect(text).toContain('DiscordLoginLabel');
    expect(container.querySelectorAll('a[href^="/auth/discord/login"]')).toHaveLength(1);
    expect(text).toContain('Open raid');
    expect(text).toContain('1/5');
    expect(text).not.toContain('Guide');
    const operations = lastFetch!.mock.calls.flatMap(([, init]) => JSON.parse(init.body));
    expect(operations.find(op => op.query.includes('query LobbyQuery')).variables).toEqual({ mine: false });
    expect(operations.some(op => /PersonalHomeQuery|GuildRouteQuery|LobbyMutation/.test(op.query))).toBe(false);
    expect(text).toContain('FeaturesTitle');
    expect(text).not.toContain('GearTitle');
    expect(text).toContain('DirectoryTitle');
    expect(text).toContain('Beta Guild');
    const login = container.querySelector('a[href^="/auth/discord/login"]');
    expect(login?.getAttribute('href')).toBe('/auth/discord/login?returnTo=%2F');
  });

  it.each(['guilds', 'find'])('keeps guest %s links on the membership check', async tab => {
    const text = await renderAt('/?tab=' + tab + '&action=delete', null);
    expect(text).toContain('MemberNotice');
    expect(text).not.toMatch(/Alpha Guild|FeaturesTitle|Open raid/);
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toMatch(/GuildRouteQuery|LobbyQuery|Mutation/);
    const links = container.querySelectorAll('a[href^="/auth/discord/login"]');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/auth/discord/login?returnTo=%2F%3Ftab%3Dguilds');
  });

  it('offers public squad actions only to signed-in members', async () => {
    const text = await renderAt('/?tab=lobby', USER);
    expect(text.slice(text.lastIndexOf('NavFindLabel'))).not.toMatch(/HomeNavLabel|我参与的公开车|My public squads|刷新|Refresh/);
    const publish = [...container.querySelectorAll('button')].filter(el => /公开发车|Publish a squad/.test(el.textContent ?? ''));
    expect(publish).toHaveLength(1);
    expect(publish[0].querySelector('svg')).not.toBeNull();
    expect(publish[0].closest('.car-card-grid')).toBeNull();
    expect(text).toMatch(/报名|Join/);
    const cards = container.querySelectorAll('.car-card-grid');
    expect(cards[0].textContent).toContain('Race · Mountain');
    expect(cards[1].textContent).toMatch(/(已报名|Joined).*Booked raid.*(退出本次|Leave this ride)/);
    expect(cards[2].textContent).toMatch(/(我带队|Hosting).*Hosted raid.*RosterName.*(取消整车|Cancel this ride)/);
    expect(text).not.toContain('HiddenName');
  });

  it('ignores a lobby dialog left in history by a previous account', async () => {
    await renderAt('/?tab=lobby', USER);
    await act(async () => { container.querySelector<HTMLButtonElement>('.lobby-publish')!.click(); });
    expect(container.querySelector('.lobby-form')).not.toBeNull();
    expect(history.state.usr.lobbyDialog).not.toHaveProperty('discordId');
    await act(async () => { root.unmount(); });
    installFetch({ ...USER, discordId: 'another-account' });
    root = createRoot(container);
    await act(async () => { root.render(<App />); });
    await vi.waitFor(() => expect(container.querySelector('.lobby-publish')).not.toBeNull());
    expect(container.querySelector('.lobby-form')).toBeNull();
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toContain('LobbyMutation');
  });

  it('keeps the lobby nickname under a duplicate warning through Back and Forward', async () => {
    await renderAt('/?tab=lobby', USER);
    const join = [...container.querySelectorAll('button')].find(el => /^(报名|Join)$/.test(el.textContent ?? ''));
    const move = async (delta: number) => act(async () => {
      const popped = new Promise<void>(resolve => window.addEventListener('popstate', () => resolve(), { once: true }));
      history.go(delta);
      await popped;
    });
    await act(async () => { join!.click(); });
    const form = container.querySelector<HTMLFormElement>('.lobby-form')!;
    const input = form.querySelector<HTMLInputElement>('input[name=nickname]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Player');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => { form.requestSubmit(); });
    const calls = () => lastFetch!.mock.calls.flatMap(([, init]) => JSON.parse(init.body))
      .filter(item => item.query?.includes('mutation LobbyMutation'));
    expect(container.textContent).toContain('Booked elsewhere');
    await move(-1);
    expect(container.textContent).not.toContain('Booked elsewhere');
    expect(container.querySelector<HTMLInputElement>('input[name=nickname]')?.value).toBe('Player');
    await move(1);
    expect(container.textContent).toContain('Booked elsewhere');
    expect(calls()).toHaveLength(1);
    expect(calls()[0].variables.input.confirmWeekDuplicate).toBeUndefined();
    expect(JSON.stringify(history.state)).not.toMatch(/Player|Booked elsewhere/);
    await move(-1);
    await move(-1);
    expect(container.querySelector('.lobby-form')).toBeNull();
    expect(location.search).toBe('?tab=lobby');
  });

  it.each([/^(公开发车|Publish a squad)$/, /^(报名|Join)$/])(
    'restores the public squad dialog %s without leaving the lobby',
    async label => {
      await renderAt('/?tab=lobby', USER);
      const open = [...container.querySelectorAll('button')].find(el => label.test(el.textContent ?? ''));
      const traverse = async (move: () => void) => {
        await act(async () => {
          const popped = new Promise<void>(resolve => window.addEventListener('popstate', () => resolve(), { once: true }));
          move();
          await popped;
        });
        expect(location.search).toBe('?tab=lobby');
      };
      await act(async () => { open!.click(); });
      expect(container.querySelector('.lobby-form')).not.toBeNull();
      await traverse(() => history.back());
      expect(container.querySelector('.lobby-form')).toBeNull();
      await traverse(() => history.forward());
      const restored = container.querySelector('.lobby-form');
      expect(restored?.querySelector('button[type=submit]')?.textContent).toMatch(label);
      await traverse(() => restored!.querySelector<HTMLButtonElement>('button[type=button]')!.click());
      expect(container.querySelector('.lobby-form')).toBeNull();
    },
  );

  it.each([/^(公开发车|Publish a squad)$/, /^(报名|Join)$/])(
    'shows localized field errors before sending %s', async label => {
      await renderAt('/?tab=lobby', USER);
      const button = [...container.querySelectorAll('button')].find(el => label.test(el.textContent ?? ''));
      await act(async () => { button!.click(); });
      const form = container.querySelector<HTMLFormElement>('.lobby-form')!;
      const publish = form.querySelector('input[name=rideType]');
      await act(async () => { form.requestSubmit(); });
      expect(form.noValidate).toBe(true);
      expect(form.querySelector('input[name=nickname]')?.getAttribute('aria-required')).toBe('true');
      expect(form.textContent).not.toContain('Required');
      expect(form.textContent).toMatch(/请填写游戏昵称|Enter your game name/);
      expect(form.querySelectorAll('input[aria-invalid=true]')).toHaveLength(publish ? 3 : 1);
      if (publish) expect(container.textContent).toMatch(/所有人可见|Everyone can see/);
      else {
        expect(form.textContent).toMatch(/报名即确认出席|Joining confirms attendance/);
        expect(form.textContent).not.toMatch(/\d+:\d+:\d+/);
      }
      expect(JSON.stringify(lastFetch?.mock.calls)).not.toContain('LobbyMutation');
    },
  );

  it('retains the public draft across pages and omits the dungeon when exploring', async () => {
    history.pushState({}, '', '/?tab=guilds');
    await renderAt('/?tab=lobby', USER);
    const open = container.querySelector<HTMLButtonElement>('.lobby-publish')!;
    const field = (name: string) => container.querySelector<HTMLInputElement>('.lobby-form [name=' + name + ']')!;
    const input = async (name: string, value: string) => act(async () => {
      const el = field(name);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => { open.click(); });
    await input('nickname', 'River');
    expect(field('title').value).toBe('River · Talent');
    await act(async () => {
      field('dungeonId').value = '7';
      field('dungeonId').dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('10 slots (Mountain 10)');
    await input('title', 'Custom');
    await act(async () => { container.querySelector<HTMLInputElement>('input[value=EXPLORE]')!.click(); });
    expect(field('dungeonId')).toBeNull();
    expect(field('title').value).toBe('Custom');
    await act(async () => { container.querySelector<HTMLInputElement>('input[value="10"]')!.click(); });
    const tomorrow = new Date(Date.now() + 86400000);
    const time = new Date(+tomorrow - tomorrow.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    await input('time', time);
    await act(async () => {
      const popped = new Promise<void>(resolve => window.addEventListener('popstate', () => resolve(), { once: true }));
      history.back();
      await popped;
    });
    const move = async (delta: number) => act(async () => {
      const popped = new Promise<void>(resolve => window.addEventListener('popstate', () => resolve(), { once: true }));
      history.go(delta);
      await popped;
    });
    await move(-1);
    expect(location.search).toBe('?tab=guilds');
    expect(container.querySelector('.lobby-publish')).toBeNull();
    await move(1);
    await act(async () => { container.querySelector<HTMLButtonElement>('.lobby-publish')!.click(); });
    expect(JSON.stringify(history.state)).not.toMatch(/River|Custom/);
    expect(field('nickname').value).toBe('River');
    expect(field('title').value).toBe('Custom');
    expect(field('time').value).toBe(time);
    await act(async () => { container.querySelector<HTMLFormElement>('.lobby-form')!.requestSubmit(); });
    const sent = lastFetch!.mock.calls.flatMap(([, init]) => JSON.parse(init.body))
      .filter(item => item.query.includes('mutation LobbyMutation'));
    expect(sent).toHaveLength(1);
    expect(sent[0].variables.input).toEqual({
      action: 'PUBLISH', rideType: 'EXPLORE', nickname: 'River', title: 'Custom', capacity: 10,
      departure: +new Date(time) / 1000,
    });
  });

  it('restores the lobby cursor and offset on Forward without adding page history', async () => {
    setMobileViewport(true);
    window.history.pushState({}, '', '/');
    lobbyNext = 'later';
    await renderAt('/?tab=lobby', USER);
    const page = (label: RegExp) => [...container.querySelectorAll('button')]
      .find(button => label.test(button.textContent ?? ''))!;
    const cursor = () => lastFetch!.mock.calls.flatMap(([, init]) => JSON.parse(init.body))
      .filter(item => item.query.includes('query LobbyQuery')).at(-1).variables.after;
    const move = async (delta: number) => act(async () => {
      const popped = new Promise<void>(resolve => window.addEventListener('popstate', () => resolve(), { once: true }));
      window.history.go(delta);
      await popped;
    });
    await act(async () => { page(/下一页|Next page/).click(); });
    await vi.waitFor(() => expect(cursor()).toBe('later'));
    const scroll = () => container.querySelector<HTMLElement>('.mobile-scroll')!;
    scroll().scrollTop = 560;
    scroll().dispatchEvent(new Event('scroll'));
    await move(-1);
    expect(location.search).toBe('');
    await move(1);
    await vi.waitFor(() => expect(scroll().scrollTop).toBe(560));
    expect(cursor()).toBe('later');
    await act(async () => { page(/上一页|Previous page/).click(); });
    await vi.waitFor(() => expect(cursor()).toBeUndefined());
  });

  it('updates public availability on a lobby notification without navigating', async () => {
    const socket = new EventTarget();
    vi.stubGlobal('WebSocket', class { constructor() { return socket; } });
    await renderAt('/?tab=lobby', USER);
    const requests = () => lastFetch!.mock.calls.filter(([, init]) =>
      (init as { body: string }).body.includes('LobbyQuery')).length;
    const initial = requests();
    for (const type of ['grouping-changed', 'lobby-changed']) {
      await act(async () => { socket.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type }) })); });
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)); });
      expect(requests()).toBe(initial + Number(type === 'lobby-changed'));
    }
  });

  it('lets guests browse public squads and keeps the login return path', async () => {
    const text = await renderAt('/?tab=lobby', null);
    expect(text).toContain('Open raid');
    expect(text).not.toMatch(/公开发车|Publish a squad|报名|Join|我带队|Hosting|RosterName|HiddenName/);
    expect(container.querySelector('a[href*="returnTo=%2F%3Ftab%3Dlobby"]')).toBeTruthy();
    const card = container.querySelector<HTMLAnchorElement>('a.car-card-main')!;
    expect(new URL(card.href).searchParams.get('returnTo')).toBe('/?tab=lobby&ride=one');
  });

  it.each([
    ['', ''],
    ['&ride=//outside.invalid&after=invalid', ''],
    ['&ride=ce4c270e-e189-434e-a148-9d4ae8be6107&after=1888888888:ae798a7c-40f8-46e1-b28b-0f1de7949faf',
      '&ride=ce4c270e-e189-434e-a148-9d4ae8be6107&after=1888888888%3Aae798a7c-40f8-46e1-b28b-0f1de7949faf'],
  ])('requires login before reading joined public squads and preserves only safe position %s', async (position, expected) => {
    const path = '/?tab=lobby&mine=1';
    const text = await renderAt(path + position + '&action=JOIN&returnTo=//outside.invalid', null);
    expect(text).toMatch(/我参与的公开车|My public squads/);
    const login = container.querySelector<HTMLAnchorElement>('a[href^="/auth/discord/login"]')!;
    expect(new URL(login.href).searchParams.get('returnTo')).toBe(path + expected);
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toMatch(/LobbyQuery|PersonalHomeQuery|GuildRouteQuery|Mutation/);
  });

  it.each(['one', 'gone'])('only focuses a public squad still listed after sign-in (%s)', async code => {
    await renderAt('/?tab=lobby&ride=' + code, USER);
    expect(document.activeElement?.classList.contains('car-card-grid')).toBe(code === 'one');
    expect(container.querySelector('.lobby-form')).toBeNull();
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toMatch(/LobbyMutation|GuildRouteQuery/);
  });

  it.each([
    ['/?tab=tools&calculator=quick', '/?tab=tools&calculator=quick'],
    ['/?tab=gear&sect=lieshi-xiao&section=rate', '/?tab=gear&sect=lieshi-xiao&section=rate'],
    ['/?tab=dex&dungeon=12&boss=3&section=talent', '/?tab=dex&dungeon=12&boss=3&section=talent'],
    ['/?tab=my-cars&accountflow=delete&returnTo=//outside.invalid', '/?tab=my-cars'],
    ['/?tab=gear&sect=//outside.invalid&section=rate', '/?tab=gear'],
    ['/?tab=https://outside.invalid', '/'],
    ['/privacy?src=profile#s1', '/privacy?src=profile#s1'],
    ['/privacy?src=//outside.invalid&accountflow=export#//outside.invalid', '/privacy'],
  ])('retains only a local read-only sign-in destination for %s', async (path, target) => {
    await renderAt(path, null);
    const login = container.querySelector<HTMLAnchorElement>('a[href^="/auth/discord/login"]')!;
    expect(new URL(login.href).searchParams.get('returnTo')).toBe(target);
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toMatch(/PersonalHomeQuery|GuildRouteQuery|Mutation/);
  });

  it.each([
    ['/sect?sect=blade&section=rot&tab=account', '/?tab=gear&sect=blade&section=rot'],
    ['/gear?sect=blade&section=grad&accountflow=export', '/?tab=gear&sect=blade&section=grad'],
    ['/dex?dungeon=12&boss=3&section=talent&returnTo=//other.invalid', '/?tab=dex&dungeon=12&boss=3&section=talent'],
    ['/dex?dungeon=-1&boss=//other.invalid&section=talent', '/?tab=dex'],
  ])('preserves only matching read-only details from the legacy tool link %s', async (path, target) => {
    await renderAt(path, null);
    expect(location.pathname + location.search).toBe(target);
    const login = container.querySelector<HTMLAnchorElement>('a[href^="/auth/discord/login"]')!;
    expect(new URL(login.href).searchParams.get('returnTo')).toBe(target);
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toMatch(/GuildRouteQuery|Mutation/);
  });

  it('logged-out member route renders the login gate with returnTo', async () => {
    const text = await renderAt('/alpha/car/9', null);
    expect(text).toContain('LoginCardTitle');
    const login = container.querySelector('a[href^="/auth/discord/login"]');
    expect(login?.getAttribute('href'))
      .toBe('/auth/discord/login?returnTo=%2Falpha%2Fcar%2F9');
    expect(text).toContain('MemberNotice');
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toContain('GuildRouteQuery');
    const back = [...container.querySelectorAll('button')].find(el => el.textContent === 'ReturnToHub');
    await act(async () => { back!.click(); });
    expect(location.pathname).toBe('/');
  });

  it('desktop site footer shares one wrapper with the routed page', async () => {
    // Regression: routes + footer as siblings inside the shell's
    // overflow-clip LayoutContent left the footer below the
    // scrollable area, clipped and unreachable. They must render
    // inside a single wrapper child so the column height (and the
    // page scroll range) includes the footer.
    await renderAt('/', null);
    const footer = container.querySelector('.site-footer');
    expect(footer).not.toBeNull();
    expect(footer?.textContent).toContain('Disclaimer');
    const wrapper = footer?.parentElement;
    expect(wrapper?.classList.contains('astryx-layout-content')).toBe(false);
    expect(wrapper?.textContent).toContain('LoginCardTitle');
    expect(wrapper?.textContent).not.toContain('SiteTitle');
    const content = footer?.closest('.astryx-layout-content');
    expect(content?.firstElementChild).toBe(wrapper);
  });

  it('mobile site footer sits inside the mobile scroller', async () => {
    setMobileViewport(true);
    await renderAt('/', null);
    const footer = container.querySelector('.site-footer');
    expect(footer?.closest('.mobile-scroll')).not.toBeNull();
  });

  it.each([
    ['/s/expired', 'MissingCar'], ['/b/expired', 'MissingBuild'],
    ['/privacy', 'LegalTitle'], ['/terms', 'LegalTitle'], ['/create', 'LoginCardTitle'],
  ])('returns guest deep links from %s to the landing page', async (path, title) => {
    const text = await renderAt(path, null);
    expect(text).toContain(title);
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]');
    await act(async () => { button!.click(); });
    expect(location.pathname + location.search).toBe('/');
  });

  it('restores the source of a legal page and allows Forward', async () => {
    await renderAt('/?tab=guilds', USER);
    const link = [...container.querySelectorAll<HTMLButtonElement>('.site-footer button')]
      .find((node) => node.textContent === 'PrivacyLabel');
    await act(async () => { link!.click(); });
    expect(location.pathname).toBe('/privacy');
    const section = container.querySelector<HTMLAnchorElement>('a[href="/privacy#s1"]');
    await act(async () => { section!.click(); });
    expect(location.hash).toBe('#s1');
    expect(document.activeElement?.textContent).toBe('Heading1');
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]');
    const traverse = (action: () => void) => act(async () => {
      const done = new Promise<void>((resolve) => {
        window.addEventListener('popstate', () => resolve(), { once: true });
      });
      action();
      await done;
    });
    await traverse(() => button!.click());
    expect(location.pathname + location.search).toBe('/?tab=guilds');
    await traverse(() => history.forward());
    expect(location.pathname + location.hash).toBe('/privacy#s1');
  });

  it('keeps privacy anchors off the terms page', async () => {
    await renderAt('/terms#s1', null);
    expect(container.querySelector('.privacy-index')).toBeNull();
    expect(container.querySelector('#s1')).toBeNull();
  });

  it('focuses the requested privacy heading after loading the policy', async () => {
    const text = await renderAt('/privacy#s1', null);
    expect(document.activeElement?.id).toBe('s1');
    expect(text).toContain('LegalTitle');
    expect(text).toContain('Heading1');
    expect(text).toContain('BodyText1');
  });

  it('shows the latest platform announcement and removes it on focus after deletion', async () => {
    const latest = { id: '2', title: 'Notice title', body: '<b>Notice body</b>', updatedAt: 1800000000 };
    announcements = [latest, { ...latest, id: '1', title: 'Older title' }];
    const text = await renderAt('/', USER);
    const card = container.querySelector('details.home-announcement')!;
    expect(text).toContain('Notice title');
    expect(text).not.toContain('Older title');
    expect(card.querySelector('time')?.dateTime).toBe(new Date(latest.updatedAt * 1000).toISOString());
    card.querySelector('summary')!.click();
    expect(card.hasAttribute('open')).toBe(true);
    expect(card.textContent).toContain(latest.body);
    expect(card.querySelector('b')).toBeNull();
    announcements = [];
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)); });
    expect(container.querySelector('.home-announcement')).toBeNull();
    expect(container.querySelector('a[href$="/news/"]')).toBeTruthy();
  });

  it('keeps upload instructions after the personal combat logs', async () => {
    await renderAt('/?tab=logs', USER, [ALPHA]);
    const logs = container.querySelector('#personal-logs')!;
    expect(logs.textContent).toContain('BossName');
    expect(logs.textContent).toContain('Upload guide');
    expect(logs.textContent!.indexOf('BossName')).toBeLessThan(logs.textContent!.indexOf('Upload guide'));
    expect(logs.textContent).not.toContain('LogsEmpty');
  });

  it('shows current guide coverage without equipment shortcuts', async () => {
    await renderAt('/?tab=dex', USER);
    const dex = container.querySelector('#personal-dex')!;
    expect(dex.textContent).toContain('Version 2');
    expect(dex.textContent).toContain('Mechanics 0/2');
    expect(dex.textContent).not.toContain('NavGearLabel');
  });

  it('lists only my current guild goals in the reserved section', async () => {
    await renderAt('/alpha?tab=reserved', USER, [ALPHA, BETA]);
    const summary = container.querySelector('details summary')!;
    expect(summary.textContent).toContain('Personal targets (1)');
    expect(container.textContent).toContain('Alpha target');
    expect(container.textContent).not.toContain('Beta target');
  });

  it('logged-in / shows the earliest booking and official links', async () => {
    const text = await renderAt('/', USER, [ALPHA, BETA]);
    expect(window.location.pathname).toBe('/');
    for (const label of ['Twitch Drops', 'MyCarTitle', 'LogoutLabel', 'NavFindLabel']) {
      expect(text).toContain(label);
    }
    for (const label of [
      'PersonalTitle', 'FindTitle', 'FindCarTitle', 'ReservedTitle',
      'ReservedCarTitle', 'LogsTitle', 'BossName', 'GuildsTitle',
    ]) {
      expect(text).not.toContain(label);
    }
    expect(text).not.toContain('MyGuildsLabel');
    // Personal mode: rail carries personal destinations only, no
    // guild sections; the corner names the mode + global name.
    const sidebar = container.querySelector('.sidebar-nav')?.textContent ?? '';
    expect(container.querySelector('.sidebar-nav')?.getAttribute('data-mode'))
      .toBe('personal');
    expect(sidebar).toMatch(/首页|Home/);
    expect(sidebar).toMatch(/攻略|Guides/);
    expect(sidebar).toContain('NavFindLabel');
    expect(text).not.toMatch(/玩家社区|Community|DirectoryTitle/);
    expect(sidebar).toMatch(/百业|Guilds/);
    expect(sidebar).toMatch(/我的|Me/);
    expect(sidebar).not.toContain('TeamTab');
    expect(container.querySelector('.guild-switcher')).toBeNull();
  });

  it('advances a guild departure to the public squad without a server update', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2027, 0, 1));
    try {
      const text = await renderAt('/', USER, [ALPHA]);
      expect(text).toContain('Alpha Guild');
      expect(text).toContain('MyCarTitle');
      lastFetch?.mockClear();
      now.mockReturnValue(Date.UTC(2027, 0, 1, 1));
      await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
      expect(container.textContent).not.toContain('MyCarTitle');
      expect(container.textContent).toContain('Open raid');
      expect(JSON.stringify(lastFetch?.mock.calls)).not.toMatch(/PersonalHomeQuery|LobbyQuery/);
      now.mockReturnValue(Date.UTC(2027, 0, 1, 2));
      await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
      expect(container.textContent).not.toContain('Open raid');
    } finally {
      now.mockRestore();
    }
  });

  it('logged-in / stays personal even with a last selected guild', async () => {
    window.localStorage.setItem('yy_last_guild', 'beta');
    const text = await renderAt('/', USER, [ALPHA, BETA]);
    expect(window.location.pathname).toBe('/');
    expect(text).toContain('Twitch Drops');
    expect(text).not.toContain('PersonalTitle');
  });

  it('visiting a member guild records it as the landing guild', async () => {
    await renderAt('/beta', USER, [ALPHA, BETA]);
    expect(window.localStorage.getItem('yy_last_guild')).toBe('beta');
  });

  it('guilds offers creation to members without guilds', async () => {
    const text = await renderAt('/?tab=guilds', USER, []);
    expect(window.location.pathname).toBe('/');
    expect(text).toContain('EmptyTitle');
    expect(text).toContain('EmptyBody');
    expect(text).toContain('CreateGuildLabel');
    // Newcomer onboarding deleted: no recruit directory on home.
    expect(text.match(/DirectoryTitle/g)).toHaveLength(1);
    expect(text).not.toContain('HomeBody');
    expect(text).not.toContain('NewcomerTitle');
    expect(text).not.toContain('MyGuildsLabel');
  });

  it('shows Discord eligibility guidance and a way back without a manageable server', async () => {
    const text = await renderAt('/create', USER, undefined, undefined, []);
    expect(text).toContain('NoServers1');
    expect(text).toContain('NoServers2');
    expect(text).not.toMatch(/NameLabel|SlugLabel|CreateSubmit/);
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toMatch(/SlugAvailableQuery|CreateGuildMutation/);
    const back = container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]');
    await act(async () => { back!.click(); });
    expect(location.pathname + location.search).toBe('/?tab=guilds');
  });

  it('reveals the create form only after choosing a manageable Discord server', async () => {
    const text = await renderAt('/create', USER);
    expect(text).toContain('CreateTitle');
    expect(text).toContain('Server Seven');
    expect(text).not.toMatch(/NameLabel|SlugLabel|CreateSubmit/);
    const server = [...container.querySelectorAll('li')].find((row) => row.textContent?.includes('Server Seven'))?.querySelector('button');
    await act(async () => { server!.click(); });
    expect(container.textContent).toContain('NameLabel');
    expect(container.textContent).toContain('SlugLabel');
    expect(container.textContent).toContain('CreateSubmit');
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toContain('CreateGuildMutation');
    // Personal pages use the site heading instead of a second identity switcher.
    expect(text).toContain('SiteTitle');
    expect(text).not.toContain('CreateBack');
    expect(text).not.toContain('MyGuildsLabel');
  });

  it('logged-in guild route: sidebar carries section nav, header names the section', async () => {
    const text = await renderAt('/alpha', USER);
    // Guild mode names me by this server's nick, not the global name.
    expect(text).toContain('AlphaNick');
    expect(text).not.toContain('Member Name');
    expect(text).toContain('NoCarsText');
    expect(text.match(/NewCarLabel/g)).toHaveLength(1);
    expect(text).not.toContain('MyGuildsLabel');
    // The page header names the active section; the guild name
    // lives in the switcher only, not repeated as a page title.
    expect(container.querySelector('h1')?.textContent).toBe('TeamTab');
    expect(container.querySelector('.guild-switcher')?.textContent)
      .toContain('Alpha Guild');
    // Section nav lives in the sidebar body, legal only in the
    // footer (shell audit 2026-12-27).
    const sidebar = container.querySelector('.sidebar-nav')?.textContent ?? '';
    expect(container.querySelector('.sidebar-nav')?.getAttribute('data-mode'))
      .toBe('guild');
    for (const label of ['TeamTab', 'NavReservedLabel', 'AdminLabel']) {
      expect(sidebar).toContain(label);
    }
    // Guides are personal-only, never guild sections.
    expect(sidebar).not.toContain('DexTab');
    expect(sidebar).not.toContain('SectTab');
    // Guild mode rail has no personal destinations mixed in.
    expect(sidebar).not.toContain('HomeNavLabel');
    expect(sidebar).not.toContain('NavFindLabel');
    // Corner + bottom-left name me by this guild's server nick.
    expect(container.querySelector('.guild-switcher')?.textContent)
      .toContain('GuildModeLabel');
    expect(container.querySelector('.guild-switcher')?.textContent)
      .toContain('AlphaNick');
    expect(container.querySelector('.sidebar-profile')?.textContent)
      .toContain('AlphaNick');
    expect(sidebar).not.toContain('TermsLabel');
    expect(sidebar).not.toContain('PrivacyLabel');
    expect(container.querySelector('.site-footer')?.textContent).toContain('TermsLabel');
  });

  it('recruit route renders the directory for a member with guilds', async () => {
    const text = await renderAt('/recruit', USER);
    expect(window.location.pathname).toBe('/recruit');
    expect(text.match(/DirectoryTitle/g)).toHaveLength(1);
    expect(text).toContain('Beta Guild');
  });

  it('legacy recruit links preserve the selected guild and support a direct return', async () => {
    const text = await renderAt('/beta/recruit', USER);
    expect(location.pathname + location.search).toBe('/recruit?guild=beta');
    expect(text).toContain('SubmitLabel');
    const back = container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]');
    await act(async () => { back!.click(); });
    expect(location.pathname + location.search).toBe('/recruit');
    expect(container.textContent).not.toContain('SubmitLabel');
  });

  it.each([['/gone/recruit', USER, 'HomeBody'], ['/beta/recruit', null, 'HomeLoginHint']] as const)(
    'does not offer an unavailable application at %s', async (path, user, reason) => {
      const text = await renderAt(path, user);
      expect(text).toContain(reason);
      expect(text).not.toContain('SubmitLabel');
    },
  );

  it('mobile tab bar follows the mode: guild sections in guild mode', async () => {
    setMobileViewport(true);
    const text = await renderAt('/alpha', USER);
    expect(container.querySelector('[data-tab-value="hub"]')).toBeNull();
    expect(text).not.toContain('MyGuildsLabel');
    // No create/legal tabs: create is in the switcher dropdown,
    // legal in the footer/settings (shell audit 2026-12-27).
    const values = [...container.querySelectorAll('.glass-tabbar [data-tab-value]')]
      .map((tab) => tab.getAttribute('data-tab-value'));
    expect(values).toEqual(['team', 'reserved']);
    expect(container.querySelector('.mobile-switcher-bar .guild-switcher')
      ?.textContent).toContain('Alpha Guild');
  });

  it('mobile tab bar in personal mode has five destinations', async () => {
    setMobileViewport(true);
    await renderAt('/', USER, [ALPHA, BETA]);
    const values = [...container.querySelectorAll('.glass-tabbar [data-tab-value]')]
      .map((tab) => tab.getAttribute('data-tab-value'));
    expect(values).toEqual(['home', 'tools', 'lobby', 'guilds', 'account']);
    expect(container.querySelector('.mobile-switcher-bar')).toBeNull();
  });

  it.each([
    ['/?tab=home', 'home'],
    ['/?src=share&tab=%74ools', 'tools'],
    ['/?tab=account&src=profile', 'account'],
    ['/?tab=guilds&src=share', 'guilds'],
    ['/alpha?tab=team', 'team'],
    ['/alpha/?tab=reserved', 'reserved'],
  ])('keeps the same history entry when reselecting %s', async (path, key) => {
    setMobileViewport(true);
    await renderAt(path, USER);
    const before = history.state;
    const item = container.querySelector<HTMLElement>(`.glass-tabbar [data-tab-value="${key}"]`)!;
    await act(async () => item.click());
    expect(location.pathname + location.search).toBe(path);
    expect(history.state).toEqual(before);
  });

  it('returns from the calculator to Tools without stacking repeated tab selections', async () => {
    setMobileViewport(true);
    await renderAt('/?tab=tools&calculator=quick', USER);
    const tools = () => container.querySelector<HTMLElement>('.glass-tabbar [data-tab-value="tools"]')!;
    await act(async () => { tools().click(); });
    expect(location.search).toBe('?tab=tools');
    const key = history.state.key;
    await act(async () => { tools().click(); });
    expect(history.state.key).toBe(key);
    await act(async () => {
      const popped = new Promise<void>(resolve => window.addEventListener('popstate', () => resolve(), { once: true }));
      history.back();
      await popped;
    });
    expect(location.search).toBe('?tab=tools&calculator=quick');
  });

  it.each([
    ['/alpha?tab=reserved', 'StopSeries', 'StopHint'],
    ['/?tab=my-cars', 'LeaveLabel', 'LeaveTitle'],
  ])('restores the cancellation dialog at %s without submitting', async (path, label, marker) => {
    await renderAt(path, USER);
    const button = (text: string) => [...container.querySelectorAll('button')].find(el => el.textContent === text)!;
    await act(async () => button(label).click());
    expect(container.querySelector('.dialog-shell')?.textContent).toContain(marker);
    const traverse = async (action: () => void) => act(async () => {
      const popped = new Promise<void>(resolve => window.addEventListener('popstate', () => resolve(), { once: true }));
      action();
      await popped;
    });
    await traverse(() => history.back());
    expect(location.pathname + location.search).toBe(path);
    expect(container.querySelector('.dialog-shell')).toBeNull();
    await traverse(() => history.forward());
    expect(container.querySelector('.dialog-shell')?.textContent).toContain(marker);
    await traverse(() => button('KeepCar').click());
    expect(container.querySelector('.dialog-shell')).toBeNull();
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toMatch(/mutation /);
  });

  it('keeps public and private bookings accessible via the schedule', async () => {
    const text = await renderAt('/?tab=my-cars', USER);
    expect(text).toContain('NavMyCarsLabel');
    expect(text).not.toContain('MyCarsTitle');
    expect(text).toContain('MyCarTitle');
    expect(text).toContain('Open raid');
    expect(text.indexOf('MyCarTitle')).toBeLessThan(text.indexOf('Open raid'));
    expect(text).not.toContain('MyCarsEmpty');
    expect(text).not.toContain('FindCarTitle');
    const card = [...container.querySelectorAll<HTMLButtonElement>('.car-card-main')]
      .find(item => item.textContent?.includes('Open raid'));
    expect(card?.textContent).toContain('NavFindLabel');
    await act(async () => { card!.click(); });
    expect(location.search).toBe('?tab=lobby&mine=1&ride=one');
  });

  it('opens only joined public squads from the itinerary without selecting a ride', async () => {
    await renderAt('/?tab=my-cars', USER);
    const filter = [...container.querySelectorAll('button')]
      .find(item => /我参与的公开车|My public squads/.test(item.textContent ?? ''));
    await act(async () => { filter!.click(); });
    expect(location.search).toBe('?tab=lobby&mine=1');
    expect(container.textContent).not.toContain('MyCarTitle');
    const requests = lastFetch!.mock.calls.flatMap(([, init]) => JSON.parse(init.body))
      .filter(op => op.query.includes('query LobbyQuery'));
    expect(requests.length).toBeGreaterThan(0);
    for (const op of requests) expect(op.variables).toEqual({ mine: true });
  });

  it.each(['guilds', 'find'])('starts at guild selection for %s without a private search shortcut', async tab => {
    const text = await renderAt('/?tab=' + tab, USER, [ALPHA, BETA]);
    expect(location.search).toBe('?tab=guilds');
    expect(text).not.toMatch(/百业内找车|Guild squads|FindCarTitle/);
    expect(text).toContain('Beta Guild');
  });

  it('switches from personal public bookings to the unfiltered lobby', async () => {
    setMobileViewport(true);
    await renderAt('/?tab=lobby&mine=1', USER);
    const button = container.querySelector<HTMLElement>('.glass-tabbar [data-tab-value="lobby"]')!;
    await act(async () => button.click());
    expect(location.search).toBe('?tab=lobby');
    expect(container.querySelector('#personal-lobby')).toBeTruthy();
    expect(container.textContent).not.toContain('FindCarTitle');
  });

  it('keeps the settings return path for logged-out visitors', async () => {
    await renderAt('/settings', null);
    expect(container.querySelector('a[href*="returnTo=%2Fsettings"]')).toBeTruthy();
  });

  it('opens a legacy settings link over the account tab and stays there on close', async () => {
    setMobileViewport(true);
    await renderAt('/settings', USER);
    expect(location.pathname + location.search).toBe('/?tab=account');
    const close = [...container.querySelectorAll('button')].find(el => el.textContent === '✕');
    expect(close).toBeTruthy();
    await act(async () => {
      const returned = new Promise<void>((resolve) => {
        window.addEventListener('popstate', () => resolve(), { once: true });
      });
      close!.click();
      await returned;
    });
    expect(container.querySelector('.dialog-shell')).toBeNull();
    expect(location.pathname + location.search).toBe('/?tab=account');
  });

  it('shows personal guild names and opens feedback directly from the account destination', async () => {
    const text = await renderAt('/?tab=account', USER, [ALPHA, BETA]);
    expect(text).toContain('Alpha Guild · AlphaNick');
    expect(text).toContain('Beta Guild · BetaNick');
    const feedback = [...container.querySelectorAll('button')].find(el => el.textContent === 'FeedbackEntry');
    expect(feedback).toBeTruthy();
    expect(JSON.stringify(lastFetch?.mock.calls)).not.toContain('SettingsDialogQuery');
    await act(async () => feedback!.click());
    expect(window.history.state.usr.settings).toMatchObject({ page: 'feedback', nested: false });
    expect(window.location.search).toBe('?tab=account');
  });

  it('shows an empty membership summary without suggesting a public guild is mine', async () => {
    const text = await renderAt('/?tab=account', USER, []);
    expect(text).toContain('Member Name');
    expect(text).toContain('EmptyTitle');
    expect(text).not.toContain('Beta Guild');
    expect(text).toContain('FeedbackEntry');
  });

  it('opens settings from the account destination', async () => {
    setMobileViewport(true);
    await renderAt('/?tab=account', USER);
    const tab = [...container.querySelectorAll('button')].find(el => el.textContent === 'SettingsLabel');
    expect(tab).toBeTruthy();
    const settingsQueries = () => (lastFetch?.mock.calls ?? [])
      .filter(([, init]) => (init as { body: string }).body.includes('SettingsDialogQuery'));
    expect(settingsQueries()).toHaveLength(0);
    await act(async () => {
      tab?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(settingsQueries().length).toBeGreaterThanOrEqual(1);
    expect(window.location.search).toBe('?tab=account');
    expect(window.location.pathname).toBe('/');
  });

  it('mobile personal entry is signed-in only; desktop keeps the footer row', async () => {
    setMobileViewport(true);
    await renderAt('/', null);
    expect(container.querySelector('[data-tab-value="profile"]')).toBeNull();
    await act(async () => { root.unmount(); });
    container.remove();

    setMobileViewport(false);
    await renderAt('/', USER);
    expect(container.querySelector('[data-tab-value="profile"]')).toBeNull();
    // Bottom-left personal row: avatar + Discord name, no gear
    // label as visible text.
    const profile = container.querySelector('.sidebar-profile');
    expect(profile?.textContent).toContain('Member Name');
    expect(profile?.getAttribute('aria-label')).toBe('SettingsLabel');
  });

  it('guild switcher names only the selected guild; Discord name is bottom-left', async () => {
    await renderAt('/alpha', USER);
    const trigger = container.querySelector('.guild-switcher');
    expect(trigger).not.toBeNull();
    expect(trigger?.textContent).toContain('Alpha Guild');
    expect(trigger?.textContent).toContain('AlphaNick');
    expect(trigger?.textContent).not.toContain('Member Name');
    expect(trigger?.getAttribute('aria-haspopup')).toBeTruthy();
    expect(container.querySelector('.sidebar-profile')?.textContent)
      .toContain('AlphaNick');
    await act(async () => {
      trigger?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    const menu = document.querySelector('[role="menu"]');
    // Two labelled mode sections: personal, then guilds (each row
    // naming me by that server's nick), then join/create.
    expect(menu?.textContent).toContain('PersonalModeLabel');
    expect(menu?.textContent).toContain('GuildModeLabel');
    expect(menu?.textContent).toContain('HomeNavLabel');
    expect(menu?.textContent).toContain('Alpha Guild');
    expect(menu?.textContent).toContain('AlphaNick');
    expect(menu?.textContent).toContain('DirectoryTitle');
    expect(menu?.textContent).toContain('CreateGuildLabel');
    expect(menu?.textContent).not.toContain('MyGuildsLabel');
  });

  it.each([
    ['/?tab=lobby&mine=1', '/?tab=my-cars'],
    ['/?tab=my-cars', '/?tab=account'],
    ['/?tab=tools&calculator=quick', '/?tab=tools'],
    ['/?tab=dex&dungeon=12&boss=3', '/?tab=dex&dungeon=12'],
    ['/?tab=dex&boss=3', '/?tab=dex'], ['/?tab=gear&sect=test', '/?tab=gear'],
    ['/create', '/?tab=guilds'], ['/recruit', '/?tab=guilds'], ['/alpha', '/?tab=guilds'],
  ])('provides a safe parent for a direct visit to %s', async (path, parent) => {
    setMobileViewport(true);
    await renderAt(path, USER);
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]');
    expect(button).toBeTruthy();
    await act(async () => { button?.click(); });
    expect(location.pathname + location.search).toBe(parent);
  });

  it.each([
    ['DirectoryTitle', '/recruit'], ['CreateGuildLabel', '/create'],
  ])('returns from the guild switcher destination %s to the same section', async (label, path) => {
    await renderAt('/alpha?tab=team', USER);
    await act(async () => { container.querySelector<HTMLElement>('.guild-switcher')!.click(); });
    const row = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
      .find((node) => node.textContent?.includes(label));
    await act(async () => { row!.click(); });
    expect(location.pathname).toBe(path);
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]');
    await act(async () => {
      const returned = new Promise<void>((resolve) => {
        window.addEventListener('popstate', () => resolve(), { once: true });
      });
      button!.click();
      await returned;
    });
    expect(location.pathname + location.search).toBe('/alpha?tab=team');
  });

  it('distinguishes a stat target note from recorded values', async () => {
    const text = await renderAt('/?tab=gear&sect=blade&section=rate', USER);
    expect(text).toContain('Stats reference');
    expect(text).toContain('Reference only');
    for (const label of ['Accuracy', 'Crit', 'Damage']) expect(text).toContain(label + 'Missing');
  });

  it('marks the rotation tab before entering an empty guide', async () => {
    await renderAt('/?tab=gear&sect=blade', USER);
    const tab = [...container.querySelectorAll<HTMLElement>('[role="radio"]')]
      .find(el => el.textContent?.includes('Rotation'));
    expect(tab?.textContent).toContain('Missing');
    await act(async () => tab!.click());
    expect(container.textContent).toContain('No rotation');
  });

  it('keeps the set and recipe above a collapsed table of affix values', async () => {
    await renderAt('/?tab=gear&sect=blade&section=affix', USER);
    const details = container.querySelector<HTMLDetailsElement>('.sect-affix')!;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')?.textContent).toBe('Affix · 40');
    expect(details.parentElement?.textContent).toContain('Set · Frost');
    expect(details.parentElement?.textContent).toContain('Recipe');
    details.querySelector('summary')!.click();
    expect(details.open).toBe(true);
    expect([...details.querySelectorAll('tbody td')].map(cell => cell.textContent)).toEqual(['2', '3.9%', '—']);
  });

  it('shows the equipment guide hint before selecting a sect and hides it on detail', async () => {
    const text = await renderAt('/?tab=gear', USER);
    expect(text).toContain('ChooseSectFirst');
    expect(text.indexOf('ChooseSectFirst')).toBeLessThan(text.indexOf('Melee'));
    const row = [...container.querySelectorAll<HTMLElement>('*')].find(el => el.textContent === 'Blade guide');
    await act(async () => row!.click());
    expect(location.search).toBe('?tab=gear&sect=blade');
    expect(container.textContent).not.toContain('ChooseSectFirst');
    expect(container.textContent).toContain('EmptyBiS');
  });

  it('keeps guides focused on the dungeon index, including after a previous equipment visit', async () => {
    localStorage.setItem('yy_recent_sect.42', 'blade');
    const text = await renderAt('/?tab=tools', USER);
    expect(text).toContain('NavDexLabel');
    expect(text).not.toMatch(/Blade guide|Rate calculator|NavGearLabel/);
  });

  const mobileScroller = () => container.querySelector<HTMLElement>('.mobile-scroll')!;
  function scrollList(top: number) {
    mobileScroller().scrollTop = top;
    mobileScroller().dispatchEvent(new Event('scroll'));
  }
  const moveHistory = async (delta: number) => act(async () => {
    const changed = new Promise<void>(resolve => {
      window.addEventListener('popstate', () => resolve(), { once: true });
    });
    history.go(delta);
    await changed;
  });

  it('keeps each team offset when switching guilds from another section', async () => {
    setMobileViewport(true);
    await renderAt('/alpha', USER, [ALPHA, BETA]);
    scrollList(320);
    const reserved = container.querySelector<HTMLElement>('.glass-tabbar [data-tab-value="reserved"]');
    await act(async () => { reserved!.click(); });
    expect(location.search).toBe('?tab=reserved');
    await act(async () => { container.querySelector<HTMLElement>('.guild-switcher')!.click(); });
    const beta = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
      .find((item) => item.textContent?.includes('Beta Guild'));
    await act(async () => { beta!.click(); });
    expect(location.pathname).toBe('/beta');
    await vi.waitFor(() => expect(container.querySelector('#guild-team')).toBeTruthy());
    expect(mobileScroller().scrollTop).toBe(0);
    scrollList(640);
    await moveHistory(-1);
    expect(location.pathname).toBe('/alpha');
    await vi.waitFor(() => expect(mobileScroller().scrollTop).toBe(320));
    await moveHistory(1);
    await vi.waitFor(() => expect(mobileScroller().scrollTop).toBe(640));
  });

  it('restores the selected boss section after navigating back and forward', async () => {
    setMobileViewport(true);
    await renderAt('/?tab=dex', USER);
    const clickText = async (text: string) => {
      const node = [...container.querySelectorAll<HTMLElement>('*')].find(el => el.textContent === text);
      await act(async () => { node!.click(); });
    };
    scrollList(780);
    await clickText('Mountain');
    scrollList(490);
    await clickText('Tiger');
    await clickText('Talents');
    expect(location.search).toBe('?tab=dex&dungeon=12&boss=3&section=talent');
    await moveHistory(-1);
    expect(container.textContent).toContain('Dragon');
    expect(mobileScroller().scrollTop).toBe(490);
    await moveHistory(-1);
    expect(mobileScroller().scrollTop).toBe(780);
    await moveHistory(1);
    expect(mobileScroller().scrollTop).toBe(490);
    await moveHistory(1);
    expect(location.search).toBe('?tab=dex&dungeon=12&boss=3&section=talent');
    expect(container.textContent).not.toContain('Dragon');
  });

  it('returns to the original fixed squad row', async () => {
    setMobileViewport(true);
    await renderAt('/alpha?tab=reserved', USER);
    const row = container.querySelector('#guild-reserved li')!;
    expect(row.textContent).toContain('1/1 Weekday 20:00');
    expect(row.textContent).toContain('SeatsText');
    expect(row.textContent!.indexOf('NextRunOff')).toBeGreaterThan(row.textContent!.indexOf('SeatsText'));
    scrollList(450);
    const car = container.querySelector<HTMLButtonElement>('#guild-reserved li button');
    await act(async () => { car!.click(); });
    expect(location.pathname).toBe('/alpha/car/13');
    await moveHistory(-1);
    expect(location.search).toBe('?tab=reserved');
    await vi.waitFor(() => expect(mobileScroller().scrollTop).toBe(450));
  });

  it.each([
    ['guilds', 'Alpha Guild', '/alpha'],
    ['my-cars', 'MyCarTitle', '/alpha/car/12'],
  ])('restores the %s scroll offset on history return', async (tab, title, destination) => {
    setMobileViewport(true);
    await renderAt('/?tab=' + tab, USER, [ALPHA, BETA]);
    scrollList(480);
    const row = [...container.querySelectorAll<HTMLElement>('#personal-' + tab + ' *')]
      .find((child) => child.textContent === title);
    await act(async () => { row!.click(); });
    expect(location.pathname).toBe(destination);
    expect(mobileScroller().scrollTop).toBe(0);
    await moveHistory(-1);
    await vi.waitFor(() => expect(mobileScroller().scrollTop).toBe(480));
  });

  it('currentGuildSlug resolves guild routes and rejects platform routes', () => {
    expect(currentGuildSlug('/alpha', null)).toBe('alpha');
    expect(currentGuildSlug('/alpha/car/9', null)).toBe('alpha');
    expect(currentGuildSlug('/', null)).toBeNull();
    expect(currentGuildSlug('/create', null)).toBeNull();
    expect(currentGuildSlug('/recruit', null)).toBeNull();
    expect(currentGuildSlug('/terms', null)).toBeNull();
    expect(currentGuildSlug('/', 'hosted')).toBe('hosted');
    for (const path of ['/beta', '/beta/admin', '/beta/car/9', '/beta/car/9/report']) {
      expect(currentGuildSlug(path, 'alpha')).toBe('beta');
    }
    for (const path of ['/admin', '/car/9', '/car/9/report', '/privacy']) {
      expect(currentGuildSlug(path, 'alpha')).toBe('alpha');
    }
    expect(shellMode('/', null)).toBe('personal');
    expect(shellMode('/recruit', null)).toBe('personal');
    expect(shellMode('/alpha', null)).toBe('guild');
    expect(shellMode('/', 'hosted')).toBe('guild');
  });

  it('a stale viewer snapshot cannot regress the mirror past a confirmed save', async () => {
    // Confirmed earlier this session; the stubbed AppViewerQuery
    // still answers the pre-save myThemePref ('classic').
    confirmThemePref('glass');
    window.localStorage.setItem('yy_theme_pref', 'glass');
    await renderAt('/', USER);
    expect(window.localStorage.getItem('yy_theme_pref')).toBe('glass');
  });
  it('session expiring in page prompts re-login over the untouched page', async () => {
    // Signed in at load; the focus session check then reports the
    // session gone. The prompt overlays the guild page (which stays
    // mounted with its content), re-login opens in a new window,
    // and dismissing leaves the page exactly as it was.
    const text = await renderAt('/alpha', USER, undefined, null);
    expect(text).toContain('Alpha Guild');
    expect(text).not.toContain('SessionExpiredTitle');
    const realNow = Date.now;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + 61_000);
    try {
      await act(async () => {
        window.dispatchEvent(new Event('focus'));
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
    } finally {
      vi.mocked(Date.now).mockRestore();
    }
    expect(container.textContent).toContain('SessionExpiredTitle');
    expect(container.textContent).toContain('SessionExpiredBody');
    expect(container.textContent).toContain('Alpha Guild');
    const login = [...container.querySelectorAll('a[href^="/auth/discord/login"]')]
      .find((a) => a.getAttribute('target') === '_blank');
    expect(login?.getAttribute('href'))
      .toBe('/auth/discord/login?returnTo=%2Falpha');
    const stay = [...container.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('SessionExpiredStay'));
    expect(stay).toBeTruthy();
    await act(async () => { stay?.click(); });
    expect(container.textContent).not.toContain('SessionExpiredTitle');
    expect(container.textContent).toContain('Alpha Guild');
  });

});
