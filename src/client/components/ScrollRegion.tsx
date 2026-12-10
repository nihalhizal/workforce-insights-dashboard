import type { ReactNode } from 'react';

/**
 * A box that scrolls sideways when its table is wider than the screen. It takes keyboard
 * focus, so people who cannot use a pointer can scroll it with the arrow keys (WCAG 2.1.1),
 * and carries a name, so screen readers announce what the stop is.
 */
export function ScrollRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable area must be keyboard reachable
      tabIndex={0}
      className="focus-visible:ring-brand-600 overflow-x-auto rounded focus-visible:ring-2 focus-visible:outline-none"
    >
      {children}
    </div>
  );
}
