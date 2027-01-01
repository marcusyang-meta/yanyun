// Combat report page: CombatReportPageQuery($slug, $groupingId,
// $encounterId) rendered in five tabs (overview / damage / buffs /
// casts / timeline). Locked/empty variants render their backend
// title+body; encounter switching rides ?encounter=. All copy and
// column labels are backend-served; numbers are data.
import { useState } from 'react';
import { ParentButton } from '../PersonalNavigation';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { useOperationQuery } from '../../lib/graphql';
import type { Viewer } from '../../lib/viewer';
import { LoadingRows, Page, SectionTitle, Tags } from '../shared';
import { LockedCard, guildBase, type Rec } from './common';

const fmtInt = (v: number) => Math.round(v).toLocaleString('en-US');

export function CombatReportPage({ viewer, slug, carId }: {
  viewer: Viewer;
  slug: string;
  carId: string;
}) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const encounterId = searchParams.get('encounter');
  const [tab, setTab] = useState('0');
  const { data, error, loading, refetch } = useOperationQuery<Rec>('CombatReportPageQuery', {
    slug, groupingId: carId, encounterId: encounterId ?? null,
  });
  const page: Rec | null = data?.combatReportPage ?? null;
  const backPath = `${guildBase(slug)}/car/${carId}`;

  const back = <ParentButton fallback={backPath} />;

  if (loading && !data) {
    return (
      <Page titleLeading={back} title={slug} contentWidth={960}>
        <LoadingRows />
      </Page>
    );
  }
  if (error || !page) {
    return (
      <Page titleLeading={back} title={error ? viewer.reportLoadErrorTitle : viewer.reportUnavailableTitle} subtitle={slug} contentWidth={960}>
        {error && <Button label={viewer.reportRetryLabel} onClick={refetch} />}
      </Page>
    );
  }

  if (page.__typename === 'GroupingCombatReportEmpty') {
    return (
      <Page titleLeading={back} title={page.title} contentWidth={880}>
        <Text color="secondary">{page.body}</Text>
      </Page>
    );
  }

  if (page.__typename !== 'GroupingCombatReportReady') {
    return (
      <Page titleLeading={back} title={page.title} contentWidth={880}>
        <LockedCard title={page.title} body={page.body} />
      </Page>
    );
  }

  const detail: Rec | null = page.detail ?? null;
  const encounters: Rec[] = page.encounters ?? [];
  const selectedId = encounterId ?? encounters[encounters.length - 1]?.id;
  const tabs = [
    page.tabOverviewLabel, page.tabDamageLabel, page.tabBuffsLabel,
    page.tabCastsLabel, page.tabTimelineLabel,
  ];
  const durationMs = detail ? Math.max(1, detail.durationMs ?? 1) : 1;
  const maxDps = detail
    ? Math.max(1, ...(detail.dpsSeries ?? []).map((p: Rec) => p.damage as number))
    : 1;

  return (
    <Page
      titleLeading={back}
      title={detail?.bossName ?? page.title}
      subtitle={detail
        ? [detail.resultText, detail.durationText, detail.startedAtText, detail.modelVersionText]
          .filter(Boolean).join(' · ')
        : page.title}
      contentWidth={960}
    >

      {encounters.length > 1 ? (
        <VStack gap={2}>
          <Text weight="semibold">{page.encountersTitle}</Text>
          <HStack gap={2} wrap="wrap">
            {encounters.map((row) => (
              <Button
                key={row.id}
                label={`${row.bossName} · ${row.startedAtText}`}
                variant={row.id === selectedId ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => navigate(`${backPath}/report?encounter=${row.id}`, { replace: true, state })}
              />
            ))}
          </HStack>
        </VStack>
      ) : null}

      {detail ? (
        <VStack gap={4}>
          <SegmentedControl
            label={page.tabOverviewLabel}
            value={tab}
            onChange={setTab}
            size="md"
            layout="hug"
          >
            {tabs.map((label, i) => (
              <SegmentedControlItem key={i} value={String(i)} label={label} />
            ))}
          </SegmentedControl>

          {tab === '0' ? (
            <VStack gap={3}>
              {(detail.overviewLines ?? []).length > 0 ? (
                <Tags items={detail.overviewLines} />
              ) : null}
              <List density="compact" hasDividers edge="outset">
                {(detail.partyRows ?? []).map((r: Rec, i: number) => (
                  <ListItem
                    key={i}
                    align="center"
                    label={(
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Text weight="semibold">{r.playerName}</Text>
                        {r.memberName ? <Text color="secondary">{r.memberName}</Text> : null}
                        {r.guestTag ? <Tags items={[r.guestTag]} /> : null}
                      </HStack>
                    )}
                    endContent={(
                      <HStack gap={3} vAlign="center">
                        <Text color="secondary" hasTabularNumbers>
                          {detail.colTotal} {fmtInt(r.total ?? 0)}
                        </Text>
                        <Text color="secondary" hasTabularNumbers>
                          {detail.colActivity} {r.activityPctText}
                        </Text>
                        <Text weight="semibold" hasTabularNumbers>
                          {detail.colDps} {r.dpsText}
                        </Text>
                        <Text color="secondary" hasTabularNumbers>
                          {detail.colRdps} {r.rdpsText}
                        </Text>
                        <Text color="secondary" hasTabularNumbers>
                          {detail.colRShare} {r.rSharePctText}
                        </Text>
                      </HStack>
                    )}
                  />
                ))}
              </List>
              {detail.activityNote ? (
                <Text type="supporting" color="secondary">{detail.activityNote}</Text>
              ) : null}
              {detail.rdpsNote ? (
                <Text type="supporting" color="secondary">{detail.rdpsNote}</Text>
              ) : null}
            </VStack>
          ) : null}

          {tab === '1' ? (
            <VStack gap={4}>
              {(detail.skillTables ?? []).map((table: Rec, ti: number) => (
                <VStack key={ti} gap={2}>
                  <Heading level={3}>{table.playerName}</Heading>
                  <List density="compact" hasDividers edge="outset">
                    {(table.rows ?? []).map((r: Rec, i: number) => (
                      <ListItem
                        key={i}
                        align="center"
                        label={<Text weight="semibold" maxLines={1}>{r.skillName}</Text>}
                        endContent={(
                          <HStack gap={3} vAlign="center">
                            <Text color="secondary" hasTabularNumbers>
                              {detail.colTotal} {fmtInt(r.total ?? 0)}
                            </Text>
                            <Text color="secondary" hasTabularNumbers>
                              {detail.colCasts} {r.casts}
                            </Text>
                            <Text color="secondary" hasTabularNumbers>
                              {detail.colHits} {r.hits}
                            </Text>
                            <Text color="secondary" hasTabularNumbers>
                              {detail.colAvg} {r.avgText}
                            </Text>
                            <Text color="secondary" hasTabularNumbers>
                              {detail.colCrit} {r.critPctText}
                            </Text>
                            <Text color="secondary" hasTabularNumbers>
                              {detail.colSpec} {r.specPctText}
                            </Text>
                            <Text color="secondary" hasTabularNumbers>
                              {detail.colMax} {fmtInt(r.maxHit ?? 0)}
                            </Text>
                            <Text weight="semibold" hasTabularNumbers>
                              {detail.colDps} {r.dpsText}
                            </Text>
                            <Text color="secondary" hasTabularNumbers>
                              {detail.colShare} {r.sharePctText}
                            </Text>
                          </HStack>
                        )}
                      />
                    ))}
                  </List>
                </VStack>
              ))}
            </VStack>
          ) : null}

          {tab === '2' ? (
            <VStack gap={3}>
              {(detail.buffRows ?? []).map((r: Rec, i: number) => {
                const covered = (r.intervals ?? []).reduce(
                  (sum: number, iv: Rec) => sum + Math.max(0, iv.endMs - iv.startMs), 0,
                );
                return (
                  <Card key={i} padding={4} elevation="low">
                    <VStack gap={2}>
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Text weight="semibold">{r.buffName}</Text>
                        {r.applierName ? (
                          <Text color="secondary">{detail.colApplier} {r.applierName}</Text>
                        ) : null}
                        {r.targetName ? (
                          <Text color="secondary">{detail.colTarget} {r.targetName}</Text>
                        ) : null}
                        {r.multiplierText ? <Tags items={[r.multiplierText]} /> : null}
                        <StackItem size="fill" />
                        <Text color="secondary" hasTabularNumbers>
                          {detail.colUptime} {r.uptimePctText}
                        </Text>
                      </HStack>
                      <ProgressBar
                        label={`${detail.colUptime} ${r.uptimePctText}`}
                        value={Math.min(covered, durationMs)}
                        max={durationMs}
                        isLabelHidden
                      />
                    </VStack>
                  </Card>
                );
              })}
            </VStack>
          ) : null}

          {tab === '3' ? (
            <VStack gap={3}>
              {detail.castsLocalTitle ? (
                <SectionTitle title={detail.castsLocalTitle} />
              ) : null}
              <List density="compact" hasDividers edge="outset">
                {(detail.castRows ?? []).map((r: Rec, i: number) => (
                  <ListItem
                    key={i}
                    align="center"
                    startContent={(
                      <Text color="secondary" hasTabularNumbers textWrap="nowrap">{r.timeText}</Text>
                    )}
                    label={<Text weight="semibold" maxLines={1}>{r.playerName}</Text>}
                    endContent={<Text color="secondary">{r.skillName}</Text>}
                  />
                ))}
              </List>
            </VStack>
          ) : null}

          {tab === '4' ? (
            <VStack gap={3}>
              {detail.timelineTitle ? <SectionTitle title={detail.timelineTitle} /> : null}
              <List density="compact" hasDividers edge="outset">
                {(detail.dpsSeries ?? []).map((p: Rec) => (
                  <ListItem
                    key={p.second}
                    align="center"
                    startContent={(
                      <Text color="secondary" hasTabularNumbers textWrap="nowrap">
                        {p.second}s
                      </Text>
                    )}
                    label={(
                      <ProgressBar
                        label={`${p.second}s · ${fmtInt(p.damage ?? 0)}`}
                        value={p.damage ?? 0}
                        max={maxDps}
                        isLabelHidden
                      />
                    )}
                    endContent={(
                      <Text hasTabularNumbers>{fmtInt(p.damage ?? 0)}</Text>
                    )}
                  />
                ))}
              </List>
            </VStack>
          ) : null}
        </VStack>
      ) : null}
    </Page>
  );
}
