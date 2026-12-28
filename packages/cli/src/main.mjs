// Command dispatch, help text, and exit-code discipline:
// 0 ok / 1 error / 2 usage. --json is accepted by every command;
// in --json mode errors are a JSON object on stdout.

import { readFileSync } from 'node:fs';
import { parseArgs, intFlag } from './args.mjs';
import { CliError, UsageError } from './errors.mjs';
import { configPath } from './config.mjs';
import { createGraphqlClient } from './graphql.mjs';
import { openBrowser } from './auth.mjs';
import * as commands from './commands.mjs';

function version() {
  try {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    return pkg.version;
  } catch {
    return '0.0.0';
  }
}

const HELP = `yanyun — 燕云十六声百业工具命令行

用法：yanyun <命令> [参数] [--json]

账号：
  login [--scope "read signup proxy create"] [--server URL]
                        浏览器授权登录（OAuth 2.1 + PKCE）
  logout                清除本地令牌
  whoami                查看当前账号与百业
  guilds                列出我的百业

车队：
  cars list [--guild <slug>] [--tab activity|talent|race|tower|explore] [--week <偏移>]
                        列出某周车队（默认本周 activity；周 = 周一 05:00 北京时间起）
  cars show <id> [--guild <slug>]
                        查看车队详情与座位
  cars create --type <类型> --at <时间> [--guild <slug>] [--title <标题>]
              [--dungeon <副本ID>] [--slots 5|10] [--sect <流派>] [--weekly]
                        创建车队（--at 用 ISO 8601 或 epoch 秒；--sect 给自己留车头座）
  cars signup <id> [--sect <流派>] [--guild <slug>] [--confirm]
              [--answer <字段ID>=<值> ...]
                        给自己报名（--sect 缺省用上次流派；本周已报过需 --confirm）
  cars cancel <id> [--guild <slug>]
                        取消自己在这辆车上的报名（幂等）
  cars proxy <id> --member <成员名> [--sect <流派>] [--guild <slug>]
              [--answer <字段ID>=<值> ...]
                        代报名（--sect 缺省用对方上次流派）

图鉴：
  dex                   副本与首领列表
  boss <id>             首领攻略（机制 / 天赋 / 喊话）

通用：
  --json                机器可读 JSON 输出（错误也是 JSON，退出码非 0）
  --help / -h           本帮助
  --version             版本号

环境变量：
  YANYUN_SERVER         服务器地址（默认 https://yanyun.app）
  YANYUN_TOKEN          直接使用 access token，跳过本地配置与刷新（给 Agent / CI）
  YANYUN_CONFIG         配置文件路径（默认 ~/.config/yanyun/config.json）
  YANYUN_NO_BROWSER     login 时不自动打开浏览器，只打印授权链接

授权范围（scope）：read 只读；signup 自己报名/取消；proxy 代报名（蕴含 signup）；
create 创建车队。login 默认申请全部四项，可用 --scope 收窄。
`;

const JSON_FLAG = { json: { type: 'boolean' } };
const GUILD_FLAG = { guild: { type: 'string' } };
const ANSWER_FLAG = { answer: { type: 'string', repeat: true } };

const ROUTES = {
  login: {
    flags: { ...JSON_FLAG, scope: { type: 'string' }, server: { type: 'string' } },
    run: (ctx, flags) => commands.cmdLogin(ctx, flags),
  },
  logout: { flags: { ...JSON_FLAG }, run: (ctx) => commands.cmdLogout(ctx) },
  whoami: { flags: { ...JSON_FLAG }, run: (ctx) => commands.cmdWhoami(ctx) },
  guilds: { flags: { ...JSON_FLAG }, run: (ctx) => commands.cmdGuilds(ctx) },
  dex: { flags: { ...JSON_FLAG }, run: (ctx) => commands.cmdDex(ctx) },
  boss: {
    flags: { ...JSON_FLAG },
    positionals: 1,
    usage: 'yanyun boss <首领ID>',
    run: (ctx, flags, pos) => commands.cmdBoss(ctx, flags, pos),
  },
};

