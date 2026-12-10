/**
 * Monthly trend charts. Headcount and monthly movements differ by two orders of magnitude,
 * so they get two charts rather than one with two y-axes.
 */
import { Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendPoint } from '@shared/api.ts';
import { formatMonth } from '@shared/months.ts';
import { ChartCard, LegendItem } from '../components/ChartCard.tsx';
import { DataTable } from '../components/DataTable.tsx';
import { formatInteger, formatMonthShort, formatSigned } from '../lib/format.ts';
import { ChartTooltip } from './ChartTooltip.tsx';
import { CHROME, niceTicks, SERIES } from './palette.ts';

const CHART_HEIGHT = 240;

const axisProps = {
  tickLine: false,
  tick: { fill: CHROME.tick, fontSize: 12 },
} as const;

/** Clean, compact tick labels: 4,800 → 4.8K. */
function compactTick(value: number): string {
  return value >= 10_000 || (value >= 1000 && value % 1000 !== 0)
    ? `${(value / 1000).toFixed(1).replace(/\.0$/, '')}K`
    : formatInteger(value);
}

export function HeadcountTrendChart({ trend }: { trend: TrendPoint[] }) {
  const first = trend[0];
  const last = trend.at(-1);
  const summary =
    first && last
      ? `Month-end headcount from ${formatMonth(first.month)} to ${formatMonth(last.month)}: ` +
        `${formatInteger(first.headcount)} at the start, ${formatInteger(last.headcount)} at the end, ` +
        `between ${formatInteger(Math.min(...trend.map((p) => p.headcount)))} and ` +
        `${formatInteger(Math.max(...trend.map((p) => p.headcount)))}.`
      : 'No months in this period.';

  return (
    <ChartCard
      title="Headcount by month"
      subtitle="People employed on the last day of each month"
      summary={summary}
      chart={
        <LineChart
          responsive
          style={{ width: '100%', height: CHART_HEIGHT }}
          data={trend}
          margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke={CHROME.grid} />
          <XAxis
            dataKey="month"
            tickFormatter={formatMonthShort}
            axisLine={{ stroke: CHROME.axis }}
            minTickGap={24}
            {...axisProps}
          />
          <YAxis
            width={48}
            axisLine={false}
            domain={['auto', 'auto']}
            tickFormatter={compactTick}
            {...axisProps}
          />
          <Tooltip
            cursor={{ stroke: CHROME.axis }}
            content={<ChartTooltip formatLabel={formatMonth} formatValue={formatInteger} />}
          />
          <Line
            dataKey="headcount"
            name="Headcount"
            stroke={SERIES.primary}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, stroke: CHROME.surface, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      }
      table={
        <DataTable
          caption="Headcount by month"
          rows={trend}
          rowKey={(p) => p.month}
          columns={[
            { header: 'Month', cell: (p) => formatMonth(p.month) },
            { header: 'Headcount', cell: (p) => formatInteger(p.headcount), numeric: true },
          ]}
        />
      }
    />
  );
}

export function HiresExitsChart({ trend }: { trend: TrendPoint[] }) {
  const hires = trend.reduce((sum, p) => sum + p.hires, 0);
  const exits = trend.reduce((sum, p) => sum + p.exits, 0);
  const movementTicks = niceTicks(Math.max(0, ...trend.map((p) => Math.max(p.hires, p.exits))));
  return (
    <ChartCard
      title="Hires and exits by month"
      subtitle="People joining and leaving in each month"
      summary={`${formatInteger(hires)} hires and ${formatInteger(exits)} exits over ${trend.length} months.`}
      legend={
        <ul className="mt-2 flex gap-4">
          <LegendItem color={SERIES.primary} label="Hires" shape="bar" />
          <LegendItem color={SERIES.secondary} label="Exits" shape="bar" />
        </ul>
      }
      chart={
        <BarChart
          responsive
          style={{ width: '100%', height: CHART_HEIGHT - 28 }}
          data={trend}
          margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
          barGap={2}
          barCategoryGap="20%"
        >
          <CartesianGrid vertical={false} stroke={CHROME.grid} />
          <XAxis
            dataKey="month"
            tickFormatter={formatMonthShort}
            axisLine={{ stroke: CHROME.axis }}
            minTickGap={24}
            {...axisProps}
          />
          <YAxis
            width={48}
            axisLine={false}
            ticks={movementTicks}
            domain={[0, movementTicks.at(-1) ?? 'auto']}
            tickFormatter={compactTick}
            {...axisProps}
          />
          <Tooltip
            cursor={{ fill: '#f1f5f9' }}
            content={<ChartTooltip formatLabel={formatMonth} formatValue={formatInteger} />}
          />
          <Bar
            dataKey="hires"
            name="Hires"
            fill={SERIES.primary}
            maxBarSize={16}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="exits"
            name="Exits"
            fill={SERIES.secondary}
            maxBarSize={16}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      }
      table={
        <DataTable
          caption="Hires and exits by month"
          rows={trend}
          rowKey={(p) => p.month}
          columns={[
            { header: 'Month', cell: (p) => formatMonth(p.month) },
            { header: 'Hires', cell: (p) => formatInteger(p.hires), numeric: true },
            { header: 'Exits', cell: (p) => formatInteger(p.exits), numeric: true },
            {
              header: 'Net',
              cell: (p) => formatSigned(p.hires - p.exits),
              numeric: true,
            },
          ]}
        />
      }
    />
  );
}
