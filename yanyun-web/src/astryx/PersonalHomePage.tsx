import { myPublicSquadsLabel, ParentButton, usePersonalLink } from './PersonalNavigation';
import { itinerary, itineraryPage } from '../../../packages/itinerary';
import type { Ride } from './LobbyPage';
import { effectiveLocaleTag } from '../lib/locale';
// Car cards reuse the guild list's B-card geometry and its
// one-click join / leave / proxy machinery, fed by the
// personal-home page copy bundle. Only 报名 is primary; everything
// else is secondary or a muted label.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { ChevronRightIcon } from '@heroicons/react/24/outline';
import { useOperationQuery } from '../lib/graphql';
import { GuildSearch, type GuildSearchState } from './GuildSearch';
import { guildDateRange } from '../../../packages/guildSearch';
import { fill, getWeekRange, parseStartsAt } from '../lib/format';
import type { Viewer } from '../lib/viewer';
import { avatarToneClass } from './avatarTone';
import { GuildMark } from './GuildMark';
import { ErrorBanner, LoadingRows, Page } from './shared';
import { useCarDialog } from './guild/useCarDialog';
import { JoinDialog, useOneClickJoin } from './guild/CarDetail';
import {
  ConfirmDialog, NoticeBanner, useLobbyLive, failureText, runMutation, useNotice, type Rec,
} from './guild/common';
import { DexSection, SectSection } from './guild/Guides';

