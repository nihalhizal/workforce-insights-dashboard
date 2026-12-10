/**
 * Server benchmark: synthetic dataset generation and the cost of one dashboard request.
 *
 *   npm run bench:server
 *   npm run bench:server -- --out docs/benchmarks/server.json
 *
 * "Engine" is `buildInsights` alone. "HTTP" goes through the Hono app in-process (URL
 * parsing, zod validation, privacy rules, JSON serialization), without a network. Each
 * case runs a few warm-up iterations, then is timed repeatedly; the report gives the
 * median and 95th percentile. Response sizes are the JSON body, raw and gzipped.
 */
import { writeFileSync } from 'node:fs';
import { arch, cpus, platform, release, totalmem } from 'node:os';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { parseInsightQuery } from '../src/shared/query.ts';
import { createApp } from '../src/server/app.ts';
import { DEFAULT_SEED, generateDataset } from '../src/server/data/generate.ts';
import { buildInsights } from '../src/server/insights.ts';

const QUERIES: { name: string; search: string }[] = [
  { name: 'Default: last 12 months, by department', search: '' },
  { name: 'All 36 months, by department', search: 'from=2023-12&to=2026-11' },
  { name: 'Last 3 months, by level', search: 'from=2026-09&to=2026-11&breakdown=level' },
  {
    name: 'Two departments, by location',
    search: 'department=engineering,sales&breakdown=location',
  },
  {
    name: 'Four filters, by employment type',
    search: 'department=sales&location=berlin,lisbon&level=l2,l3&breakdown=employmentType',
  },
];

const { values } = parseArgs({
  options: {
    iterations: { type: 'string', default: '50' },
    generations: { type: 'string', default: '10' },
    out: { type: 'string' },
  },
});
const iterations = Number(values.iterations);
const generations = Number(values.generations);
const WARMUP = 5;

function percentile(sorted: number[], p: number): number {
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)] ?? Number.NaN;
}

async function time(run: () => unknown, count = iterations, warmup = WARMUP) {
  for (let i = 0; i < warmup; i++) await run();
  const samples: number[] = [];
  for (let i = 0; i < count; i++) {
    const start = performance.now();
    await run();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  return { median: percentile(samples, 50), p95: percentile(samples, 95) };
}

const fmt = (ms: number) => (ms < 10 ? ms.toFixed(2) : ms.toFixed(1));
const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

const machine = {
  cpu: cpus()[0]?.model ?? 'unknown',
  cores: cpus().length,
  memoryGb: Math.round(totalmem() / 1024 ** 3),
  os: `${platform()} ${release()} (${arch()})`,
  node: process.version,
};
console.log(
  `Machine: ${machine.cpu}, ${machine.cores} cores, ${machine.memoryGb} GB, ${machine.os}, Node ${machine.node}\n`,
);

// A cold start generates the dataset once; time it on its own, then repeatedly.
const coldStart = performance.now();
const dataset = generateDataset(DEFAULT_SEED);
const coldMs = performance.now() - coldStart;
const generation = await time(() => generateDataset(DEFAULT_SEED), generations, 1);
console.log(
  `Dataset: ${dataset.employees.length.toLocaleString('en-US')} employee records over 36 months`,
);
console.log(
  `Generation: first run ${fmt(coldMs)} ms; then median ${fmt(generation.median)} ms, p95 ${fmt(generation.p95)} ms (${generations} runs)\n`,
);

const app = createApp({ dataset: () => dataset });
const results = [];
console.log(
  `| Query | Engine median | Engine p95 | HTTP median | HTTP p95 | JSON | gzip |\n| --- | ---: | ---: | ---: | ---: | ---: | ---: |`,
);
for (const { name, search } of QUERIES) {
  const parsed = parseInsightQuery(new URLSearchParams(search));
  if (!parsed.success) throw new Error(`Invalid benchmark query: ${search}`);
  const engine = await time(() => buildInsights(dataset, parsed.query));
  const url = `/api/insights${search ? `?${search}` : ''}`;
  const http = await time(async () => {
    const response = await app.request(url);
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    await response.text();
  });
  const body = await (await app.request(url)).text();
  const size = { json: Buffer.byteLength(body), gzip: gzipSync(body).length };
  results.push({ name, search, engine, http, size });
  console.log(
    `| ${name} | ${fmt(engine.median)} ms | ${fmt(engine.p95)} ms | ${fmt(http.median)} ms | ${fmt(http.p95)} ms | ${kb(size.json)} | ${kb(size.gzip)} |`,
  );
}

if (values.out) {
  writeFileSync(
    values.out,
    `${JSON.stringify(
      {
        date: new Date().toISOString(),
        machine,
        iterations,
        dataset: { employees: dataset.employees.length, coldMs, generation },
        queries: results,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`\nWrote ${values.out}`);
}
