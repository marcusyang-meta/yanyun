// Guild-admin tabs: roster (officer member notes / goals / data
// export), governance (officer grants + board), audit (paginated
// GuildAdminGovernanceAuditMoreQuery), recruit, season (checklist +
// roster OCR import) and insights. Behavior and variable shapes
// mirror the production components under guild/components/; every
// string is backend copy from the GuildAdmin payload.
import { Fragment, useRef, useState, type CSSProperties } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { List, ListItem } from '@astryxdesign/core/List';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { executeOperation } from '../../lib/graphql';
import { fill } from '../../lib/format';
import { runRosterOcr } from '../gear/legacy/RosterOcr';
import { LockedCard, MultilineText, SelectField, runMutation } from '../guild/common';
import { Tags } from '../shared';
import {
  AdminSection, ConfirmButton, downloadText, runAdmin, type AdminCtx, type Rec,
} from './shared';

/* ================= Roster / officer ================= */

export function RosterTab({ ctx }: { ctx: AdminCtx }) {
  const officer: Rec = ctx.data.officer ?? {};
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [exportBusy, setExportBusy] = useState(false);
  const members: Rec[] = officer.members ?? [];
  const membersWithGoals = members.filter((m) => (m.goals ?? []).length > 0);

  const doExport = async () => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      const res = await runMutation(
        'GuildAdminOfficerExportMutation', { slug: ctx.slug }, 'exportGuildDataPackage',
      );
      if (res.ok && res.payload?.json) {
        downloadText(res.payload.filename || 'guild-export.json', res.payload.json, 'application/json');
      } else {
        ctx.show('error', res.error || ctx.unknownError);
      }
    } finally {
      setExportBusy(false);
    }
  };

  return (
    <VStack gap={5}>
      <AdminSection title={officer.exportTitle} subtitle={officer.exportHint}>
        <HStack gap={0} hAlign="start">
          <Button
            label={officer.exportLabel}
            variant="primary"
            size="md"
            isDisabled={exportBusy}
            isLoading={exportBusy}
            onClick={() => { void doExport(); }}
          />
        </HStack>
      </AdminSection>

      <AdminSection title={officer.notesTitle} subtitle={officer.notesHint}>
        {members.length === 0 ? <EmptyState title={officer.notesEmptyText} /> : null}
        {members.map((m) => (
          <VStack key={m.discordId} gap={2}>
            <Text weight="semibold">{m.displayName}</Text>
            {(m.notes ?? []).length === 0 ? (
              <Text color="secondary">{officer.memberNoNotesText}</Text>
            ) : (m.notes as Rec[]).map((n) => (
              editingId === n.id ? (
                <HStack key={n.id} gap={2} wrap="wrap" vAlign="end">
                  <StackItem size="fill">
                    <TextInput
                      label={officer.noteEditLabel}
                      isLabelHidden
                      value={editBody}
                      width="100%"
                      onChange={setEditBody}
                    />
                  </StackItem>
                  <Button
                    label={officer.noteSaveLabel}
                    variant="primary"
                    size="md"
                    onClick={() => {
                      void runAdmin(ctx, 'GuildAdminOfficerUpdateNoteMutation',
                        { slug: ctx.slug, noteId: n.id, body: editBody }, 'updateGuildMemberNote');
                      setEditingId(null);
                    }}
                  />
                  <Button
                    label={ctx.cancelLabel}
                    variant="ghost"
                    size="md"
                    onClick={() => setEditingId(null)}
                  />
                </HStack>
              ) : (
                <HStack key={n.id} gap={2} wrap="wrap" vAlign="center">
                  <StackItem size="fill">
                    <Text>{n.body}</Text>
                  </StackItem>
                  {n.authorText ? <Text color="secondary">{n.authorText}</Text> : null}
                  <Text color="secondary">{n.createdAtText}</Text>
                  <Button
                    label={officer.noteEditLabel}
                    variant="ghost"
                    size="md"
                    onClick={() => { setEditingId(n.id); setEditBody(n.body); }}
                  />
                  <ConfirmButton
                    label={officer.noteDeleteLabel}
                    confirmLabel={ctx.confirmLabel}
                    onConfirm={() => {
                      void runAdmin(ctx, 'GuildAdminOfficerDeleteNoteMutation',
                        { slug: ctx.slug, noteId: n.id }, 'deleteGuildMemberNote');
                    }}
                  />
                </HStack>
              )
            ))}
            <HStack gap={2} wrap="wrap" vAlign="end">
              <StackItem size="fill">
                <TextInput
                  label={officer.noteAddLabel}
                  isLabelHidden
                  placeholder={officer.notePlaceholder}
                  value={drafts[m.discordId] ?? ''}
                  width="100%"
                  onChange={(v) => setDrafts((prev) => ({ ...prev, [m.discordId]: v }))}
                />
              </StackItem>
              <Button
                label={officer.noteAddLabel}
                variant="secondary"
                size="md"
                isDisabled={!(drafts[m.discordId] ?? '').trim()}
                onClick={() => {
                  void runAdmin(ctx, 'GuildAdminOfficerAddNoteMutation',
                    { slug: ctx.slug, memberDiscordId: m.discordId, body: drafts[m.discordId] ?? '' },
                    'addGuildMemberNote');
                  setDrafts((prev) => ({ ...prev, [m.discordId]: '' }));
                }}
              />
            </HStack>
          </VStack>
        ))}
      </AdminSection>

      <AdminSection title={officer.goalsTitle} subtitle={officer.goalsHint}>
        {!officer.hasGoals ? <EmptyState title={officer.goalsEmptyText} /> : null}
        {membersWithGoals.map((m) => (
          <VStack key={m.discordId} gap={1}>
            <Text weight="semibold">{m.displayName}</Text>
            {(m.goals as Rec[]).map((g) => (
              <HStack key={g.id} gap={2} wrap="wrap" vAlign="center">
                <Text>{g.title}</Text>
                <Tags items={[g.statusLabel].filter(Boolean)} />
                {g.dungeonName ? (
                  <Text color="secondary">
                    {g.dungeonName}{g.seasonName ? ` · ${g.seasonName}` : ''}
                  </Text>
                ) : null}
                {g.note ? <Text color="secondary">{g.note}</Text> : null}
                <Text color="secondary">{g.updatedAtText}</Text>
              </HStack>
            ))}
          </VStack>
        ))}
      </AdminSection>
    </VStack>
  );
}

