/* Per-request entity loaders (DataLoader pattern, hand-rolled).
 *
 * Why hand-rolled instead of the `dataloader` package: the semantics
 * needed here are small (microtask batch scheduling, per-key error
 * isolation, cache-key normalization, clear/prime/clearAll, chunking
 * under D1's bound-parameter limit), the package is not in the tree
 * at all (adding it means a lockfile change), and a typed local core
 * keeps the type-budget gate honest. Behavior mirrors canonical
 * DataLoader where it matters:
 *   - loads issued in the same microtask coalesce into one batch call;
 *   - the same key loads once per request (promise cached);
 *   - a per-key Error rejects only that key and stays cached;
 *   - a batch-level throw rejects every key in the batch and evicts
 *     those keys from the cache (a later load retries);
 *   - prime() only fills an empty slot; clear() evicts one key.
 *
 * Viewer isolation is by construction: one registry per HTTP request
 * (materialized on the Context at the assembly edge, inherited by
 * every batched operation's child context), one viewer per request,
 * never shared across requests. Loaders fetch RAW ROWS only, inside
 * resolution paths that verdicts have already gated (or inside the
 * verdicts themselves, where the judgement logic still runs per call
 * on the cached row) — a loader is never a second path around a
 * verdict. Writes clear/prime the affected keys in the same request
 * so write-then-read composition sees fresh rows.
 *
 * D1 bound-parameter limit is 100 per statement; batch functions use
 * IN (...) lists, so loaders chunk below that (see maxBatchSize per
 * loader in createLoaders). */
import type { Context } from './context.ts';
import { listTenantRowsByIds, listTenantRowsBySlugs, type TenantRow } from '../guilds/tenants.ts';
import { listSettingValuesByPairs } from '../guilds/settings.ts';
import { listEventRowsByIds, type EventRow } from '../groupings/events.ts';
import { listSignupsByEventIds, type SignupRow } from '../groupings/signups.ts';
import { listCustomFieldsByOwners, type CustomFieldRow } from '../groupings/customfields.ts';
import { listOfficerGrantsByPairs, type OfficerGrantRow } from '../guilds/governance.ts';
import { listEntitlementRowsByTenants, type GuildEntitlementRow } from './billing.ts';
import { listDiscordIdsByUserIds, listUserGuildsJsonByIds, listNicksByPairs } from '../identity/users.ts';
import { listGuildMembersByTenants, listGuildMembersByPairs, type GuildMemberRow } from '../identity/guildMembers.ts';
import { listDungeonsByNames, listDungeonsByIds, type DungeonRow } from '../dex/dungeons.ts';
import { listBuildShareLinksByPairs, type BuildShareLink } from '../gear/buildshare.ts';
import { listAnnouncementReadsByPairs, type AnnouncementReadRow } from '../guilds/announcements.ts';

export type BatchFn<K, V> = (keys: readonly K[]) => Promise<readonly (V | Error)[]>;

export interface LoaderOptions<K> {
  /** Cache identity for a key; defaults to the key itself. Numeric-ID
   * loaders pass String() so 123 and "123" share one slot. */
  cacheKeyFn?: (key: K) => string;
  /** Chunk size for one batch call (D1 bind limit headroom). */
  maxBatchSize?: number;
}

interface Pending<K, V> {
  key: K;
  cacheKey: string;
  resolve: (value: V) => void;
  reject: (error: Error) => void;
}

export class Loader<K, V> {
  private batchFn: BatchFn<K, V>;
  private cacheKeyFn: (key: K) => string;
  private maxBatchSize: number;
  private cache = new Map<string, Promise<V>>();
  private queue: Pending<K, V>[] = [];
  private scheduled = false;

  constructor(batchFn: BatchFn<K, V>, options: LoaderOptions<K> = {}) {
    this.batchFn = batchFn;
    this.cacheKeyFn = options.cacheKeyFn ?? ((key) => String(key));
    this.maxBatchSize = options.maxBatchSize ?? 90;
  }

  load(key: K): Promise<V> {
    const cacheKey = this.cacheKeyFn(key);
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;
    const promise = new Promise<V>((resolve, reject) => {
      this.queue.push({ key, cacheKey, resolve, reject });
    });
    this.cache.set(cacheKey, promise);
    this.schedule();
    return promise;
  }

  loadMany(keys: readonly K[]): Promise<(V | Error)[]> {
    return Promise.all(keys.map((key) => this.load(key).then(
      (value) => value,
      (error: Error) => error,
    )));
  }

  clear(key: K): this {
    this.cache.delete(this.cacheKeyFn(key));
    return this;
  }

  clearAll(): this {
    this.cache.clear();
    return this;
  }

