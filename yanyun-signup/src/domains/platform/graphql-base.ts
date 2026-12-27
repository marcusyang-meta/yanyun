/* GraphQL framework base (platform domain): shell base class and text
 * generators, access checks (getGuildAccess), publish/gate helpers and
 * payload bases. Domain GraphQL modules import this file directly;
 * cross-domain services still go through the barrels. */
import { vcOf, isOmniscientViewer } from './context.ts';
import { isPlatformAdmin } from './admin-gate.ts';
import type { Context, ViewerContext, ViewerRef, Env } from './context.ts';
import { translate, translateError, negotiateLocale, SUPPORTED_LOCALES, CATALOG } from './i18n.ts';
import { getSettingValue, setSettingValue, listSettingsByKey } from '../guilds/settings.ts';
import { getTenantRow, getTenantRowById, getTenantSlug, listTenantSlugs, listTenantsDirectory, type TenantRow } from '../guilds/tenants.ts';
import { getOfficerGrant, parseCapabilities } from '../guilds/governance.ts';
import { listGuildMembers, getGuildMember } from '../identity/guildMembers.ts';
import { getUsernameRow, getUserLocalePref, getUserThemePref, resolveThemePref } from '../identity/users.ts';
import { getLatestDungeonVersion } from '../dex/dungeons.ts';
import { getUserServers, getGuildNick, maybeRefreshGuildNicks } from '../identity/auth.ts';
import { pairKey, invalidateSetting, type Loaders } from './loaders.ts';

export { negotiateLocale };
/* ================= Shell architecture =================
 * Each GraphQL shell is a class carrying only ctx (env/request/user/
 * locale/request memo) + its own source data. Every field is produced by
 * the class's own gen method, called only when the field is selected —
 * unselected fields cost nothing (no DB, no catalog, no interpolation);
 * repeated access within a request hits the instance memo. UI text fields
 * live directly on shell types (no Strings type in the schema); gen
 * methods read the i18n catalog by locale. ctx.locale is negotiated from
 * the x-locale header before injection. */
export class ShellBase {
  ctx: Context;
  data: any;
  _memo: Map<string, any>;
  constructor(ctx: Context, data: any){
    this.ctx = ctx;
    this.data = data || {};
    this._memo = new Map();
  }
  get db() { return this.ctx.env.DB; }
  get locale() { return this.ctx.locale || 'zh-CN'; }
  /** The identity layer (ViewerContext): viewer ref + id, nothing else. */
  get vc(): ViewerContext { return vcOf(this.ctx); }
  t(name: string, params?: any){ return translate(name, this.locale, params); }
  memo<T>(key: string, producer: () => T): T {
    if (!this._memo.has(key)) this._memo.set(key, producer());
    return this._memo.get(key);
  }
  // Request-level memo shared across shells (e.g. gameVersion): stored on ctx
  ctxMemo<T>(key: string, producer: () => T): T {
    return ctxMemoOf(this.ctx, key, producer);
  }
}

/* App-infra framework base (mobile rewrite Phase 0). The framework
 * has exactly three classes on the client -- ScreenQuery,
 * ComponentQuery, AsyncController (AsyncQuery was rejected and
 * folded into AsyncController). This is the server half of the
 * third: every async action composed into a block tree is an
 * AsyncControllerShell, generated per viewer at composition time.
 * No permission, no object: the entry does not exist in that
 * viewer's tree, and execution re-verifies every condition in the
 * mutation resolver. Naming split: genAction is reserved for the
 * controller generation entry; ordinary fields keep gen<Field>.
 * ScreenQuery / ComponentQuery have no server class of their own:
 * a screen is a page shell under the viewer -> guild hierarchy and
 * a component is a field subtree of that shell. Defined here, next
 * to ShellBase, because a separate module in the platform import
 * cycle evaluates before ShellBase exists. */
export abstract class AsyncControllerShell extends ShellBase {
  __typename: string;
  protected constructor(ctx: Context, typename: string, data: Record<string, unknown>) {
    super(ctx, data);
    this.__typename = typename;
  }
  genActionType(): string {
    return this.__typename;
  }
  /* Generation entry: composition calls genAction() to obtain the
   * typed action object for the tree. The default is the shell
   * itself; a controller whose action shape differs from its
   * composition shape overrides this. */
  genAction(): AsyncControllerShell {
    return this;
  }
}

/** Request-level memo shared across shells and resolvers (e.g.
 * gameVersion): the first producer for a key wins for the whole
 * request, so duplicate reads of the same fact collapse into one. */
export function ctxMemoOf<T>(ctx: Context, key: string, producer: () => T): T {
  const store = ctx._memo || (ctx._memo = new Map());
  if (!store.has(key)) store.set(key, producer());
  return store.get(key) as T;
}

