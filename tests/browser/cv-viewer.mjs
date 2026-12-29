// Read the built Astro route entirely in memory. Never request a real CV or
// connect to a server, even when production bindings are available locally.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { launch, origin, profile, sizes } from './browser.mjs';

const dist = process.env.DIST_DIR || fileURLToPath(new URL('../../dist/', import.meta.url));
const browser = await launch();
const issues = [];

async function inspect(width, height, image) {
  const page = await browser.newPage({
    ...profile(width, height),
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const calls = [];
  const pending = Promise.withResolvers();
  let mode = 'normal';
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => issues.push(error.message));
  page.on('download', () => issues.push('Unexpected file transfer'));
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin && request.method() === 'GET') {
      const { pathname, search } = url;
      if (pathname === '/api/session')
        return route.fulfill({ json: { reads: mode !== 'offline', live: false } });
      if (pathname === '/api/blogs') return route.fulfill({ json: { blogs: [] } });
      if (pathname === '/api/cv') {
        calls.push(search);
        const number = Number(url.searchParams.get('page'));
        if (mode === 'pending') {
          await pending.promise;
          return route.abort();
        }
        return route.fulfill({
          json: {
            page: number,
            total: mode === 'invalid' ? 13 : 2,
            image: mode === 'broken' ? 'iVBORw0KGgo' : image,
            text: 'Sample page ' + number + '\n<b>Plain text only</b>\n' + 'LongLine'.repeat(48),
          },
        });
      }
      if (pathname === '/cv') return route.fulfill({ path: dist + '/cv/index.html' });
      if (/^\/(?:_astro|assets)\/[\w./-]+$/.test(pathname) || pathname === '/favicon.svg')
        return route.fulfill({ path: dist + pathname });
    }
    issues.push('Unexpected network request: ' + url.pathname);
    await route.abort();
  });

  try {
    const pageImage = page.locator('#cv-page');
    const view = page.locator('#cv-view');
    const description = page.locator('#cv-description');
    const control = (key) => page.locator('[data-cv="' + key + '"]');
    await page.goto(origin + '/cv');
    await pageImage.waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('#cv-reader :is(a, iframe, embed, object, img)').count(), 0);
    assert.equal(await page.locator('#cv-count').textContent(), '1 / 2');
    assert.ok(await control('prev').isDisabled());
    assert.deepEqual(
      await pageImage.evaluate((canvas) => [
        canvas.width,
        canvas.height,
        ...canvas.getContext('2d').getImageData(4, 4, 1, 1).data,
      ]),
      [1440, 2036, 22, 45, 77, 255]
    );
    assert.ok(
      await page.evaluate(() => {
        const fits = [...document.querySelectorAll('.reader,#cv-reader,.cv-tools')].every(
          (el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1
        );
        const reachable = [...document.querySelectorAll('[data-cv]:not([hidden])')].every(
          (button) => {
            const { x, y, width, height } = button.getBoundingClientRect();
            return (
              width >= 44 &&
              height >= 44 &&
              button.contains(document.elementFromPoint(x + width / 2, y + height / 2))
            );
          }
        );
        return fits && reachable;
      }),
      'Unreachable CV controls at ' + width
    );

    if (profile(width, height).hasTouch) await control('plus').tap();
    else await control('plus').click();
    assert.ok(await view.evaluate((el) => el.scrollWidth > el.clientWidth));
    if (width === 390) {
      const cdp = await page.context().newCDPSession(page);
      const { x, y } = await view.boundingBox();
      for (const step of [0, 35, 70, 105])
        await cdp.send('Input.dispatchTouchEvent', {
          type: step ? 'touchMove' : 'touchStart',
          touchPoints: [{ x: x + 180, y: y + 270 - step, id: 1 }],
        });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForFunction(() => document.querySelector('#cv-view').scrollTop > 30);
      await cdp.detach();
    }
    if (width === 1440) {
      const start = await view.evaluate((el) => el.scrollLeft);
      const { x, y } = await view.boundingBox();
      await page.mouse.move(x + 220, y + 160);
      await page.mouse.down();
      await page.mouse.move(x + 160, y + 110);
      await page.mouse.up();
      assert.ok(
        await view.evaluate((el, left) => el.scrollTop >= 45 && el.scrollLeft > left, start)
      );
    }
    await view.focus();
    await page.keyboard.press('0');
    assert.ok(await view.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    assert.equal(await control('text').count(), 0);
    assert.equal(await pageImage.getAttribute('aria-describedby'), 'cv-description');
    assert.ok(await description.isHidden());
    assert.equal(await description.locator('b').count(), 0);
    await control('next').click();
    await description.filter({ hasText: 'Sample page 2' }).waitFor({ state: 'attached' });
    assert.ok(await control('next').isDisabled());
    assert.ok(await pageImage.isVisible());
    await control('prev').click();
    await pageImage.waitFor();
    assert.deepEqual(calls, ['?page=1', '?page=2', '?page=1']);
    if (width === 320) {
      await pageImage.evaluate((canvas) => {
        canvas.getContext = () => null;
      });
      await control('next').click();
      await description.filter({ hasText: 'Sample page 2' }).waitFor({ state: 'attached' });
      assert.ok(
        await pageImage.evaluate((el) =>
          getComputedStyle(el).backgroundImage.startsWith('url("data:image/png;')
        )
      );
      assert.ok(await description.isHidden());
    }
    if (width !== 390) return;

    assert.deepEqual(
      await page.evaluate(() => {
        const fire = (el, key) =>
          el.dispatchEvent(
            new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true })
          );
        const view = document.querySelector('#cv-view');
        return [
          fire(view, 's'),
          fire(view, 'p'),
          fire(document.body, 's'),
          fire(document.querySelector('.reader-toolbar a'), 'p'),
          view.dispatchEvent(new Event('contextmenu', { cancelable: true })),
        ];
      }),
      [false, false, true, true, false]
    );
    await page.emulateMedia({ media: 'print' });
    assert.ok(!(await pageImage.isVisible()));
    await page.emulateMedia({ media: 'screen' });
    mode = 'invalid';
    await control('next').click();
    await control('retry').waitFor();
    mode = 'broken';
    await control('retry').click();
    await control('retry').waitFor();
    mode = 'normal';
    await control('retry').click();
    await pageImage.waitFor();
    assert.equal(await page.locator('#cv-count').textContent(), '2 / 2');

    const prior = await pageImage.elementHandle();
    const priorText = await description.elementHandle();
    const leave = async () => {
      await page.locator('.reader-toolbar a[data-path="/publications"]').click();
      await page.locator('#panel[data-route="/publications"]').waitFor();
    };
    await leave();
    assert.equal(await prior.evaluate((canvas) => canvas.width), 0);
    assert.equal(await priorText.textContent(), '');
    await page.goBack();
    await pageImage.waitFor();
    mode = 'pending';
    const inFlight = page.waitForRequest(origin + '/api/cv?page=2');
    await control('next').click();
    await inFlight;
    await leave();
    pending.resolve();
    mode = 'offline';
    await page.goto(origin + '/cv');
    await page.locator('#cv-status').filter({ hasText: 'offline' }).waitFor();
    assert.ok(!(await pageImage.isVisible()));
    assert.equal(calls.length, 8);
  } finally {
    pending.resolve();
    await page.close();
  }
}

try {
  const source = await browser.newPage();
  const image = await source.evaluate(() => {
    const paper = document.createElement('canvas');
    paper.width = 1440;
    paper.height = 2036;
    const ctx = paper.getContext('2d');
    ctx.fillStyle = '#162d4d';
    ctx.fillRect(0, 0, 24, 24);
    return paper.toDataURL().split(',')[1];
  });
  await source.close();
  const devices = [...sizes, [667, 375]];
  for (const [width, height] of devices) await inspect(width, height, image);
  assert.deepEqual(issues, []);
  console.log('CV reader passed at ' + devices.length + ' viewport sizes.');
} finally {
  await browser.close();
}
