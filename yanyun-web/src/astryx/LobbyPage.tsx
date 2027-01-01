import { myPublicSquadsLabel, ParentButton } from './PersonalNavigation';
import { rideDescription, type LobbyCatalog } from '../../../packages/lobbyRide';
import { LobbyAction } from './LobbyAction';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useLobbyLive } from './guild/common';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { Heading, Text } from '@astryxdesign/core/Text';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { useOperationQuery } from '../lib/graphql';
import { effectiveLocaleTag } from '../lib/locale';
import type { Viewer } from '../lib/viewer';
import { emptyLobbyText, loginHref } from './HubPage';
import { ErrorBanner, LoadingRows, Page, PERSONAL_TAB_WIDTH, useCompact } from './shared';

export interface Ride {
  rideType?: string | null; dungeonId?: string | null;
  code: string; title: string; host: string; departure: number;
  occupied: number; capacity: number; hosting: boolean; joined: boolean;
  guestNames: string[]; next: string | null;
}

export function LobbyPage({ viewer, mine }: { viewer: Viewer; mine: boolean }) {
  const compact = useCompact();
  const zh = effectiveLocaleTag().startsWith('zh');
  const [params] = useSearchParams();
  const after = params.get('after');
  const location = useLocation();
  const navigate = useNavigate();
  // Paging edits this visit. Back leaves the lobby, Forward restores the
  // same cursor stack, and dialog entries inherit it without any writes.
  const history: string[] = location.state?.lobbyCursors ?? (after ? [after] : []);
  const setHistory = (lobbyCursors: string[]) => navigate(location, {
    replace: true, state: { ...location.state, lobbyCursors },
  });
  const target = viewer.user ? params.get('ride') : null;
  const selected = useRef<HTMLDivElement>(null);
  const login = (code?: string) => {
    const query = new URLSearchParams({ tab: 'lobby' });
    if (code) query.set('ride', code);
    const cursor = history.at(-1);
    if (cursor) query.set('after', cursor);
    return loginHref('/?' + query);
  };
  const { data, loading, error, refetch } = useOperationQuery<{ lobbyRides: Ride[] }>(
    'LobbyQuery', { mine, after: history.at(-1) },
  );
  const catalog = useOperationQuery<LobbyCatalog>('LobbyCatalogQuery');
  const [notice, setNotice] = useState('');
  const done = (message: string) => { setNotice(message); refetch(); };
  const rows = data?.lobbyRides ?? [];
  const next = rows.at(-1)?.next;
  // The return URL only locates a public row. Never infer a membership,
  // open an action or submit a booking from a URL.
  const match = rows.some(row => row.code === target);
  useEffect(() => {
    if (!match) return;
    selected.current?.focus({ preventScroll: true });
    selected.current?.scrollIntoView?.({ block: 'center' });
  }, [match]);
  useLobbyLive(refetch, rows[0]?.departure);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const title = mine ? myPublicSquadsLabel() : viewer.personalNavFindLabel;
  const subtitle = zh ? '发车时间已换算为本地时间' : 'Times shown in your local time';
  const back = (mine || !viewer.user || location.state?.personalLink) && <ParentButton fallback={mine ? '/?tab=my-cars' : '/'} />;
  const content = (
    <>
      {notice && <div role="status">{notice}</div>}
      {loading && !data ? <LoadingRows /> : error ? <>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
        <Button label={zh ? '重试' : 'Retry'} onClick={refetch} />
      </> : <>
        {!rows.length ? <EmptyState title={emptyLobbyText()} /> : (
          <div className="car-cards" id="personal-lobby">
            {rows.map(ride => {
              const time = new Date(ride.departure * 1000);
              const format = (options: Intl.DateTimeFormatOptions) => time.toLocaleString(effectiveLocaleTag(), options);
              const badge = !viewer.user ? null : ride.hosting ? (zh ? '我带队' : 'Hosting') : ride.joined ? (zh ? '已报名' : 'Joined') : null;
              const description = rideDescription(ride, catalog.data);
              const Body = viewer.user ? 'div' : 'a';
              const active = target === ride.code;
              return (
                <Card key={ride.code} padding={0} elevation="none" className="car-card">
                  <div className="car-card-grid" ref={active ? selected : undefined} tabIndex={active ? -1 : undefined}>
                    <Body className="car-card-main" {...(viewer.user ? { style: { cursor: 'auto' } }
                      : { href: login(ride.code), 'aria-label': ride.title + ' · ' + viewer.loginButtonLabel })}>
                      <time className="car-time-block" dateTime={time.toISOString()}>
                        <span className="car-time-weekday">{format({ weekday: 'short' })}</span>
                        <span className="car-time-clock">{format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}</span>
                        <span className="car-time-date">{format({ month: 'numeric', day: 'numeric' })}</span>
                      </time>
                      <div className="car-card-body">
                        <div className="car-title-row">
                          {badge && <span className="car-chip lobby-status">{badge}</span>}
                          <span className="car-title">{ride.title}</span>
                        </div>
                        {description && <span className="car-meta">{description}</span>}
                        <span className="car-meta">{zh ? '车头' : 'Host'} · {ride.host}</span>
                        <div className="car-seat-line">
                          <span className="car-seats-num">{ride.occupied}<span className="car-seats-cap">/{ride.capacity}</span></span>
                          <span className="car-bar" aria-hidden="true">
                            <span className="car-bar-fill" style={{ width: (100 * ride.occupied / ride.capacity) + '%' }} />
                          </span>
                        </div>
                        {viewer.user && ride.hosting && ride.guestNames.length > 0 && (
                          <div className="lobby-roster">{ride.guestNames.join(' · ')}</div>
                        )}
                      </div>
                    </Body>
                    {viewer.user && <div className={badge ? 'lobby-secondary' : 'car-card-action car-card-actions'}>
                      <LobbyAction key={viewer.user.discordId + String(ride.hosting) + String(ride.joined)} ride={ride} done={done} catalog={catalog} retryLabel={viewer.reportRetryLabel} />
                    </div>}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </>}
      <HStack gap={2}>
        {!!history.length && <Button label={zh ? '上一页' : 'Previous page'} isDisabled={loading}
          onClick={() => setHistory(history.slice(0, -1))} />}
        {!error && next && <Button label={zh ? '下一页' : 'Next page'} isDisabled={loading}
          onClick={() => setHistory([...history, next])} />}
      </HStack>
    </>
  );
  if (!viewer.user || mine) {
    return <Page titleLeading={back} title={title} subtitle={subtitle} showActionOnCompact
      contentWidth={mine ? undefined : PERSONAL_TAB_WIDTH}
      action={!viewer.user && <Button label={viewer.loginButtonLabel} href={login()} variant="primary" />}>
      {content}
    </Page>;
  }
  // Let the action wrap as a unit before its label is truncated.
  const padding = compact ? 4 : 5;
  return <Layout contentWidth={PERSONAL_TAB_WIDTH}
    header={<LayoutHeader hasDivider={!compact} padding={padding}>
      <VStack gap={1}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <HStack gap={2} vAlign="center">
            {back}
            <Heading level={1} type={compact ? undefined : 'display-3'}>{title}</Heading>
          </HStack>
          <LobbyAction key={viewer.user.discordId} done={done} catalog={catalog} retryLabel={viewer.reportRetryLabel} />
        </HStack>
        <Text type="supporting" color="secondary">{subtitle}</Text>
      </VStack>
    </LayoutHeader>}
    content={<LayoutContent padding={padding}><VStack gap={5}>{content}</VStack></LayoutContent>}
  />;
}
