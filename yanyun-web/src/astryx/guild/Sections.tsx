// Guild home sections beyond the car list: announcements, schedule
// (availability editor + summary + best-slot advice + time polls),
// fill market, allies, and the insights board. Each section owns its
// query, renders exactly the variant the server composed (locked
// types, absent action objects), and refetches after mutations.
// All copy is backend-served; composition is the permission verdict.
import { useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { DateTimeInput } from '@astryxdesign/core/DateTimeInput';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { List, ListItem } from '@astryxdesign/core/List';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TimeInput } from '@astryxdesign/core/TimeInput';
import { Token } from '@astryxdesign/core/Token';
import { useOperationQuery } from '../../lib/graphql';
import { fill } from '../../lib/format';
import { ErrorBanner, LoadingRows, SectionTitle, StatusLine } from '../shared';
import { CarForm } from './CarForm';
import {
  LockedCard, MultilineText, NoticeBanner, SelectField, failureText,
  localToUtc, runMutation, useNotice, utcToLocal,
  type LocalSlot, type Notice, type Rec, type UtcSlot,
} from './common';

/* ================= Announcements ================= */

export function AnnouncementsSection({ slug, unknownErrorText }: {
  slug: string;
  unknownErrorText: string;
}) {
  const { data, error, loading, refetch } = useOperationQuery<Rec>(
    'GuildAnnouncementsMemberQuery', { slug },
  );
  const { notice, show } = useNotice();
  const page: Rec | null = data?.viewer?.guild?.announcements ?? null;
  const unknown = data?.viewer?.commonUnknownErrorText ?? unknownErrorText;

  if (loading && !data) return <LoadingRows />;
  if (error || !page) return <ErrorBanner title={unknown} />;

  const items: Rec[] = page.announcements ?? [];
  return (
    <VStack gap={4}>
      <NoticeBanner notice={notice} />
      <SectionTitle title={page.title} />
      {page.canPost ? (
        <AnnouncementCompose page={page} slug={slug} unknown={unknown} show={show} refetch={refetch} />
      ) : null}
      {items.length === 0 ? (
        <EmptyState title={page.emptyText} />
      ) : items.map((item) => (
        <AnnouncementCard
          key={item.id}
          item={item}
          page={page}
          slug={slug}
          unknown={unknown}
          show={show}
          refetch={refetch}
        />
      ))}
    </VStack>
  );
}

