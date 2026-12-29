import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createGraphqlClient, DOC_GUILDS } from '../src/graphql.mjs';
import { loadConfig, saveConfig } from '../src/config.mjs';

async function tmpConfig(config) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'yanyun-cli-test-'));
  const file = path.join(dir, 'config.json');
  if (config) await saveConfig(file, config);
  return file;
}

const okGuilds = () => Response.json({ data: { viewer: { guilds: [] } } });

test('YANYUN_TOKEN is used directly, never refreshed', async () => {
  const configFile = await tmpConfig(null);
  let calls = 0;
  const client = createGraphqlClient({
    env: { YANYUN_TOKEN: 'yyag_env', YANYUN_SERVER: 'https://yanyun.app' },
    configFile,
    fetchImpl: async (url, init) => {
      calls++;
      assert.equal(init.headers.authorization, 'Bearer yyag_env');
      return new Response(JSON.stringify({ error: 'invalid_token' }), { status: 401 });
    },
  });
  await assert.rejects(() => client.request(DOC_GUILDS), /YANYUN_TOKEN 无效/);
  assert.equal(calls, 1);
});

test('expired token refreshes before the request and persists rotation', async () => {
  const configFile = await tmpConfig({
    server: 'https://yanyun.app',
    clientId: 'cli_1',
    accessToken: 'yyag_old',
    refreshToken: 'yygr_old',
    expiresAt: Date.now() - 1000,
    scope: 'read signup',
  });
  const seen = [];
  const client = createGraphqlClient({
    env: {},
    configFile,
    fetchImpl: async (url, init) => {
      seen.push(url);
      if (url.endsWith('/oauth/token')) {
        const form = new URLSearchParams(init.body);
        assert.equal(form.get('grant_type'), 'refresh_token');
        assert.equal(form.get('refresh_token'), 'yygr_old');
        assert.equal(form.get('client_id'), 'cli_1');
        return Response.json({
          access_token: 'yyag_new', refresh_token: 'yygr_new',
          expires_in: 3600, scope: 'read signup',
        });
      }
      assert.equal(init.headers.authorization, 'Bearer yyag_new');
      return okGuilds();
    },
  });
  await client.request(DOC_GUILDS);
  assert.deepEqual(seen, ['https://yanyun.app/oauth/token', 'https://yanyun.app/graphql']);
  const saved = await loadConfig(configFile);
  assert.equal(saved.accessToken, 'yyag_new');
  assert.equal(saved.refreshToken, 'yygr_new');
});

test('401 triggers exactly one refresh + retry', async () => {
  const configFile = await tmpConfig({
    server: 'https://yanyun.app',
    clientId: 'cli_1',
    accessToken: 'yyag_stale',
    refreshToken: 'yygr_1',
    expiresAt: Date.now() + 3600_000,
    scope: 'read',
  });
  let graphqlCalls = 0;
  let tokenCalls = 0;
  const client = createGraphqlClient({
    env: {},
    configFile,
    fetchImpl: async (url, init) => {
      if (url.endsWith('/oauth/token')) {
        tokenCalls++;
        return Response.json({
          access_token: 'yyag_fresh', refresh_token: 'yygr_2', expires_in: 3600, scope: 'read',
        });
      }
      graphqlCalls++;
      if (init.headers.authorization === 'Bearer yyag_stale') {
        return new Response('{}', { status: 401 });
      }
      assert.equal(init.headers.authorization, 'Bearer yyag_fresh');
      return okGuilds();
    },
  });
  await client.request(DOC_GUILDS);
  assert.equal(graphqlCalls, 2);
  assert.equal(tokenCalls, 1);
  assert.equal((await loadConfig(configFile)).refreshToken, 'yygr_2');
});

test('403 explains the scope problem; GraphQL errors surface verbatim', async () => {
  const configFile = await tmpConfig(null);
  const forbidden = createGraphqlClient({
    env: { YANYUN_TOKEN: 'yyag_x' },
    configFile,
    fetchImpl: async () => Response.json({
      errors: [{
        message: 'This grant lacks the create scope required for createGrouping.',
        extensions: { code: 'AGENT_SCOPE_DENIED' },
      }],
    }, { status: 403 }),
  });
  await assert.rejects(() => forbidden.request(DOC_GUILDS), (err) => {
    assert.match(err.message, /lacks the create scope/);
    assert.match(err.message, /yanyun login --scope/);
    assert.equal(err.errorCode, 'AGENT_SCOPE_DENIED');
    return true;
  });

  const gqlError = createGraphqlClient({
    env: { YANYUN_TOKEN: 'yyag_x' },
    configFile,
    fetchImpl: async () => Response.json({
      errors: [{ message: '车队不存在', extensions: { code: 'NOT_FOUND' } }],
    }),
  });
  await assert.rejects(() => gqlError.request(DOC_GUILDS), (err) => {
    assert.equal(err.message, '车队不存在');
    assert.equal(err.errorCode, 'NOT_FOUND');
    return true;
  });
});

test('no login and no env token is a clear error', async () => {
  const configFile = await tmpConfig(null);
  const client = createGraphqlClient({
    env: {},
    configFile,
    fetchImpl: async () => { throw new Error('must not fetch'); },
  });
  await assert.rejects(() => client.request(DOC_GUILDS), /尚未登录/);
});
