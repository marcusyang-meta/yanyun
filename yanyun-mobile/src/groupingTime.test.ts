import { describe, expect, it } from 'vitest';

import {
  calendarDayDiff, dateStripDays, dateStripIndex, localEchoParts, minuteWheelValues,
} from './groupingTime';

// Local-calendar cases: construct from local parts so the expectations
// hold in whatever zone the test runner sits in.
const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

describe('dateStripDays', () => {
  it('create mode: exactly 14 days starting today when today is selected', () => {
    const today = local(2026, 11, 2, 17, 24);
    const days = dateStripDays(today, today);
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual(local(2026, 11, 2));
    expect(days[13]).toEqual(local(2026, 11, 15));
    expect(dateStripIndex(days, today)).toBe(0);
  });

  it('a selection at the far edge of the fortnight keeps the 14-day window', () => {
    const today = local(2026, 11, 2);
    const days = dateStripDays(today, local(2026, 11, 15));
    expect(days).toHaveLength(14);
    expect(dateStripIndex(days, local(2026, 11, 15))).toBe(13);
  });

  it('an edit date beyond the fortnight extends the window to contain it', () => {
    const today = local(2026, 11, 2);
    const far = local(2026, 11, 22); // +20 days
    const days = dateStripDays(today, far);
    expect(days).toHaveLength(21);
    expect(days[0]).toEqual(local(2026, 11, 2));
    expect(days[20]).toEqual(far);
    expect(dateStripIndex(days, far)).toBe(20);
  });

  it('a past edit date pulls the window start back, never dropping the date', () => {
    const today = local(2026, 11, 10);
    const past = local(2026, 11, 7); // -3 days
    const days = dateStripDays(today, past);
    expect(days[0]).toEqual(past);
    expect(days).toHaveLength(17); // -3 .. +13
    expect(dateStripIndex(days, past)).toBe(0);
  });

  it('rolls over month and year boundaries by calendar, not by ms math', () => {
    const today = local(2026, 12, 30);
    const days = dateStripDays(today, local(2027, 1, 5));
    expect(days[0]).toEqual(local(2026, 12, 30));
    expect(days[2]).toEqual(local(2027, 1, 1));
    expect(dateStripIndex(days, local(2027, 1, 5))).toBe(6);
    expect(calendarDayDiff(local(2026, 12, 30), local(2027, 1, 5))).toBe(6);
  });
});

describe('minuteWheelValues', () => {
  it('on-step minutes yield exactly the four quarter steps', () => {
    for (const m of [0, 15, 30, 45]) expect(minuteWheelValues(m)).toEqual([0, 15, 30, 45]);
  });

  it('an off-step preserved minute is inserted in sorted position', () => {
    expect(minuteWheelValues(37)).toEqual([0, 15, 30, 37, 45]);
    expect(minuteWheelValues(7)).toEqual([0, 7, 15, 30, 45]);
    expect(minuteWheelValues(59)).toEqual([0, 15, 30, 45, 59]);
  });
});

describe('localEchoParts', () => {
  // Local-time echo (ruling 2026-12-26): the picked instant in the
  // device zone only, no zone label. Construct from local parts so
  // expectations hold in whatever zone the runner sits in.
  it('weekday and wall clock in the device zone', () => {
    // 2026-11-02 is a Monday.
    expect(localEchoParts(local(2026, 11, 2, 20, 0), 'zh-CN')).toEqual({ weekday: '周一', time: '20:00' });
    expect(localEchoParts(local(2026, 11, 2, 1, 30), 'zh-CN')).toEqual({ weekday: '周一', time: '01:30' });
  });

  it('weekday names come from the requested locale, never a hardcoded table', () => {
    const instant = local(2026, 11, 2, 20, 0);
    expect(localEchoParts(instant, 'en').weekday).toBe('Mon');
    expect(localEchoParts(instant, 'zh-TW').weekday).toBe('週一');
  });
});
