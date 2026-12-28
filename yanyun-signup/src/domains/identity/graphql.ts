/* Identity GraphQL: Viewer/Discord shells, settings page and updateMyLocale. */
import type { Context } from '../platform/context.ts';
import { loadersOf } from '../platform/loaders.ts';
import {
  clampBlocksVersion, substituteForVersion, weekWindowUtc, startsAtEpoch,
  fmtStartsAt, groupByLocalDay, TYPE_SHORT_KEY, HEALER_SECT,
} from '../platform/index.ts';
import { tlCalculateExcel } from '../gear/index.ts';
import { getUserServers, getGuildNick, maybeRefreshGuildNicks, getUserLocalePref, setUserLocalePref, getUserThemePref, setUserThemePref } from './auth.ts';
import { SUPPORTED_THEMES } from './users.ts';
import { upsertGuildMember } from '../groupings/index.ts';
import { getMemberAvailability, parseAvailabilitySlots } from '../groupings/index.ts';
import { isValidPushToken, savePushToken, deletePushToken } from '../platform/index.ts';
import { evaluateHeirloomPushes } from '../gear/index.ts';
import { translate, negotiateLocale, SUPPORTED_LOCALES, CATALOG } from '../platform/index.ts';
import { logError } from '../platform/index.ts';
import { getGuildAvatarMeta, avatarPath, getGuildIdBySlug } from '../guilds/index.ts';
import { listGuildRosterEntries, normalizeRosterName } from '../guilds/index.ts';
import { getSettingValue, setSettingValue, listSettingsByKey } from '../guilds/index.ts';
import { getUsernameRow, listNicksByGuild, listUsersDirectory } from './index.ts';
import { listGuildMembers, getGuildMember } from './index.ts';
import { getAccountRow } from './users.ts';
import type { AccountRow } from './users.ts';
import { ensureCalendarToken, rotateCalendarToken, calendarFeedUrl } from './calendar.ts';
import {
  listUserAgentTokens, revokeAgentToken, parseScopes,
  type AgentTokenRow,
} from './agent-oauth.ts';
import {
  exportMyData as exportMyDataService,
  requestAccountDeletion as requestAccountDeletionService,
  cancelAccountDeletion as cancelAccountDeletionService,
  deletionExecutesAt,
  isFreshAuth,
} from './account.ts';
import { MySeasonGoalPageShell } from '../guilds/officer-graphql.ts';
import { getBossById, listBossesByDungeon, listSchoolsFull, listSchoolsNameSlug, getSchoolNameBySlug, listSchoolBis, getSchoolBisJsonBySchool, listSchoolRotations, listSlotAffixByBuild, listAffixMax, listAffixMaxValues } from '../dex/index.ts';
import { getDungeonByName, getDungeonNameSizeById, listDungeonsDex, getLatestDungeonVersion } from '../dex/index.ts';
import {
  getTenantRow, getTenantSlug, listTenantSlugs, listTenantsDirectory, insertTenant,
} from '../guilds/index.ts';
import { getEventRow, getEventTenant, getEventTenantCreator, listEventsByTenantType, insertEvent, updateEventFields, setEventStatus, deleteEventCascade } from '../groupings/index.ts';
import {
  listSignupSeats, listSignupSeatsBasic, listSignupNamesStamps, getSignupCapacityStats,
  insertSignups, deleteSignupById, deleteSignupByEventUid, deleteSignupsByEvent,
  updateSignupWeaponRoleByUid,
} from '../groupings/index.ts';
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
  ShellBase, defineTextGens, loadMyLocalePref, loadMyThemePref, errText, assertTenant,
  getTenantSetting, setTenantSetting, isDevRequest, getServersForUser,
  serverCanManage, getGuildAccess, publishGroupingEvent, requireWrite,
  sha256hexLocal, rateLimitGql as rateLimit, getClientIp, s, roleOf, newUid,
  TAB_TO_TYPE, TYPE_TO_ENUM, GUILD_TABS, getGameVersion, getCurrentVersionCode,
  PayloadBase, GroupingPayloadShell, SeatPayloadShell, DeletePayloadShell,
  CreateGuildPayloadShell, UpdateLocalePayloadShell, UpdateThemePayloadShell, uFail, thFail, gFail, sFail, dFail, cFail,
} from '../platform/graphql-base.ts';
import { guildResult, guildAdminResult, homeRecruitResult, fillMarketResult, guildAlliesResult } from '../guilds/index.ts';
import { platformAdminResult } from '../platform/index.ts';
import { touchGuildRoster } from '../groupings/index.ts';

export async function identityNamesFor(db: any, discordId: any, dgid: any) {
  const names = new Set();
  const u = await getUsernameRow(db, String(discordId)).catch(() => null);
  if (u && String(u.username || '').trim()) names.add(String(u.username).trim());
  if (dgid) {
    const nick = await getGuildNick(db, String(discordId), dgid).catch(() => null);
    if (nick && String(nick).trim()) names.add(String(nick).trim());
  }
  return names;
}

export async function selfStampFor(db: any, user: any, slug: any, nickname: any) {
  if (!user || !user.discordId || !nickname) return null;
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  if (guildId == null) return null;
  const dgid = await getTenantSetting(db, guildId, 'discord_guild_id');
  const names = await identityNamesFor(db, user.discordId, dgid);
  if (user.name && String(user.name).trim()) names.add(String(user.name).trim());
  return names.has(nickname) ? String(user.discordId) : null;
}

