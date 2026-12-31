/* guilds domain GraphQL: the cross-guild network line — P20 guild
 * alliances (the P19 fill-in market was removed 2026-12-28).
 *
 * Alliances (P20): relations are admin-to-admin (invite / accept /
 * reject / dissolve from either side). Sharing is read-time: the
 * ally feed and the visitor signup consult the CURRENT alliance
 * status on every call, so dissolving revokes everything at once
 * with no cleanup writes. Visitor seats extend the existing seat
 * model (events.visitor_slots quota + signups.is_visitor), they
 * are not a parallel system.
 *
 * Alliances are a T3 surface, composed by tierSurfaceState: the
 * page composes GuildAlliesLocked below tier with the paygate ON
 * (with tier copy, not the member copy), resolves null below tier
 * with the paygate OFF (the page and its home tab do not exist),
 * and invite / accept / the sharing switch / visitor joins
 * re-verify the pure tierLocked(db, slug, 3) verdict server-side
 * in every paygate state. The exit paths stay open at every
 * tier — rejecting an invitation and dissolving an alliance never
 * consult a tier, so a guild whose tier lapses is never trapped
 * inside an alliance. Existing alliances are data, not a verdict:
 * nothing dissolves them retroactively.
 *
 * Permission shape (the platform rule): response types carry the
 * verdict — GuildAlliesLocked for non-members, nullable
 * manage/admin action objects composed only for viewers who pass
 * the verdict (the mutations re-verify independently). No
 * permission flags.
 *
 * Abuse discipline (platform caliber): every mutation here is
 * rate-limited per IP (the in-memory rateLimitGql used by the
 * recruit line), list sizes are capped in the repositories, and
 * every state transition is guarded in the repository so raced
 * repeats settle as no-ops with stable error codes. */
import type { Context } from '../platform/context.ts';
import { loadersOf, pairKey, type Loaders } from '../platform/loaders.ts';
import {
  ShellBase, defineTextGens, getGuildAccess, getGuildAdminAccess,
  getGroupingManageVerdict, groupingManageGate, PayloadBase, s,
  roleOf, newUid, publishGroupingEvent,
  rateLimitGql as rateLimit, getClientIp,
} from '../platform/graphql-base.ts';
import { fmtStartsAt } from '../platform/index.ts';
import { tierLocked, tierSurfaceState } from '../platform/billing-service.ts';
import {
  insertAlliance, getAllianceById, getLiveAllianceBetween, getActiveAllianceBetween,
  listAlliancesForGuild, listActiveAllyIds, respondAlliance, endAlliance,
  allianceOtherGuildId,
} from './network.ts';
import type { GuildAllianceRow } from './network.ts';
import { getTenantRow, getTenantRowById, listTenantsDirectory } from './tenants.ts';
import { getDiscordIdByUserId } from '../identity/index.ts';
import { getGuildMember } from '../identity/index.ts';
import {
  getEventRow, getEventRowByTenant, updateEventFields, listAllySharedEvents,
  insertSignupWithCapacityGuard, countVisitorSeatsByEvent, findSeatByEventAndDiscord,
} from '../groupings/index.ts';
import type { EventRow } from '../groupings/index.ts';

const nowSec = () => Math.floor(Date.now() / 1000);

/** Roster-first display name for snapshots (schedule-graphql caliber).
 * With loaders, the roster row comes from the per-request guildMember
 * loader (same row, batched/cached); without, a direct read. */
async function displayNameFor(db: D1Database, tenant: number, user: { discordId: string; name?: string }, loaders?: Loaders): Promise<string> {
  const m = loaders
    ? await loaders.guildMember.load(pairKey(tenant, String(user.discordId))).catch(() => null)
    : await getGuildMember(db, tenant, String(user.discordId)).catch(() => null);
  const nick = m ? String(m.nick || '').trim() : '';
  if (nick) return nick;
  const globalName = m ? String(m.global_name || '').trim() : '';
  if (globalName) return globalName;
  return String(user.name || '').trim();
}

