import { describe, expect, it, vi } from 'vitest';
import { dateRange, departure } from './homeSchedule';
import { getWeekRange } from './week';

describe('squad discovery', () => {
  it('uses calendar days, including month boundaries', () => {
    const now = new Date(2026, 11, 31, 23, 59);
    expect(dateRange('today', now).until).toBe(dateRange('tomorrow', now).from);
    expect(dateRange('tomorrow', now).until).toBe(+new Date(2027, 0, 2) / 1000);
    expect(dateRange('allDays')).toEqual({});
  });
  it('shares the weekly reset with the duplicate booking check', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-10-25T20:59:59Z'));
      expect(dateRange('thisWeek').until).toBe(+getWeekRange(0).end / 1000);
      expect(dateRange('thisWeek').until).toBe(Date.parse('2026-10-25T21:00:00Z') / 1000);
    } finally { vi.useRealTimers(); }
  });
  it('does not convert undated squads to midnight', () => {
    expect(departure('')).toBeNull();
    expect(departure('2026-01-01 10:00:00')).toBe(Date.parse('2026-01-01T10:00:00Z'));
  });
});
