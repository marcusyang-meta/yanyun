// GraphQL client over POST /graphql with the agent access token as
// Bearer. Documents are pinned in source (the CLI equivalent of the
// old MCP pinned documents): minimal fields, seats carry uid+mine so
// cancel can resolve the caller's own seats.
//
// Token resolution: YANYUN_TOKEN (direct, no refresh — for agents/CI)
// wins; otherwise the config file's pair, auto-refreshed when expired
// and once on a 401 (rotation: the new pair is persisted).

import { CliError } from './errors.mjs';
import { DEFAULT_SERVER, loadConfig, normalizeServer, saveConfig } from './config.mjs';
import { refreshTokens } from './auth.mjs';
import { startsAtEpoch } from './domain.mjs';

const GROUPING_FRAGMENT = `
fragment CliGrouping on Grouping {
  id title type startsAt status occupiedCount maxSlots
  dungeon { id name playerCount }
  customFields { id label fieldType options required }
  joinAction { seatIndex defaultWeapon }
  seats { index uid nickname weapon role occupied mine }
}`;

export const DOC_WHOAMI = `
query CliWhoami {
  viewer { user { name } guilds { slug name viewerNick } }
}`;

export const DOC_GUILDS = `
query CliGuilds { viewer { guilds { slug name viewerNick } } }`;

export const DOC_LIST = `
query CliListGroupings($slug: String!, $tab: GroupingTab!) {
  viewer {
    guild(slug: $slug) {
      slug name
      groupings(tab: $tab) { groupings { ...CliGrouping } }
    }
  }
}
${GROUPING_FRAGMENT}`;

export const DOC_DETAIL = `
query CliGroupingDetail($slug: String, $id: ID!) {
  groupingDetailPage(slug: $slug, id: $id) { grouping { ...CliGrouping } }
}
${GROUPING_FRAGMENT}`;

export const DOC_ROSTER = `
query CliMemberRoster($slug: String!) {
  viewer {
    guild(slug: $slug) {
      slug
      memberRoster { discordId displayName globalName lastWeapon signupCount }
    }
  }
}`;

export const DOC_DEX = `
query CliDex {
  dexPage {
    currentVersion
    current { id name playerCount category level bosses { id name } }
    past { id name playerCount category level bosses { id name } }
  }
}`;

export const DOC_BOSS = `
query CliBoss($bossId: ID!) {
  bossPage(bossId: $bossId) {
    boss {
      id name
      dungeon { id name }
      mechanics { phase title description }
      talents { code description verified }
      shouts { text copyable }
    }
  }
}`;

const SEAT_PAYLOAD_FIELDS = `
  ok error errorCode
  seats { index uid nickname weapon role occupied mine }`;

export const DOC_JOIN = `
mutation CliJoin($input: JoinGroupingInput!) {
  joinGrouping(input: $input) { ${SEAT_PAYLOAD_FIELDS} }
}`;

export const DOC_LEAVE = `
mutation CliLeave($input: LeaveGroupingInput!) {
  leaveGrouping(input: $input) { ${SEAT_PAYLOAD_FIELDS} }
}`;

export const DOC_CREATE = `
mutation CliCreateGrouping($input: CreateGroupingInput!) {
  createGrouping(input: $input) {
    ok error errorCode
    grouping { ...CliGrouping }
  }
}
${GROUPING_FRAGMENT}`;

/** Normalize a grouping for output: startsAt as epoch seconds + ISO. */
export function presentGrouping(grouping) {
  if (!grouping) return grouping;
  const epoch = startsAtEpoch(grouping);
  return {
    ...grouping,
    startsAt: epoch,
    startsAtIso: epoch ? new Date(epoch * 1000).toISOString() : null,
  };
}

