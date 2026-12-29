import assert from 'node:assert/strict';
import { localContext, load } from '../browser.mjs';

// Two top-level tabs use the real same-origin BroadcastChannel. No hosted
// presence service or synthetic peer snapshots are involved.
export default async function multiplayer(browser, issues) {
  const context = await localContext(browser, 840, 720, issues, { reducedMotion: 'reduce' });
  try {
    const a = await context.newPage(),
      b = await context.newPage();
    const press = (page, sel) => page.locator(sel).press('Enter');
    const state = (page, values) =>
      page.waitForFunction((expected) => {
        const d = document.querySelector('#world canvas').dataset;
        return Object.entries(expected).every(([key, value]) => d[key] === value);
      }, values);
    await Promise.all([load(a), load(b)]);
    await press(b, '.next');
    for (const page of [a, b]) {
      await press(page, '.enter');
      await press(page, '#begin');
      await state(page, { area: 'About', transfer: '', walk: '' });
    }
    await Promise.all([state(a, { players: '1' }), state(b, { players: '1' })]);
    const peer = (page) => page.locator('#crew-list button');
    assert.match(await peer(a).textContent(), /^Byte/);
    assert.match(await peer(b).textContent(), /^Nau/);
    const frame = Number(await a.locator('#world canvas').getAttribute('data-frames'));
    await b.keyboard.press('v');
    await state(b, { wave: 'true' });
    await a.waitForFunction(
      (previous) => Number(document.querySelector('#world canvas').dataset.frames) > previous,
      frame
    );
    await a.keyboard.press('r');
    await state(a, { power: '0' });
    await b.keyboard.press('m');
    await press(b, '[data-mode=ride]');
    await press(b, '.destinations button:has-text("Guestbook")');
    await state(b, { area: 'Guestbook', transfer: '' });
    assert.match(
      await b.locator('.destinations [aria-pressed=true]').textContent(),
      /^04 Guestbook$/
    );
    await state(a, { players: '0' });
    await a.waitForFunction(() =>
      document.querySelector('#crew-list button')?.textContent.includes('Guestbook')
    );
    await press(a, '.online');
    await press(a, '#crew-list button');
    await Promise.all([state(a, { area: 'Guestbook', players: '1' }), state(b, { players: '1' })]);
    assert.match(
      await a.locator('.destinations [aria-pressed=true]').textContent(),
      /^04 Guestbook$/
    );
    await b.close();
    await state(a, { players: '0' });
    return { pilots: ['Nau', 'Byte'], wave: true, power: true, join: 'Guestbook', departed: true };
  } finally {
    await context.close();
  }
}