function AnnouncementCompose({ page, slug, unknown, show, refetch }: {
  page: Rec;
  slug: string;
  unknown: string;
  show: (status: Notice['status'], title: string) => void;
  refetch: () => void;
}) {
  const [kind, setKind] = useState<'STANDARD' | 'URGENT'>('STANDARD');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);

  const submit = async () => {
    setPosting(true);
    try {
      const res = await runMutation('GuildAnnouncementsPostMutation',
        { slug, kind, title, body }, 'postGuildAnnouncement');
      if (res.ok) {
        show('success', page.postedText);
        setTitle('');
        setBody('');
        setKind('STANDARD');
        refetch();
      } else {
        show('error', res.error || unknown);
      }
    } finally {
      setPosting(false);
    }
  };

  return (
    <Card padding={5} elevation="low">
      <VStack gap={3}>
        <Heading level={3}>{page.composeTitle}</Heading>
        <SegmentedControl
          label={page.kindLabel}
          value={kind}
          onChange={(v) => setKind(v as 'STANDARD' | 'URGENT')}
          size="md"
          layout="hug"
        >
          <SegmentedControlItem value="STANDARD" label={page.kindStandardLabel} />
          <SegmentedControlItem value="URGENT" label={page.kindUrgentLabel} />
        </SegmentedControl>
        <TextInput
          label={page.titleLabel}
          placeholder={page.titlePlaceholder}
          value={title}
          onChange={(v) => setTitle(v.slice(0, 200))}
          width="100%"
        />
        <TextArea
          label={page.bodyLabel}
          placeholder={page.bodyPlaceholder}
          value={body}
          onChange={(v) => setBody(v.slice(0, 4000))}
          rows={4}
        />
        <Text type="supporting" color="secondary">
          {page.pushNote}
          {kind === 'URGENT' ? ` ${page.urgentNote}` : ''}
          {page.dailyLimitText ? ` ${page.dailyLimitText}` : ''}
        </Text>
        <HStack gap={2} hAlign="end">
          <Button
            label={posting ? page.postingLabel : page.postLabel}
            variant="primary"
            size="md"
            isDisabled={posting}
            isLoading={posting}
            onClick={() => { void submit(); }}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

function AnnouncementCard({ item, page, slug, unknown, show, refetch }: {
  item: Rec;
  page: Rec;
  slug: string;
  unknown: string;
  show: (status: Notice['status'], title: string) => void;
  refetch: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [readLocal, setReadLocal] = useState<boolean | null>(null);
  const [generating, setGenerating] = useState(false);
  const [deleteArmed, setDeleteArmed] = useState(false);
  const hasRead = readLocal ?? item.viewerHasRead;
  const receipts: Rec[] | null = item.receipts ?? null;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    // Opening an announcement IS the read: fire the mark once, only
    // when the server says this viewer has not read it yet.
    if (next && item.viewerHasRead === false && readLocal !== true) {
      void runMutation('GuildAnnouncementsMarkReadMutation',
        { slug, id: item.id }, 'markGuildAnnouncementRead')
        .then((res) => { if (res.ok) setReadLocal(true); });
    }
  };

  const generateTranslations = async () => {
    setGenerating(true);
    try {
      const res = await runMutation('GuildAnnouncementsGenerateTranslationsMutation',
        { slug, id: item.id }, 'generateGuildAnnouncementTranslations');
      if (res.ok) {
        const list: Rec[] = res.payload?.announcement?.translations ?? [];
        const allDone = list.length > 0 && list.every((t) => t.status === 'DONE');
        show('success', allDone ? page.translationsGeneratedText : page.translationsPartialText);
        refetch();
      } else {
        show('error', res.error || unknown);
      }
    } finally {
      setGenerating(false);
    }
  };

  const doDelete = async () => {
    setDeleteArmed(false);
    const res = await runMutation('GuildAnnouncementsDeleteMutation',
      { slug, id: item.id }, 'deleteGuildAnnouncement');
    if (res.ok) refetch();
    else show('error', res.error || unknown);
  };

  return (
    <Card padding={4} elevation="low">
      <VStack gap={3}>
        <List density="compact" edge="outset">
          <ListItem
            align="center"
            onClick={toggle}
            startContent={hasRead === false
              ? <StatusDot variant="accent" label={item.displayTitle ?? item.title} />
              : undefined}
            label={(
              <HStack gap={2} vAlign="center" wrap="wrap">
                {item.urgent && item.urgentLabel ? <Token label={item.urgentLabel} size="md" /> : null}
                <Text weight="semibold">{item.displayTitle ?? item.title}</Text>
                {item.isTranslated && item.contentSourceLabel
                  ? <Token label={item.contentSourceLabel} size="md" /> : null}
              </HStack>
            )}
            endContent={(
              <Text type="supporting" color="secondary" textWrap="nowrap">{item.createdAtText}</Text>
            )}
          />
        </List>

        {open ? (
          <VStack gap={3}>
            <HStack gap={3} wrap="wrap">
              <Text type="supporting" color="secondary">{item.kindLabel}</Text>
              {item.authorText ? (
                <Text type="supporting" color="secondary">{item.authorText}</Text>
              ) : null}
            </HStack>
            {(item.displayBody ?? item.body) ? (
              <MultilineText text={item.displayBody ?? item.body} />
            ) : null}

            {receipts ? (
              <>
                <Divider />
                <VStack gap={2}>
                  <Text weight="semibold">
                    {page.receiptsTitle}
                    {item.readCountText ? ` · ${item.readCountText}` : ''}
                  </Text>
                  {receipts.some((r) => r.read) ? (
                    <Text color="secondary">
                      {page.readListLabel}
                      {' '}
                      {receipts.filter((r) => r.read).map((r) => r.displayName).join('、')}
                    </Text>
                  ) : null}
                  {receipts.some((r) => !r.read) ? (
                    <Text color="secondary">
                      {page.unreadListLabel}
                      {' '}
                      {receipts.filter((r) => !r.read).map((r) => r.displayName).join('、')}
                    </Text>
                  ) : null}
                </VStack>
              </>
            ) : null}

            {item.translationStatusText ? (
              <>
                <Divider />
                <VStack gap={2}>
                  <Text color="secondary">{item.translationStatusText}</Text>
                  {(item.translations ?? []).length > 0 ? (
                    <Text color="secondary">
                      {(item.translations as Rec[])
                        .map((t) => `${t.localeLabel} · ${t.statusLabel}`).join('　')}
                    </Text>
                  ) : null}
                  {page.translationUnavailableText ? (
                    <Text type="supporting" color="secondary">{page.translationUnavailableText}</Text>
                  ) : null}
                  {page.canGenerateTranslations ? (
                    <HStack gap={2} hAlign="start">
                      <Button
                        label={generating ? page.generatingTranslationsLabel : page.generateTranslationsLabel}
                        variant="secondary"
                        size="md"
                        isDisabled={generating}
                        isLoading={generating}
                        onClick={() => { void generateTranslations(); }}
                      />
                    </HStack>
                  ) : null}
                </VStack>
              </>
            ) : null}

            {receipts && item.deleteLabel ? (
              <HStack gap={2} hAlign="start" vAlign="center">
                <Button
                  label={deleteArmed ? item.deleteConfirmTitle : item.deleteLabel}
                  variant={deleteArmed ? 'primary' : 'ghost'}
                  size="md"
                  onClick={() => {
                    // Two-step armed delete (production pattern; the
                    // page copy carries no cancel label).
                    if (deleteArmed) void doDelete();
                    else {
                      setDeleteArmed(true);
                      window.setTimeout(() => setDeleteArmed(false), 2600);
                    }
                  }}
                />
                {deleteArmed && item.deleteConfirmMessage ? (
                  <Text type="supporting" color="secondary">{item.deleteConfirmMessage}</Text>
                ) : null}
              </HStack>
            ) : null}
          </VStack>
        ) : null}
      </VStack>

    </Card>
  );
}

/* ================= Schedule ================= */

export function ScheduleSection({ slug, defaultNickname, unknownErrorText }: {
  slug: string;
  defaultNickname: string;
  unknownErrorText: string;
}) {
  const { data, error, loading, refetch } = useOperationQuery<Rec>('GuildScheduleQuery', { slug });
  const { notice, show } = useNotice();
  const [launch, setLaunch] = useState<{ pollTitle: string; startsAtUtc: number } | null>(null);
  const page: Rec | null = data?.guildSchedulePage ?? null;
  const unknown = data?.viewer?.commonUnknownErrorText ?? unknownErrorText;

  if (loading && !data) return <LoadingRows />;
  if (error || !page) return <ErrorBanner title={unknown} />;

  const weekdayNames: string[] = page.weekdayNames ?? [];
  const fail = (errorText: string | null) => show(
    'error',
    failureText(page.scheduleToastFailedTemplate, errorText, unknown),
  );

  return (
    <VStack gap={5}>
      <NoticeBanner notice={notice} />
      <SectionTitle title={page.scheduleTitle} />

      <AvailabilityEditor
        key={JSON.stringify(page.myAvailability ?? [])}
        slug={slug}
        page={page}
        weekdayNames={weekdayNames}
        unknown={unknown}
        show={show}
        refetch={refetch}
      />

      {page.availabilitySummary ? (
        <VStack gap={3}>
          <SectionTitle title={page.scheduleSummaryTitle} subtitle={page.scheduleSummaryHint} />
          {(page.availabilitySummary as Rec[]).length === 0 ? (
            <Text color="secondary">{page.scheduleSummaryEmptyText}</Text>
          ) : (
            <List density="compact" hasDividers edge="outset">
              {(page.availabilitySummary as Rec[]).map((m) => (
                <ListItem
                  key={m.discordId}
                  align="center"
                  label={<Text weight="semibold" maxLines={1}>{m.displayName}</Text>}
                  endContent={(
                    <Text color="secondary" hasTabularNumbers>
                      {(m.slots ?? []).map((s: UtcSlot) => {
                        const l = utcToLocal(s);
                        return `${weekdayNames[l.weekday] ?? ''} ${fill(page.scheduleSlotRangeTemplate ?? '', { start: l.start, end: l.end })}`;
                      }).join('　')}
                    </Text>
                  )}
                />
              ))}
            </List>
          )}
        </VStack>
      ) : null}

      {page.bestSlotsAdvice ? (
        page.bestSlotsAdvice.__typename === 'SchedulingAdviceLocked' ? (
          <LockedCard
            title={page.bestSlotsAdvice.lockedTitle}
            body={page.bestSlotsAdvice.lockedBody}
          />
        ) : (
          <VStack gap={3}>
            <SectionTitle title={page.bestSlotsAdvice.title} />
            {(page.bestSlotsAdvice.slots ?? []).length === 0 ? (
              <Text color="secondary">{page.bestSlotsAdvice.emptyText}</Text>
            ) : (
              <List density="compact" hasDividers edge="outset">
                {(page.bestSlotsAdvice.slots as Rec[]).map((sl, i) => {
                  const l = utcToLocal({
                    weekday: sl.weekday, startMinute: sl.startMinute, endMinute: sl.endMinute,
                  });
                  return (
                    <ListItem
                      key={i}
                      align="center"
                      label={(
                        <VStack gap={0}>
                          <Text weight="semibold" hasTabularNumbers>
                            {weekdayNames[l.weekday] ?? ''}
                            {' '}
                            {fill(page.scheduleSlotRangeTemplate ?? '', { start: l.start, end: l.end })}
                          </Text>
                          <Text type="supporting" color="secondary" maxLines={1}>
                            {sl.coverText ?? (sl.memberNames ?? []).join('、')}
                          </Text>
                        </VStack>
                      )}
                      endContent={(
                        <Button
                          label={page.bestSlotsAdvice.useLabel}
                          variant="secondary"
                          size="md"
                          onClick={() => {
                            const nowSec = Math.floor(Date.now() / 1000);
                            let at = nowSec - (nowSec % 86400) + sl.startMinute * 60;
                            while (new Date(at * 1000).getUTCDay() !== sl.weekday || at <= nowSec) {
                              at += 86400;
                            }
                            setLaunch({ pollTitle: '', startsAtUtc: at });
                          }}
                        />
                      )}
                    />
                  );
                })}
              </List>
            )}
          </VStack>
        )
      ) : null}

      <Polls
        slug={slug}
        page={page}
        show={show}
        fail={fail}
        refetch={refetch}
        onLaunch={(pollTitle, startsAtUtc) => setLaunch({ pollTitle, startsAtUtc })}
      />

      {launch ? (
        <CarForm
          slug={slug}
          mode="create"
          text={{ ...page, unknownErrorText: unknown }}
          defaultNickname={defaultNickname}
          initial={{ title: launch.pollTitle, type: 'ACTIVITY', startsAt: String(launch.startsAtUtc) }}
          onClose={() => setLaunch(null)}
          onDone={() => setLaunch(null)}
        />
      ) : null}
    </VStack>
  );
}

function AvailabilityEditor({ slug, page, weekdayNames, unknown, show, refetch }: {
  slug: string;
  page: Rec;
  weekdayNames: string[];
  unknown: string;
  show: (status: Notice['status'], title: string) => void;
  refetch: () => void;
}) {
  const [slots, setSlots] = useState<LocalSlot[]>(
    () => ((page.myAvailability ?? []) as UtcSlot[]).map(utcToLocal),
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const utc = slots.filter((s) => s.start && s.end).map(localToUtc);
      const res = await runMutation('AvailabilityEditorSetAvailabilityMutation',
        { input: { slug, slots: utc } }, 'setMyAvailability');
      if (res.ok) {
        show('success', page.scheduleSavedText);
        refetch();
      } else {
        show('error', failureText(page.scheduleSaveFailedTemplate, res.error, unknown));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack gap={3}>
      <SectionTitle title={page.scheduleMyTitle} subtitle={page.scheduleMyHint} />
      {slots.length === 0 ? <Text color="secondary">{page.scheduleEmptyMineText}</Text> : null}
      {slots.map((slot, i) => (
        <HStack key={i} gap={2} wrap="wrap" vAlign="end">
          <StackItem size="fill">
            <SelectField
              label={weekdayNames[slot.weekday] ?? page.scheduleMyTitle}
              value={String(slot.weekday)}
              options={weekdayNames.map((n, d) => ({ value: String(d), label: n }))}
              onChange={(v) => setSlots(slots.map((x, xi) => (xi === i ? { ...x, weekday: Number(v) } : x)))}
            />
          </StackItem>
          <TimeInput
            label={page.scheduleSlotRangeTemplate}
            isLabelHidden
            value={slot.start as never}
            onChange={(v) => setSlots(slots.map((x, xi) => (xi === i ? { ...x, start: v ?? '' } : x)))}
          />
          <TimeInput
            label={page.scheduleSlotRangeTemplate}
            isLabelHidden
            value={slot.end as never}
            onChange={(v) => setSlots(slots.map((x, xi) => (xi === i ? { ...x, end: v ?? '' } : x)))}
          />
          <Button
            label={page.scheduleRemoveLabel}
            variant="ghost"
            size="md"
            onClick={() => setSlots(slots.filter((_, xi) => xi !== i))}
          />
        </HStack>
      ))}
      <HStack gap={2}>
        <Button
          label={page.scheduleAddSlotLabel}
          variant="secondary"
          size="md"
          onClick={() => setSlots([...slots, { weekday: 5, start: '19:00', end: '23:00' }])}
        />
        <Button
          label={page.scheduleSaveLabel}
          variant="primary"
          size="md"
          isDisabled={saving}
          isLoading={saving}
          onClick={() => { void save(); }}
        />
      </HStack>
      {page.scheduleSettingsLinkLabel ? (
        <Text type="supporting" color="secondary">{page.scheduleSettingsLinkLabel}</Text>
      ) : null}
    </VStack>
  );
}

function Polls({ slug, page, show, fail, refetch, onLaunch }: {
  slug: string;
  page: Rec;
  show: (status: Notice['status'], title: string) => void;
  fail: (error: string | null) => void;
  refetch: () => void;
  onLaunch: (pollTitle: string, startsAtUtc: number) => void;
}) {
  const [picks, setPicks] = useState<Record<string, Set<string>>>({});
  const [creatingPoll, setCreatingPoll] = useState(false);
  const [pollTitle, setPollTitle] = useState('');
  const [candidates, setCandidates] = useState<string[]>(['', '']);
  const [busy, setBusy] = useState(false);
  const polls: Rec[] = page.polls ?? [];

  const togglePick = (pollId: string, optionId: string, initial: string[]) => {
    setPicks((prev) => {
      const cur = new Set(prev[pollId] ?? initial);
      if (cur.has(optionId)) cur.delete(optionId);
      else cur.add(optionId);
      return { ...prev, [pollId]: cur };
    });
  };

  const submitVote = async (poll: Rec) => {
    const optionIds = [...(picks[poll.id] ?? new Set<string>(poll.myOptionIds ?? []))];
    setBusy(true);
    try {
      const res = await runMutation('GuildScheduleVotePollMutation',
        { input: { pollId: poll.id, optionIds } }, 'voteTimePoll');
      if (res.ok) { show('success', page.scheduleToastVoted); refetch(); }
      else fail(res.error);
    } finally {
      setBusy(false);
    }
  };

  const closePoll = async (poll: Rec) => {
    setBusy(true);
    try {
      const res = await runMutation('GuildScheduleClosePollMutation', { id: poll.id }, 'closeTimePoll');
      if (res.ok) { show('success', page.scheduleToastClosed); refetch(); }
      else fail(res.error);
    } finally {
      setBusy(false);
    }
  };

  const createPoll = async () => {
    const times = candidates.filter(Boolean)
      .map((c) => String(Math.floor(new Date(c).getTime() / 1000)));
    setBusy(true);
    try {
      const res = await runMutation('GuildScheduleCreatePollMutation',
        { input: { slug, title: pollTitle.trim(), candidateStartsAt: times } }, 'createTimePoll');
      if (res.ok) {
        show('success', page.scheduleToastPollCreated);
        setCreatingPoll(false);
        setPollTitle('');
        setCandidates(['', '']);
        refetch();
      } else {
        fail(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={3}>
      <SectionTitle
        title={page.schedulePollsTitle}
        subtitle={page.schedulePollsHint}
        action={!creatingPoll ? (
          <Button
            label={page.schedulePollCreateLabel}
            variant="primary"
            size="md"
            onClick={() => setCreatingPoll(true)}
          />
        ) : undefined}
      />

      {creatingPoll ? (
        <Card padding={5} elevation="low">
          <VStack gap={3}>
            <TextInput
              label={page.schedulePollTitleLabel}
              placeholder={page.schedulePollTitlePlaceholder}
              value={pollTitle}
              onChange={setPollTitle}
              width="100%"
            />
            <Text weight="semibold">{page.schedulePollCandidatesLabel}</Text>
            {candidates.map((c, i) => (
              <HStack key={i} gap={2} vAlign="end">
                <StackItem size="fill">
                  <DateTimeInput
                    label={page.schedulePollCandidatesLabel}
                    isLabelHidden
                    value={(c || undefined) as never}
                    onChange={(v) => setCandidates(
                      candidates.map((x, xi) => (xi === i ? (v ?? '') : x)),
                    )}
                  />
                </StackItem>
                {candidates.length > 2 ? (
                  <Button
                    label={page.scheduleRemoveLabel}
                    variant="ghost"
                    size="md"
                    onClick={() => setCandidates(candidates.filter((_, xi) => xi !== i))}
                  />
                ) : null}
              </HStack>
            ))}
            <HStack gap={2}>
              {candidates.length < 8 ? (
                <Button
                  label={page.schedulePollAddCandidateLabel}
                  variant="secondary"
                  size="md"
                  onClick={() => setCandidates([...candidates, ''])}
                />
              ) : null}
              <StackItem size="fill" />
              <Button
                label={page.schedulePollCancelLabel}
                variant="ghost"
                size="md"
                onClick={() => setCreatingPoll(false)}
              />
              <Button
                label={page.schedulePollSubmitLabel}
                variant="primary"
                size="md"
                isDisabled={busy}
                isLoading={busy}
                onClick={() => { void createPoll(); }}
              />
            </HStack>
          </VStack>
        </Card>
      ) : null}

      {polls.length === 0 && !creatingPoll ? (
        <Text color="secondary">{page.schedulePollEmptyText}</Text>
      ) : null}

      {polls.map((poll) => {
        const myPicks = picks[poll.id] ?? new Set<string>(poll.myOptionIds ?? []);
        const open = poll.status === 'open';
        return (
          <Card key={poll.id} padding={4} elevation="low">
            <VStack gap={3}>
              <HStack gap={3} vAlign="center" wrap="wrap">
                <StackItem size="fill">
                  <VStack gap={0}>
                    <Text weight="semibold">{poll.title}</Text>
                    <Text type="supporting" color="secondary">
                      {poll.creatorName}
                      {poll.createdAtText ? ` · ${poll.createdAtText}` : ''}
                    </Text>
                  </VStack>
                </StackItem>
                <StatusLine
                  variant={open ? 'success' : 'neutral'}
                  label={open ? page.schedulePollStatusOpenText : page.schedulePollStatusClosedText}
                />
                {poll.closeActions ? (
                  <Button
                    label={poll.closeActions.closeLabel}
                    variant="secondary"
                    size="md"
                    isDisabled={busy}
                    onClick={() => { void closePoll(poll); }}
                  />
                ) : null}
              </HStack>

              <VStack gap={2}>
                {(poll.options ?? []).map((o: Rec) => (
                  <HStack key={o.id} gap={3} vAlign="center" wrap="wrap">
                    <CheckboxInput
                      label={o.startsAtText}
                      value={myPicks.has(o.id)}
                      isDisabled={!open}
                      onChange={() => togglePick(poll.id, o.id, poll.myOptionIds ?? [])}
                    />
                    <Text color="secondary" hasTabularNumbers>
                      {fill(page.schedulePollVoteCountTemplate ?? '', { count: o.voteCount })}
                    </Text>
                    {o.votedByMe ? <Token label={page.schedulePollVotedText} size="md" /> : null}
                    {poll.launchActions ? (
                      <Button
                        label={poll.launchActions.launchLabel}
                        variant="ghost"
                        size="sm"
                        onClick={() => onLaunch(poll.title, o.startsAtUtc)}
                      />
                    ) : null}
                  </HStack>
                ))}
              </VStack>

              {(poll.options ?? []).some((o: Rec) => (o.voterNames ?? []).length) ? (
                <Text type="supporting" color="secondary">
                  {(poll.options as Rec[])
                    .filter((o) => (o.voterNames ?? []).length)
                    .map((o) => `${o.startsAtText}: ${(o.voterNames ?? []).join('、')}`)
                    .join('；')}
                </Text>
              ) : null}

              {open ? (
                <HStack gap={2} hAlign="end">
                  <Button
                    label={page.schedulePollVoteLabel}
                    variant="primary"
                    size="md"
                    isDisabled={busy}
                    isLoading={busy}
                    onClick={() => { void submitVote(poll); }}
                  />
                </HStack>
              ) : null}
            </VStack>
          </Card>
        );
      })}
    </VStack>
  );
}

/* ================= Fill market ================= */

function WindowsText({ windows, weekdayNames }: { windows: UtcSlot[]; weekdayNames: string[] }) {
  return (
    <Text color="secondary" hasTabularNumbers>
      {(windows ?? []).map((w) => {
        const l = utcToLocal(w);
        return `${weekdayNames[l.weekday] ?? ''} ${l.start}–${l.end}`;
      }).join('　')}
    </Text>
  );
}

export function MarketSection({ slug, unknownErrorText }: {
  slug: string;
  unknownErrorText: string;
}) {
  const { data, error, loading, refetch } = useOperationQuery<Rec>('GuildMarketQuery', { slug });
  const { notice, show } = useNotice();
  const [school, setSchool] = useState('');
  const [note, setNote] = useState('');
  const [rows, setRows] = useState<LocalSlot[]>([{ weekday: 5, start: '19:00', end: '23:00' }]);
  const [reqGroupingId, setReqGroupingId] = useState('');
  const [reqRole, setReqRole] = useState('HEALER');
  const [reqSchool, setReqSchool] = useState('');
  const [reqNote, setReqNote] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState('');
  const [busy, setBusy] = useState(false);

  const page: Rec | null = data?.viewer?.fillMarket ?? null;
  const unknown = data?.viewer?.commonUnknownErrorText ?? unknownErrorText;

  if (loading && !data) return <LoadingRows />;
  if (error) return <ErrorBanner title={unknown} />;
  // Null market = surface does not exist for this guild (paygate OFF
  // unentitled): render nothing, matching production.
  if (!page) return null;
  if (page.__typename === 'FillMarketLocked' || !page.marketTitle) {
    return <LockedCard title={page.lockedTitle} body={page.lockedBody} />;
  }

  const supply: Rec = page.supply ?? {};
  const demand: Rec = page.demand ?? {};
  const weekdayNames: string[] = page.weekdayNames ?? [];
  const isDemand = demand.__typename === 'FillDemandSection';
  const manage: Rec | null = isDemand ? demand.manage : null;
  const managedRequests: Rec[] = isDemand
    ? (demand.requests ?? []).filter((r: Rec) => r.manageActions) : [];
  const activeRequestId = selectedRequestId || managedRequests[0]?.id || '';
  const activeRequest = managedRequests.find((r) => r.id === activeRequestId);
  const inviteFor = (offerId: string) =>
    (activeRequest?.manageActions?.invites ?? []).find((iv: Rec) => iv.offerId === offerId);

  const settle = async (promise: Promise<{ ok: boolean; error: string | null }>) => {
    setBusy(true);
    try {
      const res = await promise;
      if (res.ok) refetch();
      else show('error', res.error || unknown);
      return res.ok;
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={5}>
      <NoticeBanner notice={notice} />
      <SectionTitle title={page.marketTitle} subtitle={page.marketBody} />

      {/* Supply: free for every member. */}
      <VStack gap={3}>
        <SectionTitle title={supply.supplyTitle} subtitle={supply.supplyHint} />
        {supply.myOffer ? (
          <Card padding={4} elevation="low">
            <VStack gap={2}>
              <HStack gap={3} vAlign="center" wrap="wrap">
                <Text weight="semibold">{supply.myOffer.school}</Text>
                {supply.myOffer.roleLabel ? <Token label={supply.myOffer.roleLabel} size="md" /> : null}
                {supply.myOffer.note ? <Text color="secondary">{supply.myOffer.note}</Text> : null}
              </HStack>
              <WindowsText windows={supply.myOffer.windows ?? []} weekdayNames={weekdayNames} />
              <HStack gap={2} hAlign="start">
                <Button
                  label={supply.withdrawLabel}
                  variant="secondary"
                  size="md"
                  isDisabled={busy}
                  onClick={() => {
                    void settle(runMutation('GuildMarketWithdrawOfferMutation', {}, 'withdrawFillOffer'));
                  }}
                />
              </HStack>
            </VStack>
          </Card>
        ) : (
          <VStack gap={3}>
            <Text color="secondary">{supply.supplyEmptyText}</Text>
            <HStack gap={3} wrap="wrap">
              <StackItem size="fill">
                <TextInput
                  label={supply.schoolLabel}
                  value={school}
                  onChange={setSchool}
                  width="100%"
                />
              </StackItem>
              <StackItem size="fill">
                <TextInput
                  label={supply.noteLabel}
                  placeholder={supply.notePlaceholder}
                  value={note}
                  onChange={setNote}
                  width="100%"
                />
              </StackItem>
            </HStack>
            <Text weight="semibold">{supply.windowsLabel}</Text>
            {rows.map((row, i) => (
              <HStack key={i} gap={2} wrap="wrap" vAlign="end">
                <StackItem size="fill">
                  <SelectField
                    label={weekdayNames[row.weekday] ?? supply.windowsLabel}
                    value={String(row.weekday)}
                    options={weekdayNames.map((n, d) => ({ value: String(d), label: n }))}
                    onChange={(v) => setRows(rows.map((x, xi) => (xi === i ? { ...x, weekday: Number(v) } : x)))}
                  />
                </StackItem>
                <TimeInput
                  label={supply.windowsLabel}
                  isLabelHidden
                  value={row.start as never}
                  onChange={(v) => setRows(rows.map((x, xi) => (xi === i ? { ...x, start: v ?? '' } : x)))}
                />
                <TimeInput
                  label={supply.windowsLabel}
                  isLabelHidden
                  value={row.end as never}
                  onChange={(v) => setRows(rows.map((x, xi) => (xi === i ? { ...x, end: v ?? '' } : x)))}
                />
                <Button
                  label="×"
                  variant="ghost"
                  size="md"
                  onClick={() => setRows(rows.filter((_, xi) => xi !== i))}
                />
              </HStack>
            ))}
            <HStack gap={2}>
              <Button
                label="+"
                variant="secondary"
                size="md"
                onClick={() => setRows([...rows, { weekday: 6, start: '19:00', end: '23:00' }])}
              />
              <Button
                label={supply.publishLabel}
                variant="primary"
                size="md"
                isDisabled={busy}
                isLoading={busy}
                onClick={() => {
                  void settle(runMutation('GuildMarketPublishOfferMutation', {
                    slug, school, note,
                    windows: rows.filter((r) => r.start && r.end).map(localToUtc),
                  }, 'publishFillOffer'));
                }}
              />
            </HStack>
          </VStack>
        )}

        <Heading level={3}>{supply.inboxTitle}</Heading>
        {(supply.myInvites ?? []).length === 0 ? (
          <Text color="secondary">{supply.inboxEmptyText}</Text>
        ) : (
          <List density="compact" hasDividers edge="outset">
            {(supply.myInvites as Rec[]).map((iv) => (
              <ListItem
                key={iv.id}
                align="center"
                label={(
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text>{iv.sourcePattern}</Text>
                    <Token label={iv.statusLabel} size="md" />
                  </HStack>
                )}
                endContent={iv.status === 'PENDING' ? (
                  <HStack gap={2}>
                    <Button
                      label={supply.acceptLabel}
                      variant="primary"
                      size="sm"
                      isDisabled={busy}
                      onClick={() => {
                        void settle(runMutation('GuildMarketRespondInviteMutation',
                          { inviteId: iv.id, accept: true }, 'respondFillInvite'));
                      }}
                    />
                    <Button
                      label={supply.declineLabel}
                      variant="secondary"
                      size="sm"
                      isDisabled={busy}
                      onClick={() => {
                        void settle(runMutation('GuildMarketRespondInviteMutation',
                          { inviteId: iv.id, accept: false }, 'respondFillInvite'));
                      }}
                    />
                  </HStack>
                ) : undefined}
              />
            ))}
          </List>
        )}
      </VStack>

      {/* Demand: tier-gated section variant. */}
      {demand.__typename === 'FillDemandLocked' ? (
        <LockedCard title={demand.lockedTitle} body={demand.lockedBody} />
      ) : null}
      {isDemand ? (
        <VStack gap={4}>
          <SectionTitle title={demand.demandTitle} />
          {!manage ? <Text color="secondary">{demand.noManageHint}</Text> : null}
          {manage ? (
            <Card padding={4} elevation="low">
              <VStack gap={3}>
                <Heading level={3}>{manage.createTitle}</Heading>
                <HStack gap={3} wrap="wrap">
                  <StackItem size="fill">
                    <SelectField
                      label={manage.groupingLabel}
                      value={reqGroupingId}
                      options={[
                        { value: '', label: manage.groupingLabel },
                        ...(manage.myGroupings ?? []).map((g: Rec) => ({ value: g.id, label: g.title })),
                      ]}
                      onChange={setReqGroupingId}
                    />
                  </StackItem>
                  <StackItem size="fill">
                    <SelectField
                      label={manage.neededRoleLabel}
                      value={reqRole}
                      options={[
                        { value: 'HEALER', label: manage.roleHealerLabel },
                        { value: 'DPS', label: manage.roleDpsLabel },
                      ]}
                      onChange={setReqRole}
                    />
                  </StackItem>
                  <StackItem size="fill">
                    <TextInput
                      label={manage.neededSchoolLabel}
                      value={reqSchool}
                      onChange={setReqSchool}
                      width="100%"
                    />
                  </StackItem>
                  <StackItem size="fill">
                    <TextInput
                      label={manage.noteLabel}
                      value={reqNote}
                      onChange={setReqNote}
                      width="100%"
                    />
                  </StackItem>
                </HStack>
                <HStack gap={2} hAlign="end">
                  <Button
                    label={manage.createLabel}
                    variant="primary"
                    size="md"
                    isDisabled={busy || !reqGroupingId}
                    isLoading={busy}
                    onClick={() => {
                      void settle(runMutation('GuildMarketCreateRequestMutation', {
                        slug, groupingId: reqGroupingId, neededRole: reqRole,
                        neededSchool: reqSchool || null, note: reqNote,
                      }, 'createFillRequest')).then((ok) => {
                        if (ok) { setReqNote(''); setReqSchool(''); }
                      });
                    }}
                  />
                </HStack>
              </VStack>
            </Card>
          ) : null}

          <Heading level={3}>{demand.requestsTitle}</Heading>
          {(demand.requests ?? []).length === 0 ? (
            <Text color="secondary">{demand.requestsEmptyText}</Text>
          ) : (demand.requests as Rec[]).map((r) => (
            <Card key={r.id} padding={4} elevation="low">
              <VStack gap={2}>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Text weight="semibold">{r.groupingTitle}</Text>
                  <Text color="secondary" hasTabularNumbers>{r.startsAtText}</Text>
                  {r.neededRoleLabel ? <Token label={r.neededRoleLabel} size="md" /> : null}
                  {r.neededSchool ? <Token label={r.neededSchool} size="md" /> : null}
                  {r.statusLabel ? <Token label={r.statusLabel} size="md" /> : null}
                </HStack>
                {r.note ? <Text color="secondary">{r.note}</Text> : null}
                {(r.manageActions?.invites ?? []).map((iv: Rec) => (
                  <HStack key={iv.id} gap={2} vAlign="center" wrap="wrap">
                    <Text color="secondary">{iv.toName}</Text>
                    <Token label={iv.statusLabel} size="md" />
                    {iv.seatAction ? (
                      <Button
                        label={iv.seatAction.seatLabel}
                        variant="primary"
                        size="sm"
                        isDisabled={busy}
                        onClick={() => {
                          void settle(runMutation('GuildMarketSeatSupplierMutation',
                            { slug, inviteId: iv.id }, 'seatFillSupplier'));
                        }}
                      />
                    ) : null}
                  </HStack>
                ))}
                {r.manageActions?.closeLabel ? (
                  <HStack gap={2} hAlign="start">
                    <Button
                      label={r.manageActions.closeLabel}
                      variant="ghost"
                      size="md"
                      isDisabled={busy}
                      onClick={() => {
                        void settle(runMutation('GuildMarketCloseRequestMutation',
                          { slug, requestId: r.id }, 'closeFillRequest'));
                      }}
                    />
                  </HStack>
                ) : null}
              </VStack>
            </Card>
          ))}

          <Heading level={3}>{demand.offersTitle}</Heading>
          {managedRequests.length > 0 ? (
            <SelectField
              label={demand.requestsTitle}
              value={activeRequestId}
              options={managedRequests.map((r) => ({ value: r.id, label: r.groupingTitle }))}
              onChange={setSelectedRequestId}
            />
          ) : null}
          {(demand.offers ?? []).length === 0 ? (
            <Text color="secondary">{demand.offersEmptyText}</Text>
          ) : (
            <List density="compact" hasDividers edge="outset">
              {(demand.offers as Rec[]).map((offer) => {
                const invited = inviteFor(offer.id);
                return (
                  <ListItem
                    key={offer.id}
                    align="center"
                    label={(
                      <VStack gap={0}>
                        <HStack gap={2} vAlign="center" wrap="wrap">
                          <Text weight="semibold">{offer.displayName}</Text>
                          <Text color="secondary">{offer.school}</Text>
                          {offer.roleLabel ? <Token label={offer.roleLabel} size="md" /> : null}
                          {offer.homeGuildPattern ? (
                            <Text type="supporting" color="secondary">{offer.homeGuildPattern}</Text>
                          ) : null}
                        </HStack>
                        {offer.note ? (
                          <Text type="supporting" color="secondary" maxLines={1}>{offer.note}</Text>
                        ) : null}
                        <WindowsText windows={offer.windows ?? []} weekdayNames={weekdayNames} />
                      </VStack>
                    )}
                    endContent={activeRequest?.manageActions ? (
                      invited ? (
                        <Token
                          label={activeRequest.manageActions.invitedLabel ?? invited.statusLabel}
                          size="md"
                        />
                      ) : (
                        <Button
                          label={activeRequest.manageActions.inviteLabel}
                          variant="secondary"
                          size="sm"
                          isDisabled={busy}
                          onClick={() => {
                            void settle(runMutation('GuildMarketInviteSupplierMutation',
                              { slug, requestId: activeRequestId, offerId: offer.id },
                              'inviteFillSupplier'));
                          }}
                        />
                      )
                    ) : undefined}
                  />
                );
              })}
            </List>
          )}
        </VStack>
      ) : null}
    </VStack>
  );
}

/* ================= Allies ================= */

export function AlliesSection({ slug, unknownErrorText }: {
  slug: string;
  unknownErrorText: string;
}) {
  const { data, error, loading, refetch } = useOperationQuery<Rec>('GuildAlliesQuery', { slug });
  const { notice, show } = useNotice();
  const [weapons, setWeapons] = useState<Record<string, string>>({});
  const [inviteSlug, setInviteSlug] = useState('');
  const [busy, setBusy] = useState(false);
  const page: Rec | null = data?.viewer?.guildAllies ?? null;
  const unknown = data?.viewer?.commonUnknownErrorText ?? unknownErrorText;

  if (loading && !data) return <LoadingRows />;
  if (error) return <ErrorBanner title={unknown} />;
  // Null allies field = surface does not exist for this guild
  // (unentitled while the paygate is OFF): render nothing.
  if (!page) return null;
  if (page.__typename === 'GuildAlliesLocked' || !page.alliesTitle) {
    return <LockedCard title={page.lockedTitle} body={page.lockedBody} />;
  }

  const admin: Rec | null = page.adminSection ?? null;
  const relations: Rec[] = admin?.relations ?? [];
  const incoming = relations.filter((r) => !r.outgoing && r.status === 'PENDING');
  const outgoing = relations.filter((r) => r.outgoing && r.status === 'PENDING');
  const activeRelations = relations.filter((r) => r.status === 'ACTIVE');

  const settle = async (
    promise: Promise<{ ok: boolean; error: string | null }>,
    successText?: string,
  ) => {
    setBusy(true);
    try {
      const res = await promise;
      if (res.ok) {
        if (successText) show('success', successText);
        refetch();
      } else {
        show('error', res.error || unknown);
      }
    } finally {
      setBusy(false);
    }
  };

  const relationRow = (r: Rec, actions: ReactNode) => (
    <ListItem
      key={r.id}
      align="center"
      label={(
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Text weight="semibold">{r.otherName}</Text>
          <Token label={r.statusLabel} size="md" />
          {r.requestedByName ? (
            <Text type="supporting" color="secondary">{r.requestedByName}</Text>
          ) : null}
        </HStack>
      )}
      endContent={<HStack gap={2}>{actions}</HStack>}
    />
  );

  return (
    <VStack gap={5}>
      <NoticeBanner notice={notice} />
      <SectionTitle title={page.alliesTitle} subtitle={page.alliesBody} />

      <VStack gap={3}>
        <Heading level={3}>{page.activeTitle}</Heading>
        {(page.allies ?? []).length === 0 ? (
          <Text color="secondary">{page.activeEmptyText}</Text>
        ) : (
          <List density="compact" hasDividers edge="outset">
            {(page.allies as Rec[]).map((a) => {
              const relation = activeRelations.find((r) => r.otherSlug === a.slug);
              return (
                <ListItem
                  key={a.slug}
                  align="center"
                  label={<Text weight="semibold">{a.name}</Text>}
                  endContent={admin && relation ? (
                    <Button
                      label={admin.endLabel}
                      variant="ghost"
                      size="sm"
                      isDisabled={busy}
                      onClick={() => {
                        void settle(runMutation('GuildAlliesEndMutation',
                          { slug, allianceId: relation.id }, 'endAlliance'));
                      }}
                    />
                  ) : undefined}
                />
              );
            })}
          </List>
        )}
      </VStack>

      {admin ? (
        <VStack gap={3}>
          <SectionTitle title={admin.adminTitle} />
          {incoming.length > 0 ? (
            <VStack gap={2}>
              <Heading level={3}>{admin.incomingTitle}</Heading>
              <List density="compact" hasDividers edge="outset">
                {incoming.map((r) => relationRow(r, (
                  <>
                    <Button
                      label={admin.acceptLabel}
                      variant="primary"
                      size="sm"
                      isDisabled={busy}
                      onClick={() => {
                        void settle(runMutation('GuildAlliesRespondMutation',
                          { slug, allianceId: r.id, accept: true }, 'respondAlliance'));
                      }}
                    />
                    <Button
                      label={admin.rejectLabel}
                      variant="secondary"
                      size="sm"
                      isDisabled={busy}
                      onClick={() => {
                        void settle(runMutation('GuildAlliesRespondMutation',
                          { slug, allianceId: r.id, accept: false }, 'respondAlliance'));
                      }}
                    />
                  </>
                )))}
              </List>
            </VStack>
          ) : null}
          {outgoing.length > 0 ? (
            <VStack gap={2}>
              <Heading level={3}>{admin.outgoingTitle}</Heading>
              <List density="compact" hasDividers edge="outset">
                {outgoing.map((r) => relationRow(r, (
                  <Button
                    label={admin.endLabel}
                    variant="ghost"
                    size="sm"
                    isDisabled={busy}
                    onClick={() => {
                      void settle(runMutation('GuildAlliesEndMutation',
                        { slug, allianceId: r.id }, 'endAlliance'));
                    }}
                  />
                )))}
              </List>
            </VStack>
          ) : null}
          <VStack gap={2}>
            <Text weight="semibold">{admin.inviteLabel}</Text>
            {admin.inviteHint ? <Text color="secondary">{admin.inviteHint}</Text> : null}
            {(admin.candidates ?? []).length > 0 ? (
              <HStack gap={2} wrap="wrap">
                <StackItem size="fill">
                  <SelectField
                    label={admin.inviteLabel}
                    value={inviteSlug}
                    options={[
                      { value: '', label: admin.inviteLabel },
                      ...(admin.candidates as Rec[]).map((c) => ({ value: c.slug, label: c.name })),
                    ]}
                    onChange={setInviteSlug}
                  />
                </StackItem>
                <Button
                  label={admin.inviteButtonLabel}
                  variant="primary"
                  size="md"
                  isDisabled={busy || !inviteSlug}
                  isLoading={busy}
                  onClick={() => {
                    void settle(runMutation('GuildAlliesInviteMutation',
                      { slug, targetSlug: inviteSlug }, 'inviteAlliance'));
                  }}
                />
              </HStack>
            ) : null}
          </VStack>
        </VStack>
      ) : null}

      <VStack gap={3}>
        <Heading level={3}>{page.sharedTitle}</Heading>
        {(page.sharedGroupings ?? []).length === 0 ? (
          <Text color="secondary">{page.sharedEmptyText}</Text>
        ) : (page.sharedGroupings as Rec[]).map((ev) => (
          <Card key={ev.id} padding={4} elevation="low">
            <VStack gap={2}>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Text weight="semibold">{ev.title}</Text>
                <Text color="secondary">{ev.hostPattern ?? ev.hostName}</Text>
                {ev.dungeon ? <Token label={ev.dungeon} size="md" /> : null}
                <Text color="secondary" hasTabularNumbers>{ev.startsAtText}</Text>
                {ev.visitorLeftPattern ? (
                  <Text type="supporting" color="secondary">{ev.visitorLeftPattern}</Text>
                ) : null}
              </HStack>
              {ev.joined ? (
                <StatusLine variant="success" label={page.visitorJoinedLabel} />
              ) : (
                <HStack gap={2} wrap="wrap">
                  <StackItem size="fill">
                    <TextInput
                      label={page.visitorJoinLabel}
                      isLabelHidden
                      placeholder={page.visitorJoinLabel}
                      value={weapons[ev.id] ?? ''}
                      onChange={(v) => setWeapons({ ...weapons, [ev.id]: v })}
                      width="100%"
                    />
                  </StackItem>
                  <Button
                    label={page.visitorJoinLabel}
                    variant="primary"
                    size="md"
                    isDisabled={busy}
                    isLoading={busy}
                    onClick={() => {
                      void settle(
                        runMutation('GuildAlliesJoinMutation',
                          { slug, groupingId: ev.id, weapon: weapons[ev.id] ?? '' },
                          'joinAllyGrouping'),
                        page.visitorJoinedLabel,
                      );
                    }}
                  />
                </HStack>
              )}
            </VStack>
          </Card>
        ))}
      </VStack>
    </VStack>
  );
}

/* ================= Insights ================= */

/** Insights board node composed from the guild fragment fields. */
export function insightsNodeOf(guild: Rec | null | undefined): Rec | null {
  if (!guild || guild.raceSeasonBoard?.__typename !== 'RaceSeasonBoard') return null;
  return guild;
}

export function InsightsSection({ guild }: { guild: Rec }) {
  const seasons: Rec[] = guild.raceSeasonBoard?.seasons ?? [];
  const selfEntries: Rec[] = guild.gearSelfStatus?.__typename === 'GuildGearSelfStatus'
    ? (guild.gearSelfStatus.entries ?? []) : [];
  return (
    <VStack gap={5}>
      <VStack gap={3}>
        <SectionTitle title={guild.homeInsightsRaceTitle} />
        {seasons.length === 0 ? (
          <Text color="secondary">{guild.homeInsightsRaceEmptyText}</Text>
        ) : seasons.map((season) => (
          <VStack key={season.season || 'none'} gap={2}>
            <Heading level={3}>{season.seasonLabel}</Heading>
            <List density="compact" hasDividers edge="outset">
              {(season.entries ?? []).map((e: Rec, i: number) => (
                <ListItem
                  key={`${e.teamName}-${i}`}
                  align="center"
                  startContent={(
                    <Text weight="semibold" hasTabularNumbers>{i + 1}</Text>
                  )}
                  label={(
                    <VStack gap={0}>
                      <Text weight="semibold" maxLines={1}>{e.teamName}</Text>
                      {e.members ? (
                        <Text type="supporting" color="secondary" maxLines={1}>{e.members}</Text>
                      ) : null}
                    </VStack>
                  )}
                  endContent={(
                    <HStack gap={3} vAlign="center">
                      <Text color="secondary" hasTabularNumbers>
                        {guild.homeInsightsRaceRunsLabel} {e.runCount}
                      </Text>
                      <Text color="secondary" hasTabularNumbers>
                        {guild.homeInsightsRaceWinsLabel} {e.winCount}
                      </Text>
                      <Text weight="semibold" hasTabularNumbers>
                        {guild.homeInsightsRaceBestLabel} {e.bestTimeText}
                      </Text>
                    </HStack>
                  )}
                />
              ))}
            </List>
          </VStack>
        ))}
      </VStack>

      {selfEntries.length > 0 ? (
        <VStack gap={3}>
          <SectionTitle title={guild.homeInsightsSelfGearTitle} />
          <List density="compact" hasDividers edge="outset">
            {selfEntries.map((e) => (
              <ListItem
                key={e.standardId}
                align="center"
                label={(
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text weight="semibold">{e.label}</Text>
                    <StatusLine variant={e.met ? 'success' : 'warning'} label={e.statusText} />
                  </HStack>
                )}
                endContent={(
                  <HStack gap={3} vAlign="center">
                    <Text color="secondary" hasTabularNumbers>
                      {guild.homeInsightsGearScoreLabel} {e.myScore ?? '—'}
                    </Text>
                    <Text color="secondary" hasTabularNumbers>
                      {guild.homeInsightsGearMinScoreLabel} {e.minScore}
                    </Text>
                  </HStack>
                )}
              />
            ))}
          </List>
        </VStack>
      ) : null}
    </VStack>
  );
}
