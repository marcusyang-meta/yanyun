// Legacy-surface tier alignment (DESIGN §8): P1 attendance stats
// at T1, P7 smart reminders and P22 OG customization at T2, P21
// de-branding and P24 the platform subdomain at T3. These
// surfaces launched before tiers existed and used to consult the
// any-premium premiumGate, which locked every tiered guild out
// of surfaces its tier includes. The contract pinned here:
//   - paygate OFF: every guild keeps today's full behavior
//     (stats full, writes open, stored branding/OG honored,
//     subdomain resolves on the platform switch alone, reminder
//     beats run as stored) — zero footprint until launch;
//   - paygate ON: a guild below a surface's tier is locked on
//     exactly that surface (Locked variant / premiumRequired /
//     presentation fallback / plain-404 subdomain / basic single
//     reminder beat), a guild at or above it is fully open, and
//     the legacy premium plan reads as tier 3 everywhere;
//   - the white-label halves fall back independently: T2 keeps
//     OG customization while branding returns, and a T2 admin
//     can save OG settings from the form carrying the frozen
//     branding toggle (unchanged fields need no tier), while
//     changing the toggle itself refuses and applies nothing.
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { describe, it, expect, afterAll } from 'vitest';
import { yoga } from '../src/graphql.ts';
import { OMNISCIENT_VIEWER } from '../src/domains/platform/context.ts';
import { insertTenant } from '../src/domains/guilds/tenants.ts';
import { setSettingValue } from '../src/domains/guilds/settings.ts';
import {
  grantTierManual, grantPremiumManual, revokePremium,
  setPaygateEnabled, legacyTierGateLocked,
} from '../src/domains/platform/billing-service.ts';
import {
  getWhiteLabelSettings, setWhiteLabelSettings, getEffectiveWhiteLabelSettings,
} from '../src/domains/guilds/whitelabel.ts';
import { isGuildSubdomainEnabled } from '../src/domains/guilds/subdomain.ts';
import { getReminderConfig } from '../src/domains/groupings/reminder.ts';
import { getEffectiveLimits, quotaTierForServerIds } from '../src/domains/platform/limits.ts';
import { upsertUserOnLogin } from '../src/domains/identity/users.ts';

