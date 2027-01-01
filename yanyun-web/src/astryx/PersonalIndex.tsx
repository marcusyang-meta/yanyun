import { accountGuilds } from '../../../packages/accountGuilds';
import { Button } from '@astryxdesign/core/Button';
import { Avatar } from '@astryxdesign/core/Avatar';
import { avatarToneClass } from './avatarTone';
import { useLobbyLive } from './guild/common';
import { useLocation } from 'react-router-dom';
import { GearQuick } from './gear/GearQuickRefs';
import { ParentButton, usePersonalLink } from './PersonalNavigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import {
  ArrowUpRightIcon, BookOpenIcon, CalendarDaysIcon, ChevronDownIcon, ChevronRightIcon,
  ChatBubbleLeftEllipsisIcon, Cog6ToothIcon, DocumentTextIcon, GiftIcon, NewspaperIcon,
} from '@heroicons/react/24/outline';
import { Card } from '@astryxdesign/core/Card';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { parseStartsAt } from '../lib/format';
import { useOperationQuery } from '../lib/graphql';
import { effectiveLocaleTag } from '../lib/locale';
import type { Viewer } from '../lib/viewer';
import { useSettingsHost } from './account/SettingsDialog';
import { Page, ErrorBanner, PERSONAL_TAB_WIDTH, SectionTitle } from './shared';
import type { Ride } from './LobbyPage';

export function personalLabels() {
  const zh = effectiveLocaleTag().startsWith('zh');
  return zh ? { home: '首页', tools: '攻略', guilds: '百业', account: '我的' }
    : { home: 'Home', tools: 'Guides', guilds: 'Guilds', account: 'Me' };
}

function Entries({ children }: { children: ReactNode }) {
  return (
    <Card padding={1} elevation="none">
      <List density="spacious" hasDividers>{children}</List>
    </Card>
  );
}

function entry(icon: typeof BookOpenIcon, label: string, action: string | (() => void), detail?: string) {
  const external = typeof action === 'string';
  return (
    <ListItem align="center"
      startContent={<Icon icon={icon} size="md" color="accent" />}
      label={<VStack gap={1}>
        <Text weight="semibold">{label}</Text>
        {detail && <Text type="supporting" color="secondary">{detail}</Text>}
      </VStack>}
      endContent={<Icon icon={external ? ArrowUpRightIcon : ChevronRightIcon} size="sm" color="inherit" />}
      {...(external ? { href: action, target: '_blank', rel: 'noopener noreferrer' } : { onClick: action })}
    />
  );
}

type Booking = { guildSlug: string; guildName: string; grouping: { id: string; title: string; startsAt: string } };

