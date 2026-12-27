// Guild admin route (/:slug/admin, /admin on a guild subdomain):
// GuildAdminRouteQuery's guildAdmin union is the permission verdict
// — GuildAdminLocked renders the locked sales surface with no guild
// data, GuildAdmin renders the tabbed admin. Tabs follow the
// viewer's capability set and tiered-surface presence exactly like
// production (a null tiered field removes its tab; a Locked variant
// keeps it). Overview = profile + avatar + stats, settings =
// Discord bind / reminder / visibility / white-label / custom
// domain, premium = the billing surface (checkout + ?billing=
// return toast). Every string is backend copy.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useOperationQuery } from '../../lib/graphql';
import { fill } from '../../lib/format';
import type { Viewer } from '../../lib/viewer';
import { avatarToneClass } from '../avatarTone';
import { BackButton, ErrorBanner, LoadingRows, Page, Tags } from '../shared';
import {
NoticeBanner, guildBase, runMutation, useNotice, type Rec,
} from '../guild/common';
import { AdminSection, ConfirmButton, FactRow, SaveButton, runAdmin, type AdminCtx } from './shared';
import { AuditTab, GovernanceTab, InsightsTab, RecruitTab, RosterTab, SeasonTab } from './AdminTabs';
import {
  AnnouncementsTab, CombatTab, EventsTab, GuidesTab, OpsTab, RecapsTab, StatsSection, ToolsTab,
} from './AdminMoreTabs';

