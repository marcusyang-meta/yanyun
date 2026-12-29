// Baishang / Dushan dex backfill acceptance: the one-off insert of
// the next tier — 白裳殁天狼 (10-player, 离思赋 / 萧翰） and
// 笃山衔蝉 (5-player, 笃墨蝎 / 御猫大王） — into the boss
// compendium, behind the platform-admin gate, following the Kunpeng
// precedent (kunpeng-backfill.test.ts).
//   - The service is idempotent and dryRun-safe: a dry run reports
//     the full would-be effect and writes nothing; a real run
//     creates exactly two dungeons and four bosses; a repeat run
//     creates nothing and flips nothing.
//   - Both is_current switches ride along: 鲲鹏图千山 (size-10
//     holder) and 霜催落月 (size-5 holder), seeded in their
//     production shape, are cleared in the same run.
//   - Field rulings: version intl-v2.6, level 100, season S6, and
//     the V2.6 category on both rows (the in-game category name is
//     unconfirmed; the tier belongs under 2.6, not the S5 传薪
//     heading — user ruling 2026-12-28). The header version label
//     advances to 国际服 V2.6(1月7日上线) in the same run, seeded
//     here with the stale V2.5 production label; the current
//     category derives from the version code.
//   - Guide text is the frozen researched draft plus the talent
//     sections topped up from Bilibili talent-panel frames /
//     narration (2026-12-28): six talent rows per boss, the
//     panel-verbatim ones carrying the (视频确认) marker the
//     parser turns into verified=true （离思赋 4/6 verified,
//     萧翰 6/6, 笃墨蝎 3/6, 御猫大王 6/6; the rest state the
//     exact condition was not panel-verified and give only the
//     how-to), and the boss talent field stays empty. Structured
//     counts are the baseline for the inserted text: 离思赋 10
//     mechanics / 6 talents / 9 shouts, 萧翰 9/6/8, 笃墨蝎
//     6/6/4, 御猫大王 5/6/3 (the 说明 section counts as one
//     mechanics entry).
//   - The mutation re-evaluates the gate (non-admins are denied and
//     write nothing), audits with the acting admin's user ID, and a
//     real run materializes the structured columns in the same
//     action (chained guide migration).
// Real D1 (Miniflare, migration-chain bootstrap), real yoga + real
// resolvers (kunpeng-backfill.test.ts pattern).
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { describe, it, expect } from 'vitest';
import { yoga } from '../src/graphql.ts';
import {
  runBaishangDushanDexBackfill, runBossGuideStructuredMigration,
  runKunpengDexBackfill,
} from '../src/domains/platform/admin-backfills.ts';
import { getSettingValue, setSettingValue } from '../src/domains/guilds/index.ts';
import {
  getDungeonByName, insertDungeonDex, updateDungeonFields, countDungeons,
  getBossById, listBossesFullByDungeon, countBosses,
} from '../src/domains/dex/index.ts';
import { parseGuideStructured } from '../src/domains/dex/graphql.ts';
import { listHubAuditPage } from '../src/domains/platform/hub-audit.ts';
import { upsertUserOnLogin } from '../src/domains/identity/users.ts';

const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } }',
  d1Databases: { DB: 'harness-baishang-dushan-backfill' },
}));
const db = await mf.getD1Database('DB');
{
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const { splitSqlStatements } = await import('../scripts/ci/schema-shape.mjs');
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    for (const stmt of splitSqlStatements(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      await db.prepare(stmt).run();
    }
  }
  console.log('[baishang-dushan-backfill] bootstrapped from migration chain:', files.join(', '));
}

/* ---------- fixtures ---------- */
// The previous current holders, in their production shape
// (verified 2026-12-28).
const kunpengMeta = await insertDungeonDex(db, { name: '鲲鹏图千山', size: 10, season: 'S5', category: '传薪', level: 100 });
await updateDungeonFields(db, kunpengMeta.last_row_id, { version: 'intl-v2.4', sort_order: 9, is_current: 1 });
const shuangcuiMeta = await insertDungeonDex(db, { name: '霜催落月', size: 5, season: 'S5', category: '传薪', level: 100 });
await updateDungeonFields(db, shuangcuiMeta.last_row_id, { version: 'intl-v2.4', sort_order: 11, is_current: 1 });
// The stale hand-written header label production carried into the
// S6 rotation; the tier backfill must advance it automatically.
await setSettingValue(db, 0, 'game_version', '国际服 V2.5(12月10日上线)');

