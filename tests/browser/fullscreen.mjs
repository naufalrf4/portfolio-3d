import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkSession, launch, load, localContext, profile, sizes } from './browser.mjs';

const toggles = {
  header: '#fullscreen',
  tour: '#tour [data-fullscreen]',
  welcome: '#welcome [data-fullscreen]',
};
const screenshots = process.env.FULLSCREEN_SCREENSHOTS;

// The normal path uses Chromium's native request, exit and fullscreenchange.
function observeDisplay(mode) {
  window.orientationRequests = 0;
  if (screen.orientation?.lock) {
    const lock = screen.orientation.lock.bind(screen.orientation);
    screen.orientation.lock = (...args) => {
      window.orientationRequests++;
      return lock(...args);
    };
  }
  if (mode === 'denied') {
    Element.prototype.requestFullscreen = () =>
      Promise.reject(new DOMException('Fullscreen blocked by embedder', 'NotAllowedError'));
  }
  if (mode === 'unsupported') {
    Object.defineProperty(navigator, 'standalone', { value: false });
    for (const name of ['requestFullscreen', 'webkitRequestFullscreen', 'webkitRequestFullScreen'])
      Object.defineProperty(Element.prototype, name, { value: undefined });
    for (const name of ['fullscreenEnabled', 'webkitFullscreenEnabled'])
      Object.defineProperty(document, name, { value: false });
  }
}

async function checkState(page, active) {
  await page.waitForFunction(
    ({ active, toggles }) =>
      document.fullscreenElement === (active ? document.documentElement : null) &&
      Object.values(toggles).every((selector) => {
        const button = document.querySelector(selector);
        return (
          button &&
          !button.disabled &&
          button.getAttribute('aria-label') === (active ? 'Exit fullscreen' : 'Enter fullscreen')
        );
      }),
    { active, toggles },
    { timeout: 5000 }
  );
}

async function checkTarget(button) {
  await button.waitFor();
  const issue = await button.evaluate((el) => {
    const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
    if (el.offsetWidth < 44 || el.offsetHeight < 44) return 'smaller than 44px';
    if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight)
      return 'outside the viewport';
    for (const x of [left + width * 0.2, left + width * 0.8])
      for (const y of [top + height * 0.2, top + height * 0.8])
        if (!el.contains(document.elementFromPoint(x, y))) return 'covered';
    return null;
  });
  assert.equal(issue, null, button + ' ' + issue);
}

async function checkDialog(page, id, portrait) {
  const dialog = page.locator(id + '[open]');
  await dialog.waitFor();
  const hint = dialog.locator('[data-rotate-hint]');
  assert.equal(await hint.isVisible(), portrait, id + ' rotation guidance');
  if (portrait) assert.match(await hint.innerText(), /landscape|rotate|sideways/i);
  assert.ok(
    await dialog.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth
    ),
    id + ' overflows horizontally'
  );
}

// Chromium forbids resizing its window while fullscreen. Rotate the emulated
// screen and viewport together without closing the dialog or leaving fullscreen.
async function setScreen(page, cdp, width, height) {
  const { isMobile, deviceScaleFactor } = profile(width, height);
  const portrait = width < height;
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    mobile: isMobile,
    width,
    height,
    screenWidth: width,
    screenHeight: height,
    deviceScaleFactor,
    screenOrientation: portrait
      ? { type: 'portraitPrimary', angle: 0 }
      : { type: 'landscapePrimary', angle: 90 },
  });
  await page.waitForFunction(
    ([w, h]) =>
      innerWidth === w &&
      innerHeight === h &&
      screen.orientation.type.startsWith(w < h ? 'portrait' : 'landscape'),
    [width, height]
  );
}

