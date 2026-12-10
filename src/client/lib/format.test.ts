import { describe, expect, it } from 'vitest';
import {
  formatDays,
  formatInteger,
  formatMonthEnd,
  formatPercent,
  formatPeriod,
  formatSigned,
} from './format.ts';
import { matchingPreset, periodPresets } from './periods.ts';

describe('format', () => {
  it('formats integers and percentages', () => {
    expect(formatInteger(5521)).toBe('5,521');
    expect(formatInteger(-3.4)).toBe('−3');
    expect(formatPercent(0.15203)).toBe('15.2%');
    expect(formatPercent(0)).toBe('0.0%');
  });

  it('signs differences with a typographic minus', () => {
    expect(formatSigned(483)).toBe('+483');
    expect(formatSigned(-1250)).toBe('−1,250');
    expect(formatSigned(0.04)).toBe('0');
    expect(formatSigned(1.26, 1)).toBe('+1.3');
    expect(formatSigned(-0.04, 1)).toBe('0.0');
  });

  it('formats days, periods and month ends', () => {
    expect(formatDays(36)).toBe('36 days');
    expect(formatDays(35.5)).toBe('35.5 days');
    expect(formatDays(1)).toBe('1 day');
    expect(formatPeriod({ from: '2025-12', to: '2026-11' })).toBe('Dec 2025 – Nov 2026');
    expect(formatPeriod({ from: '2026-03', to: '2026-03' })).toBe('Mar 2026');
    expect(formatMonthEnd('2026-11')).toBe('30 Nov 2026');
    expect(formatMonthEnd('2024-02')).toBe('29 Feb 2024');
  });
});

describe('periodPresets', () => {
  const range = { from: '2023-12', to: '2026-11' };

  it('anchors presets to the last month with data', () => {
    const presets = periodPresets(range);
    expect(presets.map((p) => p.id)).toEqual([
      'last-3',
      'last-6',
      'last-12',
      'ytd',
      'last-24',
      'all',
    ]);
    expect(presets.find((p) => p.id === 'last-12')?.period).toEqual({
      from: '2025-12',
      to: '2026-11',
    });
    expect(presets.find((p) => p.id === 'ytd')?.period).toEqual({ from: '2026-01', to: '2026-11' });
  });

  it('drops presets that reach back before the data', () => {
    const short = periodPresets({ from: '2026-01', to: '2026-11' });
    expect(short.map((p) => p.id)).toEqual(['last-3', 'last-6', 'ytd', 'all']);
  });

  it('recognises a period that matches a preset', () => {
    const presets = periodPresets(range);
    expect(matchingPreset(presets, { from: '2026-09', to: '2026-11' })?.id).toBe('last-3');
    expect(matchingPreset(presets, { from: '2026-02', to: '2026-04' })).toBeUndefined();
  });
});
