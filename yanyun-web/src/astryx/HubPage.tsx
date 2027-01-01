import { ParentButton, usePersonalLink } from './PersonalNavigation';
// Hub surface: what / renders signed out — the landing page
// (login card + feature cards + the public recruit directory).
// Signed in, / is the personal home (PersonalHomePage, marcus
// ruling 2026-12-31); the recruit sections below are shared with
// the recruit directory only. All copy is backend-served via
// AppViewerQuery; composition (whether an application section
// exists) is the server's — this page renders exactly what was
// composed.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { personalLoginReturn } from '../lib/loginReturn';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Token } from '@astryxdesign/core/Token';
import { ChevronRightIcon } from '@heroicons/react/24/outline';
import { effectiveLocaleTag } from '../lib/locale';
import { useLobbyLive } from './guild/common';
import type { Ride } from './LobbyPage';
import { executeOperation, useOperationQuery } from '../lib/graphql';
import type { HomeRecruit, RecruitGuild, Viewer } from '../lib/viewer';
import { GuildMark } from './GuildMark';
import { hostGuildSlug } from '../lib/hostGuild';
import { Page, PERSONAL_TAB_WIDTH, SectionTitle } from './shared';

export function loginHref(returnTo: string): string {
  return `/auth/discord/login?returnTo=${encodeURIComponent(returnTo || '/')}`;
}

/** The Discord login card, shared by the landing page and the gate. */
export function LoginCard({ viewer, returnTo }: { viewer: Viewer; returnTo: string }) {
  return (
    <Card padding={5} elevation="low">
      <VStack gap={3} hAlign="center">
        <Heading level={2}>{viewer.loginCardTitle}</Heading>
        <Text color="secondary" justify="center">
          {viewer.loginCardBody1}
          <br />
          {viewer.loginCardBody2}
        </Text>
        <Button
          label={viewer.loginButtonLabel}
          variant="primary"
          size="lg"
          href={loginHref(returnTo)}
        />
        <Text type="supporting" color="secondary" justify="center">
          {viewer.loginPrivacyText}
        </Text>
      </VStack>
    </Card>
  );
}

/** Login gate for member routes when viewer.user is null. */
export function LoginGate({ viewer, returnTo, guild, directory, title }: { viewer: Viewer; returnTo: string; guild?: boolean; directory?: boolean; title?: string }) {
  const navigate = useNavigate();
  return (
    <Page titleLeading={<ParentButton fallback="/" />} title={title ?? viewer.siteTitle} subtitle={guild ? viewer.commonGuildAccessText : viewer.siteSubtitle} contentWidth={directory ? PERSONAL_TAB_WIDTH : 640}>
      <LoginCard viewer={viewer} returnTo={returnTo} />
      {guild && !directory && <Button label={viewer.commonBackToHubLabel} variant="ghost" onClick={() =>
        hostGuildSlug() ? window.location.replace('https://yanyun.app/') : navigate('/', { replace: true })} />}
    </Page>
  );
}

export function HubPage({ viewer, onViewerChanged, title }: {
  title: string;
  viewer: Viewer;
  onViewerChanged: () => void;
}) {
  return viewer.user
    ? <NoGuildHub viewer={viewer} onViewerChanged={onViewerChanged} />
    : <Landing viewer={viewer} title={title} />;
}

export function emptyLobbyText() {
  return effectiveLocaleTag().startsWith('zh') ? '暂无即将发车的公开车队' : 'No upcoming public squads';
}

