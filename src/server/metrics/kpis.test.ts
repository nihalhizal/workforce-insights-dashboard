// @vitest-environment node
/**
 * KPI definitions checked against a tiny hand-built dataset, so every expected value can be
 * worked out on paper. Period under test: January–March 2026.
 *
 *   A  engineering  hired 2025-06-01, still employed
 *   B  engineering  hired 2026-01-15 via a requisition opened 30 days earlier
 *   C  sales        hired 2025-01-01, resigned (exit 2026-02-10)
 *   D  sales        hired 2026-02-02 via a requisition opened 40 days earlier, dismissed 2026-03-20
 *   E  sales        part-time, hired 2024-01-01, contract ended (exit 2026-01-01)
 *   F  engineering  hired 2026-04-01, after the period
 */
import { describe, expect, it } from 'vitest';
import { parseDay } from '../data/calendar.ts';
import { createDataset, scheduledDaysInMonth, type Employee } from '../data/dataset.ts';
import { computeKpis, coversPeriod, EVERYONE, median, selectPopulation } from './kpis.ts';

function person(overrides: Partial<Employee> & { hired: string; exit?: string }): Employee {
  const { hired, exit, ...rest } = overrides;
  return {
    department: 'engineering',
    location: 'lisbon',
    level: 'l2',
    employmentType: 'full-time',
    hireDay: parseDay(hired),
    exitDay: exit === undefined ? null : parseDay(exit),
    exitType: null,
    requisitionOpenedDay: null,
    ...rest,
  };
}

const A = person({ hired: '2025-06-01' });
const B = person({ hired: '2026-01-15', requisitionOpenedDay: parseDay('2025-12-16') });
const C = person({
  department: 'sales',
  hired: '2025-01-01',
  exit: '2026-02-10',
  exitType: 'voluntary',
});
const D = person({
  department: 'sales',
  hired: '2026-02-02',
  requisitionOpenedDay: parseDay('2025-12-24'),
  exit: '2026-03-20',
  exitType: 'involuntary',
});
const E = person({
  department: 'sales',
  employmentType: 'part-time',
  hired: '2024-01-01',
  exit: '2026-01-01',
  exitType: 'involuntary',
});
const F = person({ hired: '2026-04-01' });

// Months: 0 = Dec 2025, 1 = Jan, 2 = Feb, 3 = Mar, 4 = Apr 2026.
const dataset = createDataset({ from: '2025-12', to: '2026-04', employees: [A, B, C, D, E, F] });
const MONTHS = dataset.months.length;
const at = (employee: number, month: number) => employee * MONTHS + month;
dataset.absentDays[at(0, 0)] = 4; // A in December: outside the period
dataset.absentDays[at(0, 1)] = 3; // A in January
dataset.absentDays[at(1, 3)] = 2; // B in March
dataset.surveys = {
  month: Uint16Array.from([0, 2, 2, 2]),
  employee: Uint32Array.from([0, 0, 1, 3]),
  score: Uint8Array.from([0, 10, 9, 7]),
};

const PERIOD = { from: '2026-01', to: '2026-03' };
const everyone = selectPopulation(dataset, EVERYONE);
const engineering = selectPopulation(dataset, { ...EVERYONE, departments: ['engineering'] });
const sales = selectPopulation(dataset, { ...EVERYONE, departments: ['sales'] });

describe('headcount', () => {
  const kpis = computeKpis(dataset, everyone, PERIOD);

  it('counts opening and closing headcount on the right days', () => {
    // Employed on 31 Dec 2025: A, C and E (E leaves on 1 Jan).
    expect(kpis.openingHeadcount).toBe(3);
    // Employed on 31 Mar 2026: A and B.
    expect(kpis.closingHeadcount).toBe(2);
  });

  it('counts hires and exits inside the period, including an exit on its first day', () => {
    expect(kpis.hires).toBe(2); // B, D
    expect(kpis.exits).toBe(3); // C, D, E
    expect(kpis.voluntaryExits).toBe(1);
    expect(kpis.involuntaryExits).toBe(2);
  });

  it('satisfies closing = opening + hires − exits', () => {
    expect(kpis.netChange).toBe(kpis.closingHeadcount - kpis.openingHeadcount);
    expect(kpis.closingHeadcount).toBe(kpis.openingHeadcount + kpis.hires - kpis.exits);
  });

  it('averages the month-end headcounts', () => {
    // Jan 31: A, B, C · Feb 28: A, B, D · Mar 31: A, B
    expect(kpis.averageHeadcount).toBeCloseTo(8 / 3);
  });
});

