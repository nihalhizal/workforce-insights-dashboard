import type { MetaResponse } from '@shared/api.ts';
import type { Period } from '@shared/months.ts';
import { EMPTY_QUERY, type InsightQuery } from '@shared/query.ts';
import { FilterSheet } from './FilterSheet.tsx';
import { MultiSelect, type Option } from './MultiSelect.tsx';
import { PeriodPicker } from './PeriodPicker.tsx';

interface FilterBarProps {
  meta: MetaResponse;
  query: InsightQuery;
  /** The period on screen: the query's, or the default when the query names none. */
  period: Period;
  onChange: (next: InsightQuery) => void;
}

type ListKey = 'departments' | 'locations' | 'levels' | 'employmentTypes';

const FILTERS: { key: ListKey; label: string; plural: string }[] = [
  { key: 'departments', label: 'Department', plural: 'departments' },
  { key: 'locations', label: 'Location', plural: 'locations' },
  { key: 'levels', label: 'Level', plural: 'levels' },
  { key: 'employmentTypes', label: 'Employment type', plural: 'types' },
];

export function FilterBar({ meta, query, period, onChange }: FilterBarProps) {
  const options: Record<ListKey, readonly Option<string>[]> = meta.dimensions;

  const setPeriod = (next: Period) => {
    const isDefault = next.from === meta.defaultPeriod.from && next.to === meta.defaultPeriod.to;
    onChange({ ...query, from: isDefault ? null : next.from, to: isDefault ? null : next.to });
  };

  const chips = FILTERS.flatMap(({ key, label }) =>
    query[key].map((id) => ({
      key,
      id,
      label: options[key].find((o) => o.id === id)?.label ?? id,
      attribute: label,
    })),
  );

  const clear = () => {
    onChange({ ...EMPTY_QUERY, from: query.from, to: query.to, breakdown: query.breakdown });
  };

  const controls = (
    <>
      <PeriodPicker dataRange={meta.dataRange} value={period} onChange={setPeriod} />
      <div className="hidden h-10 w-px bg-slate-200 lg:block" aria-hidden="true" />
      {FILTERS.map(({ key, label, plural }) => (
        <MultiSelect
          key={key}
          label={label}
          plural={plural}
          options={options[key]}
          selected={query[key]}
          onChange={(next) => {
            onChange({ ...query, [key]: next });
          }}
        />
      ))}
    </>
  );

  return (
    <section
      aria-label="Filters"
      className="rounded-lg border border-slate-200 bg-white p-3 sm:p-4"
    >
      {/* Wide screens: the controls in one row. */}
      <div className="hidden gap-3 sm:flex sm:flex-wrap sm:items-end">{controls}</div>
      {/* Phones: one button opens the same controls in a sheet, keeping the figures in view. */}
      <div className="sm:hidden">
        <FilterSheet activeCount={chips.length} onClear={clear}>
          {controls}
        </FilterSheet>
      </div>
      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-sm text-slate-600">Active filters:</span>
          <ul className="contents">
            {chips.map((chip) => (
              <li key={`${chip.key}:${chip.id}`}>
                <button
                  type="button"
                  className="border-brand-100 bg-brand-50 text-brand-900 hover:border-brand-600 inline-flex min-h-8 items-center gap-1 rounded-full border py-1 pr-2 pl-3 text-sm"
                  aria-label={`Remove filter ${chip.attribute}: ${chip.label}`}
                  onClick={() => {
                    onChange({
                      ...query,
                      [chip.key]: query[chip.key].filter((v) => v !== chip.id),
                    });
                  }}
                >
                  {chip.label}
                  <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4">
                    <path d="m6 6 8 8M14 6l-8 8" stroke="currentColor" strokeWidth="1.75" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="text-brand-700 hover:bg-brand-50 ml-auto rounded px-2 py-1 text-sm font-medium"
            onClick={clear}
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
