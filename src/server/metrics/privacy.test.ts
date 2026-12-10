// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Kpis } from './kpis.ts';
import { guard, MIN_GROUP_SIZE, summarize } from './privacy.ts';

const base: Kpis = {
  months: 12,
  openingHeadcount: 40,
  closingHeadcount: 42,
  netChange: 2,
  hires: 8,
  exits: 6,
  voluntaryExits: 5,
  involuntaryExits: 1,
  averageHeadcount: 41,
  attritionRate: 6 / 41,
  voluntaryAttritionRate: 5 / 41,
  involuntaryAttritionRate: 1 / 41,
  medianTimeToFillDays: 33,
  filledRequisitions: 8,
  absenceRate: 0.03,
  scheduledDays: 10_000,
  absentDays: 300,
  enps: 12.5,
  surveyResponses: 120,
  promoters: 40,
  detractors: 25,
};

describe('guard', () => {
  it('passes values for groups of at least the minimum size', () => {
    expect(MIN_GROUP_SIZE).toBe(5);
    expect(guard(0.1, 5)).toEqual({ value: 0.1 });
    expect(guard(0, 100)).toEqual({ value: 0 });
  });

  it('withholds values for smaller groups, including fractional averages', () => {
    expect(guard(0.1, 4)).toEqual({ value: null, reason: 'withheld' });
    expect(guard(0.1, 4.99)).toEqual({ value: null, reason: 'withheld' });
  });

  it('separates "nothing to compute" from "withheld"', () => {
    expect(guard(null, 0)).toEqual({ value: null, reason: 'no_data' });
    expect(guard(null, 50)).toEqual({ value: null, reason: 'no_data' });
  });
});

describe('summarize', () => {
  it('publishes every value for a large group', () => {
    const summary = summarize(base);
    expect(summary.attritionRate).toEqual({ value: 6 / 41 });
    expect(summary.medianTimeToFillDays).toEqual({ value: 33 });
    expect(summary.enps).toEqual({ value: 12.5 });
    expect(summary.closingHeadcount).toBe(42);
  });

  it('withholds rates but keeps counts for a small population', () => {
    const summary = summarize({ ...base, averageHeadcount: 3, closingHeadcount: 3 });
    expect(summary.attritionRate).toEqual({ value: null, reason: 'withheld' });
    expect(summary.absenceRate).toEqual({ value: null, reason: 'withheld' });
    expect(summary.enps).toEqual({ value: null, reason: 'withheld' });
    expect(summary.closingHeadcount).toBe(3);
    expect(summary.exits).toBe(6);
  });

  it('withholds the median time to fill below five hires', () => {
    const summary = summarize({ ...base, filledRequisitions: 4 });
    expect(summary.medianTimeToFillDays).toEqual({ value: null, reason: 'withheld' });
    expect(summary.attritionRate).toEqual({ value: 6 / 41 });
  });

  it('withholds eNPS below five responses, and reports a missing survey as no data', () => {
    expect(summarize({ ...base, surveyResponses: 4 }).enps).toEqual({
      value: null,
      reason: 'withheld',
    });
    expect(summarize({ ...base, enps: null, surveyResponses: 0 }).enps).toEqual({
      value: null,
      reason: 'no_data',
    });
  });

  it('does not reveal whether a tiny group answered the survey', () => {
    expect(
      summarize({ ...base, averageHeadcount: 2, enps: null, surveyResponses: 0 }).enps,
    ).toEqual({ value: null, reason: 'withheld' });
  });
});
