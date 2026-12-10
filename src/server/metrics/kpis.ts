/**
 * KPI definitions. Each function follows `docs/metrics.md` to the letter; change both
 * together.
 */
import type {
  DepartmentId,
  EmploymentTypeId,
  LevelId,
  LocationId,
} from '../../shared/dimensions.ts';
import { monthCount, monthOrdinal, type Period } from '../../shared/months.ts';
import { monthEnd, monthStart, type Day } from '../data/calendar.ts';
import { isEmployedOn, type Dataset, type Employee } from '../data/dataset.ts';

/** Which people to include. An empty list means "no restriction" for that attribute. */
export interface PopulationFilter {
  departments: readonly DepartmentId[];
  locations: readonly LocationId[];
  levels: readonly LevelId[];
  employmentTypes: readonly EmploymentTypeId[];
}

export const EVERYONE: PopulationFilter = {
  departments: [],
  locations: [],
  levels: [],
  employmentTypes: [],
};

export interface Population {
  /** `mask[e] === 1` when employee `e` is in the population. */
  mask: Uint8Array;
  /** Indices of the employees in the population, ascending. */
  indices: Uint32Array;
}

export function matchesFilter(employee: Employee, filter: PopulationFilter): boolean {
  return (
    (filter.departments.length === 0 || filter.departments.includes(employee.department)) &&
    (filter.locations.length === 0 || filter.locations.includes(employee.location)) &&
    (filter.levels.length === 0 || filter.levels.includes(employee.level)) &&
    (filter.employmentTypes.length === 0 ||
      filter.employmentTypes.includes(employee.employmentType))
  );
}

export function selectPopulation(
  dataset: Dataset,
  filter: PopulationFilter,
  /** Further restriction, for breakdowns by an attribute. */
  extra?: (employee: Employee) => boolean,
): Population {
  const mask = new Uint8Array(dataset.employees.length);
  const indices: number[] = [];
  dataset.employees.forEach((employee, e) => {
    if (matchesFilter(employee, filter) && (extra === undefined || extra(employee))) {
      mask[e] = 1;
      indices.push(e);
    }
  });
  return { mask, indices: Uint32Array.from(indices) };
}

/** Index range of `period` within the dataset's months; throws if it is not fully covered. */
export function monthIndexRange(dataset: Dataset, period: Period): { first: number; last: number } {
  const firstMonth = dataset.months[0];
  const lastMonth = dataset.months.at(-1);
  if (firstMonth === undefined || lastMonth === undefined) {
    throw new RangeError('The dataset has no months');
  }
  const first = monthOrdinal(period.from) - monthOrdinal(firstMonth);
  const last = monthOrdinal(period.to) - monthOrdinal(firstMonth);
  if (first < 0 || last >= dataset.months.length || last < first) {
    throw new RangeError(
      `Period ${period.from}–${period.to} is outside the data (${firstMonth}–${lastMonth})`,
    );
  }
  return { first, last };
}

/** Whether the dataset covers every month of `period`. */
export function coversPeriod(dataset: Dataset, period: Period): boolean {
  try {
    monthIndexRange(dataset, period);
    return true;
  } catch {
    return false;
  }
}

export function headcountOn(dataset: Dataset, population: Population, day: Day): number {
  let count = 0;
  for (const e of population.indices) {
    const employee = dataset.employees[e];
    if (employee && isEmployedOn(employee, day)) count++;
  }
  return count;
}

/** Headcount on the last day of each month of the period. */
export function monthEndHeadcounts(
  dataset: Dataset,
  population: Population,
  period: Period,
): number[] {
  const { first, last } = monthIndexRange(dataset, period);
  const result: number[] = [];
  for (let m = first; m <= last; m++) {
    const month = dataset.months[m];
    if (month !== undefined) result.push(headcountOn(dataset, population, monthEnd(month)));
  }
  return result;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] ?? 0)
    : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

