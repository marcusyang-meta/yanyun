/* Personal home composition: the signed-in root page, personal
 * first. Find cars / my cars / past combat logs across every
 * guild the viewer belongs to; guilds themselves stay a secondary
 * entry list on the client (viewer.guilds).
 *
 * Permission is composition, as everywhere: only bound guilds the
 * viewer is a member of contribute rows, and a past log appears
 * only while its guild's combat-report surface is active (the
 * same tier verdict the car report page applies — absent and
 * locked both withhold the row, so the paygate-OFF zero-footprint
 * rule holds). No access flags are shipped; the section a car
 * sits in is the relationship.
 */
import { getReminderConfig } from './reminder.ts';
import type { HomeLane, HomeFilters } from './events.ts';
import type { Context } from '../platform/context.ts';
import { loadersOf } from '../platform/loaders.ts';
import { ShellBase, ctxMemoOf, defineTextGens, getGuildAccess } from '../platform/graphql-base.ts';
import { fmtStartsAt, tierSurfaceState } from '../platform/index.ts';
import { listTenantSlugs } from '../guilds/index.ts';
import { resolveGuildAvatarUrl } from '../guilds/guildavatar.ts';
import { homeConflicts, listPersonalHomeEvents, listEventRowsByIds, type PersonalHomeEventRow } from './events.ts';
import { listPersonalHomeEncounters, type PersonalHomeEncounterRow } from './combat-reports.ts';
import { lazyMaterializeSeriesForList, toGrouping } from './graphql.ts';

interface MemberGuild {
  id: number;
  slug: string;
  name: string;
}

const PAGE_SIZE = 12;
const LOG_LIMIT = 12;

function memberGuilds(ctx: Context): Promise<MemberGuild[]> {
  if (!ctx.user) return Promise.resolve([]);
  // One verdict wave per request: the shell query and the home
  // query ride the same HTTP batch and share this ctx.
  return ctxMemoOf(ctx, 'personalHomeMemberGuilds', () => memberGuildsUncached(ctx));
}

async function memberGuildsUncached(ctx: Context): Promise<MemberGuild[]> {
  const tenants = await listTenantSlugs(ctx.env.DB);
  const verdicts = await Promise.all(
    (tenants || []).map((t) => getGuildAccess(ctx.env.DB, ctx.user, t.slug, ctx.request, undefined, loadersOf(ctx))),
  );
  const out: MemberGuild[] = [];
  for (const a of verdicts) {
    if (a.bound && a.isMember && a.tenant) {
      out.push({ id: Number(a.tenant.id), slug: a.tenant.slug, name: a.tenant.guild_name });
    }
  }
  return out;
}

