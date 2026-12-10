/**
 * Bundle report: what the client JavaScript is made of.
 *
 *   npm run bench:bundle
 *   npm run bench:bundle -- --out docs/benchmarks/bundle.json
 *
 * Builds the client twice into a temporary folder: once as shipped, and once
 * with every npm package in its own chunk, so each package's minified and
 * gzipped size can be read directly (not estimated from source maps). "Initial load" is
 * what index.html references (scripts and preloads); the rest loads lazily.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

const { values } = parseArgs({ options: { out: { type: 'string' } } });

// Chunk names become file names, so scoped packages lose their slash.
const packageOf = (id: string) =>
  /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(id)?.[1]?.replace('/', '__') ?? null;

interface ChunkSize {
  name: string;
  minified: number;
  gzip: number;
  initial: boolean;
}

async function buildInto(splitByPackage: boolean): Promise<ChunkSize[]> {
  const outDir = mkdtempSync(join(tmpdir(), 'wid-bundle-'));
  try {
    await build({
      configFile: 'vite.config.ts',
      logLevel: 'silent',
      build: {
        outDir,
        emptyOutDir: true,
        ...(splitByPackage && {
          rolldownOptions: {
            output: {
              // Above the project's own chunk groups, so every package gets its own chunk.
              codeSplitting: { groups: [{ name: (id: string) => packageOf(id), priority: 100 }] },
            },
          },
        }),
      },
    });
    const assets = join(outDir, 'assets');
    const html = readFileSync(join(outDir, 'index.html'), 'utf8');
    return readdirSync(assets)
      .filter((file) => file.endsWith('.js') || file.endsWith('.css'))
      .map((file) => {
        const bytes = readFileSync(join(assets, file));
        // Hashed names look like `name-AbC123.js`; keep the readable part.
        const name = file.endsWith('.css')
          ? 'styles (CSS)'
          : file
              .replace(/-[\w-]{8}\.js$/, '')
              .replace('__', '/')
              .replace(/^index$/, 'application code');
        return {
          name,
          minified: bytes.length,
          gzip: gzipSync(bytes, { level: 9 }).length,
          initial: html.includes(`/assets/${file}`),
        };
      })
      .sort((a, b) => b.gzip - a.gzip);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
const total = (chunks: ChunkSize[], ext: (c: ChunkSize) => boolean) =>
  chunks
    .filter(ext)
    .reduce((sum, c) => ({ minified: sum.minified + c.minified, gzip: sum.gzip + c.gzip }), {
      minified: 0,
      gzip: 0,
    });

const shipped = await buildInto(false);
const byPackage = await buildInto(true);
const isJs = (c: ChunkSize) => c.name !== 'styles (CSS)';

const shippedJs = total(shipped, isJs);
console.log(`Shipped JavaScript: ${kb(shippedJs.minified)} minified, ${kb(shippedJs.gzip)} gzip`);
console.log(`Shipped CSS: ${kb(total(shipped, (c) => !isJs(c)).gzip)} gzip`);
const initialJs = total(shipped, (c) => isJs(c) && c.initial);
console.log(
  `Initial load (before the lazy chart section): ${kb(initialJs.minified)} minified, ${kb(initialJs.gzip)} gzip JavaScript\n`,
);
console.log('| Shipped chunk | Loads | Minified | Gzip |');
console.log('| --- | --- | ---: | ---: |');
for (const chunk of shipped.filter(isJs)) {
  console.log(
    `| ${chunk.name} | ${chunk.initial ? 'first load' : 'lazily'} | ${kb(chunk.minified)} | ${kb(chunk.gzip)} |`,
  );
}
console.log('');
console.log('| Package | Minified | Gzip | Share of JS (gzip) |');
console.log('| --- | ---: | ---: | ---: |');
const splitJs = total(byPackage, isJs);
for (const chunk of byPackage.filter(isJs)) {
  console.log(
    `| ${chunk.name} | ${kb(chunk.minified)} | ${kb(chunk.gzip)} | ${((chunk.gzip / splitJs.gzip) * 100).toFixed(0)}% |`,
  );
}
console.log(
  `\nSplit per package, the parts add up to ${kb(splitJs.gzip)} gzip (separately compressed chunks compress a little worse than one file).`,
);

if (values.out) {
  writeFileSync(
    values.out,
    `${JSON.stringify({ date: new Date().toISOString(), shipped, byPackage }, null, 2)}\n`,
  );
  console.log(`Wrote ${values.out}`);
}
