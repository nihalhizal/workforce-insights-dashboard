/**
 * Attrition by group as ranked horizontal bars. Built in HTML rather than SVG so each bar is
 * a real button: clicking, tapping or pressing Enter on a group narrows the dashboard to it.
 */
import type { BreakdownRow, Metric } from '@shared/api.ts';
import { ChartCard } from '../components/ChartCard.tsx';
import { DataTable } from '../components/DataTable.tsx';
import { formatInteger, formatPercent } from '../lib/format.ts';
import { SERIES } from './palette.ts';

interface AttritionByGroupProps {
  rows: BreakdownRow[];
  /** Plural noun for the groups, e.g. "departments". */
  groupNoun: string;
  /** Singular, capitalised, e.g. "Department". */
  groupLabel: string;
  companyRate: Metric;
  /** Narrows the dashboard to one group; `null` when there is nothing to narrow. */
  onSelect: ((row: BreakdownRow) => void) | null;
  minGroupSize: number;
}

const rate = (row: BreakdownRow) => row.kpis.attritionRate.value;

export function AttritionByGroup({
  rows,
  groupNoun,
  groupLabel,
  companyRate,
  onSelect,
  minGroupSize,
}: AttritionByGroupProps) {
  // Highest first; withheld groups last, in their usual order.
  const sorted = rows.toSorted((a, b) => (rate(b) ?? -1) - (rate(a) ?? -1));
  const max = Math.max(0.0001, companyRate.value ?? 0, ...sorted.map((r) => rate(r) ?? 0));
  const shown = sorted.filter((r) => rate(r) !== null);
  const highest = shown[0];
  const lowest = shown.at(-1);
  const summary =
    highest && lowest
      ? `Annualised attrition by ${groupLabel.toLowerCase()}: highest in ${highest.label} at ` +
        `${formatPercent(rate(highest) ?? 0)}, lowest in ${lowest.label} at ${formatPercent(rate(lowest) ?? 0)}.`
      : `Attrition by ${groupLabel.toLowerCase()} is withheld for every group.`;
  const average = companyRate.value;

  return (
    <ChartCard
      title={`Attrition rate by ${groupLabel.toLowerCase()}`}
      subtitle={
        onSelect
          ? `Annualised. Select a ${groupLabel.toLowerCase()} to focus on it.`
          : 'Annualised.'
      }
      summary={summary}
      legend={
        average !== null && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
            <span aria-hidden="true" className="h-3.5 w-0.5 bg-slate-800" />
            All selected {groupNoun}: {formatPercent(average)}
          </p>
        )
      }
      chart={
        <ul className="flex flex-col gap-1">
          {sorted.map((row) => {
            const value = rate(row);
            const body = (
              <>
                {/* One name for screen readers: the visible text, then what selecting does. */}
                <span className="sr-only">
                  {`${row.label}: ${value === null ? 'withheld' : formatPercent(value)}`}
                  {onSelect && `. Focus on ${row.label}`}
                </span>
                <span
                  aria-hidden="true"
                  className="w-28 shrink-0 truncate text-left text-sm text-slate-700 sm:w-36"
                >
                  {row.label}
                </span>
                {value === null ? (
                  <span
                    aria-hidden="true"
                    className="flex h-6 flex-1 items-center text-sm text-slate-500 italic"
                  >
                    Withheld (fewer than {minGroupSize})
                  </span>
                ) : (
                  <>
                    {/* The track holds the bar and the average marker; the value sits outside. */}
                    <span aria-hidden="true" className="relative flex h-6 flex-1 items-center">
                      <span
                        className="h-4 rounded-r"
                        style={{
                          width: `${(value / max) * 100}%`,
                          minWidth: value > 0 ? 2 : 0,
                          backgroundColor: SERIES.primary,
                        }}
                      />
                      {average !== null && (
                        <span
                          className="absolute inset-y-0 w-0.5 bg-slate-800"
                          style={{ left: `${(average / max) * 100}%` }}
                        />
                      )}
                    </span>
                    <span
                      aria-hidden="true"
                      className="w-12 shrink-0 text-right text-sm font-medium text-slate-900 tabular-nums"
                    >
                      {formatPercent(value)}
                    </span>
                  </>
                )}
              </>
            );
            return (
              <li key={row.id}>
                {onSelect ? (
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded px-1 py-0.5 hover:bg-slate-50"
                    onClick={() => {
                      onSelect(row);
                    }}
                  >
                    {body}
                  </button>
                ) : (
                  <div className="flex w-full items-center gap-2 px-1 py-0.5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      }
      table={
        <DataTable
          caption={`Attrition by ${groupLabel.toLowerCase()}`}
          rows={sorted}
          rowKey={(r) => r.id}
          columns={[
            { header: groupLabel, cell: (r) => r.label },
            { header: 'Attrition', cell: (r) => metricText(r.kpis.attritionRate), numeric: true },
            {
              header: 'Voluntary',
              cell: (r) => metricText(r.kpis.voluntaryAttritionRate),
              numeric: true,
            },
            {
              header: 'Involuntary',
              cell: (r) => metricText(r.kpis.involuntaryAttritionRate),
              numeric: true,
            },
            { header: 'Exits', cell: (r) => formatInteger(r.kpis.exits), numeric: true },
            {
              header: 'Avg. headcount',
              cell: (r) => formatInteger(r.kpis.averageHeadcount),
              numeric: true,
            },
          ]}
        />
      }
    />
  );
}

function metricText(metric: Metric): string {
  if (metric.value !== null) return formatPercent(metric.value);
  return metric.reason === 'withheld' ? 'Withheld' : '—';
}