async function exercise(browser, width, height, mode = 'native') {
  const issues = [];
  const context = await localContext(browser, width, height, issues, {
    reducedMotion: 'reduce',
    storageState: { cookies: [], origins: [] },
  });
  try {
    await context.addInitScript(observeDisplay, mode);
    const page = await context.newPage();
    const device = await context.newCDPSession(page);
    const rotating = width === 390;
    await load(page);
    assert.equal(
      (await page.locator('#home-screen-tip').getAttribute('hidden')) === null,
      mode === 'unsupported'
    );
    if (mode === 'unsupported') {
      const manifest = await page.evaluate(async () => {
        const file = await fetch(document.querySelector('link[rel="manifest"]').href);
        const metadata = await file.json();
        const icons = await Promise.all(
          metadata.icons.map(async ({ src }) => {
            const image = new Image();
            image.src = src;
            await image.decode();
            return [image.naturalWidth, image.naturalHeight];
          })
        );
        return { display: metadata.display, orientation: metadata.orientation, icons };
      });
      assert.deepEqual(manifest, {
        display: 'standalone',
        orientation: 'any',
        icons: [
          [192, 192],
          [512, 512],
        ],
      });
    }
    await setScreen(page, device, width, height);
    const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
    const portrait = touch && width < height;
    const capture = async (step) => {
      if (!screenshots) return;
      // page.screenshot() resets external device metrics and reverses rotation.
      const clip = await page.evaluate(() => ({
        x: 0,
        y: 0,
        width: innerWidth,
        height: innerHeight,
        scale: 1 / devicePixelRatio,
      }));
      const { data } = await device.send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        clip,
      });
      const file = join(screenshots, mode + '-' + width + '-' + step + '.png');
      await writeFile(file, Buffer.from(data, 'base64'));
    };
    const activate = async (selector) => {
      const button = page.locator(selector);
      if (touch) await button.tap();
      else await button.press('Enter');
    };
    const toggle = async (selector, active) => {
      const button = page.locator(selector);
      if (mode === 'unsupported') {
        assert.equal(await button.isVisible(), false, selector + ' requires Fullscreen API');
        return;
      }
      await checkTarget(button);
      await activate(selector);
      if (mode === 'denied') {
        const notice = page
          .locator(selector + ' + [data-display-status][role=status]:visible')
          .filter({ hasText: /fullscreen/i });
        await notice.waitFor({ timeout: 3000 });
        await checkState(page, false);
      } else await checkState(page, active);
    };
    assert.equal(await page.evaluate(() => document.fullscreenElement), null);
    if (mode !== 'unsupported') await checkState(page, false);
    await checkDialog(page, '#tour', portrait);
    await capture('tour');
    await toggle(toggles.tour, true);
    if (rotating) {
      await setScreen(page, device, height, width);
      await checkDialog(page, '#tour', false);
      await checkState(page, true);
      await capture('tour-wide');
      await setScreen(page, device, width, height);
      await checkDialog(page, '#tour', true);
    }
    await checkTarget(page.locator('[data-tour-next]'));
    await activate('[data-tour-next]');
    await page.locator('#tour[data-step="2"]').waitFor();
    assert.equal(await page.locator('#tour [data-rotate-hint]').isVisible(), false);
    await activate('[data-tour-skip]');
    await toggle(toggles.header, false);
    await activate('.enter');
    await checkDialog(page, '#welcome', portrait);
    await checkTarget(page.locator('#begin'));
    await capture('welcome');
    await toggle(toggles.welcome, true);
    if (rotating) {
      await setScreen(page, device, height, width);
      await checkDialog(page, '#welcome', false);
      await checkState(page, true);
      await capture('welcome-wide');
    }
    await checkTarget(page.locator('#begin'));
    await activate('#begin');
    await page.locator('#world.roaming canvas[data-area="About"]').waitFor();
    assert.deepEqual(
      await page.evaluate(() => [innerWidth, innerHeight]),
      rotating ? [height, width] : [width, height]
    );
    await capture('play');
    if (await page.locator('#menu').isVisible()) await activate('#menu');
    await activate('#nav a[data-path="/projects"]');
    await page.locator('#panel[data-route="/projects"] .reader:focus').waitFor();
    if (mode === 'native') {
      await checkState(page, true);
      await checkTarget(page.locator('#fullscreen'));
      await capture('reader');
      await page.evaluate(() => document.exitFullscreen());
      await checkState(page, false);
      await toggle(toggles.header, true);
    }
    await activate('.reader-toolbar [data-resume]');
    await page.locator('#world.roaming canvas[data-frames]').waitFor();
    if (mode === 'native') await toggle(toggles.header, false);
    assert.equal(await page.evaluate(() => window.orientationRequests), 0, 'forced rotation');
    assert.deepEqual(issues, []);
    console.log(JSON.stringify({ width, height, mode, portrait, rotating }));
  } finally {
    await context.close();
  }
}

const browser = await launch();
try {
  await checkSession(browser);
  if (screenshots) await mkdir(screenshots, { recursive: true });
  for (const [width, height] of sizes) {
    if (width !== 1440) await exercise(browser, width, height);
  }
  await exercise(browser, 360, 800, 'denied');
  await exercise(browser, 320, 640, 'unsupported');
} finally {
  await browser.close();
}
