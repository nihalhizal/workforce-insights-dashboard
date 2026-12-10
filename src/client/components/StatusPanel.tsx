import type { ReactNode } from 'react';

interface StatusPanelProps {
  tone: 'error' | 'info';
  title: string;
  children?: ReactNode;
  action?: { label: string; onClick: () => void };
}

/** A full-width message for errors and empty results, with an optional way forward. */
export function StatusPanel({ tone, title, children, action }: StatusPanelProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border p-4 sm:p-6 ${
        tone === 'error' ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white'
      }`}
    >
      <p className={`font-semibold ${tone === 'error' ? 'text-red-900' : 'text-slate-900'}`}>
        {title}
      </p>
      {children && <div className="mt-1 text-sm text-slate-700">{children}</div>}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="bg-brand-700 hover:bg-brand-900 mt-3 rounded-md px-3 py-2 text-sm font-medium text-white"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