/* ---------- Signup identity (ruling) ----------
 * The server decides a self-signup's seat name: the member's Discord nick
 * in the guild's bound server (user_guild_nicks snapshot), falling back to
 * the global name (users.username, then the session name). Client-sent
 * nicknames are ignored (overwritten, not an error), and the seat is
 * unconditionally stamped with the user's own discord_id — the old
 * conditional stamping (nick must equal an identity name) is abolished;
 * it survives only in pre-arranged seats and full-table edits. */
export async function canonicalSignupName(db: any, user: any, slug: any) {
  if (!user || !user.discordId) return '';
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  const dgid = guildId == null ? '' : await getTenantSetting(db, guildId, 'discord_guild_id');
  if (dgid) {
    const nick = await getGuildNick(db, String(user.discordId), dgid).catch(() => null);
    if (nick && String(nick).trim()) return String(nick).trim();
  }
  const u = await getUsernameRow(db, String(user.discordId)).catch(() => null);
  if (u && String(u.username || '').trim()) return String(u.username).trim();
  return String(user.name || '').trim();
}

/* ---------- Name lock for every identified person (ruling
 * 2026-11-01, generalizing the leader-seat lock) ----------
 * A person with a platform identity is displayed in a guild's
 * context under exactly one name, decided by the identity chain —
 * bound-server nickname snapshot, then this guild's roster nickname,
 * then the roster global name, then the global username. No tool
 * surface may write a different name for them. canonicalSignupName
 * above remains the self-signup caliber (same chain head, ending at
 * the session name); this resolver is the by-Discord-id form used
 * when the person is not the caller (seat-table edits, pre-seating). */
export async function identityNameForDiscordId(db: any, discordId: string, slug: string) {
  const did = String(discordId || '').trim();
  if (!did) return '';
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  const dgid = guildId == null ? '' : await getTenantSetting(db, guildId, 'discord_guild_id');
  if (dgid) {
    const nick = await getGuildNick(db, did, dgid).catch(() => null);
    if (nick && String(nick).trim()) return String(nick).trim();
  }
  if (guildId != null) {
    const m = await getGuildMember(db, guildId, did).catch(() => null);
    if (m && String(m.nick || '').trim()) return String(m.nick).trim();
    if (m && String(m.global_name || '').trim()) return String(m.global_name).trim();
  }
  const u = await getUsernameRow(db, did).catch(() => null);
  if (u && String(u.username || '').trim()) return String(u.username).trim();
  return '';
}

/* Resolve a written seat name to the ONE platform person it can
 * only mean — the reminder's send-time chain applied at write time:
 * a unique match in this guild's roster (roster nickname or global
 * name) first, then a unique match among the bound server's known
 * members (nickname snapshot or global username). A stage with no
 * unique hit falls through to the next; ambiguous or unknown names
 * resolve to null and stay plain placeholder text (the no-identity
 * case — its handling is a separate ruling, untouched here). */
export async function resolveUniqueNameOwner(db: any, slug: string, nickname: string) {
  const nm = String(nickname || '').trim();
  if (!nm) return null;
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  if (guildId == null) return null;
  const roster = await listGuildMembers(db, guildId).catch(() => []);
  const rosterHits = new Set<string>();
  for (const r of roster || []) {
    if (String(r.nick || '').trim() === nm || String(r.global_name || '').trim() === nm) {
      rosterHits.add(String(r.discord_id));
    }
  }
  if (rosterHits.size === 1) return [...rosterHits][0];
  const dgid = await getTenantSetting(db, guildId, 'discord_guild_id');
  if (!dgid) return null;
  const pool = new Map<string, { globalName: string; nick: string }>();
  const nicks = await listNicksByGuild(db, dgid).catch(() => []);
  for (const r of nicks || []) {
    pool.set(String(r.discord_id), { globalName: '', nick: String(r.nick || '') });
  }
  const users = await listUsersDirectory(db).catch(() => []);
  for (const u of users || []) {
    let member = pool.has(String(u.discord_id));
    if (!member) {
      try {
        const gs = JSON.parse(u.guilds_json || '[]');
        member = Array.isArray(gs) && gs.some((g) => String(g.id) === String(dgid));
      } catch { /* unparseable -> not a member */ }
    }
    if (!member) continue;
    const cur = pool.get(String(u.discord_id)) || { globalName: '', nick: '' };
    cur.globalName = String(u.username || '');
    pool.set(String(u.discord_id), cur);
  }
  const hits: string[] = [];
  for (const [id, u] of pool) {
    if ((u.globalName && u.globalName === nm) || (u.nick && u.nick === nm)) hits.push(id);
  }
  return hits.length === 1 ? hits[0] : null;
}

/* ---------- Roster-only seat names (ruling 2026-11-02, closing the
 * placeholder opening the 2026-11-01 name lock deliberately left) ----------
 * Every seat name that gets written must resolve to a person on one
 * of the guild's rosters; a hand-typed name that resolves to nobody
 * may not be stored at all (the seat-writing mutations reject the
 * whole save and list the unresolved names). Resolution order:
 *  1. the platform identity chain — resolveUniqueNameOwner (unique
 *     guild-roster match, then unique bound-server match), named by
 *     identityNameForDiscordId;
 *  2. this guild's game-name roster (guild_roster_entries — the
 *     screenshot-imported names, which are a roster in their own
 *     right; a person not on the platform must be on a roster before
 *     they can be seated), matched by the roster module's own
 *     normalized equality; the (tenant, name_norm) unique index
 *     makes a hit unambiguous. The stored name is the entry's
 *     recorded display name.
 * Returns { discordId, name } — discordId is the resolved platform
 * person when one exists (a game-roster entry may also carry a
 * linked member), else null — or null when the name resolves to
 * nobody anywhere. Resolution still never stamps anyone; callers
 * keep the existing stamping rules. */
