/**
 * Builds the API responses from the dataset: picks the period, selects populations from the
 * filters and assembles every figure the dashboard shows. Only aggregates leave this module.
 */
import type {
  AbsenceHeatmapRow,
  BreakdownRow,
  GroupId,
  InsightsResponse,
  MetaResponse,
  TrendPoint,
} from '../shared/api.ts';
import {
  DEPARTMENTS,
  EMPLOYMENT_TYPES,
  LEVELS,
  LOCATIONS,
  type DepartmentId,
  type EmploymentTypeId,
  type LevelId,
  type LocationId,
} from '../shared/dimensions.ts';
import { addMonths, monthOrdinal, previousPeriod, type Period } from '../shared/months.ts';
import type { BreakdownDimension, InsightQuery } from '../shared/query.ts';
import { DAYS_PER_YEAR, monthEnd, monthStart } from './data/calendar.ts';
import { isEmployedOn, type Dataset } from './data/dataset.ts';
import {
  computeKpis,
  coversPeriod,
  headcountOn,
  monthIndexRange,
  selectPopulation,
  type Population,
  type PopulationFilter,
} from './metrics/kpis.ts';
import { guard, MIN_GROUP_SIZE, summarize } from './metrics/privacy.ts';

export const COMPANY_NAME = 'Kestrel Works';
const DEFAULT_PERIOD_MONTHS = 12;

/** The requested period lies (partly) outside the data. */
export class PeriodOutOfRangeError extends Error {
  readonly period: Period;
  readonly dataRange: Period;

  constructor(period: Period, dataRange: Period) {
    super(
      `The period ${period.from}–${period.to} is outside the available data ` +
        `(${dataRange.from}–${dataRange.to}).`,
    );
    this.name = 'PeriodOutOfRangeError';
    this.period = period;
    this.dataRange = dataRange;
  }
}

export function dataRange(dataset: Dataset): Period {
  const from = dataset.months[0];
  const to = dataset.months.at(-1);
  if (from === undefined || to === undefined) throw new Error('The dataset has no months');
  return { from, to };
}

export function defaultPeriod(dataset: Dataset): Period {
  const range = dataRange(dataset);
  const from = addMonths(range.to, -(DEFAULT_PERIOD_MONTHS - 1));
  return {
    from: monthOrdinal(from) < monthOrdinal(range.from) ? range.from : from,
    to: range.to,
  };
}

export function buildMeta(dataset: Dataset): MetaResponse {
  const surveyMonthIndices = [...new Set(dataset.surveys.month)].sort((a, b) => a - b);
  return {
    company: COMPANY_NAME,
    dataRange: dataRange(dataset),
    defaultPeriod: defaultPeriod(dataset),
    surveyMonths: surveyMonthIndices.flatMap((m) => dataset.months[m] ?? []),
    minGroupSize: MIN_GROUP_SIZE,
    dimensions: {
      departments: DEPARTMENTS,
      locations: LOCATIONS,
      levels: LEVELS,
      employmentTypes: EMPLOYMENT_TYPES,
    },
  };
}

interface Group {
  id: GroupId;
  label: string;
}

const DIMENSIONS: Record<
  BreakdownDimension,
  { groups: readonly Group[]; selected: (filter: PopulationFilter) => readonly string[] }
> = {
  department: { groups: DEPARTMENTS, selected: (f) => f.departments },
  location: { groups: LOCATIONS, selected: (f) => f.locations },
  level: { groups: LEVELS, selected: (f) => f.levels },
  employmentType: { groups: EMPLOYMENT_TYPES, selected: (f) => f.employmentTypes },
};

function restrictTo(
  filter: PopulationFilter,
  dimension: BreakdownDimension,
  id: GroupId,
): PopulationFilter {
  switch (dimension) {
    case 'department':
      return { ...filter, departments: [id as DepartmentId] };
    case 'location':
      return { ...filter, locations: [id as LocationId] };
    case 'level':
      return { ...filter, levels: [id as LevelId] };
    case 'employmentType':
      return { ...filter, employmentTypes: [id as EmploymentTypeId] };
  }
}

/** The groups of a dimension, limited to those the filter selects (all when none are). */
function groupsOf(dimension: BreakdownDimension, filter: PopulationFilter): Group[] {
  const { groups, selected } = DIMENSIONS[dimension];
  const chosen = selected(filter);
  return groups.filter((g) => chosen.length === 0 || chosen.includes(g.id));
}

