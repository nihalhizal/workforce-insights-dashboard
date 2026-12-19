/**
 * The breakdown table's sort order in the URL: `?sort=attrition.asc`.
 *
 * It is kept apart from the shared `InsightQuery` because the browser sorts the rows it
 * already has: changing the order must not send a request.
 */
import type { QueryIssue } from '@shared/query.ts';

export const SORT_KEYS = [
  'label',
  'headcount',
  'net-change',
  'hires',
  'exits',
  'attrition',
  'time-to-fill',
  'absence',
  'enps',
] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type ColumnId = Exclude<SortKey, 'label'>;

export interface Sort {
  key: SortKey;
  direction: 'ascending' | 'descending';
}

export const DEFAULT_SORT: Sort = { key: 'headcount', direction: 'descending' };

const PARAM = 'sort';

export type SortResult = { success: true; sort: Sort } | { success: false; issue: QueryIssue };

/** Like the filters: a missing or empty value is the default, an unknown one is an issue. */
export function parseSort(params: URLSearchParams): SortResult {
  const value = params.get(PARAM);
  if (value === null || value === '') return { success: true, sort: DEFAULT_SORT };
  const [name, order, ...rest] = value.split('.');
  const key = SORT_KEYS.find((k) => k === name);
  if (key === undefined || (order !== 'asc' && order !== 'desc') || rest.length > 0) {
    return {
      success: false,
      issue: {
        param: PARAM,
        message: `Expected a column and "asc" or "desc", like "attrition.desc". Columns: ${SORT_KEYS.join(', ')}`,
      },
    };
  }
  return {
    success: true,
    sort: { key, direction: order === 'asc' ? 'ascending' : 'descending' },
  };
}

/** The inverse of `parseSort`: the default order is left out to keep URLs short. */
export function setSortParam(params: URLSearchParams, sort: Sort): void {
  if (sort.key === DEFAULT_SORT.key && sort.direction === DEFAULT_SORT.direction) {
    params.delete(PARAM);
  } else {
    params.set(PARAM, `${sort.key}.${sort.direction === 'ascending' ? 'asc' : 'desc'}`);
  }
}

/** Selecting a column: reverses it when already sorted, else starts with its natural order. */
export function toggleSort(current: Sort, key: SortKey): Sort {
  if (current.key === key) {
    return { key, direction: current.direction === 'ascending' ? 'descending' : 'ascending' };
  }
  // Text reads A→Z first; numbers biggest first.
  return { key, direction: key === 'label' ? 'ascending' : 'descending' };
}
