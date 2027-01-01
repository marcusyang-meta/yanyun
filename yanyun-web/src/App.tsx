import { myPublicSquadsLabel, ParentButton, personalRoot } from './astryx/PersonalNavigation';
import { PersonalIndex, personalLabels } from './astryx/PersonalIndex';
// Astryx app shell + routing. AppViewerQuery is the shell fetch:
// viewer.user null means the login gate (landing at /, login card on
// member routes), exactly the disposition of the Relay AppRoot this
// replaces. Route shapes keep parity with production, including the
// guild-host (subdomain) variants and the legacy redirects.
// Personal-first home (marcus ruling 2026-12-31): signed-in apex /
// is the viewer's own page (find cars / my cars / past logs, guilds
// secondary); signed out / stays the landing page, and a guild
// subdomain / stays that guild. The last selected guild only
// anchors the shell nav fallback now.
import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate, useParams,
} from 'react-router-dom';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { SideNav, SideNavHeading, SideNavItem } from '@astryxdesign/core/SideNav';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Text } from '@astryxdesign/core/Text';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Theme } from '@astryxdesign/core/theme';
import {
  ArrowRightOnRectangleIcon, HomeIcon,
  ChartBarIcon, ChevronRightIcon, Cog6ToothIcon,
  ComputerDesktopIcon, BookOpenIcon, GlobeAltIcon, LinkIcon,
  MoonIcon, SunIcon,
  UserCircleIcon, UserGroupIcon, UsersIcon,
} from '@heroicons/react/24/outline';
import { executeRawQuery, useOperationQuery } from './lib/graphql';
import { onSessionExpired } from './lib/sessionExpiry';
import { hostGuildSlug } from './lib/hostGuild';
import {
  emitLocaleChanged, lastSentLocaleTag, readPrefMirror, writePrefMirror,
} from './lib/locale';
import { canonicalLocaleOf, fill } from './lib/format';
import { loadChromeText, type ChromeText } from './lib/chromeText';
import {
  guardedServerThemePref, readThemeMirror, syncThemeFromServer,
} from './lib/theme';
import {
  appearanceForThemePref, isAppearance, readStoredAppearance, writeStoredAppearance,
  type Appearance,
} from './lib/appearance';
import type { Viewer } from './lib/viewer';
import {
  readLastGuildSlug, resolveLandingGuildSlug, writeLastGuildSlug,
} from './lib/lastGuild';
import { appTheme } from './astryx/theme';
import { GuildMark } from './astryx/GuildMark';
import { GuildSwitcher, currentGuildSlug, shellMode } from './astryx/GuildSwitcher';
import {
  ALL_SECTIONS, PRIMARY_SECTIONS, guildSectionPath, isSectionKey, sectionLabel,
  type SectionKey,
} from './astryx/guildNav';
import { avatarToneClass } from './astryx/avatarTone';
import type { ViewerUser } from './lib/user';
import { personalLoginReturn, privacyLoginReturn } from './lib/loginReturn';
import { HubPage, LoginGate, RecruitPage, loginHref } from './astryx/HubPage';
import { LobbySession, PublishDraft, useDraft } from './astryx/lobbyDraft';
import { LobbyPage } from './astryx/LobbyPage';
import { PersonalHomePage } from './astryx/PersonalHomePage';
import { BuildSharePage, CarSharePage, LegalPage } from './astryx/PublicPages';
import { CreateGuildPage } from './astryx/CreateGuildPage';
import { GuildAdminPage } from './astryx/admin/GuildAdminPage';
import { SettingsHost, useSettingsHost } from './astryx/account/SettingsDialog';
import { useThemeSave } from './lib/useThemeSave';
import { GuildPage } from './astryx/guild/GuildPage';
import { CombatReportPage } from './astryx/guild/CombatReport';
import { ErrorBanner, LoadingRows, Page } from './astryx/shared';
import { SessionExpiredDialog } from './astryx/SessionExpiredDialog';

// Error boundary: resets per pathname so navigating away self-heals.
// Copy comes from chromeText's raw fetch of the viewer's generic text
// fields; until that lands it renders a text-free placeholder rather
// than hardcoding a language.
class ErrBound extends Component<
  { resetKey?: string; children: ReactNode },
  { err: Error | null; text: ChromeText | null }
