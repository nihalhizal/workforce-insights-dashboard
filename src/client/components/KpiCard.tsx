import type { KpiSummary } from '@shared/api.ts';
import { numericValue, type KpiDefinition } from '../features/kpis.ts';
import { InfoPopover } from './InfoPopover.tsx';

interface KpiCardProps {
  definition: KpiDefinition;
  current: KpiSummary;
  /** `null` when there is no comparison period. */
  previous: KpiSummary | null;
  /** E.g. "previous 12 months". */
  comparisonLabel: string;
  minGroupSize: number;
}

type Trend = 'better' | 'worse' | 'neutral';

function trendOf(delta: number, better: KpiDefinition['better']): Trend {
  if (delta === 0 || better === null) return 'neutral';
  return delta > 0 === (better === 'higher') ? 'better' : 'worse';
}

const TREND_STYLE: Record<Trend, string> = {
  better: 'text-emerald-700',
  worse: 'text-red-700',
  neutral: 'text-slate-600',
};

function Arrow({ up }: { up: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 shrink-0">
      <path d={up ? 'M6 2 11 9H1z' : 'M6 10 1 3h10z'} fill="currentColor" />
    </svg>
  );
}

export function KpiCard({
  definition,
  current,
  previous,
  comparisonLabel,
  minGroupSize,
}: KpiCardProps) {
  const value = definition.read(current);
  const now = numericValue(value);
  const before = previous ? numericValue(definition.read(previous)) : null;
  const headingId = `kpi-${definition.id}`;

  let comparison;
  if (now === null) {
    comparison = null;
  } else if (previous === null) {
    comparison = <span className="text-slate-600">No earlier period to compare</span>;
  } else if (before === null) {
    comparison = <span className="text-slate-600">Not available for the {comparisonLabel}</span>;
  } else if (definition.formatDelta === null) {
    // Some values are clearer side by side than as a difference.
    comparison = (
      <span className="text-slate-600">
        {comparisonLabel.charAt(0).toUpperCase() + comparisonLabel.slice(1)}:{' '}
        {definition.format(before)}
      </span>
    );
  } else {
    const delta = now - before;
    const shown = definition.formatDelta(delta, before);
    // A difference that rounds to zero is "no change", whatever its sign.
    const isZero = /^0(\.0)?(%| |$)/.test(shown);
    const trend = isZero ? 'neutral' : trendOf(delta, definition.better);
    comparison = (
      <span className={`inline-flex items-center gap-1 ${TREND_STYLE[trend]}`}>
        {!isZero && <Arrow up={delta > 0} />}
        <span>
          {isZero ? 'No change' : shown} vs {comparisonLabel}
          <span className="sr-only">
            {` (was ${definition.format(before)}${trend === 'better' ? ', an improvement' : trend === 'worse' ? ', a deterioration' : ''})`}
          </span>
        </span>
      </span>
    );
  }

  let main;
  if (now !== null) {
    main = (
      <p className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
        {definition.format(now)}
      </p>
    );
  } else if (
    value.kind === 'metric' &&
    value.metric.value === null &&
    value.metric.reason === 'withheld'
  ) {
    main = (
      <>
        <p className="text-xl font-semibold text-slate-700">Withheld</p>
        <p className="text-sm text-slate-600">Fewer than {minGroupSize} people in this group</p>
      </>
    );
  } else {
    main = (
      <>
        <p className="text-xl font-semibold text-slate-700">No data</p>
        <p className="text-sm text-slate-600">{definition.noDataReason}</p>
      </>
    );
  }

  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 id={headingId} className="pt-1.5 text-sm font-medium text-slate-600">
          {definition.label}
        </h3>
        <InfoPopover title={definition.label}>
          {definition.definition.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </InfoPopover>
      </div>
      {main}
      {now !== null && <p className="text-sm text-slate-600">{definition.detail(current)}</p>}
      {comparison && <p className="mt-auto pt-2 text-sm">{comparison}</p>}
    </article>
  );
}

export function KpiCardSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4"
      aria-hidden="true"
    >
      <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
      <div className="h-8 w-32 animate-pulse rounded bg-slate-200" />
      <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
    </div>
  );
}
