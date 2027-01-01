import { getWeekRange, parseStartsAt } from './week';
import { guildDateRange, type DateFilter } from '../../packages/guildSearch';

export type { DateFilter };

export function dateRange(day: DateFilter, now = new Date()) {
  return guildDateRange(day, getWeekRange, now);
}

export function departure(value: string) {
  return parseStartsAt(value)?.getTime() ?? null;
}
