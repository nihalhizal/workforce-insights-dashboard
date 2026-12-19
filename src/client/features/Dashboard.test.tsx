import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEPARTMENT_IDS,
  EMPLOYMENT_TYPE_IDS,
  LEVEL_IDS,
  LOCATION_IDS,
} from '@shared/dimensions.ts';
import { EMPTY_QUERY, type InsightQuery } from '@shared/query.ts';
import { getDataset } from '../../server/data/generate.ts';
import { buildInsights } from '../../server/insights.ts';
import { renderApp, serveApi } from '../../test/renderApp.tsx';
import { formatInteger, formatPercent } from '../lib/format.ts';

const dataset = getDataset();
const expected = (query: Partial<InsightQuery> = {}) =>
  buildInsights(dataset, { ...EMPTY_QUERY, ...query }).kpis.current;

const card = (name: string) => screen.getByRole('article', { name });
const findCard = (name: string) => screen.findByRole('article', { name });

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('Dashboard', () => {
  it('shows skeletons, then the KPIs of the last 12 months', async () => {
    renderApp();
    expect(screen.getByText('Loading…')).toBeInTheDocument();

    const headcount = await findCard('Headcount');
    const kpis = expected();
    expect(within(headcount).getByText(formatInteger(kpis.closingHeadcount))).toBeVisible();
    expect(screen.getByText('Kestrel Works · Dec 2025 – Nov 2026')).toBeVisible();
    expect(screen.getByText(/compared with Dec 2024 – Nov 2025/)).toBeVisible();

    const attrition = card('Attrition rate');
    if (kpis.attritionRate.value === null) throw new Error('expected an attrition rate');
    expect(within(attrition).getByText(formatPercent(kpis.attritionRate.value))).toBeVisible();
    expect(within(attrition).getByText(/vs previous 12 months/)).toBeVisible();
    expect(
      within(attrition).getByText(/\(was \d+\.\d%, an? (improvement|deterioration)\)/),
    ).toBeInTheDocument();

    // Headcount compares as growth; net change shows the previous value side by side.
    expect(within(headcount).getByText(/^\+\d+\.\d% vs previous 12 months/)).toBeVisible();
    const previous = buildInsights(dataset, EMPTY_QUERY).kpis.previous;
    expect(
      within(card('Net change')).getByText(
        `: ${(previous?.netChange ?? 0) > 0 ? '+' : ''}${formatInteger(previous?.netChange ?? 0)}`,
        { exact: false },
      ),
    ).toBeVisible();

    expect(screen.getAllByRole('article')).toHaveLength(6);
  });

  it('filters by department through the popover and keeps the filter in the URL', async () => {
    const user = userEvent.setup();
    renderApp();
    await findCard('Headcount');

    await user.click(screen.getByRole('button', { name: 'Department: All departments' }));
    await user.click(screen.getByRole('checkbox', { name: 'Sales' }));

    await waitFor(() => {
      expect(window.location.search).toBe('?department=sales');
    });
    const sales = expected({ departments: ['sales'] });
    await waitFor(() => {
      expect(
        within(card('Headcount')).getByText(formatInteger(sales.closingHeadcount)),
      ).toBeVisible();
    });
    expect(screen.getByRole('button', { name: 'Department: Sales' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Remove filter Department: Sales' }));
    await waitFor(() => {
      expect(window.location.search).toBe('');
    });
  });

  it('reads filters from a shared link', async () => {
    renderApp('/?department=engineering,design&location=remote&from=2026-01&to=2026-06');
    const kpis = expected({
      departments: ['engineering', 'design'],
      locations: ['remote'],
      from: '2026-01',
      to: '2026-06',
    });
    const headcount = await findCard('Headcount');
    await waitFor(() => {
      expect(within(headcount).getByText(formatInteger(kpis.closingHeadcount))).toBeVisible();
    });
    expect(screen.getByText('Kestrel Works · Jan 2026 – Jun 2026')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Department: 2 selected' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove filter Location: Remote' })).toBeVisible();
  });

  it('switches period with a preset and writes it to the URL', async () => {
    const user = userEvent.setup();
    renderApp();
    await findCard('Headcount');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Period' }), 'Last 3 months');
    await waitFor(() => {
      expect(window.location.search).toBe('?from=2026-09&to=2026-11');
    });
    expect(await screen.findByText('Kestrel Works · Sep 2026 – Nov 2026')).toBeVisible();
    expect(await screen.findAllByText(/vs previous 3 months/)).not.toHaveLength(0);

    // Choosing the default period again cleans the URL.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Period' }), 'Last 12 months');
    await waitFor(() => {
      expect(window.location.search).toBe('');
    });
  });

  it('offers a custom month range', async () => {
    const user = userEvent.setup();
    renderApp();
    await findCard('Headcount');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Period' }), 'Custom range…');
    await user.selectOptions(screen.getByRole('combobox', { name: 'From' }), 'Mar 2025');
    await waitFor(() => {
      expect(window.location.search).toBe('?from=2025-03&to=2026-11');
    });
    // Moving the end before the start drags the start along.
    await user.selectOptions(screen.getByRole('combobox', { name: 'To' }), 'Jan 2025');
    await waitFor(() => {
      expect(window.location.search).toBe('?from=2025-01&to=2025-01');
    });
  });

  it('explains how a metric is calculated', async () => {
    const user = userEvent.setup();
    renderApp();
    await findCard('Headcount');
    await user.click(screen.getByRole('button', { name: 'How eNPS is calculated' }));
    expect(await screen.findByText(/Share of promoters \(9–10\)/)).toBeVisible();
    expect(screen.getByRole('link', { name: /Metric dictionary/ })).toHaveAttribute(
      'href',
      expect.stringContaining('docs/metrics.md'),
    );
  });

  it('withholds rates for a group smaller than five people', async () => {
    renderApp('/?from=2026-11&to=2026-11&department=finance&location=austin&level=l5');
    const attrition = await findCard('Attrition rate');
    expect(within(attrition).getByText('Withheld')).toBeVisible();
    expect(within(attrition).getByText('Fewer than 5 people in this group')).toBeVisible();
    // Counts stay visible.
    const kpis = expected({
      from: '2026-11',
      to: '2026-11',
      departments: ['finance'],
      locations: ['austin'],
      levels: ['l5'],
    });
    expect(within(card('Headcount')).getByText(formatInteger(kpis.closingHeadcount))).toBeVisible();
  });

  it('says when there was no survey in the period', async () => {
    renderApp('/?from=2025-12&to=2025-12');
    const enps = await findCard('eNPS');
    expect(within(enps).getByText('No data')).toBeVisible();
    expect(within(enps).getByText('No survey in this period')).toBeVisible();
  });

  it('shows an empty state when nobody matches', async () => {
    // Find a combination of attributes nobody in the default period has.
    let empty: InsightQuery | undefined;
    search: for (const department of DEPARTMENT_IDS)
      for (const location of LOCATION_IDS)
        for (const level of LEVEL_IDS)
          for (const type of EMPLOYMENT_TYPE_IDS) {
            const query = {
              ...EMPTY_QUERY,
              departments: [department],
              locations: [location],
              levels: [level],
              employmentTypes: [type],
            };
            const kpis = expected(query);
            if (kpis.averageHeadcount === 0 && kpis.closingHeadcount === 0 && kpis.exits === 0) {
              empty = query;
              break search;
            }
          }
    if (!empty) throw new Error('every combination has people; pick another empty case');

    const user = userEvent.setup();
    const params = `department=${empty.departments[0] ?? ''}&location=${empty.locations[0] ?? ''}&level=${empty.levels[0] ?? ''}&employmentType=${empty.employmentTypes[0] ?? ''}`;
    renderApp(`/?${params}`);
    expect(await screen.findByText('No one matches these filters')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Remove all filters' }));
    expect(await findCard('Headcount')).toBeVisible();
    expect(window.location.search).toBe('');
  });

  it('explains an unreadable link and cleans it up', async () => {
    const user = userEvent.setup();
    renderApp('/?department=legal&level=l2');
    expect(await screen.findByText('Parts of this link could not be read')).toBeVisible();
    expect(screen.getByText(/Unknown department/)).toBeVisible();
    // The default view still loads underneath.
    expect(await findCard('Headcount')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Clean up the link' }));
    expect(window.location.search).toBe('');
    expect(screen.queryByText('Parts of this link could not be read')).not.toBeInTheDocument();
  });

  it('explains an unreadable sort order together with other problems', async () => {
    const user = userEvent.setup();
    renderApp('/?department=legal&sort=salary.asc');
    expect(await screen.findByText(/Unknown department/)).toBeVisible();
    expect(screen.getByText(/Expected a column and "asc" or "desc"/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Clean up the link' }));
    expect(window.location.search).toBe('');
  });

  it('recovers from a period outside the data', async () => {
    const user = userEvent.setup();
    renderApp('/?from=2020-01&to=2020-06');
    expect(await screen.findByText('No data for this period')).toBeVisible();
    expect(screen.getByText(/Data is available from Dec 2023 – Nov 2026/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Show the last 12 months' }));
    expect(await findCard('Headcount')).toBeVisible();
    expect(window.location.search).toBe('');
  });

  it('shows an error with a retry when the server cannot be reached', async () => {
    const user = userEvent.setup();
    let failInsights = true;
    renderApp('/', (url, init) =>
      failInsights && url.startsWith('/api/insights')
        ? Promise.reject(new TypeError('Failed to fetch'))
        : serveApi(url, init),
    );
    expect(await screen.findByText('The figures could not load')).toBeVisible();
    expect(screen.getByText(/Could not reach the server/)).toBeVisible();

    failInsights = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await findCard('Headcount')).toBeVisible();
  });

  it('shows an error when the dashboard metadata fails', async () => {
    renderApp('/', (url) =>
      url.startsWith('/api/meta')
        ? Promise.resolve(
            Response.json({ error: { code: 'internal', message: 'Boom.' } }, { status: 500 }),
          )
        : serveApi(url),
    );
    expect(await screen.findByText('The dashboard could not load')).toBeVisible();
    expect(screen.getByText('Boom.')).toBeVisible();
  });
});