/* ================= Governance + audit ================= */

function governancePage(ctx: AdminCtx): Rec | null {
  const gov: Rec | null = ctx.data.governance ?? null;
  if (!gov || gov.__typename !== 'GuildGovernancePage') return null;
  return gov;
}

export function GovernanceTab({ ctx }: { ctx: AdminCtx }) {
  const gov: Rec | null = ctx.data.governance ?? null;
  const page = governancePage(ctx);
  const [memberId, setMemberId] = useState('');
  const [caps, setCaps] = useState<string[]>([]);
  const [boardBody, setBoardBody] = useState('');

  if (!gov) return null;
  if (!page) return <LockedCard title={gov.lockedTitle} body={gov.lockedBody} />;

  const pickMember = (id: string) => {
    setMemberId(id);
    const existing = (page.officers as Rec[]).find((o) => o.discordId === id);
    setCaps(existing ? [...existing.capabilities] : []);
  };
  const toggleCap = (key: string) => {
    setCaps((prev) => (prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]));
  };

  return (
    <VStack gap={5}>
      <Text color="secondary">{page.hint}</Text>
      {page.canManageGrants ? (
        <AdminSection title={page.officersTitle} subtitle={page.officersHint}>
          {(page.officers as Rec[]).length === 0 ? (
            <EmptyState title={page.officersEmptyText} />
          ) : (
            <List density="balanced" hasDividers edge="outset">
              {(page.officers as Rec[]).map((o) => (
                <ListItem
                  key={o.discordId}
                  align="center"
                  label={(
                    <VStack gap={1}>
                      <Text weight="semibold">{o.displayName}</Text>
                      <Tags items={(o.capabilities as string[]).map(
                        (key, i) => o.capabilityLabels?.[i] || key,
                      )} />
                      <Text type="supporting" color="secondary">
                        {o.grantedByText || o.grantedByName} · {o.grantedAtText}
                      </Text>
                    </VStack>
                  )}
                  endContent={(
                    <ConfirmButton
                      label={page.revokeButtonLabel}
                      confirmLabel={ctx.confirmLabel}
                      onConfirm={() => {
                        void runAdmin(ctx, 'GuildAdminGovernanceRevokeGrantMutation',
                          { slug: ctx.slug, memberDiscordId: o.discordId }, 'revokeOfficerGrant');
                      }}
                    />
                  )}
                />
              ))}
            </List>
          )}
          <SelectField
            label={page.grantMemberLabel}
            value={memberId}
            options={(page.roster as Rec[]).map((m) => ({
              value: m.discordId, label: m.displayName,
            }))}
            onChange={pickMember}
          />
          <VStack gap={2}>
            <Text color="secondary">{page.grantCapabilitiesLabel}</Text>
            <HStack gap={3} wrap="wrap">
              {(page.capabilityOptions as Rec[]).map((opt) => (
                <CheckboxInput
                  key={opt.key}
                  label={opt.label}
                  value={caps.includes(opt.key)}
                  onChange={() => toggleCap(opt.key)}
                />
              ))}
            </HStack>
          </VStack>
          <HStack gap={0} hAlign="start">
            <Button
              label={page.grantButtonLabel}
              variant="primary"
              size="md"
              isDisabled={!memberId}
              onClick={() => {
                void runAdmin(ctx, 'GuildAdminGovernanceSetGrantMutation',
                  { slug: ctx.slug, memberDiscordId: memberId, capabilities: caps },
                  'setOfficerGrant');
              }}
            />
          </HStack>
        </AdminSection>
      ) : null}

      <AdminSection title={page.boardTitle} subtitle={page.boardHint}>
        <TextArea
          label={page.boardTitle}
          isLabelHidden
          placeholder={page.boardPlaceholder}
          value={boardBody}
          rows={3}
          onChange={setBoardBody}
        />
        <HStack gap={0} hAlign="start">
          <Button
            label={page.boardPostButtonLabel}
            variant="primary"
            size="md"
            isDisabled={!boardBody.trim()}
            onClick={() => {
              void runAdmin(ctx, 'GuildAdminGovernancePostBoardMutation',
                { slug: ctx.slug, body: boardBody }, 'postOfficerBoardMessage');
              setBoardBody('');
            }}
          />
        </HStack>
        {(page.boardPosts as Rec[]).length === 0 ? (
          <EmptyState title={page.boardEmptyText} />
        ) : (page.boardPosts as Rec[]).map((p) => (
          <VStack key={p.id} gap={1}>
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Text weight="semibold">{p.authorName}</Text>
              <Text color="secondary">{p.createdAtText}</Text>
              <StackItem size="fill" />
              {p.canDelete ? (
                <ConfirmButton
                  label={page.boardDeleteButtonLabel}
                  confirmLabel={ctx.confirmLabel}
                  onConfirm={() => {
                    void runAdmin(ctx, 'GuildAdminGovernanceDeleteBoardMutation',
                      { slug: ctx.slug, postId: p.id }, 'deleteOfficerBoardPost');
                  }}
                />
              ) : null}
            </HStack>
            <MultilineText text={p.body} />
          </VStack>
        ))}
      </AdminSection>
    </VStack>
  );
}

