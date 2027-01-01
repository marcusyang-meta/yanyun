import { GroupingReports } from './GroupingReports';
import { returnFromGuildChild } from '../guildReturn';
import { readSeat, receiptLine } from '../signupReceipt';
import { copy } from '../copy';
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Image, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchQuery, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import { SECTS, type Palette } from '../theme';
import { PageBackdrop, AccentFill, UserBar } from '../components/ui';
import { ModeSwitcher } from '../components/ModeSwitcher';
import { BLOCKS_VERSION } from '../config';
import { DetailPageTextQuery, GroupingDetailBlocksQuery, GuildRosterQuery } from '../documents';
import { isWeekDuplicateRefusal } from '../weekDuplicate';
import { EditGroupingFormMount, WheelColumn } from '../components/GroupingForm';
import {
  dateStripDays, dateStripIndex, minuteWheelValues, startOfLocalDay, localEchoParts,
} from '../groupingTime';
import { parseStartsAt } from '../week';
import { effectiveLocaleTag } from '../locale';
import { BlockNode1View } from '../blocks/BlockRenderer';
import type { ActionHandlers } from '../blocks/actions';
import { AsyncBoundary, LoadingView } from '../components/AsyncBoundary';
import * as Clipboard from 'expo-clipboard';
import { cloneGrouping, completeGrouping, disbandGrouping, joinGrouping, leaveGrouping, mergeGrouping, reopenGrouping, saveGroupingTemplate, setGroupingAutoSignup, stopGroupingRecurrence } from '../api';
import { deliverShareImage, type ShareImageDeps } from '../shareImage';
import { useGuildLive } from '../live';
import { useSession } from '../session';
import type { documentsGroupingDetailBlocksQuery } from '../__generated__/documentsGroupingDetailBlocksQuery.graphql';
import type { documentsDetailPageTextQuery } from '../__generated__/documentsDetailPageTextQuery.graphql';
import type { documentsGuildRosterQuery } from '../__generated__/documentsGuildRosterQuery.graphql';
import { ScreenQuery, useScreenQuery } from '../infra/ScreenQuery';
import { captureDialogVisit, closeDialog, openDialogById, registerDialogPage } from '../infra/dialog';
import { ComponentQuery, useComponentQuery, refetchComponentQueries } from '../infra/ComponentQuery';
import { useTheme, useStyles } from '../appearance';

// App-infra migration (Phase 0): page shell copy is the screen query,
// the block tree is a refetchable component. Same documents,
// variables, and fetch policies as the hand-written calls they
// replace; WS/pull refresh now refetches the component by key.
const groupingDetailScreen = new ScreenQuery<documentsDetailPageTextQuery>('grouping-detail', DetailPageTextQuery);
const groupingDetailBlocks = new ComponentQuery<documentsGroupingDetailBlocksQuery>('grouping-detail-blocks', GroupingDetailBlocksQuery);

// Page skeleton: back + guild-mode switcher corner -> block
// tree (title/meta/hint/roster/action buttons). The content area is the
// server-supplied typed block tree (GroupingDetailPage.blocks).
// Permissions are not rebuilt client-side: only the leader receives the
// disband ActionButtonBlock+DisbandAction; only your own seat carries
// LeaveAction; empty seats carry JoinAction only when writable and the
// grouping is open. The client only dispatches Action objects by type to
// known handlers (confirm copy also comes from the action object).
type Props = { slug: string; id: string; nick: string; joinSeat?: number; proxySeat?: number };

function fill(template: string, params: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(params)) out = out.split('{' + k + '}').join(String(v));
  return out;
}

