// Operation-compat gate (scripts/ci/check-operation-compat.mjs)
// under the force-update policy (marcus, 2026-12-28: no compatibility
// shims, 改成最新的): pinned legacy documents that no longer
// validate are reported as force-updated (the server answers them
// UPDATE_REQUIRED) and the gate stays green — but only while the
// force-update gate is intact. Removing the gate, or removing schema
// surface no pinned document covers, turns it red. Current documents
// are covered by the CI run of the gate itself (--skip-current here
// keeps the suite fast; the legacy set is the policy surface).
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const GATE = path.join(ROOT, 'yanyun-signup/scripts/ci/check-operation-compat.mjs');
const SDL = readFileSync(path.join(ROOT, 'packages/schema/schema.graphql'), 'utf8');

function runGate(args: string[]): { status: number; output: string } {
  try {
    const output = execFileSync('node', [GATE, ...args], { encoding: 'utf8' });
    return { status: 0, output };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { status: err.status ?? 1, output: `${err.stdout ?? ''}${err.stderr ?? ''}` };
  }
}

function tempFile(name: string, content: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'op-compat-'));
  const file = path.join(dir, name);
  writeFileSync(file, content);
  return file;
}

/* A base SDL from before the ready removal: current SDL with the
 * SeatEntry ready fields put back, so the diff against the current
 * schema is exactly the breaking removal the legacy set pins. */
function withReadyFields(sdl: string): string {
  const anchor = '  isLeader: Boolean!\n  action: Action\n';
  expect(sdl).toContain(anchor);
  return sdl.replace(anchor, '  isLeader: Boolean!\n  ready: Boolean!\n  readyAction: Action\n  action: Action\n');
}

describe('operation-compat gate', () => {
  it('is green with legacy documents force-updated, no shim', () => {
    // The ready shim is gone from the schema; the pinned legacy
    // documents fail validation and are reported as force-updated.
    expect(SDL).not.toContain('type SetReadyAction');
    const { status, output } = runGate(['--skip-current']);
    expect(output).toContain('operation-compat: GREEN');
    expect(output).toContain('force-updated via UPDATE_REQUIRED');
    expect(output).toContain('documentsGroupingListBlocksQuery');
    expect(status).toBe(0);
  });

  it('fails when the force-update gate is removed', () => {
    const { status, output } = runGate([
      '--skip-current',
      '--force-update-file', tempFile('force-update.ts', '// gate deleted\n'),
    ]);
    expect(status).toBe(1);
    expect(output).toContain('Unknown type "SetReadyAction"');
    expect(output).toContain('Cannot query field "ready" on type "SeatEntry"');
    expect(output).toContain('force-update gate incomplete');
  });

  it('fails when the worker wiring is removed', () => {
    const { status, output } = runGate([
      '--skip-current',
      '--worker-file', tempFile('worker.ts', '// no wiring\n'),
    ]);
    expect(status).toBe(1);
    expect(output).toContain('worker wiring');
  });

  it('allows a pinned breaking removal while the gate is present', () => {
    const { status, output } = runGate([
      '--skip-current',
      '--base-schema', tempFile('base.graphql', withReadyFields(SDL)),
    ]);
    expect(output).toContain('operation-compat: GREEN');
    expect(output).toContain('removal(s) force-updated: SeatEntry.ready, SeatEntry.readyAction');
    expect(status).toBe(0);
  });

  it('fails a pinned breaking removal when the gate is removed', () => {
    const { status, output } = runGate([
      '--skip-current',
      '--base-schema', tempFile('base.graphql', withReadyFields(SDL)),
      '--force-update-file', tempFile('force-update.ts', '// gate deleted\n'),
    ]);
    expect(status).toBe(1);
    expect(output).toContain('breaking schema removal without the force-update gate');
    expect(output).toContain('SeatEntry.ready');
  });

  it('fails on an SDL removal no pinned legacy document covers', () => {
    // weekShareText is selected by current documents only; removing it
    // against a base that has it must fail even with the gate present:
    // nobody has pinned which shipped client breaks.
    const removed = SDL.replace(/\n  weekShareText: String!\n/, '\n');
    expect(removed).not.toBe(SDL);
    const { status, output } = runGate([
      '--skip-current',
      '--schema', tempFile('schema.graphql', removed),
      '--base-schema', tempFile('base.graphql', SDL),
    ]);
    expect(status).toBe(1);
    expect(output).toContain('schema removal without a pinned legacy document');
    expect(output).toContain('weekShareText');
  });
});
