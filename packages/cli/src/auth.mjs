// OAuth 2.1 authorization-code flow against the platform's own
// authorization server: dynamic client registration (once, reused
// from config), PKCE S256, loopback redirect on an ephemeral port,
// refresh-token rotation. The client is public — no secret exists.

import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { CliError, UsageError } from './errors.mjs';
import { loadConfig, saveConfig } from './config.mjs';

export const SCOPE_ATOMS = ['read', 'signup', 'proxy', 'create'];
export const DEFAULT_SCOPE = 'read signup proxy create';
const LOOPBACK_REDIRECT = 'http://127.0.0.1/callback';
const LOGIN_TIMEOUT_MS = 5 * 60 * 1000;

function base64Url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function pkceChallenge(verifier) {
  return base64Url(createHash('sha256').update(verifier).digest());
}

export function generatePkce() {
  const verifier = base64Url(randomBytes(32));
  return { verifier, challenge: pkceChallenge(verifier) };
}

/** Validate + dedupe a requested scope string (server canonicalizes
 * implications: write atoms imply read, proxy implies signup). */
export function validateScope(input) {
  const atoms = [...new Set(String(input).split(/\s+/).filter(Boolean))];
  if (!atoms.length) throw new UsageError('--scope 不能为空');
  for (const atom of atoms) {
    if (!SCOPE_ATOMS.includes(atom)) {
      throw new UsageError(
        `--scope 只支持 ${SCOPE_ATOMS.join(' / ')}，收到「${atom}」`,
      );
    }
  }
  return atoms.join(' ');
}

async function readJsonResponse(res, what) {
  let body = null;
  try {
    body = await res.json();
  } catch { /* non-JSON error page */ }
  if (!res.ok) {
    const detail = body?.error_description || body?.error || `HTTP ${res.status}`;
    throw new CliError(`${what}失败：${detail}`, { errorCode: body?.error || null });
  }
  return body;
}

/** Dynamic client registration. Always registers for the full atom
 * set so a later `login --scope ...` never outgrows the client; the
 * authorize request itself asks only for the wanted scope. */
export async function registerClient({ server, fetchImpl = fetch }) {
  const res = await fetchImpl(`${server}/oauth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'yanyun CLI',
      redirect_uris: [LOOPBACK_REDIRECT],
      scope: DEFAULT_SCOPE,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }),
    signal: AbortSignal.timeout(30_000),
  }).catch(networkError(server));
  const body = await readJsonResponse(res, '客户端注册');
  if (!body?.client_id) throw new CliError('客户端注册失败：服务器未返回 client_id');
  return body.client_id;
}

function networkError(server) {
  return (err) => {
    throw new CliError(`连不上服务器 ${server}：${err?.message || err}`);
  };
}

function normalizeTokenResponse(body, fallbackScope) {
  if (!body?.access_token) throw new CliError('服务器未返回 access_token');
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token || null,
    expiresAt: Date.now() + (Number(body.expires_in) || 3600) * 1000,
    scope: body.scope || fallbackScope || null,
  };
}

async function postToken({ server, form, fetchImpl, what, fallbackScope }) {
  const res = await fetchImpl(`${server}/oauth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(30_000),
  }).catch(networkError(server));
  const body = await readJsonResponse(res, what);
  return normalizeTokenResponse(body, fallbackScope);
}

export function exchangeCode({ server, clientId, code, redirectUri, verifier, scope, fetchImpl = fetch }) {
  return postToken({
    server,
    fetchImpl,
    what: '换取令牌',
    fallbackScope: scope,
    form: {
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    },
  });
}

export function refreshTokens({ server, clientId, refreshToken, scope, fetchImpl = fetch }) {
  return postToken({
    server,
    fetchImpl,
    what: '刷新令牌',
    fallbackScope: scope,
    form: {
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId,
    },
  });
}

/** Loopback callback server on an ephemeral port. The registered
 * redirect URI has no port; the authorization server matches
 * loopback redirects on protocol+host+path, any port (RFC 8252). */
