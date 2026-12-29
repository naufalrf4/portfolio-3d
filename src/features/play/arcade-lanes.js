export const target = 12;
const lesson = [0, -1, 0, 1, 0, -1];

function row(index, previous, random) {
  // The first pickups teach both directions. Later rows always keep a
  // complete scoring line reachable with a single tap per gate.
  let cube = lesson[index];
  if (cube === undefined) {
    if (random() < 0.2) cube = previous;
    else cube = previous === 0 ? (random() < 0.5 ? -1 : 1) : 0;
  }
  const gate = cube !== previous ? previous : cube === 0 ? 1 : 0;
  const double = index >= lesson.length && random() < 0.4;
  return { cube, gates: double ? [gate, -gate - cube] : [gate] };
}

export function newRun(random = Math.random) {
  const rows = [];
  for (let i = 0; i < 3; i++) rows.push(row(i, rows.at(-1)?.cube ?? 1, random));
  return { lane: 0, progress: 0.42, passed: 0, rows, hull: 3, cubes: 0, score: 0, chain: 0 };
}

export function move(run, direction) {
  const lane = run.lane + direction;
  if (lane < -1 || lane > 1) return false;
  run.lane = lane;
  return true;
}

// Resolve against the requested lane. A last-moment tap counts even while
// the ship is banking or the device has dropped a frame.
export function step(run, seconds, random = Math.random) {
  run.progress += Math.min(seconds, 0.08) * Math.min(1.24, 0.63 + run.passed * 0.043);
  if (run.progress < 1) return;
  run.progress -= 1;
  const { cube, gates } = run.rows.shift();
  run.rows.push(row(run.passed + 3, run.rows.at(-1).cube, random));
  run.passed++;
  if (run.lane === cube) {
    run.cubes++;
    run.chain = Math.min(run.chain + 1, 4);
    run.score += 100 * run.chain;
    return run.cubes === target ? 'won' : 'caught';
  }
  run.chain = 0;
  if (!gates.includes(run.lane)) return 'missed';
  run.hull--;
  return run.hull ? 'hit' : 'lost';
}
