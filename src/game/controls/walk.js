import { waypoints, stops } from '../../shared/paths.js';
import { angleDelta, clamp } from './movement.js';

// Autopilot feeds the ordinary character controller. Taking over with the
// joystick or WASD is immediate, including in the middle of a skywalk.
export function createWalk(movement) {
  const { state } = movement;
  const run = { x: 0, z: 0, sprint: true };
  let target = null,
    queue = [],
    route = [],
    stuck = 0;
  function cancel() {
    target = null;
    queue = [];
    route = [];
    stuck = 0;
  }
  function start(index) {
    if (state.falling || state.flight || state.cyber || !Number.isInteger(index) || !stops[index])
      return false;
    movement.openPaths();
    state.travelling = true;
    const from = state.area;
    const crossing = state.bridge;
    queue = waypoints(from, index);
    route = [from];
    for (const p of queue) if (route.at(-1) !== p.area) route.push(p.area);
    if (crossing) {
      if (route[1] === crossing.to) queue.shift();
      else queue.unshift({ x: crossing.x1, z: crossing.z1, area: from });
    }
    // Approach the window along the room's clear central aisle.
    if (!from && !crossing && Math.abs(state.x) > 0.6) {
      if (state.x < -2.6 && state.z > -3.1 && state.z < 1.25)
        queue.unshift({ x: -1.08, z: 1.45, area: 0 });
      else queue.unshift({ x: 0, z: state.z, area: 0 });
    }
    target = index;
    stuck = 0;
    return true;
  }
  function advance(dt) {
    if (target === null) return;
    let left = dt;
    while (left > 0) {
      const p = queue[0],
        dx = p.x - state.x,
        dz = p.z - state.z;
      const distance = Math.hypot(dx, dz);
      if (distance < (queue.length > 1 ? 0.28 : 0.16)) {
        queue.shift();
        if (!queue.length) {
          const arrived = target;
          cancel();
          return arrived;
        }
        continue;
      }
      const step = Math.min(0.018, left);
      const speed = clamp(distance * 1.4, 0.33, 1);
      run.x = (speed * dx) / distance;
      run.z = (speed * dz) / distance;
      movement.tick(step, run, 0);
      left -= step;
      if (state.speed < 0.18) stuck += step;
      else stuck = 0;
      if (stuck > 0.42 || state.falling) {
        cancel();
        break;
      }
    }
  }
  return {
    start,
    advance,
    cancel,
    get active() {
      return target !== null;
    },
    get route() {
      return route;
    },
    get destination() {
      return target;
    },
    yaw(yaw) {
      if (target === null) return yaw;
      return yaw + angleDelta(yaw, Math.atan2(-state.vx, -state.vz));
    },
  };
}
