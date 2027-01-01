import { FeedbackDraftProvider } from '../../packages/feedbackDraft';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { relayEnvironment, setRelayViewer } from './relay';
import { fetchViewer, type DiscordUser, type GuildItem, type HomeRecruitData, type SiteText } from './api';
import { getToken, setToken } from './storage';
import { logout as authLogout } from './auth';
import { invalidatePushSession, startPushSession, unregisterCurrentPushToken } from './push';
import { emitLocaleChanged, initLocaleMirror, onLocaleChanged, readPrefMirror, writePrefMirror } from './locale';
import { resolveThemeVariant, type ThemeVariant } from './theme';
import { isUpdateRequiredError } from './updateRequired';
type SessionState = {
  failure: 'offline' | 'update' | null;
  ready: boolean;
  user: DiscordUser | null;
  guilds: GuildItem[];
  homeRecruit: HomeRecruitData | null;
  text: SiteText;
  // Account chrome theme (Viewer.myThemePref, resolved server-side;
  // 'classic' until a viewer load says otherwise, and for anonymous).
  themePref: ThemeVariant;
  // Immediate local application after Profile saves a new theme; the
  // next viewer refresh reconciles with the server value regardless.
  setThemePref: (v: ThemeVariant) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<SessionState>({
  failure: null, ready: false, user: null, guilds: [], homeRecruit: null, text: {},
  themePref: 'classic', setThemePref: () => {},
  refresh: async () => {}, signOut: async () => {},
});

export function useSession() { return useContext(Ctx); }

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [environment, setEnvironment] = useState(relayEnvironment);
  const [failure, setFailure] = useState<SessionState['failure']>(null);
  const generation = React.useRef(0);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<DiscordUser | null>(null);
  const [guilds, setGuilds] = useState<GuildItem[]>([]);
  const [homeRecruit, setHomeRecruit] = useState<HomeRecruitData | null>(null);
  const [text, setText] = useState<SiteText>({});
  const [themePref, setThemePrefState] = useState<ThemeVariant>('classic');
  const setThemePref = useCallback((v: ThemeVariant) => setThemePrefState(v), []);

  const refresh = useCallback(async () => {
    const request = ++generation.current;
    try {
      const token = await getToken();
      const v = await fetchViewer();
      if (generation.current !== request) return;
      setFailure(null);
      setText(v.text);
      if (!token || !v.user) {
        invalidatePushSession();
        if (token) await setToken(null);
        if (generation.current !== request) return;
        setEnvironment(setRelayViewer(null));
        setUser(null); setGuilds([]); setHomeRecruit(null);
        setThemePrefState('classic');
        return;
      }
      setEnvironment(setRelayViewer(v.user.discordId));
      setUser(v.user); setGuilds(v.guilds); setHomeRecruit(v.homeRecruit);
      // Theme reconciliation: the server-stored account preference is
      // the truth (same pattern as localePref below).
      setThemePrefState(resolveThemeVariant(v.themePref));
      // Valid session -> silently sync the app push token (skips internally when permission/platform is unsupported)
      void startPushSession(v.user.discordId);
      // Locale reconciliation: server storage is the truth; when the local
      // mirror differs, align to the server and trigger one full-tree refetch
      // (the relay layer subscribes to the same event).
      if (v.localePref !== undefined && v.localePref !== readPrefMirror()) {
        writePrefMirror(v.localePref);
        emitLocaleChanged();
      }
    } catch (err) {
      if (generation.current === request) setFailure(isUpdateRequiredError(err) ? 'update' : 'offline');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await initLocaleMirror().catch(() => {});
      if (!cancelled) await refresh();
      if (!cancelled) setReady(true);
    })();
    return () => { cancelled = true; };
  }, [refresh]);

  // Locale switch (fired after Profile saves): viewer data is refetched in the new locale to align
  useEffect(() => onLocaleChanged(() => { void refresh(); }), [refresh]);

  const signOut = useCallback(async () => {
    // Unregister the push token first (the mutation needs the current session), then clear the local session
    generation.current++;
    setFailure(null);
    await unregisterCurrentPushToken();
    await authLogout();
    setEnvironment(setRelayViewer(null));
    setUser(null); setGuilds([]); setHomeRecruit(null);
    // Signed out = anonymous, whose effective theme is classic.
    setThemePrefState('classic');
  }, []);

  const value = useMemo(
    () => ({ failure, ready, user, guilds, homeRecruit, text, themePref, setThemePref, refresh, signOut }),
    [failure, ready, user, guilds, homeRecruit, text, themePref, setThemePref, refresh, signOut],
  );
  return (
    <Ctx.Provider value={value}>
      <RelayEnvironmentProvider environment={environment}>
        <FeedbackDraftProvider owner={user?.discordId}>{children}</FeedbackDraftProvider>
      </RelayEnvironmentProvider>
    </Ctx.Provider>
  );
}