export function AuditTab({ ctx }: { ctx: AdminCtx }) {
  const gov: Rec | null = ctx.data.governance ?? null;
  const page = governancePage(ctx);
  const [extra, setExtra] = useState<Rec[]>([]);
  const [busy, setBusy] = useState(false);

  if (!gov) return null;
  if (!page) return <LockedCard title={gov.lockedTitle} body={gov.lockedBody} />;

  const rows: Rec[] = [...(page.auditEvents ?? []), ...extra];
  const hasMore = rows.length < (page.auditTotalCount ?? 0);

  const loadMore = async () => {
    setBusy(true);
    try {
      const res = await executeOperation<Rec>('GuildAdminGovernanceAuditMoreQuery', {
        slug: ctx.slug, limit: 50, offset: rows.length,
      });
      const more: Rec[] = res?.viewer?.guildAdmin?.governance?.auditEvents ?? [];
      setExtra((prev) => [...prev, ...more]);
    } catch {
      ctx.show('error', ctx.unknownError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminSection title={page.auditTitle} subtitle={page.auditHint}>
      {rows.length === 0 ? <EmptyState title={page.auditEmptyText} /> : (
        <List density="compact" hasDividers edge="outset">
          {rows.map((e) => (
            <ListItem
              key={e.id}
              align="center"
              label={(
                <HStack gap={2} wrap="wrap" vAlign="center">
                  <Text>{e.actorName}</Text>
                  <Text weight="semibold">{e.actionLabel}</Text>
                  {e.targetLabel ? <Text color="secondary">{e.targetLabel}</Text> : null}
                </HStack>
              )}
              endContent={<Text type="supporting" color="secondary">{e.createdAtText}</Text>}
            />
          ))}
        </List>
      )}
      {hasMore ? (
        <HStack gap={0} hAlign="start">
          <Button
            label={page.auditLoadMoreButtonLabel}
            variant="secondary"
            size="md"
            isDisabled={busy}
            isLoading={busy}
            onClick={() => { void loadMore(); }}
          />
        </HStack>
      ) : null}
    </AdminSection>
  );
}

/* ================= Recruit ================= */

export function RecruitTab({ ctx }: { ctx: AdminCtx }) {
  const text = ctx.text;
  const applications: Rec[] = ctx.data.recruitApplications ?? [];
  const pairings: Rec[] = ctx.data.recruitPairings ?? [];
  const roster: Rec[] = ctx.data.recruitRoster ?? [];
  const newcomers: Rec[] = ctx.data.newcomerProgress ?? [];
  const mentors = roster.filter((m) => m.isMentor);
  const [mentorId, setMentorId] = useState('');
  const [menteeId, setMenteeId] = useState('');

  return (
    <VStack gap={5}>
      <AdminSection title={text.adminRecruitOpenLabel} subtitle={text.adminRecruitOpenHint}>
        <Switch
          label={text.adminRecruitOpenLabel}
          value={!!ctx.data.recruitOpen}
          onChange={(open) => {
            void runAdmin(ctx, 'GuildAdminRecruitOpenMutation',
              { slug: ctx.slug, open }, 'updateGuildRecruitOpen');
          }}
        />
      </AdminSection>

      <AdminSection title={text.adminRecruitApplicationsTitle}>
        {applications.length === 0 ? (
          <EmptyState title={text.adminRecruitApplicationsEmptyText} />
        ) : applications.map((a) => (
          <VStack key={a.id} gap={1}>
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Text weight="semibold">{a.applicantName}</Text>
              <Tags items={[a.statusLabel].filter(Boolean)} />
              <Text color="secondary">{a.createdAtText}</Text>
              {a.reviewedAtText ? (
                <Text color="secondary">{a.reviewedByName} · {a.reviewedAtText}</Text>
              ) : null}
            </HStack>
            {a.message ? <MultilineText text={a.message} /> : null}
            {a.status === 'PENDING' ? (
              <HStack gap={2}>
                <Button
                  label={text.adminRecruitApproveLabel}
                  variant="primary"
                  size="md"
                  onClick={() => {
                    void runAdmin(ctx, 'GuildAdminRecruitReviewMutation',
                      { slug: ctx.slug, id: a.id, approve: true }, 'reviewGuildApplication');
                  }}
                />
                <ConfirmButton
                  label={text.adminRecruitRejectLabel}
                  confirmLabel={ctx.confirmLabel}
                  onConfirm={() => {
                    void runAdmin(ctx, 'GuildAdminRecruitReviewMutation',
                      { slug: ctx.slug, id: a.id, approve: false }, 'reviewGuildApplication');
                  }}
                />
              </HStack>
            ) : null}
          </VStack>
        ))}
      </AdminSection>

      <AdminSection title={text.adminRecruitMentorPoolTitle}>
        <List density="compact" hasDividers edge="outset">
          {roster.map((m) => (
            <ListItem
              key={m.discordId}
              align="center"
              label={<Text weight="semibold">{m.displayName}</Text>}
              endContent={m.isMentor ? (
                <ConfirmButton
                  label={text.adminRecruitUnsetMentorLabel}
                  confirmLabel={ctx.confirmLabel}
                  onConfirm={() => {
                    void runAdmin(ctx, 'GuildAdminRecruitSetMentorMutation',
                      { slug: ctx.slug, id: m.discordId, v: false }, 'setGuildMentor');
                  }}
                />
              ) : (
                <Button
                  label={text.adminRecruitSetMentorLabel}
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    void runAdmin(ctx, 'GuildAdminRecruitSetMentorMutation',
                      { slug: ctx.slug, id: m.discordId, v: true }, 'setGuildMentor');
                  }}
                />
              )}
            />
          ))}
        </List>
        <SelectField
          label={text.adminRecruitMentorSelectLabel}
          value={mentorId}
          options={mentors.map((m) => ({ value: m.discordId, label: m.displayName }))}
          onChange={setMentorId}
        />
        <SelectField
          label={text.adminRecruitMenteeSelectLabel}
          value={menteeId}
          options={roster.map((m) => ({ value: m.discordId, label: m.displayName }))}
          onChange={setMenteeId}
        />
        <HStack gap={0} hAlign="start">
          <Button
            label={text.adminRecruitPairingCreateLabel}
            variant="primary"
            size="md"
            isDisabled={!mentorId || !menteeId}
            onClick={() => {
              void runAdmin(ctx, 'GuildAdminRecruitCreatePairingMutation',
                { slug: ctx.slug, mentor: mentorId, mentee: menteeId }, 'createMentorPairing');
            }}
          />
        </HStack>
      </AdminSection>

      <AdminSection title={text.adminRecruitPairingsTitle}>
        {pairings.length === 0 ? (
          <EmptyState title={text.adminRecruitPairingsEmptyText} />
        ) : pairings.map((p) => (
          <HStack key={p.id} gap={2} wrap="wrap" vAlign="center">
            <Text weight="semibold">{p.mentorName}</Text>
            <Text color="secondary">→</Text>
            <Text weight="semibold">{p.menteeName}</Text>
            <Tags items={[p.statusLabel].filter(Boolean)} />
            <Text color="secondary">{p.createdAtText}</Text>
            {p.endedAtText ? <Text color="secondary">{p.endedAtText}</Text> : null}
            <StackItem size="fill" />
            {p.status === 'ACTIVE' ? (
              <ConfirmButton
                label={text.adminRecruitPairingEndLabel}
                confirmLabel={ctx.confirmLabel}
                onConfirm={() => {
                  void runAdmin(ctx, 'GuildAdminRecruitEndPairingMutation',
                    { slug: ctx.slug, id: p.id }, 'endMentorPairing');
                }}
              />
            ) : null}
          </HStack>
        ))}
      </AdminSection>

      <AdminSection title={text.adminRecruitNewcomersTitle}>
        {newcomers.length === 0 ? (
          <EmptyState title={text.adminRecruitNewcomersEmptyText} />
        ) : newcomers.map((n) => (
          <HStack key={n.discordId} gap={3} wrap="wrap" vAlign="center">
            <StackItem size="fill">
              <Text weight="semibold">{n.displayName}</Text>
            </StackItem>
            <Tags items={[
              n.profileDone ? text.adminRecruitProfileLabel : '',
              n.mentorDone ? text.adminRecruitMentorLabel : '',
              n.firstRunDone ? text.adminRecruitFirstRunLabel : '',
            ].filter(Boolean)} />
            <Text color="secondary">{n.progressText}</Text>
          </HStack>
        ))}
      </AdminSection>
    </VStack>
  );
}

