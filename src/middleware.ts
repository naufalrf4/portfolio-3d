import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  if (import.meta.env.DEV && url.pathname.startsWith('/api/')) {
    const { default: worker } = await import('./server/worker.js');
    return worker.fetch(request, {
      ADMIN_API_URL: import.meta.env.ADMIN_API_URL || '',
      PUBLIC_CURSOR_WS_URL: import.meta.env.PUBLIC_CURSOR_WS_URL || '',
      ENABLE_WRITES: 'false',
    });
  }
  return next();
});