export function createGraphqlClient({
  env = process.env,
  configFile,
  fetchImpl = fetch,
} = {}) {
  const envToken = env.YANYUN_TOKEN || null;
  let config = null; // loaded lazily, then kept current across refreshes

  async function ensureConfig() {
    if (config === null) config = await loadConfig(configFile);
    return config;
  }

  async function server() {
    if (env.YANYUN_SERVER) return normalizeServer(env.YANYUN_SERVER);
    const cfg = await ensureConfig();
    return cfg.server || DEFAULT_SERVER;
  }

  async function authInfo() {
    const cfg = await ensureConfig();
    return {
      server: await server(),
      scope: envToken ? null : (cfg.scope || null),
      viaEnvToken: !!envToken,
      loggedIn: !!envToken || !!cfg.accessToken,
    };
  }

  async function doRefresh(cfg) {
    if (!cfg.refreshToken || !cfg.clientId) {
      throw new CliError('登录已过期，请重新运行 yanyun login。');
    }
    let tokens;
    try {
      tokens = await refreshTokens({
        server: await server(),
        clientId: cfg.clientId,
        refreshToken: cfg.refreshToken,
        scope: cfg.scope,
        fetchImpl,
      });
    } catch (err) {
      throw new CliError(
        `登录已过期且刷新失败（${err.message}），请重新运行 yanyun login。`,
      );
    }
    config = {
      ...cfg,
      accessToken: tokens.accessToken,
      // Rotation: persist the new refresh token; keep the old one
      // only if the server did not issue a replacement.
      refreshToken: tokens.refreshToken || cfg.refreshToken,
      expiresAt: tokens.expiresAt,
      scope: tokens.scope || cfg.scope,
    };
    await saveConfig(configFile, config);
    return config.accessToken;
  }

  async function currentToken() {
    if (envToken) return envToken;
    const cfg = await ensureConfig();
    if (!cfg.accessToken) {
      throw new CliError('尚未登录，请先运行 yanyun login（或设置 YANYUN_TOKEN）。');
    }
    // Refresh proactively inside a 30s skew window.
    if (cfg.expiresAt && cfg.expiresAt <= Date.now() + 30_000 && cfg.refreshToken) {
      return doRefresh(cfg);
    }
    return cfg.accessToken;
  }

  async function post(token, query, variables) {
    const base = await server();
    let res;
    try {
      res = await fetchImpl(`${base}/graphql`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (err) {
      throw new CliError(`连不上服务器 ${base}：${err?.message || err}`);
    }
    let body = null;
    try {
      body = await res.json();
    } catch { /* handled by status checks below */ }
    return { res, body };
  }

  async function request(query, variables = {}) {
    let token = await currentToken();
    let { res, body } = await post(token, query, variables);

    if (res.status === 401 && !envToken) {
      // One refresh + retry; a second 401 means the grant is gone.
      const cfg = await ensureConfig();
      if (cfg.refreshToken) {
        token = await doRefresh(cfg);
        ({ res, body } = await post(token, query, variables));
      }
    }
    if (res.status === 401) {
      throw new CliError(envToken
        ? 'YANYUN_TOKEN 无效或已过期，请换一个令牌或运行 yanyun login。'
        : '登录已失效，请重新运行 yanyun login。');
    }
    if (res.status === 403) {
      // Scope gate refusal: GraphQL-shaped errors with
      // extensions.code AGENT_SCOPE_DENIED and a specific message.
      const serverMessage = body?.errors?.[0]?.message;
      throw new CliError(
        `${serverMessage ? `${serverMessage} ` : ''}`
        + '当前授权范围（scope）不足，请重新授权：'
        + 'yanyun login --scope "read signup proxy create"',
        { errorCode: body?.errors?.[0]?.extensions?.code || body?.error || 'insufficient_scope' },
      );
    }
    if (!res.ok && !body?.data) {
      const detail = body?.errors?.[0]?.message || body?.error || `HTTP ${res.status}`;
      throw new CliError(`请求失败：${detail}`);
    }
    if (Array.isArray(body?.errors) && body.errors.length) {
      const first = body.errors[0];
      throw new CliError(first?.message || '服务器拒绝了这个请求。', {
        errorCode: first?.extensions?.code || null,
      });
    }
    return body?.data ?? {};
  }

  return { request, server, authInfo };
}
