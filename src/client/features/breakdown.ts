/** The breakdown table's columns, sort order and CSV export. */
import type { BreakdownRow, KpiSummary, Metric } from '@shared/api.ts';
import { toCsv, type CsvCell } from '../lib/csv.ts';
import { formatDays, formatInteger, formatPercent, formatSigned } from '../lib/format.ts';

export type ColumnId =
  | 'headcount'
  | 'net-change'
  | 'hires'
  | 'exits'
  | 'attrition'
  | 'time-to-fill'
  | 'absence'
  | 'enps';

export interface Column {
  id: ColumnId;
  header: string;
  /** Header in the CSV file, with its unit. */
  csvHeader: string;
  value: (k: KpiSummary) => Metric;
  format: (value: number) => string;
  /** The CSV value: percentages as numbers of percent, so spreadsheets read them directly. */
  csv: (value: number) => number;
}

const count = (value: number): Metric => ({ value });
const percentNumber = (fraction: number) => Math.round(fraction * 10_000) / 100;
const identity = (value: number) => value;

export const BREAKDOWN_COLUMNS: readonly Column[] = [
  {
    id: 'headcount',
    header: 'Headcount',
    csvHeader: 'Headcount at period end',
    value: (k) => count(k.closingHeadcount),
    format: formatInteger,
    csv: identity,
  },
  {
    id: 'net-change',
    header: 'Net change',
    csvHeader: 'Net change',
    value: (k) => count(k.netChange),
    format: (v) => formatSigned(v),
    csv: identity,
  },
  {
    id: 'hires',
    header: 'Hires',
    csvHeader: 'Hires',
    value: (k) => count(k.hires),
    format: formatInteger,
    csv: identity,
  },
  {
    id: 'exits',
    header: 'Exits',
    csvHeader: 'Exits',
    value: (k) => count(k.exits),
    format: formatInteger,
    csv: identity,
  },
  {
    id: 'attrition',
    header: 'Attrition',
    csvHeader: 'Attrition rate, annualised (%)',
    value: (k) => k.attritionRate,
    format: formatPercent,
    csv: percentNumber,
  },
  {
    id: 'time-to-fill',
    header: 'Time to fill',
    csvHeader: 'Median time to fill (days)',
    value: (k) => k.medianTimeToFillDays,
    format: formatDays,
    csv: identity,
  },
  {
    id: 'absence',
    header: 'Absence',
    csvHeader: 'Absence rate (%)',
    value: (k) => k.absenceRate,
    format: formatPercent,
    csv: percentNumber,
  },
  {
    id: 'enps',
    header: 'eNPS',
    csvHeader: 'eNPS',
    value: (k) => k.enps,
    format: (v) => formatSigned(v),
    csv: identity,
  },
];

export type SortKey = 'label' | ColumnId;
export interface Sort {
  key: SortKey;
  direction: 'ascending' | 'descending';
}

export const DEFAULT_SORT: Sort = { key: 'headcount', direction: 'descending' };

export function sortRows(rows: readonly BreakdownRow[], sort: Sort): BreakdownRow[] {
  const sign = sort.direction === 'ascending' ? 1 : -1;
  const column = BREAKDOWN_COLUMNS.find((c) => c.id === sort.key);
  return rows.toSorted((a, b) => {
    if (!column) return sign * a.label.localeCompare(b.label);
    const x = column.value(a.kpis).value;
    const y = column.value(b.kpis).value;
    if (x === null || y === null) {
      if (x !== y) return x === null ? 1 : -1;
      return a.label.localeCompare(b.label);
    }
    return sign * (x - y) || a.label.localeCompare(b.label);
  });
}

export function cellText(metric: Metric, format: (value: number) => string): string {
  if (metric.value !== null) return format(metric.value);
  return metric.reason === 'withheld' ? 'Withheld' : '—';
}

function csvValue(metric: Metric, column: Column): CsvCell {
  if (metric.value !== null) return column.csv(metric.value);
  return metric.reason === 'withheld' ? 'withheld' : null;
}

export function breakdownCsv(
  groupLabel: string,
  rows: readonly BreakdownRow[],
  total: { label: string; kpis: KpiSummary },
): string {
  return toCsv([
    [groupLabel, ...BREAKDOWN_COLUMNS.map((c) => c.csvHeader)],
    ...[...rows, total].map((row) => [
      row.label,
      ...BREAKDOWN_COLUMNS.map((c) => csvValue(c.value(row.kpis), c)),
    ]),
  ]);
}
