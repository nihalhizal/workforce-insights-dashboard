import { describe, expect, it } from 'vitest';
import { BREAKDOWN_COLUMNS } from '../features/breakdown.ts';
import { DEFAULT_SORT, parseSort, setSortParam, SORT_KEYS, toggleSort, type Sort } from './sort.ts';

const parse = (search: string) => parseSort(new URLSearchParams(search));

describe('parseSort', () => {
  it('uses headcount, biggest first, when nothing is given', () => {
    expect(parse('')).toEqual({ success: true, sort: DEFAULT_SORT });
    expect(parse('sort=')).toEqual({ success: true, sort: DEFAULT_SORT });
  });

  it.each(['salary.asc', 'attrition', 'attrition.up', 'attrition.asc.desc', '.asc'])(
    'reports %s as unreadable',
    (value) => {
      expect(parse(`sort=${value}`)).toMatchObject({ success: false, issue: { param: 'sort' } });
    },
  );
});

describe('setSortParam', () => {
  it('round-trips every column in both directions, next to other parameters', () => {
    for (const key of SORT_KEYS) {
      for (const direction of ['ascending', 'descending'] as const) {
        const sort: Sort = { key, direction };
        const params = new URLSearchParams('level=l2');
        setSortParam(params, sort);
        expect(params.get('level')).toBe('l2');
        expect(parseSort(new URLSearchParams(params.toString()))).toEqual({ success: true, sort });
      }
    }
  });

  it('leaves the default out', () => {
    const params = new URLSearchParams('sort=enps.asc');
    setSortParam(params, DEFAULT_SORT);
    expect(params.toString()).toBe('');
  });
});

describe('toggleSort', () => {
  it('starts with numbers biggest first and names A to Z, then reverses', () => {
    const attrition = toggleSort(DEFAULT_SORT, 'attrition');
    expect(attrition).toEqual({ key: 'attrition', direction: 'descending' });
    expect(toggleSort(attrition, 'attrition').direction).toBe('ascending');
    expect(toggleSort(attrition, 'label')).toEqual({ key: 'label', direction: 'ascending' });
  });
});

it('has a sort key for every table column', () => {
  expect(['label', ...BREAKDOWN_COLUMNS.map((c) => c.id)]).toEqual([...SORT_KEYS]);
});
