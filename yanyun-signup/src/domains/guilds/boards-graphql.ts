/* P1 home boards GraphQL: guild message board, damage board,
 * platform announcement hot-update feed, combat AI review.
 *
 * Permission by response type, as everywhere: Guild.messageBoard
 * and Guild.damageBoard exist only on the member-only Guild type;
 * a message's deleteAction is present only for its author, a
 * guild admin, or a platform admin. Mutations re-verify the same
 * verdicts server-side. Announcement authoring is platform-admin
 * only; the feed read is public platform notices. Data fields
 * only — client copy stays with the clients that render these
 * (overlay/web shells compose their own labels from data). */
import type { Context } from '../platform/context.ts';
import {
  ShellBase, PayloadBase, getGuildAccess, getGuildAdminAccess, rateLimitGql,
} from '../platform/graphql-base.ts';
import { loadersOf } from '../platform/loaders.ts';
import { isPlatformAdmin } from '../platform/admin-gate.ts';
import {
  listPlatformAnnouncements, insertPlatformAnnouncement,
  deletePlatformAnnouncement, announcementFeedVersion,
  ANNOUNCEMENT_MAX_TITLE, ANNOUNCEMENT_MAX_BODY, ANNOUNCEMENT_LEVELS,
} from '../platform/announcements-feed.ts';
import type { PlatformAnnouncementRow } from '../platform/announcements-feed.ts';
import {
  listGuildMessages, insertGuildMessage, getGuildMessage,
  deleteGuildMessage, MESSAGE_MAX_BODY,
} from './message-board.ts';
import type { GuildMessageRow } from './message-board.ts';
import { computeDamageBoard } from '../groupings/damage-board.ts';
import type { DamageBoardEntry } from '../groupings/damage-board.ts';
import { getEncounterById } from '../groupings/combat-reports.ts';
import { combatAiReview } from '../groupings/combat-ai-review.ts';
import type { CombatSnapshot } from '../groupings/combat-aggregate.ts';

/* ---------------- message board ---------------- */

export class GuildMessageDeleteActionShell extends ShellBase {
  __typename = 'GuildMessageDeleteAction';
  genMessageId(){ return String(this.data.id); }
}

export class GuildMessageShell extends ShellBase {
  get m(): GuildMessageRow & { canDelete: boolean } { return this.data; }
  genId(){ return String(this.m.id); }
  genAuthorName(){ return this.m.author_name; }
  genBody(){ return this.m.body; }
  genCreatedAt(){ return this.m.created_at; }
  genDeleteAction(){
    return this.m.canDelete ? new GuildMessageDeleteActionShell(this.ctx, this.m) : null;
  }
}

export class GuildMessageBoardShell extends ShellBase {
  __typename = 'GuildMessageBoard';
  genMessages(){
    return this.memo('messages', async () => {
      const tenant = this.data.tenant as number;
      const rows = await listGuildMessages(this.db, tenant).catch(() => []);
      const me = this.ctx.user?.userId;
      let admin = false;
      if (me && rows.some((r) => r.author_user_id !== me)) {
        const [guildAdmin, platformAdmin] = await Promise.all([
          getGuildAdminAccess(this.db, this.ctx.user, this.data.slug, this.ctx.request, this.vc, undefined, loadersOf(this.ctx)).catch(() => null),
          isPlatformAdmin(this.ctx.env, String(me)).catch(() => false),
        ]);
        admin = !!(guildAdmin?.isAdmin || platformAdmin);
      }
      return rows.map((r) => new GuildMessageShell(this.ctx, {
        ...r, canDelete: !!me && (r.author_user_id === me || admin),
      }));
    });
  }
}

export class GuildMessagePayloadShell extends PayloadBase {
  __typename = 'GuildMessagePayload';
  genMessage(){
    return this.data.message
      ? new GuildMessageShell(this.ctx, { ...this.data.message, canDelete: true })
      : null;
  }
}

/* ---------------- damage board ---------------- */

