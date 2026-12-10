// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { ApiErrorBody, InsightsResponse, MetaResponse } from '../shared/api.ts';
import { createApp } from './app.ts';
import { createDataset } from './data/dataset.ts';

describe('API app', () => {
  const app = createApp();

  it('reports health without caching', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('serves metadata', async () => {
    const res = await app.request('/api/meta');
    expect(res.status).toBe(200);
    const body = (await res.json()) as MetaResponse;
    expect(body.defaultPeriod).toEqual({ from: '2025-12', to: '2026-11' });
    expect(res.headers.get('Cache-Control')).toBe('private, max-age=300');
  });

  it('serves insights for the filters in the query string', async () => {
    const res = await app.request(
      '/api/insights?from=2026-01&to=2026-06&department=engineering&breakdown=location',
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as InsightsResponse;
    expect(body.period).toEqual({ from: '2026-01', to: '2026-06' });
    expect(body.trend).toHaveLength(6);
    expect(body.breakdown.dimension).toBe('location');
    expect(body.kpis.current.closingHeadcount).toBeGreaterThan(0);
  });

  it('answers invalid filters with 400 and the offending parameters', async () => {
    const res = await app.request('/api/insights?department=legal&from=2026-01');
    expect(res.status).toBe(400);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = (await res.json()) as ApiErrorBody;
    expect(body.error.code).toBe('invalid_query');
    expect(body.error.issues?.map((i) => i.param)).toContain('department');
  });

  it('answers periods outside the data with 400 out_of_range', async () => {
    const res = await app.request('/api/insights?from=2020-01&to=2020-12');
    expect(res.status).toBe(400);
    const body = (await res.json()) as ApiErrorBody;
    expect(body.error.code).toBe('out_of_range');
    expect(body.error.message).toMatch(/2023-12–2026-11/);
  });

  it('answers unknown API routes with a JSON 404', async () => {
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: 'not_found' } });
  });

  it('hides internal errors behind a generic 500', async () => {
    const onUnexpectedError = vi.fn();
    const broken = createApp({
      // A dataset without months cannot answer anything.
      dataset: () => createDataset({ from: '2026-01', to: '2025-12', employees: [] }),
      onUnexpectedError,
    });
    const res = await broken.request('/api/meta');
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: { code: 'internal', message: 'Something went wrong on our side.' },
    });
    expect(onUnexpectedError).toHaveBeenCalledOnce();
  });
});
