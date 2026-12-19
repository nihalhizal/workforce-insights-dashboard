import { lazy, Suspense } from 'react';
import type { InsightsResponse, MetaResponse } from '@shared/api.ts';
import { monthCount, type Period } from '@shared/months.ts';
import { EMPTY_QUERY, type InsightQuery } from '@shared/query.ts';
import { ApiError } from '../api/client.ts';
import { useInsights, useMeta } from '../api/hooks.ts';
import { FilterBar } from '../components/FilterBar.tsx';
import { KpiCard, KpiCardSkeleton } from '../components/KpiCard.tsx';
import { StatusPanel } from '../components/StatusPanel.tsx';
import type { Sort } from '../filters/sort.ts';
import { useDashboardQuery } from '../filters/useDashboardQuery.ts';
import { formatMonthEnd, formatPeriod } from '../lib/format.ts';
import { KPI_DEFINITIONS } from './kpis.ts';

// The chart library is the largest dependency; the KPIs should not wait for it.
const Charts = lazy(() => import('./Charts.tsx').then((m) => ({ default: m.Charts })));

function ChartsSkeleton() {
  return (
    <div role="status" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <span className="sr-only">Loading charts…</span>
      {[0, 1].map((i) => (
        <div
          key={i}
          className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

function comparisonLabel(period: Period): string {
  const months = monthCount(period.from, period.to);
  return months === 1 ? 'previous month' : `previous ${months} months`;
}

function hasActiveFilters(query: InsightQuery): boolean {
  return (
    query.departments.length +
      query.locations.length +
      query.levels.length +
      query.employmentTypes.length >
    0
  );
}

export function Dashboard() {
  const { query, sort, urlIssues, setQuery, setSort, resetUrl } = useDashboardQuery();
  const meta = useMeta();
  const insights = useInsights(query, meta.isSuccess);

  if (meta.isPending) {
    return (
      <DashboardFrame subtitle="Loading…">
        <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
        <KpiSkeletons />
      </DashboardFrame>
    );
  }
  if (meta.isError) {
    return (
      <DashboardFrame subtitle="">
        <StatusPanel
          tone="error"
          title="The dashboard could not load"
          action={{ label: 'Try again', onClick: () => void meta.refetch() }}
        >
          {meta.error.message}
        </StatusPanel>
      </DashboardFrame>
    );
  }

  const period =
    insights.data?.period ??
    (query.from !== null && query.to !== null
      ? { from: query.from, to: query.to }
      : meta.data.defaultPeriod);

  return (
    <DashboardFrame
      subtitle={`${meta.data.company} · ${formatPeriod(period)}`}
      busy={insights.isFetching}
    >
      {urlIssues.length > 0 && (
        <StatusPanel
          tone="info"
          title="Parts of this link could not be read"
          action={{ label: 'Clean up the link', onClick: resetUrl }}
        >
          <ul className="list-disc pl-5">
            {urlIssues.map((issue) => (
              <li key={`${issue.param}:${issue.message}`}>
                {issue.param ? <code className="font-mono">{issue.param}</code> : 'Period'}:{' '}
                {issue.message}
              </li>
            ))}
          </ul>
          <p className="mt-1">The dashboard shows the default view instead.</p>
        </StatusPanel>
      )}
      <FilterBar meta={meta.data} query={query} period={period} onChange={setQuery} />
      <Results
        meta={meta.data}
        query={query}
        data={insights.data}
        error={insights.isError ? insights.error : null}
        isPlaceholder={insights.isPlaceholderData}
        onRetry={() => void insights.refetch()}
        onReset={(next) => {
          setQuery(next);
        }}
        sort={sort}
        onSortChange={setSort}
      />
    </DashboardFrame>
  );
}

function DashboardFrame({
  subtitle,
  busy = false,
  children,
}: {
  subtitle: string;
  busy?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workforce overview</h1>
          <p className="text-sm text-slate-600">{subtitle}</p>
        </div>
        <p role="status" className="text-sm text-slate-600">
          {busy ? 'Updating…' : ''}
        </p>
      </div>
      {children}
    </div>
  );
}

function KpiSkeletons() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {KPI_DEFINITIONS.map((d) => (
        <KpiCardSkeleton key={d.id} />
      ))}
    </div>
  );
}

interface ResultsProps {
  meta: MetaResponse;
  query: InsightQuery;
  data: InsightsResponse | undefined;
  error: Error | null;
  isPlaceholder: boolean;
  onRetry: () => void;
  onReset: (query: InsightQuery) => void;
  sort: Sort;
  onSortChange: (next: Sort) => void;
}

function Results({
  meta,
  query,
  data,
  error,
  isPlaceholder,
  onRetry,
  onReset,
  sort,
  onSortChange,
}: ResultsProps) {
  if (error) {
    if (error instanceof ApiError && error.code === 'out_of_range') {
      return (
        <StatusPanel
          tone="error"
          title="No data for this period"
          action={{
            label: 'Show the last 12 months',
            onClick: () => {
              onReset({ ...query, from: null, to: null });
            },
          }}
        >
          Data is available from {formatPeriod(meta.dataRange)}.
        </StatusPanel>
      );
    }
    return (
      <StatusPanel
        tone="error"
        title="The figures could not load"
        action={{ label: 'Try again', onClick: onRetry }}
      >
        {error.message}
      </StatusPanel>
    );
  }
  if (!data) return <KpiSkeletons />;

  const current = data.kpis.current;
  const isEmpty =
    current.closingHeadcount === 0 && current.averageHeadcount === 0 && current.exits === 0;
  if (isEmpty) {
    return (
      <StatusPanel
        tone="info"
        title="No one matches these filters"
        {...(hasActiveFilters(query)
          ? {
              action: {
                label: 'Remove all filters',
                onClick: () => {
                  onReset({
                    ...EMPTY_QUERY,
                    from: query.from,
                    to: query.to,
                    breakdown: query.breakdown,
                  });
                },
              },
            }
          : {})}
      >
        Nobody in {formatPeriod(data.period)} has this combination of attributes.
      </StatusPanel>
    );
  }

  return (
    <div
      aria-busy={isPlaceholder}
      className={`flex flex-col gap-6 transition-opacity ${isPlaceholder ? 'opacity-60' : ''}`}
    >
      <section aria-labelledby="kpi-heading">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 id="kpi-heading" className="text-lg font-semibold">
            Key indicators
          </h2>
          <p className="text-sm text-slate-600">
            Headcount on {formatMonthEnd(data.period.to)}
            {data.previousPeriod && <> · compared with {formatPeriod(data.previousPeriod)}</>}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {KPI_DEFINITIONS.map((definition) => (
            <KpiCard
              key={definition.id}
              definition={definition}
              current={current}
              previous={data.kpis.previous}
              comparisonLabel={comparisonLabel(data.period)}
              minGroupSize={meta.minGroupSize}
            />
          ))}
        </div>
      </section>
      <Suspense fallback={<ChartsSkeleton />}>
        <Charts
          meta={meta}
          query={query}
          data={data}
          onChange={onReset}
          sort={sort}
          onSortChange={onSortChange}
        />
      </Suspense>
    </div>
  );
}
