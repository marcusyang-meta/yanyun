import { FeedbackDraftProvider, useFeedbackDraft } from '../../../../packages/feedbackDraft';
// Settings dialog: ONE Astryx Dialog host whose content lives on
// dialog pages (main / feedback / gear / goals / agent /
// internal) navigated as a stack — pages push and pop inside
// the same dialog, never spawn another one. The host owns
// open state and the
// ?accountflow=export|delete|agent fresh-auth return landing.
// All copy is backend-served (SettingsDialogQuery) except the
// literal '[intern only] internal settings' page, whose entry row
// renders only when the server composes the PlatformAdmin type.
import {
  createContext, useCallback, useContext, useEffect, useRef, useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { List, ListItem } from '@astryxdesign/core/List';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Icon } from '@astryxdesign/core/Icon';
import { ChevronLeftIcon, ChevronRightIcon, CheckIcon } from '@heroicons/react/24/outline';
import { useOperationQuery } from '../../lib/graphql';
import { emitLocaleChanged, writePrefMirror } from '../../lib/locale';
import { guardedServerThemePref, type ThemePref } from '../../lib/theme';
import { useThemeSave } from '../../lib/useThemeSave';
import { appearanceForThemePref, type Appearance } from '../../lib/appearance';
import { ErrorBanner, LoadingRows, Tags } from '../shared';
import { avatarToneClass } from '../avatarTone';
import {
  MultilineText, NoticeBanner, SelectField,
  runMutation, useNotice, type Rec,
} from '../guild/common';
import { downloadText } from '../admin/shared';
import { GearLibrary } from '../gear/GearLibrary';
import { PlatformAdmin } from './PlatformAdmin';

export type AccountFlow = 'export' | 'delete';
export type DialogPage = 'main' | 'feedback' | 'gear' | 'goals' | 'agent' | 'internal';

export interface SettingsUser {
  discordId: string;
  name: string;
  avatar?: string | null;
}

interface SettingsHostApi {
  openSettings: (page?: DialogPage | null, landing?: string) => void;
}

const SettingsHostContext = createContext<SettingsHostApi>({ openSettings: () => {} });

export function useSettingsHost(): SettingsHostApi {
  return useContext(SettingsHostContext);
}

export interface SettingsHostProps {
  user: SettingsUser;
  unknownErrorText: string;
  // Legal destinations (backend labels): the shell keeps legal
  // links in the page footer and here, never in primary nav.
  termsLabel: string;
  privacyLabel: string;
  onOpenLegal: (path: string) => void;
  logoutLabel: string;
  loggingOutLabel: string;
  leaving: boolean;
  sessionExpired?: boolean;
  onLogout: () => void;
  serverTheme: ThemePref;
  onAppearanceChange: (next: Appearance) => void;
  onThemeConfirmed: () => void;
  children?: ReactNode;
}

export function SettingsHost(props: SettingsHostProps) {
  const location = useLocation();
  const navigate = useNavigate();
  // Store only the displayed page and its origin. Direct entries (such
  // as gear from Account) have no profile page behind them.
  const current: { page: DialogPage; nested: boolean; originKey: string } | undefined = location.state?.settings;
  const [accountFlow, setAccountFlow] = useState<AccountFlow | null>(null);
  const openSettings = useCallback((page?: DialogPage | null, landing?: string) => {
    const target = landing ?? location.pathname + location.search + location.hash;
    if (landing) navigate(landing, { replace: true });
    navigate(target, {
      state: { ...location.state, settings: { page: page ?? 'main', nested: false, originKey: location.key } },
    });
  }, [navigate, location]);

  // The return parameter selects a view. It is not authorization to
  // perform an action, even when the session was just refreshed.
  useEffect(() => {
    if (!current) setAccountFlow(null);
  }, [current]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const flow = params.get('accountflow');
    if (flow !== 'export' && flow !== 'delete' && flow !== 'agent') return;
    params.delete('accountflow');
    const qs = params.toString();
    if (flow !== 'agent') setAccountFlow(flow);
    openSettings(flow === 'agent' ? 'agent' : 'main',
      window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
  }, [openSettings]);

  return (
    <SettingsHostContext.Provider value={{ openSettings }}>
      {props.children}
      <FeedbackDraftProvider owner={props.leaving || props.sessionExpired ? undefined : props.user.discordId}>
        {current ? (
          <SettingsDialog key={props.user.discordId}
            {...props}
            initialFlow={accountFlow}
            view={current.page}
            pushPage={(page) => navigate(location, {
              state: { ...location.state, settings: { ...current, page, nested: true } },
            })}
            onBack={current.nested ? () => navigate(-1) : undefined}
            onClose={() => navigate(current.nested ? -2 : -1)}
          />
        ) : null}
      </FeedbackDraftProvider>
    </SettingsHostContext.Provider>
  );
}