export class DamageBoardEntryShell extends ShellBase {
  get e(): DamageBoardEntry { return this.data; }
  genBossName(){ return this.e.bossName; }
  genBestTeamDps(){ return this.e.bestTeamDps; }
  genBestPlayerName(){ return this.e.bestPlayerName; }
  genBestPlayerDps(){ return this.e.bestPlayerDps; }
  genEncounterId(){ return String(this.e.encounterId); }
  genDurationMs(){ return this.e.durationMs; }
  genResult(){ return this.e.result; }
  genStartedAtMs(){ return this.e.startedAtMs; }
  genEncounterCount(){ return this.e.encounterCount; }
}

export class GuildDamageBoardShell extends ShellBase {
  __typename = 'GuildDamageBoard';
  genEntries(){
    return this.memo('entries', async () => {
      const entries = await computeDamageBoard(this.db, this.data.tenant as number).catch(() => []);
      return entries.map((e) => new DamageBoardEntryShell(this.ctx, e));
    });
  }
}

/* ---------------- platform announcements ---------------- */

export class PlatformAnnouncementShell extends ShellBase {
  get a(): PlatformAnnouncementRow { return this.data; }
  genId(){ return String(this.a.id); }
  genTitle(){ return this.a.title; }
  genBody(){ return this.a.body; }
  genLevel(){ return this.a.level; }
  genCreatedAt(){ return this.a.created_at; }
  genUpdatedAt(){ return this.a.updated_at; }
}

export class PlatformAnnouncementFeedShell extends ShellBase {
  __typename = 'PlatformAnnouncementFeed';
  genVersion(){ return this.data.version; }
  genItems(){
    return (this.data.rows as PlatformAnnouncementRow[])
      .map((r) => new PlatformAnnouncementShell(this.ctx, r));
  }
}

export class PlatformAnnouncementPayloadShell extends PayloadBase {
  __typename = 'PlatformAnnouncementPayload';
  genAnnouncement(){
    return this.data.announcement
      ? new PlatformAnnouncementShell(this.ctx, this.data.announcement)
      : null;
  }
}

export async function platformAnnouncementFeed(ctx: Context) {
  const rows = await listPlatformAnnouncements(ctx.env.DB).catch(() => []);
  return new PlatformAnnouncementFeedShell(ctx, {
    rows, version: announcementFeedVersion(rows),
  });
}

/* ---------------- combat AI review ---------------- */

export class CombatAiReviewShell extends ShellBase {
  __typename = 'CombatAiReview';
  genSource(){ return this.data.source; }
  genParagraphs(){ return this.data.paragraphs; }
  genEncounterId(){ return String(this.data.encounterId); }
}

export class CombatAiReviewPayloadShell extends PayloadBase {
  __typename = 'CombatAiReviewPayload';
  genReview(){
    return this.data.review ? new CombatAiReviewShell(this.ctx, this.data.review) : null;
  }
}

/* ---------------- mutations ---------------- */

async function guildWriteAccess(ctx: Context, slug: string) {
  if (!ctx.user) return { errorCode: 'loginRequired' as const, access: null };
  const access = await getGuildAccess(
    ctx.env.DB, ctx.user, slug, ctx.request, undefined, loadersOf(ctx),
  ).catch(() => null);
  if (!access?.exists) return { errorCode: 'guildNotFound' as const, access: null };
  if (!access.canView) return { errorCode: 'memberOnly' as const, access: null };
  return { errorCode: null, access };
}

