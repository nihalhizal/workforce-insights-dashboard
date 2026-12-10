import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';

interface FilterSheetProps {
  /** Number of active attribute filters, shown on the button. */
  activeCount: number;
  onClear: () => void;
  /** The filter controls. They apply as they change, as on wide screens. */
  children: ReactNode;
}

/** On phones, the filter controls open in a sheet from the bottom of the screen. */
export function FilterSheet({ activeCount, onClear, children }: FilterSheetProps) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 shadow-xs">
        <span className="sr-only">
          {activeCount ? `Period and filters, ${activeCount} active` : 'Period and filters'}
        </span>
        <span aria-hidden="true" className="flex items-center gap-2">
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 text-slate-600">
            <path d="M3 5h14M6 10h8M8.5 15h3" stroke="currentColor" strokeWidth="1.75" />
          </svg>
          Period and filters
        </span>
        {activeCount > 0 && (
          <span
            aria-hidden="true"
            className="bg-brand-700 min-w-6 rounded-full px-2 py-0.5 text-center text-xs text-white"
          >
            {activeCount}
          </span>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-xl bg-white shadow-xl focus:outline-none">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <Dialog.Title className="text-base font-semibold text-slate-900">Filters</Dialog.Title>
            <Dialog.Close
              className="-mr-2 rounded p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Close filters"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5">
                <path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.75" />
              </svg>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Changes apply to the dashboard right away.
          </Dialog.Description>
          <div className="flex flex-col gap-3 overflow-y-auto px-4 py-4">{children}</div>
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3">
            <button
              type="button"
              onClick={onClear}
              disabled={activeCount === 0}
              className="text-brand-700 hover:bg-brand-50 rounded px-2 py-2 text-sm font-medium disabled:text-slate-400 disabled:hover:bg-transparent"
            >
              Clear filters
            </button>
            <Dialog.Close className="bg-brand-700 hover:bg-brand-900 min-h-11 rounded-md px-4 text-sm font-semibold text-white">
              Show results
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
