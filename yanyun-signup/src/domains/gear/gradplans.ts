/* Account-synced graduation plans (毕业测算方案): the Companion's
 * saved plans, stored per account like the gear library so they
 * follow the member across machines instead of dying with one
 * localStorage. Row access goes through the data layer (gear.ts);
 * this file owns payload serialization and input sanitization.
 * Every read/write is scoped by user_id: another user's plan is
 * indistinguishable from no plan.
 *
 * The sect slug is stored verbatim (shape-checked only): a plan for
 * a sect this server does not know yet must round-trip under its
 * own slug, never be relabeled as a known sect. */
import {
  listGraduationPlanRows, countGraduationPlanRows,
  insertGraduationPlanRow, deleteGraduationPlanRow,
} from './gear.ts';

export const GRADUATION_PLAN_LIMIT = 30;
const NAME_MAX = 40;
const TEXT_MAX = 20000;
const SLUG_SHAPE = /^[a-z0-9][a-z0-9-]{0,39}$/;

export interface GraduationPlan {
  id: number;
  name: string;
  sectSlug: string;
  text: string;
  precision: number | null;
  crit: number | null;
  affinity: number | null;
  resultTotal: number | null;
  resultSource: string | null;
  createdAt: number;
  updatedAt: number;
}

function rateOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 ? v : null;
}

export interface GraduationPlanInput {
  name?: unknown;
  sectSlug?: unknown;
  text?: unknown;
  precision?: unknown;
  crit?: unknown;
  affinity?: unknown;
  resultTotal?: unknown;
  resultSource?: unknown;
}

/** Sanitized plan fields, or null when the sect slug shape is not a
 * slug at all (the one hard rejection; everything else clamps). */
export function sanitizeGraduationPlan(input: GraduationPlanInput) {
  const sectSlug = typeof input?.sectSlug === 'string' ? input.sectSlug.trim() : '';
  if (!SLUG_SHAPE.test(sectSlug)) return null;
  const resultTotal = rateOrNull(input.resultTotal);
  return {
    name: String(input.name || '').trim().slice(0, NAME_MAX),
    sectSlug,
    text: String(input.text || '').slice(0, TEXT_MAX),
    precision: rateOrNull(input.precision),
    crit: rateOrNull(input.crit),
    affinity: rateOrNull(input.affinity),
    resultTotal,
    resultSource: resultTotal == null
      ? null
      : input.resultSource === 'server' ? 'server' : 'local-estimate',
  };
}

function rowToPlan(row: {
  id: number; name: string; sect_slug: string; payload: string;
  created_at: number; updated_at: number;
}): GraduationPlan {
  let p: Record<string, unknown> = {};
  try { p = JSON.parse(row.payload || '{}'); } catch { p = {}; }
  return {
    id: row.id,
    name: row.name || '',
    sectSlug: row.sect_slug || '',
    text: typeof p.text === 'string' ? p.text : '',
    precision: rateOrNull(p.precision),
    crit: rateOrNull(p.crit),
    affinity: rateOrNull(p.affinity),
    resultTotal: rateOrNull(p.resultTotal),
    resultSource: typeof p.resultSource === 'string' ? p.resultSource : null,
    createdAt: row.created_at || 0,
    updatedAt: row.updated_at || 0,
  };
}

export async function listGraduationPlans(db: D1Database, userId: number): Promise<GraduationPlan[]> {
  const rows = await listGraduationPlanRows(db, userId);
  return rows.map(rowToPlan);
}

export type SaveGraduationPlanResult =
  | { ok: true; plan: GraduationPlan }
  | { ok: false; errorCode: 'graduationPlanLimit' | 'unknownSect' };

export async function saveGraduationPlan(
  db: D1Database, userId: number, input: GraduationPlanInput, now: number = Date.now(),
): Promise<SaveGraduationPlanResult> {
  const clean = sanitizeGraduationPlan(input);
  if (!clean) return { ok: false, errorCode: 'unknownSect' };
  if (await countGraduationPlanRows(db, userId) >= GRADUATION_PLAN_LIMIT) {
    return { ok: false, errorCode: 'graduationPlanLimit' };
  }
  const payload = JSON.stringify({
    text: clean.text, precision: clean.precision, crit: clean.crit,
    affinity: clean.affinity, resultTotal: clean.resultTotal,
    resultSource: clean.resultSource,
  });
  const meta = await insertGraduationPlanRow(db, {
    userId, name: clean.name, sectSlug: clean.sectSlug, payload,
    createdAt: now, updatedAt: now,
  });
  return {
    ok: true,
    plan: { id: meta.id, ...clean, createdAt: now, updatedAt: now },
  };
}

export async function deleteGraduationPlan(db: D1Database, userId: number, id: number): Promise<boolean> {
  const meta = await deleteGraduationPlanRow(db, userId, id);
  return meta.changes > 0;
}
