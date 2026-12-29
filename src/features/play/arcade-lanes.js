import {
  evaluateTurn,
  gateMs,
  sprintHit,
  sprintMs,
} from '../../../packages/contracts/src/arcade.ts';

export function newRun(turn) {
  return { turn, lane: 1, action: '', moves: '', progress: 0, finished: false };
}

export function move(run, direction) {
  const lane = run.lane + direction;
  if (run.finished || Math.abs(direction) !== 1 || lane < 0 || lane > 2) return false;
  run.lane = lane;
  return true;
}

// Hold the most recent gesture through the next gate. A player can correct an
// early cue without guessing the frame when the runner meets the obstacle.
export function queueAction(run, action) {
  if (run.finished || run.turn.game !== 'sprint' || !['jump', 'slide'].includes(action))
    return false;
  run.action = action;
  return true;
}

// Limit a dropped frame to one short step. A slow device never skips an input
// window, and a last-moment tap counts while the ship is still banking.
export function step(run, elapsedMs) {
  if (run.finished || !Number.isFinite(elapsedMs) || elapsedMs <= 0) return;
  const sprint = run.turn.game === 'sprint';
  const interval = sprint ? sprintMs : gateMs;
  run.progress += Math.min(elapsedMs, 125) / interval(run.turn.round);
  if (run.progress < 1 - 1e-9) return;
  run.progress = Math.max(0, run.progress - 1);
  const hazard = run.turn.board[run.moves.length];
  const digit = run.lane + (run.action === 'jump' ? 3 : run.action === 'slide' ? 6 : 0);
  run.moves += digit;
  run.action = '';
  // A valid partial submission means the last life was spent on this gate.
  run.finished = Boolean(evaluateTurn(run.turn, run.moves));
  const clear = sprint ? sprintHit(hazard, digit) : String(digit) === hazard;
  return clear ? 'caught' : 'hit';
}