/* Batch-define text gen methods: spec = [field, string export name,
 * params fn?]. Generates gen<Field> on the prototype (instance
 * memo) plus the field resolver table — unselected fields never run. */
export function defineTextGens(Class: any, spec: any) {
  const resolvers: Record<string, any> = {};
  for (const [field, name, paramsFn] of spec) {
    const genName = 'gen' + field[0].toUpperCase() + field.slice(1);
    Class.prototype[genName] = function (args: any) {
      const key = genName + ':' + JSON.stringify(args || {});
      return this.memo(key, () => this.t(name, paramsFn ? paramsFn(args || {}) : undefined));
    };
    resolvers[field] = (p: any, args: any) => p[genName](args);
  }
  return resolvers;
}


// Account locale preference (request-memoized, one query shared by shells):
// users.locale_pref; null = automatic (follow browser). ctx.locale already
// reflects it (preference beats the header).
export function loadMyLocalePref(ctx: Context) {
  return ctxMemoOf(ctx, 'myLocalePref', async () => {
    if (!ctx.user) return null;
    return getUserLocalePref(ctx.env.DB, ctx.user.userId).catch(() => null);
  });
}

// Account theme preference (request-memoized): users.theme_pref. Unlike
// the locale loader this returns the EFFECTIVE theme ('classic' |
// 'glass'), never null: anonymous viewers and members without a stored
// choice both get 'classic', the shipped default. Only control-layer
// chrome consumes it.
export function loadMyThemePref(ctx: Context) {
  return ctxMemoOf(ctx, 'myThemePref', async () => {
    if (!ctx.user) return 'classic';
    const stored = await getUserThemePref(ctx.env.DB, ctx.user.userId).catch(() => null);
    return resolveThemePref(stored);
  });
}

// Server error text: generated from the catalog by stable code + request locale
export function errText(ctx: Context, code: any) {
  return translateError(code, (ctx && ctx.locale) || 'zh-CN');
}

/* ================= Tenant isolation & access control =================
 * Public game data (no auth, read-only): dexPage, bossPage, sectPage,
 *   tiaolvPage, slotAffixList, affixMaxList, calcTiaolv, calcGraduation
 * Guild data (same rules for viewer hierarchy and flat compat queries):
 *   - Anonymous (signed-out) viewers read no guild content through
 *     non-shared links, bound or unbound (access ruling, 2026-10-28:
 *     non-shared links require login) — Locked / not-found, zero data.
 *     The only anonymous read path is a shared link, which serves the
 *     projected public face only (see sharedGrouping).
 *   - Unbound guild: every signed-in viewer may read, writes locked
 *   - Bound guild: members of the bound server only (canView); non-members
 *     are stopped at the resolver layer
 *   - Writes: requireWrite = logged in + bound + member (no owner split)
 * ctx.user is parsed from the yy_session cookie and injected upstream.
 * =================================================== */

/* ---------- Tenant check ---------- */
export async function assertTenant(db: any, slug: any, loaders?: Loaders) {
  const sslug = s(slug, 30);
  const t = loaders ? await loaders.tenantBySlug.load(sslug) : await getTenantRow(db, sslug);
  if (!t) throw new Error('百业不存在');
  return t;
}

/* ---------- Discord binding & access control ----------
 * - Unbound guild: writes fully locked (canWrite=false); reads open
 *   to signed-in viewers, closed to anonymous (see header)
 * - Bound guild: members only (canView); write = login + bound + member
 * - ctx.user comes from the yy_session session; null when logged out */
export async function getTenantSetting(db: any, guildId: any, key: any, loaders?: Loaders) {
  return loaders ? loaders.setting.load(pairKey(Number(guildId), String(key))) : getSettingValue(db, guildId, key);
}

/* The two tenant settings every access verdict reads (dev_only
 * visibility + Discord binding), fetched in one parallel wave — the
 * same single-key reads as before, overlapped instead of serial. */
async function readAccessSettings(db: D1Database, tenantId: number, loaders?: Loaders) {
  const [devOnlyRaw, dgidRaw] = await Promise.all([
    getTenantSetting(db, tenantId, 'dev_only', loaders),
    getTenantSetting(db, tenantId, 'discord_guild_id', loaders),
  ]);
  return { devOnly: devOnlyRaw === '1', dgid: dgidRaw || '' };
}

export async function setTenantSetting(db: any, guildId: any, key: any, value: any, loaders?: Loaders) {
  await setSettingValue(db, guildId, key, value);
  if (loaders) invalidateSetting(loaders, Number(guildId), String(key));
}

/* ---------- Dev-surface detection (dev_only visibility exception) ----------
 * dev_only guilds (e.g. demo) count as nonexistent from production
 * origins; only dev surfaces see them: the preview site and localhost.
 * Judged by Origin/Referer hostname — a presentation gate, not a
 * security boundary (demo holds no real data). */
