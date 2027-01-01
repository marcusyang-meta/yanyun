// @vitest-environment jsdom
// Guild admin locked disposition with GraphQL stubbed at fetch:
// the GuildAdminLocked union variant renders only the backend
// locked copy — no admin tabs or guild data. Copy values are
// sentinels proving text comes from the payload.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { GuildAdminPage } from './GuildAdminPage';
import { InsightsTab } from './AdminTabs';
import type { AdminCtx } from './shared';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const viewer = {
  user: { discordId: '42', name: 'Member Name', avatar: null },
  commonUnknownErrorText: 'UnknownError',
  pickerMyGuildsLabel: 'MyGuildsLabel',
} as never;

interface Call { query: string; variables: Record<string, unknown> }

function installFetch(admin?: Record<string, unknown>) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const parsed = JSON.parse(init.body) as Call | Call[];
    const items = Array.isArray(parsed) ? parsed : [parsed];
    const results = items.map((item) => {
      calls.push(item);
      if (item.query.includes('query GuildAdminRouteQuery')) {
        return {
          data: {
            viewer: {
              user: { discordId: '42' },
              commonUnknownErrorText: 'UnknownError', commonConfirmLabel: 'Confirm', commonCancelLabel: 'Cancel',
              guildAdmin: admin ?? {
                slug: 'alpha',
                adminLockedTitle: 'LockedTitleSentinel',
                adminLockedBody: 'LockedBodySentinel',
                adminBackLinkLabel: 'BackLinkSentinel',
              },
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
  return calls;
}

let container: HTMLDivElement;
let root: Root;

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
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
  await act(async () => { root.unmount(); });
  container.remove();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

function RouteProbe() {
  const { pathname, search } = useLocation();
  return <output>{pathname}{search}</output>;
}

describe('admin navigation', () => {
  it('restores a deep-linked panel and returns to the source after changing panels', async () => {
    installFetch({
      slug: 'alpha', name: 'Alpha Guild', viewerCapabilities: ['stats', 'recruit'],
      adminGroupDataLabel: 'DataGroup', adminGroupMembersLabel: 'MemberGroup',
      adminTabProfileLabel: 'PrivateProfile', adminTabInsightsLabel: 'AbsentInsights',
      adminTabRecruitLabel: 'RecruitPanel', adminTabStatsLabel: 'StatsPanel',
      adminRecruitOpenLabel: 'RecruitOpen',
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/alpha?tab=members', {
          pathname: '/alpha/admin', search: '?tab=stats', state: { guildLink: true },
        }]}>
          <RouteProbe />
          <Routes>
            <Route path="/alpha/admin" element={<GuildAdminPage viewer={viewer} slug="alpha" />} />
            <Route path="/alpha" element={<div />} />
          </Routes>
        </MemoryRouter>,
      );
    });
    await settle();
    expect(container.textContent).toContain('Alpha Guild');
    expect(container.textContent).not.toMatch(/PrivateProfile|AbsentInsights/);
    const current = [...container.querySelectorAll('nav [aria-current="true"]')].map(node => node.textContent);
    expect(current).toEqual([expect.stringContaining('DataGroup'), expect.stringContaining('StatsPanel')]);
    const recruit = [...container.querySelectorAll<HTMLElement>('nav button')]
      .find((node) => node.textContent?.includes('MemberGroup'));
    await act(async () => { recruit!.click(); });
    expect(container.querySelector('output')?.textContent).toBe('/alpha/admin?tab=recruit');
    const back = container.querySelector<HTMLButtonElement>('button[aria-label="Back"],button[aria-label="返回"]');
    await act(async () => { back!.click(); });
    expect(container.querySelector('output')?.textContent).toBe('/alpha?tab=members');
  });
});

describe('guild admin locked surface', () => {
  it('puts member search first and filters notes and goals without exporting', async () => {
    const requests = installFetch({
      slug: 'alpha', viewerCapabilities: ['officer'], adminTabOfficerLabel: 'ManageMembers',
      adminGroupMembersLabel: 'Members', officer: {
        memberSearchLabel: 'Search roster', notesTitle: 'Notes', goalsTitle: 'Goals',
        noMatchesText: 'No matches', exportLabel: 'Export all', exportTitle: 'Export section',
        members: [
          { discordId: '1', displayName: 'Alpha', notes: [{ id: '5', body: 'Note A' }] },
          { discordId: '2', displayName: 'Beta', goals: [{ id: '6', title: 'Goal B' }] },
        ],
      },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<MemoryRouter initialEntries={['/alpha/admin?tab=roster']}>
        <GuildAdminPage viewer={viewer} slug="alpha" />
      </MemoryRouter>);
    });
    await settle();
    const input = container.querySelector('input')!;
    const search = async (value: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent!.indexOf('Export all')).toBeGreaterThan(container.textContent!.indexOf('Goal B'));
    await search('ＢＥＴＡ');
    expect(container.textContent).toContain('Goal B');
    expect(container.textContent).not.toContain('Note A');
    await search('nobody');
    expect(container.textContent).toContain('No matches');
    expect(requests.some(request => request.query.includes('mutation '))).toBe(false);
  });

  it('shows the review queue first and opens settings without changing them', async () => {
    const requests = installFetch({
      slug: 'alpha', viewerCapabilities: ['recruit'], adminTabRecruitLabel: 'Recruit · Pending 1',
      adminGroupMembersLabel: 'Members', adminRecruitOpenLabel: 'Accept applications',
      adminRecruitApplicationsTitle: 'Applications', adminRecruitNewcomersTitle: 'Newcomers',
      adminRecruitApproveLabel: 'Approve', adminRecruitRejectLabel: 'Reject',
      recruitApplications: [{ id: '1', applicantName: 'Alice', status: 'PENDING', statusLabel: 'Pending' }],
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<MemoryRouter initialEntries={['/alpha/admin?tab=recruit']}>
        <GuildAdminPage viewer={viewer} slug="alpha" />
      </MemoryRouter>);
    });
    await settle();
    expect(container.textContent).toContain('Recruit · Pending 1');
    expect(container.textContent).toContain('Alice');
    expect(container.textContent!.indexOf('Newcomers')).toBeGreaterThan(container.textContent!.indexOf('Alice'));
    const details = container.querySelector('details')!;
    expect(details.open).toBe(false);
    await act(async () => { details.querySelector('summary')!.click(); });
    expect(details.open).toBe(true);
    expect(requests.some(request => request.query.includes('mutation '))).toBe(false);
  });

  it('leads with season progress and pending tasks without marking them done', async () => {
    const requests = installFetch({
      slug: 'alpha', viewerCapabilities: ['season'], adminTabSeasonLabel: 'Season',
      adminGroupActivitiesLabel: 'Activities', seasonChecklist: {
        title: 'Checklist', seasonLabel: 'Spring', versionLabel: 'Version',
        progressTemplate: 'Completed {done}/{total}', doneCount: 1, totalCount: 2,
        items: [{ key: 'a', title: 'Task A', checked: true }, { key: 'b', title: 'Task B', checked: false }],
      },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<MemoryRouter initialEntries={['/alpha/admin?tab=season']}>
        <GuildAdminPage viewer={viewer} slug="alpha" />
      </MemoryRouter>);
    });
    await settle();
    expect(container.textContent).toContain('Checklist · Spring · Completed 1/2');
    expect(container.textContent).toContain('Task B');
    expect(container.textContent!.indexOf('Task A')).toBeGreaterThan(container.textContent!.indexOf('Task B'));
    expect(requests.some(request => request.query.includes('mutation '))).toBe(false);
  });

  it.each([false, true])('only offers rollover to an authorized administrator (%s)', async canExecute => {
    const requests = installFetch({
      slug: 'alpha', name: 'Guild A', viewerCapabilities: ['season'], adminTabSeasonLabel: 'Season',
      adminGroupActivitiesLabel: 'Activities', seasonRollover: {
        title: 'Copy season templates', canExecute, executeLabel: 'Copy now', hint: 'Originals remain',
        rollover: { pendingCount: 1, pendingNames: ['Raid A'], previewText: '1 template', seasonText: 'Summer' },
      },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<MemoryRouter initialEntries={[canExecute ? '/alpha/admin?tab=ops' : '/alpha/admin?tab=season']}>
        <GuildAdminPage viewer={viewer} slug="alpha" />
      </MemoryRouter>);
    });
    await settle();
    expect(container.textContent!.includes('Copy now')).toBe(canExecute);
    if (canExecute) {
      expect(container.textContent).toContain('Guild A · Summer');
      expect(container.textContent).toContain('Raid A');
      const copy = [...container.querySelectorAll('button')].find(btn => btn.textContent?.includes('Copy now'))!;
      await act(async () => { copy.click(); });
    }
    expect(requests.some(request => request.query.includes('mutation '))).toBe(false);
  });

  it.each(['settings', 'reminders'])('separates Discord connection and reminder fields on %s', async tab => {
    const requests = installFetch({
      slug: 'alpha', viewerCapabilities: ['discord'], adminTabDiscordLabel: 'Discord',
      adminGroupSettingsLabel: 'Settings', adminWebhookLabel: 'Alert webhook',
      adminDiscordTitle: 'Connection', adminGuildIdUnboundText: 'Not bound',
      adminGuildIdLabel: 'Server ID', adminWebhookUnsetText: 'Not configured',
      adminReminderTitle: 'Reminders', adminReminderOffsetsLabel: 'Lead time',
      adminReminderOffsetTemplate: '{minutes} minutes',
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<MemoryRouter initialEntries={[`/alpha/admin?tab=${tab}`]}>
        <GuildAdminPage viewer={viewer} slug="alpha" />
      </MemoryRouter>);
    });
    await settle();
    expect(container.textContent).toContain('Not configured');
    expect(container.textContent!.includes('Not bound')).toBe(tab === 'settings');
    expect(container.textContent!.includes('Lead time')).toBe(tab === 'reminders');
    expect(requests.some(request => request.query.includes('mutation '))).toBe(false);
  });

  it('returns from event actions with delete disarmed and no mutation', async () => {
    const requests = installFetch({
      slug: 'alpha', viewerCapabilities: ['events'], adminGroupActivitiesLabel: 'Activities',
      adminEventsTitle: 'Events', adminAddLabel: 'Add', adminEditLabel: 'Edit',
      adminDeleteLabel: 'Delete', adminExportCsvLabel: 'Export',
      events: [{ id: '9', title: 'Sunday', status: 'open', signupCount: 1, maxSlots: 5 }],
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    function History() {
      const navigate = useNavigate();
      return <><button onClick={() => navigate(-1)}>Previous</button>
        <button onClick={() => navigate(1)}>Forward</button></>;
    }
    await act(async () => root.render(
      <MemoryRouter initialEntries={['/alpha/admin?tab=events']}>
        <History />
        <GuildAdminPage viewer={viewer} slug="alpha" />
      </MemoryRouter>,
    ));
    await settle();
    const button = (name: string) => [...document.querySelectorAll('button')]
      .find(b => b.textContent?.trim() === name);
    const click = (name: string) => act(async () => button(name)!.click());
    expect(container.textContent!.indexOf('Add')).toBeLessThan(container.textContent!.indexOf('Sunday'));
    expect(button('Edit')).toBeDefined();
    expect(button('Delete')).toBeUndefined();
    await click('⋯');
    expect(button('Export')).toBeDefined();
    await click('Delete');
    await click('Previous');
    expect(button('Delete')).toBeUndefined();
    await click('Forward');
    expect(button('Delete')).toBeDefined();
    await click('Previous');
    expect(requests.some(request => request.query.includes('mutation '))).toBe(false);
  });

  it.each([true, false])('uses server copy for lottery navigation and squad choices (available=%s)', async available => {
    const requests = installFetch({
      slug: 'alpha', viewerCapabilities: ['tools'], adminGroupActivitiesLabel: 'Activities',
      adminTabToolsLabel: 'Generic tools', adminLotteryTitle: 'Lottery', adminLotteryGroupingLabel: 'Choose squad',
      adminEventEmptyText: 'No squads', adminLotterySourceLabel: 'Participants',
      adminLotterySourceGroupingText: 'Squad', adminLotterySourceMembersText: 'Members',
      events: available ? [{ id: '1', title: 'Sunday' }] : [],
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(
      <MemoryRouter initialEntries={['/alpha/admin?tab=tools']}>
        <GuildAdminPage viewer={viewer} slug="alpha" />
      </MemoryRouter>,
    ));
    await settle();
    expect(container.textContent).toContain('Lottery');
    expect(container.textContent).not.toMatch(/Generic tools|Select an option/);
    expect(container.textContent).toContain(available ? 'Choose squad' : 'No squads');
    expect(requests.some(request => request.query.includes('mutation '))).toBe(false);
  });

  it('keeps a locked extension visible and corrects a missing panel on a restricted account', async () => {
    installFetch({
      slug: 'alpha', viewerCapabilities: [], adminGroupMembersLabel: 'MemberGroup',
      adminTabRecruitLabel: 'PrivateRecruit', adminTabGovernanceLabel: 'GovTab',
      governance: { __typename: 'GuildGovernanceLocked', lockedTitle: 'LockedGov', lockedBody: 'Reason' },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/alpha/admin?tab=recruit&src=link']}>
          <RouteProbe />
          <GuildAdminPage viewer={viewer} slug="alpha" />
        </MemoryRouter>,
      );
    });
    await settle();
    expect(container.querySelector('output')?.textContent).toBe('/alpha/admin?tab=governance&src=link');
    expect(container.textContent).toContain('LockedGov');
    expect(container.textContent).not.toContain('PrivateRecruit');
    expect(container.querySelectorAll('nav button')).toHaveLength(1);
  });

  it('renders only the locked copy for GuildAdminLocked', async () => {
    const calls = installFetch();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/alpha/admin']}>
          <GuildAdminPage viewer={viewer} slug="alpha" />
        </MemoryRouter>,
      );
    });
    await settle();

    expect(calls.some((c) => c.query.includes('query GuildAdminRouteQuery'))).toBe(true);
    expect(calls.find((c) => c.query.includes('GuildAdminRouteQuery'))?.variables)
      .toEqual({ slug: 'alpha' });
    expect(container.textContent).toContain('LockedTitleSentinel');
    expect(container.textContent?.match(/LockedBodySentinel/g)).toHaveLength(1);
    expect(container.querySelector('button[aria-label="Back"],button[aria-label="返回"]')).not.toBeNull();
    // No tabbed admin surface leaks through the locked variant.
    expect(container.querySelector('nav button')).toBeNull();
  });
});

