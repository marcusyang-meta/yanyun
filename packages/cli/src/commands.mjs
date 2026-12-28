// Command implementations. Each takes (ctx, flags, positionals):
// ctx = { client, json, out, err, env, configFile, fetchImpl, openUrl }.
// Human text goes through ctx.out; --json payloads are emitted via
// emit() so both surfaces stay in lockstep.

import { CliError, UsageError } from './errors.mjs';
import {
  TYPES, composeDefaultTitle, parseAnswers, parseAtInput, requireType,
  resolveGuildSlug, resolveMember, startsAtEpoch, weekLabel, weekWindowUtc,
} from './domain.mjs';
import {
  DOC_BOSS, DOC_CREATE, DOC_DETAIL, DOC_DEX, DOC_GUILDS, DOC_JOIN,
  DOC_LEAVE, DOC_LIST, DOC_ROSTER, DOC_WHOAMI, presentGrouping,
} from './graphql.mjs';
import { groupingDetail, groupingListTable, table, typeLabel } from './format.mjs';
import { DEFAULT_SCOPE, login, validateScope } from './auth.mjs';
import { loadConfig, normalizeServer, saveConfig } from './config.mjs';

function emit(ctx, payload, human) {
  if (ctx.json) ctx.out(JSON.stringify({ ok: true, ...payload }, null, 2));
  else if (human) ctx.out(human);
}

async function fetchGuilds(ctx) {
  const data = await ctx.client.request(DOC_GUILDS);
  return data.viewer?.guilds || [];
}

/** Explicit slug wins without a guilds round-trip; otherwise default
 * to the viewer's only guild (error listing slugs when ambiguous). */
async function guildSlug(ctx, explicit) {
  if (explicit) return explicit;
  return resolveGuildSlug(null, await fetchGuilds(ctx));
}

async function fetchDetail(ctx, id, slug = null) {
  const data = await ctx.client.request(DOC_DETAIL, { slug: slug || null, id: String(id) });
  const grouping = data.groupingDetailPage?.grouping;
  if (!grouping) throw new CliError(`找不到车队 ${id}，或你无权查看它。`);
  return grouping;
}

function carUrl(server, slug, id) {
  return slug ? `${server}/${encodeURIComponent(slug)}/car/${id}` : null;
}

/** Required custom-field answers must be present before we spend a
 * mutation; the error names the exact --answer flags to add. */
function checkRequiredAnswers(grouping, answers) {
  const answered = new Set(answers.map((a) => a.fieldId));
  const missing = (grouping.customFields || []).filter(
    (f) => f.required && !answered.has(String(f.id)),
  );
  if (!missing.length) return;
  const hints = missing.map((f) => {
    const options = f.options?.length ? `（选项：${f.options.join(' / ')}）` : '';
    return `  --answer ${f.id}=<${f.label}>${options}`;
  });
  throw new CliError(
    `这辆车有必填报名表字段，请补上后重试：\n${hints.join('\n')}`,
    { payload: { missingFields: missing.map((f) => ({ id: f.id, label: f.label, options: f.options })) } },
  );
}

function payloadError(payload, fallback) {
  return new CliError(payload?.error || fallback, {
    errorCode: payload?.errorCode || null,
  });
}

/* ---------------- auth commands ---------------- */

export async function cmdLogin(ctx, flags) {
  const scope = validateScope(flags.scope || DEFAULT_SCOPE);
  const stored = await loadConfig(ctx.configFile);
  const server = normalizeServer(
    flags.server || ctx.env.YANYUN_SERVER || stored.server || 'https://yanyun.app',
  );
  const config = await login({
    server,
    scope,
    configFile: ctx.configFile,
    fetchImpl: ctx.fetchImpl,
    openUrl: ctx.env.YANYUN_NO_BROWSER ? () => {} : ctx.openUrl,
    browserWillOpen: !ctx.env.YANYUN_NO_BROWSER,
    // Progress lines would corrupt --json stdout; send them to stderr.
    log: (line) => (ctx.json ? ctx.err(line) : ctx.out(line)),
  });

  // Confirm the grant resolves to a viewer; a failure here does not
  // undo the saved login, it just gets reported.
  let who = null;
  try {
    const data = await ctx.client.request(DOC_WHOAMI);
    who = {
      user: data.viewer?.user ? { name: data.viewer.user.name } : null,
      guilds: data.viewer?.guilds || [],
    };
  } catch (err) {
    ctx.err(`提示：令牌已保存，但读取账号信息失败：${err.message}`);
  }

  const name = who?.user?.name;
  emit(ctx, {
    server: config.server,
    scope: config.scope,
    configFile: ctx.configFile,
    user: who?.user || null,
    guilds: who?.guilds || [],
  }, [
    `登录成功${name ? `：${name}` : ''}`,
    `服务器：${config.server}　授权范围：${config.scope}`,
    `配置已保存到 ${ctx.configFile}`,
  ].join('\n'));
}

