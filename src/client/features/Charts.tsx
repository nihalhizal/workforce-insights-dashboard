import { useId } from 'react';
import type { InsightsResponse, MetaResponse } from '@shared/api.ts';
import { BREAKDOWN_DIMENSIONS, type BreakdownDimension, type InsightQuery } from '@shared/query.ts';
import { AbsenceHeatmap } from '../charts/AbsenceHeatmap.tsx';
import { AttritionByGroup } from '../charts/AttritionByGroup.tsx';
import { TenureChart } from '../charts/TenureChart.tsx';
import { HeadcountTrendChart, HiresExitsChart } from '../charts/TrendCharts.tsx';
import type { Sort } from '../filters/sort.ts';
import { BreakdownTable } from './BreakdownTable.tsx';
import { DIMENSION_LABELS, drillDown } from './drillDown.ts';

interface ChartsProps {
  meta: MetaResponse;
  query: InsightQuery;
  data: InsightsResponse;
  onChange: (next: InsightQuery) => void;
  sort: Sort;
  onSortChange: (next: Sort) => void;
}

export function Charts({ meta, query, data, onChange, sort, onSortChange }: ChartsProps) {
  const groupById = useId();
  const dimension = data.breakdown.dimension;
  const { label, plural } = DIMENSION_LABELS[dimension];
  const rows = data.breakdown.rows;

  return (
    <>
      <section aria-labelledby="trends-heading">
        <h2 id="trends-heading" className="mb-2 text-lg font-semibold">
          Trends
        </h2>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <HeadcountTrendChart trend={data.trend} />
          <HiresExitsChart trend={data.trend} />
        </div>
      </section>

      <section aria-labelledby="groups-heading">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <h2 id="groups-heading" className="text-lg font-semibold">
            Comparison by {label.toLowerCase()}
          </h2>
          <div className="flex items-center gap-2">
            <label htmlFor={groupById} className="text-sm text-slate-600">
              Group by
            </label>
            <select
              id={groupById}
              value={query.breakdown}
              onChange={(event) => {
                onChange({ ...query, breakdown: event.target.value as BreakdownDimension });
              }}
              className="min-h-10 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm shadow-xs hover:border-slate-400"
            >
              {BREAKDOWN_DIMENSIONS.map((d) => (
                <option key={d} value={d}>
                  {DIMENSION_LABELS[d].label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <AttritionByGroup
            rows={rows}
            groupNoun={plural}
            groupLabel={label}
            companyRate={data.kpis.current.attritionRate}
            onSelect={
              rows.length > 1
                ? (row) => {
                    onChange(drillDown(query, dimension, row.id));
                  }
                : null
            }
            minGroupSize={meta.minGroupSize}
          />
          <TenureChart
            tenure={data.tenure}
            asOf={data.period.to}
            minGroupSize={meta.minGroupSize}
          />
          <AbsenceHeatmap
            heatmap={data.absenceHeatmap}
            groupLabel={label}
            minGroupSize={meta.minGroupSize}
          />
          <div className="lg:col-span-2">
            <BreakdownTable
              data={data}
              groupLabel={label}
              groupNoun={plural}
              companyName={meta.company}
              sort={sort}
              onSortChange={onSortChange}
            />
          </div>
        </div>
      </section>
    </>
  );
}