async function tenantName(db: D1Database, guildId: number, loaders?: Loaders): Promise<string> {
  const t = loaders
    ? await loaders.tenantById.load(guildId).catch(() => null)
    : await getTenantRowById(db, guildId).catch(() => null);
  return t ? String(t.guild_name || '') : '';
}

async function tenantSlug(db: D1Database, guildId: number, loaders?: Loaders): Promise<string> {
  const t = loaders
    ? await loaders.tenantById.load(guildId).catch(() => null)
    : await getTenantRowById(db, guildId).catch(() => null);
  return t ? String(t.slug || '') : '';
}

/* ---------------- P20 shells ---------------- */

const ALLIANCE_STATUS_ENUM: Record<string, string> = { pending: 'PENDING', active: 'ACTIVE' };
const ALLIANCE_STATUS_TEXT: Record<string, string> = {
  pending: 'allies_statusPending', active: 'allies_statusActive',
};

export class AllyGuildShell extends ShellBase {
  genSlug(){ return this.data.slug; }
  genName(){ return this.data.name || ''; }
}

export class AllianceRelationShell extends ShellBase {
  // data: { row, viewerGuildId }
  get row(): GuildAllianceRow { return this.data.row; }
  genId(){ return String(this.row.id); }
  genOtherSlug(){
    return this.memo('otherSlug', async () =>
      tenantSlug(this.db, allianceOtherGuildId(this.row, this.data.viewerGuildId), loadersOf(this.ctx)));
  }
  genOtherName(){
    return this.memo('otherName', async () =>
      tenantName(this.db, allianceOtherGuildId(this.row, this.data.viewerGuildId), loadersOf(this.ctx)));
  }
  genStatus(){ return ALLIANCE_STATUS_ENUM[this.row.status] || 'PENDING'; }
  genStatusLabel(){ return this.t(ALLIANCE_STATUS_TEXT[this.row.status] || 'allies_statusPending'); }
  genOutgoing(){ return this.row.requested_by_tenant === this.data.viewerGuildId; }
  genRequestedByName(){ return this.row.requested_by_name || ''; }
  genCreatedAtText(){
    return this.row.created_at ? fmtStartsAt(this.row.created_at, this.locale, this.ctx.tz) : '';
  }
}

export class AllianceAdminSectionShell extends ShellBase {
  // data: { slug, guildId }
  genRelations(){
    return this.memo('relations', async () => {
      const rows = await listAlliancesForGuild(this.db, this.data.guildId).catch(() => []);
      return rows.map((r) => new AllianceRelationShell(this.ctx, { row: r, viewerGuildId: this.data.guildId }));
    });
  }
  genCandidates(){
    return this.memo('candidates', async () => {
      const all = await listTenantsDirectory(this.db).catch(() => []);
      const out = [];
      for (const t of all || []) {
        if (t.slug === this.data.slug) continue;
        const live = await getLiveAllianceBetween(this.db, this.data.guildId, t.id).catch(() => null);
        if (live) continue;
        out.push(new AllyGuildShell(this.ctx, { slug: t.slug, name: t.guild_name }));
      }
      return out;
    });
  }
}
export const ALLIANCE_ADMIN_TEXT_RESOLVERS = defineTextGens(AllianceAdminSectionShell, [
  ['adminTitle', 'allies_adminTitle'],
  ['inviteLabel', 'allies_inviteLabel'],
  ['inviteHint', 'allies_inviteHint'],
  ['inviteButtonLabel', 'allies_inviteButton'],
  ['incomingTitle', 'allies_incomingTitle'],
  ['outgoingTitle', 'allies_outgoingTitle'],
  ['acceptLabel', 'allies_acceptButton'],
  ['rejectLabel', 'allies_rejectButton'],
  ['endLabel', 'allies_endButton'],
]);

