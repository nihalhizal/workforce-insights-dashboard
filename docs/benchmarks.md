# Benchmarks

Measured on 10 December 2026 (server) and 19 December 2026 (client bundle) on one machine: Apple M2 (8 cores, 8 GB), macOS (Darwin 25.6.0,
arm64), Node 24.14.0. These are single-machine numbers, not a guarantee for other hardware or a
deployed function. The raw results are in [`benchmarks/`](benchmarks/). Run them yourself:

```bash
npm run bench:server -- --out docs/benchmarks/server.json
npm run bench:bundle -- --out docs/benchmarks/bundle.json
```

## Server

The dataset is generated in memory from a fixed seed when the server starts: 7,802 employee
records (everyone employed at some point in the 36 months) with their monthly absence and
survey data.

| Step                                | Time                                |
| ----------------------------------- | ----------------------------------- |
| Generate the dataset, first run     | 175 ms                              |
| Generate the dataset, repeated runs | median 149 ms, p95 249 ms (10 runs) |

One dashboard request computes the KPIs for the period and the previous period, the monthly
trend, the breakdown, the tenure distribution and the absence heatmap. "Engine" is that
computation alone; "HTTP" runs the same request through the Hono app in-process (query parsing,
validation, privacy rules, JSON), without a network. 50 timed runs after 5 warm-up runs.

| Query                                  | Engine median | Engine p95 | HTTP median | HTTP p95 |    JSON |   gzip |
| -------------------------------------- | ------------: | ---------: | ----------: | -------: | ------: | -----: |
| Default: last 12 months, by department |       7.38 ms |    7.88 ms |     7.22 ms |  7.61 ms | 10.1 KB | 2.8 KB |
| All 36 months, by department           |       14.5 ms |    16.7 ms |     14.2 ms |  28.6 ms | 17.7 KB | 5.0 KB |
| Last 3 months, by level                |       2.91 ms |    3.31 ms |     2.97 ms |  3.28 ms |  4.6 KB | 1.3 KB |
| Two departments, by location           |       4.19 ms |    4.35 ms |     4.29 ms |  4.50 ms |  6.5 KB | 1.9 KB |
| Four filters, by employment type       |       1.28 ms |    2.82 ms |     1.21 ms |  1.38 ms |  4.7 KB | 1.3 KB |

The HTTP layer adds no measurable time on top of the computation: the medians differ by less
than run-to-run noise. Narrower filters are faster because the work scales with the people
selected.

## Client bundle

Production build, gzip level 9.

| Part                                              | Minified |     Gzip |
| ------------------------------------------------- | -------: | -------: |
| JavaScript on first load (KPIs, filters)          | 366.0 KB | 114.9 KB |
| JavaScript loaded with the chart section (lazily) | 448.4 KB | 125.9 KB |
| All JavaScript                                    | 814.4 KB | 240.8 KB |
| CSS                                               |        — |   5.4 KB |

The chart library is the largest dependency: Recharts and its d3 and Redux dependencies are
about half of all JavaScript. It loads in its own chunk after the first render, so the KPI
cards do not wait for it. `npm run bench:bundle` lists every package's share.
