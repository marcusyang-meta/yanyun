// Assembly layer only: Hono app + middleware, domain route mounts,
// GraphQL context construction, SPA/OG entry dispatch, live-subscription
// entry. Business logic lives in src/domains/<domain>/; cross-domain
// access goes through the other domain's service surface (index.ts).

export { SeatHub, GuildHub } from './domains/groupings/index.ts';
import { buildContext } from './domains/platform/context.ts';
import { loadersOf } from './domains/platform/loaders.ts';
import { withD1Session, D1_BOOKMARK_HEADER } from './domains/platform/d1-session.ts';
import { anonymousCacheKey, defaultEdgeCache, serveAnonymousCached, EDGE_CACHE_HEADER } from './domains/platform/edge-cache.ts';
import { isBelowSupportedFloor, rewriteStaleDocumentResponse, updateRequiredBodyForRequest } from './domains/platform/force-update.ts';
import type { Env } from './domains/platform/context.ts';
import { Hono } from 'hono';
import { yoga } from './graphql.ts';
import { getGuildAccess, negotiateLocale } from './domains/platform/graphql-base.ts';
import { getSessionUserChecked, sessionCookieHeaders, handleDiscordLogin, handleDiscordCallback, handleLogout, validateLocalePref } from './domains/identity/auth.ts';
import { runDueAccountDeletions, recordUserLastTzIfChanged } from './domains/identity/index.ts';
import { capturedTzOrNull, openLobby } from './domains/groupings/index.ts';
import { maybeRunCreatorBackfill } from './creatorbackfill.js';
import { maybeRunCreatorManualFix } from './creatormanualfix.js';
import { logError, runScheduledBackup, configureGateRuntime } from './domains/platform/index.ts';
import { err } from './domains/platform/http.ts';
import { hubOgTags, guildOgTags, carOgTags, buildOgTags, carShareOgTags } from './domains/platform/og.ts';
import { getTenantSlug, parseGuildSubdomainSlug, resolveGuildSubdomain, guildSubdomainOrigin, isCustomDomainCandidateHost, lookupGuildCustomDomainHost, customDomainSaasConfigured } from './domains/guilds/index.ts';
import { platformAdminBackupRoutes } from './domains/platform/admin-backup-routes.ts';
import { billingRoutes } from './domains/platform/billing-routes.ts';
import { guildAvatarRoutes } from './domains/guilds/avatar-routes.ts';
import { shortLinkRoutes } from './domains/groupings/shortlink-routes.ts';
import { calendarFeedRoutes } from './domains/identity/calendar-routes.ts';
import { oauthRoutes } from './domains/identity/oauth-server-routes.ts';
import {
  agentBearerToken, agentRateLimitOk, auditAgentWrites,
  gateAgentOperation, resolveAgentViewer,
} from './domains/platform/agent-graphql.ts';
import { agentDiscoveryRoutes } from './domains/platform/agent-discovery-routes.ts';
import { combatReportRoutes } from './domains/groupings/combat-routes.ts';

/* Hono app */
const app = new Hono();

// Uncaught-exception sink (audit A7): exceptions escaping REST handlers
// land in error_log; the response keeps the uniform err shape. Expected
// failures inside business code return via err() and never reach here.
app.onError((e: any, c: any) => {
  try { c.executionCtx.waitUntil(logError(c.env.DB, { source: 'rest', error: e, context: { path: new URL(c.req.url).pathname } })); }
  catch { void logError(c.env.DB, { source: 'rest', error: e }); }
  return err('服务器内部错误', 500);
});

// Rate-limit IP, captured once per /api request.
app.use('/api/*', async (c: any, next: any) => {
  c.set('ip', c.req.header('cf-connecting-ip') || 'local');
  await next();
});

app.route('/api/platform-admin', platformAdminBackupRoutes); // backup file downloads only (session + platform-admin gate); the admin surface itself is GraphQL
app.route('/', billingRoutes); // Stripe webhook /stripe/webhook (signature-authenticated, no session)
app.route('/', guildAvatarRoutes); // avatar public path /guilds/:slug/avatar (standalone, survives the REST shutdown)
app.route('/', shortLinkRoutes); // share short links /c/:code -> 302 to the canonical car URL
app.route('/', calendarFeedRoutes);
/* OAuth 2.1 authorization server for agent access (the yanyun
 * CLI): discovery metadata, dynamic client registration,
 * /oauth/authorize (behind the Discord login + platform consent
 * page) and /oauth/token. The resource server is /graphql itself
 * under the agent scope gate (domains/platform/agent-graphql.ts,
 * wired into the GraphQL handler below). */