export function startLoopback(state) {
  let settle;
  const codePromise = new Promise((resolve, reject) => {
    settle = { resolve, reject };
  });
  const server = createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname !== '/callback') {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    const page = (title, text) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">`
        + `<title>${title} · 燕云百业</title></head>`
        + `<body style="font-family:serif;text-align:center;padding:48px">`
        + `<h1>${title}</h1><p>${text}</p></body></html>`);
    };
    if (url.searchParams.get('state') !== state) {
      page('授权校验失败', 'state 不匹配，请回到终端重新运行 yanyun login。');
      settle.reject(new CliError('授权回调 state 不匹配，已中止登录。'));
      return;
    }
    const error = url.searchParams.get('error');
    if (error) {
      page('授权未完成', '你拒绝了授权，或授权已失效。可以关闭此页面。');
      settle.reject(new CliError(
        error === 'access_denied'
          ? '授权被拒绝，登录未完成。'
          : `授权失败：${error}`,
        { errorCode: error },
      ));
      return;
    }
    const code = url.searchParams.get('code');
    if (!code) {
      page('授权未完成', '回调缺少授权码，请回到终端重新运行 yanyun login。');
      settle.reject(new CliError('授权回调缺少 code，已中止登录。'));
      return;
    }
    page('登录成功', '可以关闭此页面，回到终端继续。');
    settle.resolve(code);
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        redirectUri: `http://127.0.0.1:${port}/callback`,
        waitForCode(timeoutMs = LOGIN_TIMEOUT_MS) {
          let timer;
          const timeout = new Promise((_, rejectTimeout) => {
            timer = setTimeout(() => rejectTimeout(new CliError(
              '等待浏览器授权超时（5 分钟），请重新运行 yanyun login。',
            )), timeoutMs);
          });
          return Promise.race([codePromise, timeout]).finally(() => clearTimeout(timer));
        },
        close() {
          server.close();
          // Drop keep-alive sockets so the process can exit promptly.
          server.closeAllConnections?.();
        },
      });
    });
  });
}

/** Best-effort browser open; the URL is always printed regardless. */
export function openBrowser(url, platform = process.platform) {
  try {
    const [cmd, args] = platform === 'darwin'
      ? ['open', [url]]
      : platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url]]
        : ['xdg-open', [url]];
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch { /* printed URL is the fallback */ }
}

/**
 * Full login: reuse or register the client, run the browser
 * ceremony, exchange the code, persist the token pair.
 * Returns the saved config.
 */
export async function login({
  server,
  scope = DEFAULT_SCOPE,
  configFile,
  fetchImpl = fetch,
  openUrl = openBrowser,
  browserWillOpen = true,
  log = () => {},
}) {
  const existing = await loadConfig(configFile);
  // A client id belongs to the server that issued it; switching
  // servers means registering a fresh client there.
  let clientId = existing.server === server ? existing.clientId : null;
  if (!clientId) {
    clientId = await registerClient({ server, fetchImpl });
  }

  const { verifier, challenge } = generatePkce();
  const state = base64Url(randomBytes(16));
  const loopback = await startLoopback(state);
  try {
    const authorizeUrl = `${server}/oauth/authorize?${new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: loopback.redirectUri,
      scope,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).toString()}`;
    log(browserWillOpen
      ? '正在打开浏览器完成授权（Discord 登录 + 同意授权）…'
      : '请在浏览器打开下面的链接完成授权（Discord 登录 + 同意授权）：');
    log(`若浏览器未自动打开，请手动访问：\n${authorizeUrl}`);
    openUrl(authorizeUrl);
    const code = await loopback.waitForCode();
    const tokens = await exchangeCode({
      server,
      clientId,
      code,
      redirectUri: loopback.redirectUri,
      verifier,
      scope,
      fetchImpl,
    });
    const config = { server, clientId, ...tokens };
    await saveConfig(configFile, config);
    return config;
  } finally {
    loopback.close();
  }
}
