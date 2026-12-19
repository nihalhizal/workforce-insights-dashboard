/**
 * The dashboard state lives in the URL, so every view can be bookmarked and shared, and the
 * browser's back button undoes a filter change.
 */
import { useMemo, useSyncExternalStore } from 'react';
import {
  EMPTY_QUERY,
  insightSearchParams,
  parseInsightQuery,
  type InsightQuery,
  type QueryIssue,
} from '@shared/query.ts';
import { DEFAULT_SORT, parseSort, setSortParam, type Sort } from './sort.ts';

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

interface DashboardState {
  query: InsightQuery;
  sort: Sort;
}

const DEFAULT_STATE: DashboardState = { query: EMPTY_QUERY, sort: DEFAULT_SORT };

/** Reads the whole state; one unreadable part means the default view, with every issue. */
function parseState(search: string): DashboardState & { issues: QueryIssue[] } {
  const params = new URLSearchParams(search);
  const query = parseInsightQuery(params);
  const sort = parseSort(params);
  if (query.success && sort.success) return { query: query.query, sort: sort.sort, issues: [] };
  return {
    ...DEFAULT_STATE,
    issues: [...(query.success ? [] : query.issues), ...(sort.success ? [] : [sort.issue])],
  };
}

function urlFor({ query, sort }: DashboardState): string {
  const params = insightSearchParams(query);
  setSortParam(params, sort);
  const search = params.toString();
  return `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
}

/** Changes part of the state and keeps the rest, adding a browser history entry. */
function navigate(change: Partial<DashboardState>): void {
  const { query, sort } = parseState(window.location.search);
  const url = urlFor({ query, sort, ...change });
  if (url === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
  window.history.pushState(null, '', url);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

const setQuery = (query: InsightQuery) => {
  navigate({ query });
};

const setSort = (sort: Sort) => {
  navigate({ sort });
};

const resetUrl = () => {
  window.history.replaceState(null, '', urlFor(DEFAULT_STATE));
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
};

export interface DashboardQueryState {
  /** The parsed query; the defaults when the URL could not be read. */
  query: InsightQuery;
  /** The breakdown table's order; the default when the URL could not be read. */
  sort: Sort;
  /** Problems with the URL's parameters; empty when it was read cleanly. */
  urlIssues: QueryIssue[];
  /** Navigates to a new query and keeps the sort order, adding a browser history entry. */
  setQuery: (next: InsightQuery) => void;
  /** Changes the sort order and keeps the query, adding a browser history entry. */
  setSort: (next: Sort) => void;
  /** Replaces an unreadable URL with the defaults, without a history entry. */
  resetUrl: () => void;
}

export function useDashboardQuery(): DashboardQueryState {
  const search = useSyncExternalStore(subscribe, getSearch, getSearch);
  const { query, sort, issues } = useMemo(() => parseState(search), [search]);
  return { query, sort, urlIssues: issues, setQuery, setSort, resetUrl };
}
