import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://3d.naufalrf.net',
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'never' },
  trailingSlash: 'ignore',
  vite: { build: { target: 'es2022' } },
});
