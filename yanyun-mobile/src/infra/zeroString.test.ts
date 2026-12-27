// Zero-string guard (mobile rewrite Phase 0): UI copy and game
// vocabulary are server-composed; the client invents no strings.
// Existing CJK in mobile source is registered per file in
// zeroStringBaseline.json (legacy copy, game-vocab tables, and old
// comments) and may only shrink as surfaces migrate. Any increase
// -- a new hardcoded string, JSX copy, or non-English comment --
// fails here. New files start at zero and stay there.
//
// To shrink the baseline after removing legacy copy, lower the
// file's number (or delete its entry at zero). Raising a number
// needs the same justification as adding client copy: there is
// almost never one; compose it on the server instead.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it, expect } from 'vitest';
import baseline from './zeroStringBaseline.json';

const SRC = join(__dirname, '..');
const CJK = /[\u3400-\u9fff]/g;

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === '__generated__') continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) out.push(path);
  }
  return out;
}

describe('zero-string guard', () => {
  it('adds no CJK beyond the registered baseline', () => {
    const allowed = baseline as Record<string, number>;
    const violations: string[] = [];
    for (const file of sourceFiles(SRC)) {
      const rel = `src/${relative(SRC, file)}`;
      const count = (readFileSync(file, 'utf8').match(CJK) ?? []).length;
      const cap = allowed[rel] ?? 0;
      if (count > cap) violations.push(`${rel}: ${count} CJK chars, baseline ${cap}`);
    }
    expect(violations).toEqual([]);
  });

  it('keeps the baseline honest: no stale entries for deleted files', () => {
    const existing = new Set(sourceFiles(SRC).map((f) => `src/${relative(SRC, f)}`));
    for (const rel of Object.keys(baseline)) {
      expect(existing.has(rel), `baseline entry for missing file ${rel}`).toBe(true);
    }
  });
});