const DEV_HOSTS = new Set(['yanyun-web-preview.tbdlab.workers.dev', 'release-yanyun.tbdlab.workers.dev', 'localhost', '127.0.0.1']);
export function isDevRequest(request: any) {
  try {
    const h = (request && request.headers && (request.headers.get('origin') || request.headers.get('referer'))) || '';
    if (!h) return false;
    return DEV_HOSTS.has(new URL(h).hostname);
  } catch { return false; }
}

// User's server details (incl. permission bits): users table first (stored at login); fall back to session gm (test-issued only)
export async function getServersForUser(db: any, user: any, loaders?: Loaders) {
  if (!user) return [];
  // Raw stored list through the request loader when present; the
  // session-snapshot fallback composition below is unchanged, and a
  // loader read failure degrades to it exactly like getUserServers.
  const rows = loaders && user.userId != null
    ? await loaders.userGuildsJson.load(Number(user.userId))
        .then((json) => {
          if (json === null) return null;
          const arr = JSON.parse(json || '[]');
          return Array.isArray(arr) ? arr : [];
        })
        .catch(() => null)
    : await getUserServers(db, user.userId);
  if (rows) return rows;
  if (Array.isArray(user.guildsMeta)) {
    return user.guildsMeta.map((g: any) => ({
      id: String(g.i), name: String(g.i), icon: '', permissions: String(g.p ?? '0'), owner: false,
    }));
  }
  return (user.guilds || []).map((id: any) => ({ id: String(id), name: String(id), icon: '', permissions: '0', owner: false }));
}

export function serverCanManage(sv: any) {
  if (!sv) return false;
  if (sv.owner) return true;
  try {
    const p = BigInt(String(sv.permissions || '0'));
    return (p & 0x8n) !== 0n || (p & 0x20n) !== 0n; // Administrator | ManageGuild
  } catch { return false; }
}

/* Guild-admin verdict (gadmin replacement, 2026-10-26): the viewer is
 * an admin of the guild when the tenant exists (dev_only gate identical
 * to getGuildAccess), a Discord server is bound, and the viewer's stored
 * server row for that server passes serverCanManage — the exact check
 * createGuild uses. The old guild-password login is gone: the Discord
 * session is the only identity.
 *
 * Omniscient doctrine (ruling 2026-10-26): the OmniscientViewer is
 * all-accessible — when the VC is omniscient, this verdict passes in
 * full: the dev_only visibility gate, the read payload and the
 * mutation gate all consult this one verdict, with no read/write
 * split. The security boundary sits on the construction side: the
 * omniscient VC is produced only by in-process system code. The
 * request assembly edge builds the VC from the session snapshot via
 * viewerContextOf, which yields a plain identity VC; the flag lives
 * on the VC itself, never on the user snapshot, so HTTP callers have
 * no path to an OmniscientViewer. */
export async function getGuildAdminAccess(db: any, user: any, slug: any, request: any, vc?: ViewerContext | null, preloadedTenant?: TenantRow | null, loaders?: Loaders): Promise<any> {
  // Callers that already hold the tenant row (detail page, manage
  // verdict) pass it in to skip the slug lookup; undefined = look it
  // up, null = known missing. The verdict itself is unchanged.
  const t = preloadedTenant !== undefined ? preloadedTenant
    : loaders ? await loaders.tenantBySlug.load(s(slug, 40))
    : await getTenantRow(db, s(slug, 40));
  if (!t) return { exists: false, slug, tenant: null, discordGuildId: '', isAdmin: false };
  const omni = isOmniscientViewer(vc);
  // The viewer's server list depends only on the viewer, so it reads
  // in the same wave as the tenant settings. It is awaited (and its
  // errors surface) only on the path that used it before — a bound
  // guild and a non-omniscient signed-in viewer.
  const serversP = (!omni && user) ? getServersForUser(db, user, loaders) : null;
  if (serversP) serversP.catch(() => { /* surfaced below only when used */ });
  const { devOnly, dgid } = await readAccessSettings(db, t.id, loaders);
  if (devOnly && !omni && !isDevRequest(request)) {
    return { exists: false, slug, tenant: null, discordGuildId: '', isAdmin: false, devOnly: true };
  }
  let isAdmin = omni;
  if (!isAdmin && user && dgid) {
    const servers = await serversP;
    const sv = (servers || []).find((g: any) => String(g.id) === String(dgid));
    isAdmin = serverCanManage(sv);
  }
  return { exists: true, slug: t.slug, tenant: t, discordGuildId: dgid, devOnly, isAdmin };
}