export async function resolveSeatName(db: any, slug: string, nickname: string) {
  const nm = String(nickname || '').trim();
  if (!nm) return null;
  const owner = await resolveUniqueNameOwner(db, slug, nm).catch(() => null);
  if (owner) {
    const name = (await identityNameForDiscordId(db, owner, slug).catch(() => '')).slice(0, 30);
    if (name) return { discordId: owner as string, name };
  }
  const guildId = await getGuildIdBySlug(db, slug).catch(() => null);
  if (guildId == null) return null;
  const norm = normalizeRosterName(nm);
  if (!norm) return null;
  const entries = await listGuildRosterEntries(db, guildId).catch(() => []);
  const hits = (entries || []).filter((e) => e && e.name_norm === norm);
  if (hits.length !== 1) return null;
  const name = String(hits[0].display_name || '').trim().slice(0, 30);
  if (!name) return null;
  return { discordId: hits[0].matched_discord_id ? String(hits[0].matched_discord_id) : null, name };
}

/* ---------- Guild roster recording (on entering a guild) ----------
 * After a read confirms canView, record the current user in the guild
 * roster (guild_members), using only data login already fetched (global
 * name + that server's nick snapshot) — no new fetching. Fully tolerant
 * and via waitUntil; recording failure never affects the page read.
 * Anonymous / non-viewable visits are not recorded. */

export class DiscordUserShell extends ShellBase {
  genDiscordId(){ return String(this.data.discordId); }
  genName(){ return this.data.name; }
  genAvatar(){ return this.data.avatar || null; }
}

export class DiscordServerShell extends ShellBase {
  genId(){ return String(this.data.id); }
  genName(){ return this.data.name || this.data.id; }
  genIcon(){ return this.data.icon || null; }
}

export class ViewerShell extends ShellBase {
  genUser(){
    return this.ctx.user
      ? new DiscordUserShell(this.ctx, this.ctx.user)
      : null;
  }
  async genGuilds(){
    if (!this.ctx.user) return [];
    return this.memo('guilds', async () => {
      const results = await listTenantSlugs(this.db);
      // Per-guild access verdicts are independent: overlap them in
      // one wave instead of a serial await per tenant. Order and
      // filtering are unchanged.
      const verdicts = await Promise.all(
        (results || []).map((t) => getGuildAccess(this.db, this.ctx.user, t.slug, this.ctx.request, undefined, loadersOf(this.ctx))),
      );
      const out = [];
      for (const a of verdicts) {
        // Usable guilds = bound Discord server and I am a member (filtered server-side)
        if (a.bound && a.isMember) out.push(guildResult(this.ctx, a));
      }
      return out;
    });
  }
  async genGuild({ slug }: any){
    const a = await getGuildAccess(this.db, this.ctx.user, slug, this.ctx.request, undefined, loadersOf(this.ctx));
    touchGuildRoster(this.ctx, a); // entering a guild records the roster (non-viewable/anonymous filtered inside the helper)
    // Guilds the viewer may not view (missing, or bound + non-member)
    // return null: the absence is the verdict; no content is composed.
    return guildResult(this.ctx, a);
  }
  async genGuildAdmin({ slug }: any){
    // Admin surface: the GuildAdmin / GuildAdminLocked type is the verdict.
    return guildAdminResult(this.ctx, slug);
  }
  async genPlatformAdmin(){
    // Platform admin surface: the platform domain composes the
    // PlatformAdmin / PlatformAdminLocked verdict by evaluating the
    // gating-layer admin gate with this viewer as subject (the VC
    // itself carries identity only, no verdict is stamped here).
    return platformAdminResult(this.ctx);
  }
  async genFillMarket({ slug }: any){
    // Fill-in market page (P19): the guilds domain composes the
    // member page / locked verdict per viewer.
    return fillMarketResult(this.ctx, slug);
  }
  async genGuildAllies({ slug }: any){
    // Allied guilds page (P20): allies, admin section and the
    // read-time ally-shared squads, composed per viewer.
    return guildAlliesResult(this.ctx, slug);
  }
  genHomeRecruit(){
    // Recruit section of the platform home (F16/F24/F17): the
    // guilds domain composes it per viewer — public directory,
    // application sections for logged-in non-members only,
    // newcomer entries for members only.
    return homeRecruitResult(this.ctx);
  }
  async genDiscordServers(){
    if (!this.ctx.user) return [];
    return this.memo('discordServers', async () => {
      const servers = await getServersForUser(this.db, this.ctx.user, loadersOf(this.ctx));
      // Server-side filter: only servers I can manage (permission bits are never sent for frontend judging)
      return servers.filter(serverCanManage).map((sv: any) => new DiscordServerShell(this.ctx, sv));
    });
  }
  // Account locale preference (null = automatic) and this request's effective
  // locale (ctx.locale already resolved: preference > browser language > zh-CN)
  genMyLocalePref(){ return loadMyLocalePref(this.ctx); }
  genMyEffectiveLocale(){ return this.locale; }
  // Account theme preference, effective value ('classic' | 'glass'):
  // the app shells on both clients read this at bootstrap to pick the
  // chrome variant; 'classic' is the default for everyone without a
  // stored choice.
  genMyThemePref(){ return loadMyThemePref(this.ctx); }
}