export function GuildAdminPage({ viewer, slug }: { viewer: Viewer; slug: string }) {
  const navigate = useNavigate();
  const { data, error, loading, refetch } = useOperationQuery<Rec>(
    'GuildAdminRouteQuery', { slug },
  );
  const { notice, show } = useNotice();
  const [tab, setTab] = useState('overview');
  const guildAdmin: Rec | null = data?.viewer?.guildAdmin ?? null;
  const base = guildBase(slug);

  // Stripe returns the admin here with ?billing=success|canceled:
  // toast the backend copy once, refresh (the webhook may already
  // have landed the entitlement), and scrub the parameter.
  const [billingNotice] = useState(() => {
    try { return new URLSearchParams(window.location.search).get('billing'); } catch { return null; }
  });
  const billingHandled = useRef(false);
  useEffect(() => {
    if (!billingNotice || billingHandled.current || !guildAdmin?.adminBillingSuccessText) return;
    billingHandled.current = true;
    if (billingNotice === 'success') {
      show('success', guildAdmin.adminBillingSuccessText);
      refetch();
    } else if (billingNotice === 'canceled') {
      show('info', guildAdmin.adminBillingCanceledText);
    }
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('billing');
      window.history.replaceState(null, '', u.toString());
    } catch { /* ignore */ }
  }, [billingNotice, guildAdmin, refetch, show]);

  if (loading && !data) {
    return (
      <Page title={slug} contentWidth={960}>
        <LoadingRows />
      </Page>
    );
  }
  if (error || !data) {
    return (
      <Page title={slug} contentWidth={960}>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
      </Page>
    );
  }

  // Locked variant: only the slug + locked copy were composed.
  if (!guildAdmin || guildAdmin.adminLockedTitle) {
    const locked = guildAdmin ?? {};
    return (
      <Page
        title={locked.adminLockedTitle ?? slug}
        subtitle={locked.adminLockedBody}
        contentWidth={640}
      >
        <VStack gap={4}>
          <NoticeBanner notice={notice} />
          <BackButton
            label={locked.adminBackLinkLabel ?? viewer.pickerMyGuildsLabel}
            onClick={() => navigate(base || '/')}
          />
          <Card padding={5} elevation="low">
            <VStack gap={3} hAlign="center">
              <Heading level={1} type="display-3">🔒</Heading>
              <Heading level={2}>{locked.adminLockedTitle ?? slug}</Heading>
              {locked.adminLockedBody ? (
                <Text color="secondary" justify="center">{locked.adminLockedBody}</Text>
              ) : null}
            </VStack>
          </Card>
        </VStack>
      </Page>
    );
  }

  const ctx: AdminCtx = {
    slug,
    data: guildAdmin,
    text: guildAdmin,
    confirmLabel: data.viewer.commonConfirmLabel,
    cancelLabel: data.viewer.commonCancelLabel,
    unknownError: data.viewer.commonUnknownErrorText ?? viewer.commonUnknownErrorText,
    refresh: refetch,
    show,
  };
  const text = guildAdmin;
  const viewerCaps: string[] = Array.isArray(guildAdmin.viewerCapabilities)
    ? guildAdmin.viewerCapabilities : [];
  const governancePage = guildAdmin.governance?.__typename === 'GuildGovernancePage'
    ? guildAdmin.governance : null;

  const allTabs: Array<{
    key: string; label: string; cap?: string; surface?: boolean;
  }> = [
    { key: 'overview', label: text.adminTabProfileLabel, cap: 'profile' },
    { key: 'roster', label: text.adminTabOfficerLabel, cap: 'officer' },
    {
      key: 'governance', label: text.adminTabGovernanceLabel,
      surface: guildAdmin.governance != null,
    },
    {
      key: 'audit', label: governancePage?.auditTitle ?? text.adminTabGovernanceLabel,
      surface: guildAdmin.governance != null,
    },
    { key: 'recruit', label: text.adminTabRecruitLabel, cap: 'recruit' },
    { key: 'season', label: text.adminTabSeasonLabel, cap: 'season' },
    {
      key: 'insights', label: text.adminTabInsightsLabel,
      surface: guildAdmin.reliability != null || guildAdmin.participationHeatmap != null
        || guildAdmin.gearBoard != null || guildAdmin.raceSeasonBoard != null,
    },
    { key: 'events', label: text.adminTabEventsLabel, cap: 'events' },
    { key: 'guides', label: text.adminTabGuidesLabel, cap: 'guides' },
    { key: 'announcements', label: text.adminTabAnnouncementsLabel, cap: 'announce' },
    { key: 'stats', label: text.adminTabStatsLabel, cap: 'stats' },
    { key: 'tools', label: text.adminTabToolsLabel, cap: 'tools' },
    { key: 'ops', label: text.adminTabOpsLabel, surface: guildAdmin.ops != null || guildAdmin.seasonRollover != null },
    { key: 'recaps', label: text.adminTabRecapsLabel, surface: guildAdmin.recaps != null },
    { key: 'combat', label: text.adminTabCombatReportsLabel, surface: guildAdmin.combatReports != null },
    { key: 'premium', label: text.adminPremiumTitle, surface: guildAdmin.premium != null },
    { key: 'settings', label: text.adminTabDiscordLabel, cap: 'discord' },
  ];
  const visibleTabs = allTabs.filter((t) => {
    if (!t.label) return false;
    if (t.cap && !viewerCaps.includes(t.cap)) return false;
    return t.surface === undefined || t.surface;
  });
  const activeTab = visibleTabs.some((t) => t.key === tab)
    ? tab : (visibleTabs[0]?.key ?? 'governance');

  return (
    <Page
      title={text.adminTitle ?? guildAdmin.name ?? slug}
      subtitle={guildAdmin.name}
      contentWidth={960}
      toolbar={(
        <TabList value={activeTab} onChange={setTab} size="md">
          {visibleTabs.map((t) => <Tab key={t.key} value={t.key} label={t.label} />)}
        </TabList>
      )}
    >
      <VStack gap={5}>
        <NoticeBanner notice={notice} />
        <BackButton label={text.adminBackLinkLabel} onClick={() => navigate(base || '/')} />
        {activeTab === 'overview' ? <OverviewTab key={slug} ctx={ctx} /> : null}
        {activeTab === 'roster' ? <RosterTab ctx={ctx} /> : null}
        {activeTab === 'governance' ? <GovernanceTab ctx={ctx} /> : null}
        {activeTab === 'audit' ? <AuditTab ctx={ctx} /> : null}
        {activeTab === 'recruit' ? <RecruitTab ctx={ctx} /> : null}
        {activeTab === 'season' ? <SeasonTab ctx={ctx} /> : null}
        {activeTab === 'insights' ? <InsightsTab ctx={ctx} /> : null}
        {activeTab === 'events' ? <EventsTab ctx={ctx} /> : null}
        {activeTab === 'guides' ? <GuidesTab ctx={ctx} /> : null}
        {activeTab === 'announcements' ? <AnnouncementsTab ctx={ctx} /> : null}
        {activeTab === 'stats' ? <StatsTab ctx={ctx} /> : null}
        {activeTab === 'tools' ? <ToolsTab ctx={ctx} /> : null}
        {activeTab === 'ops' ? <OpsTab ctx={ctx} /> : null}
        {activeTab === 'recaps' ? <RecapsTab ctx={ctx} /> : null}
        {activeTab === 'combat' ? <CombatTab ctx={ctx} /> : null}
        {activeTab === 'premium' ? <PremiumTab ctx={ctx} /> : null}
        {activeTab === 'settings' ? <SettingsTab key={slug} ctx={ctx} /> : null}
      </VStack>
    </Page>
  );
}

