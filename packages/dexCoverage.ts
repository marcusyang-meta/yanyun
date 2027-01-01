type Boss = {
  mechanics?: readonly unknown[] | null;
  shouts?: readonly unknown[] | null;
  talents?: readonly unknown[] | null;
};
type Dungeon = { id: string; bosses: readonly Boss[] };

// A category can span versions. Only count current rows visible in this index.
export function dexCoverage(current: readonly { id: string }[], rows: readonly Dungeon[]) {
  const ids = new Set(current.map(d => d.id));
  const bosses = rows.filter(d => ids.has(d.id)).flatMap(d => d.bosses);
  return {
    total: bosses.length,
    mechanics: bosses.filter(b => b.mechanics?.length).length,
    shouts: bosses.filter(b => b.shouts?.length).length,
    talents: bosses.filter(b => b.talents?.length).length,
  };
}
