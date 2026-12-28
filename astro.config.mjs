import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://3d.naufalrf.net',
  server: { host: '127.0.0.1', port: 3007 },
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'never' },
  trailingSlash: 'ignore',
  integrations: [
    {
      name: 'local-pages-api',
      hooks: {
        'astro:config:setup'({ command, injectRoute }) {
          // Static page requests lose their query and headers before middleware.
          if (command === 'dev') {
            injectRoute({
              pattern: '/api/[...path]',
              entrypoint: './src/server/dev.ts',
              prerender: false,
            });
          }
        },
      },
    },
  ],
  vite: { build: { target: 'es2022' } },
});
