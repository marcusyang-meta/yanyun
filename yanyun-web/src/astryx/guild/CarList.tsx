// Team section: car list as Discord-style activity cards
// (variant B), grouped by day. Each card leads with an indigo
// time block — viewer-local departure clock big, weekday above it (the day-group header
// carries the date, so the block does not repeat it), no zone label (ruling 2026-12-26) — then title +
// type chip, dungeon / leader meta, seated-member avatar stack,
// seat count with seats-left and progress, and the one-click
// seat button on the right — the screen's only primary; creating
// a car is secondary. Sign-up opens the detail page's own join
// dialog (same mutation, week-duplicate confirm, auto-signup
// opt-in); the button renders only when the backend composes
// joinAction, an already-seated viewer gets a secondary
// cancel-signup button (leaveAction, confirm dialog), and
// full/closed cars get a muted label, never a primary button
// when not open). Type filter tabs, week navigation, cross-car
// advice, and the create-car entry stay above the cards. Cards
// are Astryx Cards, never Sections (Section bleeds out of its
// container, PR #193); card geometry lives in app.css (.car-*)
// with theme tokens. Data: ViewerGuildGroupingsQuery($slug,
// $tab); live push refetches. All copy is backend-served.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { PlusIcon } from '@heroicons/react/24/outline';
import { useOperationQuery } from '../../lib/graphql';
import { fill, getWeekRange, parseStartsAt, weekRangeLabel } from '../../lib/format';
import { avatarToneClass } from '../avatarTone';
import { ErrorBanner, LoadingRows, useCompact } from '../shared';
import { CarForm } from './CarForm';
import { JoinDialog, useOneClickJoin } from './CarDetail';
import {
  ConfirmDialog, LockedCard, NoticeBanner, failureText, guildBase,
  runMutation, useGuildLiveRefetch, useNotice, type Rec,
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
  // Store filters on this history entry so Back restores the list without
  // adding a history step for every change of week or activity.
  const location = useLocation();
  const filters = location.state?.carFilters;
  const tab: TabKey = TABS.includes(filters?.tab) ? filters.tab : 'ALL';
  const weekOffset: number = Number.isSafeInteger(filters?.weekOffset) ? filters.weekOffset : 0;
  const setFilters = (tab: TabKey, weekOffset: number) => navigate(location, {
    replace: true, state: { ...location.state, carFilters: { tab, weekOffset } },
  });
  const [showForm, setShowForm] = useState(false);
  const [joiningCar, setJoiningCar] = useState<Rec | null>(null);
  const [proxyCar, setProxyCar] = useState<Rec | null>(null);
  const [leavingCar, setLeavingCar] = useState<Rec | null>(null);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const { notice, show } = useNotice();

  const { data, error, loading, refetch } = useOperationQuery<Rec>(
    'ViewerGuildGroupingsQuery', { slug, tab },
  );
  const oneClick = useOneClickJoin({ unknown: unknownErrorText, show, refetch });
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

  const hasPage = !!page;
  const filterStrip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // When a query remounts the strip, keep the active option in view
    // without moving the surrounding page.
    const strip = filterStrip.current;
    const active = strip?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!strip || !active) return;
    const bounds = strip.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.left < bounds.left) strip.scrollLeft += item.left - bounds.left - 6;
    if (item.right > bounds.right) strip.scrollLeft += item.right - bounds.right + 6;
  }, [tab, hasPage]);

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

  return (
    <VStack gap={4}>
      <NoticeBanner notice={notice} />

      <HStack gap={3} wrap="wrap" vAlign="center" className="car-toolbar">
        <div className="car-filters" ref={filterStrip}>
          <SegmentedControl
            label={tabLabel.ALL}
            value={tab}
            onChange={(v) => setFilters(v as TabKey, weekOffset)}
            size={isCompact ? 'lg' : 'md'}
            layout="hug"
          >
            {TABS.map((t) => (
              <SegmentedControlItem key={t} value={t} label={tabLabel[t]} />
            ))}
          </SegmentedControl>
        </div>
        <StackItem size="fill" />
        {/* Week nav shows the concrete date range, never relative
            week copy; chevrons carry the server labels as names. */}
        <Button label="‹" aria-label={page.prevWeekLabel} variant="ghost" size="sm" onClick={() => setFilters(tab, weekOffset - 1)} />
        <Text color="secondary">{weekRangeLabel(weekOffset)}</Text>
        <Button label="›" aria-label={page.nextWeekLabel} variant="ghost" size="sm" onClick={() => setFilters(tab, weekOffset + 1)} />
        <Button
          label={page.newCarLabel}
          variant="secondary"
          size="md"
          icon={<Icon icon={PlusIcon} size="sm" />}
          onClick={() => setShowForm(true)}
        />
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
          description={weekRangeLabel(weekOffset)}
        />
      ) : sections.map((sec) => (
        <section key={sec.key} className="car-group">
          <div className="car-group-head">
            <Heading level={2}>{sec.header}</Heading>
            <span className="car-group-count">
              {fill(page.groupCountTemplate ?? '', { n: sec.items.length })}
            </span>
          </div>
          <div className="car-cards">
            {sec.items.map((e) => {
              const open = e.status === 'open';
              const occupied = e.occupiedCount ?? 0;
              const max = e.maxSlots ?? 0;
              const full = open && max > 0 && occupied >= max;
              const left = Math.max(0, max - occupied);
              const members: Rec[] = e.seatedMembers ?? [];
              const overflow = occupied - members.length;
              const meta = [
                e.dungeon?.name,
                e.creatorName ? `${page.leaderLabel ?? ''} ${e.creatorName}`.trim() : null,
              ].filter(Boolean).join(' · ');
              const people = fill(page.peopleTemplate ?? '', { occupied, max });
              return (
                <Card
                  key={e.id}
                  padding={0}
                  elevation="none"
                  className={open ? 'car-card' : 'car-card car-card-closed'}
                >
                 <div className="car-card-grid">
                  <button
                    type="button"
                    className="car-card-main"
                    onClick={() => navigate(`${guildBase(slug)}/car/${e.id}`, { state: { guildLink: true } })}
                  >
                    <span className="car-time-block">
                      {e.startClockText ? (
                        <>
                          <span className="car-time-weekday">{e.startWeekdayText}</span>
                          <span className="car-time-clock">{e.startClockText}</span>
                        </>
                      ) : (
                        <span className="car-time-undated">{page.undatedGroupLabel}</span>
                      )}
                    </span>
                    <span className="car-card-body">
                      <span className="car-title-row">
                        <span className="car-title">{e.title}</span>
                        <span className="car-chip">{typeShort[e.type] ?? e.type}</span>
                        {open ? null : (
                          <span className="car-chip car-chip-closed">{page.statusClosedLabel}</span>
                        )}
                      </span>
                      {meta ? <span className="car-meta">{meta}</span> : null}
                      <span className="car-seat-line">
                        {/* Always rendered: the fixed-width slots keep
                            the progress track aligned across cards. */}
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
                        <span className="car-seats-left">
                          {open && left > 0
                            ? fill(page.seatsLeftTemplate ?? '', { n: left })
                            : null}
                        </span>
                        <span className="car-bar" aria-hidden="true">
                          <span
                            className={`car-bar-fill${full ? ' car-bar-full' : ''}${open ? '' : ' car-bar-closed'}`}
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
                            customFields: e.customFields ?? [],
                            selfName: defaultNickname,
                          });
                          if (!handled) setJoiningCar(e);
                        }}
                      />
                      ) : e.leaveAction ? (
                      <Button
                        label={page.leaveLabel}
                        variant="secondary"
                        size="md"
                        onClick={() => setLeavingCar(e)}
                      />
                      ) : null}
                      {e.proxyAction ? (
                        <Button
                          label={page.seatProxyTabLabel}
                          variant="secondary"
                          size="md"
                          onClick={() => setProxyCar(e)}
                        />
                      ) : null}
                    </span>
                  ) : full ? (
                    <span className="car-card-action">
                      <span className="car-full-label">{page.fullLabel}</span>
                    </span>
                  ) : !open ? (
                    <span className="car-card-action">
                      <span className="car-full-label">{page.statusClosedLabel}</span>
                    </span>
                  ) : null}
                 </div>
                </Card>
              );
            })}
          </div>
        </section>
      ))}

      {oneClick.weekConfirmDialog}

      {leavingCar ? (
        <ConfirmDialog
          isOpen
          title={page.leaveConfirmTitle}
          message={fill(page.leaveConfirmMessageTemplate ?? '', {
            nickname: leavingCar.leaveAction.nickname ?? '',
          })}
          okLabel={page.confirmOkLabel}
          cancelLabel={page.confirmCancelLabel}
          busy={leaveBusy}
          onOk={() => {
            setLeaveBusy(true);
            void runMutation('SeatGridLeaveMutation',
              { input: { groupingId: leavingCar.id, uid: leavingCar.leaveAction.uid } },
              'leaveGrouping')
              .then((res) => {
                if (res.ok) {
                  show('success', page.leaveToastLeft);
                  setLeavingCar(null);
                  refetch();
                } else {
                  show('error', failureText(page.leaveToastFailedTemplate, res.error, unknown));
                }
              })
              .finally(() => setLeaveBusy(false));
          }}
          onCancel={() => setLeavingCar(null)}
        />
      ) : null}

      {joiningCar ? (
        <JoinDialog
          slug={slug}
          groupingId={joiningCar.id}
          seatIndex={joiningCar.joinAction.seatIndex}
          selfName={defaultNickname}
          customFields={joiningCar.customFields ?? []}
          page={page}
          autoSignup={joiningCar.joinAction.autoSignup ?? null}
          unknown={unknown}
          show={show}
          onClose={() => setJoiningCar(null)}
          onJoined={() => { setJoiningCar(null); refetch(); }}
        />
      ) : null}

      {proxyCar ? (
        <JoinDialog
          slug={slug}
          groupingId={proxyCar.id}
          seatIndex={proxyCar.proxyAction.seatIndex}
          selfName={defaultNickname}
          customFields={proxyCar.customFields ?? []}
          page={page}
          initialMode="proxy"
          unknown={unknown}
          show={show}
          onClose={() => setProxyCar(null)}
          onJoined={() => { setProxyCar(null); refetch(); }}
        />
      ) : null}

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
