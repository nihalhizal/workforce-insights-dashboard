/**
 * Calendar days as integers: days since 1970-01-01 (UTC). Integer days make "employed on day
 * d" a pair of comparisons and keep the dataset compact.
 */
import { monthOrdinal, type MonthKey } from '../../shared/months.ts';

const MS_PER_DAY = 86_400_000;

export type Day = number;

/** `2026-03-15` → day number. */
export function parseDay(iso: string): Day {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new RangeError(`Invalid date "${iso}"; expected YYYY-MM-DD`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new RangeError(`Invalid date "${iso}"`);
  }
  return ms / MS_PER_DAY;
}

/** Day number → `2026-03-15`. */
export function formatDay(day: Day): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/** First day of a month. */
export function monthStart(key: MonthKey): Day {
  const ordinal = monthOrdinal(key);
  return Date.UTC(Math.floor(ordinal / 12), ordinal % 12, 1) / MS_PER_DAY;
}

/** Last day of a month. */
export function monthEnd(key: MonthKey): Day {
  const ordinal = monthOrdinal(key) + 1;
  return Date.UTC(Math.floor(ordinal / 12), ordinal % 12, 1) / MS_PER_DAY - 1;
}

/** 0 = Sunday … 6 = Saturday. 1970-01-01 was a Thursday. */
export function weekday(day: Day): number {
  return (((day + 4) % 7) + 7) % 7;
}

/** Number of Monday–Friday days from `first` to `last`, both included. */
export function weekdaysBetween(first: Day, last: Day): number {
  if (last < first) return 0;
  const total = last - first + 1;
  const fullWeeks = Math.floor(total / 7);
  let count = fullWeeks * 5;
  for (let d = first + fullWeeks * 7; d <= last; d++) {
    const w = weekday(d);
    if (w !== 0 && w !== 6) count++;
  }
  return count;
}

export const DAYS_PER_YEAR = 365.25;