export function PersonalHomePage({ viewer, reservedGuildSlug }: {
  viewer: Viewer;
  // Guild mode's reserved section: same composition, filtered to
  // this guild, embedded under the guild page header.
  reservedGuildSlug?: string;
}) {
  const navigate = usePersonalLink();
  const location = useLocation();
  const { notice, show } = useNotice();
  const [seriesBusy, setSeriesBusy] = useState(false);
  const [history, setHistory] = useState<Record<string, string[]>>({});
  const section = reservedGuildSlug ? 'reserved' : new URLSearchParams(location.search).get('tab') === 'find' ? 'find' : 'mine';
  const key = reservedGuildSlug ? 'guild:' + reservedGuildSlug : section;
  const updateLocation = useNavigate();
  const schedule = !reservedGuildSlug && new URLSearchParams(location.search).get('tab') === 'my-cars';
  const find = section === 'find';
  const filters: GuildSearchState = find ? location.state?.guildSearch ?? {} : {};
  const changeSearch = (guildSearch: GuildSearchState) =>
    updateLocation(location, { replace: true, state: { ...location.state, guildSearch } });
  const cursors: string[] = (find ? filters.cursors : schedule ? location.state?.itinerary : history[key]) ?? [];
  const position = itineraryPage(schedule ? cursors.at(-1) : undefined);
  const move = (to: string[]) => schedule
    ? updateLocation(location, { replace: true, state: { ...location.state, itinerary: to } })
    : find ? changeSearch({ ...filters, cursors: to }) : setHistory({ ...history, [key]: to });
  const lobby = useOperationQuery<{ lobbyRides: Ride[] }>('LobbyQuery', { mine: true, after: position.lobby }, schedule);
  useLobbyLive(lobby.refetch, lobby.data?.lobbyRides[0]?.departure, schedule);
  const { data, error, loading, refetch } = useOperationQuery<Rec>('PersonalHomeQuery', {
    guild: find ? filters.guild : reservedGuildSlug, [section]: schedule ? position.guild : cursors.at(-1),
    ...(find && { ...guildDateRange(filters.day ?? 'allDays', getWeekRange),
      free: filters.free ?? 1, dungeon: filters.dungeon || undefined }),
  });
  const oneClick = useOneClickJoin({
    unknown: viewer.commonUnknownErrorText, show, refetch,
  });
  const dialog = useCarDialog();
  const [leaveBusy, setLeaveBusy] = useState(false);

  const home: Rec | null = data?.viewer?.personalHome ?? null;
  const guildSquads = effectiveLocaleTag().startsWith('zh') ? '百业内找车' : 'Guild squads';
  const params = new URLSearchParams(location.search);
  const rawTab = params.get('tab');
  const tab = reservedGuildSlug
    ? 'reserved'
    : rawTab && ['find', 'logs', 'dex', 'gear', 'guilds'].includes(rawTab)
      ? rawTab
      : 'my-cars';
  const showSection = (key: string) => tab === key;
  const unknown = data?.viewer?.commonUnknownErrorText ?? viewer.commonUnknownErrorText;
  const selfName = viewer.user?.name ?? '';

  const dungeon = params.get('dungeon');
  const guideParent = tab === 'gear' && params.get('sect') ? '/?tab=gear'
    : tab === 'dex' && params.get('boss') && dungeon ? '/?tab=dex&dungeon=' + encodeURIComponent(dungeon)
    : tab === 'dex' && (params.get('boss') || dungeon) ? '/?tab=dex' : undefined;
  const back = tab === 'guilds' || reservedGuildSlug ? null : <ParentButton fallback={guideParent} />;
  if (!home) {
    return (
      <Page titleLeading={back} title={find ? guildSquads : viewer.personalNavMyCarsLabel} contentWidth={960}>
        {error && !loading
          ? <ErrorBanner title={unknown} />
          : <LoadingRows />}
      </Page>
    );
  }

  const page: Rec = home.page ?? {};
  const typeShort: Record<string, string> = {
    ACTIVITY: page.typeShortActivity, TALENT: page.typeShortTalent,
    RACE: page.typeShortRace, TOWER: page.typeShortTower,
    GATHER: page.typeShortGather, EXPLORE: page.typeShortCoopExplore,
  };

  const carCard = (car: Rec) => {
    const e: Rec = car.grouping ?? {};
    const occupied = e.occupiedCount ?? 0;
    const max = e.maxSlots ?? 0;
    const members: Rec[] = e.seatedMembers ?? [];
    const overflow = occupied - members.length;
    const people = fill(page.peopleTemplate ?? '', { occupied, max });
    return (
      <Card key={`${car.guildSlug}-${e.id}`} padding={0} elevation="none" className="car-card">
        <div className="car-card-grid">
          <button
            type="button"
            className="car-card-main"
            onClick={() => navigate(`/${car.guildSlug}/car/${e.id}`)}
          >
            <span className="car-time-block">
              {e.startClockText ? (
                <>
                  <span className="car-time-weekday">{e.startWeekdayText}</span>
                  <span className="car-time-clock">{e.startClockText}</span>
                  <span className="car-time-date">{e.startDateText}</span>
                </>
              ) : (
                <span className="car-time-undated">{page.undatedGroupLabel}</span>
              )}
            </span>
            <span className="car-card-body">
              <span className="car-title-row">
                <span className="car-title">{e.title}</span>
                <span className="car-chip">{typeShort[e.type] ?? e.type}</span>
              </span>
              {car.metaText ? <span className="car-meta">{car.metaText}</span> : null}
              <span className="car-seat-line">
                <span className="car-avatars" aria-hidden="true">
                  {members.map((m, i) => (
                    <Avatar
                      key={i}
                      name={m.nickname ?? ''}
                      shape="circle"
                      size="sm"
                      tooltip={false}
                      className={`car-avatar ${avatarToneClass(m.nickname ?? '')}`}
                    />
                  ))}
                  {overflow > 0 ? (
                    <span className="car-avatar-more">+{overflow}</span>
                  ) : null}
                </span>
                <span className="car-seats-num" aria-label={people}>
                  {occupied}
                  <span className="car-seats-cap">/{max}</span>
                </span>
                <span className="car-seats-left">{car.seatsText}</span>
                <span className="car-bar" aria-hidden="true">
                  <span
                    className="car-bar-fill"
                    style={{ width: `${max > 0 ? Math.min(100, (occupied / max) * 100) : 0}%` }}
                  />
                </span>
              </span>
            </span>
          </button>
          {e.joinAction || e.leaveAction || e.proxyAction ? (
            <span className="car-card-action car-card-actions">
              {e.joinAction ? (
                <Button
                  label={page.joinLabel}
                  variant="primary"
                  size="md"
                  isDisabled={oneClick.busyId === e.id}
                  isLoading={oneClick.busyId === e.id}
                  onClick={() => {
                    const handled = oneClick.tryJoin({
                      page, groupingId: e.id, joinAction: e.joinAction,
                      customFields: e.customFields ?? [], selfName,
                    });
                    if (!handled) dialog.open({ mode: 'self', slug: car.guildSlug, id: e.id, seat: e.joinAction.seatIndex });
                  }}
                />
              ) : e.leaveAction ? (
                <Button
                  label={page.leaveLabel}
                  variant="secondary"
                  size="md"
                  onClick={() => dialog.open({ mode: 'withdraw', slug: car.guildSlug, id: e.id })}
                />
              ) : null}
              {e.proxyAction ? (
                <Button
                  label={page.seatProxyTabLabel}
                  variant="secondary"
                  size="md"
                  onClick={() => dialog.open({ mode: 'proxy', slug: car.guildSlug, id: e.id, seat: e.proxyAction.seatIndex })}
                />
              ) : null}
            </span>
          ) : null}
        </div>
      </Card>
    );
  };

  const carSection = (
    emptyText: string, cars: Rec[], anchor: string,
  ) => (
    <VStack gap={3} id={`personal-${anchor}`} className="personal-section">
      {cars.length > 0 ? (
        <div className="car-cards">{cars.map(carCard)}</div>
      ) : (
        <Text color="secondary">{emptyText}</Text>
      )}
    </VStack>
  );

  const myCars: Rec[] = home.myCars ?? [];
  const findCars: Rec[] = home.findCars ?? [];
  const reservedCars: Rec[] = (home.reservedCars ?? [])
    .filter((c: Rec) => !reservedGuildSlug || c.guildSlug === reservedGuildSlug);
  const visibleCars = tab === 'find' ? findCars : tab === 'reserved' ? reservedCars : myCars;
  const selected = visibleCars.find(car => dialog.matches(car.guildSlug, car.grouping));
  const target = dialog.target;
  const leaving = target?.mode === 'withdraw' && visibleCars.find(car =>
    car.guildSlug === target.slug && car.grouping.id === target.id && car.grouping.leaveAction);
  // A changed role must never turn an auto-signup cancellation into a
  // request to end the whole series, or the reverse.
  const series = target?.mode === 'reserved' && reservedGuildSlug && reservedCars.find(car =>
    car.guildSlug === target.slug && car.grouping.id === target.id
    && car.cancelReservedLabel && car.cancelReservedKind === target.kind);
  const pastLogs: Rec[] = home.pastLogs ?? [];

  const headers: Record<string, { title: string; subtitle?: string }> = {
    'my-cars': { title: viewer.personalNavMyCarsLabel, subtitle: home.myCarsSubtitle },
    find: { title: guildSquads, subtitle: effectiveLocaleTag().startsWith('zh')
      ? '只查你已加入的百业中还有空位的车，按发车时间排序。'
      : 'Open seats in your guilds only, earliest departure first.' },
    reserved: { title: home.reservedTitle, subtitle: home.reservedSubtitle },
    logs: { title: home.logsTitle },
    gear: { title: viewer.personalNavGearLabel },
    dex: { title: viewer.personalNavDexLabel },
    guilds: { title: home.guildsTitle, subtitle: home.guildsSubtitle },
  };
  const header = headers[tab] ?? headers['my-cars'];

  const shown = section === 'reserved' ? reservedCars : section === 'find' ? findCars : myCars;
  const trips = itinerary(myCars, lobby.data?.lobbyRides ?? [], position,
    car => parseStartsAt(car.grouping.startsAt)?.getTime() ?? null, myCars.at(-1)?.nextCursor);
  const next = schedule ? trips.next : shown.at(-1)?.nextCursor;
  const paging = loading || (schedule && lobby.loading);
  const publicCard = (ride: Ride) => {
    const time = new Date(ride.departure * 1000);
    const format = (options: Intl.DateTimeFormatOptions) => time.toLocaleString(effectiveLocaleTag(), options);
    const query = new URLSearchParams({ tab: 'lobby', mine: '1', ride: ride.code });
    if (position.lobby) query.set('after', position.lobby);
    return (
      <Card key={'public:' + ride.code} padding={0} elevation="none" className="car-card">
        <div className="car-card-grid">
          <button type="button" className="car-card-main" onClick={() => navigate('/?' + query)}>
            <time className="car-time-block" dateTime={time.toISOString()}>
              <span className="car-time-weekday">{format({ weekday: 'short' })}</span>
              <span className="car-time-clock">{format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}</span>
              <span className="car-time-date">{format({ month: 'numeric', day: 'numeric' })}</span>
            </time>
            <span className="car-card-body">
              <span className="car-title-row">
                <span className="car-title">{ride.title}</span>
                <span className="car-chip">{viewer.personalNavFindLabel}</span>
              </span>
              <span className="car-meta">{ride.host} · {ride.occupied}/{ride.capacity}</span>
            </span>
          </button>
        </div>
      </Card>
    );
  };
  const body = (
    <>
      <NoticeBanner notice={notice} />

      {schedule && <>
        {lobby.error && <ErrorBanner title={unknown} />}
        <div id="personal-my-cars" className="car-cards" aria-busy={paging}>
          {trips.rows.map(row => 'car' in row ? carCard(row.car) : publicCard(row.ride))}
        </div>
        {!trips.rows.length && !paging && !lobby.error && <Text color="secondary">{home.myCarsEmptyText}</Text>}
      </>}
      {find && <>
        <GuildSearch key={filters.dungeon ?? ''} page={page} guilds={viewer.guilds}
          filters={filters} change={changeSearch} />
        {loading ? <LoadingRows /> : carSection(home.findEmptyText, findCars, 'find')}
      </>}
      {showSection('reserved') ? (
        reservedGuildSlug ? (
          // Series view, not duplicate instance cards (marcus
          // 2026-12-31): the guild car list already carries the
          // next instance with join/leave; here one row per
          // series names the relationship and next departure,
          // opening the car (auto-signup toggle lives there).
          <VStack gap={3} id="guild-reserved" className="personal-section">
            <Text color="secondary">{home.reservedSubtitle}</Text>
            {reservedCars.length > 0 ? (
              <Card padding={0} elevation="low">
                <List>
                  {reservedCars.map((car) => (
                    <ListItem
                      key={`${car.guildSlug}-${car.grouping.id}`}
                      align="center"
                      label={(
                        <VStack gap={1}>
                          <Text weight="semibold" maxLines={1}>{car.grouping.title}</Text>
                          <Text color="secondary" hasTabularNumbers>
                            {[car.grouping.startDateText, car.grouping.startWeekdayText, car.grouping.startClockText]
                              .filter(Boolean).join(' ')}
                          </Text>
                          <Text>{car.seatsText}</Text>
                          {car.seriesStateText && <Text color="secondary">{car.seriesStateText}</Text>}
                        </VStack>
                      )}
                      endContent={(
                        <HStack gap={2} vAlign="center">
                          {car.cancelReservedLabel && ['stop', 'auto'].includes(car.cancelReservedKind) ? (
                            <Button
                              label={car.cancelReservedLabel}
                              variant="secondary"
                              size="sm"
                              onClick={(event) => {
                                event.stopPropagation();
                                dialog.open({ mode: 'reserved', slug: car.guildSlug,
                                  id: car.grouping.id, kind: car.cancelReservedKind });
                              }}
                            />
                          ) : null}
                          <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
                        </HStack>
                      )}
                      onClick={() => navigate(`/${car.guildSlug}/car/${car.grouping.id}`)}
                    />
                  ))}
                </List>
              </Card>
            ) : (
              <Text color="secondary">{home.reservedEmptyText}</Text>
            )}
          </VStack>
        ) : carSection(home.reservedEmptyText, reservedCars, 'reserved')
      ) : null}
      {tab === 'gear' ? (
        <SectSection userId={viewer.user?.discordId} unknownErrorText={viewer.commonUnknownErrorText} />
      ) : null}
      {tab === 'dex' ? (
        <DexSection gearLabel={viewer.personalNavGearLabel} openGear={() => navigate('/?tab=gear')} unknownErrorText={viewer.commonUnknownErrorText} />
      ) : null}

      {showSection('logs') ? (
      <VStack gap={3} id="personal-logs" className="personal-section">
        {pastLogs.length > 0 ? (
          <Card padding={0} elevation="low">
            <List>
              {pastLogs.map((log) => (
                <ListItem
                  key={log.encounterId}
                  align="center"
                  label={(
                    <VStack gap={1}>
                      <Text weight="semibold" maxLines={1}>{log.bossName}</Text>
                      <Text color="secondary" maxLines={1}>
                        {`${log.metaText} · ${log.startedAtText} · ${log.durationText}`}
                      </Text>
                    </VStack>
                  )}
                  startContent={(
                    <GuildMark
                      name={log.guildName ?? log.guildSlug}
                      src={log.guildAvatarUrl}
                      size="sm"
                    />
                  )}
                  endContent={(
                    <HStack gap={2} vAlign="center">
                      <Token label={log.resultText} />
                      <Button
                        label={home.viewReportLabel}
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(
                          `/${log.guildSlug}/car/${log.groupingId}/report?encounter=${log.encounterId}`,
                        )}
                      />
                    </HStack>
                  )}
                />
              ))}
            </List>
          </Card>
        ) : (
          <Text color="secondary">{home.logsEmptyText}</Text>
        )}
        <Card elevation="low">
          <VStack gap={2}>
            {home.logsSubtitle.split(/ (?=[①②③])/u).map((line: string, index: number) =>
              index === 0 ? <Text key={index} weight="semibold">{line}</Text>
                : <Text key={index} color="secondary">{line}</Text>)}
          </VStack>
        </Card>
      </VStack>

      ) : null}
      {showSection('guilds') ? (
      <VStack gap={3} id="personal-guilds" className="personal-section">
        {viewer.guilds.length > 0 ? (
          <Card padding={0} elevation="low">
            <List>
              {viewer.guilds.map((guild) => (
                <ListItem
                  key={guild.slug}
                  align="center"
                  label={(
                    <VStack gap={1}>
                      <Text weight="semibold" maxLines={1}>{guild.name ?? guild.slug}</Text>
                      {guild.slogan
                        ? <Text color="secondary" maxLines={1}>{guild.slogan}</Text>
                        : null}
                    </VStack>
                  )}
                  startContent={(
                    <GuildMark
                      name={guild.name ?? guild.slug}
                      src={guild.avatarUrl}
                      size="sm"
                    />
                  )}
                  endContent={(
                    <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
                  )}
                  onClick={() => navigate(`/${guild.slug}`)}
                />
              ))}
              <ListItem label={<Text weight="semibold">{guildSquads}</Text>}
                endContent={<Icon icon={ChevronRightIcon} size="sm" color="inherit" />}
                onClick={() => navigate('/?tab=find')} />
            </List>
          </Card>
        ) : (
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
        )}
        <HStack gap={2}>
          <Button
            label={viewer.homeRecruit.directoryTitle}
            variant="secondary"
            size="md"
            onClick={() => navigate('/recruit')}
          />
          {viewer.guilds.length > 0 ? (
            <Button
              label={viewer.pickerCreateGuildLabel}
              variant="secondary"
              size="md"
              onClick={() => navigate('/create')}
            />
          ) : null}
        </HStack>
      </VStack>
      ) : null}

      {['my-cars', 'find', 'reserved'].includes(tab) && (
        <HStack gap={2}>
          {cursors.length > 0 && <Button label={page.previousPage} isDisabled={paging}
            onClick={() => move(cursors.slice(0, -1))} />}
          {next && <Button label={page.nextPage} isDisabled={paging || (schedule && !!lobby.error)}
            onClick={() => move([...cursors, next])} />}
          {schedule && !trips.rows.length && !paging && !lobby.error && !cursors.length && <Button label={page.findNow}
            onClick={() => navigate('/?tab=lobby')} />}
        </HStack>
      )}
      {series && <ConfirmDialog isOpen title={series.cancelReservedLabel}
        message={series.grouping.title + ' · ' + series.cancelReservedHint}
        okLabel={series.cancelReservedLabel} cancelLabel={page.confirmCancelLabel}
        busy={seriesBusy} onCancel={dialog.close}
        onOk={() => {
          if (seriesBusy) return;
          setSeriesBusy(true);
          const stop = series.cancelReservedKind === 'stop';
          void runMutation(stop ? 'GroupingDetailStopRecurrenceMutation' : 'GroupingDetailAutoSignupMutation',
            { input: { groupingId: series.grouping.id, ...(stop ? {} : { enabled: false }) } },
            stop ? 'stopGroupingRecurrence' : 'setGroupingAutoSignup',
          ).then(res => {
            if (!res.ok) show('error', res.error || unknown);
            setHistory({ ...history, [key]: [] });
            refetch();
          }).catch(() => { show('error', unknown); refetch(); })
            .finally(() => { setSeriesBusy(false); dialog.close(); });
        }} />}
      {oneClick.weekConfirmDialog}

      {leaving ? (
        <ConfirmDialog
          isOpen
          title={page.leaveConfirmTitle}
          message={fill(page.leaveConfirmMessageTemplate ?? '', {
            nickname: leaving.grouping.leaveAction.nickname ?? '',
          })}
          okLabel={page.confirmOkLabel}
          cancelLabel={page.confirmCancelLabel}
          busy={leaveBusy}
          onOk={() => {
            setLeaveBusy(true);
            void runMutation('SeatGridLeaveMutation',
              { input: { groupingId: leaving.grouping.id, uid: leaving.grouping.leaveAction.uid } },
              'leaveGrouping')
              .then((res) => {
                if (res.ok) {
                  show('success', page.leaveToastLeft);
                  dialog.close();
                  refetch();
                } else {
                  show('error', failureText(page.leaveToastFailedTemplate, res.error, unknown));
                }
              })
              .finally(() => setLeaveBusy(false));
          }}
          onCancel={dialog.close}
        />
      ) : null}

      {selected && dialog.signup ? (
        <JoinDialog
          slug={selected.guildSlug}
          car={selected.grouping}
          seatIndex={dialog.signup.seat}
          selfName={selfName}
          page={page}
          initialMode={dialog.signup.mode}
          autoSignup={dialog.signup.mode === 'self' ? selected.grouping.joinAction.autoSignup ?? null : undefined}
          unknown={unknown}
          show={show}
          onClose={dialog.close}
          onJoined={() => { dialog.close(); refetch(); }}
        />
      ) : null}
    </>
  );
  if (reservedGuildSlug) return body;
  return (
    <Page titleLeading={back} title={header.title} subtitle={header.subtitle} contentWidth={960}
      showActionOnCompact action={schedule && <Button label={myPublicSquadsLabel()}
        onClick={() => navigate('/?tab=lobby&mine=1')} />}>
      {body}
    </Page>
  );
}
