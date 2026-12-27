// Hub surface: what / renders when no guild is selected. Logged
// out it is the landing page (login card + feature cards + the
// public recruit directory); logged in with no guilds yet it is
// onboarding (empty state + create + the recruit directory to
// apply into). A member with guilds never sees this page: / lands
// them in their last selected guild and the header switcher covers
// changing guilds, so there is no guild-picker list here anymore
// (marcus ruling 2026-12-27). All copy is backend-served via
// AppViewerQuery; composition (whether an application section
// exists) is the server's — this page renders exactly what was
// composed.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Token } from '@astryxdesign/core/Token';
import { ChevronRightIcon } from '@heroicons/react/24/outline';
import { executeOperation } from '../lib/graphql';
import type { HomeRecruit, NewcomerEntry, RecruitGuild, Viewer } from '../lib/viewer';
import { GuildMark } from './GuildMark';
import { Page, SectionTitle, StatusLine } from './shared';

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
export function LoginGate({ viewer, returnTo }: { viewer: Viewer; returnTo: string }) {
  return (
    <Page title={viewer.siteTitle} subtitle={viewer.siteSubtitle} contentWidth={640}>
      <LoginCard viewer={viewer} returnTo={returnTo} />
    </Page>
  );
}

export function HubPage({ viewer, onViewerChanged }: {
  viewer: Viewer;
  onViewerChanged: () => void;
}) {
  return viewer.user
    ? <NoGuildHub viewer={viewer} onViewerChanged={onViewerChanged} />
    : <Landing viewer={viewer} />;
}

