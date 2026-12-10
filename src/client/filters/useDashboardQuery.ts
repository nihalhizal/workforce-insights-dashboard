/**
 * The dashboard state lives in the URL, so every view can be bookmarked and shared, and the
 * browser's back button undoes a filter change.
 */
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import {
  EMPTY_QUERY,
  insightSearchParams,
  parseInsightQuery,
  type InsightQuery,
  type QueryIssue,
} from '@shared/query.ts';

const NAVIGATE_EVENT = 'dashboard:navigate';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAVIGATE_EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAVIGATE_EVENT, onChange);
  };
}

const getSearch = () => window.location.search;

export function urlFor(query: InsightQuery): string {
  const params = insightSearchParams(query).toString();
  return `${window.location.pathname}${params ? `?${params}` : ''}${window.location.hash}`;
}

export interface DashboardQueryState {
  /** The parsed query; the defaults when the URL could not be read. */
  query: InsightQuery;
  /** Problems with the URL's parameters; empty when it was read cleanly. */
  urlIssues: QueryIssue[];
  /** Navigates to a new query, adding a browser history entry. */
  setQuery: (next: InsightQuery) => void;
  /** Replaces an unreadable URL with the defaults, without a history entry. */
  resetUrl: () => void;
}

export function useDashboardQuery(): DashboardQueryState {
  const search = useSyncExternalStore(subscribe, getSearch, getSearch);
  const parsed = useMemo(() => parseInsightQuery(new URLSearchParams(search)), [search]);

  const setQuery = useCallback((next: InsightQuery) => {
    const url = urlFor(next);
    if (url === `${window.location.pathname}${window.location.search}${window.location.hash}`)
      return;
    window.history.pushState(null, '', url);
    window.dispatchEvent(new Event(NAVIGATE_EVENT));
  }, []);

  const resetUrl = useCallback(() => {
    window.history.replaceState(null, '', urlFor(EMPTY_QUERY));
    window.dispatchEvent(new Event(NAVIGATE_EVENT));
  }, []);

  return {
    query: parsed.success ? parsed.query : EMPTY_QUERY,
    urlIssues: parsed.success ? [] : parsed.issues,
    setQuery,
    resetUrl,
  };
}
