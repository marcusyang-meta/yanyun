import type { Context } from '../platform/context.ts';
import { vcOf } from '../platform/context.ts';
import { loadersOf, pairKey, liveNicksForTenant } from '../platform/loaders.ts';
 './events.ts';
import { mintShortLink, shortLinkUrl, canonicalGroupingUrl, canonicalGuildUrl, subdomainGroupingUrl } from './shortlinks.ts';
import { GROUPING_DEFAULT_CREATED_BY } from './events.ts';
/* groupings domain GraphQL: grouping shells, list/detail pages, and all grouping mutations. */
import {
  clampBlocksVersion, substituteForVersion, weekWindowUtc, startsAtEpoch,
  fmtStartsAt, groupByLocalDay, TYPE_SHORT_KEY, HEALER_SECT, tierLocked,
} from '../platform/index.ts';
import { tlCalculateExcel } from '../gear/index.ts';
import { getUserServers, getGuildNick, maybeRefreshGuildNicks, getUserLocalePref, setUserLocalePref } from '../identity/auth.ts';
import { upsertGuildMember } from './index.ts';
import { isValidPushToken, savePushToken, deletePushToken } from '../platform/index.ts';
import { evaluateHeirloomPushes } from '../gear/index.ts';
import { translate, negotiateLocale, SUPPORTED_LOCALES, CATALOG } from '../platform/index.ts';
import { logError } from '../platform/index.ts';
import { getGuildAvatarMeta, avatarPath, recordGuildAudit } from '../guilds/index.ts';
import { getSettingValue, setSettingValue, listSettingsByKey, parseGuildSubdomainSlug, isGuildSubdomainEnabled, guildSubdomainOrigin, isLiveCustomDomainHost } from '../guilds/index.ts';
import { getUsernameRow, getDiscordIdByUserId } from '../identity/index.ts';
import { getGuildMember } from '../identity/index.ts';
import { getBossById, listBossesByDungeon, listSchoolsFull, listSchoolsNameSlug, getSchoolNameBySlug, listSchoolBis, getSchoolBisJsonBySchool, listSchoolRotations, listSlotAffixByBuild, listAffixMax, listAffixMaxValues } from '../dex/index.ts';
import { getDungeonNameSizeById, listDungeonsDex, getLatestDungeonVersion } from '../dex/index.ts';
import {
  getTenantRow, getTenantRowById, getGuildIdBySlug, getTenantSlug, listTenantSlugs, listTenantsDirectory, insertTenant,
} from '../guilds/index.ts';
import {
  getEventRow, getEventTenantCreator, listEventsByTenantType, listEventsByTenant,
  insertEvent, updateEventFields, setEventStatus, deleteEventCascade,
  capturedTzOrNull,
} from './index.ts';
import {
  listGroupingTemplates, getGroupingTemplate, insertGroupingTemplate,
  updateGroupingTemplateFields, deleteGroupingTemplate as deleteGroupingTemplateRow,
  templateOffsetFromStartsAt,
  type GroupingTemplateRow,
} from './index.ts';
import {
  listCustomFields, parseCustomFieldDefs, validateSignupAnswers,
  replaceCustomFields, listSignupAnswersByEvent,
  deleteSignupAnswersByEventUid, deleteSignupAnswersByEvent,
  moveSignupAnswersToEvent,
  parseFieldOptions, type CustomFieldDef,
} from './index.ts';
import { carOgImageUrl, guildWeekOgImageUrl } from './reminder.ts';
import { findWeekDuplicateCar } from './week-duplicate.ts';
import { publicRides, updateLobby, lobbyTypes } from './lobby-graphql.ts';
import { resolveSharedGrouping } from './shareview.ts';
import { schedulingAdviceResolvers, composeGroupingSchedulingAdvice, composeCrossCarAdvice, renderAdviceReason, adviceRoleLabel } from './scheduling-graphql.ts';
import { buildMemberFacts, buildTeamDraft, rankSubstitutes } from './scheduling.ts';
import { recapSurfaceForGrouping, recapResolvers } from './recap-graphql.ts';
import { combatReportSurfaceForGrouping, combatResolvers } from './combat-graphql.ts';
import {
  listSignupSeats, listSignupSeatsBasic, listSignupNamesStamps,
  listSignupsByEvent, countSignupsByEvent,
  insertSignups, insertSignupWithCapacityGuard, deleteSignupByEventUid, deleteSignupsByEvent,
  deleteSignupByIdAndEvent, moveSignupToEvent,
  updateSignupWeaponRoleByUid,
} from './index.ts';
import { planCloneSeats, nextCloneDefaultStart } from './clone.ts';
import {
  createRecurrenceRuleForEvent, getActiveRecurrenceForEvent, getRecurrenceRule,
  stopRecurrenceRule, materializeRecurrenceForEvent,
  materializeOverdueRecurrencesForTenant, materializeRecurrenceIfOverdueForEvent,
  type MaterializeOptions,
} from './recurrence.ts';
import {
  getAutoSignupOptIn, upsertAutoSignupOptIn, deleteAutoSignupOptIn,
  isMissingAutoSignupTable,
} from './auto-signup.ts';
import { findSeatByEventAndDiscord, getLastUsedWeapon, getSignupByEventUid } from './signups.ts';
import { fmtCarStartLocalParts, fmtCarStartTimeText } from './car-tz.ts';
import {
  listGearItems, insertGearItem, updateGearItemRow, deleteGearItemRow,
  listGearBuilds, insertGearBuild, deleteGearBuildRow,
} from '../gear/index.ts';
import {
  GP_SLOTS, GP_GEAR_SLOTS, GP_AFFIX, GP_BUILDS, GP_SLOTS_BIG, GP_SLOTS_SMALL,
  GP_BASE_FIELDS, GP_BASE_PRESET, GP_BASE_FIELD_LABELS, GP_XINFA, GP_TALENT_ROWS,
  GP_BUILD_DINGYIN, GP_DINGYIN_LEFT, GP_DINGYIN_RIGHT_MAX, GP_BOW_JUE_VALUES,
  GP_BOW_RECOMMEND, GP_PASTE_NAME_TO_KEY, GP_NAME_TO_CLASS, GP_CLASS_LABEL,
  GP_SLOT_ALIAS, GP_OCR_EXTRA_ALIAS, GP_LEGACY_KEY, GP_SCHOOL_TAG_LIST,
  GP_DEMO_KIT, GP_DIM_ROWS, GP_QUICK_BAR_NAMES, GP_BUILD_SECT, GP_WUXUE_NAMES,
  gpTalentText, gpClassOf, gpSanitizeGearData, gpPlan, gpAutoCombine,
  gpParsePaste, gpQuickCalc,
} from '../gear/index.ts';
import {
  enDungeonName, enBossName, enSectName, enBuildSchool, enAffixName,
  enAffixSys, enMartialArtName, enClassLabel, enGearSetName,
} from '../dex/index.ts';
import {
  ShellBase, defineTextGens, loadMyLocalePref, errText, assertTenant,
  getTenantSetting, setTenantSetting, isDevRequest, getServersForUser,
  serverCanManage, getGuildAccess, getGuildAdminAccess, publishGroupingEvent, requireWrite,
  getGroupingManageVerdict, groupingManageGate,
  getSeatModifyContext, seatModifyVerdict, seatModifyGate,
  sha256hexLocal, rateLimitGql as rateLimit, getClientIp, s, roleOf, newUid,
  TAB_TO_TYPE, TYPE_TO_ENUM, GUILD_TABS, getGameVersion, getCurrentVersionCode,
  PayloadBase, GroupingPayloadShell, SeatPayloadShell, DeletePayloadShell, TemplatePayloadShell,
  CreateGuildPayloadShell, UpdateLocalePayloadShell, uFail, gFail, sFail, dFail, cFail, tFail,
} from '../platform/graphql-base.ts';
import { EmptyStateBlockShell, SectionHeaderBlockShell, NavigateActionShell, GroupingCardBlockShell, FallbackBlockShell, TextBlockShell, ChipRowBlockShell, SectionBlockShell, SeatGridBlockShell, SpacerBlockShell, ActionButtonBlockShell, UncompleteActionShell, EditActionShell, DisbandActionShell, CompleteActionShell, SeatEntryShell, ProxyJoinActionShell, JoinActionShell, LeaveActionShell, BlockShell, RowBlockShell, ColumnBlockShell, CardBlockShell, DividerBlockShell, KeyValueBlockShell, ListRowBlockShell, OpenDialogActionShell, ShareActionShell, NavigateRouteActionShell, LocalStateActionShell, ShareImageActionShell, ApplyTemplateActionShell, FormBlockShell, TextInputBlockShell, SegmentedBlockShell, SelectBlockShell, ToggleBlockShell, WheelPickerBlockShell, MenuBlockShell } from '../platform/index.ts';
import { DungeonShell, DexPageShell } from '../dex/index.ts';
import { selfStampFor, identityNamesFor, canonicalSignupName, identityNameForDiscordId, resolveSeatName } from '../identity/index.ts';

/* Roster-only seat names (ruling 2026-11-02): a seat save carrying a
 * name that resolves to nobody on the guild's rosters
 * (identity chain / guild roster / game-name roster) is rejected as
 * a whole — nothing is written — and the error lists the unresolved
 * names so the editor knows exactly what to put on a roster first. */
const seatNamesNotInRosterFail = (ctx: Context, names: string[]) => new GroupingPayloadShell(ctx, {
  ok: false, errorCode: 'seatNamesNotInRoster', errorParams: { names: names.join('、') },
});

/* Weekly duplicate signup: the member already holds a seat in
 * another car in the target car's week; the rejection names that
 * car (title + start time, formatted for the viewer) so the client
 * can ask for confirmation with real information. */
const weekDuplicateFail = (ctx: Context, dup: { title: string; startsEpoch: number }) => new SeatPayloadShell(ctx, {
  ok: false,
  errorCode: 'alreadyBookedThisWeek',
  errorParams: { title: dup.title, time: fmtStartsAt(dup.startsEpoch, ctx.locale || 'zh-CN', ctx.tz) },
});

/* Clone payload: GroupingPayload plus the names whose seats could
 * not be carried into the new car (reported back to the operator). */
export class CloneGroupingPayloadShell extends GroupingPayloadShell {
  genSkippedNames(){ return this.data.skippedNames || []; }
}
const cloneFail = (ctx: Context, code: any) => new CloneGroupingPayloadShell(ctx, { ok: false, errorCode: code });

/* Auto-signup toggle object for one car: composed only when the
 * car belongs to an active weekly series and the viewer may write
 * in the guild; null otherwise (no toggle renders, join dialog or
 * detail). enabled is the viewer's own opt-in state for the
 * series. A missing opt-in table (preview before migration 0047
 * applies) reads as null, never an error. Shared by the detail
 * page shell and the list card's joinAction so both surfaces seed
 * the same control. */
async function composeAutoSignupControl(shell: ShellBase, ev: any) {
  if (!shell.ctx.user) return null;
  const rule = await getActiveRecurrenceForEvent(shell.db, ev);
  if (!rule) return null;
  const tRow = await getTenantRowById(shell.db, ev.tenant).catch(() => null);
  const access = await getGuildAccess(shell.db, shell.ctx.user, tRow ? tRow.slug : '', shell.ctx.request, undefined, loadersOf(shell.ctx));
  if (!access.canWrite) return null;
  let optIn = null;
  try {
    optIn = await getAutoSignupOptIn(shell.db, rule.id, shell.ctx.user.userId);
  } catch (e) {
    if (isMissingAutoSignupTable(e)) return null;
    throw e;
  }
  return {
    enabled: !!optIn,
    label: shell.t('groupingDetail_autoSignupLabel'),
    hint: shell.t('groupingDetail_autoSignupHint'),
    toastEnabled: shell.t('groupingDetail_autoSignupToastEnabled'),
    toastDisabled: shell.t('groupingDetail_autoSignupToastDisabled'),
    toastFailedTemplate: shell.t('groupingDetail_autoSignupToastFailed'),
  };
}

export class GroupingShell extends ShellBase {
  constructor(ctx: Context, ev: any){ super(ctx, ev); }
  get ev() { return this.data; }
  genId(){ return String(this.ev.id); }
  genTitle(){ return this.ev.title; }
  genType(){ return TYPE_TO_ENUM[this.ev.type] || 'ACTIVITY'; }
  genStartsAt(){ return this.ev.starts_at_utc ? String(this.ev.starts_at_utc) : (this.ev.starts_at || ''); }
  // Start time prints in the viewer's local zone with no zone
  // label (marcus ruling 2026-12-26): full date + weekday + clock
  // for the detail header, bare clock under list day headers, and
  // structured parts for the list card time block. ctx.tz rides
  // the x-tz header; absent/invalid falls back to Asia/Shanghai
  // inside the formatter.
  genStartTimeText(){ return fmtCarStartTimeText(this.genStartsAt(), this.ctx.tz); }
  genStartLocalParts(){
    return this.memo('startLocalParts', () => fmtCarStartLocalParts(this.genStartsAt(), this.ctx.tz));
  }
  genStartClockText(){ return this.genStartLocalParts().clockText; }
  genStartWeekdayText(){ return this.genStartLocalParts().weekdayText; }
  genStartDateText(){ return this.genStartLocalParts().dateText; }
  // Creator display name for list-row meta: live bound-server
  // nickname first, then the roster snapshot, then the global
  // name — the same chain template creatorName uses. Null when
  // the car recorded no creator account.
  genCreatorName(){
    return this.memo('creatorName', async () => {
      const cid = await this.genCreatorDiscordId();
      if (!cid) return null;
      const live = await liveNicksForTenant(loadersOf(this.ctx), Number(this.ev.tenant), [cid])
        .catch(() => new Map<string, string>());
      if (live.get(String(cid))) return live.get(String(cid));
      const m = await loadersOf(this.ctx).guildMember.load(pairKey(this.ev.tenant, cid)).catch(() => null);
      const nick = m ? String(m.nick || '').trim() : '';
      if (nick) return nick;
      const globalName = m ? String(m.global_name || '').trim() : '';
      if (globalName) return globalName;
      const u = await getUsernameRow(this.db, String(cid)).catch(() => null);
      const name = u ? String(u.username || '').trim() : '';
      return name || null;
    });
  }
  genStatus(){ return this.ev.status || 'open'; }
  genMaxSlots(){ return this.ev.max_slots; }
  genCreatorDiscordId(){
    return this.memo('creatorDiscordId', async () => {
      if (!this.ev.creator_user_id) return null;
      // Per-request loader: a list of cars by the same leader
      // resolves the creator's Discord ID once, batched with every
      // other same-tick identity reads, not once per card.
      return loadersOf(this.ctx).discordIdByUserId.load(this.ev.creator_user_id).catch(() => null);
    });
  }
  // F7: this car's own signup-form field definitions (creator data,
  // copied from its template at creation when one was used).
  genCustomFields(){
    return this.memo('customFields', async () => {
      const rows = await loadersOf(this.ctx).customFields.load(pairKey('event', this.ev.id));
      return rows.map((r) => ({
        id: String(r.id), label: r.label,
        fieldType: r.field_type === 'choice' ? 'CHOICE' : 'TEXT',
        options: parseFieldOptions(r.options_json), required: !!r.required,
      }));
    });
  }
  genSeatRows(){
    return this.memo('seatRows', async () => {
      // Full seat rows via the per-request loader (a superset of
      // the old seat projection, same id order); seat writes in
      // this file clear the key so payloads read fresh rows.
      return loadersOf(this.ctx).seatsByEvent.load(this.ev.id);
    });
  }
  genSeats(){
    return this.memo('seats', async () => {
      const rows = await this.genSeatRows();
      const myId = this.ctx.user ? String((this.ctx.user as any).discordId) : '';
      // Display name is the person's nickname in the guild's bound
      // Discord server, resolved live from the nick snapshot —
      // the string frozen into the seat at signup is only the
      // fallback (placeholder seats, no stamp, no snapshot).
      const liveNicks = await liveNicksForTenant(
        loadersOf(this.ctx), Number(this.ev.tenant),
        rows.map((r) => r.discord_id),
      ).catch(() => new Map<string, string>());
      // Seat-modify affordance (Seat.actions): composed only for
      // seats this viewer may modify — the car's leader, the seat
      // owner, the proxy signer, or a platform admin (the shared
      // seat-modify verdict; guild admins/officers who are not
      // the leader get no actions). The viewer-scoped facts
      // (platform admin / omniscient) resolve once per request
      // through the ctx memo; the leader fact is this car's, and
      // each seat then decides by Discord-ID comparison. The
      // mutations re-verify the same verdict server-side.
      const viewerCtx = await this.ctxMemo('seatModifyViewer', () =>
        getSeatModifyContext(this.ctx.user, this.vc, { creator_user_id: null }, this.ctx.env));
      const modifyCtx = {
        ...viewerCtx,
        isLeader: !!(this.ctx.user && this.ev.creator_user_id != null
          && Number(this.ev.creator_user_id) === Number(this.ctx.user.userId)),
      };
      const seatActions = {
        cancelLabel: this.t('seat_leaveConfirmTitle'),
        changeSectLabel: this.t('seat_changeSectLabel'),
      };
      const seats = [];
      for (let i = 0; i < this.ev.max_slots; i++) {
        const r = rows[i];
        seats.push(r ? {
          index: i,
          nickname: (r.discord_id && liveNicks.get(String(r.discord_id))) || r.nickname, weapon: enSectName(this.locale, r.weapon),
          role: r.role === '奶' || r.role === '治疗' ? this.t('seat_roleHealer') : this.t('seat_roleDps'),
          uid: r.uid, occupied: true,
          healer: r.role === '奶' || r.role === '治疗',
          confirmed: modifyCtx.isLeader || (myId && String(r.discord_id) === myId) ? true : null,
          mine: !!(myId && r.discord_id && String(r.discord_id) === myId),
          actions: seatModifyVerdict(modifyCtx, r).canModify ? seatActions : null,
        } : { index: i, nickname: null, weapon: null, role: null, uid: null, occupied: false, mine: false, actions: null });
      }
      return seats;
    });
  }
  genOccupiedCount(){
    return this.memo('occupiedCount', async () => (await this.genSeatRows()).length);
  }
  // Avatar-stack members for list cards: first five seats in seat
  // order, display name from the live bound-server nickname with
  // the frozen seat name as fallback (the genSeats chain).
  genSeatedMembers(){
    return this.memo('seatedMembers', async () => {
      const rows = (await this.genSeatRows()).slice(0, 5);
      const liveNicks = await liveNicksForTenant(
        loadersOf(this.ctx), Number(this.ev.tenant),
        rows.map((r) => r.discord_id),
      ).catch(() => new Map<string, string>());
      return rows.map((r) => ({
        nickname: (r.discord_id && liveNicks.get(String(r.discord_id))) || r.nickname,
      }));
    });
  }
  genViewerSeated(){
    return this.memo('viewerSeated', async () => {
      const myId = this.ctx.user ? String((this.ctx.user as any).discordId) : '';
      if (!myId) return false;
      const rows = await this.genSeatRows();
      return rows.some((r) => r.discord_id && String(r.discord_id) === myId);
    });
  }
  // Inline sign-up action: composed only when the viewer may take
  // a seat right now — car open, a seat free, viewer not already
  // seated, viewer may write in the guild. Presence is the
  // verdict; joinGrouping re-verifies server-side. The guild
  // access verdict memoizes per tenant so a list of cards pays it
  // once, and the auto-signup control composes through the same
  // helper the detail page uses.
  genJoinAction(){
    return this.memo('joinAction', async () => {
      if (!this.ctx.user) return null;
      if ((this.ev.status || 'open') !== 'open') return null;
      const rows = await this.genSeatRows();
      if (rows.length >= (this.ev.max_slots || 0)) return null;
      if (await this.genViewerSeated()) return null;
      const access = await this.ctxMemo(`guildAccess:${this.ev.tenant}`, async () => {
        const tRow = await getTenantRowById(this.db, this.ev.tenant).catch(() => null);
        return getGuildAccess(this.db, this.ctx.user, tRow ? tRow.slug : '', this.ctx.request, undefined, loadersOf(this.ctx));
      });
      if (!access.canWrite) return null;
      // One-click signup default sect: the viewer's most
      // recently used sect from signup history. Null means the client falls
      // back to the join dialog. Memoized per tenant so a list
      // of cards resolves it once.
      const discordId = String(this.ctx.user.discordId || '');
      const defaultWeapon = discordId
        ? await this.ctxMemo(`lastUsedWeapon:${this.ev.tenant}:${discordId}`, () =>
          getLastUsedWeapon(this.db, Number(this.ev.tenant), discordId).catch(() => null))
        : null;
      return {
        seatIndex: rows.length,
        // Do not offer a one-click booking if answers are required.
        defaultWeapon: defaultWeapon && !(await this.genCustomFields()).some((f) => f.required)
          ? defaultWeapon : null,
        autoSignup: await composeAutoSignupControl(this, this.ev),
      };
    });
  }
  // Proxy-signup action: independent of the viewer's own seat.
  // One-click self signup intercepts every join entry, so without
  // a separate proxy entry the join dialog (and its proxy tab) was
  // only reachable after signing yourself up. Composed whenever
  // the car is open, a seat is free, and the viewer may write;
  // joinGrouping re-verifies server-side.
  genProxyAction(){
    return this.memo('proxyAction', async () => {
      if (!this.ctx.user) return null;
      if ((this.ev.status || 'open') !== 'open') return null;
      const rows = await this.genSeatRows();
      if (rows.length >= (this.ev.max_slots || 0)) return null;
      const access = await this.ctxMemo(`guildAccess:${this.ev.tenant}`, async () => {
        const tRow = await getTenantRowById(this.db, this.ev.tenant).catch(() => null);
        return getGuildAccess(this.db, this.ctx.user, tRow ? tRow.slug : '', this.ctx.request, undefined, loadersOf(this.ctx));
      });
      if (!access.canWrite) return null;
      return { seatIndex: rows.length };
    });
  }
  // Cancel-signup action for list cards: composed only when the
  // viewer holds a seat in an open car (full included — leaving
  // is exactly how a full car opens up). Presence is the verdict;
  // leaveGrouping re-verifies server-side.
  genLeaveAction(){
    return this.memo('leaveAction', async () => {
      if (!this.ctx.user) return null;
      if ((this.ev.status || 'open') !== 'open') return null;
      const myId = String(this.ctx.user.discordId || '');
      if (!myId) return null;
      const rows = await this.genSeatRows();
      const mine = rows.find((r) => r.discord_id && String(r.discord_id) === myId);
      return mine ? { uid: mine.uid, nickname: mine.nickname } : null;
    });
  }
  genDungeon(){
    return this.memo('dungeon', async () => {
      if (!this.ev.dungeon) return null;
      // Request-scoped dedupe by dungeon name: cards for the same
      // dungeon share one row read (and one shell, so the batched
      // bosses memo is shared too).
      return this.ctxMemo(`dungeonShell:${this.ev.dungeon}`, async () => {
        const d = await loadersOf(this.ctx).dungeonByName.load(this.ev.dungeon);
        return d ? new DungeonShell(this.ctx, d) : null;
      });
    });
  }
}

