import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatMonth } from '@shared/months.ts';
import { EMPTY_QUERY, type InsightQuery } from '@shared/query.ts';
import { getDataset } from '../../server/data/generate.ts';
import { buildInsights } from '../../server/insights.ts';
import { renderApp } from '../../test/renderApp.tsx';
import { formatInteger, formatPercent } from '../lib/format.ts';

const dataset = getDataset();
const insights = (query: Partial<InsightQuery> = {}) =>
  buildInsights(dataset, { ...EMPTY_QUERY, ...query });

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const chart = (name: string) => screen.findByRole('region', { name });

afterEach(() => {
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('Charts', () => {
  it('shows each chart with a summary and the same data as a table', async () => {
    const user = userEvent.setup();
    renderApp();
    const expected = insights();

    const headcount = await chart('Headcount by month');
    const last = expected.trend.at(-1);
    if (!last) throw new Error('expected a trend');
    expect(headcount).toHaveAccessibleDescription(
      new RegExp(escape(`${formatInteger(last.headcount)} at the end`)),
    );

    await user.click(within(headcount).getByRole('button', { name: 'table' }));
    expect(within(headcount).getByRole('button', { name: 'table' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const table = within(headcount).getByRole('table', { name: 'Headcount by month' });
    expect(within(table).getAllByRole('row')).toHaveLength(expected.trend.length + 1);
    const lastRow = within(table).getByRole('row', { name: new RegExp(formatMonth(last.month)) });
    expect(within(lastRow).getByText(formatInteger(last.headcount))).toBeVisible();

    const movements = await chart('Hires and exits by month');
    await user.click(within(movements).getByRole('button', { name: 'table' }));
    const hires = expected.trend.reduce((sum, p) => sum + p.hires, 0);
    expect(movements).toHaveAccessibleDescription(
      new RegExp(escape(`${formatInteger(hires)} hires`)),
    );
    expect(within(movements).getAllByRole('row')).toHaveLength(expected.trend.length + 1);
  });

  it('ranks attrition by department, highest first', async () => {
    renderApp();
    const attrition = await chart('Attrition rate by department');
    const rows = insights().breakdown.rows.toSorted(
      (a, b) => (b.kpis.attritionRate.value ?? -1) - (a.kpis.attritionRate.value ?? -1),
    );
    const buttons = within(attrition).getAllByRole('button', { name: /Focus on/ });
    expect(buttons).toHaveLength(rows.length);
    const top = rows[0];
    if (top?.kpis.attritionRate.value == null) throw new Error('expected a rate');
    expect(buttons[0]).toHaveAccessibleName(
      `${top.label}: ${formatPercent(top.kpis.attritionRate.value)}. Focus on ${top.label}`,
    );
  });

  it('drills into a department, then back with the browser history', async () => {
    const user = userEvent.setup();
    renderApp();
    const attrition = await chart('Attrition rate by department');
    await user.click(within(attrition).getByRole('button', { name: /Focus on Sales$/ }));

    await waitFor(() => {
      expect(window.location.search).toBe('?department=sales&breakdown=location');
    });
    expect(await chart('Attrition rate by location')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Remove filter Department: Sales' })).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Group by' })).toHaveValue('location');

    window.history.back();
    expect(await chart('Attrition rate by department')).toBeVisible();
    expect(window.location.search).toBe('');
  });

  it('changes the grouping from the selector', async () => {
    const user = userEvent.setup();
    renderApp();
    await chart('Attrition rate by department');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Group by' }), 'level');
    expect(await chart('Attrition rate by level')).toBeVisible();
    expect(window.location.search).toBe('?breakdown=level');
    const heatmap = await chart('Absence rate by level and month');
    expect(within(heatmap).getByRole('rowheader', { name: 'L1 · Associate' })).toBeVisible();
  });

  it('does not offer drilling into a single group', async () => {
    renderApp('/?department=sales');
    const attrition = await chart('Attrition rate by department');
    expect(within(attrition).queryByRole('button', { name: /Focus on/ })).not.toBeInTheDocument();
    expect(within(attrition).getByText('Sales')).toBeVisible();
  });

  it('shows absence as a table of rates by group and month', async () => {
    renderApp();
    const heatmap = await chart('Absence rate by department and month');
    const expected = insights().absenceHeatmap;
    const table = within(heatmap).getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(expected.rows.length + 1);
    const first = expected.rows[0];
    const cell = first?.cells.at(-1);
    if (!first || cell?.value == null) throw new Error('expected a rate');
    const row = within(table).getByRole('row', { name: new RegExp(`^${first.label}`) });
    expect(within(row).getAllByRole('cell').at(-1)).toHaveTextContent(formatPercent(cell.value));
    // A heatmap that is already a table needs no table toggle.
    expect(within(heatmap).queryByRole('button', { name: 'table' })).not.toBeInTheDocument();
  });

  it('withholds the tenure chart and small heatmap cells for a tiny group', async () => {
    renderApp('/?from=2026-11&to=2026-11&department=finance&location=austin&level=l5');
    const tenure = await chart('Tenure');
    expect(within(tenure).getByText('Withheld: fewer than 5 people in this group.')).toBeVisible();
    expect(within(tenure).queryByRole('button', { name: 'table' })).not.toBeInTheDocument();

    const heatmap = await chart('Absence rate by department and month');
    expect(within(heatmap).getAllByText('withheld').length).toBeGreaterThan(0);
    expect(within(heatmap).getByText('Withheld (fewer than 5 people)')).toBeVisible();
  });

  it('sorts the breakdown table by any column, withheld values last', async () => {
    const user = userEvent.setup();
    renderApp();
    const table = await screen.findByRole('table', { name: /All indicators by department/ });
    const groups = () =>
      within(table)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent);
    const rows = insights().breakdown.rows;
    const byHeadcount = rows
      .toSorted((a, b) => b.kpis.closingHeadcount - a.kpis.closingHeadcount)
      .map((r) => r.label);
    expect(groups()).toEqual([...byHeadcount, 'All selected departments']);
    expect(within(table).getByRole('columnheader', { name: /Headcount/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );

    const attritionHeader = within(table).getByRole('columnheader', { name: /Attrition/ });
    await user.click(within(attritionHeader).getByRole('button'));
    expect(attritionHeader).toHaveAttribute('aria-sort', 'descending');
    const highest = rows.toSorted(
      (a, b) => (b.kpis.attritionRate.value ?? -1) - (a.kpis.attritionRate.value ?? -1),
    )[0];
    expect(groups()[0]).toBe(highest?.label);

    await user.click(within(attritionHeader).getByRole('button'));
    expect(attritionHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(groups().at(-2)).toBe(highest?.label);
  });

  it('keeps the sort order in the URL, without asking the API again', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderApp('/?sort=label.asc');
    const header = async (group: string, name: RegExp) =>
      within(
        await screen.findByRole('table', { name: new RegExp(`All indicators by ${group}`) }),
      ).getByRole('columnheader', { name });
    expect(await header('department', /Department/)).toHaveAttribute('aria-sort', 'ascending');

    const requests = fetchMock.mock.calls.length;
    await user.click(within(await header('department', /Attrition/)).getByRole('button'));
    expect(window.location.search).toBe('?sort=attrition.desc');
    expect(await header('department', /Attrition/)).toHaveAttribute('aria-sort', 'descending');
    expect(fetchMock.mock.calls).toHaveLength(requests);

    // Changing the grouping keeps the order.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Group by' }), 'level');
    expect(window.location.search).toBe('?breakdown=level&sort=attrition.desc');
    expect(await header('level', /Attrition/)).toHaveAttribute('aria-sort', 'descending');

    // The API is never sent the sort order.
    expect(fetchMock.mock.calls.map(([url]) => url)).not.toContainEqual(
      expect.stringContaining('sort='),
    );
  });

  it('downloads the breakdown as CSV', async () => {
    const user = userEvent.setup();
    let saved: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      saved = blob as Blob;
      return 'blob:test';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('kestrel-works-by-level-2025-12-to-2026-11.csv');
    });

    renderApp('/?breakdown=level');
    await screen.findByRole('table', { name: /All indicators by level/ });
    await user.click(screen.getByRole('button', { name: 'Download CSV' }));

    expect(click).toHaveBeenCalledOnce();
    const text = (await saved?.text()) ?? '';
    const lines = text
      .replace(/^\uFEFF/, '')
      .trimEnd()
      .split('\r\n');
    expect(lines[0]).toMatch(/^Level,Headcount at period end,/);
    expect(lines).toHaveLength(insights({ breakdown: 'level' }).breakdown.rows.length + 2);
    expect(lines.at(-1)).toMatch(/^All selected levels,/);
  });
});

describe('Filters on a phone', () => {
  it('open in a sheet, apply right away and return focus when closed', async () => {
    const user = userEvent.setup();
    renderApp();
    await chart('Attrition rate by department');
    const open = screen.getByRole('button', { name: 'Period and filters' });
    await user.click(open);

    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    await user.click(within(sheet).getByRole('button', { name: 'Department: All departments' }));
    await user.click(screen.getByRole('checkbox', { name: 'Sales' }));
    await waitFor(() => {
      expect(window.location.search).toBe('?department=sales');
    });
    await user.keyboard('{Escape}');
    // Escape closes the list first; the sheet stays open.
    expect(within(sheet).getByRole('button', { name: 'Department: Sales' })).toBeVisible();

    await user.click(within(sheet).getByRole('button', { name: 'Show results' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const reopen = screen.getByRole('button', { name: 'Period and filters, 1 active' });
    expect(reopen).toHaveFocus();
  });

  it('clears the attribute filters from the sheet', async () => {
    const user = userEvent.setup();
    renderApp('/?department=sales&level=l2&from=2026-01&to=2026-06');
    await chart('Attrition rate by department');
    await user.click(screen.getByRole('button', { name: 'Period and filters, 2 active' }));
    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    await user.click(within(sheet).getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => {
      expect(window.location.search).toBe('?from=2026-01&to=2026-06');
    });
    expect(within(sheet).getByRole('button', { name: 'Clear filters' })).toBeDisabled();
  });
});
