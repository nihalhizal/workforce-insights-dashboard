import * as Popover from '@radix-ui/react-popover';
import { useId } from 'react';

export interface Option<T extends string> {
  id: T;
  label: string;
}

interface MultiSelectProps<T extends string> {
  /** Singular noun for the attribute, e.g. "Department". */
  label: string;
  /** Plural noun used for "All …", e.g. "departments". */
  plural: string;
  options: readonly Option<T>[];
  selected: readonly T[];
  onChange: (next: T[]) => void;
}

/** A filter button that opens a checkbox list. No selection means "all". */
export function MultiSelect<T extends string>({
  label,
  plural,
  options,
  selected,
  onChange,
}: MultiSelectProps<T>) {
  const legendId = useId();
  const summary =
    selected.length === 0
      ? `All ${plural}`
      : selected.length === 1
        ? (options.find((o) => o.id === selected[0])?.label ?? '1 selected')
        : `${selected.length} selected`;

  const toggle = (id: T, checked: boolean) => {
    // Keep the canonical option order, so equal selections produce equal URLs.
    const next = new Set(selected);
    if (checked) next.add(id);
    else next.delete(id);
    onChange(options.filter((o) => next.has(o.id)).map((o) => o.id));
  };

  return (
    <Popover.Root>
      <Popover.Trigger className="data-[state=open]:border-brand-600 flex min-h-10 w-full items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-left text-sm shadow-xs hover:border-slate-400 sm:w-auto">
        {/* The name, "Department: All departments", says exactly what the two lines show. */}
        <span className="sr-only">{`${label}: ${summary}`}</span>
        <span aria-hidden="true" className="flex flex-col">
          <span className="text-xs font-medium text-slate-600">{label}</span>
          <span className={selected.length ? 'font-semibold text-slate-900' : 'text-slate-900'}>
            {summary}
          </span>
        </span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0 text-slate-500">
          <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-60 w-(--radix-popover-trigger-width) min-w-56 rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
        >
          <fieldset aria-labelledby={legendId}>
            <legend id={legendId} className="sr-only">
              Filter by {label.toLowerCase()}
            </legend>
            <ul className="max-h-[min(18rem,calc(var(--radix-popover-content-available-height)-4rem))] overflow-y-auto">
              {options.map((option) => (
                <li key={option.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-2 text-sm hover:bg-slate-100">
                    <input
                      type="checkbox"
                      className="accent-brand-600 size-4"
                      checked={selected.includes(option.id)}
                      onChange={(event) => {
                        toggle(option.id, event.target.checked);
                      }}
                    />
                    {option.label}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          <div className="mt-1 flex justify-end border-t border-slate-100 pt-2">
            <button
              type="button"
              className="text-brand-700 hover:bg-brand-50 rounded px-2 py-1 text-sm font-medium disabled:text-slate-400 disabled:hover:bg-transparent"
              disabled={selected.length === 0}
              onClick={() => {
                onChange([]);
              }}
            >
              Show all {plural}
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