/* ---------------- Officer capabilities (P16, T3 governance) -------
 * Fine-grained delegation on top of the binary admin verdict: a
 * Discord-server admin of the guild may grant a roster member a set
 * of capabilities, one per management surface that actually exists
 * in the admin area today. The vocabulary is code-owned; the labels
 * ship from the governance string section. Two capabilities are
 * deliberately NOT in the vocabulary, so they can never be granted:
 * governance itself (granting/revoking stays with Discord admins —
 * delegation cannot mint more delegation) and billing (checkout
 * stays with Discord admins).
 *
 * The verdict composes with getGuildAdminAccess, never replaces it:
 * Discord admins (and the omniscient viewer, through that verdict)
 * hold every capability by construction and never appear as grant
 * rows; a granted officer holds exactly their granted set. Every
 * capability-gated surface asks this one verdict — do not re-derive
 * grant checks per call site. */
export const OFFICER_CAPABILITIES = [
  'profile', 'discord', 'events', 'guides', 'announce',
  'stats', 'tools', 'season', 'recruit', 'officer',
] as const;
export type OfficerCapability = (typeof OFFICER_CAPABILITIES)[number];

export interface OfficerVerdict {
  exists: boolean;
  /** The underlying guild-admin access (tenant, binding, devOnly). */
  access: any;
  /** Discord-server admin (or omniscient): holds every capability. */
  isAdmin: boolean;
  /** Admin, or a member holding at least one granted capability. */
  isOfficer: boolean;
  /** The capabilities this viewer holds in this guild (all of them for admins). */
  capabilities: string[];
}

export async function getOfficerVerdict(db: any, user: any, slug: any, request: any, vc?: ViewerContext | null, preloadedTenant?: TenantRow | null, loaders?: Loaders): Promise<OfficerVerdict> {
  // Resolve the tenant row once up front so the officer-grant read
  // (keyed by tenant ID + viewer) can run in the same wave as the
  // admin verdict instead of after it. The grant is consulted only
  // on the non-admin path, exactly as before; reading it early is
  // unobservable (its failures already degrade to no grant).
  const t = preloadedTenant !== undefined ? preloadedTenant
    : loaders ? await loaders.tenantBySlug.load(s(slug, 40))
    : await getTenantRow(db, s(slug, 40));
  const grantP = (t && user)
    ? (loaders
        ? loaders.officerGrant.load(pairKey(Number(t.id), Number(user.userId)))
        : getOfficerGrant(db, t.id, Number(user.userId))).catch(() => null)
    : Promise.resolve(null);
  const access = await getGuildAdminAccess(db, user, slug, request, vc, t, loaders);
  if (!access.exists) {
    return { exists: false, access, isAdmin: false, isOfficer: false, capabilities: [] };
  }
  if (access.isAdmin) {
    return { exists: true, access, isAdmin: true, isOfficer: true, capabilities: [...OFFICER_CAPABILITIES] };
  }
  let capabilities: string[] = [];
  if (user) {
    const grant = await grantP;
    if (grant) capabilities = parseCapabilities(grant.capabilities, OFFICER_CAPABILITIES);
  }
  return { exists: true, access, isAdmin: false, isOfficer: capabilities.length > 0, capabilities };
}

/** One capability question against an officer verdict. */
export function hasCapability(verdict: OfficerVerdict, capability: OfficerCapability): boolean {
  return verdict.isAdmin || verdict.capabilities.includes(capability);
}

/* Grouping manage verdict (ruling 2026-10-26): a grouping is managed
 * by its leader (events.creator_user_id) OR by an admin of the
 * grouping's OWN guild — the guild-admin verdict above, resolved
 * against the guild the grouping belongs to, never against a guild
 * the caller happens to administer elsewhere. This one verdict backs
 * the four manage mutations (edit / disband / complete / reopen) and
 * the detail surfaces' action composition; do not re-derive it per
 * call site.
 *
 * Platform-admin lane (ruling 2026-11-07): a platform admin (the
 * admin-gate verdict — the PLATFORM_ADMIN_DISCORD_IDS env floor
 * unioned with the living roster) manages groupings in EVERY guild.
 * The lane is evaluated last, only when no guild-local lane passed,
 * so isPlatformAdmin marks exactly the cases this lane decided; the
 * guild-admin and officer verdicts above are untouched — this grants
 * no guild governance, only car management. Callers that pass no env
 * get no lane (fail closed: an unconfigured roster names nobody). */
