// Team section: car list grouped by day (v2 GuildPage rows — fixed
// time/type column, title + status line, occupancy column), type
// filter tabs, week navigation, cross-car advice, week share image,
// and the create-car entry. Data: ViewerGuildGroupingsQuery($slug,
// $tab); live push refetches. All copy is backend-served.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { ChevronRightIcon, PlusIcon } from '@heroicons/react/24/outline';
import { useOperationQuery } from '../../lib/graphql';
import { fill, fmtTime, getWeekRange, parseStartsAt, weekRangeLabel } from '../../lib/format';
import { avatarToneClass } from '../avatarTone';
import { ErrorBanner, LoadingRows, StatusLine, useCompact } from '../shared';
import { CarForm } from './CarForm';
import {
  LockedCard, NoticeBanner, guildBase, shareCardImage, useGuildLiveRefetch, useNotice,
  type Rec,
} from './common';

const TABS = ['ALL', 'ACTIVITY', 'TALENT', 'RACE', 'TOWER', 'EXPLORE'] as const;
type TabKey = typeof TABS[number];

export function CarList({ slug, defaultNickname, unknownErrorText }: {
  slug: string;
  defaultNickname: string;
  unknownErrorText: string;
}) {
  const navigate = useNavigate();
  const isCompact = useCompact();
  const [tab, setTab] = useState<TabKey>('ALL');
  const [weekOffset, setWeekOffset] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const { notice, show } = useNotice();

  const { data, error, loading, refetch } = useOperationQuery<Rec>(
    'ViewerGuildGroupingsQuery', { slug, tab },
  );
  useGuildLiveRefetch(slug, refetch);

  const page: Rec | null = data?.viewer?.guild?.groupings ?? null;
  const unknown = data?.viewer?.commonUnknownErrorText ?? unknownErrorText;

  const sections = useMemo(() => {
    if (!page) return [];
    const all: Rec[] = page.groupings ?? [];
    const { start, end } = getWeekRange(weekOffset);
    const events = all.filter((e) => {
      // No start time: listed in every week (legacy semantics). A
      // start time that will not parse is excluded from every week.
      if (!e.startsAt) return true;
      const d = parseStartsAt(e.startsAt);
      if (!d) return false;
      return d >= start && d < end;
    });
    const dated: Array<{ e: Rec; d: Date }> = [];
    const undated: Rec[] = [];
    for (const e of events) {
      if (!e.startsAt) { undated.push(e); continue; }
      const d = parseStartsAt(e.startsAt);
      if (d) dated.push({ e, d });
    }
    dated.sort((a, b) => a.d.getTime() - b.d.getTime());
    const out: Array<{ key: string; header: string; items: Rec[] }> = [];
    for (const { e, d } of dated) {
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const last = out[out.length - 1];
      if (last && last.key === key) { last.items.push(e); continue; }
      out.push({
        key,
        header: fill(page.dayGroupHeaderTemplate ?? '', {
          month: d.getMonth() + 1,
          day: d.getDate(),
          weekday: (page.weekdayNames ?? [])[d.getDay()] ?? '',
        }),
        items: [e],
      });
    }
    if (undated.length) out.push({ key: 'undated', header: page.undatedGroupLabel ?? '', items: undated });
    return out;
  }, [page, weekOffset]);

  const eventCount = sections.reduce((n, s) => n + s.items.length, 0);

  if (loading && !data) return <LoadingRows />;
  if (error || !page) return <ErrorBanner title={unknown} />;

  const tabLabel: Record<string, string> = {
    ALL: page.tabAllLabel, ACTIVITY: page.tabActivityLabel, TALENT: page.tabTalentLabel,
    RACE: page.tabRaceLabel, TOWER: page.tabTowerLabel, EXPLORE: page.tabExploreLabel,
  };
  const typeShort: Record<string, string> = {
    ACTIVITY: page.typeShortActivity, TALENT: page.typeShortTalent, RACE: page.typeShortRace,
    TOWER: page.typeShortTower, GATHER: page.typeShortGather, EXPLORE: page.typeShortCoopExplore,
  };
  const advice: Rec | null = page.crossCarAdvice ?? null;

  const shareWeekImage = async () => {
    const baseUrl = page.weekShareImageUrl;
    if (!baseUrl) return;
    const { start, end } = getWeekRange(weekOffset);
    const sep = baseUrl.includes('?') ? '&' : '?';
    const imageUrl = `${baseUrl}${sep}from=${Math.floor(start.getTime() / 1000)}&to=${Math.floor(end.getTime() / 1000)}`;
    await shareCardImage({
      imageUrl,
      shareText: `${page.weekShareText} ${page.weekShareUrl}`,
      linkUrl: page.weekShareUrl,
      copiedText: page.weekShareImageCopied,
      savedText: page.weekShareImageSaved,
      failedText: page.weekShareImageFailed,
      manualText: page.weekCopyFailedManual,
      show,
    });
  };

  return (
    <VStack gap={4}>
      <NoticeBanner notice={notice} />

      <HStack gap={3} wrap="wrap" vAlign="center">
        <SegmentedControl
          label={tabLabel.ALL}
          value={tab}
          onChange={(v) => { setTab(v as TabKey); setWeekOffset(0); }}
          size="md"
          layout={isCompact ? 'fill' : 'hug'}
        >
          {TABS.map((t) => (
            <SegmentedControlItem key={t} value={t} label={tabLabel[t]} />
          ))}
        </SegmentedControl>
        <StackItem size="fill" />
        {page.weekShareImageUrl ? (
          <Button
            label={page.weekShareImageLabel}
            variant="secondary"
            size="md"
            onClick={() => { void shareWeekImage(); }}
          />
        ) : null}
        <Button
          label={page.newCarLabel}
          variant="primary"
          size="md"
          icon={<Icon icon={PlusIcon} size="sm" />}
          onClick={() => setShowForm(true)}
        />
      </HStack>

      <HStack gap={2} vAlign="center" hAlign="center">
        <Button label="‹" variant="ghost" size="md" onClick={() => setWeekOffset((w) => w - 1)} />
        <Text weight="semibold" hasTabularNumbers>
          {fill(page.weekHeaderTemplate ?? '', { range: weekRangeLabel(weekOffset), count: eventCount })}
        </Text>
        <Button label="›" variant="ghost" size="md" onClick={() => setWeekOffset((w) => w + 1)} />
      </HStack>

      {advice?.__typename === 'SchedulingAdviceLocked' ? (
        <LockedCard title={advice.lockedTitle} body={advice.lockedBody} />
      ) : advice && ((advice.conflicts ?? []).length > 0 || (advice.moves ?? []).length > 0) ? (
        <VStack gap={2}>
          <Heading level={3}>{advice.title}</Heading>
          {(advice.conflicts ?? []).map((c: Rec) => (
            <Text key={c.discordId} color="secondary">{c.text}</Text>
          ))}
          {(advice.moves ?? []).map((m: Rec, i: number) => (
            <Text key={i} color="secondary">{m.text}</Text>
          ))}
        </VStack>
      ) : null}

      {eventCount === 0 ? (
        <EmptyState
          title={page.emptyInteractiveText}
          actions={(
            <Button
              label={page.newCarLabel}
              variant="primary"
              size="md"
              onClick={() => setShowForm(true)}
            />
          )}
        />
      ) : sections.map((sec) => (
        <List
          key={sec.key}
          density="balanced"
          hasDividers
          edge="outset"
          header={<Heading level={2}>{sec.header}</Heading>}
        >
          {sec.items.map((e) => {
            const open = e.status === 'open';
            return (
              <ListItem
                key={e.id}
                align="center"
                onClick={() => navigate(`${guildBase(slug)}/car/${e.id}`)}
                startContent={(
                  <HStack gap={2} vAlign="center">
                    <Avatar
                      name={page.sealText}
                      shape="rounded"
                      size="sm"
                      tooltip={false}
                      className={avatarToneClass(String(e.id))}
                    />
                    <VStack gap={0} width={56}>
                      <Text weight="semibold" hasTabularNumbers textWrap="nowrap">
                        {e.startsAt ? fmtTime(e.startsAt) : ''}
                      </Text>
                      <Text type="supporting" color="secondary" textWrap="nowrap">
                        {typeShort[e.type] ?? e.type}
                      </Text>
                    </VStack>
                  </HStack>
                )}
                label={(
                  <VStack gap={0}>
                    <Text weight="semibold" color={open ? 'primary' : 'secondary'} maxLines={1}>
                      {e.title}
                    </Text>
                    {e.startTimeText ? (
                      <Text weight="bold" hasTabularNumbers maxLines={1}>
                        {e.startTimeText}
                      </Text>
                    ) : null}
                    <StatusLine
                      variant={open ? 'success' : 'neutral'}
                      label={open ? page.statusOpenLabel : e.status}
                      meta={e.dungeon?.name ?? undefined}
                    />
                  </VStack>
                )}
                endContent={(
                  <HStack gap={isCompact ? 2 : 3} vAlign="center">
                    <Text weight="semibold" hasTabularNumbers textWrap="nowrap">
                      {fill(page.peopleTemplate ?? '', { occupied: e.occupiedCount, max: e.maxSlots })}
                    </Text>
                    <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
                  </HStack>
                )}
              />
            );
          })}
        </List>
      ))}

      {showForm ? (
        <CarForm
          slug={slug}
          mode="create"
          text={{ ...page, unknownErrorText: unknown }}
          defaultType={tab === 'ALL' ? 'ACTIVITY' : tab}
          defaultNickname={defaultNickname}
          templates={page.groupingTemplates ?? []}
          onTemplatesChanged={refetch}
          onClose={() => setShowForm(false)}
          onDone={() => { setShowForm(false); refetch(); }}
        />
      ) : null}
    </VStack>
  );
}