export class AllySharedGroupingShell extends ShellBase {
  // data: { ev, viewerSlug, visitorLeft, joined }
  get ev(): EventRow { return this.data.ev; }
  genId(){ return String(this.ev.id); }
  genHostSlug(){
    return this.memo('hostSlug', async () => tenantSlug(this.db, this.ev.tenant, loadersOf(this.ctx)));
  }
  genHostName(){
    return this.memo('hostName', async () => tenantName(this.db, this.ev.tenant, loadersOf(this.ctx)));
  }
  genHostPattern(){
    return this.memo('hostPattern', async () =>
      this.t('allies_hostPattern', { name: await this.genHostName() }));
  }
  genTitle(){ return this.ev.title || ''; }
  genDungeon(){ return this.ev.dungeon || ''; }
  genStartsAtText(){
    return this.ev.starts_at_utc ? fmtStartsAt(this.ev.starts_at_utc, this.locale, this.ctx.tz) : '';
  }
  genVisitorSlots(){ return Number(this.ev.visitor_slots) || 0; }
  genVisitorLeft(){ return Math.max(0, Number(this.data.visitorLeft) || 0); }
  genVisitorLeftPattern(){
    return this.t('allies_visitorLeftPattern', { left: this.genVisitorLeft(), total: this.genVisitorSlots() });
  }
  genJoined(){ return !!this.data.joined; }
}

export class GuildAlliesPageShell extends ShellBase {
  __typename = 'GuildAlliesPage';
  // data: { slug, tenant, isAdmin }
  genSlug(){ return this.data.slug; }
  genGuildName(){ return this.data.tenant ? this.data.tenant.guild_name : ''; }
  genAllies(){
    return this.memo('allies', async () => {
      const rows = await listAlliancesForGuild(this.db, this.data.tenant.id).catch(() => []);
      // Filter to active alliances first; only then resolve the
      // other guilds' tenant rows, batched through the loader.
      const active = rows.filter((r) => r.status === 'active');
      return Promise.all(active.map(async (r) => {
        const other = allianceOtherGuildId(r, this.data.tenant.id);
        return new AllyGuildShell(this.ctx, {
          slug: await tenantSlug(this.db, other, loadersOf(this.ctx)),
          name: await tenantName(this.db, other, loadersOf(this.ctx)),
        });
      }));
    });
  }
  genAdminSection(){
    if (!this.data.isAdmin) return null;
    return new AllianceAdminSectionShell(this.ctx, { slug: this.data.slug, guildId: this.data.tenant.id });
  }
  genSharedGroupings(){
    return this.memo('sharedGroupings', async () => {
      if (!this.ctx.user) return [];
      const allyIds = await listActiveAllyIds(this.db, this.data.tenant.id).catch(() => []);
      const events = await listAllySharedEvents(this.db, allyIds).catch(() => []);
      const out = [];
      for (const ev of events || []) {
        const taken = await countVisitorSeatsByEvent(this.db, ev.id).catch(() => 0);
        const seat = await findSeatByEventAndDiscord(this.db, ev.id, this.ctx.user.discordId).catch(() => null);
        out.push(new AllySharedGroupingShell(this.ctx, {
          ev, viewerSlug: this.data.slug,
          visitorLeft: (Number(ev.visitor_slots) || 0) - taken, joined: !!seat,
        }));
      }
      return out;
    });
  }
}
export const ALLIES_PAGE_TEXT_RESOLVERS = defineTextGens(GuildAlliesPageShell, [
  ['alliesTitle', 'allies_title'],
  ['alliesBody', 'allies_body'],
  ['activeTitle', 'allies_activeTitle'],
  ['activeEmptyText', 'allies_activeEmpty'],
  ['sharedTitle', 'allies_sharedTitle'],
  ['sharedEmptyText', 'allies_sharedEmpty'],
  ['visitorJoinLabel', 'allies_visitorJoinButton'],
  ['visitorJoinedLabel', 'allies_visitorJoinedLabel'],
  ['backLabel', 'allies_backLabel'],
]);