export async function getGroupingManageVerdict(db: any, user: any, request: any, vc: ViewerContext | null | undefined, ev: { tenant: number; creator_user_id?: number | null }, env?: any, loaders?: Loaders): Promise<{ isLeader: boolean; isAdmin: boolean; isOfficer: boolean; isPlatformAdmin: boolean; canManage: boolean }> {
  const isLeader = !!(user && ev.creator_user_id != null
    && Number(ev.creator_user_id) === Number(user.userId));
  if (isLeader) return { isLeader: true, isAdmin: false, isOfficer: false, isPlatformAdmin: false, canManage: true };
  // The admin verdict is slug-addressed; the event carries the
  // guild ID, so resolve its handle through the tenants row.
  const tenantRow = loaders
    ? await loaders.tenantById.load(Number(ev.tenant)).catch(() => null)
    : await getTenantRowById(db, ev.tenant).catch(() => null);
  const a = await getGuildAdminAccess(db, user, tenantRow ? tenantRow.slug : '', request, vc, tenantRow, loaders);
  const isAdmin = !!a.isAdmin;
  if (isAdmin) return { isLeader: false, isAdmin, isOfficer: false, isPlatformAdmin: false, canManage: true };
  // P16 delegation: an officer holding the events capability of the
  // grouping's OWN guild manages its groupings like an admin does.
  // Same slug seam as the admin verdict above (getOfficerVerdict is
  // slug-addressed; ev.tenant is the numeric guild ID).
  if (user) {
    const v = await getOfficerVerdict(db, user, tenantRow ? tenantRow.slug : '', request, vc, tenantRow, loaders);
    if (hasCapability(v, 'events')) {
      return { isLeader: false, isAdmin: false, isOfficer: true, isPlatformAdmin: false, canManage: true };
    }
  }
  if (user && env && await isPlatformAdmin(env, String(user.userId)).catch(() => false)) {
    return { isLeader: false, isAdmin: false, isOfficer: false, isPlatformAdmin: true, canManage: true };
  }
  return { isLeader: false, isAdmin: false, isOfficer: false, isPlatformAdmin: false, canManage: false };
}

/* The manage mutations' full gate: the membership write gate plus the
 * manage verdict. The write gate is skipped for the omniscient VC —
 * its session model cannot express a system viewer (user is null),
 * and the verdict below still decides, passing omni in full per the
 * omniscient doctrine. writeCode is the write gate's rejection code,
 * null when the caller passed it.
 *
 * The write gate is also skipped for platform admins (ruling
 * 2026-11-07, same lane as the verdict below): the admin roster names
 * the platform owners through the Worker's secret configuration, the
 * same list the destructive backfill mutations already trust, and a
 * platform admin acting outside their own guilds would otherwise be
 * stopped by a membership check that was never aimed at them. Their
 * actions still land in the guild audit under their real identity. */
export async function groupingManageGate(db: any, user: any, request: any, vc: ViewerContext | null | undefined, ev: { tenant: number; creator_user_id?: number | null }, env?: any, loaders?: Loaders): Promise<{ writeCode: string | null; isLeader: boolean; isAdmin: boolean; isOfficer: boolean; isPlatformAdmin: boolean; canManage: boolean }> {
  const padmin = !!(user && env && await isPlatformAdmin(env, String(user.userId)).catch(() => false));
  if (!isOmniscientViewer(vc) && !padmin) {
    const tenantRow = loaders
      ? await loaders.tenantById.load(Number(ev.tenant)).catch(() => null)
      : await getTenantRowById(db, ev.tenant).catch(() => null);
    const w = await requireWrite(db, user, tenantRow ? tenantRow.slug : '', request, loaders);
    if (w) return { writeCode: w, isLeader: false, isAdmin: false, isOfficer: false, isPlatformAdmin: false, canManage: false };
  }
  const v = await getGroupingManageVerdict(db, user, request, vc, ev, env, loaders);
  return { writeCode: null, ...v };
}

/* Seat-modify verdict (marcus ruling): a seat may be modified —
 * cancelled (leaveGrouping) or its sect changed
 * (updateSeatWeapon) — only by the car's leader
 * (events.creator_user_id), the seated member themselves
 * (signups.discord_id), or the person who proxy-signed them up
 * (signups.created_by_discord_id, migration 0048). The platform
 * super-admin lane (PR #132 car management) also passes, and the
 * omniscient VC passes in full per its doctrine. A guild admin
 * or officer who is not the leader does NOT pass on that basis —
 * the manage verdict above is deliberately not reused here,
 * because its canManage folds those lanes in. The platform-admin
 * fact is therefore evaluated independently: the manage verdict
 * short-circuits on its guild-admin lane and would mask a
 * super-admin who also administers the guild.
 *
 * The verdict is split so seat lists stay cheap: the context
 * (leader + platform-admin facts) is resolved once per car —
 * callers rendering many cars request-memoize it, since the
 * platform-admin fact is viewer-scoped — and seatModifyVerdict
 * then decides each seat by Discord-ID comparison alone. A null
 * signer stamp (pre-0048 rows) matches nobody: leader / owner /
 * platform admin only. */