// Entitled insights fixture: reliability + heatmap arrive as their
// full union variants (not GuildInsightsLocked). Weekday labels and
// copy are sentinels proving they come from the payload; cells are
// sparse, so the 7x24 matrix must be filled client-side.
function insightsCtx(cells: unknown[]): AdminCtx {
  return {
    slug: 'alpha',
    data: {
      reliability: { __typename: 'GuildAdminReliability', entries: [] },
      participationHeatmap: {
        __typename: 'GuildAdminParticipationHeatmap',
        totalText: 'HeatmapTotalSentinel',
        peakCount: 10,
        weekdayLabels: ['WD0', 'WD1', 'WD2', 'WD3', 'WD4', 'WD5', 'WD6'],
        cells,
      },
      gearBoard: null,
      raceSeasonBoard: null,
    },
    text: {
      adminInsightsReliabilityTitle: 'ReliabilityTitleSentinel',
      adminInsightsReliabilityHint: 'ReliabilityHintSentinel',
      adminInsightsReliabilityEmptyText: 'ReliabilityEmptySentinel',
      adminInsightsHeatmapTitle: 'HeatmapTitleSentinel',
      adminInsightsHeatmapHint: 'HeatmapHintSentinel',
      adminInsightsHeatmapEmptyText: 'HeatmapEmptySentinel',
    },
    confirmLabel: 'ConfirmSentinel',
    cancelLabel: 'CancelSentinel',
    unknownError: 'UnknownError',
    refresh: () => {},
    show: () => {},
  };
}