export class GuildAlliesLockedShell extends ShellBase {
  __typename = 'GuildAlliesLocked';
  // data: { slug, tierLocked?: boolean } — the locked copy follows
  // the reason: signed-out / non-member viewers get the member
  // copy; members of a below-tier guild get the tier copy (the
  // member copy would tell a member to "join the guild").
  genSlug(){ return this.data.slug; }
  genLockedTitle(){ return this.t(this.data.tierLocked ? 'allies_tierLockedTitle' : 'allies_lockedTitle'); }
  genLockedBody(){ return this.t(this.data.tierLocked ? 'allies_tierLockedBody' : 'allies_lockedBody'); }
}
export const ALLIES_LOCKED_TEXT_RESOLVERS = {
  lockedTitle: (p: GuildAlliesLockedShell) => p.genLockedTitle(),
  lockedBody: (p: GuildAlliesLockedShell) => p.genLockedBody(),
  ...defineTextGens(GuildAlliesLockedShell, [
    ['backLabel', 'allies_backLabel'],
  ]),
};

export async function guildAlliesResult(ctx: Context, slug: string) {
  const a = await getGuildAccess(ctx.env.DB, ctx.user, slug, ctx.request, undefined, loadersOf(ctx));
  if (!ctx.user || !a.exists || !a.isMember) {
    return new GuildAlliesLockedShell(ctx, { slug: String(slug || '') });
  }
  // P20 is a T3 surface, composed by tierSurfaceState: below tier
  // with the paygate ON the page composes the locked variant (tier
  // copy) and serves zero alliance data; below tier with the
  // paygate OFF the field resolves null — the page does not exist
  // for this guild. The mutations below re-verify the pure
  // tierLocked verdict.
  const state = await tierSurfaceState(ctx.env.DB, a.tenant.slug, 3, loadersOf(ctx));
  if (state === 'absent') return null;
  if (state === 'locked') {
    return new GuildAlliesLockedShell(ctx, { slug: a.tenant.slug, tierLocked: true });
  }
  const admin = await getGuildAdminAccess(ctx.env.DB, ctx.user, a.tenant.slug, ctx.request, undefined, undefined, loadersOf(ctx)).catch(() => null);
  return new GuildAlliesPageShell(ctx, {
    slug: a.tenant.slug, tenant: a.tenant, isAdmin: !!(admin && admin.isAdmin),
  });
}

/* ---------------- payloads ---------------- */

export class AlliancePayloadShell extends PayloadBase {
  genAlliance(){ return this.data.alliance || null; }
}
export class NetworkOkPayloadShell extends PayloadBase {}
const aFail = (ctx: Context, code: string) => new AlliancePayloadShell(ctx, { ok: false, errorCode: code });
const nFail = (ctx: Context, code: string) => new NetworkOkPayloadShell(ctx, { ok: false, errorCode: code });

/* ---------------- mutations ---------------- */