export interface SeatModifyContext {
  isLeader: boolean;
  isPlatformAdmin: boolean;
  isOmniscient: boolean;
  viewerDiscordId: string;
}

export interface SeatModifyVerdict {
  isLeader: boolean;
  isSelf: boolean;
  isProxySigner: boolean;
  isPlatformAdmin: boolean;
  canModify: boolean;
}

export async function getSeatModifyContext(
  user: ViewerRef | null | undefined,
  vc: ViewerContext | null | undefined,
  ev: { creator_user_id?: number | null },
  env?: Env,
): Promise<SeatModifyContext> {
  const isOmniscient = isOmniscientViewer(vc);
  const isLeader = !!(user && ev.creator_user_id != null
    && Number(ev.creator_user_id) === Number(user.userId));
  const platformAdmin = !!(user && env && !isOmniscient
    && await isPlatformAdmin(env, String(user.userId)).catch(() => false));
  return {
    isLeader,
    isPlatformAdmin: platformAdmin,
    isOmniscient,
    viewerDiscordId: user ? String(user.discordId || '') : '',
  };
}

export function seatModifyVerdict(
  ctx: SeatModifyContext,
  seat: { discord_id?: string | null; created_by_discord_id?: string | null } | null | undefined,
): SeatModifyVerdict {
  const me = ctx.viewerDiscordId;
  const isSelf = !!(me && seat && seat.discord_id && String(seat.discord_id) === me);
  const isProxySigner = !!(me && seat && seat.created_by_discord_id
    && String(seat.created_by_discord_id) === me);
  return {
    isLeader: ctx.isLeader,
    isSelf,
    isProxySigner,
    isPlatformAdmin: ctx.isPlatformAdmin,
    canModify: ctx.isOmniscient || ctx.isLeader || ctx.isPlatformAdmin || isSelf || isProxySigner,
  };
}

export async function getSeatModifyVerdict(
  user: ViewerRef | null | undefined,
  vc: ViewerContext | null | undefined,
  ev: { creator_user_id?: number | null },
  seat: { discord_id?: string | null; created_by_discord_id?: string | null } | null | undefined,
  env?: Env,
): Promise<SeatModifyVerdict> {
  return seatModifyVerdict(await getSeatModifyContext(user, vc, ev, env), seat);
}

/* The seat-modify mutations' full gate: the membership write gate
 * plus the seat-modify verdict, mirroring groupingManageGate —
 * the write gate is skipped for the omniscient VC and for
 * platform admins (the same lanes), and writeCode is its
 * rejection code, null when the caller passed it. The verdict is
 * computed either way so callers can order their refusals
 * (write gate, then seat existence, then the verdict). */
export async function seatModifyGate(
  db: D1Database,
  user: ViewerRef | null | undefined,
  request: Request,
  vc: ViewerContext | null | undefined,
  ev: { tenant: number; creator_user_id?: number | null },
  seat: { discord_id?: string | null; created_by_discord_id?: string | null } | null | undefined,
  env?: Env,
  loaders?: Loaders,
): Promise<{ writeCode: string | null } & SeatModifyVerdict> {
  const ctx = await getSeatModifyContext(user, vc, ev, env);
  const verdict = seatModifyVerdict(ctx, seat);
  if (!ctx.isOmniscient && !ctx.isPlatformAdmin) {
    const tenantRow = loaders
      ? await loaders.tenantById.load(Number(ev.tenant)).catch(() => null)
      : await getTenantRowById(db, ev.tenant).catch(() => null);
    const w = await requireWrite(db, user, tenantRow ? tenantRow.slug : '', request, loaders);
    if (w) return { writeCode: w, ...verdict };
  }
  return { writeCode: null, ...verdict };
}

// The /ws/guild/:slug subscription route reuses this same check —
// never copy the membership rules elsewhere (single source of truth).
export async function getGuildAccess(db: any, user: any, slug: any, request: any, preloadedTenant?: TenantRow | null, loaders?: Loaders): Promise<any> {
  // preloadedTenant: see getGuildAdminAccess (undefined = look up by
  // slug, null = known missing, row = already resolved by the caller).
  const t = preloadedTenant !== undefined ? preloadedTenant
    : loaders ? await loaders.tenantBySlug.load(s(slug, 40))
    : await getTenantRow(db, s(slug, 40));
  if (!t) return { exists: false, slug, bound: false, isMember: false, canView: false, canWrite: false, tenant: null, discordGuildId: '' };
  const { devOnly, dgid } = await readAccessSettings(db, t.id, loaders);
  // dev_only guilds: non-dev origins treat them as nonexistent (lists filter naturally; direct hits go Locked/not-found)
  if (devOnly && !isDevRequest(request)) {
    return { exists: false, slug, bound: false, isMember: false, canView: false, canWrite: false, tenant: null, discordGuildId: '', devOnly: true };
  }
  const bound = !!dgid;
  const isMember = !!(user && bound && (user.guilds || []).includes(dgid));
  return {
    exists: true,
    slug: t.slug,
    tenant: t,
    discordGuildId: dgid,
    bound,
    isMember,
    devOnly,
    // Read gate (access ruling, 2026-10-28): bound guilds are
    // members-only; unbound guilds have no membership to check, so
    // the login itself is the gate — anonymous reads nothing here.
    canView: bound ? isMember : !!user,
    canWrite: !!(user && bound && isMember),
  };
}


