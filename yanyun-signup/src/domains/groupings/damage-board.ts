/* Damage board (P1 伤害榜): cross-encounter DPS aggregation over
 * the combat_encounters entity. The board reads only parsed
 * encounters' stored snapshots — the same aggregation the combat
 * report surface renders — and ranks, per boss, the best team DPS
 * and the best personal DPS ever imported for the guild. No
 * snapshot, no row: an empty board is an honest empty board.
 * The race board counterpart is the P15 season board
 * (guilds/insights.ts computeRaceSeasonBoard). */
import { listEncountersByTenant } from './combat-reports.ts';
import type { CombatSnapshot } from './combat-aggregate.ts';

export interface DamageBoardEntry {
  bossName: string;
  bestTeamDps: number;
  bestPlayerName: string;
  bestPlayerDps: number;
  encounterId: number;
  durationMs: number;
  result: string;
  startedAtMs: number;
  encounterCount: number;
}

/** Pure aggregation over parsed snapshots (unit-testable). */
export function aggregateDamageBoard(
  rows: Array<{ id: number; bossName: string; snapshot: CombatSnapshot | null }>,
): DamageBoardEntry[] {
  const byBoss = new Map<string, DamageBoardEntry>();
  for (const row of rows) {
    const snap = row.snapshot;
    if (!snap || !(snap.teamDps > 0)) continue;
    const bossName = row.bossName || snap.bossName || '';
    if (!bossName) continue;
    const bestPlayer = [...(snap.players || [])].sort((a, b) => b.dps - a.dps)[0];
    const cur = byBoss.get(bossName);
    if (!cur) {
      byBoss.set(bossName, {
        bossName,
        bestTeamDps: Math.round(snap.teamDps),
        bestPlayerName: bestPlayer?.name || '',
        bestPlayerDps: Math.round(bestPlayer?.dps || 0),
        encounterId: row.id,
        durationMs: snap.durationMs,
        result: snap.result,
        startedAtMs: snap.startedAtMs,
        encounterCount: 1,
      });
    } else {
      cur.encounterCount += 1;
      if (snap.teamDps > cur.bestTeamDps) {
        cur.bestTeamDps = Math.round(snap.teamDps);
        cur.encounterId = row.id;
        cur.durationMs = snap.durationMs;
        cur.result = snap.result;
        cur.startedAtMs = snap.startedAtMs;
      }
      if (bestPlayer && bestPlayer.dps > cur.bestPlayerDps) {
        cur.bestPlayerName = bestPlayer.name;
        cur.bestPlayerDps = Math.round(bestPlayer.dps);
      }
    }
  }
  return [...byBoss.values()].sort((a, b) => b.bestTeamDps - a.bestTeamDps);
}

/** The guild's damage board from its imported encounters. */
export async function computeDamageBoard(
  d1: D1Database, tenant: number,
): Promise<DamageBoardEntry[]> {
  const rows = await listEncountersByTenant(d1, tenant, 200);
  return aggregateDamageBoard(rows
    .filter((r) => r.status === 'parsed')
    .map((r) => {
      let snapshot: CombatSnapshot | null = null;
      try { snapshot = JSON.parse(r.snapshot_json) as CombatSnapshot; } catch { snapshot = null; }
      return { id: r.id, bossName: r.boss_name, snapshot };
    }));
}
