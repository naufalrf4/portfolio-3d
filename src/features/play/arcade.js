import { target } from './arcade-lanes.js';

export function arcadeMarkup() {
  return `<div data-arcade data-state="ready" role="group" aria-labelledby="arcade-title">
    <div class="rush-title">
      <h1 id="arcade-title">Packet <span>Rush</span></h1>
      <div>Score<b data-score>0</b></div>
      <div>Best<b data-best>0</b></div>
    </div>
    <div class="rush-goal" id="rush-goal">
      <span>Collect <b>${target} cubes</b></span>
      <span>Dodge the <b>gates</b></span>
    </div>
    <div class="rush-track">
      <canvas aria-label="Three-lane flight course. Press Space to start or pause." aria-keyshortcuts="Space ArrowLeft ArrowRight" aria-describedby="rush-goal rush-help" tabindex="0"></canvas>
      <div class="rush-hud" aria-hidden="true">
        <span><b data-cubes>0</b> / ${target}</span>
        <span data-chain hidden></span>
        <span data-hull>Lives <i></i><i></i><i></i></span>
      </div>
      <div class="rush-message" hidden>
        <strong></strong>
        <span></span>
      </div>
      <noscript>Enable JavaScript to play Packet Rush.</noscript>
    </div>
    <div class="rush-controls">
      <button type="button" data-steer="-1" aria-keyshortcuts="ArrowLeft A" disabled>← Left</button>
      <button type="button" data-run aria-keyshortcuts="P" disabled>Start run</button>
      <button type="button" data-steer="1" aria-keyshortcuts="ArrowRight D" disabled>Right →</button>
    </div>
    <div id="rush-help">Use the arrow keys or tap left and right.</div>
    <div class="rush-status" role="status"></div>
  </div>`;
}

export async function mountArcade(main, signal, { pilot, cue } = {}) {
  const root = main.querySelector('[data-arcade]');
  if (!root || signal.aborted) return;
  const game = await import('./arcade-run.js').catch(() => null);
  if (signal.aborted) return;
  const context = root.querySelector('canvas').getContext('2d', { alpha: false });
  if (!game || !context) {
    const note = root.querySelector('.rush-message');
    note.hidden = false;
    note.querySelector('strong').textContent = 'Game unavailable';
    note.querySelector('span').textContent = 'Reload this page to try again.';
    return;
  }
  game.start(root, context, signal, pilot, cue);
}