function StatsTab({ ctx }: { ctx: AdminCtx }) {
  const premiumLocked = ctx.data.premium?.__typename === 'GuildAdminPremiumLocked'
    ? ctx.data.premium : null;
  if (ctx.data.stats?.__typename === 'GuildAdminStats') return <StatsSection ctx={ctx} />;
  if (premiumLocked) return <PremiumLockedPanel ctx={ctx} premium={premiumLocked} />;
  return null;
}

/* ================= Premium billing ================= */

export function PremiumLockedPanel({ ctx, premium }: { ctx: AdminCtx; premium: Rec }) {
  const [busy, setBusy] = useState(false);
  const checkout = async () => {
    setBusy(true);
    const res = await runMutation('GuildAdminPremiumCheckoutMutation',
      { slug: ctx.slug }, 'startPremiumCheckout');
    if (res.ok && res.payload?.checkoutUrl) {
      window.location.assign(res.payload.checkoutUrl);
      return;
    }
    setBusy(false);
    ctx.show('error', res.error || ctx.unknownError);
  };
  return (
    <AdminSection title={premium.premiumTitle}>
      <Text>{premium.premiumBody}</Text>
      {premium.premiumPriceLabel ? (
        <Heading level={2}>{premium.premiumPriceLabel}</Heading>
      ) : null}
      {(premium.premiumTierPlans ?? []).length > 0 ? (
        <Grid columns={{ minWidth: 160, max: 3 }} gap={3}>
          {(premium.premiumTierPlans as Rec[]).map((plan) => (
            <Card key={plan.tier} padding={4} elevation="low">
              <VStack gap={1}>
                <Text weight="semibold">{plan.name}</Text>
                <Text color="secondary">{plan.subtitle}</Text>
                <Heading level={3}>{plan.priceLabel}</Heading>
              </VStack>
            </Card>
          ))}
        </Grid>
      ) : null}
      {premium.premiumComingSoonText ? (
        <Text color="secondary">{premium.premiumComingSoonText}</Text>
      ) : (
        <HStack gap={0} hAlign="start">
          <Button
            label={premium.premiumCheckoutLabel}
            variant="primary"
            size="md"
            isDisabled={busy}
            isLoading={busy}
            onClick={() => { void checkout(); }}
          />
        </HStack>
      )}
    </AdminSection>
  );
}

function PremiumActivePanel({ ctx, premium }: { ctx: AdminCtx; premium: Rec }) {
  return (
    <AdminSection title={ctx.text.adminPremiumTitle}>
      <Text>{premium.premiumPlanLabel} · {premium.premiumSourceText}</Text>
      {premium.premiumPeriodEndText ? (
        <Text color="secondary">{premium.premiumPeriodEndText}</Text>
      ) : null}
      {premium.premiumPastDueText ? (
        <Text color="secondary">{premium.premiumPastDueText}</Text>
      ) : null}
    </AdminSection>
  );
}

function PremiumTab({ ctx }: { ctx: AdminCtx }) {
  const premium: Rec | null = ctx.data.premium ?? null;
  if (!premium) return null;
  if (premium.__typename === 'GuildAdminPremiumLocked') {
    return <PremiumLockedPanel ctx={ctx} premium={premium} />;
  }
  return <PremiumActivePanel ctx={ctx} premium={premium} />;
}

/* ================= Overview ================= */

/* Avatar processing mirrors production: center square crop,
 * downscale to <=512px, PNG first; if that exceeds the 400KB server
 * cap, re-encode as JPEG at descending quality until it fits. */
