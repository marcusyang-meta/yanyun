import { LobbyAction } from './LobbyAction';
import { useEffect, useState } from 'react';
import { useLobbyLive } from './guild/common';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { useOperationQuery } from '../lib/graphql';
import { effectiveLocaleTag } from '../lib/locale';
import type { Viewer } from '../lib/viewer';
import { loginHref } from './HubPage';
import { ErrorBanner, LoadingRows, Page } from './shared';

export interface Ride {
  code: string; title: string; host: string; departure: number;
  occupied: number; capacity: number; hosting: boolean; joined: boolean;
  guestNames: string[]; next: string | null;
}

export function LobbyPage({ viewer, mine }: { viewer: Viewer; mine: boolean }) {
  const zh = effectiveLocaleTag().startsWith('zh');
  const [history, setHistory] = useState<string[]>([]);
  const { data, loading, error, refetch } = useOperationQuery<{ lobbyRides: Ride[] }>(
    'LobbyQuery', { mine, after: history.at(-1) },
  );
  const [notice, setNotice] = useState('');
  const done = (message: string) => { setNotice(message); setHistory([]); refetch(); };
  const rows = data?.lobbyRides ?? [];
  const next = rows.at(-1)?.next;
  useLobbyLive(refetch, rows[0]?.departure);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const title = mine ? (zh ? '我参与的公开车' : 'My public squads') : viewer.personalNavFindLabel;
  return (
    <Page title={title} contentWidth={760}
      subtitle={zh ? '发车时间已换算为本地时间' : 'Times shown in your local time'}
      showActionOnCompact action={!viewer.user
        ? <Button label={viewer.loginButtonLabel} href={loginHref('/?tab=lobby')} variant="primary" />
        : !mine && <LobbyAction done={done} />}>
      {notice && <div role="status">{notice}</div>}
      {loading && !data ? <LoadingRows /> : error ? <>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
        <Button label={zh ? '重试' : 'Retry'} onClick={refetch} />
      </> : <>
        {!rows.length && <Text color="secondary">{zh ? '暂无即将发车的公开车队' : 'No upcoming public squads'}</Text>}
        {rows.map(ride => (
          <Card key={ride.code} padding={4} elevation="low">
            <VStack gap={2}>
              <Heading level={3}>{ride.title}</Heading>
              <Text>{new Date(ride.departure * 1000).toLocaleString(effectiveLocaleTag(), {
                month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit',
              })} · {ride.occupied}/{ride.capacity}</Text>
              <Text color="secondary">{zh ? '车头' : 'Host'} · {ride.host}</Text>
              {ride.hosting && <Text>{[zh ? '我带队' : 'Hosting', ...ride.guestNames].join(' · ')}</Text>}
              {ride.joined && <Text>{zh ? '已报名' : 'Joined'}</Text>}
              {viewer.user && <LobbyAction key={String(ride.hosting) + String(ride.joined)} ride={ride} done={done} />}
            </VStack>
          </Card>
        ))}
      </>}
      <HStack gap={2}>
        {!!history.length && <Button label={zh ? '上一页' : 'Previous page'} isDisabled={loading}
          onClick={() => setHistory(history.slice(0, -1))} />}
        {!error && next && <Button label={zh ? '下一页' : 'Next page'} isDisabled={loading}
          onClick={() => setHistory([...history, next])} />}
      </HStack>
    </Page>
  );
}
