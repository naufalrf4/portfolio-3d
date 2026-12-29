import {
  games,
  playerAlias,
  rounds,
  runLifetimeMs,
  evaluateTurn,
  boardFor,
  circuitDepth,
  echoLength,
  sprintLength,
  solved,
} from '../../packages/contracts/src/arcade.ts';
import { error, getCookie, json, setCookie } from './proxy.js';

const sessionName = '__Host-nau-arcade';
const validToken = /^[A-Za-z0-9_-]{43}$/;
const id = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const scoreboards = new Set(Object.keys(games).map((game) => 'games/' + game));
export const gameForms = [
  [
    'games/start',
    { source: '/playground', required: ['game', 'alias', 'turnstileToken'], limit: 10 },
  ],
  ['games/turn', { source: '/playground', required: ['id', 'round', 'moves'], limit: 60 }],
];

export function prepareGame(request, route, body) {
  if (route === 'games/start') {
    body.alias = playerAlias(body.alias);
    return !!body.alias && Object.hasOwn(games, body.game) && body.turnstileToken.length <= 2048;
  }
  body.token = getCookie(request, sessionName);
  return (
    validToken.test(body.token) &&
    id.test(body.id) &&
    /^\d$/.test(body.round) &&
    Number(body.round) < rounds &&
    /^[0-8]{1,12}$/.test(body.moves)
  );
}

// Replay optimal moves against each board size once. Keep the Worker bounds
// in sync with the shared rules without maintaining a second scoring formula.
function ceilings(game) {
  const cap = [0];
  let turn = { game, score: 0, streak: 0, lives: 3 };
  for (let round = 0; round < rounds; round++) {
    const board = boardFor(game, round, () => 0);
    let moves = board;
    if (game === 'circuit') moves = '012345678'.slice(0, circuitDepth(round));
    if (game === 'sprint') moves = board.replaceAll('4', '6');
    turn = { game, ...evaluateTurn({ ...turn, board, round }, moves) };
    cap.push(turn.score);
  }
  return cap;
}
const limits = Object.fromEntries(Object.keys(games).map((game) => [game, ceilings(game)]));
function validBoard({ board, game, round, done }) {
  if (typeof board !== 'string') return false;
  if (done) return board === '';
  if (game === 'rush') return round === 0 ? /^1[02]1$/.test(board) : /^[02]1[02]$/.test(board);
  if (game === 'sprint')
    return (
      board.length === sprintLength(round) &&
      /^1[0-4]+$/.test(board) &&
      board.includes('3') &&
      board.includes('4') &&
      !/02|20/.test(board.replace(/[34]/g, ''))
    );
  if (game === 'echo')
    return /^[0-8]+$/.test(board) && board.length === echoLength(round) && !/(.)\1/.test(board);
  return /^[01]{9}$/.test(board) && board !== solved;
}
function validTurn(t, start, body) {
  if (
    !t ||
    typeof t.id !== 'string' ||
    !id.test(t.id) ||
    typeof t.game !== 'string' ||
    !Object.hasOwn(games, t.game)
  )
    return false;
  const { game, score, round, streak, lives, done } = t;
  if (
    ![score, round, streak, lives].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    round > rounds ||
    lives > 3 ||
    streak > (game === 'rush' || game === 'sprint' ? 4 : 0) ||
    score > limits[game][round] ||
    done !== (round === rounds || lives === 0) ||
    !validBoard(t)
  )
    return false;
  return start
    ? game === body.game && round === 0 && streak === 0 && lives === 3
    : t.id === body.id && round === Number(body.round) + 1;
}
export function gameResponse(route, status, payload, body) {
  const data = payload?.data;
  const failed = () =>
    error([400, 403, 409, 429].includes(status) ? status : 503, 'Could not verify this round.');
  if (status !== 200 || payload?.success !== true || !data) return failed();
  if (route !== 'games/start' && route !== 'games/turn') {
    if (!Array.isArray(data.leaders)) return failed();
    const cap = limits[route.split('/')[1]][rounds];
    const leaders = data.leaders.slice(0, 10).flatMap((row) => {
      const alias = typeof row?.alias === 'string' && playerAlias(row.alias);
      if (!alias || !Number.isSafeInteger(row.score) || row.score <= 0 || row.score > cap)
        return [];
      return [{ alias, score: row.score }];
    });
    return json({ leaders });
  }
  const start = route === 'games/start',
    turn = data.turn;
  if (!validTurn(turn, start, body)) return failed();
  const { game, round, score, streak, lives, board, done } = turn;
  const response = json({ turn: { id: turn.id, game, round, score, streak, lives, board, done } });
  if (start) {
    if (typeof data.token !== 'string' || !validToken.test(data.token)) return failed();
    setCookie(response, sessionName, data.token, runLifetimeMs / 1000);
  }
  return response;
}
