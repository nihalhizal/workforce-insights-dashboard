/**
 * The small-group rule from `docs/metrics.md`: rates, medians and scores describing fewer than
 * `MIN_GROUP_SIZE` people are withheld, so no number can be traced back to an individual.
 */
import type { KpiSummary, Metric } from '../../shared/api.ts';
import type { Kpis } from './kpis.ts';

export const MIN_GROUP_SIZE = 5;

const WITHHELD: Metric = { value: null, reason: 'withheld' };
const NO_DATA: Metric = { value: null, reason: 'no_data' };

/**
 * @param value  the computed value, `null` when undefined
 * @param basis  how many people (or events) the value describes
 */
export function guard(value: number | null, basis: number): Metric {
  if (basis < MIN_GROUP_SIZE) return basis === 0 && value === null ? NO_DATA : WITHHELD;
  return value === null ? NO_DATA : { value };
}

/** KPIs as the API publishes them, with the small-group rule applied. */
export function summarize(kpis: Kpis): KpiSummary {
  const people = kpis.averageHeadcount;
  return {
    openingHeadcount: kpis.openingHeadcount,
    closingHeadcount: kpis.closingHeadcount,
    netChange: kpis.netChange,
    hires: kpis.hires,
    exits: kpis.exits,
    averageHeadcount: kpis.averageHeadcount,
    attritionRate: guard(kpis.attritionRate, people),
    voluntaryAttritionRate: guard(kpis.voluntaryAttritionRate, people),
    involuntaryAttritionRate: guard(kpis.involuntaryAttritionRate, people),
    // Each requisition is a different person, so the hire count is the group size.
    medianTimeToFillDays: guard(kpis.medianTimeToFillDays, kpis.filledRequisitions),
    filledRequisitions: kpis.filledRequisitions,
    absenceRate: guard(kpis.absenceRate, people),
    // Responses are pooled across survey waves, so one person can answer several times: the
    // population must be large enough as well as the number of answers.
    enps:
      kpis.surveyResponses === 0
        ? people < MIN_GROUP_SIZE
          ? WITHHELD
          : NO_DATA
        : guard(kpis.enps, Math.min(people, kpis.surveyResponses)),
    surveyResponses: kpis.surveyResponses,
  };
}
