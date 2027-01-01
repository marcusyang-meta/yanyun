// Platform admin surface, mounted as a page inside the settings
// dialog (its entry row and page title are the literal
// '[intern only] internal settings'). Guarded by response type,
// not frontend hiding: PlatformAdminLocked renders only the
// backend locked copy; every write re-evaluates the gate
// server-side and refetches this query. Section copy is
// backend-served; raw field keys label the intern form inputs.
import { useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useOperationQuery, type OperationName } from '../../lib/graphql';
import { ErrorBanner, LoadingRows, Tags } from '../shared';
import {
  MultilineText, NoticeBanner, SelectField,
  runMutation, useNotice, type Rec,
} from '../guild/common';

type RunFn = (name: OperationName, variables: Rec, payloadKey: string) => Promise<void>;

const fmtSec = (sec?: number | null) => (sec ? new Date(sec * 1000).toLocaleString() : '—');
const fmtMs = (ms?: number | null) => (ms ? new Date(ms).toLocaleString() : '—');

export function PlatformAdmin(props: { unknownErrorText: string }) {
  const { data, error, loading, refetch } = useOperationQuery<Rec>('PlatformAdminPageQuery');
  const { notice, show } = useNotice();
  const [backfillResult, setBackfillResult] = useState('');
  const [dryRun, setDryRun] = useState(true);
  const [bossName, setBossName] = useState('');
  const [bossTalent, setBossTalent] = useState('');
  const [deleteSlug, setDeleteSlug] = useState<string | null>(null);
  const a: Rec | null = data?.viewer?.platformAdmin ?? null;

  if (loading && !data) return <LoadingRows />;
  if (error) return <ErrorBanner title={props.unknownErrorText} />;
  if (!a || a.__typename === 'PlatformAdminLocked') {
    return (
      <VStack gap={2}>
        <Heading level={2}>{a?.lockedTitle ?? ''}</Heading>
        <Text color="secondary">{a?.lockedBody ?? ''}</Text>
      </VStack>
    );
  }

  const run: RunFn = async (name, variables, payloadKey) => {
    const res = await runMutation(name, variables, payloadKey);
    if (res.ok) {
      show('success', res.payload?.message || '✓');
      if (payloadKey.startsWith('platformAdminBackfill')
        || payloadKey === 'platformAdminMigrateBossGuides') {
        setBackfillResult(JSON.stringify(res.payload, null, 2));
      }
      refetch();
    } else {
      show('error', res.error || res.payload?.errorCode || props.unknownErrorText);
    }
  };

  const deleteTarget = (a.tenants as Rec[] | undefined)?.find(t => t.slug === deleteSlug);
  const billing: Rec = a.billing ?? { plans: [], tenants: [] };
  const section = (title: string, children: React.ReactNode) => (
    <VStack gap={3}>
      <Heading level={2}>{title}</Heading>
      {children}
    </VStack>
  );

  return (
    <VStack gap={6}>
      <NoticeBanner notice={notice} />
      <Text color="secondary">{a.subtitle}</Text>

      {section(a.tenantsTitle, (a.tenants ?? []).length === 0
        ? <EmptyState title={a.tenantsEmpty} />
        : (
          <VStack gap={3}>
            {(a.tenants as Rec[]).map((t) => (
              <Card key={t.slug} padding={4} elevation="low">
                <VStack gap={2}>
                  <Text weight="semibold">
                    {t.guildName} <Text color="secondary">({t.slug}) · {t.createdAt} · {t.eventCount}</Text>
                  </Text>
                  <HStack gap={0} hAlign="start">
                    <Button
                      label={a.deleteTenantLabel}
                      variant="ghost"
                      size="md"
                      onClick={() => setDeleteSlug(t.slug)}
                    />
                  </HStack>
                </VStack>
              </Card>
            ))}
          </VStack>
        ))}

      {section(a.billingTitle, (
        <VStack gap={4}>
          <HStack gap={4} wrap="wrap" vAlign="center">
            <Switch
              label={`${a.paygateLabel}: ${billing.paygateEnabled ? a.paygateOnText : a.paygateOffText}`}
              value={!!billing.paygateEnabled}
              onChange={(enabled) => {
                void run('PlatformAdminPageSetPaygateMutation', { enabled }, 'platformAdminSetPaygate');
              }}
            />
            <Text color="secondary">
              {a.stripeLabel}: {billing.stripeConfigured ? a.stripeConfiguredText : a.stripeMissingText}
            </Text>
            <Text color="secondary">
              {a.saasLabel}: {billing.customDomainSaasConfigured ? a.saasConfiguredText : a.saasMissingText}
            </Text>
          </HStack>
          <VStack gap={1}>
            <Text weight="semibold">{a.plansTitle}</Text>
            {(billing.plans as Rec[]).map((p) => (
              <Text key={p.tier} color="secondary">
                {p.name} ({p.nameEn}) — ${(p.priceMonthlyCents / 100).toFixed(2)} · {p.subtitle}
              </Text>
            ))}
          </VStack>
          <VStack gap={3}>
            <Text weight="semibold">{a.billingTenantsTitle}</Text>
            {(billing.tenants as Rec[]).map((t) => (
              <BillingTenantRow key={t.slug} t={t} a={a} run={run} />
            ))}
          </VStack>
        </VStack>
      ))}

      {section(`${a.errorsTitle} (${a.errorCount24h})`, (a.errors ?? []).length === 0
        ? <EmptyState title={a.errorsEmpty} />
        : (
          <VStack gap={1}>
            {(a.errors as Rec[]).map((e) => (
              <Text key={e.id} color="secondary">
                {fmtSec(e.at)} · {e.source} · {e.name}: {e.message}
                {e.tenant ? ` · ${e.tenant}` : ''}{e.context ? ` · ${e.context}` : ''}
              </Text>
            ))}
          </VStack>
        ))}

      {section(`${a.auditTitle} (${a.auditEntries?.total ?? 0})`,
        (a.auditEntries?.entries ?? []).length === 0
          ? <EmptyState title={a.auditEmpty} />
          : (
            <VStack gap={1}>
              {(a.auditEntries.entries as Rec[]).map((e) => (
                <Text key={e.id} color="secondary">
                  {fmtSec(e.at)} · {e.actor} · {e.action}
                  {e.tenant ? ` · ${e.tenant}` : ''} · {e.summary}
                </Text>
              ))}
            </VStack>
          ))}

      {section(`${a.feedbackTitle} (${a.feedbackEntries?.total ?? 0})`,
        (a.feedbackEntries?.entries ?? []).length === 0
          ? <EmptyState title={a.feedbackEmpty} />
          : (
            <VStack gap={3}>
              {(a.feedbackEntries.entries as Rec[]).map((f) => (
                <Card key={f.id} padding={4} elevation="low">
                  <VStack gap={2}>
                    <Text color="secondary">
                      {fmtMs(f.createdAt)} · {f.userName} ({f.discordId}) · {f.category}
                      {` · ${f.status === 'resolved' ? a.statusResolvedText : a.statusOpenText}`}
                    </Text>
                    <Text>{f.content}</Text>
                    <HStack gap={0} hAlign="start">
                      <Button
                        label={f.status === 'resolved' ? a.statusOpenText : a.statusResolvedText}
                        variant="secondary"
                        size="md"
                        onClick={() => {
                          void run('PlatformAdminPageSetFeedbackStatusMutation', {
                            id: f.id,
                            status: f.status === 'resolved' ? 'open' : 'resolved',
                          }, 'platformAdminSetFeedbackStatus');
                        }}
                      />
                    </HStack>
                  </VStack>
                </Card>
              ))}
            </VStack>
          ))}

      {section(a.settingsTitle, (
        <SettingsForm
          key={`${a.settings?.gameVersion}|${a.settings?.gameNotice}|${a.settings?.gameVersionCode}`}
          a={a}
          run={run}
        />
      ))}

      {section(a.bossesTitle, (
        <VStack gap={3}>
          {(a.bosses ?? []).length === 0 ? <EmptyState title={a.bossesEmpty} /> : null}
          {(a.bosses as Rec[]).map((b) => <BossRow key={b.id} b={b} a={a} run={run} cancelLabel={data?.viewer.commonCancelLabel} />)}
          <HStack gap={2} wrap="wrap" vAlign="end">
            <StackItem size="fill">
              <TextInput label="name" value={bossName} width="100%" onChange={setBossName} />
            </StackItem>
            <StackItem size="fill">
              <TextInput label="talent" value={bossTalent} width="100%" onChange={setBossTalent} />
            </StackItem>
            <Button
              label="+"
              variant="secondary"
              size="md"
              onClick={() => {
                void run('PlatformAdminPageCreateBossMutation',
                  { name: bossName, talent: bossTalent }, 'platformAdminCreateBoss');
                setBossName('');
                setBossTalent('');
              }}
            />
          </HStack>
        </VStack>
      ))}

      {section(a.dungeonsTitle, (a.dungeons ?? []).length === 0
        ? <EmptyState title={a.dungeonsEmpty} />
        : (
          <VStack gap={3}>
            {(a.dungeons as Rec[]).map((d) => <DungeonRow key={d.id} d={d} a={a} run={run} />)}
          </VStack>
        ))}

      {section(a.remindersTitle, (a.reminders ?? []).length === 0
        ? <EmptyState title={a.remindersEmpty} />
        : (
          <VStack gap={3}>
            {(a.reminders as Rec[]).map((r) => (
              <WebhookRow key={r.slug} r={r} a={a} run={run} kind="reminder" />
            ))}
          </VStack>
        ))}

      {section(a.heirloomsTitle, (a.heirlooms ?? []).length === 0
        ? <EmptyState title={a.heirloomsEmpty} />
        : (
          <VStack gap={3}>
            {(a.heirlooms as Rec[]).map((r) => (
              <WebhookRow key={r.slug} r={r} a={a} run={run} kind="heirloom" />
            ))}
          </VStack>
        ))}

      {section(a.backupsTitle, (
        <VStack gap={3}>
          {!a.backups?.available ? <Text color="secondary">{a.backupsUnavailableText}</Text> : null}
          {a.backups?.available && !(a.backups.entries ?? []).length
            ? <EmptyState title={a.backupsEmpty} /> : null}
          {(a.backups?.entries ?? []).map((b: Rec) => (
            <HStack key={b.key} gap={2} wrap="wrap" vAlign="center">
              <Text color="secondary">
                {b.key} · {(b.size / 1024).toFixed(1)} KB · {fmtSec(b.uploaded)}
              </Text>
              <Button
                label={a.downloadLabel}
                variant="ghost"
                size="md"
                href={`/api/platform-admin/backup/download?key=${encodeURIComponent(b.key)}`}
              />
            </HStack>
          ))}
          <HStack gap={2} wrap="wrap">
            <Button
              label={a.runBackupLabel}
              variant="secondary"
              size="md"
              onClick={() => { void run('PlatformAdminPageRunBackupMutation', {}, 'platformAdminRunBackup'); }}
            />
            <Button
              label={a.exportLabel}
              variant="ghost"
              size="md"
              href="/api/platform-admin/backup/export"
            />
          </HStack>
        </VStack>
      ))}

      {section(a.rosterTitle, (
        <VStack gap={3}>
          <Text color="secondary">{a.rosterNote}</Text>
          <RosterForm key={(a.adminRoster ?? []).join(',')} a={a} run={run} />
        </VStack>
      ))}

      {section(a.backfillsTitle, (
        <VStack gap={3}>
          <CheckboxInput label={a.dryRunLabel} value={dryRun} onChange={setDryRun} />
          <HStack gap={2} wrap="wrap">
            <Button
              label={a.backfillReminderIdentityLabel}
              variant="secondary"
              size="md"
              onClick={() => {
                void run('PlatformAdminPageBackfillReminderIdentityMutation',
                  { dryRun }, 'platformAdminBackfillReminderIdentity');
              }}
            />
            <Button
              label={a.backfillCreatorsLabel}
              variant="secondary"
              size="md"
              onClick={() => {
                void run('PlatformAdminPageBackfillCreatorsMutation',
                  { dryRun }, 'platformAdminBackfillCreators');
              }}
            />
            <Button
              label={a.backfillKunpengDexLabel}
              variant="secondary"
              size="md"
              onClick={() => {
                void run('PlatformAdminPageBackfillKunpengDexMutation',
                  { dryRun }, 'platformAdminBackfillKunpengDex');
              }}
            />
            <Button
              label={a.backfillBaishangDushanDexLabel}
              variant="secondary"
              size="md"
              onClick={() => {
                void run('PlatformAdminPageBackfillBaishangDushanDexMutation',
                  { dryRun }, 'platformAdminBackfillBaishangDushanDex');
              }}
            />
            <Button
              label={a.migrateBossGuidesLabel}
              variant="secondary"
              size="md"
              onClick={() => {
                void run('PlatformAdminPageMigrateBossGuidesMutation',
                  {}, 'platformAdminMigrateBossGuides');
              }}
            />
          </HStack>
          {backfillResult ? <MultilineText text={backfillResult} color="secondary" /> : null}
        </VStack>
      ))}

      <AlertDialog
        data-delete-tenant="true"
        isOpen={!!deleteTarget}
        title={a.deleteTenantLabel}
        description={deleteTarget?.guildName
          ? `${deleteTarget.guildName} (${deleteTarget.slug})`
          : deleteSlug ?? ''}
        actionLabel={a.deleteTenantLabel}
        cancelLabel={data?.viewer.commonCancelLabel}
        onOpenChange={open => { if (!open) setDeleteSlug(null); }}
        onAction={() => {
          if (!deleteTarget) return;
          setDeleteSlug(null);
          void run('PlatformAdminPageDeleteTenantMutation', { slug: deleteTarget.slug }, 'platformAdminDeleteTenant');
        }}
      />
    </VStack>
  );
}

