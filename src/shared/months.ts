/**
 * Calendar months as `YYYY-MM` keys. Shared by the API (periods, validation) and the browser
 * (date presets, labels), so both sides agree on month arithmetic.
 */

export type MonthKey = string;

const MONTH_KEY = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonthKey(value: string): value is MonthKey {
  return MONTH_KEY.test(value);
}

/** Months since year 0: a plain integer that orders and subtracts like months do. */
export function monthOrdinal(key: MonthKey): number {
  const match = MONTH_KEY.exec(key);
  if (!match) throw new RangeError(`Invalid month "${key}"; expected YYYY-MM`);
  return Number(match[1]) * 12 + Number(match[2]) - 1;
}

export function monthFromOrdinal(ordinal: number): MonthKey {
  const year = Math.floor(ordinal / 12);
  const month = ordinal - year * 12 + 1;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

export function addMonths(key: MonthKey, count: number): MonthKey {
  return monthFromOrdinal(monthOrdinal(key) + count);
}

/** Number of months from `from` to `to`, both included. */
export function monthCount(from: MonthKey, to: MonthKey): number {
  return monthOrdinal(to) - monthOrdinal(from) + 1;
}

/** Every month from `from` to `to`, both included. */
export function monthRange(from: MonthKey, to: MonthKey): MonthKey[] {
  const start = monthOrdinal(from);
  const end = monthOrdinal(to);
  const months: MonthKey[] = [];
  for (let m = start; m <= end; m++) months.push(monthFromOrdinal(m));
  return months;
}

/** Calendar month number, 1–12. */
export function monthOfYear(key: MonthKey): number {
  return (monthOrdinal(key) % 12) + 1;
}

export interface Period {
  from: MonthKey;
  to: MonthKey;
}

/** The period of the same length that ends the month before `period` starts. */
export function previousPeriod(period: Period): Period {
  const length = monthCount(period.from, period.to);
  return { from: addMonths(period.from, -length), to: addMonths(period.from, -1) };
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** `2026-03` → `Mar 2026`. */
export function formatMonth(key: MonthKey): string {
  const ordinal = monthOrdinal(key);
  return `${SHORT_MONTHS[ordinal % 12] ?? ''} ${Math.floor(ordinal / 12)}`;
}
