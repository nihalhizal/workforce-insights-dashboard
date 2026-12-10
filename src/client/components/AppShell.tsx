import type { ReactNode } from 'react';

/** Page frame: skip link, header, main landmark and the synthetic-data notice. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>
      <header className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7 shrink-0">
            <rect width="32" height="32" rx="7" fill="#2c5a8c" />
            <g fill="#bfdbfe">
              <rect x="7" y="17" width="4" height="8" rx="1" />
              <rect x="14" y="12" width="4" height="13" rx="1" />
              <rect x="21" y="7" width="4" height="18" rx="1" />
            </g>
          </svg>
          <p className="font-semibold">Workforce Insights</p>
          <p className="text-brand-100 ml-auto hidden text-sm sm:block">
            Kestrel Works · fictional company
          </p>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <p className="mx-auto max-w-7xl px-4 py-4 text-sm text-slate-600 sm:px-6">
          All people, numbers and the company itself are synthetic, generated from a fixed seed.
        </p>
      </footer>
    </div>
  );
}
