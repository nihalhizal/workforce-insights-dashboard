# Workforce Insights Dashboard

**Live demo:** <https://workforce-insights-dashboard-beryl.vercel.app>

People analytics for HR leaders: headcount, attrition, time to fill, absence and engagement,
filtered by period, department, location, level and employment type. It's built so that numbers
about small groups never identify a person, and so that every chart can also be read without
seeing it. Built with React, TypeScript, Recharts and Hono for the fictional company
**Kestrel Works**. All people and numbers are synthetic, generated from a fixed seed.

![Dashboard overview: filters, six key indicators with comparisons to the previous period, and trend charts](docs/screenshots/overview.png)

| Comparison by department                                                    | Drill-down: Sales, compared by location                                    |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![Attrition bars, tenure, absence heatmap](docs/screenshots/comparison.png) | ![The same section after selecting Sales](docs/screenshots/drill-down.png) |
| **A group of fewer than five people: rates withheld**                       | **Monthly trends**                                                         |
| ![Withheld attrition, absence and eNPS](docs/screenshots/withheld.png)      | ![Headcount line and hires/exits bars](docs/screenshots/trends.png)        |

<img src="docs/screenshots/mobile.png" alt="The dashboard on a phone" width="260"> <img src="docs/screenshots/mobile-filters.png" alt="Filters open in a bottom sheet on a phone" width="260">

## Features

- **Six key indicators** (headcount, net change, attrition rate, time to fill, absence rate,
  eNPS), each compared with the previous period of the same length. A delta is coloured by
  whether the change is good or bad, and it also carries an arrow and words, so meaning never
  depends on colour alone. Each card explains how its metric is calculated.
- **Filters** for period (presets or a custom month range) and four attributes. The whole
  state lives in the URL, so a filtered view can be shared as a link, and Back and Forward step
  through changes. A link with unreadable parameters is explained, not silently ignored.
- **Charts**: month-end headcount, monthly hires and exits, annualised attrition by group, tenure
  distribution, and an absence heatmap by group and month.
- **Drill-down**: selecting a group in the attrition chart narrows the dashboard to it and
  compares by the next attribute (Sales → its locations). Back undoes it.
- **Breakdown table** with every indicator per group and a totals row, sortable by any column
  (the order is part of the shared link), and **CSV export**.
