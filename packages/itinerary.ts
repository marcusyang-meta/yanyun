// Both feeds are already sorted and only expose cursors at page ends.
// Stop at the earlier unfinished page boundary. Advance that feed alone
// and omit the overlapping prefix when reading the other feed again.
// Equal departures keep server order within a feed, guild before lobby.
type Page = { guild?: string; lobby?: string; through?: number; throughLobby?: boolean };

export function itineraryPage(cursor?: string): Page {
  // Local navigation history only. Each server receives its own opaque cursor.
  return cursor ? JSON.parse(cursor) : {};
}

export function itinerary<G, R extends { departure: number; next?: string | null }>(
  guild: readonly G[], rides: readonly R[], page: Page, startsAt: (car: G) => number | null,
  guildNext?: string | null,
) {
  const cars = guild.map(car => ({ at: startsAt(car) ?? Number.MAX_SAFE_INTEGER, car }));
  const lobby = rides.map(ride => ({ at: ride.departure * 1000, ride }));
  const lobbyNext = rides.at(-1)?.next;
  const a = guildNext ? cars.at(-1)!.at : Infinity;
  const b = lobbyNext ? lobby.at(-1)!.at : Infinity;
  const end = Math.min(a, b);
  const rows = [...cars, ...lobby].filter(row => {
    if (page.through != null && (row.at < page.through ||
      (row.at === page.through && page.throughLobby && 'car' in row))) return false;
    return row.at < end || (row.at === end && (a > b || 'car' in row));
  }).sort((x, y) => x.at - y.at);
  const next = Number.isFinite(end) ? JSON.stringify({
    guild: a <= b ? guildNext : page.guild, lobby: a > b ? lobbyNext : page.lobby,
    through: end, throughLobby: a > b,
  }) : undefined;
  return { rows, next };
}
