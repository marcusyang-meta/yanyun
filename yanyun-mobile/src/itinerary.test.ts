import { expect, it } from 'vitest';
import { itinerary, itineraryPage } from '../../packages/itinerary';

it('merges independently paged feeds across ties without repeats or gaps', () => {
  const guild = [1, 2, 2, 2, 8, null, null];
  const lobby = [1, 1, 1, 2, 3, 4, 9];
  const seen: string[] = [];
  let cursor: string | undefined;
  do {
    const page = itineraryPage(cursor);
    const g = Number(page.guild ?? 0), r = Number(page.lobby ?? 0);
    const { rows, next } = itinerary(
      guild.slice(g,g+2).map((at, i) => ({ at, id: 'g' + (g + i) })),
      lobby.slice(r,r+2).map((departure, i) => ({ departure, id: 'r' + (r + i),
        next: i === 1 && r + 2 < lobby.length ? String(r + 2) : undefined })),
      page, car => car.at == null ? null : car.at * 1000, g + 2 < guild.length ? String(g + 2) : undefined,
    );
    expect(rows.length).toBeGreaterThan(0);
    seen.push(...rows.map(row => 'car' in row ? row.car.id : row.ride.id));
    expect(seen.length).toBeLessThanOrEqual(guild.length + lobby.length);
    cursor = next;
  } while (cursor);
  expect(seen).toEqual(['g0','r0','r1','r2','g1','g2','g3','r3','r4','r5','g4','r6','g5','g6']);
});
