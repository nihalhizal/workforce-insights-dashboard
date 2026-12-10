/**
 * Every KPI for every group of the current breakdown, in one sortable table with a CSV
 * export. Withheld values sort last in both directions, so they never pose as extremes.
 */
import { useState } from 'react';
import type { InsightsResponse } from '@shared/api.ts';
import { ScrollRegion } from '../components/ScrollRegion.tsx';
import { downloadText } from '../lib/csv.ts';
import {
  BREAKDOWN_COLUMNS,
  breakdownCsv,
  cellText,
  DEFAULT_SORT,
  sortRows,
  type Sort,
  type SortKey,
} from './breakdown.ts';

interface BreakdownTableProps {
  data: InsightsResponse;
  groupLabel: string;
  groupNoun: string;
  companyName: string;
}

export function BreakdownTable({ data, groupLabel, groupNoun, companyName }: BreakdownTableProps) {
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const rows = sortRows(data.breakdown.rows, sort);
  const total = { label: `All selected ${groupNoun}`, kpis: data.kpis.current };

  const toggle = (key: SortKey) => {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'ascending' ? 'descending' : 'ascending' }
        : // Text reads A→Z first; numbers biggest first.
          { key, direction: key === 'label' ? 'ascending' : 'descending' },
    );
  };

  const exportCsv = () => {
    const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadText(
      `${slug(companyName)}-by-${slug(groupLabel)}-${data.period.from}-to-${data.period.to}.csv`,
      breakdownCsv(groupLabel, rows, total),
    );
  };

  const header = (key: SortKey, label: string, numeric: boolean) => {
    const active = sort.key === key;
    return (
      <th
        key={key}
        scope="col"
        aria-sort={active ? sort.direction : undefined}
        className={`px-2 py-2 font-medium whitespace-nowrap text-slate-600 ${
          numeric ? 'text-right' : 'sticky left-0 z-10 bg-white pl-0 text-left'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            toggle(key);
          }}
          className={`inline-flex min-h-8 items-center gap-1 rounded px-1 hover:bg-slate-100 ${
            numeric ? 'flex-row-reverse' : ''
          } ${active ? 'text-slate-900' : ''}`}
        >
          {label}
          <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 shrink-0">
            {active ? (
              <path
                d={sort.direction === 'ascending' ? 'M3 7.5 6 4.5 9 7.5' : 'M3 4.5 6 7.5 9 4.5'}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            ) : (
              <path
                d="M3 4.5 6 2 9 4.5M3 7.5 6 10 9 7.5"
                fill="none"
                stroke="#94a3b8"
                strokeWidth="1.25"
              />
            )}
          </svg>
        </button>
      </th>
    );
  };

  return (
    <section
      aria-labelledby="breakdown-heading"
      className="rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="breakdown-heading" className="font-semibold text-slate-900">
            All indicators by {groupLabel.toLowerCase()}
          </h3>
          <p className="text-sm text-slate-600">
            Select a column heading to sort. Withheld values stay at the bottom.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-xs hover:border-slate-400"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4">
            <path
              d="M10 3v10m0 0-4-4m4 4 4-4M4 16h12"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
            />
          </svg>
          Download CSV
        </button>
      </div>
      <ScrollRegion label={`All indicators by ${groupLabel.toLowerCase()}, table`}>
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">
            All indicators by {groupLabel.toLowerCase()}, sorted by{' '}
            {sort.key === 'label'
              ? groupLabel.toLowerCase()
              : (BREAKDOWN_COLUMNS.find((c) => c.id === sort.key)?.header ?? '').toLowerCase()}
            , {sort.direction}
          </caption>
          <thead>
            <tr className="border-b border-slate-200">
              {header('label', groupLabel, false)}
              {BREAKDOWN_COLUMNS.map((c) => header(c.id, c.header, true))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-slate-100">
                <th
                  scope="row"
                  className="sticky left-0 bg-white py-1.5 pr-2 text-left font-normal whitespace-nowrap"
                >
                  {row.label}
                </th>
                {BREAKDOWN_COLUMNS.map((c) => {
                  const metric = c.value(row.kpis);
                  return (
                    <td
                      key={c.id}
                      className={`px-2 py-1.5 text-right whitespace-nowrap tabular-nums ${
                        metric.value === null ? 'text-slate-500 italic' : ''
                      }`}
                    >
                      {cellText(metric, c.format)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th
                scope="row"
                className="sticky left-0 bg-white py-2 pr-2 text-left whitespace-nowrap"
              >
                {total.label}
              </th>
              {BREAKDOWN_COLUMNS.map((c) => (
                <td key={c.id} className="px-2 py-2 text-right whitespace-nowrap tabular-nums">
                  {cellText(c.value(total.kpis), c.format)}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </ScrollRegion>
    </section>
  );
}
