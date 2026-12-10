/** Group labels per breakdown dimension, and drilling from a group into the next dimension. */
import type { BreakdownRow } from '@shared/api.ts';
import type { DepartmentId, EmploymentTypeId, LevelId, LocationId } from '@shared/dimensions.ts';
import { BREAKDOWN_DIMENSIONS, type BreakdownDimension, type InsightQuery } from '@shared/query.ts';

export const DIMENSION_LABELS: Record<
  BreakdownDimension,
  {
    label: string;
    plural: string;
    filter: 'departments' | 'locations' | 'levels' | 'employmentTypes';
  }
> = {
  department: { label: 'Department', plural: 'departments', filter: 'departments' },
  location: { label: 'Location', plural: 'locations', filter: 'locations' },
  level: { label: 'Level', plural: 'levels', filter: 'levels' },
  employmentType: {
    label: 'Employment type',
    plural: 'employment types',
    filter: 'employmentTypes',
  },
};

/**
 * Drilling into a group filters to it and, so the charts keep showing a comparison, groups
 * by the next attribute that is not yet narrowed to a single value.
 */
export function drillDown(
  query: InsightQuery,
  dimension: BreakdownDimension,
  id: BreakdownRow['id'],
): InsightQuery {
  const next: InsightQuery = { ...query };
  switch (dimension) {
    case 'department':
      next.departments = [id as DepartmentId];
      break;
    case 'location':
      next.locations = [id as LocationId];
      break;
    case 'level':
      next.levels = [id as LevelId];
      break;
    case 'employmentType':
      next.employmentTypes = [id as EmploymentTypeId];
      break;
  }
  const start = BREAKDOWN_DIMENSIONS.indexOf(dimension);
  for (let step = 1; step < BREAKDOWN_DIMENSIONS.length; step++) {
    const candidate = BREAKDOWN_DIMENSIONS[(start + step) % BREAKDOWN_DIMENSIONS.length];
    if (candidate && next[DIMENSION_LABELS[candidate].filter].length !== 1) {
      next.breakdown = candidate;
      return next;
    }
  }
  return next;
}
