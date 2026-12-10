/**
 * The six headline KPIs: how to read each one from the API, how to format it, and which
 * direction counts as an improvement.
 */
import type { KpiSummary, Metric } from '@shared/api.ts';
import { formatDays, formatInteger, formatPercent, formatSigned } from '../lib/format.ts';

/** A value is either always present (a count) or a metric that may be withheld. */
export type KpiValue = { kind: 'count'; value: number } | { kind: 'metric'; metric: Metric };

export interface KpiDefinition {
  id: string;
  label: string;
  read: (kpis: KpiSummary) => KpiValue;
  format: (value: number) => string;
  /**
   * How the change from the previous period is written (`+1.2 pts`, `−3 days`); `null` to
   * show the previous value itself instead.
   */
  formatDelta: ((delta: number, previous: number) => string) | null;
  /** Which direction is an improvement; `null` when neither is. */
  better: 'higher' | 'lower' | null;
  /** One line of context under the value. */
  detail: (kpis: KpiSummary) => string;
  /** Plain-language definition for the (i) popover. */
  definition: string[];
  /** Shown instead of the value when there is nothing to compute it from. */
  noDataReason: string;
}

const count = (value: number): KpiValue => ({ kind: 'count', value });
const metric = (value: Metric): KpiValue => ({ kind: 'metric', metric: value });
const points = (delta: number) => `${formatSigned(delta * 100, 1)} pts`;

export const KPI_DEFINITIONS: KpiDefinition[] = [
  {
    id: 'headcount',
    label: 'Headcount',
    read: (k) => count(k.closingHeadcount),
    format: formatInteger,
    // The absolute difference would repeat the net change; growth in percent adds to it.
    formatDelta: (d, previous) =>
      previous === 0 ? formatSigned(d) : `${formatSigned((d / previous) * 100, 1)}%`,
    better: null,
    detail: (k) => `Average ${formatInteger(k.averageHeadcount)} over the period`,
    definition: [
      'People employed on the last day of the period.',
      'The average is taken over the month-end headcounts.',
    ],
    noDataReason: 'No one in this group',
  },
  {
    id: 'net-change',
    label: 'Net change',
    read: (k) => count(k.netChange),
    format: (v) => formatSigned(v),
    formatDelta: null,
    better: null,
    detail: (k) => `${formatInteger(k.hires)} hires · ${formatInteger(k.exits)} exits`,
    definition: [
      'Closing minus opening headcount. It always equals hires minus exits.',
      'Opening headcount counts people employed the day before the period starts.',
    ],
    noDataReason: 'No one in this group',
  },
  {
    id: 'attrition',
    label: 'Attrition rate',
    read: (k) => metric(k.attritionRate),
    format: formatPercent,
    formatDelta: points,
    better: 'lower',
    detail: (k) => {
      const v = k.voluntaryAttritionRate;
      const i = k.involuntaryAttritionRate;
      return v.value === null || i.value === null
        ? 'Annualised'
        : `Voluntary ${formatPercent(v.value)} · Involuntary ${formatPercent(i.value)}`;
    },
    definition: [
      'Exits divided by average headcount, annualised so periods of any length compare.',
      'Voluntary exits are resignations; involuntary ones are dismissals and ended fixed-term contracts.',
    ],
    noDataReason: 'No one in this group',
  },
  {
    id: 'time-to-fill',
    label: 'Time to fill',
    read: (k) => metric(k.medianTimeToFillDays),
    format: formatDays,
    formatDelta: (d) =>
      `${formatSigned(d, Number.isInteger(d) ? 0 : 1)} ${Math.abs(d) === 1 ? 'day' : 'days'}`,
    better: 'lower',
    detail: (k) => `Median of ${formatInteger(k.filledRequisitions)} positions filled`,
    definition: [
      'Days from opening a requisition to the hire date, for hires in the period.',
      'The median keeps a few hard-to-fill roles from distorting the figure.',
    ],
    noDataReason: 'No hires in this period',
  },
  {
    id: 'absence',
    label: 'Absence rate',
    read: (k) => metric(k.absenceRate),
    format: formatPercent,
    formatDelta: points,
    better: 'lower',
    detail: () => 'Unplanned absence, share of working days',
    definition: [
      'Absent working days divided by scheduled working days (Monday to Friday while employed).',
      'Part-time staff are scheduled for 60% of weekdays. Planned holiday is not absence.',
    ],
    noDataReason: 'No working days in this period',
  },
  {
    id: 'enps',
    label: 'eNPS',
    read: (k) => metric(k.enps),
    format: (v) => formatSigned(v),
    formatDelta: (d) => `${formatSigned(d)} pts`,
    better: 'higher',
    detail: (k) => `${formatInteger(k.surveyResponses)} survey responses`,
    definition: [
      'Share of promoters (9–10) minus share of detractors (0–6) on "How likely are you to recommend Kestrel Works as a place to work?".',
      'Ranges from −100 to +100. The survey runs in February, May, August and November.',
    ],
    noDataReason: 'No survey in this period',
  },
];

/** The numeric value, or `null` when it is withheld or missing. */
export function numericValue(value: KpiValue): number | null {
  return value.kind === 'count' ? value.value : value.metric.value;
}