export default function GroupingDetailScreen({ slug, id, nick, proxySeat, joinSeat }: Props) {
  const s = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const env = useRelayEnvironment();
  const { user } = useSession();
  const [refreshTick, setRefreshTick] = useState(0);
  const [epoch, setEpoch] = useState(0);
  const refresh = useCallback(() => setRefreshTick((k) => k + 1), []);
  const retry = useCallback(() => { setEpoch((e) => e + 1); setRefreshTick((k) => k + 1); }, []);

  useGuildLive(slug, refresh);
  const visit = useRef<{ slug: string; id: string } | null>(null);
  useFocusEffect(useCallback(() => {
    visit.current = { slug, id };
    return () => { visit.current = null; };
  }, [slug, id]));

  // Edit form (opened by the server-supplied EditAction; trees for
  // non-leaders contain no such action, so the entry simply doesn't exist
  // -- the client makes no leader check)
  const [editId, setEditId] = useState<string | null>(null);

  // Signup dialogPage (Phase 1): opened through the single dialog
  // host; seat/mode ride as registry params from the JoinAction.
  const openJoinDialog = useCallback((seat: number, mode: 'self' | 'proxy') => {
    openDialogById('grouping-join', null, { seat, mode });
  }, []);
  // Deep links can only open a seat after its accessible detail has
  // registered the dialog. Retrying the page must not reopen it.
  const openedSeat = useRef(false);
  const openInitialSeat = useCallback(() => {
    if (openedSeat.current) return;
    openedSeat.current = true;
    if (proxySeat != null) openJoinDialog(proxySeat, 'proxy');
    else if (joinSeat != null && Number.isInteger(joinSeat) && joinSeat >= 0) openJoinDialog(joinSeat, 'self');
  }, [joinSeat, proxySeat, openJoinDialog]);

  // Failure hints use the detail shell's toast template (same field as the
  // Web toast): the template sentence is the message, {error} is filled
  // with the server error, or commonUnknownErrorText when there is none;
  // if the template itself is unavailable, fall back to the raw server error.
  const failText = async (which: 'leave' | 'disband' | 'complete' | 'uncomplete', serverError?: string | null): Promise<string> => {
    try {
      const d = await fetchQuery<documentsDetailPageTextQuery>(env, DetailPageTextQuery, { slug, id }, { fetchPolicy: 'store-or-network' }).toPromise();
      const tpl = which === 'leave'
        ? d?.viewer?.guild?.grouping?.seatToastLeaveFailedTemplate
        : which === 'complete'
          ? d?.viewer?.guild?.grouping?.detailToastCompleteFailedTemplate
          : which === 'uncomplete'
            ? d?.viewer?.guild?.grouping?.detailToastRestoreFailedTemplate
              : d?.viewer?.guild?.grouping?.detailToastDisbandFailedTemplate;
      const unknown = d?.viewer?.commonUnknownErrorText;
      if (tpl) return fill(tpl, { error: serverError || unknown || '' });
      return serverError || unknown || '';
    } catch {
      return serverError || '';
    }
  };

  // One-click signup (web sync): with a default sect from signup
  // history and no required custom fields, tapping the invite row
  // seats directly — no dialog. Week-duplicate asks first;
  // auto-signup opt-in is left unchanged (never silently enabled).
  // Anything else opens the join dialog as before.
  const joiningRef = useRef(false);
  const doOneClickJoin = async (
    a: { groupingId: string; seatIndex: number; defaultWeapon?: string | null },
    confirmWeekDuplicate = false,
  ) => {
    if (joiningRef.current) return;
    if (!a.defaultWeapon) { openJoinDialog(a.seatIndex, 'self'); return; }
    joiningRef.current = true;
    try {
      const d = await fetchQuery<documentsDetailPageTextQuery>(
        env, DetailPageTextQuery, { slug, id }, { fetchPolicy: 'store-or-network' },
      ).toPromise();
      const required = (d?.viewer?.guild?.grouping?.grouping?.customFields ?? []).some((f) => f.required);
      if (required) { openJoinDialog(a.seatIndex, 'self'); return; }
      const r = await joinGrouping('detail',
        a.groupingId, nick || user?.name || '', a.defaultWeapon, a.seatIndex,
        undefined, [], confirmWeekDuplicate,
      );
      if (!r.ok) {
        if (r.errorCode === 'signupAnswerRequired') {
          await fetchQuery<documentsDetailPageTextQuery>(env, DetailPageTextQuery, { slug, id },
            { fetchPolicy: 'network-only' }).toPromise();
          openJoinDialog(a.seatIndex, 'self');
          return;
        }
        if (!confirmWeekDuplicate && isWeekDuplicateRefusal(r)) {
          Alert.alert(d?.viewer?.guild?.grouping?.seatWeekDuplicateTitle ?? '', r.error ?? '', [
            { text: d?.viewer?.commonCancelLabel ?? '', style: 'cancel' },
            { text: d?.viewer?.commonConfirmLabel ?? '', onPress: () => { void doOneClickJoin(a, true); } },
          ], { cancelable: true });
          return;
        }
        Alert.alert('', r.error ?? '');
        return;
      }
      refresh();
      const page = d?.viewer?.guild?.grouping;
      Alert.alert(page?.seatToastJoined ?? '', receiptLine(page?.grouping,
        r.seats?.find(row => row.mine)?.weapon || a.defaultWeapon));
    } catch {
      const car = await readSeat(slug, id);
      if (car) Alert.alert(car.label, receiptLine(car));
      else Alert.alert('', copy('Check seat status'));
      refresh();
    } finally { joiningRef.current = false; }
  };

  const handlers: ActionHandlers = {
    navigate: () => {},
    join: (a) => { void doOneClickJoin(a); },
    proxyJoin: (a) => openJoinDialog(a.seatIndex, 'proxy'),
    leave: (a) => {
      void (async () => {
        try {
          const r = await leaveGrouping(a.groupingId, a.uid);
          if (!r.ok) { Alert.alert(await failText('leave', r.error)); return; }
          refresh();
        } catch { Alert.alert(await failText('leave')); }
      })();
    },
    disband: (a) => {
      void (async () => {
        try {
          const started = visit.current;
          const isCurrent = captureDialogVisit();
          const r = await disbandGrouping(a.groupingId);
          if (!started || started !== visit.current || !isCurrent()) return;
          if (!r.ok) { Alert.alert(await failText('disband', r.error)); return; }
          returnFromGuildChild(router, slug);
        } catch { Alert.alert(await failText('disband')); }
      })();
    },
    edit: (a) => setEditId(a.groupingId),
    // Complete: refresh in place on success -- the tree switches to the
    // completed state (status chip + restore button) and the grouping is
    // already gone from lists (server-filtered); no success toast needed.
    complete: (a) => {
      void (async () => {
        try {
          const r = await completeGrouping(a.groupingId);
          if (!r.ok) { Alert.alert(await failText('complete', r.error)); return; }
          refresh();
        } catch { Alert.alert(await failText('complete')); }
      })();
    },
    uncomplete: (a) => {
      void (async () => {
        try {
          const r = await reopenGrouping(a.groupingId);
          if (!r.ok) { Alert.alert(await failText('uncomplete', r.error)); return; }
          refresh();
        } catch { Alert.alert(await failText('uncomplete')); }
      })();
    },
  };

  return (
    <View style={s.root}>
      <PageBackdrop />
      <View style={[s.headZone, { paddingTop: 12 + insets.top }]}>
        {/* Guild-mode corner, same as the list: no stale site
            header + duplicate guild name above the car. */}
        <View style={s.headRow}>
          <Pressable onPress={() => returnFromGuildChild(router, slug)} hitSlop={10}>
            <Text style={s.back}>‹</Text>
          </Pressable>
          <ModeSwitcher mode="guild" guildSlug={slug} />
          <View style={{ flex: 1 }} />
          <UserBar />
        </View>
      </View>
      <AsyncBoundary key={`${id}:${epoch}`} onRetry={retry}>
        <Suspense fallback={<LoadingView />}>
          <DetailBlocks
            slug={slug} id={id} refreshTick={refreshTick} refresh={refresh} handlers={handlers}
            defaultNickname={nick || user?.name || ''} openInitialSeat={openInitialSeat}
          />
        </Suspense>
      </AsyncBoundary>

      {editId != null && (
        <EditGroupingFormMount
          slug={slug}
          id={editId}
          onClose={() => setEditId(null)}
          onDone={() => { setEditId(null); refresh(); }}
        />
      )}
    </View>
  );
}

// Production wiring for the share-image action (see src/shareImage.ts
// for the branch logic): the card PNG lands in the cache directory via
// expo-file-system's download (idempotent — re-tapping overwrites the
// cached card instead of failing on the existing file), then
// expo-sharing opens the system sheet on the local file. The link
// fallback is the same RN Share call the plain share entry makes.
const nativeShareImageDeps: ShareImageDeps = {
  download: async (url, fileName) => {
    const file = await File.downloadFileAsync(url, new File(Paths.cache, fileName), { idempotent: true });
    return file.uri;
  },
  isSharingAvailable: () => Sharing.isAvailableAsync(),
  shareFile: (uri, options) => Sharing.shareAsync(uri, options),
  shareLink: async (url) => { await Share.share({ url, message: url }); },
};

