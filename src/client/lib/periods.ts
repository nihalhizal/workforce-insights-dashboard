/** Period presets offered by the period picker, relative to the last month with data. */
import { addMonths, monthOrdinal, type Period } from '@shared/months.ts';

export interface PeriodPreset {
  id: string;
  label: string;
  period: Period;
}

export function periodPresets(dataRange: Period): PeriodPreset[] {
  const last = dataRange.to;
  const lastMonths = (count: number): Period => ({ from: addMonths(last, -(count - 1)), to: last });
  const yearStart = `${last.slice(0, 4)}-01`;
  const presets: PeriodPreset[] = [
    { id: 'last-3', label: 'Last 3 months', period: lastMonths(3) },
    { id: 'last-6', label: 'Last 6 months', period: lastMonths(6) },
    { id: 'last-12', label: 'Last 12 months', period: lastMonths(12) },
    { id: 'ytd', label: 'Year to date', period: { from: yearStart, to: last } },
    { id: 'last-24', label: 'Last 24 months', period: lastMonths(24) },
    { id: 'all', label: 'All data', period: dataRange },
  ];
  // Presets reaching back before the data would fail; drop them.
  return presets.filter((p) => monthOrdinal(p.period.from) >= monthOrdinal(dataRange.from));
}

export function matchingPreset(presets: readonly PeriodPreset[], period: Period) {
  return presets.find((p) => p.period.from === period.from && p.period.to === period.to);
}
