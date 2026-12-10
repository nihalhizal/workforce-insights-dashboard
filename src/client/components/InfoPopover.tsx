import * as Popover from '@radix-ui/react-popover';
import type { ReactNode } from 'react';

export const METRICS_DOC_URL =
  'https://github.com/nihalhizal/workforce-insights-dashboard/blob/main/docs/metrics.md';

/** An (i) button that explains a metric. */
export function InfoPopover({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`How ${title} is calculated`}
        className="grid size-8 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4.5">
          <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 9v4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="10" cy="6.5" r="1" fill="currentColor" />
        </svg>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className="z-40 w-72 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-lg"
        >
          <p className="mb-1 font-semibold text-slate-900">{title}</p>
          <div className="space-y-2">{children}</div>
          <a
            href={METRICS_DOC_URL}
            target="_blank"
            rel="noreferrer"
            className="text-brand-700 mt-3 inline-block font-medium underline underline-offset-2"
          >
            Metric dictionary<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