export const boardsResolvers = {
  Query: {
    platformAnnouncements: (_: unknown, __: unknown, ctx: Context) => platformAnnouncementFeed(ctx),
  },
  Mutation: {
    postGuildMessage: async (_: unknown, { slug, body }: { slug: string; body: string }, ctx: Context) => {
      const text = String(body || '').trim();
      if (!text || text.length > MESSAGE_MAX_BODY) {
        return new GuildMessagePayloadShell(ctx, { ok: false, errorCode: 'memberOnly' });
      }
      if (!rateLimitGql(`mut:message:${ctx.user?.userId || 'anon'}`, 20)) {
        return new GuildMessagePayloadShell(ctx, { ok: false, errorCode: 'rateLimited' });
      }
      const { errorCode, access } = await guildWriteAccess(ctx, String(slug || ''));
      if (errorCode || !access) return new GuildMessagePayloadShell(ctx, { ok: false, errorCode });
      const message = await insertGuildMessage(ctx.env.DB, {
        tenant: access.tenant.id,
        authorUserId: ctx.user!.userId,
        authorName: ctx.user!.name || '',
        body: text,
        createdAt: Math.floor(Date.now() / 1000),
      });
      return new GuildMessagePayloadShell(ctx, { ok: true, message });
    },

    deleteGuildMessage: async (_: unknown, { slug, id }: { slug: string; id: string }, ctx: Context) => {
      const { errorCode, access } = await guildWriteAccess(ctx, String(slug || ''));
      if (errorCode || !access) return new GuildMessagePayloadShell(ctx, { ok: false, errorCode });
      const row = await getGuildMessage(ctx.env.DB, access.tenant.id, Number(id)).catch(() => null);
      if (!row) return new GuildMessagePayloadShell(ctx, { ok: false, errorCode: 'guildNotFound' });
      let allowed = row.author_user_id === ctx.user!.userId;
      if (!allowed) {
        const [guildAdmin, platformAdmin] = await Promise.all([
          getGuildAdminAccess(ctx.env.DB, ctx.user, String(slug), ctx.request, undefined, undefined, loadersOf(ctx)).catch(() => null),
          isPlatformAdmin(ctx.env, String(ctx.user!.userId)).catch(() => false),
        ]);
        allowed = !!(guildAdmin?.isAdmin || platformAdmin);
      }
      if (!allowed) return new GuildMessagePayloadShell(ctx, { ok: false, errorCode: 'memberOnly' });
      await deleteGuildMessage(ctx.env.DB, access.tenant.id, row.id);
      return new GuildMessagePayloadShell(ctx, { ok: true });
    },

    postPlatformAnnouncement: async (_: unknown, { title, body, level }: { title: string; body: string; level?: string }, ctx: Context) => {
      if (!ctx.user) return new PlatformAnnouncementPayloadShell(ctx, { ok: false, errorCode: 'loginRequired' });
      const admin = await isPlatformAdmin(ctx.env, String(ctx.user.userId)).catch(() => false);
      if (!admin) return new PlatformAnnouncementPayloadShell(ctx, { ok: false, errorCode: 'platformAdminRequired' });
      const t = String(title || '').trim();
      const b = String(body || '').trim();
      const lv = (ANNOUNCEMENT_LEVELS as readonly string[]).includes(String(level)) ? String(level) : 'info';
      if (!t || t.length > ANNOUNCEMENT_MAX_TITLE || !b || b.length > ANNOUNCEMENT_MAX_BODY) {
        return new PlatformAnnouncementPayloadShell(ctx, { ok: false, errorCode: 'platformAdminRequired' });
      }
      const announcement = await insertPlatformAnnouncement(ctx.env.DB, {
        title: t, body: b, level: lv,
        authorUserId: ctx.user.userId, at: Math.floor(Date.now() / 1000),
      });
      return new PlatformAnnouncementPayloadShell(ctx, { ok: true, announcement });
    },

    deletePlatformAnnouncement: async (_: unknown, { id }: { id: string }, ctx: Context) => {
      if (!ctx.user) return new PlatformAnnouncementPayloadShell(ctx, { ok: false, errorCode: 'loginRequired' });
      const admin = await isPlatformAdmin(ctx.env, String(ctx.user.userId)).catch(() => false);
      if (!admin) return new PlatformAnnouncementPayloadShell(ctx, { ok: false, errorCode: 'platformAdminRequired' });
      await deletePlatformAnnouncement(ctx.env.DB, Number(id));
      return new PlatformAnnouncementPayloadShell(ctx, { ok: true });
    },

    combatAiReview: async (_: unknown, { slug, encounterId }: { slug: string; encounterId: string }, ctx: Context) => {
      const { errorCode, access } = await guildWriteAccess(ctx, String(slug || ''));
      if (errorCode || !access) return new CombatAiReviewPayloadShell(ctx, { ok: false, errorCode });
      if (!rateLimitGql(`mut:combat-review:${ctx.user!.userId}`, 10)) {
        return new CombatAiReviewPayloadShell(ctx, { ok: false, errorCode: 'rateLimited' });
      }
      const row = await getEncounterById(ctx.env.DB, Number(encounterId)).catch(() => null);
      if (!row || row.tenant !== access.tenant.id || row.status !== 'parsed') {
        return new CombatAiReviewPayloadShell(ctx, { ok: false, errorCode: 'guildNotFound' });
      }
      let snap: CombatSnapshot | null = null;
      try { snap = JSON.parse(row.snapshot_json) as CombatSnapshot; } catch { snap = null; }
      if (!snap) return new CombatAiReviewPayloadShell(ctx, { ok: false, errorCode: 'guildNotFound' });
      const review = await combatAiReview(ctx.env, snap);
      return new CombatAiReviewPayloadShell(ctx, {
        ok: true, review: { ...review, encounterId: row.id },
      });
    },
  },
  types: {
    GuildMessageBoard: { messages: (p: GuildMessageBoardShell) => p.genMessages() },
    GuildMessage: {
      id: (p: GuildMessageShell) => p.genId(),
      authorName: (p: GuildMessageShell) => p.genAuthorName(),
      body: (p: GuildMessageShell) => p.genBody(),
      createdAt: (p: GuildMessageShell) => p.genCreatedAt(),
      deleteAction: (p: GuildMessageShell) => p.genDeleteAction(),
    },
    GuildMessageDeleteAction: { messageId: (p: GuildMessageDeleteActionShell) => p.genMessageId() },
    GuildMessagePayload: {
      ok: (p: GuildMessagePayloadShell) => p.genOk(),
      error: (p: GuildMessagePayloadShell) => p.genError(),
      errorCode: (p: GuildMessagePayloadShell) => p.genErrorCode(),
      message: (p: GuildMessagePayloadShell) => p.genMessage(),
    },
    GuildDamageBoard: { entries: (p: GuildDamageBoardShell) => p.genEntries() },
    DamageBoardEntry: {
      bossName: (p: DamageBoardEntryShell) => p.genBossName(),
      bestTeamDps: (p: DamageBoardEntryShell) => p.genBestTeamDps(),
      bestPlayerName: (p: DamageBoardEntryShell) => p.genBestPlayerName(),
      bestPlayerDps: (p: DamageBoardEntryShell) => p.genBestPlayerDps(),
      encounterId: (p: DamageBoardEntryShell) => p.genEncounterId(),
      durationMs: (p: DamageBoardEntryShell) => p.genDurationMs(),
      result: (p: DamageBoardEntryShell) => p.genResult(),
      startedAtMs: (p: DamageBoardEntryShell) => p.genStartedAtMs(),
      encounterCount: (p: DamageBoardEntryShell) => p.genEncounterCount(),
    },
    PlatformAnnouncementFeed: {
      version: (p: PlatformAnnouncementFeedShell) => p.genVersion(),
      items: (p: PlatformAnnouncementFeedShell) => p.genItems(),
    },
    PlatformAnnouncement: {
      id: (p: PlatformAnnouncementShell) => p.genId(),
      title: (p: PlatformAnnouncementShell) => p.genTitle(),
      body: (p: PlatformAnnouncementShell) => p.genBody(),
      level: (p: PlatformAnnouncementShell) => p.genLevel(),
      createdAt: (p: PlatformAnnouncementShell) => p.genCreatedAt(),
      updatedAt: (p: PlatformAnnouncementShell) => p.genUpdatedAt(),
    },
    PlatformAnnouncementPayload: {
      ok: (p: PlatformAnnouncementPayloadShell) => p.genOk(),
      error: (p: PlatformAnnouncementPayloadShell) => p.genError(),
      errorCode: (p: PlatformAnnouncementPayloadShell) => p.genErrorCode(),
      announcement: (p: PlatformAnnouncementPayloadShell) => p.genAnnouncement(),
    },
    CombatAiReview: {
      source: (p: CombatAiReviewShell) => p.genSource(),
      paragraphs: (p: CombatAiReviewShell) => p.genParagraphs(),
      encounterId: (p: CombatAiReviewShell) => p.genEncounterId(),
    },
    CombatAiReviewPayload: {
      ok: (p: CombatAiReviewPayloadShell) => p.genOk(),
      error: (p: CombatAiReviewPayloadShell) => p.genError(),
      errorCode: (p: CombatAiReviewPayloadShell) => p.genErrorCode(),
      review: (p: CombatAiReviewPayloadShell) => p.genReview(),
    },
  },
};
