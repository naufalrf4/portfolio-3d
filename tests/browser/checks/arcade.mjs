import assert from 'node:assert/strict';

// Start from the computer's open arcade. Only real controls change the game's state.
export default async function arcade(page) {
  const game = page.locator('[data-arcade]');
  const play = game.locator('[data-run]');
  const track = game.locator('canvas');
  await game.locator('[data-run]:enabled').waitFor();
  assert.equal(await game.getAttribute('data-state'), 'ready');
  assert.equal(
    await game
      .locator('h1')
      .innerText()
      .then((text) => text.toLowerCase()),
    'packet rush'
  );
  await play.press('Enter');
  await game.locator('[data-score]').filter({ hasText: /^100$/ }).waitFor();
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (touch) await game.locator('[data-steer="-1"]').tap();
  else await play.press('ArrowLeft');
  assert.equal(await game.getAttribute('data-lane'), 'left');
  await game.locator('[data-score]').filter({ hasText: /^300$/ }).waitFor();
  await track.press('p');
  assert.equal(await game.getAttribute('data-state'), 'paused');
  assert.equal(await play.innerText().then((text) => text.toLowerCase()), 'resume');
  await track.press('Space');
  if (touch) await game.locator('[data-steer="1"]').tap();
  else await play.press('ArrowRight');
  await game.locator('[data-score]').filter({ hasText: /^600$/ }).waitFor();
  await play.press('Enter');
  assert.equal(await game.getAttribute('data-state'), 'paused');
  assert.equal(await game.getAttribute('data-lane'), 'middle');
  return { touch, cubes: 3, score: 600, paused: true };
}