export const networkMutations = {
  /* Alliances: admin of slug invites another guild. */
  inviteAlliance: async (_: any, { slug, targetSlug }: any, ctx: Context) => {
    const db = ctx.env.DB;
    const user = ctx.user;
    if (!user) return aFail(ctx, 'loginRequired');
    if (!rateLimit('mut:inviteAlliance:' + getClientIp(ctx.request), 10, 3600000)) {
      return aFail(ctx, 'createRateLimited');
    }
    const admin = await getGuildAdminAccess(db, user, slug, ctx.request, undefined, undefined, loadersOf(ctx));
    if (!admin.exists) return aFail(ctx, 'guildNotFound');
    if (!admin.isAdmin) return aFail(ctx, 'adminOnly');
    if (await tierLocked(db, admin.tenant.id, 3, loadersOf(ctx))) return aFail(ctx, 'premiumRequired');
    const target = String(targetSlug || '');
    if (target === admin.slug) return aFail(ctx, 'allianceSelf');
    const t = await getTenantRow(db, target).catch(() => null);
    if (!t) return aFail(ctx, 'guildNotFound');
    const live = await getLiveAllianceBetween(db, admin.tenant.id, t.id).catch(() => null);
    if (live) return aFail(ctx, 'allianceExists');
    const name = await displayNameFor(db, admin.tenant.id, user, loadersOf(ctx));
    let id: number;
    try {
      id = await insertAlliance(db, {
        fromTenant: admin.tenant.id, toTenant: t.id,
        requestedByUserId: user.userId, requestedByName: name, at: nowSec(),
      });
    } catch {
      return aFail(ctx, 'allianceExists');
    }
    const row = await getAllianceById(db, id).catch(() => null);
    return new AlliancePayloadShell(ctx, {
      ok: true, errorCode: null,
      alliance: row ? new AllianceRelationShell(ctx, { row, viewerGuildId: admin.tenant.id }) : null,
    });
  },

  /* Alliances: admin of the TARGET guild answers an invitation. */
  respondAlliance: async (_: any, { slug, allianceId, accept }: any, ctx: Context) => {
    const db = ctx.env.DB;
    const user = ctx.user;
    if (!user) return aFail(ctx, 'loginRequired');
    const admin = await getGuildAdminAccess(db, user, slug, ctx.request, undefined, undefined, loadersOf(ctx));
    if (!admin.exists) return aFail(ctx, 'guildNotFound');
    if (!admin.isAdmin) return aFail(ctx, 'adminOnly');
    const row = await getAllianceById(db, Number(allianceId)).catch(() => null);
    if (!row || (row.guild_low !== admin.tenant.id && row.guild_high !== admin.tenant.id)) {
      return aFail(ctx, 'allianceNotFound');
    }
    if (row.requested_by_tenant === admin.tenant.id) return aFail(ctx, 'allianceNotPending');
    // Accepting activates a T3 feature for this guild, so the
    // accept path re-verifies the tier; rejecting is an exit
    // path and stays open at every tier.
    if (accept && await tierLocked(db, admin.tenant.id, 3, loadersOf(ctx))) return aFail(ctx, 'premiumRequired');
    const r = await respondAlliance(db, row.id, admin.tenant.id, !!accept, nowSec());
    if (!r.changes) return aFail(ctx, 'allianceNotPending');
    const after = await getAllianceById(db, row.id).catch(() => null);
    return new AlliancePayloadShell(ctx, {
      ok: true, errorCode: null,
      alliance: after ? new AllianceRelationShell(ctx, { row: after, viewerGuildId: admin.tenant.id }) : null,
    });
  },

  /* Alliances: either side's admin dissolves an active alliance.
   * Sharing revokes at read time from this status flip alone.
   * Deliberately NO tier verdict: dissolving is the exit path —
   * a guild whose tier lapses must never be trapped in an
   * alliance it can no longer use. */
  endAlliance: async (_: any, { slug, allianceId }: any, ctx: Context) => {
    const db = ctx.env.DB;
    const user = ctx.user;
    if (!user) return aFail(ctx, 'loginRequired');
    const admin = await getGuildAdminAccess(db, user, slug, ctx.request, undefined, undefined, loadersOf(ctx));
    if (!admin.exists) return aFail(ctx, 'guildNotFound');
    if (!admin.isAdmin) return aFail(ctx, 'adminOnly');
    const row = await getAllianceById(db, Number(allianceId)).catch(() => null);
    if (!row || (row.guild_low !== admin.tenant.id && row.guild_high !== admin.tenant.id)) {
      return aFail(ctx, 'allianceNotFound');
    }
    const r = await endAlliance(db, row.id, admin.tenant.id, nowSec());
    if (!r.changes) return aFail(ctx, 'allianceNotActive');
    const after = await getAllianceById(db, row.id).catch(() => null);
    return new AlliancePayloadShell(ctx, {
      ok: true, errorCode: null,
      alliance: after ? new AllianceRelationShell(ctx, { row: after, viewerGuildId: admin.tenant.id }) : null,
    });
  },

  /* Sharing switch on one grouping (leader / own-guild admin —
   * the shared manage verdict + write gate). */
  setGroupingAllySharing: async (_: any, { slug, groupingId, allyVisible, visitorSlots }: any, ctx: Context) => {
    const db = ctx.env.DB;
    const user = ctx.user;
    if (!user) return nFail(ctx, 'loginRequired');
    const a = await getGuildAccess(db, user, slug, ctx.request, undefined, loadersOf(ctx));
    if (!a.exists) return nFail(ctx, 'guildNotFound');
    // P20 is T3: the sharing switch re-verifies this guild's tier
    // (the grouping detail page stops composing the control below
    // tier, and the mutation is the real gate).
    if (await tierLocked(db, a.tenant.id, 3, loadersOf(ctx))) return nFail(ctx, 'premiumRequired');
    const ev = await getEventRowByTenant(db, Number(groupingId), a.tenant.id).catch(() => null);
    if (!ev) return nFail(ctx, 'groupingNotFound');
    const gate = await groupingManageGate(db, user, ctx.request, undefined, ev, ctx.env, loadersOf(ctx));
    if (gate.writeCode) return nFail(ctx, gate.writeCode);
    if (!gate.canManage) return nFail(ctx, 'groupingManageOnly');
    const slots = Number(visitorSlots);
    if (!Number.isInteger(slots) || slots < 0 || slots > (Number(ev.max_slots) || 0)) {
      return nFail(ctx, 'visitorSlotsInvalid');
    }
    await updateEventFields(db, ev.id, a.tenant.id, {
      ally_visible: allyVisible ? 1 : 0, visitor_slots: slots,
    });
    // Event row changed: drop the same-request cached copy.
    loadersOf(ctx).eventById.clear(ev.id);
    publishGroupingEvent(ctx, a.tenant.slug, ev.id, 'updated');
    return new NetworkOkPayloadShell(ctx, { ok: true, errorCode: null });
  },

  /* Visitor signup: a member of `slug` claims a visitor seat in an
   * allied guild's ally-visible grouping. Every fact is re-read at
   * write time — alliance active NOW, sharing on NOW, quota left
   * NOW — then the seat goes through the ordinary capacity guard. */
  joinAllyGrouping: async (_: any, { slug, groupingId, weapon }: any, ctx: Context) => {
    const db = ctx.env.DB;
    const user = ctx.user;
    if (!user) return nFail(ctx, 'loginRequired');
    if (!rateLimit('mut:joinAllyGrouping:' + getClientIp(ctx.request), 20, 3600000)) {
      return nFail(ctx, 'createRateLimited');
    }
    const a = await getGuildAccess(db, user, slug, ctx.request, undefined, loadersOf(ctx));
    if (!a.exists) return nFail(ctx, 'guildNotFound');
    if (!a.isMember) return nFail(ctx, 'memberOnly');
    const ev = await getEventRow(db, Number(groupingId)).catch(() => null);
    if (!ev) return nFail(ctx, 'groupingNotFound');
    if (ev.tenant === a.tenant.id) return nFail(ctx, 'allyNotShared');
    const alliance = await getActiveAllianceBetween(db, a.tenant.id, ev.tenant).catch(() => null);
    if (!alliance) return nFail(ctx, 'allyNotAllied');
    // Visitor seats are this guild's T3 alliance surface: the
    // allies page that offers them is tier-locked below T3, and
    // the mutation re-verifies the same verdict for this guild.
    if (await tierLocked(db, a.tenant.id, 3, loadersOf(ctx))) return nFail(ctx, 'premiumRequired');
    if (ev.status !== 'open' || Number(ev.ally_visible) !== 1 || !(Number(ev.visitor_slots) > 0)) {
      return nFail(ctx, 'allyNotShared');
    }
    const school = s(weapon, 40);
    if (!school) return nFail(ctx, 'schoolRequired');
    const seated = await findSeatByEventAndDiscord(db, ev.id, user.discordId).catch(() => null);
    if (seated) return nFail(ctx, 'alreadyJoined');
    const taken = await countVisitorSeatsByEvent(db, ev.id).catch(() => 0);
    if (taken >= Number(ev.visitor_slots)) return nFail(ctx, 'visitorSlotsFull');
    const name = await displayNameFor(db, a.tenant.id, user, loadersOf(ctx));
    const outcome = await insertSignupWithCapacityGuard(db, {
      event_id: ev.id, nickname: name, uid: newUid(),
      role: roleOf(school), weapon: school, contact: '', note: '',
      team_name: '', members: '', discord_id: user.discordId,
      // Visitor signup is a self signup: signer = owner.
      created_by_discord_id: String(user.discordId), is_visitor: 1,
    });
    if (outcome.outcome === 'full') return nFail(ctx, 'groupingFull');
    if (outcome.outcome === 'alreadySeated') return nFail(ctx, 'alreadyJoined');
    if (outcome.outcome === 'needsHealer') return nFail(ctx, 'lastSeatHealer');
    // Visitor seat written: same-request seat reads must see it.
    loadersOf(ctx).seatsByEvent.clear(ev.id);
    const hostTenant = await loadersOf(ctx).tenantById.load(ev.tenant).catch(() => null);
    publishGroupingEvent(ctx, hostTenant ? hostTenant.slug : '', ev.id, 'updated');
    return new NetworkOkPayloadShell(ctx, { ok: true, errorCode: null });
  },
};

