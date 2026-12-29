import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkSession, launch, load, localContext, sizes } from './browser.mjs';

const canvas = '#world.live canvas[data-frames]';
const counter = '#graphics input[type=checkbox]';
const choice = (name, value) => `#graphics input[name="${name}"][value="${value}"]`;

async function checkPanel(page) {
  await page.locator('#controls #graphics').waitFor();
  assert.equal(await page.locator('#help').getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#help-close:focus').count(), 1);
  const problems = await page.evaluate(() => {
    const panel = document.querySelector('#controls');
    const bounds = panel.getBoundingClientRect();
    const failures = [];
    if (
      bounds.top < 0 ||
      bounds.left < 0 ||
      bounds.bottom > innerHeight ||
      bounds.right > innerWidth
    )
      failures.push('Controls extend past the viewport');
    if (
      panel.scrollWidth > panel.clientWidth + 1 ||
      document.documentElement.scrollWidth > innerWidth
    )
      failures.push('Horizontal overflow');
    const labels = panel.querySelectorAll('#graphics label');
    if (labels.length !== 8) failures.push('Missing graphics controls');
    for (const el of [
      ...labels,
      panel.querySelector('#graphics output'),
      panel.querySelector('#help-close'),
    ]) {
      const b = el.getBoundingClientRect();
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      if (
        !el.contains(hit) ||
        b.left < bounds.left ||
        b.right > bounds.right ||
        b.top < bounds.top ||
        b.bottom > bounds.bottom
      )
        failures.push('Clipped or covered: ' + el.textContent.trim());
      if (el.matches('label') && (b.height < 44 || b.width < 44))
        failures.push('Small tap target: ' + el.textContent.trim());
    }
    return failures;
  });
  assert.deepEqual(problems, []);
}

async function checkPreferences(page, quality, limit, visible) {
  assert.ok(await page.locator(choice('quality', quality)).isChecked());
  assert.ok(await page.locator(choice('limit', limit)).isChecked());
  assert.equal(await page.locator(counter).isChecked(), visible);
  assert.equal(await page.locator('#fps').isVisible(), visible);
  const measured = await page.waitForFunction(
    ({ canvas, quality, limit }) => {
      const d = document.querySelector(canvas)?.dataset;
      if (d?.quality !== quality) return;
      const automatic = d.renderMode === 'economy' ? '30' : '60';
      if (d.fpsLimit !== (limit === 'auto' ? automatic : limit)) return;
      return {
        renderMode: d.renderMode,
        frameMs: d.frameMs,
        fpsLimit: d.fpsLimit,
        label: document.querySelector('#graphics output').textContent,
      };
    },
    { canvas, quality, limit }
  );
  const { renderMode, frameMs, fpsLimit, label } = await measured.jsonValue();
  const labels = { full: 'High', balanced: 'Balanced', lite: 'Saver', economy: 'Low power' };
  const modes = Object.keys(labels);
  assert.ok(modes.includes(renderMode));
  assert.ok(
    modes.indexOf(renderMode) >= modes.indexOf(quality),
    'Exceeded the selected quality ceiling'
  );
  assert.ok(Number.isFinite(Number(frameMs)) && Number(frameMs) >= 0);
  assert.equal(label, labels[renderMode] + ' · ' + fpsLimit + ' FPS target');
}

async function keyboardSelection(page) {
  for (const selector of [choice('quality', 'auto'), choice('limit', 'auto'), counter]) {
    await page.keyboard.press('Tab');
    const input = page.locator(selector);
    assert.ok(
      await input.evaluate((el) => {
        const visible = el.type === 'radio' ? el.nextElementSibling : el.parentElement;
        return el.matches(':focus-visible') && getComputedStyle(visible).outlineStyle !== 'none';
      }),
      'Missing keyboard focus on ' + selector
    );
    await page.keyboard.press(selector === counter ? 'Space' : 'ArrowRight');
  }
}

async function movingSample(page) {
  await page.locator('#world.roaming.free-cursor').waitFor();
  assert.ok(await page.evaluate(() => !document.pointerLockElement));
  const surface = page.locator(canvas);
  await surface.focus();
  const previous = Number(await surface.getAttribute('data-frames'));
  await page.keyboard.down('w');
  try {
    const sample = await page.waitForFunction(
      ({ canvas, previous }) => {
        const d = document.querySelector(canvas)?.dataset;
        const meter = document.getElementById('fps');
        if (
          !d ||
          Number(d.frames) <= previous ||
          !(Number(d.frameMs) > 0) ||
          !/^\d+ FPS$/.test(meter.textContent)
        )
          return;
        const box = meter.getBoundingClientRect();
        return {
          frameMs: Number(d.frameMs),
          fps: parseInt(meter.textContent, 10),
          mode: d.renderMode,
          inside:
            box.left >= 0 &&
            box.right <= innerWidth &&
            box.top >= 0 &&
            box.bottom <= innerHeight &&
            box.width > 0,
        };
      },
      { canvas, previous },
      { timeout: 45000 }
    );
    const result = await sample.jsonValue();
    assert.ok(result.inside, 'FPS meter outside the viewport');
    assert.ok(
      Math.abs(result.fps - 1000 / result.frameMs) <= 1,
      'Meter does not reflect render timing'
    );
    return result;
  } finally {
    await page.keyboard.up('w');
  }
}

async function testViewport(browser, width, height) {
  const issues = [];
  const context = await localContext(browser, width, height, issues);
  try {
    const page = await context.newPage();
    const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
    const press = (selector) =>
      touch ? page.locator(selector).tap() : page.locator(selector).click();
    const capture = async (prefix) => {
      if (!process.env.GRAPHICS_SCREENSHOTS) return;
      await page.screenshot({
        path: join(process.env.GRAPHICS_SCREENSHOTS, `${prefix}-${width}x${height}.png`),
        scale: 'css',
      });
    };
    await load(page);
    if (touch) await press('#help');
    else await page.locator('#help').press('Enter');
    await checkPanel(page);
    await checkPreferences(page, 'auto', 'auto', false);
    if (touch) {
      await press(choice('quality', 'lite'));
      await press(choice('limit', '30'));
      await press('#graphics .meter-toggle');
    } else await keyboardSelection(page);
    await checkPreferences(page, 'lite', '30', true);
    await capture('graphics');
    await page.locator('#explore-room').scrollIntoViewIfNeeded();
    assert.ok(
      await page.evaluate(() =>
        ['#explore-room', '#help-close'].every((selector) => {
          const el = document.querySelector(selector);
          const rect = el.getBoundingClientRect();
          return el.contains(
            document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
          );
        })
      ),
      'Last control and sticky close must stay reachable together'
    );
    if (touch) await press('#help-close');
    else await page.keyboard.press('Escape');
    assert.equal(await page.locator('#help:focus[aria-expanded=false]').count(), 1);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator(canvas).waitFor({ timeout: 45000 });
    await checkPreferences(page, 'lite', '30', true);
    await press('.enter');
    await press('#begin');
    await page.locator('#world.roaming.autowalk.' + (touch ? 'free-cursor' : 'aiming')).waitFor();
    if (!touch) await page.keyboard.press('l');
    await page.locator('#world.roaming.free-cursor').waitFor();
    await page.waitForFunction(() => !document.pointerLockElement);
    await press('#help');
    // The renderer is paused during automatic travel. Changing a control
    // must still announce its new target before the next frame is drawn.
    const status = page.locator('#graphics output');
    await press(choice('quality', 'balanced'));
    assert.equal(await status.textContent(), 'Balanced · 30 FPS target');
    await press(choice('limit', '60'));
    assert.equal(await status.textContent(), 'Balanced · 60 FPS target');
    assert.equal(await page.locator('#world.autowalk').count(), 1);
    await press('#help-close');
    await checkPreferences(page, 'balanced', '60', true);
    const sample = await movingSample(page);
    await press('#help');
    await checkPanel(page);
    await capture('graphics-play');
    if (!touch) {
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowRight');
      await checkPreferences(page, 'full', '60', true);
    }
    for (const selector of [choice('quality', 'auto'), choice('limit', 'auto'), counter])
      await press(selector);
    await checkPreferences(page, 'auto', 'auto', false);
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('nau:graphics:v1'))),
      { quality: 'auto', limit: 'auto', counter: false }
    );
    await press('#browse-2d');
    await page.locator('#world:not(.live) .enable-3d').waitFor();
    assert.equal(await page.locator('#world .role-work:focus').count(), 1);
    assert.equal(await page.locator('#world canvas[data-frames]').count(), 0);
    assert.equal(await page.locator('#fps').isVisible(), false);
    await press('#help');
    await press('#replay-tour');
    const intro = page.locator('#tour[open] [data-tour-slide]:visible');
    await intro.locator('.tour-light').waitFor();
    assert.equal(await intro.locator('p:visible').count(), 1);
    assert.match(await intro.innerText(), /in 2D\..*projects or Enable 3D/i);
    await press('[data-tour-skip]');
    if (width === 390) {
      await page.reload();
      await page.locator('#world:not(.live) .enable-3d').waitFor();
      assert.equal(
        await page.evaluate(() =>
          performance.getEntriesByType('resource').some((r) => /\/world\.[\w-]+\.js/.test(r.name))
        ),
        false
      );
    }
    await press('.enable-3d');
    await page.locator(canvas).waitFor({ timeout: 30000 });
    assert.equal(await page.locator('#world.live.offline').count(), 0);
    assert.equal(await page.locator('#world canvas').count(), 1);
    assert.deepEqual(issues, []);
    console.log(JSON.stringify({ width, height, ...sample }));
  } finally {
    await context.close();
  }
}

const widths = process.env.BROWSER_WIDTH
  ? [Number(process.env.BROWSER_WIDTH)]
  : [1440, 390, 360, 844];
const viewports = sizes.filter(([width]) => widths.includes(width));
assert.ok(viewports.length, 'Unknown BROWSER_WIDTH');
const browser = await launch();
try {
  await checkSession(browser);
  for (const [width, height] of viewports) await testViewport(browser, width, height);
} finally {
  await browser.close();
}
