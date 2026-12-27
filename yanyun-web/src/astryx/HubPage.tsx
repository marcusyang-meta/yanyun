// Hub surface: the platform home. Logged out it is the landing page
// (login card + feature cards + the public recruit directory); logged
// in it is the guild picker plus the recruit sections (my newcomer
// checklist/pairings and the open directory with applications). All
// copy is backend-served via AppViewerQuery; composition (which
// guilds, whether an application section exists) is the server's —
// this page renders exactly what was composed. Layout follows the v2
// preview's hub: two-line data rows in a capped column.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { Section } from '@astryxdesign/core/Section';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Token } from '@astryxdesign/core/Token';
import { ChevronRightIcon, PlusIcon } from '@heroicons/react/24/outline';
import { executeOperation } from '../lib/graphql';
import type { HomeRecruit, NewcomerEntry, RecruitGuild, Viewer } from '../lib/viewer';
import { avatarToneClass } from './avatarTone';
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
    ? <GuildPicker viewer={viewer} onViewerChanged={onViewerChanged} />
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

function GuildPicker({ viewer, onViewerChanged }: {
  viewer: Viewer;
  onViewerChanged: () => void;
}) {
  const navigate = useNavigate();
  return (
    <Page
      title={viewer.siteTitle}
      subtitle={viewer.siteSubtitle}
      contentWidth={960}
      action={(
        <Button
          label={viewer.pickerCreateGuildLabel}
          variant="primary"
          size="md"
          icon={<Icon icon={PlusIcon} size="sm" />}
          onClick={() => navigate('/create')}
        />
      )}
      showActionOnCompact
    >
      <VStack gap={4}>
        <SectionTitle title={viewer.pickerMyGuildsLabel} subtitle={viewer.pickerMyGuildsEnLabel} />
        {viewer.guilds.length === 0 ? (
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
        ) : (
          <>
            <List density="balanced" hasDividers edge="outset">
              {viewer.guilds.map((guild) => (
                <ListItem
                  key={guild.slug}
                  onClick={() => navigate(`/${guild.slug}`)}
                  align="center"
                  startContent={(
                    <Avatar
                      name={guild.name ?? viewer.siteSealText}
                      src={guild.avatarUrl ?? undefined}
                      shape="rounded"
                      size="md"
                      tooltip={false}
                      className={avatarToneClass(guild.slug)}
                    />
                  )}
                  label={(
                    <VStack gap={1}>
                      <Text weight="semibold" maxLines={1}>{guild.name}</Text>
                      {guild.slogan ? <Text color="secondary" maxLines={1}>{guild.slogan}</Text> : null}
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {`${guild.gameVersion} · ${guild.memberCount}`}
                      </Text>
                    </VStack>
                  )}
                  endContent={<Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
                />
              ))}
            </List>
            <HStack gap={0} hAlign="center">
              <Button
                label={viewer.pickerCreateGuildMoreLabel}
                variant="ghost"
                size="md"
                onClick={() => navigate('/create')}
              />
            </HStack>
          </>
        )}
      </VStack>
      <RecruitSections viewer={viewer} onViewerChanged={onViewerChanged} />
    </Page>
  );
}

/**
 * Recruit sections (Viewer.homeRecruit): newcomer entries (members)
 * above the open directory (not-yet-members, or anonymous read-only).
 * A section renders only when its composed list is non-empty. Detail
 * expands inline under the clicked row in this chunk.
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
                  <Avatar
                    name={entry.guildName}
                    shape="rounded"
                    size="md"
                    tooltip={false}
                    className={avatarToneClass(entry.slug)}
                  />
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
              <Section key={entry.slug} variant="section" padding={5}>
                <NewcomerDetail section={section} entry={entry} />
              </Section>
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
                    <Avatar
                      name={guild.name}
                      src={guild.avatarUrl ?? undefined}
                      shape="rounded"
                      size="md"
                      tooltip={false}
                      className={avatarToneClass(guild.slug)}
                    />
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
              <Section key={guild.slug} variant="section" padding={5}>
                <ApplicationBlock
                  viewer={viewer}
                  guild={guild}
                  onViewerChanged={onViewerChanged}
                />
              </Section>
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
