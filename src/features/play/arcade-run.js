import { move, newRun, step } from './arcade-lanes.js';
import { makeTrack } from './arcade-paint.js';
import { interrupted, onInterruption } from './interruptions.js';

const lanes = ['left', 'middle', 'right'];

export function mountRush(host, turn, signal, cue, submit) {
  if (signal.aborted) return;
  host.innerHTML = `
    <div class="rush-goal" id="rush-goal">
      <span>Next cube <b data-next></b></span>
      <span>Gate <b data-gate></b></span>
    </div>
    <div class="rush-track">
      <canvas aria-label="Packet Rush flight lanes" aria-keyshortcuts="Space ArrowLeft ArrowRight"
        aria-describedby="rush-goal rush-help" tabindex="0"></canvas>
      <div class="rush-message" hidden>
        <strong>Paused</strong><span>Press Space or tap Resume</span>
      </div>
    </div>
    <div class="rush-controls">
      <button type="button" data-steer="-1" aria-keyshortcuts="ArrowLeft A">← Left</button>
      <button type="button" data-run aria-keyshortcuts="Space P">Pause</button>
      <button type="button" data-steer="1" aria-keyshortcuts="ArrowRight D">Right →</button>
    </div>
    <div id="rush-help">Catch the cubes. Red gates cost a life. Steer with ← → or tap either side.</div>
    <div class="rush-status" role="status" aria-atomic="true"></div>`;
  const get = (selector) => host.querySelector(selector);
  const canvas = get('canvas');
  const context = canvas.getContext('2d', { alpha: false });
  const track = context && makeTrack(context);
  if (!track) {
    host.dataset.state = 'unavailable';
    host.innerHTML =
      '<p role="status">This browser cannot draw the course. Try another game or reopen Packet Rush in a browser with Canvas support.</p>';
    return;
  }
  const run = newRun(turn);
  const button = get('[data-run]');
  const arrows = host.querySelectorAll('[data-steer]');
  const message = get('.rush-message');
  const status = get('.rush-status');
  let position = run.lane,
    frame,
    last,
    burst;
  const playing = () => host.dataset.state === 'playing' && !signal.aborted;

  function draw() {
    track.draw(run, position, burst, document.documentElement.classList.contains('still'));
  }

  function announce(feedback = '') {
    const lane = lanes[run.lane];
    const next = run.finished ? null : lanes[turn.board[run.moves.length]];
    host.dataset.lane = lane;
    get('[data-next]').textContent = next ?? 'none';
    get('[data-gate]').textContent =
      Math.min(run.moves.length + 1, turn.board.length) + ' / ' + turn.board.length;
    status.textContent =
      feedback + (next ? 'Next cube ' + next + '. Your lane ' + lane + '.' : 'Checking your run.');
  }

  function paint(now) {
    if (!playing()) return;
    const ms = Math.max(0, now - last);
    last = now;
    position += (run.lane - position) * (1 - Math.exp(-0.019 * ms));
    if (burst) {
      burst.age += ms / 1000;
      if (burst.age > 0.35) burst = undefined;
    }
    const event = step(run, ms);
    if (event) {
      burst = { age: 0, event, lane: run.lane };
      cue?.(event === 'caught' ? 'select' : 'impact');
      announce(event === 'caught' ? 'Caught. ' : 'Lost a life. ');
    }
    draw();
    if (run.finished) {
      host.dataset.state = 'submitted';
      button.disabled = true;
      for (const arrow of arrows) arrow.disabled = true;
      button.textContent = 'Checking';
      submit(run.moves);
    } else frame = requestAnimationFrame(paint);
  }

  function pause() {
    if (!playing()) return;
    cancelAnimationFrame(frame);
    host.dataset.state = 'paused';
    message.hidden = false;
    button.textContent = 'Resume';
    if (document.activeElement?.hasAttribute('data-steer')) button.focus({ preventScroll: true });
    for (const arrow of arrows) arrow.disabled = true;
    status.textContent = 'Paused. Press Space or tap Resume.';
  }

  function resume() {
    if (signal.aborted || interrupted() || run.finished) return;
    host.dataset.state = 'playing';
    button.textContent = 'Pause';
    for (const arrow of arrows) arrow.disabled = false;
    message.hidden = true;
    last = performance.now();
    announce();
    frame = requestAnimationFrame(paint);
  }

  const toggle = () => (playing() ? pause() : resume());

  function steer(direction) {
    if (!playing() || interrupted() || !move(run, direction)) return;
    cue?.('slide');
    announce();
  }

  const listen = (target, event, handler) => target.addEventListener(event, handler, { signal });
  listen(button, 'click', toggle);
  for (const arrow of arrows) listen(arrow, 'click', () => steer(Number(arrow.dataset.steer)));
  listen(canvas, 'click', (event) => steer(event.offsetX < canvas.clientWidth / 2 ? -1 : 1));
  listen(host, 'keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    const key = event.code;
    if ((key === 'Enter' || key === 'Space') && event.target instanceof HTMLButtonElement) {
      if (event.repeat) event.preventDefault();
      return;
    }
    if (key === 'KeyP' || key === 'Space' || (key === 'Enter' && event.target === canvas)) {
      event.preventDefault();
      if (!event.repeat) toggle();
    } else if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(key)) {
      event.preventDefault();
      if (!event.repeat) steer(key === 'ArrowLeft' || key === 'KeyA' ? -1 : 1);
    }
  });

  onInterruption(host, signal, pause);
  const visible = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) pause();
  });
  const resize = () => {
    if (!signal.aborted && track.resize()) draw();
  };
  const size = new ResizeObserver(resize);
  visible.observe(canvas);
  size.observe(canvas);
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame);
      visible.disconnect();
      size.disconnect();
    },
    { once: true }
  );
  resize();
  if (interrupted()) {
    host.dataset.state = 'playing';
    pause();
  } else {
    canvas.focus({ preventScroll: true });
    resume();
  }
}