> {
  state = { err: null as Error | null, text: null as ChromeText | null };

  static getDerivedStateFromError(err: Error) {
    return { err };
  }

  componentDidMount() {
    loadChromeText()
      .then((text) => { if (text) this.setState({ text }); })
      .catch(() => {});
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.err && prev.resetKey !== this.props.resetKey) {
      this.setState({ err: null });
    }
  }

  render() {
    if (this.state.err) {
      const text = this.state.text;
      if (!text) return <LoadingRows />;
      return (
        <Page title={text.backToHubLabel} contentWidth={640}>
          <ErrorBanner
            title={fill(text.renderErrorTemplate, {
              message: String(this.state.err?.message || this.state.err),
            })}
          />
          <Text color="secondary">{text.renderErrorHint}</Text>
          <Button
            label={text.backToHubLabel}
            variant="primary"
            size="md"
            onClick={() => { window.location.href = '/'; }}
          />
        </Page>
      );
    }
    return this.props.children;
  }
}

function RouteBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  return <ErrBound resetKey={location.pathname}>{children}</ErrBound>;
}

// Reuse the same dialog as the account entry. Replacing the legacy
// location means closing the dialog or going Back cannot reopen it.
function SettingsLanding() {
  const { openSettings } = useSettingsHost();
  const entered = useRef(false);
  useEffect(() => {
    if (entered.current) return;
    entered.current = true;
    if (hostGuildSlug()) {
      window.location.replace('https://yanyun.app/settings');
      return;
    }
    openSettings('main', '/?tab=account');
  }, [openSettings]);
  return null;
}

function initialAppearance(): Appearance {
  return readStoredAppearance()
    ?? appearanceForThemePref(readThemeMirror() ?? 'classic');
}

export default function App() {
  return (
    <BrowserRouter>
      <RouteBoundary>
        <Shell />
      </RouteBoundary>
    </BrowserRouter>
  );
}

// The signed-in shell owns one draft and its in-flight lock. Do not persist
// player data in browser history or storage, or share it with join dialogs.
function LobbyDraftProvider({ children }: { children: ReactNode }) {
  const draft = useDraft();
  const [session] = useState(() => crypto.getRandomValues(new Uint32Array(4)).join('-'));
  return <LobbySession value={session}>
    <PublishDraft value={draft}>{children}</PublishDraft>
  </LobbySession>;
}

