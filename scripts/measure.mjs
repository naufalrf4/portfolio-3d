// Run against a local Pages preview of dist with writes disabled.
// REPORT=/tmp/portfolio-measure.json node scripts/measure.mjs
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { checkSession, launch, localContext, origin, load } from '../tests/browser/browser.mjs';
import { limits, sceneFiles, shell } from './budget.mjs';

const runs = 5;
const reader = '/projects/monevhub';
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
const medians = (samples, keys = Object.keys(samples[0])) =>
  Object.fromEntries(keys.map((key) => [key, median(samples.map((s) => s[key]))]));
const profile = { cpu: 4, latencyMs: 150, downBytesPerSecond: 200000 };
const issues = [];
const browser = await launch();
const report = {
  ok: false,
  origin,
  browser: browser.version(),
  cpu: cpus()[0]?.model,
  profile,
  runs,
  results: [],
  failures: [],
};

function observe(saveData) {
  if (saveData) Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
  const v = (window.vitals = { lcpMs: 0, cls: 0 });
  let start = 0,
    last = 0,
    sum = 0;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      v.lcpMs = Math.round(e.startTime);
      v.lcpElement = e.element?.tagName;
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      if (!start || e.startTime - last >= 1000 || e.startTime - start >= 5000) {
        start = e.startTime;
        sum = 0;
      }
      last = e.startTime;
      sum += e.value;
      v.cls = Math.max(sum, v.cls);
    }
  }).observe({ type: 'layout-shift', buffered: true });
}

function readMetrics(scene) {
  const bytes = { html: 0, js: 0, css: 0, font: 0, images: 0, other: 0, scene: 0 };
  const resources = [
    ...performance.getEntriesByType('navigation'),
    ...performance.getEntriesByType('resource'),
  ];
  let initialJS = 0;
  for (const r of resources) {
    const path = new URL(r.name).pathname;
    const type =
      r.entryType === 'navigation'
        ? 'html'
        : /\.m?js$/.test(path)
          ? 'js'
          : /\.css$/.test(path)
            ? 'css'
            : /\.(woff2?|ttf)$/.test(path)
              ? 'font'
              : /\.(webp|svg|png|jpg)$/.test(path)
                ? 'images'
                : 'other';
    if (scene.includes(path)) bytes.scene += r.transferSize;
    else {
      bytes[type] += r.transferSize;
      if (type === 'js') initialJS += r.encodedBodySize;
    }
  }
  const total = Object.values(bytes).reduce((a, b) => a + b, 0);
  return {
    ...window.vitals,
    devicePixelRatio,
    bytes,
    total,
    initial: total - bytes.scene,
    initialJS,
  };
}

// Synthetic click to first rendered result, reported separately from field INP.
async function scriptedResponses(mobile) {
  const timings = {};
  const frame = () => new Promise(requestAnimationFrame);
  async function measure(name, selector, result) {
    const button = document.querySelector(selector);
    button.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    await frame();
    const start = performance.now();
    button.click();
    while (!document.querySelector(result)) {
      if (performance.now() - start > 4000) throw new Error('No response to ' + name);
      await frame();
    }
    await frame();
    await frame();
    timings[name] = Math.round(performance.now() - start);
  }
  if (mobile) await measure('menu', '#menu', '#nav.open');
  await measure('navigation', '#nav a[data-path="/projects"]', '#panel:not([hidden]) .filters');
  await measure('filter', '[data-filter="Hardware"]', '.archive a[hidden]');
  return timings;
}

