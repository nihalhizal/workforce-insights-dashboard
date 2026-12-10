import { describe, expect, it } from 'vitest';
import type { BreakdownRow, KpiSummary, Metric } from '@shared/api.ts';
import { breakdownCsv, sortRows } from './breakdown.ts';

const kpis = (overrides: Partial<KpiSummary> = {}): KpiSummary => ({
  openingHeadcount: 10,
  closingHeadcount: 10,
  netChange: 0,
  hires: 1,
  exits: 1,
  averageHeadcount: 10,
  attritionRate: { value: 0.1 },
  voluntaryAttritionRate: { value: 0.1 },
  involuntaryAttritionRate: { value: 0 },
  medianTimeToFillDays: { value: 30 },
  filledRequisitions: 1,
  absenceRate: { value: 0.03 },
  enps: { value: 12 },
  surveyResponses: 8,
  ...overrides,
});

const withheld: Metric = { value: null, reason: 'withheld' };

const row = (id: string, overrides: Partial<KpiSummary>): BreakdownRow => ({
  id: id as BreakdownRow['id'],
  label: id.charAt(0).toUpperCase() + id.slice(1),
  kpis: kpis(overrides),
});

const rows = [
  row('alpha', { closingHeadcount: 30, attritionRate: { value: 0.2 } }),
  row('bravo', { closingHeadcount: 3, attritionRate: withheld }),
  row('charlie', { closingHeadcount: 50, attritionRate: { value: 0.05 } }),
];

const order = (sorted: BreakdownRow[]) => sorted.map((r) => r.id);

describe('sortRows', () => {
  it('sorts by a column in either direction', () => {
    expect(order(sortRows(rows, { key: 'headcount', direction: 'descending' }))).toEqual([
      'charlie',
      'alpha',
      'bravo',
    ]);
    expect(order(sortRows(rows, { key: 'headcount', direction: 'ascending' }))).toEqual([
      'bravo',
      'alpha',
      'charlie',
    ]);
  });

  it('keeps withheld values last in both directions', () => {
    expect(order(sortRows(rows, { key: 'attrition', direction: 'descending' }))).toEqual([
      'alpha',
      'charlie',
      'bravo',
    ]);
    expect(order(sortRows(rows, { key: 'attrition', direction: 'ascending' }))).toEqual([
      'charlie',
      'alpha',
      'bravo',
    ]);
  });

  it('sorts by name', () => {
    expect(order(sortRows(rows, { key: 'label', direction: 'descending' }))).toEqual([
      'charlie',
      'bravo',
      'alpha',
    ]);
  });
});

describe('breakdownCsv', () => {
  it('writes a header with units, one line per group and the total', () => {
    const csv = breakdownCsv('Department', rows.slice(0, 2), {
      label: 'All selected departments',
      kpis: kpis({
        closingHeadcount: 33,
        medianTimeToFillDays: { value: null, reason: 'no_data' },
      }),
    });
    expect(csv.split('\r\n')).toEqual([
      'Department,Headcount at period end,Net change,Hires,Exits,' +
        '"Attrition rate, annualised (%)",Median time to fill (days),Absence rate (%),eNPS',
      'Alpha,30,0,1,1,20,30,3,12',
      'Bravo,3,0,1,1,withheld,30,3,12',
      'All selected departments,33,0,1,1,10,,3,12',
      '',
    ]);
  });
});
