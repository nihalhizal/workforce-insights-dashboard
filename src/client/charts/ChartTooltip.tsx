import type { TooltipContentProps } from 'recharts';

interface ChartTooltipProps extends Partial<TooltipContentProps<number, string>> {
  formatLabel: (label: string) => string;
  formatValue: (value: number) => string;
}

/** Tooltip readout: every series at the hovered position, value first, keyed by a line. */
export function ChartTooltip({
  active,
  payload,
  label,
  formatLabel,
  formatValue,
}: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-md">
      <p className="mb-1 text-slate-600">{formatLabel(String(label))}</p>
      <ul>
        {payload.map((entry) => (
          <li key={String(entry.dataKey)} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-0.5 w-3 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="font-semibold text-slate-900 tabular-nums">
              {typeof entry.value === 'number' ? formatValue(entry.value) : ''}
            </span>
            <span className="text-slate-600">{entry.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
