/**
 * Query-string format of the dashboard state, shared so that the API parses exactly what the
 * browser puts in its address bar and sends:
 *
 *   ?from=2025-12&to=2026-11&department=sales,marketing&location=lisbon
 *   &level=l1,l2&employmentType=full-time&breakdown=location
 *
 * Every parameter is optional. A missing period means the default (the last 12 months of
 * data); an empty list means "no restriction".
 */
import * as z from 'zod/mini';
import {
  DEPARTMENT_IDS,
  EMPLOYMENT_TYPE_IDS,
  LEVEL_IDS,
  LOCATION_IDS,
  type DepartmentId,
  type EmploymentTypeId,
  type LevelId,
  type LocationId,
} from './dimensions.ts';
import { isMonthKey, monthOrdinal, type MonthKey } from './months.ts';

export const BREAKDOWN_DIMENSIONS = ['department', 'location', 'level', 'employmentType'] as const;
export type BreakdownDimension = (typeof BREAKDOWN_DIMENSIONS)[number];
export const DEFAULT_BREAKDOWN: BreakdownDimension = 'department';

export interface InsightQuery {
  /** `null` for the default period. */
  from: MonthKey | null;
  to: MonthKey | null;
  departments: DepartmentId[];
  locations: LocationId[];
  levels: LevelId[];
  employmentTypes: EmploymentTypeId[];
  breakdown: BreakdownDimension;
}

export const EMPTY_QUERY: InsightQuery = {
  from: null,
  to: null,
  departments: [],
  locations: [],
  levels: [],
  employmentTypes: [],
  breakdown: DEFAULT_BREAKDOWN,
};

export interface QueryIssue {
  /** The query parameter, e.g. `department`; empty for the query as a whole. */
  param: string;
  message: string;
}

export type ParseResult<T> = { success: true; query: T } | { success: false; issues: QueryIssue[] };

/** `a,b,,c` → unique, trimmed, non-empty items of an allowed set. */
function list(allowed: readonly string[], what: string) {
  return z.pipe(
    z.transform((value: string) => [
      ...new Set(
        value
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean),
      ),
    ]),
    z.array(
      z.string().check(
        z.refine((item) => allowed.includes(item), {
          error: `Unknown ${what}. Allowed: ${allowed.join(', ')}`,
        }),
      ),
    ),
  );
}

const month = z.string().check(z.refine(isMonthKey, { error: 'Expected a month as YYYY-MM' }));

const schema = z
  .object({
    from: z.optional(month),
    to: z.optional(month),
    department: z.optional(list(DEPARTMENT_IDS, 'department')),
    location: z.optional(list(LOCATION_IDS, 'location')),
    level: z.optional(list(LEVEL_IDS, 'level')),
    employmentType: z.optional(list(EMPLOYMENT_TYPE_IDS, 'employment type')),
    breakdown: z.optional(z.enum(BREAKDOWN_DIMENSIONS)),
  })
  .check(
    z.refine((q) => (q.from === undefined) === (q.to === undefined), {
      error: 'Give both "from" and "to", or neither',
    }),
    z.refine(
      (q) =>
        q.from === undefined ||
        q.to === undefined ||
        !isMonthKey(q.from) ||
        !isMonthKey(q.to) ||
        monthOrdinal(q.from) <= monthOrdinal(q.to),
      { error: '"from" must not be after "to"' },
    ),
  );

export function parseInsightQuery(params: URLSearchParams): ParseResult<InsightQuery> {
  // Only known parameters, and only their first value; empty values count as absent.
  const input: Record<string, string> = {};
  for (const key of Object.keys(schema.def.shape)) {
    const value = params.get(key);
    if (value !== null && value !== '') input[key] = value;
  }
  const result = schema.safeParse(input);
  if (!result.success) {
    return {
      success: false,
      issues: result.error.issues.map((issue) => ({
        param: issue.path.map(String)[0] ?? '',
        message: issue.message,
      })),
    };
  }
  const q = result.data;
  return {
    success: true,
    query: {
      from: q.from ?? null,
      to: q.to ?? null,
      departments: (q.department ?? []) as DepartmentId[],
      locations: (q.location ?? []) as LocationId[],
      levels: (q.level ?? []) as LevelId[],
      employmentTypes: (q.employmentType ?? []) as EmploymentTypeId[],
      breakdown: q.breakdown ?? DEFAULT_BREAKDOWN,
    },
  };
}

/** The inverse of `parseInsightQuery`: defaults are left out to keep URLs short. */
export function insightSearchParams(query: InsightQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.from !== null && query.to !== null) {
    params.set('from', query.from);
    params.set('to', query.to);
  }
  if (query.departments.length) params.set('department', query.departments.join(','));
  if (query.locations.length) params.set('location', query.locations.join(','));
  if (query.levels.length) params.set('level', query.levels.join(','));
  if (query.employmentTypes.length) params.set('employmentType', query.employmentTypes.join(','));
  if (query.breakdown !== DEFAULT_BREAKDOWN) params.set('breakdown', query.breakdown);
  return params;
}
