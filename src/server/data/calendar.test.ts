// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { formatDay, monthEnd, monthStart, parseDay, weekday, weekdaysBetween } from './calendar.ts';

describe('calendar', () => {
  it('round-trips ISO dates', () => {
    expect(parseDay('1970-01-01')).toBe(0);
    expect(formatDay(parseDay('2026-02-28'))).toBe('2026-02-28');
    expect(() => parseDay('2026-02-30')).toThrow(RangeError);
  });

  it('finds month boundaries, including leap years', () => {
    expect(formatDay(monthStart('2024-02'))).toBe('2024-02-01');
    expect(formatDay(monthEnd('2024-02'))).toBe('2024-02-29');
    expect(formatDay(monthEnd('2025-12'))).toBe('2025-12-31');
  });

  it('knows the day of the week', () => {
    expect(weekday(parseDay('2026-12-10'))).toBe(4); // Thursday
    expect(weekday(parseDay('2026-12-13'))).toBe(0); // Sunday
  });

  it('counts weekdays in a range', () => {
    // March 2026 starts on a Sunday: 22 weekdays.
    expect(weekdaysBetween(monthStart('2026-03'), monthEnd('2026-03'))).toBe(22);
    // February 2026: 20 weekdays.
    expect(weekdaysBetween(monthStart('2026-02'), monthEnd('2026-02'))).toBe(20);
    // A single Saturday, a single Monday, and an empty range.
    expect(weekdaysBetween(parseDay('2026-12-12'), parseDay('2026-12-12'))).toBe(0);
    expect(weekdaysBetween(parseDay('2026-12-14'), parseDay('2026-12-14'))).toBe(1);
    expect(weekdaysBetween(parseDay('2026-12-14'), parseDay('2026-12-13'))).toBe(0);
  });
});
