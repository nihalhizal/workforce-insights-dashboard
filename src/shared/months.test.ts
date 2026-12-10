import { describe, expect, it } from 'vitest';
import {
  addMonths,
  formatMonth,
  isMonthKey,
  monthCount,
  monthOfYear,
  monthRange,
  previousPeriod,
} from './months.ts';

describe('months', () => {
  it('validates month keys', () => {
    expect(isMonthKey('2026-01')).toBe(true);
    expect(isMonthKey('2026-12')).toBe(true);
    expect(isMonthKey('2026-13')).toBe(false);
    expect(isMonthKey('2026-1')).toBe(false);
    expect(isMonthKey('26-01')).toBe(false);
  });

  it('adds months across year boundaries', () => {
    expect(addMonths('2025-11', 3)).toBe('2026-02');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-01', -13)).toBe('2024-12');
  });

  it('counts and lists inclusive ranges', () => {
    expect(monthCount('2025-12', '2026-11')).toBe(12);
    expect(monthCount('2026-03', '2026-03')).toBe(1);
    expect(monthRange('2025-11', '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });

  it('derives the previous period of equal length', () => {
    expect(previousPeriod({ from: '2025-12', to: '2026-11' })).toEqual({
      from: '2024-12',
      to: '2025-11',
    });
    expect(previousPeriod({ from: '2026-01', to: '2026-03' })).toEqual({
      from: '2025-10',
      to: '2025-12',
    });
  });

  it('formats months for display', () => {
    expect(formatMonth('2026-03')).toBe('Mar 2026');
    expect(monthOfYear('2026-12')).toBe(12);
  });
});
