import type { APIRoute } from 'astro';
import worker from './worker.js';

export const ALL: APIRoute = ({ request }) =>
  worker.fetch(request, {
    ADMIN_API_URL: import.meta.env.ADMIN_API_URL || '',
    PUBLIC_CURSOR_WS_URL: import.meta.env.PUBLIC_CURSOR_WS_URL || '',
    ENABLE_WRITES: 'false',
  });