describe('attrition', () => {
  it('annualises exits over the average headcount', () => {
    const kpis = computeKpis(dataset, everyone, PERIOD);
    // 3 exits / (8/3) average × 12/3 months
    expect(kpis.attritionRate).toBeCloseTo(4.5);
    expect(kpis.voluntaryAttritionRate).toBeCloseTo(1.5);
    expect(kpis.involuntaryAttritionRate).toBeCloseTo(3);
  });

  it('is undefined for a population with nobody employed', () => {
    const kpis = computeKpis(dataset, engineering, { from: '2025-12', to: '2025-12' });
    expect(kpis.averageHeadcount).toBe(1); // only A
    const empty = selectPopulation(dataset, { ...EVERYONE, departments: ['finance'] });
    expect(computeKpis(dataset, empty, PERIOD).attritionRate).toBeNull();
  });
});

describe('time to fill', () => {
  it('takes the median of requisition-to-hire days for hires in the period', () => {
    const kpis = computeKpis(dataset, everyone, PERIOD);
    expect(kpis.filledRequisitions).toBe(2);
    expect(kpis.medianTimeToFillDays).toBe(35); // median of 30 and 40
  });

  it('ignores people without a requisition and is null without any', () => {
    const kpis = computeKpis(dataset, everyone, { from: '2026-04', to: '2026-04' });
    expect(kpis.hires).toBe(1); // F has no requisition
    expect(kpis.medianTimeToFillDays).toBeNull();
  });

  it('computes medians of odd and even lengths', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe('absence', () => {
  it('schedules weekdays while employed, 60% of them for part-time staff', () => {
    expect(scheduledDaysInMonth(A, '2026-01')).toBe(22);
    expect(scheduledDaysInMonth(B, '2026-01')).toBe(12); // from Thursday 15 January
    expect(scheduledDaysInMonth(E, '2025-12')).toBe(14); // 23 weekdays × 0.6
    expect(scheduledDaysInMonth(E, '2026-01')).toBe(0); // left on 1 January
  });

  it('divides absent by scheduled days inside the period only', () => {
    const kpis = computeKpis(dataset, engineering, PERIOD);
    // A: 22 + 20 + 22, B: 12 + 20 + 22, F: none
    expect(kpis.scheduledDays).toBe(118);
    expect(kpis.absentDays).toBe(5); // December's 4 days are outside the period
    expect(kpis.absenceRate).toBeCloseTo(5 / 118);
  });
});

describe('eNPS', () => {
  it('subtracts the detractor share from the promoter share', () => {
    const kpis = computeKpis(dataset, everyone, PERIOD);
    // February: 10 and 9 are promoters, 7 is passive; December's 0 is outside the period.
    expect(kpis.surveyResponses).toBe(3);
    expect(kpis.enps).toBeCloseTo(((2 - 0) / 3) * 100);
    expect(computeKpis(dataset, engineering, PERIOD).enps).toBe(100);
    expect(computeKpis(dataset, sales, PERIOD).enps).toBe(0);
  });

  it('counts scores of 6 and below as detractors', () => {
    const kpis = computeKpis(dataset, everyone, { from: '2025-12', to: '2025-12' });
    expect(kpis.detractors).toBe(1);
    expect(kpis.enps).toBe(-100);
  });

  it('is null for a period without a survey wave', () => {
    expect(computeKpis(dataset, everyone, { from: '2026-03', to: '2026-03' }).enps).toBeNull();
  });
});

describe('periods', () => {
  it('rejects periods the data does not cover', () => {
    expect(coversPeriod(dataset, PERIOD)).toBe(true);
    expect(coversPeriod(dataset, { from: '2025-11', to: '2025-12' })).toBe(false);
    expect(() => computeKpis(dataset, everyone, { from: '2026-04', to: '2026-05' })).toThrow(
      RangeError,
    );
  });
});
