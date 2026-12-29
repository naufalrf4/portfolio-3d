import { circuitLimit, flip, noteMs, solved } from '../../../packages/contracts/src/arcade.ts';
import { interrupted, onInterruption } from './interruptions.js';

export function mountGrid(host, turn, signal, cue, submit) {
  if (signal.aborted) return;
  const echo = turn.game === 'echo';
  const limit = echo ? turn.board.length : circuitLimit;
  const help = echo
    ? 'Repeat the sequence using the pad numbers.'
    : 'Light every tile. Taps switch adjacent tiles too.';
  host.innerHTML = `<div class="grid-call"><strong role="status"></strong><span></span></div>
    <div class="arc-pads" role="group" aria-label="${echo ? 'Echo pads' : 'Circuit switches'}"></div>
    <button type="button" data-grid-resume hidden>Resume</button>
    <p class="arc-tip">${help} Tap or use keys 1 to 9.</p>`;
  const tray = host.querySelector('.arc-pads');
  const status = host.querySelector('[role=status]');
  const progress = host.querySelector('.grid-call span');
  const resume = host.querySelector('[data-grid-resume]');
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
  function flash(index) {
    const pad = pads[index];
    pad.classList.add('lit');
    const off = setTimeout(() => pad.classList.remove('lit'), 180);
    signal.addEventListener('abort', () => clearTimeout(off), { once: true });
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
    for (const pad of pads) pad.classList.remove('lit');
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
    for (const pad of pads) pad.classList.remove('lit');
    tray.inert = true;
    host.dataset.state = 'paused';
    status.textContent = 'Paused';
    resume.textContent = replayOnResume ? 'Replay sequence' : 'Resume';
    resume.hidden = false;
    if (padFocused && document.hasFocus() && !interrupted()) resume.focus({ preventScroll: true });
  }
  resume.addEventListener(
    'click',
    () => {
      if (interrupted() || host.dataset.state !== 'paused') return;
      resume.hidden = true;
      tray.inert = false;
      if (replayOnResume) watch();
      else arm();
      pads[0].focus({ preventScroll: true });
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
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  if (interrupted()) pause();
  else pads[0].focus({ preventScroll: true });
}