const ADMIN_UID = await upsertUserOnLogin(db, { discordId: 'BADMIN1', username: '超管丁', avatar: '', guildsJson: '[]', checkedAtSec: 1760000000 });
const PLAIN_UID = await upsertUserOnLogin(db, { discordId: 'BUSER1', username: '路人丁', avatar: '', guildsJson: '[]', checkedAtSec: 1760000000 });
const env = { DB: db, PLATFORM_ADMIN_DISCORD_IDS: 'BADMIN1' };
const adminUser = { userId: ADMIN_UID, discordId: 'BADMIN1', name: '超管丁', guilds: [] as string[] };
const plainUser = { userId: PLAIN_UID, discordId: 'BUSER1', name: '路人丁', guilds: [] as string[] };

const MUT = `mutation($dryRun: Boolean!) {
  platformAdminBackfillBaishangDushanDex(dryRun: $dryRun) {
    ok error errorCode dryRun dungeonsCreated bossesCreated previousCurrentsCleared
    versionLabel versionLabelUpdated
    dungeons { name created previousCurrentCleared }
    bosses { id name dungeon created guideWritten mechanics talents shouts }
  }
}`;
async function gql(query: string, variables: Record<string, unknown> = {}, user: unknown = adminUser) {
  const ctx = {
    env, request: new Request('http://local/graphql'), user,
    locale: 'zh-CN', browserLocale: 'zh-CN', tz: 'Asia/Shanghai',
    executionCtx: { waitUntil() {} },
  };
  const res = await yoga.fetch(new Request('http://local/graphql', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  }), ctx);
  return res.json();
}
const runMutation = (dryRun: boolean, user: unknown = adminUser) => gql(MUT, { dryRun }, user);

const EXPECTED_COUNTS: Record<string, [number, number, number]> = {
  '离思赋': [10, 6, 9],
  '萧翰': [9, 6, 8],
  '笃墨蝎': [6, 6, 4],
  '御猫大王': [5, 6, 3],
};
// Panel-verbatim (视频确认) rows per boss; the remainder state
// the exact condition was not panel-verified.
const EXPECTED_VERIFIED: Record<string, number> = {
  '离思赋': 4,
  '萧翰': 6,
  '笃墨蝎': 3,
  '御猫大王': 6,
};

