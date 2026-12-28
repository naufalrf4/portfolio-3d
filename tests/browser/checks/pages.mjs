import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { catalog } from '../../../src/shared/catalog.js';

// Exercise the same built Worker that handles Chromium requests. The caller
// has already replaced outbound fetch with the strict synthetic Admin.
export async function checkPages(root, worker, bindings) {
  const files = new Set(await readdir(root, { recursive: true }));
  const scripts = [...files].filter(
    (name) => name.endsWith('.js') && !name.startsWith('_worker.js')
  );
  assert(scripts.length > 1, 'Missing dynamic application chunks');
  for (const name of scripts) {
    const source = await readFile(join(root, name), 'utf8');
    assert(
      !/GUESTBOOK_SESSION_KEY|ADMIN_API_URL|ENABLE_WRITES|__Host-nau-|\/api\/v1\/public\//.test(
        source
      ),
      'Server-only code in ' + name
    );
  }
  for (const name of [
    '.env',
    'package.json',
    'wrangler.toml',
    'src/server/worker.js',
    'astro.config.mjs',
  ]) {
    assert(!files.has(name), 'Private deployment input: ' + name);
  }
  for (const path of catalog.keys()) {
    const file =
      path === '/' ? 'index.html' : path === '/404' ? '404.html' : path.slice(1) + '/index.html';
    assert(files.has(file), 'Missing generated route ' + path);
    const html = await readFile(join(root, file), 'utf8');
    assert(
      html.includes('rel="canonical"') && html.includes('application/ld+json'),
      'Missing page metadata for ' + path
    );
    assert(
      !html.includes('guestbook_token') && !html.includes('__Host-nau-'),
      'Auth marker in generated page'
    );
    for (const [form] of html.matchAll(/<form\b[^>]*>/gi)) {
      assert(
        /\binert\b/.test(form) && /\bmethod="post"/i.test(form),
        'Form must wait for JS on ' + path
      );
    }
  }

  const local = 'http://127.0.0.1:3007';
  const offline = { ASSETS: bindings.ASSETS };
  const call = (path, env = bindings, init = {}) =>
    worker.fetch(new Request(local + path, init), env);
  const config = await (await call('/api/session', offline)).json();
  assert.equal(config.live, false);
  assert.equal(config.reads, false);
  assert.equal((await call('/api/about', offline)).status, 503);
  const preview = await (await call('/api/session')).json();
  assert.equal(preview.reads, true);
  assert.equal(preview.live, false);
  assert.equal(preview.guestbookReady, false);
  const about = await call('/api/about');
  assert.equal(about.status, 200);
  assert.equal((await about.json()).data.socialLinks[0].platform, 'github');
  const write = await call('/api/contact', bindings, {
    method: 'POST',
    headers: { origin: local, 'content-type': 'application/json' },
    body: '{}',
  });
  assert.equal(write.status, 403);
  assert.equal((await call('/api/about?extra=1')).status, 400);
  for (const path of [
    '/.env',
    '/package.json',
    '/wrangler.toml',
    '/astro.config.mjs',
    '/_worker.js',
    '/api/analytics',
  ]) {
    assert.equal((await call(path)).status, 404, path);
  }
  const redacted = await call('/about?guestbook_token=synthetic');
  assert.equal(redacted.status, 302);
  assert.equal(redacted.headers.get('location'), local + '/about');
  return { html: catalog.size, publicScripts: scripts.length, previewWrites: false };
}