function BillingTenantRow({ t, a, run }: { t: Rec; a: Rec; run: RunFn }) {
  const [days, setDays] = useState('30');
  const [tier, setTier] = useState('');
  const plans: Rec[] = a.billing?.plans ?? [];
  return (
    <Card padding={4} elevation="low">
      <VStack gap={2}>
        <Text weight="semibold">
          {t.guildName} <Text color="secondary">({t.slug})</Text>
        </Text>
        <Text color="secondary">
          {a.planLabel}: {t.plan} · {a.tierLabel}: {t.tierName} ({t.effectiveTier})
          {` · ${a.sourceLabel}: ${t.source}`}
          {t.currentPeriodEnd ? ` · ${a.periodEndLabel}: ${fmtSec(t.currentPeriodEnd)}` : ''}
          {` · ${t.hasCard ? a.hasCardText : a.noCardText}`}
          {t.trialUsed ? ` · ${a.trialUsedText}` : ''}
          {t.stripeCustomerId ? ` · ${t.stripeCustomerId}` : ''}
          {t.stripeSubscriptionId ? ` · ${t.stripeSubscriptionId}` : ''}
        </Text>
        <HStack gap={2} wrap="wrap" vAlign="end">
          <TextInput label="days" value={days} width={90} onChange={setDays} />
          <SelectField
            label={a.tierLabel}
            value={tier}
            options={[
              { value: '', label: '—' },
              ...plans.map((p) => ({
                value: `t${p.tier}`,
                label: `${p.name} $${(p.priceMonthlyCents / 100).toFixed(2)}`,
              })),
            ]}
            onChange={setTier}
          />
          <Button
            label={a.grantLabel}
            variant="primary"
            size="md"
            onClick={() => {
              void run('PlatformAdminPageGrantMutation', {
                slug: t.slug, days: parseInt(days, 10) || 0, tier: tier || null,
              }, 'platformAdminGrantPremium');
            }}
          />
          <Button
            label={a.revokeLabel}
            variant="ghost"
            size="md"
            onClick={() => {
              void run('PlatformAdminPageRevokeMutation', { slug: t.slug }, 'platformAdminRevokePremium');
            }}
          />
          <CheckboxInput
            label={a.subdomainLabel}
            value={!!t.subdomainEnabled}
            onChange={(enabled) => {
              void run('PlatformAdminPageSetSubdomainMutation',
                { slug: t.slug, enabled }, 'platformAdminSetSubdomain');
            }}
          />
        </HStack>
        <HStack gap={2} wrap="wrap" vAlign="center">
          <Text color="secondary">
            {a.customDomainLabel}: {t.customDomainHostname
              ? `${t.customDomainHostname} (${t.customDomainStatus})` : '—'}
          </Text>
          {t.customDomainHostname ? (
            <Button
              label={t.customDomainStatus === 'disabled' ? a.enabledText : a.disabledText}
              variant="ghost"
              size="md"
              onClick={() => {
                void run('PlatformAdminPageSetCustomDomainDisabledMutation', {
                  slug: t.slug, disabled: t.customDomainStatus !== 'disabled',
                }, 'platformAdminSetCustomDomainDisabled');
              }}
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );
}

function BossRow({ b, a, run, cancelLabel }: { b: Rec; a: Rec; run: RunFn; cancelLabel: string }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [f, setF] = useState<Rec | null>(null);
  const v: Rec = f ?? {
    name: b.name, talent: b.talent, source: b.source, note: b.note,
    sortOrder: String(b.sortOrder), guide: b.guide,
    mechanicsJson: b.mechanicsJson ?? '', talentsJson: b.talentsJson ?? '',
    shoutsJson: b.shoutsJson ?? '',
  };
  const set = (k: string) => (value: string) => setF({ ...v, [k]: value });
  return (
    <Card padding={4} elevation="low">
      <VStack gap={3}>
        <Grid columns={{ minWidth: 140, max: 4 }} gap={3}>
          <TextInput label="name" value={v.name} width="100%" onChange={set('name')} />
          <TextInput label="talent" value={v.talent} width="100%" onChange={set('talent')} />
          <TextInput label="source" value={v.source} width="100%" onChange={set('source')} />
          <TextInput label="sortOrder" value={v.sortOrder} width="100%" onChange={set('sortOrder')} />
        </Grid>
        <TextInput label="note" value={v.note} width="100%" onChange={set('note')} />
        <TextArea label="guide" value={v.guide} rows={3} onChange={set('guide')} />
        <TextArea label="mechanicsJson" value={v.mechanicsJson} rows={2} onChange={set('mechanicsJson')} />
        <TextArea label="talentsJson" value={v.talentsJson} rows={2} onChange={set('talentsJson')} />
        <TextArea label="shoutsJson" value={v.shoutsJson} rows={2} onChange={set('shoutsJson')} />
        <HStack gap={2} wrap="wrap" vAlign="center">
          <Button
            label={a.saveLabel}
            variant="primary"
            size="md"
            onClick={() => {
              void run('PlatformAdminPageUpdateBossMutation', {
                id: b.id, name: v.name, talent: v.talent, source: v.source, note: v.note,
                sortOrder: parseInt(v.sortOrder, 10) || 0, guide: v.guide,
                mechanicsJson: v.mechanicsJson || null,
                talentsJson: v.talentsJson || null,
                shoutsJson: v.shoutsJson || null,
              }, 'platformAdminUpdateBoss');
            }}
          />
          <Button
            label={a.deleteBossLabel}
            variant="ghost"
            size="md"
            onClick={() => setConfirmDelete(true)}
          />
          {confirmDelete && (
            <AlertDialog
              data-delete-boss="true"
              isOpen
              title={a.deleteBossLabel}
              description={[b.dungeon, b.name, b.id].filter(Boolean).join(' · ')}
              actionLabel={a.deleteBossLabel}
              cancelLabel={cancelLabel}
              onOpenChange={setConfirmDelete}
              onAction={() => {
                setConfirmDelete(false);
                void run('PlatformAdminPageDeleteBossMutation', { id: b.id }, 'platformAdminDeleteBoss');
              }}
            />
          )}
          <Tags items={[b.dungeon].filter(Boolean)} />
        </HStack>
      </VStack>
    </Card>
  );
}

function DungeonRow({ d, a, run }: { d: Rec; a: Rec; run: RunFn }) {
  const [videoUrl, setVideoUrl] = useState(d.videoUrl ?? '');
  const [videoTitle, setVideoTitle] = useState(d.videoTitle ?? '');
  return (
    <Card padding={4} elevation="low">
      <VStack gap={2}>
        <Text weight="semibold">
          {d.name} <Text color="secondary">({d.size}) · {d.version}</Text>
        </Text>
        <HStack gap={2} wrap="wrap" vAlign="end">
          <CheckboxInput
            label="isCurrent"
            value={!!d.isCurrent}
            onChange={(isCurrent) => {
              void run('PlatformAdminPageUpdateDungeonMutation',
                { id: d.id, isCurrent }, 'platformAdminUpdateDungeon');
            }}
          />
          <StackItem size="fill">
            <TextInput label="videoUrl" value={videoUrl} width="100%" onChange={setVideoUrl} />
          </StackItem>
          <StackItem size="fill">
            <TextInput label="videoTitle" value={videoTitle} width="100%" onChange={setVideoTitle} />
          </StackItem>
          <Button
            label={a.saveLabel}
            variant="secondary"
            size="md"
            onClick={() => {
              void run('PlatformAdminPageUpdateDungeonMutation',
                { id: d.id, videoUrl, videoTitle }, 'platformAdminUpdateDungeon');
            }}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

function WebhookRow({ r, a, run, kind }: {
  r: Rec; a: Rec; run: RunFn; kind: 'reminder' | 'heirloom';
}) {
  const [webhook, setWebhook] = useState('');
  const updateName: OperationName = kind === 'reminder'
    ? 'PlatformAdminPageUpdateReminderMutation' : 'PlatformAdminPageUpdateHeirloomMutation';
  const testName: OperationName = kind === 'reminder'
    ? 'PlatformAdminPageTestReminderMutation' : 'PlatformAdminPageTestHeirloomMutation';
  const updateKey = kind === 'reminder'
    ? 'platformAdminUpdateReminder' : 'platformAdminUpdateHeirloom';
  const testKey = kind === 'reminder'
    ? 'platformAdminTestReminder' : 'platformAdminTestHeirloom';
  return (
    <Card padding={4} elevation="low">
      <VStack gap={2}>
        <Text weight="semibold">
          {r.guildName} <Text color="secondary">({r.slug})</Text>
        </Text>
        <Text color="secondary">
          {r.webhookSet ? `${a.webhookSetText}: ${r.webhookMasked}` : a.webhookUnsetText}
          {r.lastAt
            ? ` · ${a.lastStatusLabel}: ${r.lastStatus} @ ${fmtSec(r.lastAt)}${r.lastError ? ` (${r.lastError})` : ''}${r.lastEvent ? ` · ${r.lastEvent}` : ''}`
            : ''}
          {r.nextAlarmAt ? ` · ${a.nextAlarmLabel}: ${fmtSec(r.nextAlarmAt)}` : ''}
        </Text>
        <HStack gap={2} wrap="wrap" vAlign="end">
          <StackItem size="fill">
            <TextInput label="webhook" value={webhook} width="100%" onChange={setWebhook} />
          </StackItem>
          <CheckboxInput
            label={a.enabledText}
            value={!!r.enabled}
            onChange={(enabled) => {
              void run(updateName, { slug: r.slug, enabled }, updateKey);
            }}
          />
          <Button
            label={a.saveLabel}
            variant="secondary"
            size="md"
            onClick={() => {
              void run(updateName, { slug: r.slug, webhook }, updateKey);
              setWebhook('');
            }}
          />
          <Button
            label={a.testLabel}
            variant="ghost"
            size="md"
            onClick={() => { void run(testName, { slug: r.slug }, testKey); }}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

function SettingsForm({ a, run }: { a: Rec; run: RunFn }) {
  const [gameVersion, setGameVersion] = useState(a.settings?.gameVersion ?? '');
  const [gameNotice, setGameNotice] = useState(a.settings?.gameNotice ?? '');
  const [gameVersionCode, setGameVersionCode] = useState(a.settings?.gameVersionCode ?? '');
  return (
    <VStack gap={3}>
      <TextInput
        label={a.gameVersionLabel}
        value={gameVersion}
        width="100%"
        onChange={setGameVersion}
      />
      <TextArea label={a.gameNoticeLabel} value={gameNotice} rows={3} onChange={setGameNotice} />
      <TextInput
        label={a.gameVersionCodeLabel}
        value={gameVersionCode}
        width="100%"
        onChange={setGameVersionCode}
      />
      <HStack gap={0} hAlign="start">
        <Button
          label={a.saveLabel}
          variant="primary"
          size="md"
          onClick={() => {
            void run('PlatformAdminPageUpdateSettingsMutation',
              { gameVersion, gameNotice, gameVersionCode },
              'platformAdminUpdateSettings');
          }}
        />
      </HStack>
    </VStack>
  );
}

function RosterForm({ a, run }: { a: Rec; run: RunFn }) {
  const [text, setText] = useState((a.adminRoster ?? []).join('\n'));
  return (
    <VStack gap={3}>
      <TextArea label={a.rosterTitle} value={text} rows={4} onChange={setText} />
      <HStack gap={0} hAlign="start">
        <Button
          label={a.saveLabel}
          variant="primary"
          size="md"
          onClick={() => {
            void run('PlatformAdminPageSetRosterMutation', {
              discordIds: text.split(/[\s,]+/).map((x: string) => x.trim()).filter(Boolean),
            }, 'platformAdminSetRoster');
          }}
        />
      </HStack>
    </VStack>
  );
}
