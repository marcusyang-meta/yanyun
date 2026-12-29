import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { generatePkce, login, pkceChallenge, validateScope } from '../src/auth.mjs';
import { loadConfig } from '../src/config.mjs';
import { UsageError } from '../src/errors.mjs';

test('PKCE S256 matches the RFC 7636 appendix B vector', () => {
  assert.equal(
    pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
    'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  );
  const { verifier, challenge } = generatePkce();
  assert.match(verifier, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(challenge, pkceChallenge(verifier));
});

test('validateScope dedupes and rejects unknown atoms', () => {
  assert.equal(validateScope('read signup signup'), 'read signup');
  assert.throws(() => validateScope('read admin'), UsageError);
  assert.throws(() => validateScope('  '), UsageError);
});

/** Mock authorization server + simulated browser redirect. */
function mockAuthServer({ onRegister } = {}) {
  const calls = { register: 0, tokenForms: [] };
  let authorizeUrl = null;
  const fetchImpl = async (url, init = {}) => {
    if (url.endsWith('/oauth/register')) {
      calls.register++;
      const body = JSON.parse(init.body);
      assert.equal(body.client_name, 'yanyun CLI');
      assert.deepEqual(body.redirect_uris, ['http://127.0.0.1/callback']);
      onRegister?.(body);
      return Response.json({ client_id: 'cli_test' }, { status: 201 });
    }
    if (url.endsWith('/oauth/token')) {
      const form = new URLSearchParams(init.body);
      calls.tokenForms.push(form);
      // The verifier must hash to the challenge sent to /authorize.
      const challenge = new URL(authorizeUrl).searchParams.get('code_challenge');
      assert.equal(pkceChallenge(form.get('code_verifier')), challenge);
      assert.equal(form.get('grant_type'), 'authorization_code');
      assert.equal(form.get('client_id'), 'cli_test');
      return Response.json({
        access_token: 'yyag_test',
        refresh_token: 'yygr_test',
        expires_in: 3600,
        scope: 'read signup proxy create',
      });
    }
    throw new Error(`unexpected fetch ${url}`);
  };
  const openUrl = (url) => {
    authorizeUrl = url;
    const params = new URL(url).searchParams;
    assert.equal(params.get('response_type'), 'code');
    assert.equal(params.get('code_challenge_method'), 'S256');
    const redirect = new URL(params.get('redirect_uri'));
    redirect.searchParams.set('code', 'auth-code-1');
    redirect.searchParams.set('state', params.get('state'));
    // Simulate the browser landing on the loopback callback.
    setTimeout(() => { fetch(redirect).catch(() => {}); }, 10);
  };
  return { calls, fetchImpl, openUrl, getAuthorizeUrl: () => authorizeUrl };
}

test('login registers once, runs loopback PKCE flow, persists tokens', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'yanyun-cli-test-'));
  const configFile = path.join(dir, 'config.json');
  const mock = mockAuthServer();

  const config = await login({
    server: 'https://yanyun.app',
    scope: 'read signup proxy create',
    configFile,
    fetchImpl: mock.fetchImpl,
    openUrl: mock.openUrl,
  });
  assert.equal(mock.calls.register, 1);
  assert.equal(config.clientId, 'cli_test');
  assert.equal(config.accessToken, 'yyag_test');
  assert.equal(config.refreshToken, 'yygr_test');
  assert.ok(config.expiresAt > Date.now());
  assert.deepEqual(await loadConfig(configFile), config);

  // Second login on the same server reuses the registered client.
  await login({
    server: 'https://yanyun.app',
    scope: 'read',
    configFile,
    fetchImpl: mock.fetchImpl,
    openUrl: mock.openUrl,
  });
  assert.equal(mock.calls.register, 1);
  const scope = new URL(mock.getAuthorizeUrl()).searchParams.get('scope');
  assert.equal(scope, 'read');
});

test('login re-registers when the server changes', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'yanyun-cli-test-'));
  const configFile = path.join(dir, 'config.json');
  const mock = mockAuthServer();
  await login({
    server: 'https://yanyun.app', scope: 'read', configFile,
    fetchImpl: mock.fetchImpl, openUrl: mock.openUrl,
  });
  await login({
    server: 'https://staging.example', scope: 'read', configFile,
    fetchImpl: mock.fetchImpl, openUrl: mock.openUrl,
  });
  assert.equal(mock.calls.register, 2);
  assert.equal((await loadConfig(configFile)).server, 'https://staging.example');
});
