// Guild-admin tabs carried over from production beyond the core
// set: events, school guides, tools (lottery), ops (churn /
// targeted nudge / contribution points), recaps, combat reports and the
// weekly stats board. Variable shapes mirror guild/components/;
// every string is backend copy.
import { rotationDraft, rotationLabels } from '../../../../packages/rotationDraft';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
import { fillRateText, registrationChange } from '../../../../packages/guildStats';
import { StatTiles, Tags } from '../shared';
import { FormDialog, LockedCard, SelectField, runMutation } from '../guild/common';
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

function EventCard({ ctx, ev, onMenu }: { ctx: AdminCtx; ev: Rec; onMenu: () => void }) {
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
            label={text.adminEditLabel}
            variant="secondary"
            size="md"
            onClick={() => setOpen(!open)}
          />
          <Button
            label="⋯"
            aria-label={[ev.title, text.adminExportCsvLabel, text.adminDeleteLabel].join(' · ')}
            aria-haspopup="dialog"
            variant="ghost"
            size="md"
            onClick={onMenu}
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
  const { text } = ctx;
  const [adding, setAdding] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  // Restore only the selected row on Forward, never an armed delete.
  const selected = events.find(ev => ev.id === location.state?.adminEventMenu);
  const close = () => navigate(-1);
  return (
    <VStack gap={5}>
      <HStack vAlign="center" gap={3}>
        <StackItem size="fill"><Heading level={2}>{text.adminEventsTitle}</Heading></StackItem>
        <Button label={adding ? ctx.cancelLabel : text.adminAddLabel} variant={adding ? 'secondary' : 'primary'}
          aria-expanded={adding} onClick={() => setAdding(!adding)} />
      </HStack>
      {adding && (
        <AdminSection title={text.adminAddLabel}>
          <EventForm
            ctx={ctx}
            initial={{}}
            submitLabel={text.adminAddLabel}
            onSubmit={async (input) => {
              const result = await runAdmin(ctx, 'GuildAdminEventsCreateMutation',
                { slug: ctx.slug, input }, 'createAdminEvent');
              if (result.ok) setAdding(false);
            }}
          />
        </AdminSection>
      )}
      {events.length === 0 && !adding ? <EmptyState title={text.adminEventEmptyText} /> : null}
      {events.map(ev => (
        <EventCard key={ev.id} ctx={ctx} ev={ev} onMenu={() => navigate(location, {
          state: { ...location.state, adminEventMenu: ev.id },
        })} />
      ))}
      {selected && (
        <FormDialog isOpen title={selected.title} onClose={close} width={400}>
          <VStack gap={3}>
            <Button label={text.adminExportCsvLabel} variant="secondary" onClick={() => {
              downloadText(`${selected.title || 'event'}_${text.adminSignupCsvSuffix}.csv`,
                selected.signupsCsv ?? '', 'text/csv; charset=utf-8');
              close();
            }} />
            <ConfirmButton label={text.adminDeleteLabel} confirmLabel={ctx.confirmLabel} onConfirm={() => {
              close();
              void runAdmin(ctx, 'GuildAdminEventsDeleteMutation',
                { slug: ctx.slug, eventId: selected.id }, 'deleteAdminEvent');
            }} />
            <Button label={ctx.cancelLabel} variant="ghost" onClick={close} />
          </VStack>
        </FormDialog>
      )}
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

function RotationEditor({ ctx, guide, labels }: { ctx: AdminCtx; guide: Rec; labels: Rec }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [json, setJson] = useState<string>(guide.rotationJson ?? '');
  const fields = open ? rotationDraft(json) : null;
  const names = rotationLabels(labels);
  const text = ctx.text;
  async function save() {
    if (!fields || busy) return;
    setBusy(true);
    try {
      await runAdmin(ctx, 'GuildAdminGuidesUpdateMutation',
        { slug: ctx.slug, input: { school: guide.school, rotationJson: json } },
        'updateSchoolGuide', text.adminSavedText);
    } finally { setBusy(false); }
  }
  return (
    <VStack gap={3}>
      <Button label={labels.sectTabRotationLabel} variant="secondary" aria-expanded={open}
        onClick={() => setOpen(!open)} />
      {open && <>
        {fields ? (
          <Grid columns={{ minWidth: 200, max: 2 }} gap={3}>
            {fields.map((field, i) => (
              <TextArea key={i} label={names[i]} value={field.value} rows={3} isDisabled={busy}
                onChange={value => setJson(field.update(value))} />
            ))}
          </Grid>
        ) : <Text color="accent">{text.adminGuideInvalidText}</Text>}
        <details>
          <summary>{text.adminGuideRotationLabel}</summary>
          <TextArea label={text.adminGuideRotationLabel} value={json} rows={4} isDisabled={busy} onChange={setJson} />
        </details>
        {fields && (
          <VStack gap={2}>
            <Text weight="semibold">{text.adminGuidePreviewLabel} · {guide.school}</Text>
            {fields.map((field, i) => (
              <div key={i} style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
                <Text color="secondary">{names[i]}</Text> {field.value.trim() || '—'}
              </div>
            ))}
            <Button label={text.adminSaveLabel} isLoading={busy} onClick={save} />
          </VStack>
        )}
      </>}
    </VStack>
  );
}

function SchoolBlock({ ctx, guide, labels }: { ctx: AdminCtx; guide: Rec; labels?: Rec }) {
  const text = ctx.text;
  const [newBuild, setNewBuild] = useState('');
  return (
    <AdminSection title={guide.school}>
      {(guide.builds as Rec[]).map((b) => (
        <BuildEditor key={b.build} ctx={ctx} school={guide.school} build={b} />
      ))}
      {labels && <RotationEditor ctx={ctx} guide={guide} labels={labels} />}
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
        <SchoolBlock key={g.school} ctx={ctx} guide={g} labels={data?.sectPage} />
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
              input: { school, build, attr: '', rate: '', bisJson: '' },
            }, 'updateSchoolGuide');
            setBuild('');
          }}
        />
      </AdminSection>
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
            {events.length > 0 ? (
              <SelectField
                label={text.adminLotteryGroupingLabel}
                placeholder={text.adminLotteryGroupingLabel}
                isLabelHidden
                value={sourceEventId}
                options={events.map((ev) => ({ value: ev.id, label: ev.title }))}
                onChange={setSourceEventId}
              />
            ) : (
              <Text color="secondary">{text.adminEventEmptyText}</Text>
            )}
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

