import { keepPreviousData, QueryClient, useQuery } from '@tanstack/react-query';
import { API_ROUTES, type InsightsResponse, type MetaResponse } from '@shared/api.ts';
import { insightSearchParams, type InsightQuery } from '@shared/query.ts';
import { ApiError, getJson } from './client.ts';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // The data only changes with a new deployment.
        staleTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) =>
          failureCount < 2 && (!(error instanceof ApiError) || error.isTransient),
      },
    },
  });
}

export function useMeta() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: ({ signal }) => getJson<MetaResponse>(API_ROUTES.meta, signal),
    staleTime: Infinity,
  });
}

export function insightsUrl(query: InsightQuery): string {
  const params = insightSearchParams(query).toString();
  return params ? `${API_ROUTES.insights}?${params}` : API_ROUTES.insights;
}

/**
 * Insights for a query. While new filters load, the previous answer stays on screen
 * (`placeholderData`), so the layout does not jump back to skeletons on every change.
 */
export function useInsights(query: InsightQuery, enabled = true) {
  const url = insightsUrl(query);
  return useQuery({
    queryKey: ['insights', url],
    queryFn: ({ signal }) => getJson<InsightsResponse>(url, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}