app.route('/', oauthRoutes);
/* The MCP endpoint was removed 2026-12-28 in favor of the CLI.
 * Answer 410 so a stale MCP client fails loudly with the way
 * forward instead of receiving the SPA shell. */
app.all('/mcp', () => new Response(JSON.stringify({
  error: 'gone',
  message: 'The MCP endpoint was removed. Use the yanyun CLI: see /llms.txt.',
}), { status: 410, headers: { 'content-type': 'application/json; charset=utf-8' } }));
/* Agent discovery signpost: /llms.txt, the CLI integration
 * contract for an agent that knows only the domain (see
 * domains/platform/agent-discovery-routes.ts). */
app.route('/', agentDiscoveryRoutes);
app.route('/', combatReportRoutes); // combat report imports POST /api/groupings/:id/combat-reports (session + tier gate)

app.all('/graphql', async (c: any) => {
  // Anonymous hub/dex edge cache: capture the body up front so the
  // cacheability check can inspect the operation and a stale-while-
  // revalidate refresh can re-run the pipeline with a fresh context.
  // Everything else (signed-in, batched, mutations, bookmark-anchored)
  // bypasses and is marked x-cache: BYPASS for live verification.
  const bodyText = c.req.raw.method === 'POST'
    ? await c.req.raw.clone().text().catch(() => null)
    : null;
  const belowFloor = isBelowSupportedFloor(c.req.raw.headers);
  const cacheKey = bodyText === null || belowFloor
    ? null
    : await anonymousCacheKey(c.req.raw, bodyText).catch(() => null);
  const produce = async (): Promise<Response> => {
    // Per-request D1 session (read replication): every query this
    // request issues -- session check, resolvers, mutations -- runs in
    // one sequentially-consistent session anchored at the client's
    // x-d1-bookmark, so reads can land on a nearby replica without
    // losing read-your-writes. Background writes below (tz capture,
    // backfills, error log) deliberately keep the raw primary binding.
    const d1 = withD1Session(c.env, c.req.raw);
    // Agent access (the yanyun CLI): a yyag_ Bearer token resolves
    // to its OAuth grant viewer and the operation passes the scope
    // gate before execution (domains/platform/agent-graphql.ts).
    // An agent token that does not resolve is a hard 401 — never a
    // silent downgrade to the anonymous/session path.
    const agentToken = agentBearerToken(c.req.header('authorization'));
    const agent = agentToken
      ? await resolveAgentViewer(d1.env, agentToken).catch(() => null)
      : null;
    if (agentToken && !agent) {
      return new Response(JSON.stringify({
        errors: [{ message: 'Invalid or expired agent token.', extensions: { code: 'AGENT_UNAUTHORIZED' } }],
      }), {
        status: 401,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'www-authenticate': `Bearer resource_metadata="${new URL(c.req.url).origin}/.well-known/oauth-protected-resource"`,
        },
      });
    }
    const agentVerdict = agent ? gateAgentOperation(bodyText, agent.grant.scopes) : null;
    if (agent && agentVerdict && !agentVerdict.ok) {
      return new Response(JSON.stringify({
        errors: [{ message: agentVerdict.message, extensions: { code: agentVerdict.code } }],
      }), { status: 403, headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    if (agent && agentVerdict && !agentRateLimitOk(agent.grant.id, agentVerdict.write)) {
      return new Response(JSON.stringify({
        errors: [{ message: 'Rate limit exceeded.', extensions: { code: 'AGENT_RATE_LIMITED' } }],
      }), { status: 429, headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    // Sessions with incomplete Discord authorization are voided here
    // (user=null + cookie cleared), same path as having no cookie.
    const checked = agent
      ? { user: agent.user, clearCookie: false, localePref: null }
      : await getSessionUserChecked(c.req.raw, d1.env)
        .catch(() => ({ user: null, clearCookie: false, localePref: null }));
    // Locale: the frontend sends x-locale (mirroring account preference or
    // browser language); the backend negotiates it to a supported locale
    // (zh-TW/en/es/fr, else zh-CN source). A signed-in user's stored
    // account preference (users.locale_pref) beats the header — server
    // wins. The preference rides the session check's parallel read wave
    // (raw stored value; validated here exactly as getUserLocalePref did).
    const browserLocale = negotiateLocale(c.req.header('x-locale'));
    const pref = checked.user ? validateLocalePref(checked.localePref) : null;
    const locale = pref || (agent && !c.req.header('x-locale') ? agent.locale : browserLocale);
    // Member timezone capture (migration 0040): persist the signed-in
    // member's current zone from this request's x-tz — change-only, in
    // the background, never blocking or failing the request. This is
    // what lets the car home-zone resolution use the guild's own
    // people's zones (groupings/car-tz.ts rings 2-3); junk header
    // values are rejected by the same validation as the car capture.
    if (checked.user) {
      const reqTz = capturedTzOrNull(c.req.header('x-tz'));
      if (reqTz) {
        try {
          c.executionCtx.waitUntil(
            recordUserLastTzIfChanged(c.env.DB, checked.user.userId, reqTz).catch(() => {}),
          );
        } catch { /* silent when there is no executionCtx */ }
      }
    }
    // Fresh request per produce() call: the captured body can be
    // replayed for a stale-while-revalidate refresh, and Yoga must
    // receive the exact request object the Context carries (it
    // assigns context.request when they differ, and Context.request
    // is getter-only).
    const yogaRequest = bodyText === null ? c.req.raw : new Request(c.req.raw.url, {
      method: c.req.raw.method,
      headers: c.req.raw.headers,
      body: bodyText,
    });
    // Assembly edge: build the three-layer context once — RequestContext
    // (framework) wraps env/request/executionCtx, ViewerContext carries
    // identity only; resolvers and shells receive the Context layer.
    const gqlCtx = buildContext(
      { env: d1.env, request: yogaRequest, executionCtx: c.executionCtx },
      {
        user: checked.user,
        locale,
        browserLocale,
        // Client timezone (IANA): time copy in the mobile block tree is
        // rendered in the viewer's timezone; grouping create/time-edit
        // also captures it as the car's home timezone (car-tz.ts).
        // Both clients send it (mobile relay + web relay).
        tz: c.req.header('x-tz') || (agent ? agent.tz : null),
      },
    );
    // Seed the locale-preference request memo with the raw value the
    // session check already read, so loadMyLocalePref inside GraphQL
    // does not re-read the same users row.
    if (checked.user) {
      gqlCtx._memo.set('myLocalePref', Promise.resolve(checked.localePref ?? null));
    }
    // Materialize the per-request loader registry on the parent
    // Context: batched operations inherit it through their
    // Object.create child context instead of forking per operation.
    loadersOf(gqlCtx);
    // Force-update gate (domains/platform/force-update.ts): a client
    // declaring a blocks version below the supported floor is refused
    // before execution; a stale document from a pre-header client is
    // rewritten after execution from its validation errors. Both
    // answer the same UPDATE_REQUIRED payload in the negotiated
    // locale. No compatibility shims for retired schema surface.
    const res = belowFloor
      ? new Response(updateRequiredBodyForRequest(bodyText, locale), {
        headers: { 'content-type': 'application/json; charset=utf-8' },
      })
      : await rewriteStaleDocumentResponse(await yoga.fetch(yogaRequest, gqlCtx), locale);
    // Agent writes land in the guild audit (agent.join / leave /
    // proxy / create); the pass reads the executed response and
    // records only payloads that landed. Background, never blocks.
    if (agent && agentVerdict && agentVerdict.mutations.length) {
      try {
        const auditText = await res.clone().text().catch(() => '');
        c.executionCtx.waitUntil(
          auditAgentWrites(c.env, agent, bodyText, agentVerdict, auditText).catch(() => {}),
        );
      } catch { /* silent when there is no executionCtx */ }
    }
    // One-off lazy backfill (legacy cars without a creator get seat 1
    // registered): guarded inside by a production-host gate + settings
    // flag, never fires on preview/localhost; runs via waitUntil and
    // fails silently without affecting this request.
    try { c.executionCtx.waitUntil(maybeRunCreatorBackfill(c.env, c.req.raw)); } catch { /* silent when there is no executionCtx */ }
    // One-off manual ownership fix (cars 39/40, specified by the user
    // 2026-10-25): same production-host gate + settings flag as above,
    // never fires on preview.
    try { c.executionCtx.waitUntil(maybeRunCreatorManualFix(c.env, c.req.raw)); } catch { /* silent when there is no executionCtx */ }
    // GraphQL-layer 5xx sink: single-field uncaught errors are logged by
    // the yoga plugin in graphql.ts; this catches whole-request failures.
    if (res.status >= 500) {
      try { c.executionCtx.waitUntil(logError(c.env.DB, { source: 'graphql', name: 'HttpError', message: `GraphQL 请求返回 ${res.status}` })); }
      catch { /* silent when there is no executionCtx */ }
    }
    // Return the session bookmark so the client can anchor its next
    // request at-or-after everything this one observed/wrote.
    const bookmark = d1.bookmark();
    if (checked.clearCookie || bookmark) {
      const headers = new Headers(res.headers);
      if (bookmark) headers.set(D1_BOOKMARK_HEADER, bookmark);
      if (checked.clearCookie) {
        for (const cookie of sessionCookieHeaders('', 0, new URL(c.req.url).hostname)) {
          headers.append('set-cookie', cookie);
        }
      }
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }
    return res;
  };
  if (cacheKey) {
    const cache = defaultEdgeCache();
    if (cache) {
      let waitUntil: ((promise: Promise<unknown>) => void) | undefined;
      try {
        const executionCtx = c.executionCtx;
        waitUntil = (promise) => executionCtx.waitUntil(promise);
      } catch { /* no executionCtx: refresh runs fire-and-forget */ }
      return serveAnonymousCached({ cache, keyUrl: cacheKey, produce, waitUntil });
    }
  }
  const res = await produce();
  const headers = new Headers(res.headers);
  headers.set(EDGE_CACHE_HEADER, 'BYPASS');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
});

// Unmatched /api/* -> 404.
app.notFound((c: any) => err('接口不存在', 404));

async function handleGuildLive(request: any, env: any, slug: string) {
  if (request.headers.get('Upgrade') !== 'websocket') {
    return err('需要 WebSocket 连接', 426);
  }
  if (!env.GUILD_HUB) return err('实时服务未启用', 503);
  const checked = await getSessionUserChecked(request, env)
    .catch(() => ({ user: null, clearCookie: false }));
  const access: any = await getGuildAccess(env.DB, checked.user, slug, request)
    .catch(() => ({ exists: false, canView: false }));
  if (!access.exists || !access.canView) {
    const headers = new Headers({ 'content-type': 'application/json; charset=utf-8' });
    if (checked.clearCookie) {
      for (const cookie of sessionCookieHeaders('', 0, new URL(request.url).hostname)) {
        headers.append('set-cookie', cookie);
      }
    }
    return new Response(JSON.stringify({ ok: false, message: '无权订阅该百业的实时更新' }), { status: 403, headers });
  }
  const stub = env.GUILD_HUB.get(env.GUILD_HUB.idFromName('guild:' + access.slug));
  return stub.fetch(request);
}
async function handleFetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Platform subdomains (white-label tier A): a {slug}.yanyun.app
    // host exists as a site only while that guild's subdomain switch
    // is on. An unopened or unknown subdomain gets the plain 404 for
    // every path — identical either way, so labels cannot be
    // enumerated and main-site content never leaks onto arbitrary
    // hosts. When a subdomain resolves, hostGuild/hostOrigin thread
    // through the SPA dispatch below; every main-host path is
    // byte-identical to before (both stay null).
    let hostGuild: string | null = null;
    let hostOrigin: string | null = null;
    if (parseGuildSubdomainSlug(url.hostname)) {
      hostGuild = await resolveGuildSubdomain(env.DB, url.hostname).catch(() => null);
      if (!hostGuild) return new Response('Not found', { status: 404 });
      hostOrigin = guildSubdomainOrigin(hostGuild);
    } else if (isCustomDomainCandidateHost(url.hostname)) {
      // Guild custom domains (white-label tier B, P23): a foreign
      // host is a guild's site only while its binding is live AND
      // the Cloudflare for SaaS seam is configured. A host a
      // binding NAMES but that is not live (pending / disabled /
      // tier-lapsed / seam off) gets the same plain 404 — a
      // guild's own domain never serves the main site. A host no
      // binding names is not ours: fall through to today's exact
      // behavior (both stay null), so previews, localhost and
      // stray foreign hosts are untouched.
      const look = await lookupGuildCustomDomainHost(
        env.DB, url.hostname, customDomainSaasConfigured(env),
      ).catch(() => null);
      if (look?.kind === 'active') {
        hostGuild = look.slug;
        hostOrigin = `https://${url.hostname.toLowerCase()}`;
      } else if (look?.kind === 'known') {
        return new Response('Not found', { status: 404 });
      }
    }

    // Discord OAuth (login/callback/logout): handled by the Worker, not the SPA.
    if (path === '/auth/discord/login') return handleDiscordLogin(request, env);
    if (path === '/auth/discord/callback') return handleDiscordCallback(request, env);
    if (path === '/auth/logout') return handleLogout(request);

    // Live push subscription (WS): separate from Hono REST/GraphQL routing.
    if (path === '/ws/lobby') return openLobby(request, env);
    if (path.startsWith('/ws/guild/')) {
      const slug = decodeURIComponent(path.slice('/ws/guild/'.length).split('/')[0] || '');
      return handleGuildLive(request, env, slug);
    }

    if (path.startsWith('/api/') || path === '/graphql' || path === '/stripe/webhook' || path.startsWith('/.well-known/') || path.startsWith('/oauth/') || path === '/mcp' || path === '/llms.txt' || /^\/guilds\/[^/]+\/avatar$/.test(path) || /^\/calendar\/[^/]+\.ics$/.test(path) || /^\/c\/[^/]+$/.test(path)) {
      return app.fetch(request, env, ctx);
    }

    const serveAsset = async (assetPath: string) => {
      const u = new URL(request.url);
      u.pathname = assetPath;
      let res = await env.ASSETS.fetch(new Request(u.toString(), request));
      // The asset layer may clean-URL-redirect .html; follow internally so
      // the browser URL stays unchanged.
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (loc) res = await env.ASSETS.fetch(new Request(new URL(loc, u).toString(), request));
      }
      return res;
    };
    const findTenant = async (slug: string) => {
      try {
        return await getTenantSlug(env.DB, slug);
      } catch { return null; } // Table not created yet = no tenant.
    };
    // React SPA entry: serve index.html with OG tags injected (null = none).
    const serveSpa = async (ogTags: any) => {
      const res = await serveAsset('/index.html');
      if (!res.ok) return res;
      let html = await res.text();
      if (ogTags) {
        const idx = html.indexOf('</head>');
        if (idx !== -1) html = html.slice(0, idx) + ogTags + '\n' + html.slice(idx);
      }
      return new Response(html, {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' },
      });
    };

    // Legacy admin pages + old-path redirects. The retired hub
    // portal's page now lands on the home page — the admin surface
    // lives in the settings dialog there (platform admin page).
    if (path === '/hub-admin.html') return Response.redirect(new URL('/', url).toString(), 301);
    if (path === '/index.html' || path === '/admin.html') {
      return Response.redirect(new URL('/', url).toString(), 301);
    }
    if (path === '/gadmin.html') {
      return Response.redirect(new URL('/', url).toString(), 301); // Must be visited with a slug.
    }

    const seg = path.split('/').filter(Boolean);
    const slugRe = /^[a-z0-9-]{2,30}$/;
    // Legacy share path /<slug>/cars/:id -> /<slug>/car/:id.
    if (seg.length === 3 && seg[1] === 'cars' && slugRe.test(seg[0]) && /^\d+$/.test(seg[2])) {
      if (await findTenant(seg[0])) {
        return Response.redirect(new URL(`/${seg[0]}/car/${seg[2]}`, url).toString(), 301);
      }
    }
    // Subdomain-native shapes: on the guild's own subdomain the slug
    // segment is the host itself, so /car/:id and /admin are this
    // guild's car page / admin page, and / is its front page. Other
    // guilds' slug paths do not exist under this host (plain 404 in
    // the shared branches below).
    if (hostGuild && hostOrigin) {
      if (seg.length === 2 && seg[0] === 'cars' && /^\d+$/.test(seg[1])) {
        return Response.redirect(new URL(`/car/${seg[1]}`, url).toString(), 301);
      }
      if (seg.length === 2 && seg[0] === 'car' && /^\d+$/.test(seg[1])) {
        return serveSpa(await carOgTags(env, hostGuild, seg[1], `${hostOrigin}/car/${seg[1]}`));
      }
      if (seg.length === 1 && seg[0] === 'admin') return serveSpa(null);
    }
    // / -> guild hub (React) + home OG; on a guild subdomain, the
    // guild's own front page + its OG tags (og:url = the subdomain root).
    if (path === '/') {
      return serveSpa(hostGuild && hostOrigin
        ? await guildOgTags(env, hostGuild, `${hostOrigin}/`)
        : hubOgTags());
    }
    // /b/:code -> public build share page (React, anonymous) + build OG
    // tags; unknown/revoked codes inject nothing and the page renders
    // its not-found state. The static segment must win over /:slug.
    if (seg.length === 2 && seg[0] === 'b') {
      return serveSpa(await buildOgTags(env, seg[1]));
    }
    // /s/:code -> public car share page (React, anonymous) + the car's
    // OG tags resolved through the share code; unknown/dead codes
    // inject nothing and the page renders its not-found state. Same
    // static-segment precedence as /b/:code.
    if (seg.length === 2 && seg[0] === 's') {
      return serveSpa(await carShareOgTags(env, seg[1]));
    }
    // /<slug>/car/:id -> car detail (React) + car OG; unknown tenants still
    // get the SPA, which renders the not-found state.
    if (seg.length === 3 && seg[1] === 'car' && slugRe.test(seg[0]) && /^\d+$/.test(seg[2])) {
      if (await findTenant(seg[0])) {
        if (hostGuild && seg[0] !== hostGuild) return new Response('Not found', { status: 404 });
        return serveSpa(await carOgTags(env, seg[0], seg[2],
          hostGuild && hostOrigin ? `${hostOrigin}/car/${seg[2]}` : undefined));
      }
      return serveSpa(null);
    }
    // /<slug> -> guild front page (React) + guild OG.
    if (seg.length === 1 && slugRe.test(seg[0])) {
      if (await findTenant(seg[0])) {
        if (hostGuild && seg[0] !== hostGuild) return new Response('Not found', { status: 404 });
        return serveSpa(await guildOgTags(env, seg[0],
          hostGuild && hostOrigin ? `${hostOrigin}/` : undefined));
      }
      return serveSpa(null);
    }
    // Static assets (React build output, admin JS/CSS, images).
    const res = await env.ASSETS.fetch(request);
    // SPA fallback: unknown extensionless paths go to the client router.
    if (res.status === 404 && request.method === 'GET' && !/\.[a-z0-9]+$/i.test(path)) {
      return serveSpa(null);
    }
    return res;
}

export default {
  // Whole-request sink (audit A7): uncaught errors from handleFetch land
  // in error_log with a uniform 500; logging failures stay silent and
  // must never throw a second error.
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    configureGateRuntime(env);
    try {
      return await handleFetch(request, env, ctx);
    } catch (e) {
      try { ctx.waitUntil(logError(env.DB, { source: 'worker', error: e, context: { path: new URL(request.url).pathname } })); }
      catch { void logError(env.DB, { source: 'worker', error: e }); }
      return err('服务器内部错误', 500);
    }
  },
  // Daily backup snapshot to the private R2 bucket (see wrangler.toml
  // [triggers]); the run leaves a system audit row, failures land in
  // error_log via the backup service.
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    configureGateRuntime(env);
    void event;
    ctx.waitUntil(runScheduledBackup(env));
    // Account-deletion sweep rides the same daily cron (no separate
    // scheduler): accounts whose 7-day cooling-off has expired are
    // executed here. Failures are contained per account inside the
    // sweep; the .catch is belt-and-braces so the backup above can
    // never be affected.
    ctx.waitUntil(runDueAccountDeletions(env.DB).catch(() => 0));
  },
};
