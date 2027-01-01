// @vitest-environment jsdom
// Guild/car Astryx surfaces with GraphQL stubbed at fetch: locked
// guild disposition, member home + section deep link, seat join, and
// the same-week duplicate confirm flow. Copy values are sentinels
// proving text comes from the payload, not the frontend.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CombatReportPage } from './CombatReport';
import { GuildPage } from './GuildPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const viewer = {
  user: { discordId: '42', name: 'Member Name', avatar: null },
  commonUnknownErrorText: 'UnknownError',
  reportUnavailableTitle: 'UnavailableTitle', reportLoadErrorTitle: 'FailedTitle', reportRetryLabel: 'RetryLabel',
  commonGuildSectionUnavailableText: 'SectionUnavailable',
  commonGuildAccessText: 'MemberNotice', pickerMyGuildsLabel: 'MyGuilds',
} as never;

function guildPayload() {
  return {
    viewer: {
      commonLoadingGuildText: 'LoadingGuild',
      commonCarAccessText: 'UnavailableCar', commonCarBackLabel: 'ReturnToGuild',
      guild: {
        slug: 'alpha',
        name: 'Alpha Guild',
        slogan: 'GuildSlogan',
        gameVersion: 'V9',
        avatarUrl: null,
        viewerNick: 'Nick',
        pageBackLabel: 'BackLabel',
        homeTabTeamLabel: 'TeamTab',
        homeTabDexLabel: 'DexTab',
        homeTabSectLabel: 'SectTab',
        homeTabAlliesLabel: null,
        homeTabInsightsLabel: null,
        homeAdminLabel: null,
        homeInsightsRaceTitle: 'InsightsTitle',
        raceSeasonBoard: { __typename: 'GuildInsightsLocked', premiumTitle: 'LockedTitle' },
        gearSelfStatus: null,
        detailNotFoundText: 'NotFoundText',
        detailBackToListLabel: 'BackToListLabel',
      },
    },
  };
}

function groupingsPayload(cars: unknown[] = []) {
  return {
    viewer: {
      commonUnknownErrorText: 'UnknownError',
      guild: {
        __typename: 'Guild',
        groupings: {
          tabAllLabel: 'AllTab',
          tabActivityLabel: 'ActivityTab',
          tabTalentLabel: 'TalentTab',
          tabRaceLabel: 'RaceTab',
          tabTowerLabel: 'TowerTab',
          tabExploreLabel: 'ExploreTab',
          typeShortActivity: 'ActShort',
          typeShortTalent: 'TalShort',
          typeShortRace: 'RaceShort',
          typeShortTower: 'TowerShort',
          typeShortCoopExplore: 'ExploreShort',
          typeShortGather: 'GatherShort',
          prevWeekLabel: 'PrevWeek',
          nextWeekLabel: 'NextWeek',
          dayGroupHeaderTemplate: '{month}/{day} {weekday}',
          weekdayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          undatedGroupLabel: 'UndatedLabel',
          emptyInteractiveText: 'NoCarsText',
          statusClosedLabel: 'ClosedLabel',
          peopleTemplate: '{occupied}/{max} people',
          leaderLabel: 'LeaderLabel',
          joinLabel: 'JoinLabel',
          seatedLabel: 'SeatedLabel',
          leaveLabel: 'LeaveLabel',
          leaveConfirmTitle: 'LeaveConfirmTitle',
          leaveConfirmMessageTemplate: 'LeaveMsg {nickname}',
          leaveToastLeft: 'LeftToast',
          leaveToastFailedTemplate: 'LeaveFailed {error}',
          seatsLeftTemplate: 'Left{n}',
          groupCountTemplate: 'Count{n}',
          fullLabel: 'FullLabel',
          confirmOkLabel: 'OkLabel',
          confirmCancelLabel: 'CancelLabel',
          seatModalTitleTemplate: 'Seat {n}',
          seatModalSubtitle: 'JoinSubtitle',
          seatNameLabel: 'NameLabel',
          seatNamePlaceholder: 'NamePlaceholder',
          seatSelfTabLabel: 'SelfTab',
          seatProxyTabLabel: 'ProxyTab',
          seatSelfNameHint: 'SelfNameHint',
          seatProxySearchPlaceholder: 'ProxySearch',
          seatProxyPickRequired: 'ProxyPickRequired',
          seatProxyEmptyText: 'ProxyEmpty',
          seatProxyRecentLabel: 'ProxyRecent',
          seatProxyAllLabel: 'ProxyAll',
          seatProxyNoResultsText: 'ProxyNoResults',
          seatSectLabel: 'SectLabel',
          seatCancelLabel: 'SeatCancelLabel',
          seatConfirmJoinLabel: 'ConfirmJoinLabel',
          seatJoiningLabel: 'JoiningLabel',
          seatToastSect: 'PickSectToast',
          seatToastJoined: 'JoinedToast',
          seatToastJoinFailedTemplate: 'JoinFailed {error}',
          seatWeekDuplicateTitle: 'WeekDupTitle',
          createAudience: 'AudienceLabel',
          newCarLabel: 'NewCarLabel', formCreateTitle: 'CreateTitle', formCancelLabel: 'CancelCreate',
          sealText: 'S',
          crossCarAdvice: null,
          groupingTemplates: [],
          groupings: cars,
        },
      },
    },
  };
}

