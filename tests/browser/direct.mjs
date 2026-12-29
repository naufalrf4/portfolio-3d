// Measure actual Chromium transfers. Discover chunks by their public runtime
// markers, not Vite's release-specific names or import ordering.
import assert from 'node:assert/strict';
import { metadata, retiredRoutes } from '../../src/shared/catalog.js';
import { checkSession, launch, localContext, origin } from './browser.mjs';

const routes = [
  '/about',
  '/achievements',
  '/projects',
  '/projects/monevhub',
  '/overview',
  '/contact',
  '/contact/meeting',
  '/publications',
  '/services',
  '/links',
  '/ngl',
  '/guestbook',
  '/auth/sign-in',
  '/auth/error',
  '/chat',
  '/cv',
  '/playground',
];
const gameMedia =
  /^\/assets\/(face\.webp|asphalt(?:-normal|-rough)?\.webp|rooftop\.hdr|audio\/.*|.*\.(?:glb|ktx2))$/;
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
      radio: [...paths].some((p) => p.endsWith('/overpass-fm.mp3')),
    };
  };
}

async function inspect(context, path, width) {
  const page = await context.newPage();
  const measure = requests(page);
  const wallWrites = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === '/api/guestbook' && req.method() === 'POST')
      wallWrites.push(req.method());
  });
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
    if (path === '/playground') {
      const arcade = page.locator('[data-arcade]');
      await arcade
        .locator('[data-leaders]')
        .filter({ hasText: /offline practice/i })
        .waitFor();
      assert.deepEqual(
        await arcade
          .locator('[data-pick]')
          .allTextContents()
          .then((labels) => labels.map((label) => label.trim())),
        ['Packet Rush', 'Echo Grid', 'Circuit Flip', 'Skyline Sprint']
      );
      assert.equal(await arcade.locator('[data-pick] svg').count(), 4);
      assert.equal(await arcade.locator('canvas').count(), 0, 'Do not start a game in the lobby');
      assert(await arcade.locator('[value=practice]').isEnabled());
      assert(await arcade.locator('[value=ranked]').isHidden());
    }
    if (path === '/about') {
      await page.locator('[data-portrait]').evaluate((img) => img.decode());
      assert.equal(await page.locator('.profile-actions a[data-path="/cv"]').count(), 1);
    }
    if (path === '/achievements') {
      const photos = page.locator('#award-list .award-photo img');
      assert.equal(await photos.count(), 6);
      await photos.evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
    }
    if (path === '/cv') {
      await page
        .locator('#cv-reader #cv-status')
        .filter({ hasText: /preview is offline/i })
        .waitFor();
      assert.equal(await page.locator('#cv-reader canvas#cv-page').count(), 1);
      assert.equal(
        await page.locator('#cv-reader :is(a,iframe,embed,object), [download]').count(),
        0
      );
      assert(await page.locator('#cv-view').isHidden());
    }
    assert(
      await page.locator('#route-gate').isHidden(),
      'Reduced motion skips the entry animation'
    );
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState('networkidle');
    if (path === '/guestbook') {
      assert.match(await page.locator('#write-note').innerText(), /read only/i);
      assert.equal(await page.locator('#note, #logout, #content form').count(), 0);
      assert.equal(await page.locator('#notes .wall-entry').count(), 6);
    }
    assert.deepEqual(wallWrites, [], 'Anonymous readers must not post guestbook entries');
    assert.ok(
      await page.locator('#content').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      path + ' reader overflows at ' + width
    );
    const before = await measure();
    assert.equal(before.engine, 0, path + ' downloaded the city engine');
    assert.deepEqual(before.models, [], path + ' downloaded city media');
    assert.equal(before.three, false, path + ' unexpected Three.js transfer');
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

// A direct reader is usable during the entry animation, even on a first visit.
async function checkEntry(browser, issues) {
  const context = await localContext(browser, 1280, 800, issues, {
    storageState: { cookies: [], origins: [] },
    reducedMotion: 'no-preference',
  });
  try {
    const page = await context.newPage();
    const gate = page.locator('#route-gate');
    async function enter() {
      await page.goto(origin + '/achievements', { waitUntil: 'domcontentloaded' });
      await gate.waitFor({ timeout: 2500 });
      assert.equal(await gate.getAttribute('data-skill'), 'Scan');
      assert.equal(await gate.locator('strong').textContent(), 'Achievements');
      assert.match(await gate.locator('small').textContent(), /^Nau .+ EARTH-274$/);
      assert.equal(await gate.evaluate((el) => getComputedStyle(el).pointerEvents), 'none');
      assert(await page.locator('#tour').isHidden());
      assert(await page.locator('#award-list').isVisible());
    }
    await enter();
    await gate.waitFor({ state: 'hidden', timeout: 3000 });
    await enter();
    await page.keyboard.press('Tab');
    assert(await gate.isHidden(), 'Keyboard input dismisses the gate');
    await enter();
    const award = page.locator('.award-result').nth(1);
    await award.locator('summary').click();
    assert(
      (await gate.isHidden()) && (await award.locator('.award-report').isVisible()),
      'First tap reaches the result'
    );
    await enter();
    await page.locator('#nav a[data-path="/about"]').evaluate((link) => link.click());
    await page.locator('#panel[data-route="/about"] .reader').waitFor();
    assert(await gate.isHidden(), 'Navigation cancels the previous gate');
    await enter();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gate.waitFor({ state: 'hidden' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert(await gate.isHidden(), 'No gate on a reduced motion deep link');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', {
        value: { saveData: true },
        configurable: true,
      });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert(await gate.isHidden(), 'No gate on a data saver deep link');
    assert(await page.locator('#award-list').isVisible());
  } finally {
    await context.close();
  }
}

const browser = await launch();
const results = [],
  issues = [];
try {
  await checkSession(browser);
  await checkEntry(browser, issues);
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const ctx = await localContext(browser, width, height, issues, { reducedMotion: 'reduce' });
    try {
      if (width === 1440)
        for (const [oldPath, destination] of retiredRoutes) {
          const response = await ctx.request.get(origin + oldPath, { maxRedirects: 0 });
          assert(response.status() >= 300 && response.status() < 400, oldPath);
          assert.equal(new URL(response.headers().location, origin).href, origin + destination);
        }
      for (const path of routes) results.push(await inspect(ctx, path, width));
    } finally {
      await ctx.close();
    }
  }
  assert.deepEqual(issues, []);
  console.log(JSON.stringify({ browser: browser.version(), ok: true, entry: true, results }));
} finally {
  await browser.close();
}