export async function cmdLogout(ctx) {
  const stored = await loadConfig(ctx.configFile);
  const { accessToken, refreshToken, expiresAt, scope, ...rest } = stored;
  await saveConfig(ctx.configFile, rest);
  const envNote = ctx.env.YANYUN_TOKEN
    ? '\n注意：环境变量 YANYUN_TOKEN 仍在生效，命令仍会用它访问。'
    : '';
  emit(ctx, { loggedOut: true }, `已退出登录（本地令牌已清除，客户端注册保留）。${envNote}`);
}

export async function cmdWhoami(ctx) {
  const info = await ctx.client.authInfo();
  const data = await ctx.client.request(DOC_WHOAMI);
  const user = data.viewer?.user;
  if (!user) {
    throw new CliError('当前令牌没有对应的登录账号，请重新运行 yanyun login。');
  }
  const guilds = data.viewer?.guilds || [];
  const guildLines = guilds.length
    ? guilds.map((g) => `  ${g.slug}　${g.name || ''}${g.viewerNick ? `（我的昵称：${g.viewerNick}）` : ''}`)
    : ['  （无）'];
  emit(ctx, {
    server: info.server,
    scope: info.scope,
    viaEnvToken: info.viaEnvToken,
    user: { name: user.name },
    guilds,
  }, [
    `账号：${user.name}`,
    `服务器：${info.server}${info.scope ? `　授权范围：${info.scope}` : ''}`
      + `${info.viaEnvToken ? '　（令牌来自 YANYUN_TOKEN）' : ''}`,
    '我的百业：',
    ...guildLines,
  ].join('\n'));
}

export async function cmdGuilds(ctx) {
  const guilds = await fetchGuilds(ctx);
  const human = guilds.length
    ? table([
      ['slug', '百业名', '我的昵称'],
      ...guilds.map((g) => [g.slug, g.name || '-', g.viewerNick || '-']),
    ])
    : '你还没有加入任何百业。';
  emit(ctx, { guilds }, human);
}

/* ---------------- cars ---------------- */

export async function cmdCarsList(ctx, flags) {
  const slug = await guildSlug(ctx, flags.guild);
  const tabKey = requireType(flags.tab || 'activity', 'tab');
  const week = flags.week ?? 0;
  const data = await ctx.client.request(DOC_LIST, { slug, tab: TYPES[tabKey].enum });
  const guild = data.viewer?.guild;
  if (!guild) {
    throw new CliError(`无法访问百业「${slug}」：你不是它的成员，或 slug 不存在。用 yanyun guilds 查看你的百业。`);
  }
  const [start, end] = weekWindowUtc(week);
  const groupings = (guild.groupings?.groupings || [])
    .filter((g) => {
      const ts = startsAtEpoch(g);
      return ts !== null && ts >= start && ts < end;
    })
    .sort((a, b) => startsAtEpoch(a) - startsAtEpoch(b));

  const header = `${guild.name || slug}（${slug}）· ${typeLabel(tabKey)} · ${weekLabel(week)}`
    + `（周一 05:00 北京时间起）`;
  const human = groupings.length
    ? `${header}\n${groupingListTable(groupings)}`
    : `${header}\n暂无车队。${week === 0 ? '可以看看下周：yanyun cars list --week 1' : ''}`;
  emit(ctx, {
    guild: slug,
    tab: tabKey,
    week,
    weekWindow: {
      start,
      end,
      startIso: new Date(start * 1000).toISOString(),
      endIso: new Date(end * 1000).toISOString(),
    },
    groupings: groupings.map(presentGrouping),
  }, human);
}

export async function cmdCarsShow(ctx, flags, [id]) {
  const grouping = await fetchDetail(ctx, id, flags.guild || null);
  const server = await ctx.client.server();
  const url = carUrl(server, flags.guild, grouping.id);
  emit(ctx, { grouping: presentGrouping(grouping), url }, groupingDetail(grouping, url));
}

