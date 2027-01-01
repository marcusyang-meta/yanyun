// Car detail: GroupingDetailQuery surface — seat grid with
// join/leave/proxy signup (incl. the same-week duplicate
// confirm flow), manage actions (edit/disband/complete/reopen),
// clone/merge/nudge/recurrence-stop/auto-signup/template-save, ally sharing,
// scheduling advice, recap + combat-report sections, roster answers,
// share link/image. Presence of server-composed action objects is
// the permission verdict; the client holds no permission logic.
// All copy is backend-served.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Card } from '@astryxdesign/core/Card';
import { List, ListItem } from '@astryxdesign/core/List';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Token } from '@astryxdesign/core/Token';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { PlusIcon, CheckIcon } from '@heroicons/react/24/outline';
import { executeOperation, useOperationQuery } from '../../lib/graphql';
import { fill } from '../../lib/format';
import { avatarToneClass } from '../avatarTone';
import {
  ErrorBanner, LoadingRows, SectionTitle, StatusLine, Tags, useCompact,
} from '../shared';
import { type DetailAction, useCarDialog, useCurrentCarVisit, useWeekWarning } from './useCarDialog';
import { CarForm } from './CarForm';
import {
  ConfirmDialog, FormDialog, LockedCard, MultilineText, NoticeBanner, SelectField,
  copyText, failureText, guildBase, runMutation, shareCardImage, useGuildLiveRefetch,
  useNotice, type Notice, type Rec,
} from './common';

const WEEK_DUPLICATE_ERROR_CODE = 'alreadyBookedThisWeek';

/* One-click signup (marcus ruling 2026-12-27): when the backend
 * composed joinAction.defaultWeapon (viewer's last-used sect)
 * and no required custom field needs an answer, sign up
 * directly — no dialog. Week-duplicate still asks first via
 * the confirm dialog; auto-signup respects the existing opt-in
 * state and is never silently enabled. Returns false when the
 * caller should open the join dialog instead. */