function detailPayload() {
  return {
    viewer: { user: { discordId: '42' }, commonUnknownErrorText: 'UnknownError' },
    groupingDetailPage: {
      detailNotFoundText: 'NotFoundText',
      detailBackToListLabel: 'BackToListLabel',
      detailShareLabel: 'ShareLabel',
      shareUrl: 'https://example.test/s/abc',
      shareImageUrl: null,
      detailLinkCopied: 'LinkCopied',
      detailCopyFailedManual: 'CopyManual',
      detailStatusOpenLabel: 'OpenLabel',
      detailStatusCompletedLabel: 'CompletedLabel',
      detailPeopleTemplate: '{occupied}/{max}',
      detailOpenHint: 'OpenHint',
      detailCompletedHint: 'CompletedHint',
      confirmOkLabel: 'OkLabel',
      confirmCancelLabel: 'CancelLabel',
      typeShortActivity: 'ActShort',
      seatEmptyJoinLabel: 'JoinSeatLabel',
      seatEmptyInviteTemplate: 'InviteLeft{n}',
      seatEmptyLabel: 'EmptySeatLabel',
      seatModalTitleTemplate: 'Seat {n}',
      seatModalSubtitle: 'JoinSubtitle',
      seatNameLabel: 'NameLabel',
      seatNamePlaceholder: 'NamePlaceholder',
      seatSelfTabLabel: 'SelfTab',
      seatProxyTabLabel: 'ProxyTab',
      seatSelfNameHint: 'SelfNameHint',
      seatProxySearchPlaceholder: 'ProxySearch',
      seatProxyPickRequired: 'ProxyPickRequired',
      seatProxyEmptyText: 'ProxyEmpty',
      seatProxyRecentLabel: 'ProxyRecent',
      seatProxyAllLabel: 'ProxyAll',
      seatProxyNoResultsText: 'ProxyNoResults',
      seatSectLabel: 'SectLabel',
      seatCancelLabel: 'SeatCancelLabel',
      seatConfirmJoinLabel: 'ConfirmJoinLabel',
      seatJoiningLabel: 'JoiningLabel',
      seatToastSect: 'PickSectToast',
      seatToastJoined: 'JoinedToast',
      seatToastJoinFailedTemplate: 'JoinFailed {error}',
      seatToastLeft: 'LeftToast',
      seatToastLeaveFailedTemplate: 'LeaveFailed {error}',
      seatLeaveConfirmTitle: 'LeaveTitle',
      seatLeaveConfirmMessageTemplate: 'Leave {nickname}?',
      seatWeekDuplicateTitle: 'WeekDupTitle',
      templateSave: null,
      cloneAction: null,
      recurrence: null,
      autoSignup: {
        enabled: false, label: 'AutoSignupLabel', hint: 'AutoSignupHint',
        toastEnabled: 'AutoSignupOnToast', toastDisabled: 'AutoSignupOffToast',
        toastFailedTemplate: 'AutoSignupFailed {error}',
      },
      nudgeCopy: null,
      merge: null,
      manageActions: null,
      allySharing: null,
      schedulingAdvice: null,
      recap: null,
      combatReport: null,
      rosterAnswers: [],
      rosterAnswersTitle: 'AnswersTitle',
      grouping: {
        id: '9',
        title: 'CarTitle',
        type: 'ACTIVITY',
        creatorDiscordId: '7',
        startsAt: String(Math.floor(Date.now() / 1000) + 3600),
        startTimeText: 'DetailStartTimeSentinel',
        dungeon: null,
        occupiedCount: 1,
        maxSlots: 2,
        status: 'open',
        seats: [{
          index: 0, nickname: 'Leader', weapon: 'SectAlpha', role: null,
          uid: 'u1', occupied: true, mine: false,
        }],
        customFields: [],
      },
    },
  };
}

interface Call { query: string; variables: Record<string, unknown> }

function installFetch(opts: { guild: unknown; joinResults: unknown[]; allies?: unknown; cars?: unknown[]; detail?: unknown; reports?: unknown[]; disband?: Promise<void> }) {
  const calls: Call[] = [];
  let joinIndex = 0;
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const parsed = JSON.parse(init.body) as Call | Call[];
    const items = Array.isArray(parsed) ? parsed : [parsed];
    if (items.some(item => item.query.includes('GroupingDetailDeleteMutation'))) await opts.disband;
    const results = items.map((item) => {
      calls.push(item);
      const q = item.query;
      if (q.includes('query GuildAlliesQuery')) return { data: { viewer: { guildAllies: opts.allies ?? null } } };
      if (q.includes('query GuildRouteQuery')) return opts.guild instanceof Error
        ? { errors: [{ message: opts.guild.message }] } : { data: opts.guild };
      if (q.includes('query CombatReportPageQuery')) return opts.reports?.shift();
      if (q.includes('query ViewerGuildGroupingsQuery')) return { data: groupingsPayload(opts.cars) };
      if (q.includes('query GroupingDetailQuery')) {
        if (opts.detail instanceof Error) return { errors: [{ message: opts.detail.message }] };
        const detail = (opts.detail ?? detailPayload()) as ReturnType<typeof detailPayload>;
        return { data: { viewer: { ...detail.viewer, guild: { grouping: detail.groupingDetailPage } } } };
      }
      if (q.includes('query SeatGridRosterQuery')) {
        return {
          data: {
            viewer: {
              guild: {
                memberRoster: [
                  { discordId: '7', displayName: 'Leader', globalName: null, avatarUrl: null, lastWeapon: 'SectAlpha', signupCount: 3 },
                  { discordId: '8', displayName: 'Newbie', globalName: 'newb', avatarUrl: null, lastWeapon: null, signupCount: 0 },
                ],
              },
            },
          },
        };
      }
      if (q.includes('query SeatGridSectOptionsQuery')) {
        return { data: { dexPage: { sectOptions: [{ slug: 'alpha', name: 'SectAlpha' }] } } };
      }
      if (q.includes('query BossDexQuery')) {
        return { data: { dexPage: { dexEmptyText: 'DexEmptyText', categories: [] } } };
      }
      if (q.includes('mutation GuildCombatReportSectionDeleteMutation')) {
        return { data: { deleteCombatEncounter: { ok: true } } };
      }
      if (q.includes('mutation GroupingDetailDeleteMutation')) return { data: { disbandGrouping: { ok: true } } };
      if (q.includes('mutation GroupingDetailAutoSignupMutation')) {
        return { data: { setGroupingAutoSignup: { ok: true, error: null, grouping: { id: '9' } } } };
      }
      if (q.includes('mutation SeatGridJoinMutation')) {
        const payload = opts.joinResults[Math.min(joinIndex, opts.joinResults.length - 1)];
        joinIndex += 1;
        return { data: { joinGrouping: payload } };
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
  return calls;
}

let container: HTMLDivElement;
let root: Root;

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

function GuildAddress() {
  return <output>{useLocation().search}</output>;
}

function HistoryButtons() {
  const navigate = useNavigate();
  return <>
    <button onClick={() => navigate(-1)}>BrowserBack</button>
    <button onClick={() => navigate(1)}>BrowserForward</button>
  </>;
}

async function renderGuild(path: string, carId?: string, fromHome = false) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={fromHome
        ? ['/', { pathname: path, state: { personalLink: true } }]
        : [path]}>
        <HistoryButtons />
        <GuildAddress />
        <Routes>
          <Route path="/alpha/car/9/report" element={<CombatReportPage viewer={viewer} slug="alpha" carId="9" />} />
          <Route path="/" element={<div>HomeMarker</div>} />
          <Route
            path="/alpha"
            element={<GuildPage viewer={viewer} slug="alpha" />}
          />
          <Route
            path="/alpha/car/:carId"
            element={<GuildPage viewer={viewer} slug="alpha" carId={carId} />}
          />
        </Routes>
      </MemoryRouter>,
    );
  });
  await settle();
  return container;
}

