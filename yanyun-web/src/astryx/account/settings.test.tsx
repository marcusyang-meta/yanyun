// @vitest-environment jsdom
// Settings dialog + platform admin with GraphQL stubbed at fetch:
// locale save shape + mirror, theme save shape + mirror +
// appearance mapping, intern entry gating by response type, and
// the platform paygate toggle variable shape. Copy values are
// sentinels proving text comes from the payload.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { BrowserRouter, MemoryRouter, useNavigate } from 'react-router-dom';
import { createRoot, type Root } from 'react-dom/client';
import { SettingsHost, useSettingsHost } from './SettingsDialog';
import { PlatformAdmin } from './PlatformAdmin';
import { clearSessionConfirmedTheme } from '../../lib/theme';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Call { query: string; variables: Record<string, unknown> }

function settingsPayload(platformTypename: string) {
  return {
    viewer: {
      commonUnknownErrorText: 'UnknownError',
      commonCancelLabel: 'CancelLabel',
      platformAdmin: { __typename: platformTypename },
    },
    settingsPage: {
      settingsTitle: 'SettingsTitle',
      settingsDiscordLabel: 'DiscordLabel',
      settingsLanguageLabel: 'LanguageLabel',
      settingsLanguageHint: 'LanguageHint',
      settingsAutoLabel: 'LangAuto',
      settingsLangZhCnLabel: 'LangZhCn',
      settingsLangZhTwLabel: 'LangZhTw',
      settingsLangEnLabel: 'LangEn',
      settingsLangEsLabel: 'LangEs',
      settingsLangFrLabel: 'LangFr',
      settingsSavedText: 'SavedText',
      settingsThemeLabel: 'ThemeLabel',
      settingsThemeHint: 'ThemeHint',
      settingsThemeClassicLabel: 'ThemeClassic',
      settingsThemeGlassLabel: 'ThemeGlass',
      feedbackEntryLabel: 'FeedbackEntry',
      feedbackCategoryLabel: 'Category',
      feedbackCategorySuggestionLabel: 'Suggestion',
      feedbackCategoryProblemLabel: 'Problem',
      feedbackCategoryOtherLabel: 'Other',
      feedbackSubmitLabel: 'SubmitFeedback',
      feedbackTitle: 'FeedbackTitle',
      localePref: null,
      effectiveLocale: 'zh-CN',
      themePref: 'classic',
      accountSectionTitle: 'AccountSection',
      accountExportLabel: 'ExportLabel',
      accountExportHint: 'ExportHint',
      accountDeleteLabel: 'DeleteLabel',
      accountDeleteHint: 'DeleteHint',
      accountReauthHint: 'ReauthHint',
      freshAuthAt: Math.floor(Date.now() / 1000),
      seasonGoals: { entryLabel: 'GoalsEntry', title: 'GoalsTitle', hint: 'GoalIntro', goals: [] },
      accountPendingDeletion: null,
      calendarFeed: {
        calendarSectionTitle: 'Calendar', calendarHintText: 'Resetting invalidates the old link.',
        calendarUrl: 'https://calendar.example/before', calendarCopyLabel: 'CopyLink',
        calendarCopiedText: 'LinkCopied', calendarResetLabel: 'ResetLink', calendarResetDoneText: 'ResetDone',
      },
      agentGrants: { agentSectionTitle: 'AgentEntry', agentHintText: 'AccessHint', agentEmptyText: 'NoActionNeeded', grants: [] },
    },
    gradPage: { gearMyLibTitle: 'GearLibTitle', gradCloseLabel: 'Close settings' },
  };
}