async function sample(width, height, path, saveData = false) {
  // A cold visitor sees the tour. The movement benchmark starts after onboarding.
  const context = await localContext(browser, width, height, issues, {
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    const requested = new Set();
    page.on('request', (r) => requested.add(new URL(r.url()).pathname));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: profile.latencyMs,
      downloadThroughput: profile.downBytesPerSecond,
      uploadThroughput: -1,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
    await page.addInitScript(observe, saveData);
    const response = await page.goto(origin + path, { waitUntil: 'load', timeout: 60000 });
    assert.equal(response.status(), 200, path);
    const home = path === '/';
    if (home) await page.locator('#tour[open]').waitFor();
    if (saveData) {
      await page.locator('#tour .tour-light').waitFor();
      // Decline the soundtrack and leave the data saver prompt in place.
      await page.locator('[data-tour-music][aria-pressed=true]').click();
      await page.locator('[data-tour-skip]').click();
    }
    const selector = saveData
      ? '.enable-3d'
      : home
        ? '#world.live canvas[data-frames]'
        : '#panel .reader h1';
    await page.locator(selector).first().waitFor({ timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(300);
    // The same portrait appears on the in-world terminal and some reader routes.
    const assets = new Set(sceneFiles);
    if (!home) assets.delete('/assets/portrait.webp');
    const scene = [...requested].filter((url) => assets.has(url));
    // Initial networkidle can precede the renderer's second wave of textures.
    if (scene.length)
      await page.waitForFunction((paths) => {
        const loaded = new Set(
          performance
            .getEntriesByType('resource')
            .filter((r) => r.transferSize > 0)
            .map((r) => new URL(r.name).pathname)
        );
        return paths.every((path) => loaded.has(path));
      }, scene);
    const result = await page.evaluate(readMetrics, [...assets]);
    if (!home) result.responseMs = await page.evaluate(scriptedResponses, width <= 820);
    assert.ok(result.lcpMs && result.initialJS, 'Missing LCP or resource timing');
    assert.ok(
      [...shell].every((chunk) => requested.has(chunk)),
      'Preview and dist must use the same build'
    );
    if (!home || saveData)
      assert.deepEqual(
        [...requested].filter((url) => assets.has(url)),
        [],
        'Scene requested on reader or Save-Data'
      );
    else
      assert.ok(
        scene.some((url) => url.endsWith('.js')),
        'No lazy scene detected'
      );
    const audio = [...requested].filter((url) => url.endsWith('.mp3'));
    if (home && !saveData && audio.length) {
      assert.deepEqual(audio, ['/assets/audio/overpass-fm.mp3'], 'Only the menu track may start');
      assert.ok(await page.locator('audio').evaluate((track) => !track.paused));
    } else assert.deepEqual(audio, [], 'No media on a cold reader or Save-Data visit');
    return { ...result, sceneRequests: scene.length };
  } finally {
    await context.close();
  }
}

async function frameSample(width, height) {
  // This diagnostic measures rendered frames, independently of the cold CPU/network profile.
  const context = await localContext(browser, width, height, issues);
  try {
    const page = await context.newPage();
    await load(page);
    const state = await page.evaluate(async () => {
      const hero = document.querySelector('#world');
      const canvas = hero.querySelector('canvas');
      const gl = canvas.getContext('webgl2'),
        ext = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
      const modes = [canvas.dataset.renderMode];
      const frames = () => Number(canvas.dataset.frames);
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      const observer = new MutationObserver(() => {
        if (modes.at(-1) !== canvas.dataset.renderMode) modes.push(canvas.dataset.renderMode);
      });
      observer.observe(canvas, { attributes: true, attributeFilter: ['data-render-mode'] });
      await wait(2000);
      // Sample actual movement, even when a software renderer cannot finish the
      // trip in real time. The browser suite separately asserts arrival at About.
      const first = frames();
      const start = performance.now();
      hero.querySelector('.enter').click();
      document.querySelector('#begin').click();
      let reachedAbout;
      do {
        await new Promise(requestAnimationFrame);
        reachedAbout = canvas.dataset.area === 'About' && !hero.matches('.flying, .autowalk');
      } while (!reachedAbout && performance.now() - start < 7000);
      const tripMs = Math.round(performance.now() - start);
      const tripFrames = frames() - first;
      // Count completed scene draws. A 60 Hz rAF loop can present a 30 FPS scene.
      const deltas = [];
      const walkStart = performance.now();
      const beforeWalk = frames();
      let previous = walkStart;
      let rendered = beforeWalk;
      const key = (type, code) =>
        canvas.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
      key('keydown', 'KeyW');
      try {
        let jumpAt = walkStart + 1300;
        while (performance.now() - walkStart < 6000) {
          await new Promise(requestAnimationFrame);
          const now = performance.now();
          if (now >= jumpAt) {
            key('keydown', 'Space');
            key('keyup', 'Space');
            jumpAt += 2100;
          }
          if (frames() !== rendered) {
            deltas.push(now - previous);
            rendered = frames();
            previous = now;
          }
        }
      } finally {
        key('keyup', 'KeyW');
        observer.disconnect();
      }
      const initial = frames();
      const walkMs = Math.round(performance.now() - walkStart);
      deltas.sort((a, b) => a - b);
      const percentile = (p) =>
        deltas.length ? +deltas[Math.ceil(deltas.length * p) - 1].toFixed(1) : null;
      Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      document.querySelector('.next').click();
      await wait(500);
      return {
        renderer,
        modes,
        reachedAbout,
        tripMs,
        tripFrames,
        viewport: [innerWidth, innerHeight],
        buffer: [canvas.width, canvas.height],
        tripFps: +((tripFrames * 1000) / tripMs).toFixed(1),
        active: {
          walkMs,
          draws: initial - beforeWalk,
          fps: +(((initial - beforeWalk) * 1000) / walkMs).toFixed(1),
          medianMs: percentile(0.5),
          p95Ms: percentile(0.95),
        },
        simulatedHiddenFrames: frames() - initial,
      };
    });
    if (!state.tripFrames || !state.active.draws)
      report.failures.push(width + ' no rendered movement');
    if (state.simulatedHiddenFrames) report.failures.push(width + ' rendering while hidden');
    return state;
  } finally {
    await context.close();
  }
}

function save() {
  if (process.env.REPORT) writeFileSync(process.env.REPORT, JSON.stringify(report, null, 2) + '\n');
}
try {
  await checkSession(browser);
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    for (const path of ['/', reader]) {
      const samples = [];
      for (let i = 0; i < runs; i++) samples.push(await sample(width, height, path));
      const values = medians(samples, ['lcpMs', 'cls', 'initialJS', 'initial', 'total']);
      const bytes = medians(samples.map((s) => s.bytes));
      if (path === reader) values.responseMs = medians(samples.map((s) => s.responseMs));
      const label = width + ' ' + path;
      if (values.lcpMs > 2500) report.failures.push(label + ' LCP');
      if (values.cls > 0.1) report.failures.push(label + ' CLS');
      if (values.initialJS > (path === '/' ? limits.homeJS : limits.readerJS))
        report.failures.push(label + ' JS');
      if (path === '/' && values.initial > limits.home)
        report.failures.push(label + ' initial transfer');
      if (bytes.scene > limits.scene) report.failures.push(label + ' scene');
      report.results.push({ width, height, path, median: { ...values, bytes }, samples });
      console.log(JSON.stringify({ width, height, path, ...values, bytes }));
      save();
    }
  }
  report.saveData = await sample(390, 844, '/', true);
  report.frames = await frameSample(1440, 900);
  report.mobileFrames = await frameSample(390, 844);
  assert.deepEqual(issues, []);
  report.ok = !report.failures.length;
  if (!report.ok) process.exitCode = 1;
  console.log(
    JSON.stringify({
      ok: report.ok,
      failures: report.failures,
      saveData: report.saveData,
      frames: report.frames,
      mobileFrames: report.mobileFrames,
    })
  );
} finally {
  save();
  await browser.close();
}