export interface Kpis {
  months: number;
  openingHeadcount: number;
  closingHeadcount: number;
  netChange: number;
  hires: number;
  exits: number;
  voluntaryExits: number;
  involuntaryExits: number;
  averageHeadcount: number;
  /** Annualised; `null` when the average headcount is 0. */
  attritionRate: number | null;
  voluntaryAttritionRate: number | null;
  involuntaryAttritionRate: number | null;
  medianTimeToFillDays: number | null;
  /** Hires in the period that came through a requisition. */
  filledRequisitions: number;
  absenceRate: number | null;
  scheduledDays: number;
  absentDays: number;
  /** −100…+100; `null` without survey responses in the period. */
  enps: number | null;
  surveyResponses: number;
  promoters: number;
  detractors: number;
}

export function computeKpis(dataset: Dataset, population: Population, period: Period): Kpis {
  const { first, last } = monthIndexRange(dataset, period);
  const months = monthCount(period.from, period.to);
  const periodStart = monthStart(period.from);
  const periodEnd = monthEnd(period.to);

  let opening = 0;
  let closing = 0;
  let hires = 0;
  let voluntaryExits = 0;
  let involuntaryExits = 0;
  const timesToFill: number[] = [];
  let scheduledDays = 0;
  let absentDays = 0;
  const monthCountInData = dataset.months.length;

  for (const e of population.indices) {
    const employee = dataset.employees[e];
    if (!employee) continue;
    if (isEmployedOn(employee, periodStart - 1)) opening++;
    if (isEmployedOn(employee, periodEnd)) closing++;
    if (employee.hireDay >= periodStart && employee.hireDay <= periodEnd) {
      hires++;
      if (employee.requisitionOpenedDay !== null) {
        timesToFill.push(employee.hireDay - employee.requisitionOpenedDay);
      }
    }
    if (
      employee.exitDay !== null &&
      employee.exitDay >= periodStart &&
      employee.exitDay <= periodEnd
    ) {
      if (employee.exitType === 'involuntary') involuntaryExits++;
      else voluntaryExits++;
    }
    const base = e * monthCountInData;
    for (let m = first; m <= last; m++) {
      scheduledDays += dataset.scheduledDays[base + m] ?? 0;
      absentDays += dataset.absentDays[base + m] ?? 0;
    }
  }

  const monthEnds = monthEndHeadcounts(dataset, population, period);
  const averageHeadcount = monthEnds.reduce((sum, n) => sum + n, 0) / monthEnds.length;
  const exits = voluntaryExits + involuntaryExits;
  const annualise = (count: number) =>
    averageHeadcount === 0 ? null : (count / averageHeadcount) * (12 / months);

  let promoters = 0;
  let detractors = 0;
  let surveyResponses = 0;
  const { month: surveyMonth, employee: surveyEmployee, score } = dataset.surveys;
  for (let i = 0; i < score.length; i++) {
    const m = surveyMonth[i] ?? -1;
    if (m < first || m > last || population.mask[surveyEmployee[i] ?? 0] !== 1) continue;
    const s = score[i] ?? 0;
    surveyResponses++;
    if (s >= 9) promoters++;
    else if (s <= 6) detractors++;
  }

  return {
    months,
    openingHeadcount: opening,
    closingHeadcount: closing,
    netChange: closing - opening,
    hires,
    exits,
    voluntaryExits,
    involuntaryExits,
    averageHeadcount,
    attritionRate: annualise(exits),
    voluntaryAttritionRate: annualise(voluntaryExits),
    involuntaryAttritionRate: annualise(involuntaryExits),
    medianTimeToFillDays: median(timesToFill),
    filledRequisitions: timesToFill.length,
    absenceRate: scheduledDays === 0 ? null : absentDays / scheduledDays,
    scheduledDays,
    absentDays,
    enps: surveyResponses === 0 ? null : ((promoters - detractors) / surveyResponses) * 100,
    surveyResponses,
    promoters,
    detractors,
  };
}
