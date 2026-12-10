/** Number formatting for display. The UI is in English, so formats follow en-US. */
import { formatMonth, monthOrdinal, type MonthKey, type Period } from '@shared/months.ts';

const MINUS = '−';
const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatInteger(value: number): string {
  return integer.format(Math.round(value)).replace('-', MINUS);
}

/** A fraction as a percentage with one decimal: `0.1523` → `15.2%`. */
export function formatPercent(fraction: number): string {
  return `${oneDecimal.format(fraction * 100).replace('-', MINUS)}%`;
}

/** With an explicit sign, and a typographic minus: `+12`, `−3`, `0`. */
export function formatSigned(value: number, decimals: 0 | 1 = 0): string {
  const rounded = decimals === 0 ? Math.round(value) : Math.round(value * 10) / 10;
  if (rounded === 0) return decimals === 0 ? '0' : '0.0';
  const body =
    decimals === 0 ? integer.format(Math.abs(rounded)) : oneDecimal.format(Math.abs(rounded));
  return `${rounded > 0 ? '+' : MINUS}${body}`;
}

/** Whole days, or one decimal for medians that fall between two values. */
export function formatDays(days: number): string {
  const text = Number.isInteger(days) ? integer.format(days) : oneDecimal.format(days);
  return `${text} ${days === 1 ? 'day' : 'days'}`;
}

export function formatPeriod(period: Period): string {
  return period.from === period.to
    ? formatMonth(period.from)
    : `${formatMonth(period.from)} – ${formatMonth(period.to)}`;
}

const DAY_MONTH_YEAR = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** `2026-11` → `30 Nov 2026`. */
export function formatMonthEnd(month: MonthKey): string {
  const ordinal = monthOrdinal(month) + 1;
  const lastDay = Date.UTC(Math.floor(ordinal / 12), ordinal % 12, 1) - 86_400_000;
  return DAY_MONTH_YEAR.format(lastDay);
}

/** `2026-03` → `Mar ’26`, for axis ticks. */
export function formatMonthShort(month: MonthKey): string {
  const [name, year] = formatMonth(month).split(' ');
  return `${name ?? ''} \u2019${(year ?? '').slice(2)}`;
}