function fmtMs(ms: number): string {
  const totalSec = Math.max(0, Math.round((ms || 0) / 1000));
  const m = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export class PersonalHomeCarShell extends ShellBase {
  // data: { guild, ev, mine }
  get guild(): MemberGuild { return this.data.guild; }
  get ev(): PersonalHomeEventRow { return this.data.ev; }
  genGuildSlug(){ return this.guild.slug; }
  genGuildName(){ return this.guild.name; }
  genGuildAvatarUrl(){
    return this.memo('avatarUrl', async () => {
      let origin = '';
      try { origin = new URL(this.ctx.request.url).origin; } catch { /* relative fallback */ }
      return resolveGuildAvatarUrl(this.db, this.guild.slug, origin).catch(() => null);
    });
  }
  genGrouping(){ return toGrouping(this.ctx, this.ev); }
  async genMetaText(){
    // Reserved cards name the series relationship first, so the
    // section reads as fixed/auto-signup, not another signup list.
    const parts = this.data.reserved
      ? [this.t('personalHome_reservedTitle'), this.guild.name]
      : [this.guild.name];
    if (this.ev.dungeon) parts.push(String(this.ev.dungeon));
    const leader = await toGrouping(this.ctx, this.ev).genCreatorName().catch(() => null);
    if (leader) parts.push(this.t('personalHome_leaderTemplate', { name: leader }));
    return parts.join(' · ');
  }
  genSeriesStateText(){
    if (!this.data.reserved) return null;
    if (this.ev.viewer_auto_signup) return this.t('personalHome_reservedAutoState');
    if (this.ev.viewer_series_leader) return this.t('personalHome_reservedLeaderState');
    return null;
  }
  // Cancel-reserved semantics: auto-signup members cancel the
  // reservation (opt-out); the series leader stops the series.
  // Presence is the verdict; kind tells the client which
  // existing mutation to run.
  genCancelReservedKind(){
    if (!this.data.reserved) return null;
    if (this.ev.viewer_auto_signup) return 'auto';
    if (this.ev.viewer_series_leader) return 'stop';
    return null;
  }
  genCancelReservedLabel(){
    const kind = this.genCancelReservedKind();
    if (kind === 'stop') return this.t('groupingDetail_recurrenceStopButton');
    return kind === 'auto' ? this.t('personalHome_disableAuto') : null;
  }
  genCancelReservedHint(){
    const kind = this.genCancelReservedKind();
    if (kind === 'stop') return this.t('groupingDetail_recurrenceConfirmMessage', { title: this.ev.title });
    return kind === 'auto' ? this.t('personalHome_disableAutoHint') : null;
  }
  async genReminderMinutes(){
    if (!this.ev.starts_at_utc || !this.ev.viewer_seated) return null;
    const cfg = await ctxMemoOf(this.ctx, 'homeReminder:' + this.guild.slug,
      () => getReminderConfig(this.db, this.guild.slug).catch(() => null));
    return cfg?.enabled && cfg.webhook && cfg.offsets.length ? Math.min(...cfg.offsets) : null;
  }
  genSeatsText(){
    const occupied = Number(this.ev.signup_count || 0);
    const max = Number(this.ev.max_slots || 0);
    if (this.data.reserved) {
      const status = this.data.mine ? this.t('personalHome_reservedSeated') : this.t('personalHome_reservedUnseated');
      return `${status} · ${occupied}/${max}`;
    }
    if (this.data.mine) {
      return this.t('personalHome_seatedTemplate', { occupied, max });
    }
    return this.t('personalHome_seatsLeftTemplate', { count: Math.max(0, max - occupied) });
  }
}

export class PersonalHomeLogShell extends ShellBase {
  // data: { guild, row, carTitle }
  get guild(): MemberGuild { return this.data.guild; }
  get row(): PersonalHomeEncounterRow { return this.data.row; }
  genEncounterId(){ return String(this.row.id); }
  genGroupingId(){ return String(this.row.event_id); }
  genGuildSlug(){ return this.guild.slug; }
  genGuildName(){ return this.guild.name; }
  genGuildAvatarUrl(){
    return this.memo('avatarUrl', async () => {
      let origin = '';
      try { origin = new URL(this.ctx.request.url).origin; } catch { /* relative fallback */ }
      return resolveGuildAvatarUrl(this.db, this.guild.slug, origin).catch(() => null);
    });
  }
  genBossName(){ return this.row.boss_name || this.t('combatReport_bossFallback'); }
  genCarTitle(){ return this.data.carTitle || ''; }
  genStartedAtText(){
    if (this.row.started_at_ms > 0) {
      return this.t('combatReport_startedAtText', {
        time: fmtStartsAt(Math.floor(this.row.started_at_ms / 1000), this.locale, this.ctx.tz),
      });
    }
    return this.t('combatReport_importedAtText', {
      time: fmtStartsAt(this.row.created_at, this.locale, this.ctx.tz),
    });
  }
  genDurationText(){
    return this.t('personalHome_durationTemplate', { duration: fmtMs(this.row.duration_ms) });
  }
  genResultText(){
    return this.t(this.row.result === 'kill'
      ? 'combatReport_resultKill'
      : this.row.result === 'wipe' ? 'combatReport_resultWipe' : 'combatReport_resultUnknown');
  }
  genSourceText(){
    return this.t(this.row.uploaded_by_viewer
      ? 'personalHome_uploadedByMeLabel'
      : 'personalHome_tookPartLabel');
  }
  genMetaText(){
    return [this.guild.name, this.data.carTitle, this.genSourceText()]
      .filter(Boolean).join(' · ');
  }
}

export class PersonalHomePageCopyShell extends ShellBase {}

const PAGE_COPY_SPEC: [string, string][] = [
  ['upcoming', 'personalHome_upcoming'],
  ['departed', 'personalHome_departed'],
  ['inMinutes', 'personalHome_inMinutes'],
  ['confirmed', 'personalHome_confirmed'],
  ['confirmSeat', 'personalHome_confirmSeat'],
  ['undoSeat', 'personalHome_undoSeat'],
  ['pending', 'personalHome_pending'],
  ['leading', 'personalHome_leading'],
  ['needHealer', 'personalHome_needHealer'],
  ['recruit', 'personalHome_recruit'],
  ['remind', 'personalHome_remind'],
  ['attendRequest', 'personalHome_attendRequest'],
  ['reservedNext', 'personalHome_reservedNext'],
  ['planned', 'personalHome_planned'],
  ['noReminder', 'personalHome_noReminder'],
  ['pushOff', 'personalHome_pushOff'],
  ['pushRetry', 'personalHome_pushRetry'],
  ['pushOn', 'personalHome_pushOn'],
  ['calendar', 'personalHome_calendar'],
  ['editSeat', 'personalHome_editSeat'],
  ['noPending', 'personalHome_noPending'],
  ['openSeats', 'personalHome_openSeats'],
  ['conflict', 'personalHome_conflict'],
  ['allDays', 'personalHome_allDays'],
  ['today', 'personalHome_today'],
  ['tomorrow', 'personalHome_tomorrow'],
  ['thisWeek', 'personalHome_thisWeek'],
  ['allGuilds', 'personalHome_allGuilds'],
  ['twoSeats', 'personalHome_twoSeats'],
  ['dungeonSearch', 'personalHome_dungeonSearch'],
  ['clearFilters', 'personalHome_clearFilters'],
  ['stale', 'personalHome_stale'],
  ['leaveSeat', 'personalHome_leaveSeat'],
  ['keepSeat', 'personalHome_keepSeat'],
  ['joinAgain', 'personalHome_joinAgain'],
  ['verifySeat', 'personalHome_verifySeat'],
  ['retryHome', 'personalHome_retryHome'],
  ['joinGuild', 'personalHome_joinGuild'],
  ['previousPage', 'personalHome_previousPage'],
  ['nextPage', 'personalHome_nextPage'],
  ['findNow', 'personalHome_findNow'],
  ['joinLabel', 'groupingList_join'],
  ['leaveLabel', 'seat_leaveConfirmTitle'],
  ['seatProxyTabLabel', 'seat_proxyTab'],
  ['fullLabel', 'groupingDetail_fullHint'],
  ['statusClosedLabel', 'groupingList_statusClosed'],
  ['undatedGroupLabel', 'groupingList_undatedGroup'],
  ['peopleTemplate', 'groupingList_people'],
  ['seatsLeftTemplate', 'groupingList_seatsLeft'],
  ['leaderLabel', 'seat_leader'],
  ['typeShortActivity', 'groupingType_shortActivity'],
  ['typeShortTalent', 'groupingType_shortTalent'],
  ['typeShortRace', 'groupingType_shortRace'],
  ['typeShortTower', 'groupingType_shortTower'],
  ['typeShortGather', 'groupingType_shortGather'],
  ['typeShortCoopExplore', 'groupingType_shortCoopExplore'],
  ['seatModalTitleTemplate', 'seat_modalTitle'],
  ['seatModalSubtitle', 'seat_modalSubtitle'],
  ['seatNameLabel', 'seat_nameLabel'],
  ['seatNamePlaceholder', 'seat_namePlaceholder'],
  ['seatSelfTabLabel', 'seat_selfTab'],
  ['seatSelfNameHint', 'seat_selfNameHint'],
  ['seatProxySearchPlaceholder', 'seat_proxySearchPlaceholder'],
  ['seatProxyPickRequired', 'seat_proxyPickRequired'],
  ['seatProxyEmptyText', 'seat_proxyEmpty'],
  ['seatProxyRecentLabel', 'seat_proxyRecentLabel'],
  ['seatProxyAllLabel', 'seat_proxyAllLabel'],
  ['seatProxyNoResultsText', 'seat_proxyNoResults'],
  ['seatSectLabel', 'seat_sectLabel'],
  ['seatCancelLabel', 'common_cancel'],
  ['seatConfirmJoinLabel', 'seat_confirmJoin'],
  ['seatJoiningLabel', 'seat_joining'],
  ['seatToastSect', 'seat_toastSect'],
  ['seatToastJoined', 'seat_toastJoined'],
  ['seatToastJoinFailedTemplate', 'seat_toastJoinFailed'],
  ['seatWeekDuplicateTitle', 'seat_weekDuplicateTitle'],
  ['leaveConfirmTitle', 'seat_leaveConfirmTitle'],
  ['leaveConfirmMessageTemplate', 'seat_leaveConfirmMessage'],
  ['leaveToastLeft', 'seat_toastLeft'],
  ['leaveToastFailedTemplate', 'seat_toastLeaveFailed'],
  ['confirmOkLabel', 'common_confirm'],
  ['confirmCancelLabel', 'common_cancel'],
];

export class PersonalHomeShell extends ShellBase {
  // data: { guilds }
  get guilds(): MemberGuild[] { return this.data.guilds; }

  genTitle(){
    const name = this.ctx.user ? String(this.ctx.user.name || '') : '';
    return this.t('personalHome_titleTemplate', { name });
  }
  genPage(){ return new PersonalHomePageCopyShell(this.ctx, {}); }

  async cars(lane: HomeLane, filters: HomeFilters) {
    const user = this.ctx.user!;
    const guilds = this.guilds.filter(g => !filters.guildSlug || g.slug === filters.guildSlug);
    if (!guilds.length) return [];
    await Promise.all(guilds.map(g => this.memo('materialize:' + g.id,
      () => lazyMaterializeSeriesForList(this.ctx, g.id, g.slug))));
    const rows = await listPersonalHomeEvents(this.db, {
      tenants: guilds.map(g => g.id), discordId: String(user.discordId), userId: Number(user.userId),
      fromUtc: Math.floor(Date.now() / 1000) - 7200, lane, filters, limit: PAGE_SIZE + 1,
    });
    const conflicts = lane === 'find' ? await homeConflicts(this.db, this.guilds.map(g => g.id),
      String(user.discordId), rows.map(r => Number(r.starts_at_utc)).filter(Boolean)) : [];
    const byTenant = new Map(guilds.map(g => [g.id, g]));
    return rows.slice(0, PAGE_SIZE).map((ev, index) => new PersonalHomeCarShell(this.ctx, {
      guild: byTenant.get(Number(ev.tenant)), ev, mine: !!ev.viewer_seated, reserved: lane === 'reserved',
      conflictTitle: conflicts.find(c => c.starts_at_utc === ev.starts_at_utc)?.title,
      nextCursor: index === PAGE_SIZE - 1 && rows.length > PAGE_SIZE
        ? String(ev.starts_at_utc ?? 9999999999) + ':' + ev.id : null,
    }));
  }

  genPastLogs(){
    return this.memo('pastLogs', async () => {
      const user = this.ctx.user!;
      const rows = await listPersonalHomeEncounters(this.db, {
        tenants: this.guilds.map((g) => g.id),
        userId: Number(user.userId),
        discordId: String(user.discordId),
        limit: 48,
      });
      if (!rows.length) return [];
      // Tier verdict per guild, one wave: only an active combat
      // report surface may surface its logs here.
      const states = await Promise.all(
        this.guilds.map((g) => tierSurfaceState(this.db, g.id, 2, loadersOf(this.ctx)).catch(() => 'absent')),
      );
      const active = new Map<number, MemberGuild>();
      this.guilds.forEach((g, i) => { if (states[i] === 'open') active.set(g.id, g); });
      const visible = rows.filter((r) => active.has(Number(r.tenant))).slice(0, LOG_LIMIT);
      if (!visible.length) return [];
      const cars = await listEventRowsByIds(this.db, visible.map((r) => Number(r.event_id))).catch(() => []);
      const titleById = new Map((cars || []).map((c) => [Number(c.id), String(c.title || '')] as const));
      return visible.map((row) => new PersonalHomeLogShell(this.ctx, {
        guild: active.get(Number(row.tenant)),
        row,
        carTitle: titleById.get(Number(row.event_id)) || '',
      }));
    });
  }
}

const PERSONAL_HOME_TEXT_SPEC: [string, string][] = [
  ['subtitle', 'personalHome_subtitle'],
  ['findTitle', 'personalHome_findTitle'],
  ['findSubtitle', 'personalHome_findSubtitle'],
  ['findEmptyText', 'personalHome_findEmpty'],
  ['myCarsTitle', 'personalHome_myCarsTitle'],
  ['myCarsSubtitle', 'personalHome_myCarsSubtitle'],
  ['myCarsEmptyText', 'personalHome_myCarsEmpty'],
  ['reservedTitle', 'personalHome_reservedTitle'],
  ['reservedSubtitle', 'personalHome_reservedSubtitle'],
  ['reservedEmptyText', 'personalHome_reservedEmpty'],
  ['logsTitle', 'personalHome_logsTitle'],
  ['logsSubtitle', 'personalHome_logsSubtitle'],
  ['logsEmptyText', 'personalHome_logsEmpty'],
  ['guildsTitle', 'personalHome_guildsTitle'],
  ['guildsSubtitle', 'personalHome_guildsSubtitle'],
  ['viewCarLabel', 'personalHome_viewCarLabel'],
  ['viewReportLabel', 'personalHome_viewReportLabel'],
  ['gearLabel', 'personalHome_gearLabel'],
  ['dexLabel', 'personalHome_dexLabel'],
];

export const personalHomeTypes = {
  PersonalHome: {
    title: (p: PersonalHomeShell) => p.genTitle(),
    findCars: (p: PersonalHomeShell, args: HomeFilters) => p.cars('find', args),
    myCars: (p: PersonalHomeShell, args: HomeFilters) => p.cars('mine', args),
    reservedCars: (p: PersonalHomeShell, args: HomeFilters) => p.cars('reserved', args),
    leadingCars: (p: PersonalHomeShell, args: HomeFilters) => p.cars('leading', args),
    pastLogs: (p: PersonalHomeShell) => p.genPastLogs(),
    page: (p: PersonalHomeShell) => p.genPage(),
    ...defineTextGens(PersonalHomeShell, PERSONAL_HOME_TEXT_SPEC),
  },
  PersonalHomeCar: {
    guildSlug: (p: PersonalHomeCarShell) => p.genGuildSlug(),
    guildName: (p: PersonalHomeCarShell) => p.genGuildName(),
    guildAvatarUrl: (p: PersonalHomeCarShell) => p.genGuildAvatarUrl(),
    grouping: (p: PersonalHomeCarShell) => p.genGrouping(),
    metaText: (p: PersonalHomeCarShell) => p.genMetaText(),
    seatsText: (p: PersonalHomeCarShell) => p.genSeatsText(),
    seriesStateText: (p: PersonalHomeCarShell) => p.genSeriesStateText(),
    conflictTitle: (p: PersonalHomeCarShell) => p.data.conflictTitle ?? null,
    nextCursor: (p: PersonalHomeCarShell) => p.data.nextCursor,
    reminderMinutes: (p: PersonalHomeCarShell) => p.genReminderMinutes(),
    dungeonText: (p: PersonalHomeCarShell) => p.ev.dungeon,
    autoEnrolled: (p: PersonalHomeCarShell) => !!p.ev.viewer_auto_signup,
    cancelReservedHint: (p: PersonalHomeCarShell) => p.genCancelReservedHint(),
    cancelReservedKind: (p: PersonalHomeCarShell) => p.genCancelReservedKind(),
    cancelReservedLabel: (p: PersonalHomeCarShell) => p.genCancelReservedLabel(),
  },
  PersonalHomeLog: {
    encounterId: (p: PersonalHomeLogShell) => p.genEncounterId(),
    groupingId: (p: PersonalHomeLogShell) => p.genGroupingId(),
    guildSlug: (p: PersonalHomeLogShell) => p.genGuildSlug(),
    guildName: (p: PersonalHomeLogShell) => p.genGuildName(),
    guildAvatarUrl: (p: PersonalHomeLogShell) => p.genGuildAvatarUrl(),
    bossName: (p: PersonalHomeLogShell) => p.genBossName(),
    carTitle: (p: PersonalHomeLogShell) => p.genCarTitle(),
    startedAtText: (p: PersonalHomeLogShell) => p.genStartedAtText(),
    durationText: (p: PersonalHomeLogShell) => p.genDurationText(),
    resultText: (p: PersonalHomeLogShell) => p.genResultText(),
    sourceText: (p: PersonalHomeLogShell) => p.genSourceText(),
    metaText: (p: PersonalHomeLogShell) => p.genMetaText(),
  },
  PersonalHomePageCopy: {
    ...defineTextGens(PersonalHomePageCopyShell, PAGE_COPY_SPEC),
  },
};

/* Viewer.personalHome entry: signed-out viewers get null (the
 * landing page is their home); signed-in viewers always get the
 * composition, empty sections included — onboarding for the
 * guild-less rides below it on the client. */
export async function personalHomeResult(ctx: Context) {
  if (!ctx.user) return null;
  const guilds = await memberGuilds(ctx);
  return new PersonalHomeShell(ctx, { guilds });
}