function Shell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useMediaQuery('(max-width: 767px)');
  const [appearance, setAppearance] = useState<Appearance>(() => initialAppearance());
  const hasLocalAppearance = useRef(readStoredAppearance() !== null);
  const changeAppearance = (next: Appearance) => {
    hasLocalAppearance.current = true;
    setAppearance(next);
    writeStoredAppearance(next);
  };
  const { saveTheme } = useThemeSave();

  const { data, error, loading, refetch } = useOperationQuery<{
    viewer: Viewer; settingsPage: { feedbackEntryLabel: string };
  }>('AppViewerQuery');
  const fetchedViewer = data?.viewer ?? null;
  // In-page session expiry: a page that loaded signed in keeps its
  // last signed-in viewer (routes and form state stay mounted) and
  // prompts for re-login in place, instead of swapping to the
  // anonymous shell mid-edit. Three signals feed the prompt: a
  // loginRequired verdict from any operation (transport), a shell
  // refetch that comes back anonymous, and a throttled session
  // check when the tab regains focus. Intentional sign-out is a
  // full reload, so it never trips this.
  const lastSignedInViewer = useRef<Viewer | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const sessionExpiredRef = useRef(false);
  sessionExpiredRef.current = sessionExpired;
  const viewer = fetchedViewer?.user || !lastSignedInViewer.current
    ? fetchedViewer
    : lastSignedInViewer.current;
  useEffect(() => {
    if (fetchedViewer?.user) {
      lastSignedInViewer.current = fetchedViewer;
      setSessionExpired(false);
    } else if (fetchedViewer && lastSignedInViewer.current) {
      setSessionExpired(true);
    }
  }, [fetchedViewer]);
  useEffect(() => onSessionExpired(() => {
    if (lastSignedInViewer.current) setSessionExpired(true);
  }), []);
  const signedInUser = viewer?.user ?? null;
  useEffect(() => {
    if (!signedInUser) return;
    let active = true;
    let lastCheck = Date.now();
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      // While the prompt is up, a focus return is likely the member
      // coming back from the re-login window: check at once so a
      // restored session closes the prompt.
      if (!sessionExpiredRef.current && now - lastCheck < 60_000) return;
      lastCheck = now;
      executeRawQuery<{ viewer: { user: { discordId: string } | null } }>(
        'query SessionCheckQuery { viewer { user { discordId } } }',
      ).then((result) => {
        if (!active) return;
        if (result.viewer?.user && result.viewer.user.discordId !== signedInUser.discordId) {
          // A different cookie session must not inherit the old viewer or drafts.
          window.location.reload();
          return;
        }
        if (result.viewer) setSessionExpired(result.viewer.user === null);
      }).catch(() => { /* a failed check proves nothing; stay quiet */ });
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      active = false;
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [signedInUser]);
  const hostSlug = hostGuildSlug();
  // Lists can mount after one or more queries resolve. Wait for the rows
  // before restoring an offset, otherwise the loading view clamps it to 0.
  // Dialog entries overlay the same page and share its scroll position.
  const scrollKey: string = location.state?.carDialog?.originKey ?? location.state?.settings?.originKey ?? location.state?.lobbyDialog?.originKey ?? location.key;
  // Distinct visits to the same list must survive Back and Forward.
  const listOffsets = useRef(new Map<string, number>());
  useLayoutEffect(() => { listOffsets.current.clear(); }, [signedInUser?.discordId]);
  useLayoutEffect(() => {
    const mobile = document.querySelector('.mobile-scroll');
    if (mobile) mobile.scrollTop = 0;
    const params = new URLSearchParams(location.search);
    const tab = params.get('tab');
    // A specific ride link scrolls to its target inside LobbyPage.
    if (tab === 'lobby' && params.get('ride')) return;
    const slug = currentGuildSlug(location.pathname, hostSlug);
    const guildRoot = slug && location.pathname.replace(/\/$/, '') === (hostSlug ? '' : '/' + slug);
    let list: string | undefined;
    if (guildRoot) {
      if (!tab || tab === 'team') list = 'guild-team';
      else if (tab === 'reserved') list = 'guild-reserved';
    } else if (location.pathname === '/' && !hostSlug) {
      if (tab === 'guilds' || tab === 'find' || tab === 'my-cars' || tab === 'lobby') list = 'personal-' + tab;
      else if (tab === 'dex' && !params.get('boss')) list = 'personal-dex';
    }
    if (!list) return;
    const scroller = mobile ?? document.scrollingElement;
    if (!scroller) return;
    const target = mobile ?? window;
    const offsets = listOffsets.current;
    const saved = offsets.get(scrollKey);
    const remember = () => {
      offsets.set(scrollKey, scroller.scrollTop);
      // Replaced filters and discarded Forward entries are no longer reachable.
      if (offsets.size > 50) offsets.delete(offsets.keys().next().value!);
    };
    const restore = () => {
      if (!scroller.querySelector(`#${list}:not([aria-busy="true"])`)) return;
      observer.disconnect();
      scroller.scrollTop = saved ?? 0;
      target.addEventListener('scroll', remember);
    };
    const observer = new MutationObserver(restore);
    observer.observe(scroller, { childList: true, subtree: true, attributeFilter: ['aria-busy'] });
    restore();
    return () => {
      observer.disconnect();
      target.removeEventListener('scroll', remember);
    };
  }, [scrollKey, location.pathname, location.search, hostSlug, isMobile, signedInUser?.discordId]);

  // Guild subdomain: in-app links compose /{slug}/...; strip that
  // prefix back off so the address bar keeps the clean shapes.
  useEffect(() => {
    if (!hostSlug) return;
    const path = location.pathname;
    if (path === `/${hostSlug}` || path.startsWith(`/${hostSlug}/`)) {
      navigate((path.slice(hostSlug.length + 1) || '/') + location.search, { replace: true });
    }
  }, [hostSlug, location.pathname, location.search, navigate]);

  // Locale reconciliation: the server-stored preference is the truth;
  // align the mirror, and if this render's language differs from the
  // server's effective locale, refetch everything in the new language.
  const localeEmitGuard = useRef('');
  useEffect(() => {
    if (!viewer) return;
    const serverPref = viewer.myLocalePref ?? null;
    if (serverPref !== readPrefMirror()) writePrefMirror(serverPref);
    const sentCanonical = canonicalLocaleOf(lastSentLocaleTag() || 'zh-CN');
    if (viewer.myEffectiveLocale && viewer.myEffectiveLocale !== sentCanonical) {
      const guardKey = `${viewer.myEffectiveLocale}|${sentCanonical}`;
      if (localeEmitGuard.current !== guardKey) {
        localeEmitGuard.current = guardKey;
        emitLocaleChanged();
      }
    }
  }, [viewer]);

  // Theme reconciliation: keep the yy_theme_pref mirror aligned with
  // the server value, and seed the local appearance from it (glass ->
  // dark) until the member toggles appearance locally. Through the
  // session-confirmed guard (lib/theme.ts): a stale pre-save snapshot
  // landing late must not regress the mirror or the seeded
  // appearance. The DOM attribute is Astryx's (light/dark), never
  // the old glass marker.
  useEffect(() => {
    if (!viewer) return;
    const theme = syncThemeFromServer(viewer.myThemePref);
    if (!hasLocalAppearance.current) {
      setAppearance(appearanceForThemePref(theme));
    }
  }, [viewer]);

  // Shell appearance toggle: light/dark also save the account
  // theme (classic/glass) when signed in; system has no server
  // equivalent and stays local-only. The settings dialog saves
  // through its own picker and uses the local-only handler.
  // Guarded for the same reason: the rollback / no-op truth must be
  // the confirmed save, not a stale snapshot that landed after it.
  const serverTheme = guardedServerThemePref(viewer?.myThemePref);
  const changeAppearanceAndSave = (next: Appearance) => {
    changeAppearance(next);
    if (!viewer?.user || next === 'system') return;
    const theme = next === 'dark' ? 'glass' : 'classic';
    if (theme === serverTheme) return;
    saveTheme(theme, {
      rollbackTo: serverTheme,
      onConfirmed: () => refetch(),
      onFailed: () => changeAppearance(appearanceForThemePref(serverTheme)),
    });
  };

  // Remember the selected guild so / can land back in it. Only a
  // guild the viewer actually belongs to is recorded: visiting a
  // guild they are not a member of must not become their landing.
  useEffect(() => {
    if (!viewer?.user) return;
    const slug = currentGuildSlug(location.pathname, hostSlug);
    if (slug && viewer.guilds.some((guild) => guild.slug === slug)) {
      writeLastGuildSlug(slug);
    }
  }, [viewer, location.pathname, hostSlug]);

  const [leaving, setLeaving] = useState(false);
  const logout = async () => {
    setLeaving(true);
    try {
      await fetch('/auth/logout', { method: 'POST', credentials: 'include' });
    } catch { /* return to the landing page either way */ }
    // Full reload, not an SPA navigate + refetch: until the refetch
    // lands the shell still holds the signed-in viewer, and / would
    // render that stale viewer's personal home instead of the
    // landing page.
    window.location.href = '/';
  };

  if (!viewer) {
    return (
      <Theme theme={appTheme} mode={appearance}>
        <Page title="" contentWidth={760}>
          {error && !loading ? <ShellError /> : <LoadingRows />}
        </Page>
      </Theme>
    );
  }

  const user = viewer.user;
  const loginGate = <LoginGate viewer={viewer} returnTo={location.pathname + location.search} />;
  const guildLogin = <LoginGate viewer={viewer} returnTo={location.pathname + location.search} guild />;
  const guildRoute = (slug: string, carId?: string) => (
    user ? <GuildPage key={slug} viewer={viewer} slug={slug} carId={carId} /> : guildLogin
  );
  const adminRoute = (slug: string) => (
    user ? <GuildAdminPage key={slug} viewer={viewer} slug={slug} /> : guildLogin
  );
  const reportRoute = (slug: string, carId: string) => (
    user ? <CombatReportPage key={slug} viewer={viewer} slug={slug} carId={carId} /> : guildLogin
  );

  // Landing guild (last selected, else first): no longer a
  // redirect target — signed-in / is the personal home — but the
  // shell nav and switcher still follow it on platform pages so
  // guild sections stay one click away.
  const landingSlug = user
    ? resolveLandingGuildSlug(viewer.guilds, readLastGuildSlug())
    : null;

  const params = new URLSearchParams(location.search);
  const tab = params.get('tab');
  const mine = tab === 'lobby' && params.get('mine') === '1';
  const routes = (
    <Routes>
      <Route
        path="/"
        element={hostSlug
          ? guildRoute(hostSlug)
          : mine && !user
            ? <LoginGate viewer={viewer} title={myPublicSquadsLabel()} returnTo={personalLoginReturn(location.search)} />
          : !user && (tab === 'guilds' || tab === 'find')
            ? <LoginGate viewer={viewer} title={personalLabels().guilds} guild directory returnTo="/?tab=guilds" />
          : user && tab === 'find'
            ? <Navigate to="/?tab=guilds" replace />
          : tab === 'lobby'
            ? <LobbyPage key={JSON.stringify([user?.discordId, mine])} viewer={viewer} mine={mine} />
          : user
            ? tab && ['logs','dex','gear','my-cars','guilds'].includes(tab)
              ? <PersonalHomePage key={JSON.stringify([user.discordId, tab])} viewer={viewer} />
              : <PersonalIndex key={user.discordId} viewer={viewer}
                  feedbackLabel={data?.settingsPage?.feedbackEntryLabel} tab={tab === 'tools' || tab === 'account' ? tab : 'home'} />
            : <HubPage title={isMobile ? viewer.siteTitle : personalLabels().home} viewer={viewer} onViewerChanged={refetch} />}
      />
      {hostSlug ? (
        <>
          <Route path="/car/:carId" element={<HostCarRoute render={(carId) => guildRoute(hostSlug, carId)} />} />
          <Route path="/car/:carId/report" element={<HostCarRoute render={(carId) => reportRoute(hostSlug, carId)} />} />
          <Route path="/admin" element={adminRoute(hostSlug)} />
          <Route
            path="/recruit"
            element={<RecruitPage viewer={viewer} onViewerChanged={refetch} />}
          />
        </>
      ) : null}
      <Route path="/settings" element={user ? <SettingsLanding /> : loginGate} />
      <Route
        path="/recruit"
        element={<RecruitPage viewer={viewer} onViewerChanged={refetch} />}
      />
      <Route path="/terms" element={<LegalPage viewer={viewer} kind="TERMS" />} />
      <Route path="/privacy" element={<LegalPage viewer={viewer} kind="PRIVACY" />} />
      <Route path="/b/:code" element={<BuildSharePage viewer={viewer} />} />
      <Route path="/s/:code" element={<CarSharePage viewer={viewer} />} />
      <Route
        path="/create"
        element={user
          ? <CreateGuildPage viewer={viewer} />
          : <LoginGate viewer={viewer} returnTo="/create" />}
      />
      <Route path="/gear" element={<Navigate to={personalLoginReturn(location.search, 'gear')} replace />} />
      {/* Personal sect/dex are personal-home tabs (same ?tab=
          section method as guild mode), no guild context. */}
      <Route path="/sect" element={<Navigate to={personalLoginReturn(location.search, 'gear')} replace />} />
      <Route path="/dex" element={<Navigate to={personalLoginReturn(location.search, 'dex')} replace />} />
      <Route path="/:slug/car/:carId" element={<SlugCarRoute render={guildRoute} />} />
      <Route path="/:slug/car/:carId/report" element={<SlugCarRoute render={reportRoute} />} />
      <Route path="/:slug/admin" element={<SlugRoute render={adminRoute} />} />
      <Route path="/:slug/recruit" element={<SlugRoute render={(slug) => (
        <Navigate to={`/recruit?guild=${encodeURIComponent(slug)}`} replace />
      )} />} />
      <Route path="/:slug" element={<SlugRoute render={(slug) => guildRoute(slug)} />} />
    </Routes>
  );

  const openLegal = (path: string) => navigate(path, { state: { personalLink: true } });
  const footer = viewer.footerDisclaimerText ? (
    <VStack gap={2} hAlign="center" className="site-footer">
      <Text type="supporting" color="secondary" justify="center">
        {viewer.footerDisclaimerText}
      </Text>
      <HStack gap={2} hAlign="center">
        <Button
          label={viewer.footerTermsLabel}
          variant="ghost"
          size="sm"
          onClick={() => { if (location.pathname !== '/terms') openLegal('/terms'); }}
        />
        <Button
          label={viewer.footerPrivacyLabel}
          variant="ghost"
          size="sm"
          onClick={() => { if (location.pathname !== '/privacy') openLegal('/privacy'); }}
        />
      </HStack>
    </VStack>
  ) : null;

  const path = location.pathname;
  const loginTarget = path === '/privacy'
    ? privacyLoginReturn(location.search, location.hash)
    : path === '/' && !hostSlug && mine ? personalLoginReturn(location.search) : path + location.search;
  // An unavailable link must never offer another guild's sections.
  const routeSlug = currentGuildSlug(path, hostSlug);
  const navGuild = viewer.guilds.find((guild) => guild.slug === (routeSlug ?? landingSlug)) ?? null;
  const inNavGuild = !!navGuild && routeSlug === navGuild.slug;
  const activePersonal = personalRoot(path, location.search, location.state?.fromHome);
  const navSections = navGuild
    ? ALL_SECTIONS
      .map((key) => ({
        key,
        label: sectionLabel(
          { ...navGuild, homeTabReservedLabel: viewer.personalNavReservedLabel }, key,
        ),
      }))
      .filter((t): t is { key: SectionKey; label: string } =>
        !!t.label && t.key !== location.state?.guildSectionUnavailable)
    : [];
  const activeSection: string = user && shellMode(path, hostSlug) === 'personal'
    ? activePersonal
    : inNavGuild && !path.endsWith('/admin')
      ? (tab && navSections.some(({ key }) => key === tab) ? tab : 'team')
      : '';
  // Compare the rendered tab, including explicit defaults and trailing
  // slashes. Preserve the original entry and its query on a reselect.
  const navigateTab = (key: string, target: string) => {
    const [base] = target.split('?');
    const samePage = path.replace(/\/$/, '') === base.replace(/\/$/, '');
    const current = tab || (path === '/' && !hostSlug ? 'home' : 'team');
    const calculator = key === 'tools' && params.get('calculator') === 'quick';
    if (samePage && current === key && !calculator && !(key === 'lobby' && mine)) return;
    navigate(target);
  };
  const goSection = (key: SectionKey) => {
    if (navGuild) navigateTab(key, guildSectionPath(navGuild.slug, key, hostSlug));
  };
  // Personal navigation owns the guild directory. Inside a guild,
  // keep its local sections and a visible way back to the directory.
  const mode = user ? shellMode(path, hostSlug) : 'guild';
  const labels = personalLabels();
  const personalNav = [
    { key: 'home', label: labels.home, icon: HomeIcon },
    { key: 'tools', label: labels.tools, icon: BookOpenIcon },
    { key: 'lobby', label: viewer.personalNavFindLabel, icon: GlobeAltIcon },
    { key: 'guilds', label: labels.guilds, icon: UserGroupIcon },
    { key: 'account', label: labels.account, icon: UserCircleIcon },
  ].map(item => ({ ...item, go: () => navigateTab(item.key, item.key === 'home' ? '/' : '/?tab=' + item.key) }));


  const guildHeader = user && mode === 'guild' ? (
    <HStack gap={1} vAlign="center">
      {!hostSlug && path.split('/').filter(Boolean).length === 1 && <ParentButton fallback="/?tab=guilds" />}
      <StackItem size="fill">
        <GuildSwitcher viewer={viewer} path={path} hostSlug={hostSlug}
          navigate={(to, options) => navigate(to, {
            ...options,
            // Switching guilds replaces the scope. Recruitment and creation
            // push a page and must return to this exact guild section.
            state: !options?.replace
              ? { personalLink: true, fromGuild: routeSlug }
              : to !== '/' && location.state?.personalLink ? { personalLink: true } : null,
          })} fallbackGuild={navGuild} />
      </StackItem>
    </HStack>
  ) : null;

  // Administration owns its back action and section navigation. Keep the
  // session providers without a second guild sidebar or bottom bar.
  const adminLayer = user && routeSlug && path.replace(/\/$/, '') === (hostSlug ? '/admin' : `/${routeSlug}/admin`);
  const shell = adminLayer ? (
    <div style={{ height: '100dvh', background: 'var(--color-background-body)', boxSizing: 'border-box', paddingBlock: 'env(safe-area-inset-top) env(safe-area-inset-bottom)' }}>
      {routes}
    </div>
  ) : (
      <AppShell
        height={isMobile ? 'fill' : 'auto'}
        contentPadding={0}
        variant="elevated"
        sideNav={(
          <SideNav
            className="app-sidenav"
            resizable={{ defaultWidth: 248, minWidth: 232, maxWidth: 280 }}
            header={guildHeader ?? (
              <SideNavHeading
                heading={viewer.siteTitle}
                headingHref="/"
                icon={(
                  <GuildMark name={viewer.siteSealText} />
                )}
              />
            )}
            footer={user ? (
              <VStack gap={1} className="sidebar-footer">
                <ProfileButton
                  user={user}
                  label={viewer.userBarSettingsLabel}
                  displayName={mode === 'guild'
                    ? navGuild?.viewerNick?.trim() || user.name
                    : user.name}
                />
                <Button
                  label={leaving ? viewer.userBarLoggingOutLabel : viewer.userBarLogoutLabel}
                  variant="ghost"
                  size="sm"
                  width="100%"
                  className="sidebar-footer-btn"
                  icon={<Icon icon={ArrowRightOnRectangleIcon} size="sm" />}
                  isDisabled={leaving}
                  isLoading={leaving}
                  onClick={() => { void logout(); }}
                />
              </VStack>
            ) : path === '/' && !hostSlug ? null : (
              <Button
                label={viewer.loginButtonLabel}
                variant="primary"
                size="md"
                width="100%"
                href={loginHref(loginTarget)}
              />
            )}
            footerIcons={(
              /* Appearance switch in the footer icon bar. Glyph
                 labels stay as the accessible names: no backend copy
                 field names the three appearances yet, and the group
                 label reuses the nearest shell field. */
              <SegmentedControl
                label={viewer.userBarSettingsLabel}
                value={appearance}
                onChange={(value) => {
                  if (isAppearance(value)) changeAppearanceAndSave(value);
                }}
                size="sm"
                layout="fill"
                className="sidebar-appearance"
              >
                <SegmentedControlItem
                  value="light"
                  label="☀"
                  isLabelHidden
                  icon={<Icon icon={SunIcon} size="sm" />}
                />
                <SegmentedControlItem
                  value="dark"
                  label="☾"
                  isLabelHidden
                  icon={<Icon icon={MoonIcon} size="sm" />}
                />
                <SegmentedControlItem
                  value="system"
                  label="◐"
                  isLabelHidden
                  icon={<Icon icon={ComputerDesktopIcon} size="sm" />}
                />
              </SegmentedControl>
            )}
          >
            <div className="sidebar-nav" data-mode={mode}>
              {user && mode === 'personal' ? (
                <div className="sidebar-guild-nav">
                  {personalNav.map((item) => (
                    <SideNavItem
                      key={item.key}
                      label={item.label}
                      icon={<Icon icon={item.icon} size="sm" color="inherit" />}
                      isSelected={activePersonal === item.key}
                      onClick={item.go}
                    />
                  ))}
                </div>
              ) : navGuild && navSections.length > 0 ? (
                <div className="sidebar-guild-nav">
                  {navSections.map((section) => (
                    <SideNavItem
                      key={section.key}
                      label={section.label}
                      icon={(
                        <Icon icon={SECTION_ICONS[section.key]} size="sm" color="inherit" />
                      )}
                      isSelected={activeSection === section.key}
                      onClick={() => goSection(section.key)}
                    />
                  ))}
                  {navGuild.homeAdminLabel ? (
                    <SideNavItem
                      label={navGuild.homeAdminLabel}
                      icon={<Icon icon={Cog6ToothIcon} size="sm" color="inherit" />}
                      isSelected={inNavGuild && path.endsWith('/admin')}
                      onClick={() => {
                        if (inNavGuild && path.endsWith('/admin')) return;
                        navigate(`${hostSlug === navGuild.slug ? '' : `/${navGuild.slug}`}/admin`, {
                          state: { guildLink: true },
                        });
                      }}
                    />
                  ) : null}
                </div>
              ) : null}
            </div>
          </SideNav>
        )}
      >
        {isMobile ? (
          <VStack gap={0} height="100%" className="mobile-scope">
            {guildHeader && <div className="mobile-switcher-bar">{guildHeader}</div>}
            <StackItem
              size="fill"
              isScrollable
              className={user ? 'mobile-scroll' : 'mobile-scroll mobile-scroll-notab'}
            >
              {routes}
              {footer}
            </StackItem>
            {user && (mode === 'personal' || navSections.length > 0) ? (
              <>
                <span className="glass-edge glass-edge-bottom" aria-hidden="true" />
                <VStack gap={0} className="glass-tabbar">
                  <TabList
                    value={activeSection}
                    onChange={(value) => {
                      const personal = personalNav.find((item) => item.key === value);
                      if (mode === 'personal' && personal) personal.go();
                      else if (isSectionKey(value)) goSection(value);
                    }}
                    size="md"
                    layout="fill"
                    edge="bleed"
                  >
                    {mode === 'personal'
                      ? personalNav
                        .map((item) => (
                          <Tab
                            key={item.key}
                            value={item.key}
                            label={item.label}
                            icon={<Icon icon={item.icon} size="sm" />}
                          />
                        ))
                      : navSections
                        .filter((section) => (
                          (PRIMARY_SECTIONS as readonly string[]).includes(section.key)
                        ))
                        .map((section) => (
                          <Tab
                            key={section.key}
                            value={section.key}
                            label={section.label}
                            icon={(
                              <Icon icon={SECTION_ICONS[section.key]} size="sm" />
                            )}
                          />
                        ))}
                  </TabList>
                </VStack>
              </>
            ) : null}
          </VStack>
        ) : (
          // One wrapper child, not routes + footer as siblings: the
          // shell's LayoutContent (overflow clip, height 100%) sizes
          // to the routed Page alone (its Layout is minHeight 100%),
          // so a sibling footer landed below the scrollable area,
          // clipped and unreachable. Inside a plain wrapper the
          // column height is routes + footer and the page scrolls
          // to it. Mobile already scrolls its own StackItem.
          <div>
            {routes}
            {footer}
          </div>
        )}
      </AppShell>
  );
  return (
    <Theme theme={appTheme} mode={appearance}>
      {sessionExpired && user ? (
        <SessionExpiredDialog
          viewer={viewer}
          returnTo={loginTarget}
          onDismiss={() => setSessionExpired(false)}
        />
      ) : null}
      {user ? (
        <SettingsHost
          user={user}
          unknownErrorText={viewer.commonUnknownErrorText}
          logoutLabel={viewer.userBarLogoutLabel}
          loggingOutLabel={viewer.userBarLoggingOutLabel}
          leaving={leaving}
          sessionExpired={sessionExpired}
          onLogout={() => { void logout(); }}
          termsLabel={viewer.footerTermsLabel}
          privacyLabel={viewer.footerPrivacyLabel}
          onOpenLegal={openLegal}
          serverTheme={serverTheme}
          onAppearanceChange={changeAppearance}
          onThemeConfirmed={refetch}
        >
          <LobbyDraftProvider key={user.discordId}>{shell}</LobbyDraftProvider>
        </SettingsHost>
      ) : shell}
    </Theme>
  );
}