function Landing({ viewer }: { viewer: Viewer }) {
  const features = [
    { title: viewer.landingGroupingTitle, body: viewer.landingGroupingBody },
    { title: viewer.landingReminderTitle, body: viewer.landingReminderBody },
    { title: viewer.landingDexTitle, body: viewer.landingDexBody },
    { title: viewer.landingGearTitle, body: viewer.landingGearBody },
  ];
  return (
    <Page title={viewer.siteTitle} subtitle={viewer.siteSubtitle} contentWidth={960}>
      <LoginCard viewer={viewer} returnTo="/" />
      <VStack gap={4}>
        <SectionTitle title={viewer.landingFeaturesTitle} />
        <Grid columns={{ minWidth: 220, max: 4 }} gap={3}>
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

/**
 * The /recruit page: the recruit directory as its own destination,
 * reached from the guild switcher's join-other row. Members with
 * guilds land straight in a guild from /, so without this route
 * the directory (and applying to another guild) was unreachable
 * for them. Same sections as the hub, no new composition.
 */
export function RecruitPage({ viewer, onViewerChanged }: {
  viewer: Viewer;
  onViewerChanged: () => void;
}) {
  const section = viewer.homeRecruit;
  const empty = !section
    || ((section.guilds ?? []).length === 0 && (section.myNewcomer ?? []).length === 0);
  return (
    <Page title={viewer.pickerJoinOtherGuildLabel} contentWidth={960}>
      {empty && section ? (
        <EmptyState title={section.directoryTitle} description={section.homeBody} />
      ) : (
        <RecruitSections viewer={viewer} onViewerChanged={onViewerChanged} />
      )}
    </Page>
  );
}

/**
 * Recruit sections (Viewer.homeRecruit): newcomer entries (members)
 * above the open directory (not-yet-members, or anonymous read-only).
 * A section renders only when its composed list is non-empty. Detail
 * expands inline under the clicked row in this chunk. The expanded
 * detail is a Card, never an Astryx Section: Section is designed to
 * bleed out of a padded container (negative container-padding
 * margins, first/last-child block escapes), so in page flow it
 * overlaps the rows above/below and sticks out past the column.
 */
function RecruitSections({ viewer, onViewerChanged }: {
  viewer: Viewer;
  onViewerChanged: () => void;
}) {
  const section: HomeRecruit = viewer.homeRecruit;
  const [openKey, setOpenKey] = useState<string | null>(null);
  if (!section) return null;
  const guilds = section.guilds ?? [];
  const newcomer = section.myNewcomer ?? [];
  if (guilds.length === 0 && newcomer.length === 0) return null;

  const toggle = (key: string) => setOpenKey((prev) => (prev === key ? null : key));

  return (
    <>
      {newcomer.length > 0 && (
        <VStack gap={4}>
          <SectionTitle title={section.newcomerTitle} />
          <List density="balanced" hasDividers edge="outset">
            {newcomer.map((entry) => (
              <ListItem
                key={entry.slug}
                onClick={() => toggle(`newcomer:${entry.slug}`)}
                align="center"
                startContent={(
                  <GuildMark name={entry.guildName} src={entry.avatarUrl} />
                )}
                label={(
                  <VStack gap={1}>
                    <Text weight="semibold" maxLines={1}>{entry.guildName}</Text>
                    <Text color="secondary" maxLines={1}>{newcomerLine(section, entry)}</Text>
                  </VStack>
                )}
                endContent={<Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
              />
            ))}
          </List>
          {newcomer
            .filter((entry) => openKey === `newcomer:${entry.slug}`)
            .map((entry) => (
              <Card key={entry.slug} padding={5} elevation="low">
                <NewcomerDetail section={section} entry={entry} />
              </Card>
            ))}
        </VStack>
      )}

      {guilds.length > 0 && (
        <VStack gap={4}>
          <SectionTitle title={section.directoryTitle} subtitle={section.homeBody} />
          <List density="balanced" hasDividers edge="outset">
            {guilds.map((guild) => {
              const application = guild.myApplicationSection?.application ?? null;
              const clickable = !!guild.myApplicationSection;
              return (
                <ListItem
                  key={guild.slug}
                  onClick={clickable ? () => toggle(`guild:${guild.slug}`) : undefined}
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

function newcomerLine(section: HomeRecruit, entry: NewcomerEntry): string {
  if (entry.checklist) return `${section.checklistTitle} · ${entry.checklist.progressText}`;
  if (entry.myPairings && entry.myPairings.length > 0) {
    return `${section.myPairingsTitle} · ${entry.myPairings[0].statusLabel}`;
  }
  return '';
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

function NewcomerDetail({ section, entry }: { section: HomeRecruit; entry: NewcomerEntry }) {
  return (
    <VStack gap={4}>
      <Heading level={3}>{entry.guildName}</Heading>
      {entry.checklist && (
        <VStack gap={3}>
          <SectionTitle title={section.checklistTitle} subtitle={entry.checklist.progressText} />
          {entry.checklist.items.map((item) => (
            <HStack key={item.key} gap={3} vAlign="start">
              <StackItem size="fill">
                <VStack gap={0}>
                  <Text weight="semibold">{item.label}</Text>
                  <Text type="supporting" color="secondary">{item.hint}</Text>
                </VStack>
              </StackItem>
              <StatusLine variant={item.done ? 'success' : 'neutral'} label={item.done ? '✓' : '○'} />
            </HStack>
          ))}
        </VStack>
      )}
      {entry.myPairings && entry.myPairings.length > 0 && (
        <VStack gap={3}>
          <SectionTitle title={section.myPairingsTitle} />
          {entry.myPairings.map((pairing) => (
            <HStack key={pairing.id} gap={2} vAlign="center" wrap="wrap">
              <Text type="supporting" color="secondary">{section.pairingMentorRoleLabel}</Text>
              <Text weight="semibold">{pairing.mentorName}</Text>
              <Text type="supporting" color="secondary">{section.pairingMenteeRoleLabel}</Text>
              <Text weight="semibold">{pairing.menteeName}</Text>
              <Token label={pairing.statusLabel} size="md" />
              <Text type="supporting" color="secondary">{pairing.createdAtText}</Text>
              {pairing.endedAtText
                ? <Text type="supporting" color="secondary">{pairing.endedAtText}</Text>
                : null}
            </HStack>
          ))}
        </VStack>
      )}
    </VStack>
  );
}
