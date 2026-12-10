/** Paths and response shapes shared by the API and its browser client. */
import type {
  DEPARTMENTS,
  EMPLOYMENT_TYPES,
  LEVELS,
  LOCATIONS,
  DepartmentId,
  EmploymentTypeId,
  LevelId,
  LocationId,
} from './dimensions.ts';
import type { MonthKey, Period } from './months.ts';
import type { BreakdownDimension, QueryIssue } from './query.ts';

export const API_ROUTES = {
  health: '/api/health',
  meta: '/api/meta',
  insights: '/api/insights',
} as const;

export interface HealthResponse {
  status: 'ok';
}

export type ApiErrorCode = 'invalid_query' | 'out_of_range' | 'not_found' | 'internal';

/** Body of every non-2xx JSON response. */
export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string; issues?: QueryIssue[] };
}

/** `GET /api/meta`: what the dashboard needs before it can ask for numbers. */
export interface MetaResponse {
  company: string;
  /** First and last month with data. */
  dataRange: Period;
  /** The period shown when the URL names none: the last 12 months of data. */
  defaultPeriod: Period;
  /** Months in which the engagement survey ran. */
  surveyMonths: MonthKey[];
  /** Populations smaller than this have their rates withheld. */
  minGroupSize: number;
  dimensions: {
    departments: typeof DEPARTMENTS;
    locations: typeof LOCATIONS;
    levels: typeof LEVELS;
    employmentTypes: typeof EMPLOYMENT_TYPES;
  };
}

/**
 * A rate, median or score. `null` values say why: the population is too small to show it
 * without revealing individuals (`withheld`), or there is nothing to compute it from
 * (`no_data`, e.g. no survey in the period).
 */
export type Metric = { value: number } | { value: null; reason: 'withheld' | 'no_data' };

export interface KpiSummary {
  openingHeadcount: number;
  closingHeadcount: number;
  netChange: number;
  hires: number;
  exits: number;
  averageHeadcount: number;
  attritionRate: Metric;
  voluntaryAttritionRate: Metric;
  involuntaryAttritionRate: Metric;
  medianTimeToFillDays: Metric;
  filledRequisitions: number;
  absenceRate: Metric;
  enps: Metric;
  surveyResponses: number;
}

export interface TrendPoint {
  month: MonthKey;
  /** Headcount on the last day of the month. */
  headcount: number;
  hires: number;
  exits: number;
}

export type GroupId = DepartmentId | LocationId | LevelId | EmploymentTypeId;

export interface BreakdownRow {
  id: GroupId;
  label: string;
  kpis: KpiSummary;
}

export interface TenureBucket {
  id: string;
  label: string;
  /** People in the bucket on the last day of the period. */
  count: number;
}

export interface AbsenceHeatmapRow {
  id: GroupId;
  label: string;
  /** One cell per month of the period, in order. */
  cells: Metric[];
}

/** `GET /api/insights`: everything the dashboard shows for one set of filters. */
export interface InsightsResponse {
  period: Period;
  /** `null` when the data does not reach back far enough to compare. */
  previousPeriod: Period | null;
  kpis: { current: KpiSummary; previous: KpiSummary | null };
  trend: TrendPoint[];
  breakdown: { dimension: BreakdownDimension; rows: BreakdownRow[] };
  /** Tenure of the people employed at the end of the period; withheld for small groups. */
  tenure: { buckets: TenureBucket[] } | { buckets: null; reason: 'withheld' };
  absenceHeatmap: { dimension: BreakdownDimension; months: MonthKey[]; rows: AbsenceHeatmapRow[] };
}