function ScheduleLink({ viewer }: { viewer: Viewer }) {
  const navigate = usePersonalLink();
  const lobby = useOperationQuery<{ lobbyRides: Ride[] }>('LobbyQuery', { mine: true });
  const guild = useOperationQuery<{ viewer: { personalHome: { myCars: Booking[] } } }>(
    'PersonalHomeQuery', {},
  );
  useLobbyLive(lobby.refetch, lobby.data?.lobbyRides[0]?.departure);
  const [now, setNow] = useState(Date.now);
  const ride = lobby.data?.lobbyRides.find(r => r.departure * 1000 > now);
  const next = guild.data?.viewer.personalHome?.myCars.find(c => +(parseStartsAt(c.grouping.startsAt) ?? 0) > now);
  const time = parseStartsAt(next?.grouping.startsAt)?.getTime() ?? Infinity;
  const showGuild = next && (!ride || time <= ride.departure * 1000);
  const title = showGuild ? next.grouping.title : ride?.title;
  const start = showGuild ? time : ride && ride.departure * 1000;
  // A departure is not a write. Advance the local preview even if the
  // socket is silent or a background tab has suspended its timers.
  const minutes = start ? Math.ceil((start - now) / 60000) : 0;
  useEffect(() => {
    if (!start) return;
    const tick = () => setNow(Date.now());
    const boundary = start - (minutes - 1) * 60000;
    const timer = window.setTimeout(tick, Math.max(0, boundary - Date.now()));
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [start, minutes]);
  const locale = effectiveLocaleTag();
  const when = start && new Date(start).toLocaleString(locale, {
    month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit',
  });
  const source = showGuild ? next.guildName || next.guildSlug : viewer.personalNavFindLabel;
  const countdown = minutes > 0 && new Intl.RelativeTimeFormat(locale, { style: 'short' })
    .format(minutes < 90 ? minutes : Math.round(minutes / 60), minutes < 90 ? 'minute' : 'hour');
  return <>
    {(lobby.error || guild.error) && <ErrorBanner title={viewer.commonUnknownErrorText} />}
    {!title && !lobby.loading && !guild.loading && !lobby.error && !guild.error &&
      <Text color="secondary">{effectiveLocaleTag().startsWith('zh') ? '暂无近期行程' : 'No upcoming trips'}</Text>}
    {title && <Entries>
      {entry(CalendarDaysIcon, title,
        () => navigate(showGuild ? `/${next.guildSlug}/car/${next.grouping.id}` : '/?tab=lobby&mine=1&ride=' + encodeURIComponent(ride!.code)),
        when ? [source, when, countdown].filter(Boolean).join(' · ') : undefined)}
    </Entries>}
  </>;
}

type Announcement = { id: string; title: string; body: string; updatedAt: number };

function HomeAnnouncement({ site }: { site: string }) {
  const { data, refetch } = useOperationQuery<{ platformAnnouncements: { items: Announcement[] } }>(
    'HomeAnnouncementQuery',
  );
  useEffect(() => {
    window.addEventListener('focus', refetch);
    return () => window.removeEventListener('focus', refetch);
  }, [refetch]);
  const item = data?.platformAnnouncements?.items[0];
  if (!item) return null;
  const date = new Date(item.updatedAt * 1000);
  return (
    <Card padding={4} elevation="none">
      <details className="home-announcement" key={item.id}>
        <summary>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">
              {site} · <time dateTime={date.toISOString()}>{date.toLocaleDateString(effectiveLocaleTag(), {
                year: 'numeric', month: 'short', day: 'numeric',
              })}</time>
            </Text>
            <Text weight="semibold">{item.title}</Text>
          </VStack>
          <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
        </summary>
        <div style={{ whiteSpace: 'pre-wrap', marginTop: 12 }}><Text>{item.body}</Text></div>
      </details>
    </Card>
  );
}

export function PersonalIndex({ tab, viewer, feedbackLabel }: {
  tab: 'home' | 'tools' | 'account'; viewer: Viewer; feedbackLabel?: string;
}) {
  const navigate = usePersonalLink();
  const { openSettings } = useSettingsHost();
  const { search } = useLocation();
  if (tab === 'tools' && new URLSearchParams(search).get('calculator') === 'quick') {
    return <Page titleLeading={<ParentButton />} title={personalLabels().tools} contentWidth={720}>
      <GearQuick unknownErrorText={viewer.commonUnknownErrorText} whites={null} standalone />
    </Page>;
  }
  const zh = effectiveLocaleTag().startsWith('zh');
  return (
    <Page title={personalLabels()[tab]} contentWidth={PERSONAL_TAB_WIDTH}>
      {tab === 'home' && <>
        <VStack gap={3}>
          <SectionTitle title={zh ? '下一趟' : 'Up next'} action={
            <Button label={viewer.personalNavMyCarsLabel} variant="secondary" size="md" style={{ minHeight: 44 }}
              icon={<Icon icon={CalendarDaysIcon} size="sm" />} onClick={() => navigate('/?tab=my-cars')} />
          } />
          <ScheduleLink viewer={viewer} />
        </VStack>
        <HomeAnnouncement site={viewer.siteTitle} />
        <VStack gap={3}>
          <SectionTitle title={zh ? '国际服官方资讯' : 'Official global updates'} />
          <Entries>
            {entry(NewspaperIcon, zh ? '公告与更新' : 'News and updates', 'https://www.wherewindsmeetgame.com/news/')}
            {entry(GiftIcon, 'Twitch Drops', 'https://www.wherewindsmeetgame.com/twitchdrops/')}
          </Entries>
        </VStack>
      </>}
      {tab === 'tools' && <Entries>
        {entry(BookOpenIcon, viewer.personalNavDexLabel, () => navigate('/?tab=dex'))}
      </Entries>}
      {tab === 'account' && viewer.user && <>
        <Card padding={4} elevation="none">
          <HStack gap={3} vAlign="center">
            <Avatar name={viewer.user.name} src={viewer.user.avatar ?? undefined}
              shape="circle" size="lg" tooltip={false} className={avatarToneClass(viewer.user.discordId)} />
            <VStack gap={1} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Text weight="semibold">{viewer.user.name}</Text>
              {accountGuilds(viewer.guilds, viewer.user.name, viewer.pickerEmptyTitle).map((line, i) => (
                <Text key={i} type="supporting" color="secondary">{line}</Text>
              ))}
            </VStack>
          </HStack>
        </Card>
        <Entries>
          {entry(CalendarDaysIcon, viewer.personalNavMyCarsLabel, () => navigate('/?tab=my-cars'))}
          {entry(DocumentTextIcon, viewer.personalNavLogsLabel, () => navigate('/?tab=logs'))}
        </Entries>
        <Entries>
          {entry(Cog6ToothIcon, viewer.userBarSettingsLabel, () => openSettings())}
          {feedbackLabel && entry(ChatBubbleLeftEllipsisIcon, feedbackLabel, () => openSettings('feedback'))}
        </Entries>
      </>}
    </Page>
  );
}
