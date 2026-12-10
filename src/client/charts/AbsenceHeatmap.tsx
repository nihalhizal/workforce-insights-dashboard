/**
 * Absence rate by group and month. The heatmap is itself an HTML table, so it needs no
 * separate text alternative: every cell carries its value as text, and colour only adds a
 * quick read of magnitude on top.
 */
import type { InsightsResponse } from '@shared/api.ts';
import { formatMonth } from '@shared/months.ts';
import { ChartCard } from '../components/ChartCard.tsx';
import { ScrollRegion } from '../components/ScrollRegion.tsx';
import { formatMonthShort, formatPercent } from '../lib/format.ts';
import { SEQUENTIAL, SEQUENTIAL_DARK_FROM, sequentialStep } from './palette.ts';

interface AbsenceHeatmapProps {
  heatmap: InsightsResponse['absenceHeatmap'];
  groupLabel: string;
  minGroupSize: number;
}

const WITHHELD_PATTERN = 'repeating-linear-gradient(135deg, #f1f5f9 0 4px, #e2e8f0 4px 6px)';

export function AbsenceHeatmap({ heatmap, groupLabel, minGroupSize }: AbsenceHeatmapProps) {
  const values = heatmap.rows.flatMap((row) => row.cells.flatMap((c) => c.value ?? []));
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  const hasWithheld = heatmap.rows.some((row) =>
    row.cells.some((c) => c.value === null && c.reason === 'withheld'),
  );

  let peak = { label: '', month: '', value: -1 };
  for (const row of heatmap.rows) {
    row.cells.forEach((cell, i) => {
      if (cell.value !== null && cell.value > peak.value) {
        peak = { label: row.label, month: heatmap.months[i] ?? '', value: cell.value };
      }
    });
  }

  const table = (
    <ScrollRegion label={`Absence rate by ${groupLabel.toLowerCase()} and month, table`}>
      <table className="border-separate border-spacing-0.5 text-xs">
        <caption className="sr-only">Absence rate by {groupLabel.toLowerCase()} and month</caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky left-0 bg-white pr-2 text-left font-medium text-slate-600"
            >
              {groupLabel}
            </th>
            {heatmap.months.map((month) => (
              <th
                key={month}
                scope="col"
                className="px-1 pb-1 font-medium whitespace-nowrap text-slate-600"
              >
                <abbr title={formatMonth(month)} className="no-underline">
                  {formatMonthShort(month)}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {heatmap.rows.map((row) => (
            <tr key={row.id}>
              <th
                scope="row"
                className="sticky left-0 max-w-36 truncate bg-white pr-2 text-left text-sm font-normal text-slate-700"
              >
                {row.label}
              </th>
              {row.cells.map((cell, i) => {
                const month = heatmap.months[i] ?? '';
                if (cell.value === null) {
                  return (
                    <td
                      key={month}
                      className="h-8 min-w-12 rounded-sm text-center text-slate-500"
                      style={
                        cell.reason === 'withheld' ? { backgroundImage: WITHHELD_PATTERN } : {}
                      }
                    >
                      <span aria-hidden="true">–</span>
                      <span className="sr-only">
                        {cell.reason === 'withheld' ? 'withheld' : 'no data'}
                      </span>
                    </td>
                  );
                }
                const step = sequentialStep(cell.value, min, max);
                return (
                  <td
                    key={month}
                    className={`h-8 min-w-12 rounded-sm px-1 text-center tabular-nums ${
                      step >= SEQUENTIAL_DARK_FROM ? 'text-white' : 'text-slate-900'
                    }`}
                    style={{ backgroundColor: SEQUENTIAL[step] }}
                  >
                    {formatPercent(cell.value)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );

  return (
    <ChartCard
      className="lg:col-span-2"
      title={`Absence rate by ${groupLabel.toLowerCase()} and month`}
      subtitle="Share of scheduled working days lost to unplanned absence. Darker means higher."
      summary={
        peak.value >= 0
          ? `Monthly absence rates range from ${formatPercent(min)} to ${formatPercent(max)}; ` +
            `the highest is ${peak.label} in ${formatMonth(peak.month)}.`
          : 'Absence rates are withheld for every group.'
      }
      legend={
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
          <span className="flex items-center gap-1.5">
            {formatPercent(min)}
            <span aria-hidden="true" className="flex">
              {SEQUENTIAL.map((color) => (
                <span key={color} className="h-3 w-4" style={{ backgroundColor: color }} />
              ))}
            </span>
            {formatPercent(max)}
          </span>
          {hasWithheld && (
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-3 rounded-sm"
                style={{ backgroundImage: WITHHELD_PATTERN }}
              />
              Withheld (fewer than {minGroupSize} people)
            </span>
          )}
        </div>
      }
      chart={table}
      table={null}
    />
  );
}