function Landing({ viewer, title }: { viewer: Viewer; title: string }) {
  const { search } = useLocation();
  const navigate = usePersonalLink();
  const { data, error, refetch } = useOperationQuery<{ lobbyRides: Ride[] }>('LobbyQuery', { mine: false });
  const ride = data?.lobbyRides[0];
  useLobbyLive(refetch, ride?.departure);
  const time = ride && new Date(ride.departure * 1000).toLocaleString(effectiveLocaleTag(), {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  const detail = error ? viewer.commonUnknownErrorText
    : ride ? `${ride.title} · ${time} · ${ride.occupied}/${ride.capacity}`
    : data ? emptyLobbyText() : null;
  const features = [
    { title: viewer.landingGroupingTitle, body: viewer.landingGroupingBody },
    { title: viewer.landingReminderTitle, body: viewer.landingReminderBody },
    { title: viewer.landingDexTitle, body: viewer.landingDexBody },
  ];
  return (
    <Page title={title} subtitle={viewer.siteSubtitle} contentWidth={PERSONAL_TAB_WIDTH}>
      <LoginCard viewer={viewer} returnTo={personalLoginReturn(search)} />
      <List>
        <ListItem align="center" onClick={() => navigate('/?tab=lobby')}
          label={<VStack gap={1}>
            <Text weight="semibold">{viewer.personalNavFindLabel}</Text>
            {detail && <Text type="supporting" color="secondary">{detail}</Text>}
          </VStack>}
          endContent={<Icon icon={ChevronRightIcon} size="sm" color="inherit" />} />
      </List>
      <VStack gap={4}>
        <SectionTitle title={viewer.landingFeaturesTitle} />
        <Grid columns={{ minWidth: 196, max: 3 }} gap={3}>
          {features.map((feature) => (
            <Card key={feature.title} padding={4} elevation="low">
              <VStack gap={2}>
                <Heading level={3}>{feature.title}</Heading>
                <Text color="secondary">{feature.body}</Text>
              </VStack>
            </Card>
          ))}
        </Grid>
      </VStack>
      <RecruitSections viewer={viewer} onViewerChanged={() => {}} />
    </Page>
  );
}

// Signed in, no guilds yet: onboarding only. No "my guilds"
// heading or list — there is nothing to pick, and once a guild
// exists / lands in it directly. The ways in are creating a guild
// or applying through the recruit directory below.
function NoGuildHub({ viewer, onViewerChanged }: {
  viewer: Viewer;
  onViewerChanged: () => void;
}) {
  const navigate = useNavigate();
  return (
    <Page title={viewer.siteTitle} subtitle={viewer.siteSubtitle} contentWidth={960}>
      <EmptyState
        title={viewer.pickerEmptyTitle}
        description={viewer.pickerEmptyBody}
        actions={(
          <Button
            label={viewer.pickerCreateGuildLabel}
            variant="primary"
            size="md"
            onClick={() => navigate('/create')}
          />
        )}
      />
      <RecruitSections viewer={viewer} onViewerChanged={onViewerChanged} />
    </Page>
  );
}

// Give details a history entry so Back returns to the directory first.
// Never infer eligibility from the URL: only a composed section can render.
export function RecruitPage({ viewer, onViewerChanged }: {
  viewer: Viewer;
  onViewerChanged: () => void;
}) {
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const slug = new URLSearchParams(search).get('guild');
  const section = viewer.homeRecruit;
  const guild = section.guilds.find((g) => g.slug === slug);
  const fallback = slug ? '/recruit' : viewer.user ? '/?tab=guilds' : '/';
  const origin = viewer.guilds.find((g) => g.slug === state?.fromGuild);
  const destination = slug ? section.directoryTitle
    : origin?.name ?? (viewer.user ? viewer.pickerMyGuildsLabel : viewer.siteTitle);
  return (
    <Page titleLeading={<ParentButton fallback={fallback} />} title={section.directoryTitle} contentWidth={960}>
      {guild?.myApplicationSection ? (
        <Card key={guild.slug} padding={5} elevation="low">
          <ApplicationBlock viewer={viewer} guild={guild} onViewerChanged={onViewerChanged} />
        </Card>
      ) : slug || !section.guilds.length ? (
        <EmptyState title={slug && !viewer.user ? section.homeLoginHint : section.homeBody}
          actions={<Button label={destination} variant="secondary" size="md" onClick={() => {
            if (state?.personalLink && (slug || !state.fromHome)) navigate(-1);
            else navigate(fallback, { replace: true });
          }} />} />
      ) : (
        <RecruitSections viewer={viewer} onViewerChanged={onViewerChanged}
          openDetail={(key) => navigate(`/recruit?guild=${encodeURIComponent(key)}`, {
            state: { personalLink: true, fromHome: !!state?.fromHome },
          })} />
      )}
    </Page>
  );
}

export function RecruitSections({ viewer, onViewerChanged, openDetail }: {
  openDetail?: (slug: string) => void;
  viewer: Viewer;
  onViewerChanged: () => void;
}) {
  const section: HomeRecruit = viewer.homeRecruit;
  const [openKey, setOpenKey] = useState<string | null>(null);
  if (!section) return null;
  const guilds = section.guilds ?? [];
  if (guilds.length === 0) return null;

  const toggle = (key: string) => setOpenKey((prev) => (prev === key ? null : key));

  return (
    <>
      {guilds.length > 0 && (
        <VStack gap={4}>
          {openDetail ? <Text color="secondary">{section.homeBody}</Text>
            : <SectionTitle title={section.directoryTitle} subtitle={section.homeBody} />}
          <List density="balanced" hasDividers edge="outset">
            {guilds.map((guild) => {
              const application = guild.myApplicationSection?.application ?? null;
              const clickable = !!guild.myApplicationSection;
              return (
                <ListItem
                  key={guild.slug}
                  onClick={clickable ? () => openDetail ? openDetail(guild.slug) : toggle(`guild:${guild.slug}`) : undefined}
                  align="center"
                  startContent={(
                    <GuildMark name={guild.name} src={guild.avatarUrl} />
                  )}
                  label={(
                    <VStack gap={1}>
                      <Text weight="semibold" maxLines={1}>{guild.name}</Text>
                      {!application && guild.slogan
                        ? <Text color="secondary" maxLines={1}>{guild.slogan}</Text>
                        : null}
                    </VStack>
                  )}
                  endContent={(
                    <HStack gap={3} vAlign="center">
                      {application ? <Token label={application.statusLabel} size="md" /> : null}
                      {clickable ? <Icon icon={ChevronRightIcon} size="sm" color="secondary" /> : null}
                    </HStack>
                  )}
                />
              );
            })}
          </List>
          {guilds
            .filter((guild) => openKey === `guild:${guild.slug}` && guild.myApplicationSection)
            .map((guild) => (
              <Card key={guild.slug} padding={5} elevation="low">
                <ApplicationBlock
                  viewer={viewer}
                  guild={guild}
                  onViewerChanged={onViewerChanged}
                />
              </Card>
            ))}
          {!viewer.user && <Text color="secondary">{section.homeLoginHint}</Text>}
        </VStack>
      )}
    </>
  );
}

function ApplicationBlock({ viewer, guild, onViewerChanged }: {
  viewer: Viewer;
  guild: RecruitGuild;
  onViewerChanged: () => void;
}) {
  const section = viewer.homeRecruit;
  const application = guild.myApplicationSection?.application ?? null;
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The apply form shows with no application yet, or after a rejection
  // (the backend allows a fresh application then).
  const showApplyForm = !application || application.status === 'REJECTED';

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await executeOperation<{ applyToGuild: { ok: boolean; error: string | null } }>(
        'HomeRecruitSectionApplyMutation',
        { slug: guild.slug, message: message || undefined },
      );
      if (data.applyToGuild.ok) {
        setMessage('');
        onViewerChanged();
      } else {
        setError(data.applyToGuild.error || viewer.commonUnknownErrorText);
      }
    } catch {
      setError(viewer.commonUnknownErrorText);
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={4}>
      <Heading level={3}>{guild.name}</Heading>
      {error ? <Banner status="error" title={error} /> : null}
      {application && (
        <VStack gap={2}>
          <SectionTitle title={section.myApplicationTitle} />
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text weight="semibold">{application.applicantName}</Text>
            <Token label={application.statusLabel} size="md" />
            <Text type="supporting" color="secondary">{application.createdAtText}</Text>
            {application.reviewedAtText ? (
              <Text type="supporting" color="secondary">
                {`${application.reviewedByName ?? ''} · ${application.reviewedAtText}`}
              </Text>
            ) : null}
          </HStack>
          {application.message ? <Text>{application.message}</Text> : null}
          {application.status === 'PENDING' && <Text color="secondary">{section.pendingHint}</Text>}
          {application.status === 'APPROVED' && <Text>{section.approvedNextStepText}</Text>}
          {application.status === 'REJECTED' && <Text color="secondary">{section.rejectedHint}</Text>}
        </VStack>
      )}
      {showApplyForm && (
        <VStack gap={3}>
          <SectionTitle title={section.applySectionTitle} />
          <TextArea
            label={section.messageLabel}
            placeholder={section.messagePlaceholder}
            value={message}
            onChange={setMessage}
            maxLength={200}
            rows={3}
            width="100%"
          />
          <HStack gap={0} hAlign="start">
            <Button
              label={busy ? section.submittingLabel : section.submitLabel}
              variant="primary"
              size="md"
              isLoading={busy}
              isDisabled={busy}
              onClick={() => { void submit(); }}
            />
          </HStack>
        </VStack>
      )}
    </VStack>
  );
}