export function toGrouping(ctx: Context, ev: any) {
  return new GroupingShell(ctx, ev);
}

/* Materialization options for one request: skip notifications
 * ride waitUntil so a slow Discord/Expo round-trip never delays
 * the mutation or read that triggered materialization (the
 * push precedent). */
function materializeOpts(ctx: Context): MaterializeOptions {
  const opts: MaterializeOptions = { expoBase: ctx.env.EXPO_PUSH_BASE };
  if (ctx.executionCtx && typeof ctx.executionCtx.waitUntil === 'function') {
    opts.defer = (p) => ctx.executionCtx!.waitUntil(p);
  }
  return opts;
}

/* Instant recurrence materialization: completing or disbanding a
 * series instance runs the per-rule materialization in-request,
 * so the next instance appears immediately. There is no
 * scheduled sweep; instances that simply run their course are
 * caught by the lazy on-read backstop below. The lifecycle
 * action has already succeeded when this runs — a failure here
 * is logged and swallowed, never failed back into the mutation
 * (the series stays overdue and the next read retries). An
 * instance created inside a request goes out on the same
 * realtime publish as a hand-created car. */
async function materializeSeriesAfterLifecycle(
  ctx: Context, ev: { tenant?: number; recurrence_id?: number | null } | null,
): Promise<void> {
  if (!ev || !ev.recurrence_id) return;
  try {
    const r = await materializeRecurrenceForEvent(
      ctx.env.DB, ev, Math.floor(Date.now() / 1000), materializeOpts(ctx),
    );
    if (r.createdEventId) {
      const slug = (await getTenantRowById(ctx.env.DB, Number(ev.tenant)).catch(() => null))?.slug || '';
      publishGroupingEvent(ctx, slug, r.createdEventId, 'created');
    }
  } catch (e) {
    console.error('[recurrence] instant materialization after lifecycle change failed', e);
  }
}

/* Lazy on-read backstop (list): before a guild's car list is
 * read, materialize its overdue weekly series — the ones whose
 * latest instance ran its course with no complete/disband
 * trigger. Runs inside the read so the new instance is in the
 * very list being answered; created instances also go out on
 * the realtime publish for everyone already looking. A failure
 * is logged and swallowed: the read answers with what exists
 * and the next read retries. Gating is the caller's job, the
 * same contract as the list loader itself — this only runs
 * where the viewer may already view the guild. */
export async function lazyMaterializeSeriesForList(
  ctx: Context, guildId: number, slug: string,
): Promise<void> {
  try {
    const { createdEventIds } = await materializeOverdueRecurrencesForTenant(
      ctx.env.DB, guildId, Math.floor(Date.now() / 1000), materializeOpts(ctx),
    );
    for (const id of createdEventIds) {
      publishGroupingEvent(ctx, slug, id, 'created');
    }
  } catch (e) {
    console.error('[recurrence] lazy materialization on list read failed', e);
  }
}

/* Lazy on-read backstop (detail): opening a series car whose
 * series is overdue materializes the next instance, so a
 * member following a link to last week's car still surfaces
 * next week's. Same failure contract as the list backstop. */
async function lazyMaterializeSeriesForDetail(
  ctx: Context, ev: { tenant?: number; recurrence_id?: number | null }, slug: string,
): Promise<void> {
  if (!ev.recurrence_id) return;
  try {
    const r = await materializeRecurrenceIfOverdueForEvent(
      ctx.env.DB, ev, Math.floor(Date.now() / 1000), materializeOpts(ctx),
    );
    if (r.createdEventId) {
      publishGroupingEvent(ctx, slug, r.createdEventId, 'created');
    }
  } catch (e) {
    console.error('[recurrence] lazy materialization on detail read failed', e);
  }
}

/* ---------- Grouping templates ----------
 * A template is a guild-shared grouping configuration snapshot. The
 * shape derivation (dungeon name + seat count from type + dungeonId)
 * is shared verbatim with createGrouping, so a car built from a
 * template is field-identical to one built by hand: activity/tower
 * write no dungeon name and are always 10; talent/race with a dungeon
 * use the dungeon's size, without one the default (talent 5 / race 10).
 * Explore （联机探索） never carries a dungeon either; its seat count
 * is the one caller-chosen shape input in the system: the create /
 * template inputs carry an optional maxSlots that the callers
 * validate to 5 or 10 (badMaxSlots) before it reaches this function,
 * defaulting to 10. Every other type ignores the value entirely. */
export async function resolveGroupingShape(db: any, type: string, dungeonId: any, requestedSlots?: number): Promise<{ dungeonName: string; maxSlots: number }> {
  let maxSlots = type === 'talent' ? 5 : 10;
  let dungeonName = '';
  if (type === 'explore') {
    if (requestedSlots === 5 || requestedSlots === 10) maxSlots = requestedSlots;
    return { dungeonName, maxSlots };
  }
  if (type !== 'activity' && type !== 'tower' && dungeonId) {
    const d = await getDungeonNameSizeById(db, parseInt(dungeonId, 10) || 0);
    if (d) {
      dungeonName = d.name;
      const sz = Number(d.size);
      if (sz === 5 || sz === 10) maxSlots = sz;
    }
  }
  return { dungeonName, maxSlots };
}

export class GroupingTemplateShell extends ShellBase {
  constructor(ctx: Context, row: GroupingTemplateRow){ super(ctx, row); }
  get row() { return this.data as GroupingTemplateRow; }
  genId(){ return String(this.row.id); }
  genName(){ return this.row.name; }
  genType(){ return TYPE_TO_ENUM[this.row.type] || 'ACTIVITY'; }
  genTitle(){ return this.row.title; }
  genDungeonName(){ return this.row.dungeon ? this.row.dungeon : null; }
  // The form's dungeon picker keys on the current dex id; the template
  // stores the stable dungeon NAME (same as events.dungeon) and the id
  // is resolved live — a dungeon retired by a version change reads null.
  genDungeonId(){
    return this.memo('dungeonId', async () => {
      if (!this.row.dungeon) return null;
      const d = await loadersOf(this.ctx).dungeonByName.load(this.row.dungeon);
      return d ? String(d.id) : null;
    });
  }
  genMaxSlots(){ return this.row.max_slots; }
  genStartDaysAhead(){ return this.row.start_days_ahead; }
  genStartHour(){ return Math.floor((this.row.start_minutes || 0) / 60); }
  genStartMinute(){ return (this.row.start_minutes || 0) % 60; }
  genCreatorDiscordId(){
    return this.memo('creatorDiscordId', async () => {
      const creatorId = this.row.creator_user_id;
      if (!creatorId) return null;
      return loadersOf(this.ctx).discordIdByUserId.load(creatorId).catch(() => null);
    });
  }
  // F7: the template's signup-form fields; a car created from this
  // template receives a copy of this set as its own definitions.
  genCustomFields(){
    return this.memo('customFields', async () => {
      const rows = await loadersOf(this.ctx).customFields.load(pairKey('template', this.row.id));
      return rows.map((r) => ({
        id: String(r.id), label: r.label,
        fieldType: r.field_type === 'choice' ? 'CHOICE' : 'TEXT',
        options: parseFieldOptions(r.options_json), required: !!r.required,
      }));
    });
  }
  // Creator display name: live bound-server nickname first, then
  // the roster snapshot, then the global name.
  genCreatorName(){
    return this.memo('creatorName', async () => {
      const cid = await this.genCreatorDiscordId();
      if (!cid) return null;
      const live = await liveNicksForTenant(loadersOf(this.ctx), Number(this.row.tenant), [cid])
        .catch(() => new Map<string, string>());
      if (live.get(String(cid))) return live.get(String(cid));
      const m = await loadersOf(this.ctx).guildMember.load(pairKey(this.row.tenant, cid)).catch(() => null);
      const nick = m ? String(m.nick || '').trim() : '';
      if (nick) return nick;
      const globalName = m ? String(m.global_name || '').trim() : '';
      if (globalName) return globalName;
      const u = await getUsernameRow(this.db, String(cid)).catch(() => null);
      const name = u ? String(u.username || '').trim() : '';
      return name || null;
    });
  }
  // Manage action set, composed only for viewers who may edit/delete
  // this template: its creator, or an admin of the template's own
  // guild (the shared grouping manage verdict on tenant +
  // creator_discord_id; omni passes in full). Everyone else gets null
  // and the clients render no edit/delete entry; the mutations
  // re-verify with the same verdict.
  async genManageActions(){
    const verdict = await getGroupingManageVerdict(this.db, this.ctx.user, this.ctx.request, this.vc, this.row, this.ctx.env, loadersOf(this.ctx));
    if (!verdict.canManage) return null;
    return {
      editLabel: this.t('groupingTemplate_edit'),
      deleteLabel: this.t('groupingTemplate_delete'),
      deleteConfirmTitle: this.t('groupingTemplate_deleteConfirmTitle'),
      deleteConfirmMessageTemplate: this.t('groupingTemplate_deleteConfirmMessage'),
    };
  }
}

export function toGroupingTemplate(ctx: Context, row: GroupingTemplateRow) {
  return new GroupingTemplateShell(ctx, row);
}

/* Shared create/update input validation for templates: name and car
 * title are required; the shape (dungeon name + seats) derives exactly
 * like a real car's; the departure offset is a day count (clamped to
 * the same 60-day horizon createGrouping enforces) plus a time-of-day. */
async function parseTemplateInput(db: any, input: any): Promise<any> {
  const name = s(input.name, 40);
  if (!name) return { error: 'templateNameRequired' };
  const title = s(input.title, 40);
  if (!title) return { error: 'titleRequired' };
  const type = TAB_TO_TYPE[input.type] || 'activity';
  // Explore-only seat choice (see resolveGroupingShape): an invalid
  // value rejects the save instead of being silently reshaped.
  let requestedSlots: number | undefined;
  if (type === 'explore' && input.maxSlots != null) {
    const ms = parseInt(input.maxSlots, 10);
    if (ms !== 5 && ms !== 10) return { error: 'badMaxSlots' };
    requestedSlots = ms;
  }
  const { dungeonName, maxSlots } = await resolveGroupingShape(db, type, input.dungeonId, requestedSlots);
  const daysAhead = Math.max(0, Math.min(60, parseInt(input.startsInDays, 10) || 0));
  const hour = parseInt(input.startHour, 10);
  const minute = parseInt(input.startMinute, 10);
  if (!(hour >= 0 && hour <= 23) || !(minute >= 0 && minute <= 59)) return { error: 'templateBadStart' };
  return { name, title, type, dungeonName, maxSlots, daysAhead, startMinutes: hour * 60 + minute };
}

// Parse 1-x/2-x talent rows from guide text (accepts real newlines and literal \n sequences).

/* ---------- Seat identity stamp (signups.discord_id) ----------
 * Stamped only when the signed-in user signs up for themselves and
 * the submitted nickname matches their own identity (the form's
 * prefilled value: their nickname snapshot on the guild's bound
 * server, or their global name) — only then may departure
 * reminders @ them precisely. Signing up someone else (their
 * name) is never stamped: that would @ the wrong person. When
 * unsure, don't stamp; sending falls back to roster/nickname
 * unique matching. */
// Identity names of a Discord user in one server's context (global name + that server's nickname).

export function touchGuildRoster(ctx: Context, access: any) {
  const run = (async () => {
    try {
      const user = ctx.user;
      if (!user || !user.discordId || !access || !access.exists || !access.canView) return;
      const db = ctx.env.DB;
      const slug = access.tenant.slug;
      const dgid = access.discordGuildId || '';
      let nick = '';
      if (dgid) {
        const n = await getGuildNick(db, user.discordId, dgid).catch(() => null);
        if (n) nick = String(n).trim();
      }
      let globalName = String(user.name || '').trim();
      const u = await getUsernameRow(db, String(user.discordId)).catch(() => null);
      if (u && String(u.username || '').trim()) globalName = String(u.username).trim();
      await upsertGuildMember(db, slug, user.discordId, nick, globalName);
      // The touch just wrote this viewer's roster row; drop the
      // roster rows cached earlier in this request so a later
      // read cannot serve the pre-touch snapshot. (Clearing after
      // the response is harmless — the registry dies with it.)
      const loaders = loadersOf(ctx);
      loaders.rosterByTenant.clear(Number(access.tenant.id));
      loaders.guildMember.clear(pairKey(Number(access.tenant.id), user.discordId));
    } catch { /* roster recording failures are silent */ }
  })();
  if (ctx.executionCtx && typeof ctx.executionCtx.waitUntil === 'function') {
    ctx.executionCtx.waitUntil(run);
  }
  return run;
}

export class GroupingListPageShell extends ShellBase {
  constructor(ctx: Context, slug: any, tab: any){ super(ctx, { slug, tab }); }
  // The Web form and mobile block tree share the same write gate. A
  // readable, unbound guild does not have a creation surface.
  private creationContext() {
    return this.memo('creationContext', async () => {
      const slug = s(this.data.slug, 40);
      const access = await getGuildAccess(this.db, this.ctx.user, slug, this.ctx.request, undefined, loadersOf(this.ctx));
      if (!access.canWrite) return null;
      const audience = this.t('groupingForm_audience', { name: access.tenant.guild_name || access.slug });
      return { access, audience };
    });
  }
  async genCreateAudience() {
    return (await this.creationContext())?.audience ?? null;
  }
  // Weekly squad image (free feature): the OG worker renders this
  // guild's open cars of the current platform week onto one card;
  // the list page only wires the share/download flow to these
  // server-composed strings, exactly like the detail page's
  // shareImageUrl. The landing link is the guild's canonical page.
  genWeekShareImageUrl(){ return guildWeekOgImageUrl(s(this.data.slug, 40)); }
  genWeekShareUrl(){ return canonicalGuildUrl(s(this.data.slug, 40)); }
  async genWeekShareText(){
    const tRow = await getTenantRow(this.db, s(this.data.slug, 40)).catch(() => null);
    return this.t('groupingList_weekShareText', { name: tRow ? tRow.guild_name || this.data.slug : this.data.slug });
  }
  // Mobile Bloks-lite: block tree for this page's content area, composed per viewer (access decides nav params and empty states), then substituted by the client's blocksVersion.
  async genBlocks({ blocksVersion, weekOffset }: any = {}){
    const v = clampBlocksVersion(blocksVersion);
    const wo = weekOffset != null && Number.isFinite(weekOffset) ? weekOffset | 0 : 0;
    return this.memo(`blocks:${v}:${wo}`, async () => {
      // The grouping list depends only on slug/tab, so it loads in
      // the same wave as the access verdict, and the viewer nick
      // overlaps the list load.
      const shellsP = this.genGroupings();
      shellsP.catch(() => { /* surfaced at the await below */ });
      const access = await getGuildAccess(this.db, this.ctx.user, this.data.slug, this.ctx.request, undefined, loadersOf(this.ctx));
      const [viewerNick, shells] = await Promise.all([
        (this.ctx.user && access.bound && access.discordGuildId)
          ? getGuildNick(this.db, this.ctx.user.discordId, access.discordGuildId).catch(() => null)
          : Promise.resolve(null),
        shellsP,
      ]);
      const [ws, we] = weekWindowUtc(wo);
      const blocks = [];
      const inWeek = shells.filter((g: any) => {
        const ts = startsAtEpoch(g.ev);
        return ts != null && ts >= ws && ts < we;
      });
      if (!inWeek.length) {
        blocks.push(new EmptyStateBlockShell(this.ctx, {
          textRef: ['groupingList_emptyInteractive'],
        }));
      } else {
        // Grouped by natural day in the viewer's local timezone within one
        // screen (one week): the header is a SectionHeaderBlock with its
        // text fully composed here from the catalog template — clients
        // neither reorder nor compose copy. Groups ascend by date,
        // groupings by start time. Timeless groupings never enter the
        // mobile week (ts != null), so there is no undated group.
        const items = inWeek.map((g: any) => ({ g, ts: startsAtEpoch(g.ev) })).filter((x): x is { g: any; ts: number } & Record<string, any> => x.ts != null);
        // Occupied counts overlap in one wave instead of a serial
        // seat read per card; block order is unchanged.
        const occupiedByShell = new Map<GroupingShell, number>();
        await Promise.all(inWeek.map(async (g) => {
          occupiedByShell.set(g, await g.genOccupiedCount());
        }));
        for (const group of groupByLocalDay(items, this.ctx.tz)) {
          const p = group.parts;
          blocks.push(new SectionHeaderBlockShell(this.ctx, {
            text: this.t('groupingList_dayGroupHeader', {
              month: p.month, day: p.day, weekday: this.t('groupingList_weekday' + p.weekday),
            }),
          }));
          for (const { g } of group.items) {
            const nav = new NavigateActionShell(this.ctx, {
              slug: access.slug, groupingId: g.genId(), name: access.tenant ? access.tenant.guild_name : access.slug,
              nick: viewerNick || '',
            });
            blocks.push(new GroupingCardBlockShell(this.ctx, { g, occupied: occupiedByShell.get(g) ?? 0, action: nav }));
          }
        }
      }
      return substituteForVersion(blocks, v, () => new FallbackBlockShell(this.ctx));
    });
  }
  // Chrome tree (Phase 1): the list screen's tab set, week
  // navigation, create entry, and admin entry composed server-side.
  // Below v5 the tree is empty and the old client's hand-written
  // chrome stays authoritative -- never FallbackBlock chrome.
  // Entry presence is the verdict: create only when writable,
  // admin only for guild admins (same verdicts as the entries they
  // replace); tab/week are LocalState parameters the host applies.
  async genChromeBlocks({ blocksVersion, weekOffset }: { blocksVersion?: number; weekOffset?: number } = {}){
    const v = clampBlocksVersion(blocksVersion);
    if (v < 5) return [];
    const wo = weekOffset != null && Number.isFinite(weekOffset) ? weekOffset | 0 : 0;
    return this.memo(`chrome:${v}:${wo}`, async () => {
      const slug = s(this.data.slug, 40);
      const access = await getGuildAccess(this.db, this.ctx.user, slug, this.ctx.request, undefined, loadersOf(this.ctx));
      const rows: BlockShell[] = [];
      const entryRow: BlockShell[] = [];
      // v7 compact chrome: create is secondary (only the card join
      // action is primary), filter tabs are chips in one scrolling
      // row, and week navigation is a compact right-aligned row.
      // Below v7 the previous composition is served unchanged.
      const compact = v >= 7;
      const menu = v >= 8;
      if (access.canWrite) {
        entryRow.push(new ActionButtonBlockShell(this.ctx, {
          label: this.t('groupingList_newCar'),
          style: compact ? 'compact' : 'primary',
          action: new OpenDialogActionShell(this.ctx, {
            dialogId: 'grouping-create', title: this.t('groupingForm_createTitle'),
          }),
        }));
      }
      const admin = await getGuildAdminAccess(
        this.db, this.ctx.user, slug, this.ctx.request, this.vc, undefined, loadersOf(this.ctx),
      ).catch(() => null);
      if (admin && admin.isAdmin) {
        entryRow.push(new ActionButtonBlockShell(this.ctx, {
          label: this.t('guildHome_adminLink'), style: menu ? 'text' : compact ? 'compact' : 'ghost',
          action: new NavigateRouteActionShell(this.ctx, { route: 'guildAdmin', slug }),
        }));
      }
      // Concrete date range between chevrons, never relative
      // week copy (marcus audit 2026-12-31).
      const [weekStart, weekEnd] = weekWindowUtc(wo);
      const weekRow = [
        new ActionButtonBlockShell(this.ctx, {
          label: '‹', style: menu ? 'text' : compact ? 'compact' : 'ghost',
          action: new LocalStateActionShell(this.ctx, { key: 'weekOffset', value: String(wo - 1) }),
        }),
        new TextBlockShell(this.ctx, {
          variant: 'muted',
          text: `${fmtStartsAt(weekStart, this.locale, this.ctx.tz)} – ${fmtStartsAt(weekEnd - 60, this.locale, this.ctx.tz)}`,
        }),
        new ActionButtonBlockShell(this.ctx, {
          label: '›', style: menu ? 'text' : compact ? 'compact' : 'ghost',
          action: new LocalStateActionShell(this.ctx, { key: 'weekOffset', value: String(wo + 1) }),
        }),
      ];
      if (menu) {
        // v8: one chrome row -- create/manage left, week text
        // buttons right; no bordered pill wall above the filters.
        rows.push(new RowBlockShell(this.ctx, {
          align: 'between', gap: 'sm',
          children: [
            new RowBlockShell(this.ctx, { align: 'start', gap: 'sm', children: entryRow }),
            new RowBlockShell(this.ctx, { align: 'end', gap: 'sm', children: weekRow }),
          ],
        }));
      } else if (compact) {
        if (entryRow.length) {
          rows.push(new RowBlockShell(this.ctx, { align: 'start', gap: 'sm', children: entryRow }));
        }
      } else if (entryRow.length) {
        rows.push(new RowBlockShell(this.ctx, { align: 'center', gap: 'md', children: entryRow }));
      }
      const tabKeys = ['ALL', 'ACTIVITY', 'TALENT', 'RACE', 'TOWER', 'EXPLORE'];
      const tabLabelKeys = [
        'groupingType_tabAll', 'groupingType_tabActivity', 'groupingType_tabTalent',
        'groupingType_tabRace', 'groupingType_tabTower', 'groupingType_tabExplore',
      ];
      rows.push(new RowBlockShell(this.ctx, {
        align: 'center', gap: compact ? 'scroll' : 'sm',
        children: tabKeys.map((key, i) => new ActionButtonBlockShell(this.ctx, {
          label: this.t(tabLabelKeys[i]),
          style: compact
            ? (this.data.tab === key ? 'chipSelected' : 'chip')
            : (this.data.tab === key ? 'primary' : 'ghost'),
          action: new LocalStateActionShell(this.ctx, { key: 'tab', value: key }),
        })),
      }));
      if (!menu) {
        rows.push(new RowBlockShell(this.ctx, {
          align: compact ? 'end' : 'center', gap: 'sm', children: weekRow,
        }));
      }
      return substituteForVersion(rows, v, () => new FallbackBlockShell(this.ctx));
    });
  }
  // Create-car form tree (Phase 1 FormBlock pilot): the whole field
  // set composed server-side -- type segmented, title, locked leader
  // name, sect/dungeon selects (options from the dex data layer),
  // explore size, native start-time wheel leaf, weekly toggle, and
  // the guild template rows (apply prefills client-side; nothing
  // writes until submit). Null when not writable or below v6; the
  // createGrouping mutation re-verifies everything on submit.
  async genCreateForm({ blocksVersion }: { blocksVersion?: number } = {}){
    const v = clampBlocksVersion(blocksVersion);
    if (v < 6) return null;
    return this.memo(`createForm:${v}`, async () => {
      const creation = await this.creationContext();
      if (!creation) return null;
      const { access, audience } = creation;
      const dex = new DexPageShell(this.ctx, {});
      const [sectOptions, dungeons, templates, viewerNick] = await Promise.all([
        dex.genSectOptions(),
        dex.genCurrent(),
        this.genGroupingTemplates(),
        (this.ctx.user && access.bound && access.discordGuildId)
          ? getGuildNick(this.db, this.ctx.user.discordId, access.discordGuildId).catch(() => null)
          : Promise.resolve(null),
      ]);
      const nickname = viewerNick || (this.ctx.user ? this.ctx.user.name : '') || '';
      const typeKeys = ['ACTIVITY', 'TALENT', 'RACE', 'TOWER', 'EXPLORE'];
      const typeLabelKeys = [
        'groupingType_tabActivity', 'groupingType_tabTalent', 'groupingType_tabRace',
        'groupingType_tabTower', 'groupingType_tabExplore',
      ];
      const initialType = typeKeys.includes(this.data.tab) ? this.data.tab : 'ACTIVITY';
      const children: BlockShell[] = [
        new TextBlockShell(this.ctx, { text: audience, variant: 'muted' }),
        new SegmentedBlockShell(this.ctx, {
          fieldKey: 'type', label: this.t('groupingForm_typeLabel'),
          options: typeKeys.map((key, i) => ({ value: key, label: this.t(typeLabelKeys[i]) })),
          initialValue: initialType,
        }),
        new TextInputBlockShell(this.ctx, {
          fieldKey: 'title', label: this.t('groupingForm_titleLabel'),
          placeholder: this.t('groupingForm_titlePlaceholder'),
          initialValue: '', required: true,
          requiredMessage: this.t('groupingForm_titleLabel'),
        }),
        new KeyValueBlockShell(this.ctx, {
          label: this.t('groupingForm_nicknameLabel'), value: nickname,
        }),
        new SelectBlockShell(this.ctx, {
          fieldKey: 'sect', label: this.t('groupingForm_sectLabel'),
          options: sectOptions.map((o) => ({ value: o.name, label: o.name })),
          initialValue: '', required: true,
          requiredMessage: this.t('groupingForm_toastSect'),
        }),
        new SelectBlockShell(this.ctx, {
          fieldKey: 'dungeonId', label: this.t('groupingForm_dungeonLabel'),
          options: [
            { value: '', label: this.t('groupingForm_dungeonNone') },
            ...dungeons.map((d) => ({ value: d.genId(), label: d.genName() })),
          ],
          initialValue: '',
          visibleWhenField: 'type', visibleWhenValues: ['TALENT', 'RACE'],
        }),
        new SegmentedBlockShell(this.ctx, {
          fieldKey: 'exploreSize', label: this.t('groupingForm_sizeLabel'),
          options: [5, 10].map((n) => ({
            value: String(n), label: this.t('groupingForm_sizeOption', { n }),
          })),
          initialValue: '10',
          visibleWhenField: 'type', visibleWhenValues: ['EXPLORE'],
        }),
        new WheelPickerBlockShell(this.ctx, {
          fieldKey: 'startsAt', label: this.t('groupingForm_startsLabel'),
          kind: 'startTime', initialValue: null,
        }),
        new ToggleBlockShell(this.ctx, {
          fieldKey: 'weekly', label: this.t('groupingForm_weeklyLabel'),
          hint: this.t('groupingForm_weeklyHint'), initialValue: false,
        }),
      ];
      if (templates.length) {
        children.push(new DividerBlockShell(this.ctx));
        children.push(new SectionHeaderBlockShell(this.ctx, {
          text: this.t('groupingTemplate_sectionTitle'),
        }));
        for (const tpl of templates) {
          children.push(new ListRowBlockShell(this.ctx, {
            title: tpl.genName(), subtitle: tpl.genTitle(),
            action: new ApplyTemplateActionShell(this.ctx, { templateId: tpl.genId() }),
          }));
        }
      }
      return new FormBlockShell(this.ctx, {
        formId: 'grouping-create', title: this.t('groupingForm_createTitle'),
        submitLabel: this.t('groupingForm_submitCreate'),
        cancelLabel: this.t('common_cancel'),
        children,
      });
    });
  }
  // Slug -> guild ID, resolved once per request and shared by the
  // list and template loaders (both address the same guild).
  resolveGuildId(){
    return this.ctxMemo(`guildIdBySlug:${s(this.data.slug, 40)}`, () =>
      getGuildIdBySlug(this.db, s(this.data.slug, 40)));
  }
  async genGroupings(){
    return this.memo('groupings', async () => {
      // completed and closed, like draft, appear in no list: they open only via a direct detail link (marcus ruling 2026-12-27: closed cars are not shown).
      const gid = await this.resolveGuildId();
      // Lazy backstop: overdue weekly series materialize before
      // the list is read, so a series whose last instance was
      // never completed/disbanded still shows its next instance
      // in this very response (no scheduled sweep exists).
      if (gid != null) {
        await lazyMaterializeSeriesForList(this.ctx, gid, s(this.data.slug, 40));
      }
      // The ALL tab is a view over every type, not a type of its own: it
      // reads the unfiltered tenant list. TAB_TO_TYPE deliberately has
      // no ALL entry, so create paths (which resolve a real type through
      // it) can never mint an "all" grouping.
      const results = gid == null ? [] : this.data.tab === 'ALL'
        ? await listEventsByTenant(this.db, gid)
        : await listEventsByTenantType(this.db, gid, TAB_TO_TYPE[this.data.tab] || 'activity');
      return results.map((ev: any) => new GroupingShell(this.ctx, ev));
    });
  }
  // The guild's shared car templates (guild-scoped, not per-tab): the
  // create form opened from any tab reads the same list. Visibility is
  // the page's own gate (the list-page query already enforced canView).
  async genGroupingTemplates(){
    return this.memo('groupingTemplates', async () => {
      const gid = await this.resolveGuildId();
      const rows = gid == null ? [] : await listGroupingTemplates(this.db, gid);
      return rows.map((r: GroupingTemplateRow) => new GroupingTemplateShell(this.ctx, r));
    });
  }
  // Premium T2 cross-car advice (P13): admins / car leaders only,
  // composed by tierSurfaceState (see scheduling-graphql.ts).
  genCrossCarAdvice(){
    return this.memo('crossCarAdvice', async () => composeCrossCarAdvice(this.ctx, s(this.data.slug, 40)));
  }
  // Weekday short names (index 0 = Sunday, aligned with JS getDay and the server's localDayParts): fills the {weekday} slot in web group-header templates; the whole table is generated per locale.
  genWeekdayNames(){
    return this.memo('weekdayNames', () => [0, 1, 2, 3, 4, 5, 6].map((i: any) => this.t('groupingList_weekday' + i)));
  }
  genCurrentVersion(){
    return this.ctxMemo('gameVersion', () => getGameVersion(this.db, loadersOf(this.ctx)));
  }
}

