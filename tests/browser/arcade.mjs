import assert from 'node:assert/strict';
import { checkSession, launch, localContext, origin, sizes } from './browser.mjs';
import arcade, { checkView } from './checks/arcade.mjs';
import { checkSprint } from './checks/sprint.mjs';

async function recoverModule(page) {
  await page.route(
    (url) =>
      url.origin === origin &&
      /\/(?:_astro\/session\.[^/]+|src\/features\/play\/session)\.js$/.test(url.pathname),
    (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: 'throw new Error("Test module unavailable")',
      }),
    { times: 1 }
  );
  await page.goto(origin + '/playground');
  await page.locator('[data-arcade] [role=alert]').waitFor();
  assert.equal(await page.locator('[data-arcade] form').count(), 0);
  await page.getByRole('button', { name: 'Reload arcade' }).press('Enter');
  await page
    .locator('[data-leaders]')
    .filter({ hasText: /offline practice/i })
    .waitFor();
}

async function checkInterruptions(page) {
  const root = page.locator('[data-arcade]');
  const stage = root.locator('.arc-stage');
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  const activate = (selector) =>
    touch ? page.locator(selector).tap() : page.locator(selector).press('Enter');
  const paused = async () => assert.equal(await stage.getAttribute('data-state'), 'paused');
  const progress = () => stage.locator('.grid-call span').innerText();
  const resume = '[data-grid-resume]';
  // The previous run ended in the Circuit lobby. Enter on a name must never
  // select the submit button that publishes a score.
  const form = root.locator('form');
  await form.evaluate((el) =>
    el.addEventListener(
      'submit',
      (event) => {
        el.dataset.choice = event.submitter?.value;
      },
      { once: true }
    )
  );
  await root.locator('#arc-name').press('Enter');
  assert.equal(await form.getAttribute('data-choice'), 'practice');
  const tiles = () =>
    stage
      .locator('.arc-pads button')
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-pressed')));
  const original = await tiles();
  await page.keyboard.press('1');
  assert.equal(await progress(), '11 taps left');
  await activate('#help');
  await paused();
  await page.keyboard.press('2');
  await stage.locator(resume).evaluate((button) => button.click());
  await paused();
  assert.equal(await progress(), '11 taps left');
  await activate('#help-close');
  await activate(resume);
  assert.equal(await progress(), '11 taps left');
  assert.equal(await stage.locator('.arc-pads :focus').count(), 1);
  await activate('[data-grid-aid]');
  assert.deepEqual(await tiles(), original);
  assert.equal(await progress(), '12 taps left');
  assert.ok(await stage.locator('[data-grid-aid]').isDisabled());
  await activate('[data-quit]');

  await activate('[data-pick=echo]');
  await activate('[value=practice]');
  const note = stage.locator('.arc-pads .lit');
  await note.waitFor();
  const first = await note.innerText();
  await activate('#expand');
  await paused();
  assert.equal(await note.count(), 0);
  await activate('#expand');
  await activate(resume);
  await note.waitFor();
  assert.equal(
    await note.innerText(),
    first,
    'An interrupted sequence must start at the first note'
  );
  await stage.locator('[data-grid-aid]:enabled').waitFor();
  await page.keyboard.press('1');
  assert.equal(await progress(), '1 / 3');
  await activate('[data-grid-aid]');
  assert.equal(await stage.getAttribute('data-state'), 'watching');
  await note.waitFor();
  assert.equal(await note.innerText(), first);
  await activate('[data-quit]');

  await activate('[data-pick=rush]');
  await activate('[value=practice]');
  await stage.locator('canvas').waitFor();
  // Headless Chromium keeps every open tab visible. Exercise the same event and
  // ensure a hidden document cannot restart a run through its controls.
  await stage.evaluate((host) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      host.querySelector('[data-run]').click();
    } finally {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  await paused();
  await activate('[data-run]');
  assert.equal(await stage.getAttribute('data-state'), 'playing');
  await stage.locator('[data-steer="-1"]').press('Space');
  assert.equal(await stage.getAttribute('data-lane'), 'left');
  await activate('[data-quit]');
}

async function checkRotation(page) {
  const portrait = page.viewportSize();
  const root = page.locator('[data-arcade]');
  const stage = root.locator('.arc-stage');
  const resume = async () => {
    await root.locator('.arc-stage[data-state=paused]').waitFor({ timeout: 3000 });
    await stage.locator('[data-run], [data-grid-resume]').tap();
    assert.match(await stage.getAttribute('data-state'), /^(playing|watching)$/);
    await checkView(root);
  };

  for (const game of ['rush', 'echo', 'circuit', 'sprint']) {
    await root.locator('[data-pick=' + game + ']').tap();
    await root.locator('[value=practice]').tap();
    await root.locator('[data-match]:visible').waitFor();
    if (game === 'echo') await stage.locator('.arc-pads .lit').waitFor();
    if (game === 'circuit') await stage.locator('.arc-pads button').first().tap();
    await page.setViewportSize({ width: portrait.height, height: portrait.width });
    if (game === 'circuit' || game === 'echo')
      await stage.locator('[data-grid-resume]:focus').waitFor({ timeout: 3000 });
    await resume();
    // Shorter display, same orientation. Browser chrome must not pause play.
    await page.setViewportSize({ width: 640, height: 320 });
    await checkView(root);
    assert.notEqual(await stage.getAttribute('data-state'), 'paused');
    await page.setViewportSize(portrait);
    await resume();
    if (game === 'circuit') {
      if (await page.evaluate(() => document.fullscreenEnabled)) {
        await page.evaluate(() => document.documentElement.requestFullscreen());
        await resume();
        await page.evaluate(() => document.exitFullscreen());
        await resume();
      }
      assert.equal(await stage.locator('.grid-call span').innerText(), '11 taps left');
    }
    await root.locator('[data-quit]').tap();
  }
}

async function scrollLobby(page) {
  const reader = page.locator('#panel .reader');
  const overflow = await reader.evaluate((el) => el.scrollHeight - el.clientHeight);
  if (overflow < 40) return;
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    const cdp = await page.context().newCDPSession(page);
    try {
      const bounds = await reader.boundingBox();
      const x = bounds.x + bounds.width / 2;
      const y = bounds.y + bounds.height * 0.8;
      const touch = (type, touchPoints) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      await touch('touchStart', [{ x, y }]);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x, y: y - i * 20 }]);
      await touch('touchEnd', []);
    } finally {
      await cdp.detach();
    }
  } else {
    await reader.hover();
    await page.mouse.wheel(0, 120);
  }
  await page.waitForFunction(() => document.querySelector('#panel .reader').scrollTop > 0, null, {
    timeout: 3000,
  });
}