/* ---------- Realtime push (GuildHub DO) ----------
 * Called after a mutation commits to D1: broadcasts the minimal event
 * {slug, groupingId, kind} via the guild's GuildHub. Events carry no
 * business data; clients re-query GraphQL (resolvers remain the authority
 * on permissions). Best-effort: failures are silent and never affect the
 * mutation result; reconnect resync covers dropped events. */
export function publishGroupingEvent(ctx: Context, slug: any, groupingId: any, kind: any) {
  try {
    const hub = ctx && ctx.env && ctx.env.GUILD_HUB;
    if (!hub || !slug) return;
    const stub = hub.get(hub.idFromName('guild:' + slug));
    const p = stub.fetch('https://guild-hub/publish', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ slug, groupingId: String(groupingId), kind }),
    }).then(() => {}).catch(() => {});
    // Reminder reschedule: create/update/delete can move the next reminder
    // time, so nudge GuildHub to re-read D1 and re-arm its alarm (seat
    // changes do not move times; no nudge). Also best-effort and silent.
    if (kind === 'created' || kind === 'updated' || kind === 'deleted') {
      const p2 = stub.fetch('https://guild-hub/nudge', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug }),
      }).then(() => {}).catch(() => {});
      if (ctx.executionCtx && typeof ctx.executionCtx.waitUntil === 'function') {
        ctx.executionCtx.waitUntil(p2);
      }
    }
    if (ctx.executionCtx && typeof ctx.executionCtx.waitUntil === 'function') {
      ctx.executionCtx.waitUntil(p);
    }
  } catch { /* push failure must not affect the write */ }
}

// Write gate: null = pass; rejection returns a stable error code (text is
// generated by the payload shell's genError from the catalog, never hardcoded here)
export async function requireWrite(db: any, user: any, slug: any, request: any, loaders?: Loaders) {
  const a = await getGuildAccess(db, user, slug, request, undefined, loaders);
  if (!a.exists) return 'guildNotFound';
  if (!user) return 'loginRequired';
  if (!a.bound) return 'guildUnboundWrite';
  if (!a.isMember) return 'memberOnly';
  return null;
}

