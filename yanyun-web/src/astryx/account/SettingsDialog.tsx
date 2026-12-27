// Settings dialog: ONE Astryx Dialog host whose content lives on
// dialog pages (main / feedback / gear / goals / availability /
// agent / internal) navigated as a stack — pages push and pop
// inside the same dialog, never spawn another one. The host owns
// open state, the yy:open-settings deep-open listener and the
// ?accountflow=export|delete|agent fresh-auth return landing.
// All copy is backend-served (SettingsDialogQuery) except the
// literal '[intern only] internal settings' page, whose entry row
// renders only when the server composes the PlatformAdmin type.
import {
  createContext, useCallback, useContext, useEffect, useRef, useState,
  type ReactNode,
} from 'react';
import { Avatar } from '@astryxdesign/core/Avatar';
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
import { ChevronLeftIcon, CheckIcon } from '@heroicons/react/24/outline';
import { TimeInput } from '@astryxdesign/core/TimeInput';
import { useOperationQuery } from '../../lib/graphql';
import { fill } from '../../lib/format';
import { emitLocaleChanged, writePrefMirror } from '../../lib/locale';
import { guardedServerThemePref, type ThemePref } from '../../lib/theme';
import { useThemeSave } from '../../lib/useThemeSave';
import { appearanceForThemePref, type Appearance } from '../../lib/appearance';
import { ErrorBanner, LoadingRows, Tags } from '../shared';
import { avatarToneClass } from '../avatarTone';
import {
  MultilineText, NoticeBanner, SelectField, copyText, localToUtc,
  runMutation, useNotice, utcToLocal, type LocalSlot, type Rec, type UtcSlot,
} from '../guild/common';
import { downloadText } from '../admin/shared';
import { GearLibrary } from '../gear/GearLibrary';
import { PlatformAdmin } from './PlatformAdmin';

export type AccountFlow = 'export' | 'delete';
export type DialogPage = 'main' | 'feedback' | 'gear' | 'goals' | 'availability' | 'agent' | 'internal';

export interface SettingsUser {
  discordId: string;
  name: string;
  avatar?: string | null;
}

interface SettingsHostApi {
  openSettings: (page?: DialogPage | null) => void;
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
  onLogout: () => void;
  serverTheme: ThemePref;
  onAppearanceChange: (next: Appearance) => void;
  onThemeConfirmed: () => void;
  children?: ReactNode;
}

export function SettingsHost(props: SettingsHostProps) {
  const [open, setOpen] = useState(false);
  const [accountFlow, setAccountFlow] = useState<AccountFlow | null>(null);
  const [pageReq, setPageReq] = useState<DialogPage | null>(null);
  const [seq, setSeq] = useState(0);

  useEffect(() => {
    const onOpenSettings = (e: Event) => {
      const page = (e as CustomEvent).detail?.page;
      if (page !== 'availability') return;
      setPageReq(page);
      setSeq((n) => n + 1);
      setOpen(true);
    };
    window.addEventListener('yy:open-settings', onOpenSettings);
    return () => window.removeEventListener('yy:open-settings', onOpenSettings);
  }, []);

  // Fresh-OAuth return landing: reopen with the flow (export/delete
  // resume in the dialog; agent lands on the agent page), then
  // scrub the marker from the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const flow = params.get('accountflow');
    if (flow !== 'export' && flow !== 'delete' && flow !== 'agent') return;
    if (flow === 'agent') {
      setPageReq('agent');
      setSeq((n) => n + 1);
    } else {
      setAccountFlow(flow);
    }
    setOpen(true);
    params.delete('accountflow');
    const qs = params.toString();
    window.history.replaceState(
      null, '',
      window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash,
    );
  }, []);

  const openSettings = useCallback((page?: DialogPage | null) => {
    if (page) {
      setPageReq(page);
      setSeq((n) => n + 1);
    } else {
      setPageReq(null);
    }
    setOpen(true);
  }, []);

  return (
    <SettingsHostContext.Provider value={{ openSettings }}>
      {props.children}
      {open ? (
        <SettingsDialog
          key={seq}
          {...props}
          initialFlow={accountFlow}
          initialPage={pageReq}
          onClose={() => {
            setOpen(false);
            setAccountFlow(null);
            setPageReq(null);
          }}
        />
      ) : null}
    </SettingsHostContext.Provider>
  );
}

