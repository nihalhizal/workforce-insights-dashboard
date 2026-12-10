/** Paths and response shapes shared by the API and its browser client. */

export const API_ROUTES = {
  health: '/api/health',
} as const;

export interface HealthResponse {
  status: 'ok';
}

/** Body of every non-2xx JSON response. */
export interface ApiErrorBody {
  error: { code: string; message: string };
}
