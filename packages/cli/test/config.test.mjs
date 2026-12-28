import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { configPath, loadConfig, normalizeServer, saveConfig } from '../src/config.mjs';

test('configPath: env override, XDG, home fallback', () => {
  assert.equal(configPath({ YANYUN_CONFIG: '/tmp/x.json' }, '/home/u'), '/tmp/x.json');
  assert.equal(
    configPath({ XDG_CONFIG_HOME: '/xdg' }, '/home/u'),
    path.join('/xdg', 'yanyun', 'config.json'),
  );
  assert.equal(
    configPath({}, '/home/u'),
    path.join('/home/u', '.config', 'yanyun', 'config.json'),
  );
});

test('normalizeServer strips trailing slash, rejects junk', () => {
  assert.equal(normalizeServer('https://yanyun.app/'), 'https://yanyun.app');
  assert.equal(normalizeServer('http://127.0.0.1:8787'), 'http://127.0.0.1:8787');
  assert.throws(() => normalizeServer('yanyun.app'));
  assert.throws(() => normalizeServer('ftp://x'));
});

test('save/load roundtrip with owner-only modes', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'yanyun-cli-test-'));
  const file = path.join(dir, 'sub', 'config.json');
  await saveConfig(file, { server: 'https://yanyun.app', clientId: 'c1' });
  assert.deepEqual(await loadConfig(file), { server: 'https://yanyun.app', clientId: 'c1' });
  if (process.platform !== 'win32') {
    assert.equal((await stat(file)).mode & 0o777, 0o600);
    assert.equal((await stat(path.dirname(file))).mode & 0o777, 0o700);
  }
  // Rewrite keeps 0600 even though the file already existed.
  await saveConfig(file, { server: 'https://yanyun.app', clientId: 'c2' });
  assert.equal((await loadConfig(file)).clientId, 'c2');
  if (process.platform !== 'win32') {
    assert.equal((await stat(file)).mode & 0o777, 0o600);
  }
});

test('loadConfig reads missing/corrupt as empty', async () => {
  assert.deepEqual(await loadConfig('/nonexistent-dir-xyz/config.json'), {});
});