async function processAvatarFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const size = Math.min(512, side);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const cx = canvas.getContext('2d')!;
    cx.drawImage(
      img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2,
      side, side, 0, 0, size, size,
    );
    const toB64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
    const blobOf = (type: string, q?: number) => new Promise<Blob | null>(
      (resolve) => canvas.toBlob(resolve, type, q),
    );
    let blob = await blobOf('image/png');
    if (blob && blob.size > 400 * 1024) {
      for (const q of [0.9, 0.8, 0.7, 0.6]) {
        blob = await blobOf('image/jpeg', q);
        if (blob && blob.size <= 400 * 1024) break;
      }
    }
    if (!blob) throw new Error('encode failed');
    return toB64(blob);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function OverviewTab({ ctx }: { ctx: AdminCtx }) {
  const data = ctx.data;
  const text = ctx.text;
  const [name, setName] = useState(data.name || '');
  const [announcement, setAnnouncement] = useState(data.announcement || '');
  const [slogan, setSlogan] = useState(data.slogan || '');
  const [masterName, setMasterName] = useState(data.masterName || '');
  const [logoUrl, setLogoUrl] = useState(data.logoUrl || '');
  const [bgImageUrl, setBgImageUrl] = useState(data.bgImageUrl || '');
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const premiumActive = data.premium?.__typename === 'GuildAdminPremiumActive'
    ? data.premium : null;

  return (
    <VStack gap={5}>
      {premiumActive ? <PremiumActivePanel ctx={ctx} premium={premiumActive} /> : null}
      <AdminSection title={text.adminAvatarTitle} subtitle={text.adminAvatarHint}>
        <HStack gap={4} wrap="wrap" vAlign="center">
          <Avatar
            name={data.avatarUrl ? (data.name ?? ctx.slug) : text.adminAvatarNoneText}
            src={data.avatarUrl ?? undefined}
            shape="circle"
            size="lg"
            tooltip={false}
            className={avatarToneClass(ctx.slug)}
          />
          <Button
            label={data.avatarUrl ? text.adminAvatarReplaceLabel : text.adminAvatarUploadLabel}
            variant="primary"
            size="md"
            isDisabled={avatarBusy}
            isLoading={avatarBusy}
            onClick={() => fileRef.current?.click()}
          />
          {data.avatarUrl ? (
            <ConfirmButton
              label={text.adminAvatarDeleteLabel}
              confirmLabel={ctx.confirmLabel}
              onConfirm={() => {
                void runAdmin(ctx, 'GuildAdminPageDeleteAvatarMutation',
                  { slug: ctx.slug }, 'deleteGuildAvatar');
              }}
            />
          ) : null}
        </HStack>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          style={{ display: 'none' }}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setAvatarBusy(true);
            try {
              const b64 = await processAvatarFile(f);
              await runAdmin(ctx, 'GuildAdminPageSetAvatarMutation',
                { slug: ctx.slug, d: b64 }, 'setGuildAvatar');
            } catch {
              ctx.show('error', ctx.unknownError);
            }
            setAvatarBusy(false);
          }}
        />
      </AdminSection>

      <AdminSection title={text.adminProfileTitle}>
        <TextInput label={text.adminNameLabel} value={name} width="100%" onChange={setName} />
        <TextArea
          label={text.adminAnnouncementLabel}
          value={announcement}
          rows={3}
          onChange={setAnnouncement}
        />
        <TextInput label={text.adminSloganLabel} value={slogan} width="100%" onChange={setSlogan} />
        <TextInput
          label={text.adminMasterNameLabel}
          value={masterName}
          width="100%"
          onChange={setMasterName}
        />
        <TextInput label={text.adminLogoUrlLabel} value={logoUrl} width="100%" onChange={setLogoUrl} />
        <TextInput
          label={text.adminBgImageUrlLabel}
          value={bgImageUrl}
          width="100%"
          onChange={setBgImageUrl}
        />
        <SaveButton
          label={text.adminSaveLabel}
          savedLabel={text.adminSavedText}
          onSave={() => {
            void runAdmin(ctx, 'GuildAdminPageProfileMutation', {
              slug: ctx.slug,
              input: { name, announcement, slogan, masterName, logoUrl, bgImageUrl },
            }, 'updateGuildProfile');
          }}
        />
      </AdminSection>

      <StatsSection ctx={ctx} />
    </VStack>
  );
}

/* ================= Settings ================= */