// Grouping list data entry (shared by groupingListPage and Guild.groupings; gating is the caller's job).
export function groupingListPage(ctx: Context, slug: any, tab: any) {
  return new GroupingListPageShell(ctx, slug, tab);
}

// Detail page under a guild (Phase 1 re-root): the Guild type is
// already the member verdict, so this only enforces tenant
// isolation -- a grouping from another guild resolves null, exactly
// like a missing one -- then mirrors the flat root's roster touch
// and lazy series materialization.
export async function groupingDetailPageForGuild(
  ctx: Context, slug: string, id: string, access: Parameters<typeof touchGuildRoster>[1],
) {
  // Do not let a malformed deep link resolve a valid numeric prefix.
  if (!/^[0-9]+$/.test(id) || !Number.isSafeInteger(Number(id))) return null;
  const ev = await getEventRow(ctx.env.DB, Number(id));
  if (!ev) return null;
  const evTenant = await getTenantRowById(ctx.env.DB, ev.tenant).catch(() => null);
  if (!evTenant || evTenant.slug !== slug) return null;
  if (access) touchGuildRoster(ctx, access);
  await lazyMaterializeSeriesForDetail(ctx, ev, slug);
  return new GroupingDetailPageShell(ctx, ev);
}

import { FORM_TEXT_SPEC, TYPE_SHORT_SPEC } from './form-text.ts';
export { FORM_TEXT_SPEC, TYPE_SHORT_SPEC };
// Template section copy for the create form (delivered by the list-page
// shell like the form* fields; the per-template edit/delete labels ride
// the template's own manageActions object instead).
export const TEMPLATE_TEXT_SPEC = [
  ['templateSectionTitle', 'groupingTemplate_sectionTitle'],
  ['templateNameLabel', 'groupingTemplate_nameLabel'],
  ['templateNamePlaceholder', 'groupingTemplate_namePlaceholder'],
  ['templateSaveLabel', 'groupingTemplate_saveFromForm'],
  ['templateUpdateLabel', 'groupingTemplate_updateSubmit'],
  ['templateEditingNoticeTemplate', 'groupingTemplate_editingNotice'],
  ['templateCancelEditLabel', 'groupingTemplate_cancelEdit'],
  ['templateEmptyText', 'groupingTemplate_empty'],
  ['templateWhenTodayTemplate', 'groupingTemplate_whenToday'],
  ['templateWhenTomorrowTemplate', 'groupingTemplate_whenTomorrow'],
  ['templateWhenDaysTemplate', 'groupingTemplate_whenDays'],
  ['templateToastSaved', 'groupingTemplate_toastSaved'],
  ['templateToastSaveFailedTemplate', 'groupingTemplate_toastSaveFailed'],
  ['templateToastDeleted', 'groupingTemplate_toastDeleted'],
  ['templateToastDeleteFailedTemplate', 'groupingTemplate_toastDeleteFailed'],
  ['templateMetaTemplate', 'groupingTemplate_metaTemplate'],
];
export const LIST_TEXT_RESOLVERS = {
  ...defineTextGens(GroupingListPageShell, [
    ['tabAllLabel', 'groupingType_tabAll'],
    ['tabActivityLabel', 'groupingType_tabActivity'],
    ['tabTalentLabel', 'groupingType_tabTalent'],
    ['tabRaceLabel', 'groupingType_tabRace'],
    ['tabTowerLabel', 'groupingType_tabTower'],
    ['tabExploreLabel', 'groupingType_tabExplore'],
    ...TYPE_SHORT_SPEC,
    ['prevWeekLabel', 'groupingList_prevWeek'],
    ['nextWeekLabel', 'groupingList_nextWeek'],
    ['weekShareImageLabel', 'groupingList_weekShareImageLabel'],
    ['weekShareImageSaved', 'groupingList_weekShareImageSaved'],
    ['weekShareImageCopied', 'groupingList_weekShareImageCopied'],
    ['weekShareImageFailed', 'groupingList_weekShareImageFailed'],
    ['weekCopyFailedManual', 'groupingList_weekCopyFailedManual'],
    ['weekHeaderTemplate', 'groupingList_weekHeader'],
    ['dayGroupHeaderTemplate', 'groupingList_dayGroupHeader'],
    ['undatedGroupLabel', 'groupingList_undatedGroup'],
    ['emptyInteractiveText', 'groupingList_emptyInteractive'],
    ['statusOpenLabel', 'groupingList_statusOpen'],
    ['statusClosedLabel', 'groupingList_statusClosed'],
    ['peopleTemplate', 'groupingList_people'],
    ['leaderLabel', 'seat_leader'],
    ['joinLabel', 'groupingList_join'],
    ['seatedLabel', 'groupingList_seated'],
    ['seatsLeftTemplate', 'groupingList_seatsLeft'],
    ['groupCountTemplate', 'groupingList_groupCount'],
    ['fullLabel', 'groupingDetail_fullHint'],
    ['leaveLabel', 'seat_leaveConfirmTitle'],
    ['leaveConfirmTitle', 'seat_leaveConfirmTitle'],
    ['leaveConfirmMessageTemplate', 'seat_leaveConfirmMessage'],
    ['leaveToastLeft', 'seat_toastLeft'],
    ['leaveToastFailedTemplate', 'seat_toastLeaveFailed'],
    // Inline sign-up dialog copy: the same seat-dialog strings the
    // detail page serves, so the list card opens the same dialog.
    ['confirmOkLabel', 'common_confirm'],
    ['confirmCancelLabel', 'common_cancel'],
    ['seatModalTitleTemplate', 'seat_modalTitle'],
    ['seatModalSubtitle', 'seat_modalSubtitle'],
    ['seatNameLabel', 'seat_nameLabel'],
    ['seatNamePlaceholder', 'seat_namePlaceholder'],
    ['seatSelfTabLabel', 'seat_selfTab'],
    ['seatProxyTabLabel', 'seat_proxyTab'],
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
    ['newCarLabel', 'groupingList_newCar'],
    ['sealText', 'groupingList_seal'],
    ...FORM_TEXT_SPEC,
    ...TEMPLATE_TEXT_SPEC,
  ]),
  // Array fields bypass defineTextGens (catalog entries are always strings): the whole table is generated here.
  weekdayNames: (p: any) => p.genWeekdayNames(),
};

/* ---------- Guild member roster entries (proxy-signup picker) ----------
 * Roster = guild_members (recorded by the read path when a user
 * enters the guild). Entries ship only via the full Guild
 * surface's memberRoster field; displayName matches the
 * server-side seat name (roster nickname, falling back to global
 * name), so the name the picker shows is the name that gets
 * seated. */

