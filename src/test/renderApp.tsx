/**
 * Renders the whole app against the real API running in-process: `fetch` is routed to the
 * Hono app, so component tests exercise the same parsing, aggregation and error paths as
 * production, without a network.
 */
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { createQueryClient } from '../client/api/hooks.ts';
import { App } from '../client/App.tsx';
import { createApp } from '../server/app.ts';

type FetchHandler = (url: string, init?: RequestInit) => Promise<Response>;

const api = createApp();

export const serveApi: FetchHandler = (url, init) => Promise.resolve(api.request(url, init));

export function stubFetch(handler: FetchHandler = serveApi) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    handler(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
      init,
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Renders the app at `url` (path and query string). */
export function renderApp(url = '/', handler?: FetchHandler) {
  window.history.replaceState(null, '', url);
  const fetchMock = stubFetch(handler);
  const queryClient = createQueryClient();
  // Tests assert on the first failure; production retries transient errors.
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retry: false },
  });
  return { ...render(<App queryClient={queryClient} />), fetchMock, queryClient };
}
