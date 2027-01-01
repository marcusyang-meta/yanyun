// Refuse rollover (including a skipped local hour) instead of posting a different time.
export function lobbyTime(day: Date, clock: string, now = Date.now()) {
  const match = /^(\d{1,2}):?(\d{2})$/.exec(clock.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
  if (start.getHours() !== hour || start.getMinutes() !== minute || +start <= now || +start > now + 30 * 86400000) return null;
  return +start / 1000;
}
