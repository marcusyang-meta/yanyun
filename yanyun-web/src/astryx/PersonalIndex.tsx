import { useLobbyLive } from './guild/common';
import { useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { parseStartsAt } from '../lib/format';
import { useOperationQuery } from '../lib/graphql';
import { effectiveLocaleTag } from '../lib/locale';
import type { Viewer } from '../lib/viewer';
import { useSettingsHost } from './account/SettingsDialog';
import { Page, ErrorBanner } from './shared';
import type { Ride } from './LobbyPage';

export function personalLabels() {
  const zh = effectiveLocaleTag().startsWith('zh');
  return zh ? { home: '首页', tools: '工具', guilds: '百业', account: '我的' }
    : { home: 'Home', tools: 'Tools', guilds: 'Guilds', account: 'Me' };
}

type Booking = { guildSlug: string; grouping: { id: string; title: string; startsAt: string } };

export function ScheduleLink({ schedule = false, viewer }: { schedule?: boolean; viewer: Viewer }) {
  const navigate = useNavigate();
  const zh = effectiveLocaleTag().startsWith('zh');
  const lobby = useOperationQuery<{ lobbyRides: Ride[] }>('LobbyQuery', { mine: true });
  const guild = useOperationQuery<{ viewer: { personalHome: { myCars: Booking[] } } }>(
    'PersonalHomeQuery', {}, !schedule,
  );
  useLobbyLive(lobby.refetch, lobby.data?.lobbyRides[0]?.departure);
  const now = Date.now();
  const ride = lobby.data?.lobbyRides.find(r => r.departure * 1000 > now);
  const next = guild.data?.viewer.personalHome?.myCars.find(c => +(parseStartsAt(c.grouping.startsAt) ?? 0) > now);
  const time = parseStartsAt(next?.grouping.startsAt)?.getTime() ?? Infinity;
  const showGuild = !schedule && next && (!ride || time <= ride.departure * 1000);
  const title = showGuild ? next.grouping.title : ride?.title;
  const start = showGuild ? time : ride && ride.departure * 1000;
  return <>
    {(lobby.error || guild.error) && <ErrorBanner title={viewer.commonUnknownErrorText} />}
    {(schedule || title) && <Card padding={4} elevation="low">
      <VStack gap={2}>
        {title && start && <Text weight="semibold">{title} · {new Date(start).toLocaleString(effectiveLocaleTag())}</Text>}
        <Button label={schedule ? (zh ? '我参与的公开车' : 'My public squads') : zh ? '查看下一趟行程' : 'View next ride'}
          onClick={() => navigate(showGuild ? `/${next.guildSlug}/car/${next.grouping.id}` : '/?tab=lobby&mine=1')} />
      </VStack>
    </Card>}
  </>;
}

export function PersonalIndex({ tab, viewer }: { tab: 'home' | 'tools' | 'account'; viewer: Viewer }) {
  const navigate = useNavigate();
  const { openSettings } = useSettingsHost();
  const zh = effectiveLocaleTag().startsWith('zh');
  return (
    <Page title={personalLabels()[tab]} contentWidth={720}>
      {tab === 'home' && <>
        <ScheduleLink viewer={viewer} />
        <Card padding={4} elevation="low">
          <VStack gap={2}>
            <Text weight="semibold">{zh ? '国际服官方资讯' : 'Official global updates'}</Text>
            <Button label={zh ? '公告与更新' : 'News and updates'} href="https://www.wherewindsmeetgame.com/news/" />
            <Button label="Twitch Drops" href="https://www.wherewindsmeetgame.com/twitchdrops/" />
          </VStack>
        </Card>
        <Button label={viewer.personalNavFindLabel} variant="primary" onClick={() => navigate('/?tab=lobby')} />
        <Button label={zh ? '百业招募' : 'Guild recruitment'} onClick={() => navigate('/recruit')} />
      </>}
      {tab === 'tools' && <>
        <Button label={viewer.personalNavDexLabel} onClick={() => navigate('/?tab=dex')} />
        <Button label={zh ? '流派与配装指南' : 'Builds and gear guide'} onClick={() => navigate('/?tab=gear')} />
      </>}
      {tab === 'account' && <>
        <Button label={zh ? '我的行程' : 'My schedule'} onClick={() => navigate('/?tab=my-cars')} />
        <Button label={zh ? '我的装备' : 'My gear'} onClick={() => openSettings('gear')} />
        <Button label={viewer.personalNavLogsLabel} onClick={() => navigate('/?tab=logs')} />
        <Button label={viewer.userBarSettingsLabel} onClick={() => openSettings()} />
      </>}
    </Page>
  );
}
