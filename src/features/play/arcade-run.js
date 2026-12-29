import { move, newRun, queueAction, step } from './arcade-lanes.js';
import { makeTrack } from './arcade-paint.js';
import { alignBoard, interrupted, onInterruption } from './interruptions.js';

const prompts = ['left', 'middle', 'right', 'jump', 'slide'];

export function mountRace(host, turn, signal, cue, submit, updateLives) {
  if (signal.aborted) return;
  const sprint = turn.game === 'sprint';
  host.innerHTML = `
    <div class="rush-goal" id="rush-goal">
      <span>${sprint ? 'Next' : 'Next cube'} <b data-next></b></span>
      <span>Gate <b data-gate></b></span>
    </div>
    <div class="rush-track">
      <canvas aria-label="${sprint ? 'Skyline Sprint running lanes' : 'Packet Rush flight lanes'}"
        aria-keyshortcuts="Space ArrowLeft ArrowRight${sprint ? ' ArrowUp ArrowDown' : ''}"
        aria-describedby="rush-goal rush-help" tabindex="0"></canvas>
      <div class="rush-message" hidden>
        <strong>Paused</strong><span>Press Space or tap Resume</span>
      </div>
    </div>
    <div class="rush-controls">
      <button type="button" data-steer="-1" aria-keyshortcuts="ArrowLeft A">Left</button>
      ${sprint ? '<button type="button" data-action="jump" aria-keyshortcuts="ArrowUp W">Jump</button>' : ''}
      <button type="button" data-run aria-keyshortcuts="Space P">Pause</button>
      ${sprint ? '<button type="button" data-action="slide" aria-keyshortcuts="ArrowDown S">Slide</button>' : ''}
      <button type="button" data-steer="1" aria-keyshortcuts="ArrowRight D">Right</button>
    </div>
    <div id="rush-help">${
      sprint
        ? 'Swipe or use arrow keys. Up jumps, down slides. Your last move counts at the gate.'
        : 'Tap a side or use the arrow keys to catch the cubes. Red gates cost a life.'
    }</div>
    <div class="rush-status" role="status" aria-atomic="true"></div>`;
  const get = (selector) => host.querySelector(selector);
  const canvas = get('canvas');
  const context = canvas.getContext('2d', { alpha: false });
  const track = context && makeTrack(context, sprint);
  if (!track) {
    host.dataset.state = 'unavailable';
    host.innerHTML =
      '<p role="status">This browser cannot draw the course. Try a grid game or a browser with Canvas support.</p>';
    return;
  }
  const run = newRun(turn);
  const button = get('[data-run]');
  const controls = host.querySelectorAll('[data-steer], [data-action]');
  const message = get('.rush-message');
  const status = get('.rush-status');
  let position = run.lane,
    lives = turn.lives,
    gesture,
    frame,
    finishTimer,
    last,
    burst;
  const playing = () => host.dataset.state === 'playing' && !signal.aborted;

  function draw() {
    track.draw(run, position, burst, document.documentElement.classList.contains('still'));
  }

  function announce(feedback = '') {
    const lane = prompts[run.lane];
    const hazard = Number(turn.board[run.moves.length]);
    const next = prompts[hazard];
    const suggested = hazard < 3 ? Math.sign(hazard - run.lane) : next;
    host.dataset.lane = lane;
    for (const control of controls) {
      const { action, steer } = control.dataset;
      if (action) control.setAttribute('aria-pressed', String(run.action === action));
      const input = action || Number(steer);
      control.classList.toggle(
        'suggested',
        !run.finished && input === suggested && input !== run.action
      );
    }
    get('[data-next]').textContent = run.finished ? 'finish' : next;
    get('[data-gate]').textContent =
      Math.min(run.moves.length + 1, turn.board.length) + ' / ' + turn.board.length;
    const ready = run.action ? ` Ready to ${run.action}.` : '';
    status.textContent =
      feedback + (run.finished ? 'Checking your run.' : `Next ${next}. Your lane ${lane}.${ready}`);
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
    const action = run.action;
    const event = step(run, ms);
    if (event) {
      burst = { age: 0, event, lane: run.lane, action };
      cue?.(event === 'caught' ? 'select' : 'impact');
      if (event === 'hit') {
        lives--;
        updateLives?.(lives);
      }
      announce(event === 'caught' ? 'Clear. ' : 'Lost a life. ');
    }
    draw();
    if (run.finished) {
      host.dataset.state = 'submitted';
      button.disabled = true;
      for (const control of controls) control.disabled = true;
      button.textContent = 'Done';
      if (sprint) finishTimer = setTimeout(() => submit(run.moves), 360);
      else submit(run.moves);
    } else frame = requestAnimationFrame(paint);
  }

  function pause() {
    if (!playing()) return;
    cancelAnimationFrame(frame);
    host.dataset.state = 'paused';
    message.hidden = false;
    button.textContent = 'Resume';
    if (document.activeElement?.matches('[data-steer], [data-action]'))
      button.focus({ preventScroll: true });
    gesture = null;
    for (const control of controls) control.disabled = true;
    status.textContent = 'Paused. Press Space or tap Resume.';
  }

  function resume() {
    if (signal.aborted || interrupted() || run.finished) return;
    if (host.dataset.state === 'paused') alignBoard(host);
    host.dataset.state = 'playing';
    button.textContent = 'Pause';
    for (const control of controls) control.disabled = false;
    message.hidden = true;
    last = performance.now();
    announce();
    frame = requestAnimationFrame(paint);
  }

  const toggle = () => (playing() ? pause() : resume());

  function steer(input) {
    if (!playing() || interrupted()) return;
    const accepted = typeof input === 'number' ? move(run, input) : queueAction(run, input);
    if (!accepted) return;
    cue?.(input === 'jump' ? 'jump' : 'slide');
    announce();
  }

  const listen = (target, event, handler) => target.addEventListener(event, handler, { signal });
  listen(button, 'click', toggle);
  for (const control of controls)
    listen(control, 'click', () => steer(control.dataset.action || Number(control.dataset.steer)));
  if (sprint) {
    listen(canvas, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || !playing()) return;
      canvas.setPointerCapture(e.pointerId);
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    listen(canvas, 'pointermove', (e) => {
      if (gesture?.id !== e.pointerId) return;
      const dx = e.clientX - gesture.x;
      const dy = e.clientY - gesture.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      gesture = null;
      steer(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : dy < 0 ? 'jump' : 'slide');
    });
    listen(canvas, 'lostpointercapture', (e) => {
      if (gesture?.id === e.pointerId) gesture = null;
    });
  } else listen(canvas, 'click', (event) => steer(event.offsetX < canvas.clientWidth / 2 ? -1 : 1));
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
    } else if (sprint && ['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(key)) {
      event.preventDefault();
      if (!event.repeat) steer(key === 'ArrowUp' || key === 'KeyW' ? 'jump' : 'slide');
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
      clearTimeout(finishTimer);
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