/* ================= Season ================= */

export function SeasonTab({ ctx }: { ctx: AdminCtx }) {
  const checklist: Rec = ctx.data.seasonChecklist ?? {};
  const roster: Rec = ctx.data.roster ?? {};
  const fileRef = useRef<HTMLInputElement>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [preview, setPreview] = useState<Rec | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const onFiles = async (files: FileList | null) => {
    const list = files ? [...files] : [];
    if (!list.length) return;
    setOcrBusy(true);
    try {
      const lines = await runRosterOcr(list);
      const res = await runMutation('GuildAdminSeasonPreviewMutation',
        { slug: ctx.slug, lines, imageCount: list.length }, 'previewRosterImport');
      const p = res.payload;
      if (res.ok && p?.preview) {
        setPreview(p.preview);
        setSelected(new Set(
          (p.preview.rows as Rec[]).filter((r) => r.importable).map((r) => r.id),
        ));
      } else {
        ctx.show('error', res.error || ctx.unknownError);
      }
    } catch {
      ctx.show('error', ctx.unknownError);
    } finally {
      setOcrBusy(false);
    }
  };

  const onConfirm = async () => {
    if (!preview) return;
    const res = await runMutation('GuildAdminSeasonConfirmMutation',
      { slug: ctx.slug, batchId: preview.batchId, rowIds: [...selected] },
      'confirmRosterImport');
    if (res.ok) {
      if (res.payload?.message) ctx.show('success', res.payload.message);
      setPreview(null);
      setSelected(new Set());
      ctx.refresh();
    } else {
      ctx.show('error', res.error || ctx.unknownError);
    }
  };

  return (
    <VStack gap={5}>
      <AdminSection
        title={checklist.title}
        subtitle={`${checklist.seasonLabel ?? ''} · ${checklist.versionLabel ?? ''}`}
      >
        <Text color="secondary">{checklist.hint}</Text>
        <Text>
          {fill(checklist.progressTemplate ?? '', {
            done: checklist.doneCount, total: checklist.totalCount,
          })}
        </Text>
        {(checklist.items ?? []).map((item: Rec) => (
          <VStack key={item.key} gap={0}>
            <CheckboxInput
              label={item.title}
              value={!!item.checked}
              onChange={(checked) => {
                void runAdmin(ctx, 'GuildAdminSeasonSetItemMutation',
                  { slug: ctx.slug, itemKey: item.key, checked }, 'setSeasonChecklistItem');
              }}
            />
            <Text type="supporting" color="secondary">{item.detail}</Text>
            {item.checkedByName ? (
              <Text type="supporting" color="secondary">{item.checkedByName}</Text>
            ) : null}
          </VStack>
        ))}
      </AdminSection>

      <AdminSection title={roster.rosterTitle} subtitle={roster.rosterHint}>
        <HStack gap={2} wrap="wrap" vAlign="center">
          <Button
            label={roster.rosterUploadLabel}
            variant="primary"
            size="md"
            isDisabled={ocrBusy}
            isLoading={ocrBusy}
            onClick={() => fileRef.current?.click()}
          />
          {ocrBusy ? <Text color="secondary">{roster.rosterOcrRunningText}</Text> : null}
        </HStack>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }}
        />
        {preview ? (
          <VStack gap={3}>
            <Text weight="semibold">{roster.rosterPreviewTitle}</Text>
            {(preview.rows as Rec[]).map((row) => (
              <HStack key={row.id} gap={2} wrap="wrap" vAlign="center">
                <CheckboxInput
                  label={row.rawName}
                  value={!!row.importable && selected.has(row.id)}
                  isDisabled={!row.importable}
                  onChange={(checked) => setSelected((prev) => {
                    const next = new Set(prev);
                    if (checked) next.add(row.id);
                    else next.delete(row.id);
                    return next;
                  })}
                />
                {row.matchedName ? <Text color="secondary">{row.matchedName}</Text> : null}
                <Tags items={[row.statusLabel].filter(Boolean)} />
              </HStack>
            ))}
            <HStack gap={2}>
              <Button
                label={roster.rosterConfirmLabel}
                variant="primary"
                size="md"
                onClick={() => { void onConfirm(); }}
              />
              <Button
                label={ctx.cancelLabel}
                variant="ghost"
                size="md"
                onClick={() => { setPreview(null); setSelected(new Set()); }}
              />
            </HStack>
          </VStack>
        ) : null}
        {(roster.entries ?? []).length === 0 ? (
          <EmptyState title={roster.rosterEmptyText} />
        ) : (
          <List density="compact" hasDividers edge="outset">
            {(roster.entries as Rec[]).map((entry) => (
              <ListItem
                key={entry.id}
                align="center"
                label={(
                  <HStack gap={2} wrap="wrap" vAlign="center">
                    <Text weight="semibold">{entry.displayName}</Text>
                    {entry.source === 'ocr' ? (
                      <Text color="secondary">{roster.rosterSourceOcrLabel}</Text>
                    ) : null}
                    {entry.matchedName ? (
                      <Text color="secondary">
                        {roster.rosterMatchedMemberLabel}: {entry.matchedName}
                      </Text>
                    ) : null}
                  </HStack>
                )}
                endContent={(
                  <ConfirmButton
                    label={roster.rosterDeleteLabel}
                    confirmLabel={ctx.confirmLabel}
                    onConfirm={() => {
                      void runAdmin(ctx, 'GuildAdminSeasonDeleteEntryMutation',
                        { slug: ctx.slug, entryId: entry.id }, 'deleteGuildRosterEntry');
                    }}
                  />
                )}
              />
            ))}
          </List>
        )}
      </AdminSection>
    </VStack>
  );
}

