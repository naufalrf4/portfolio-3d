import { circuitLimit, flip, noteMs, solved } from '../../../packages/contracts/src/arcade.ts';
import { alignBoard, interrupted, onInterruption } from './interruptions.js';

export function mountGrid(host, turn, signal, cue, submit, practice) {
  if (signal.aborted) return;
  const echo = turn.game === 'echo';
  const limit = echo ? turn.board.length : circuitLimit;
  const help = echo
    ? 'Wait for your turn. Repeat the gold pads in order.'
    : 'Each press flips a cross of tiles. Light all nine.';
  host.innerHTML = `<div class="grid-call"><strong role="status"></strong><span></span>
      ${practice ? `<button type="button" data-grid-aid disabled>${echo ? 'Replay' : 'Undo'}</button>` : ''}
    </div>
    <div class="arc-pads" role="group" aria-label="${echo ? 'Echo pads' : 'Circuit switches'}"></div>
    <button type="button" data-grid-resume hidden>Resume</button>
    <p class="arc-tip">${help} Tap or use keys 1 to 9.</p>`;
  const tray = host.querySelector('.arc-pads');
  const status = host.querySelector('[role=status]');
  const progress = host.querySelector('.grid-call span');
  const resume = host.querySelector('[data-grid-resume]');
  const aid = host.querySelector('[data-grid-aid]');
  let replayOnResume = false;
  let board = turn.board,
    moves = '',
    timer,
    ready = false;
  const pads = Array.from({ length: 9 }, (_, i) => {
    const pad = document.createElement('button');
    pad.type = 'button';
    pad.textContent = String(i + 1);
    pad.setAttribute('aria-keyshortcuts', String(i + 1));
    pad.onclick = () => press(i);
    tray.append(pad);
    return pad;
  });
  function display() {
    for (const [i, pad] of pads.entries())
      pad.setAttribute('aria-pressed', String(board[i] === '1'));
  }
  function count() {
    if (aid) aid.disabled = !ready || (!echo && moves.length === 0);
    progress.textContent = echo
      ? moves.length + ' / ' + limit
      : limit - moves.length + ' taps left';
  }
  function arm() {
    ready = true;
    tray.removeAttribute('aria-disabled');
    host.dataset.state = 'playing';
    status.textContent = echo ? 'Your turn' : 'Light every tile';
    count();
  }
  const flashes = new Map();
  function clearFlashes() {
    for (const id of flashes.values()) clearTimeout(id);
    flashes.clear();
    for (const pad of pads) pad.classList.remove('lit');
  }
  function flash(index) {
    const pad = pads[index];
    clearTimeout(flashes.get(pad));
    pad.classList.add('lit');
    flashes.set(
      pad,
      setTimeout(() => pad.classList.remove('lit'), 180)
    );
  }
  function press(i) {
    if (!ready || signal.aborted || interrupted()) return;
    moves += String(i);
    cue?.('select');
    if (echo) flash(i);
    else {
      board = flip(board, i);
      display();
    }
    count();
    if (moves.length === limit || (!echo && board === solved)) {
      ready = false;
      if (aid) aid.disabled = true;
      host.dataset.state = 'submitted';
      tray.setAttribute('aria-disabled', 'true');
      timer = setTimeout(() => submit(moves), 180);
    }
  }
  function replay(index) {
    if (interrupted()) return pause();
    if (index === limit) return arm();
    const i = Number(board[index]);
    progress.textContent = index + 1 + ' / ' + limit;
    status.textContent = 'Watch · ' + (i + 1);
    pads[i].classList.add('lit');
    cue?.('select');
    timer = setTimeout(
      () => {
        pads[i].classList.remove('lit');
        timer = setTimeout(() => replay(index + 1), 130);
      },
      noteMs(turn.round) - 130
    );
  }
  function watch() {
    clearTimeout(timer);
    ready = false;
    if (aid) aid.disabled = true;
    clearFlashes();
    progress.textContent = '0 / ' + limit;
    status.textContent = 'Watch the sequence';
    host.dataset.state = 'watching';
    tray.setAttribute('aria-disabled', 'true');
    timer = setTimeout(() => replay(0), 520);
  }
  function pause() {
    if (!ready && host.dataset.state !== 'watching') return;
    const padFocused = tray.contains(document.activeElement);
    replayOnResume = host.dataset.state === 'watching';
    clearTimeout(timer);
    ready = false;
    if (aid) aid.disabled = true;
    clearFlashes();
    tray.inert = true;
    host.dataset.state = 'paused';
    status.textContent = 'Paused';
    resume.textContent = replayOnResume ? 'Replay sequence' : 'Resume';
    resume.hidden = false;
    if (padFocused && document.hasFocus() && !interrupted()) resume.focus({ preventScroll: true });
  }
  if (aid)
    aid.addEventListener(
      'click',
      () => {
        if (!ready || interrupted()) return;
        if (echo) {
          moves = '';
          watch();
        } else if (moves.length) {
          // Flipping a switch twice restores the original cross.
          board = flip(board, Number(moves.at(-1)));
          moves = moves.slice(0, -1);
          display();
          count();
        }
        pads[0].focus({ preventScroll: true });
      },
      { signal }
    );
  resume.addEventListener(
    'click',
    () => {
      if (interrupted() || host.dataset.state !== 'paused') return;
      resume.hidden = true;
      tray.inert = false;
      if (replayOnResume) watch();
      else arm();
      pads[0].focus({ preventScroll: true });
      alignBoard(host);
    },
    { signal }
  );
  if (echo) watch();
  else {
    display();
    arm();
  }
  onInterruption(host, signal, pause);
  host.addEventListener(
    'keydown',
    (e) => {
      if (
        !ready ||
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.repeat ||
        !/^[1-9]$/.test(e.key)
      )
        return;
      e.preventDefault();
      press(Number(e.key) - 1);
    },
    { signal }
  );
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timer);
      clearFlashes();
    },
    { once: true }
  );
  if (interrupted()) pause();
  else pads[0].focus({ preventScroll: true });
}