function monthlyTrend(dataset: Dataset, population: Population, period: Period): TrendPoint[] {
  const { first, last } = monthIndexRange(dataset, period);
  const points: TrendPoint[] = [];
  for (let m = first; m <= last; m++) {
    const month = dataset.months[m];
    if (month === undefined) continue;
    points.push({
      month,
      headcount: headcountOn(dataset, population, monthEnd(month)),
      hires: 0,
      exits: 0,
    });
  }
  const periodStart = monthStart(period.from);
  const periodEnd = monthEnd(period.to);
  const firstOrdinal = monthOrdinal(period.from);
  const pointFor = (day: number) => {
    const date = new Date(day * 86_400_000);
    return points[date.getUTCFullYear() * 12 + date.getUTCMonth() - firstOrdinal];
  };
  for (const e of population.indices) {
    const employee = dataset.employees[e];
    if (!employee) continue;
    if (employee.hireDay >= periodStart && employee.hireDay <= periodEnd) {
      const point = pointFor(employee.hireDay);
      if (point) point.hires++;
    }
    if (
      employee.exitDay !== null &&
      employee.exitDay >= periodStart &&
      employee.exitDay <= periodEnd
    ) {
      const point = pointFor(employee.exitDay);
      if (point) point.exits++;
    }
  }
  return points;
}

const TENURE_BUCKETS = [
  { id: 'lt1', label: 'Under 1 year', maxYears: 1 },
  { id: '1to2', label: '1–2 years', maxYears: 2 },
  { id: '2to5', label: '2–5 years', maxYears: 5 },
  { id: '5to10', label: '5–10 years', maxYears: 10 },
  { id: '10plus', label: '10+ years', maxYears: Infinity },
] as const;

function tenureDistribution(
  dataset: Dataset,
  population: Population,
  period: Period,
): InsightsResponse['tenure'] {
  const day = monthEnd(period.to);
  const counts = TENURE_BUCKETS.map(() => 0);
  for (const e of population.indices) {
    const employee = dataset.employees[e];
    if (!employee || !isEmployedOn(employee, day)) continue;
    const years = (day - employee.hireDay) / DAYS_PER_YEAR;
    const bucket = TENURE_BUCKETS.findIndex((b) => years < b.maxYears);
    counts[bucket] = (counts[bucket] ?? 0) + 1;
  }
  const total = counts.reduce((sum, n) => sum + n, 0);
  if (total < MIN_GROUP_SIZE) return { buckets: null, reason: 'withheld' };
  return {
    buckets: TENURE_BUCKETS.map((b, i) => ({ id: b.id, label: b.label, count: counts[i] ?? 0 })),
  };
}

function absenceRow(
  dataset: Dataset,
  group: Group,
  population: Population,
  period: Period,
): AbsenceHeatmapRow {
  const { first, last } = monthIndexRange(dataset, period);
  const months = dataset.months.length;
  const cells = [];
  for (let m = first; m <= last; m++) {
    const month = dataset.months[m];
    if (month === undefined) continue;
    let scheduled = 0;
    let absent = 0;
    for (const e of population.indices) {
      scheduled += dataset.scheduledDays[e * months + m] ?? 0;
      absent += dataset.absentDays[e * months + m] ?? 0;
    }
    const headcount = headcountOn(dataset, population, monthEnd(month));
    cells.push(guard(scheduled === 0 ? null : absent / scheduled, headcount));
  }
  return { id: group.id, label: group.label, cells };
}

export function resolvePeriod(dataset: Dataset, query: InsightQuery): Period {
  const period =
    query.from !== null && query.to !== null
      ? { from: query.from, to: query.to }
      : defaultPeriod(dataset);
  if (!coversPeriod(dataset, period)) throw new PeriodOutOfRangeError(period, dataRange(dataset));
  return period;
}

export function buildInsights(dataset: Dataset, query: InsightQuery): InsightsResponse {
  const period = resolvePeriod(dataset, query);
  const filter: PopulationFilter = {
    departments: query.departments,
    locations: query.locations,
    levels: query.levels,
    employmentTypes: query.employmentTypes,
  };
  const population = selectPopulation(dataset, filter);
  const previous = previousPeriod(period);
  const hasPrevious = coversPeriod(dataset, previous);

  const groups = groupsOf(query.breakdown, filter).map((group) => ({
    group,
    population: selectPopulation(dataset, restrictTo(filter, query.breakdown, group.id)),
  }));
  const rows: BreakdownRow[] = groups.map(({ group, population: groupPopulation }) => ({
    id: group.id,
    label: group.label,
    kpis: summarize(computeKpis(dataset, groupPopulation, period)),
  }));

  return {
    period,
    previousPeriod: hasPrevious ? previous : null,
    kpis: {
      current: summarize(computeKpis(dataset, population, period)),
      previous: hasPrevious ? summarize(computeKpis(dataset, population, previous)) : null,
    },
    trend: monthlyTrend(dataset, population, period),
    breakdown: { dimension: query.breakdown, rows },
    tenure: tenureDistribution(dataset, population, period),
    absenceHeatmap: {
      dimension: query.breakdown,
      months: dataset.months.slice(...sliceOf(dataset, period)),
      rows: groups.map(({ group, population: groupPopulation }) =>
        absenceRow(dataset, group, groupPopulation, period),
      ),
    },
  };
}

function sliceOf(dataset: Dataset, period: Period): [number, number] {
  const { first, last } = monthIndexRange(dataset, period);
  return [first, last + 1];
}