function SettingsDialog(props: SettingsHostProps & {
  initialFlow: AccountFlow | null;
  initialPage: DialogPage | null;
  onClose: () => void;
}) {
  const { data, error, loading, refetch } = useOperationQuery<Rec>('SettingsDialogQuery');
  const page: Rec | null = data?.settingsPage ?? null;
  const unknown = data?.viewer?.commonUnknownErrorText ?? props.unknownErrorText;
  const [pageStack, setPageStack] = useState<DialogPage[]>(
    () => (props.initialPage && props.initialPage !== 'main'
      ? ['main', props.initialPage] : ['main']),
  );
  const view = pageStack[pageStack.length - 1];
  const pushPage = (p: DialogPage) => setPageStack((s) => [...s, p]);
  const popPage = () => setPageStack((s) => (s.length > 1 ? s.slice(0, -1) : s));

  const title = !page ? ''
    : view === 'feedback' ? page.feedbackTitle
      : view === 'gear' ? data?.gradPage?.gearMyLibTitle
        : view === 'goals' ? page.seasonGoals?.title
          : view === 'availability' ? page.availabilityTitle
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
        <HStack gap={2} vAlign="center">
          {view !== 'main' ? (
            <Button
              label={String(page?.accountBackLabel ?? '').replace(/^[‹←<\s]+/, '')}
              icon={<Icon icon={ChevronLeftIcon} size="sm" />}
              variant="ghost"
              size="md"
              onClick={popPage}
            />
          ) : null}
          <StackItem size="fill"><Heading level={2}>{title}</Heading></StackItem>
          <Button label="✕" variant="ghost" size="md" onClick={props.onClose} />
        </HStack>
        <div className="dialog-scroll">
          {loading && !data ? <LoadingRows /> : null}
          {error || (!loading && !page) ? <ErrorBanner title={unknown} /> : null}
          {page && data ? (
            <SettingsPages
              {...props}
              data={data}
              page={page}
              unknown={unknown}
              refetch={refetch}
              view={view}
              pushPage={pushPage}
            />
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}

function SettingsPages(props: SettingsHostProps & {
  initialFlow: AccountFlow | null;
  onClose: () => void;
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
    const ret = `${window.location.pathname}?accountflow=${flow}`;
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
  const flowResumed = useRef(false);
  useEffect(() => {
    if (flowResumed.current || !props.initialFlow) return;
    flowResumed.current = true;
    if (props.initialFlow === 'export') void doExport();
    else setAcctView('confirm');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.initialFlow]);

  /* ---- calendar feed ---- */
  const calFeed: Rec | null = page.calendarFeed ?? null;
  const [calBusy, setCalBusy] = useState(false);
  const copyCalUrl = async () => {
    const ok = await copyText(calFeed?.calendarUrl || '');
    if (ok) show('success', calFeed?.calendarCopiedText);
    else show('error', unknown);
  };
  const resetCalUrl = async () => {
    if (calBusy) return;
    setCalBusy(true);
    const res = await runMutation('SettingsDialogResetCalendarMutation',
      {}, 'resetCalendarFeedToken');
    setCalBusy(false);
    if (res.ok) {
      show('success', calFeed?.calendarResetDoneText);
      refetch();
    } else {
      show('error', res.error || unknown);
    }
  };

  const entryRow = (label: string, target: DialogPage) => (
    <ListItem
      key={target}
      label={<Text weight="semibold">{label}</Text>}
      endContent={(
        <Button
          label="›"
          variant="ghost"
          size="md"
          onClick={() => pushPage(target)}
        />
      )}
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
      <GoalsPage page={page} unknown={unknown} show={show} notice={notice} refetch={refetch} />
    );
  }
  if (view === 'availability') {
    return (
      <VStack gap={4}>
        <NoticeBanner notice={notice} />
        <Text color="secondary">{page.availabilityHint}</Text>
        {(page.availabilityGuilds ?? []).length === 0 ? (
          <EmptyState title={page.availabilityNoGuildsText} />
        ) : null}
        {(page.availabilityGuilds as Rec[]).map((g) => (
          <VStack key={g.slug} gap={3}>
            <Heading level={3}>{g.guildName}</Heading>
            <AvailabilityEditor
              slug={g.slug}
              initialSlots={g.slots ?? []}
              page={page}
              unknown={unknown}
              show={show}
              refetch={refetch}
            />
          </VStack>
        ))}
      </VStack>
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
        {entryRow(props.data.gradPage?.gearMyLibTitle, 'gear')}
        {entryRow(page.seasonGoals?.entryLabel, 'goals')}
        {entryRow(page.availabilityTitle, 'availability')}
        {page.agentGrants ? entryRow(page.agentGrants.agentSectionTitle, 'agent') : null}
        {entryRow(page.feedbackEntryLabel, 'feedback')}
        {props.data.viewer?.platformAdmin?.__typename === 'PlatformAdmin'
          ? entryRow('[intern only] internal settings', 'internal')
          : null}
      </List>

      {calFeed ? (
        <VStack gap={2}>
          <Heading level={3}>{calFeed.calendarSectionTitle}</Heading>
          <Text color="secondary">{calFeed.calendarHintText}</Text>
          <TextInput
            label={calFeed.calendarSectionTitle}
            isLabelHidden
            value={calFeed.calendarUrl}
            width="100%"
            onChange={() => {}}
          />
          <HStack gap={2}>
            <Button
              label={calFeed.calendarCopyLabel}
              variant="secondary"
              size="md"
              onClick={() => { void copyCalUrl(); }}
            />
            <Button
              label={calFeed.calendarResetLabel}
              variant="ghost"
              size="md"
              isDisabled={calBusy}
              isLoading={calBusy}
              onClick={() => { void resetCalUrl(); }}
            />
          </HStack>
        </VStack>
      ) : null}

      <VStack gap={3}>
        <Heading level={3}>{page.accountSectionTitle}</Heading>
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
          onClick={() => { props.onClose(); props.onOpenLegal('/terms'); }}
        />
        <Button
          label={props.privacyLabel}
          variant="ghost"
          size="sm"
          onClick={() => { props.onClose(); props.onOpenLegal('/privacy'); }}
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

function FeedbackPage({ page, unknown, show, notice }: {
  page: Rec; unknown: string; show: ShowFn;
  notice: ReturnType<typeof useNotice>['notice'];
}) {
  const [category, setCategory] = useState('PROBLEM');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    const res = await runMutation('SettingsDialogFeedbackMutation',
      { category, text }, 'submitFeedback');
    setBusy(false);
    if (res.ok) {
      setDone(true);
      setText('');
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
            onChange={setCategory}
            size="md"
            layout="hug"
          >
            <SegmentedControlItem value="PROBLEM" label={page.feedbackCategoryProblemLabel} />
            <SegmentedControlItem value="SUGGESTION" label={page.feedbackCategorySuggestionLabel} />
            <SegmentedControlItem value="OTHER" label={page.feedbackCategoryOtherLabel} />
          </SegmentedControl>
          <TextArea
            label={page.feedbackTitle}
            isLabelHidden
            placeholder={page.feedbackPlaceholder}
            value={text}
            rows={5}
            onChange={setText}
          />
          <HStack gap={0} hAlign="start">
            <Button
              label={busy ? page.feedbackSubmittingLabel : page.feedbackSubmitLabel}
              variant="primary"
              size="md"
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

function GoalsPage({ page, unknown, show, notice, refetch }: {
  page: Rec; unknown: string; show: ShowFn;
  notice: ReturnType<typeof useNotice>['notice']; refetch: () => void;
}) {
  const goalsPage: Rec = page.seasonGoals ?? {};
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
      <Text color="secondary">{goalsPage.hint}</Text>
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
      <Text color="secondary">{section?.agentHintText}</Text>
      {grants.length === 0 ? <EmptyState title={section?.agentEmptyText} /> : null}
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

function AvailabilityEditor({ slug, initialSlots, page, unknown, show, refetch }: {
  slug: string;
  initialSlots: UtcSlot[];
  page: Rec;
  unknown: string;
  show: ShowFn;
  refetch: () => void;
}) {
  const weekdayNames: string[] = page.availabilityWeekdayNames ?? [];
  const [slots, setSlots] = useState<LocalSlot[]>(
    () => (initialSlots ?? []).map(utcToLocal),
  );
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    const utc = slots
      .filter((s) => s.start && s.end && s.end > s.start)
      .map(localToUtc);
    const res = await runMutation('AvailabilityEditorSetAvailabilityMutation',
      { input: { slug, slots: utc } }, 'setMyAvailability');
    setSaving(false);
    if (res.ok) {
      show('success', page.availabilitySavedText);
      if (res.payload?.slots) {
        setSlots((res.payload.slots as UtcSlot[]).map(utcToLocal));
      }
      refetch();
    } else {
      show('error', fill(page.availabilitySaveFailedTemplate ?? '', {
        error: res.error || unknown,
      }));
    }
  };
  return (
    <VStack gap={3}>
      {slots.length === 0
        ? <Text color="secondary">{page.availabilityEmptyText}</Text> : null}
      {slots.map((slot, i) => (
        <HStack key={i} gap={2} wrap="wrap" vAlign="end">
          <StackItem size="fill">
            <SelectField
              label={weekdayNames[slot.weekday] ?? page.availabilityTitle}
              value={String(slot.weekday)}
              options={weekdayNames.map((n, d) => ({ value: String(d), label: n }))}
              onChange={(v) => setSlots(slots.map((x, xi) => (
                xi === i ? { ...x, weekday: Number(v) } : x
              )))}
            />
          </StackItem>
          <TimeInput
            label={page.availabilityTitle}
            isLabelHidden
            value={slot.start as never}
            onChange={(v) => setSlots(slots.map((x, xi) => (
              xi === i ? { ...x, start: v ?? '' } : x
            )))}
          />
          <TimeInput
            label={page.availabilityTitle}
            isLabelHidden
            value={slot.end as never}
            onChange={(v) => setSlots(slots.map((x, xi) => (
              xi === i ? { ...x, end: v ?? '' } : x
            )))}
          />
          <Button
            label={page.availabilityRemoveLabel}
            variant="ghost"
            size="md"
            onClick={() => setSlots(slots.filter((_, xi) => xi !== i))}
          />
        </HStack>
      ))}
      <HStack gap={2}>
        <Button
          label={page.availabilityAddSlotLabel}
          variant="secondary"
          size="md"
          onClick={() => setSlots([...slots, { weekday: 5, start: '19:00', end: '22:00' }])}
        />
        <Button
          label={page.availabilitySaveLabel}
          variant="primary"
          size="md"
          isDisabled={saving}
          isLoading={saving}
          onClick={() => { void save(); }}
        />
      </HStack>
    </VStack>
  );
}