const widths = process.env.BROWSER_WIDTH
  ? [Number(process.env.BROWSER_WIDTH)]
  : [1440, 390, 360, 844];
const viewports = sizes.filter(([width]) => widths.includes(width));
assert.ok(viewports.length, 'Unknown BROWSER_WIDTH');
const browser = await launch();
try {
  await checkSession(browser);
  for (const [width, height] of viewports) {
    const issues = [];
    const context = await localContext(browser, width, height, issues, {
      reducedMotion: width === 360 ? 'reduce' : 'no-preference',
    });
    try {
      const page = await context.newPage();
      if (width === 1440) await recoverModule(page);
      const response = await page.goto(origin + '/playground', { waitUntil: 'domcontentloaded' });
      assert.equal(response.status(), 200);
      await page.locator('#panel[data-route="/playground"]:visible [data-arcade]').waitFor();
      await page.locator('#route-gate').waitFor({ state: 'hidden' });
      await page.evaluate(() => document.fonts.ready);
      await scrollLobby(page);
      const results = await arcade(page, true);
      await checkInterruptions(page);
      if (width === 390 || width === 360) await checkRotation(page);
      const sprint = await checkSprint(page, process.argv.includes('--full-sprint'));
      assert.deepEqual(issues, []);
      console.log(JSON.stringify({ width, height, ...results, sprint }));
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
