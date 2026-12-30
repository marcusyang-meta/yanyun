// P1 home boards acceptance: guild message board, damage board,
// platform announcement hot-update feed, combat AI review with
// deterministic fallback. Real D1 (Miniflare, migration-chain
// bootstrap incl. 0049), real yoga resolvers.
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { yoga } from '../src/graphql.ts';
import { viewerContextOf } from '../src/domains/platform/context.ts';
import { insertTenant } from '../src/domains/guilds/tenants.ts';
import { upsertUserOnLogin } from '../src/domains/identity/users.ts';
import { insertEncounter } from '../src/domains/groupings/combat-reports.ts';
import { aggregateDamageBoard } from '../src/domains/groupings/damage-board.ts';
import { combatReviewPackage, deterministicCombatReview, snapshotDeaths } from '../src/domains/groupings/combat-ai-review.ts';
import { insertPlatformAnnouncement } from '../src/domains/platform/announcements-feed.ts';
import { describe, it, expect, afterAll } from 'vitest';

const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } }',
  d1Databases: { DB: 'harness-p1-boards' },
}));
const db = await mf.getD1Database('DB');
{
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const { splitSqlStatements } = await import('../scripts/ci/schema-shape.mjs');
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
  const files = fs.readdirSync(dir).filter((f: string) => f.endsWith('.sql')).sort();
  for (const f of files) {
    for (const stmt of splitSqlStatements(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      await db.prepare(stmt).run();
    }
  }
}
afterAll(async () => { await mf.dispose(); });

const SLUG = 'p1guild';
const GID = await insertTenant(db, { slug: SLUG, guildName: 'P1测试百业', passwordHash: '' });
const uid1 = await upsertUserOnLogin(db, { discordId: 'p1u1', username: '甲', avatar: '', guildsJson: '[]', checkedAtSec: 1760000000 });
const uid2 = await upsertUserOnLogin(db, { discordId: 'p1u2', username: '乙', avatar: '', guildsJson: '[]', checkedAtSec: 1760000000 });
const user1 = { userId: uid1, discordId: 'p1u1', name: '甲', guilds: [] };
const user2 = { userId: uid2, discordId: 'p1u2', name: '乙', guilds: [] };

const snapshot = {
  version: 1, modelVersion: 1, source: 'events', bossName: '柏楚玉',
  startedAtMs: 1760000000000, durationMs: 120000, result: 'kill',
  teamTotal: 120000, teamDps: 1000,
  players: [
    { actorId: 'p1', name: '甲', member: null, total: 90000, dps: 750, activityPct: 95, rDamage: 0, rDps: 700, rShare: 0 },
    { actorId: 'p2', name: '乙', member: null, total: 30000, dps: 250, activityPct: 60, rDamage: 0, rDps: 240, rShare: 0 },
  ],
  skillTables: [], buffRows: [], casts: [], castsTruncated: false,
  overlayCastPoints: [], dpsSeries: [],
  quality: { eventCount: 2, unclosedIntervals: 0, orphanRefreshes: 0, orphanRemoves: 0, reappliedIntervals: 0, panelResets: 0 },
};
const encounter = await insertEncounter(db, {
  tenant: GID, eventId: 0, uploaderUserId: uid1, bossName: '柏楚玉',
  startedAtMs: snapshot.startedAtMs, durationMs: snapshot.durationMs,
  result: 'kill', source: 'events', formatVersion: 1, modelVersion: 1,
  status: 'parsed', lastError: '', snapshotJson: JSON.stringify(snapshot),
  actorMapJson: '[]', eventsJson: '', atSec: 1760000000,
}).catch(async () => {
  // event_id FK: seed a grouping row first if the chain enforces it.
  const { insertEvent } = await import('../src/domains/groupings/index.ts');
  const ev = await insertEvent(db, {
    tenant: GID, title: 'P1车', type: 'activity', status: 'completed',
    starts_at_utc: 1760000000, max_slots: 10, dungeon: '', creator_user_id: uid1,
  });
  return insertEncounter(db, {
    tenant: GID, eventId: ev.last_row_id, uploaderUserId: uid1, bossName: '柏楚玉',
    startedAtMs: snapshot.startedAtMs, durationMs: snapshot.durationMs,
    result: 'kill', source: 'events', formatVersion: 1, modelVersion: 1,
    status: 'parsed', lastError: '', snapshotJson: JSON.stringify(snapshot),
    actorMapJson: '[]', eventsJson: '', atSec: 1760000000,
  });
});

const env = { DB: db, SITE_URL: 'http://local' };
async function gql(query: string, user: any = null) {
  const ctx = {
    env, request: new Request('http://local/graphql'), user,
    vc: viewerContextOf(user), locale: 'zh-CN', browserLocale: 'zh-CN',
    tz: 'Asia/Shanghai', executionCtx: undefined,
  };
  const res = await yoga.fetch(new Request('http://local/graphql', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  }), ctx);
  return res.json();
}