export function OpsTab({ ctx }: { ctx: AdminCtx }) {
  const ops: Rec | null = ctx.data.ops ?? null;
  const [eventId, setEventId] = useState('');
  const [segmentKind, setSegmentKind] = useState('all');
  const [segmentValue, setSegmentValue] = useState('');
  const [preview, setPreview] = useState<Rec | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, string>>({});

  if (!ops) return null;
  if (ops.__typename === 'GuildAdminOpsLocked') {
    return <LockedCard title={ops.premiumTitle} body={ops.premiumBody} />;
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
  const weeks = stats.weeks ?? [];
  const change = registrationChange(weeks);
  const allEmpty = weeks.every((w: Rec) => w.carsTotal === 0);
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
        {allEmpty ? <EmptyState title={text.adminStatsEmptyText} /> : (
          <VStack gap={3}>
            <Text weight="semibold">{text.adminStatsCurrentWeekLabel} · {weeks[0].weekLabel}</Text>
            <StatTiles items={[
              { label: text.adminStatsFillRateLabel, value: fillRateText(weeks[0]) },
              { label: text.adminStatsParticipantsLabel, value: String(weeks[0].participantCount) },
              { label: text.adminStatsSeatsLabel, value: `${weeks[0].filledSeats}/${weeks[0].totalSeats}` },
              { label: text.adminStatsCarsLabel, value: String(weeks[0].carsTotal) },
            ]} />
            {change && <Text>{text.adminStatsChangeLabel} · {text.adminStatsParticipantsLabel} {change.people} · {text.adminStatsSeatsLabel} {change.seats}</Text>}
            <Text color="secondary">{text.adminStatsAttendanceHint}</Text>
          </VStack>
        )}
      </AdminSection>
      {!allEmpty && (
        <details>
          <summary style={{ cursor: 'pointer', paddingBlock: 12 }}>{text.adminStatsDetailsLabel}</summary>
          <VStack gap={5}>
            <AdminSection title={text.adminStatsTitle}>
              {weeks.map((w: any, i: number) => (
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
                      value: fillRateText(w),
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
        </details>
      )}
    </VStack>
  );
}