export const VIEWER_TEXT_RESOLVERS = defineTextGens(ViewerShell, [
  ['siteTitle', 'site_title'],
  ['siteSubtitle', 'site_subtitle'],
  ['siteHeroAlt', 'site_heroAlt'],
  ['siteSealText', 'site_seal'],
  ['loginCardTitle', 'login_cardTitle'],
  ['loginCardBody1', 'login_cardBody1'],
  ['loginCardBody2', 'login_cardBody2'],
  ['loginButtonLabel', 'login_button'],
  ['loginPrivacyText', 'login_privacy'],
  ['loginSessionExpiredTitle', 'login_sessionExpiredTitle'],
  ['loginSessionExpiredBody', 'login_sessionExpiredBody'],
  ['loginSessionExpiredStayLabel', 'login_sessionExpiredStayLabel'],
  ['landingFeaturesTitle', 'landing_featuresTitle'],
  ['landingGroupingTitle', 'landing_groupingTitle'],
  ['landingGroupingBody', 'landing_groupingBody'],
  ['landingReminderTitle', 'landing_reminderTitle'],
  ['landingReminderBody', 'landing_reminderBody'],
  ['landingDexTitle', 'landing_dexTitle'],
  ['landingDexBody', 'landing_dexBody'],
  ['landingGearTitle', 'landing_gearTitle'],
  ['landingGearBody', 'landing_gearBody'],
  ['userBarLogoutLabel', 'userBar_logout'],
  ['userBarLoggingOutLabel', 'userBar_loggingOut'],
  ['userBarSettingsLabel', 'userBar_settings'],
  ['pickerMyGuildsLabel', 'picker_myGuilds'],
  ['pickerMyGuildsEnLabel', 'picker_myGuildsEn'],
  ['pickerEmptyTitle', 'picker_emptyTitle'],
  ['pickerEmptyBody', 'picker_emptyBody'],
  ['pickerCreateGuildLabel', 'picker_createGuild'],
  ['pickerCreateGuildMoreLabel', 'picker_createGuildMore'],
  ['pickerJoinOtherGuildLabel', 'picker_joinOtherGuild'],
  ['createBackLinkLabel', 'create_backLink'],
  ['createTitle', 'create_title'],
  ['createSubtitle', 'create_subtitle'],
  ['createNameLabel', 'create_nameLabel'],
  ['createNamePlaceholder', 'create_namePlaceholder'],
  ['createSlugLabel', 'create_slugLabel'],
  ['createSlugPlaceholder', 'create_slugPlaceholder'],
  ['createSlugCheckingText', 'create_slugChecking'],
  ['createSlugTakenText', 'create_slugTaken'],
  ['createSlugNote', 'create_slugNote'],
  ['createServerLabel', 'create_serverLabel'],
  ['createNoServers1', 'create_noServers1'],
  ['createNoServers2', 'create_noServers2'],
  ['createSubmitLabel', 'create_submit'],
  ['createSubmittingLabel', 'create_submitting'],
  ['createToastNameShort', 'create_toastNameShort'],
  ['createToastSlugRequired', 'create_toastSlugRequired'],
  ['createToastSlugBad', 'create_toastSlugBad'],
  ['createToastServerRequired', 'create_toastServerRequired'],
  ['createToastCreated', 'create_toastCreated'],
  ['createToastFailed', 'create_toastFailed'],
  ['slugAvailableMessage', 'create_slugAvailable', (args: any) => ({ slug: args.slug })],
  ['commonCancelLabel', 'common_cancel'],
  ['commonConfirmLabel', 'common_confirm'],
  ['commonUnknownErrorText', 'common_unknownError'],
  ['commonRenderErrorTemplate', 'common_renderError'],
  ['commonRenderErrorHint', 'common_renderErrorHint'],
  ['commonUpdateRequiredActionLabel', 'common_updateRequiredAction'],
  ['commonUpdateRequiredUnavailableHint', 'common_updateRequiredUnavailable'],
  ['commonBackToHubLabel', 'common_backToHub'],
  ['commonLoadingGuildText', 'common_loadingGuild'],
  // Site footer: unofficial disclaimer + terms/privacy entry labels
  ['footerDisclaimerText', 'legal_disclaimer'],
  ['footerTermsLabel', 'legal_termsLink'],
  ['footerPrivacyLabel', 'legal_privacyLink'],
]);

/* ---------- Hub page (navigation) ---------- */

/* Account self-service state (users row), request-memoized like the
 * locale preference: fresh_auth_at drives the re-verification step,
 * deletion_requested_at the pending-deletion panel. */
export function loadMyAccountRow(ctx: Context): Promise<AccountRow | null> {
  const store = ctx._memo || (ctx._memo = new Map());
  if (!store.has('myAccountRow')) {
    store.set('myAccountRow', (async () => {
      if (!ctx.user) return null;
      return getAccountRow(ctx.env.DB, ctx.user.userId).catch(() => null);
    })());
  }
  return store.get('myAccountRow') as Promise<AccountRow | null>;
}

/* One guild's availability as composed for the settings surface: the
 * guild's name plus the viewer's stored UTC slots there. Read
 * composition only — the editor writes through the existing
 * setMyAvailability mutation (groupings domain), same entity. */
export class SettingsAvailabilityGuildShell extends ShellBase {
  genSlug(){ return this.data.slug; }
  genGuildName(){ return this.data.guildName; }
  genSlots(){ return this.data.slots || []; }
}