function CustomDomainSection({ ctx }: { ctx: AdminCtx }) {
  const text = ctx.text;
  const customDomain: Rec | null = ctx.data.customDomain ?? null;
  const [hostname, setHostname] = useState('');
  if (!customDomain) return null;
  if (customDomain.__typename === 'GuildAdminCustomDomainLocked') {
    return (
      <AdminSection title={text.adminCustomDomainTitle}>
        <Text>{customDomain.premiumTitle}</Text>
        <Text color="secondary">{customDomain.premiumBody}</Text>
      </AdminSection>
    );
  }
  const bound = customDomain.status && customDomain.status !== 'NONE';
  const recordRow = (label: string, name: string, value: string) => (
    <VStack gap={0}>
      <Text weight="semibold">{label}</Text>
      <FactRow label={text.adminCustomDomainRecordNameLabel} value={name} />
      <FactRow label={text.adminCustomDomainRecordValueLabel} value={value} />
    </VStack>
  );
  return (
    <AdminSection title={text.adminCustomDomainTitle} subtitle={text.adminCustomDomainHint}>
      <HStack gap={3} wrap="wrap" vAlign="center">
        <Text weight="semibold">{customDomain.statusText}</Text>
        {bound && customDomain.hostname ? <Text>{customDomain.hostname}</Text> : null}
      </HStack>
      {customDomain.boundAtText ? (
        <Text color="secondary">{customDomain.boundAtText}</Text>
      ) : null}
      {customDomain.dnsCnameName && customDomain.dnsCnameValue
        && customDomain.dnsTxtName && customDomain.dnsTxtValue ? (
          <VStack gap={3}>
            <Heading level={3}>{text.adminCustomDomainDnsTitle}</Heading>
            {recordRow(
              text.adminCustomDomainCnameLabel,
              customDomain.dnsCnameName, customDomain.dnsCnameValue,
            )}
            {recordRow(
              text.adminCustomDomainTxtLabel,
              customDomain.dnsTxtName, customDomain.dnsTxtValue,
            )}
          </VStack>
        ) : null}
      {customDomain.guidanceText ? (
        <Text color="secondary">{customDomain.guidanceText}</Text>
      ) : null}
      <TextInput
        label={text.adminCustomDomainHostnameLabel}
        placeholder={bound && customDomain.hostname
          ? customDomain.hostname : text.adminCustomDomainHostnamePlaceholder}
        value={hostname}
        width="100%"
        onChange={setHostname}
      />
      <HStack gap={2} wrap="wrap">
        <SaveButton
          label={bound ? text.adminCustomDomainRebindLabel : text.adminCustomDomainBindLabel}
          savedLabel={text.adminSavedText}
          isDisabled={!hostname.trim()}
          onSave={() => {
            void runAdmin(ctx, 'GuildAdminCustomDomainBindMutation',
              { slug: ctx.slug, hostname: hostname.trim() }, 'bindGuildCustomDomain');
          }}
        />
        {customDomain.status === 'PENDING' ? (
          <Button
            label={text.adminCustomDomainVerifyLabel}
            variant="secondary"
            size="md"
            onClick={() => {
              void runAdmin(ctx, 'GuildAdminCustomDomainVerifyMutation',
                { slug: ctx.slug }, 'verifyGuildCustomDomain');
            }}
          />
        ) : null}
        {bound ? (
          <ConfirmButton
            label={text.adminCustomDomainRemoveLabel}
            confirmLabel={ctx.confirmLabel}
            onConfirm={() => {
              void runAdmin(ctx, 'GuildAdminCustomDomainRemoveMutation',
                { slug: ctx.slug }, 'removeGuildCustomDomain');
            }}
          />
        ) : null}
      </HStack>
    </AdminSection>
  );
}