function SettingsDialog(props: SettingsHostProps & {
  initialFlow: AccountFlow | null;
  view: DialogPage;
  pushPage: (page: DialogPage) => void;
  onBack?: () => void;
  onClose: () => void;
}) {
  const { data, error, loading, refetch } = useOperationQuery<Rec>('SettingsDialogQuery');
  const page: Rec | null = data?.settingsPage ?? null;
  const unknown = data?.viewer?.commonUnknownErrorText ?? props.unknownErrorText;
  // A restored history entry can outlive the session that opened it.
  const view = props.view === 'internal' && data?.viewer?.platformAdmin?.__typename !== 'PlatformAdmin'
    ? 'main' : props.view;
  const title = !page ? ''
    : view === 'feedback' ? page.feedbackTitle
      : view === 'gear' ? data?.gradPage?.gearMyLibTitle
        : view === 'goals' ? page.seasonGoals?.title
            : view === 'agent' ? page.agentGrants?.agentSectionTitle
              : view === 'internal' ? '[intern only] internal settings'
                : page.settingsTitle;
  const wide = view === 'gear' || view === 'internal';

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => { if (!isOpen) props.onClose(); }}
      width={wide ? 1040 : 640}
      padding={6}
      aria-label={title || props.unknownErrorText}
    >
      <div className="dialog-shell">
        <HStack gap={2} vAlign="center" className={props.onBack ? 'dialog-back-header' : undefined}>
          {props.onBack ? (
            <StackItem size="static">
              <Button
                label={String(page?.accountBackLabel ?? '').replace(/^[‹←<\s]+/, '')}
                icon={<Icon icon={ChevronLeftIcon} size="sm" />}
                variant="secondary"
                size="md"
                style={{ minHeight: 44 }}
                onClick={props.onBack}
              />
            </StackItem>
          ) : null}
          <StackItem size="fill" className="dialog-header-title">
            <Heading level={2}>{title}</Heading>
          </StackItem>
          <StackItem size="static">
            <Button label="✕" aria-label={data?.gradPage?.gradCloseLabel ?? data?.viewer?.commonCancelLabel}
              variant="secondary" size="md" style={{ minHeight: 44, minWidth: 44 }} onClick={props.onClose} />
          </StackItem>
        </HStack>
        <div className="dialog-scroll">
          {loading && !data ? <LoadingRows /> : null}
          {error || (!loading && !page) ? <ErrorBanner title={unknown} /> : null}
          {page && data ? (
            <SettingsPages
              {...props}
              view={view}
              data={data}
              page={page}
              unknown={unknown}
              refetch={refetch}
            />
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}

function SettingsPages(props: SettingsHostProps & {
  initialFlow: AccountFlow | null;
  data: Rec;
  page: Rec;
  unknown: string;
  refetch: () => void;
  view: DialogPage;
  pushPage: (p: DialogPage) => void;
}) {
  const { page, unknown, refetch, view, pushPage } = props;
  const { notice, show } = useNotice();
  const { saveTheme, themeSaveInFlight } = useThemeSave();

  /* ---- locale ---- */
  const [picked, setPicked] = useState<string | null>(null);
  const [localeBusy, setLocaleBusy] = useState(false);
  const serverCurrent: string = page.localePref ?? 'AUTO';
  useEffect(() => {
    if (picked !== null && picked === serverCurrent) setPicked(null);
  }, [picked, serverCurrent]);
  const currentLocale = picked ?? serverCurrent;
  const localeOptions = [
    { value: 'AUTO', label: page.settingsAutoLabel },
    { value: 'zh-CN', label: page.settingsLangZhCnLabel },
    { value: 'zh-TW', label: page.settingsLangZhTwLabel },
    { value: 'en', label: page.settingsLangEnLabel },
    { value: 'es', label: page.settingsLangEsLabel },
    { value: 'fr', label: page.settingsLangFrLabel },
  ];
  const chooseLocale = async (value: string) => {
    if (localeBusy || value === currentLocale) return;
    setPicked(value);
    setLocaleBusy(true);
    const res = await runMutation('SettingsDialogUpdateMutation',
      { locale: value === 'AUTO' ? null : value }, 'updateMyLocale');
    setLocaleBusy(false);
    if (res.ok) {
      // Mirror first, then emit: every mounted query refetches in
      // the new language, switching copy in place.
      writePrefMirror(res.payload?.localePref ?? null);
      emitLocaleChanged();
      show('success', page.settingsSavedText);
    } else {
      setPicked(null);
      show('error', res.error || unknown);
    }
  };

  /* ---- theme ---- */
  const [themePicked, setThemePicked] = useState<ThemePref | null>(null);
  // Guarded read: a SettingsDialogQuery snapshot from before a
  // confirmed save must not move the picker (or the rollback target)
  // back to the pre-save theme — see lib/theme.ts.
  const serverTheme: ThemePref = guardedServerThemePref(page.themePref);
  useEffect(() => {
    if (themePicked !== null && themePicked === serverTheme) setThemePicked(null);
  }, [themePicked, serverTheme]);
  const currentTheme: ThemePref = themePicked ?? serverTheme;
  const chooseTheme = (value: ThemePref) => {
    if (themeSaveInFlight || value === currentTheme) return;
    setThemePicked(value);
    // Glass maps to dark appearance, classic to light; the mirror
    // and session anchor are the save hook's job.
    props.onAppearanceChange(appearanceForThemePref(value));
    saveTheme(value, {
      rollbackTo: serverTheme,
      onConfirmed: (effective) => {
        props.onAppearanceChange(appearanceForThemePref(effective));
        props.onThemeConfirmed();
        refetch();
        show('success', page.settingsSavedText);
      },
      onFailed: (error) => {
        setThemePicked(null);
        props.onAppearanceChange(appearanceForThemePref(serverTheme));
        show('error', error || unknown);
      },
    });
  };

  /* ---- account export / deletion ---- */
  const [acctView, setAcctView] = useState<'main' | 'confirm'>('main');
  const [typedName, setTypedName] = useState('');
  const [acctBusy, setAcctBusy] = useState(false);
  const pending: Rec | null = page.accountPendingDeletion ?? null;
  const authFresh = typeof page.freshAuthAt === 'number'
    && (Math.floor(Date.now() / 1000) - page.freshAuthAt) <= 600;
  const startReauth = (flow: AccountFlow | 'agent') => {
    const target = new URL(window.location.href);
    target.searchParams.set('accountflow', flow);
    const ret = target.pathname + target.search + target.hash;
    window.location.href = `/auth/discord/login?returnTo=${encodeURIComponent(ret)}`;
  };
  const doExport = async () => {
    if (acctBusy) return;
    setAcctBusy(true);
    const res = await runMutation('SettingsDialogExportMutation', {}, 'exportMyData');
    setAcctBusy(false);
    if (res.ok && res.payload?.json) {
      downloadText(
        res.payload.filename || 'yanyun-data-export.json',
        res.payload.json,
        'application/json',
      );
    } else if (res.payload?.errorCode === 'accountReauthRequired') {
      startReauth('export');
    } else {
      show('error', res.error || unknown);
    }
  };
  const doRequestDeletion = async () => {
    if (acctBusy) return;
    setAcctBusy(true);
    const res = await runMutation('SettingsDialogRequestDeletionMutation',
      { typedUsername: typedName }, 'requestAccountDeletion');
    setAcctBusy(false);
    if (res.ok) {
      setAcctView('main');
      setTypedName('');
      show('success', page.accountDeletionRequestedText);
      refetch();
    } else if (res.payload?.errorCode === 'accountReauthRequired') {
      startReauth('delete');
    } else {
      show('error', res.error || unknown);
    }
  };
  const doCancelDeletion = async () => {
    if (acctBusy) return;
    setAcctBusy(true);
    const res = await runMutation('SettingsDialogCancelDeletionMutation',
      {}, 'cancelAccountDeletion');
    setAcctBusy(false);
    if (res.ok) {
      show('success', page.accountDeletionCancelledText);
      refetch();
    } else {
      show('error', res.error || unknown);
    }
  };
  const accountHeading = useRef<HTMLHeadingElement>(null);
  const flowResumed = useRef(false);
  useEffect(() => {
    if (flowResumed.current || !props.initialFlow) return;
    flowResumed.current = true;
    if (props.initialFlow === 'delete') setAcctView('confirm');
    // Return to My Data without focusing a destructive or export button.
    // Only an explicit click may request the export.
    accountHeading.current?.focus({ preventScroll: true });
    accountHeading.current?.scrollIntoView?.({ block: 'start' });
  }, [props.initialFlow]);

  /* ---- calendar feed ---- */
  const calFeed: Rec | null = page.calendarFeed ?? null;
  const [calBusy, setCalBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const calendar = useNotice();
  // Never copy a revoked URL while the settings refetch is in flight or offline.
  const [rotation, setRotation] = useState<{ previous: string; next?: string }>();
  const feedUrl = calFeed?.calendarUrl;
  const copyUrl = rotation && rotation.previous === feedUrl ? rotation.next : feedUrl;
  const copyCalUrl = async () => {
    if (calBusy || !copyUrl) return;
    setCalBusy(true);
    try {
      // A fallback textarea would put the credential back in the document.
      await navigator.clipboard.writeText(copyUrl);
      calendar.show('success', calFeed?.calendarCopiedText);
    } catch {
      calendar.show('error', unknown);
    } finally {
      setCalBusy(false);
    }
  };
  const resetCalUrl = async () => {
    if (calBusy || !confirmReset || !feedUrl) return;
    setConfirmReset(false);
    setCalBusy(true);
    calendar.clear();
    const res = await runMutation('SettingsDialogResetCalendarMutation',
      {}, 'resetCalendarFeedToken');
    setCalBusy(false);
    if (res.ok) {
      setRotation({ previous: feedUrl, next: res.payload?.calendarFeed?.calendarUrl });
      calendar.show('success', calFeed?.calendarResetDoneText);
      refetch();
    } else {
      calendar.show('error', res.error || unknown);
    }
  };

  const entryRow = (label: string, target: DialogPage) => (
    <ListItem
      key={target}
      label={<Text weight="semibold">{label}</Text>}
      align="center"
      onClick={() => pushPage(target)}
      endContent={<Icon icon={ChevronRightIcon} size="sm" color="inherit" />}
    />
  );

  if (view === 'gear') {
    return <GearLibrary mode="profile" unknownErrorText={unknown} />;
  }
  if (view === 'internal') {
    return <PlatformAdmin unknownErrorText={unknown} />;
  }
  if (view === 'feedback') {
    return (
      <FeedbackPage page={page} unknown={unknown} show={show} notice={notice} />
    );
  }
  if (view === 'goals') {
    return (
      <GoalsPage owner={props.user.discordId} page={page} unknown={unknown} show={show} notice={notice} refetch={refetch} />
    );
  }
  if (view === 'agent') {
    return (
      <AgentPage
        page={page}
        unknown={unknown}
        show={show}
        notice={notice}
        refetch={refetch}
        startReauth={() => startReauth('agent')}
      />
    );
  }

  return (
    <VStack gap={5}>
      <NoticeBanner notice={notice} />
      <HStack gap={3} vAlign="center">
        <Avatar
          name={props.user.name}
          src={props.user.avatar ?? undefined}
          shape="circle"
          size="lg"
          tooltip={false}
          className={avatarToneClass(props.user.discordId)}
        />
        <VStack gap={0}>
          <Text weight="semibold">{props.user.name}</Text>
          <Text color="secondary">
            {page.settingsDiscordLabel} · {props.user.discordId}
          </Text>
        </VStack>
      </HStack>

      <VStack gap={2}>
        <Heading level={3}>{page.settingsLanguageLabel}</Heading>
        <Text color="secondary">{page.settingsLanguageHint}</Text>
        <List density="balanced" hasDividers edge="outset">
          {localeOptions.map((opt) => (
            <ListItem
              key={opt.value}
              align="center"
              isSelected={opt.value === currentLocale}
              onClick={localeBusy ? undefined : () => { void chooseLocale(opt.value); }}
              label={<Text weight={opt.value === currentLocale ? 'semibold' : 'normal'}>{opt.label}</Text>}
              endContent={opt.value === currentLocale
                ? <Icon icon={CheckIcon} size="sm" color="accent" />
                : null}
            />
          ))}
        </List>
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>{page.settingsThemeLabel}</Heading>
        <Text color="secondary">{page.settingsThemeHint}</Text>
        <SegmentedControl
          label={page.settingsThemeLabel}
          value={currentTheme}
          onChange={(v) => chooseTheme(v as ThemePref)}
          size="md"
          layout="fill"
        >
          <SegmentedControlItem value="classic" label={page.settingsThemeClassicLabel} />
          <SegmentedControlItem value="glass" label={page.settingsThemeGlassLabel} />
        </SegmentedControl>
      </VStack>

      <List density="balanced" hasDividers edge="outset">
        {entryRow(page.seasonGoals?.entryLabel, 'goals')}
        {entryRow(page.feedbackEntryLabel, 'feedback')}
        {props.data.viewer?.platformAdmin?.__typename === 'PlatformAdmin'
          ? entryRow('[intern only] internal settings', 'internal')
          : null}
      </List>

      {calFeed ? (
        <VStack gap={2}>
          <Heading level={3}>{calFeed.calendarSectionTitle}</Heading>
          <Text color="secondary">{calFeed.calendarHintText}</Text>
          <HStack gap={2} wrap="wrap">
            <Button
              label={calFeed.calendarCopyLabel}
              variant="primary"
              isDisabled={calBusy || !copyUrl}
              onClick={() => { void copyCalUrl(); }}
            />
            <Button
              label={calFeed.calendarResetLabel}
              variant="secondary"
              isDisabled={calBusy}
              onClick={() => setConfirmReset(true)}
            />
          </HStack>
          <NoticeBanner notice={calendar.notice} />
          <AlertDialog
            isOpen={confirmReset}
            title={calFeed.calendarResetLabel}
            description={calFeed.calendarHintText}
            cancelLabel={props.data.viewer.commonCancelLabel}
            actionLabel={calFeed.calendarResetLabel}
            onOpenChange={setConfirmReset}
            onAction={() => { void resetCalUrl(); }}
          />
        </VStack>
      ) : null}

      {page.agentGrants && (
        <List density="balanced" edge="outset">
          {entryRow(page.agentGrants.agentSectionTitle, 'agent')}
        </List>
      )}

      <VStack gap={3}>
        <Heading level={3} ref={accountHeading} tabIndex={-1}>{page.accountSectionTitle}</Heading>
        {pending ? (
          <Card padding={4} elevation="low">
            <VStack gap={2}>
              <Text weight="semibold">{pending.accountPendingTitle}</Text>
              <Text color="secondary">{pending.accountPendingBody}</Text>
              <HStack gap={0} hAlign="start">
                <Button
                  label={page.accountCancelDeletionLabel}
                  variant="secondary"
                  size="md"
                  isDisabled={acctBusy}
                  isLoading={acctBusy}
                  onClick={() => { void doCancelDeletion(); }}
                />
              </HStack>
            </VStack>
          </Card>
        ) : acctView === 'confirm' ? (
          <VStack gap={3}>
            <Text weight="semibold">{page.accountConfirmTitle}</Text>
            <Text color="secondary">{page.accountConfirmIntro}</Text>
            <VStack gap={1}>
              <Text color="secondary">· {page.accountConsequenceCars}</Text>
              <Text color="secondary">· {page.accountConsequenceData}</Text>
              <Text color="secondary">· {page.accountConsequenceGuilds}</Text>
              <Text color="secondary">· {page.accountConsequenceResidual}</Text>
              <Text color="secondary">· {page.accountConsequenceReregister}</Text>
            </VStack>
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Text color="secondary">{page.accountExportFirstHint}</Text>
              <Button
                label={page.accountExportLabel}
                variant="ghost"
                size="md"
                onClick={() => { if (authFresh) void doExport(); else startReauth('export'); }}
              />
            </HStack>
            <TextInput
              label={page.accountUsernameLabel}
              placeholder={props.user.name}
              value={typedName}
              width="100%"
              onChange={setTypedName}
            />
            <HStack gap={2}>
              <Button
                label={page.accountBackLabel}
                variant="secondary"
                size="md"
                onClick={() => setAcctView('main')}
              />
              <Button
                label={page.accountSubmitLabel}
                variant="primary"
                size="md"
                isDisabled={acctBusy
                  || typedName.trim() === ''
                  || typedName.trim() !== props.user.name.trim()}
                isLoading={acctBusy}
                onClick={() => { void doRequestDeletion(); }}
              />
            </HStack>
          </VStack>
        ) : (
          <VStack gap={2}>
            <Button
              label={page.accountExportLabel}
              variant="secondary"
              size="md"
              isDisabled={acctBusy}
              isLoading={acctBusy}
              onClick={() => { if (authFresh) void doExport(); else startReauth('export'); }}
            />
            <Text color="secondary">{page.accountExportHint}</Text>
            {!authFresh ? <Text color="secondary">{page.accountReauthHint}</Text> : null}
            <Button
              label={page.accountDeleteLabel}
              variant="ghost"
              size="md"
              onClick={() => { if (authFresh) setAcctView('confirm'); else startReauth('delete'); }}
            />
            <Text color="secondary">{page.accountDeleteHint}</Text>
          </VStack>
        )}
      </VStack>

      <HStack gap={2} hAlign="center">
        <Button
          label={props.termsLabel}
          variant="ghost"
          size="sm"
          onClick={() => props.onOpenLegal('/terms')}
        />
        <Button
          label={props.privacyLabel}
          variant="ghost"
          size="sm"
          onClick={() => props.onOpenLegal('/privacy')}
        />
      </HStack>

      <Button
        label={props.leaving ? props.loggingOutLabel : props.logoutLabel}
        variant="secondary"
        size="md"
        width="100%"
        isDisabled={props.leaving}
        isLoading={props.leaving}
        onClick={props.onLogout}
      />
    </VStack>
  );
}

type ShowFn = ReturnType<typeof useNotice>['show'];

const feedbackTarget = { minHeight: 44 };

function FeedbackPage({ page, unknown, show, notice }: {
  page: Rec; unknown: string; show: ShowFn;
  notice: ReturnType<typeof useNotice>['notice'];
}) {
  const { category, setCategory, text, setText, busy, send, owner } = useFeedbackDraft();
  const [done, setDone] = useState(false);
  const submit = async () => {
    const res = await send((category, text) => runMutation('SettingsDialogFeedbackMutation',
      { category, text }, 'submitFeedback'));
    if (!res) return;
    if (res.ok) {
      setDone(true);
    } else {
      show('error', res.error || unknown);
    }
  };
  return (
    <VStack gap={3}>
      <NoticeBanner notice={notice} />
      {done ? <Text weight="semibold">✓ {page.feedbackSuccessText}</Text> : (
        <>
          <Text weight="semibold">{page.feedbackCategoryLabel}</Text>
          <SegmentedControl
            label={page.feedbackCategoryLabel}
            value={category}
            isDisabled={busy || !owner}
            onChange={value => {
              if (value === 'PROBLEM' || value === 'SUGGESTION' || value === 'OTHER') setCategory(value);
            }}
            size="lg"
            layout="hug"
          >
            <SegmentedControlItem style={feedbackTarget} value="PROBLEM" label={page.feedbackCategoryProblemLabel} />
            <SegmentedControlItem style={feedbackTarget} value="SUGGESTION" label={page.feedbackCategorySuggestionLabel} />
            <SegmentedControlItem style={feedbackTarget} value="OTHER" label={page.feedbackCategoryOtherLabel} />
          </SegmentedControl>
          <TextArea
            label={page.feedbackTitle}
            isLabelHidden
            placeholder={page.feedbackPlaceholder}
            value={text}
            isDisabled={busy || !owner}
            rows={5}
            onChange={setText}
          />
          <HStack gap={0} hAlign="start">
            <Button
              label={busy ? page.feedbackSubmittingLabel : page.feedbackSubmitLabel}
              variant="primary"
              size="lg"
              style={feedbackTarget}
              isDisabled={busy || !text.trim()}
              isLoading={busy}
              onClick={() => { void submit(); }}
            />
          </HStack>
        </>
      )}
    </VStack>
  );
}

function GoalsPage({ owner, page, unknown, show, notice, refetch }: {
  owner: string;
  page: Rec; unknown: string; show: ShowFn;
  notice: ReturnType<typeof useNotice>['notice']; refetch: () => void;
}) {
  const goalsPage: Rec = page.seasonGoals ?? {};
  const storageKey = 'yy_goal_intro.' + owner;
  const [firstVisit] = useState(() => {
    try { return !localStorage.getItem(storageKey); } catch { return true; }
  });
  useEffect(() => {
    if (!goalsPage.hint || !owner) return;
    try { localStorage.setItem(storageKey, '1'); } catch { /* Storage is optional. */ }
  }, [storageKey, goalsPage.hint, owner]);
  const [busy, setBusy] = useState(false);
  const [newGuild, setNewGuild] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newDungeon, setNewDungeon] = useState('');
  const [editGoalId, setEditGoalId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editStatus, setEditStatus] = useState('ACTIVE');
  const [editDungeon, setEditDungeon] = useState('');
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  const goalGuildSlug = newGuild || goalsPage.guildOptions?.[0]?.slug || '';
  const dungeonOptions = [
    { value: '', label: goalsPage.dungeonNoneLabel },
    ...(goalsPage.dungeonOptions ?? []).map((d: Rec) => ({
      value: String(d.id), label: d.name,
    })),
  ];

  const upsert = async (input: Rec, onOk: () => void) => {
    if (busy) return;
    setBusy(true);
    const res = await runMutation('SettingsDialogUpsertGoalMutation',
      { input }, 'upsertMySeasonGoal');
    setBusy(false);
    if (res.ok) {
      onOk();
      refetch();
    } else {
      show('error', res.error || unknown);
    }
  };
  const submitNew = () => {
    if (!goalGuildSlug) return;
    void upsert({
      slug: goalGuildSlug,
      title: newTitle,
      note: newNote || undefined,
      status: 'ACTIVE',
      dungeonId: newDungeon ? parseInt(newDungeon, 10) : undefined,
    }, () => { setNewTitle(''); setNewNote(''); setNewDungeon(''); });
  };
  const submitEdit = (g: Rec) => {
    void upsert({
      id: g.id,
      slug: g.guildSlug,
      title: editTitle,
      note: editNote || undefined,
      status: editStatus,
      dungeonId: editDungeon ? parseInt(editDungeon, 10) : undefined,
    }, () => setEditGoalId(null));
  };
  const deleteGoal = async (g: Rec) => {
    if (armedDeleteId !== g.id) { setArmedDeleteId(g.id); return; }
    setArmedDeleteId(null);
    const res = await runMutation('SettingsDialogDeleteGoalMutation',
      { goalId: g.id }, 'deleteMySeasonGoal');
    if (res.ok) refetch();
    else show('error', res.error || unknown);
  };

  return (
    <VStack gap={4}>
      <NoticeBanner notice={notice} />
      {firstVisit && <Text color="secondary">{goalsPage.hint}</Text>}
      {(goalsPage.goals ?? []).length === 0
        ? <EmptyState title={goalsPage.emptyText} /> : null}
      {(goalsPage.goals as Rec[]).map((g) => (
        <Card key={g.id} padding={4} elevation="low">
          {editGoalId === g.id ? (
            <VStack gap={3}>
              <Text color="secondary">{g.guildName}</Text>
              <TextInput
                label={goalsPage.goalTitleLabel}
                placeholder={goalsPage.goalTitlePlaceholder}
                value={editTitle}
                width="100%"
                onChange={setEditTitle}
              />
              <TextInput
                label={goalsPage.goalNoteLabel}
                placeholder={goalsPage.goalNotePlaceholder}
                value={editNote}
                width="100%"
                onChange={setEditNote}
              />
              <SegmentedControl
                label={goalsPage.statusLabel}
                value={editStatus}
                onChange={setEditStatus}
                size="md"
                layout="hug"
              >
                <SegmentedControlItem value="ACTIVE" label={goalsPage.statusActiveLabel} />
                <SegmentedControlItem value="DONE" label={goalsPage.statusDoneLabel} />
                <SegmentedControlItem value="DROPPED" label={goalsPage.statusDroppedLabel} />
              </SegmentedControl>
              <SelectField
                label={goalsPage.dungeonLabel}
                value={editDungeon}
                options={dungeonOptions}
                onChange={setEditDungeon}
              />
              <HStack gap={0} hAlign="start">
                <Button
                  label={goalsPage.saveLabel}
                  variant="primary"
                  size="md"
                  isDisabled={busy || !editTitle.trim()}
                  isLoading={busy}
                  onClick={() => submitEdit(g)}
                />
              </HStack>
            </VStack>
          ) : (
            <VStack gap={2}>
              <HStack gap={2} wrap="wrap" vAlign="center">
                <Text weight="semibold">{g.title}</Text>
                <Tags items={[g.statusLabel, g.guildName].filter(Boolean)} />
                {g.dungeonName ? (
                  <Text color="secondary">
                    {g.dungeonName}{g.seasonName ? ` · ${g.seasonName}` : ''}
                  </Text>
                ) : null}
              </HStack>
              {g.note ? <MultilineText text={g.note} color="secondary" /> : null}
              <HStack gap={2}>
                <Button
                  label={goalsPage.editLabel}
                  variant="ghost"
                  size="md"
                  onClick={() => {
                    setEditGoalId(g.id);
                    setEditTitle(g.title || '');
                    setEditNote(g.note || '');
                    setEditStatus(g.status || 'ACTIVE');
                    setEditDungeon(g.dungeonId != null ? String(g.dungeonId) : '');
                  }}
                />
                <Button
                  label={goalsPage.deleteLabel}
                  variant={armedDeleteId === g.id ? 'primary' : 'ghost'}
                  size="md"
                  onClick={() => { void deleteGoal(g); }}
                />
              </HStack>
            </VStack>
          )}
        </Card>
      ))}
      <VStack gap={3}>
        <SelectField
          label={goalsPage.guildLabel}
          value={goalGuildSlug}
          options={(goalsPage.guildOptions ?? []).map((opt: Rec) => ({
            value: opt.slug, label: opt.name,
          }))}
          onChange={setNewGuild}
        />
        <TextInput
          label={goalsPage.goalTitleLabel}
          placeholder={goalsPage.goalTitlePlaceholder}
          value={newTitle}
          width="100%"
          onChange={setNewTitle}
        />
        <TextInput
          label={goalsPage.goalNoteLabel}
          placeholder={goalsPage.goalNotePlaceholder}
          value={newNote}
          width="100%"
          onChange={setNewNote}
        />
        <SelectField
          label={goalsPage.dungeonLabel}
          value={newDungeon}
          options={dungeonOptions}
          onChange={setNewDungeon}
        />
        <HStack gap={0} hAlign="start">
          <Button
            label={goalsPage.addLabel}
            variant="primary"
            size="md"
            isDisabled={busy || !newTitle.trim() || !goalGuildSlug}
            isLoading={busy}
            onClick={submitNew}
          />
        </HStack>
      </VStack>
    </VStack>
  );
}

function AgentPage({ page, unknown, show, notice, refetch, startReauth }: {
  page: Rec; unknown: string; show: ShowFn;
  notice: ReturnType<typeof useNotice>['notice'];
  refetch: () => void; startReauth: () => void;
}) {
  const [mirror, setMirror] = useState<Rec | null>(null);
  const [busy, setBusy] = useState(false);
  const section: Rec | null = mirror ?? page.agentGrants ?? null;
  const grants: Rec[] = section?.grants ?? [];
  const revoke = async (grantId: string) => {
    if (busy) return;
    setBusy(true);
    const res = await runMutation('SettingsDialogRevokeAgentMutation',
      { id: grantId }, 'revokeAgentGrant');
    setBusy(false);
    if (res.ok) {
      if (res.payload?.agentGrants) setMirror(res.payload.agentGrants);
      show('success', section?.agentRevokeDoneText);
      refetch();
    } else if (res.payload?.errorCode === 'accountReauthRequired') {
      startReauth();
    } else {
      show('error', res.error || unknown);
    }
  };
  return (
    <VStack gap={3}>
      <NoticeBanner notice={notice} />
      {grants.length === 0 ? <EmptyState title={section?.agentEmptyText} />
        : <Text color="secondary">{section?.agentHintText}</Text>}
      {grants.map((g) => (
        <Card key={g.id} padding={4} elevation="low">
          <VStack gap={2}>
            <HStack gap={2} vAlign="center">
              <StackItem size="fill">
                <Text weight="semibold">{g.clientName || g.name}</Text>
              </StackItem>
              <Button
                label={g.revokeLabel}
                variant="ghost"
                size="md"
                isDisabled={busy}
                onClick={() => { void revoke(g.id); }}
              />
            </HStack>
            <Text color="secondary">
              {g.scopesLabel} · {g.sourceLabel}
              {g.tokenPrefix ? ` · ${g.tokenPrefix}…` : ''}
            </Text>
            <Text color="secondary">{g.createdText} · {g.lastUsedText}</Text>
          </VStack>
        </Card>
      ))}
    </VStack>
  );
}