export class SettingsPageShell extends ShellBase {
  genLocalePref(){ return loadMyLocalePref(this.ctx); }
  genThemePref(){ return loadMyThemePref(this.ctx); }
  genEffectiveLocale(){ return this.locale; }
  /* My availability, relocated here from the guild schedule tab
   * (marcus, 2026-10-27: availability is personal data, edited in
   * personal settings): one entry per guild the viewer is a member
   * of — the same membership verdict as everywhere else
   * (getGuildAccess) — each carrying the viewer's stored slots for
   * that guild. Anonymous viewers get an empty list. */
  genAvailabilityGuilds(){
    return this.memo('availabilityGuilds', async () => {
      const user = this.ctx.user;
      if (!user) return [];
      const tenants = await listTenantsDirectory(this.db);
      const out: SettingsAvailabilityGuildShell[] = [];
      for (const t of tenants) {
        const a = await getGuildAccess(this.db, user, t.slug, this.ctx.request, undefined, loadersOf(this.ctx));
        if (!a.exists || !a.isMember) continue;
        const row = await getMemberAvailability(this.db, t.id, user.userId).catch(() => null);
        out.push(new SettingsAvailabilityGuildShell(this.ctx, {
          slug: t.slug, guildName: t.guild_name || '',
          slots: row ? parseAvailabilitySlots(row.slots_json) : [],
        }));
      }
      return out;
    });
  }
  genAvailabilityWeekdayNames(){
    return [0, 1, 2, 3, 4, 5, 6].map((i) => this.t('groupingList_weekday' + i));
  }
  async genFreshAuthAt(){
    const row = await loadMyAccountRow(this.ctx);
    return row && row.fresh_auth_at != null ? Number(row.fresh_auth_at) : null;
  }
  /* My season goals (F19): the member's own goal page, composed by
   * the guilds officer module; this shell only anchors it to the
   * settings surface. Anonymous viewers get the empty page shell. */
  genSeasonGoals(){ return new MySeasonGoalPageShell(this.ctx, {}); }
  /* Calendar subscription (free feature): the member's personal
   * iCal feed settings. The token is lazy-minted on this first
   * read (same lazy-mint shape as the detail page's share short
   * link); anonymous viewers get null — the section exists only
   * for the signed-in member it belongs to. */
  genCalendarFeed(){
    return this.memo('calendarFeed', async () => {
      const user = this.ctx.user;
      if (!user) return null;
      const token = await ensureCalendarToken(this.db, user.userId);
      return new CalendarFeedSettingsShell(this.ctx, { url: calendarFeedUrl(token) });
    });
  }
  /* Agent grants (agent-native): the member's own OAuth grants
   * for agent clients, metadata only — a grant's token values are
   * never composed into any payload. Anonymous viewers get null. */
  genAgentGrants(){
    return this.memo('agentGrants', async () => {
      const user = this.ctx.user;
      if (!user) return null;
      const rows = await listUserAgentTokens(this.db, user.userId);
      return new AgentGrantsSettingsShell(this.ctx, { rows });
    });
  }
  async genAccountPendingDeletion(){
    const row = await loadMyAccountRow(this.ctx);
    const executesAt = deletionExecutesAt(row);
    if (!row || executesAt == null) return null;
    return new AccountPendingDeletionShell(this.ctx, {
      requestedAt: Number(row.deletion_requested_at),
      executesAt,
    });
  }
}
export const SETTINGS_TEXT_RESOLVERS = defineTextGens(SettingsPageShell, [
  ['settingsTitle', 'settings_title'],
  ['settingsDiscordLabel', 'settings_discordLabel'],
  ['settingsLanguageLabel', 'settings_languageLabel'],
  ['settingsThemeLabel', 'settings_themeLabel'],
  ['settingsThemeHint', 'settings_themeHint'],
  ['settingsThemeClassicLabel', 'settings_themeClassicLabel'],
  ['settingsThemeGlassLabel', 'settings_themeGlassLabel'],
  ['settingsLanguageHint', 'settings_languageHint'],
  ['settingsAutoLabel', 'settings_autoLabel'],
  ['settingsLangZhCnLabel', 'settings_langZhCn'],
  ['settingsLangZhTwLabel', 'settings_langZhTw'],
  ['settingsLangEnLabel', 'settings_langEn'],
  ['settingsLangEsLabel', 'settings_langEs'],
  ['settingsLangFrLabel', 'settings_langFr'],
  ['settingsSavedText', 'settings_savedText'],
  ['accountSectionTitle', 'account_sectionTitle'],
  ['accountExportLabel', 'account_exportLabel'],
  ['accountExportHint', 'account_exportHint'],
  ['accountDeleteLabel', 'account_deleteLabel'],
  ['accountDeleteHint', 'account_deleteHint'],
  ['accountReauthLabel', 'account_reauthLabel'],
  ['accountReauthHint', 'account_reauthHint'],
  ['accountConfirmTitle', 'account_confirmTitle'],
  ['accountConfirmIntro', 'account_confirmIntro'],
  ['accountConsequenceCars', 'account_consequenceCars'],
  ['accountConsequenceData', 'account_consequenceData'],
  ['accountConsequenceGuilds', 'account_consequenceGuilds'],
  ['accountConsequenceResidual', 'account_consequenceResidual'],
  ['accountConsequenceReregister', 'account_consequenceReregister'],
  ['accountExportFirstHint', 'account_exportFirstHint'],
  ['accountUsernameLabel', 'account_usernameLabel'],
  ['accountSubmitLabel', 'account_submitLabel'],
  ['accountBackLabel', 'account_backLabel'],
  ['accountCancelDeletionLabel', 'account_cancelDeletionLabel'],
  ['accountDeletionRequestedText', 'account_deletionRequestedText'],
  ['accountDeletionCancelledText', 'account_deletionCancelledText'],
  ['feedbackEntryLabel', 'feedback_entryLabel'],
  ['feedbackTitle', 'feedback_title'],
  ['feedbackCategoryLabel', 'feedback_categoryLabel'],
  ['feedbackCategoryProblemLabel', 'feedback_catProblem'],
  ['feedbackCategorySuggestionLabel', 'feedback_catSuggestion'],
  ['feedbackCategoryOtherLabel', 'feedback_catOther'],
  ['feedbackPlaceholder', 'feedback_placeholder'],
  ['feedbackSubmitLabel', 'feedback_submit'],
  ['feedbackSubmittingLabel', 'feedback_submitting'],
  ['feedbackSuccessText', 'feedback_success'],
  ['availabilityTitle', 'schedule_myTitle'],
  ['availabilityHint', 'schedule_myHint'],
  ['availabilityAddSlotLabel', 'schedule_addSlotLabel'],
  ['availabilityRemoveLabel', 'schedule_removeLabel'],
  ['availabilitySaveLabel', 'schedule_saveLabel'],
  ['availabilitySavedText', 'schedule_savedText'],
  ['availabilitySaveFailedTemplate', 'schedule_saveFailedTemplate'],
  ['availabilityEmptyText', 'schedule_emptyMineText'],
  ['availabilityNoGuildsText', 'schedule_noGuildsText'],
]);