function SettingsTab({ ctx }: { ctx: AdminCtx }) {
  const data = ctx.data;
  const text = ctx.text;
  const [webhook, setWebhook] = useState('');
  const [guildId, setGuildId] = useState(data.discordGuildId || '');
  const [reminderOffsets, setReminderOffsets] = useState<number[]>(
    Array.isArray(data.reminderOffsets) ? data.reminderOffsets : [10],
  );
  const [reminderText, setReminderText] = useState(data.reminderCustomText || '');
  const [wlHideBranding, setWlHideBranding] = useState(!!data.whiteLabelHideBranding);
  const [wlAccent, setWlAccent] = useState(data.ogAccent || '');
  const [wlSuffix, setWlSuffix] = useState(data.ogTitleSuffix || '');
  const premiumLocked = data.premium?.__typename === 'GuildAdminPremiumLocked'
    ? data.premium : null;

  return (
    <VStack gap={5}>
      <AdminSection title={text.adminDiscordTitle}>
        <TextInput
          label={text.adminWebhookLabel}
          placeholder={data.reminderWebhookSet
            ? text.adminWebhookSetText : text.adminWebhookUnsetText}
          value={webhook}
          width="100%"
          onChange={setWebhook}
        />
        <Text color="secondary">{text.adminWebhookHint}</Text>
        <TextInput
          label={text.adminGuildIdLabel}
          placeholder={text.adminGuildIdUnboundText}
          value={guildId}
          width="100%"
          onChange={setGuildId}
        />
        <HStack gap={2} wrap="wrap">
          <SaveButton
            label={text.adminSaveLabel}
            savedLabel={text.adminSavedText}
            onSave={() => {
              void runAdmin(ctx, 'GuildAdminPageDiscordMutation', {
                slug: ctx.slug,
                input: { webhook: webhook || undefined, discordGuildId: guildId },
              }, 'updateGuildDiscord');
            }}
          />
          {data.reminderWebhookSet ? (
            <ConfirmButton
              label={text.adminWebhookClearLabel}
              confirmLabel={ctx.confirmLabel}
              onConfirm={() => {
                setWebhook('');
                void runAdmin(ctx, 'GuildAdminPageDiscordMutation',
                  { slug: ctx.slug, input: { webhook: '' } }, 'updateGuildDiscord');
              }}
            />
          ) : null}
        </HStack>
        <FactRow label={text.adminGuildIdLabel} value={data.discordGuildId || text.adminGuildIdUnboundText} />
      </AdminSection>

      {premiumLocked ? (
        <PremiumLockedPanel ctx={ctx} premium={premiumLocked} />
      ) : (
        <AdminSection title={text.adminReminderTitle}>
          <VStack gap={2}>
            <Text color="secondary">{text.adminReminderOffsetsLabel}</Text>
            <HStack gap={4} wrap="wrap">
              {[60, 30, 10, 5].map((m) => (
                <CheckboxInput
                  key={m}
                  label={fill(text.adminReminderOffsetTemplate ?? '', { minutes: m })}
                  value={reminderOffsets.includes(m)}
                  onChange={(checked) => setReminderOffsets((prev) => (
                    checked ? [...prev, m] : prev.filter((x) => x !== m)
                  ))}
                />
              ))}
            </HStack>
          </VStack>
          <TextInput
            label={text.adminReminderCustomTextLabel}
            value={reminderText}
            width="100%"
            onChange={setReminderText}
          />
          <Text color="secondary">{text.adminReminderCustomTextHint}</Text>
          <SaveButton
            label={text.adminSaveLabel}
            savedLabel={text.adminSavedText}
            onSave={() => {
              void runAdmin(ctx, 'GuildAdminPageReminderMutation', {
                slug: ctx.slug, offsets: reminderOffsets, customText: reminderText,
              }, 'updateGuildReminderSettings');
            }}
          />
        </AdminSection>
      )}

      <AdminSection title={text.adminVisibilityTitle}>
        <Switch
          label={text.adminDevOnlyLabel}
          value={!!data.devOnly}
          onChange={(v) => {
            void runAdmin(ctx, 'GuildAdminPageVisibilityMutation',
              { slug: ctx.slug, v }, 'updateGuildVisibility');
          }}
        />
      </AdminSection>

      {!premiumLocked ? (
        <AdminSection title={text.adminWhiteLabelTitle}>
          <Switch
            label={text.adminHideBrandingLabel}
            description={text.adminHideBrandingHint}
            value={wlHideBranding}
            onChange={setWlHideBranding}
          />
          <VStack gap={2}>
            <Text color="secondary">{text.adminOgAccentLabel}</Text>
            <HStack gap={2} wrap="wrap">
              {(data.ogAccentOptions ?? []).map((o: Rec) => (
                <Button
                  key={o.key}
                  label={o.label}
                  variant={wlAccent === o.key ? 'primary' : 'secondary'}
                  size="md"
                  onClick={() => setWlAccent(wlAccent === o.key ? '' : o.key)}
                />
              ))}
            </HStack>
            {wlAccent ? <Tags items={[wlAccent]} /> : null}
          </VStack>
          <TextInput
            label={text.adminOgTitleSuffixLabel}
            value={wlSuffix}
            width="100%"
            onChange={setWlSuffix}
          />
          <Text color="secondary">{text.adminOgTitleSuffixHint}</Text>
          <SaveButton
            label={text.adminSaveLabel}
            savedLabel={text.adminSavedText}
            onSave={() => {
              void runAdmin(ctx, 'GuildAdminPageWhiteLabelMutation', {
                slug: ctx.slug,
                hideBranding: wlHideBranding,
                ogAccent: wlAccent,
                ogTitleSuffix: wlSuffix,
              }, 'updateGuildWhiteLabel');
            }}
          />
        </AdminSection>
      ) : null}

      <CustomDomainSection ctx={ctx} />
    </VStack>
  );
}
