// Local config: server, OAuth client id, and the token pair.
// Stored at $YANYUN_CONFIG, else $XDG_CONFIG_HOME/yanyun/config.json,
// else ~/.config/yanyun/config.json. Directory 0700, file 0600 —
// the file holds a refresh token, so it is owner-only.

import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { UsageError } from './errors.mjs';

export const DEFAULT_SERVER = 'https://yanyun.app';

export function configPath(env = process.env, homedir = os.homedir()) {
  if (env.YANYUN_CONFIG) return env.YANYUN_CONFIG;
  const base = env.XDG_CONFIG_HOME || path.join(homedir, '.config');
  return path.join(base, 'yanyun', 'config.json');
}

/** Normalize a server base URL: must be http(s), no trailing slash. */
export function normalizeServer(input) {
  const raw = String(input ?? '').trim().replace(/\/+$/, '');
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new UsageError(`服务器地址无效：「${input}」（需要形如 https://yanyun.app）`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new UsageError(`服务器地址无效：「${input}」（只支持 http/https）`);
  }
  return raw;
}

/** Load config; a missing or unreadable file reads as empty so that
 * `yanyun login` can always recover by rewriting it. */
export async function loadConfig(file) {
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveConfig(file, config) {
  const dir = path.dirname(file);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  // Tighten a pre-existing directory too; best-effort on odd setups.
  await chmod(dir, 0o700).catch(() => {});
  await writeFile(file, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  // writeFile's mode only applies on creation; enforce on rewrite.
  await chmod(file, 0o600).catch(() => {});
}