const CAR_ROUTES = {
  list: {
    flags: { ...JSON_FLAG, ...GUILD_FLAG, tab: { type: 'string' }, week: { type: 'string' } },
    run: (ctx, flags) => commands.cmdCarsList(ctx, { ...flags, week: intFlag(flags.week, 'week') }),
  },
  show: {
    flags: { ...JSON_FLAG, ...GUILD_FLAG },
    positionals: 1,
    usage: 'yanyun cars show <车队ID> [--guild <slug>]',
    run: (ctx, flags, pos) => commands.cmdCarsShow(ctx, flags, pos),
  },
  create: {
    flags: {
      ...JSON_FLAG, ...GUILD_FLAG,
      type: { type: 'string' }, at: { type: 'string' }, title: { type: 'string' },
      dungeon: { type: 'string' }, slots: { type: 'string' },
      sect: { type: 'string' }, weekly: { type: 'boolean' },
    },
    run: (ctx, flags) => commands.cmdCarsCreate(ctx, { ...flags, slots: intFlag(flags.slots, 'slots') }),
  },
  signup: {
    flags: {
      ...JSON_FLAG, ...GUILD_FLAG, ...ANSWER_FLAG,
      sect: { type: 'string' }, confirm: { type: 'boolean' },
    },
    positionals: 1,
    usage: 'yanyun cars signup <车队ID> [--sect <流派>] [--confirm]',
    run: (ctx, flags, pos) => commands.cmdCarsSignup(ctx, flags, pos),
  },
  cancel: {
    flags: { ...JSON_FLAG, ...GUILD_FLAG },
    positionals: 1,
    usage: 'yanyun cars cancel <车队ID>',
    run: (ctx, flags, pos) => commands.cmdCarsCancel(ctx, flags, pos),
  },
  proxy: {
    flags: {
      ...JSON_FLAG, ...GUILD_FLAG, ...ANSWER_FLAG,
      member: { type: 'string' }, sect: { type: 'string' },
    },
    positionals: 1,
    usage: 'yanyun cars proxy <车队ID> --member <成员名> [--sect <流派>]',
    run: (ctx, flags, pos) => commands.cmdCarsProxy(ctx, flags, pos),
  },
};

async function dispatch(ctx, argv) {
  const [head, ...rest] = argv;
  if (head === 'cars') {
    const [sub, ...subRest] = rest;
    const route = CAR_ROUTES[sub];
    if (!route) {
      throw new UsageError(
        `cars 子命令需要是 ${Object.keys(CAR_ROUTES).join(' / ')} 之一`
        + `${sub ? `，收到「${sub}」` : ''}。用 yanyun --help 查看用法。`,
      );
    }
    return runRoute(ctx, route, subRest);
  }
  const route = ROUTES[head];
  if (!route) {
    throw new UsageError(`不认识的命令「${head}」。用 yanyun --help 查看用法。`);
  }
  return runRoute(ctx, route, rest);
}

async function runRoute(ctx, route, argv) {
  const { flags, positionals } = parseArgs(argv, {
    flags: { ...route.flags, help: { type: 'boolean' } },
    aliases: { h: 'help' },
  });
  if (flags.help) {
    ctx.out(HELP);
    return;
  }
  const expected = route.positionals || 0;
  if (positionals.length !== expected) {
    throw new UsageError(
      expected
        ? `用法：${route.usage}`
        : `这个命令不接受位置参数，收到「${positionals.join(' ')}」。用 yanyun --help 查看用法。`,
    );
  }
  ctx.json = !!flags.json;
  await route.run(ctx, flags, positionals);
}

export async function main(argv, deps = {}) {
  const env = deps.env || process.env;
  const out = deps.out || ((line) => console.log(line));
  const err = deps.err || ((line) => console.error(line));
  const jsonMode = argv.some((a) => a === '--json' || a.startsWith('--json='));

  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    out(HELP);
    return 0;
  }
  if (argv[0] === '--version' || argv[0] === '-v' || argv[0] === 'version') {
    out(jsonMode ? JSON.stringify({ ok: true, version: version() }) : `yanyun ${version()}`);
    return 0;
  }

  const configFile = configPath(env);
  const ctx = {
    env,
    configFile,
    json: jsonMode,
    out,
    err,
    fetchImpl: deps.fetchImpl || fetch,
    openUrl: deps.openUrl || openBrowser,
    client: deps.client || createGraphqlClient({
      env,
      configFile,
      fetchImpl: deps.fetchImpl || fetch,
    }),
  };

  try {
    await dispatch(ctx, argv);
    return 0;
  } catch (error) {
    const exitCode = error instanceof CliError ? error.exitCode : 1;
    const message = error?.message || String(error);
    if (jsonMode) {
      out(JSON.stringify({
        ok: false,
        error: message,
        ...(error?.errorCode ? { errorCode: error.errorCode } : {}),
        ...(error?.payload || {}),
      }, null, 2));
    } else {
      err(`错误：${message}`);
      if (exitCode === 2) err('用 yanyun --help 查看用法。');
    }
    if (env.YANYUN_DEBUG && error?.stack) err(error.stack);
    return exitCode;
  }
}
