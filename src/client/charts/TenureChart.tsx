import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from 'recharts';
import type { InsightsResponse } from '@shared/api.ts';
import { ChartCard } from '../components/ChartCard.tsx';
import { DataTable } from '../components/DataTable.tsx';
import { formatInteger, formatMonthEnd, formatPercent } from '../lib/format.ts';
import { ChartTooltip } from './ChartTooltip.tsx';
import { CHROME, niceTicks, SERIES } from './palette.ts';

/** Axis ticks fit a phone: "1–2 years" → "1–2", "Under 1 year" → "<1". */
function shortLabel(label: string): string {
  return label.replace(/^Under (\d+) years?$/, '<$1').replace(/ years?$/, '');
}

interface TenureChartProps {
  tenure: InsightsResponse['tenure'];
  /** Last month of the period: tenure is measured on its last day. */
  asOf: string;
  minGroupSize: number;
}

export function TenureChart({ tenure, asOf, minGroupSize }: TenureChartProps) {
  const title = 'Tenure';
  const subtitle = `People employed on ${formatMonthEnd(asOf)}, by years since hire`;

  if (tenure.buckets === null) {
    return (
      <ChartCard
        title={title}
        subtitle={subtitle}
        summary="Withheld for privacy."
        chart={null}
        table={null}
        notice={
          <p className="mt-3 text-sm text-slate-600">
            Withheld: fewer than {minGroupSize} people in this group.
          </p>
        }
      />
    );
  }

  const buckets = tenure.buckets;
  const total = buckets.reduce((sum, b) => sum + b.count, 0);
  const share = (count: number) => (total === 0 ? 0 : count / total);
  const yTicks = niceTicks(Math.max(...buckets.map((b) => b.count)));
  const largest = buckets.toSorted((a, b) => b.count - a.count)[0];

  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      summary={
        largest
          ? `${formatInteger(total)} people. The largest group, ${largest.label.toLowerCase()}, ` +
            `holds ${formatInteger(largest.count)} (${formatPercent(share(largest.count))}).`
          : 'No one employed.'
      }
      chart={
        <BarChart
          responsive
          style={{ width: '100%', height: 240 }}
          data={buckets}
          margin={{ top: 20, right: 8, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke={CHROME.grid} />
          <XAxis
            dataKey="label"
            tickFormatter={shortLabel}
            tickLine={false}
            axisLine={{ stroke: CHROME.axis }}
            tick={{ fill: CHROME.tick, fontSize: 12 }}
            interval={0}
          />
          <YAxis
            width={48}
            axisLine={false}
            tickLine={false}
            ticks={yTicks}
            domain={[0, yTicks.at(-1) ?? 'auto']}
            tickFormatter={formatInteger}
            tick={{ fill: CHROME.tick, fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: '#f1f5f9' }}
            content={
              <ChartTooltip
                formatLabel={(label) => label}
                formatValue={(v) => `${formatInteger(v)} (${formatPercent(share(v))})`}
              />
            }
          />
          <Bar
            dataKey="count"
            name="People"
            fill={SERIES.primary}
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="count"
              position="top"
              fill="#191919"
              fontSize={12}
              formatter={(value: unknown) =>
                typeof value === 'number' ? formatInteger(value) : ''
              }
            />
          </Bar>
        </BarChart>
      }
      table={
        <DataTable
          caption="Tenure distribution"
          rows={buckets}
          rowKey={(b) => b.id}
          columns={[
            { header: 'Tenure', cell: (b) => b.label },
            { header: 'People', cell: (b) => formatInteger(b.count), numeric: true },
            { header: 'Share', cell: (b) => formatPercent(share(b.count)), numeric: true },
          ]}
        />
      }
    />
  );
}