function platformPayload() {
  return {
    viewer: {
      commonCancelLabel: 'CancelLabel',
      platformAdmin: {
        __typename: 'PlatformAdmin',
        title: 'PlatformTitle',
        subtitle: 'PlatformSubtitle',
        tenantsTitle: 'TenantsTitle',
        tenantsEmpty: 'TenantsEmpty',
        billingTitle: 'BillingTitle',
        paygateLabel: 'PaygateLabel',
        paygateOnText: 'PaygateOn',
        paygateOffText: 'PaygateOff',
        stripeLabel: 'StripeLabel',
        stripeConfiguredText: 'StripeConfigured',
        stripeMissingText: 'StripeMissing',
        saasLabel: 'SaasLabel',
        saasConfiguredText: 'SaasConfigured',
        saasMissingText: 'SaasMissing',
        plansTitle: 'PlansTitle',
        billingTenantsTitle: 'BillingTenantsTitle',
        errorsTitle: 'ErrorsTitle',
        errorsEmpty: 'ErrorsEmpty',
        auditTitle: 'AuditTitle',
        auditEmpty: 'AuditEmpty',
        feedbackTitle: 'FeedbackTitle',
        feedbackEmpty: 'FeedbackEmpty',
        settingsTitle: 'SettingsSectionTitle',
        gameVersionLabel: 'GameVersionLabel',
        gameNoticeLabel: 'GameNoticeLabel',
        gameVersionCodeLabel: 'GameVersionCodeLabel',
        bossesTitle: 'BossesTitle',
        bossesEmpty: 'BossesEmpty',
        dungeonsTitle: 'DungeonsTitle',
        dungeonsEmpty: 'DungeonsEmpty',
        remindersTitle: 'RemindersTitle',
        remindersEmpty: 'RemindersEmpty',
        heirloomsTitle: 'HeirloomsTitle',
        heirloomsEmpty: 'HeirloomsEmpty',
        backupsTitle: 'BackupsTitle',
        backupsEmpty: 'BackupsEmpty',
        backupsUnavailableText: 'BackupsUnavailable',
        rosterTitle: 'RosterTitle',
        rosterNote: 'RosterNote',
        backfillsTitle: 'BackfillsTitle',
        saveLabel: 'SaveLabel',
        testLabel: 'TestLabel',
        runLabel: 'RunLabel',
        dryRunLabel: 'DryRunLabel',
        deleteTenantLabel: 'DeleteTenantLabel',
        deleteBossLabel: 'DeleteBossLabel',
        grantLabel: 'GrantLabel',
        revokeLabel: 'RevokeLabel',
        subdomainLabel: 'SubdomainLabel',
        customDomainLabel: 'CustomDomainLabel',
        enabledText: 'EnabledText',
        disabledText: 'DisabledText',
        webhookSetText: 'WebhookSet',
        webhookUnsetText: 'WebhookUnset',
        runBackupLabel: 'RunBackupLabel',
        downloadLabel: 'DownloadLabel',
        exportLabel: 'ExportLabel',
        backfillReminderIdentityLabel: 'BackfillReminderLabel',
        backfillCreatorsLabel: 'BackfillCreatorsLabel',
        backfillKunpengDexLabel: 'BackfillKunpengLabel',
        backfillBaishangDushanDexLabel: 'BackfillBaishangDushanLabel',
        migrateBossGuidesLabel: 'MigrateBossGuidesLabel',
        statusOpenText: 'StatusOpen',
        statusResolvedText: 'StatusResolved',
        lastStatusLabel: 'LastStatusLabel',
        nextAlarmLabel: 'NextAlarmLabel',
        periodEndLabel: 'PeriodEndLabel',
        sourceLabel: 'SourceLabel',
        tierLabel: 'TierLabel',
        planLabel: 'PlanLabel',
        hasCardText: 'HasCard',
        noCardText: 'NoCard',
        trialUsedText: 'TrialUsed',
        tenants: [{ slug: 'river', guildName: 'River Guild', eventCount: 2 }],
        billing: {
          paygateEnabled: false,
          stripeConfigured: true,
          customDomainSaasConfigured: false,
          plans: [],
          tenants: [],
        },
        errors: [],
        errorCount24h: 0,
        auditEntries: { total: 0, entries: [] },
        feedbackEntries: { total: 0, entries: [] },
        settings: { gameVersion: 'V1', gameNotice: '', gameVersionCode: '1' },
        bosses: [{
          id: '77', name: 'Boss Alpha', dungeon: 'River Cave',
          talent: '', source: '', note: '', sortOrder: 1, guide: '',
        }],
        dungeons: [],
        reminders: [],
        heirlooms: [],
        backups: { available: false, entries: [] },
        adminRoster: [],
      },
    },
  };
}