export class GroupingDetailPageShell extends ShellBase {
  constructor(ctx: Context, ev: any){ super(ctx, ev); }
  genGrouping(){
    return this.memo('grouping', () => new GroupingShell(this.ctx, this.data));
  }
  // State-aware roster hint beside the signup status: composed
  // server-side from the car's own state — open with an empty seat
  // invites joining, open and full says so, and every other state
  // (closed / completed / draft) gets no hint here (completed
  // carries its own detailCompletedHint). Null is the verdict;
  // clients render the string as-is and never branch on state.
  genDetailOpenHint(){
    return this.memo('detailOpenHint', async () => {
      const ev = this.data;
      if (ev.status !== 'open') return null;
      const rows = await loadersOf(this.ctx).seatsByEvent.load(ev.id);
      return rows.length >= (ev.max_slots || 0)
        ? this.t('groupingDetail_fullHint')
        : this.t('groupingDetail_openHint');
    });
  }
  // Manage verdict for this page's grouping (leader, or an admin of
  // the grouping's own guild — the single shared verdict in
  // graphql-base). Drives both the block-tree action composition and
  // the web manageActions object below.
  genManageVerdict(){
    return this.memo('manageVerdict', async () => {
      return getGroupingManageVerdict(this.db, this.ctx.user, this.ctx.request, this.vc, this.data, this.ctx.env, loadersOf(this.ctx));
    });
  }
  // The manage action set as a composed object: present only when the
  // viewer may manage this grouping (the mutations re-verify with the
  // same verdict). Labels reuse the page's own catalog strings.
  async genManageActions(){
    const verdict = await this.genManageVerdict();
    if (!verdict.canManage) return null;
    return {
      editLabel: this.t('groupingDetail_edit'),
      completeLabel: this.t('groupingDetail_complete'),
      completingLabel: this.t('groupingDetail_completing'),
      restoreLabel: this.t('groupingDetail_restore'),
      disbandLabel: this.t('groupingDetail_disband'),
      disbandingLabel: this.t('groupingDetail_disbanding'),
      disbandConfirmTitle: this.t('groupingDetail_disbandConfirmTitle'),
      disbandConfirmMessageTemplate: this.t('groupingDetail_disbandConfirmMessage'),
      completeConfirmTitle: this.t('groupingDetail_completeConfirmTitle'),
      completeConfirmMessageTemplate: this.t('groupingDetail_completeConfirmMessage'),
    };
  }
  // Clone ("run it again") action set: composed only for viewers who
  // may manage this car (the same verdict as manageActions); everyone
  // else gets null and no copy of the default start is sent either.
  // The default start is computed here in the viewer's timezone —
  // the source car's time-of-day on the nearest future same weekday
  // (see clone.ts) — so clients just seed their time picker with it.
  async genCloneAction(){
    const verdict = await this.genManageVerdict();
    if (!verdict.canManage) return null;
    return {
      buttonLabel: this.t('groupingDetail_cloneButton'),
      dialogTitle: this.t('groupingDetail_cloneDialogTitle'),
      toastCloned: this.t('groupingDetail_cloneToastCloned'),
      toastFailedTemplate: this.t('groupingDetail_cloneToastFailed'),
      toastSkippedTemplate: this.t('groupingDetail_cloneToastSkipped'),
      defaultStartsAt: String(nextCloneDefaultStart(
        this.data.starts_at_utc ? Number(this.data.starts_at_utc) : null,
        Math.floor(Date.now() / 1000), this.ctx.tz ?? '',
      )),
    };
  }
  // Weekly recurrence control: composed only for viewers who may
  // manage this car (the same verdict as manageActions) and only
  // while the car belongs to an active series; everyone else gets
  // null and the stop entry never renders. stopGroupingRecurrence
  // re-verifies in the mutation.
  async genRecurrence(){
    const verdict = await this.genManageVerdict();
    if (!verdict.canManage) return null;
    const rule = await getActiveRecurrenceForEvent(this.db, this.data);
    if (!rule) return null;
    return {
      buttonLabel: this.t('groupingDetail_recurrenceStopButton'),
      confirmTitle: this.t('groupingDetail_recurrenceConfirmTitle'),
      confirmMessageTemplate: this.t('groupingDetail_recurrenceConfirmMessage'),
      toastStopped: this.t('groupingDetail_recurrenceToastStopped'),
      toastFailedTemplate: this.t('groupingDetail_recurrenceToastFailed'),
    };
  }
  // Auto-signup toggle object: composed only when this car
  // belongs to an active weekly series and the viewer may write
  // in the guild; everyone else gets null and no toggle renders
  // (join dialog or detail). enabled is the viewer's own opt-in
  // state for the series. A missing opt-in table (preview before
  // migration 0047 applies) reads as null, never an error.
  async genAutoSignup(){
    return composeAutoSignupControl(this, this.data);
  }
  // Sign-up nudge action set: composed only for viewers who may
  // manage this car (the same verdict as manageActions). The text is
  // generated here in full: the guild roster minus the members
  // already signed up for this car, where "signed up" is judged by
  // the identity stamps on the car's seats — the same caliber as
  // the P8 targeted nudge's 'all' segment (ops.ts) — rendered as
  // real Discord mentions (<@id>), the class-A mention path the
  // reminder webhook uses. The platform sends nothing itself (there
  // is no bot): the leader copies the text into Discord manually.
  async genNudgeCopy(){
    const verdict = await this.genManageVerdict();
    if (!verdict.canManage) return null;
    const loaders = loadersOf(this.ctx);
    const [seats, roster] = await Promise.all([
      loaders.seatsByEvent.load(Number(this.data.id)).catch(() => []),
      loaders.rosterByTenant.load(Number(this.data.tenant)).catch(() => []),
    ]);
    const signedIds = new Set(
      (seats || []).map((s2: any) => String(s2.discord_id || '')).filter(Boolean),
    );
    const candidates: { discordId: string; displayName: string }[] = [];
    for (const m of roster || []) {
      const discordId = String((m as any).discord_id || '');
      if (!discordId || signedIds.has(discordId)) continue;
      const displayName = String((m as any).nick || '').trim()
        || String((m as any).global_name || '').trim() || discordId;
      candidates.push({ discordId, displayName });
    }
    candidates.sort((a, b) => a.displayName.localeCompare(b.displayName, 'zh-Hans-CN')
      || (a.discordId < b.discordId ? -1 : 1));
    const mentions = candidates.map((c) => `<@${c.discordId}>`).join(' ');
    const title = this.data.title || '';
    const startsAt = this.data.starts_at_utc ? Number(this.data.starts_at_utc) : null;
    const text = candidates.length === 0 ? null : (startsAt
      ? this.t('groupingDetail_nudgeMessage', {
          title, time: fmtCarStartTimeText(startsAt, this.ctx.tz), mentions,
        })
      : this.t('groupingDetail_nudgeMessageNoTime', { title, mentions }));
    return {
      buttonLabel: this.t('groupingDetail_nudgeButton'),
      dialogTitle: this.t('groupingDetail_nudgeDialogTitle'),
      hintText: this.t('groupingDetail_nudgeHintText'),
      text,
      emptyText: candidates.length === 0 ? this.t('groupingDetail_nudgeEmptyText') : null,
      copyLabel: this.t('groupingDetail_nudgeCopyLabel'),
      copiedToast: this.t('groupingDetail_nudgeCopiedToast'),
      candidateCount: candidates.length,
    };
  }
  // Save-as-template action set: composed only for viewers who may
  // write in this car's guild (the same canWrite the create entry
  // requires); the mutation re-verifies. Labels come from the
  // groupingTemplate catalog section; the name input starts from the
  // car's title (client-side initial value, editable).
  async genTemplateSave(){
    return this.memo('templateSave', async () => {
      const tRow = await getTenantRowById(this.db, this.data.tenant).catch(() => null);
      const access = await getGuildAccess(this.db, this.ctx.user, tRow ? tRow.slug : '', this.ctx.request, undefined, loadersOf(this.ctx));
      if (!access.canWrite) return null;
      return {
        buttonLabel: this.t('groupingTemplate_saveButton'),
        dialogTitle: this.t('groupingTemplate_saveDialogTitle'),
        nameLabel: this.t('groupingTemplate_nameLabel'),
        submitLabel: this.t('groupingTemplate_saveSubmit'),
        toastSaved: this.t('groupingTemplate_toastSavedFromCar'),
        toastFailedTemplate: this.t('groupingTemplate_toastSaveFailed'),
      };
    });
  }
  // P20 ally sharing control: composed ONLY for viewers who may
  // manage this car (the same shared verdict as manageActions);
  // everyone else gets null and the sharing state is not sent as a
  // control at all. The setGroupingAllySharing mutation re-verifies.
  async genAllySharing(){
    const verdict = await this.genManageVerdict();
    if (!verdict.canManage) return null;
    // P20 is a T3 surface: below tier the sharing control is not
    // composed at all (the setGroupingAllySharing mutation
    // re-verifies the same verdict server-side).
    if (await tierLocked(this.db, this.data.tenant, 3, loadersOf(this.ctx))) return null;
    return {
      allyVisible: Number(this.data.ally_visible) === 1,
      visitorSlots: Number(this.data.visitor_slots) || 0,
      title: this.t('allies_sharingTitle'),
      hint: this.t('allies_sharingHint'),
      allyVisibleLabel: this.t('allies_allyVisibleLabel'),
      visitorSlotsLabel: this.t('allies_visitorSlotsLabel'),
      saveLabel: this.t('allies_sharingSaveButton'),
    };
  }
  // Merge surface (free feature): composed ONLY when this car can
  // be a merge target and the viewer may manage it — a member car,
  // open, and not a racing car (racing signups are whole teams, not
  // seats; mergeGrouping refuses them). The candidates are the cars
  // that may be merged INTO this one: same guild, same type, open
  // member cars the viewer may ALSO manage (the mutation
  // re-verifies both verdicts and every admission rule). Null =
  // no entry is rendered anywhere.
  async genMerge(){
    const ev = this.data;
    if (ev.origin !== 'member' || ev.status !== 'open' || ev.type === 'race') return null;
    const verdict = await this.genManageVerdict();
    if (!verdict.canManage) return null;
    const rows = await listEventsByTenantType(this.db, ev.tenant, ev.type);
    const candidates = [];
    for (const r of rows) {
      if (r.id === ev.id || r.status !== 'open' || r.origin !== 'member') continue;
      const v = await getGroupingManageVerdict(this.db, this.ctx.user, this.ctx.request, this.vc, r, this.ctx.env, loadersOf(this.ctx));
      if (!v.canManage) continue;
      const occupied = await countSignupsByEvent(this.db, r.id);
      const epoch = startsAtEpoch(r);
      const people = this.t('groupingDetail_people', { occupied, max: r.max_slots });
      candidates.push({
        id: String(r.id), title: r.title,
        metaText: epoch ? `${fmtStartsAt(epoch, this.locale, this.ctx.tz)} · ${people}` : people,
      });
    }
    return {
      buttonLabel: this.t('groupingDetail_merge'),
      dialogTitle: this.t('groupingDetail_mergeDialogTitle'),
      emptyText: this.t('groupingDetail_mergeEmpty'),
      confirmTitle: this.t('groupingDetail_mergeConfirmTitle'),
      confirmMessageTemplate: this.t('groupingDetail_mergeConfirmMessage'),
      confirmSubmitLabel: this.t('groupingDetail_mergeConfirmSubmit'),
      toastMerged: this.t('groupingDetail_toastMerged'),
      toastFailedTemplate: this.t('groupingDetail_toastMergeFailed'),
      candidates,
    };
  }
  // P18 AI recap (premium T3): the union variant is the verdict —
  // null (below T3 with the paygate OFF: the section does not
  // exist) / Locked (below T3, paygate ON) / NotEnabled (provider
  // unconfigured) / Ready / Empty, composed in recap-graphql.ts.
  // The detail page's own canView gate already ran, so every
  // viewer here may see a Ready recap; the generate action object
  // inside the variants is manage-verdict-gated there.
  genRecap(){
    return this.memo('recap', async () => recapSurfaceForGrouping(this.ctx, this.data));
  }
  // Combat reports v1 (premium T2): the union variant is the
  // verdict — null (below T2 with the paygate OFF: the section
  // does not exist) / Locked (below T2, paygate ON) / Ready /
  // Empty, composed in combat-graphql.ts. The detail page's own
  // canView gate already ran, so every viewer here may see a
  // Ready report; the per-encounter delete action objects inside
  // are uploader/manage-gated there.
  genCombatReport(){
    return this.memo('combatReport', async () => combatReportSurfaceForGrouping(this.ctx, this.data));
  }
  // F7 roster answers: composed ONLY for viewers who may manage this
  // car (leader / this guild's admins — the shared verdict); everyone
  // else gets null and the answers never leave the server.
  genRosterAnswers(){
    return this.memo('rosterAnswers', async () => {
      const verdict = await this.genManageVerdict();
      if (!verdict.canManage) return null;
      const ev = this.data;
      const loaders = loadersOf(this.ctx);
      const [fields, answers, seats] = await Promise.all([
        loaders.customFields.load(pairKey('event', ev.id)),
        listSignupAnswersByEvent(this.db, ev.id),
        loaders.seatsByEvent.load(ev.id),
      ]);
      if (!answers.length) return [];
      const labelOf = new Map(fields.map((f) => [f.id, f.label]));
      const nickOf = new Map((seats || []).map((r: any) => [String(r.uid), r.nickname]));
      return answers.map((a) => ({
        uid: a.signup_uid, nickname: nickOf.get(String(a.signup_uid)) || '',
        fieldId: String(a.field_id), fieldLabel: labelOf.get(a.field_id) || '',
        value: a.value,
      }));
    });
  }
  // Premium T2 scheduling advice (P3/P4/P5): composed only for the
  // car's managers; full shell when entitled, Locked shell when
  // unentitled with the paygate ON, null for everyone else —
  // including unentitled guilds while the paygate is OFF
  // (see scheduling-graphql.ts).
  genSchedulingAdvice(){
    return this.memo('schedulingAdvice', async () => composeGroupingSchedulingAdvice(this.ctx, this.data));
  }
  // Share URL for this car: the stable short link (lazily minted on
  // first read, then reused forever). Clients share exactly this
  // string and never compose URLs themselves; if minting fails, the
  // canonical long URL is served instead so sharing never breaks.
  async genShareUrl(){
    return this.memo('shareUrl', async () => {
      const ev = this.data;
      // A request that arrived through this guild's own subdomain
      // (white-label tier A) shares links on that host; every other
      // request keeps the main-host composition byte-identically.
      let origin: string | null = null;
      const tenantRow = await getTenantRowById(this.db, ev.tenant).catch(() => null);
      const tenantSlug = tenantRow ? tenantRow.slug : '';
      try {
        const host = new URL(this.ctx.request.url).hostname;
        if (parseGuildSubdomainSlug(host) === tenantSlug
          && await isGuildSubdomainEnabled(this.db, tenantSlug)) {
          origin = guildSubdomainOrigin(tenantSlug);
        } else if (await isLiveCustomDomainHost(this.db, host, tenantSlug)) {
          // A request that arrived through this guild's own custom
          // domain (white-label tier B) shares links on that host.
          origin = `https://${host.toLowerCase()}`;
        }
      } catch { origin = null; }
      try {
        const link = await mintShortLink(this.db, ev.tenant, ev.id);
        return origin ? shortLinkUrl(link.code, origin) : shortLinkUrl(link.code);
      } catch {
        return origin ? subdomainGroupingUrl(origin, ev.id) : canonicalGroupingUrl(tenantSlug, ev.id);
      }
    });
  }
  // Share-card image for this car: the same OG card URL the share
  // page's og:image and the reminder embed thumbnail use. The web
  // share-image action fetches exactly this URL and never composes
  // OG URLs itself; a missing tenant row yields null and the client
  // renders no share-image button.
  async genShareImageUrl(){
    return this.memo('shareImageUrl', async () => {
      const ev = this.data;
      const tenantRow = await getTenantRowById(this.db, ev.tenant).catch(() => null);
      return tenantRow ? carOgImageUrl(tenantRow.slug, ev.id) : null;
    });
  }
  // Chrome tree (Phase 1): back entry plus every manage/share entry
  // as dialog/share buttons. Each entry exists only when its
  // underlying action object composes for this viewer (the same
  // gen* verdicts the hand-written header gated on); below v5 the
  // tree is empty and the old header stays authoritative.
  async genChromeBlocks({ blocksVersion }: { blocksVersion?: number } = {}){
    const v = clampBlocksVersion(blocksVersion);
    if (v < 5) return [];
    return this.memo(`chrome:${v}`, async () => {
      // v7: chrome is the compact back entry only; manage/share
      // entries move into the block tree below the title/time/action
      // header (genBlocks), so the detail no longer opens with a
      // wall of buttons. Below v7 the previous chrome is unchanged.
      if (v >= 7) {
        // No chrome back entry: the native header chevron is the
        // one back affordance; a second back-to-list button
        // below it duplicated it (marcus 2026-12-31).
        return [];
      }
      const [templateSave, merge, clone, recurrence, nudge, shareUrl, shareImageUrl] =
        await Promise.all([
          this.genTemplateSave(), this.genMerge(), this.genCloneAction(),
          this.genRecurrence(), this.genNudgeCopy(),
          this.genShareUrl(), this.genShareImageUrl(),
        ]);
      const entries: BlockShell[] = [
        new ActionButtonBlockShell(this.ctx, {
          label: this.t('groupingDetail_backToList'), style: 'ghost',
          action: new NavigateRouteActionShell(this.ctx, { route: 'back' }),
        }),
      ];
      const dialogEntry = (obj: { buttonLabel: string; dialogTitle?: string; confirmTitle?: string } | null, dialogId: string) => {
        if (!obj) return;
        entries.push(new ActionButtonBlockShell(this.ctx, {
          label: obj.buttonLabel, style: 'ghost',
          action: new OpenDialogActionShell(this.ctx, {
            dialogId, title: obj.dialogTitle ?? obj.confirmTitle ?? null,
          }),
        }));
      };
      dialogEntry(templateSave, 'grouping-template-save');
      dialogEntry(merge, 'grouping-merge');
      dialogEntry(clone, 'grouping-clone');
      dialogEntry(recurrence, 'grouping-stop-recurrence');
      dialogEntry(nudge, 'grouping-nudge');
      entries.push(new ActionButtonBlockShell(this.ctx, {
        label: this.t('groupingDetail_share'), style: 'ghost',
        action: new ShareActionShell(this.ctx, { text: shareUrl, url: shareUrl }),
      }));
      if (shareImageUrl) {
        entries.push(new ActionButtonBlockShell(this.ctx, {
          label: this.t('groupingDetail_shareImage'), style: 'ghost',
          action: new ShareImageActionShell(this.ctx, {
            imageUrl: shareImageUrl, linkUrl: shareUrl,
            title: this.t('groupingDetail_shareImage'),
          }),
        }));
      }
      const rows = [new RowBlockShell(this.ctx, { align: 'center', gap: 'sm', children: entries })];
      return substituteForVersion(rows, v, () => new FallbackBlockShell(this.ctx));
    });
  }
  // Mobile Bloks-lite: block tree for this page's content area. Per-seat actions and the disband button are composed per viewer (identity-stamp / leader-or-guild-admin checks all server-side), then substituted by blocksVersion.
  async genBlocks({ blocksVersion }: any = {}){
    const v = clampBlocksVersion(blocksVersion);
    return this.memo(`blocks:${v}`, async () => {
      const ev = this.data;
      const tRow = await getTenantRowById(this.db, ev.tenant).catch(() => null);
      const access = await getGuildAccess(this.db, this.ctx.user, tRow ? tRow.slug : '', this.ctx.request, undefined, loadersOf(this.ctx));
      const creatorDiscordId = ev.creator_user_id
        ? await loadersOf(this.ctx).discordIdByUserId.load(ev.creator_user_id).catch(() => null)
        : null;
      const rows = await loadersOf(this.ctx).seatsByEvent.load(ev.id);
      const entries = [];
      for (let i = 0; i < ev.max_slots; i++) {
        entries.push(new SeatEntryShell(this.ctx, { row: rows[i] || null, index: i, ev, access, creatorDiscordId }));
      }
      // Detail structure mirrors web (UI unify): title, type/status
      // chips, big viewer-local time, dungeon/people meta, state
      // hint, action row (only 报名 primary), roster card with
      // collapsed empty seats, then advice/manage entries.
      const blocks = [];
      blocks.push(new TextBlockShell(this.ctx, { text: ev.title, variant: 'title' }));
      blocks.push(new ChipRowBlockShell(this.ctx, { evType: ev.type, dungeonName: ev.dungeon || null, status: ev.status }));
      const grouping = await this.genGrouping();
      const startTimeText = grouping.genStartTimeText();
      if (startTimeText) {
        blocks.push(new TextBlockShell(this.ctx, { text: startTimeText, variant: 'time' }));
      }
      blocks.push(new TextBlockShell(this.ctx, {
        variant: 'meta', epoch: null, occupied: rows.length, max: ev.max_slots,
      }));
      // Same state rule as genDetailOpenHint: completed explains
      // itself, open invites or reports full, closed stays silent.
      const hintRef = ev.status === 'completed' ? 'groupingDetail_completedHint'
        : ev.status !== 'open' ? null
        : rows.length >= (ev.max_slots || 0) ? 'groupingDetail_fullHint'
        : 'groupingDetail_openHint';
      if (hintRef) {
        blocks.push(new TextBlockShell(this.ctx, { variant: 'muted', textRef: [hintRef] }));
      }
      // Action row: join (primary) or leave (secondary), plus the
      // independent proxy entry — the same verdicts the web detail
      // action row and the list card compose (grouping shell
      // genJoinAction/genLeaveAction/genProxyAction; presence is
      // the verdict, mutations re-verify). Share/manage entries
      // stay in the chrome tree, as on web's more-menu.
      const [join, leave, proxy] = await Promise.all([
        grouping.genJoinAction(), grouping.genLeaveAction(), grouping.genProxyAction(),
      ]);
      const actionEntries: BlockShell[] = [];
      const rosterActions: BlockShell[] = [];
      let disband: ActionButtonBlockShell | undefined;
      if (join) {
        actionEntries.push(new ActionButtonBlockShell(this.ctx, {
          labelRef: ['groupingList_join'], style: 'primary',
          action: new JoinActionShell(this.ctx, {
            groupingId: String(ev.id), seatIndex: join.seatIndex, defaultWeapon: join.defaultWeapon,
          }),
        }));
      } else if (leave) {
        actionEntries.push(new ActionButtonBlockShell(this.ctx, {
          labelRef: ['seat_leaveConfirmTitle'], style: v >= 8 ? 'compact' : 'ghost',
          action: new LeaveActionShell(this.ctx, {
            groupingId: String(ev.id), uid: leave.uid, nickname: leave.nickname,
          }),
        }));
      }
      if (proxy) {
        (v >= 8 ? rosterActions : actionEntries).push(new ActionButtonBlockShell(this.ctx, {
          labelRef: ['seat_proxyTab'], style: v >= 8 ? 'compact' : 'ghost',
          action: new ProxyJoinActionShell(this.ctx, {
            groupingId: String(ev.id), seatIndex: proxy.seatIndex,
          }),
        }));
      }
      if (v >= 8) {
        // Overflow menu (v8): share stays visible; template/merge/
        // clone/recurrence/nudge/share-image and manage entries
        // collapse into the more-actions menu, like web. Each
        // child keeps its exact verdict object.
        const [templateSave, merge, clone, recurrence, nudge, shareUrl, shareImageUrl, manageEarly] =
          await Promise.all([
            this.genTemplateSave(), this.genMerge(), this.genCloneAction(),
            this.genRecurrence(), this.genNudgeCopy(),
            this.genShareUrl(), this.genShareImageUrl(), this.genManageVerdict(),
          ]);
        const menuChildren: BlockShell[] = [];
        const menuDialog = (obj: { buttonLabel: string; dialogTitle?: string; confirmTitle?: string } | null, dialogId: string) => {
          if (!obj) return;
          menuChildren.push(new ActionButtonBlockShell(this.ctx, {
            label: obj.buttonLabel, style: 'menu',
            action: new OpenDialogActionShell(this.ctx, {
              dialogId, title: obj.dialogTitle ?? obj.confirmTitle ?? null,
            }),
          }));
        };
        menuDialog(templateSave, 'grouping-template-save');
        menuDialog(merge, 'grouping-merge');
        menuDialog(clone, 'grouping-clone');
        menuDialog(recurrence, 'grouping-stop-recurrence');
        menuDialog(nudge, 'grouping-nudge');
        if (shareImageUrl) {
          menuChildren.push(new ActionButtonBlockShell(this.ctx, {
            label: this.t('groupingDetail_shareImage'), style: 'menu',
            action: new ShareImageActionShell(this.ctx, {
              imageUrl: shareImageUrl, linkUrl: shareUrl,
              title: this.t('groupingDetail_shareImage'),
            }),
          }));
        }
        if (manageEarly.canManage && access.canWrite) {
          if (ev.status === 'completed') {
            menuChildren.push(new ActionButtonBlockShell(this.ctx, {
              labelRef: ['groupingDetail_restore'], style: 'menu',
              action: new UncompleteActionShell(this.ctx, { groupingId: String(ev.id) }),
            }));
          } else {
            rosterActions.push(new ActionButtonBlockShell(this.ctx, {
              labelRef: ['groupingDetail_edit'], style: 'compact',
              action: new EditActionShell(this.ctx, { groupingId: String(ev.id) }),
            }));
            menuChildren.push(new ActionButtonBlockShell(this.ctx, {
              labelRef: ['groupingDetail_complete'], style: 'menu',
              action: new CompleteActionShell(this.ctx, { groupingId: String(ev.id), title: ev.title }),
            }));
            disband = new ActionButtonBlockShell(this.ctx, {
              labelRef: ['groupingDetail_disband'], style: 'compactDanger',
              action: new DisbandActionShell(this.ctx, { groupingId: String(ev.id), title: ev.title }),
            });
          }
        }
        actionEntries.push(new ActionButtonBlockShell(this.ctx, {
          label: this.t('groupingDetail_share'), style: 'compact',
          action: new ShareActionShell(this.ctx, { text: shareUrl, url: shareUrl }),
        }));
        if (menuChildren.length) {
          rosterActions.push(new MenuBlockShell(this.ctx, {
            label: this.t('groupingDetail_moreActions'), children: menuChildren,
          }));
        }
      }
      if (actionEntries.length) {
        blocks.push(new RowBlockShell(this.ctx, { align: 'center', gap: v >= 8 ? 'sm' : 'md', children: actionEntries }));
        blocks.push(new SpacerBlockShell(this.ctx, { size: v >= 7 ? 10 : 14 }));
      }
      if (v === 7) {
        // Manage/share entries (the v6 chrome wall) as one compact
        // wrapping row under the header; each entry keeps the exact
        // verdict object that gated it in the chrome tree.
        const [templateSave, merge, clone, recurrence, nudge, shareUrl, shareImageUrl] =
          await Promise.all([
            this.genTemplateSave(), this.genMerge(), this.genCloneAction(),
            this.genRecurrence(), this.genNudgeCopy(),
            this.genShareUrl(), this.genShareImageUrl(),
          ]);
        const compactEntries: BlockShell[] = [];
        const compactDialog = (obj: { buttonLabel: string; dialogTitle?: string; confirmTitle?: string } | null, dialogId: string) => {
          if (!obj) return;
          compactEntries.push(new ActionButtonBlockShell(this.ctx, {
            label: obj.buttonLabel, style: 'compact',
            action: new OpenDialogActionShell(this.ctx, {
              dialogId, title: obj.dialogTitle ?? obj.confirmTitle ?? null,
            }),
          }));
        };
        compactDialog(templateSave, 'grouping-template-save');
        compactDialog(merge, 'grouping-merge');
        compactDialog(clone, 'grouping-clone');
        compactDialog(recurrence, 'grouping-stop-recurrence');
        compactDialog(nudge, 'grouping-nudge');
        compactEntries.push(new ActionButtonBlockShell(this.ctx, {
          label: this.t('groupingDetail_share'), style: 'compact',
          action: new ShareActionShell(this.ctx, { text: shareUrl, url: shareUrl }),
        }));
        if (shareImageUrl) {
          compactEntries.push(new ActionButtonBlockShell(this.ctx, {
            label: this.t('groupingDetail_shareImage'), style: 'compact',
            action: new ShareImageActionShell(this.ctx, {
              imageUrl: shareImageUrl, linkUrl: shareUrl,
              title: this.t('groupingDetail_shareImage'),
            }),
          }));
        }
        blocks.push(new RowBlockShell(this.ctx, { align: 'center', gap: 'sm', children: compactEntries }));
        blocks.push(new SpacerBlockShell(this.ctx, { size: 12 }));
      }
      // Vocabulary v5 actually served (Phase 1): the roster section
      // is a CardBlock for v5+ clients; older clients keep the
      // SectionBlock tree byte-identically (no FallbackBlock noise).
      if (rosterActions.length) {
        blocks.push(new RowBlockShell(this.ctx, { align: 'center', gap: 'sm', children: rosterActions }));
      }
      const rosterChildren = [
        new SectionHeaderBlockShell(this.ctx, { textRef: ['appBlocks_rosterTitle'] }),
        new SeatGridBlockShell(this.ctx, { entries }),
      ];
      blocks.push(v >= 5
        ? new CardBlockShell(this.ctx, { title: null, variant: 'default', children: rosterChildren })
        : new SectionBlockShell(this.ctx, { title: null, children: rosterChildren }));
      const manage = await this.genManageVerdict();
      // Premium T2 scheduling advice (P3/P4/P5 summary lines for
      // mobile): managers only, composed by tierSurfaceState —
      // absent (unentitled, paygate OFF) pushes no block at all;
      // locked (paygate ON) pushes the locked copy as a plain text
      // block; open pushes draft + substitute headline lines with
      // server-rendered reasons. Advice only: no block here
      // carries a seat/invite action.
      if (manage.canManage) {
        try {
          const { tierSurfaceState } = await import('../platform/billing-service.ts');
          const adviceState = await tierSurfaceState(this.db, ev.tenant, 2, loadersOf(this.ctx));
          if (adviceState === 'locked') {
            blocks.push(new TextBlockShell(this.ctx, { variant: 'muted', text: this.t('schedulingAdvice_lockedBody') }));
          } else if (adviceState === 'open') {
            const facts = await buildMemberFacts(this.db, ev.tenant);
            const seatedIds = new Set(rows.map((r: any) => String(r.discord_id || '')).filter(Boolean));
            const pool = facts.filter((f: any) => !seatedIds.has(f.discordId));
            const draft = buildTeamDraft(pool, ev.max_slots || 0);
            const tt = (k: string, p?: any) => this.t(k, p);
            const renderReason = (r: any) => renderAdviceReason(tt, r);
            const lines: any[] = [new SectionHeaderBlockShell(this.ctx, { textRef: ['schedulingAdvice_draftTitle'] })];
            for (const d of draft.slice(0, 5)) {
              lines.push(new TextBlockShell(this.ctx, { variant: 'muted', text: `${d.facts.displayName} · ${adviceRoleLabel(tt, d.role)} · ${d.reasons.map(renderReason).join('；')}` }));
            }
            if (rows.length < (ev.max_slots || 0)) {
              const subs = rankSubstitutes(pool, '');
              if (subs.length) {
                lines.push(new SectionHeaderBlockShell(this.ctx, { textRef: ['schedulingAdvice_substitutesTitle'] }));
                for (const sub of subs.slice(0, 3)) {
                  lines.push(new TextBlockShell(this.ctx, { variant: 'muted', text: `${sub.facts.displayName} · ${sub.reasons.map(renderReason).join('；')}` }));
                }
              }
            }
            if (lines.length > 1) blocks.push(new SectionBlockShell(this.ctx, { title: null, children: lines }));
          }
        } catch { /* advice is additive: never break the detail blocks */ }
      }
      if (disband) {
        blocks.push(new SpacerBlockShell(this.ctx, { size: 18 }));
        blocks.push(new CardBlockShell(this.ctx, { title: null, variant: 'muted', children: [disband] }));
      }
      if (v < 8 && manage.canManage && access.canWrite) {
        // Manage entries as one wrapping row, like web's action row
        // + more-menu tail (edit / complete / disband; completed
        // cars offer only restore).
        blocks.push(new SpacerBlockShell(this.ctx, { size: 18 }));
        const manageEntries: BlockShell[] = ev.status === 'completed'
          ? [new ActionButtonBlockShell(this.ctx, {
              labelRef: ['groupingDetail_restore'], style: v >= 7 ? 'compact' : 'ghost',
              action: new UncompleteActionShell(this.ctx, { groupingId: String(ev.id) }),
            })]
          : [
              new ActionButtonBlockShell(this.ctx, {
                labelRef: ['groupingDetail_edit'], style: v >= 7 ? 'compact' : 'ghost',
                action: new EditActionShell(this.ctx, { groupingId: String(ev.id) }),
              }),
              new ActionButtonBlockShell(this.ctx, {
                labelRef: ['groupingDetail_complete'], style: v >= 7 ? 'compact' : 'ghost',
                action: new CompleteActionShell(this.ctx, { groupingId: String(ev.id), title: ev.title }),
              }),
              new ActionButtonBlockShell(this.ctx, {
                labelRef: ['groupingDetail_disband'], style: v >= 7 ? 'compactDanger' : 'danger',
                action: new DisbandActionShell(this.ctx, { groupingId: String(ev.id), title: ev.title }),
              }),
            ];
        blocks.push(new RowBlockShell(this.ctx, { align: 'center', gap: 'md', children: manageEntries }));
      }
      return substituteForVersion(blocks, v, () => new FallbackBlockShell(this.ctx));
    });
  }
}

