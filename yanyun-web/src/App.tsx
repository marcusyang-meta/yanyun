// Astryx app shell + routing. AppViewerQuery is the shell fetch:
// viewer.user null means the login gate (landing at /, login card on
// member routes), exactly the disposition of the Relay AppRoot this
// replaces. Route shapes keep parity with production, including the
// guild-host (subdomain) variants and the legacy redirects. There
// is no "my guilds" nav entry anywhere (marcus ruling 2026-12-27):
// the header guild switcher covers switching, so / lands a member
// in their last selected guild (else their first) and the hub page
// renders only when no guild is selected — signed out (landing) or
// signed in with no guilds yet (onboarding + create).
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate, useParams,
} from 'react-router-dom';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Text } from '@astryxdesign/core/Text';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Theme } from '@astryxdesign/core/theme';
import {
  ArrowRightOnRectangleIcon, BookOpenIcon, ChevronRightIcon, ComputerDesktopIcon,
  MoonIcon, PlusIcon, ShieldCheckIcon, SunIcon, UserGroupIcon,
} from '@heroicons/react/24/outline';
import {
  BookOpenIcon as BookOpenSolidIcon,
  ShieldCheckIcon as ShieldCheckSolidIcon,
} from '@heroicons/react/24/solid';
import { useOperationQuery } from './lib/graphql';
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
import { GuildSwitcher, currentGuildSlug } from './astryx/GuildSwitcher';
import { avatarToneClass } from './astryx/avatarTone';
import type { ViewerUser } from './lib/user';
import { HubPage, LoginGate, loginHref } from './astryx/HubPage';
import { BuildSharePage, CarSharePage, LegalPage } from './astryx/PublicPages';
import { CreateGuildPage } from './astryx/CreateGuildPage';
import { GuildAdminPage } from './astryx/admin/GuildAdminPage';
import { SettingsHost, useSettingsHost } from './astryx/account/SettingsDialog';
import { useThemeSave } from './lib/useThemeSave';
import { GuildPage } from './astryx/guild/GuildPage';
import { CombatReportPage } from './astryx/guild/CombatReport';
import { ErrorBanner, LoadingRows, Page } from './astryx/shared';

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

  const { data, error, loading, refetch } = useOperationQuery<{ viewer: Viewer }>('AppViewerQuery');
  const viewer = data?.viewer ?? null;
  const hostSlug = hostGuildSlug();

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
    // redirect that stale viewer straight back into their guild,
    // where the refreshed anonymous viewer meets a login gate
    // instead of the landing page.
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
  const guildRoute = (slug: string, carId?: string) => (
    user ? <GuildPage viewer={viewer} slug={slug} carId={carId} /> : loginGate
  );
  const adminRoute = (slug: string) => (
    user ? <GuildAdminPage viewer={viewer} slug={slug} /> : loginGate
  );
  const reportRoute = (slug: string, carId: string) => (
    user ? <CombatReportPage viewer={viewer} slug={slug} carId={carId} /> : loginGate
  );

  // Default landing: a member with guilds goes straight into the
  // last selected one (else their first) — the switcher in the
  // corner is how they change guilds, so no picker page is needed.
  // The hub renders only with no guild to land in: signed out, or
  // signed in with no guilds yet (onboarding + create + recruit).
  const landingSlug = user
    ? resolveLandingGuildSlug(viewer.guilds, readLastGuildSlug())
    : null;

  const routes = (
    <Routes>
      <Route
        path="/"
        element={hostSlug
          ? guildRoute(hostSlug)
          : landingSlug
            ? <Navigate to={`/${landingSlug}`} replace />
            : <HubPage viewer={viewer} onViewerChanged={refetch} />}
      />
      {hostSlug ? (
        <>
          <Route path="/car/:carId" element={<HostCarRoute render={(carId) => guildRoute(hostSlug, carId)} />} />
          <Route path="/car/:carId/report" element={<HostCarRoute render={(carId) => reportRoute(hostSlug, carId)} />} />
          <Route path="/admin" element={adminRoute(hostSlug)} />
          <Route path="/recruit" element={<Navigate to="/" replace />} />
        </>
      ) : null}
      <Route path="/settings" element={<Navigate to="/" replace />} />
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
      <Route path="/gear" element={<Navigate to="/" replace />} />
      <Route path="/:slug/car/:carId" element={<SlugCarRoute render={guildRoute} />} />
      <Route path="/:slug/car/:carId/report" element={<SlugCarRoute render={reportRoute} />} />
      <Route path="/:slug/admin" element={<SlugRoute render={adminRoute} />} />
      <Route path="/:slug/recruit" element={<Navigate to="/" replace />} />
      <Route path="/:slug" element={<SlugRoute render={(slug) => guildRoute(slug)} />} />
    </Routes>
  );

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
          onClick={() => navigate('/terms')}
        />
        <Button
          label={viewer.footerPrivacyLabel}
          variant="ghost"
          size="sm"
          onClick={() => navigate('/privacy')}
        />
      </HStack>
    </VStack>
  ) : null;

  const path = location.pathname;
  const primaryTab = path === '/create'
    ? 'create'
    : path === '/terms'
      ? 'terms'
      : path === '/privacy'
        ? 'privacy'
        : '';

  const shell = (
      <AppShell
        height={isMobile ? 'fill' : 'auto'}
        contentPadding={0}
        variant="elevated"
        sideNav={(
          <SideNav
            className="app-sidenav"
            resizable={{ defaultWidth: 248, minWidth: 232, maxWidth: 280 }}
            header={user ? (
              /* Signed in, the corner is the guild switcher: it
                 names the selected guild and drops down to every
                 guild they belong to (plus create, which leaves
                 for the separate /create page). Personal info is
                 the footer row below, not part of this corner. */
              <GuildSwitcher
                viewer={viewer}
                path={path}
                hostSlug={hostSlug}
                navigate={navigate}
              />
            ) : (
              /* Signed out there is no guild to select: brand
                 lockup only, doubling as the hub link. */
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
                <ProfileButton user={user} label={viewer.userBarSettingsLabel} />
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
            ) : (
              <Button
                label={viewer.loginButtonLabel}
                variant="primary"
                size="md"
                width="100%"
                href={loginHref(path + location.search)}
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
            <div className="sidebar-nav">
              {/* No guild-collection row in the rail body: guild
                  destinations live in the header switcher dropdown,
                  and a "my guilds" entry would only duplicate it
                  (marcus ruling 2026-12-27). */}
              {/* Legal links are utility destinations, not a feature
                  group: header hidden (the landing slogan that used
                  to title this section stays on the landing), rows
                  one size down, anchored above the footer. */}
              <SideNavSection
                title={viewer.landingFeaturesTitle}
                isHeaderHidden
                className="sidebar-legal"
              >
                <SideNavItem
                  label={viewer.footerTermsLabel}
                  size="sm"
                  icon={<Icon icon={BookOpenIcon} size="sm" color="inherit" />}
                  selectedIcon={<Icon icon={BookOpenSolidIcon} size="sm" color="inherit" />}
                  isSelected={path === '/terms'}
                  onClick={() => navigate('/terms')}
                />
                <SideNavItem
                  label={viewer.footerPrivacyLabel}
                  size="sm"
                  icon={<Icon icon={ShieldCheckIcon} size="sm" color="inherit" />}
                  selectedIcon={<Icon icon={ShieldCheckSolidIcon} size="sm" color="inherit" />}
                  isSelected={path === '/privacy'}
                  onClick={() => navigate('/privacy')}
                />
              </SideNavSection>
            </div>
          </SideNav>
        )}
      >
        {isMobile ? (
          <VStack gap={0} height="100%" className="mobile-scope">
            {user ? (
              /* Mobile has no rail, so the guild switcher gets a
                 top bar of its own: same corner, same dropdown
                 (bottom-sheet presentation on touch). */
              <div className="mobile-switcher-bar">
                <GuildSwitcher
                  viewer={viewer}
                  path={path}
                  hostSlug={hostSlug}
                  navigate={navigate}
                />
              </div>
            ) : null}
            <StackItem size="fill" isScrollable className="mobile-scroll">
              {routes}
              {footer}
            </StackItem>
            <span className="glass-edge glass-edge-bottom" aria-hidden="true" />
            <VStack gap={0} className="glass-tabbar">
              <TabList
                value={primaryTab}
                onChange={(value) => {
                  // 'profile' never reaches here: ProfileTab opens
                  // the dialog from its own onClick and stops the
                  // selection — settings is a dialog, not a route,
                  // so the tab is never the selected one. There is
                  // no hub tab either: guild switching is the top
                  // switcher bar, same as the desktop corner.
                  if (value === 'create') {
                    if (user) navigate('/create');
                    else window.location.href = loginHref(path + location.search);
                  } else if (value === 'terms') navigate('/terms');
                  else if (value === 'privacy') navigate('/privacy');
                }}
                size="md"
                layout="fill"
                edge="bleed"
              >
                <Tab
                  value="create"
                  label={user ? viewer.pickerCreateGuildLabel : viewer.loginButtonLabel}
                  icon={<Icon icon={user ? PlusIcon : UserGroupIcon} size="sm" />}
                />
                <Tab
                  value="terms"
                  label={viewer.footerTermsLabel}
                  icon={<Icon icon={primaryTab === 'terms' ? BookOpenSolidIcon : BookOpenIcon} size="sm" />}
                />
                <Tab
                  value="privacy"
                  label={viewer.footerPrivacyLabel}
                  icon={<Icon icon={primaryTab === 'privacy' ? ShieldCheckSolidIcon : ShieldCheckIcon} size="sm" />}
                />
                {/* Mobile personal entry: the sidebar footer row is
                    unreachable on mobile, so signed-in members get
                    themselves (avatar + Discord name) in the tab
                    bar; tapping opens the settings dialog.
                    Anonymous viewers keep the login tab instead. */}
                {user ? <ProfileTab user={user} label={viewer.userBarSettingsLabel} /> : null}
              </TabList>
            </VStack>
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
      {user ? (
        <SettingsHost
          user={user}
          unknownErrorText={viewer.commonUnknownErrorText}
          logoutLabel={viewer.userBarLogoutLabel}
          loggingOutLabel={viewer.userBarLoggingOutLabel}
          leaving={leaving}
          onLogout={() => { void logout(); }}
          serverTheme={serverTheme}
          onAppearanceChange={changeAppearance}
          onThemeConfirmed={refetch}
        >
          {shell}
        </SettingsHost>
      ) : shell}
    </Theme>
  );
}

// Bottom-left personal row (marcus ruling 2026-12-27): avatar +
// Discord name replaces the settings gear; clicking yourself
// opens the settings dialog. The backend settings label stays as
// the accessible name so the destination is still announced.
function ProfileButton({ user, label }: { user: ViewerUser; label: string }) {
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
      <span className="sidebar-profile-name">{user.name}</span>
      <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
    </button>
  );
}

// Mobile tab-bar twin of ProfileButton: yourself, not a gear.
// preventDefault keeps TabList from treating the tap as a tab
// selection (see the onChange note in Shell).
function ProfileTab({ user, label }: { user: ViewerUser; label: string }) {
  const { openSettings } = useSettingsHost();
  return (
    <Tab
      value="profile"
      label={user.name}
      aria-label={label}
      icon={(
        <Avatar
          name={user.name}
          src={user.avatar ?? undefined}
          shape="circle"
          size="xsm"
          tooltip={false}
          className={avatarToneClass(user.discordId)}
        />
      )}
      onClick={(event) => {
        event.preventDefault();
        openSettings();
      }}
    />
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
