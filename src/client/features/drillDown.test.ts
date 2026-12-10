import { describe, expect, it } from 'vitest';
import { EMPTY_QUERY } from '@shared/query.ts';
import { drillDown } from './drillDown.ts';

describe('drillDown', () => {
  it('filters to the group and compares by the next attribute', () => {
    expect(drillDown(EMPTY_QUERY, 'department', 'sales')).toEqual({
      ...EMPTY_QUERY,
      departments: ['sales'],
      breakdown: 'location',
    });
  });

  it('keeps the period and other filters', () => {
    const query = {
      ...EMPTY_QUERY,
      from: '2026-01',
      to: '2026-06',
      levels: ['l2' as const, 'l3' as const],
    };
    expect(drillDown({ ...query, breakdown: 'location' }, 'location', 'berlin')).toEqual({
      ...query,
      locations: ['berlin'],
      breakdown: 'level',
    });
  });

  it('skips attributes already narrowed to one value and wraps around', () => {
    const query = {
      ...EMPTY_QUERY,
      departments: ['design' as const],
      breakdown: 'employmentType' as const,
    };
    expect(drillDown(query, 'employmentType', 'part-time').breakdown).toBe('location');
  });

  it('keeps the grouping when every attribute is narrowed', () => {
    const query = {
      ...EMPTY_QUERY,
      departments: ['design' as const],
      locations: ['berlin' as const],
      levels: ['l2' as const],
      breakdown: 'employmentType' as const,
    };
    expect(drillDown(query, 'employmentType', 'full-time')).toEqual({
      ...query,
      employmentTypes: ['full-time'],
    });
  });
});
