import assert from 'node:assert/strict';
import { launch, localContext, origin, checkSession } from './browser.mjs';
import hero from './checks/hero.mjs';

const browser = await launch();
const issues = [],
  results = [];

// The static reader still exposes real destinations, with neither a running
// engine nor a form that could submit before its checks attach.
async function staticReader(width, height) {
  const context = await localContext(browser, width, height, issues, { javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    async function checkStatic(path) {
      await page.waitForLoadState('load');
      const controls = await page
        .locator('form:visible, button:visible')
        .evaluateAll((items) => items.map((el) => el.id || el.className || el.tagName));
      if (controls.length)
        issues.push(
          'Inactive controls without JavaScript at ' +
            width +
            ' ' +
            path +
            ': ' +
            controls.join(', ')
        );
      if (path !== '/') {
        const overlap = await page.locator('.reader').evaluate((reader) => {
          const menu = document.querySelector('.basic-nav').getBoundingClientRect();
          const panel = reader.getBoundingClientRect();
          return Math.min(panel.bottom, menu.bottom) - Math.max(panel.top, menu.top);
        });
        if (overlap > 1)
          issues.push(
            'Static navigation covers ' + Math.round(overlap) + 'px at ' + width + ' ' + path
          );
      }
    }
    const interactive = [];
    page.on('request', (request) => {
      if (['script', 'media', 'xhr', 'fetch'].includes(request.resourceType())) {
        interactive.push(new URL(request.url()).pathname);
      }
    });
    await page.goto(origin + '/');
    await checkStatic('/');
    const links = page.locator('.basic-nav a');
    assert.deepEqual(await links.evaluateAll((items) => items.map((a) => a.getAttribute('href'))), [
      '/',
      '/projects',
      '/playground',
      '/about',
      '/contact',
      '/overview',
    ]);
    for (const path of ['/projects', '/playground', '/about', '/contact']) {
      await page.locator('.basic-nav a[href="' + path + '"]').click();
      await page.locator('#panel[data-route="' + path + '"] #content h1').waitFor();
      const layout = await page.locator('.reader').evaluate(async (el) => {
        await document.fonts.ready;
        return [el.scrollWidth, el.clientWidth];
      });
      assert(layout[0] <= layout[1] + 1, path + ' at ' + width + ': reader ' + layout.join('/'));
      await checkStatic(path);
      if (path === '/playground') {
        assert.match(
          await page.locator('#content').innerText(),
          /Enable JavaScript to play Packet Rush, Echo Grid, Circuit Flip, Skyline Sprint/i
        );
        assert.equal(
          await page.locator('#content canvas, #content a[href^="/playground/"]').count(),
          0
        );
      }
      if (path === '/about') {
        await page.locator('.award-preview a[href="/achievements"]').click();
        await page.locator('#award-list .award-result summary').first().waitFor();
        await checkStatic('/achievements');
        const award = page.locator('.award-result').nth(1);
        await award.locator('summary').click();
        assert(await award.locator('.award-report').isVisible());
        await page.goBack();
        await page.locator('.profile-actions a[href="/cv"]').click();
        await page.locator('#panel[data-route="/cv"] #cv-reader h1').waitFor();
        await checkStatic('/cv');
        assert.match(
          await page.locator('#cv-reader').innerText(),
          /enable JavaScript to read my CV/i
        );
        assert.equal(context.pages().length, 1);
      }
      if (path === '/projects') {
        assert.equal(await page.locator('.award-preview').count(), 0);
        const project = page.locator('.archive a').first();
        const href = await project.getAttribute('href');
        assert.match(href, /^\/projects\/[a-z0-9-]+$/);
        await project.click();
        await page.locator('#panel[data-route="' + href + '"] #content h1').waitFor();
      }
    }
    assert.deepEqual(interactive, []);
    results.push({
      mode: 'no-js',
      width,
      projectLinks: true,
      awards: true,
      arcadeNotice: true,
      formsHidden: true,
    });
  } finally {
    await context.close();
  }
}

// A partially propagated Pages release can serve the new HTML before
// the matching script. Static destinations and retry must be reachable.
async function missingEntry(width, height) {
  const faults = [];
  const context = await localContext(browser, width, height, faults, {
    reducedMotion: width < 600 ? 'reduce' : 'no-preference',
  });
  try {
    const page = await context.newPage();
    const entry = '**/_astro/Portfolio.*.js';
    await page.route(entry, (route) =>
      route.fulfill({ status: 404, contentType: 'text/javascript', body: '' })
    );
    await page.goto(origin + '/');
    const menu = page.locator('#boot-help summary');
    assert.equal(await menu.isVisible(), false);
    await menu.waitFor({ timeout: 10000 });
    await menu.press('Enter');
    const links = page.locator('#boot-help a');
    assert.equal(await links.count(), 7);
    assert(
      await links.evaluateAll((items) =>
        items.every((el) => {
          const box = el.getBoundingClientRect();
          return (
            box.left >= 0 &&
            box.right <= innerWidth &&
            box.bottom <= innerHeight &&
            box.height >= 44
          );
        })
      )
    );
    await page.locator('#boot-help a[href="/projects"]').click();
    await page.locator('#panel[data-route="/projects"] .archive a').first().waitFor();
    await page.unroute(entry);
    await menu.click({ timeout: 10000 });
    await page.locator('#boot-help').getByText('Retry').click();
    await page.locator('#boot-help').waitFor({ state: 'detached' });
    assert.equal(new URL(page.url()).pathname, '/projects');
    assert.equal(
      faults.filter((error) => /^404 \/_astro\/Portfolio\..+\.js$/.test(error)).length,
      2
    );
    assert.deepEqual(
      faults.filter(
        (error) => !/^404 \/_astro\/Portfolio\..+\.js$|^Failed to load resource: .*404/.test(error)
      ),
      []
    );
    results.push({ mode: 'missing-entry', width, retry: true });
  } finally {
    await context.close();
  }
}

try {
  await checkSession(browser);
  await staticReader(1440, 900);
  await staticReader(390, 844);
  await Promise.all([missingEntry(1440, 900), missingEntry(360, 800)]);
  // Hold HDR until the scene responds. A stalled lighting asset must leave
  // the studio navigable with its local lights, even on a cold load.
  const studio = await localContext(browser, 1440, 900, issues);
  const { promise, resolve } = Promise.withResolvers();
  try {
    const page = await studio.newPage();
    await page.route('**/assets/rooftop.hdr', async (route) => {
      await promise;
      await route.continue();
    });
    const loading = Promise.withResolvers();
    await page.route('**/_astro/world.*.js', async (route) => {
      await loading.promise;
      await route.continue();
    });
    const shell = Promise.withResolvers();
    await page.route('**/_astro/Portfolio.*.js', async (route) => {
      await shell.promise;
      await route.continue();
    });
    await page.goto(origin + '/', { waitUntil: 'commit' });
    await page.locator('.enter').waitFor();
    assert.equal(await page.locator('.enter').isDisabled(), true);
    assert.equal(await page.locator('.next').isDisabled(), true);
    shell.resolve();
    await page.waitForLoadState('domcontentloaded');
    await page.locator('.enter').click();
    assert.equal(await page.locator('#welcome').isVisible(), true);
    assert.equal(await page.locator('#begin').isDisabled(), true);
    await page.locator('.cancel-start').click();
    await page.locator('.next').click();
    assert.equal(await page.locator('.callsign strong').textContent(), 'Byte');
    await page.locator('.enter').click();
    assert.equal(await page.locator('#welcome .pilot-tag').textContent(), 'Byte');
    loading.resolve();
    await page.locator('#world.live canvas[data-frames]').waitFor({ timeout: 45000 });
    assert.equal(await page.locator('#begin').isEnabled(), true);
    // Once the world is interactive, allow the pending navigation to settle.
    // Chromium can wait for that navigation when completing a keyboard action.
    resolve();
    await page.locator('.cancel-start').press('Enter');
    await page.locator('#welcome').waitFor({ state: 'hidden' });
    await page.waitForLoadState('networkidle');
    await page.locator('#world.live').waitFor();
    results.push({ mode: 'slow-shell-world-and-hdr', interactive: true });
  } finally {
    resolve();
    await studio.close();
  }
  for (const mode of ['no-webgl', 'save-data']) {
    const context = await localContext(browser, 390, 844, issues, {
      reducedMotion: 'reduce',
      storageState: { cookies: [], origins: [] },
    });
    try {
      const page = await context.newPage();
      await page.addInitScript((mode) => {
        if (mode === 'no-webgl') {
          const get = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
            return /^webgl|experimental-webgl/.test(kind) ? null : get.call(this, kind, ...args);
          };
        } else
          Object.defineProperty(navigator, 'connection', {
            value: { saveData: true },
            configurable: true,
          });
      }, mode);
      await page.goto(origin + '/');
      const prompt = mode === 'save-data' ? '.tour-light' : '.tour-static';
      await page.locator('#tour[open] [data-tour-slide]:visible ' + prompt).waitFor();
      assert.equal(
        await page.locator('#tour[open] [data-tour-slide]:visible p:visible').count(),
        1
      );
      assert.equal(await page.locator('#tour .tour-city').isVisible(), false);
      await page.locator('[data-tour-music]').tap();
      await page.locator('[data-tour-skip]').tap();
      await page.locator('.roles button').first().waitFor();
      if (mode === 'no-webgl') await page.locator('.fallback-profile').waitFor();
      else await page.locator('.enable-3d').waitFor();
      const checks = await page.evaluate(hero, 'fallback');
      assert.deepEqual(checks.failed, []);
      assert(
        await page
          .locator('audio')
          .first()
          .evaluate((el) => el.paused && !el.autoplay)
      );
      await page.locator('.roles button').nth(2).tap();
      assert.equal(await page.locator('.identity p').textContent(), 'Hardware Engineer');
      assert.equal(await page.locator('.callsign strong').textContent(), 'Fuse');
      await page.locator('.role-work').tap();
      await page.locator('.reader:visible').waitFor();
      assert.equal(await page.locator('.archive a:not([hidden])').count(), 3);
      await page.locator('.archive a:not([hidden])').first().tap();
      await page.locator('.cover img').evaluate((img) => img.decode());
      await page.locator('.logo').tap();
      if (mode === 'save-data') {
        assert.equal(await page.locator('#world.live').count(), 0);
        await page.locator('.enable-3d').tap();
        await page.locator('#world.live canvas[data-frames]').waitFor({ timeout: 45000 });
      } else {
        const cv = page.locator('header .cv');
        assert.equal(await cv.getAttribute('href'), '/cv');
        assert.equal(await cv.getAttribute('target'), null);
        assert.equal(await cv.getAttribute('data-path'), '/cv');
        page.on('popup', () => issues.push('CV opened a new tab'));
        page.on('download', () => issues.push('CV started a download'));
        await cv.tap();
        await page.waitForURL(origin + '/cv');
        await page
          .locator('#cv-reader #cv-status')
          .filter({ hasText: /preview is offline/i })
          .waitFor();
        assert.equal(context.pages().length, 1);
        assert(await page.locator('.reader').evaluate((el) => el === document.activeElement));
        assert.equal(
          await page.locator('#cv-reader :is(a,iframe,embed,object), [download]').count(),
          0
        );
        await page.locator('.reader-toolbar [data-resume]').tap();
        await page.locator('#world:not([inert]) .fallback-profile').waitFor();
        await page.locator('#menu').tap();
        await page.locator('#nav a[data-path="/playground"]').tap();
        await page
          .locator('[data-leaders]')
          .filter({ hasText: /offline practice/i })
          .waitFor();
        await page.locator('#arc-name').fill('Test Pilot');
        await page.locator('[value=practice]').tap();
        const track = page.locator('.rush-track canvas');
        assert(
          await track.evaluate((el) => !!el.getContext('2d') && el === document.activeElement)
        );
        await page.keyboard.press('ArrowLeft');
        const stage = page.locator('.arc-stage');
        assert.equal(await stage.getAttribute('data-lane'), 'left');
        const box = await track.boundingBox();
        await page.touchscreen.tap(box.x + box.width * 0.75, box.y + box.height * 0.6);
        assert.equal(await stage.getAttribute('data-lane'), 'middle');
        await page.locator('[data-run]').tap();
        assert.equal(await stage.getAttribute('data-state'), 'paused');
        await page.locator('[data-quit]').tap();
        assert.equal(await track.count(), 0);
        assert(await page.locator('#arc-name').evaluate((el) => el === document.activeElement));
      }
      results.push({ mode, fallbackAssertions: checks.assertions });
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(issues, []);
  console.log(JSON.stringify({ ok: true, results }));
} finally {
  await browser.close();
}