/* ================= Insights ================= */

const pct = (ratio: number) => `${Math.round(ratio * 100)}%`;

export function InsightsTab({ ctx }: { ctx: AdminCtx }) {
  const text = ctx.text;
  const reliability: Rec | null = ctx.data.reliability ?? null;
  const heatmap: Rec | null = ctx.data.participationHeatmap ?? null;
  const gearBoard: Rec | null = ctx.data.gearBoard ?? null;
  const raceBoard: Rec | null = ctx.data.raceSeasonBoard ?? null;
  const [label, setLabel] = useState('');
  const [minScore, setMinScore] = useState('80');

  if (!reliability && !heatmap && !gearBoard && !raceBoard) return null;
  if (reliability?.__typename !== 'GuildAdminReliability') {
    return <LockedCard title={reliability?.premiumTitle} body={reliability?.premiumBody} />;
  }

  const entries: Rec[] = reliability.entries ?? [];
  const cells: Rec[] = heatmap?.cells ?? [];
  const peak = Math.max(1, heatmap?.peakCount ?? 1);
  // Sparse backend cells keyed weekday:hour (weekday 0 = Monday);
  // the grid below always renders the full 7x24 matrix.
  const cellByKey = new Map(cells.map((c) => [`${c.weekday}:${c.hour}`, c]));
  const weekdayLabels: string[] = heatmap?.weekdayLabels ?? [];

  return (
    <VStack gap={5}>
      <AdminSection
        title={text.adminInsightsReliabilityTitle}
        subtitle={text.adminInsightsReliabilityHint}
      >
        {entries.length === 0 ? (
          <EmptyState title={text.adminInsightsReliabilityEmptyText} />
        ) : (
          <List density="compact" hasDividers edge="outset">
            {entries.map((e) => (
              <ListItem
                key={e.discordId}
                align="center"
                label={(
                  <HStack gap={3} wrap="wrap" vAlign="center">
                    <Text weight="semibold">{e.displayName}</Text>
                    <Text color="secondary">{text.adminInsightsSignupsLabel} {e.signupCount}</Text>
                    <Text color="secondary">{text.adminInsightsAttendedLabel} {e.attendedCount}</Text>
                    <Text color="secondary">{text.adminInsightsNoShowLabel} {e.noShowCount}</Text>
                  </HStack>
                )}
                endContent={(
                  <Text weight="semibold" hasTabularNumbers>
                    {text.adminInsightsRateLabel} {e.settledCount ? pct(e.attendanceRate) : '—'}
                  </Text>
                )}
              />
            ))}
          </List>
        )}
      </AdminSection>

      {heatmap?.__typename === 'GuildAdminParticipationHeatmap' ? (
        <AdminSection
          title={text.adminInsightsHeatmapTitle}
          subtitle={text.adminInsightsHeatmapHint}
          action={<Text color="secondary">{heatmap.totalText}</Text>}
        >
          {cells.length === 0 ? (
            <EmptyState title={text.adminInsightsHeatmapEmptyText} />
          ) : (
            <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
              <div
                style={{
                  minWidth: 560,
                  display: 'grid',
                  gridTemplateColumns: '44px repeat(24, 1fr)',
                  gap: 3,
                  alignItems: 'center',
                }}
              >
                <span />
                {Array.from({ length: 24 }, (_, hour) => (
                  <Text
                    key={hour}
                    type="supporting"
                    color="secondary"
                    justify="center"
                    hasTabularNumbers
                  >
                    {hour}
                  </Text>
                ))}
                {Array.from({ length: 7 }, (_, weekday) => (
                  <Fragment key={weekday}>
                    <Text type="supporting" color="secondary">
                      {weekdayLabels[weekday] ?? ''}
                    </Text>
                    {Array.from({ length: 24 }, (_, hour) => {
                      const cell = cellByKey.get(`${weekday}:${hour}`);
                      const ratio = cell ? cell.count / peak : 0;
                      // Filled cells ramp 15%..100% accent by share of
                      // peak; empty slots stay on the muted token.
                      const heat = cell ? Math.round((0.15 + ratio * 0.85) * 100) : 0;
                      return (
                        <div
                          key={`${weekday}:${hour}`}
                          className="heat-cell"
                          title={cell ? `${cell.weekdayLabel} ${hour}:00 · ${cell.count}` : undefined}
                          style={{ height: 16, borderRadius: 3, '--heat': heat } as CSSProperties}
                        />
                      );
                    })}
                  </Fragment>
                ))}
              </div>
            </div>
          )}
        </AdminSection>
      ) : null}

      {gearBoard?.__typename === 'GuildAdminGearBoard' ? (
        <AdminSection title={text.adminInsightsGearTitle} subtitle={text.adminInsightsGearHint}>
          {(gearBoard.standards ?? []).length === 0 ? (
            <EmptyState title={text.adminInsightsGearEmptyText} />
          ) : (gearBoard.standards as Rec[]).map((std) => (
            <VStack key={std.id} gap={2}>
              <HStack gap={2} wrap="wrap" vAlign="center">
                <Text weight="semibold">{std.label}</Text>
                <Text hasTabularNumbers>{std.minScore}</Text>
                <Text color="secondary">{std.summaryText}</Text>
                <StackItem size="fill" />
                <ConfirmButton
                  label={text.adminDeleteLabel}
                  confirmLabel={ctx.confirmLabel}
                  onConfirm={() => {
                    void runAdmin(ctx, 'GuildAdminInsightsDeleteStandardMutation',
                      { slug: ctx.slug, id: std.id }, 'deleteGearStandard');
                  }}
                />
              </HStack>
              {(std.members as Rec[]).map((m) => (
                <HStack key={m.discordId} gap={3} wrap="wrap" vAlign="center">
                  <StackItem size="fill">
                    <Text>{m.displayName}</Text>
                  </StackItem>
                  <Text color="secondary">{m.statusText}</Text>
                  <Text color="secondary" hasTabularNumbers>
                    {text.adminInsightsGearScoreLabel} {m.hasBuild ? m.bestScore : '—'}
                  </Text>
                  {!m.met ? (
                    <Text color="secondary" hasTabularNumbers>
                      {text.adminInsightsGearGapLabel} {m.gap}
                    </Text>
                  ) : null}
                </HStack>
              ))}
            </VStack>
          ))}
          <HStack gap={2} wrap="wrap" vAlign="end">
            <StackItem size="fill">
              <TextInput
                label={text.adminInsightsGearLabelLabel}
                value={label}
                width="100%"
                onChange={setLabel}
              />
            </StackItem>
            <TextInput
              label={text.adminInsightsGearMinScoreLabel}
              value={minScore}
              width={140}
              onChange={(v) => setMinScore(v.replace(/[^0-9]/g, ''))}
            />
            <Button
              label={text.adminInsightsGearAddLabel}
              variant="primary"
              size="md"
              isDisabled={!label.trim()}
              onClick={() => {
                const score = Number(minScore);
                if (!label.trim() || !Number.isFinite(score)) return;
                void runAdmin(ctx, 'GuildAdminInsightsUpsertStandardMutation',
                  { slug: ctx.slug, id: null, label: label.trim(), minScore: score },
                  'upsertGearStandard');
                setLabel('');
              }}
            />
          </HStack>
        </AdminSection>
      ) : null}

      {raceBoard?.__typename === 'RaceSeasonBoard' ? (
        <AdminSection title={text.adminInsightsRaceTitle}>
          {(raceBoard.seasons ?? []).length === 0 ? (
            <EmptyState title={text.adminInsightsRaceEmptyText} />
          ) : (raceBoard.seasons as Rec[]).map((season) => (
            <VStack key={season.season || 'none'} gap={1}>
              <Text weight="semibold">{season.seasonLabel}</Text>
              {(season.entries as Rec[]).map((e, i) => (
                <HStack key={e.teamName} gap={3} wrap="wrap" vAlign="center">
                  <Text color="secondary" hasTabularNumbers>{i + 1}</Text>
                  <StackItem size="fill">
                    <Text weight="semibold">{e.teamName}</Text>
                  </StackItem>
                  <Text color="secondary">
                    {text.adminInsightsRaceRunsLabel} {e.runCount}
                  </Text>
                  <Text color="secondary">
                    {text.adminInsightsRaceWinsLabel} {e.winCount}
                  </Text>
                  <Text color="secondary">{text.adminInsightsRaceBestLabel}</Text>
                  <Text weight="semibold" hasTabularNumbers>{e.bestTimeText}</Text>
                </HStack>
              ))}
            </VStack>
          ))}
        </AdminSection>
      ) : null}
    </VStack>
  );
}
