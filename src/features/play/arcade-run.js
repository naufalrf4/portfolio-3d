import { move, newRun, step, target } from './arcade-lanes.js';
import { makeTrack } from './arcade-paint.js';

const bestKey = 'nauatdev.packet-rush.best';
const laneNames = ['left', 'middle', 'right'];
const sound = { caught: 'select', hit: 'impact', won: 'arrival', lost: 'impact' };

function loadBest() {
  try {
    const value = Number(localStorage.getItem(bestKey));
    if (Number.isSafeInteger(value) && value > 0 && value <= 4200) return value;
  } catch {}
  return 0;
}

export function start(root, context, signal, pilot, cue) {
  const get = (selector) => root.querySelector(selector);
  const listen = (target, event, handler) => target.addEventListener(event, handler, { signal });
  const track = makeTrack(context, pilot);
  const runButton = get('[data-run]');
  const arrows = root.querySelectorAll('[data-steer]');
  const message = get('.rush-message');
  const status = get('.rush-status');
  let best = loadBest();
  let run = newRun();
  let position = 0,
    frame,
    last,
    burst;
  const playing = () => root.dataset.state === 'playing';

  function draw() {
    track.draw(run, position, burst, document.documentElement.classList.contains('still'));
  }

  function update() {
    get('[data-score]').textContent = run.score;
    get('[data-best]').textContent = best;
    get('[data-cubes]').textContent = run.cubes;
    get('[data-chain]').hidden = run.chain < 2;
    get('[data-chain]').textContent = '×' + run.chain;
    get('[data-hull]')
      .querySelectorAll('i')
      .forEach((bar, i) => {
        bar.classList.toggle('spent', i >= run.hull);
      });
    root.dataset.lane = laneNames[run.lane + 1];
    const next = laneNames[run.rows[0].cube + 1];
    if (playing())
      status.textContent = `Next cube ${next}. Lane ${root.dataset.lane}. Cubes ${run.cubes}. Lives ${run.hull}.`;
  }

  function stop(state) {
    cancelAnimationFrame(frame);
    root.dataset.state = state;
    const paused = state === 'paused';
    if (!paused && run.score > best) {
      best = run.score;
      try {
        localStorage.setItem(bestKey, String(best));
      } catch {}
    }
    const title = paused ? 'Run paused' : state === 'won' ? 'Delivery complete' : 'Out of lives';
    const stats = `Cubes ${run.cubes} / ${target} · ${run.score} points`;
    message.querySelector('strong').textContent = title;
    message.querySelector('span').textContent = stats;
    message.hidden = false;
    runButton.textContent = paused ? 'Resume' : 'Run again';
    if (document.activeElement?.hasAttribute('data-steer'))
      runButton.focus({ preventScroll: true });
    for (const arrow of arrows) arrow.disabled = true;
    update();
    status.textContent = title + '. ' + stats;
  }

  function paintFrame(now) {
    if (!playing() || signal.aborted) return;
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    position += (run.lane - position) * (1 - Math.exp(-dt * 19));
    if (burst) {
      burst.age += dt;
      if (burst.age > 0.35) burst = undefined;
    }
    const event = step(run, dt);
    if (event) {
      if (sound[event]) cue?.(sound[event]);
      if (event === 'caught' || event === 'hit') burst = { age: 0, event, lane: run.lane };
      if (event === 'won' || event === 'lost') stop(event);
      else update();
    }
    draw();
    if (playing()) frame = requestAnimationFrame(paintFrame);
  }

  function pause() {
    if (playing()) stop('paused');
  }

  function toggle() {
    if (playing()) return pause();
    if (document.hidden || signal.aborted) return;
    if (root.dataset.state !== 'paused') {
      run = newRun();
      position = 0;
      burst = undefined;
    }
    root.dataset.state = 'playing';
    runButton.textContent = 'Pause';
    for (const arrow of arrows) arrow.disabled = false;
    message.hidden = true;
    last = performance.now();
    update();
    cue?.('start');
    frame = requestAnimationFrame(paintFrame);
  }

  function steer(direction) {
    if (!playing() || !move(run, direction)) return;
    cue?.('slide');
    update();
  }

  listen(runButton, 'click', toggle);
  for (const arrow of arrows) listen(arrow, 'click', () => steer(Number(arrow.dataset.steer)));
  listen(context.canvas, 'click', (event) => {
    if (playing()) steer(event.offsetX < context.canvas.clientWidth / 2 ? -1 : 1);
  });
  listen(root, 'keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    const key = event.code;
    if (key === 'KeyP' || (event.target === context.canvas && ['Space', 'Enter'].includes(key))) {
      event.preventDefault();
      if (!event.repeat) toggle();
      return;
    }
    if (!playing() || !['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(key)) return;
    event.preventDefault();
    if (!event.repeat) steer(key === 'ArrowLeft' || key === 'KeyA' ? -1 : 1);
  });

  listen(document, 'visibilitychange', () => {
    if (document.hidden) pause();
  });
  listen(window, 'blur', pause);
  listen(document, 'focusin', (event) => {
    if (!root.contains(event.target)) pause();
  });
  const visible = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) pause();
  });
  const onResize = () => {
    if (!signal.aborted && track.resize()) draw();
  };
  const size = new ResizeObserver(onResize);
  visible.observe(context.canvas);
  size.observe(context.canvas);
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame);
      visible.disconnect();
      size.disconnect();
    },
    { once: true }
  );
  update();
  onResize();
  runButton.disabled = false;
}