export function useOneClickJoin({ unknown, show, refetch }: {
  unknown: string; show: Show; refetch: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const warning = useWeekWarning<{
    page: Rec; message: string; retry: () => Promise<void>;
  }>();
  const weekConfirm = warning.value;

  const submit = async (args: {
    page: Rec; groupingId: string; seatIndex: number; selfName: string;
    weapon: string; autoSignup: Rec | null;
  }, confirmWeekDuplicate: boolean): Promise<void> => {
    const page = args.page;
    setBusyId(args.groupingId);
    try {
      const data = await executeOperation<Rec>('SeatGridJoinMutation', {
        input: {
          groupingId: args.groupingId, nickname: args.selfName,
          weapon: args.weapon, seatIndex: args.seatIndex, answers: [],
          ...(confirmWeekDuplicate ? { confirmWeekDuplicate: true } : {}),
          ...(args.autoSignup ? { autoSignupNext: !!args.autoSignup.enabled } : {}),
        },
      });
      const payload = data?.joinGrouping ?? null;
      if (payload?.ok) {
        show('success', page.seatToastJoined);
        refetch();
      } else if (!confirmWeekDuplicate && payload?.errorCode === WEEK_DUPLICATE_ERROR_CODE) {
        warning.open({
          page,
          message: payload?.error || unknown,
          retry: () => submit(args, true),
        });
      } else {
        show('error', failureText(page.seatToastJoinFailedTemplate, payload?.error, unknown));
      }
    } catch (e) {
      show('error', failureText(
        page.seatToastJoinFailedTemplate,
        e instanceof Error ? e.message : String(e),
        unknown,
      ));
    } finally {
      setBusyId(null);
    }
  };

  const tryJoin = (args: {
    page: Rec; groupingId: string; joinAction: Rec | null;
    customFields: Rec[]; selfName: string;
  }): boolean => {
    const weapon = args.joinAction?.defaultWeapon;
    if (!args.joinAction || !weapon) return false;
    if ((args.customFields ?? []).some((f) => f.required)) return false;
    void submit({
      page: args.page,
      groupingId: args.groupingId,
      seatIndex: args.joinAction.seatIndex,
      selfName: args.selfName,
      weapon,
      autoSignup: args.joinAction.autoSignup ?? null,
    }, false);
    return true;
  };

  const weekConfirmDialog = weekConfirm ? (
    <ConfirmDialog
      isOpen
      title={weekConfirm.page.seatWeekDuplicateTitle}
      message={weekConfirm.message}
      okLabel={weekConfirm.page.confirmOkLabel}
      cancelLabel={weekConfirm.page.confirmCancelLabel}
      busy={busyId != null}
      onOk={() => { warning.close(); warning.clear(); void weekConfirm.retry(); }}
      onCancel={warning.close}
    />
  ) : null;

  return { busyId, tryJoin, weekConfirmDialog };
}

type Show = (status: Notice['status'], title: string) => void;

export function CarDetail({ slug, carId, frame, defaultNickname, unknownErrorText, unavailable, onBack }: {
  slug: string;
  carId: string;
  defaultNickname: string;
  unknownErrorText: string;
  frame: (content: React.ReactNode, title?: string) => React.ReactElement;
  unavailable: React.ReactNode;
  onBack: () => void;
}) {
  const navigate = useNavigate();
  const { notice, show } = useNotice();
  const { data, error, loading, refetch } = useOperationQuery<Rec>('GroupingDetailQuery', {
    slug, id: carId,
  });
  useGuildLiveRefetch(slug, refetch);

  const [busy, setBusy] = useState(false);
  const dialog = useCarDialog();
  const location = useLocation();
  // Cloning and disbanding return to the list. Wait for the modal's
  // Back to finish before using the detail's original return path.
  const [returnKey, setReturnKey] = useState<string>();
  useEffect(() => {
    if (!returnKey || dialog.target) return;
    setReturnKey(undefined);
    if (returnKey === location.key) onBack();
  }, [returnKey, location.key, dialog.target, onBack]);
  const finish = () => {
    setReturnKey(location.state.carDialog.originKey);
    dialog.close();
  };
  const oneClick = useOneClickJoin({ unknown: unknownErrorText, show, refetch });

  const page: Rec | null = data?.viewer?.guild?.grouping ?? null;
  const unknown = data?.viewer?.commonUnknownErrorText ?? unknownErrorText;

  if (loading && !data) return frame(<LoadingRows />);
  if (error) {
    return frame(
      <VStack gap={4}>
        <ErrorBanner title={unknown} />
      </VStack>
    );
  }

  if (!page?.grouping) return frame(unavailable);
  const g: Rec = page.grouping;
  const open = (action: DetailAction) => dialog.open({ mode: 'detail', action, slug, id: g.id });
  const action = dialog.target?.mode === 'detail' && dialog.target.slug === slug
    && dialog.target.id === g.id ? dialog.target.action : null;

  const typeShort: Record<string, string> = {
    ACTIVITY: page.typeShortActivity, TALENT: page.typeShortTalent, RACE: page.typeShortRace,
    TOWER: page.typeShortTower, GATHER: page.typeShortGather, EXPLORE: page.typeShortCoopExplore,
  };
  const ma: Rec | null = page.manageActions ?? null;
  const seats: Rec[] = g.seats ?? [];
  const completed = g.status === 'completed';
  const statusLabel = g.status === 'open' ? page.detailStatusOpenLabel
    : completed ? page.detailStatusCompletedLabel : g.status;

  const act = async (
    promise: Promise<{ ok: boolean; error: string | null }>,
    successText: string,
    failTemplate: string | undefined,
    after?: () => void,
  ) => {
    setBusy(true);
    try {
      const res = await promise;
      if (after && !dialog.isCurrent()) return;
      if (res.ok) {
        show('success', successText);
        if (after) after();
        else refetch();
      } else {
        show('error', failureText(failTemplate, res.error, unknown));
      }
    } finally {
      setBusy(false);
    }
  };

  const shareLink = async () => {
    const ok = await copyText(page.shareUrl);
    show(ok ? 'success' : 'error', ok ? page.detailLinkCopied : page.detailCopyFailedManual);
  };

  const shareImage = async () => {
    if (!page.shareImageUrl) return;
    await shareCardImage({
      imageUrl: page.shareImageUrl,
      shareText: `${g.title} ${page.shareUrl}`,
      linkUrl: page.shareUrl,
      copiedText: page.detailShareImageCopied,
      savedText: page.detailShareImageSaved,
      failedText: page.detailShareImageFailed,
      manualText: page.detailCopyFailedManual,
      show,
    });
  };

  const moreActions = [
    ...(page.templateSave ? [{ id: 'template', label: page.templateSave.buttonLabel, onClick: () => open('template') }] : []),
    ...(page.merge ? [{ id: 'merge', label: page.merge.buttonLabel, onClick: () => open('merge') }] : []),
    ...(page.cloneAction ? [{ id: 'clone', label: page.cloneAction.buttonLabel, onClick: () => open('clone') }] : []),
    ...(page.recurrence ? [{ id: 'recurrence', label: page.recurrence.buttonLabel, onClick: () => open('recurrence') }] : []),
    ...(page.nudgeCopy ? [{ id: 'nudge', label: page.nudgeCopy.buttonLabel, onClick: () => open('nudge') }] : []),
    ...(ma && !completed ? [{ id: 'complete', label: busy ? ma.completingLabel : ma.completeLabel, isDisabled: busy, onClick: () => open('complete') }] : []),
    ...(ma && completed ? [{ id: 'restore', label: ma.restoreLabel, isDisabled: busy, onClick: () => { void act(runMutation('GroupingDetailReopenMutation', { id: g.id }, 'reopenGrouping'), page.detailToastRestored, page.detailToastRestoreFailedTemplate); } }] : []),
  ];
  return frame(
    <VStack gap={4}>
      <NoticeBanner notice={notice} />

      <VStack gap={2}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Tags items={[typeShort[g.type] ?? g.type].filter(Boolean)} />
        </HStack>
        {g.startTimeText ? (
          <Text weight="semibold" color="accent" hasTabularNumbers>{g.startTimeText}</Text>
        ) : null}
        <HStack gap={3} vAlign="center" wrap="wrap">
          <StatusLine
            variant={g.status === 'open' ? 'success' : 'neutral'}
            label={statusLabel}
            meta={completed ? page.detailCompletedHint : (page.detailOpenHint ?? undefined)}
          />
          {g.dungeon?.name ? (
            <Text color="secondary" maxLines={1}>{g.dungeon.name}</Text>
          ) : null}
        </HStack>
      </VStack>

      <HStack gap={2} wrap="wrap" vAlign="center">
        {g.joinAction ? (
          <Button
            label={page.detailJoinLabel}
            variant="primary"
            size="md"
            isDisabled={oneClick.busyId === g.id}
            isLoading={oneClick.busyId === g.id}
            onClick={() => {
              const handled = oneClick.tryJoin({
                page, groupingId: g.id, joinAction: g.joinAction,
                customFields: g.customFields ?? [], selfName: defaultNickname,
              });
              if (!handled) dialog.open({ mode: 'self', slug, id: g.id, seat: g.joinAction.seatIndex });
            }}
          />
        ) : g.leaveAction ? (
          <Button
            label={page.seatLeaveConfirmTitle}
            variant="secondary"
            size="md"
            onClick={() => open('leave')}
          />
        ) : null}
        <Button
          label={page.detailShareLabel}
          variant="secondary"
          size="md"
          onClick={() => { void shareLink(); }}
        />
        {page.shareImageUrl ? (
          <Button
            label={page.detailShareImageLabel}
            variant="secondary"
            size="md"
            onClick={() => { void shareImage(); }}
          />
        ) : null}
      </HStack>
      {action === 'template' && page.templateSave ? (
        <TemplateSaveButton page={page} g={g} unknown={unknown} show={show} startOpen onClosed={dialog.close} />
      ) : null}
      {action === 'merge' && page.merge ? (
        <MergeButton page={page} g={g} unknown={unknown} show={show} refetch={refetch} startOpen onClosed={dialog.close} />
      ) : null}
      {action === 'clone' && page.cloneAction ? (
        <CloneButton page={page} g={g} unknown={unknown} show={show} onDone={finish} startOpen onClosed={dialog.close} />
      ) : null}
      {action === 'recurrence' && page.recurrence ? (
        <RecurrenceButton page={page} g={g} unknown={unknown} show={show} refetch={refetch} startOpen onClosed={dialog.close} />
      ) : null}
      {action === 'nudge' && page.nudgeCopy ? (
        <NudgeButton page={page} show={show} startOpen onClosed={dialog.close} />
      ) : null}

      {page.allySharing && !completed ? (
        <AllySharingControl
          key={`${page.allySharing.allyVisible}-${page.allySharing.visitorSlots}`}
          slug={slug}
          page={page}
          g={g}
          unknown={unknown}
          show={show}
          refetch={refetch}
        />
      ) : null}

      {oneClick.weekConfirmDialog}
      {dialog.signup && dialog.matches(slug, g) ? (
        <JoinDialog
          slug={slug}
          car={g}
          seatIndex={dialog.signup.seat}
          selfName={defaultNickname}
          page={page}
          initialMode={dialog.signup.mode}
          autoSignup={dialog.signup.mode === 'self' ? g.joinAction.autoSignup ?? null : undefined}
          unknown={unknown}
          show={show}
          onClose={dialog.close}
          onJoined={() => { dialog.close(); refetch(); }}
        />
      ) : null}
      {action === 'leave' && g.leaveAction ? (
        <ConfirmDialog
          isOpen
          title={page.seatLeaveConfirmTitle}
          message={fill(page.seatLeaveConfirmMessageTemplate ?? '', {
            nickname: g.leaveAction.nickname ?? '',
          })}
          okLabel={page.confirmOkLabel}
          cancelLabel={page.confirmCancelLabel}
          busy={busy}
          onOk={() => {
            dialog.close();
            void act(
              runMutation('SeatGridLeaveMutation',
                { input: { groupingId: g.id, uid: g.leaveAction.uid } },
                'leaveGrouping'),
              page.seatToastLeft,
              page.seatToastLeaveFailedTemplate,
            );
          }}
          onCancel={dialog.close}
        />
      ) : null}

      <SeatGrid
        slug={slug}
        car={g}
        seats={seats}
        status={g.status}
        maxSlots={g.maxSlots}
        defaultNickname={defaultNickname}
        page={page}
        unknown={unknown}
        show={show}
        refetch={refetch}
        joinAction={g.joinAction ?? null}
        actions={(
          <HStack gap={2} vAlign="center" wrap="wrap">
            {g.proxyAction ? (
              <Button
                label={page.seatProxyTabLabel}
                variant="secondary"
                size="md"
                onClick={() => dialog.open({ mode: 'proxy', slug, id: g.id, seat: g.proxyAction.seatIndex })}
              />
            ) : null}
            {ma && !completed ? (
              <Button label={ma.editLabel} variant="secondary" size="md" onClick={() => open('edit')} />
            ) : null}
            {moreActions.length > 0 && (
              <MoreMenu label={page.detailMoreActionsLabel} size="md" items={moreActions} />
            )}
          </HStack>
        )}
        oneClick={oneClick}
      />

      {page.autoSignup ? (
        <AutoSignupControl
          key={String(page.autoSignup.enabled)}
          page={page}
          g={g}
          unknown={unknown}
          show={show}
          refetch={refetch}
        />
      ) : null}

      {page.schedulingAdvice ? (
        <SchedulingAdvice
          page={page}
          g={g}
          seats={seats}
          unknown={unknown}
          show={show}
          refetch={refetch}
        />
      ) : null}

      <RecapSection page={page} g={g} unknown={unknown} show={show} refetch={refetch}
        confirming={action === 'recap'} onOpen={() => open('recap')} onClose={dialog.close} />

      <CombatSection
        slug={slug}
        page={page}
        g={g}
        unknown={unknown}
        show={show}
        refetch={refetch}
        onOpenReport={(encounterId) => navigate(
          `${guildBase(slug)}/car/${g.id}/report?encounter=${encounterId}`,
          { state: { guildLink: true } },
        )}
      />

      {(page.rosterAnswers ?? []).length > 0 ? (
        <VStack gap={2}>
          <SectionTitle title={page.rosterAnswersTitle} />
          <List density="compact" hasDividers edge="outset">
            {(page.rosterAnswers as Rec[]).map((a, i) => (
              <ListItem
                key={i}
                align="center"
                label={(
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text weight="semibold">{a.nickname}</Text>
                    <Text color="secondary">{a.fieldLabel}</Text>
                  </HStack>
                )}
                endContent={<Text>{a.value}</Text>}
              />
            ))}
          </List>
        </VStack>
      ) : null}

      {ma && !completed && (
        <Card padding={3} elevation="none">
          <Button variant="destructive" label={busy ? ma.disbandingLabel : ma.disbandLabel}
            isDisabled={busy} onClick={() => open('disband')} />
        </Card>
      )}

      {ma && !completed && action === 'disband' ? (
        <ConfirmDialog
          isOpen
          title={ma.disbandConfirmTitle}
          message={fill(ma.disbandConfirmMessageTemplate ?? '', { title: g.title })}
          okLabel={page.confirmOkLabel}
          cancelLabel={page.confirmCancelLabel}
          busy={busy}
          onOk={() => {
            void act(
              runMutation('GroupingDetailDeleteMutation', { id: g.id }, 'disbandGrouping'),
              page.detailToastDisbanded,
              page.detailToastDisbandFailedTemplate,
              finish,
            );
          }}
          onCancel={dialog.close}
        />
      ) : null}
      {ma && !completed && action === 'complete' ? (
        <ConfirmDialog
          isOpen
          title={ma.completeConfirmTitle}
          message={fill(ma.completeConfirmMessageTemplate ?? '', { title: g.title })}
          okLabel={page.confirmOkLabel}
          cancelLabel={page.confirmCancelLabel}
          busy={busy}
          onOk={() => {
            dialog.close();
            void act(
              runMutation('GroupingDetailCompleteMutation', { id: g.id }, 'completeGrouping'),
              page.detailToastCompleted,
              page.detailToastCompleteFailedTemplate,
            );
          }}
          onCancel={dialog.close}
        />
      ) : null}

      {action === 'edit' && ma && !completed ? (
        <CarForm
          slug=""
          mode="edit"
          groupingId={g.id}
          text={{ ...page, unknownErrorText: unknown }}
          initial={{
            title: g.title ?? '', type: g.type,
            startsAt: g.startsAt ?? '', maxSlots: g.maxSlots ?? null,
          }}
          onClose={dialog.close}
          onDone={() => { dialog.close(); refetch(); }}
        />
      ) : null}
    </VStack>, g.title,
  );
}

/* ---------- Manage-action dialogs ---------- */

function TemplateSaveButton({ page, g, unknown, show, startOpen, onClosed }: {
  page: Rec; g: Rec; unknown: string; show: Show; startOpen?: boolean; onClosed?: () => void;
}) {
  const ts = page.templateSave;
  const [openState, setOpenState] = useState(!!startOpen);
  const open = openState;
  const setOpen = (v: boolean) => { setOpenState(v); if (!v) onClosed?.(); };
  const [name, setName] = useState(startOpen ? g.title : '');
  const [busy, setBusy] = useState(false);
  return (
    <>
      {startOpen ? null : (
        <Button
        label={ts.buttonLabel}
        variant="secondary"
        size="md"
        onClick={() => { setName(g.title); setOpen(true); }}
      />
      )}
      {open ? (
        <FormDialog
          isOpen
          onClose={() => setOpen(false)}
          title={ts.dialogTitle}
          width={440}
          footer={(
            <HStack gap={2} hAlign="end">
              <Button label={page.confirmCancelLabel} variant="secondary" size="md" onClick={() => setOpen(false)} />
              <Button
                label={ts.submitLabel}
                variant="primary"
                size="md"
                isDisabled={busy}
                isLoading={busy}
                onClick={() => {
                  setBusy(true);
                  void runMutation('GroupingDetailSaveTemplateMutation',
                    { input: { groupingId: g.id, name: name.trim() || g.title } },
                    'saveGroupingTemplate')
                    .then((res) => {
                      if (res.ok) { show('success', ts.toastSaved); setOpen(false); }
                      else show('error', failureText(ts.toastFailedTemplate, res.error, unknown));
                    })
                    .finally(() => setBusy(false));
                }}
              />
            </HStack>
          )}
        >
          <TextInput label={ts.nameLabel} value={name} onChange={setName} width="100%" />
        </FormDialog>
      ) : null}
    </>
  );
}

function CloneButton({ page, g, unknown, show, onDone, startOpen, onClosed }: {
  page: Rec; g: Rec; unknown: string; show: Show; onDone: () => void; startOpen?: boolean; onClosed?: () => void;
}) {
  const ca = page.cloneAction;
  const isCurrent = useCurrentCarVisit();
  const [openState, setOpenState] = useState(!!startOpen);
  const open = openState;
  const setOpen = (v: boolean) => { setOpenState(v); if (!v) onClosed?.(); };
  const [title, setTitle] = useState('');
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState(20);
  const [minute, setMinute] = useState(0);
  const [busy, setBusy] = useState(false);

  const seededRef = useRef(false);
  if (startOpen && !seededRef.current) {
    seededRef.current = true;
    // Seed during first render so the dialog opens populated.
    queueMicrotask(() => openClone());
  }
  const openClone = () => {
    setTitle(g.title);
    const d = new Date((parseInt(ca.defaultStartsAt, 10) || 0) * 1000);
    setMonth(d.getMonth() + 1);
    setDay(d.getDate());
    setHour(d.getHours());
    setMinute(d.getMinutes());
    setOpen(true);
  };

  const doClone = async () => {
    const now = new Date();
    const dt = new Date(now.getFullYear(), month - 1, day, hour, minute, 0);
    if (dt.getTime() < Date.now()) dt.setFullYear(dt.getFullYear() + 1);
    setBusy(true);
    try {
      const res = await runMutation('GroupingDetailCloneMutation', {
        input: {
          groupingId: g.id,
          title: title.trim() || g.title,
          startsAt: String(Math.floor(dt.getTime() / 1000)),
        },
      }, 'cloneGrouping');
      if (!isCurrent()) return;
      if (res.ok) {
        show('success', ca.toastCloned);
        const skipped: string[] = res.payload?.skippedNames ?? [];
        if (skipped.length) {
          show('info', fill(ca.toastSkippedTemplate ?? '', { names: skipped.join('、') }));
        }
        onDone();
      } else {
        show('error', failureText(ca.toastFailedTemplate, res.error, unknown));
      }
    } finally {
      setBusy(false);
    }
  };

  const minuteOptions = [...new Set([0, 15, 30, 45, minute])].sort((a, b) => a - b);
  return (
    <>
      {startOpen ? null : (
        <Button label={ca.buttonLabel} variant="secondary" size="md" onClick={openClone} />
      )}
      {open ? (
        <FormDialog
          isOpen
          onClose={() => setOpen(false)}
          title={ca.dialogTitle}
          width={520}
          footer={(
            <HStack gap={2} hAlign="end">
              <Button label={page.confirmCancelLabel} variant="secondary" size="md" onClick={() => setOpen(false)} />
              <Button
                label={page.formSubmitCreateLabel}
                variant="primary"
                size="md"
                isDisabled={busy}
                isLoading={busy}
                onClick={() => { void doClone(); }}
              />
            </HStack>
          )}
        >
          <VStack gap={3}>
            <TextInput
              label={page.formTitleLabel}
              placeholder={page.formTitlePlaceholder}
              value={title}
              onChange={setTitle}
              width="100%"
            />
            <HStack gap={2} wrap="wrap">
              <StackItem size="fill">
                <SelectField
                  label={fill(page.formMonthTemplate ?? '', { n: month })}
                  value={String(month)}
                  options={Array.from({ length: 12 }, (_, i) => ({
                    value: String(i + 1),
                    label: fill(page.formMonthTemplate ?? '', { n: i + 1 }),
                  }))}
                  onChange={(v) => setMonth(Number(v))}
                />
              </StackItem>
              <StackItem size="fill">
                <SelectField
                  label={fill(page.formDayTemplate ?? '', { n: day })}
                  value={String(day)}
                  options={Array.from({ length: 31 }, (_, i) => ({
                    value: String(i + 1),
                    label: fill(page.formDayTemplate ?? '', { n: i + 1 }),
                  }))}
                  onChange={(v) => setDay(Number(v))}
                />
              </StackItem>
              <StackItem size="fill">
                <SelectField
                  label={fill(page.formHourTemplate ?? '', { n: hour })}
                  value={String(hour)}
                  options={Array.from({ length: 24 }, (_, i) => ({
                    value: String(i),
                    label: fill(page.formHourTemplate ?? '', { n: i }),
                  }))}
                  onChange={(v) => setHour(Number(v))}
                />
              </StackItem>
              <StackItem size="fill">
                <SelectField
                  label={fill(page.formMinuteTemplate ?? '', { n: minute })}
                  value={String(minute)}
                  options={minuteOptions.map((m) => ({
                    value: String(m),
                    label: fill(page.formMinuteTemplate ?? '', { n: m }),
                  }))}
                  onChange={(v) => setMinute(Number(v))}
                />
              </StackItem>
            </HStack>
          </VStack>
        </FormDialog>
      ) : null}
    </>
  );
}

function MergeButton({ page, g, unknown, show, refetch, startOpen, onClosed }: {
  page: Rec; g: Rec; unknown: string; show: Show; refetch: () => void; startOpen?: boolean; onClosed?: () => void;
}) {
  const merge = page.merge;
  const [openState, setOpenState] = useState(!!startOpen);
  const open = openState;
  const setOpen = (v: boolean) => { setOpenState(v); if (!v) onClosed?.(); };
  const [pick, setPick] = useState<Rec | null>(null);
  const [busy, setBusy] = useState(false);

  const doMerge = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      const res = await runMutation('GroupingDetailMergeMutation',
        { input: { targetId: g.id, sourceId: pick.id } }, 'mergeGrouping');
      if (res.ok) {
        show('success', merge.toastMerged);
        setOpen(false);
        setPick(null);
        refetch();
      } else {
        show('error', failureText(merge.toastFailedTemplate, res.error, unknown));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {startOpen ? null : (
        <Button
        label={merge.buttonLabel}
        variant="secondary"
        size="md"
        onClick={() => { setPick(null); setOpen(true); }}
      />
      )}
      {open ? (
        <FormDialog
          isOpen
          onClose={() => setOpen(false)}
          title={pick ? merge.confirmTitle : merge.dialogTitle}
          width={480}
          footer={pick ? (
            <HStack gap={2} hAlign="end">
              <Button label={page.confirmCancelLabel} variant="secondary" size="md" onClick={() => setPick(null)} />
              <Button
                label={merge.confirmSubmitLabel}
                variant="primary"
                size="md"
                isDisabled={busy}
                isLoading={busy}
                onClick={() => { void doMerge(); }}
              />
            </HStack>
          ) : (
            <HStack gap={2} hAlign="end">
              <Button label={page.confirmCancelLabel} variant="secondary" size="md" onClick={() => setOpen(false)} />
            </HStack>
          )}
        >
          {pick ? (
            <Text color="secondary">
              {fill(merge.confirmMessageTemplate ?? '', { title: pick.title })}
            </Text>
          ) : (merge.candidates ?? []).length === 0 ? (
            <Text color="secondary">{merge.emptyText}</Text>
          ) : (
            <List density="compact" hasDividers edge="outset">
              {(merge.candidates as Rec[]).map((c) => (
                <ListItem
                  key={c.id}
                  align="center"
                  onClick={() => setPick(c)}
                  label={(
                    <VStack gap={0}>
                      <Text weight="semibold" maxLines={1}>{c.title}</Text>
                      {c.metaText ? (
                        <Text type="supporting" color="secondary" maxLines={1}>{c.metaText}</Text>
                      ) : null}
                    </VStack>
                  )}
                />
              ))}
            </List>
          )}
        </FormDialog>
      ) : null}
    </>
  );
}

function RecurrenceButton({ page, g, unknown, show, refetch, startOpen, onClosed }: {
  page: Rec; g: Rec; unknown: string; show: Show; refetch: () => void; startOpen?: boolean; onClosed?: () => void;
}) {
  const recurrence = page.recurrence;
  const [openState, setOpenState] = useState(!!startOpen);
  const open = openState;
  const setOpen = (v: boolean) => { setOpenState(v); if (!v) onClosed?.(); };
  const [busy, setBusy] = useState(false);
  return (
    <>
      {startOpen ? null : (
        <Button
        label={recurrence.buttonLabel}
        variant="secondary"
        size="md"
        isDisabled={busy}
        onClick={() => setOpen(true)}
      />
      )}
      <ConfirmDialog
        isOpen={open}
        title={recurrence.confirmTitle}
        message={fill(recurrence.confirmMessageTemplate ?? '', { title: g.title })}
        okLabel={page.confirmOkLabel}
        cancelLabel={page.confirmCancelLabel}
        busy={busy}
        onOk={() => {
          setOpen(false);
          setBusy(true);
          void runMutation('GroupingDetailStopRecurrenceMutation',
            { input: { groupingId: g.id } }, 'stopGroupingRecurrence')
            .then((res) => {
              if (res.ok) { show('success', recurrence.toastStopped); refetch(); }
              else show('error', failureText(recurrence.toastFailedTemplate, res.error, unknown));
            })
            .finally(() => setBusy(false));
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

function NudgeButton({ page, show, startOpen, onClosed }: { page: Rec; show: Show; startOpen?: boolean; onClosed?: () => void }) {
  const nc = page.nudgeCopy;
  const [openState, setOpenState] = useState(!!startOpen);
  const open = openState;
  const setOpen = (v: boolean) => { setOpenState(v); if (!v) onClosed?.(); };
  const [text, setText] = useState(nc.text ?? '');
  return (
    <>
      {startOpen ? null : (
        <Button
        label={nc.buttonLabel}
        variant="secondary"
        size="md"
        onClick={() => { setText(nc.text ?? ''); setOpen(true); }}
      />
      )}
      {open ? (
        <FormDialog
          isOpen
          onClose={() => setOpen(false)}
          title={nc.dialogTitle}
          width={520}
          footer={(
            <HStack gap={2} hAlign="end">
              <Button label={page.confirmCancelLabel} variant="secondary" size="md" onClick={() => setOpen(false)} />
              {nc.text ? (
                <Button
                  label={nc.copyLabel}
                  variant="primary"
                  size="md"
                  onClick={() => {
                    void copyText(text).then((ok) => {
                      if (ok) show('success', nc.copiedToast);
                    });
                  }}
                />
              ) : null}
            </HStack>
          )}
        >
          <VStack gap={3}>
            {nc.hintText ? <Text color="secondary">{nc.hintText}</Text> : null}
            {nc.text ? (
              <TextArea
                label={nc.dialogTitle}
                isLabelHidden
                value={text}
                onChange={setText}
                rows={6}
              />
            ) : (
              <Text color="secondary">{nc.emptyText}</Text>
            )}
          </VStack>
        </FormDialog>
      ) : null}
    </>
  );
}

function AllySharingControl({ slug, page, g, unknown, show, refetch }: {
  slug: string; page: Rec; g: Rec; unknown: string; show: Show; refetch: () => void;
}) {
  const ctl = page.allySharing;
  const [enabled, setEnabled] = useState<boolean>(!!ctl.allyVisible);
  const [slots, setSlots] = useState<string>(String(ctl.visitorSlots ?? 0));
  const [busy, setBusy] = useState(false);
  return (
    <Card padding={4} elevation="low">
      <VStack gap={3}>
        <VStack gap={0}>
          <Text weight="semibold">{ctl.title}</Text>
          {ctl.hint ? <Text type="supporting" color="secondary">{ctl.hint}</Text> : null}
        </VStack>
        <HStack gap={3} wrap="wrap" vAlign="end">
          <Switch label={ctl.allyVisibleLabel} value={enabled} onChange={setEnabled} />
          <TextInput
            label={ctl.visitorSlotsLabel}
            value={slots}
            onChange={(v) => setSlots(v.replace(/[^0-9]/g, ''))}
            width={120}
          />
          <Button
            label={ctl.saveLabel}
            variant="secondary"
            size="md"
            isDisabled={busy}
            isLoading={busy}
            onClick={() => {
              setBusy(true);
              void runMutation('GroupingDetailAllySharingMutation', {
                slug,
                groupingId: g.id,
                allyVisible: enabled,
                visitorSlots: Math.max(0, parseInt(slots || '0', 10) || 0),
              }, 'setGroupingAllySharing')
                .then((res) => {
                  if (res.ok) refetch();
                  else show('error', res.error || unknown);
                })
                .finally(() => setBusy(false));
            }}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

/* ---------- Auto-signup toggle (weekly series) ---------- */

// Standalone opt-in/opt-out for the series: rendered only when
// the server composed the control object (active series + writer).
// Enabling requires a seat in this car (the server refuses with
// notSeated otherwise and the toast explains); disabling always
// works. The join dialog carries the same toggle at signup time.
function AutoSignupControl({ page, g, unknown, show, refetch }: {
  page: Rec; g: Rec; unknown: string; show: Show; refetch: () => void;
}) {
  const ctl = page.autoSignup;
  const [enabled, setEnabled] = useState<boolean>(!!ctl.enabled);
  const [busy, setBusy] = useState(false);
  return (
    <Card padding={4} elevation="low">
      <VStack gap={1}>
        <Switch
          label={ctl.label}
          value={enabled}
          onChange={(next) => {
            if (busy) return;
            setEnabled(next);
            setBusy(true);
            void runMutation('GroupingDetailAutoSignupMutation', {
              input: { groupingId: g.id, enabled: next },
            }, 'setGroupingAutoSignup')
              .then((res) => {
                if (res.ok) {
                  show('success', next ? ctl.toastEnabled : ctl.toastDisabled);
                  refetch();
                } else {
                  setEnabled(!next);
                  show('error', failureText(ctl.toastFailedTemplate, res.error, unknown));
                }
              })
              .finally(() => setBusy(false));
          }}
        />
        {ctl.hint ? <Text type="supporting" color="secondary">{ctl.hint}</Text> : null}
      </VStack>
    </Card>
  );
}

/* ---------- Seat grid + join ---------- */

function SeatGrid({ slug, car, seats, status, maxSlots, defaultNickname, page, unknown, show, refetch, joinAction, actions, oneClick }: {
  slug: string;
  car: Rec;
  seats: Rec[];
  status: string;
  maxSlots: number;
  defaultNickname: string;
  page: Rec;
  unknown: string;
  show: Show;
  refetch: () => void;
  joinAction?: Rec | null;
  actions: React.ReactNode;
  oneClick?: ReturnType<typeof useOneClickJoin>;
}) {
  const dialog = useCarDialog();
  const groupingId = car.id;
  const target = dialog.target;
  const leaveSeat = target?.mode === 'remove' && target.slug === slug && target.id === groupingId
    && seats.find(seat => seat.index === target.seat && seat.occupied && seat.actions);
  const [busy, setBusy] = useState(false);

  const seatMap = new Map(seats.map((s) => [s.index, s]));
  const cells: Rec[] = [];
  for (let i = 0; i < maxSlots; i++) {
    cells.push(seatMap.get(i) ?? { index: i, occupied: false });
  }

  const confirmLeave = async () => {
    if (!leaveSeat) return;
    setBusy(true);
    try {
      const res = await runMutation('SeatGridLeaveMutation',
        { input: { groupingId, uid: leaveSeat.uid } }, 'leaveGrouping');
      if (res.ok) {
        show('success', page.seatToastLeft);
        dialog.close();
        refetch();
      } else {
        show('error', failureText(page.seatToastLeaveFailedTemplate, res.error, unknown));
      }
    } finally {
      setBusy(false);
    }
  };

  const isCompact = useCompact();
  const occupied = cells.filter(seat => seat.occupied).sort((a, b) => Number(!!b.mine) - Number(!!a.mine));
  const occupiedCount = occupied.length;
  // Empty seats collapse into one invite row: eight identical
  // "empty seat" rows read as noise, and the seat index carries
  // no meaning until someone sits, so joining takes the first
  // empty index and the dialog keeps self/proxy modes.
  const firstEmpty = cells.find((c) => !c.occupied);
  const emptyCount = maxSlots - occupiedCount;
  const peopleText = fill(page.detailPeopleTemplate ?? '', {
    occupied: occupiedCount, max: maxSlots,
  });
  // The roster surface is a Card, not an Astryx Section: Section
  // bleeds out of its container with negative container-padding
  // margins (first-child marginTop = -20px on desktop), which
  // pulled the roster up over the action button row above it.
  return (
    <VStack gap={3}>
      <Card padding={isCompact ? 2 : 3} elevation="low">
        <VStack gap={1}>
          <HStack gap={3} vAlign="center" wrap="wrap">
            <Text weight="semibold" hasTabularNumbers textWrap="nowrap">{peopleText}</Text>
            <div style={{ width: 96, flexShrink: 0 }}>
              <ProgressBar
                label={peopleText}
                isLabelHidden
                value={occupiedCount}
                max={Math.max(1, maxSlots)}
                variant="neutral"
              />
            </div>
            {actions}
          </HStack>
          <List density="compact" hasDividers edge="flush">
            {occupied.map((seat) => (
              <ListItem
                key={seat.index}
                align="center"
                className={seat.mine ? 'seat-row seat-row-mine' : 'seat-row'}
                startContent={(
                  <Avatar
                    name={seat.nickname ?? ''}
                    shape="circle"
                    size="sm"
                    tooltip={false}
                    className={avatarToneClass(seat.uid ?? seat.nickname ?? '')}
                  />
                )}
                label={(
                  <HStack gap={2} vAlign="center">
                    <Text weight="semibold" color={seat.mine ? 'accent' : 'primary'} maxLines={1}>
                      {seat.nickname}
                    </Text>
                    {seat.weapon ? <Token label={seat.weapon} size="sm" /> : null}
                    {seat.role ? (
                      <Text type="supporting" color="secondary" maxLines={1}>{seat.role}</Text>
                    ) : null}
                  </HStack>
                )}
                endContent={seat.actions && !(seat.mine && car.leaveAction) ? (
                  // Wrapper carries the hover-reveal class: MoreMenu's
                  // own className lands on its popover root, not the
                  // trigger, so it cannot anchor row-hover CSS.
                  <span className="seat-menu">
                    <MoreMenu
                      label={seat.actions.cancelLabel}
                      size="sm"
                      items={[{
                        id: 'leave',
                        label: seat.actions.cancelLabel,
                        variant: 'destructive',
                        isDisabled: busy,
                        onClick: () => dialog.open({ mode: 'remove', slug, id: groupingId, seat: seat.index }),
                      }]}
                    />
                  </span>
                ) : undefined}
              />
            ))}
            {firstEmpty && status === 'open' ? (
              <ListItem
                key="empty-invite"
                align="center"
                className="seat-row seat-invite"
                onClick={() => {
                  const handled = oneClick?.tryJoin({
                    page, groupingId, joinAction: joinAction ?? null,
                    customFields: car.customFields ?? [], selfName: defaultNickname,
                  });
                  if (!handled) dialog.open({ mode: 'invite', slug, id: groupingId, seat: firstEmpty.index });
                }}
                startContent={(
                  <span className="seat-invite-plus">
                    <Icon icon={PlusIcon} size="sm" color="secondary" />
                  </span>
                )}
                label={(
                  <Text weight="semibold" color="accent" maxLines={1}>
                    {fill(page.seatEmptyInviteTemplate ?? page.seatEmptyJoinLabel ?? '', { n: emptyCount })}
                  </Text>
                )}
              />
            ) : null}
          </List>
        </VStack>
      </Card>

      {dialog.target?.mode === 'invite' && dialog.target.slug === slug && dialog.target.id === groupingId
        && status === 'open' && firstEmpty?.index === dialog.target.seat ? (
        <JoinDialog
          slug={slug}
          car={car}
          seatIndex={dialog.target.seat}
          selfName={defaultNickname}
          page={page}
          unknown={unknown}
          show={show}
          onClose={dialog.close}
          onJoined={() => { dialog.close(); refetch(); }}
        />
      ) : null}

      {leaveSeat ? (
        <ConfirmDialog
          isOpen
          title={page.seatLeaveConfirmTitle}
          message={fill(page.seatLeaveConfirmMessageTemplate ?? '', {
            nickname: leaveSeat.nickname ?? '',
          })}
          okLabel={page.confirmOkLabel}
          cancelLabel={page.confirmCancelLabel}
          busy={busy}
          onOk={() => { void confirmLeave(); }}
          onCancel={dialog.close}
        />
      ) : null}
    </VStack>
  );
}

// The one join dialog, shared by the detail seat grid and the
// list card's inline sign-up: same mutation, same week-duplicate
// confirm, same auto-signup opt-in. The detail page passes its
// page object (copy + autoSignup control); the list passes the
// list page copy plus the car's joinAction.autoSignup override.
export function JoinDialog({ slug, car, seatIndex, selfName, page, autoSignup: autoSignupOverride, initialMode, unknown, show, onClose, onJoined }: {
  slug: string;
  car: Rec;
  seatIndex: number;
  selfName: string;
  page: Rec;
  autoSignup?: Rec | null;
  initialMode?: 'self' | 'proxy';
  unknown: string;
  show: Show;
  onClose: () => void;
  onJoined: () => void;
}) {
  const groupingId = car.id;
  const customFields: Rec[] = car.customFields ?? [];
  const departure = car.startTimeText || [car.startDateText, car.startClockText].filter(Boolean).join(' ');
  const rosterQuery = useOperationQuery<Rec>('SeatGridRosterQuery', { slug });
  const sectQuery = useOperationQuery<Rec>('SeatGridSectOptionsQuery');
  const roster: Rec[] = rosterQuery.data?.viewer?.guild?.memberRoster ?? [];
  const sectOptions: Rec[] = sectQuery.data?.dexPage?.sectOptions ?? [];

  const [mode, setMode] = useState<'self' | 'proxy'>(initialMode ?? 'self');
  const [selected, setSelected] = useState<Rec | null>(null);
  const [search, setSearch] = useState('');
  const [sect, setSect] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [joining, setJoining] = useState(false);
  const warning = useWeekWarning<string>();
  const weekConfirm = warning.value;
  // Auto-signup opt-in (weekly series only): the control object is
  // present only for active series cars; its enabled state seeds
  // the toggle. Proxy signups never send it.
  const autoSignup = autoSignupOverride !== undefined ? autoSignupOverride : (page.autoSignup ?? null);
  const [autoSignupNext, setAutoSignupNext] = useState<boolean>(!!autoSignup?.enabled);

  const q = search.trim().toLowerCase();
  const filtered = q
    ? roster.filter((m) => String(m.displayName).toLowerCase().includes(q)
      || String(m.globalName || '').toLowerCase().includes(q))
    : roster;
  // Roster arrives activity-sorted (recent/frequent first); the
  // picker opens on a frequent section, then everyone else.
  const frequent = roster.filter((m) => (m.signupCount ?? 0) > 0).slice(0, 8);
  const frequentIds = new Set(frequent.map((m) => m.discordId));
  const rest = roster.filter((m) => !frequentIds.has(m.discordId));
  const [sectTouched, setSectTouched] = useState(false);
  const pickMember = (m: Rec) => {
    if (joining) return;
    setSelected(m);
    // Prefill the member's usual sect; a sect the signer picked
    // by hand is never overridden.
    if (!sectTouched && m.lastWeapon) setSect(m.lastWeapon);
  };
  const memberRow = (m: Rec) => (
    <ListItem
      key={m.discordId}
      align="center"
      isSelected={selected?.discordId === m.discordId}
      onClick={() => pickMember(m)}
      startContent={(
        <Avatar
          name={m.displayName}
          src={m.avatarUrl ?? undefined}
          shape="circle"
          size="sm"
          tooltip={false}
          className={avatarToneClass(String(m.discordId))}
        />
      )}
      label={(
        <HStack gap={2} vAlign="center">
          <Text weight="semibold" maxLines={1}>{m.displayName}</Text>
          {m.globalName && m.globalName !== m.displayName ? (
            <Text type="supporting" color="secondary" maxLines={1}>{m.globalName}</Text>
          ) : null}
        </HStack>
      )}
      endContent={(
        <HStack gap={2} vAlign="center">
          {m.lastWeapon ? <Token label={m.lastWeapon} size="sm" /> : null}
          {selected?.discordId === m.discordId ? (
            <Icon icon={CheckIcon} size="sm" color="accent" />
          ) : null}
        </HStack>
      )}
    />
  );

  const proxy = mode === 'proxy';
  const submitLabel = proxy && selected
    ? [page.seatProxyTabLabel, selected.displayName].join(' · ')
    : page.seatConfirmJoinLabel;

  const submitJoin = async (confirmWeekDuplicate = false) => {
    if (!sect) { show('error', page.seatToastSect); return; }
    if (mode === 'proxy' && !selected) { show('error', page.seatProxyPickRequired); return; }
    const answerInputs = customFields
      .filter((f) => (answers[f.id] ?? '').trim())
      .map((f) => ({ fieldId: f.id, value: answers[f.id].trim() }));
    const input = mode === 'proxy'
      ? {
        groupingId, nickname: selected!.displayName, weapon: sect, seatIndex,
        forDiscordId: selected!.discordId, answers: answerInputs,
      }
      : {
        groupingId, nickname: selfName, weapon: sect, seatIndex, answers: answerInputs,
        ...(confirmWeekDuplicate ? { confirmWeekDuplicate: true } : {}),
        ...(autoSignup ? { autoSignupNext } : {}),
      };
    setJoining(true);
    try {
      const data = await executeOperation<Rec>('SeatGridJoinMutation', { input });
      const payload = data?.joinGrouping ?? null;
      if (payload?.ok) {
        show('success', page.seatToastJoined);
        onJoined();
      } else if (!confirmWeekDuplicate && payload?.errorCode === WEEK_DUPLICATE_ERROR_CODE) {
        // Already booked into another car this week: ask before
        // booking a second one. Cancelling writes nothing.
        warning.open(payload?.error || unknown);
      } else {
        if (confirmWeekDuplicate) warning.close();
        show('error', failureText(page.seatToastJoinFailedTemplate, payload?.error, unknown));
      }
    } catch (e) {
      if (confirmWeekDuplicate) warning.close();
      show('error', failureText(
        page.seatToastJoinFailedTemplate,
        e instanceof Error ? e.message : String(e),
        unknown,
      ));
    } finally {
      if (confirmWeekDuplicate) warning.clear();
      setJoining(false);
    }
  };

  return (
    <>
      <FormDialog
        isOpen
        onClose={onClose}
        title={fill(page.seatModalTitleTemplate ?? '', { n: seatIndex + 1 })}
        width={520}
        footer={(
          <HStack gap={2} hAlign="end">
            <Button label={page.seatCancelLabel} variant="secondary" size="md" style={{ flexShrink: 0 }} onClick={onClose} />
            <Button
              label={joining ? page.seatJoiningLabel : submitLabel}
              style={{ minWidth: 0 }}
              variant="primary"
              size="md"
              isDisabled={joining || (proxy && !selected)}
              isLoading={joining}
              onClick={() => { void submitJoin(false); }}
            />
          </HStack>
        )}
      >
        <VStack gap={4}>
          {proxy ? (
            <VStack gap={1}>
              <Text weight="semibold">{[car.title, departure].filter(Boolean).join(' · ')}</Text>
              {!selected && <Text color="secondary">{page.seatProxyPickRequired}</Text>}
            </VStack>
          ) : <Text color="secondary">{page.seatModalSubtitle}</Text>}
          <SegmentedControl
            label={page.seatSelfTabLabel}
            value={mode}
            onChange={(v) => { if (!joining) setMode(v as 'self' | 'proxy'); }}
            size="md"
            layout="fill"
          >
            <SegmentedControlItem value="self" label={page.seatSelfTabLabel} />
            <SegmentedControlItem value="proxy" label={page.seatProxyTabLabel} />
          </SegmentedControl>

          {mode === 'self' ? (
            <Card padding={3} elevation="low">
              <HStack gap={3} vAlign="center">
                <Avatar
                  name={selfName || page.seatNamePlaceholder}
                  shape="circle"
                  size="md"
                  tooltip={false}
                  className={avatarToneClass(selfName)}
                />
                <VStack gap={0}>
                  <Text weight="semibold">{selfName || page.seatNamePlaceholder}</Text>
                  {page.seatSelfNameHint ? (
                    <Text type="supporting" color="secondary">{page.seatSelfNameHint}</Text>
                  ) : null}
                </VStack>
              </HStack>
            </Card>
          ) : (
            <VStack gap={3}>
              <div
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filtered.length > 0) {
                    e.preventDefault();
                    pickMember(filtered[0]);
                  }
                }}
              >
                <TextInput
                  label={page.seatProxySearchPlaceholder}
                  isLabelHidden
                  placeholder={page.seatProxySearchPlaceholder}
                  value={search}
                  onChange={setSearch}
                  width="100%"
                />
              </div>
              {selected ? (
                <Card padding={3} elevation="low">
                  <HStack gap={3} vAlign="center">
                    <Avatar
                      name={selected.displayName}
                      src={selected.avatarUrl ?? undefined}
                      shape="circle"
                      size="md"
                      tooltip={false}
                      className={avatarToneClass(String(selected.discordId))}
                    />
                    <StackItem size="fill">
                      <VStack gap={0}>
                        <div style={{ overflowWrap: 'anywhere' }} aria-live="polite">
                          <Text weight="semibold">{selected.displayName}</Text>
                        </div>
                        {selected.globalName && selected.globalName !== selected.displayName ? (
                          <Text type="supporting" color="secondary" maxLines={1}>
                            {selected.globalName}
                          </Text>
                        ) : null}
                      </VStack>
                    </StackItem>
                    {selected.lastWeapon ? <Token label={selected.lastWeapon} size="sm" /> : null}
                    <Icon icon={CheckIcon} size="sm" color="accent" />
                  </HStack>
                </Card>
              ) : null}
              {roster.length === 0 ? (
                <Text color="secondary">{page.seatProxyEmptyText}</Text>
              ) : q ? (
                filtered.length === 0 ? (
                  <Text color="secondary">{page.seatProxyNoResultsText}</Text>
                ) : (
                  <div className="picker-scroll">
                    <List density="compact" hasDividers edge="flush">
                      {filtered.slice(0, 50).map(memberRow)}
                    </List>
                  </div>
                )
              ) : (
                <div className="picker-scroll">
                  <VStack gap={3}>
                    {frequent.length > 0 ? (
                      <VStack gap={1}>
                        <Text type="supporting" color="secondary" weight="semibold">
                          {page.seatProxyRecentLabel}
                        </Text>
                        <List density="compact" hasDividers edge="flush">
                          {frequent.map(memberRow)}
                        </List>
                      </VStack>
                    ) : null}
                    {rest.length > 0 ? (
                      <VStack gap={1}>
                        <Text type="supporting" color="secondary" weight="semibold">
                          {page.seatProxyAllLabel}
                        </Text>
                        <List density="compact" hasDividers edge="flush">
                          {rest.slice(0, 100).map(memberRow)}
                        </List>
                      </VStack>
                    ) : null}
                  </VStack>
                </div>
              )}
            </VStack>
          )}

          {customFields.map((f) => (
            <VStack key={f.id} gap={2}>
              <Text weight="semibold">{f.label}{f.required ? ' *' : ''}</Text>
              {f.fieldType === 'CHOICE' ? (
                <HStack gap={2} wrap="wrap">
                  {(f.options ?? []).map((o: string) => (
                    <Button
                      key={o}
                      label={o}
                      variant={answers[f.id] === o ? 'primary' : 'secondary'}
                      size="md"
                      onClick={() => setAnswers({ ...answers, [f.id]: o })}
                    />
                  ))}
                </HStack>
              ) : (
                <TextInput
                  label={f.label}
                  isLabelHidden
                  value={answers[f.id] ?? ''}
                  onChange={(v) => setAnswers({ ...answers, [f.id]: v })}
                  width="100%"
                />
              )}
            </VStack>
          ))}

          <VStack gap={2}>
            <Text weight="semibold">{page.seatSectLabel}</Text>
            <HStack gap={2} wrap="wrap">
              {sectOptions.map((s) => (
                <Button
                  key={s.slug ?? s.name}
                  label={s.name}
                  variant={sect === s.name ? 'primary' : 'secondary'}
                  size="md"
                  onClick={() => { setSect(s.name); setSectTouched(true); }}
                />
              ))}
            </HStack>
          </VStack>

          {mode === 'self' && autoSignup ? (
            <VStack gap={1}>
              <Switch
                label={autoSignup.label}
                value={autoSignupNext}
                onChange={setAutoSignupNext}
              />
              {autoSignup.hint ? (
                <Text type="supporting" color="secondary">{autoSignup.hint}</Text>
              ) : null}
            </VStack>
          ) : null}
        </VStack>
      </FormDialog>

      <ConfirmDialog
        isOpen={weekConfirm != null}
        title={page.seatWeekDuplicateTitle}
        message={weekConfirm ?? ''}
        okLabel={page.confirmOkLabel}
        cancelLabel={page.confirmCancelLabel}
        busy={joining}
        onOk={() => { void submitJoin(true); }}
        onCancel={warning.close}
      />
    </>
  );
}

/* ---------- Scheduling advice ---------- */

function SchedulingAdvice({ page, g, seats, unknown, show, refetch }: {
  page: Rec; g: Rec; seats: Rec[]; unknown: string; show: Show; refetch: () => void;
}) {
  const advice: Rec = page.schedulingAdvice;
  const [applying, setApplying] = useState(false);
  const [savingRotation, setSavingRotation] = useState(false);
  const [rotationSaved, setRotationSaved] = useState(false);

  if (advice.__typename === 'SchedulingAdviceLocked') {
    return <LockedCard title={advice.lockedTitle} body={advice.lockedBody} />;
  }
  if (advice.__typename !== 'GroupingSchedulingAdvice') return null;

  const applyDraft = async () => {
    const emptyIdx = seats.filter((x) => !x.occupied).map((x) => x.index);
    const entries = (advice.draft ?? []).filter((d: Rec) => d.weapon);
    setApplying(true);
    try {
      let seatPos = 0;
      for (const d of entries) {
        if (seatPos >= emptyIdx.length) break;
        const seatIndex = emptyIdx[seatPos++];
        // Apply through the existing proxy-join seat action, one
        // seat at a time; advice never seats anyone by itself.
        await runMutation('GroupingDetailApplyDraftMutation', {
          input: {
            groupingId: g.id, nickname: d.displayName, weapon: d.weapon,
            seatIndex, forDiscordId: d.discordId,
          },
        }, 'joinGrouping');
      }
      refetch();
    } finally {
      setApplying(false);
    }
  };

  const saveRotation = async () => {
    setSavingRotation(true);
    try {
      const res = await runMutation('GroupingDetailSaveRotationMutation',
        { input: { groupingId: g.id } }, 'saveRotationAdvice');
      if (res.ok) {
        setRotationSaved(true);
        refetch();
      } else {
        show('error', res.error || unknown);
      }
    } finally {
      setSavingRotation(false);
    }
  };

  const entryList = (entries: Rec[]) => (
    <List density="compact" hasDividers edge="outset">
      {entries.map((d) => (
        <ListItem
          key={d.discordId}
          align="center"
          label={(
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Text weight="semibold">{d.displayName}</Text>
              {d.role ? <Text color="secondary">{d.role}</Text> : null}
              {d.weapon ? <Text color="secondary">{d.weapon}</Text> : null}
            </HStack>
          )}
          endContent={(
            <Text type="supporting" color="secondary">{(d.reasons ?? []).join('；')}</Text>
          )}
        />
      ))}
    </List>
  );

  return (
    <VStack gap={3}>
      <SectionTitle title={advice.title} subtitle={advice.hint} />
      {(advice.draft ?? []).length > 0 ? (
        <VStack gap={2}>
          <HStack gap={3} vAlign="center">
            <StackItem size="fill"><Heading level={3}>{advice.draftTitle}</Heading></StackItem>
            <Button
              label={advice.draftApplyLabel}
              variant="primary"
              size="md"
              isDisabled={applying}
              isLoading={applying}
              onClick={() => { void applyDraft(); }}
            />
          </HStack>
          {entryList(advice.draft)}
        </VStack>
      ) : null}
      {(advice.substitutes ?? []).length > 0 ? (
        <VStack gap={2}>
          <Heading level={3}>{advice.substitutesTitle}</Heading>
          {entryList(advice.substitutes)}
        </VStack>
      ) : null}
      {(advice.rotation ?? []).length > 0 ? (
        <VStack gap={2}>
          <HStack gap={3} vAlign="center">
            <StackItem size="fill"><Heading level={3}>{advice.rotationTitle}</Heading></StackItem>
            {rotationSaved ? (
              <Text type="supporting" color="secondary">{advice.rotationSavedText}</Text>
            ) : null}
            <Button
              label={advice.rotationSaveLabel}
              variant="secondary"
              size="md"
              isDisabled={savingRotation}
              isLoading={savingRotation}
              onClick={() => { void saveRotation(); }}
            />
          </HStack>
          {entryList(advice.rotation)}
        </VStack>
      ) : null}
    </VStack>
  );
}

/* ---------- Recap ---------- */

function RecapSection({ page, g, unknown, show, refetch, confirming, onOpen, onClose }: {
  confirming: boolean; onOpen: () => void; onClose: () => void;
  page: Rec; g: Rec; unknown: string; show: Show; refetch: () => void;
}) {
  const recap: Rec | null = page.recap ?? null;
  const [generating, setGenerating] = useState(false);
  if (!recap) return null;

  const actions: Rec | null = recap.actions ?? null;
  const isReady = recap.__typename === 'GroupingRecapReady';

  const doGenerate = async () => {
    if (!actions || generating) return;
    onClose();
    setGenerating(true);
    try {
      const res = await runMutation('GuildRecapSectionGenerateMutation',
        { id: g.id }, 'generateGroupingRecap');
      if (res.ok) {
        show('success', actions.toastGenerated);
        refetch();
      } else {
        show('error', failureText(actions.toastFailedTemplate, res.error, unknown));
      }
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Card padding={5} elevation="low">
      <VStack gap={3}>
        <Heading level={3}>{recap.title}</Heading>
        {isReady ? (
          <VStack gap={3}>
            {(recap.summaryLines ?? []).length > 0 ? (
              <Tags items={recap.summaryLines} />
            ) : null}
            {(recap.paragraphs ?? []).map((p: string, i: number) => (
              <MultilineText key={i} text={p} />
            ))}
            <HStack gap={3} wrap="wrap">
              {recap.generatedAtText ? (
                <Text type="supporting" color="secondary">{recap.generatedAtText}</Text>
              ) : null}
              {recap.providerText ? (
                <Text type="supporting" color="secondary">{recap.providerText}</Text>
              ) : null}
              {recap.versionText ? (
                <Text type="supporting" color="secondary">{recap.versionText}</Text>
              ) : null}
            </HStack>
          </VStack>
        ) : recap.body ? (
          <Text color="secondary">{recap.body}</Text>
        ) : null}
        {recap.failedHint ? (
          <Text type="supporting" color="secondary">{recap.failedHint}</Text>
        ) : null}
        {actions ? (
          <HStack gap={2} hAlign="start">
            <Button
              label={generating
                ? actions.generatingLabel
                : isReady ? actions.regenerateLabel : actions.generateLabel}
              variant="secondary"
              size="md"
              isDisabled={generating}
              isLoading={generating}
              onClick={onOpen}
            />
          </HStack>
        ) : null}
      </VStack>
      {actions && confirming ? (
        <ConfirmDialog
          isOpen
          title={actions.confirmTitle}
          message={fill(actions.confirmMessageTemplate ?? '', { title: g.title })}
          okLabel={page.confirmOkLabel}
          cancelLabel={page.confirmCancelLabel}
          busy={generating}
          onOk={() => { void doGenerate(); }}
          onCancel={onClose}
        />
      ) : null}
    </Card>
  );
}

/* ---------- Combat report section ---------- */

const IMPORT_ERROR_FIELD: Record<string, string> = {
  formatUnsupported: 'importErrorFormat',
  validationFailed: 'importErrorValidation',
  importDailyLimit: 'importErrorLimit',
  reportForbidden: 'importErrorForbidden',
  groupingNotFound: 'importErrorNotFound',
  premiumRequired: 'importErrorTier',
};

function CombatSection({ slug, page, g, unknown, show, refetch, onOpenReport }: {
  slug: string;
  page: Rec;
  g: Rec;
  unknown: string;
  show: Show;
  refetch: () => void;
  onOpenReport: (encounterId: string) => void;
}) {
  const combat: Rec | null = page.combatReport ?? null;
  const [importing, setImporting] = useState(false);
  const dialog = useCarDialog();
  const target = dialog.target;
  // Resolve the encounter and permission again after Forward or a live refresh.
  const deleting = target?.mode === 'delete-report' && target.slug === slug && target.id === g.id
    ? combat?.encounters?.find((row: Rec) => row.id === target.encounterId && row.deleteAction)
    : undefined;
  const [deleteBusy, setDeleteBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  if (!combat) return null;

  const actions: Rec | null = combat.actions ?? null;
  const isReady = combat.__typename === 'GroupingCombatReportReady';

  const importErrorText = (code: string | undefined): string => {
    const field = code ? IMPORT_ERROR_FIELD[code] : undefined;
    return (field && actions?.[field]) || unknown;
  };

  const onFilePicked = async (file: File) => {
    if (!actions) return;
    setImporting(true);
    try {
      const text = await file.text();
      const res = await fetch(`/api/groupings/${g.id}/combat-reports`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: text,
      });
      const body = await res.json().catch(() => null) as Rec | null;
      if (res.ok && body?.ok) {
        show('success', actions.toastImported);
        refetch();
      } else {
        show('error', failureText(
          actions.toastImportFailedTemplate, importErrorText(body?.errorCode), unknown,
        ));
      }
    } catch (e) {
      show('error', failureText(
        actions.toastImportFailedTemplate,
        e instanceof Error ? e.message : unknown,
        unknown,
      ));
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doDelete = async () => {
    const row = deleting;
    if (!row?.deleteAction || deleteBusy) return;
    dialog.close();
    setDeleteBusy(true);
    try {
      const res = await runMutation('GuildCombatReportSectionDeleteMutation',
        { id: row.id }, 'deleteCombatEncounter');
      if (res.ok) {
        show('success', row.deleteAction.toastDeleted);
        refetch();
      } else {
        show('error', failureText(row.deleteAction.toastDeleteFailedTemplate, res.error, unknown));
      }
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <Card padding={5} elevation="low">
      <VStack gap={3}>
        <Heading level={3}>{combat.title}</Heading>
        {isReady ? (
          <VStack gap={2}>
            {combat.encountersTitle ? (
              <Text weight="semibold">{combat.encountersTitle}</Text>
            ) : null}
            <List density="compact" hasDividers edge="outset">
              {(combat.encounters ?? []).map((row: Rec) => (
                <ListItem
                  key={row.id}
                  align="center"
                  label={(
                    <VStack gap={0}>
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Text weight="semibold">{row.bossName}</Text>
                        <Text color="secondary">{row.resultText}</Text>
                        <Text color="secondary" hasTabularNumbers>{row.teamDpsText}</Text>
                      </HStack>
                      <Text type="supporting" color="secondary" maxLines={1}>
                        {row.startedAtText}
                        {row.durationText ? ` · ${row.durationText}` : ''}
                        {row.uploaderText ? ` · ${row.uploaderText}` : ''}
                        {row.sourceText ? ` · ${row.sourceText}` : ''}
                      </Text>
                    </VStack>
                  )}
                  endContent={(
                    <HStack gap={2}>
                      <Button
                        label={combat.viewReportLabel}
                        variant="secondary"
                        size="sm"
                        onClick={() => onOpenReport(row.id)}
                      />
                      {row.deleteAction ? (
                        <Button
                          label={row.deleteAction.deleteLabel}
                          variant="destructive"
                          size="sm"
                          isDisabled={deleteBusy}
                          onClick={() => dialog.open({
                            mode: 'delete-report', slug, id: g.id, encounterId: row.id,
                          })}
                        />
                      ) : null}
                    </HStack>
                  )}
                />
              ))}
            </List>
          </VStack>
        ) : combat.body ? (
          <Text color="secondary">{combat.body}</Text>
        ) : null}
        {combat.failedHint ? (
          <Text type="supporting" color="secondary">{combat.failedHint}</Text>
        ) : null}
        {actions ? (
          <VStack gap={2}>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFilePicked(f);
              }}
            />
            <HStack gap={2} hAlign="start">
              <Button
                label={importing ? actions.importingLabel : actions.importLabel}
                variant="secondary"
                size="md"
                isDisabled={importing}
                isLoading={importing}
                onClick={() => fileRef.current?.click()}
              />
            </HStack>
            {actions.importHint ? (
              <Text type="supporting" color="secondary">{actions.importHint}</Text>
            ) : null}
          </VStack>
        ) : null}
      </VStack>
      {deleting?.deleteAction ? (
        <ConfirmDialog
          isOpen
          title={deleting.deleteAction.confirmTitle}
          message={fill(deleting.deleteAction.confirmMessageTemplate ?? '', {
            boss: deleting.bossName,
          })}
          okLabel={page.confirmOkLabel}
          cancelLabel={page.confirmCancelLabel}
          busy={deleteBusy}
          onOk={() => { void doDelete(); }}
          onCancel={dialog.close}
        />
      ) : null}
    </Card>
  );
}