// Dialog registry (Phase 1): the chrome tree's OpenDialog entries
// and the seat JoinAction resolve their dialogPage content here.
// Each page's content component is the former hand-written Modal
// body, now presented by the single dialog host (one dialog,
// dialogPage stack, back pops). Registration follows the page data;
// unregistered on unmount.
function DetailDialogRegistry({ slug, id, defaultNickname, refresh, page, unknownErrorText, openInitialSeat }: {
  slug: string;
  id: string;
  defaultNickname: string;
  refresh: () => void;
  page: DetailPageData;
  unknownErrorText: string;
  openInitialSeat: () => void;
}) {
  useEffect(() => {
    const unregisters = [
      registerDialogPage('grouping-template-save', () => (
        <SaveTemplateModal
          page={page}
          groupingId={id}
          unknownErrorText={unknownErrorText}
          onClose={closeDialog}
        />
      )),
      registerDialogPage('grouping-merge', () => (
        <MergeModal
          page={page}
          groupingId={id}
          unknownErrorText={unknownErrorText}
          onClose={closeDialog}
        />
      )),
      registerDialogPage('grouping-clone', () => (
        <CloneGroupingModal
          page={page}
          slug={slug}
          groupingId={id}
          unknownErrorText={unknownErrorText}
          onClose={closeDialog}
        />
      )),
      registerDialogPage('grouping-stop-recurrence', () => (
        <StopRecurrenceModal
          page={page}
          groupingId={id}
          unknownErrorText={unknownErrorText}
          onClose={closeDialog}
        />
      )),
      registerDialogPage('grouping-nudge', () => (
        <NudgeModal page={page} onClose={closeDialog} />
      )),
      registerDialogPage('grouping-join', (_title, params) => (
        <Suspense fallback={<LoadingView />}>
          <JoinModal
            slug={slug}
            id={id}
            seat={Number(params?.seat ?? 0)}
            initialMode={params?.mode === 'proxy' ? 'proxy' : 'self'}
            defaultNickname={defaultNickname}
            onClose={closeDialog}
            onDone={() => { closeDialog(); refresh(); }}
          />
        </Suspense>
      )),
    ];
    return () => unregisters.forEach((unregister) => unregister());
  }, [page, slug, id, defaultNickname, refresh, unknownErrorText]);
  useEffect(openInitialSeat, [openInitialSeat]);
  return null;
}

// Save-as-template dialog: one name field (prefilled with the car's
// title); the server snapshots the car's configuration. Copy comes from
// the shell's templateSave object.
type DetailPageData = NonNullable<NonNullable<documentsDetailPageTextQuery['response']['viewer']['guild']>['grouping']>;

function SaveTemplateModal({
  page, groupingId, unknownErrorText, onClose,
}: {
  page: DetailPageData;
  groupingId: string;
  unknownErrorText: string;
  onClose: () => void;
}) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const ts = page.templateSave;
  const [name, setName] = useState(page.grouping?.title ?? '');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  if (!ts) return null;
  const doSave = async () => {
    setBusy(true); setNotice('');
    try {
      const isCurrent = captureDialogVisit();
      const r = await saveGroupingTemplate({ groupingId, name: name.trim() || (page.grouping?.title ?? '') });
      if (!isCurrent()) return;
      if (!r.ok) {
        setNotice(fill(ts.toastFailedTemplate ?? '', { error: r.error || unknownErrorText }));
        return;
      }
      onClose();
      Alert.alert(ts.toastSaved);
    } catch (e) {
      setNotice(fill(ts.toastFailedTemplate ?? '', {
        error: e instanceof Error ? e.message : unknownErrorText,
      }));
    } finally { setBusy(false); }
  };
  return (
    <View>
          <Text style={s.formTitle}>{ts.dialogTitle}</Text>
          <Text style={s.label}>{ts.nameLabel}</Text>
          <TextInput
            style={s.input}
            value={name}
            onChangeText={setName}
            placeholderTextColor={theme.textSecondary}
          />
          {!!notice && <Text style={s.formNotice}>{notice}</Text>}
          <View style={s.formBtns}>
            <Pressable accessibilityRole="button" style={s.cancelBtn} onPress={onClose}>
              <Text style={s.cancelText}>{page.formCancelLabel ?? ''}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[s.submitBtn, busy && { opacity: 0.6 }]} onPress={doSave} disabled={busy}>
              <AccentFill />
              <Text style={s.submitText}>{ts.submitLabel}</Text>
            </Pressable>
          </View>
    </View>
  );
}

// Merge dialog (free feature): two steps in the save-template
// modal's shape -- pick a source car from the shell's candidate
// list (server-composed: same guild, same type, open, and managed
// by the viewer; this car is the surviving target), then confirm
// with the consequence copy. The shell's merge object exists only
// when this car can take a merge and the viewer may run it, so its
// presence gates the entry; mergeGrouping re-verifies everything.
// On success the screen refreshes through the live channel (the
// server publishes a seats event for the target), like any other
// seat change.
type MergeCandidate = { id: string; title: string; metaText: string };

