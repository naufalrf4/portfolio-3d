import {
  boardFor,
  evaluateTurn,
  games,
  playerAlias,
  rounds,
} from '../../../packages/contracts/src/arcade.ts';
import { challenge, read, send } from '../../services/api.js';
import { instructions } from './arcade.js';
import { mountRace } from './arcade-run.js';
import { mountGrid } from './grid.js';
import { alignBoard, interrupted } from './interruptions.js';

const practiceBoard = (game, round) =>
  boardFor(game, round, (max) => Math.floor(Math.random() * max));
const format = (n) => n.toLocaleString('en-US');

export function startArcade(root, signal, cue, config) {
  const get = (selector) => root.querySelector(selector);
  const lobby = get('[data-lobby]');
  const match = get('[data-match]');
  const quit = get('[data-quit]');
  const stage = get('.arc-stage');
  const form = get('form');
  const nickname = get('#arc-name');
  const notice = get('#arc-status');
  const leaders = get('[data-leaders]');
  const buttons = [...root.querySelectorAll('[data-pick]')];
  const rankedButton = get('[value=ranked]');
  const rankedReady = !!(config.live && config.siteKey);
  rankedButton.hidden = !rankedReady;
  let activity,
    loading = false,
    ranked = false,
    game = 'rush';
  signal.addEventListener('abort', () => activity?.abort(), { once: true });
  function next() {
    activity?.abort();
    activity = new AbortController();
    return activity.signal;
  }
  function lock(on) {
    loading = on;
    nickname.readOnly = on;
    for (const b of root.querySelectorAll('[data-pick],.arc-buttons button')) b.disabled = on;
  }
  async function scoreboard() {
    const active = next();
    if (!config.reads) {
      leaders.textContent = 'Offline practice. Scores stay on this screen.';
      return;
    }
    leaders.textContent = 'Checking scores…';
    try {
      const data = await read('/games/' + game, active);
      if (active.aborted) return;
      const list = document.createElement('ol');
      for (const { alias, score } of data.leaders) {
        const item = document.createElement('li');
        const result = document.createElement('b');
        result.textContent = format(score);
        item.append(alias, result);
        list.append(item);
      }
      leaders.replaceChildren(
        list.childElementCount ? list : 'No scores yet. Finish a ranked run to get on the board.'
      );
    } catch {
      if (!active.aborted) leaders.textContent = 'Scores are offline. Practice is still available.';
    }
  }
  for (const button of buttons)
    button.onclick = () => {
      if (loading || interrupted() || game === button.dataset.pick) return;
      cue?.('select');
      game = root.dataset.game = button.dataset.pick;
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
      get('.arc-instructions strong').textContent = instructions[game].goal;
      get('.arc-instructions span').textContent = instructions[game].controls;
      notice.value = '';
      scoreboard();
    };
  function menu(message = '') {
    activity?.abort();
    stage.replaceChildren();
    match.hidden = quit.hidden = true;
    lobby.hidden = false;
    lock(false);
    notice.value = message;
    if (!interrupted()) {
      nickname.focus({ preventScroll: true });
      alignBoard(root);
    }
    scoreboard();
  }
  quit.onclick = () => menu();
  function message(title, detail, action, click) {
    stage.dataset.state = 'result';
    stage.innerHTML =
      '<div class="arc-result"><strong></strong><p role="status"></p><button type="button"></button></div>';
    stage.querySelector('strong').textContent = title;
    stage.querySelector('p').textContent = detail;
    const button = stage.querySelector('button');
    button.textContent = action;
    button.onclick = () => {
      if (!interrupted() && !signal.aborted) click();
    };
    if (!interrupted()) button.focus({ preventScroll: true });
  }
  function present(turn, previous) {
    const active = next();
    lobby.hidden = true;
    match.hidden = quit.hidden = false;
    quit.textContent = turn.done ? 'Back' : 'End run';
    get('[data-mode]').textContent = games[game];
    get('[data-round]').textContent = Math.min(turn.round + 1, rounds) + ' / ' + rounds;
    get('[data-score]').textContent = format(turn.score);
    get('[data-lives]').textContent = turn.lives;
    for (const [i, mark] of root.querySelectorAll('.arc-rounds i').entries()) {
      mark.classList.toggle('complete', i < turn.round);
      mark.classList.toggle('current', i === turn.round && !turn.done);
    }
    if (turn.done) {
      const info = ranked
        ? turn.score
          ? 'Ranked score recorded.'
          : 'No points this time.'
        : 'Practice only. Scores are not saved.';
      message(
        turn.lives ? 'Run complete' : 'Out of lives',
        nickname.value + ' · ' + format(turn.score) + ' points. ' + info,
        'Back to arcade',
        () => menu(info)
      );
      cue?.(turn.lives ? 'select' : 'impact');
      return;
    }
    const play = () => {
      const submit = (moves) => finish(turn, moves);
      if (game === 'rush' || game === 'sprint')
        mountRace(stage, turn, active, cue, submit, (lives) => {
          get('[data-lives]').textContent = lives;
        });
      else mountGrid(stage, turn, active, cue, submit, !ranked);
      alignBoard(root);
    };
    if (previous) {
      const points = turn.score - previous.score;
      const lost = previous.lives - turn.lives;
      const penalty = lost ? `${lost} ${lost === 1 ? 'life' : 'lives'} lost. ` : '';
      message(
        points ? '+' + format(points) + ' points' : 'Try the next round',
        `${penalty}Round ${turn.round + 1} of ${rounds} · ${ranked ? 'Ranked' : 'Practice'}`,
        'Next round',
        play
      );
      cue?.(points ? 'select' : 'impact');
    } else play();
  }
  async function finish(turn, moves) {
    if (signal.aborted) return;
    const active = next();
    const result = evaluateTurn(turn, moves);
    if (!result) return menu('That run could not be checked. Please start again.');
    if (!ranked) {
      present(
        { ...result, game, board: result.done ? '' : practiceBoard(game, result.round) },
        turn
      );
      return;
    }
    stage.replaceChildren();
    stage.dataset.state = 'checking';
    stage.innerHTML = '<p role="status">Checking this round…</p>';
    try {
      const { turn: updated } = await send(
        '/games/turn',
        { id: turn.id, round: String(turn.round), moves },
        active
      );
      if (!active.aborted) present(updated, turn);
    } catch (err) {
      if (active.aborted) return;
      const expired = [400, 401, 403, 409].includes(err.status);
      message(
        expired ? 'Run ended' : 'Score pending',
        expired
          ? 'This round is no longer valid. Start a new run.'
          : 'The server could not confirm this round. Retry with the same moves.',
        expired ? 'Back to arcade' : 'Retry',
        expired ? () => menu() : () => finish(turn, moves)
      );
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (loading || signal.aborted || interrupted()) return;
    const alias = playerAlias(nickname.value);
    if (!alias) {
      notice.value =
        'Choose a different name. Use letters, numbers, spaces, underscores or hyphens.';
      nickname.focus();
      return;
    }
    nickname.value = alias;
    ranked = rankedReady && e.submitter === rankedButton;
    lock(true);
    if (!ranked) {
      present({ game, round: 0, score: 0, lives: 3, streak: 0, board: practiceBoard(game, 0) });
      return;
    }
    // Verification keeps the lobby visible, so let its score request finish.
    const active = activity.signal;
    notice.value = 'Verifying your run…';
    try {
      const turnstileToken = await challenge(get('.challenge'), 'arcade', active);
      if (active.aborted) return;
      const { turn } = await send('/games/start', { game, alias, turnstileToken }, active);
      if (!active.aborted) present(turn);
    } catch (err) {
      if (active.aborted) return;
      notice.value =
        err.status === 429
          ? 'Too many runs. Try again in a minute.'
          : 'Verification failed. Try again or practice without saving.';
      lock(false);
    }
  };
  if (!rankedReady) get('#arc-hint').textContent = 'Use 2 to 18 characters.';
  scoreboard();
}
