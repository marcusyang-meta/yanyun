import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { API_URL, APP_AUTH_REDIRECT, BLOCKS_VERSION } from './config';
import { getToken, setToken } from './storage';

// Web auth-session return cleanup (not needed on native; calling it is a no-op)
WebBrowser.maybeCompleteAuthSession();

export function extractToken(url: string): string | null {
  const { queryParams } = Linking.parse(url);
  const t = queryParams?.token;
  return typeof t === 'string' && t ? t : null;
}

// Opens the backend login entry in the system secure browser (iOS
// ASWebAuthenticationSession / Android Custom Tab) with the app handoff
// params; on success the backend 302-redirects to
// yanyun://auth-callback?token=<JWT>, without changing the active account.
async function requestDiscordToken(): Promise<string> {
  const loginUrl = `${API_URL}/auth/discord/login?app=${encodeURIComponent(APP_AUTH_REDIRECT)}`;
  const result = await WebBrowser.openAuthSessionAsync(loginUrl, APP_AUTH_REDIRECT);
  if (result.type === 'success' && result.url) {
    const token = extractToken(result.url);
    if (token) return token;
    throw new Error('登录回调没有带回令牌，请重试');
  }
  throw new Error('已取消登录');
}

export async function loginWithDiscord(): Promise<void> {
  await setToken(await requestDiscordToken());
}

// Verify a candidate token without installing it in storage or publishing a
// different viewer into Relay. The server normally prefers cookies to bearer
// tokens, so this check must omit cookies and never follow a redirect.
async function belongsTo(token: string, discordId: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(`${API_URL}/graphql`, {
      method: 'POST', credentials: 'omit', redirect: 'error', signal: controller.signal,
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        'x-blocks-version': String(BLOCKS_VERSION),
      },
      body: JSON.stringify({ query: 'query AccountOwnerQuery { viewer { user { discordId } } }' }),
    });
    if (!response.ok) return false;
    const result = await response.json();
    return !result.errors?.length && result.data?.viewer?.user?.discordId === discordId;
  } finally {
    clearTimeout(timer);
  }
}

// OAuth stamps the account on the server. A recheck is never a login:
// keep the original session, and abandon the operation if it changed.
export async function runAccountAction<T extends { ok: boolean; errorCode?: string | null }>(
  discordId: string | undefined, active: () => boolean, action: () => Promise<T>,
  freshness?: { freshAuthAt?: number | null },
): Promise<T | null> {
  if (!discordId || !active()) return null;
  const token = await getToken();
  if (!token || !active() || !await belongsTo(token, discordId)) return null;
  const current = async () => await getToken() === token && active();
  const verify = async () => {
    try {
      const candidate = await requestDiscordToken();
      return await current() && await belongsTo(candidate, discordId) && await current();
    } catch {
      return false;
    }
  };
  if (!await current()) return null;
  const stale = freshness && (typeof freshness.freshAuthAt !== 'number'
    || Math.floor(Date.now() / 1000) - freshness.freshAuthAt > 600);
  if (stale && !await verify()) return null;
  let result = await action();
  if (!await current()) return null;
  if (freshness && !stale && !result.ok && result.errorCode === 'accountReauthRequired') {
    if (!await verify()) return null;
    result = await action();
    if (!await current()) return null;
  }
  return result;
}

export async function logout(): Promise<void> {
  await setToken(null);
  // Server sessions are stateless JWTs: clearing locally is sign-out (same
  // as Web; the server does not revoke separately before expiry, and Web
  // sign-out only clears the cookie).
  try { await fetch(`${API_URL}/auth/logout`, { method: 'POST' }); } catch { /* Don't block sign-out */ }
}