function installFetch(platformTypename = 'PlatformAdminLocked') {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const parsed = JSON.parse(init.body) as Call | Call[];
    const items = Array.isArray(parsed) ? parsed : [parsed];
    const results = items.map((item) => {
      calls.push(item);
      const q = item.query;
      if (q.includes('query SettingsDialogQuery')) {
        return { data: settingsPayload(platformTypename) };
      }
      if (q.includes('mutation SettingsDialogResetCalendarMutation')) {
        return { data: { resetCalendarFeedToken: {
          ok: true, calendarFeed: { calendarUrl: 'https://calendar.example/after' },
        } } };
      }
      if (q.includes('query PlatformAdminPageQuery')) {
        return { data: platformPayload() };
      }
      if (q.includes('mutation SettingsDialogUpdateMutation')) {
        return {
          data: {
            updateMyLocale: {
              ok: true, error: null,
              localePref: item.variables.locale, effectiveLocale: 'en',
            },
          },
        };
      }
      if (q.includes('mutation useThemeSaveMutation')) {
        return {
          data: {
            updateMyTheme: {
              ok: true, error: null, errorCode: null,
              themePref: item.variables.theme,
            },
          },
        };
      }
      if (q.includes('mutation PlatformAdminPageDeleteBossMutation')) {
        return { data: { platformAdminDeleteBoss: { ok: true } } };
      }
      if (q.includes('mutation PlatformAdminPageSetPaygateMutation')) {
        return { data: { platformAdminSetPaygate: { ok: true, error: null, errorCode: null } } };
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

function OpenButton() {
  const { openSettings } = useSettingsHost();
  const navigate = useNavigate();
  return <>
    <button type="button" onClick={() => openSettings()}>OpenSettingsMarker</button>
    <button type="button" onClick={() => openSettings('internal')}>RestoreInternal</button>
    <button type="button" onClick={() => navigate(-1)}>BrowserBack</button>
    <button type="button" onClick={() => navigate(1)}>BrowserForward</button>
  </>;
}

async function renderSettings(landing?: string) {
  const Router = landing ? BrowserRouter : MemoryRouter;
  if (landing) window.history.replaceState(null, '', landing);
  const appearances: string[] = [];
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <Router><SettingsHost
        user={{ discordId: '42', name: 'Member Name', avatar: null }}
        unknownErrorText="UnknownError"
        termsLabel="TermsLabel"
        privacyLabel="PrivacyLabel"
        onOpenLegal={() => {}}
        logoutLabel="LogoutLabel"
        loggingOutLabel="LoggingOutLabel"
        leaving={false}
        onLogout={() => {}}
        serverTheme="classic"
        onAppearanceChange={(next) => appearances.push(next)}
        onThemeConfirmed={() => {}}
      >
        <OpenButton />
      </SettingsHost></Router>,
    );
  });
  await settle();
  if (!landing) await click(buttonByText('OpenSettingsMarker'));
  return appearances;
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
  window.history.replaceState(null, '', '/');
  // The session-confirmed theme anchor is module state; do not let a
  // confirmed save in one case guard the next case's server value.
  clearSessionConfirmedTheme();
});