  /** Fill an empty slot (no-op when already cached, matching canonical
   * DataLoader). An Error value primes a rejection. */
  prime(key: K, value: V | Error): this {
    const cacheKey = this.cacheKeyFn(key);
    if (!this.cache.has(cacheKey)) {
      const promise = value instanceof Error ? Promise.reject<V>(value) : Promise.resolve(value);
      // A primed rejection nobody loads must not surface as unhandled.
      promise.catch(() => { /* surfaced to whoever loads the key */ });
      this.cache.set(cacheKey, promise);
    }
    return this;
  }

  private schedule(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      void this.dispatch();
    });
  }

  private async dispatch(): Promise<void> {
    const pending = this.queue;
    this.queue = [];
    for (let i = 0; i < pending.length; i += this.maxBatchSize) {
      const chunk = pending.slice(i, i + this.maxBatchSize);
      let results: readonly (V | Error)[];
      try {
        results = await this.batchFn(chunk.map((p) => p.key));
        if (!Array.isArray(results) || results.length !== chunk.length) {
          throw new Error(`Loader batch function must return ${chunk.length} results, got ${Array.isArray(results) ? results.length : typeof results}`);
        }
      } catch (error) {
        // Batch-level failure: reject every key and evict them so a
        // later load in this request retries instead of replaying
        // the failure (canonical failedDispatch behavior).
        const err = error instanceof Error ? error : new Error(String(error));
        for (const p of chunk) {
          if (this.cache.get(p.cacheKey) !== undefined) this.cache.delete(p.cacheKey);
          p.reject(err);
        }
        continue;
      }
      chunk.forEach((p, index) => {
        const result = results[index];
        if (result instanceof Error) p.reject(result);
        else p.resolve(result);
      });
    }
  }
}

/* Composite-key helpers: settings (tenant,key), officer grants and
 * guild members (tenant,viewer), custom fields (scope,ownerId),
 * share links (userId,buildId), announcement reads (tenant,id). The
 * key is an opaque string; batch functions parse it back. */
export const pairKey = (a: number | string, b: number | string): string => `${a}\u0000${b}`;
export const splitPairKey = (key: string): [string, string] => {
  const at = key.indexOf('\u0000');
  return [key.slice(0, at), key.slice(at + 1)];
};

const byId = { cacheKeyFn: (id: number) => String(Number(id)) };

export interface Loaders {
  /** Tenant (guild) row by numeric guild ID; null when missing. */
  tenantById: Loader<number, TenantRow | null>;
  /** Tenant row by slug handle; primes tenantById (and vice versa). */
  tenantBySlug: Loader<string, TenantRow | null>;
  /** Setting value by pairKey(tenant, key); '' when missing or on
   * read error — the getSettingValue contract, preserved exactly. */
  setting: Loader<string, string>;
  /** Grouping (event) row by ID; null when missing. */
  eventById: Loader<number, EventRow | null>;
  /** Full seat rows for one grouping, id order; [] when none. */
  seatsByEvent: Loader<number, SignupRow[]>;
  /** Custom-field definitions by pairKey(scope, ownerId). */
  customFields: Loader<string, CustomFieldRow[]>;
  /** Officer grant by pairKey(tenant, userId); null when ungranted. */
  officerGrant: Loader<string, OfficerGrantRow | null>;
  /** Raw entitlement row by guild ID; null = free (caller composes). */
  entitlement: Loader<number, GuildEntitlementRow | null>;
  /** Discord ID by platform user ID; null when unknown. */
  discordIdByUserId: Loader<number, string | null>;
  /** Stored Discord server list JSON by user ID; null when no row.
   * getServersForUser composes fallbacks on top of this raw read. */
  userGuildsJson: Loader<number, string | null>;
  /** Whole roster (guild_members) by tenant ID. */
  rosterByTenant: Loader<number, GuildMemberRow[]>;
  /** One roster row by pairKey(tenant, discordId); null when absent. */
  guildMember: Loader<string, { nick: string; global_name: string } | null>;
  /** Server nickname snapshot by pairKey(discordGuildId, discordId);
   * '' when missing or empty — display falls back to the snapshot
   * string frozen into the seat/roster row. */
  guildNick: Loader<string, string>;
  /** Dungeon row by canonical name (public game data). */
  dungeonByName: Loader<string, DungeonRow | null>;
  /** Dungeon row by legacy numeric ID (public game data). */
  dungeonById: Loader<number, DungeonRow | null>;
  /** Build share link by pairKey(userId, buildId); null when unshared. */
  buildShareLink: Loader<string, BuildShareLink | null>;
  /** Announcement read receipts by pairKey(tenant, announcementId). */
  announcementReads: Loader<string, AnnouncementReadRow[]>;
}