describe('P1 home boards', () => {
  it('message board: post, list, author-only delete action', async () => {
    const posted = await gql(
      `mutation { postGuildMessage(slug: "${SLUG}", body: "今晚八点开车") { ok errorCode message { id authorName body deleteAction { messageId } } } }`,
      user1,
    );
    expect(posted.data.postGuildMessage.ok).toBe(true);
    expect(posted.data.postGuildMessage.message.authorName).toBe('甲');
    expect(posted.data.postGuildMessage.message.deleteAction).not.toBeNull();
    const id = posted.data.postGuildMessage.message.id;

    const asOther = await gql(
      `{ viewer { guild(slug: "${SLUG}") { messageBoard { messages { id body deleteAction { messageId } } } } } }`,
      user2,
    );
    const msgs = asOther.data.viewer.guild.messageBoard.messages;
    expect(msgs).toHaveLength(1);
    expect(msgs[0].deleteAction).toBeNull();

    const denied = await gql(
      `mutation { deleteGuildMessage(slug: "${SLUG}", id: "${id}") { ok errorCode } }`, user2,
    );
    expect(denied.data.deleteGuildMessage.ok).toBe(false);

    const anon = await gql(
      `mutation { postGuildMessage(slug: "${SLUG}", body: "x") { ok errorCode } }`, null,
    );
    expect(anon.data.postGuildMessage.ok).toBe(false);
    expect(anon.data.postGuildMessage.errorCode).toBe('loginRequired');
  });

  it('damage board aggregates imported encounters per boss', async () => {
    const r = await gql(
      `{ viewer { guild(slug: "${SLUG}") { damageBoard { entries { bossName bestTeamDps bestPlayerName bestPlayerDps encounterCount } } } } }`,
      user1,
    );
    const entries = r.data.viewer.guild.damageBoard.entries;
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      bossName: '柏楚玉', bestTeamDps: 1000, bestPlayerName: '甲', bestPlayerDps: 750,
    });
    expect(aggregateDamageBoard([])).toEqual([]);
  });

  it('announcement feed: version moves on post, authoring is admin-only', async () => {
    const before = await gql(`{ platformAnnouncements { version items { id } } }`, user1);
    expect(before.data.platformAnnouncements.version).toBe('empty');

    const denied = await gql(
      `mutation { postPlatformAnnouncement(title: "t", body: "b") { ok errorCode } }`, user1,
    );
    expect(denied.data.postPlatformAnnouncement.ok).toBe(false);
    expect(denied.data.postPlatformAnnouncement.errorCode).toBe('platformAdminRequired');

    await insertPlatformAnnouncement(db, {
      title: '维护通知', body: '今晚维护', level: 'important',
      authorUserId: uid1, at: 1760000000,
    });
    const after = await gql(`{ platformAnnouncements { version items { title level } } }`, null);
    expect(after.data.platformAnnouncements.version).not.toBe('empty');
    expect(after.data.platformAnnouncements.items[0].title).toBe('维护通知');
  });

  it('combat AI review falls back deterministically without AI binding', async () => {
    const r = await gql(
      `mutation { combatAiReview(slug: "${SLUG}", encounterId: "${encounter.id}") { ok errorCode review { source paragraphs } } }`,
      user1,
    );
    expect(r.data.combatAiReview.ok).toBe(true);
    expect(r.data.combatAiReview.review.source).toBe('deterministic-fallback');
    expect(r.data.combatAiReview.review.paragraphs.join('')).toContain('甲');
    expect(deterministicCombatReview(snapshot as any).length).toBeGreaterThan(0);
  });

  it('review package carries real deaths, legacy snapshots stay unknown', () => {
    const counted = {
      ...snapshot, deaths: 3,
      players: [
        { ...snapshot.players[0], deaths: 2 },
        { ...snapshot.players[1], deaths: 1 },
      ],
    };
    const pkg = combatReviewPackage(counted as any);
    expect(pkg.deaths).toBe(3);
    expect(pkg.missing).not.toContain('deaths');
    expect(pkg.players.map((p) => p.deaths)).toEqual([2, 1]);
    expect(deterministicCombatReview(counted as any).join('')).toContain('死亡 3 次');

    const clean = { ...counted, deaths: 0, players: counted.players.map((p) => ({ ...p, deaths: 0 })) };
    expect(combatReviewPackage(clean as any).deaths).toBe(0);
    expect(deterministicCombatReview(clean as any).join('')).toContain('无死亡');

    // Legacy snapshot (stored before death counting): unknown,
    // never a fabricated zero, and no death claim in the fallback.
    expect(snapshotDeaths(snapshot as any)).toBeNull();
    const legacy = combatReviewPackage(snapshot as any);
    expect(legacy.deaths).toBeNull();
    expect(legacy.missing).toContain('deaths');
    expect(deterministicCombatReview(snapshot as any).join('')).not.toContain('死亡');
  });
});
