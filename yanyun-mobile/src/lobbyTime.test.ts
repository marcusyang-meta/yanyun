import { expect, it } from 'vitest';
import { lobbyTime } from './lobbyTime';

it('uses local wall time and rejects rollover and elapsed times', () => {
  const day = new Date(2027, 0, 1);
  const now = +new Date(2027, 0, 1, 8);
  for (const value of ['09:30', '0930', '930']) {
    expect(lobbyTime(day, value, now)).toBe(+new Date(2027, 0, 1, 9, 30) / 1000);
  }
  for (const value of ['08:00', '700', '2460', '24:00', '1361', '']) {
    expect(lobbyTime(day, value, now)).toBeNull();
  }
});