export function createLoaders(db: D1Database): Loaders {
  const tenantById = new Loader<number, TenantRow | null>(async (ids) => {
    const rows = await listTenantRowsByIds(db, ids.map(Number));
    const byIdMap = new Map(rows.map((r) => [Number(r.id), r]));
    return ids.map((id) => {
      const row = byIdMap.get(Number(id)) ?? null;
      if (row) tenantBySlug.prime(row.slug, row);
      return row;
    });
  }, byId);
  const tenantBySlug = new Loader<string, TenantRow | null>(async (slugs) => {
    const rows = await listTenantRowsBySlugs(db, [...slugs]);
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    return slugs.map((slug) => {
      const row = bySlug.get(slug) ?? null;
      if (row) tenantById.prime(Number(row.id), row);
      return row;
    });
  });

  return {
    tenantById,
    tenantBySlug,
    setting: new Loader<string, string>(async (keys) => {
      // Preserve getSettingValue's contract: a read error reads as
      // '' for every key in the batch (verdicts fail open on '').
      try {
        const pairs = keys.map((key) => {
          const [tenant, name] = splitPairKey(key);
          return { tenant: Number(tenant), key: name };
        });
        const rows = await listSettingValuesByPairs(db, pairs);
        const values = new Map(rows.map((r) => [pairKey(r.tenant, r.key), r.value]));
        return keys.map((key) => values.get(key) ?? '');
      } catch {
        return keys.map(() => '');
      }
    }, { maxBatchSize: 45 }),
    eventById: new Loader<number, EventRow | null>(async (ids) => {
      const rows = await listEventRowsByIds(db, ids.map(Number));
      const map = new Map(rows.map((r) => [Number(r.id), r]));
      return ids.map((id) => map.get(Number(id)) ?? null);
    }, byId),
    seatsByEvent: new Loader<number, SignupRow[]>(async (eventIds) => {
      const rows = await listSignupsByEventIds(db, eventIds.map(Number));
      const grouped = new Map<number, SignupRow[]>();
      for (const row of rows) {
        const list = grouped.get(Number(row.event_id));
        if (list) list.push(row);
        else grouped.set(Number(row.event_id), [row]);
      }
      return eventIds.map((id) => grouped.get(Number(id)) ?? []);
    }, byId),
    customFields: new Loader<string, CustomFieldRow[]>(async (keys) => {
      const pairs = keys.map((key) => {
        const [scope, ownerId] = splitPairKey(key);
        return { scope, ownerId: Number(ownerId) };
      });
      const rows = await listCustomFieldsByOwners(db, pairs);
      const grouped = new Map<string, CustomFieldRow[]>();
      for (const row of rows) {
        const key = pairKey(row.owner_kind, Number(row.owner_id));
        const list = grouped.get(key);
        if (list) list.push(row);
        else grouped.set(key, [row]);
      }
      return keys.map((key) => grouped.get(key) ?? []);
    }, { maxBatchSize: 45 }),
    officerGrant: new Loader<string, OfficerGrantRow | null>(async (keys) => {
      const pairs = keys.map((key) => {
        const [tenant, userId] = splitPairKey(key);
        return { tenant: Number(tenant), userId: Number(userId) };
      });
      const rows = await listOfficerGrantsByPairs(db, pairs);
      const map = new Map(rows.map((r) => [pairKey(Number(r.tenant), Number(r.user_id)), r]));
      return keys.map((key) => map.get(key) ?? null);
    }, { maxBatchSize: 45 }),
    entitlement: new Loader<number, GuildEntitlementRow | null>(async (guildIds) => {
      const rows = await listEntitlementRowsByTenants(db, guildIds.map(Number));
      const map = new Map(rows.map((r) => [Number(r.tenant), r]));
      return guildIds.map((id) => map.get(Number(id)) ?? null);
    }, byId),
    discordIdByUserId: new Loader<number, string | null>(async (userIds) => {
      const map = await listDiscordIdsByUserIds(db, userIds.map(Number));
      return userIds.map((id) => map.get(Number(id)) ?? null);
    }, byId),
    userGuildsJson: new Loader<number, string | null>(async (userIds) => {
      const map = await listUserGuildsJsonByIds(db, userIds.map(Number));
      return userIds.map((id) => map.get(Number(id)) ?? null);
    }, byId),
    rosterByTenant: new Loader<number, GuildMemberRow[]>(async (tenantIds) => {
      const rows = await listGuildMembersByTenants(db, tenantIds.map(Number));
      const grouped = new Map<number, GuildMemberRow[]>();
      for (const row of rows) {
        const list = grouped.get(Number(row.tenant));
        if (list) list.push(row);
        else grouped.set(Number(row.tenant), [row]);
      }
      return tenantIds.map((id) => grouped.get(Number(id)) ?? []);
    }, byId),
    guildMember: new Loader<string, { nick: string; global_name: string } | null>(async (keys) => {
      const pairs = keys.map((key) => {
        const [tenant, discordId] = splitPairKey(key);
        return { tenant: Number(tenant), discordId };
      });
      const rows = await listGuildMembersByPairs(db, pairs);
      const map = new Map(rows.map((r) => [pairKey(Number(r.tenant), r.discord_id), { nick: r.nick, global_name: r.global_name }]));
      return keys.map((key) => map.get(key) ?? null);
    }, { maxBatchSize: 45 }),
    guildNick: new Loader<string, string>(async (keys) => {
      const pairs = keys.map((key) => {
        const [guildId, discordId] = splitPairKey(key);
        return { guildId, discordId };
      });
      const rows = await listNicksByPairs(db, pairs);
      const map = new Map(rows.map((r) => [pairKey(r.guild_id, r.discord_id), String(r.nick || '').trim()]));
      return keys.map((key) => map.get(key) ?? '');
    }, { maxBatchSize: 45 }),
    dungeonByName: new Loader<string, DungeonRow | null>(async (names) => {
      const rows = await listDungeonsByNames(db, [...names]);
      const map = new Map(rows.map((r) => [r.name, r]));
      return names.map((name) => map.get(name) ?? null);
    }),
    dungeonById: new Loader<number, DungeonRow | null>(async (ids) => {
      const rows = await listDungeonsByIds(db, ids.map(Number));
      const map = new Map(rows.map((r) => [Number(r.id), r]));
      return ids.map((id) => map.get(Number(id)) ?? null);
    }, byId),
    buildShareLink: new Loader<string, BuildShareLink | null>(async (keys) => {
      const pairs = keys.map((key) => {
        const [userId, buildId] = splitPairKey(key);
        return { userId: Number(userId), buildId: Number(buildId) };
      });
      const rows = await listBuildShareLinksByPairs(db, pairs);
      const map = new Map(rows.map((r) => [pairKey(Number(r.userId), Number(r.buildId)), r]));
      return keys.map((key) => map.get(key) ?? null);
    }, { maxBatchSize: 45 }),
    announcementReads: new Loader<string, AnnouncementReadRow[]>(async (keys) => {
      const pairs = keys.map((key) => {
        const [tenant, announcementId] = splitPairKey(key);
        return { tenant: Number(tenant), announcementId: Number(announcementId) };
      });
      const rows = await listAnnouncementReadsByPairs(db, pairs);
      const grouped = new Map<string, AnnouncementReadRow[]>();
      for (const row of rows) {
        const key = pairKey(Number(row.tenant), Number(row.announcement_id));
        const list = grouped.get(key);
        if (list) list.push(row);
        else grouped.set(key, [row]);
      }
      return keys.map((key) => grouped.get(key) ?? []);
    }, { maxBatchSize: 45 }),
  };
}

