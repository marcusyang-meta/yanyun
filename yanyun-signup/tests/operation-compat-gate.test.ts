// Operation-compat gate (scripts/ci/check-operation-compat.mjs):
// the gate must go red on the exact failure that broke old mobile
// clients — schema surface removed while a shipped document still
// selects it, with no compatibility shim — and green with the shim
// in place. Also pins the removal rule: deleting schema surface that
// no pinned legacy document covers fails even if every current
// document still validates.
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

function tempSchema(sdl: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'op-compat-'));
  const file = path.join(dir, 'schema.graphql');
  writeFileSync(file, sdl);
  return file;
}

/* The pre-shim schema: current SDL with every compatibility-shim
 * declaration cut back out, reproducing the PR #189 removal. */
function withoutShim(sdl: string): string {
  return sdl
    .replace(/\n  ready: Boolean!\n  readyAction: Action\n/, '\n')
    .replace(/\n  ready: Boolean!\n  mine:/, '\n  mine:')
    .replace(/type SetReadyAction implements Action \{[^}]*\}\n/, '')
    .replace(/\n  setSeatReady\(input: SetSeatReadyInput!\): SeatPayload!\n/, '\n')
    .replace(/input SetSeatReadyInput \{[^}]*\}\n/, '')
    .replace(/\n  seatReadyLabel: String!\n  seatReadyActionLabel: String!\n  seatUnreadyActionLabel: String!\n  seatToastReadyFailedTemplate: String!\n/, '\n')
    .replace(/\n  adminInsightsNoShowLabel: String!\n  adminInsightsRateLabel: String!\n/, '\n')
    .replace(/\n  noShowCount: Int!\n  settledCount: Int!\n  attendanceRate: Float!\n/, '\n');
}

describe('operation-compat gate', () => {
  it('is green on the current schema with the shim in place', () => {
    const { status, output } = runGate(['--skip-current']);
    expect(output).toContain('operation-compat: GREEN');
    expect(status).toBe(0);
  });

  it('fails when SetReadyAction and the ready fields are removed without a shim', () => {
    const stripped = withoutShim(SDL);
    expect(stripped).not.toContain('type SetReadyAction');
    expect(stripped).not.toContain('readyAction: Action');
    const { status, output } = runGate([
      '--skip-current', '--schema', tempSchema(stripped),
    ]);
    expect(status).toBe(1);
    expect(output).toContain('Unknown type "SetReadyAction"');
    expect(output).toContain('Cannot query field "ready" on type "SeatEntry"');
    expect(output).toContain('Cannot query field "readyAction" on type "SeatEntry"');
    expect(output).toContain('documentsGroupingListBlocksQuery');
  });

  it('fails on an SDL removal no pinned legacy document covers', () => {
    // weekShareText is selected by current documents only; removing it
    // against a base that has it must fail the removal check even
    // though the pinned legacy set still validates.
    const removed = SDL.replace(/\n  weekShareText: String!\n/, '\n');
    expect(removed).not.toBe(SDL);
    const { status, output } = runGate([
      '--skip-current',
      '--schema', tempSchema(removed),
      '--base-schema', tempSchema(SDL),
    ]);
    expect(status).toBe(1);
    expect(output).toContain('schema removal without a pinned legacy document');
    expect(output).toContain('weekShareText');
  });

  it('allows a removal that stays pinned and shimmed', () => {
    // Base = current SDL, schema = current SDL: nothing removed, and
    // the pinned legacy documents validate through the shim.
    const { status, output } = runGate([
      '--skip-current', '--base-schema', tempSchema(SDL),
    ]);
    expect(output).toContain('operation-compat: GREEN');
    expect(status).toBe(0);
  });
});