function buttonByText(text: string): HTMLButtonElement {
  const buttons = [...container.querySelectorAll('button')];
  const found = buttons.find((b) => (b.textContent ?? '').includes(text));
  if (!found) {
    throw new Error(`button "${text}" not found; buttons: ${buttons.map((b) => b.textContent).join(' | ')}`);
  }
  return found as HTMLButtonElement;
}

async function click(el: HTMLElement) {
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await settle();
}

async function joinSeatOne() {
  const row = [...container.querySelectorAll('li')]
    .find((el) => (el.textContent ?? '').includes('InviteLeft1'));
  expect(row).toBeDefined();
  await click(row as HTMLElement);
  expect(container.textContent).toContain('Seat 2');
  // Sect picker: chip buttons, pick the backend option.
  await click(buttonByText('SectAlpha'));
  await click(buttonByText('ConfirmJoinLabel'));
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
  vi.stubGlobal('WebSocket', class {
    static OPEN = 1;
    readyState = 1;
    addEventListener() {}
    send() {}
    close() {}
  });
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('Astryx guild/car surfaces', () => {
  it.each([true, false])('uses one unavailable car state with guild access=%s', async (allowed) => {
    const { viewer } = guildPayload();
    const guild = { viewer: { ...viewer, guild: allowed ? viewer.guild : null } };
    installFetch({ guild, joinResults: [], detail: { groupingDetailPage: null } });
    await renderGuild('/alpha/car/9', '9', true);
    expect(container.textContent).toContain('UnavailableCar');
    expect(container.textContent).not.toContain('MemberNotice');
    await click(buttonByText('ReturnToGuild'));
    expect(container.textContent).toContain(allowed ? 'NoCarsText' : 'MemberNotice');
  });

  it('keeps a failed detail request distinct from a missing car', async () => {
    installFetch({ guild: guildPayload(), joinResults: [], detail: new Error('offline') });
    await renderGuild('/alpha/car/9', '9');
    expect(container.textContent).not.toContain('UnavailableCar');
    expect(container.textContent).toContain('UnknownError');
  });

  it('locked guild explains membership and waits for a return action', async () => {
    installFetch({
      guild: { viewer: { commonLoadingGuildText: 'LoadingGuild', guild: null } },
      joinResults: [],
    });
    await renderGuild('/alpha');
    expect(container.textContent).toContain('MemberNotice');
    expect(container.textContent).not.toContain('TeamTab');
    await click(buttonByText('MyGuilds'));
    expect(container.textContent).toContain('HomeMarker');
  });

  it('member guild home heads with the section, not the guild name', async () => {
    installFetch({ guild: guildPayload(), joinResults: [] });
    await renderGuild('/alpha');
    const text = container.textContent ?? '';
    // Header dedupe (shell audit 2026-12-27): the switcher names
    // the guild; the page header names the active section and
    // section nav lives in the shell, not in-page tabs.
    expect(container.querySelector('h1')?.textContent).toBe('TeamTab');
    expect(text).not.toContain('Alpha Guild');
    expect(text).not.toContain('DexTab');
    expect(text).toContain('NoCarsText');
    expect(text).toContain('NewCarLabel');
    // Locked insights board composes no tab.
    expect(text).not.toContain('InsightsTitle');
  });

  it.each(['allies', 'insights', 'unknown'])('corrects an unavailable %s tab without opening private sections', async (tab) => {
    const guild = guildPayload();
    Object.assign(guild.viewer.guild, { homeTabInsightsLabel: 'StaleLabel' });
    const calls = installFetch({ guild, joinResults: [] });
    await renderGuild('/alpha?tab=' + tab + '&source=link');
    await settle();
    expect(container.querySelector('output')?.textContent).toBe('?source=link');
    expect(container.querySelector('h1')?.textContent).toBe('TeamTab');
    expect(container.textContent).toContain('SectionUnavailable');
    expect(calls.some(({ query }) => query.includes('GuildAlliesQuery'))).toBe(false);
  });

  it('handles a missing allies response after a stale label', async () => {
    const guild = guildPayload();
    Object.assign(guild.viewer.guild, { homeTabAlliesLabel: 'AlliesTab' });
    installFetch({ guild, joinResults: [] });
    await renderGuild('/alpha?tab=allies');
    await settle();
    await settle();
    expect(container.querySelector('output')?.textContent).toBe('');
    expect(container.textContent).toContain('SectionUnavailable');
  });

  it('keeps the open race board on its own URL', async () => {
    const guild = guildPayload();
    Object.assign(guild.viewer.guild, { homeTabInsightsLabel: 'InsightsTab',
      raceSeasonBoard: { __typename: 'RaceSeasonBoard', seasons: [
        { season: 'S1', seasonLabel: 'SeasonOne', entries: [{ teamName: 'Winner', runCount: 2, winCount: 1 }] },
      ] } });
    installFetch({ guild, joinResults: [] });
    await renderGuild('/alpha?tab=insights');
    expect(container.querySelector('output')?.textContent).toBe('?tab=insights');
    expect(container.querySelector('h1')?.textContent).toBe('InsightsTab');
    expect(container.textContent).toContain('Winner');
    expect(container.textContent).not.toContain('SectionUnavailable');
  });

  it('retains the exit when the guild query fails before the car loads', async () => {
    installFetch({ guild: new Error('offline'), joinResults: [] });
    await renderGuild('/alpha/car/9', '9', true);
    expect(container.textContent).toContain('UnknownError');
    await click(container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]')!);
    expect(container.textContent).toContain('HomeMarker');
  });

  it('retries report errors and renders an empty report without a lock', async () => {
    installFetch({ guild: guildPayload(), joinResults: [], reports: [
      { errors: [{ message: 'failure' }] },
      { data: { combatReportPage: { __typename: 'GroupingCombatReportEmpty', title: 'NoUploads', body: 'HelpText' } } },
    ] });
    await renderGuild('/alpha/car/9/report');
    expect(container.textContent).toContain('FailedTitle');
    await click(buttonByText('RetryLabel'));
    expect(container.textContent).toContain('NoUploads');
    expect(container.textContent).toContain('HelpText');
  });

  it('keeps an exit for an absent report without offering a futile retry', async () => {
    installFetch({ guild: guildPayload(), joinResults: [], reports: [{ data: { combatReportPage: null } }] });
    await renderGuild('/alpha/car/9/report', '9');
    expect(container.textContent).toContain('UnavailableTitle');
    expect(container.textContent).not.toContain('RetryLabel');
    await click(container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]')!);
    expect(container.textContent).toContain('CarTitle');
  });

  it.each([true, false])('returns from car detail with a personal origin=%s', async (fromHome) => {
    installFetch({ guild: guildPayload(), joinResults: [] });
    await renderGuild('/alpha/car/9', '9', fromHome);
    expect(container.textContent).not.toContain('BackToListLabel');
    const back = container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]');
    expect(back).toBeTruthy();
    await click(back!);
    expect(container.textContent).toContain(fromHome ? 'HomeMarker' : 'NoCarsText');
  });

  it.each(['LeaveTitle', 'Disband', 'Finish', 'Clone'])(
    'restores the %s dialog over the car without executing it', async entry => {
      const detail = detailPayload();
      Object.assign(detail.groupingDetailPage.grouping, { leaveAction: { uid: 'self', nickname: 'Nick' } });
      Object.assign(detail.groupingDetailPage, {
        detailMoreActionsLabel: 'ManageCar',
        cloneAction: { buttonLabel: 'Clone', dialogTitle: 'CloneTitle', defaultStartsAt: '1800000000' },
        manageActions: { editLabel: 'Edit', completeLabel: 'Finish', disbandLabel: 'Disband',
          completeConfirmTitle: 'Complete?', disbandConfirmTitle: 'Disband?' },
      });
      const calls = installFetch({ guild: guildPayload(), joinResults: [], detail });
      await renderGuild('/alpha/car/9', '9', true);
      expect(buttonByText('Edit').closest('.astryx-card')).toBe(container.querySelector('.seat-row')?.closest('.astryx-card'));
      expect(buttonByText('Disband').closest('.astryx-card')).not.toBe(buttonByText('Edit').closest('.astryx-card'));
      if (entry === 'LeaveTitle' || entry === 'Disband') await click(buttonByText(entry));
      else {
        await click(container.querySelector<HTMLElement>('[aria-label="ManageCar"]')!);
        await click([...document.querySelectorAll<HTMLElement>('[role=menuitem],button')]
          .find(el => el.textContent === entry)!);
      }
      expect(container.querySelector('.dialog-shell')).toBeTruthy();
      await click(buttonByText('BrowserBack'));
      expect(container.querySelector('.dialog-shell')).toBeNull();
      expect(container.textContent).toContain('CarTitle');
      await click(buttonByText('BrowserForward'));
      expect(container.querySelector('.dialog-shell')).toBeTruthy();
      await click(buttonByText('CancelLabel'));
      expect(container.querySelector('.dialog-shell')).toBeNull();
      expect(calls.filter(c => c.query.includes('mutation '))).toHaveLength(0);
      await click(buttonByText('BrowserBack'));
      expect(container.textContent).toContain('HomeMarker');
    },
  );

  it('keeps Generate confirmation in history without replaying writes', async () => {
    const detail = detailPayload();
    Object.assign(detail.groupingDetailPage, {
      recap: { __typename: 'GroupingRecapEmpty', title: 'Recap', actions: {
        generateLabel: 'Generate', confirmTitle: 'Generate now?', confirmMessageTemplate: 'Generate {title}?',
      } },
    });
    const calls = installFetch({ guild: guildPayload(), joinResults: [], detail });
    await renderGuild('/alpha/car/9', '9', true);
    await click(buttonByText('Generate'));
    expect(container.querySelector('.dialog-shell')).toBeTruthy();
    await click(buttonByText('BrowserBack'));
    expect(container.textContent).toContain('CarTitle');
    expect(container.querySelector('.dialog-shell')).toBeNull();
    await click(buttonByText('BrowserForward'));
    await click(buttonByText('CancelLabel'));
    expect(container.querySelector('.dialog-shell')).toBeNull();
    await click(buttonByText('BrowserForward'));
    expect(container.querySelector('.dialog-shell')).toBeTruthy();
    expect(calls.some(c => c.query.includes('mutation '))).toBe(false);
  });

  it('keeps encounter deletion confirmation in history without replaying writes', async () => {
    const detail = detailPayload();
    Object.assign(detail.groupingDetailPage, {
      combatReport: { __typename: 'GroupingCombatReportReady', title: 'Encounters', encounters: [{
        id: 'enc9', bossName: 'Boss', deleteAction: {
          deleteLabel: 'Delete encounter', confirmTitle: 'Delete now?', confirmMessageTemplate: 'Delete {boss}?',
        },
      }] },
    });
    const calls = installFetch({ guild: guildPayload(), joinResults: [], detail });
    await renderGuild('/alpha/car/9', '9', true);
    await click(buttonByText('Delete encounter'));
    expect(container.querySelector('.dialog-shell')).toBeTruthy();
    await click(buttonByText('BrowserBack'));
    expect(container.textContent).toContain('CarTitle');
    expect(container.querySelector('.dialog-shell')).toBeNull();
    await click(buttonByText('BrowserForward'));
    await click(buttonByText('CancelLabel'));
    expect(container.querySelector('.dialog-shell')).toBeNull();
    await click(buttonByText('BrowserForward'));
    expect(container.querySelector('.dialog-shell')).toBeTruthy();
    expect(calls.some(c => c.query.includes('mutation '))).toBe(false);
    await click(buttonByText('OkLabel'));
    expect(calls.filter(c => c.query.includes('mutation ')).map(c => c.variables)).toEqual([{ id: 'enc9' }]);
    expect(container.querySelector('.dialog-shell')).toBeNull();
    expect(container.textContent).toContain('CarTitle');
  });

  it.each(['submitted', 'dismissed', 'revisited'])('returns only from the original disband dialog (%s)', async scenario => {
    let finish!: () => void;
    const disband = new Promise<void>(resolve => { finish = resolve; });
    const detail = detailPayload();
    Object.assign(detail.groupingDetailPage, {
      detailMoreActionsLabel: 'ManageCar',
      manageActions: { editLabel: 'Edit', completeLabel: 'Finish', disbandLabel: 'Disband',
        disbandConfirmTitle: 'Confirm', disbandConfirmMessageTemplate: 'Disband {title}?' },
    });
    const calls = installFetch({ guild: guildPayload(), joinResults: [], detail, disband,
      cars: [{ id: '9', title: 'GuildRide', type: 'ACTIVITY', status: 'open', seatedMembers: [] }] });
    await renderGuild('/alpha', '9', true);
    await click(container.querySelector<HTMLElement>('.car-card-main')!);
    await click(buttonByText('Disband'));
    await click(buttonByText('OkLabel'));
    if (scenario !== 'submitted') {
      await click(buttonByText('BrowserBack'));
      expect(container.textContent).toContain('CarTitle');
      await click(buttonByText(scenario === 'dismissed' ? 'BrowserBack' : 'BrowserForward'));
    }
    await act(async () => { finish(); });
    await settle();
    expect(calls.filter(c => c.query.includes('GroupingDetailDeleteMutation'))).toHaveLength(1);
    if (scenario === 'revisited') expect(container.querySelector('.dialog-shell')).toBeTruthy();
    else expect(container.textContent).toContain('GuildRide');
  });

  it('restores the week and activity after returning from a car', async () => {
    installFetch({
      guild: guildPayload(), joinResults: [],
      cars: [{ id: '9', title: 'Explore', type: 'EXPLORE', status: 'open', seatedMembers: [] }],
    });
    await renderGuild('/alpha', '9');
    const toolbar = () => container.querySelector('.car-toolbar')!;
    const next = () => toolbar().querySelector<HTMLElement>('[aria-label="NextWeek"]')!;
    const week = () => next().previousElementSibling?.textContent;
    const initial = week();
    await click(next());
    const selected = week();
    expect(selected).toBeTruthy();
    expect(selected).not.toBe(initial);
    await click(buttonByText('ExploreTab'));
    expect(week()).toBe(selected);
    await click(container.querySelector<HTMLElement>('.car-card-main')!);
    await click(container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]')!);
    expect(week()).toBe(selected);
    expect(toolbar().querySelector('[aria-checked="true"]')?.textContent).toBe('ExploreTab');
  });

  it.each(['NewCarLabel', 'ProxyTab'])('restores %s as a fresh dialog without submitting', async entry => {
    const calls = installFetch({
      guild: guildPayload(), joinResults: [],
      cars: [{ id: '9', title: 'GuildRide', type: 'ACTIVITY', status: 'open',
        proxyAction: { seatIndex: 1 }, seatedMembers: [], maxSlots: 2, occupiedCount: 0 }],
    });
    await renderGuild('/alpha');
    await click(buttonByText(entry));
    const proxy = entry === 'ProxyTab';
    const marker = proxy ? 'ProxyRecent' : 'CreateTitle';
    expect(container.textContent).toContain(marker);
    if (proxy) await click(container.querySelector<HTMLElement>('.picker-scroll li')!);
    else expect(container.querySelector('.dialog-scroll')?.textContent).toContain('AudienceLabel');
    await click(buttonByText('BrowserBack'));
    expect(container.querySelector('.dialog-shell')).toBeNull();
    expect(container.textContent).toContain('GuildRide');
    await click(buttonByText('BrowserForward'));
    expect(container.textContent).toContain(marker);
    if (proxy) expect(buttonByText('ConfirmJoinLabel').getAttribute('aria-disabled')).toBe('true');
    await click(buttonByText(proxy ? 'SeatCancelLabel' : 'CancelCreate'));
    expect(container.querySelector('.dialog-shell')).toBeNull();
    expect(calls.filter(c => c.query.includes('mutation '))).toHaveLength(0);
  });

  it('activity card leads with local clock block, stack and join button', async () => {
    const startsAt = String(Math.floor(Date.now() / 1000) + 3600);
    installFetch({
      guild: guildPayload(),
      joinResults: [],
      cars: [
        {
          id: '11', title: 'RowCarTitle', type: 'ACTIVITY', status: 'open',
          startsAt, startClockText: '16:30', startWeekdayText: 'WeekdaySentinel',
          startDateText: 'DateSentinel', creatorName: 'CreatorName',
          seatedMembers: [{ nickname: 'Alpha' }, { nickname: 'Beta' }],
          viewerSeated: false,
          joinAction: { seatIndex: 3, autoSignup: null },
          customFields: [],
          occupiedCount: 3, maxSlots: 10, dungeon: { name: 'DungeonName' },
        },
        {
          id: '12', title: 'ClosedCarTitle', type: 'RACE', status: 'closed',
          startsAt, startClockText: '19:30', startWeekdayText: 'WeekdaySentinel',
          startDateText: 'DateSentinel', creatorName: null,
          seatedMembers: [], viewerSeated: false, joinAction: null,
          customFields: [],
          occupiedCount: 6, maxSlots: 10, dungeon: null,
        },
        {
          id: '13', title: 'SeatedCarTitle', type: 'TOWER', status: 'open',
          startsAt, startClockText: '20:30', startWeekdayText: 'WeekdaySentinel',
          startDateText: 'DateSentinel', creatorName: null,
          seatedMembers: [{ nickname: 'Nick' }], viewerSeated: true,
          joinAction: null, leaveAction: { uid: 'u-nick', nickname: 'Nick' }, customFields: [],
          occupiedCount: 10, maxSlots: 10, dungeon: null,
        },
      ],
    });
    await renderGuild('/alpha');
    const text = container.textContent ?? '';
    expect(text).toContain('RowCarTitle');
    // Local clock block: weekday + big clock + date, no zone label.
    expect(text).toContain('WeekdaySentinel');
    expect(text).toContain('16:30');
    expect(text).not.toContain('DateSentinel'); // date lives in group header only
    expect(text).not.toContain('美东');
    expect(text).not.toContain('美西');
    // Meta: dungeon + leader label/name; type chip inline.
    expect(text).toContain('DungeonName');
    expect(text).toContain('LeaderLabel CreatorName');
    expect(text).toContain('ActShort');
    // Avatar stack with overflow, seat count and seats-left.
    expect(container.querySelectorAll('.car-avatar')).toHaveLength(3);
    expect(text).toContain('+1');
    expect(text).toContain('3/10');
    expect(text).toContain('Left7');
    const first = container.querySelector('.car-card-main')!.textContent!;
    expect(first.indexOf('RowCarTitle')).toBeLessThan(first.indexOf('Left7'));
    expect(first.indexOf('Left7')).toBeLessThan(first.indexOf('DungeonName'));
    // Day group count from the backend template.
    expect(text).toContain('Count3');
    // Inline sign-up only where joinAction composed; seated viewer
    // gets a cancel-signup button, not a seated pill; closed car
    // gets a muted label, no button.
    expect(text.split('JoinLabel')).toHaveLength(2);
    expect(text).toContain('LeaveLabel');
    expect(text).not.toContain('SeatedLabel');
    expect(text).not.toContain('OpenLabel');
    expect(text.split('ClosedLabel')).toHaveLength(2);
    expect(container.querySelector('.car-card-closed')).not.toBeNull();
    // No viewer/back row (sidebar brand is the hub link).
    expect(text).not.toContain('BackLabel');
  });

  it('inline sign-up opens the shared join dialog and joins that seat', async () => {
    const startsAt = String(Math.floor(Date.now() / 1000) + 3600);
    const calls = installFetch({
      guild: guildPayload(),
      joinResults: [{ ok: true, error: null, errorCode: null, seats: [] }],
      cars: [
        {
          id: '11', title: 'RowCarTitle', type: 'ACTIVITY', status: 'open',
          startsAt, startClockText: '16:30', startWeekdayText: 'WeekdaySentinel',
          startDateText: 'DateSentinel', creatorName: null,
          seatedMembers: [], viewerSeated: false,
          joinAction: {
            seatIndex: 3,
            autoSignup: {
              enabled: false, label: 'AutoSignupLabel', hint: 'AutoSignupHint',
              toastEnabled: 'AutoSignupOnToast', toastDisabled: 'AutoSignupOffToast',
              toastFailedTemplate: 'AutoSignupFailed {error}',
            },
          },
          customFields: [],
          occupiedCount: 3, maxSlots: 10, dungeon: null,
        },
      ],
    });
    await renderGuild('/alpha');
    await click(buttonByText('JoinLabel'));
    // Same dialog as detail: seat title, self name, auto-signup toggle.
    expect(container.textContent).toContain('Seat 4');
    expect(container.textContent).toContain('AutoSignupLabel');
    await click(buttonByText('SectAlpha'));
    await click(buttonByText('ConfirmJoinLabel'));
    const joinCalls = calls.filter((c) => c.query.includes('SeatGridJoinMutation'));
    expect(joinCalls).toHaveLength(1);
    expect(joinCalls[0].variables).toEqual({
      input: {
        groupingId: '11', nickname: 'Nick', weapon: 'SectAlpha', seatIndex: 3,
        answers: [], autoSignupNext: false,
      },
    });
    expect(container.textContent).toContain('JoinedToast');
  });

  it('one-click sign-up uses default sect without opening the dialog', async () => {
    const startsAt = String(Math.floor(Date.now() / 1000) + 3600);
    const calls = installFetch({
      guild: guildPayload(),
      joinResults: [{ ok: true, error: null, errorCode: null, seats: [] }],
      cars: [
        {
          id: '11', title: 'RowCarTitle', type: 'ACTIVITY', status: 'open',
          startsAt, startClockText: '16:30', startWeekdayText: 'WeekdaySentinel',
          startDateText: 'DateSentinel', creatorName: null,
          seatedMembers: [], viewerSeated: false,
          joinAction: { seatIndex: 3, defaultWeapon: 'SectAlpha', autoSignup: null },
          customFields: [],
          occupiedCount: 3, maxSlots: 10, dungeon: null,
        },
      ],
    });
    await renderGuild('/alpha');
    await click(buttonByText('JoinLabel'));
    // No dialog: direct seat with the default sect.
    expect(container.textContent).not.toContain('Seat 4');
    const joinCalls = calls.filter((c) => c.query.includes('SeatGridJoinMutation'));
    expect(joinCalls).toHaveLength(1);
    expect(joinCalls[0].variables).toEqual({
      input: {
        groupingId: '11', nickname: 'Nick', weapon: 'SectAlpha', seatIndex: 3,
        answers: [],
      },
    });
    expect(container.textContent).toContain('JoinedToast');
  });

  it('stale guild ?tab=dex falls back to team (guides are personal)', async () => {
    installFetch({ guild: guildPayload(), joinResults: [] });
    await renderGuild('/alpha?tab=dex');
    expect(container.textContent).not.toContain('DexEmptyText');
    expect(container.textContent).toContain('NoCarsText');
  });

  it('join flow sends the seat input and refetches the detail', async () => {
    const calls = installFetch({
      guild: guildPayload(),
      joinResults: [{ ok: true, error: null, errorCode: null, seats: [] }],
    });
    await renderGuild('/alpha/car/9', '9');
    expect(container.textContent).toContain('CarTitle');
    // Occupied seat shows its member; no ready state anywhere.
    expect(container.textContent).toContain('DetailStartTimeSentinel');
    expect(container.textContent).toContain('Leader');
    // Weekly-series car: the auto-signup toggle renders on detail.
    expect(container.textContent).toContain('AutoSignupLabel');
    // Empty seats collapse into one invite row with the count.
    expect((container.textContent ?? '').split('InviteLeft1')).toHaveLength(2);
    expect(container.textContent).not.toContain('JoinSeatLabel');
    // People count renders once visibly (roster section), not in
    // the header too; the second DOM copy is the progress bar's
    // visually-hidden accessible label.
    expect((container.textContent ?? '').split('1/2')).toHaveLength(3);
    // State-aware hint from the payload sits beside the status.
    expect(container.textContent).toContain('OpenHint');
    // The occupied seat carries no actions in the fixture, so no
    // seat menu affordance renders for it.
    expect(container.querySelector('.seat-menu')).toBeNull();
    const detailCallsBefore = calls.filter((c) => c.query.includes('GroupingDetailQuery')).length;
    await joinSeatOne();
    const joinCalls = calls.filter((c) => c.query.includes('SeatGridJoinMutation'));
    expect(joinCalls).toHaveLength(1);
    expect(joinCalls[0].variables).toEqual({
      input: {
        groupingId: '9', nickname: 'Nick', weapon: 'SectAlpha', seatIndex: 1, answers: [],
        autoSignupNext: false,
      },
    });
    expect(container.textContent).toContain('JoinedToast');
    const detailCallsAfter = calls.filter((c) => c.query.includes('GroupingDetailQuery')).length;
    expect(detailCallsAfter).toBeGreaterThan(detailCallsBefore);
  });


  it('proxy picker groups frequent members and prefills their sect', async () => {
    const calls = installFetch({
      guild: guildPayload(),
      joinResults: [{ ok: true, error: null, errorCode: null, seats: [] }],
    });
    await renderGuild('/alpha/car/9', '9');
    const row = [...container.querySelectorAll('li')]
      .find((el) => (el.textContent ?? '').includes('InviteLeft1'));
    await click(row as HTMLElement);
    await click(buttonByText('ProxyTab'));
    // Frequent section first (Leader has signup history), then all.
    const text = container.textContent ?? '';
    expect(text).toContain('ProxyRecent');
    expect(text).toContain('ProxyAll');
    expect(text.indexOf('ProxyRecent')).toBeLessThan(text.indexOf('Newbie'));
    expect(container.querySelector('.picker-scroll')).not.toBeNull();
    expect(container.querySelector('.dialog-scroll')).not.toBeNull();
    // Pick Leader: sect prefills from lastWeapon, confirm seats them.
    const leaderRow = [...container.querySelectorAll('.picker-scroll li')]
      .find((el) => (el.textContent ?? '').includes('Leader'));
    const form = container.querySelector('.dialog-shell')!;
    expect(form.textContent).toContain('CarTitle · DetailStartTimeSentinel');
    expect(form.textContent).toContain('Seat 2');
    await click(container.querySelectorAll<HTMLElement>('.picker-scroll li')[1]);
    expect(buttonByText('ProxyTab · Newbie')).toBeTruthy();
    await click(leaderRow as HTMLElement);
    expect(form.textContent).not.toContain('ProxyTab · Newbie');
    await click(buttonByText('ProxyTab · Leader'));
    const joinCalls = calls.filter((c) => c.query.includes('SeatGridJoinMutation'));
    expect(joinCalls).toHaveLength(1);
    expect(joinCalls[0].variables).toEqual({
      input: {
        groupingId: '9', nickname: 'Leader', weapon: 'SectAlpha', seatIndex: 1,
        forDiscordId: '7', answers: [],
      },
    });
  });

  it('many empty seats collapse into a single invite row', async () => {
    const detail = detailPayload();
    detail.groupingDetailPage.grouping.maxSlots = 10;
    detail.groupingDetailPage.grouping.seats = [
      { index: 0, nickname: 'Leader', weapon: 'SectAlpha', role: null, uid: 'u1', occupied: true, mine: false },
      { index: 1, nickname: 'Second', weapon: 'SectAlpha', role: null, uid: 'u2', occupied: true, mine: false },
    ] as never;
    installFetch({ guild: guildPayload(), joinResults: [], detail });
    await renderGuild('/alpha/car/9', '9');
    expect((container.textContent ?? '').split('InviteLeft8')).toHaveLength(2);
    expect(container.querySelectorAll('.seat-invite')).toHaveLength(1);
    expect(container.querySelectorAll('.seat-row')).toHaveLength(3);
  });

  it('seat roster and day groups are Cards, never bleed-margin Sections', async () => {
    // Regression: Astryx Section escapes its container with
    // negative container-padding margins; as a first child it
    // pulled the seat roster up over the action button row.
    installFetch({ guild: guildPayload(), joinResults: [] });
    await renderGuild('/alpha/car/9', '9');
    expect(container.querySelector('.astryx-section')).toBeNull();
    const seatRow = [...container.querySelectorAll('.seat-row')]
      .find((el) => (el.textContent ?? '').includes('Leader'));
    expect(seatRow?.closest('.astryx-card')).not.toBeNull();
  });

  it('heads the detail with the ride and prioritizes my seat before next week', async () => {
    const detail = detailPayload();
    const car = detail.groupingDetailPage.grouping;
    car.seats.push({ ...car.seats[0], index: 1, mine: true, nickname: 'MySeat', uid: 'u2' });
    Object.assign(car.seats[1], { actions: { cancelLabel: 'DuplicateLeave' } });
    Object.assign(car, { occupiedCount: 2, leaveAction: { uid: 'u2', nickname: 'MySeat' } });
    installFetch({ guild: guildPayload(), joinResults: [], detail });
    await renderGuild('/alpha/car/9', '9');
    expect(container.querySelector('h1')?.textContent).toBe('CarTitle');
    expect(container.querySelector('.seat-row')?.textContent).toContain('MySeat');
    expect(container.querySelector('.seat-row-mine .seat-menu')).toBeNull();
    expect(container.textContent!.indexOf('Leader')).toBeLessThan(container.textContent!.indexOf('AutoSignupLabel'));
    await click(buttonByText('LeaveTitle'));
    expect(document.body.textContent).toContain('Leave MySeat?');
  });

  it('own seat carries the always-visible menu affordance', async () => {
    const detail = detailPayload();
    detail.groupingDetailPage.grouping.seats = [{
      index: 0, nickname: 'Nick', weapon: 'SectAlpha', role: null,
      uid: 'u1', occupied: true, mine: true,
      actions: { cancelLabel: 'LeaveSeatLabel', changeSectLabel: 'ChangeSectLabel' },
    } as never];
    installFetch({ guild: guildPayload(), joinResults: [], detail });
    await renderGuild('/alpha/car/9', '9');
    const menu = container.querySelector('.seat-menu');
    expect(menu).not.toBeNull();
    expect(menu?.closest('.seat-row-mine')).not.toBeNull();
  });

  it('steps back to the populated signup form before closing it', async () => {
    const calls = installFetch({
      guild: guildPayload(),
      joinResults: [
        { ok: false, error: 'AlreadyBookedCar', errorCode: 'alreadyBookedThisWeek' },
        { ok: true, seats: [] },
      ],
    });
    await renderGuild('/alpha/car/9', '9', true);
    await joinSeatOne();
    expect(container.textContent).toContain('WeekDupTitle');
    await click(buttonByText('BrowserBack'));
    expect(container.textContent).toContain('Seat 2');
    expect(container.textContent).not.toContain('AlreadyBookedCar');
    await click(buttonByText('BrowserForward'));
    expect(container.textContent).toContain('AlreadyBookedCar');
    const joins = () => calls.filter(c => c.query.includes('SeatGridJoinMutation'));
    expect(joins()).toHaveLength(1);
    await click(buttonByText('OkLabel'));
    expect(joins()).toHaveLength(2);
    expect(joins()[1].variables.input).toMatchObject({ confirmWeekDuplicate: true, weapon: 'SectAlpha' });
    expect(container.textContent).not.toContain('Seat 2');
    await click(buttonByText('BrowserBack'));
    expect(container.textContent).toContain('HomeMarker');
  });

  it('cancels and restores a one-click warning without replaying the join', async () => {
    const calls = installFetch({
      guild: guildPayload(),
      cars: [{ id: '11', title: 'Direct', type: 'ACTIVITY', status: 'open', maxSlots: 5,
        joinAction: { seatIndex: 0, defaultWeapon: 'SectAlpha' } }],
      joinResults: [{ ok: false, error: 'AlreadyBookedCar', errorCode: 'alreadyBookedThisWeek' }],
    });
    await renderGuild('/alpha', undefined, true);
    await click(buttonByText('JoinLabel'));
    expect(container.textContent).toContain('AlreadyBookedCar');
    await click(buttonByText('BrowserBack'));
    expect(container.textContent).toContain('Direct');
    expect(container.textContent).not.toContain('AlreadyBookedCar');
    await click(buttonByText('BrowserForward'));
    expect(container.textContent).toContain('AlreadyBookedCar');
    await click(buttonByText('CancelLabel'));
    expect(container.textContent).toContain('Direct');
    expect(calls.filter(c => c.query.includes('SeatGridJoinMutation'))).toHaveLength(1);
  });

  it('same-week duplicate asks first, then resubmits with the confirm flag', async () => {
    const calls = installFetch({
      guild: guildPayload(),
      joinResults: [
        { ok: false, error: 'AlreadyBookedCar', errorCode: 'alreadyBookedThisWeek', seats: [] },
        { ok: true, error: null, errorCode: null, seats: [] },
      ],
    });
    await renderGuild('/alpha/car/9', '9');
    await joinSeatOne();
    // Confirmation dialog names the already-booked car; nothing joined yet.
    expect(container.textContent).toContain('WeekDupTitle');
    expect(container.textContent).toContain('AlreadyBookedCar');
    expect(calls.filter((c) => c.query.includes('SeatGridJoinMutation'))).toHaveLength(1);
    await click(buttonByText('OkLabel'));
    const joinCalls = calls.filter((c) => c.query.includes('SeatGridJoinMutation'));
    expect(joinCalls).toHaveLength(2);
    expect(joinCalls[1].variables).toEqual({
      input: {
        groupingId: '9', nickname: 'Nick', weapon: 'SectAlpha', seatIndex: 1,
        answers: [], confirmWeekDuplicate: true, autoSignupNext: false,
      },
    });
    expect(container.textContent).toContain('JoinedToast');
  });

  it('detail auto-signup toggle sends the standalone mutation', async () => {
    const calls = installFetch({
      guild: guildPayload(),
      joinResults: [],
    });
    await renderGuild('/alpha/car/9', '9');
    const toggle = container.querySelector('[role="switch"]') as HTMLElement | null;
    expect(toggle).not.toBeNull();
    await click(toggle as HTMLElement);
    const autoCalls = calls.filter((c) => c.query.includes('GroupingDetailAutoSignupMutation'));
    expect(autoCalls).toHaveLength(1);
    expect(autoCalls[0].variables).toEqual({ input: { groupingId: '9', enabled: true } });
    expect(container.textContent).toContain('AutoSignupOnToast');
  });

  it('cancelling the duplicate confirm writes nothing more', async () => {
    const calls = installFetch({
      guild: guildPayload(),
      joinResults: [
        { ok: false, error: 'AlreadyBookedCar', errorCode: 'alreadyBookedThisWeek', seats: [] },
        { ok: true, error: null, errorCode: null, seats: [] },
      ],
    });
    await renderGuild('/alpha/car/9', '9');
    await joinSeatOne();
    expect(container.textContent).toContain('WeekDupTitle');
    await click(buttonByText('CancelLabel'));
    expect(calls.filter((c) => c.query.includes('SeatGridJoinMutation'))).toHaveLength(1);
    expect(container.textContent).not.toContain('JoinedToast');
  });
});