/* ---------------- type resolvers ---------------- */

export const networkTypes = {
  GuildAlliesResult: { __resolveType: (p: any) => p.__typename },
  GuildAlliesPage: {
    slug: (p: any) => p.genSlug(),
    guildName: (p: any) => p.genGuildName(),
    allies: (p: any) => p.genAllies(),
    adminSection: (p: any) => p.genAdminSection(),
    sharedGroupings: (p: any) => p.genSharedGroupings(),
    ...ALLIES_PAGE_TEXT_RESOLVERS,
  },
  GuildAlliesLocked: {
    slug: (p: any) => p.genSlug(),
    ...ALLIES_LOCKED_TEXT_RESOLVERS,
  },
  AllyGuild: {
    slug: (p: any) => p.genSlug(),
    name: (p: any) => p.genName(),
  },
  AllianceAdminSection: {
    relations: (p: any) => p.genRelations(),
    candidates: (p: any) => p.genCandidates(),
    ...ALLIANCE_ADMIN_TEXT_RESOLVERS,
  },
  AllianceRelation: {
    id: (p: any) => p.genId(),
    otherSlug: (p: any) => p.genOtherSlug(),
    otherName: (p: any) => p.genOtherName(),
    status: (p: any) => p.genStatus(),
    statusLabel: (p: any) => p.genStatusLabel(),
    outgoing: (p: any) => p.genOutgoing(),
    requestedByName: (p: any) => p.genRequestedByName(),
    createdAtText: (p: any) => p.genCreatedAtText(),
  },
  AllySharedGrouping: {
    id: (p: any) => p.genId(),
    hostSlug: (p: any) => p.genHostSlug(),
    hostName: (p: any) => p.genHostName(),
    hostPattern: (p: any) => p.genHostPattern(),
    title: (p: any) => p.genTitle(),
    dungeon: (p: any) => p.genDungeon(),
    startsAtText: (p: any) => p.genStartsAtText(),
    visitorSlots: (p: any) => p.genVisitorSlots(),
    visitorLeft: (p: any) => p.genVisitorLeft(),
    visitorLeftPattern: (p: any) => p.genVisitorLeftPattern(),
    joined: (p: any) => p.genJoined(),
  },



  AlliancePayload: {
    ok: (p: any) => p.genOk(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
    alliance: (p: any) => p.genAlliance(),
  },
  NetworkOkPayload: {
    ok: (p: any) => p.genOk(),
    error: (p: any) => p.genError(),
    errorCode: (p: any) => p.genErrorCode(),
  },
};
