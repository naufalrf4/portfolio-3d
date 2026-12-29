import { games } from '../../../packages/contracts/src/arcade.ts';

export const instructions = {
  rush: 'Steer through three lanes. Catch the bright cubes and dodge the red gates.',
  echo: 'Watch the pads light up. Tap them in the same order, or press 1 to 9.',
  circuit: 'Light all nine tiles. Each tap flips a tile and its direct neighbors.',
};

const art = {
  rush: '<path d="M-9 87 66 13h23l79 74M32 85l37-64m53 64L86 21M9 56h137M36 28h84M52 5h50" fill="none" stroke="currentColor"/><g fill="currentColor"><path d="m81 18 17 9-17 9-17-9zm-17 12 15 8v17l-15-8zm19 8 15-8v17l-15 8z"/><path d="m49 65 26-7-10 11zm64 0-26-7 10 11z"/></g><path d="M4 34h32l-9 13H0m130-9h30v15h-20" fill="#ff5b76"/>',
  echo: '<g stroke="currentColor" fill="none" stroke-width="2"><path d="M0 40h20l9-19 10 42 8-23h15m36 0h11l10-29 10 44 8-15h23"/><circle cx="80" cy="40" r="31"/><circle cx="80" cy="40" r="24" stroke-dasharray="18 4"/><circle cx="80" cy="40" r="15" fill="#140f2c"/></g><path fill="currentColor" d="m76 30 12 10-12 10z"/>',
  circuit:
    '<g stroke="currentColor" fill="none"><path d="M0 25h17l15 15h96l15-15h17M0 60h25l15-15h80l15 15h25" stroke-width="2"/><path d="M51 11h58v58H51Z" stroke-width="5"/><path d="M53 32h54m-54 16h54M72 13v54m16-54v54"/><path fill="currentColor" d="M74 16h12v14H74zm0 34h12v14H74zM56 34h14v12H56zm34 0h14v12H90z"/></g>',
};

export function arcadeMarkup() {
  return `<div data-arcade data-game="rush">
    <div class="arc-top"><h1>Studio <span>arcade</span></h1><button type="button" data-quit hidden>End run</button></div>
    <noscript><p>Enable JavaScript to play Packet Rush, Echo Grid or Circuit Flip.</p></noscript>
    <div data-lobby inert>
      <div class="cartridges" role="group" aria-label="Choose a game">
      ${Object.entries(games)
        .map(
          ([id, title]) => `<button type="button" data-pick="${id}" aria-pressed="${id === 'rush'}">
        <svg viewBox="0 0 160 80" aria-hidden="true">${art[id]}</svg><span>${title}</span></button>`
        )
        .join('')}</div>
      <div class="arc-columns">
        <form class="arc-setup" method="post" autocomplete="off">
          <p class="arc-instructions" aria-live="polite">${instructions.rush}</p>
          <label for="arc-name">Player name</label>
          <input id="arc-name" name="alias" placeholder="Your nickname" autocomplete="off" minlength="2" maxlength="18" required aria-describedby="arc-hint arc-status">
          <small id="arc-hint">Use 2 to 18 characters. Enter starts practice. Ranked scores can show your name publicly.</small>
          <div class="arc-buttons"><button type="submit" value="practice">Practice</button><button type="submit" value="ranked" hidden>Play ranked</button></div>
          <div class="challenge"></div>
          <output id="arc-status"></output>
        </form>
        <div class="arc-board"><h2>High scores</h2><div data-leaders aria-live="polite"></div></div>
      </div>
    </div>
    <div data-match hidden>
      <div class="arc-score"><span data-mode></span><span>Round <b data-round></b></span><span>Lives <b data-lives></b></span><span>Score <b data-score></b></span></div>
      <div class="arc-stage"></div>
    </div>
  </div>`;
}

export async function mountArcade(main, signal, game, config) {
  const root = main.querySelector('[data-arcade]');
  const lobby = root.querySelector('[data-lobby]');
  try {
    const { startArcade } = await import('./session.js');
    if (signal.aborted) return;
    startArcade(root, signal, game.cue, config);
  } catch {
    if (signal.aborted) return;
    // Failed module imports can remain cached for the lifetime of the document.
    lobby.innerHTML =
      '<div class="arc-result"><p role="alert">The games could not load. Check your connection and try again.</p><button type="button">Reload arcade</button></div>';
    lobby.querySelector('button').addEventListener('click', () => location.reload(), { signal });
  }
  lobby.inert = false;
}
