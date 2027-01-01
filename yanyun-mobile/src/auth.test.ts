import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportMyDataRemote } from './api';
import { loginWithDiscord, runAccountAction } from './auth';

const { open, getToken, setToken } = vi.hoisted(() => ({
  open: vi.fn(), getToken: vi.fn(), setToken: vi.fn(),
}));
vi.mock('expo-web-browser', () => ({ openAuthSessionAsync: open, maybeCompleteAuthSession() {} }));
vi.mock('expo-linking', () => ({
  parse: (url: string) => ({ queryParams: Object.fromEntries(new URL(url).searchParams) }),
}));
vi.mock('./config', () => ({
  API_URL: 'https://fixture.invalid', APP_AUTH_REDIRECT: 'yanyun://auth-callback', BLOCKS_VERSION: 4,
}));
vi.mock('./storage', () => ({ getToken, setToken }));

const success = { type: 'success', url: 'yanyun://auth-callback?token=candidate' };
const denied = { ok: false, errorCode: 'accountReauthRequired' };
const saved = { ok: true };
const active = () => true;
const stale = { freshAuthAt: null };
const fresh = () => ({ freshAuthAt: Math.floor(Date.now() / 1000) });
const owner = (discordId: string) => Response.json({ data: { viewer: { user: { discordId } } } });
const check = vi.fn<() => Promise<Response>>();

beforeEach(() => {
  vi.resetAllMocks();
  getToken.mockResolvedValue('original');
  check.mockImplementation(async () => owner('A'));
  vi.stubGlobal('fetch', check);
  open.mockResolvedValue(success);
});
afterEach(() => { vi.unstubAllGlobals(); });

it('stores a successful regular login but never persists a cancelled login', async () => {
  open.mockResolvedValueOnce({ type: 'cancel' });
  await expect(loginWithDiscord()).rejects.toThrow();
  expect(setToken).not.toHaveBeenCalled();
  await loginWithDiscord();
  expect(setToken).toHaveBeenCalledWith('candidate');
  expect(check).not.toHaveBeenCalled();
});

describe('profile actions', () => {
  afterEach(() => { expect(setToken).not.toHaveBeenCalled(); });
  it.each(['cancel', 'dismiss', 'success'])('stops before mutation on %s without a token', async type => {
    open.mockResolvedValueOnce({ type, url: 'yanyun://auth-callback' });
    const action = vi.fn();
    expect(await runAccountAction('A', active, action, stale)).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });

  it('rejects a different callback account even with a successful OAuth response', async () => {
    check.mockResolvedValueOnce(owner('A')).mockResolvedValueOnce(owner('B'));
    const action = vi.fn();
    expect(await runAccountAction('A', active, action, stale)).toBeNull();
    expect(action).not.toHaveBeenCalled();
    expect(check).toHaveBeenLastCalledWith('https://fixture.invalid/graphql', expect.objectContaining({
      credentials: 'omit', redirect: 'error', headers: expect.objectContaining({ authorization: 'Bearer candidate' }),
    }));
  });

  it('stops on a denied identity query even if it returned partial data', async () => {
    check.mockResolvedValueOnce(owner('A')).mockResolvedValueOnce(Response.json({
      errors: [{ message: 'denied' }], data: { viewer: { user: { discordId: 'A' } } },
    }));
    const action = vi.fn();
    expect(await runAccountAction('A', active, action, stale)).toBeNull();
    expect(action).not.toHaveBeenCalled();
  });

  it('does not start a non-reauth action for a stale screen or an expired session', async () => {
    const action = vi.fn();
    check.mockResolvedValueOnce(owner('B'));
    await runAccountAction('A', active, action);
    getToken.mockResolvedValue(null);
    await runAccountAction('A', active, action);
    expect(action).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it('discards a changed session during OAuth or a detached page during export', async () => {
    const action = vi.fn();
    open.mockImplementationOnce(async () => { getToken.mockResolvedValue('replacement'); return success; });
    expect(await runAccountAction('A', active, action, stale)).toBeNull();
    expect(action).not.toHaveBeenCalled();
    let mounted = true;
    expect(await runAccountAction('A', () => mounted, async () => {
      mounted = false;
      return { ok: true, json: 'private' };
    }, fresh())).toBeNull();
  });

  it('authorizes stale actions once and never loops on a second refusal', async () => {
    const action = vi.fn().mockResolvedValue(denied);
    expect(await runAccountAction('A', active, action, stale)).toEqual(denied);
    expect(action).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it.each(['cancel', 'changed', 'same'])('gates an unexpected server retry on %s', async outcome => {
    const action = vi.fn().mockResolvedValueOnce(denied).mockResolvedValueOnce(saved);
    if (outcome === 'cancel') open.mockResolvedValueOnce({ type: 'cancel' });
    if (outcome === 'changed') check.mockResolvedValueOnce(owner('A')).mockResolvedValueOnce(owner('B'));
    expect(await runAccountAction('A', active, action, fresh())).toEqual(outcome === 'same' ? saved : null);
    expect(action).toHaveBeenCalledTimes(outcome === 'same' ? 2 : 1);
    expect(open).toHaveBeenCalledTimes(1);
  });
});

it('uses the same bearer without cookies for the owner check and the actual export', async () => {
  check.mockResolvedValueOnce(owner('A')).mockResolvedValueOnce(Response.json({
    data: { exportMyData: { ok: true, json: '{}', filename: 'fixture.json', error: null, errorCode: null } },
  }));
  expect(await runAccountAction('A', active, exportMyDataRemote, fresh())).toMatchObject({ ok: true });
  expect(check).toHaveBeenCalledTimes(2);
  for (const call of [1, 2]) {
    expect(check).toHaveBeenNthCalledWith(call, 'https://fixture.invalid/graphql', expect.objectContaining({
      credentials: 'omit', redirect: 'error',
      headers: expect.objectContaining({ authorization: 'Bearer original' }),
    }));
  }
});
