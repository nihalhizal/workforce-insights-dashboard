import { Hono } from 'hono';
import * as z from 'zod/mini';
import {
  API_ROUTES,
  type ApiErrorBody,
  type HealthResponse,
  type InsightsResponse,
  type MetaResponse,
} from '../shared/api.ts';
import { parseInsightQuery } from '../shared/query.ts';
import type { Dataset } from './data/dataset.ts';
import { getDataset } from './data/generate.ts';
import { buildInsights, buildMeta, PeriodOutOfRangeError } from './insights.ts';

// The shared schemas use Zod's mini build, which has no messages built in. API clients get
// English validation messages; the browser bundle stays without them.
z.config(z.locales.en());

export interface AppOptions {
  /** Defaults to the generated Kestrel Works dataset. */
  dataset?: () => Dataset;
  /** Called for unexpected errors; defaults to `console.error`. */
  onUnexpectedError?: (error: unknown) => void;
}

/** The HTTP API. Runtime entry points (Node server, Vercel Function) wrap this app. */
export function createApp(options: AppOptions = {}) {
  const dataset = options.dataset ?? getDataset;
  const onUnexpectedError =
    options.onUnexpectedError ??
    ((error: unknown) => {
      console.error(error);
    });
  const app = new Hono();

  app.use('/api/*', async (c, next) => {
    await next();
    if (c.res.headers.has('Cache-Control')) return;
    // The data is fixed for the lifetime of a deployment, but a new deployment may change
    // it: browsers keep answers briefly, and TanStack Query caches them in memory anyway.
    if (c.res.ok && c.req.method === 'GET') c.header('Cache-Control', 'private, max-age=300');
    else c.header('Cache-Control', 'no-store');
  });

  app.get(API_ROUTES.health, (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json<HealthResponse>({ status: 'ok' });
  });

  app.get(API_ROUTES.meta, (c) => c.json<MetaResponse>(buildMeta(dataset())));

  app.get(API_ROUTES.insights, (c) => {
    const parsed = parseInsightQuery(new URL(c.req.url).searchParams);
    if (!parsed.success) {
      return c.json<ApiErrorBody>(
        {
          error: {
            code: 'invalid_query',
            message: 'Some filters are not valid.',
            issues: parsed.issues,
          },
        },
        400,
      );
    }
    try {
      return c.json<InsightsResponse>(buildInsights(dataset(), parsed.query));
    } catch (error) {
      if (error instanceof PeriodOutOfRangeError) {
        return c.json<ApiErrorBody>(
          {
            error: {
              code: 'out_of_range',
              message: error.message,
              issues: [{ param: 'from', message: error.message }],
            },
          },
          400,
        );
      }
      throw error;
    }
  });

  app.all('/api/*', (c) =>
    c.json<ApiErrorBody>({ error: { code: 'not_found', message: 'Unknown API route.' } }, 404),
  );

  app.onError((error, c) => {
    onUnexpectedError(error);
    return c.json<ApiErrorBody>(
      { error: { code: 'internal', message: 'Something went wrong on our side.' } },
      500,
    );
  });

  return app;
}