describe('settings dialog', () => {
  it('keeps the calendar URL private and rotates it only on confirmation', async () => {
    const calls = installFetch();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const resets = () => calls.filter(c => c.query.includes('mutation SettingsDialogResetCalendarMutation'));
    await renderSettings();
    expect(document.body.innerHTML).not.toContain('calendar.example');
    await click(buttonByText('CopyLink'));
    expect(writeText).toHaveBeenLastCalledWith('https://calendar.example/before');

    const openReset = async () => {
      const trigger = buttonByText('ResetLink');
      trigger.focus();
      await click(trigger);
      const dialog = document.querySelector('[role="alertdialog"]')!;
      expect(dialog.textContent).toContain('Resetting invalidates the old link.');
      return [...dialog.querySelectorAll('button')];
    };
    await click((await openReset()).find(b => b.textContent === 'CancelLabel')!);
    expect(resets()).toHaveLength(0);
    await click((await openReset()).find(b => b.textContent === 'ResetLink')!);
    expect(resets()).toHaveLength(1);
    // The mocked settings refetch still returns the old link.
    await click(buttonByText('CopyLink'));
    expect(writeText).toHaveBeenLastCalledWith('https://calendar.example/after');
    expect(document.body.innerHTML).not.toContain('calendar.example');
  });

  it.each(['/?tab=account', '/settings', '/alpha/car/9'])(
    'requires an explicit export after an account return to %s', async path => {
      const calls = installFetch();
      const exports = () => calls.filter(c => c.query.includes('mutation SettingsDialogExportMutation'));
      await renderSettings(path + (path.includes('?') ? '&' : '?') + 'accountflow=export');
      expect(location.pathname + location.search).toBe(path);
      expect(document.activeElement?.textContent).toBe('AccountSection');
      expect(exports()).toHaveLength(0);
      await click(buttonByText('BrowserBack'));
      expect(container.querySelector('.dialog-shell')).toBeNull();
      await click(buttonByText('BrowserForward'));
      expect(exports()).toHaveLength(0);
      await click(buttonByText('ExportLabel'));
      expect(exports()).toHaveLength(1);
    },
  );

  it('checks the current role before restoring an internal entry', async () => {
    const calls = installFetch();
    await renderSettings();
    await click(buttonByText('BrowserBack'));
    await click(buttonByText('RestoreInternal'));
    await click(buttonByText('BrowserBack'));
    await click(buttonByText('BrowserForward'));
    expect(container.textContent).toContain('SettingsTitle');
    expect(container.textContent).not.toContain('[intern only] internal settings');
    expect(calls.some((c) => c.query.includes('query PlatformAdminPageQuery'))).toBe(false);
  });

  it('restores the active dialog page on history traversal and closes to its origin', async () => {
    installFetch();
    await renderSettings();
    await click(buttonByText('FeedbackEntry'));
    expect(container.textContent).toContain('FeedbackTitle');
    const field = container.querySelector('textarea')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, 'draft');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click(buttonByText('BrowserBack'));
    expect(container.textContent).toContain('SettingsTitle');
    await click(buttonByText('BrowserForward'));
    expect(container.textContent).toContain('FeedbackTitle');
    expect(container.querySelector('textarea')?.value).toBe('draft');
    expect(buttonByText('✕').getAttribute('aria-label')).toBe('Close settings');
    await click(buttonByText('✕'));
    expect(container.querySelector('.dialog-shell')).toBeNull();
    await click(buttonByText('BrowserForward'));
    expect(container.textContent).toContain('SettingsTitle');
    await click(buttonByText('BrowserBack'));
    expect(container.querySelector('.dialog-shell')).toBeNull();
  });

  it('keeps agent access by account data and explains the empty state', async () => {
    installFetch();
    await renderSettings();
    const text = container.textContent!;
    expect(text.indexOf('FeedbackEntry')).toBeLessThan(text.indexOf('AgentEntry'));
    expect(text.indexOf('AgentEntry')).toBeLessThan(text.indexOf('AccountSection'));
    await click(buttonByText('AgentEntry'));
    expect(container.textContent).toContain('NoActionNeeded');
    expect(container.textContent).not.toContain('AccessHint');
  });

  it('shows the goal introduction on the first visit only', async () => {
    installFetch();
    await renderSettings();
    await click(buttonByText('GoalsEntry'));
    expect(container.textContent).toContain('GoalIntro');
    await click(buttonByText('BrowserBack'));
    await click(buttonByText('GoalsEntry'));
    expect(container.textContent).not.toContain('GoalIntro');
  });

  it('gives each settings destination a single focusable, named row', async () => {
    installFetch();
    await renderSettings();
    expect(container.textContent).not.toContain('GearLibTitle');
    for (const title of ['GoalsEntry', 'AgentEntry', 'FeedbackEntry']) {
      const button = buttonByText(title);
      expect(button.tabIndex).toBe(0);
      expect(button.closest('li')?.querySelectorAll('button')).toHaveLength(1);
    }
    await click(buttonByText('FeedbackEntry'));
    expect(container.textContent).toContain('FeedbackTitle');
  });

  it('saves locale with {locale} shape and writes the mirror', async () => {
    const calls = installFetch();
    await renderSettings();
    expect(container.textContent).toContain('SettingsTitle');
    // Non-admin response type: no intern entry row.
    expect(container.textContent).not.toContain('[intern only] internal settings');

    await click(buttonByText('LangEn'));
    const mutation = calls.find((c) => c.query.includes('SettingsDialogUpdateMutation'));
    expect(mutation?.variables).toEqual({ locale: 'en' });
    expect(window.localStorage.getItem('yy_locale_pref')).toBe('en');
  });

  it('saves theme glass, mirrors yy_theme_pref and maps to dark', async () => {
    const calls = installFetch('PlatformAdmin');
    const appearances = await renderSettings();
    // Admin response type: the literal intern entry renders.
    expect(container.textContent).toContain('[intern only] internal settings');

    await click(buttonByText('ThemeGlass'));
    const mutation = calls.find((c) => c.query.includes('useThemeSaveMutation'));
    expect(mutation?.variables).toEqual({ theme: 'glass' });
    expect(window.localStorage.getItem('yy_theme_pref')).toBe('glass');
    expect(appearances).toContain('dark');

    // Stale-snapshot guard: the stubbed SettingsDialogQuery keeps
    // answering the pre-save themePref ('classic'), so closing and
    // reopening the dialog delivers exactly the late snapshot that
    // used to regress the picker. The confirmed glass save is
    // anchored for the session: the picker still holds glass (a
    // glass tap is a no-op, no second mutation) and the mirror is
    // not rewritten to classic.
    await click(buttonByText('✕'));
    await click(buttonByText('OpenSettingsMarker'));
    expect(container.textContent).toContain('SettingsTitle');
    expect(window.localStorage.getItem('yy_theme_pref')).toBe('glass');
    await click(buttonByText('ThemeGlass'));
    expect(
      calls.filter((c) => c.query.includes('useThemeSaveMutation')),
    ).toHaveLength(1);

    // The picker is still live: saving classic moves the anchor.
    await click(buttonByText('ThemeClassic'));
    const mutations = calls.filter((c) => c.query.includes('useThemeSaveMutation'));
    expect(mutations).toHaveLength(2);
    expect(mutations[1].variables).toEqual({ theme: 'classic' });
    expect(window.localStorage.getItem('yy_theme_pref')).toBe('classic');
  });
});