/* ---------- Public car share page (/s/:code) ----------
 * Anonymous read surface: the shell wraps resolveSharedGrouping's
 * public view (OG-card fields only — the service drops every member
 * detail before data reaches this shell). Unknown / malformed /
 * deleted / dev_only targets get the same shell with exists=false
 * and empty data: the client renders the not-found state from this
 * shell's own copy fields. Mirrors gear's SharedBuildPageShell. */
export class SharedGroupingPageShell extends ShellBase {
  get view(){ return this.data.shared || null; }
  genExists(){ return !!this.view; }
  genSlug(){ return this.view ? this.view.slug : null; }
  genGuildName(){ return this.view ? this.view.guildName : null; }
  genTitle(){ return this.view ? this.view.title : null; }
  genType(){ return this.view ? (TYPE_TO_ENUM[this.view.type] || 'ACTIVITY') : null; }
  genDungeonName(){ return this.view ? enDungeonName(this.locale, this.view.dungeon || null) : null; }
  genStartsAt(){
    if (!this.view) return null;
    return this.view.startsAtUtc ? String(this.view.startsAtUtc) : (this.view.startsAt || '');
  }
  genStatus(){ return this.view ? this.view.status : null; }
  genOccupiedCount(){ return this.view ? this.view.occupiedCount : 0; }
  genMaxSlots(){ return this.view ? this.view.maxSlots : 0; }
  genSeats(){ return this.view ? this.view.seats : []; }
  // OG card image for this shared car (the view already carries the
  // public slug + event id the card URL is built from; the same URL
  // this page's og:image names). Null for a missing target.
  genShareImageUrl(){ return this.view ? carOgImageUrl(this.view.slug, this.view.eventId) : null; }
  // People count line: the detail page's own template, filled with
  // this view's public counts (never rendered for a missing target).
  genSharePeopleTemplate(){
    return this.memo('sharePeople', () => this.t('groupingDetail_people', {
      occupied: this.view ? this.view.occupiedCount : 0,
      max: this.view ? this.view.maxSlots : 0,
    }));
  }
  // Type chip: the groupingType catalog's short label for this car's
  // type (same composition as the block tree's ChipRow).
  genShareTypeLabel(){
    return this.t('groupingType_' + (TYPE_SHORT_KEY[this.view ? this.view.type : ''] || 'shortActivity'));
  }
}

export const SHARED_GROUPING_TEXT_RESOLVERS = {
  ...defineTextGens(SharedGroupingPageShell, [
    ['shareKicker', 'carshare_kicker'],
    ['shareLoginLabel', 'carshare_loginLabel'],
    ['shareOpenLabel', 'carshare_openLabel'],
    ['shareNotFoundTitle', 'carshare_notFoundTitle'],
    ['shareNotFoundBody', 'carshare_notFoundBody'],
    ['shareReadonlyHint', 'carshare_readonlyHint'],
    ['shareStatusClosedLabel', 'carshare_statusClosed'],
    ['shareSeatsTitle', 'carshare_seatsTitle'],
    ['shareStatusOpenLabel', 'groupingDetail_statusOpen'],
    ['shareStatusCompletedLabel', 'groupingDetail_statusCompleted'],
    ['shareImageLabel', 'groupingDetail_shareImage'],
    ['shareImageSaved', 'groupingDetail_shareImageSaved'],
    ['shareImageCopied', 'groupingDetail_shareImageCopied'],
    ['shareImageFailed', 'groupingDetail_shareImageFailed'],
    ['shareCopyFailedManual', 'groupingDetail_copyFailedManual'],
  ]),
};

export const DETAIL_TEXT_RESOLVERS = {
  ...defineTextGens(GroupingDetailPageShell, [
    ['detailMoreActionsLabel', 'groupingDetail_moreActions'],
    ['detailNotFoundText', 'groupingDetail_notFound'],
    ['detailBackToListLabel', 'groupingDetail_backToList'],
    ['detailShareLabel', 'groupingDetail_share'],
    ['detailJoinLabel', 'groupingList_join'],
    ['detailShareImageLabel', 'groupingDetail_shareImage'],
    ['detailShareImageSaved', 'groupingDetail_shareImageSaved'],
    ['detailShareImageCopied', 'groupingDetail_shareImageCopied'],
    ['detailShareImageFailed', 'groupingDetail_shareImageFailed'],
    ['detailEditLabel', 'groupingDetail_edit'],
    ['detailDisbandLabel', 'groupingDetail_disband'],
    ['detailDisbandingLabel', 'groupingDetail_disbanding'],
    ['detailStatusOpenLabel', 'groupingDetail_statusOpen'],
    ['detailPeopleTemplate', 'groupingDetail_people'],
    ['detailToastDisbanded', 'groupingDetail_toastDisbanded'],
    ['detailToastDisbandFailedTemplate', 'groupingDetail_toastDisbandFailed'],
    ['detailCompleteLabel', 'groupingDetail_complete'],
    ['detailCompletingLabel', 'groupingDetail_completing'],
    ['detailStatusCompletedLabel', 'groupingDetail_statusCompleted'],
    ['detailRestoreLabel', 'groupingDetail_restore'],
    ['detailCompleteConfirmTitle', 'groupingDetail_completeConfirmTitle'],
    ['detailCompleteConfirmMessageTemplate', 'groupingDetail_completeConfirmMessage'],
    ['detailToastCompleted', 'groupingDetail_toastCompleted'],
    ['detailToastCompleteFailedTemplate', 'groupingDetail_toastCompleteFailed'],
    ['detailToastRestored', 'groupingDetail_toastRestored'],
    ['detailToastRestoreFailedTemplate', 'groupingDetail_toastRestoreFailed'],
    ['detailCompletedHint', 'groupingDetail_completedHint'],
    ['detailLinkCopied', 'groupingDetail_linkCopied'],
    ['detailCopyFailedManual', 'groupingDetail_copyFailedManual'],
    ['detailDisbandConfirmTitle', 'groupingDetail_disbandConfirmTitle'],
    ['detailDisbandConfirmMessageTemplate', 'groupingDetail_disbandConfirmMessage'],
    ['confirmOkLabel', 'common_confirm'],
    ['confirmCancelLabel', 'common_cancel'],
    ...TYPE_SHORT_SPEC,
    ['seatEmptyJoinLabel', 'seat_emptyJoin'],
    ['seatEmptyInviteTemplate', 'seat_emptyInvite'],
    ['seatEmptyLabel', 'seat_empty'],
    ['seatModalTitleTemplate', 'seat_modalTitle'],
    ['seatModalSubtitle', 'seat_modalSubtitle'],
    ['seatNameLabel', 'seat_nameLabel'],
    ['seatNamePlaceholder', 'seat_namePlaceholder'],
    ['seatNameRequired', 'seat_nameRequired'],
    ['seatSelfTabLabel', 'seat_selfTab'],
    ['seatProxyTabLabel', 'seat_proxyTab'],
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
    ['seatLeaderLabel', 'seat_leader'],
    ['seatToastSect', 'seat_toastSect'],
    ['seatToastJoined', 'seat_toastJoined'],
    ['seatToastJoinFailedTemplate', 'seat_toastJoinFailed'],
    ['seatToastLeft', 'seat_toastLeft'],
    ['seatToastLeaveFailedTemplate', 'seat_toastLeaveFailed'],
    ['rosterAnswersTitle', 'groupingDetail_rosterAnswersTitle'],
    ['seatLeaveConfirmTitle', 'seat_leaveConfirmTitle'],
    ['seatLeaveConfirmMessageTemplate', 'seat_leaveConfirmMessage'],
    ['seatWeekDuplicateTitle', 'seat_weekDuplicateTitle'],
    ...FORM_TEXT_SPEC,
  ]),
};



