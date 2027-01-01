import React, { Suspense, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { returnFromAccountPage } from '../accountReturn';
import { copy } from '../copy';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import { fetchQuery } from 'relay-runtime';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { appearanceForThemePref, resolveThemeVariant, type Appearance, type ThemeVariant, type Palette } from '../theme';
import { AsyncBoundary, LoadingView } from '../components/AsyncBoundary';
import { ProfilePageQuery } from '../documents';
import MyGoalList from './MyGoalList';
import {
  cancelAccountDeletionRemote,
  exportMyDataRemote,
  requestAccountDeletionRemote,
  resetCalendarFeedRemote,
  revokeAgentGrantRemote,
  updateMyLocale,
  updateMyTheme,
} from '../api';
import { runAccountAction } from '../auth';
import { emitLocaleChanged, writePrefMirror } from '../locale';
import { useSession } from '../session';
import type { documentsProfilePageQuery } from '../__generated__/documentsProfilePageQuery.graphql';
import { useAppearance, useTheme, useStyles } from '../appearance';

// Profile (same content and switch semantics as Web Profile; a push page
// on mobile): identity (avatar + nickname + Discord account) + locale
// preference (stored per account in users.locale_pref; follow-device +
// five languages), feedback and sign-out. All
// copy on this page comes from settingsPage / viewer shell fields per
// locale; this file holds no UI copy (language option labels are also
// backend settingsLang* fields).
// Switch flow mirrors Web: tapping first applies a local override (the
// control reflects it immediately) -> updateMyLocale -> on success,
// write the preference mirror, then fire the switch event; the relay
// layer refetches all registered queries with the new x-locale (incl.
// this page) and the UI switches language in place; once the server
// value catches up the override is dropped; on failure the override is
// dropped and the server error is shown.
export default function ProfileScreen({ embedded = false }: { embedded?: boolean }) {
  const s = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [epoch, setEpoch] = useState(0);
  return (
    <View style={s.root}>
      <AsyncBoundary key={epoch} onRetry={() => setEpoch((e) => e + 1)}>
        <Suspense fallback={<LoadingView />}>
          <ProfileInner topInset={embedded ? 0 : insets.top} bottomInset={insets.bottom} embedded={embedded} />
        </Suspense>
      </AsyncBoundary>
    </View>
  );
}

function ProfileInner({ topInset, bottomInset, embedded = false }: { topInset: number; bottomInset: number; embedded?: boolean }) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const router = useRouter();
  const { user, signOut, setThemePref } = useSession();
  const data = useLazyLoadQuery<documentsProfilePageQuery>(
    ProfilePageQuery, {}, { fetchPolicy: 'store-or-network' },
  );
  const page = data.settingsPage;
  const viewer = data.viewer;
  const [picked, setPicked] = useState<string | null>(null);
  const [inFlight, setInFlight] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  // Theme picker state (same override pattern as the locale picker):
  // a local pick applies immediately — including to the session theme,
  // so every chrome surface re-renders in the new variant at once —
  // and yields once the server value catches up; on failure it drops
  // and the session theme reverts to the server value.
  const [themePicked, setThemePicked] = useState<ThemeVariant | null>(null);
  const [themeInFlight, setThemeInFlight] = useState(false);
  const [themeError, setThemeError] = useState('');
  const [themeSaved, setThemeSaved] = useState(false);

  /* ---- My Data (account export / deletion) ---- */
  const environment = useRelayEnvironment();
  const [acctView, setAcctView] = useState<'main' | 'confirm'>('main');
  const [typedName, setTypedName] = useState('');
  const [acctBusy, setAcctBusy] = useState(false);
  const [acctError, setAcctError] = useState('');
  const [acctNotice, setAcctNotice] = useState('');
  const pendingDeletion = page?.accountPendingDeletion ?? null;
  // Freshness is judged against the moment this screen (re)loaded —
  // the mutations re-check the stamp server-side regardless.
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const authFresh = typeof page?.freshAuthAt === 'number'
    && (nowSec - page.freshAuthAt) <= 600;

  const refetchSelf = React.useCallback(() => {
    setNowSec(Math.floor(Date.now() / 1000));
    fetchQuery(environment, ProfilePageQuery, {}).toPromise().catch(() => {});
  }, [environment]);

  const account = useRef(user?.discordId);
  useLayoutEffect(() => {
    account.current = user?.discordId;
    return () => { account.current = undefined; };
  }, [user?.discordId]);
  const active = () => !!user && account.current === user.discordId;
  const freshness = { freshAuthAt: page?.freshAuthAt };
  const reauthHint = page?.accountReauthHint || viewer?.commonUnknownErrorText || '';

  const agents = page?.agentGrants;
  const [grantError, setGrantError] = useState('');
  const [revoked, setRevoked] = useState<string[]>([]);
  const grants = agents?.grants.filter(grant => !revoked.includes(grant.id)) ?? [];
  const revokeGrant = async (id: string) => {
    if (acctBusy) return;
    setGrantError('');
    setAcctBusy(true);
    try {
      const result = await runAccountAction(user?.discordId, active, () => revokeAgentGrantRemote(id), freshness);
      if (!active()) return;
      if (!result) { setGrantError(reauthHint); return; }
      if (!result.ok) { setGrantError(result.error || viewer?.commonUnknownErrorText || ''); return; }
      setRevoked(previous => [...previous, id]);
      refetchSelf();
    } catch {
      if (active()) setGrantError(viewer?.commonUnknownErrorText || '');
    } finally { setAcctBusy(false); }
  };

  const deliverExport = async (json: string, filename: string) => {
    try {
      const file = new File(Paths.cache, filename);
      file.create({ overwrite: true });
      file.write(json);
      if (await Sharing.isAvailableAsync()) {
        if (!active()) return;
        await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: filename });
        return;
      }
    } catch { /* fall through to the plain text share below */ }
    if (active()) await Share.share({ message: json });
  };

  const doExport = async () => {
    if (acctBusy) return;
    setAcctError('');
    setAcctBusy(true);
    try {
      const payload = await runAccountAction(user?.discordId, active, exportMyDataRemote, freshness);
      if (!payload) { setAcctError(reauthHint); return; }
      if (payload.ok && payload.json) {
        refetchSelf();
        await deliverExport(payload.json, payload.filename || 'yanyun-data-export.json');
      } else {
        setAcctError(payload.error || viewer?.commonUnknownErrorText || '');
      }
    } catch {
      setAcctError(viewer?.commonUnknownErrorText || '');
    } finally { setAcctBusy(false); }
  };

  const doRequestDeletion = async () => {
    if (acctBusy) return;
    setAcctError('');
    setAcctBusy(true);
    try {
      const payload = await runAccountAction(user?.discordId, active,
        () => requestAccountDeletionRemote(typedName), freshness);
      if (!payload) { setAcctError(reauthHint); return; }
      if (payload.ok) {
        setAcctView('main');
        setTypedName('');
        setAcctNotice(page?.accountDeletionRequestedText || '');
        refetchSelf();
      } else {
        setAcctError(payload.error || viewer?.commonUnknownErrorText || '');
      }
    } catch {
      setAcctError(viewer?.commonUnknownErrorText || '');
    } finally { setAcctBusy(false); }
  };

  // Calendar subscription: the member's own iCal feed URL with
  // copy + token reset. The URL is composed by the backend (token
  // lazy-minted on the settings read); copy goes to the clipboard
  // with the backend's copied text as the inline confirmation, and
  // reset rotates the token server-side, after which this page
  // refetches and shows the backend's reset-done text.
  const calFeed = page?.calendarFeed ?? null;
  const [calCopied, setCalCopied] = useState(false);
  const [calResetDone, setCalResetDone] = useState(false);
  const [calError, setCalError] = useState('');
  const [calBusy, setCalBusy] = useState(false);
  // A settings refresh may lag behind a successful rotation.
  const [rotation, setRotation] = useState<{ previous: string; next?: string }>();
  const feedUrl = calFeed?.calendarUrl;
  const copyUrl = rotation && rotation.previous === feedUrl ? rotation.next : feedUrl;
  const doCopyCalUrl = async () => {
    if (!copyUrl || calBusy || !active()) return;
    setCalBusy(true);
    setCalError('');
    setCalCopied(false);
    setCalResetDone(false);
    try {
      const copied = await Clipboard.setStringAsync(copyUrl, {
        android: { isSensitive: true }, ios: { localOnly: true },
      });
      if (copied) setCalCopied(true);
      else setCalError(viewer.commonUnknownErrorText);
    } catch {
      setCalError(viewer.commonUnknownErrorText);
    } finally { setCalBusy(false); }
  };
  const doResetCalUrl = async () => {
    if (!feedUrl || calBusy || !active()) return;
    setCalError('');
    setCalCopied(false);
    setCalResetDone(false);
    setCalBusy(true);
    try {
      const payload = await runAccountAction(user?.discordId, active, resetCalendarFeedRemote);
      if (payload?.ok) {
        setRotation({ previous: feedUrl, next: payload.calendarFeed?.calendarUrl });
        setCalResetDone(true);
        refetchSelf();
      } else {
        setCalError(payload?.error || viewer.commonUnknownErrorText);
      }
    } catch {
      setCalError(viewer.commonUnknownErrorText);
    } finally { setCalBusy(false); }
  };
  const confirmCalendarReset = () => {
    if (!calFeed || calBusy) return;
    Alert.alert(calFeed.calendarResetLabel, calFeed.calendarHintText, [
      { text: viewer.commonCancelLabel, style: 'cancel' },
      { text: calFeed.calendarResetLabel, style: 'destructive', onPress: () => void doResetCalUrl() },
    ]);
  };

  const doCancelDeletion = async () => {
    if (acctBusy) return;
    setAcctError('');
    setAcctBusy(true);
    try {
      const payload = await runAccountAction(user?.discordId, active, cancelAccountDeletionRemote);
      if (payload?.ok) {
        setAcctNotice(page?.accountDeletionCancelledText || '');
        refetchSelf();
      } else {
        setAcctError(payload?.error || viewer?.commonUnknownErrorText || '');
      }
    } catch {
      setAcctError(viewer?.commonUnknownErrorText || '');
    } finally { setAcctBusy(false); }
  };

  const serverTheme: ThemeVariant = resolveThemeVariant(page?.themePref);
  const currentTheme: ThemeVariant =
    themePicked !== null && themePicked !== serverTheme ? themePicked : serverTheme;

  const serverCurrent: string = page?.localePref ?? 'AUTO';
  // The local override applies only while it differs from the server value;
  // once the server catches up it yields automatically (render-phase
  // derivation, no effect writing state back).
  const current = picked !== null && picked !== serverCurrent ? picked : serverCurrent;

  const { appearance, setAppearance } = useAppearance();
  if (!page) return <LoadingView />;

  const options: { value: string; label: string }[] = [
    { value: 'AUTO', label: page.settingsAutoLabel },
    { value: 'zh-CN', label: page.settingsLangZhCnLabel },
    { value: 'zh-TW', label: page.settingsLangZhTwLabel },
    { value: 'en', label: page.settingsLangEnLabel },
    { value: 'es', label: page.settingsLangEsLabel },
    { value: 'fr', label: page.settingsLangFrLabel },
  ];

  const choose = async (value: string) => {
    if (inFlight || value === current) return;
    setPicked(value);
    setError('');
    setSaved(false);
    setInFlight(true);
    try {
      const payload = await updateMyLocale(value === 'AUTO' ? null : value);
      if (payload?.ok) {
        writePrefMirror(payload.localePref ?? null);
        emitLocaleChanged();
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      } else {
        setPicked(null);
        setError(payload?.error || viewer?.commonUnknownErrorText || '');
      }
    } catch {
      setPicked(null);
      setError(viewer?.commonUnknownErrorText || '');
    } finally { setInFlight(false); }
  };

  // Appearance (light/dark/system): local-only, stored on-device;
  // until picked it follows the account theme seed (glass -> dark,
  // classic -> light), the web rule. The picker shows the effective
  // choice so the seed is visible, not hidden state.
  const currentAppearance: Appearance = appearance ?? appearanceForThemePref(currentTheme);
  const appearanceOptions: { value: Appearance; label: string }[] = [
    { value: 'light', label: page.settingsAppearanceLightLabel },
    { value: 'dark', label: page.settingsAppearanceDarkLabel },
    { value: 'system', label: page.settingsAppearanceSystemLabel },
  ];

  const themeOptions: { value: ThemeVariant; label: string }[] = [
    { value: 'classic', label: page.settingsThemeClassicLabel },
    { value: 'glass', label: page.settingsThemeGlassLabel },
  ];

  const chooseTheme = async (value: ThemeVariant) => {
    if (themeInFlight || value === currentTheme) return;
    setThemePicked(value);
    setThemeError('');
    setThemeSaved(false);
    setThemeInFlight(true);
    // Apply immediately: the whole app's chrome follows the session theme.
    setThemePref(value);
    try {
      const payload = await updateMyTheme(value);
      if (payload?.ok) {
        setThemePref(resolveThemeVariant(payload.themePref ?? value));
        setThemeSaved(true);
        setTimeout(() => setThemeSaved(false), 2500);
        // Refetch this page so the server themePref catches up and the
        // local pick override yields (same store write-back as
        // refetchSelf, minus its fresh-auth clock reset).
        fetchQuery(environment, ProfilePageQuery, {}).toPromise().catch(() => {});
      } else {
        setThemePicked(null);
        setThemePref(serverTheme);
        setThemeError(payload?.error || viewer?.commonUnknownErrorText || '');
      }
    } catch {
      setThemePicked(null);
      setThemePref(serverTheme);
      setThemeError(viewer?.commonUnknownErrorText || '');
    } finally { setThemeInFlight(false); }
  };

  const doSignOut = async () => {
    if (loggingOut) return;
    account.current = undefined;
    setLoggingOut(true);
    await signOut();
    router.replace('/');
  };

  const Container: any = embedded ? View : ScrollView;
  return (
    <>
    <Container
      showsVerticalScrollIndicator={false}
      style={embedded ? { paddingTop: 12, paddingBottom: 32 } : undefined}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: 12 + topInset,
        paddingBottom: 32 + bottomInset,
      }}
    >
      <View style={s.head}>
        {embedded ? <View style={{ width: 22 }} /> : (
          <Pressable accessibilityRole="button" accessibilityLabel={copy('Back')} hitSlop={11}
            onPress={() => returnFromAccountPage(router, 'profile')}>
            <Text style={s.back}>‹</Text>
          </Pressable>
        )}
        <Text style={s.title}>{page.settingsTitle}</Text>
        <View style={{ width: 22 }} />
      </View>

      {!!user && (
        <View style={s.identity}>
          {user.avatar ? (
            <Image source={{ uri: user.avatar }} style={s.avatar} />
          ) : (
            <View style={[s.avatar, s.avatarFallback]}>
              <Text style={s.avatarInitial}>{(user.name || '?').slice(0, 1)}</Text>
            </View>
          )}
          <View>
            <Text style={s.userName}>{user.name}</Text>
            <Text style={s.userMeta}>{page.settingsDiscordLabel} · {user.discordId}</Text>
          </View>
        </View>
      )}

      <Text style={s.langLabel}>{page.settingsLanguageLabel}</Text>
      <Text style={s.langHint}>{page.settingsLanguageHint}</Text>
      <View style={s.options}>
        {options.map((opt) => {
          const active = opt.value === current;
          return (
            <Pressable
              key={opt.value}
              style={[s.option, active && s.optionOn]}
              onPress={() => void choose(opt.value)}
              disabled={inFlight}
            >
              <Text style={[s.optionText, active && s.optionTextOn]}>{opt.label}</Text>
              {active && <Text style={s.optionDot}>●</Text>}
            </Pressable>
          );
        })}
      </View>
      {saved && <Text style={s.saved}>✓ {page.settingsSavedText}</Text>}
      {!!error && <Text style={s.error}>{error}</Text>}

      {/* Appearance picker: light / dark / system, local-only (see
          currentAppearance above). Copy is the settingsPage shell's
          settingsAppearance* fields. */}
      <View style={s.gearZone}>
        <Text style={s.langLabel}>{page.settingsAppearanceLabel}</Text>
        <Text style={s.langHint}>{page.settingsAppearanceHint}</Text>
        <View style={s.options}>
          {appearanceOptions.map((opt) => {
            const active = opt.value === currentAppearance;
            return (
              <Pressable
                key={opt.value}
                style={[s.option, active && s.optionOn]}
                onPress={() => setAppearance(opt.value)}
              >
                <Text style={[s.optionText, active && s.optionTextOn]}>{opt.label}</Text>
                {active && <Text style={s.optionDot}>●</Text>}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Theme picker: same shape as the language picker above; the
          choice is the account chrome theme (classic / glass), stored
          server-side and applied app-wide via the session theme the
          moment it is picked. All copy is the settingsPage shell's
          settingsTheme* fields. */}
      <View style={s.gearZone}>
        <Text style={s.langLabel}>{page.settingsThemeLabel}</Text>
        <Text style={s.langHint}>{page.settingsThemeHint}</Text>
        <View style={s.options}>
          {themeOptions.map((opt) => {
            const active = opt.value === currentTheme;
            return (
              <Pressable
                key={opt.value}
                style={[s.option, active && s.optionOn]}
                onPress={() => void chooseTheme(opt.value)}
                disabled={themeInFlight}
              >
                <Text style={[s.optionText, active && s.optionTextOn]}>{opt.label}</Text>
                {active && <Text style={s.optionDot}>●</Text>}
              </Pressable>
            );
          })}
        </View>
        {themeSaved && <Text style={s.saved}>✓ {page.settingsSavedText}</Text>}
        {!!themeError && <Text style={s.error}>{themeError}</Text>}
      </View>

      <View style={s.gearZone}>
        <MyGoalList />
        <Pressable style={[s.entryRow, { marginTop: 8 }]} onPress={() => router.push('/feedback')}>
          <Text style={s.entryText}>{page.feedbackEntryLabel}</Text>
          <Text style={s.entryChevron}>›</Text>
        </Pressable>
      </View>

      {/* The feed URL is a credential. Only expose the explicit copy action. */}
      {calFeed && (
        <View style={s.gearZone}>
          <Text style={s.langLabel}>{calFeed.calendarSectionTitle}</Text>
          <Text style={s.calHint}>{calFeed.calendarHintText}</Text>
          <View style={s.calRow}>
            <Pressable accessibilityRole="button" disabled={calBusy || !copyUrl}
              style={[s.calCopyBtn, (calBusy || !copyUrl) && s.btnDisabled]} onPress={() => void doCopyCalUrl()}>
              <Text style={s.calCopyText}>{calFeed.calendarCopyLabel}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={calBusy}
              style={[s.calResetBtn, s.calResetAction, calBusy && s.btnDisabled]} onPress={confirmCalendarReset}>
              <Text style={s.calResetText}>{calFeed.calendarResetLabel}</Text>
            </Pressable>
          </View>
          {calCopied && <Text style={s.saved}>✓ {calFeed.calendarCopiedText}</Text>}
          {calResetDone && <Text style={s.saved}>✓ {calFeed.calendarResetDoneText}</Text>}
          {!!calError && <Text style={s.error}>{calError}</Text>}
        </View>
      )}

      {agents && (
        <View style={s.gearZone}>
          <Text accessibilityRole="header" style={s.langLabel}>{agents.agentSectionTitle}</Text>
          <Text style={s.calHint}>{grants.length ? agents.agentHintText : agents.agentEmptyText}</Text>
          {grants.map(grant => (
            <View key={grant.id} style={s.grant}>
              <Text style={s.langLabel}>{grant.clientName || grant.name}</Text>
              <Text style={s.calHint}>{grant.scopesLabel} · {grant.sourceLabel}</Text>
              <Text style={s.calHint}>{grant.createdText} · {grant.lastUsedText}</Text>
              <Pressable accessibilityRole="button" disabled={acctBusy}
                accessibilityLabel={grant.revokeLabel + ' ' + (grant.clientName || grant.name)}
                style={[s.calResetBtn, s.revoke, acctBusy && s.btnDisabled]}
                onPress={() => void revokeGrant(grant.id)}>
                <Text style={s.calResetText}>{grant.revokeLabel}</Text>
              </Pressable>
            </View>
          ))}
          {grantError ? <Text style={s.error}>{grantError}</Text>
            : revoked.length > 0 && <Text style={s.saved}>{agents.agentRevokeDoneText}</Text>}
        </View>
      )}

      {/* My Data: account export + deletion (self-service). The pending
          state arrives as data (accountPendingDeletion present/absent),
          never as a flag to interpret; all gates are enforced again by
          the mutations server-side. Mirrors the Web Profile dialog. */}
      <View style={s.gearZone}>
        <Text style={s.langLabel}>{page.accountSectionTitle}</Text>
        {pendingDeletion ? (
          <View style={s.pendingBox}>
            <Text style={s.pendingTitle}>{pendingDeletion.accountPendingTitle}</Text>
            <Text style={s.pendingBody}>{pendingDeletion.accountPendingBody}</Text>
            <Pressable style={s.cancelDeletionBtn} onPress={() => void doCancelDeletion()} disabled={acctBusy}>
              <Text style={s.cancelDeletionText}>{page.accountCancelDeletionLabel}</Text>
            </Pressable>
          </View>
        ) : acctView === 'confirm' ? (
          <View>
            <Text style={s.pendingTitle}>{page.accountConfirmTitle}</Text>
            <Text style={s.pendingBody}>{page.accountConfirmIntro}</Text>
            <View style={s.consequences}>
              <Text style={s.consequence}>· {page.accountConsequenceCars}</Text>
              <Text style={s.consequence}>· {page.accountConsequenceData}</Text>
              <Text style={s.consequence}>· {page.accountConsequenceGuilds}</Text>
              <Text style={s.consequence}>· {page.accountConsequenceResidual}</Text>
              <Text style={s.consequence}>· {page.accountConsequenceReregister}</Text>
            </View>
            <Text style={s.pendingBody}>
              {page.accountExportFirstHint}
              <Text style={s.inlineLink} onPress={() => void doExport()}>{page.accountExportLabel}</Text>
            </Text>
            <Text style={s.langLabel}>{page.accountUsernameLabel}</Text>
            <TextInput
              style={s.nameInput}
              editable={!acctBusy}
              value={typedName}
              onChangeText={setTypedName}
              placeholder={user?.name || ''}
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={s.confirmRow}>
              <Pressable
                style={s.backBtn}
                disabled={acctBusy}
                onPress={() => { setAcctView('main'); setAcctError(''); }}
              >
                <Text style={s.backText}>{page.accountBackLabel}</Text>
              </Pressable>
              <Pressable
                style={[s.submitDangerBtn, (acctBusy || typedName.trim() === '' || typedName.trim() !== (user?.name || '').trim()) && s.btnDisabled]}
                onPress={() => void doRequestDeletion()}
                disabled={acctBusy || typedName.trim() === '' || typedName.trim() !== (user?.name || '').trim()}
              >
                <Text style={s.dangerText}>{page.accountSubmitLabel}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View>
            <Pressable style={s.entryRow} onPress={() => void doExport()} disabled={acctBusy}>
              <Text style={s.entryText}>{page.accountExportLabel}</Text>
              <Text style={s.entryChevron}>›</Text>
            </Pressable>
            <Text style={s.acctHint}>{page.accountExportHint}</Text>
            {!authFresh && <Text style={s.acctHint}>{page.accountReauthHint}</Text>}
            <Pressable style={s.dangerBtn} onPress={() => setAcctView('confirm')} disabled={acctBusy}>
              <Text style={s.dangerText}>{page.accountDeleteLabel}</Text>
            </Pressable>
            <Text style={s.acctHint}>{page.accountDeleteHint}</Text>
          </View>
        )}
        {!!acctNotice && <Text style={s.saved}>✓ {acctNotice}</Text>}
        {!!acctError && <Text style={s.error}>{acctError}</Text>}
      </View>

      <View style={s.logoutZone}>
        <Pressable style={s.logoutBtn} onPress={() => void doSignOut()} disabled={loggingOut}>
          <Text style={s.logoutText}>
            {loggingOut ? viewer?.userBarLoggingOutLabel : viewer?.userBarLogoutLabel}
          </Text>
        </Pressable>
      </View>

      {/* Footer: unofficial disclaimer + terms/privacy links (copy from the
          backend; links open the site's legal pages, text is not bundled) */}
      <View style={s.footer}>
        {!!viewer?.footerDisclaimerText && <Text style={s.footerText}>{viewer.footerDisclaimerText}</Text>}
        <View style={s.footerLinks}>
          {!!viewer?.footerTermsLabel && (
            <Pressable onPress={() => void Linking.openURL('https://yanyun.app/terms')}>
              <Text style={s.footerLink}>{viewer.footerTermsLabel}</Text>
            </Pressable>
          )}
          {!!viewer?.footerPrivacyLabel && (
            <Pressable onPress={() => void Linking.openURL('https://yanyun.app/privacy')}>
              <Text style={s.footerLink}>{viewer.footerPrivacyLabel}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Container>
    </>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 22 },
  back: { color: theme.accent, fontSize: 30, lineHeight: 32, width: 22 },
  title: { flex: 1, textAlign: 'center', color: theme.accentText, fontSize: 22, letterSpacing: 3 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  avatar: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: theme.accent },
  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: theme.accentMuted },
  avatarInitial: { color: theme.accentText, fontSize: 15},
  userName: { color: theme.text, fontSize: 15 },
  userMeta: { color: theme.textSecondary, fontSize: 12, marginTop: 2 },
  langLabel: { color: theme.text, fontSize: 16, marginBottom: 6 },
  langHint: { color: theme.textSecondary, fontSize: 13, lineHeight: 22, marginBottom: 16 },
  options: { gap: 8 },
  option: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
  },
  optionOn: { backgroundColor: theme.accentMuted, borderColor: theme.accent },
  optionText: { color: theme.text, fontSize: 14.5 },
  optionTextOn: { color: theme.accentText },
  optionDot: { color: theme.accent, fontSize: 13 },
  saved: { color: theme.success, fontSize: 13, marginTop: 14 },
  error: { color: theme.danger, fontSize: 13, marginTop: 14 },
  grant: { marginTop: 12, padding: 14, borderRadius: 14, backgroundColor: theme.surface },
  revoke: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  gearZone: { borderTopWidth: 1, borderTopColor: theme.border, marginTop: 26, paddingTop: 18 },
  entryRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
  },
  entryText: { color: theme.text, fontSize: 14.5 },
  entryChevron: { color: theme.accent, fontSize: 19, lineHeight: 21 },
  acctHint: { color: theme.textSecondary, fontSize: 12.5, lineHeight: 20, marginTop: 8, marginBottom: 14 },
  pendingBox: {
    borderWidth: 1, borderColor: theme.accentMuted, borderRadius: 10,
    padding: 14, backgroundColor: theme.accentMuted,
  },
  pendingTitle: { color: theme.danger, fontSize: 15, marginBottom: 6 },
  pendingBody: { color: theme.textSecondary, fontSize: 13, lineHeight: 21, marginBottom: 12 },
  consequences: { marginBottom: 12, gap: 2 },
  consequence: { color: theme.textSecondary, fontSize: 13, lineHeight: 21 },
  inlineLink: { color: theme.accent, textDecorationLine: 'underline' },
  nameInput: {
    borderWidth: 1, borderColor: theme.border, borderRadius: 8,
    backgroundColor: theme.surface, color: theme.text,
    fontSize: 14, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 14,
  },
  confirmRow: { flexDirection: 'row', gap: 10 },
  backBtn: {
    flex: 1, borderWidth: 1, borderColor: theme.border, borderRadius: 8,
    paddingVertical: 11, alignItems: 'center',
  },
  backText: { color: theme.text, fontSize: 14 },
  dangerBtn: {
    borderWidth: 1, borderColor: theme.accentMuted, borderRadius: 10,
    backgroundColor: theme.accentMuted, paddingVertical: 12, alignItems: 'center',
  },
  submitDangerBtn: {
    flex: 1, borderWidth: 1, borderColor: theme.accentMuted, borderRadius: 8,
    backgroundColor: theme.accentMuted, paddingVertical: 11, alignItems: 'center',
  },
  btnDisabled: { opacity: 0.45 },
  dangerText: { color: theme.danger, fontSize: 14.5 },
  cancelDeletionBtn: {
    borderWidth: 1, borderColor: theme.accent, borderRadius: 8,
    paddingVertical: 10, alignItems: 'center',
  },
  cancelDeletionText: { color: theme.accentText, fontSize: 13.5 },
  calHint: { color: theme.textSecondary, fontSize: 13, lineHeight: 20, marginBottom: 12 },
  calRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  calCopyBtn: {
    flexGrow: 1, minHeight: 44, justifyContent: 'center',
    borderWidth: 1, borderColor: theme.accent, borderRadius: 8,
    padding: 10, alignItems: 'center',
  },
  calResetAction: { flexBasis: 'auto', minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  calCopyText: { color: theme.accentText, fontSize: 13.5 },
  calResetBtn: {
    flex: 1, borderWidth: 1, borderColor: theme.border, borderRadius: 8,
    paddingVertical: 10, alignItems: 'center',
  },
  calResetText: { color: theme.textSecondary, fontSize: 13.5 },
  logoutZone: { borderTopWidth: 1, borderTopColor: theme.border, marginTop: 26, paddingTop: 18 },
  logoutBtn: {
    borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    paddingVertical: 13, alignItems: 'center',
  },
  logoutText: { color: theme.text, fontSize: 15 },
  footer: { marginTop: 30 },
  footerText: { color: theme.textSecondary, fontSize: 11, lineHeight: 16, textAlign: 'center' },
  footerLinks: { flexDirection: 'row', justifyContent: 'center', gap: 22, marginTop: 10 },
  footerLink: { color: theme.accent, fontSize: 13 },
});
