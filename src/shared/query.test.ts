import { describe, expect, it } from 'vitest';
import { EMPTY_QUERY, insightSearchParams, parseInsightQuery, type InsightQuery } from './query.ts';

const parse = (qs: string) => parseInsightQuery(new URLSearchParams(qs));

describe('parseInsightQuery', () => {
  it('treats an empty query string as the defaults', () => {
    expect(parse('')).toEqual({ success: true, query: EMPTY_QUERY });
  });

  it('parses every parameter, de-duplicating and trimming list items', () => {
    const result = parse(
      'from=2025-12&to=2026-11&department=sales, marketing,sales,&location=remote' +
        '&level=l1,l2&employmentType=part-time&breakdown=location',
    );
    expect(result).toEqual({
      success: true,
      query: {
        from: '2025-12',
        to: '2026-11',
        departments: ['sales', 'marketing'],
        locations: ['remote'],
        levels: ['l1', 'l2'],
        employmentTypes: ['part-time'],
        breakdown: 'location',
      },
    });
  });

  it('ignores unknown parameters and empty values', () => {
    expect(parse('utm_source=mail&department=&from=')).toEqual({
      success: true,
      query: EMPTY_QUERY,
    });
  });

  it('reports each invalid parameter by name', () => {
    const result = parse('from=2026-13&to=2026-02&level=l9&breakdown=team');
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.issues.map((issue) => issue.param).sort()).toEqual([
      'breakdown',
      'from',
      'level',
    ]);
    expect(result.issues.find((i) => i.param === 'level')?.message).toMatch(/Unknown level/);
  });

  it('requires both ends of the period, in order', () => {
    const halfOpen = parse('from=2026-01');
    expect(halfOpen.success).toBe(false);
    const reversed = parse('from=2026-05&to=2026-01');
    expect(reversed.success).toBe(false);
    if (!reversed.success) expect(reversed.issues[0]?.message).toMatch(/must not be after/);
  });
});

describe('insightSearchParams', () => {
  it('round-trips through the parser', () => {
    const query: InsightQuery = {
      from: '2025-06',
      to: '2025-08',
      departments: ['engineering', 'design'],
      locations: [],
      levels: ['l3'],
      employmentTypes: ['full-time', 'fixed-term'],
      breakdown: 'level',
    };
    expect(parseInsightQuery(insightSearchParams(query))).toEqual({ success: true, query });
  });

  it('leaves defaults out of the URL', () => {
    expect(insightSearchParams(EMPTY_QUERY).toString()).toBe('');
  });
});