async function renderInsights(cells: unknown[]) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<InsightsTab ctx={insightsCtx(cells)} />);
  });
  await settle();
}

describe('guild admin insights heatmap', () => {
  it('renders the full 7x24 grid from sparse entitled cells', async () => {
    await renderInsights([
      { weekday: 0, weekdayLabel: 'WD0', hour: 20, count: 10 },
      { weekday: 5, weekdayLabel: 'WD5', hour: 9, count: 3 },
    ]);

    const heatCells = container.querySelectorAll('.heat-cell');
    expect(heatCells).toHaveLength(168);

    // Grid children: corner + 24 hour headers + 7 rows of
    // (weekday label + 24 cells).
    const grid = heatCells[0].parentElement;
    expect(grid?.children).toHaveLength(1 + 24 + 7 * 25);
    const headerTexts = Array.from(grid?.children ?? [])
      .slice(1, 25)
      .map((el) => el.textContent);
    expect(headerTexts).toEqual(
      Array.from({ length: 24 }, (_, hour) => String(hour)),
    );
    const rowLabels = Array.from({ length: 7 }, (_, weekday) =>
      grid?.children[25 + weekday * 25]?.textContent);
    expect(rowLabels).toEqual(['WD0', 'WD1', 'WD2', 'WD3', 'WD4', 'WD5', 'WD6']);

    // Tooltips only on filled slots, backend weekday label + hour.
    expect(heatCells[20] /* weekday 0, hour 20 */.getAttribute('title')).toBe('WD0 20:00 · 10');
    expect(heatCells[5 * 24 + 9].getAttribute('title')).toBe('WD5 9:00 · 3');
    expect(heatCells[0].getAttribute('title')).toBeNull();

    // Peak cell saturates the accent ramp; empty slots stay muted.
    const peakCell = heatCells[20] /* weekday 0, hour 20 */ as HTMLElement;
    expect(peakCell.style.getPropertyValue('--heat')).toBe('100');
    const sparseCell = heatCells[5 * 24 + 9] as HTMLElement;
    expect(Number(sparseCell.style.getPropertyValue('--heat'))).toBeGreaterThan(0);
    expect((heatCells[0] as HTMLElement).style.getPropertyValue('--heat')).toBe('0');

    expect(container.textContent).toContain('HeatmapTitleSentinel');
    expect(container.textContent).toContain('HeatmapTotalSentinel');
    expect(container.textContent).not.toContain('HeatmapEmptySentinel');
  });

  it('renders the backend empty text when there are no cells', async () => {
    await renderInsights([]);

    expect(container.querySelectorAll('.heat-cell')).toHaveLength(0);
    expect(container.textContent).toContain('HeatmapEmptySentinel');
  });
});
