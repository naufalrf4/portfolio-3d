import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { catalog, metadata, owner, site, structuredData } from '../../src/shared/catalog.js';
import { work } from '../../src/features/portfolio/projects.js';
import { stops } from '../../src/shared/paths.js';
import { currentRoute } from '../../src/client/routes.js';
import { pageName } from '../../src/shared/metrics.js';

test('destinations, project covers and entry metadata resolve without a CMS', () => {
  assert.equal(site, 'https://3d.naufalrf.net');
  for (const stop of stops) assert(catalog.has(stop.path), stop.path);
  for (const [slug] of work) {
    const path = '/projects/' + slug;
    assert(catalog.has(path), path);
    assert.equal(metadata(path).image, site + '/assets/work/' + slug + '.webp');
  }
  const titles = new Set();
  for (const [path] of catalog) {
    const entry = metadata(path),
      data = structuredData(path);
    assert.equal(entry.canonical, site + path);
    assert.equal(data.url, entry.canonical);
    assert.equal(data.name, entry.title);
    assert.equal(data.author.name, owner);
    assert.equal(data.author.alternateName, 'nauatdev');
    assert.equal(data.description, entry.description);
    assert(entry.description.trim());
    assert.equal(data.image, entry.image);
    assert.equal(
      data['@type'],
      path.startsWith('/publications/')
        ? 'TechArticle'
        : path.startsWith('/projects/')
          ? 'CreativeWork'
          : 'WebPage'
    );
    assert.match(entry.poster, /^\/assets\/(?:views\/)?[a-z-]+\.webp$/);
    for (const image of [entry.image, site + entry.poster]) {
      assert.equal(new URL(image).origin, site);
      assert(
        existsSync(new URL('../../public' + new URL(image).pathname, import.meta.url)),
        path + ' missing media'
      );
    }
    titles.add(entry.title);
  }
  assert.equal(titles.size, catalog.size);
});

test('private surfaces and unknown destinations stay out of the public index', () => {
  for (const path of ['/auth/sign-in', '/auth/error', '/chat', '/ngl', '/404']) {
    assert.equal(metadata(path).indexable, false, path);
  }
  for (const path of ['/', '/about', '/projects', '/playground', '/publications', '/contact']) {
    assert.equal(metadata(path).indexable, true, path);
  }
  for (const path of ['/undefined', '/projects/not-published', '/auth/unrecognized']) {
    assert.deepEqual(metadata(path), metadata('/404'));
  }
});

test('legacy entries resolve to clean reader paths and telemetry uses only fixed labels', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'location');
  try {
    for (const [href, path, metric] of [
      ['/index.html', '/', '/'],
      ['/ai-chatbot', '/chat', '/chat'],
      ['/auth/signin', '/auth/sign-in', undefined],
      ['/blogs', '/publications', '/publications'],
      ['/contact/#booking', '/contact/meeting', '/contact/meeting'],
      ['/#guestbook', '/guestbook', '/guestbook'],
      ['/#/playground/knot', '/playground/knot', '/playground/[slug]'],
      ['/projects/monevhub/', '/projects/monevhub', '/projects/[slug]'],
      ['/publications/ink-knot', '/publications/ink-knot', '/publications/[slug]'],
      ['/projects?focus=AI', '/projects?focus=AI', '/projects'],
      ['/contact?ignored=private', '/contact', '/contact'],
    ]) {
      globalThis.location = new URL(href, site);
      assert.equal(currentRoute(), path);
      assert.equal(pageName(currentRoute().split('?')[0]), metric);
    }
  } finally {
    if (before) Object.defineProperty(globalThis, 'location', before);
    else delete globalThis.location;
  }
});
