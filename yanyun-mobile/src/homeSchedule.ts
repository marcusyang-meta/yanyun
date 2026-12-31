import { getWeekRange, parseStartsAt } from './week';

export type DateFilter = 'allDays' | 'today' | 'tomorrow' | 'thisWeek';

export function dateRange(day: DateFilter, now = new Date()) {
  if (day === 'allDays') return {};
  if (day === 'thisWeek') {
    const { start, end } = getWeekRange(0);
    return { from: start.getTime() / 1000, until: end.getTime() / 1000 };
  }
  // Local calendar days can be 23 or 25 hours long.
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (day === 'tomorrow') start.setDate(start.getDate() + 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 1);
  return { from: start.getTime() / 1000, until: end.getTime() / 1000 };
}

export function departure(value: string) {
  return parseStartsAt(value)?.getTime() ?? null;
}
