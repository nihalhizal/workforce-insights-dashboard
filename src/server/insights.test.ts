// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { EMPTY_QUERY, type InsightQuery } from '../shared/query.ts';
import { getDataset } from './data/generate.ts';
import { buildInsights, buildMeta, PeriodOutOfRangeError } from './insights.ts';

const dataset = getDataset();
const query = (overrides: Partial<InsightQuery> = {}): InsightQuery => ({
  ...EMPTY_QUERY,
  ...overrides,
});

describe('buildMeta', () => {
  it('describes the data range, default period and dimensions', () => {
    const meta = buildMeta(dataset);
    expect(meta.company).toBe('Kestrel Works');
    expect(meta.dataRange).toEqual({ from: '2023-12', to: '2026-11' });
    expect(meta.defaultPeriod).toEqual({ from: '2025-12', to: '2026-11' });
    expect(meta.surveyMonths).toHaveLength(12);
    expect(meta.surveyMonths[0]).toBe('2024-02');
    expect(meta.minGroupSize).toBe(5);
    expect(meta.dimensions.departments).toHaveLength(9);
  });
});

describe('buildInsights', () => {
  const insights = buildInsights(dataset, query());
  const current = insights.kpis.current;

  it('defaults to the last 12 months and compares with the 12 before', () => {
    expect(insights.period).toEqual({ from: '2025-12', to: '2026-11' });
    expect(insights.previousPeriod).toEqual({ from: '2024-12', to: '2025-11' });
    expect(insights.kpis.previous).not.toBeNull();
  });

  it('has no comparison when the previous period predates the data', () => {
    const early = buildInsights(dataset, query({ from: '2024-01', to: '2024-06' }));
    expect(early.previousPeriod).toBeNull();
    expect(early.kpis.previous).toBeNull();
  });

  it('rejects periods outside the data', () => {
    expect(() => buildInsights(dataset, query({ from: '2026-10', to: '2026-12' }))).toThrow(
      PeriodOutOfRangeError,
    );
  });

  it('builds a monthly trend consistent with the KPIs', () => {
    expect(insights.trend.map((p) => p.month)).toEqual(insights.absenceHeatmap.months);
    expect(insights.trend).toHaveLength(12);
    expect(insights.trend.at(-1)?.headcount).toBe(current.closingHeadcount);
    expect(insights.trend.reduce((sum, p) => sum + p.hires, 0)).toBe(current.hires);
    expect(insights.trend.reduce((sum, p) => sum + p.exits, 0)).toBe(current.exits);
    const average = insights.trend.reduce((sum, p) => sum + p.headcount, 0) / 12;
    expect(average).toBeCloseTo(current.averageHeadcount);
  });

  it('breaks down by department into groups that add up to the total', () => {
    expect(insights.breakdown.dimension).toBe('department');
    expect(insights.breakdown.rows).toHaveLength(9);
    const sum = (pick: (r: (typeof insights.breakdown.rows)[number]) => number) =>
      insights.breakdown.rows.reduce((total, row) => total + pick(row), 0);
    expect(sum((r) => r.kpis.closingHeadcount)).toBe(current.closingHeadcount);
    expect(sum((r) => r.kpis.hires)).toBe(current.hires);
    expect(sum((r) => r.kpis.surveyResponses)).toBe(current.surveyResponses);
  });

  it('limits the breakdown to the selected groups and honours the other filters', () => {
    const filtered = buildInsights(
      dataset,
      query({ departments: ['sales', 'design'], locations: ['remote'] }),
    );
    expect(filtered.breakdown.rows.map((r) => r.id)).toEqual(['design', 'sales']);
    const salesRemote = buildInsights(
      dataset,
      query({ departments: ['sales'], locations: ['remote'] }),
    );
    expect(filtered.breakdown.rows[1]?.kpis).toEqual(salesRemote.kpis.current);
  });

  it('breaks down by another dimension on request', () => {
    const byLevel = buildInsights(dataset, query({ breakdown: 'level' }));
    expect(byLevel.breakdown.rows.map((r) => r.id)).toEqual(['l1', 'l2', 'l3', 'l4', 'l5']);
    expect(byLevel.absenceHeatmap.rows.map((r) => r.id)).toEqual(['l1', 'l2', 'l3', 'l4', 'l5']);
  });

  it('distributes the closing headcount over tenure buckets', () => {
    expect(insights.tenure.buckets).not.toBeNull();
    const total = (insights.tenure.buckets ?? []).reduce((sum, b) => sum + b.count, 0);
    expect(total).toBe(current.closingHeadcount);
  });

  it('fills one heatmap cell per group and month with plausible rates', () => {
    for (const row of insights.absenceHeatmap.rows) {
      expect(row.cells).toHaveLength(12);
      for (const cell of row.cells) {
        expect(cell.value).not.toBeNull();
        expect(cell.value).toBeGreaterThan(0);
        expect(cell.value).toBeLessThan(0.1);
      }
    }
  });

  it('withholds everything personal for a tiny group, but keeps counts', () => {
    const tiny = buildInsights(
      dataset,
      query({
        from: '2026-11',
        to: '2026-11',
        departments: ['finance'],
        locations: ['austin'],
        levels: ['l5'],
      }),
    );
    const kpis = tiny.kpis.current;
    expect(kpis.closingHeadcount).toBeLessThan(5);
    expect(kpis.attritionRate).toEqual({ value: null, reason: 'withheld' });
    expect(kpis.absenceRate).toEqual({ value: null, reason: 'withheld' });
    expect(kpis.enps).toEqual({ value: null, reason: 'withheld' });
    expect(tiny.tenure).toEqual({ buckets: null, reason: 'withheld' });
    expect(tiny.absenceHeatmap.rows[0]?.cells[0]).toEqual({ value: null, reason: 'withheld' });
  });

  it('reports a period without a survey wave as having no eNPS data', () => {
    const december = buildInsights(dataset, query({ from: '2025-12', to: '2025-12' }));
    expect(december.kpis.current.enps).toEqual({ value: null, reason: 'no_data' });
  });
});
