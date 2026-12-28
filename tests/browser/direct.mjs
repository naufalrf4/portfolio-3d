// Measure actual Chromium transfers. Discover chunks by their public runtime
// markers, not Vite's release-specific names or import ordering.
import assert from 'node:assert/strict';
import { metadata } from '../../src/shared/catalog.js';
import { checkSession, launch, localContext, origin } from './browser.mjs';

const routes = [
  '/about',
  '/projects',
  '/projects/monevhub',
  '/overview',
  '/contact',
  '/contact/meeting',
  '/publications',
  '/publications/ink-knot',
  '/services',
  '/links',
  '/ngl',
  '/guestbook',
  '/auth/sign-in',
  '/auth/error',
  '/chat',
  '/cv',
  '/playground/report',
  '/playground/dots',
  '/playground/sensor',
  '/playground',
  '/playground/knot',
];
const interactive = new Set(['/playground', '/playground/knot']);
const gameMedia =
  /^\/assets\/(face\.webp|asphalt(?:-normal|-rough)?\.webp|rooftop\.hdr|sounds\/.*|.*\.(?:glb|ktx2))$/;
const fullTextures = ['asphalt.webp', 'asphalt-normal.webp', 'asphalt-rough.webp'];
const script = /\.(?:m?js|ts)$/;

function requests(page) {
  const scripts = [];
  const paths = new Set();
  page.on('request', (req) => paths.add(new URL(req.url()).pathname));
  page.on('response', (res) => {
    const path = new URL(res.url()).pathname;
    if (res.request().resourceType() !== 'script' && !script.test(path)) return;
    scripts.push(
      res.text().then((text) => ({
        world: text.includes('jumpTarget') && text.includes('jumpsLanded'),
        three: text.includes('__THREE__') || text.includes('THREE.WebGLRenderer:'),
      }))
    );
  });
  return async () => {
    const source = await Promise.all(scripts);
    const bytes = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0];
      const resources = [navigation, ...performance.getEntriesByType('resource')];
      const js = resources.filter(
        (r) => r.initiatorType === 'script' || /\.(?:m?js|ts)$/.test(new URL(r.name).pathname)
      );
      const transfer = (rs) => rs.reduce((sum, r) => sum + r.transferSize, 0);
      return {
        totalBytes: transfer(resources),
        scriptBytes: transfer(js),
        requests: resources.length,
      };
    });
    return {
      ...bytes,
      engine: source.filter((s) => s.world).length,
      three: source.some((s) => s.three),
      models: [...paths].filter((p) => gameMedia.test(p)),
      radio: [...paths].some((p) => p.endsWith('/night-shift.mp3')),
    };
  };
}

async function inspect(context, path, width) {
  const page = await context.newPage();
  const measure = requests(page);
  try {
    const response = await page.goto(origin + path, { waitUntil: 'load' });
    assert.equal(response.status(), 200, path);
    assert.equal(new URL(response.url()).pathname.replace(/\/$/, ''), path);
    await page
      .locator('#panel[data-route="' + path + '"] .reader h1')
      .first()
      .waitFor();
    await page.waitForFunction(() => document.querySelector('#world')?.inert);
    const markup = await response.text();
    const html = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, 'text/html');
      const value = (selector) => doc.querySelector(selector)?.getAttribute('content');
      const data = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);
      return {
        heading: doc.querySelector('#content h1')?.textContent.trim(),
        title: doc.title,
        description: value('meta[name="description"]'),
        poster: doc.querySelector('#world picture img')?.getAttribute('src'),
        image: value('meta[property="og:image"]'),
        canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),
        structured: data.url,
      };
    }, markup);
    const meta = metadata(path);
    assert(html.heading, 'Direct reader requires a heading in the initial HTML for ' + path);
    for (const field of ['title', 'description', 'image', 'poster', 'canonical'])
      assert.equal(html[field], meta[field], path + ' ' + field);
    assert.equal(html.structured, meta.canonical, path + ' structured URL');
    await page.locator('#world picture img').evaluate((img) => img.decode());
    if (interactive.has(path)) await page.locator('.scene.ready canvas').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState('networkidle');
    assert.ok(
      await page.locator('#content').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      path + ' reader overflows at ' + width
    );
    const before = await measure();
    assert.equal(before.engine, 0, path + ' downloaded the city engine');
    assert.deepEqual(before.models, [], path + ' downloaded city media');
    assert.equal(before.three, interactive.has(path), path + ' unexpected Three.js transfer');
    assert.equal(before.radio, false, path + ' loaded audio before activation');
    assert.equal(await page.locator('#world.live').count(), 0, path + ' started a hidden city');
    assert(
      before.scriptBytes > 0 && before.totalBytes >= before.scriptBytes,
      'Missing transfer sizes for ' + path
    );
    const result = { path, width, ...before };
    if (path === '/about' || path === '/projects') {
      const target = path === '/about' ? '.logo' : '.reader-toolbar [data-resume]';
      await page.locator(target).click();
      await page.waitForURL(origin + '/');
      await page.locator('#world.live canvas[data-frames]').waitFor({ timeout: 45000 });
      // Same-document navigation can still report the reader's earlier idle
      // state. Wait for the textures to reach Resource Timing before measuring.
      const compact = width === 390;
      const media = ['face.webp'];
      if (!compact) {
        media.push(...fullTextures);
        const hdr = await page
          .locator('#world canvas')
          .evaluate((el) =>
            Boolean(el.getContext('webgl2').getExtension('EXT_color_buffer_float'))
          );
        if (hdr) media.push('rooftop.hdr');
      }
      await page.waitForFunction((files) => {
        const loaded = new Set(
          performance
            .getEntriesByType('resource')
            .filter((item) => item.transferSize > 0)
            .map((item) => new URL(item.name).pathname)
        );
        return files.every((name) => loaded.has('/assets/' + name));
      }, media);
      const after = await measure();
      assert.equal(after.engine, 1, target + ' must load the engine exactly once');
      assert(
        after.three && after.scriptBytes > before.scriptBytes,
        target + ' must activate 3D on demand'
      );
      assert.equal(await page.locator('#world canvas').count(), 1);
      assert.equal(after.radio, false, 'Entering the studio must not preload the radio');
      assert.deepEqual(after.models.sort(), media.map((name) => '/assets/' + name).sort());
      result.sceneMedia = after.models;
      result.additionalBytes = after.totalBytes - before.totalBytes;
      await page.goBack();
      await page.locator('#panel[data-route="' + path + '"] .reader').waitFor();
      assert(await page.locator('#world').evaluate((el) => el.inert));
      await page.goForward();
      await page.locator('#world.live:not([inert]) canvas[data-frames]').waitFor();
      assert.equal((await measure()).engine, 1, 'History duplicated the engine download');
    }
    return result;
  } finally {
    await page.close();
  }
}

const browser = await launch();
const results = [],
  issues = [];
try {
  await checkSession(browser);
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const ctx = await localContext(browser, width, height, issues, { reducedMotion: 'reduce' });
    try {
      for (const path of routes) results.push(await inspect(ctx, path, width));
    } finally {
      await ctx.close();
    }
  }
  assert.deepEqual(issues, []);
  console.log(JSON.stringify({ browser: browser.version(), ok: true, results }));
} finally {
  await browser.close();
}
