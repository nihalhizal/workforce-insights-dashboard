// @vitest-environment node
/**
 * Properties of the generated dataset: it is deterministic, internally consistent, and its
 * headline numbers land in plausible ranges.
 */
import { describe, expect, it } from 'vitest';
import {
  DEPARTMENT_IDS,
  EMPLOYMENT_TYPE_IDS,
  LEVEL_IDS,
  LOCATION_IDS,
} from '../../shared/dimensions.ts';
import { addMonths, monthCount, type Period } from '../../shared/months.ts';
import { computeKpis, EVERYONE, selectPopulation, type PopulationFilter } from '../metrics/kpis.ts';
import { monthStart } from './calendar.ts';
import { isEmployedOn } from './dataset.ts';
import { DATA_FROM, DATA_TO, generateDataset, getDataset } from './generate.ts';
import { Random } from './random.ts';

const dataset = getDataset();

describe('generated dataset', () => {
  it('is identical for the same seed and different for another', () => {
    const a = generateDataset(7);
    const b = generateDataset(7);
    const c = generateDataset(8);
    expect(b.employees).toEqual(a.employees);
    expect(b.absentDays).toEqual(a.absentDays);
    expect(b.surveys).toEqual(a.surveys);
    expect(c.employees).not.toEqual(a.employees);
  });

  it('covers the advertised months', () => {
    expect(dataset.months[0]).toBe(DATA_FROM);
    expect(dataset.months.at(-1)).toBe(DATA_TO);
    expect(dataset.months).toHaveLength(36);
  });

  it('keeps every person record consistent', () => {
    for (const person of dataset.employees) {
      if (person.exitDay !== null) {
        expect(person.exitDay).toBeGreaterThan(person.hireDay);
        expect(person.exitType).not.toBeNull();
      } else {
        expect(person.exitType).toBeNull();
      }
      if (person.requisitionOpenedDay !== null) {
        expect(person.requisitionOpenedDay).toBeLessThan(person.hireDay);
      }
    }
  });

  it('never records more absent days than scheduled days', () => {
    let violations = 0;
    dataset.absentDays.forEach((absent, i) => {
      if (absent > (dataset.scheduledDays[i] ?? 0)) violations++;
    });
    expect(violations).toBe(0);
  });

  it('only records survey answers from people employed on the survey day', () => {
    const { month, employee, score } = dataset.surveys;
    expect(score.length).toBeGreaterThan(0);
    for (let i = 0; i < score.length; i++) {
      const s = score[i] ?? -1;
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(10);
      const surveyMonth = dataset.months[month[i] ?? -1];
      const person = dataset.employees[employee[i] ?? -1];
      expect(surveyMonth).toBeDefined();
      expect(person).toBeDefined();
      if (surveyMonth && person) {
        expect(isEmployedOn(person, monthStart(surveyMonth) + 14)).toBe(true);
      }
    }
  });
});

describe('headcount identity on generated data', () => {
  // Random periods and filter combinations, from a fixed seed so failures reproduce.
  const rng = new Random(99);
  const pick = <T>(values: readonly T[]): T[] => values.filter(() => rng.chance(0.3));
  const cases: { period: Period; filter: PopulationFilter }[] = [];
  for (let i = 0; i < 40; i++) {
    const length = rng.int(1, 24);
    const from = addMonths(DATA_FROM, rng.int(0, monthCount(DATA_FROM, DATA_TO) - length));
    cases.push({
      period: { from, to: addMonths(from, length - 1) },
      filter: {
        departments: pick(DEPARTMENT_IDS),
        locations: pick(LOCATION_IDS),
        levels: pick(LEVEL_IDS),
        employmentTypes: pick(EMPLOYMENT_TYPE_IDS),
      },
    });
  }

  it.each(cases)(
    'closing = opening + hires − exits for $period.from–$period.to',
    ({ period, filter }) => {
      const kpis = computeKpis(dataset, selectPopulation(dataset, filter), period);
      expect(kpis.closingHeadcount).toBe(kpis.openingHeadcount + kpis.hires - kpis.exits);
      expect(kpis.exits).toBe(kpis.voluntaryExits + kpis.involuntaryExits);
      expect(kpis.absentDays).toBeLessThanOrEqual(kpis.scheduledDays);
    },
  );

  it('adds up department populations to the whole company', () => {
    const period = { from: '2025-12', to: '2026-11' };
    const total = computeKpis(dataset, selectPopulation(dataset, EVERYONE), period);
    let closing = 0;
    let exits = 0;
    let responses = 0;
    for (const department of DEPARTMENT_IDS) {
      const kpis = computeKpis(
        dataset,
        selectPopulation(dataset, { ...EVERYONE, departments: [department] }),
        period,
      );
      closing += kpis.closingHeadcount;
      exits += kpis.exits;
      responses += kpis.surveyResponses;
    }
    expect(closing).toBe(total.closingHeadcount);
    expect(exits).toBe(total.exits);
    expect(responses).toBe(total.surveyResponses);
  });
});

describe('plausibility of the last 12 months', () => {
  const kpis = computeKpis(dataset, selectPopulation(dataset, EVERYONE), {
    from: addMonths(DATA_TO, -11),
    to: DATA_TO,
  });

  it('lands in ranges typical for a mid-size software company', () => {
    expect(kpis.closingHeadcount).toBeGreaterThan(4500);
    expect(kpis.closingHeadcount).toBeLessThan(6500);
    expect(kpis.attritionRate).toBeGreaterThan(0.1);
    expect(kpis.attritionRate).toBeLessThan(0.2);
    expect(kpis.absenceRate).toBeGreaterThan(0.02);
    expect(kpis.absenceRate).toBeLessThan(0.045);
    expect(kpis.medianTimeToFillDays).toBeGreaterThan(20);
    expect(kpis.medianTimeToFillDays).toBeLessThan(60);
    expect(kpis.enps).toBeGreaterThan(0);
    expect(kpis.enps).toBeLessThan(40);
  });
});
