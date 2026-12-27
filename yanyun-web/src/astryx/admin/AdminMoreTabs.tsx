// Guild-admin tabs carried over from production beyond the core
// set: events, school guides, announcements (admin query with read
// receipts), tools (lottery), ops (churn / targeted nudge / season
// rollover / contribution points), recaps, combat reports and the
// weekly stats board. Variable shapes mirror guild/components/;
// every string is backend copy.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { DateTimeInput } from '@astryxdesign/core/DateTimeInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { executeOperation, useOperationQuery } from '../../lib/graphql';
import { ErrorBanner, LoadingRows, StatTiles, Tags } from '../shared';
import { LockedCard, MultilineText, SelectField, runMutation } from '../guild/common';
import {
  AdminSection, ConfirmButton, SaveButton, downloadText, runAdmin, type AdminCtx, type Rec,
} from './shared';

/* ================= Events ================= */

const TYPE_KEYS = ['ACTIVITY', 'TALENT', 'RACE', 'TOWER', 'EXPLORE'] as const;

function toLocalInput(epochSec: number | null): string {
  if (!epochSec) return '';
  const d = new Date(epochSec * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function fromLocalInput(v: string): number | null {
  if (!v) return null;
  const ms = new Date(v).getTime();
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}

function EventForm({ ctx, initial, submitLabel, onSubmit }: {
  ctx: AdminCtx;
  initial: Rec & { statusEditable?: boolean };
  submitLabel: string;
  onSubmit: (input: Rec) => void;
}) {
  const text = ctx.text;
  const [title, setTitle] = useState(initial.title || '');
  const [type, setType] = useState<string>(initial.type || 'ACTIVITY');
  const [time, setTime] = useState(toLocalInput(initial.startsAtUtc ?? null));
  const [dungeon, setDungeon] = useState(initial.dungeon || '');
  const [maxSlots, setMaxSlots] = useState(initial.maxSlots ? String(initial.maxSlots) : '');
  const [meetInfo, setMeetInfo] = useState(initial.meetInfo || '');
  const [description, setDescription] = useState(initial.description || '');
  const [status, setStatus] = useState(initial.status === 'closed' ? 'closed' : 'open');
  const typeLabels: Record<string, string> = {
    ACTIVITY: text.adminTypeActivityText, TALENT: text.adminTypeTalentText,
    RACE: text.adminTypeRaceText, TOWER: text.adminTypeTowerText,
    EXPLORE: text.adminTypeExploreText,
  };
  return (
    <VStack gap={3}>
      <Grid columns={{ minWidth: 200, max: 2 }} gap={3}>
        <TextInput label={text.adminEventTitleLabel} value={title} width="100%" onChange={setTitle} />
        <SelectField
          label={text.adminEventTypeLabel}
          value={type}
          options={TYPE_KEYS.map((k) => ({ value: k, label: typeLabels[k] }))}
          onChange={setType}
        />
        <DateTimeInput
          label={text.adminEventTimeLabel}
          value={(time || undefined) as never}
          onChange={(v) => setTime(v ?? '')}
        />
        <TextInput
          label={text.adminEventSlotsLabel}
          value={maxSlots}
          width="100%"
          onChange={(v) => setMaxSlots(v.replace(/[^0-9]/g, ''))}
        />
        <TextInput label={text.adminEventDungeonLabel} value={dungeon} width="100%" onChange={setDungeon} />
        <TextInput label={text.adminEventMeetLabel} value={meetInfo} width="100%" onChange={setMeetInfo} />
      </Grid>
      <TextArea
        label={text.adminEventDescLabel}
        value={description}
        rows={3}
        onChange={setDescription}
      />
      {initial.statusEditable ? (
        <SelectField
          label={text.adminEventStatusLabel}
          value={status}
          options={[
            { value: 'open', label: text.adminStatusOpenText },
            { value: 'closed', label: text.adminStatusClosedText },
          ]}
          onChange={setStatus}
        />
      ) : null}
      <SaveButton
        label={submitLabel}
        savedLabel={text.adminSavedText}
        onSave={() => onSubmit({
          title, type, startsAtUtc: fromLocalInput(time), dungeon,
          maxSlots: maxSlots ? parseInt(maxSlots, 10) : undefined,
          meetInfo, description,
          ...(initial.statusEditable ? { status } : {}),
        })}
      />
    </VStack>
  );
}

function EventCard({ ctx, ev }: { ctx: AdminCtx; ev: Rec }) {
  const text = ctx.text;
  const [open, setOpen] = useState(false);
  const [rTeam, setRTeam] = useState('');
  const [rMembers, setRMembers] = useState('');
  const [rTime, setRTime] = useState('');
  const [rProof, setRProof] = useState('');
  const [rNote, setRNote] = useState('');
  const statusText = ev.status === 'open' ? text.adminStatusOpenText
    : ev.status === 'closed' ? text.adminStatusClosedText
      : ev.status === 'completed' ? text.adminStatusCompletedText
        : text.adminStatusDraftText;
  return (
    <AdminSection
      title={ev.title}
      subtitle={[statusText, ev.startsAtText, `${ev.signupCount}/${ev.maxSlots}`]
        .filter(Boolean).join(' · ')}
      action={(
        <HStack gap={2} wrap="wrap">
          <Button
            label={text.adminExportCsvLabel}
            variant="secondary"
            size="md"
            onClick={() => downloadText(
              `${ev.title || 'event'}_${text.adminSignupCsvSuffix}.csv`,
              ev.signupsCsv ?? '',
              'text/csv; charset=utf-8',
            )}
          />
          <Button
            label={text.adminEditLabel}
            variant="secondary"
            size="md"
            onClick={() => setOpen(!open)}
          />
          <ConfirmButton
            label={text.adminDeleteLabel}
            confirmLabel={ctx.confirmLabel}
            onConfirm={() => {
              void runAdmin(ctx, 'GuildAdminEventsDeleteMutation',
                { slug: ctx.slug, eventId: ev.id }, 'deleteAdminEvent');
            }}
          />
        </HStack>
      )}
    >
      {open ? (
        <VStack gap={4}>
          <EventForm
            ctx={ctx}
            initial={{ ...ev, statusEditable: true }}
            submitLabel={text.adminSaveLabel}
            onSubmit={(input) => {
              void runAdmin(ctx, 'GuildAdminEventsUpdateMutation',
                { slug: ctx.slug, eventId: ev.id, input }, 'updateAdminEvent');
            }}
          />
          <Heading level={3}>{text.adminSignupsTitle} ({(ev.signups ?? []).length})</Heading>
          {(ev.signups ?? []).length === 0 ? (
            <Text color="secondary">{text.adminSignupEmptyText}</Text>
          ) : (
            <List density="compact" hasDividers edge="outset">
              {(ev.signups as Rec[]).map((s) => (
                <ListItem
                  key={s.id}
                  align="center"
                  label={(
                    <HStack gap={3} wrap="wrap" vAlign="center">
                      <Text weight="semibold">{s.nickname}</Text>
                      <Text color="secondary">{s.weapon}</Text>
                      <Text color="secondary">{s.role}</Text>
                      {s.teamName ? <Text color="secondary">{s.teamName}</Text> : null}
                    </HStack>
                  )}
                  endContent={(
                    <ConfirmButton
                      label={text.adminRemoveSignupLabel}
                      confirmLabel={ctx.confirmLabel}
                      onConfirm={() => {
                        void runAdmin(ctx, 'GuildAdminEventsRemoveSignupMutation',
                          { slug: ctx.slug, signupId: s.id }, 'removeEventSignup');
                      }}
                    />
                  )}
                />
              ))}
            </List>
          )}
          <Heading level={3}>{text.adminResultsTitle}</Heading>
          {(ev.results as Rec[]).map((r) => (
            <HStack key={r.id} gap={3} wrap="wrap" vAlign="center">
              <Text weight="semibold">{r.teamName}</Text>
              <Text hasTabularNumbers>{r.timeText}</Text>
              <Text color="secondary">{r.members}</Text>
              <StackItem size="fill" />
              <ConfirmButton
                label={text.adminDeleteLabel}
                confirmLabel={ctx.confirmLabel}
                onConfirm={() => {
                  void runAdmin(ctx, 'GuildAdminEventsDeleteResultMutation',
                    { slug: ctx.slug, resultId: r.id }, 'deleteEventResult');
                }}
              />
            </HStack>
          ))}
          <Grid columns={{ minWidth: 160, max: 3 }} gap={3}>
            <TextInput label={text.adminResultTeamLabel} value={rTeam} width="100%" onChange={setRTeam} />
            <TextInput label={text.adminResultMembersLabel} value={rMembers} width="100%" onChange={setRMembers} />
            <TextInput label={text.adminResultTimeLabel} value={rTime} width="100%" onChange={setRTime} />
            <TextInput label={text.adminResultProofLabel} value={rProof} width="100%" onChange={setRProof} />
            <TextInput label={text.adminResultNoteLabel} value={rNote} width="100%" onChange={setRNote} />
          </Grid>
          <SaveButton
            label={text.adminAddLabel}
            savedLabel={text.adminSavedText}
            onSave={() => {
              void runAdmin(ctx, 'GuildAdminEventsAddResultMutation', {
                slug: ctx.slug,
                eventId: ev.id,
                input: {
                  teamName: rTeam, members: rMembers, timeText: rTime,
                  proofUrl: rProof, note: rNote,
                },
              }, 'addEventResult');
              setRTeam(''); setRMembers(''); setRTime(''); setRProof(''); setRNote('');
            }}
          />
        </VStack>
      ) : null}
    </AdminSection>
  );
}

export function EventsTab({ ctx }: { ctx: AdminCtx }) {
  const events: Rec[] = ctx.data.events ?? [];
  return (
    <VStack gap={5}>
      <Heading level={2}>{ctx.text.adminEventsTitle}</Heading>
      {events.length === 0 ? <EmptyState title={ctx.text.adminEventEmptyText} /> : null}
      {events.map((ev) => <EventCard key={ev.id} ctx={ctx} ev={ev} />)}
      <AdminSection title={ctx.text.adminAddLabel}>
        <EventForm
          ctx={ctx}
          initial={{}}
          submitLabel={ctx.text.adminAddLabel}
          onSubmit={(input) => {
            void runAdmin(ctx, 'GuildAdminEventsCreateMutation',
              { slug: ctx.slug, input }, 'createAdminEvent');
          }}
        />
      </AdminSection>
    </VStack>
  );
}

/* ================= School guides ================= */

function BuildEditor({ ctx, school, build }: { ctx: AdminCtx; school: string; build: Rec }) {
  const text = ctx.text;
  const [name, setName] = useState(build.build ?? '');
  const [attr, setAttr] = useState(build.attr || '');
  const [rate, setRate] = useState(build.rate || '');
  const [bisJson, setBisJson] = useState(build.bisJson || '');
  return (
    <VStack gap={3}>
      <Grid columns={{ minWidth: 160, max: 3 }} gap={3}>
        <TextInput label={text.adminGuideBuildLabel} value={name} width="100%" onChange={setName} />
        <TextInput label={text.adminGuideAttrLabel} value={attr} width="100%" onChange={setAttr} />
        <TextInput label={text.adminGuideRateLabel} value={rate} width="100%" onChange={setRate} />
      </Grid>
      <TextArea label={text.adminGuideBisLabel} value={bisJson} rows={4} onChange={setBisJson} />
      <SaveButton
        label={text.adminSaveLabel}
        savedLabel={text.adminSavedText}
        onSave={() => {
          void runAdmin(ctx, 'GuildAdminGuidesUpdateMutation',
            { slug: ctx.slug, input: { school, build: name, attr, rate, bisJson } },
            'updateSchoolGuide');
        }}
      />
    </VStack>
  );
}

function SchoolBlock({ ctx, guide }: { ctx: AdminCtx; guide: Rec }) {
  const text = ctx.text;
  const [rotationJson, setRotationJson] = useState(guide.rotationJson || '');
  const [newBuild, setNewBuild] = useState('');
  return (
    <AdminSection title={guide.school}>
      {(guide.builds as Rec[]).map((b) => (
        <BuildEditor key={b.build} ctx={ctx} school={guide.school} build={b} />
      ))}
      <TextArea
        label={text.adminGuideRotationLabel}
        value={rotationJson}
        rows={4}
        onChange={setRotationJson}
      />
      <SaveButton
        label={text.adminSaveLabel}
        savedLabel={text.adminSavedText}
        onSave={() => {
          void runAdmin(ctx, 'GuildAdminGuidesUpdateMutation',
            { slug: ctx.slug, input: { school: guide.school, rotationJson } },
            'updateSchoolGuide');
        }}
      />
      <HStack gap={2} wrap="wrap" vAlign="end">
        <StackItem size="fill">
          <TextInput
            label={text.adminGuideBuildLabel}
            value={newBuild}
            width="100%"
            onChange={setNewBuild}
          />
        </StackItem>
        <SaveButton
          label={text.adminAddLabel}
          savedLabel={text.adminSavedText}
          onSave={() => {
            void runAdmin(ctx, 'GuildAdminGuidesUpdateMutation', {
              slug: ctx.slug,
              input: { school: guide.school, build: newBuild, attr: '', rate: '', bisJson: '' },
            }, 'updateSchoolGuide');
            setNewBuild('');
          }}
        />
      </HStack>
    </AdminSection>
  );
}

export function GuidesTab({ ctx }: { ctx: AdminCtx }) {
  const text = ctx.text;
  const guides: Rec = ctx.data.schoolGuides ?? { schools: [] };
  const { data } = useOperationQuery<Rec>('GuildAdminGuidesSectOptionsQuery');
  const sectNames: string[] = ((data?.dexPage?.sectOptions ?? []) as Rec[]).map((o) => o.name);
  const [schoolPick, setSchool] = useState('');
  const school = schoolPick || sectNames[0] || '';
  const [build, setBuild] = useState('');
  const known = new Set((guides.schools as Rec[]).map((g) => g.school));
  const ordered = sectNames.filter((s) => !known.has(s))
    .concat(sectNames.filter((s) => known.has(s)));
  return (
    <VStack gap={5}>
      <VStack gap={1}>
        <Heading level={2}>{text.adminGuidesTitle}</Heading>
        <Text color="secondary">{text.adminGuidesHint}</Text>
      </VStack>
      {(guides.schools as Rec[]).map((g) => (
        <SchoolBlock key={g.school} ctx={ctx} guide={g} />
      ))}
      <AdminSection title={text.adminAddLabel}>
        <Grid columns={{ minWidth: 200, max: 2 }} gap={3}>
          <SelectField
            label={text.adminGuideSchoolLabel}
            value={school}
            options={ordered.map((s) => ({ value: s, label: s }))}
            onChange={setSchool}
          />
          <TextInput label={text.adminGuideBuildLabel} value={build} width="100%" onChange={setBuild} />
        </Grid>
        <SaveButton
          label={text.adminAddLabel}
          savedLabel={text.adminSavedText}
          onSave={() => {
            void runAdmin(ctx, 'GuildAdminGuidesUpdateMutation', {
              slug: ctx.slug,
              input: { school, build, attr: '', rate: '', bisJson: '', rotationJson: '' },
            }, 'updateSchoolGuide');
            setBuild('');
          }}
        />
      </AdminSection>
    </VStack>
  );
}

/* ================= Announcements (admin) ================= */

export function AnnouncementsTab({ ctx }: { ctx: AdminCtx }) {
  const { data, error, loading, refetch } = useOperationQuery<Rec>(
    'GuildAnnouncementsAdminQuery', { slug: ctx.slug },
  );
  const page: Rec | null = data?.viewer?.guildAdmin?.announcements ?? null;
  const [kind, setKind] = useState<'STANDARD' | 'URGENT'>('STANDARD');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  if (loading && !data) return <LoadingRows />;
  if (error || !page) return <ErrorBanner title={ctx.unknownError} />;

  const submit = async () => {
    setPosting(true);
    try {
      const res = await runMutation('GuildAnnouncementsPostMutation',
        { slug: ctx.slug, kind, title, body }, 'postGuildAnnouncement');
      if (res.ok) {
        ctx.show('success', page.postedText);
        setTitle('');
        setBody('');
        setKind('STANDARD');
        refetch();
        ctx.refresh();
      } else {
        ctx.show('error', res.error || ctx.unknownError);
      }
    } finally {
      setPosting(false);
    }
  };

  const generate = async (item: Rec) => {
    setGeneratingId(item.id);
    try {
      const res = await runMutation('GuildAnnouncementsGenerateTranslationsMutation',
        { slug: ctx.slug, id: item.id }, 'generateGuildAnnouncementTranslations');
      if (res.ok) {
        const list: Rec[] = res.payload?.announcement?.translations ?? [];
        const allDone = list.length > 0 && list.every((t) => t.status === 'DONE');
        ctx.show('success', allDone ? page.translationsGeneratedText : page.translationsPartialText);
        refetch();
      } else {
        ctx.show('error', res.error || ctx.unknownError);
      }
    } finally {
      setGeneratingId(null);
    }
  };

  const items: Rec[] = page.announcements ?? [];
  return (
    <VStack gap={5}>
      <Heading level={2}>{page.title}</Heading>
      {page.canPost ? (
        <AdminSection title={page.composeTitle}>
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
            width="100%"
            onChange={(v) => setTitle(v.slice(0, 200))}
          />
          <TextArea
            label={page.bodyLabel}
            placeholder={page.bodyPlaceholder}
            value={body}
            rows={4}
            onChange={(v) => setBody(v.slice(0, 4000))}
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
        </AdminSection>
      ) : null}
      {items.length === 0 ? <EmptyState title={page.emptyText} /> : items.map((item) => {
        const receipts: Rec[] = item.receipts ?? [];
        const readNames = receipts.filter((r) => r.read).map((r) => r.displayName);
        const unreadNames = receipts.filter((r) => !r.read).map((r) => r.displayName);
        return (
          <AdminSection
            key={item.id}
            title={item.displayTitle ?? item.title}
            subtitle={[item.authorText, item.createdAtText, item.readCountText]
              .filter(Boolean).join(' · ')}
            action={(
              <HStack gap={2} wrap="wrap">
                {page.canGenerateTranslations ? (
                  <Button
                    label={generatingId === item.id
                      ? page.generatingTranslationsLabel
                      : page.generateTranslationsLabel}
                    variant="secondary"
                    size="md"
                    isDisabled={generatingId === item.id}
                    isLoading={generatingId === item.id}
                    onClick={() => { void generate(item); }}
                  />
                ) : null}
                <ConfirmButton
                  label={item.deleteLabel ?? page.deleteLabel}
                  confirmLabel={ctx.confirmLabel}
                  onConfirm={() => {
                    void runMutation('GuildAnnouncementsDeleteMutation',
                      { slug: ctx.slug, id: item.id }, 'deleteGuildAnnouncement')
                      .then((res) => {
                        if (res.ok) { refetch(); ctx.refresh(); }
                        else ctx.show('error', res.error || ctx.unknownError);
                      });
                  }}
                />
              </HStack>
            )}
          >
            <HStack gap={2} wrap="wrap">
              <Tags items={[
                item.urgent ? item.urgentLabel : '',
                item.kindLabel,
                item.isTranslated ? item.contentSourceLabel : '',
                item.translationStatusText,
              ].filter(Boolean)} />
            </HStack>
            <MultilineText text={item.displayBody ?? item.body ?? ''} />
            {(item.translations ?? []).length > 0 ? (
              <Tags items={(item.translations as Rec[]).map(
                (t) => `${t.localeLabel} · ${t.statusLabel}`,
              )} />
            ) : null}
            {receipts.length > 0 ? (
              <VStack gap={1}>
                <Text weight="semibold">{page.receiptsTitle}</Text>
                <Text color="secondary">{page.readListLabel}: {readNames.join(', ')}</Text>
                <Text color="secondary">{page.unreadListLabel}: {unreadNames.join(', ')}</Text>
              </VStack>
            ) : null}
          </AdminSection>
        );
      })}
    </VStack>
  );
}

/* ================= Tools (lottery) ================= */

function EntryList({ entries }: { entries: Rec[] }) {
  if (!entries.length) return null;
  return (
    <Tags items={entries.map((e) => `${e.displayName} ×${e.weight}`)} />
  );
}

export function ToolsTab({ ctx }: { ctx: AdminCtx }) {
  const text = ctx.text;
  const lotteries: Rec[] = ctx.data.lotteries ?? [];
  const lotteryRoster: Rec[] = ctx.data.lotteryRoster ?? [];
  const events: Rec[] = ctx.data.events ?? [];
  const [title, setTitle] = useState('');
  const [prize, setPrize] = useState('');
  const [source, setSource] = useState<'GROUPING' | 'MEMBERS'>('GROUPING');
  const [sourceEventId, setSourceEventId] = useState('');
  const [uniformWeight, setUniformWeight] = useState('1');
  const [winnerCount, setWinnerCount] = useState('1');
  const [picked, setPicked] = useState<Record<string, string>>({});

  const toggleMember = (discordId: string) => {
    setPicked((prev) => {
      const next = { ...prev };
      if (discordId in next) delete next[discordId];
      else next[discordId] = '1';
      return next;
    });
  };

  const submitCreate = () => {
    const wc = parseInt(winnerCount, 10) || 0;
    const input = source === 'GROUPING'
      ? {
        title, prize: prize || undefined, source,
        sourceEventId: sourceEventId || undefined,
        uniformWeight: parseInt(uniformWeight, 10) || 1,
        winnerCount: wc,
      }
      : {
        title, prize: prize || undefined, source, winnerCount: wc,
        entries: Object.entries(picked).map(([discordId, w]) => ({
          discordId, weight: parseInt(w, 10) || 1,
        })),
      };
    void runAdmin(ctx, 'GuildAdminToolsCreateLotteryMutation',
      { slug: ctx.slug, input }, 'createLottery');
  };

  return (
    <VStack gap={5}>
      <AdminSection title={text.adminLotteryTitle} subtitle={text.adminLotteryHint}>
        <TextInput
          label={text.adminLotteryNameLabel}
          value={title}
          width="100%"
          onChange={setTitle}
        />
        <TextInput
          label={text.adminLotteryPrizeLabel}
          value={prize}
          width="100%"
          onChange={setPrize}
        />
        <SegmentedControl
          label={text.adminLotterySourceLabel}
          value={source}
          onChange={(v) => setSource(v as 'GROUPING' | 'MEMBERS')}
          size="md"
          layout="hug"
        >
          <SegmentedControlItem value="GROUPING" label={text.adminLotterySourceGroupingText} />
          <SegmentedControlItem value="MEMBERS" label={text.adminLotterySourceMembersText} />
        </SegmentedControl>
        {source === 'GROUPING' ? (
          <>
            <SelectField
              label={text.adminLotteryGroupingLabel}
              value={sourceEventId}
              options={events.map((ev) => ({ value: ev.id, label: ev.title }))}
              onChange={setSourceEventId}
            />
            <TextInput
              label={text.adminLotteryUniformWeightLabel}
              value={uniformWeight}
              width={160}
              onChange={(v) => setUniformWeight(v.replace(/[^0-9]/g, ''))}
            />
          </>
        ) : (
          <VStack gap={2}>
            <Text color="secondary">{text.adminLotteryEntriesLabel}</Text>
            {lotteryRoster.map((m) => (
              <HStack key={m.discordId} gap={3} wrap="wrap" vAlign="end">
                <StackItem size="fill">
                  <CheckboxInput
                    label={m.displayName}
                    value={m.discordId in picked}
                    onChange={() => toggleMember(m.discordId)}
                  />
                </StackItem>
                {m.discordId in picked ? (
                  <TextInput
                    label={text.adminLotteryWeightLabel}
                    value={picked[m.discordId]}
                    width={110}
                    onChange={(v) => setPicked((prev) => ({
                      ...prev, [m.discordId]: v.replace(/[^0-9]/g, ''),
                    }))}
                  />
                ) : null}
              </HStack>
            ))}
          </VStack>
        )}
        <TextInput
          label={text.adminLotteryWinnerCountLabel}
          value={winnerCount}
          width={160}
          onChange={(v) => setWinnerCount(v.replace(/[^0-9]/g, ''))}
        />
        <HStack gap={0} hAlign="start">
          <Button
            label={text.adminLotteryCreateLabel}
            variant="primary"
            size="md"
            onClick={submitCreate}
          />
        </HStack>
      </AdminSection>

      {lotteries.length === 0 ? <EmptyState title={text.adminLotteryEmptyText} /> : null}
      {lotteries.map((lot) => (
        <AdminSection
          key={lot.id}
          title={lot.title}
          subtitle={[
            lot.status === 'DRAWN' ? text.adminLotteryStatusDrawnText : text.adminLotteryStatusOpenText,
            lot.entryCountText, lot.createdAtText, lot.drawnAtText,
          ].filter(Boolean).join(' · ')}
        >
          {lot.prize ? <Text>{text.adminLotteryPrizeLabel}: {lot.prize}</Text> : null}
          {lot.sourceEventTitle ? (
            <Text color="secondary">
              {text.adminLotterySourceGroupingText}: {lot.sourceEventTitle}
            </Text>
          ) : null}
          <Text color="secondary">{text.adminLotteryEntriesLabel}</Text>
          <EntryList entries={lot.entries ?? []} />
          {lot.status === 'DRAWN' ? (
            <>
              <Text color="secondary">{text.adminLotteryWinnersLabel}</Text>
              <EntryList entries={lot.winners ?? []} />
            </>
          ) : (
            <HStack gap={0} hAlign="start">
              <ConfirmButton
                label={text.adminLotteryDrawLabel}
                confirmLabel={ctx.confirmLabel}
                onConfirm={() => {
                  void runAdmin(ctx, 'GuildAdminToolsDrawLotteryMutation',
                    { slug: ctx.slug, id: lot.id }, 'drawLottery');
                }}
              />
            </HStack>
          )}
        </AdminSection>
      ))}
    </VStack>
  );
}

/* ================= Ops ================= */

function RolloverSection({ ctx, title, hint, executeLabel, rollover }: {
  ctx: AdminCtx;
  title: string;
  hint: string;
  executeLabel: string;
  rollover?: Rec | null;
}) {
  const [busy, setBusy] = useState(false);
  const execute = async () => {
    setBusy(true);
    try {
      const res = await runMutation('GuildAdminOpsRolloverMutation',
        { slug: ctx.slug }, 'executeSeasonRollover');
      if (res.ok) ctx.refresh();
      else ctx.show('error', res.error || ctx.unknownError);
    } finally {
      setBusy(false);
    }
  };
  return (
    <AdminSection title={title} subtitle={hint}>
      {rollover ? (
        <VStack gap={1}>
          <Text>{rollover.seasonText}</Text>
          <Text weight="semibold">{rollover.previewText}</Text>
          {(rollover.pendingNames ?? []).length > 0 ? (
            <Text color="secondary">{(rollover.pendingNames as string[]).join(', ')}</Text>
          ) : null}
          <Text color="secondary">{rollover.gearNoteText}</Text>
          <Text color="secondary">{rollover.thresholdNoteText}</Text>
          {rollover.lastText ? <Text color="secondary">{rollover.lastText}</Text> : null}
        </VStack>
      ) : null}
      <HStack gap={0} hAlign="start">
        <ConfirmButton
          label={executeLabel}
          confirmLabel={ctx.confirmLabel}
          isDisabled={busy}
          onConfirm={() => { void execute(); }}
        />
      </HStack>
    </AdminSection>
  );
}

export function OpsTab({ ctx }: { ctx: AdminCtx }) {
  const ops: Rec | null = ctx.data.ops ?? null;
  const seasonRollover: Rec | null = ctx.data.seasonRollover ?? null;
  const [eventId, setEventId] = useState('');
  const [segmentKind, setSegmentKind] = useState('all');
  const [segmentValue, setSegmentValue] = useState('');
  const [preview, setPreview] = useState<Rec | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, string>>({});

  const freeRollover = seasonRollover ? (
    <RolloverSection
      ctx={ctx}
      title={seasonRollover.title}
      hint={seasonRollover.hint}
      executeLabel={seasonRollover.executeLabel}
      rollover={seasonRollover.rollover}
    />
  ) : null;

  if (!ops) return freeRollover;
  if (ops.__typename === 'GuildAdminOpsLocked') {
    return (
      <VStack gap={5}>
        <LockedCard title={ops.premiumTitle} body={ops.premiumBody} />
        {freeRollover}
      </VStack>
    );
  }

  const events: Rec[] = ops.nudgeEvents ?? [];
  const selectedEvent = eventId || (events[0] ? events[0].id : '');
  const needsValue = segmentKind === 'school' || segmentKind === 'role';

  const doPreview = async () => {
    if (!selectedEvent || previewBusy) return;
    setPreviewBusy(true);
    try {
      const res = await executeOperation<Rec>('GuildAdminOpsPreviewQuery', {
        slug: ctx.slug,
        eventId: Number(selectedEvent),
        segmentKind,
        segmentValue: needsValue ? segmentValue : '',
      });
      const p = res?.targetedNudgePreview;
      setPreview(p && p.__typename === 'TargetedNudgePreview' ? p : null);
    } catch {
      ctx.show('error', ctx.unknownError);
    } finally {
      setPreviewBusy(false);
    }
  };

  const doSend = async () => {
    const res = await runMutation('GuildAdminOpsSendMutation', {
      slug: ctx.slug,
      eventId: Number(selectedEvent),
      segmentKind,
      segmentValue: needsValue ? segmentValue : '',
    }, 'sendTargetedNudge');
    if (res.ok) {
      setPreview(null);
      ctx.refresh();
    } else {
      ctx.show('error', res.error || ctx.unknownError);
    }
  };

  return (
    <VStack gap={5}>
      <Text color="secondary">{ops.hint}</Text>
      <AdminSection title={ops.churnTitle} subtitle={ops.churnHint}>
        {(ops.churnRisks ?? []).length === 0 ? (
          <EmptyState title={ops.churnEmptyText} />
        ) : (
          <List density="compact" hasDividers edge="outset">
            {(ops.churnRisks as Rec[]).map((r) => (
              <ListItem
                key={r.discordId}
                align="center"
                label={(
                  <HStack gap={3} wrap="wrap" vAlign="center">
                    <Text weight="semibold">{r.displayName}</Text>
                    <Text>{r.evidenceText}</Text>
                  </HStack>
                )}
                endContent={<Text type="supporting" color="secondary">{r.lastText}</Text>}
              />
            ))}
          </List>
        )}
      </AdminSection>

      <AdminSection title={ops.nudgeTitle} subtitle={ops.nudgeHint}>
        {ops.nudgeDailyRemainingText ? (
          <Text color="secondary">{ops.nudgeDailyRemainingText}</Text>
        ) : null}
        <SelectField
          label={ops.nudgeEventLabel}
          value={selectedEvent}
          options={events.map((ev) => ({
            value: ev.id,
            label: `${ev.title} · ${ev.startsAtText} · ${ev.signupCount}/${ev.maxSlots}`,
          }))}
          onChange={(v) => { setEventId(v); setPreview(null); }}
        />
        <SelectField
          label={ops.nudgeSegmentLabel}
          value={segmentKind}
          options={[
            { value: 'all', label: ops.segmentAllText },
            { value: 'school', label: ops.segmentSchoolText },
            { value: 'role', label: ops.segmentRoleText },
            { value: 'lapsed', label: ops.segmentLapsedText },
          ]}
          onChange={(v) => { setSegmentKind(v); setPreview(null); }}
        />
        {needsValue ? (
          <TextInput
            label={ops.nudgeSegmentValueLabel}
            value={segmentValue}
            width="100%"
            onChange={(v) => { setSegmentValue(v); setPreview(null); }}
          />
        ) : null}
        <HStack gap={2} wrap="wrap">
          <Button
            label={ops.nudgePreviewLabel}
            variant="secondary"
            size="md"
            isDisabled={!selectedEvent || previewBusy}
            isLoading={previewBusy}
            onClick={() => { void doPreview(); }}
          />
          {preview && preview.candidateCount > 0 ? (
            <ConfirmButton
              label={ops.nudgeSendLabel}
              confirmLabel={ctx.confirmLabel}
              onConfirm={() => { void doSend(); }}
            />
          ) : null}
        </HStack>
        {preview ? (
          <VStack gap={2}>
            <Text weight="semibold">
              {preview.candidateCount > 0 ? preview.countText : preview.emptyText}
            </Text>
            {(preview.candidates as Rec[]).map((c) => (
              <HStack key={c.discordId} gap={3} wrap="wrap" vAlign="center">
                <Text weight="semibold">{c.displayName}</Text>
                {c.knownWeapon ? <Text color="secondary">{c.knownWeapon}</Text> : null}
                {c.knownRole ? <Text color="secondary">{c.knownRole}</Text> : null}
                <Text color="secondary">{c.lastText}</Text>
              </HStack>
            ))}
          </VStack>
        ) : null}
      </AdminSection>

      <RolloverSection
        ctx={ctx}
        title={ops.rolloverTitle}
        hint={ops.rolloverHint}
        executeLabel={ops.rolloverExecuteLabel}
        rollover={ops.rollover}
      />

      <AdminSection title={ops.pointsTitle} subtitle={ops.pointsHint}>
        {(ops.contributionRules as Rec[]).map((rule) => {
          const enabledDraft = ruleDrafts[`${rule.actionKey}:enabled`];
          const enabled = enabledDraft !== undefined ? enabledDraft === '1' : !!rule.enabled;
          return (
            <HStack key={rule.actionKey} gap={3} wrap="wrap" vAlign="end">
              <StackItem size="fill">
                <Text weight="semibold">{rule.actionLabel}</Text>
              </StackItem>
              <TextInput
                label={rule.actionLabel}
                isLabelHidden
                value={ruleDrafts[rule.actionKey] ?? String(rule.points)}
                width={110}
                onChange={(v) => setRuleDrafts((prev) => ({
                  ...prev, [rule.actionKey]: v.replace(/[^0-9]/g, ''),
                }))}
              />
              <CheckboxInput
                label={rule.actionLabel}
                value={enabled}
                onChange={(checked) => setRuleDrafts((prev) => ({
                  ...prev, [`${rule.actionKey}:enabled`]: checked ? '1' : '0',
                }))}
              />
              <Button
                label={ops.pointsSaveLabel}
                variant="secondary"
                size="md"
                onClick={() => {
                  void runAdmin(ctx, 'GuildAdminOpsRuleMutation', {
                    slug: ctx.slug,
                    actionKey: rule.actionKey,
                    points: Number(ruleDrafts[rule.actionKey] ?? rule.points) || 0,
                    enabled,
                  }, 'updateContributionRule');
                }}
              />
            </HStack>
          );
        })}
        {(ops.contributionBoard ?? []).length === 0 ? (
          <EmptyState title={ops.pointsBoardEmptyText} />
        ) : (
          <List density="compact" hasDividers edge="outset">
            {(ops.contributionBoard as Rec[]).map((row, i) => (
              <ListItem
                key={row.discordId}
                align="center"
                label={(
                  <HStack gap={3} vAlign="center">
                    <Text color="secondary" hasTabularNumbers>{i + 1}</Text>
                    <Text weight="semibold">{row.displayName}</Text>
                  </HStack>
                )}
                endContent={(
                  <HStack gap={3} vAlign="center">
                    <Text hasTabularNumbers>{ops.pointsTotalLabel} {row.totalPoints}</Text>
                    <Text color="secondary" hasTabularNumbers>
                      {ops.pointsEntriesLabel} {row.entryCount}
                    </Text>
                  </HStack>
                )}
              />
            ))}
          </List>
        )}
      </AdminSection>
    </VStack>
  );
}

/* ================= Recaps / combat / stats ================= */

export function RecapsTab({ ctx }: { ctx: AdminCtx }) {
  const recaps: Rec | null = ctx.data.recaps ?? null;
  if (!recaps) return null;
  if (recaps.__typename !== 'GuildAdminRecapList') {
    return <LockedCard title={recaps.title} body={recaps.body} />;
  }
  const items: Rec[] = recaps.items ?? [];
  return (
    <AdminSection title={recaps.title}>
      {items.length === 0 ? <EmptyState title={recaps.emptyText} /> : (
        <List density="compact" hasDividers edge="outset">
          {items.map((r) => (
            <ListItem
              key={r.id}
              align="center"
              label={(
                <HStack gap={3} wrap="wrap" vAlign="center">
                  <Text weight="semibold">{r.groupingTitle}</Text>
                  <Text color="secondary">{r.statusText}</Text>
                  <Text color="secondary">{r.paragraphCountText}</Text>
                  {r.provider ? <Text color="secondary">{r.provider}</Text> : null}
                </HStack>
              )}
              endContent={r.generatedAtText
                ? <Text type="supporting" color="secondary">{r.generatedAtText}</Text>
                : undefined}
            />
          ))}
        </List>
      )}
    </AdminSection>
  );
}

export function CombatTab({ ctx }: { ctx: AdminCtx }) {
  const reports: Rec | null = ctx.data.combatReports ?? null;
  if (!reports) return null;
  if (reports.__typename !== 'GuildAdminCombatReportList') {
    return <LockedCard title={reports.title} body={reports.body} />;
  }
  const items: Rec[] = reports.items ?? [];
  return (
    <AdminSection title={reports.title}>
      {items.length === 0 ? <EmptyState title={reports.emptyText} /> : (
        <List density="compact" hasDividers edge="outset">
          {items.map((r) => (
            <ListItem
              key={r.id}
              align="center"
              label={(
                <HStack gap={3} wrap="wrap" vAlign="center">
                  <Text weight="semibold">{r.groupingTitle}</Text>
                  <Text>{r.bossName}</Text>
                  <Text color="secondary">{r.statusText}</Text>
                  <Text color="secondary">{r.resultText}</Text>
                  <Text color="secondary">{r.teamDpsText}</Text>
                </HStack>
              )}
              endContent={<Text type="supporting" color="secondary">{r.importedAtText}</Text>}
            />
          ))}
        </List>
      )}
    </AdminSection>
  );
}

const trimNum = (n: number) => String(Math.round(n * 100) / 100);

export function StatsSection({ ctx }: { ctx: AdminCtx }) {
  const text = ctx.text;
  const stats: Rec | null = ctx.data.stats ?? null;
  if (!stats || stats.__typename !== 'GuildAdminStats') return null;
  const weeks: Rec[] = stats.weeks ?? [];
  const allEmpty = weeks.every((w) => w.carsTotal === 0);
  const typeLine = (w: Rec) => ([
    [text.adminTypeActivityText, w.carsActivity],
    [text.adminTypeTalentText, w.carsTalent],
    [text.adminTypeRaceText, w.carsRace],
    [text.adminTypeTowerText, w.carsTower],
    [text.adminTypeExploreText, w.carsExplore],
  ] as Array<[string, number]>)
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `${label} ${n}`)
    .join(' · ');

  const board = (title: string, unitLabel: string, rows: Rec[], countKey: string) => (
    <AdminSection title={title} action={<Text color="secondary">{unitLabel}</Text>}>
      {rows.length === 0 ? <EmptyState title={text.adminStatsBoardEmptyText} /> : (
        <List density="compact" hasDividers edge="outset">
          {rows.map((row, i) => (
            <ListItem
              key={row.discordId}
              align="center"
              label={(
                <HStack gap={3} vAlign="center">
                  <Text color="secondary" hasTabularNumbers>{i + 1}</Text>
                  <Text weight="semibold">{row.displayName}</Text>
                </HStack>
              )}
              endContent={(
                <HStack gap={3} vAlign="center">
                  <ProgressBar
                    label={row.displayName}
                    isLabelHidden
                    value={row[countKey]}
                    max={Math.max(1, rows[0]?.[countKey] ?? 1)}
                  />
                  <Text weight="semibold" hasTabularNumbers>{row[countKey]}</Text>
                </HStack>
              )}
            />
          ))}
        </List>
      )}
    </AdminSection>
  );

  return (
    <VStack gap={5}>
      <AdminSection title={text.adminStatsTitle}>
        {allEmpty ? <EmptyState title={text.adminStatsEmptyText} /> : weeks.map((w, i) => (
          <VStack key={`${w.weekLabel}-${i}`} gap={3}>
            <HStack gap={2} vAlign="center">
              <Text weight="semibold">{w.weekLabel}</Text>
              {w.isCurrent ? <Tags items={[text.adminStatsCurrentWeekLabel]} /> : null}
            </HStack>
            <StatTiles items={[
              { label: text.adminStatsCarsLabel, value: String(w.carsTotal) },
              { label: text.adminStatsCompletedLabel, value: String(w.completedCount) },
              { label: text.adminStatsSeatsLabel, value: `${w.filledSeats}/${w.totalSeats}` },
              {
                label: text.adminStatsFillRateLabel,
                value: `${Math.round((w.fillRate ?? 0) * 100)}%`,
              },
              { label: text.adminStatsParticipantsLabel, value: String(w.participantCount) },
              { label: text.adminStatsPerCapitaLabel, value: trimNum(w.perCapita ?? 0) },
            ]} />
            {typeLine(w) ? <Text color="secondary">{typeLine(w)}</Text> : null}
          </VStack>
        ))}
      </AdminSection>
      {board(
        text.adminStatsMembersTitle, text.adminStatsSeatCountLabel,
        stats.memberLeaders ?? [], 'seatCount',
      )}
      {board(
        text.adminStatsLeadersTitle, text.adminStatsCarCountLabel,
        stats.leaderLeaders ?? [], 'carCount',
      )}
    </VStack>
  );
}
