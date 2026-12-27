// @vitest-environment jsdom
// Render smoke for the Astryx shell: routing parity + login gate +
// backend-copy rendering, with GraphQL stubbed at fetch. Copy values
// are sentinels proving the text comes from the payload, not the
// frontend.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from './App.tsx';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function viewerPayload(user: unknown) {
  return {
    viewer: {
      user,
      guilds: user
        ? [{ slug: 'alpha', name: 'Alpha Guild', slogan: 'slogan', gameVersion: 'V1', memberCount: 3, avatarUrl: null }]
        : [],
      siteTitle: 'SiteTitle',
      siteSubtitle: 'SiteSubtitle',
      siteHeroAlt: 'hero',
      siteSealText: 'S',
      loginCardTitle: 'LoginCardTitle',
      loginCardBody1: 'Body1',
      loginCardBody2: 'Body2',
      loginButtonLabel: 'DiscordLoginLabel',
      loginPrivacyText: 'PrivacyText',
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
      pickerMyGuildsEnLabel: 'MyGuildsEn',
      pickerEmptyTitle: 'EmptyTitle',
      pickerEmptyBody: 'EmptyBody',
      pickerCreateGuildLabel: 'CreateGuildLabel',
      pickerCreateGuildMoreLabel: 'CreateMoreLabel',
      commonUnknownErrorText: 'UnknownError',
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
        myPairingsTitle: 'PairingsTitle',
        pairingMentorRoleLabel: 'MentorLabel',
        pairingMenteeRoleLabel: 'MenteeLabel',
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

function installFetch(user: unknown) {
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const parsed = JSON.parse(init.body) as { query: string } | Array<{ query: string }>;
    const items = Array.isArray(parsed) ? parsed : [parsed];
    const results = items.map(({ query }) => {
      if (query.includes('query AppViewerQuery')) return { data: viewerPayload(user) };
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
                homeTabSectLabel: 'SectTab', homeTabAnnouncementsLabel: null,
                homeTabScheduleLabel: null, homeTabMarketLabel: null,
                homeTabAlliesLabel: null, homeAdminLabel: null,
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
                  weekHeaderTemplate: '{range} {count}',
                  dayGroupHeaderTemplate: '{month}/{day} {weekday}',
                  weekdayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
                  emptyInteractiveText: 'NoCarsText', newCarLabel: 'NewCarLabel',
                  sealText: 'S', crossCarAdvice: null, groupingTemplates: [],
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
              discordServers: [{ id: '7', name: 'Server Seven', icon: null }],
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

async function renderAt(path: string, user: unknown) {
  installFetch(user);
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
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('Astryx shell', () => {
  it('logged-out / renders the landing page with the Discord login card', async () => {
    const text = await renderAt('/', null);
    expect(text).toContain('SiteTitle');
    expect(text).toContain('DiscordLoginLabel');
    expect(text).toContain('FeaturesTitle');
    expect(text).toContain('DirectoryTitle');
    expect(text).toContain('Beta Guild');
    const login = container.querySelector('a[href^="/auth/discord/login"]');
    expect(login?.getAttribute('href')).toBe('/auth/discord/login?returnTo=%2F');
  });

  it('logged-out member route renders the login gate with returnTo', async () => {
    const text = await renderAt('/alpha/car/9', null);
    expect(text).toContain('LoginCardTitle');
    const login = container.querySelector('a[href^="/auth/discord/login"]');
    expect(login?.getAttribute('href'))
      .toBe('/auth/discord/login?returnTo=%2Falpha%2Fcar%2F9');
  });

  it('legal page renders backend sections', async () => {
    const text = await renderAt('/privacy', null);
    expect(text).toContain('LegalTitle');
    expect(text).toContain('Heading1');
    expect(text).toContain('BodyText1');
  });

  it('logged-in / renders the guild picker', async () => {
    const text = await renderAt('/', USER);
    expect(text).toContain('MyGuildsLabel');
    expect(text).toContain('Alpha Guild');
    expect(text).toContain('LogoutLabel');
  });

  it('logged-in /create renders the create form', async () => {
    const text = await renderAt('/create', USER);
    expect(text).toContain('CreateTitle');
    expect(text).toContain('Server Seven');
    expect(text).toContain('CreateSubmit');
  });

  it('logged-in guild route renders the guild home with backend tabs and car list', async () => {
    const text = await renderAt('/alpha', USER);
    expect(text).toContain('Alpha Guild');
    expect(text).toContain('Member Name');
    expect(text).toContain('TeamTab');
    expect(text).toContain('NoCarsText');
    expect(text).toContain('NewCarLabel');
  });
});
