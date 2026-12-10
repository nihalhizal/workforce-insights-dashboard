import { useId, useState, type ReactNode } from 'react';

interface ChartCardProps {
  title: string;
  /** What is plotted and how, in one line under the title. */
  subtitle: string;
  /** A sentence describing the data, read by screen readers with the chart. */
  summary: string;
  chart: ReactNode;
  /** The same data as a table; `null` when the chart is already a table. */
  table: ReactNode;
  /** Shown instead of chart and table, e.g. when the data is withheld. */
  notice?: ReactNode;
  /** Extra content under the subtitle, e.g. a legend. */
  legend?: ReactNode;
  className?: string;
}

/** A chart with a title, a screen-reader summary and a switch to a table of the same data. */
export function ChartCard({
  title,
  subtitle,
  summary,
  chart,
  table,
  notice,
  legend,
  className = '',
}: ChartCardProps) {
  const id = useId();
  const [view, setView] = useState<'chart' | 'table'>('chart');

  return (
    <section
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-summary`}
      className={`flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white p-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id={`${id}-title`} className="font-semibold text-slate-900">
            {title}
          </h3>
          <p className="text-sm text-slate-600">{subtitle}</p>
        </div>
        {notice === undefined && table !== null && (
          <div
            role="group"
            aria-label={`${title}: view as`}
            className="flex rounded-md border border-slate-300 p-0.5 text-sm"
          >
            {(['chart', 'table'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => {
                  setView(option);
                }}
                className={`rounded px-2.5 py-1 capitalize ${
                  view === option ? 'bg-brand-700 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>
      <p id={`${id}-summary`} className="sr-only">
        {summary}
      </p>
      {notice ?? (
        <>
          {view === 'chart' && legend}
          <div className="mt-3 min-w-0 flex-1">
            {view === 'chart' || table === null ? chart : table}
          </div>
        </>
      )}
    </section>
  );
}

/** A legend entry: a swatch shaped like the mark, then the series name in text ink. */
export function LegendItem({
  color,
  label,
  shape,
}: {
  color: string;
  label: string;
  shape: 'line' | 'bar';
}) {
  return (
    <li className="flex items-center gap-1.5 text-sm text-slate-600">
      <span
        aria-hidden="true"
        className={shape === 'line' ? 'h-0.5 w-4 rounded-full' : 'size-3 rounded-sm'}
        style={{ backgroundColor: color }}
      />
      {label}
    </li>
  );
}