function check(name: string, ok: boolean, extra = '') {
  expect(ok, extra ? `${name} — ${extra}` : name).toBe(true);
}
function eq(name: string, got: unknown, want: unknown) {
  check(name, JSON.stringify(got) === JSON.stringify(want),
    `got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
}

const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: 'export default { fetch() { return new Response("ok"); } }',
  d1Databases: { DB: 'harness-tiergating' },
}));
const db = await mf.getD1Database('DB');
{
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const { splitSqlStatements } = await import('../scripts/ci/schema-shape.mjs');
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    for (const stmt of splitSqlStatements(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      await db.prepare(stmt).run();
    }
  }
}

const SLUG = 'tiergate';
const GID = await insertTenant(db, { slug: SLUG, guildName: '档位门控百业', passwordHash: '', announcement: '' });
await setWhiteLabelSettings(db, SLUG, { hideBranding: true, ogAccent: 'jade', ogTitleSuffix: '专属后缀' });
await setSettingValue(db, GID, 'subdomain_enabled', '1');
await setSettingValue(db, GID, 'reminder_offsets', '60,30,10');
await setSettingValue(db, GID, 'reminder_custom_text', '记得就位');

const env = { DB: db, SITE_URL: 'http://local' };
async function gql(query: string, user: unknown = null, variables?: unknown) {
  const ctx = {
    env, request: new Request('http://local/graphql'), user,
    vc: user ? undefined : OMNISCIENT_VIEWER, locale: 'zh-CN', browserLocale: 'zh-CN',
    tz: 'Asia/Shanghai', executionCtx: undefined,
  };
  const res = await yoga.fetch(new Request('http://local/graphql', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  }), ctx);
  return res.json();
}
const statsTypename = async () => {
  const r = await gql(`{ viewer { guildAdmin(slug: "${SLUG}") { ... on GuildAdmin { stats { __typename } } } } }`);
  return r.data?.viewer?.guildAdmin?.stats?.__typename;
};
const reminderWrite = async (offsets: number[]) => {
  const r = await gql(`mutation { updateGuildReminderSettings(slug: "${SLUG}", offsets: [${offsets.join(',')}]) { ok errorCode } }`);
  return [r.data?.updateGuildReminderSettings?.ok, r.data?.updateGuildReminderSettings?.errorCode ?? null];
};
const whiteLabelWrite = async (hide: boolean, accent: string, suffix: string) => {
  const r = await gql(`mutation { updateGuildWhiteLabel(slug: "${SLUG}", hideBranding: ${hide}, ogAccent: ${JSON.stringify(accent)}, ogTitleSuffix: ${JSON.stringify(suffix)}) { ok errorCode } }`);
  return [r.data?.updateGuildWhiteLabel?.ok, r.data?.updateGuildWhiteLabel?.errorCode ?? null];
};
const effective = async () => {
  const wl = await getEffectiveWhiteLabelSettings(db, SLUG);
  return [wl.hideBranding, wl.ogAccent, wl.ogTitleSuffix];
};
const reminderCfg = async () => {
  const cfg = await getReminderConfig(db, SLUG);
  return [cfg.offsets, cfg.customText];
};

afterAll(async () => { await mf.dispose(); });

describe('tier gating alignment (P1/P7/P21/P22/P24)', () => {

  it('paygate OFF: free guild keeps today\u2019s full behavior', async () => {
    await setPaygateEnabled(db, false);
    eq('OFF free: stats full (P1)', await statsTypename(), 'GuildAdminStats');
    eq('OFF free: reminder write open (P7)', await reminderWrite([60, 30, 10]), [true, null]);
    eq('OFF free: white-label write open (P21/P22)',
      await whiteLabelWrite(true, 'jade', '专属后缀'), [true, null]);
    eq('OFF free: stored branding + OG honored', await effective(), [true, 'jade', '专属后缀']);
    eq('OFF free: subdomain resolves on platform switch (P24)',
      await isGuildSubdomainEnabled(db, SLUG), true);
    eq('OFF free: reminder beats run as stored', await reminderCfg(), [[60, 30, 10], '记得就位']);
    eq('OFF free: gate verdicts all open',
      [await legacyTierGateLocked(db, GID, 1), await legacyTierGateLocked(db, GID, 2),
       await legacyTierGateLocked(db, GID, 3)],
      [false, false, false]);
  });

  it('paygate ON, free: every surface locked at its tier', async () => {
    await setPaygateEnabled(db, true);
    eq('ON free: stats Locked (P1)', await statsTypename(), 'GuildAdminStatsLocked');
    eq('ON free: reminder write refused (P7)', await reminderWrite([30]),
      [false, 'premiumRequired']);
    eq('ON free: OG write refused (P22)', await whiteLabelWrite(true, 'azure', '专属后缀'),
      [false, 'premiumRequired']);
    eq('ON free: branding + OG fall back, stored untouched',
      [await effective(), (await getWhiteLabelSettings(db, SLUG)).ogAccent],
      [[false, '', ''], 'jade']);
    eq('ON free: subdomain does not resolve (P24)',
      await isGuildSubdomainEnabled(db, SLUG), false);
    eq('ON free: reminder runs the basic single beat, no custom line',
      await reminderCfg(), [[10], '']);
  });

  it('paygate ON, T1: P1 opens, T2/T3 surfaces stay locked', async () => {
    await grantTierManual(db, GID, 1, 30);
    eq('ON t1: stats full (P1)', await statsTypename(), 'GuildAdminStats');
    eq('ON t1: reminder write still refused (P7)', await reminderWrite([30]),
      [false, 'premiumRequired']);
    eq('ON t1: OG write still refused (P22)', await whiteLabelWrite(true, 'azure', '专属后缀'),
      [false, 'premiumRequired']);
    eq('ON t1: branding + OG still fall back', await effective(), [false, '', '']);
    eq('ON t1: subdomain still dark (P24)', await isGuildSubdomainEnabled(db, SLUG), false);
    eq('ON t1: reminder still basic', await reminderCfg(), [[10], '']);
  });

  it('paygate ON, T2: P7/P22 open, P21/P24 stay locked', async () => {
    await grantTierManual(db, GID, 2, 30);
    eq('ON t2: stats full (P1)', await statsTypename(), 'GuildAdminStats');
    eq('ON t2: reminder write open (P7)', await reminderWrite([60, 30, 10]), [true, null]);
    eq('ON t2: reminder beats run as stored', await reminderCfg(), [[60, 30, 10], '记得就位']);
    // OG save from the form carrying the frozen branding toggle
    // at its stored value: no tier needed for the unchanged half.
    eq('ON t2: OG write open with branding toggle unchanged (P22)',
      await whiteLabelWrite(true, 'azure', '新后缀'), [true, null]);
    eq('ON t2: OG honored, branding returns (P22 open, P21 locked)',
      await effective(), [false, 'azure', '新后缀']);
    // Changing the branding toggle itself is P21: refused, and
    // the OG half of the same submit applies nothing either.
    eq('ON t2: branding toggle change refused (P21)',
      await whiteLabelWrite(false, 'violet', '新后缀'), [false, 'premiumRequired']);
    eq('ON t2: refused write applied nothing',
      [(await getWhiteLabelSettings(db, SLUG)).hideBranding,
       (await getWhiteLabelSettings(db, SLUG)).ogAccent],
      [true, 'azure']);
    eq('ON t2: subdomain still dark (P24)', await isGuildSubdomainEnabled(db, SLUG), false);
  });

  it('paygate ON, T3 and legacy premium: every surface open', async () => {
    await grantTierManual(db, GID, 3, 30);
    eq('ON t3: branding + OG honored', await effective(), [true, 'azure', '新后缀']);
    eq('ON t3: branding toggle write open (P21)',
      await whiteLabelWrite(false, 'azure', '新后缀'), [true, null]);
    eq('ON t3: subdomain resolves (P24)', await isGuildSubdomainEnabled(db, SLUG), true);

    await grantPremiumManual(db, GID, 30);
    eq('ON legacy premium: reads as tier 3 (subdomain)',
      await isGuildSubdomainEnabled(db, SLUG), true);
    eq('ON legacy premium: stats full', await statsTypename(), 'GuildAdminStats');
    eq('ON legacy premium: reminder write open', await reminderWrite([60, 30, 10]), [true, null]);
  });

  it('revoke under paygate ON re-locks; explicit reminder-off stays off', async () => {
    await revokePremium(db, GID);
    await setSettingValue(db, GID, 'reminder_offsets', 'none');
    eq('ON revoked: stats Locked again', await statsTypename(), 'GuildAdminStatsLocked');
    eq('ON revoked: subdomain dark again', await isGuildSubdomainEnabled(db, SLUG), false);
    eq('ON revoked: explicit no-beats is not resurrected by the basic fallback',
      await reminderCfg(), [[], '']);
  });
});

describe('P25 personal gear quota attribution', () => {
  it('capacity follows the highest tier among the member\u2019s guilds', async () => {
    // Two guilds bound to two Discord servers; the viewer is a
    // member of both (session snapshot server list).
    await setSettingValue(db, GID, 'discord_guild_id', 'server-a');
    const gid2 = await insertTenant(db, { slug: 'tiergate2', guildName: '第二百业', passwordHash: '', announcement: '' });
    await setSettingValue(db, gid2, 'discord_guild_id', 'server-b');
    const uid = await upsertUserOnLogin(db, {
      discordId: 'quota-user', username: 'quota user', avatar: '',
      guildsJson: '[]', checkedAtSec: 1760000000,
    });
    const asMember = (guilds: string[]) => ({ userId: uid, discordId: 'quota-user', name: 'quota user', guilds });
    const usageLimit = async (guilds: string[]) => {
      const r = await gql('{ gradPage { gearUsageLimit } }', asMember(guilds));
      return r.data?.gradPage?.gearUsageLimit;
    };

    await revokePremium(db, GID);
    eq('P25: no guild membership reads the free capacity', await usageLimit([]), 200);
    eq('P25: member of a free guild reads the free capacity', await usageLimit(['server-a']), 200);
    eq('P25: unknown server confers nothing', await usageLimit(['server-x']), 200);

    await grantTierManual(db, GID, 1, 30);
    eq('P25: T1 guild member capacity 1000', await usageLimit(['server-a']), 1000);
    await grantTierManual(db, GID, 2, 30);
    eq('P25: T2 guild member capacity 2000', await usageLimit(['server-a']), 2000);
    await setPaygateEnabled(db, false);
    eq('P25: granted capacity holds with the paygate OFF', await usageLimit(['server-a']), 2000);
    await setPaygateEnabled(db, true);
    await grantTierManual(db, gid2, 3, 30);
    eq('P25: highest member tier wins across guilds', await usageLimit(['server-a', 'server-b']), 5000);
    eq('P25: quota tier resolver agrees',
      [await quotaTierForServerIds(db, ['server-a']), await quotaTierForServerIds(db, ['server-b']),
       await quotaTierForServerIds(db, [])],
      [2, 3, 0]);
    eq('P25: OCR quotas ride the same attributed table',
      (await getEffectiveLimits(db, { userId: uid, serverIds: ['server-a'] })).ocrBatchesPerDay, 50);

    // Enforcement, not just display: a T2 member imports past
    // the free 200 cap; the same library without the membership
    // then refuses to grow (freeze-not-delete).
    const items = Array.from({ length: 201 }, (_, i) => (
      { slot: '环', name: 'quota' + i, lines: [{ key: 'jin', val: 50 }] }));
    const importQ = 'mutation($items: [GearItemCreateInput!]!) { importGearItems(items: $items, loadout: []) { ok errorCode } }';
    let r = await gql(importQ, asMember(['server-a']), { items });
    eq('P25: T2 member imports 201 items past the free cap',
      [r.data?.importGearItems?.ok, r.data?.importGearItems?.errorCode ?? null], [true, null]);
    r = await gql(importQ, asMember([]), { items: [items[0]] });
    eq('P25: without the membership the over-cap library refuses to grow',
      [r.data?.importGearItems?.ok, r.data?.importGearItems?.errorCode],
      [false, 'gearImportOverflow']);
    r = await gql('{ gradPage { gearUsageCount } }', asMember([]));
    eq('P25: stored items survive the quota drop', r.data?.gradPage?.gearUsageCount, 201);

    await revokePremium(db, gid2);
    eq('P25: revoked T3 guild drops back to the T2 capacity',
      await usageLimit(['server-a', 'server-b']), 2000);
  });
});
