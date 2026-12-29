// Guild home sections beyond the car list: allies and the insights
// board. Each section owns its query, renders exactly the variant
// the server composed (locked types, absent action objects), and
// refetches after mutations. All copy is backend-served;
// composition is the permission verdict.
import { useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { List, ListItem } from '@astryxdesign/core/List';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import { useOperationQuery } from '../../lib/graphql';
import { ErrorBanner, LoadingRows, SectionTitle, StatusLine } from '../shared';
import {
  LockedCard, NoticeBanner, SelectField, runMutation, useNotice, type Rec,
} from './common';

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