/* Pending-deletion panel: the type's presence IS the state (no flag);
 * the body copy is composed server-side with the execution date in the
 * viewer's locale/timezone. */
export class AccountPendingDeletionShell extends ShellBase {
  genExecutesAt(){ return new Date(this.data.executesAt * 1000).toISOString(); }
  genDaysLeft(){
    const left = this.data.executesAt - Math.floor(Date.now() / 1000);
    return Math.max(0, Math.ceil(left / 86400));
  }
  genAccountPendingBody(){
    let date = this.genExecutesAt().slice(0, 10);
    try {
      date = new Intl.DateTimeFormat(this.locale, {
        year: 'numeric', month: 'long', day: 'numeric',
        timeZone: this.ctx.tz || 'Asia/Shanghai',
      }).format(new Date(this.data.executesAt * 1000));
    } catch { /* keep the ISO date */ }
    return this.t('account_pendingBody', { date });
  }
}
export const PENDING_DELETION_TEXT_RESOLVERS = defineTextGens(AccountPendingDeletionShell, [
  ['accountPendingTitle', 'account_pendingTitle'],
]);

/* ---------- Calendar subscription (free feature) ---------- */
export class CalendarFeedSettingsShell extends ShellBase {
  genCalendarUrl(){ return this.data.url; }
}
export const CALENDAR_FEED_TEXT_RESOLVERS = defineTextGens(CalendarFeedSettingsShell, [
  ['calendarSectionTitle', 'settings_calendarSectionTitle'],
  ['calendarHintText', 'settings_calendarHint'],
  ['calendarCopyLabel', 'settings_calendarCopyLabel'],
  ['calendarCopiedText', 'settings_calendarCopiedText'],
  ['calendarResetLabel', 'settings_calendarResetLabel'],
  ['calendarResetDoneText', 'settings_calendarResetDoneText'],
]);
export class ResetCalendarFeedPayloadShell extends PayloadBase {
  genCalendarFeed(){ return this.data.feed ?? null; }
}

/* ---------- Agent grants (agent-native) ---------- */
export class AgentGrantShell extends ShellBase {
  fmtDate(sec: number){
    try {
      return new Intl.DateTimeFormat(this.locale, {
        year: 'numeric', month: 'long', day: 'numeric',
        timeZone: this.ctx.tz || 'Asia/Shanghai',
      }).format(new Date(sec * 1000));
    } catch { return new Date(sec * 1000).toISOString().slice(0, 10); }
  }
  row(): AgentTokenRow { return this.data.row; }
  genId(){ return String(this.row().id); }
  genClientName(){ return this.row().client_name || ''; }
  genName(){ return this.row().name || ''; }
  genScopesLabel(){
    const scopes = parseScopes(this.row().scopes);
    const hasSignup = scopes.has('signup');
    const hasCreate = scopes.has('create');
    if (hasSignup && hasCreate) return this.t('agent_scopesSignupCreateLabel');
    if (hasCreate) return this.t('agent_scopesCreateLabel');
    if (hasSignup) return this.t('agent_scopesSignupLabel');
    return this.t('agent_scopesReadLabel');
  }
  genSourceLabel(){
    return this.row().source === 'oauth' ? this.t('agent_sourceOauthLabel') : this.row().source;
  }
  genTokenPrefix(){ return this.row().access_prefix || ''; }
  genCreatedText(){ return this.t('agent_createdTemplate', { date: this.fmtDate(this.row().created_at) }); }
  genLastUsedText(){
    const lastUsed = this.row().last_used_at;
    return lastUsed != null
      ? this.t('agent_lastUsedTemplate', { date: this.fmtDate(lastUsed) })
      : this.t('agent_neverUsedText');
  }
}
export const AGENT_GRANT_TEXT_RESOLVERS = defineTextGens(AgentGrantShell, [
  ['revokeLabel', 'agent_revokeLabel'],
]);

export class AgentGrantsSettingsShell extends ShellBase {
  genGrants(){
    const rows: AgentTokenRow[] = this.data.rows || [];
    return rows.map((row) => new AgentGrantShell(this.ctx, { row }));
  }
}
export const AGENT_GRANTS_TEXT_RESOLVERS = defineTextGens(AgentGrantsSettingsShell, [
  ['agentSectionTitle', 'agent_sectionTitle'],
  ['agentHintText', 'agent_hint'],
  ['agentEmptyText', 'agent_emptyText'],
  ['agentRevokeDoneText', 'agent_revokeDoneText'],
]);
export class RevokeAgentGrantPayloadShell extends PayloadBase {
  genAgentGrants(){ return this.data.grants ?? null; }
}

