import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://3d.naufalrf.net',
  server: { host: '127.0.0.1', port: 3007 },
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'never' },
  trailingSlash: 'ignore',
  vite: { build: { target: 'es2022' } },
});
