import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const local = new URL(process.env.GAME_ORIGIN || 'http://127.0.0.1:3007');
assert.ok(
  ['127.0.0.1', 'localhost', '[::1]'].includes(local.hostname) &&
    /^https?:$/.test(local.protocol) &&
    !local.username &&
    !local.password,
  'Use a loopback origin'
);
export const origin = local.origin;
export const sizes = [
  [1440, 900],
  [1280, 800],
  [768, 1024],
  [390, 844],
  [360, 800],
  [844, 390],
  [320, 640],
];

export async function launch() {
  const args =
    process.env.USE_NATIVE_GL === '1'
      ? ['--enable-gpu', '--use-angle=gl', '--ozone-platform=x11', '--disable-software-rasterizer']
      : ['--enable-unsafe-swiftshader'];
  return chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, args });
}

export function profile(width, height) {
  const mobile = width <= 820 || height <= 480;
  return {
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    locale: 'en-GB',
    timezoneId: 'America/New_York',
  };
}

// Validate the local snapshot mode before sending any interaction. Only the
// separate offline Worker suite simulates a write-enabled configuration.
export async function checkSession(browser) {
  const context = await browser.newContext();
  try {
    const response = await context.request.get(origin + '/api/session', { maxRedirects: 0 });
    assert.equal(response.status(), 200, 'Start the local Astro or Pages preview first');
    const config = await response.json();
    assert.equal(config.live, false, 'Local runs require writes off');
    assert.equal(config.reads, false, 'Local runs require the built-in portfolio snapshot');
    assert.equal(config.socket, '', 'Use same-browser presence on loopback');
  } finally {
    await context.close();
  }
}

export async function localContext(browser, width, height, issues, options = {}) {
  const context = await browser.newContext({
    ...profile(width, height),
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: 'nau:tour:v1', value: 'done' }] }],
    },
    ...options,
    serviceWorkers: 'block',
  });
  context.setDefaultTimeout(30000);
  await context.route('**/*', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === origin && ['GET', 'HEAD'].includes(req.method())) return route.continue();
    issues.push('Blocked external or mutating request');
    return route.abort();
  });
  await context.routeWebSocket('**/*', (socket) => {
    const url = new URL(socket.url());
    if (url.host === local.host) return socket.connectToServer();
    issues.push('Blocked external socket');
    socket.close();
  });
  context.on('page', (page) => diagnostics(page, issues));
  return context;
}

export async function load(page, path = '/') {
  const response = await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200, path);
  await page.waitForSelector('#world.live canvas[data-frames]', { timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
}

function diagnostics(page, issues) {
  page.on('pageerror', (e) => issues.push(e.message.slice(0, 200)));
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text().slice(0, 190));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) issues.push(r.status() + ' ' + new URL(r.url()).pathname);
  });
}