/* ---------- Account self-service payloads ---------- */
export class ExportMyDataPayloadShell extends PayloadBase {
  genJson(){ return this.data.json ?? null; }
  genFilename(){ return this.data.ok ? 'yanyun-data-export.json' : null; }
}
export class AccountDeletionPayloadShell extends PayloadBase {
  genExecutesAt(){
    return this.data.executesAt != null
      ? new Date(this.data.executesAt * 1000).toISOString()
      : null;
  }
}

/* ---------- Mutation payload shell ----------
 * ok/grouping/seats/guild are data; error text is generated by genError
 * from errorCode + request locale (codes stable, text may vary); no code
 * means error is null. */


export const identityResolvers = {
  Query: {
    viewer: async (_: any, __: any, ctx: Context) => {
      // Lazy refresh: a viewer check also refetches missing / >24h server
      // nick snapshots with the refresh token, in-request; failure is silent
      // and the old snapshot is used.
      if (ctx.user) { try { await maybeRefreshGuildNicks(ctx.env, ctx.user); } catch { /* ignore */ } }
      return new ViewerShell(ctx, {});
    },

    settingsPage: (_: any, __: any, ctx: Context) => new SettingsPageShell(ctx, {}),
  },
  Mutation: {
    /* Calendar subscription reset: rotate the member's token in
     * place (the old feed URL dies at once) and hand back the
     * refreshed settings object carrying the new URL. */
    resetCalendarFeedToken: async (_: any, __: any, ctx: Context) => {
      if (!ctx.user) return new ResetCalendarFeedPayloadShell(ctx, { ok: false, errorCode: 'loginRequired' });
      const token = await rotateCalendarToken(ctx.env.DB, ctx.user.userId);
      return new ResetCalendarFeedPayloadShell(ctx, {
        ok: true, errorCode: null,
        feed: new CalendarFeedSettingsShell(ctx, { url: calendarFeedUrl(token) }),
      });
    },

    /* Agent grant revocation: killing a grant kills its access
     * and refresh tokens together. Revocation is an unbind, so it
     * demands fresh auth — the same tier as account deletion
     * (ruling of 2026-11-10); the service refuses grants that are
     * not the caller's own or already revoked. */
    revokeAgentGrant: async (_: any, { id }: any, ctx: Context) => {
      if (!ctx.user) return new RevokeAgentGrantPayloadShell(ctx, { ok: false, errorCode: 'loginRequired' });
      const accountRow = await loadMyAccountRow(ctx);
      if (!isFreshAuth(accountRow)) {
        return new RevokeAgentGrantPayloadShell(ctx, { ok: false, errorCode: 'accountReauthRequired' });
      }
      const grantId = Number(id);
      const revoked = Number.isFinite(grantId)
        ? await revokeAgentToken(ctx.env.DB, ctx.user.userId, grantId)
        : false;
      if (!revoked) return new RevokeAgentGrantPayloadShell(ctx, { ok: false, errorCode: 'notFound' });
      const rows = await listUserAgentTokens(ctx.env.DB, ctx.user.userId);
      return new RevokeAgentGrantPayloadShell(ctx, {
        ok: true, errorCode: null,
        grants: new AgentGrantsSettingsShell(ctx, { rows }),
      });
    },

    updateMyLocale: async (_: any, { locale }: any, ctx: Context) => {
      const browser = ctx.browserLocale || ctx.locale || 'zh-CN';
      if (!ctx.user) return uFail(ctx, 'loginRequired', browser);
      if (locale !== null && locale !== undefined && !SUPPORTED_LOCALES.includes(locale)) {
        return uFail(ctx, 'localeUnsupported', ctx.locale || browser);
      }
      const pref = locale || null;
      await setUserLocalePref(ctx.env, ctx.user.userId, pref);
      return new UpdateLocalePayloadShell(ctx, {
        ok: true, errorCode: null, localePref: pref, effectiveLocale: pref || browser,
      });
    },

    /* UI theme (chrome variant): 'classic' | 'glass', stored on the
     * account so the choice follows the member across web and mobile.
     * No "automatic" state — an unset preference already resolves to
     * 'classic' on read, so the mutation only accepts the two values. */
    updateMyTheme: async (_: any, { theme }: any, ctx: Context) => {
      if (!ctx.user) return thFail(ctx, 'loginRequired', 'classic');
      if (!SUPPORTED_THEMES.includes(theme)) {
        const current = await getUserThemePref(ctx.env, ctx.user.userId);
        return thFail(ctx, 'themeUnsupported', current);
      }
      await setUserThemePref(ctx.env, ctx.user.userId, theme);
      return new UpdateThemePayloadShell(ctx, {
        ok: true, errorCode: null, themePref: theme,
      });
    },

    /* Account self-service: export + deletion. All gates (fresh auth,
     * rate limit, typed-name confirmation, cooling-off) live in the
     * identity account service; these resolvers only adapt payloads. */
    exportMyData: async (_: any, __: any, ctx: Context) => {
      if (!ctx.user) return new ExportMyDataPayloadShell(ctx, { ok: false, errorCode: 'loginRequired' });
      const r = await exportMyDataService(ctx.env.DB, ctx.user.userId, ctx.locale);
      return new ExportMyDataPayloadShell(ctx, r.ok
        ? { ok: true, errorCode: null, json: r.json }
        : { ok: false, errorCode: r.errorCode });
    },

    requestAccountDeletion: async (_: any, { typedUsername }: any, ctx: Context) => {
      if (!ctx.user) return new AccountDeletionPayloadShell(ctx, { ok: false, errorCode: 'loginRequired' });
      const r = await requestAccountDeletionService(ctx.env.DB, ctx.user.userId, typedUsername);
      return new AccountDeletionPayloadShell(ctx, r.ok
        ? { ok: true, errorCode: null, executesAt: r.executesAt }
        : { ok: false, errorCode: r.errorCode });
    },

    cancelAccountDeletion: async (_: any, __: any, ctx: Context) => {
      if (!ctx.user) return new AccountDeletionPayloadShell(ctx, { ok: false, errorCode: 'loginRequired' });
      const r = await cancelAccountDeletionService(ctx.env.DB, ctx.user.userId);
      return new AccountDeletionPayloadShell(ctx, r.ok
        ? { ok: true, errorCode: null }
        : { ok: false, errorCode: r.errorCode });
    },

    // App push-token register/unregister (Expo departure channel): identity
    // comes only from the session ctx.user; malformed tokens are rejected.
  },
  types: {
  SettingsPage: {
    localePref: (p: any) => p.genLocalePref(),
    effectiveLocale: (p: any) => p.genEffectiveLocale(),
    themePref: (p: any) => p.genThemePref(),
    freshAuthAt: (p: any) => p.genFreshAuthAt(),
    accountPendingDeletion: (p: any) => p.genAccountPendingDeletion(),
    seasonGoals: (p: SettingsPageShell) => p.genSeasonGoals(),
    availabilityGuilds: (p: any) => p.genAvailabilityGuilds(),
    availabilityWeekdayNames: (p: any) => p.genAvailabilityWeekdayNames(),
    calendarFeed: (p: any) => p.genCalendarFeed(),
    agentGrants: (p: SettingsPageShell) => p.genAgentGrants(),
    ...SETTINGS_TEXT_RESOLVERS,
  },
  AgentGrantsSettings: {
    grants: (p: AgentGrantsSettingsShell) => p.genGrants(),
    ...AGENT_GRANTS_TEXT_RESOLVERS,
  },
  AgentGrant: {
    id: (p: AgentGrantShell) => p.genId(),
    clientName: (p: AgentGrantShell) => p.genClientName(),
    name: (p: AgentGrantShell) => p.genName(),
    scopesLabel: (p: AgentGrantShell) => p.genScopesLabel(),
    sourceLabel: (p: AgentGrantShell) => p.genSourceLabel(),
    tokenPrefix: (p: AgentGrantShell) => p.genTokenPrefix(),
    createdText: (p: AgentGrantShell) => p.genCreatedText(),
    lastUsedText: (p: AgentGrantShell) => p.genLastUsedText(),
    ...AGENT_GRANT_TEXT_RESOLVERS,
  },
  RevokeAgentGrantPayload: {
    ok: (p: RevokeAgentGrantPayloadShell) => p.genOk(),
    error: (p: RevokeAgentGrantPayloadShell) => p.genError(),
    errorCode: (p: RevokeAgentGrantPayloadShell) => p.genErrorCode(),
    agentGrants: (p: RevokeAgentGrantPayloadShell) => p.genAgentGrants(),
  },
  CalendarFeedSettings: {
    calendarUrl: (p: any) => p.genCalendarUrl(),
    ...CALENDAR_FEED_TEXT_RESOLVERS,
  },
  ResetCalendarFeedPayload: {
    ok: (p: any) => p.genOk(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
    calendarFeed: (p: any) => p.genCalendarFeed(),
  },
  SettingsAvailabilityGuild: {
    slug: (p: any) => p.genSlug(),
    guildName: (p: any) => p.genGuildName(),
    slots: (p: any) => p.genSlots(),
  },
  AccountPendingDeletion: {
    executesAt: (p: any) => p.genExecutesAt(),
    daysLeft: (p: any) => p.genDaysLeft(),
    accountPendingBody: (p: any) => p.genAccountPendingBody(),
    ...PENDING_DELETION_TEXT_RESOLVERS,
  },
  ExportMyDataPayload: {
    ok: (p: any) => p.genOk(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
    json: (p: any) => p.genJson(),
    filename: (p: any) => p.genFilename(),
  },
  AccountDeletionPayload: {
    ok: (p: any) => p.genOk(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
    executesAt: (p: any) => p.genExecutesAt(),
  },
  UpdateLocalePayload: {
    ok: (p: any) => p.genOk(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
    localePref: (p: any) => p.genLocalePref(),
    effectiveLocale: (p: any) => p.genEffectiveLocale(),
  },
  UpdateThemePayload: {
    ok: (p: any) => p.genOk(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
    themePref: (p: any) => p.genThemePref(),
  },

  Viewer: {
    myLocalePref: (p: any) => p.genMyLocalePref(),
    myEffectiveLocale: (p: any) => p.genMyEffectiveLocale(),
    myThemePref: (p: any) => p.genMyThemePref(),
    user: (p: any) => p.genUser(),
    guilds: (p: any) => p.genGuilds(),
    guild: (p: any, { slug }: any) => p.genGuild({ slug }),
    guildAdmin: (p: any, { slug }: any) => p.genGuildAdmin({ slug }),
    platformAdmin: (p: any) => p.genPlatformAdmin(),
    homeRecruit: (p: any) => p.genHomeRecruit(),
    fillMarket: (p: any, { slug }: any) => p.genFillMarket({ slug }),
    guildAllies: (p: any, { slug }: any) => p.genGuildAllies({ slug }),
    discordServers: (p: any) => p.genDiscordServers(),
    ...VIEWER_TEXT_RESOLVERS,
  },
  DiscordUser: {
    discordId: (p: any) => p.genDiscordId(),
    name: (p: any) => p.genName(),
    avatar: (p: any) => p.genAvatar(),
  },
  DiscordServer: {
    id: (p: any) => p.genId(),
    name: (p: any) => p.genName(),
    icon: (p: any) => p.genIcon(),
  },
  },
};
