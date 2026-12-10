import { Hono } from 'hono';
import { API_ROUTES, type ApiErrorBody, type HealthResponse } from '../shared/api.ts';

export interface AppOptions {
  /** Called for unexpected errors; defaults to `console.error`. */
  onUnexpectedError?: (error: unknown) => void;
}

/** The HTTP API. Runtime entry points (Node server, Vercel Function) wrap this app. */
export function createApp(options: AppOptions = {}) {
  const onUnexpectedError =
    options.onUnexpectedError ??
    ((error: unknown) => {
      console.error(error);
    });
  const app = new Hono();

  app.use('/api/*', async (c, next) => {
    await next();
    // Responses depend on query parameters only; let browsers revalidate rather than guess.
    c.header('Cache-Control', 'no-store');
  });

  app.get(API_ROUTES.health, (c) => c.json<HealthResponse>({ status: 'ok' }));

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
