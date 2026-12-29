import { evaluateTurn, gateMs } from '../../../packages/contracts/src/arcade.ts';

export function newRun(turn) {
  return { turn, lane: 1, moves: '', progress: 0, finished: false };
}

export function move(run, direction) {
  const lane = run.lane + direction;
  if (run.finished || Math.abs(direction) !== 1 || lane < 0 || lane > 2) return false;
  run.lane = lane;
  return true;
}

// Limit a dropped frame to one short step. A slow device never skips an input
// window, and a last-moment tap counts while the ship is still banking.
export function step(run, elapsedMs) {
  if (run.finished || !Number.isFinite(elapsedMs) || elapsedMs <= 0) return;
  run.progress += Math.min(elapsedMs, 125) / gateMs(run.turn.round);
  if (run.progress < 1 - 1e-9) return;
  run.progress = Math.max(0, run.progress - 1);
  const cube = run.turn.board[run.moves.length];
  run.moves += run.lane;
  // A valid partial submission means the last life was spent on this gate.
  run.finished = Boolean(evaluateTurn(run.turn, run.moves));
  return String(run.lane) === cube ? 'caught' : 'hit';
}