// Guild result: the access verdict is expressed by presence — a Guild
// shell exists only when the viewer may view the guild (bound-server
// member); guildResult returns null otherwise (unbound / non-member /
// missing), so no content data is ever composed for non-members.
export async function sha256hexLocal(str: any) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(d)].map((b: any) => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- Simple rate limit (in-memory, per IP+operation) ---------- */
// Anti-spam for mutations, not exact limiting; per Worker instance only.
const _rl = new Map(); // key -> { count, resetAt }
export function rateLimitGql(key: any, max: any = 20, windowMs: any = 60000) {
  const now = Date.now();
  const e = _rl.get(key);
  if (!e || now > e.resetAt) {
    _rl.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  e.count++;
  // Periodic sweep so memory cannot grow unbounded
  if (_rl.size > 10000) {
    for (const [k, v] of _rl) { if (now > v.resetAt) _rl.delete(k); }
  }
  return e.count <= max;
}
export function getClientIp(request: any) {
  return request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'unknown';
}

/* ---------- Introspection-blocking plugin ---------- */
// Ruling: do not expose API structure to the frontend; __schema/__type disabled by default.
const DISABLE_INTROSPECTION = true; // set false to enable during development
export const noIntrospectionPlugin = {
  onParse({ params }: any){
    if (!DISABLE_INTROSPECTION) return;
    const src = params.source?.toString() || params.query || '';
    // Pitfall: a plain includes('__type') would also kill '__typename',
    // which Relay needs for union/interface dispatch (it exposes only the type name).
    if (/__(schema|type)(?![a-zA-Z0-9_])/.test(src)) {
      throw new Error('Introspection 已禁用');
    }
  },
};

/* ---------- Small helpers ---------- */
export const s = (v: any, max: any = 200) => String(v ?? '').trim().slice(0, max);
export const roleOf = (weapon: any) => (s(weapon, 40) === '牵丝·霖' ? '奶' : '输出');
export const newUid = () => 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const TAB_TO_TYPE: Record<string, string> = { ACTIVITY: 'activity', TALENT: 'talent', RACE: 'race', TOWER: 'tower', EXPLORE: 'explore' };
export const TYPE_TO_ENUM: Record<string, string> = { activity: 'ACTIVITY', talent: 'TALENT', race: 'RACE', tower: 'TOWER', explore: 'EXPLORE' };
export const GUILD_TABS = ['双十人本', '天赋组队', '竞速报名', '攻略', '流派攻略'];

export async function getGameVersion(db: any, loaders?: Loaders) {
  return (await getTenantSetting(db, 0, 'game_version', loaders)) || 'intl-v2.3';
}

// Current version code (e.g. intl-v2.3): same namespace as dungeons.version,
// for current/past classification. Do NOT confuse with game_version, a display
// string for the page header — comparing it against dungeons.version by equality
// once left dexPage permanently empty (pitfall, 2026-10-24).
// Precedence: settings.game_version_code > derived from dungeons > 'intl-v2.3'.
// Derivation: the current tier is the only non-legacy version code; take the
// code containing the newest dungeon, so rotation follows automatically.
export async function getCurrentVersionCode(db: any, loaders?: Loaders) {
  const configured = await getTenantSetting(db, 0, 'game_version_code', loaders);
  if (configured) return configured;
  try {
    const derived = await getLatestDungeonVersion(db);
    if (derived) return derived;
  } catch { /* fall back to the default */ }
  return 'intl-v2.3';
}

/* ---------- Entity shells: Grouping / Dungeon / Boss ----------
 * Scalar fields read row data directly; relations (seats/dungeon/bosses/
 * structured guides) are lazily queried and memoized in gen methods —
 * unselected relations are never queried. Seat role display strings are
 * generated by locale here; the DB role values are data values and the
 * join-time healer check reads the DB column, unaffected by display locale. */
export class PayloadBase extends ShellBase {
  genOk(){ return !!this.data.ok; }
  genError(){ return this.data.errorCode ? errText(this.ctx, this.data.errorCode) : null; }
  genErrorCode(){ return this.data.errorCode || null; }
}
export class GroupingPayloadShell extends PayloadBase {
  /* Error copy may carry catalog params (the roster-only seat-name
   * rejection lists the unresolved names in its message). */
  genError(){
    return this.data.errorCode
      ? translateError(this.data.errorCode, (this.ctx && this.ctx.locale) || 'zh-CN', this.data.errorParams)
      : null;
  }
  genGrouping(){ return this.data.grouping || null; }
}
export class SeatPayloadShell extends PayloadBase {
  /* Error copy may carry catalog params (the weekly-duplicate
   * rejection names the already-booked car in its message), same
   * override as GroupingPayloadShell. */
  genError(){
    return this.data.errorCode
      ? translateError(this.data.errorCode, (this.ctx && this.ctx.locale) || 'zh-CN', this.data.errorParams)
      : null;
  }
  genSeats(){ return this.data.seats || null; }
}
export class DeletePayloadShell extends PayloadBase {}
export class TemplatePayloadShell extends PayloadBase {
  genTemplate(){ return this.data.template || null; }
}
export class CreateGuildPayloadShell extends PayloadBase {
  genGuild(){ return this.data.guild || null; }
}
export class UpdateLocalePayloadShell extends PayloadBase {
  genLocalePref(){ return this.data.localePref ?? null; }
  genEffectiveLocale(){ return this.data.effectiveLocale || 'zh-CN'; }
}
export const uFail = (ctx: Context, code: any, effectiveLocale: any) => new UpdateLocalePayloadShell(ctx, {
  ok: false, errorCode: code, localePref: undefined, effectiveLocale,
});
export class UpdateThemePayloadShell extends PayloadBase {
  genThemePref(){ return this.data.themePref || 'classic'; }
}
export const thFail = (ctx: Context, code: any, themePref: any) => new UpdateThemePayloadShell(ctx, {
  ok: false, errorCode: code, themePref: themePref || 'classic',
});
export const gFail = (ctx: Context, code: any) => new GroupingPayloadShell(ctx, { ok: false, errorCode: code });
export const sFail = (ctx: Context, code: any) => new SeatPayloadShell(ctx, { ok: false, errorCode: code });
export const dFail = (ctx: Context, code: any) => new DeletePayloadShell(ctx, { ok: false, errorCode: code });
export const tFail = (ctx: Context, code: any) => new TemplatePayloadShell(ctx, { ok: false, errorCode: code });
export const cFail = (ctx: Context, code: any) => new CreateGuildPayloadShell(ctx, { ok: false, errorCode: code });

/* ================= Resolvers ================= */