export async function cmdCarsCreate(ctx, flags) {
  if (!flags.type) throw new UsageError('缺少 --type（activity / talent / race / tower / explore）');
  if (!flags.at) throw new UsageError('缺少 --at（出发时间，ISO 8601 或 epoch 秒）');
  const typeKey = requireType(flags.type);
  const startsAt = parseAtInput(flags.at);
  const slug = await guildSlug(ctx, flags.guild);

  if (flags.dungeon && typeKey !== 'talent' && typeKey !== 'race') {
    throw new UsageError(`--dungeon 只适用于 talent / race 车队，${typeKey} 车队不带副本。`);
  }
  if (flags.slots !== undefined && typeKey !== 'explore') {
    throw new UsageError('--slots 只适用于 explore（联机探索）车队，其他类型人数由服务端按类型/副本推导。');
  }
  if (flags.slots !== undefined && flags.slots !== 5 && flags.slots !== 10) {
    throw new UsageError('--slots 需要是 5 或 10');
  }

  let title = flags.title?.trim();
  if (!title) {
    // Mirror the create form: "{我的百业昵称}的{类型短名}车队".
    const guilds = await fetchGuilds(ctx).catch(() => []);
    const nick = guilds.find((g) => g.slug === slug)?.viewerNick || null;
    title = composeDefaultTitle(nick, typeKey, startsAt);
  }

  const input = {
    slug,
    title,
    type: TYPES[typeKey].enum,
    startsAt: String(startsAt),
  };
  if (typeKey === 'talent' || typeKey === 'race') {
    input.dungeonId = flags.dungeon || null;
  }
  if (typeKey === 'explore' && flags.slots !== undefined) input.maxSlots = flags.slots;
  if (flags.sect) input.seats = [{ nickname: '', weapon: flags.sect }];
  if (flags.weekly) input.weeklyRecurring = true;

  const data = await ctx.client.request(DOC_CREATE, { input });
  const payload = data.createGrouping;
  if (!payload?.ok) throw payloadError(payload, '创建车队失败。');
  const grouping = payload.grouping;
  const server = await ctx.client.server();
  const url = carUrl(server, slug, grouping.id);
  emit(ctx, { grouping: presentGrouping(grouping), url },
    `已创建车队：\n${groupingDetail(grouping, url)}`);
}

export async function cmdCarsSignup(ctx, flags, [id]) {
  const grouping = await fetchDetail(ctx, id, flags.guild || null);
  const sect = flags.sect || grouping.joinAction?.defaultWeapon || null;
  if (!sect) {
    throw new CliError(
      '没有可用的默认流派（你可能还没报过名，或这辆车已满/你已在座）'
      + '，请用 --sect 指定流派，如 --sect 破竹·樽。',
    );
  }
  const answers = parseAnswers(flags.answer);
  checkRequiredAnswers(grouping, answers);

  const input = {
    groupingId: String(id),
    nickname: '',
    weapon: sect,
    seatIndex: 0,
  };
  if (answers.length) input.answers = answers;
  if (flags.confirm) input.confirmWeekDuplicate = true;

  const data = await ctx.client.request(DOC_JOIN, { input });
  const payload = data.joinGrouping;
  if (!payload?.ok) {
    if (payload?.errorCode === 'alreadyBookedThisWeek' && !flags.confirm) {
      throw new CliError(
        `${payload.error || '你本周已经在另一辆车上报名了。'}\n`
        + '确认还要再报这辆的话，加 --confirm 重跑。',
        {
          errorCode: payload.errorCode,
          payload: { needsConfirmation: true },
        },
      );
    }
    throw payloadError(payload, '报名失败。');
  }
  const after = await fetchDetail(ctx, id, flags.guild || null).catch(() => grouping);
  const server = await ctx.client.server();
  const url = carUrl(server, flags.guild, after.id);
  const mySeats = (after.seats || []).filter((s) => s.mine).map((s) => s.index);
  emit(ctx, { grouping: presentGrouping(after), mySeatIndexes: mySeats, url },
    `报名成功（流派：${sect}）：\n${groupingDetail(after, url)}`);
}