- **Privacy by design**: rates about fewer than five people are withheld on the server
  ([details](#privacy)).
- **Phone layout**: the filters move into a bottom sheet so the figures stay at the top, and
  wide tables scroll inside their own region.

## Metrics

Every metric has a written definition in the
**[metric dictionary](docs/metrics.md)**: what counts as headcount on a given day, how
attrition is annualised, why time to fill is a median, how part-time schedules count toward
absence, and how eNPS pools survey waves. Unit tests check these definitions against a small,
hand-built dataset, with values worked out by hand (`src/server/metrics/kpis.test.ts`).

## Privacy

- **The API returns aggregates only.** No endpoint returns a person, an ID or a row-level
  record. The browser receives the same numbers the dashboard shows.
- **Small-group suppression** happens on the server. A rate that describes fewer than five
  people (attrition, absence, eNPS, time to fill, a heatmap cell, the tenure distribution)
  is replaced by `{ "value": null, "reason": "withheld" }` before the response is written. The
  UI shows "Withheld · fewer than 5 people in this group" and the CSV export writes
  `withheld`. See the table in [`docs/metrics.md`](docs/metrics.md#small-groups).
- **Counts stay visible.** Headcount, hires and exits are shown at any size, as an organisation
  chart would show them (see [Known limitations](#known-limitations)).

## Accessibility

- Every chart has a one-sentence summary for screen readers and a **Table** view with the
  same numbers. The absence heatmap _is_ an HTML table, with each value written in its cell.
- The attrition bars are real buttons, so drill-down works by keyboard and screen reader.
- The colours were checked for colour-vision deficiencies with a palette validator, and every
  series is named in a legend or label, so no value depends on colour alone.
- Sortable columns announce their sort with `aria-sort`. Wide tables scroll inside a focusable,
  named region, so they can be scrolled with the keyboard.
- The automated suite runs axe (WCAG 2.2 A and AA) on every state of the page, and checks
  that nothing scrolls sideways at 320 CSS pixels.

## Architecture

```text
Browser (React)                                  Server (Hono, Node.js)
────────────────────────────────                 ──────────────────────────────────────
URL ⇄ useDashboardQuery ──► TanStack Query ──►   GET /api/insights?…
                                                   parseInsightQuery (zod, shared)
KPI cards · charts · table ◄── JSON aggregates ◄── buildInsights(dataset, query)
                                                     computeKpis · trend · breakdown
                                                     tenure · heatmap
                                                   privacy guard (fewer than 5 → withheld)
                                                 dataset: generated in memory from a seed
```

### Decisions

1. **Aggregation on the server, not in the browser.** Shipping row-level data and aggregating
   client-side would be simpler to cache, but anyone could read individual records in the
   network tab. Computing on the server is the only way to make small-group suppression real.
   A request takes about 7 ms (see [Benchmarks](#benchmarks)), so there's no need to
   pre-compute anything.
2. **Synthetic data generated at start-up, no database.** A seeded generator (with growth
   targets and backfill hiring, a hiring freeze, seasonal attrition and absence, and quarterly
   surveys) produces the same 7,802
   employee records on every start. It runs in about 150–175 ms, so a serverless function can
   regenerate it on a cold start and needs no storage or secrets.
3. **One schema for the query, shared by client and server.** `src/shared/query.ts` parses
   the URL with zod on both sides. The client uses it to explain a bad link; the server uses it
   to reject one with a `400` that lists the bad parameters.
4. **The URL is the state.** Filters, period, grouping and the table's sort order are read with
   `useSyncExternalStore` and written with `pushState`. There's no filter store to keep in sync,
   and every view can be bookmarked. The sort order stays out of the API query: the browser
   reorders the rows it already has, so sorting sends no request.
5. **Two charts instead of a dual axis.** Headcount (thousands) and monthly hires/exits (tens)
   get separate charts. A second y-axis would invite misleading comparisons.
6. **Recharts for the SVG charts, plain HTML where interaction matters.** The attrition chart is
   built from HTML so each bar can be a button, and the heatmap is a table. Recharts and its
   dependencies are about half of all JavaScript, so the chart section is lazy-loaded and the
   KPI cards render without waiting for it.
7. **A strict Content Security Policy** (`style-src 'self'`, no inline styles). Radix's scroll
   lock normally injects a `<style>` tag, which this policy blocks.
   `src/client/lib/styleSingleton.ts` replaces that package and applies the same CSS through a
   constructable stylesheet. Every end-to-end test fails on a CSP violation.

### API

| Endpoint            | Returns                                                                 |
| ------------------- | ----------------------------------------------------------------------- |
| `GET /api/health`   | `{ "status": "ok" }`                                                    |
| `GET /api/meta`     | Company name, data range, default period, survey months, filter options |
| `GET /api/insights` | KPIs (current and previous period), trend, breakdown, tenure, heatmap   |

`/api/insights` accepts `from` and `to` (`YYYY-MM`, both or neither; default: the last 12
months), comma-separated `department`, `location`, `level` and `employmentType`, and
`breakdown` (`department`, `location`, `level` or `employmentType`). Errors use one shape,
`{ "error": { "code", "message", "issues"? } }`, with codes `invalid_query`, `out_of_range`,
`not_found` and `internal`. Successful answers are `private, max-age=300`; errors are
`no-store`.

## Tech stack

React 19 · TypeScript 6 (strict) · Vite 8 · Tailwind CSS 4 · TanStack Query 5 · Recharts 3 ·
Radix UI (Popover, Dialog) · Hono 5 on Node.js 24 · zod 4 · Vitest, Testing Library,
Playwright and axe-core · ESLint (strict type-checked, jsx-a11y strict) · Prettier ·
GitHub Actions.

## Getting started

Requires Node.js 22.22 or newer (the repo pins 24 in `.nvmrc`). No environment variables or
external services are needed.

```bash
nvm use
npm ci
npm run dev        # web app on http://localhost:5175, API on http://localhost:8789
```

To run the production build locally:

```bash
npm run build
npm start          # app and API on http://localhost:4175
```

## Testing

```bash
npm run check      # typecheck, lint, format check, unit and component tests, build
npm run test:e2e   # Playwright: builds, starts the production server, runs desktop and phone
```

- **Unit and component tests** (Vitest, 163 tests): the metric definitions against a
  hand-built fixture; the generator's determinism and plausibility ranges; privacy rules; query
  parsing; the API's status codes and headers; CSV quoting and formula-injection defusing;
  and the dashboard rendered against the real API in-process, so tests compare what is on
  screen with what the server computes.
- **End-to-end** (Playwright, Chromium desktop and Pixel 7): KPIs match the API, the skip link,
  filters surviving reload and Back, drill-down, table views, the sort order in a shared link,
  CSV download, the phone filter sheet and unreadable links. A shared fixture fails any test
  whose page logs an error or violates the CSP.
- **Accessibility** (`e2e/accessibility.spec.ts`): axe on the default view, a two-year view, a
  withheld small group, the empty state, all table views, the open filter list and the open
  filter sheet; plus reflow at 320 CSS pixels.

CI (`.github/workflows/ci.yml`) runs `check` and then the end-to-end suite on every push and
pull request.

## Benchmarks

Measured on an Apple M2 with Node 24; full method and raw results are in
[`docs/benchmarks.md`](docs/benchmarks.md). Run `npm run bench:server` and
`npm run bench:bundle` to measure on your machine.

| Measurement                                               | Result                    |
| --------------------------------------------------------- | ------------------------- |
| Generate the dataset (7,802 employees, 36 months)         | 175 ms first run          |
| `/api/insights`, default view (median of 50, in-process)  | 7.2 ms                    |
| `/api/insights`, all 36 months (median of 50, in-process) | 14.2 ms                   |
| Default response size                                     | 10.1 KB JSON, 2.8 KB gzip |
| JavaScript on first load / with the chart section         | 115 KB / +126 KB gzip     |

## Deploying to Vercel

The app deploys as static files plus one Node.js function. It needs no database, storage or
environment variables.

1. Import the GitHub repository as a new Vercel project. `vercel.json` sets the install and
   build commands; no framework preset is needed.
2. Deploy. `npm run build:vercel` builds the frontend and writes the
   [Build Output API](https://vercel.com/docs/build-output-api) layout to `.vercel/output`:
   static files (hashed assets cached for a year), one Node.js 24 function for `/api/*`, and the
   same security headers as the Node server.
3. Check the deployment: open `/api/health`, then the dashboard. The first API request on a
   cold function also generates the dataset (about 175 ms on the machine above).

## Project structure

```text
src/
  shared/          types, dimensions, months and the query schema used by both sides
  server/
    data/          seeded generator, calendar and dataset model
    metrics/       KPI definitions and the small-group privacy guard
    insights.ts    one dashboard response: KPIs, trend, breakdown, tenure, heatmap
    app.ts         Hono routes, validation, errors and caching headers
    node.ts        Node server (API + static files); vercel.ts: Vercel Function entry
  client/
    api/           fetch client and TanStack Query hooks
    filters/       URL-as-state hook
    components/    filters, KPI card, chart card, tables, sheets
    charts/        trend, attrition, tenure and heatmap charts, palette
    features/      dashboard page, chart section, breakdown table, drill-down
e2e/               Playwright flows and axe checks
bench/             server and bundle benchmarks
scripts/           Vercel build output and README screenshots
docs/              metric dictionary, benchmarks, screenshots
```

## Known limitations

- **Counts are not suppressed.** A filter combination that matches one person shows a
  headcount of 1, even though that person's rates are withheld. Suppressing counts too, or
  adding noise, would be the next step for real employee data.
- **The data is synthetic and fixed.** It covers Dec 2023 – Nov 2026 and does not move with
  today's date. Attributes are fixed per person (no internal transfers) and there are no
  public holidays. See the [limitations of the metrics](docs/metrics.md#limitations).
- **No authentication.** Every visitor sees every view. A real deployment would put the API
  behind sign-in and limit filters by role.
- **English only**, with `en-US` number formatting.

## How this was built

Built with AI-assisted development (Claude Code). I defined the scope and architecture,
reviewed every change, and can walk through each design decision.

## License

[MIT](LICENSE). Third-party licences of the bundled dependencies are written to
`third-party-licenses.md` at build time.
