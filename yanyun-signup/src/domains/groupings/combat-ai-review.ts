/* Combat AI review service (P1 AI复盘): one imported encounter's
 * stored snapshot -> review paragraphs. Server generation goes
 * through the Workers AI provider seam (platform/recap-provider);
 * when the binding is absent or the provider fails, a
 * deterministic fallback computed from the same snapshot facts
 * is returned instead, labeled by `source` so clients can say
 * which one they are showing. The overlay additionally keeps its
 * own local fallback for when the server is unreachable. */
import type { Env } from '../platform/context.ts';
import { generateCombatReview } from '../platform/recap-provider.ts';
import type { CombatReviewPackage } from '../platform/recap-provider.ts';
import type { CombatSnapshot } from './combat-aggregate.ts';

export interface CombatAiReview {
  source: 'server-ai' | 'deterministic-fallback';
  paragraphs: string[];
}

/** Player deaths from the snapshot, or null when it predates
 *  death counting. Never a fabricated zero: an old snapshot says
 *  "unknown" (and 'deaths' rides `missing`), a counted one says
 *  the real number, zero included. */
export function snapshotDeaths(snap: CombatSnapshot): number | null {
  if (typeof snap.deaths === 'number') return snap.deaths;
  const players = snap.players || [];
  if (players.length && players.every((p) => typeof p.deaths === 'number')) {
    return players.reduce((sum, p) => sum + (p.deaths || 0), 0);
  }
  return null;
}

export function combatReviewPackage(snap: CombatSnapshot): CombatReviewPackage {
  const deaths = snapshotDeaths(snap);
  return {
    language: 'zh-CN',
    bossName: snap.bossName,
    result: snap.result,
    durationMs: snap.durationMs,
    teamDps: Math.round(snap.teamDps),
    players: [...(snap.players || [])]
      .sort((a, b) => b.dps - a.dps)
      .map((p) => ({
        name: p.name, dps: Math.round(p.dps),
        rDps: Math.round(p.rDps || 0), activityPct: Math.round(p.activityPct || 0),
        deaths: typeof p.deaths === 'number' ? p.deaths : null,
      })),
    deaths,
    missing: deaths === null
      ? ['deaths', 'gearSnapshot', 'positions']
      : ['gearSnapshot', 'positions'],
  };
}

/** Deterministic fallback: insights from snapshot facts only. */
export function deterministicCombatReview(snap: CombatSnapshot): string[] {
  const lines: string[] = [];
  const players = [...(snap.players || [])].sort((a, b) => b.dps - a.dps);
  const team = players.reduce((s, p) => s + p.dps, 0);
  if (players[0] && team > 0) {
    lines.push(`输出核心：${players[0].name} DPS ${Math.round(players[0].dps)}，占全队 ${Math.round(players[0].dps / team * 100)}%${players[1] ? `；第二名 ${players[1].name} ${Math.round(players[1].dps)}` : ''}。`);
  }
  const lowActivity = players.filter((p) => p.activityPct > 0 && p.activityPct < 70);
  if (lowActivity.length) {
    lines.push(`活跃度偏低：${lowActivity.map((p) => `${p.name} ${Math.round(p.activityPct)}%`).join('、')}，先查走位与技能空转。`);
  }
  const deaths = snapshotDeaths(snap);
  if (deaths !== null) {
    const dead = players.filter((p) => (p.deaths || 0) > 0);
    lines.push(deaths === 0
      ? '全程无死亡，容错处理干净。'
      : `死亡 ${deaths} 次${dead.length ? `：${dead.map((p) => `${p.name} ${p.deaths} 次`).join('、')}` : ''}。先复盘致死时间点的机制处理。`);
  }
  const seconds = Math.round(snap.durationMs / 100) / 10;
  lines.push(snap.result === 'kill'
    ? `击杀用时 ${seconds}s，团队 DPS ${Math.round(snap.teamDps)}。竞速优化先看转阶段与爆发对齐。`
    : `本场结果 ${snap.result}，用时 ${seconds}s，团队 DPS ${Math.round(snap.teamDps)}。先处理致死机制再谈输出。`);
  return lines;
}

/** Server AI review with deterministic fallback. Never throws. */
export async function combatAiReview(
  env: Env, snap: CombatSnapshot,
): Promise<CombatAiReview> {
  try {
    const paragraphs = await generateCombatReview(env, combatReviewPackage(snap));
    if (paragraphs && paragraphs.length) return { source: 'server-ai', paragraphs };
  } catch { /* provider failure: fall through to deterministic */ }
  return { source: 'deterministic-fallback', paragraphs: deterministicCombatReview(snap) };
}
