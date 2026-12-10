/**
 * The attributes people can be filtered and broken down by. Ids are stable and used in URLs
 * and API parameters; labels are for display.
 */

export const DEPARTMENTS = [
  { id: 'engineering', label: 'Engineering' },
  { id: 'product', label: 'Product' },
  { id: 'design', label: 'Design' },
  { id: 'sales', label: 'Sales' },
  { id: 'customer-success', label: 'Customer Success' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'operations', label: 'Operations' },
  { id: 'finance', label: 'Finance' },
  { id: 'people', label: 'People' },
] as const;

export const LOCATIONS = [
  { id: 'lisbon', label: 'Lisbon' },
  { id: 'berlin', label: 'Berlin' },
  { id: 'toronto', label: 'Toronto' },
  { id: 'austin', label: 'Austin' },
  { id: 'remote', label: 'Remote' },
] as const;

export const LEVELS = [
  { id: 'l1', label: 'L1 · Associate' },
  { id: 'l2', label: 'L2 · Professional' },
  { id: 'l3', label: 'L3 · Senior' },
  { id: 'l4', label: 'L4 · Lead' },
  { id: 'l5', label: 'L5 · Director' },
] as const;

export const EMPLOYMENT_TYPES = [
  { id: 'full-time', label: 'Full-time' },
  { id: 'part-time', label: 'Part-time' },
  { id: 'fixed-term', label: 'Fixed-term' },
] as const;

export type DepartmentId = (typeof DEPARTMENTS)[number]['id'];
export type LocationId = (typeof LOCATIONS)[number]['id'];
export type LevelId = (typeof LEVELS)[number]['id'];
export type EmploymentTypeId = (typeof EMPLOYMENT_TYPES)[number]['id'];

export type ExitType = 'voluntary' | 'involuntary';

export const DEPARTMENT_IDS: readonly DepartmentId[] = DEPARTMENTS.map((d) => d.id);
export const LOCATION_IDS: readonly LocationId[] = LOCATIONS.map((d) => d.id);
export const LEVEL_IDS: readonly LevelId[] = LEVELS.map((d) => d.id);
export const EMPLOYMENT_TYPE_IDS: readonly EmploymentTypeId[] = EMPLOYMENT_TYPES.map((d) => d.id);