// Reuse the guild form catalog without requesting a guild or a roster.
class LobbyFormShell extends ShellBase {}
const lobbyFields = new Set([
  'formTypeLabel', 'formTypeTalentLabel', 'formTypeRaceLabel',
  'formTypeExploreLabel', 'formDungeonLabel', 'formDungeonNoneLabel',
  'formSizeLabel', 'formSizeOptionTemplate', 'formCapacityTemplate',
  'formCancelLabel', 'formTitleTemplate', 'typeShortTalent',
  'typeShortRace', 'typeShortCoopExplore', 'formHintTalent',
  'formHintRace', 'formHintExplore', 'formHintDungeonTemplate',
]);
export const groupingsResolvers = {
  Query: {
    ...combatResolvers.Query,
    lobbyForm: (_: unknown, _args: unknown, ctx: Context) => new LobbyFormShell(ctx, {}),
    lobbyRides: publicRides,
    groupingListPage: async (_: any, { slug, tab }: any, ctx: Context) => {
      const db = ctx.env.DB;
      // Tenant must exist; bound guilds are members-only (enforced server-side — non-members get no data).
      const a = await getGuildAccess(db, ctx.user, slug, ctx.request, undefined, loadersOf(ctx));
      // Match viewer.guild: a denied read must not disclose whether the slug exists.
      if (!a.exists || !a.canView) throw new Error(errText(ctx, 'memberOnlyView'));
      touchGuildRoster(ctx, a);
      return groupingListPage(ctx, a.tenant.slug, tab);
    },

    groupingDetailPage: async (_: any, { slug, id }: any, ctx: Context) => {
      const db = ctx.env.DB;
      const ev = await getEventRow(db, parseInt(id, 10) || 0);
      if (!ev) throw new Error(errText(ctx, 'groupingNotFound'));
      // Tenant isolation: a supplied slug must match the grouping's own guild, else treat as nonexistent (never leak another guild's data).
      const evTenant = await getTenantRowById(db, ev.tenant).catch(() => null);
      const evSlug = evTenant ? evTenant.slug : '';
      if (slug != null && s(slug, 40) !== evSlug) throw new Error(errText(ctx, 'groupingNotFound'));
      // Bound guild: non-members are treated as nonexistent — no grouping content leaks.
      // The tenant row is already resolved; pass it through so the
      // verdict does not re-read it by slug.
      const a = await getGuildAccess(db, ctx.user, evSlug, ctx.request, evTenant, loadersOf(ctx));
      if (!a.canView) throw new Error(errText(ctx, 'groupingNotFound'));
      touchGuildRoster(ctx, a);
      // Lazy backstop: opening an overdue series car surfaces
      // its next instance (list viewers get the realtime
      // publish; this detail answer is the car that was asked
      // for, unchanged).
      await lazyMaterializeSeriesForDetail(ctx, ev, evSlug);
      return new GroupingDetailPageShell(ctx, ev);
    },

    // Public car share page (/s/:code): anonymous; the short code is
    // the capability — resolving it yields only the car's public face.
    sharedGrouping: async (_: any, { code }: any, ctx: Context) => {
      const shared = await resolveSharedGrouping(ctx.env.DB, String(code || ''), isDevRequest(ctx.request)).catch(() => null);
      return new SharedGroupingPageShell(ctx, { shared });
    },

    // ===== Viewer hierarchy (root = user) =====
  },
  Mutation: {
    updateLobby,
    ...schedulingAdviceResolvers.Mutation,
    ...recapResolvers.Mutation,
    ...combatResolvers.Mutation,
    createGrouping: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:create:' + getClientIp(ctx.request), 10)) {
        return gFail(ctx, 'rateLimited');
      }
      const slug = s(input.slug, 40);
      const gate = await requireWrite(db, ctx.user, slug, ctx.request, loadersOf(ctx));
      if (gate) return gFail(ctx, gate);
      const title = s(input.title, 40);
      if (!title) return gFail(ctx, 'titleRequired');
      const type = TAB_TO_TYPE[input.type] || 'activity';
      let utc = parseInt(input.startsAt, 10) || 0;
      if (!utc && input.startsAt) {
        const ms = Date.parse(input.startsAt);
        if (!Number.isNaN(ms)) utc = Math.floor(ms / 1000);
      }
      const now = Math.floor(Date.now() / 1000);
      if (!utc || utc < now - 3600) return gFail(ctx, 'badStartTime');
      if (utc > now + 60 * 86400) return gFail(ctx, 'startTimeTooFar');
      // Explore-only seat choice (see resolveGroupingShape): an
      // invalid value rejects the create instead of being silently
      // reshaped; every other type ignores the input entirely.
      let requestedSlots: number | undefined;
      if (type === 'explore' && input.maxSlots != null) {
        const ms = parseInt(String(input.maxSlots), 10);
        if (ms !== 5 && ms !== 10) return gFail(ctx, 'badMaxSlots');
        requestedSlots = ms;
      }
      // Headcount rules live in resolveGroupingShape (shared with the
      // template mutations, so template-built cars match hand-built ones).
      const { dungeonName, maxSlots } = await resolveGroupingShape(db, type, input.dungeonId, requestedSlots);
      // F7: the car's custom signup fields are validated BEFORE the
      // car exists — an invalid field set rejects the whole create.
      const fieldParse = parseCustomFieldDefs(input.customFields);
      if ('error' in fieldParse) return gFail(ctx, fieldParse.error);
      // Persist leader identity from the session (requireWrite guarantees login); re-verified at disband.
      const tenantRow = await getTenantRow(db, slug).catch(() => null);
      if (!tenantRow) return gFail(ctx, 'guildNotFound');
      // Roster-only seat names (ruling 2026-11-02): the pre-seat plan
      // is resolved and validated BEFORE the car exists — a submitted
      // name that resolves to nobody on the guild's rosters rejects
      // the whole create, and no car (or seat) is left behind.
      let seatPlan: { nickname: string; weapon: string; discord_id: string | null }[] | null = null;
      if (Array.isArray(input.seats)) {
        // Leader-name lock (ruling 2026-11-01): the leader seat — seat
        // 0 of the submitted list, where the create form auto-seats
        // the creator — is named by the server from the creator's
        // identity chain (the same canonicalSignupName the self-signup
        // path uses: bound-server nickname, then the global name);
        // whatever nickname the client sent for that seat is ignored,
        // and the seat is stamped with the creator unconditionally,
        // exactly like a self-signup. When no identity name resolves
        // (the chain ends at the session name, so this is a degenerate
        // case), the submitted name goes through the general
        // resolution below like every other row. Other pre-seated rows
        // pass through the general name lock below.
        const leaderName = (await canonicalSignupName(db, ctx.user, slug).catch(() => '')).slice(0, 30);
        const seatsIn = input.seats.slice(0, maxSlots);
        // Name lock for every identified person (ruling 2026-11-01)
        // + roster-only seat names (ruling 2026-11-02): a pre-seated
        // name must resolve to a person on one of the guild's
        // rosters (resolveSeatName: the identity chain first, then
        // the game-name roster) and is rewritten to that person's
        // roster/identity name; a name resolving to nobody rejects
        // the whole create below — hand-typed placeholder names no
        // longer land. Pre-seating still never stamps another person
        // (the selfStampFor rule below is untouched).
        const preSeatCache = new Map();
        const resolvePreSeat = async (rawNm: string) => {
          if (!preSeatCache.has(rawNm)) {
            preSeatCache.set(rawNm, await resolveSeatName(db, slug, rawNm).catch(() => null));
          }
          return preSeatCache.get(rawNm);
        };
        const planned: { nickname: string; weapon: string; discord_id: string | null }[] = [];
        const unresolved: string[] = [];
        for (let i = 0; i < seatsIn.length; i++) {
          const st = seatsIn[i];
          let nm = s(st.nickname, 30);
          const wp = s(st.weapon, 20);
          if (!wp) continue;
          if (i === 0 && leaderName) {
            planned.push({ nickname: leaderName, weapon: wp, discord_id: String(ctx.user!.discordId) });
            continue;
          }
          if (!nm) continue;
          const resolved = await resolvePreSeat(nm);
          if (!resolved) {
            if (!unresolved.includes(nm)) unresolved.push(nm);
            continue;
          }
          nm = resolved.name;
          // Pre-seating at creation follows the join rule: stamp only when the nickname is the creator's own identity.
          const stamp = await selfStampFor(db, ctx.user, slug, nm);
          planned.push({ nickname: nm, weapon: wp, discord_id: stamp });
        }
        if (unresolved.length) return seatNamesNotInRosterFail(ctx, unresolved);
        seatPlan = planned;
      }
      const r = await insertEvent(db, {
        tenant: tenantRow.id, title, type, description: '', starts_at: '', starts_at_utc: utc,
        max_slots: maxSlots, status: 'open', origin: 'member', created_by: GROUPING_DEFAULT_CREATED_BY,
        dungeon: dungeonName, creator_user_id: ctx.user!.userId,
        // The car's home timezone: the leader's own zone as presented
        // by their client on this request (share cards print the
        // start in it — see car-tz.ts). Null when the client sent none.
        created_tz: capturedTzOrNull(ctx.tz),
      });
      const eventId = r.last_row_id;
      if (fieldParse.defs.length) {
        await replaceCustomFields(db, 'event', eventId, fieldParse.defs);
      }
      if (seatPlan && seatPlan.length) {
        // Pre-seating is the creator signing members up: the signer
        // stamp names the creator on every pre-seated row (the
        // leader seat included — signer = owner there).
        await insertSignups(db, seatPlan.map((p) => ({
          event_id: eventId, nickname: p.nickname, uid: newUid(), role: roleOf(p.weapon), weapon: p.weapon, discord_id: p.discord_id,
          created_by_discord_id: String(ctx.user!.discordId),
        })));
      }
      // Weekly recurrence (migration 0044): the create form's
      // weekly switch turns this car into a series — snapshot its
      // configuration into a rule and link the car as the first
      // instance; the following weeks materialize from the rule —
      // immediately when an instance is completed or disbanded,
      // and lazily on the next list/detail read otherwise
      // (see recurrence.ts; there is no scheduled sweep).
      if (input.weeklyRecurring) {
        await createRecurrenceRuleForEvent(db, {
          tenant: tenantRow.id, eventId, title, type, dungeon: dungeonName,
          maxSlots, fieldDefs: fieldParse.defs, startsAtUtc: utc,
          tz: capturedTzOrNull(ctx.tz), creatorUserId: ctx.user!.userId, nowSec: now,
        });
      }
      // Fresh car: drop same-request cache slots for its ID so
      // the payload shell's seat/field reads see the rows just
      // written (pre-seats, custom fields, recurrence link).
      const loaders = loadersOf(ctx);
      loaders.eventById.clear(eventId);
      loaders.seatsByEvent.clear(eventId);
      loaders.customFields.clear(pairKey('event', eventId));
      const ev = await getEventRow(db, eventId);
      publishGroupingEvent(ctx, slug, eventId, 'created');
      return new GroupingPayloadShell(ctx, { ok: true, grouping: toGrouping(ctx, ev) });
    },

    /* ---------- Clone a grouping ("run it again") ----------
     * Copies a car's configuration (type / dungeon / capacity /
     * visitor settings / custom-field definitions) AND its seat
     * roster into a new car at a caller-chosen start. Gate: the
     * source car's own manage verdict (its leader, or an admin of
     * its guild — the same gate updateGrouping verifies), re-run
     * here regardless of what the clients rendered. Official cars
     * cannot be cloned (they are not member cars). The seat plan is
     * resolved by planCloneSeats (clone.ts): stamped seats follow
     * their owners' current identity names with stamps intact,
     * unstamped names resolve like create-time pre-seats, and names
     * resolving to nobody are skipped and reported — a clone never
     * rejects wholesale the way a create does, and never smuggles a
     * name past the roster-only closure either. */
    cloneGrouping: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:clone:' + getClientIp(ctx.request), 10)) {
        return cloneFail(ctx, 'rateLimited');
      }
      const gid = parseInt(input.groupingId, 10) || 0;
      const ev = await getEventRow(db, gid);
      if (!ev) return cloneFail(ctx, 'groupingNotFound');
      const manage = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), ev, ctx.env, loadersOf(ctx));
      if (manage.writeCode) return cloneFail(ctx, manage.writeCode);
      if (ev.origin !== 'member') return cloneFail(ctx, 'officialEvent');
      if (!manage.canManage) {
        return cloneFail(ctx, ev.creator_user_id ? 'leaderOnlyEdit' : 'noCreatorRecordedEdit');
      }
      let utc = parseInt(input.startsAt, 10) || 0;
      if (!utc && input.startsAt) {
        const ms = Date.parse(input.startsAt);
        if (!Number.isNaN(ms)) utc = Math.floor(ms / 1000);
      }
      const now = Math.floor(Date.now() / 1000);
      if (!utc || utc < now - 3600) return cloneFail(ctx, 'badStartTime');
      if (utc > now + 60 * 86400) return cloneFail(ctx, 'startTimeTooFar');
      const tenantRow = await getTenantRowById(db, ev.tenant).catch(() => null);
      if (!tenantRow) return cloneFail(ctx, 'groupingNotFound');
      const slug = tenantRow.slug;
      const title = s(input.title, 40) || ev.title;
      const rows = await listSignupsByEvent(db, ev.id);
      const plan = await planCloneSeats(db, slug, rows as any);
      const r = await insertEvent(db, {
        tenant: ev.tenant, title, type: ev.type, description: '', starts_at: '', starts_at_utc: utc,
        max_slots: ev.max_slots, status: 'open', origin: 'member', created_by: GROUPING_DEFAULT_CREATED_BY,
        dungeon: ev.dungeon || '', creator_user_id: ctx.user!.userId,
        created_tz: capturedTzOrNull(ctx.tz),
        ally_visible: ev.ally_visible ? 1 : 0, visitor_slots: Number(ev.visitor_slots) || 0,
      });
      const eventId = r.last_row_id;
      // F7: the new car carries its own copy of the source car's
      // signup-field definitions (answers stay with the old car).
      const carFields = await listCustomFields(db, 'event', ev.id);
      if (carFields.length) {
        await replaceCustomFields(db, 'event', eventId, carFields.map((f) => ({
          label: f.label, fieldType: f.field_type === 'choice' ? 'choice' : 'text',
          options: parseFieldOptions(f.options_json), required: !!f.required,
        }) as CustomFieldDef));
      }
      if (plan.seats.length) {
        // The cloned rows are new seats the operator created by
        // copying the roster, so the signer stamp names the
        // operator (who is also the new car's leader); the source
        // car's signer does not carry into a car they never
        // signed anyone into.
        await insertSignups(db, plan.seats.map((p) => ({
          event_id: eventId, nickname: p.nickname, uid: newUid(), role: p.role || roleOf(p.weapon),
          weapon: p.weapon, team_name: p.team_name, members: p.members, note: p.note,
          discord_id: p.discord_id, created_by_discord_id: String(ctx.user!.discordId),
          is_visitor: p.is_visitor,
        })));
      }
      // Fresh car: clear its cache slots so the payload shell's
      // seat/field reads see the copied rows (the source car is
      // untouched and keeps its cached rows).
      const loaders = loadersOf(ctx);
      loaders.eventById.clear(eventId);
      loaders.seatsByEvent.clear(eventId);
      loaders.customFields.clear(pairKey('event', eventId));
      const nev = await getEventRow(db, eventId);
      publishGroupingEvent(ctx, slug, eventId, 'created');
      return new CloneGroupingPayloadShell(ctx, { ok: true, grouping: toGrouping(ctx, nev), skippedNames: plan.skippedNames });
    },

    /* ---------- Stop a weekly recurrence series ----------
     * Ends future materialization for the series this car belongs
     * to; instances already on the calendar (including this car)
     * stay ordinary cars. Gate: the car's own manage verdict — the
     * same verdict the detail page's recurrence control is
     * composed from — re-run here regardless of what the clients
     * rendered. */
    stopGroupingRecurrence: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:stoprecurrence:' + getClientIp(ctx.request), 10)) {
        return gFail(ctx, 'rateLimited');
      }
      const gid = parseInt(input.groupingId, 10) || 0;
      const ev = await getEventRow(db, gid);
      if (!ev) return gFail(ctx, 'groupingNotFound');
      const manage = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), ev, ctx.env, loadersOf(ctx));
      if (manage.writeCode) return gFail(ctx, manage.writeCode);
      if (!manage.canManage) {
        return gFail(ctx, ev.creator_user_id ? 'leaderOnlyEdit' : 'noCreatorRecordedEdit');
      }
      const rule = await getActiveRecurrenceForEvent(db, ev);
      if (!rule) return gFail(ctx, 'recurrenceNotActive');
      await stopRecurrenceRule(db, rule.id, Math.floor(Date.now() / 1000));
      return new GroupingPayloadShell(ctx, { ok: true, grouping: toGrouping(ctx, ev) });
    },

    /* ---------- Auto-signup opt-in toggle (weekly series) ----------
     * The detail page toggle: enabling requires the viewer to
     * hold a seat in this car (its identity is snapshotted) and
     * the series to be active; disabling always works — even
     * after leaving the seat or the series stopping — so an
     * opt-in can never become undeletable. Write access is
     * re-verified here regardless of what clients rendered. */
    setGroupingAutoSignup: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:autosignup:' + getClientIp(ctx.request), 20)) {
        return gFail(ctx, 'rateLimited');
      }
      const gid = parseInt(input.groupingId, 10) || 0;
      const ev = await getEventRow(db, gid);
      if (!ev) return gFail(ctx, 'groupingNotFound');
      const evTenantRow = await getTenantRowById(db, ev.tenant).catch(() => null);
      const gate = await requireWrite(db, ctx.user, evTenantRow ? evTenantRow.slug : '', ctx.request, loadersOf(ctx));
      if (gate) return gFail(ctx, gate);
      const ruleId = ev.recurrence_id ? Number(ev.recurrence_id) : 0;
      if (!ruleId) return gFail(ctx, 'recurrenceNotActive');
      if (input.enabled === true) {
        const rule = await getActiveRecurrenceForEvent(db, ev);
        if (!rule) return gFail(ctx, 'recurrenceNotActive');
        const seat = await findSeatByEventAndDiscord(db, gid, String(ctx.user!.discordId));
        if (!seat) return gFail(ctx, 'notSeated');
        await upsertAutoSignupOptIn(db, {
          tenant: ev.tenant, recurrenceId: rule.id, userId: ctx.user!.userId,
          discordId: String(ctx.user!.discordId),
          nickname: seat.nickname, weapon: seat.weapon, role: seat.role,
          nowSec: Math.floor(Date.now() / 1000),
        });
      } else {
        const rule = await getRecurrenceRule(db, ruleId).catch(() => null);
        if (!rule) return gFail(ctx, 'recurrenceNotActive');
        await deleteAutoSignupOptIn(db, rule.id, ctx.user!.userId);
      }
      return new GroupingPayloadShell(ctx, { ok: true, grouping: toGrouping(ctx, ev) });
    },

    /* ---------- Grouping templates (guild-shared) ---------- */

    createGroupingTemplate: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:tplcreate:' + getClientIp(ctx.request), 20)) {
        return tFail(ctx, 'rateLimited');
      }
      const slug = s(input.slug, 40);
      const gate = await requireWrite(db, ctx.user, slug, ctx.request, loadersOf(ctx));
      if (gate) return tFail(ctx, gate);
      const parsed = await parseTemplateInput(db, input);
      if (parsed.error) return tFail(ctx, parsed.error);
      const fieldParse = parseCustomFieldDefs(input.customFields);
      if ('error' in fieldParse) return tFail(ctx, fieldParse.error);
      const now = Math.floor(Date.now() / 1000);
      const tenantRow = await getTenantRow(db, slug).catch(() => null);
      if (!tenantRow) return tFail(ctx, 'guildNotFound');
      const r = await insertGroupingTemplate(db, {
        tenant: tenantRow.id, name: parsed.name, type: parsed.type, title: parsed.title,
        dungeon: parsed.dungeonName, max_slots: parsed.maxSlots,
        start_days_ahead: parsed.daysAhead, start_minutes: parsed.startMinutes,
        creator_user_id: ctx.user!.userId, created_at: now, updated_at: now,
      });
      if (fieldParse.defs.length) {
        await replaceCustomFields(db, 'template', r.last_row_id, fieldParse.defs);
      }
      loadersOf(ctx).customFields.clear(pairKey('template', r.last_row_id));
      const row = await getGroupingTemplate(db, r.last_row_id);
      return new TemplatePayloadShell(ctx, { ok: true, template: row ? toGroupingTemplate(ctx, row) : null });
    },

    // Snapshot an existing car into a template: any member who may
    // write in the car's guild (i.e. anyone who can create cars there).
    // The car's absolute start becomes a day offset + time-of-day in
    // the saver's timezone; a timeless car defaults to today at 20:00,
    // the create form's own default hour.
    saveGroupingTemplate: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:tplsave:' + getClientIp(ctx.request), 20)) {
        return tFail(ctx, 'rateLimited');
      }
      const gid = parseInt(input.groupingId, 10) || 0;
      const ev = await getEventRow(db, gid);
      if (!ev) return tFail(ctx, 'groupingNotFound');
      const evTenantRow = await getTenantRowById(db, ev.tenant).catch(() => null);
      const gate = await requireWrite(db, ctx.user, evTenantRow ? evTenantRow.slug : '', ctx.request, loadersOf(ctx));
      if (gate) return tFail(ctx, gate);
      const name = s(input.name, 40) || s(ev.title, 40);
      if (!name) return tFail(ctx, 'templateNameRequired');
      let daysAhead = 0;
      let startMinutes = 20 * 60;
      if (ev.starts_at_utc) {
        const off = templateOffsetFromStartsAt(ev.starts_at_utc, Math.floor(Date.now() / 1000), ctx.tz);
        daysAhead = off.daysAhead;
        startMinutes = off.startMinutes;
      }
      const now = Math.floor(Date.now() / 1000);
      const r = await insertGroupingTemplate(db, {
        tenant: ev.tenant, name, type: ev.type, title: ev.title,
        dungeon: ev.dungeon || '', max_slots: ev.max_slots,
        start_days_ahead: daysAhead, start_minutes: startMinutes,
        creator_user_id: ctx.user!.userId, created_at: now, updated_at: now,
      });
      // F7: the saved template inherits the car's signup-form fields,
      // so a car built from it later carries the same form.
      const carFields = await listCustomFields(db, 'event', ev.id);
      if (carFields.length) {
        await replaceCustomFields(db, 'template', r.last_row_id, carFields.map((f) => ({
          label: f.label, fieldType: f.field_type === 'choice' ? 'choice' : 'text',
          options: parseFieldOptions(f.options_json), required: !!f.required,
        }) as CustomFieldDef));
      }
      loadersOf(ctx).customFields.clear(pairKey('template', r.last_row_id));
      const row = await getGroupingTemplate(db, r.last_row_id);
      return new TemplatePayloadShell(ctx, { ok: true, template: row ? toGroupingTemplate(ctx, row) : null });
    },

    // Edit/delete gate (ruling for this feature): the template's
    // creator, or an admin of the template's OWN guild — the shared
    // grouping manage verdict and gate, re-verified here regardless of
    // what the clients rendered.
    updateGroupingTemplate: async (_: any, { id, input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:tplupdate:' + getClientIp(ctx.request), 20)) {
        return tFail(ctx, 'rateLimited');
      }
      const tid = parseInt(id, 10) || 0;
      const row = await getGroupingTemplate(db, tid);
      if (!row) return tFail(ctx, 'templateNotFound');
      const manage = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), row, ctx.env, loadersOf(ctx));
      if (manage.writeCode) return tFail(ctx, manage.writeCode);
      if (!manage.canManage) return tFail(ctx, 'templateForbidden');
      const parsed = await parseTemplateInput(db, input);
      if (parsed.error) return tFail(ctx, parsed.error);
      if (input.customFields != null) {
        const fieldParse = parseCustomFieldDefs(input.customFields);
        if ('error' in fieldParse) return tFail(ctx, fieldParse.error);
        await replaceCustomFields(db, 'template', tid, fieldParse.defs);
      }
      await updateGroupingTemplateFields(db, tid, {
        name: parsed.name, type: parsed.type, title: parsed.title,
        dungeon: parsed.dungeonName, max_slots: parsed.maxSlots,
        start_days_ahead: parsed.daysAhead, start_minutes: parsed.startMinutes,
        updated_at: Math.floor(Date.now() / 1000),
      });
      // Field definitions may have been replaced above; the
      // payload shell must not serve the pre-edit set from cache.
      loadersOf(ctx).customFields.clear(pairKey('template', tid));
      const nrow = await getGroupingTemplate(db, tid);
      return new TemplatePayloadShell(ctx, { ok: true, template: nrow ? toGroupingTemplate(ctx, nrow) : null });
    },

    deleteGroupingTemplate: async (_: any, { id }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:tpldelete:' + getClientIp(ctx.request), 20)) {
        return dFail(ctx, 'rateLimited');
      }
      const tid = parseInt(id, 10) || 0;
      const row = await getGroupingTemplate(db, tid);
      if (!row) return dFail(ctx, 'templateNotFound');
      const manage = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), row, ctx.env, loadersOf(ctx));
      if (manage.writeCode) return dFail(ctx, manage.writeCode);
      if (!manage.canManage) return dFail(ctx, 'templateForbidden');
      await deleteGroupingTemplateRow(db, tid);
      loadersOf(ctx).customFields.clear(pairKey('template', tid));
      return new DeletePayloadShell(ctx, { ok: true });
    },

    updateGrouping: async (_: any, { id, input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:update:' + getClientIp(ctx.request), 20)) {
        return gFail(ctx, 'rateLimited');
      }
      const gid = parseInt(id, 10) || 0;
      const ev = await getEventRow(db, gid);
      if (!ev) return gFail(ctx, 'groupingNotFound');
      const manage = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), ev, ctx.env, loadersOf(ctx));
      if (manage.writeCode) return gFail(ctx, manage.writeCode);
      if (ev.origin !== 'member') return gFail(ctx, 'officialEvent');
      // Edit gating: the leader, or an admin of this grouping's own
      // guild (ruling 2026-10-26: guild admins manage every grouping in
      // their guild with the leader's rights; seat-list edits go
      // through this mutation too). Legacy groupings with no recorded
      // leader can be edited by a guild admin; with neither, no one.
      if (!manage.canManage) {
        return gFail(ctx, ev.creator_user_id ? 'leaderOnlyEdit' : 'noCreatorRecordedEdit');
      }
      const patch: Record<string, any> = {};
      const set = (col: any, val: any) => { patch[col] = val; };
      if (input.title !== undefined && input.title !== null) set('title', s(input.title, 40));
      if (input.startsAt !== undefined && input.startsAt !== null) {
        let u = parseInt(input.startsAt, 10) || 0;
        if (!u) { const ms = Date.parse(input.startsAt); if (!Number.isNaN(ms)) u = Math.floor(ms / 1000); }
        if (u > 0) {
          set('starts_at_utc', u);
          // Re-framing the start re-frames the car's home timezone:
          // it follows whoever set the time, from their client's zone.
          const tz = capturedTzOrNull(ctx.tz);
          if (tz) set('created_tz', tz);
        }
      }
      if (ev.status === 'draft') set('status', 'open');
      // Roster-only seat names (ruling 2026-11-02): when a seat table
      // is submitted it is fully planned and validated BEFORE anything
      // is written — the patch above included. A name resolving to
      // nobody on the guild's rosters rejects the whole save (patch
      // and seats alike), never a partial write.
      let seatPlan: { nickname: string; weapon: string; discord_id: string | null; created_by_discord_id: string | null }[] | null = null;
      if (Array.isArray(input.seats)) {
        // Identity stamps when the seat table is rewritten wholesale
        // (conservative): for seats NOT covered by the name lock below,
        // keep a stamp only if the old seats held exactly one stamp for
        // that nickname and the stamp owner's current identity name
        // still equals it. An ambiguous old stamp or a renamed owner
        // drops the stamp. Editing itself never stamps (saving is not
        // seating).
        const oldSeats = await listSignupNamesStamps(db, gid);
        const stampByNick = new Map();
        for (const os of oldSeats || []) {
          if (!os.discord_id) continue;
          const key = String(os.nickname || '').trim();
          if (!stampByNick.has(key)) stampByNick.set(key, new Set());
          stampByNick.get(key).add(String(os.discord_id));
        }
        const dgidU = await getTenantSetting(db, ev.tenant, 'discord_guild_id', loadersOf(ctx));
        const carryCache = new Map();
        const carryStamp = async (nm: any) => {
          const set = stampByNick.get(nm);
          if (!set || set.size !== 1) return null;
          const d = [...set][0];
          if (!carryCache.has(d)) carryCache.set(d, await identityNamesFor(db, d, dgidU));
          return carryCache.get(d).has(nm) ? d : null;
        };
        // Name lock for every identified person (ruling 2026-11-01,
        // generalizing the leader-seat lock of the same day): a seat
        // that belongs to a person with a platform identity can only
        // ever carry that person's identity-chain name
        // (identityNameForDiscordId). The rewrite is positional — row
        // i of the submission replaces row i of the old table, the
        // same doctrine the leader lock established — and three kinds
        // of positions are locked:
        //  1. Every OLD seat carrying an identity stamp: the position
        //     is forced back to the stamp owner's CURRENT identity
        //     name (a Discord rename moves it) and keeps its stamp.
        //     If no identity name resolves, the old name is frozen.
        //  2. The leader seat when it carries no stamp: located the
        //     way the seat composition and the reminder identify it —
        //     the unique row carrying one of the creator's current
        //     identity names — and forced the same way; its stamp
        //     still follows the carry rules (editing never stamps).
        //     Legacy groupings with no (resolvable) creator record
        //     freeze their first seat's existing name (stamp: carry).
        //  3. Any other submitted name that resolves to a person on
        //     one of the guild's rosters (resolveSeatName: the
        //     identity chain, then the game-name roster) is rewritten
        //     to that person's roster/identity name; its stamp
        //     follows carry.
        // Roster-only seat names (ruling 2026-11-02): a name at a
        // free position that resolves to NOBODY — and a legacy
        // first seat whose frozen name resolves to nobody — rejects
        // the whole save below; the error lists those names. Stored
        // history is not rewritten on its own, but a stored
        // placeholder name cannot pass a wholesale edit anymore: the
        // editor removes the seat or puts the name on a roster
        // first. Stamped and leader-located positions are identified
        // by construction and are not re-checked.
        // The gate is unchanged: leader or guild admin, both bound by
        // the lock alike.
        const oldOrdered = await listSignupSeats(db, gid);
        const evTenantRow = await getTenantRowById(db, ev.tenant).catch(() => null);
        const evSlug = evTenantRow ? evTenantRow.slug : '';
        const identityNameCache = new Map();
        const identityNameOf = async (did: string) => {
          if (!identityNameCache.has(did)) {
            identityNameCache.set(did, (await identityNameForDiscordId(db, did, evSlug).catch(() => '')).slice(0, 30));
          }
          return identityNameCache.get(did);
        };
        const forcedByIdx = new Map<number, { name: string; stamp: string | null | undefined; legacyFreeze?: boolean }>();
        for (let i = 0; i < oldOrdered.length; i++) {
          const r = oldOrdered[i];
          if (!r.discord_id) continue;
          const d = String(r.discord_id);
          const inm = await identityNameOf(d);
          forcedByIdx.set(i, { name: inm || String(r.nickname || '').slice(0, 30), stamp: d });
        }
        const creatorDiscordId = ev.creator_user_id
          ? await getDiscordIdByUserId(db, ev.creator_user_id).catch(() => null)
          : null;
        if (creatorDiscordId) {
          const cd = String(creatorDiscordId);
          let leaderIdx = oldOrdered.findIndex((r) => r.discord_id && String(r.discord_id) === cd);
          if (leaderIdx < 0) {
            const names = await identityNamesFor(db, cd, dgidU).catch(() => new Set());
            const inm = await identityNameOf(cd);
            if (inm) names.add(inm);
            const rm = await getGuildMember(db, ev.tenant, cd).catch(() => null);
            if (rm && String(rm.nick || '').trim()) names.add(String(rm.nick).trim());
            if (rm && String(rm.global_name || '').trim()) names.add(String(rm.global_name).trim());
            const sameName = oldOrdered.map((r, i) => (names.has(String(r.nickname || '').trim()) ? i : -1)).filter((i) => i >= 0);
            if (sameName.length === 1) leaderIdx = sameName[0];
          }
          if (leaderIdx >= 0 && !forcedByIdx.has(leaderIdx)) {
            const inm = await identityNameOf(cd);
            forcedByIdx.set(leaderIdx, {
              name: inm || String(oldOrdered[leaderIdx].nickname || '').slice(0, 30),
              stamp: undefined,
            });
          }
        } else if (oldOrdered.length && !forcedByIdx.has(0)) {
          // Legacy freeze: no creator record ties this name to anyone,
          // so unlike the identified positions above it is re-checked
          // against the rosters when the plan is built.
          forcedByIdx.set(0, { name: String(oldOrdered[0].nickname || '').slice(0, 30), stamp: undefined, legacyFreeze: true });
        }
        const resolveCache = new Map();
        const resolveSubmitted = async (rawNm: string) => {
          if (!resolveCache.has(rawNm)) {
            resolveCache.set(rawNm, await resolveSeatName(db, evSlug, rawNm).catch(() => null));
          }
          return resolveCache.get(rawNm);
        };
        // Signer stamps (created_by_discord_id) follow the seat
        // through the rewrite, never the editor: editing is not
        // seating, so a save must not mint proxy rights for the
        // editor or strip the original signer's. A locked
        // position keeps its old row's signer; a free position
        // keeps the signer only when exactly one old seat proves
        // it is the same seat (unique owner stamp, else unique
        // nickname) — ambiguity or a brand-new seat leaves the
        // signer unknown (null), like a pre-0048 row.
        const carryCreatedBy = (idx: number, nm: string, stamp: string | null, forced: boolean) => {
          if (forced) return oldOrdered[idx]?.created_by_discord_id ?? null;
          const matches = stamp
            ? oldOrdered.filter((r) => r.discord_id && String(r.discord_id) === stamp)
            : oldOrdered.filter((r) => String(r.nickname || '').trim() === nm);
          return matches.length === 1 ? (matches[0].created_by_discord_id ?? null) : null;
        };
        const planned: { nickname: string; weapon: string; discord_id: string | null; created_by_discord_id: string | null }[] = [];
        const unresolved: string[] = [];
        let insertIdx = 0;
        for (const st of input.seats.slice(0, ev.max_slots)) {
          let nm = s(st.nickname, 30);
          const wp = s(st.weapon, 20);
          if (!wp) continue;
          let stamp;
          const forced = forcedByIdx.get(insertIdx);
          if (forced) {
            // The locked position's name (and, for stamped seats, its
            // stamp) comes from the lock, not the submission.
            nm = forced.name;
            stamp = forced.stamp !== undefined ? forced.stamp : await carryStamp(nm);
            if (forced.legacyFreeze && nm) {
              const resolved = await resolveSubmitted(nm);
              if (!resolved && !unresolved.includes(nm)) unresolved.push(nm);
            }
          } else {
            if (nm) {
              const resolved = await resolveSubmitted(nm);
              if (resolved) nm = resolved.name;
              else if (!unresolved.includes(nm)) unresolved.push(nm);
            }
            if (!nm) continue;
            stamp = await carryStamp(nm);
          }
          if (!nm) continue;
          planned.push({
            nickname: nm, weapon: wp, discord_id: stamp,
            created_by_discord_id: carryCreatedBy(insertIdx, nm, stamp, !!forced),
          });
          insertIdx++;
        }
        if (unresolved.length) return seatNamesNotInRosterFail(ctx, unresolved);
        seatPlan = planned;
      }
      if (Object.keys(patch).length) {
        await updateEventFields(db, gid, null, patch);
      }
      if (seatPlan) {
        await deleteSignupsByEvent(db, gid);
        // F7: the rewrite re-mints every seat uid; answers keyed by
        // the old uids would point at seats that no longer exist.
        await deleteSignupAnswersByEvent(db, gid);
        if (seatPlan.length) {
          await insertSignups(db, seatPlan.map((p) => ({
            event_id: gid, nickname: p.nickname, uid: newUid(), role: roleOf(p.weapon), weapon: p.weapon, discord_id: p.discord_id,
            created_by_discord_id: p.created_by_discord_id,
          })));
        }
      }
      // Event fields and/or the whole seat table were rewritten;
      // drop both cache slots so the payload shell (and every
      // same-request follow-up) reads the post-write rows.
      const loaders = loadersOf(ctx);
      loaders.eventById.clear(gid);
      loaders.seatsByEvent.clear(gid);
      const nev = await getEventRow(db, gid);
      publishGroupingEvent(ctx, (await getTenantRowById(db, ev.tenant).catch(() => null))?.slug || '', gid, 'updated');
      return new GroupingPayloadShell(ctx, { ok: true, grouping: toGrouping(ctx, nev) });
    },

    // Disband (2026-10-24): the sole exception to "anyone can manage" —
    // the leader, or an admin of the grouping's own guild (ruling
    // 2026-10-26), re-verified server-side via the shared manage gate
    // regardless of what the frontend shows. Legacy groupings with no
    // recorded leader can be disbanded by a guild admin; with neither,
    // no one.
    disbandGrouping: async (_: any, { id }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:disband:' + getClientIp(ctx.request), 10)) {
        return dFail(ctx, 'rateLimited');
      }
      const gid = parseInt(id, 10) || 0;
      const ev = await getEventTenantCreator(db, gid);
      if (!ev) return dFail(ctx, 'groupingNotFound');
      const manage = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), ev, ctx.env, loadersOf(ctx));
      if (manage.writeCode) return dFail(ctx, manage.writeCode);
      if (!manage.canManage) {
        return dFail(ctx, ev.creator_user_id ? 'leaderOnlyDisband' : 'noCreatorRecorded');
      }
      // The full row carries the recurrence link the instant
      // materialization below keys off (the gate's narrow row does
      // not) — read it before the cascade deletes the car.
      const evFull = await getEventRow(db, gid);
      await deleteEventCascade(db, gid, null);
      // The car, its seats and its field definitions are gone;
      // nothing cached for this ID may be served again.
      const loaders = loadersOf(ctx);
      loaders.eventById.clear(gid);
      loaders.seatsByEvent.clear(gid);
      loaders.customFields.clear(pairKey('event', gid));
      const evTenantRow = await getTenantRowById(db, ev.tenant).catch(() => null);
      publishGroupingEvent(ctx, evTenantRow ? evTenantRow.slug : '', gid, 'deleted');
      // A disbanded series instance skips its week: the next
      // instance materializes now, one week past the disbanded one.
      await materializeSeriesAfterLifecycle(ctx, evFull);
      return new DeletePayloadShell(ctx, { ok: true });
    },

    // Complete (2026-10-25): a finished grouping is marked completed —
    // unlike closed, which merely stops signups, stays listed, and
    // still reminds. completed vanishes from every list, and the
    // reminder/push definitions (PENDING_WHERE accepts only
    // open/closed) stop firing automatically — even a queued alarm is
    // filtered when GuildHub re-reads D1 at fire time. Same gate as
    // edit/disband: the leader, or an admin of the grouping's own
    // guild. Completable from open or closed.
    completeGrouping: async (_: any, { id }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:complete:' + getClientIp(ctx.request), 10)) {
        return gFail(ctx, 'rateLimited');
      }
      const gid = parseInt(id, 10) || 0;
      const ev = await getEventRow(db, gid);
      if (!ev) return gFail(ctx, 'groupingNotFound');
      const manage = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), ev, ctx.env, loadersOf(ctx));
      if (manage.writeCode) return gFail(ctx, manage.writeCode);
      if (ev.origin !== 'member') return gFail(ctx, 'officialEvent');
      if (!manage.canManage) {
        return gFail(ctx, ev.creator_user_id ? 'leaderOnlyComplete' : 'noCreatorRecordedComplete');
      }
      if (ev.status === 'completed') return gFail(ctx, 'groupingAlreadyCompleted');
      // draft is invisible across the whole GraphQL surface (lists filter it): treat as nonexistent.
      if (ev.status !== 'open' && ev.status !== 'closed') return gFail(ctx, 'groupingNotFound');
      await setEventStatus(db, gid, 'completed');
      loadersOf(ctx).eventById.clear(gid);
      const nev = await getEventRow(db, gid);
      // kind=updated: live-remove from lists + GuildHub reschedules alarms (a completed grouping is no longer a pending reminder).
      publishGroupingEvent(ctx, (await getTenantRowById(db, ev.tenant).catch(() => null))?.slug || '', gid, 'updated');
      // A completed series instance frees the series' one-ahead
      // slot: materialize the next instance now, not at the next
      // daily sweep.
      await materializeSeriesAfterLifecycle(ctx, ev);
      return new GroupingPayloadShell(ctx, { ok: true, grouping: toGrouping(ctx, nev) });
    },

    // Reopen (undo complete): pairs with completeGrouping, same gate.
    // Always returns to open — the pre-complete closed state is not
    // restored (keep it simple; the leader can close again, via REST
    // close / the state machine).
    reopenGrouping: async (_: any, { id }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:reopen:' + getClientIp(ctx.request), 10)) {
        return gFail(ctx, 'rateLimited');
      }
      const gid = parseInt(id, 10) || 0;
      const ev = await getEventRow(db, gid);
      if (!ev) return gFail(ctx, 'groupingNotFound');
      const manage = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), ev, ctx.env, loadersOf(ctx));
      if (manage.writeCode) return gFail(ctx, manage.writeCode);
      if (ev.origin !== 'member') return gFail(ctx, 'officialEvent');
      if (!manage.canManage) {
        return gFail(ctx, ev.creator_user_id ? 'leaderOnlyReopen' : 'noCreatorRecordedReopen');
      }
      if (ev.status !== 'completed') return gFail(ctx, 'groupingNotCompleted');
      await setEventStatus(db, gid, 'open');
      loadersOf(ctx).eventById.clear(gid);
      const nev = await getEventRow(db, gid);
      publishGroupingEvent(ctx, (await getTenantRowById(db, ev.tenant).catch(() => null))?.slug || '', gid, 'updated');
      return new GroupingPayloadShell(ctx, { ok: true, grouping: toGrouping(ctx, nev) });
    },

    // Merge (free feature): the source car's seats move into the
    // target car, which survives with its own title / time /
    // dungeon / capacity; the source is then closed out through
    // the disband cascade, so its reminders, share link and list
    // presence end exactly as a disbanded car's do. Admission:
    // same guild, same type, both member cars, both open; racing
    // cars are refused (their signups are whole teams, not seats).
    // The operator must manage BOTH cars — each car's leader, or
    // an admin of the guild (the shared verdict, re-verified here
    // per car). There is no tier gate: merging is a free feature.
    mergeGrouping: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:merge:' + getClientIp(ctx.request), 10)) {
        return gFail(ctx, 'rateLimited');
      }
      const targetId = parseInt(input && input.targetId, 10) || 0;
      const sourceId = parseInt(input && input.sourceId, 10) || 0;
      if (!targetId || !sourceId) return gFail(ctx, 'groupingNotFound');
      if (targetId === sourceId) return gFail(ctx, 'mergeSameGrouping');
      const target = await getEventRow(db, targetId);
      if (!target) return gFail(ctx, 'groupingNotFound');
      const source = await getEventRow(db, sourceId);
      if (!source) return gFail(ctx, 'groupingNotFound');
      // draft is invisible across the whole GraphQL surface (lists
      // filter it): treat as nonexistent, as completeGrouping does.
      if (target.status === 'draft' || source.status === 'draft') return gFail(ctx, 'groupingNotFound');
      const tGate = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), target, ctx.env, loadersOf(ctx));
      if (tGate.writeCode) return gFail(ctx, tGate.writeCode);
      const sGate = await groupingManageGate(db, ctx.user, ctx.request, vcOf(ctx), source, ctx.env, loadersOf(ctx));
      if (sGate.writeCode) return gFail(ctx, sGate.writeCode);
      if (target.origin !== 'member' || source.origin !== 'member') return gFail(ctx, 'officialEvent');
      if (!tGate.canManage) {
        return gFail(ctx, target.creator_user_id ? 'leaderOnlyMerge' : 'noCreatorRecordedMerge');
      }
      if (!sGate.canManage) {
        return gFail(ctx, source.creator_user_id ? 'leaderOnlyMerge' : 'noCreatorRecordedMerge');
      }
      if (source.tenant !== target.tenant) return gFail(ctx, 'mergeGuildMismatch');
      if (source.type !== target.type) return gFail(ctx, 'mergeTypeMismatch');
      if (target.type === 'race') return gFail(ctx, 'mergeRaceUnsupported');
      if (target.status !== 'open' || source.status !== 'open') return gFail(ctx, 'mergeNotOpen');
      // Seat plan, settled in full before any write: a person (by
      // identity stamp) seated in BOTH cars keeps the target's
      // seat, and their source seat is discarded with its answers;
      // every other source seat moves as a whole row — id and uid
      // survive, so custom-field answers follow, the signer stamp
      // (created_by_discord_id) moves with the seat unchanged, and
      // the seat's place in the merged roster is its signup order,
      // the id ordering every seat read uses. Unstamped seats
      // cannot be proven to belong to anyone in the target and
      // always move. No capacity cap is applied: past the target's
      // maxSlots the rows are the platform's existing over-capacity
      // seats (beyond the seat grid, counted in occupiedCount,
      // sliding in as earlier seats leave), and visitor seats move
      // with their marker, never re-checked against the target's
      // visitor quota — the member is already seated. No seat-name
      // validation runs here: a merge relocates stored rows and
      // writes no name, so the roster-only rule (#124, a gate on
      // submitted names at write time) is not re-run, and stored
      // placeholder names cannot block a merge.
      const targetRows = await listSignupsByEvent(db, targetId);
      const sourceRows = await listSignupsByEvent(db, sourceId);
      const targetPeople = new Set(
        targetRows.map((r) => (r.discord_id ? String(r.discord_id) : '')).filter(Boolean),
      );
      for (const r of sourceRows) {
        if (r.discord_id && targetPeople.has(String(r.discord_id))) {
          await deleteSignupAnswersByEventUid(db, sourceId, r.uid);
          await deleteSignupByIdAndEvent(db, r.id, sourceId);
        } else {
          await moveSignupAnswersToEvent(db, sourceId, targetId, r.uid);
          await moveSignupToEvent(db, r.id, sourceId, targetId);
        }
      }
      // Source close-out: the disband cascade removes the source's
      // remaining signups (none — duplicates were deleted above and
      // the rest re-homed), its results, and the car itself: the
      // same teardown disbandGrouping runs.
      await deleteEventCascade(db, sourceId, null);
      const tenantRow = await getTenantRowById(db, target.tenant).catch(() => null);
      const slug = tenantRow ? tenantRow.slug : '';
      await recordGuildAudit(db, {
        tenant: target.tenant,
        actor: ctx.user ? { discordId: String(ctx.user.discordId), name: String(ctx.user.name || '') } : null,
        action: 'event.merge', targetType: 'event', targetId: target.id,
        targetLabel: `${source.title} → ${target.title}`,
      });
      publishGroupingEvent(ctx, slug, sourceId, 'deleted');
      publishGroupingEvent(ctx, slug, targetId, 'seats');
      // Seats moved between the two cars and the source is gone:
      // drop both cars' seat/event slots (and the source's field
      // definitions, removed by the cascade) so the payload shell
      // reads the merged roster, not a pre-merge cache entry. The
      // target's own field definitions were not touched.
      const loaders = loadersOf(ctx);
      loaders.seatsByEvent.clear(targetId);
      loaders.seatsByEvent.clear(sourceId);
      loaders.eventById.clear(targetId);
      loaders.eventById.clear(sourceId);
      loaders.customFields.clear(pairKey('event', sourceId));
      const nev = await getEventRow(db, targetId);
      return new GroupingPayloadShell(ctx, { ok: true, grouping: toGrouping(ctx, nev) });
    },

    confirmAttendance: async (_: unknown, args: { groupingId: string; uid: string; confirmed: boolean }, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:attendance:' + getClientIp(ctx.request), 30)) return sFail(ctx, 'rateLimited');
      const gid = Number(args.groupingId);
      const ev = await getEventRow(db, gid);
      if (!ev) return sFail(ctx, 'groupingNotFound');
      const tenant = await getTenantRowById(db, ev.tenant);
      const gate = await requireWrite(db, ctx.user, tenant?.slug || '', ctx.request, loadersOf(ctx));
      if (gate) return sFail(ctx, gate);
      // Older clients may still submit attendance. An occupied seat already
      // means attending, and only leaving the squad can change that.
      if (!args.confirmed) return sFail(ctx, 'seatModifyNotAllowed');
      const seats = await toGrouping(ctx, ev).genSeats();
      if (!seats.some(seat => seat.mine && seat.uid === args.uid)) return sFail(ctx, 'seatNotFound');
      return new SeatPayloadShell(ctx, { ok: true, seats });
    },

    joinGrouping: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:join:' + getClientIp(ctx.request), 30)) {
        return sFail(ctx, 'rateLimited');
      }
      const gid = parseInt(input.groupingId, 10) || 0;
      const ev = await getEventRow(db, gid);
      if (!ev) return sFail(ctx, 'groupingNotFound');
      if (ev.status !== 'open') return sFail(ctx, 'groupingClosed');
      const evTenantRow = await getTenantRowById(db, ev.tenant).catch(() => null);
      const gate = await requireWrite(db, ctx.user, evTenantRow ? evTenantRow.slug : '', ctx.request, loadersOf(ctx));
      if (gate) return sFail(ctx, gate);
      const weapon = s(input.weapon, 40);
      const uid = newUid();
      // F7: answers are validated against THIS car's field set before
      // any seat is taken — required fields, choice membership and
      // length caps are re-verified server-side.
      const carFields = await listCustomFields(db, 'event', gid);
      let answerRows: { fieldId: number; value: string }[] = [];
      if (carFields.length) {
        const parsedAnswers = validateSignupAnswers(carFields, input.answers);
        if ('error' in parsedAnswers) return sFail(ctx, parsedAnswers.error);
        answerRows = parsedAnswers.answers;
      }
      // Signup identity (2026-10-25): seat name and identity stamp are
      // decided server-side; the client-sent nickname is ignored
      // (overwritten, not an error).
      //  - Self signup: name = the user's Discord server nickname
      //    (fallback global name), stamp = the user.
      //  - Proxy signup (forDiscordId): the target must be in this
      //    guild's roster (guild_members), re-verified server-side;
      //    name = roster nickname (fallback global name), stamp = the
      //    target — so reminder @s and pushes reach the real person.
      // The signer stamp (created_by_discord_id, migration 0048) is
      // the acting user in both lanes — on a self signup that is the
      // owner themselves, on a proxy signup the person who signed
      // them up — backing the seat-modify verdict.
      let nickname = '';
      let stamp = null;
      const forId = input.forDiscordId ? String(input.forDiscordId).trim() : '';
      if (forId) {
        const m = await getGuildMember(db, ev.tenant, forId).catch(() => null);
        if (!m) return sFail(ctx, 'proxyTargetNotInRoster');
        nickname = String(m.nick || '').trim() || String(m.global_name || '').trim();
        if (!nickname) return sFail(ctx, 'nicknameRequired');
        nickname = nickname.slice(0, 30);
        stamp = forId;
      } else {
        nickname = (await canonicalSignupName(db, ctx.user, evTenantRow ? evTenantRow.slug : '')).slice(0, 30);
        if (!nickname) return sFail(ctx, 'nicknameRequired');
        stamp = String(ctx.user!.discordId);
      }
      // Weekly duplicate confirmation (self signup only): every
      // existing validation above has passed and nothing is written
      // yet. A member already seated in another car in this car's
      // week must confirm first; the client resubmits with
      // confirmWeekDuplicate set. Proxy signups never prompt — the
      // confirmation belongs to the person taking the seat, and a
      // manager seating someone else acts under the manage verdict.
      // A car with no resolvable start time belongs to no week, so
      // the check cannot fire for it.
      if (!forId && input.confirmWeekDuplicate !== true) {
        const targetEpoch = startsAtEpoch(ev);
        if (targetEpoch != null) {
          const dup = await findWeekDuplicateCar(db, stamp!, ctx.user!.userId, gid, targetEpoch);
          if (dup) return weekDuplicateFail(ctx, dup);
        }
      }
      try {
        const rule = !forId && input.autoSignupNext != null
          ? await getActiveRecurrenceForEvent(db, ev) : null;
        const r = await insertSignupWithCapacityGuard(db, {
          event_id: gid, nickname, uid, role: roleOf(weapon), weapon, discord_id: stamp,
          created_by_discord_id: String(ctx.user!.discordId),
        }, answerRows, rule ? {
          recurrenceId: rule.id, userId: ctx.user!.userId, tenant: ev.tenant, enabled: input.autoSignupNext === true,
        } : undefined);
        if (r.outcome === 'full') return sFail(ctx, 'groupingFull');
        if (r.outcome === 'alreadySeated') return sFail(ctx, 'alreadyJoined');
        if (r.outcome === 'needsHealer') return sFail(ctx, 'lastSeatHealer');
      } catch (e) {
        if (String((e as any).message).includes('UNIQUE')) return sFail(ctx, 'alreadyJoined');
        throw e;
      }
      // The payload seat grid reads through the loader; drop the
      // pre-join cache entry so it includes the new seat.
      loadersOf(ctx).seatsByEvent.clear(gid);
      const g = toGrouping(ctx, ev);
      publishGroupingEvent(ctx, (await getTenantRowById(db, ev.tenant).catch(() => null))?.slug || '', gid, 'seats');
      return new SeatPayloadShell(ctx, { ok: true, seats: await g.genSeats() });
    },

    leaveGrouping: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:leave:' + getClientIp(ctx.request), 30)) {
        return sFail(ctx, 'rateLimited');
      }
      const gid = parseInt(input.groupingId, 10) || 0;
      const ev0 = await getEventTenantCreator(db, gid);
      if (!ev0) return sFail(ctx, 'groupingNotFound');
      // Seat-modify permission: only the car's leader, the seat
      // owner, the proxy signer, or a platform admin may cancel
      // a seat (the shared seat-modify gate: membership write
      // gate + verdict, re-verified here regardless of what the
      // clients rendered from Seat.actions). Agent (CLI) leave rides
      // this same mutation with the caller's own seat uid, so it
      // passes on the owner lane by construction.
      const seat = await getSignupByEventUid(db, gid, s(input.uid, 30));
      const gate = await seatModifyGate(db, ctx.user, ctx.request, vcOf(ctx), ev0, seat, ctx.env, loadersOf(ctx));
      if (gate.writeCode) return sFail(ctx, gate.writeCode);
      if (!seat) return sFail(ctx, 'seatNotFound');
      if (!gate.canModify) return sFail(ctx, 'seatModifyNotAllowed');
      const ev0TenantRow = await getTenantRowById(db, ev0.tenant).catch(() => null);
      const r = await deleteSignupByEventUid(db, gid, s(input.uid, 30));
      if (!r.changes) return sFail(ctx, 'seatNotFound');
      // F7: the seat's form answers leave with the seat.
      await deleteSignupAnswersByEventUid(db, gid, s(input.uid, 30));
      loadersOf(ctx).seatsByEvent.clear(gid);
      const ev = await getEventRow(db, gid);
      const g = ev ? toGrouping(ctx, ev) : null;
      publishGroupingEvent(ctx, ev0TenantRow ? ev0TenantRow.slug : '', gid, 'seats');
      return new SeatPayloadShell(ctx, { ok: true, seats: g ? await g.genSeats() : null });
    },

    updateSeatWeapon: async (_: any, { input }: any, ctx: Context) => {
      const db = ctx.env.DB;
      if (!rateLimit('mut:seat:' + getClientIp(ctx.request), 30)) {
        return sFail(ctx, 'rateLimited');
      }
      const gid = parseInt(input.groupingId, 10) || 0;
      const weapon = s(input.weapon, 40);
      if (!weapon) return sFail(ctx, 'paramsIncomplete');
      const ev0 = await getEventTenantCreator(db, gid);
      if (!ev0) return sFail(ctx, 'groupingNotFound');
      // Same seat-modify permission as leaveGrouping: leader /
      // seat owner / proxy signer / platform admin only.
      const seat = await getSignupByEventUid(db, gid, s(input.uid, 30));
      const gate = await seatModifyGate(db, ctx.user, ctx.request, vcOf(ctx), ev0, seat, ctx.env, loadersOf(ctx));
      if (gate.writeCode) return sFail(ctx, gate.writeCode);
      if (!seat) return sFail(ctx, 'seatNotFound');
      if (!gate.canModify) return sFail(ctx, 'seatModifyNotAllowed');
      const ev0TenantRow = await getTenantRowById(db, ev0.tenant).catch(() => null);
      const r = await updateSignupWeaponRoleByUid(db, gid, s(input.uid, 30), weapon, roleOf(weapon));
      if (!r.changes) return sFail(ctx, 'seatNotFound');
      loadersOf(ctx).seatsByEvent.clear(gid);
      const ev = await getEventRow(db, gid);
      const g = ev ? toGrouping(ctx, ev) : null;
      publishGroupingEvent(ctx, ev0TenantRow ? ev0TenantRow.slug : '', gid, 'seats');
      return new SeatPayloadShell(ctx, { ok: true, seats: g ? await g.genSeats() : null });
    },

  },
  types: {
    ...schedulingAdviceResolvers.types,
    ...lobbyTypes,
    LobbyForm: defineTextGens(LobbyFormShell,
      [...FORM_TEXT_SPEC, ...TYPE_SHORT_SPEC].filter(([key]) => lobbyFields.has(key))),
    CustomField: {
      id: (p: any) => p.id, label: (p: any) => p.label, fieldType: (p: any) => p.fieldType,
      options: (p: any) => p.options, required: (p: any) => p.required,
    },
    RosterAnswer: {
      uid: (p: any) => p.uid, nickname: (p: any) => p.nickname, fieldId: (p: any) => p.fieldId,
      fieldLabel: (p: any) => p.fieldLabel, value: (p: any) => p.value,
    },
    // Explicit field resolvers for plain-data result types: every field
    // delegates to the same-named property of the computed result object
    // (previously these relied on GraphQL default field resolution).
    Seat: {
      confirmed: (p: { confirmed?: boolean | null }) => p.confirmed ?? null,
      healer: (p: { healer?: boolean }) => !!p.healer,
      index: (p: any) => p.index, nickname: (p: any) => p.nickname, weapon: (p: any) => p.weapon, role: (p: any) => p.role, uid: (p: any) => p.uid, occupied: (p: any) => p.occupied, mine: (p: any) => p.mine, actions: (p: { actions?: { cancelLabel: string; changeSectLabel: string } | null }) => p.actions ?? null },
    SeatActions: { cancelLabel: (p: { cancelLabel: string }) => p.cancelLabel, changeSectLabel: (p: { changeSectLabel: string }) => p.changeSectLabel },
  Grouping: {
    id: (p: any) => p.genId(),
    title: (p: any) => p.genTitle(),
    type: (p: any) => p.genType(),
    startsAt: (p: any) => p.genStartsAt(),
    startTimeText: (p: GroupingShell) => p.genStartTimeText(),
    startClockText: (p: GroupingShell) => p.genStartClockText(),
    startWeekdayText: (p: GroupingShell) => p.genStartWeekdayText(),
    startDateText: (p: GroupingShell) => p.genStartDateText(),
    creatorName: (p: GroupingShell) => p.genCreatorName(),
    seatedMembers: (p: GroupingShell) => p.genSeatedMembers(),
    viewerSeated: (p: GroupingShell) => p.genViewerSeated(),
    joinAction: (p: GroupingShell) => p.genJoinAction(),
    leaveAction: (p: GroupingShell) => p.genLeaveAction(),
    proxyAction: (p: GroupingShell) => p.genProxyAction(),
    dungeon: (p: any) => p.genDungeon(),
    seats: (p: any) => p.genSeats(),
    occupiedCount: (p: any) => p.genOccupiedCount(),
    maxSlots: (p: any) => p.genMaxSlots(),
    status: (p: any) => p.genStatus(),
    creatorDiscordId: (p: any) => p.genCreatorDiscordId(),
    customFields: (p: any) => p.genCustomFields(),
  },
  SeatedMember: { nickname: (p: any) => p.nickname },
  GroupingJoinAction: {
    seatIndex: (p: any) => p.seatIndex,
    defaultWeapon: (p: { defaultWeapon?: string | null }) => p.defaultWeapon ?? null,
    autoSignup: (p: any) => p.autoSignup,
  },
  GroupingProxyAction: {
    seatIndex: (p: { seatIndex: number }) => p.seatIndex,
  },
  GroupingLeaveAction: {
    uid: (p: { uid: string }) => p.uid,
    nickname: (p: { nickname: string }) => p.nickname,
  },
  GroupingRecapResult: { __resolveType: (p: any) => p.__typename },
  GroupingRecapLocked: {
    title: (p: any) => p.genTitle(), body: (p: any) => p.genBody(),
  },
  GroupingRecapNotEnabled: {
    title: (p: any) => p.genTitle(), body: (p: any) => p.genBody(),
  },
  GroupingRecapEmpty: {
    title: (p: any) => p.genTitle(), body: (p: any) => p.genBody(),
    failedHint: (p: any) => p.genFailedHint(), actions: (p: any) => p.genActions(),
  },
  GroupingRecapReady: {
    title: (p: any) => p.genTitle(), paragraphs: (p: any) => p.genParagraphs(),
    summaryLines: (p: any) => p.genSummaryLines(),
    generatedAtText: (p: any) => p.genGeneratedAtText(),
    providerText: (p: any) => p.genProviderText(), versionText: (p: any) => p.genVersionText(),
    failedHint: (p: any) => p.genFailedHint(), actions: (p: any) => p.genActions(),
  },
  GroupingRecapActions: {
    generateLabel: (p: any) => p.genGenerateLabel(),
    regenerateLabel: (p: any) => p.genRegenerateLabel(),
    generatingLabel: (p: any) => p.genGeneratingLabel(),
    confirmTitle: (p: any) => p.genConfirmTitle(),
    confirmMessageTemplate: (p: any) => p.genConfirmMessageTemplate(),
    toastGenerated: (p: any) => p.genToastGenerated(),
    toastFailedTemplate: (p: any) => p.genToastFailedTemplate(),
  },
  RecapPayload: {
    ok: (p: any) => p.genOk(), error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(), recap: (p: any) => p.genRecap(),
  },
  GroupingCombatReportResult: { __resolveType: (p: any) => p.__typename },
  GroupingCombatReportLocked: {
    title: (p: any) => p.genTitle(), body: (p: any) => p.genBody(),
  },
  GroupingCombatReportEmpty: {
    title: (p: any) => p.genTitle(), body: (p: any) => p.genBody(),
    failedHint: (p: any) => p.genFailedHint(), actions: (p: any) => p.genActions(),
  },
  GroupingCombatReportReady: {
    title: (p: any) => p.genTitle(),
    encountersTitle: (p: any) => p.genEncountersTitle(),
    viewReportLabel: (p: any) => p.genViewReportLabel(),
    backLabel: (p: any) => p.genBackLabel(),
    tabOverviewLabel: (p: any) => p.genTabOverviewLabel(),
    tabDamageLabel: (p: any) => p.genTabDamageLabel(),
    tabBuffsLabel: (p: any) => p.genTabBuffsLabel(),
    tabCastsLabel: (p: any) => p.genTabCastsLabel(),
    tabTimelineLabel: (p: any) => p.genTabTimelineLabel(),
    encounters: (p: any) => p.genEncounters(),
    detail: (p: any) => p.genDetail(),
    failedHint: (p: any) => p.genFailedHint(), actions: (p: any) => p.genActions(),
  },
  CombatEncounterSummary: {
    id: (p: any) => p.genId(), bossName: (p: any) => p.genBossName(),
    startedAtText: (p: any) => p.genStartedAtText(),
    durationText: (p: any) => p.genDurationText(),
    result: (p: any) => p.genResult(), resultText: (p: any) => p.genResultText(),
    teamDpsText: (p: any) => p.genTeamDpsText(),
    uploaderText: (p: any) => p.genUploaderText(),
    sourceText: (p: any) => p.genSourceText(),
    deleteAction: (p: any) => p.genDeleteAction(),
  },
  CombatEncounterDetail: {
    bossName: (p: any) => p.genBossName(),
    resultText: (p: any) => p.genResultText(),
    durationText: (p: any) => p.genDurationText(),
    startedAtText: (p: any) => p.genStartedAtText(),
    overviewLines: (p: any) => p.genOverviewLines(),
    modelVersionText: (p: any) => p.genModelVersionText(),
    activityNote: (p: any) => p.genActivityNote(),
    rdpsNote: (p: any) => p.genRdpsNote(),
    colPlayer: (p: any) => p.genColPlayer(), colTotal: (p: any) => p.genColTotal(),
    colActivity: (p: any) => p.genColActivity(), colDps: (p: any) => p.genColDps(),
    colRdps: (p: any) => p.genColRdps(), colRShare: (p: any) => p.genColRShare(),
    colSkill: (p: any) => p.genColSkill(), colCasts: (p: any) => p.genColCasts(),
    colHits: (p: any) => p.genColHits(), colAvg: (p: any) => p.genColAvg(),
    colCrit: (p: any) => p.genColCrit(), colSpec: (p: any) => p.genColSpec(),
    colMax: (p: any) => p.genColMax(), colShare: (p: any) => p.genColShare(),
    colBuff: (p: any) => p.genColBuff(), colApplier: (p: any) => p.genColApplier(),
    colTarget: (p: any) => p.genColTarget(), colUptime: (p: any) => p.genColUptime(),
    colTime: (p: any) => p.genColTime(),
    castsLocalTitle: (p: any) => p.genCastsLocalTitle(),
    timelineTitle: (p: any) => p.genTimelineTitle(),
    durationMs: (p: any) => p.genDurationMs(),
    partyRows: (p: any) => p.genPartyRows(),
    skillTables: (p: any) => p.genSkillTables(),
    buffRows: (p: any) => p.genBuffRows(),
    castRows: (p: any) => p.genCastRows(),
    dpsSeries: (p: any) => p.genDpsSeries(),
  },
  CombatReportActions: {
    importLabel: (p: any) => p.genImportLabel(),
    importingLabel: (p: any) => p.genImportingLabel(),
    importHint: (p: any) => p.genImportHint(),
    toastImported: (p: any) => p.genToastImported(),
    toastImportFailedTemplate: (p: any) => p.genToastImportFailedTemplate(),
    importErrorFormat: (p: any) => p.genImportErrorFormat(),
    importErrorValidation: (p: any) => p.genImportErrorValidation(),
    importErrorLimit: (p: any) => p.genImportErrorLimit(),
    importErrorForbidden: (p: any) => p.genImportErrorForbidden(),
    importErrorNotFound: (p: any) => p.genImportErrorNotFound(),
    importErrorTier: (p: any) => p.genImportErrorTier(),
    deleteLabel: (p: any) => p.genDeleteLabel(),
    deleteConfirmTitle: (p: any) => p.genDeleteConfirmTitle(),
    deleteConfirmMessageTemplate: (p: any) => p.genDeleteConfirmMessageTemplate(),
    toastDeleted: (p: any) => p.genToastDeleted(),
    toastDeleteFailedTemplate: (p: any) => p.genToastDeleteFailedTemplate(),
  },
  CombatEncounterDeleteAction: {
    deleteLabel: (p: any) => p.genDeleteLabel(),
    confirmTitle: (p: any) => p.genConfirmTitle(),
    confirmMessageTemplate: (p: any) => p.genConfirmMessageTemplate(),
    toastDeleted: (p: any) => p.genToastDeleted(),
    toastDeleteFailedTemplate: (p: any) => p.genToastDeleteFailedTemplate(),
  },
  CombatReportPayload: {
    ok: (p: any) => p.genOk(), error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(), combatReport: (p: any) => p.genCombatReport(),
  },
  CombatPartyRow: {
    playerName: (p: any) => p.playerName, memberName: (p: any) => p.memberName,
    guestTag: (p: any) => p.guestTag, total: (p: any) => p.total,
    activityPctText: (p: any) => p.activityPctText, dpsText: (p: any) => p.dpsText,
    rdpsText: (p: any) => p.rdpsText, rSharePctText: (p: any) => p.rSharePctText,
  },
  CombatSkillTable: {
    playerName: (p: any) => p.playerName, rows: (p: any) => p.rows,
  },
  CombatSkillRow: {
    skillName: (p: any) => p.skillName, total: (p: any) => p.total,
    casts: (p: any) => p.casts, hits: (p: any) => p.hits,
    avgText: (p: any) => p.avgText, critPctText: (p: any) => p.critPctText,
    specPctText: (p: any) => p.specPctText, maxHit: (p: any) => p.maxHit,
    dpsText: (p: any) => p.dpsText, sharePctText: (p: any) => p.sharePctText,
  },
  CombatBuffRow: {
    buffName: (p: any) => p.buffName, applierName: (p: any) => p.applierName,
    targetName: (p: any) => p.targetName, multiplierText: (p: any) => p.multiplierText,
    uptimePctText: (p: any) => p.uptimePctText, intervals: (p: any) => p.intervals,
  },
  CombatInterval: {
    startMs: (p: any) => p.startMs, endMs: (p: any) => p.endMs,
  },
  CombatCastRow: {
    timeText: (p: any) => p.timeText, playerName: (p: any) => p.playerName,
    skillName: (p: any) => p.skillName,
  },
  CombatDpsPoint: {
    second: (p: any) => p.second, damage: (p: any) => p.damage,
  },
  GroupingListPage: {
    groupings: (p: any) => p.genGroupings(),
    weekShareImageUrl: (p: any) => p.genWeekShareImageUrl(),
    weekShareUrl: (p: any) => p.genWeekShareUrl(),
    weekShareText: (p: any) => p.genWeekShareText(),
    crossCarAdvice: (p: any) => p.genCrossCarAdvice(),
    groupingTemplates: (p: any) => p.genGroupingTemplates(),
    currentVersion: (p: any) => p.genCurrentVersion(),
    blocks: (p: any, args: any) => p.genBlocks(args),
    chromeBlocks: (p: GroupingListPageShell, args: { blocksVersion?: number; weekOffset?: number }) => p.genChromeBlocks(args),
    createAudience: (p: GroupingListPageShell) => p.genCreateAudience(),
    createForm: (p: GroupingListPageShell, args: { blocksVersion?: number }) => p.genCreateForm(args),
    ...LIST_TEXT_RESOLVERS,
  },
  GroupingDetailPage: {
    grouping: (p: any) => p.genGrouping(),
    schedulingAdvice: (p: any) => p.genSchedulingAdvice(),
    recap: (p: any) => p.genRecap(),
    combatReport: (p: any) => p.genCombatReport(),
    rosterAnswers: (p: any) => p.genRosterAnswers(),
    shareUrl: (p: GroupingDetailPageShell) => p.genShareUrl(),
    shareImageUrl: (p: GroupingDetailPageShell) => p.genShareImageUrl(),
    templateSave: (p: any) => p.genTemplateSave(),
    cloneAction: (p: any) => p.genCloneAction(),
    recurrence: (p: any) => p.genRecurrence(),
    autoSignup: (p: any) => p.genAutoSignup(),
    nudgeCopy: (p: any) => p.genNudgeCopy(),
    blocks: (p: any, args: any) => p.genBlocks(args),
    chromeBlocks: (p: GroupingDetailPageShell, args: { blocksVersion?: number }) => p.genChromeBlocks(args),
    manageActions: (p: any) => p.genManageActions(),
    detailOpenHint: (p: GroupingDetailPageShell) => p.genDetailOpenHint(),
    allySharing: (p: any) => p.genAllySharing(),
    merge: (p: any) => p.genMerge(),
    ...DETAIL_TEXT_RESOLVERS,
  },
  SharedGroupingPage: {
    exists: (p: any) => p.genExists(),
    slug: (p: any) => p.genSlug(),
    guildName: (p: any) => p.genGuildName(),
    title: (p: any) => p.genTitle(),
    type: (p: any) => p.genType(),
    dungeonName: (p: any) => p.genDungeonName(),
    startsAt: (p: any) => p.genStartsAt(),
    status: (p: any) => p.genStatus(),
    occupiedCount: (p: any) => p.genOccupiedCount(),
    maxSlots: (p: any) => p.genMaxSlots(),
    seats: (p: any) => p.genSeats(),
    shareImageUrl: (p: SharedGroupingPageShell) => p.genShareImageUrl(),
    sharePeopleTemplate: (p: any) => p.genSharePeopleTemplate(),
    shareTypeLabel: (p: any) => p.genShareTypeLabel(),
    ...SHARED_GROUPING_TEXT_RESOLVERS,
  },
  // Plain-data seat occupancy: fields delegate to the view object the
  // share service composed (index + occupancy, nothing else exists).
  SharedGroupingSeat: { index: (p: any) => p.index, occupied: (p: any) => p.occupied },
  // Plain-data sharing control (P20): fields delegate to the object
  // the detail shell composed for managers of this grouping only.
  AllySharingControl: {
    allyVisible: (p: any) => p.allyVisible,
    visitorSlots: (p: any) => p.visitorSlots,
    title: (p: any) => p.title,
    hint: (p: any) => p.hint,
    allyVisibleLabel: (p: any) => p.allyVisibleLabel,
    visitorSlotsLabel: (p: any) => p.visitorSlotsLabel,
    saveLabel: (p: any) => p.saveLabel,
  },
  // Plain-data merge surface: fields delegate to the object the
  // detail shell composed (present only when this car can take a
  // merge and the viewer may run it; candidates included).
  GroupingMerge: {
    buttonLabel: (p: any) => p.buttonLabel,
    dialogTitle: (p: any) => p.dialogTitle,
    emptyText: (p: any) => p.emptyText,
    confirmTitle: (p: any) => p.confirmTitle,
    confirmMessageTemplate: (p: any) => p.confirmMessageTemplate,
    confirmSubmitLabel: (p: any) => p.confirmSubmitLabel,
    toastMerged: (p: any) => p.toastMerged,
    toastFailedTemplate: (p: any) => p.toastFailedTemplate,
    candidates: (p: any) => p.candidates,
  },
  GroupingMergeCandidate: {
    id: (p: any) => p.id, title: (p: any) => p.title, metaText: (p: any) => p.metaText,
  },
  GroupingTemplate: {
    id: (p: any) => p.genId(),
    name: (p: any) => p.genName(),
    type: (p: any) => p.genType(),
    title: (p: any) => p.genTitle(),
    dungeonName: (p: any) => p.genDungeonName(),
    dungeonId: (p: any) => p.genDungeonId(),
    maxSlots: (p: any) => p.genMaxSlots(),
    startDaysAhead: (p: any) => p.genStartDaysAhead(),
    startHour: (p: any) => p.genStartHour(),
    startMinute: (p: any) => p.genStartMinute(),
    creatorDiscordId: (p: any) => p.genCreatorDiscordId(),
    creatorName: (p: any) => p.genCreatorName(),
    manageActions: (p: any) => p.genManageActions(),
    customFields: (p: any) => p.genCustomFields(),
  },
  // Plain-data action sets: fields delegate to the same-named property
  // of the object the shell composed (present only for viewers who may
  // use them; the mutations re-verify).
  GroupingTemplateManageActions: {
    editLabel: (p: any) => p.editLabel,
    deleteLabel: (p: any) => p.deleteLabel,
    deleteConfirmTitle: (p: any) => p.deleteConfirmTitle,
    deleteConfirmMessageTemplate: (p: any) => p.deleteConfirmMessageTemplate,
  },
  GroupingTemplateSave: {
    buttonLabel: (p: any) => p.buttonLabel,
    dialogTitle: (p: any) => p.dialogTitle,
    nameLabel: (p: any) => p.nameLabel,
    submitLabel: (p: any) => p.submitLabel,
    toastSaved: (p: any) => p.toastSaved,
    toastFailedTemplate: (p: any) => p.toastFailedTemplate,
  },
  // Plain-data clone action set: fields delegate to the object the
  // detail shell composed for this grouping's managers only.
  GroupingCloneAction: {
    buttonLabel: (p: any) => p.buttonLabel,
    dialogTitle: (p: any) => p.dialogTitle,
    toastCloned: (p: any) => p.toastCloned,
    toastFailedTemplate: (p: any) => p.toastFailedTemplate,
    toastSkippedTemplate: (p: any) => p.toastSkippedTemplate,
    defaultStartsAt: (p: any) => p.defaultStartsAt,
  },
  GroupingRecurrenceControl: {
    buttonLabel: (p: any) => p.buttonLabel,
    confirmTitle: (p: any) => p.confirmTitle,
    confirmMessageTemplate: (p: any) => p.confirmMessageTemplate,
    toastStopped: (p: any) => p.toastStopped,
    toastFailedTemplate: (p: any) => p.toastFailedTemplate,
  },
  // Plain-data auto-signup toggle object: fields delegate to the
  // object the detail shell composed for writers of an active
  // weekly series car only.
  GroupingAutoSignupControl: {
    enabled: (p: any) => p.enabled,
    label: (p: any) => p.label,
    hint: (p: any) => p.hint,
    toastEnabled: (p: any) => p.toastEnabled,
    toastDisabled: (p: any) => p.toastDisabled,
    toastFailedTemplate: (p: any) => p.toastFailedTemplate,
  },
  CloneGroupingPayload: {
    ok: (p: any) => p.genOk(),
    grouping: (p: any) => p.genGrouping(),
    skippedNames: (p: any) => p.genSkippedNames(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
  },
  // Plain-data nudge copy set: fields delegate to the object the
  // detail shell composed for this grouping's managers only.
  GroupingNudgeCopy: {
    buttonLabel: (p: any) => p.buttonLabel,
    dialogTitle: (p: any) => p.dialogTitle,
    hintText: (p: any) => p.hintText,
    text: (p: any) => p.text,
    emptyText: (p: any) => p.emptyText,
    copyLabel: (p: any) => p.copyLabel,
    copiedToast: (p: any) => p.copiedToast,
    candidateCount: (p: any) => p.candidateCount,
  },
  GroupingTemplatePayload: {
    ok: (p: any) => p.genOk(),
    template: (p: any) => p.genTemplate(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
  },
  // Plain-data action set: fields delegate to the same-named property
  // of the object the detail shell composed (present only for viewers
  // who may manage the grouping).
  GroupingManageActions: {
    editLabel: (p: any) => p.editLabel,
    completeLabel: (p: any) => p.completeLabel,
    completingLabel: (p: any) => p.completingLabel,
    restoreLabel: (p: any) => p.restoreLabel,
    disbandLabel: (p: any) => p.disbandLabel,
    disbandingLabel: (p: any) => p.disbandingLabel,
    disbandConfirmTitle: (p: any) => p.disbandConfirmTitle,
    disbandConfirmMessageTemplate: (p: any) => p.disbandConfirmMessageTemplate,
    completeConfirmTitle: (p: any) => p.completeConfirmTitle,
    completeConfirmMessageTemplate: (p: any) => p.completeConfirmMessageTemplate,
  },
  // ===== Bloks-lite blocks/actions (dispatch by type; shells carry __typename) =====
  GroupingPayload: {
    ok: (p: any) => p.genOk(),
    grouping: (p: any) => p.genGrouping(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
  },
  SeatPayload: {
    ok: (p: any) => p.genOk(),
    seats: (p: any) => p.genSeats(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
  },
  DeletePayload: {
    ok: (p: any) => p.genOk(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
  },
  },
};