describe('platform admin', () => {
  async function renderPlatform() {
    const calls = installFetch();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<PlatformAdmin unknownErrorText="UnknownError" />);
    });
    await settle();
    return calls;
  }

  it('labels the safe action as cancel and deletes only after explicit confirmation', async () => {
    const calls = await renderPlatform();
    const deletes = () => calls.filter(c => c.query.includes('mutation PlatformAdminPageDeleteTenantMutation'));
    const open = async () => {
      const trigger = buttonByText('DeleteTenantLabel');
      trigger.focus();
      await click(trigger);
      const dialog = document.querySelector('[role="alertdialog"]')!;
      expect(dialog.textContent).toContain('River Guild (river)');
      return [...dialog.querySelectorAll('button')];
    };
    const buttons = await open();
    const cancel = buttons.find(b => b.textContent === 'CancelLabel')!;
    expect(document.activeElement).toBe(cancel);
    await click(cancel);
    expect(deletes()).toHaveLength(0);
    const reopened = await open();
    await click(reopened.find(b => b.textContent === 'DeleteTenantLabel')!);
    expect(deletes().map(c => c.variables)).toEqual([{ slug: 'river' }]);
  });

  it('confirms the selected boss separately from deleting a guild', async () => {
    const calls = await renderPlatform();
    const deletes = () => calls.filter(c => c.query.includes('mutation PlatformAdminPageDelete'));
    const open = async () => {
      const trigger = buttonByText('DeleteBossLabel');
      trigger.focus();
      await click(trigger);
      const dialog = document.querySelector('[role="alertdialog"]')!;
      expect(dialog.textContent).toContain('River Cave · Boss Alpha · 77');
      expect(dialog.textContent).not.toContain('DeleteTenantLabel');
      return [...dialog.querySelectorAll('button')];
    };
    const buttons = await open();
    const cancel = buttons.find(b => b.textContent === 'CancelLabel')!;
    expect(document.activeElement).toBe(cancel);
    await click(cancel);
    expect(deletes()).toHaveLength(0);
    const reopened = await open();
    await click(reopened.find(b => b.textContent === 'DeleteBossLabel')!);
    expect(deletes().map(c => c.variables)).toEqual([{ id: '77' }]);
    expect(deletes()[0].query).toContain('mutation PlatformAdminPageDeleteBossMutation');
  });

  it('toggles paygate with exactly {enabled} and refetches', async () => {
    const calls = await renderPlatform();
    expect(container.textContent).toContain('PaygateLabel');
    expect(container.textContent).toContain('PaygateOff');

    const toggle = container.querySelector(
      '[role="switch"], input[type="checkbox"]',
    ) as HTMLElement | null;
    expect(toggle).not.toBeNull();
    await click(toggle as HTMLElement);

    const mutation = calls.find(
      (c) => c.query.includes('PlatformAdminPageSetPaygateMutation'),
    );
    expect(mutation?.variables).toEqual({ enabled: true });
    const queries = calls.filter((c) => c.query.includes('query PlatformAdminPageQuery'));
    expect(queries.length).toBeGreaterThanOrEqual(2);
  });
});
