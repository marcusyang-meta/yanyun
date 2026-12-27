// @vitest-environment jsdom
// Guild/car Astryx surfaces with GraphQL stubbed at fetch: locked
// guild disposition, member home + section deep link, seat join, and
// the same-week duplicate confirm flow. Copy values are sentinels
// proving text comes from the payload, not the frontend.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { GuildPage } from './GuildPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const viewer = {
  user: { discordId: '42', name: 'Member Name', avatar: null },
  commonUnknownErrorText: 'UnknownError',
} as never;

function guildPayload() {
  return {
    viewer: {
      commonLoadingGuildText: 'LoadingGuild',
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
        homeTabAnnouncementsLabel: null,
        homeTabScheduleLabel: null,
        homeTabMarketLabel: null,
        homeTabAlliesLabel: null,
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
          peopleTemplate: '{occupied}/{max}',
          newCarLabel: 'NewCarLabel',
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

function installFetch(opts: { guild: unknown; joinResults: unknown[]; cars?: unknown[]; detail?: unknown }) {
  const calls: Call[] = [];
  let joinIndex = 0;
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const parsed = JSON.parse(init.body) as Call | Call[];
    const items = Array.isArray(parsed) ? parsed : [parsed];
    const results = items.map((item) => {
      calls.push(item);
      const q = item.query;
      if (q.includes('query GuildRouteQuery')) return { data: opts.guild };
      if (q.includes('query ViewerGuildGroupingsQuery')) return { data: groupingsPayload(opts.cars) };
      if (q.includes('query GroupingDetailQuery')) return { data: opts.detail ?? detailPayload() };
      if (q.includes('query SeatGridRosterQuery')) {
        return {
          data: {
            viewer: {
              guild: {
                memberRoster: [{ discordId: '7', displayName: 'Leader', globalName: null }],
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

async function renderGuild(path: string, carId?: string) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<div>HomeMarker</div>} />
          <Route
            path="/alpha"
            element={<GuildPage viewer={viewer} slug="alpha" carId={carId} />}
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
    .find((el) => (el.textContent ?? '').includes('JoinSeatLabel'));
  expect(row).toBeDefined();
  await click(row as HTMLElement);
  expect(container.textContent).toContain('Seat 2');
  // Sect selector: open the combobox, pick the backend option.
  const trigger = container.querySelector('[role="combobox"]') as HTMLElement | null;
  expect(trigger).not.toBeNull();
  await click(trigger as HTMLElement);
  const option = [...container.querySelectorAll('[role="option"], button, li')]
    .find((el) => (el.textContent ?? '').trim() === 'SectAlpha') as HTMLElement | undefined;
  expect(option).toBeDefined();
  await click(option as HTMLElement);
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
  it('locked guild (null face) navigates home with no guild data', async () => {
    installFetch({
      guild: { viewer: { commonLoadingGuildText: 'LoadingGuild', guild: null } },
      joinResults: [],
    });
    await renderGuild('/alpha');
    expect(container.textContent).toContain('HomeMarker');
    expect(container.textContent).not.toContain('TeamTab');
  });

  it('member guild home renders backend tabs and the empty car list', async () => {
    installFetch({ guild: guildPayload(), joinResults: [] });
    await renderGuild('/alpha');
    const text = container.textContent ?? '';
    expect(text).toContain('Alpha Guild');
    expect(text).toContain('TeamTab');
    expect(text).toContain('DexTab');
    expect(text).toContain('NoCarsText');
    expect(text).toContain('NewCarLabel');
    // Locked insights board composes no tab.
    expect(text).not.toContain('InsightsTitle');
  });

  it('car row shows dual-zone clocks only, no date or open status repeat', async () => {
    const startsAt = String(Math.floor(Date.now() / 1000) + 3600);
    installFetch({
      guild: guildPayload(),
      joinResults: [],
      cars: [
        {
          id: '11', title: 'RowCarTitle', type: 'ACTIVITY', status: 'open',
          startsAt, startClockText: 'East 16:30 West 13:30',
          occupiedCount: 3, maxSlots: 10, dungeon: null,
        },
        {
          id: '12', title: 'ClosedCarTitle', type: 'RACE', status: 'closed',
          startsAt, startClockText: 'East 19:30 West 16:30',
          occupiedCount: 6, maxSlots: 10, dungeon: null,
        },
      ],
    });
    await renderGuild('/alpha');
    const text = container.textContent ?? '';
    expect(text).toContain('RowCarTitle');
    // Day header carries the date; the row prints clocks only.
    expect(text).not.toMatch(/\d{4}\/\d{1,2}\/\d{1,2}/);
    expect(text).toContain('East 16:30 West 13:30');
    // Open is the default: no status text. Closed still prints.
    expect(text).not.toContain('OpenLabel');
    expect(text).toContain('ClosedLabel');
    // One back link, no week range bar.
    expect(text.split('BackLabel')).toHaveLength(2);
  });

  it('?tab=dex deep-links the dex section', async () => {
    installFetch({ guild: guildPayload(), joinResults: [] });
    await renderGuild('/alpha?tab=dex');
    expect(container.textContent).toContain('DexEmptyText');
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
    // Exactly one empty seat in the fixture, so exactly one join row.
    expect((container.textContent ?? '').split('JoinSeatLabel')).toHaveLength(2);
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