describe('baishang/dushan dex backfill', () => {
  it('mutation denies non-admins and writes nothing', async () => {
    for (const user of [null, plainUser]) {
      const res = await runMutation(false, user);
      const p = res.data.platformAdminBackfillBaishangDushanDex;
      expect(p.ok).toBe(false);
      expect(p.errorCode).toBe('platformAdminRequired');
      expect(p.dungeonsCreated).toBe(0);
      expect(p.bossesCreated).toBe(0);
    }
    expect(await countDungeons(db)).toBe(2);
    expect(await countBosses(db)).toBe(0);
  });

  it('service dryRun reports the full effect and writes nothing', async () => {
    const report = await runBaishangDushanDexBackfill(db, true);
    expect(report.dryRun).toBe(true);
    expect(report.dungeonsCreated).toBe(2);
    expect(report.bossesCreated).toBe(4);
    expect(report.previousCurrentsCleared).toBe(2);
    expect(report.dungeons).toEqual([
      { name: '白裳殁天狼', created: true, previousCurrentCleared: true },
      { name: '笃山衔蝉', created: true, previousCurrentCleared: true },
    ]);
    for (const boss of report.bosses) {
      expect(boss.created).toBe(true);
      expect(boss.guideWritten).toBe(true);
      expect(boss.id).toBeNull();
      expect([boss.mechanics, boss.talents, boss.shouts]).toEqual(EXPECTED_COUNTS[boss.name]);
    }
    expect(await countDungeons(db)).toBe(2);
    expect(await countBosses(db)).toBe(0);
    expect((await getDungeonByName(db, '鲲鹏图千山'))?.is_current).toBe(1);
    expect((await getDungeonByName(db, '霜催落月'))?.is_current).toBe(1);
    // Dry run reports the label it would write, writes nothing.
    expect(report.versionLabel).toBe('国际服 V2.6(1月7日上线)');
    expect(report.versionLabelUpdated).toBe(true);
    expect(await getSettingValue(db, 0, 'game_version')).toBe('国际服 V2.5(12月10日上线)');
  });

  it('mutation dryRun (admin) is ok and still writes nothing', async () => {
    const res = await runMutation(true);
    const p = res.data.platformAdminBackfillBaishangDushanDex;
    expect(res.errors).toBeUndefined();
    expect(p.ok).toBe(true);
    expect(p.dungeonsCreated).toBe(2);
    expect(p.bossesCreated).toBe(4);
    expect(await countDungeons(db)).toBe(2);
    expect(await countBosses(db)).toBe(0);
  });

  it('mutation real run creates both dungeons, four bosses, the current switches, structured columns and an audit row', async () => {
    const res = await runMutation(false);
    const p = res.data.platformAdminBackfillBaishangDushanDex;
    expect(res.errors).toBeUndefined();
    expect(p.ok).toBe(true);
    expect(p.dryRun).toBe(false);
    expect(p.dungeonsCreated).toBe(2);
    expect(p.bossesCreated).toBe(4);
    expect(p.previousCurrentsCleared).toBe(2);
    // The tier rotation advances the header label in the same run.
    expect(p.versionLabel).toBe('国际服 V2.6(1月7日上线)');
    expect(p.versionLabelUpdated).toBe(true);
    expect(await getSettingValue(db, 0, 'game_version')).toBe('国际服 V2.6(1月7日上线)');
    for (const boss of p.bosses) {
      expect(boss.id).toBeGreaterThan(0);
      expect([boss.mechanics, boss.talents, boss.shouts]).toEqual(EXPECTED_COUNTS[boss.name]);
    }

    const baishang = await getDungeonByName(db, '白裳殁天狼');
    expect(baishang).toMatchObject({
      size: 10, season: 'S6', category: 'V2.6', level: 100,
      version: 'intl-v2.6', sort_order: 10, is_current: 1,
    });
    const dushan = await getDungeonByName(db, '笃山衔蝉');
    expect(dushan).toMatchObject({
      size: 5, season: 'S6', category: 'V2.6', level: 100,
      version: 'intl-v2.6', sort_order: 12, is_current: 1,
    });
    expect((await getDungeonByName(db, '鲲鹏图千山'))?.is_current).toBe(0);
    expect((await getDungeonByName(db, '霜催落月'))?.is_current).toBe(0);
    expect(await countDungeons(db)).toBe(4);

    const expectedBosses = [
      { dungeon: '白裳殁天狼', name: '离思赋', sortOrder: 68, source: '侠境·白裳殁天狼(100级)' },
      { dungeon: '白裳殁天狼', name: '萧翰', sortOrder: 69, source: '侠境·白裳殁天狼(100级)' },
      { dungeon: '笃山衔蝉', name: '笃墨蝎', sortOrder: 70, source: '侠境·笃山衔蝉(100级)' },
      { dungeon: '笃山衔蝉', name: '御猫大王', sortOrder: 71, source: '侠境·笃山衔蝉(100级)' },
    ];
    for (const expected of expectedBosses) {
      const bosses = await listBossesFullByDungeon(db, expected.dungeon);
      const boss = bosses.find((b) => b.name === expected.name)!;
      expect(boss).toBeTruthy();
      expect(boss.sort_order).toBe(expected.sortOrder);
      expect(boss.source).toBe(expected.source);
      // The three-line talent field stays empty until the client
      // confirms it for this season; the six talent rows come from
      // the Bilibili panel frames cited in the guide intro.
      expect(boss.talent).toBe('');
      expect(boss.note).not.toBe('');
      expect(boss.guide).not.toContain('未查到原文');
      expect(boss.guide).not.toContain('天赋条目未查到带编号的攻略口径');
      expect(boss.guide).toContain('【天赋·逐条说明】');
      const talents = parseGuideStructured(boss.guide).talents;
      expect(talents.map((t) => t.code))
        .toEqual(['1-1', '1-2', '1-3', '2-1', '2-2', '2-3']);
      expect(talents.filter((t) => t.verified).length)
        .toBe(EXPECTED_VERIFIED[expected.name]);
      for (const t of talents) {
        // The marker is stripped from the rendered text, and
        // unverified rows say so instead of inventing a condition.
        expect(t.description).not.toContain('视频确认');
        if (!t.verified) expect(t.description).toContain('未逐字核对');
      }
      // Structured columns materialized by the chained migration.
      const row = await getBossById(db, boss.id);
      const counts = EXPECTED_COUNTS[expected.name];
      expect(JSON.parse(row!.mechanics_json!).length).toBe(counts[0]);
      expect(JSON.parse(row!.talents_json!).length).toBe(counts[1]);
      expect(JSON.parse(row!.shouts_json!).length).toBe(counts[2]);
    }
    expect(await countBosses(db)).toBe(4);

    // Audit: the acting admin's real user ID, never a generic actor.
    const page = await listHubAuditPage(db, { limit: 50 });
    const entry = page.entries.find((e) => e.action === 'backfill.baishang_dushan_dex');
    expect(entry).toBeTruthy();
    expect(String(entry!.actor)).toBe(String(ADMIN_UID));
  });

  it('dex page shows the new tier as current under the V2.6 category', async () => {
    const res = await gql(`query {
      dexPage {
        currentVersion
        current { name version bosses { name } }
        past { name }
        categories { category season seasonName isCurrent dungeons { name } }
      }
    }`, {}, null);
    expect(res.errors).toBeUndefined();
    const dex = res.data.dexPage;
    expect(dex.currentVersion).toBe('国际服 V2.6(1月7日上线)');
    // Current/past follows the version code derived from the newest
    // dungeon row (intl-v2.6 after the insert).
    expect(dex.current.map((d: { name: string }) => d.name).sort())
      .toEqual(['白裳殁天狼', '笃山衔蝉']);
    expect(dex.past.map((d: { name: string }) => d.name).sort())
      .toEqual(['霜催落月', '鲲鹏图千山']);
    // The S6 tier sits under its own V2.6 category (current,
    // derived from the version code); 传薪 is now a past category
    // holding only the S5 holders.
    expect(dex.categories[0].category).toBe('V2.6');
    const v26 = dex.categories.find((c: { category: string }) => c.category === 'V2.6');
    expect(v26).toMatchObject({ season: 'S6', seasonName: 'V2.6', isCurrent: true });
    expect(v26.dungeons.map((d: { name: string }) => d.name).sort())
      .toEqual(['白裳殁天狼', '笃山衔蝉']);
    const chuanxin = dex.categories.find((c: { category: string }) => c.category === '传薪');
    expect(chuanxin).toMatchObject({ season: 'S5', seasonName: 'Ever Aflame', isCurrent: false });
    expect(chuanxin.dungeons.map((d: { name: string }) => d.name).sort())
      .toEqual(['霜催落月', '鲲鹏图千山']);
    const baishang = dex.current.find((d: { name: string }) => d.name === '白裳殁天狼');
    expect(baishang.bosses.map((b: { name: string }) => b.name)).toEqual(['离思赋', '萧翰']);
  });

  it('repeat runs create nothing and flip nothing (idempotent)', async () => {
    const report = await runBaishangDushanDexBackfill(db, false);
    expect(report.dungeonsCreated).toBe(0);
    expect(report.bossesCreated).toBe(0);
    expect(report.previousCurrentsCleared).toBe(0);
    for (const boss of report.bosses) {
      expect(boss.created).toBe(false);
      expect(boss.guideWritten).toBe(false);
      expect(boss.id).toBeGreaterThan(0);
    }
    expect(await countDungeons(db)).toBe(4);
    expect(await countBosses(db)).toBe(4);
    expect((await getDungeonByName(db, '白裳殁天狼'))?.is_current).toBe(1);
    expect((await getDungeonByName(db, '笃山衔蝉'))?.is_current).toBe(1);
    // Same-version richer label is kept, not rewritten.
    expect(report.versionLabelUpdated).toBe(false);
    expect(await getSettingValue(db, 0, 'game_version')).toBe('国际服 V2.6(1月7日上线)');
    // The structured migration stays a pure function of guide text.
    const again = await runBossGuideStructuredMigration(db);
    for (const [name, counts] of Object.entries(EXPECTED_COUNTS)) {
      const entry = again.migrated.find((m) => m.name === name)!;
      expect([entry.mechanics, entry.talents, entry.shouts]).toEqual(counts);
    }
  });

  it('rows inserted under the old category converge on re-run', async () => {
    // Production shape before the category ruling: S6 rows sitting
    // under 传薪. A backfill re-run converges them to V2.6.
    for (const name of ['白裳殁天狼', '笃山衔蝉']) {
      const row = await getDungeonByName(db, name);
      await updateDungeonFields(db, row!.id, { category: '传薪' });
    }
    await runBaishangDushanDexBackfill(db, false);
    for (const name of ['白裳殁天狼', '笃山衔蝉']) {
      expect((await getDungeonByName(db, name))?.category).toBe('V2.6');
    }
  });

  it('re-running an older tier never downgrades the label', async () => {
    const report = await runKunpengDexBackfill(db, false);
    expect(report.versionLabel).toBe('国际服 V2.3');
    expect(report.versionLabelUpdated).toBe(false);
    expect(await getSettingValue(db, 0, 'game_version')).toBe('国际服 V2.6(1月7日上线)');
  });
});