function MergeModal({
  page, groupingId, unknownErrorText, onClose,
}: {
  page: DetailPageData;
  groupingId: string;
  unknownErrorText: string;
  onClose: () => void;
}) {
  const s = useStyles(createStyles);
  const mg = page.merge;
  const [pick, setPick] = useState<MergeCandidate | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  if (!mg) return null;
  const candidates = (mg.candidates ?? []) as MergeCandidate[];
  const doMerge = async () => {
    if (!pick) return;
    setBusy(true); setNotice('');
    try {
      const isCurrent = captureDialogVisit();
      const r = await mergeGrouping(groupingId, pick.id);
      if (!isCurrent()) return;
      if (!r.ok) {
        setNotice(fill(mg.toastFailedTemplate ?? '', { error: r.error || unknownErrorText }));
        return;
      }
      onClose();
      Alert.alert(mg.toastMerged);
    } catch (e) {
      setNotice(fill(mg.toastFailedTemplate ?? '', {
        error: e instanceof Error ? e.message : unknownErrorText,
      }));
    } finally { setBusy(false); }
  };
  return (
    <View>
          {!pick ? (
            <>
              <Text style={s.formTitle}>{mg.dialogTitle}</Text>
              {candidates.length === 0 ? (
                <Text style={s.label}>{mg.emptyText}</Text>
              ) : (
                <ScrollView style={{ maxHeight: 300, marginTop: 10 }}>
                  {candidates.map((c) => (
                    <Pressable key={c.id} style={s.memberRow} onPress={() => { setPick(c); setNotice(''); }}>
                      <Text style={s.memberName}>{c.title}</Text>
                      <Text style={s.memberSub}>{c.metaText}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
              <View style={[s.formBtns, { marginTop: 16 }]}>
                <Pressable accessibilityRole="button" style={s.cancelBtn} onPress={onClose}>
                  <Text style={s.cancelText}>{page.formCancelLabel ?? ''}</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={s.formTitle}>{mg.confirmTitle}</Text>
              <Text style={s.label}>{fill(mg.confirmMessageTemplate ?? '', { title: pick.title })}</Text>
              {!!notice && <Text style={s.formNotice}>{notice}</Text>}
              <View style={[s.formBtns, { marginTop: 16 }]}>
                <Pressable accessibilityRole="button" style={s.cancelBtn} onPress={() => setPick(null)}>
                  <Text style={s.cancelText}>{page.formCancelLabel ?? ''}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={[s.submitBtn, busy && { opacity: 0.6 }]} onPress={doMerge} disabled={busy}>
                  <AccentFill />
                  <Text style={s.submitText}>{mg.confirmSubmitLabel}</Text>
                </Pressable>
              </View>
            </>
          )}
    </View>
  );
}

// Stop-weekly-recurrence confirmation: the page's recurrence
// object exists only for managers of a grouping in an active
// series; the dialog explains that already-generated instances
// stay untouched, and stopGroupingRecurrence re-verifies the
// manage verdict server-side. On success the screen refreshes
// through the live channel (the mutation publishes an update),
// like the merge flow.
function StopRecurrenceModal({
  page, groupingId, unknownErrorText, onClose,
}: {
  page: DetailPageData;
  groupingId: string;
  unknownErrorText: string;
  onClose: () => void;
}) {
  const s = useStyles(createStyles);
  const rc = page.recurrence;
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  if (!rc) return null;
  const doStop = async () => {
    setBusy(true); setNotice('');
    try {
      const isCurrent = captureDialogVisit();
      const r = await stopGroupingRecurrence(groupingId);
      if (!isCurrent()) return;
      if (!r.ok) {
        setNotice(fill(rc.toastFailedTemplate ?? '', { error: r.error || unknownErrorText }));
        return;
      }
      onClose();
      Alert.alert(rc.toastStopped);
    } catch (e) {
      setNotice(fill(rc.toastFailedTemplate ?? '', {
        error: e instanceof Error ? e.message : unknownErrorText,
      }));
    } finally { setBusy(false); }
  };
  return (
    <View>
          <Text style={s.formTitle}>{rc.confirmTitle}</Text>
          <Text style={s.label}>{fill(rc.confirmMessageTemplate ?? '', { title: page.grouping?.title ?? '' })}</Text>
          {!!notice && <Text style={s.formNotice}>{notice}</Text>}
          <View style={[s.formBtns, { marginTop: 16 }]}>
            <Pressable accessibilityRole="button" style={s.cancelBtn} onPress={onClose}>
              <Text style={s.cancelText}>{page.formCancelLabel ?? ''}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[s.submitBtn, busy && { opacity: 0.6 }]} onPress={doStop} disabled={busy}>
              <AccentFill />
              <Text style={s.submitText}>{rc.buttonLabel}</Text>
            </Pressable>
          </View>
    </View>
  );
}

// Sign-up nudge dialog: the text is fully composed by the server
// (roster members who have not signed up, as real Discord
// mentions); this dialog only shows it and copies it to the
// clipboard for the leader to paste into Discord. The platform
// sends nothing itself. When everyone has signed up the shell
// ships the empty text instead of a message.
function NudgeModal({
  page, onClose,
}: {
  page: DetailPageData;
  onClose: () => void;
}) {
  const s = useStyles(createStyles);
  const nc = page.nudgeCopy;
  const [notice, setNotice] = useState('');
  if (!nc) return null;
  const doCopy = async () => {
    if (!nc.text) return;
    await Clipboard.setStringAsync(nc.text);
    setNotice(nc.copiedToast);
  };
  return (
    <View>
          <Text style={s.formTitle}>{nc.dialogTitle}</Text>
          <Text style={s.label}>{nc.hintText}</Text>
          {nc.text ? (
            <ScrollView style={{ maxHeight: 260, marginTop: 10 }}>
              <Text selectable style={[s.label, { lineHeight: 22 }]}>{nc.text}</Text>
            </ScrollView>
          ) : (
            <Text style={[s.label, { marginTop: 10 }]}>{nc.emptyText}</Text>
          )}
          {!!notice && <Text style={s.formNotice}>{notice}</Text>}
          <View style={[s.formBtns, { marginTop: 16 }]}>
            <Pressable accessibilityRole="button" style={s.cancelBtn} onPress={onClose}>
              <Text style={s.cancelText}>{page.formCancelLabel ?? ''}</Text>
            </Pressable>
            {nc.text ? (
              <Pressable accessibilityRole="button" style={s.submitBtn} onPress={doCopy}>
                <AccentFill />
                <Text style={s.submitText}>{nc.copyLabel}</Text>
              </Pressable>
            ) : null}
          </View>
    </View>
  );
}

// Clone ("run it again") dialog: a title field plus the create
// form's start picker (date strip + hour/minute wheels + dual-zone
// echo), seeded from the shell's cloneAction default start — the
// source car's weekday and time-of-day on the nearest future week,
// computed server-side in the viewer's timezone. On success the app
// lands on the new squad; seats the server could not resolve are
// named in the confirmation alert (the clone still succeeds).
const CLONE_CELL_W = 54;
const CLONE_CELL_GAP = 8;
const CLONE_HOURS: readonly number[] = Array.from({ length: 24 }, (_, i) => i);

function CloneGroupingModal({
  page, slug, groupingId, unknownErrorText, onClose,
}: {
  page: DetailPageData;
  slug: string;
  groupingId: string;
  unknownErrorText: string;
  onClose: () => void;
}) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const router = useRouter();
  const ca = page.cloneAction;
  const initDate = useMemo(
    () => parseStartsAt(ca?.defaultStartsAt) ?? new Date(),
    [ca?.defaultStartsAt],
  );
  const [title, setTitle] = useState(page.grouping?.title ?? '');
  const [pickedDay, setPickedDay] = useState(() => startOfLocalDay(initDate));
  const [hour, setHour] = useState(initDate.getHours());
  const [minute, setMinute] = useState(initDate.getMinutes());
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const locale = effectiveLocaleTag();
  const weekdayFmt = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: 'short' }), [locale]);
  const now = useMemo(() => new Date(), []);
  const stripDays = useMemo(() => dateStripDays(now, pickedDay), [now, pickedDay]);
  const selectedStripIndex = dateStripIndex(stripDays, pickedDay);
  const stripRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const stripLaidOut = useRef(false);
  const stripScrollX = Math.max(0, selectedStripIndex * (CLONE_CELL_W + CLONE_CELL_GAP) - CLONE_CELL_GAP);
  useEffect(() => {
    if (!stripLaidOut.current) return;
    stripRef.current?.scrollTo({ x: stripScrollX, animated: true });
  }, [stripScrollX]);
  if (!ca) return null;
  const echoInstant = new Date(pickedDay.getFullYear(), pickedDay.getMonth(), pickedDay.getDate(), hour, minute, 0);
  const echo = localEchoParts(echoInstant, locale);
  const doClone = async () => {
    setBusy(true); setNotice('');
    try {
      const isCurrent = captureDialogVisit();
      const r = await cloneGrouping({
        groupingId,
        title: title.trim() || (page.grouping?.title ?? ''),
        startsAt: String(Math.floor(echoInstant.getTime() / 1000)),
      });
      if (!isCurrent()) return;
      if (!r.ok) {
        setNotice(fill(ca.toastFailedTemplate ?? '', { error: r.error || unknownErrorText }));
        return;
      }
      const newId = r.grouping?.id;
      const skipped = r.skippedNames ?? [];
      onClose();
      if (newId) {
        router.replace({ pathname: '/guild/[slug]/grouping/[id]', params: { slug, id: newId } });
      }
      Alert.alert(
        ca.toastCloned,
        skipped.length ? fill(ca.toastSkippedTemplate ?? '', { names: skipped.join('、') }) : undefined,
      );
    } catch (e) {
      setNotice(fill(ca.toastFailedTemplate ?? '', {
        error: e instanceof Error ? e.message : unknownErrorText,
      }));
    } finally { setBusy(false); }
  };
  return (
    <View>
          <Text style={s.formTitle}>{ca.dialogTitle}</Text>
          <Text style={s.label}>{page.formTitleLabel ?? ''}</Text>
          <TextInput
            style={s.input}
            value={title}
            onChangeText={setTitle}
            placeholder={page.formTitlePlaceholder ?? ''}
            placeholderTextColor={theme.textSecondary}
          />
          <Text style={s.label}>{page.formStartsLabel ?? ''}</Text>
          <ScrollView
            ref={stripRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.cloneStripRow}
            onLayout={() => {
              stripLaidOut.current = true;
              stripRef.current?.scrollTo({ x: stripScrollX, animated: false });
            }}
          >
            {stripDays.map((d, i) => {
              const on = i === selectedStripIndex;
              return (
                <Pressable key={d.getTime()} style={[s.cloneDayCell, on && s.cloneDayCellOn]} onPress={() => setPickedDay(d)}>
                  {on && <AccentFill />}
                  <Text style={[s.cloneDayCellDate, on && s.cloneCellTextOn]}>{`${d.getMonth() + 1}/${d.getDate()}`}</Text>
                  <Text style={[s.cloneDayCellWeekday, on && s.cloneCellTextOn]}>{weekdayFmt.format(d)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={s.cloneWheelsRow}>
            <WheelColumn
              values={CLONE_HOURS}
              value={hour}
              onChange={setHour}
              format={(n) => fill(page.formHourTemplate ?? '', { n })}
            />
            <WheelColumn
              values={minuteWheelValues(minute)}
              value={minute}
              onChange={setMinute}
              format={(n) => fill(page.formMinuteTemplate ?? '', { n })}
            />
          </View>
          <Text style={s.cloneEchoText}>{echo.weekday} {echo.time}</Text>
          {!!notice && <Text style={s.formNotice}>{notice}</Text>}
          <View style={s.formBtns}>
            <Pressable accessibilityRole="button" style={s.cancelBtn} onPress={onClose}>
              <Text style={s.cancelText}>{page.formCancelLabel ?? ''}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[s.submitBtn, busy && { opacity: 0.6 }]} onPress={doClone} disabled={busy}>
              <AccentFill />
              <Text style={s.submitText}>{page.formSubmitCreateLabel ?? ''}</Text>
            </Pressable>
          </View>
    </View>
  );
}

// Seat dialog: same structure as the Web SeatGrid modal -- title (seat
// template) / subtitle / two modes (self / proxy signup) / sect chips /
// right-aligned button row (ghost cancel + gold confirm). Signup identity
// is pinned: self signup shows a locked name (server-assigned, not
// editable); proxy signup picks from this guild's roster (searchable),
// and both the seat name and identity stamp are the picked member's.
// All copy comes from the detail shell's seat* fields.
type RosterMember = {
  discordId: string; displayName: string; globalName?: string | null;
  avatarUrl?: string | null; lastWeapon?: string | null; signupCount?: number;
};

function JoinModal({
  slug, id, seat, initialMode, defaultNickname, onClose, onDone,
}: {
  slug: string;
  id: string;
  seat: number;
  initialMode?: 'self' | 'proxy';
  defaultNickname: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const data = useLazyLoadQuery<documentsDetailPageTextQuery>(
    DetailPageTextQuery,
    { slug, id },
    { fetchPolicy: 'store-or-network' },
  );
  const page = data.viewer?.guild?.grouping;
  const relayEnvironment = useRelayEnvironment();
  const rosterData = useLazyLoadQuery<documentsGuildRosterQuery>(
    GuildRosterQuery,
    { slug },
    { fetchPolicy: 'store-or-network' },
  );
  const roster: RosterMember[] = ((rosterData as any)?.viewer?.guild?.memberRoster ?? []) as RosterMember[];
  const [mode, setMode] = useState<'self' | 'proxy'>(initialMode ?? 'self');
  const [selected, setSelected] = useState<RosterMember | null>(null);
  const [search, setSearch] = useState('');
  const [sect, setSect] = useState('');
  const [joining, setJoining] = useState(false);
  const [notice, setNotice] = useState('');
  // F7 answers, keyed by field id; labels/options are the car's own
  // field data (creator-written), rendered verbatim.
  const customFields = page?.grouping?.customFields ?? [];
  const [answers, setAnswers] = useState<Record<string, string>>({});
  // Auto-signup opt-in (weekly series only): the control object is
  // present only for active series cars; enabled seeds the toggle.
  // Initialized once the page text lands (the query suspends until
  // then, so the first render already carries it).
  const autoSignup = page?.autoSignup ?? null;
  const [autoSignupNext, setAutoSignupNext] = useState<boolean>(!!autoSignup?.enabled);

  // Signup failure hints use the shell's seatToastJoinFailedTemplate (same
  // source as the Web toast): {error} is the server error, or
  // commonUnknownErrorText on network failure.
  const joinFailText = (serverError?: string | null) => {
    const unknown = data.viewer?.commonUnknownErrorText;
    const tpl = page?.seatToastJoinFailedTemplate;
    if (tpl) return fill(tpl, { error: serverError || unknown || '' });
    return serverError || unknown || '';
  };

  const q = search.trim().toLowerCase();
  const filtered = q
    ? roster.filter((m) => m.displayName.toLowerCase().includes(q) || (m.globalName || '').toLowerCase().includes(q))
    : roster;
  // Search-first picker (web sync): without a query, recent/active
  // members (server sorts roster by activity) come first, then
  // everyone; searching flattens to matches. Picking a member
  // prefills their last-used sect unless one was hand-picked.
  const recent = q ? [] : roster.filter((m) => (m.signupCount ?? 0) > 0).slice(0, 8);
  const recentIds = new Set(recent.map((m) => m.discordId));
  const rest = q ? filtered : roster.filter((m) => !recentIds.has(m.discordId));
  const pickMember = (m: RosterMember) => {
    if (joining) return;
    setSelected(m);
    if (!sect && m.lastWeapon) setSect(m.lastWeapon);
  };
  const memberRow = (m: RosterMember) => (
    <Pressable
      key={m.discordId}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected?.discordId === m.discordId }}
      accessibilityLabel={[m.displayName, m.globalName, m.lastWeapon].filter(Boolean).join(' · ')}
      style={[s.memberRow, selected?.discordId === m.discordId && s.memberRowOn]}
      onPress={() => pickMember(m)}
    >
      {selected?.discordId === m.discordId && <AccentFill />}
      {m.avatarUrl ? (
        <Image source={{ uri: m.avatarUrl }} style={s.memberAvatar} />
      ) : (
        <View style={[s.memberAvatar, s.memberAvatarFallback]}>
          <Text style={s.memberAvatarText}>{m.displayName.slice(0, 1)}</Text>
        </View>
      )}
      <Text style={[s.memberName, selected?.discordId === m.discordId && s.chipTextOn]} numberOfLines={1}>
        {m.displayName}
        {m.globalName && m.globalName !== m.displayName ? (
          <Text style={s.memberSub}>{'  '}{m.globalName}</Text>
        ) : null}
      </Text>
      {!!m.lastWeapon && <Text style={s.memberSub}>{m.lastWeapon}</Text>}
      {selected?.discordId === m.discordId && <Text style={s.memberCheck}>✓</Text>}
    </Pressable>
  );

  const proxy = mode === 'proxy';
  const car = page?.grouping;
  const departure = [car?.startDateText, car?.startClockText].filter(Boolean).join(' ');
  const submitLabel = proxy && selected
    ? [page?.seatProxyTabLabel, selected.displayName].join(' · ')
    : page?.seatConfirmJoinLabel;
  const disabled = joining || (proxy && !selected);
  const doJoin = async (confirmWeekDuplicate = false) => {
    if (!sect) { setNotice(page?.seatToastSect ?? ''); return; }
    if (mode === 'proxy' && !selected) { setNotice(page?.seatProxyPickRequired ?? ''); return; }
    const missing = customFields.find(f => f.required && !answers[f.id]?.trim());
    if (missing) { setNotice(missing.label + ' · ' + copy('Required')); return; }
    const isCurrent = captureDialogVisit();
    setJoining(true); setNotice('');
    try {
      const answerInputs = customFields
        .filter((f) => (answers[f.id] ?? '').trim())
        .map((f) => ({ fieldId: f.id, value: answers[f.id].trim() }));
      const r = mode === 'proxy'
        ? await joinGrouping('proxy', id, selected!.displayName, sect, seat, selected!.discordId, answerInputs)
        : await joinGrouping('form',
          id, defaultNickname, sect, seat, undefined, answerInputs, confirmWeekDuplicate,
          autoSignup ? autoSignupNext : undefined,
        );
      if (!isCurrent()) return;
      if (!r.ok) {
        if (!confirmWeekDuplicate && isWeekDuplicateRefusal(r)) {
          // Already booked into another car this week: ask before
          // booking a second one. The alert body is the server's
          // message (it names the booked car); cancelling writes
          // nothing and leaves the sheet as-is.
          Alert.alert(page?.seatWeekDuplicateTitle ?? '', r.error ?? '', [
            { text: data.viewer?.commonCancelLabel ?? '', style: 'cancel' },
            {
              text: data.viewer?.commonConfirmLabel ?? '',
              onPress: () => { if (isCurrent()) void doJoin(true); },
            },
          ], { cancelable: true });
          return;
        }
        if (r.errorCode === 'signupAnswerRequired' || r.errorCode === 'signupAnswerInvalid') {
          await fetchQuery<documentsDetailPageTextQuery>(relayEnvironment, DetailPageTextQuery,
            { slug, id }, { fetchPolicy: 'network-only' }).toPromise();
        }
        setNotice(joinFailText(r.error)); return;
      }
      onDone();
      Alert.alert(page?.seatToastJoined ?? '', receiptLine(page?.grouping, sect,
        mode === 'proxy' ? selected?.displayName : undefined));
    } catch {
      if (mode === 'self' && isCurrent()) {
        const car = await readSeat(slug, id);
        if (car && isCurrent()) {
          onDone();
          Alert.alert(page?.seatToastJoined ?? '', receiptLine(car));
          return;
        }
      }
      setNotice(copy('Check seat status'));
    } finally { setJoining(false); }
  };

  return (
    <View>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Text style={s.formTitle}>
            {page?.seatModalTitleTemplate ? fill(page.seatModalTitleTemplate, { n: seat + 1 }) : `报名 · ${seat + 1} 号位`}
          </Text>
          <Text style={s.formSub}>
            {proxy ? [car?.title, departure].filter(Boolean).join(' · ') : page?.seatModalSubtitle}
          </Text>
          <View style={[s.chips, { marginBottom: 2 }]}>
            {(['self', 'proxy'] as const).map((m) => (
              <Pressable
                key={m}
                style={[s.chip, mode === m && s.chipOn]}
                disabled={joining} onPress={() => setMode(m)}
              >
                {mode === m && <AccentFill />}
                <Text style={[s.chipText, mode === m && s.chipTextOn]}>
                  {m === 'self' ? (page?.seatSelfTabLabel ?? '') : (page?.seatProxyTabLabel ?? '')}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.label} accessibilityLiveRegion="polite">
            {proxy ? selected?.displayName ?? page?.seatProxyPickRequired : page?.seatNameLabel}
          </Text>
          {mode === 'self' ? (
            <View>
              <View style={s.lockedNameBox}>
                <Text style={s.lockedName}>{defaultNickname || (page?.seatNamePlaceholder ?? '')}</Text>
              </View>
              {!!page?.seatSelfNameHint && <Text style={s.hint}>{page.seatSelfNameHint}</Text>}
            </View>
          ) : (
            <View>
              <TextInput
                style={s.input}
                value={search}
                onChangeText={setSearch}
                placeholder={page?.seatProxySearchPlaceholder ?? ''}
                placeholderTextColor={theme.textSecondary}
              />
              {filtered.length === 0 ? (
                <Text style={s.hint}>{page?.seatProxyEmptyText ?? ''}</Text>
              ) : (
                <ScrollView style={s.rosterList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                  {recent.length > 0 && (
                    <>
                      {!!page?.seatProxyRecentLabel && (
                        <Text style={s.rosterSection}>{page.seatProxyRecentLabel}</Text>
                      )}
                      {recent.map(memberRow)}
                      {!!page?.seatProxyAllLabel && rest.length > 0 && (
                        <Text style={s.rosterSection}>{page.seatProxyAllLabel}</Text>
                      )}
                    </>
                  )}
                  {rest.map(memberRow)}
                </ScrollView>
              )}
            </View>
          )}
          {customFields.map((f) => (
            <View key={f.id}>
              <Text style={s.label}>{f.label}{f.required ? ' *' : ''}</Text>
              {f.fieldType === 'CHOICE' ? (
                <View style={s.chips}>
                  {(f.options ?? []).map((o) => (
                    <Pressable
                      key={o}
                      style={[s.chip, answers[f.id] === o && s.chipOn]}
                      onPress={() => setAnswers({ ...answers, [f.id]: o })}
                    >
                      {answers[f.id] === o && <AccentFill />}
                      <Text style={[s.chipText, answers[f.id] === o && s.chipTextOn]}>{o}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <TextInput
                  style={s.input}
                  value={answers[f.id] ?? ''}
                  onChangeText={(v) => setAnswers({ ...answers, [f.id]: v })}
                />
              )}
            </View>
          ))}
          <Text style={s.label}>{page?.seatSectLabel ?? '流派'}</Text>
          <View style={s.chips}>
            {SECTS.map((x) => (
              <Pressable
                key={x}
                style={[s.chip, sect === x && s.chipOn]}
                onPress={() => setSect(x)}
              >
                {sect === x && <AccentFill />}
                <Text style={[s.chipText, sect === x && s.chipTextOn]}>{x}</Text>
              </Pressable>
            ))}
          </View>
          {mode === 'self' && autoSignup ? (
            <View style={s.autoSignupRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.autoSignupLabel}>{autoSignup.label}</Text>
                {!!autoSignup.hint && <Text style={s.hint}>{autoSignup.hint}</Text>}
              </View>
              <Switch
                value={autoSignupNext}
                onValueChange={setAutoSignupNext}
                trackColor={{ false: theme.border, true: theme.accent }}
              />
            </View>
          ) : null}
          {!!notice && <Text style={s.formNotice}>{notice}</Text>}
          <View style={s.formBtns}>
            <Pressable accessibilityRole="button" style={s.cancelBtn} onPress={onClose}>
              <Text style={s.cancelText}>{page?.seatCancelLabel ?? '取消'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={joining ? page?.seatJoiningLabel : submitLabel}
              style={[s.submitBtn, { flexShrink: 1 }, disabled && { opacity: 0.6 }]}
              onPress={() => { void doJoin(); }} disabled={disabled}>
              <AccentFill />
              <Text style={[s.submitText, { maxWidth: '100%' }]} numberOfLines={1}>
                {joining ? page?.seatJoiningLabel : submitLabel}
              </Text>
            </Pressable>
          </View>
          </ScrollView>
    </View>
  );
}

// Standalone auto-signup toggle under the block tree: rendered
// only when the server composed the control (active weekly series
// + writer). Enabling requires a seat in this car; disabling
// always works. Copy is backend-served; failures alert the
// server's reason and the switch reverts.
function AutoSignupToggle({ groupingId, ctl, unknownErrorText, onChanged }: {
  groupingId: string;
  ctl: {
    enabled: boolean; label: string; hint: string;
    toastEnabled: string; toastDisabled: string; toastFailedTemplate: string;
  };
  unknownErrorText: string;
  onChanged: () => void;
}) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const [enabled, setEnabled] = useState<boolean>(!!ctl.enabled);
  const [busy, setBusy] = useState(false);
  return (
    <View style={s.autoSignupWrap}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={s.autoSignupLabel}>{ctl.label}</Text>
          {!!ctl.hint && <Text style={s.hint}>{ctl.hint}</Text>}
        </View>
        <Switch
          value={enabled}
          disabled={busy}
          trackColor={{ false: theme.border, true: theme.accent }}
          onValueChange={(next) => {
            setEnabled(next);
            setBusy(true);
            void (async () => {
              try {
                const r = await setGroupingAutoSignup(groupingId, next);
                if (r.ok) {
                  Alert.alert(next ? ctl.toastEnabled : ctl.toastDisabled);
                  onChanged();
                } else {
                  setEnabled(!next);
                  Alert.alert(fill(ctl.toastFailedTemplate, {
                    error: r.error || unknownErrorText,
                  }));
                }
              } catch {
                setEnabled(!next);
                Alert.alert(fill(ctl.toastFailedTemplate, { error: unknownErrorText }));
              } finally {
                setBusy(false);
              }
            })();
          }}
        />
      </View>
    </View>
  );
}

function DetailBlocks({
  slug, id, refreshTick, refresh, handlers, defaultNickname, openInitialSeat,
}: {
  defaultNickname: string;
  openInitialSeat: () => void;
  slug: string;
  id: string;
  refreshTick: number;
  refresh: () => void;
  handlers: ActionHandlers;
}) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const variables = { slug, id, blocksVersion: BLOCKS_VERSION };
  const { data, key: blocksKey } = useComponentQuery(groupingDetailBlocks, variables);
  const pageText = useScreenQuery(groupingDetailScreen, { slug, id });
  const page = pageText.viewer?.guild?.grouping;
  const blocks = data.viewer?.guild?.grouping?.blocks ?? [];
  const chromeBlocks = data.viewer?.guild?.grouping?.chromeBlocks ?? [];
  const [refreshing, setRefreshing] = useState(false);

  const firstTick = useRef(true);
  useEffect(() => {
    if (firstTick.current) { firstTick.current = false; return; }
    let live = true;
    refetchComponentQueries([blocksKey])
      .catch(() => { /* On refresh failure, keep current content */ })
      .finally(() => { if (live) setRefreshing(false); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTick]);

  const router = useRouter();
  const [shareImageBusy, setShareImageBusy] = useState(false);
  if (!page?.grouping || !data.viewer?.guild?.grouping) {
    return (
      <View style={s.unavailable}>
        <Text accessibilityRole="alert" style={s.unavailableText}>{pageText.viewer.commonCarAccessText}</Text>
        <Pressable
          accessibilityRole="button" style={s.returnButton}
          onPress={() => router.dismissTo({ pathname: '/guild/[slug]', params: { slug } })}
        >
          <Text style={s.returnText}>{pageText.viewer.commonCarBackLabel}</Text>
        </Pressable>
      </View>
    );
  }

  const leafHandlers: ActionHandlers = {
    ...handlers,
    // Chrome tree landings: back is a NavigateRoute the host maps
    // to the router; share image downloads the OG card natively.
    navigateRoute: ({ route }) => {
      if (route === 'back') returnFromGuildChild(router, slug);
    },
    shareImage: ({ imageUrl, linkUrl, title }) => {
      if (shareImageBusy) return;
      setShareImageBusy(true);
      void (async () => {
        try {
          const outcome = await deliverShareImage(nativeShareImageDeps, {
            imageUrl,
            linkUrl,
            dialogTitle: title ?? '',
          });
          if (outcome === 'failed') {
            Alert.alert(page?.detailShareImageFailed ?? pageText.viewer?.commonUnknownErrorText ?? '');
          }
        } finally {
          setShareImageBusy(false);
        }
      })();
    },
  };

  return (
    <>
    <DetailDialogRegistry
      slug={slug} id={id} defaultNickname={defaultNickname} refresh={refresh} page={page}
      unknownErrorText={pageText.viewer.commonUnknownErrorText} openInitialSeat={openInitialSeat}
    />
    {/* Chrome tree (Phase 1): back + manage/share entries composed
        server-side; each entry's presence is its verdict. */}
    <View style={s.chromeZone}>
      {chromeBlocks.map((b, i) => (
        <BlockNode1View key={i} block={b} handlers={leafHandlers} />
      ))}
    </View>
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 36 + insets.bottom }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); refresh(); }}
          tintColor={theme.accent}
        />
      }
    >
      {blocks.map((b, i) => (
        <BlockNode1View key={i} block={b} handlers={leafHandlers} />
      ))}
      <GroupingReports key={id} grouping={data.viewer.guild.grouping} id={id} title={page.grouping.title}
        refresh={refresh} unknown={pageText.viewer.commonUnknownErrorText} />
      {/* F7 roster answers: the shell field is non-null only for
          viewers who may manage this car (leader / guild admin) —
          everyone else receives null and the section never renders. */}
      {page?.autoSignup ? (
        <AutoSignupToggle
          key={String(page.autoSignup.enabled)}
          groupingId={id}
          ctl={page.autoSignup}
          unknownErrorText={pageText.viewer?.commonUnknownErrorText ?? ''}
          onChanged={refresh}
        />
      ) : null}
      {!!page?.rosterAnswers?.length && (
        <View style={s.rosterWrap}>
          <Text style={s.rosterTitle}>{page.rosterAnswersTitle}</Text>
          {page.rosterAnswers.map((a, i) => (
            <View key={i} style={s.rosterRow}>
              <Text style={s.rosterName}>{a.nickname}</Text>
              <Text style={s.rosterField}>{a.fieldLabel}</Text>
              <Text style={s.rosterValue}>{a.value}</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
    </>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  unavailable: { alignItems: 'center', padding: 24, gap: 16 },
  unavailableText: { color: theme.textSecondary, fontSize: 16, textAlign: 'center' },
  returnButton: {
    borderWidth: 1, borderColor: theme.borderControl, borderRadius: 8,
    paddingHorizontal: 20, minHeight: 44, justifyContent: 'center',
  },
  returnText: { color: theme.accentText, fontSize: 16 },
  headZone: { paddingHorizontal: 16 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  back: { color: theme.accent, fontSize: 26, lineHeight: 30, width: 22 },
  chromeZone: { paddingHorizontal: 16, marginTop: 10, marginBottom: 0 },
  // Seat dialog mirrors the Web modal: centered over a dark scrim; panel with ink-2 background, gold border and 2px gold top edge
  overlay: {
    flex: 1, backgroundColor: theme.scrim,
    alignItems: 'center', justifyContent: 'center', padding: 20,
  },
  // Fill / border / top edge / radius are supplied by SheetPanel from
  // the chrome tokens (classic values are exactly the ones removed here).
  panel: {
    width: '100%', maxWidth: 420, maxHeight: '88%',
    borderWidth: 1, borderRadius: 14, padding: 24,
  },
  formTitle: { color: theme.accentText, fontSize: 18, marginBottom: 4 },
  formSub: { color: theme.textSecondary, fontSize: 12, marginBottom: 16 },
  formNotice: { color: theme.danger, fontSize: 12.5, marginTop: 4 },
  // Clone dialog start picker: same values as the create form's
  // date strip + echo line (GroupingForm styles).
  cloneStripRow: { flexDirection: 'row', gap: CLONE_CELL_GAP, paddingVertical: 2 },
  cloneDayCell: {
    position: 'relative', overflow: 'hidden', width: CLONE_CELL_W,
    borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    paddingVertical: 8, alignItems: 'center',
  },
  cloneDayCellOn: { borderColor: theme.borderControl },
  cloneDayCellDate: { color: theme.text, fontSize: 15.5 },
  cloneDayCellWeekday: { color: theme.textSecondary, fontSize: 11.5, marginTop: 2 },
  cloneCellTextOn: { color: theme.onAccent, fontWeight: '700' },
  cloneWheelsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  cloneEchoText: { color: theme.accent, fontSize: 13.5, textAlign: 'center', marginTop: 12 },
  nameErr: { color: theme.danger, fontSize: 12, marginTop: 4 },
  label: { color: theme.text, fontSize: 13, marginTop: 14, marginBottom: 6 },
  input: {
    backgroundColor: theme.neutral, borderWidth: 1, borderColor: theme.border,
    borderRadius: 8, color: theme.text, fontSize: 15,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  // Sect chips inside the modal: Web uses radius-8 squares; selected = gold gradient + ink bold text
  chip: {
    position: 'relative', overflow: 'hidden',
    borderWidth: 1, borderColor: theme.border, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  chipOn: { borderColor: theme.borderControl },
  chipText: { color: theme.text, fontSize: 13 },
  chipTextOn: { color: theme.onAccent, fontWeight: '700' },
  formBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'flex-end' },
  cancelBtn: {
    minHeight: 44, justifyContent: 'center', backgroundColor: theme.neutral,
    borderWidth: 1, borderColor: theme.borderControl, borderRadius: 8,
    paddingVertical: 8, paddingHorizontal: 20, alignItems: 'center',
  },
  cancelText: { color: theme.text, fontWeight: '600', fontSize: 14 },
  submitBtn: {
    minHeight: 44, justifyContent: 'center',
    position: 'relative', overflow: 'hidden', borderRadius: 8,
    borderWidth: 1, borderColor: theme.borderControl,
    paddingVertical: 8, paddingHorizontal: 20, alignItems: 'center',
  },
  submitText: { color: theme.onAccent, fontSize: 14, fontWeight: '700' },
  // Signup identity: locked-name box for self signup / hint row / roster list for proxy signup
  lockedNameBox: {
    backgroundColor: theme.accentMuted, borderWidth: 1, borderColor: theme.border,
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10,
  },
  lockedName: { color: theme.accentText, fontSize: 15 },
  hint: { color: theme.textSecondary, fontSize: 12, marginTop: 4 },
  rosterList: { maxHeight: 260, marginTop: 8 },
  rosterSection: {
    color: theme.textSecondary, fontSize: 11.5, letterSpacing: 1.5,
    marginTop: 8, marginBottom: 6,
  },
  memberRow: {
    position: 'relative', overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1, borderColor: theme.border, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 7, marginBottom: 6,
  },
  memberRowOn: { borderColor: theme.borderControl },
  memberAvatar: { width: 28, height: 28, borderRadius: 14 },
  memberAvatarFallback: {
    backgroundColor: theme.border, alignItems: 'center', justifyContent: 'center',
  },
  memberAvatarText: { color: theme.accentText, fontSize: 13 },
  memberName: { color: theme.text, fontSize: 14, flex: 1 },
  memberSub: { color: theme.textSecondary, fontSize: 12 },
  memberCheck: { color: theme.accentText, fontSize: 14 },
  autoSignupRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: theme.border, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 16,
  },
  autoSignupLabel: { color: theme.text, fontSize: 14 },
  autoSignupWrap: {
    borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, marginTop: 18,
  },
  rosterWrap: { marginTop: 22 },
  rosterTitle: { color: theme.accentText, fontSize: 15, letterSpacing: 2, marginBottom: 10 },
  rosterRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'baseline',
    borderWidth: 1, borderColor: theme.border, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 8, marginBottom: 8,
  },
  rosterName: { color: theme.accentText, fontSize: 13.5 },
  rosterField: { color: theme.textSecondary, fontSize: 13.5 },
  rosterValue: { flex: 1, color: theme.text, fontSize: 13.5 },
});
