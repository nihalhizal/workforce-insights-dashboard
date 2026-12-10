import { useId, useState } from 'react';
import { formatMonth, monthOrdinal, monthRange, type Period } from '@shared/months.ts';
import { matchingPreset, periodPresets } from '../lib/periods.ts';

interface PeriodPickerProps {
  dataRange: Period;
  value: Period;
  onChange: (period: Period) => void;
}

const CUSTOM = 'custom';
const selectClass =
  'min-h-10 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm shadow-xs hover:border-slate-400 sm:w-auto';

/** A preset list, with month pickers for a custom range. */
export function PeriodPicker({ dataRange, value, onChange }: PeriodPickerProps) {
  const id = useId();
  const presets = periodPresets(dataRange);
  const preset = matchingPreset(presets, value);
  // Custom stays open after picking it, even if the range happens to match a preset.
  const [customOpen, setCustomOpen] = useState(false);
  const showCustom = customOpen || preset === undefined;
  const months = monthRange(dataRange.from, dataRange.to);

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end">
      <div className="flex flex-col">
        <label htmlFor={`${id}-preset`} className="text-xs font-medium text-slate-600">
          Period
        </label>
        <select
          id={`${id}-preset`}
          className={selectClass}
          value={showCustom ? CUSTOM : preset.id}
          onChange={(event) => {
            const next = presets.find((p) => p.id === event.target.value);
            setCustomOpen(next === undefined);
            if (next) onChange(next.period);
          }}
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
          <option value={CUSTOM}>Custom range…</option>
        </select>
      </div>
      {showCustom && (
        <div className="flex gap-2">
          <div className="flex flex-1 flex-col">
            <label htmlFor={`${id}-from`} className="text-xs font-medium text-slate-600">
              From
            </label>
            <select
              id={`${id}-from`}
              className={selectClass}
              value={value.from}
              onChange={(event) => {
                const from = event.target.value;
                // Moving the start past the end drags the end along.
                const to = monthOrdinal(from) > monthOrdinal(value.to) ? from : value.to;
                onChange({ from, to });
              }}
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {formatMonth(m)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col">
            <label htmlFor={`${id}-to`} className="text-xs font-medium text-slate-600">
              To
            </label>
            <select
              id={`${id}-to`}
              className={selectClass}
              value={value.to}
              onChange={(event) => {
                const to = event.target.value;
                const from = monthOrdinal(to) < monthOrdinal(value.from) ? to : value.from;
                onChange({ from, to });
              }}
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {formatMonth(m)}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
