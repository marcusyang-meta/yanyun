// Minimal argv parser: --flag value, --flag=value, boolean flags,
// repeatable flags, positionals, and a `--` terminator. Unknown or
// malformed flags are usage errors (exit 2), never silently ignored.

import { UsageError } from './errors.mjs';

/**
 * @param {string[]} argv
 * @param {{flags?: Record<string, {type: 'string'|'boolean', repeat?: boolean}>,
 *          aliases?: Record<string, string>}} spec
 * @returns {{flags: Record<string, unknown>, positionals: string[]}}
 */
export function parseArgs(argv, spec = {}) {
  const flagSpec = spec.flags || {};
  const aliases = spec.aliases || {};
  const flags = {};
  const positionals = [];
  let onlyPositional = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (onlyPositional || !arg.startsWith('-') || arg === '-') {
      positionals.push(arg);
      continue;
    }
    if (arg === '--') {
      onlyPositional = true;
      continue;
    }
    let name;
    let inlineValue = null;
    if (arg.startsWith('--')) {
      const body = arg.slice(2);
      const eq = body.indexOf('=');
      if (eq >= 0) {
        name = body.slice(0, eq);
        inlineValue = body.slice(eq + 1);
      } else {
        name = body;
      }
    } else {
      // Short flags are single letters, resolved through aliases.
      name = arg.slice(1);
      if (name.length !== 1) throw new UsageError(`不认识的参数：${arg}（用 --help 查看用法）`);
    }
    const canonical = aliases[name] || name;
    const def = flagSpec[canonical];
    if (!def) throw new UsageError(`不认识的参数：--${name}（用 --help 查看用法）`);

    if (def.type === 'boolean') {
      let value = true;
      if (inlineValue !== null) {
        if (inlineValue === 'true' || inlineValue === '1') value = true;
        else if (inlineValue === 'false' || inlineValue === '0') value = false;
        else throw new UsageError(`--${canonical} 是开关参数，不接受值「${inlineValue}」`);
      }
      flags[canonical] = value;
      continue;
    }

    let value = inlineValue;
    if (value === null) {
      const next = argv[i + 1];
      if (next === undefined || (next.startsWith('--') && next.length > 2)) {
        throw new UsageError(`--${canonical} 缺少值`);
      }
      value = next;
      i++;
    }
    if (def.repeat) {
      if (!Array.isArray(flags[canonical])) flags[canonical] = [];
      flags[canonical].push(value);
    } else {
      flags[canonical] = value;
    }
  }
  return { flags, positionals };
}

/** Parse an integer flag value or raise a usage error. */
export function intFlag(value, name) {
  if (value === undefined) return undefined;
  if (!/^-?\d+$/.test(String(value).trim())) {
    throw new UsageError(`--${name} 需要整数，收到「${value}」`);
  }
  return Number.parseInt(value, 10);
}