// Section glyphs for the shell nav (sidebar + mobile tab bar).
const SECTION_ICONS: Record<SectionKey, typeof UserGroupIcon> = {
  team: UserGroupIcon,
  reserved: UsersIcon,
  allies: LinkIcon,
  insights: ChartBarIcon,
};

// Bottom-left personal row (marcus ruling 2026-12-27): avatar +
// Discord name replaces the settings gear; clicking yourself
// opens the settings dialog. The backend settings label stays as
// the accessible name so the destination is still announced.
function ProfileButton({ user, label, displayName }: {
  user: ViewerUser; label: string; displayName?: string;
}) {
  const { openSettings } = useSettingsHost();
  return (
    <button
      type="button"
      className="sidebar-profile"
      aria-label={label}
      onClick={() => openSettings()}
    >
      <Avatar
        name={user.name}
        src={user.avatar ?? undefined}
        shape="circle"
        size={28}
        tooltip={false}
        className={avatarToneClass(user.discordId)}
      />
      <span className="sidebar-profile-name">{displayName ?? user.name}</span>
      <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
    </button>
  );
}

function ShellError() {
  const [text, setText] = useState<ChromeText | null>(null);
  useEffect(() => {
    loadChromeText().then(setText).catch(() => {});
  }, []);
  if (!text) return <LoadingRows />;
  return (
    <VStack gap={3}>
      <ErrorBanner title={fill(text.renderErrorTemplate, { message: '' })} />
      <Text color="secondary">{text.renderErrorHint}</Text>
      <Button
        label={text.backToHubLabel}
        variant="primary"
        size="md"
        onClick={() => { window.location.href = '/'; }}
      />
    </VStack>
  );
}

function SlugRoute({ render }: { render: (slug: string) => ReactNode }) {
  const { slug = '' } = useParams();
  return <>{render(slug)}</>;
}

function SlugCarRoute({ render }: { render: (slug: string, carId: string) => ReactNode }) {
  const { slug = '', carId = '' } = useParams();
  return <>{render(slug, carId)}</>;
}

function HostCarRoute({ render }: { render: (carId: string) => ReactNode }) {
  const { carId = '' } = useParams();
  return <>{render(carId)}</>;
}
