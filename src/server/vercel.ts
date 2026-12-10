/**
 * Vercel Function entry: the same Hono API as the Node server, as a Node.js
 * request listener. `npm run build:vercel` bundles this file into
 * `.vercel/output/functions/api.func`.
 *
 * The dataset is generated deterministically from a seed, so every function
 * instance serves identical numbers without any external storage.
 */
import { getRequestListener } from '@hono/node-server';
import { createApp } from './app.ts';
import { SECURITY_HEADERS } from './securityHeaders.ts';

const app = createApp();

export default getRequestListener(async (request) => {
  const response = await app.fetch(request);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(name, value);
  }
  return response;
});
