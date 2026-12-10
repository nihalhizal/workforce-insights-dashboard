/** A small typed fetch wrapper for the API: JSON in, typed errors out. */
import type { ApiErrorBody, ApiErrorCode } from '@shared/api.ts';
import type { QueryIssue } from '@shared/query.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | 'network';
  readonly issues: QueryIssue[];

  constructor(
    status: number,
    code: ApiErrorCode | 'network',
    message: string,
    issues: QueryIssue[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.issues = issues;
  }

  /** Errors worth retrying automatically: the network or the server, not the request. */
  get isTransient(): boolean {
    return this.code === 'network' || this.status >= 500;
  }
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof value.error === 'object'
  );
}

export async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      headers: { Accept: 'application/json' },
      signal: signal ?? null,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, 'network', 'Could not reach the server. Check your connection.');
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (isErrorBody(body)) {
      throw new ApiError(response.status, body.error.code, body.error.message, body.error.issues);
    }
    throw new ApiError(response.status, 'internal', `The server answered ${response.status}.`);
  }
  return body as T;
}