export async function cmdCarsCancel(ctx, flags, [id]) {
  const grouping = await fetchDetail(ctx, id, flags.guild || null);
  const mine = (grouping.seats || []).filter((s) => s.mine);
  if (!mine.length) {
    emit(ctx, { left: 0, grouping: presentGrouping(grouping) },
      `你不在车队 ${id} 上，无需取消。`);
    return;
  }
  for (const seat of mine) {
    if (!seat.uid) {
      throw new CliError('服务器未返回你的座位 uid，无法取消报名。请到网页端操作。');
    }
    const data = await ctx.client.request(DOC_LEAVE, {
      input: { groupingId: String(id), uid: seat.uid },
    });
    const payload = data.leaveGrouping;
    if (!payload?.ok) throw payloadError(payload, '取消报名失败。');
  }
  const after = await fetchDetail(ctx, id, flags.guild || null).catch(() => grouping);
  emit(ctx, { left: mine.length, grouping: presentGrouping(after) },
    `已取消报名（退出 ${mine.length} 个座位）：\n${groupingDetail(after)}`);
}

export async function cmdCarsProxy(ctx, flags, [id]) {
  if (!flags.member) throw new UsageError('缺少 --member <成员名>（代报名对象）');
  // The grouping itself carries no slug, so the roster's guild must
  // come from --guild or single-guild defaulting.
  const slug = await guildSlug(ctx, flags.guild);
  const [rosterData, grouping] = await Promise.all([
    ctx.client.request(DOC_ROSTER, { slug }),
    fetchDetail(ctx, id, slug),
  ]);
  const guild = rosterData.viewer?.guild;
  if (!guild) {
    throw new CliError(`无法访问百业「${slug}」：你不是它的成员，或 slug 不存在。用 yanyun guilds 查看你的百业。`);
  }
  const member = resolveMember(guild.memberRoster, flags.member);
  const sect = flags.sect || member.lastWeapon || null;
  if (!sect) {
    throw new CliError(
      `${member.displayName} 还没有报名记录、没有默认流派，请用 --sect 指定，如 --sect 破竹·樽。`,
    );
  }
  const answers = parseAnswers(flags.answer);
  checkRequiredAnswers(grouping, answers);

  const input = {
    groupingId: String(id),
    nickname: '',
    weapon: sect,
    seatIndex: 0,
    forDiscordId: member.discordId,
  };
  if (answers.length) input.answers = answers;

  const data = await ctx.client.request(DOC_JOIN, { input });
  const payload = data.joinGrouping;
  if (!payload?.ok) throw payloadError(payload, '代报名失败。');
  const after = await fetchDetail(ctx, id, slug).catch(() => grouping);
  const server = await ctx.client.server();
  const url = carUrl(server, slug, after.id);
  emit(ctx, {
    member: { displayName: member.displayName, globalName: member.globalName, sect },
    grouping: presentGrouping(after),
    url,
  }, `已为 ${member.displayName} 代报名（流派：${sect}）：\n${groupingDetail(after, url)}`);
}

/* ---------------- dex ---------------- */

export async function cmdDex(ctx) {
  const data = await ctx.client.request(DOC_DEX);
  const dex = data.dexPage;
  const section = (title, dungeons) => {
    if (!dungeons?.length) return [];
    const rows = [['ID', '副本', '人数', '分类', '等级', '首领']];
    for (const d of dungeons) {
      rows.push([
        String(d.id), d.name, String(d.playerCount), d.category || '-',
        d.level ? String(d.level) : '-',
        (d.bosses || []).map((b) => `${b.id}:${b.name}`).join('、') || '-',
      ]);
    }
    return [`${title}：`, table(rows)];
  };
  emit(ctx, { dex }, [
    `图鉴（${dex.currentVersion}）`,
    ...section('当前版本', dex.current),
    ...section('往期', dex.past),
  ].join('\n'));
}

export async function cmdBoss(ctx, flags, [id]) {
  const data = await ctx.client.request(DOC_BOSS, { bossId: String(id) });
  const boss = data.bossPage?.boss;
  if (!boss) throw new CliError(`找不到首领 ${id}。用 yanyun dex 查看副本与首领 ID。`);
  const lines = [`${boss.name}（ID ${boss.id}）${boss.dungeon?.name ? ` · ${boss.dungeon.name}` : ''}`];
  if (boss.mechanics?.length) {
    lines.push('机制：');
    for (const m of boss.mechanics) {
      lines.push(`  ${m.phase ? `[${m.phase}] ` : ''}${m.title || ''}${m.description ? `：${m.description}` : ''}`);
    }
  }
  if (boss.talents?.length) {
    lines.push('天赋：');
    for (const t of boss.talents) lines.push(`  ${t.code || ''} ${t.description || ''}`.trimEnd());
  }
  if (boss.shouts?.length) {
    lines.push('喊话：');
    for (const s of boss.shouts) lines.push(`  ${s.text}`);
  }
  emit(ctx, { boss }, lines.join('\n'));
}