/** The request's loader registry. Materialized on the Context at the
 * assembly edge (worker / MCP) so batched operations — whose context
 * is an Object.create child of the request Context — inherit the one
 * registry instead of forking it per operation. Plain-object test
 * contexts get a registry attached on first use. */
/* Write-side invalidation: mutations clear the keys they wrote so
 * same-request composition (payload fields, follow-up verdicts)
 * reads fresh rows. Clears are cheap and unconditional — clearing a
 * key nobody loaded is a no-op. */
export function invalidateTenant(loaders: Loaders, id?: number | null, slug?: string | null): void {
  if (id != null) loaders.tenantById.clear(Number(id));
  if (slug) loaders.tenantBySlug.clear(slug);
}
export function invalidateSetting(loaders: Loaders, tenant: number, key: string): void {
  loaders.setting.clear(pairKey(Number(tenant), key));
}

/** Live server nicknames for a set of Discord IDs in one guild:
 * resolves the bound Discord server through the setting loader,
 * then batch-loads nick snapshots through guildNick — a list of
 * cars/roster rows in one request coalesces into one setting read
 * plus one nick batch, never one query per person. Returns only
 * non-empty nicknames; callers fall back to their snapshot string
 * for anyone absent. Unbound guilds resolve to an empty map. */
export async function liveNicksForTenant(
  loaders: Loaders, tenantId: number, discordIds: readonly (string | null | undefined)[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const ids = [...new Set(discordIds.filter((d): d is string => !!d).map(String))];
  if (!ids.length || !tenantId) return out;
  const dgid = await loaders.setting.load(pairKey(Number(tenantId), 'discord_guild_id')).catch(() => '');
  if (!dgid) return out;
  const nicks = await Promise.all(
    ids.map((id) => loaders.guildNick.load(pairKey(dgid, id)).catch(() => '')),
  );
  ids.forEach((id, i) => { if (nicks[i]) out.set(id, nicks[i]); });
  return out;
}

export function loadersOf(ctx: Context): Loaders {
  if (!ctx.loaders) ctx.loaders = createLoaders(ctx.env.DB);
  return ctx.loaders;
}
