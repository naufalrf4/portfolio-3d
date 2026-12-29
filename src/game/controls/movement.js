import { paths, stops, suspended } from '../../shared/paths.js';
import { planJump } from './roof-jumps.js';
export { stops } from '../../shared/paths.js';

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const damp = (v, target, speed, dt) => target + (v - target) * Math.exp(-speed * dt);
export const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const inside = ([x0, x1, z0, z1], x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
const loft = [-5.5, 5.5, -4.8, 4.2];
const circuit = [-3.5, 3.5, -4.5, 2.5];

// The room and the circuit have solid boundaries. Outdoor support reaches
// the visible lip of each deck, including the five clipped dock corners.
const studio = [loft[0] + 0.84, loft[1] - 0.84, loft[2] + 0.84, loft[3] - 0.84];
const entrance = paths.find((path) => path.from === 0);
const doorway = [
  entrance.x1 - entrance.width / 2,
  entrance.x1 + entrance.width / 2,
  loft[2],
  studio[2],
];
const exits = stops.map(() => []);
for (const path of paths) {
  const { from, to, x1, z1, x2, z2, width } = path;
  exits[from].push(path);
  exits[to].push({ from: to, to: from, x1: x2, z1: z2, x2: x1, z2: z1, width });
}
function onSpan({ x1, z1, x2, z2, width }, x, z, inset = 0) {
  const half = width / 2 - inset;
  return x1 === x2
    ? x >= x1 - half && x <= x1 + half && z >= Math.min(z1, z2) && z <= Math.max(z1, z2)
    : z >= z1 - half && z <= z1 + half && x >= Math.min(x1, x2) && x <= Math.max(x1, x2);
}
const gravity = 19;
// Stay just inside the lip. All skyways overlap their landings by 26 cm.
const edge = 0.15;
export const slideDuration = 1.05;
const smooth = (t) => t * t * (3 - 2 * t);
export function slideAmount(remaining) {
  return smooth(clamp(Math.min((slideDuration - remaining) / 0.16, remaining / 0.22), 0, 1));
}
const modes = [
  ['gate', 0, 0],
  ['aircar', 7.4, 21],
  ['boost', 9.5, 26],
  ['rail', 6.8, 24],
  ['levitate', 10.35, 16],
  ['glide', 8.45, 21],
];

// One analytic path for the character, its vehicle and the camera. Lift
// vertically above the destination displays before crossing an open gap.
export function flightPoint(f, t, out) {
  t = clamp(t, 0, 1);
  if (f.via === 'gate') {
    const crossed = t >= 0.5;
    out.x = f.x + (crossed ? f.dx : 0);
    out.y = crossed ? 0 : f.y;
    out.z = f.z + (crossed ? f.dz : 0);
    return out;
  }
  const u = smooth(clamp((t - 0.19) / 0.62, 0, 1));
  const crest = Math.sin(Math.PI * u);
  const lift = smooth(clamp(t / 0.313, 0, 1));
  const land = smooth(clamp((1 - t) / 0.313, 0, 1));
  let vertical = 0.91 + 0.09 * crest;
  if (f.via === 'rail') vertical = 1 - 0.035 * crest;
  if (f.via === 'boost') vertical = 0.84 + 0.16 * Math.sin(Math.PI * Math.sqrt(u));
  if (f.via === 'levitate') vertical = 0.965 + 0.035 * Math.sin(u * 2 * Math.PI);
  if (f.via === 'glide') vertical = 1 - 0.17 * u;
  const bend = f.curve * crest * crest;
  out.x = f.x + u * f.dx - f.dz * bend;
  out.y = land * (f.y * (1 - lift) + lift * f.height * vertical);
  out.z = f.z + u * f.dz + f.dx * bend;
  return out;
}

export function createMovement(platforms, obstacles) {
  const decks = [studio, ...platforms];
  const bevels = decks.map((_, index) => (suspended.has(stops[index]?.path) ? 0.42 : 0));
  const roofs = {
    decks,
    bevels,
    ray: { near: 0, far: 0 },
    canLand: (index, x, z) => supported(index, x, z, edge),
    bridged(from, to, x1, z1, x2, z2) {
      for (const path of exits[from])
        if (path.to === to && onSpan(path, x1, z1) && onSpan(path, x2, z2)) return true;
      return false;
    },
  };
  function spanAt(area, x, z, inset = 0) {
    for (const path of exits[area]) if (decks[path.to] && onSpan(path, x, z, inset)) return path;
    return null;
  }
  function supported(index, x, z, inset = 0) {
    const bounds = decks[index];
    if (index === 0) return inside(studio, x, z) || (state.paths && inside(doorway, x, z));
    const [l, r, b, f] = bounds;
    const dx = Math.min(x - l, r - x);
    const dz = Math.min(z - b, f - z);
    return Math.min(dx, dz) >= inset - 1e-9 && dx + dz >= bevels[index] + inset - 1e-9;
  }
  const walls = obstacles.map(([l, r, back, front]) => [
    l - 0.21,
    r + 0.21,
    back - 0.21,
    front + 0.21,
  ]);
  // Remote actors can validate ordinary positions without simulating a step.
  function canStand(x, z, cyber = false) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (cyber) return inside(circuit, x, z);
    return (
      (decks.some((_, i) => supported(i, x, z)) ||
        (state.paths && paths.some((path) => decks[path.to] && onSpan(path, x, z)))) &&
      !walls.some(([l, r, back, front]) => x > l && x < r && z > back && z < front)
    );
  }
  const initial = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    heading: 0,
    grounded: true,
    cycle: 0,
    landing: 0,
    slide: 0,
    paths: false,
    bridge: null,
    flight: null,
    jumpHint: null,
    leap: null,
    jumpsLanded: 0,
    power: 0,
    powerPilot: 0,
    wave: 0,
    area: 0,
    speed: 0,
    travelling: false,
    cyber: false,
  };
  const state = { ...initial };
  let buffer = 0,
    pilot = 0,
    slideJump = false,
    launchGravity = gravity,
    dashYaw = 0;
  function home() {
    Object.assign(state, initial, { jumpsLanded: state.jumpsLanded });
    buffer = 0;
    slideJump = false;
    launchGravity = gravity;
  }
  function openPaths() {
    state.paths = true;
  }
  function setPilot(index) {
    // The HUD can receive another key before the launch frame is drawn.
    if (state.flight || !Number.isInteger(index) || !modes[index]) return false;
    if (pilot !== index) state.power = 0;
    pilot = index;
    state.jumpHint = null;
    return true;
  }
  function enterComputer() {
    const pathsOpen = state.paths;
    home();
    Object.assign(state, {
      area: 2,
      travelling: true,
      heading: Math.PI,
      cyber: true,
      paths: pathsOpen,
    });
  }
  function place(index) {
    const p = stops[index];
    Object.assign(state, { x: p.x, y: 0, z: p.z, area: index, grounded: true, cyber: false });
  }
  function jump() {
    if (!state.flight && !state.leap) buffer = 0.15;
  }
  function slide() {
    const speed = Math.hypot(state.vx, state.vz);
    if (
      !state.grounded ||
      state.flight ||
      state.leap ||
      state.power ||
      state.slide ||
      buffer > 0 ||
      speed < 2.5
    )
      return false;
    const boost = Math.min(9.25, speed * 1.26 + 0.45) / speed;
    state.vx *= boost;
    state.vz *= boost;
    state.slide = slideDuration;
    state.wave = state.landing = 0;
    return true;
  }
  // The caller owns the cooldown. One accepted action has a one-second
  // envelope. Scanner and afterimage are visual, Byte augments live input,
  // Fuse and Echo launch from solid ground, and Relay commits to one heading.
  function usePower(pilot) {
    if (
      !Number.isInteger(pilot) ||
      !modes[pilot] ||
      state.leap ||
      state.flight ||
      state.slide ||
      state.power > 0
    )
      return false;
    const leap = pilot === 2 || pilot === 4;
    if (leap && !state.grounded) return false;
    state.power = 1;
    state.powerPilot = pilot;
    if (leap) {
      state.travelling = true;
      state.grounded = false;
      state.vy = pilot === 2 ? 9.8 : 8;
      launchGravity = pilot === 2 ? gravity : gravity * 0.58;
      state.landing = buffer = 0;
    } else if (pilot === 3) {
      dashYaw = state.heading;
      state.travelling = true;
    }
    return true;
  }
  function fly(index, instant = false, activePilot = pilot) {
    if (state.flight || !Number.isInteger(index) || !stops[index] || !decks[index]) return;
    const { x, z } = stops[index];
    const dx = x - state.x,
      dz = z - state.z;
    state.travelling = true;
    if (dx || dz) state.heading = Math.atan2(dx, dz);
    state.vx = state.vz = state.vy = state.speed = buffer = 0;
    state.bridge = null;
    state.leap = state.jumpHint = null;
    slideJump = false;
    launchGravity = gravity;
    state.power = state.wave = state.slide = 0;
    if (instant || (!state.cyber && state.area === index && !dx && !dz)) {
      place(index);
      state.landing = 1;
      return;
    }
    const rider = Number.isInteger(activePilot) && modes[activePilot] ? activePilot : pilot;
    // The circuit is not in city space. Use its portal to exit in any suit.
    const [via, altitude, rate] = modes[state.cyber ? 0 : rider];
    const distance = Math.hypot(dx, dz);
    const height = via === 'gate' ? 0 : altitude + Math.min(1.6, distance * 0.026);
    const curve = via === 'glide' ? 0.082 : via === 'aircar' ? -0.037 : 0;
    state.landing = 0;
    state.flight = {
      index,
      pilot: rider,
      via,
      height,
      curve,
      x: state.x,
      y: state.y,
      z: state.z,
      dx,
      dz,
      duration: via === 'gate' ? 1.15 : clamp(1.04 + distance / rate, 1.45, 3.6),
      elapsed: 0,
      t: 0,
    };
  }
  function advanceFlight(dt) {
    const f = state.flight;
    // The camera may seek elapsed forward. Never rewind the handover if a
    // delayed route frame arrives, and do not add a second delta to a seek.
    const elapsed = Math.max(f.elapsed, f.t * f.duration + dt);
    const progress = elapsed / f.duration;
    const t = progress >= 1 - 1e-12 ? 1 : Math.abs(progress - 0.5) < 1e-12 ? 0.5 : progress;
    if (f.via === 'gate') {
      if (f.t < 0.5 && t >= 0.5) place(f.index);
    } else {
      flightPoint(f, t, state);
      state.grounded = state.y === 0;
      if (t >= 0.5) state.area = f.index;
    }
    f.t = t;
    f.elapsed = t * f.duration;
    if (t === 1) {
      place(f.index);
      state.flight = null;
      state.landing = 1;
    }
  }
  // A blocked axis never cancels the velocity parallel to an edge. Apertures
  // are derived from the same spans the map and autopilot use.
  function sweep(axis, from, across, target) {
    if (from === target) return from;
    if (state.cyber) return clamp(target, circuit[axis], circuit[axis + 1]);
    const path = state.bridge;
    if (path) {
      if ((path.x1 === path.x2) !== (axis === 0)) return target;
      const center = axis === 0 ? path.x1 : path.z1;
      const half = path.width / 2 - edge;
      return clamp(target, Math.min(from, center - half), Math.max(from, center + half));
    }
    const cross = 2 - axis;
    const deck = decks[state.area];
    if (state.area) {
      const towardCorner = Math.min(across - deck[cross], deck[cross + 1] - across);
      const inset = edge + Math.max(0, bevels[state.area] - towardCorner);
      const end = clamp(target, deck[axis] + inset, deck[axis + 1] - inset);
      if (target === end || !state.paths) return end;
      const x = axis === 0 ? target : across;
      const z = axis === 0 ? across : target;
      const span = spanAt(state.area, x, z, edge);
      if (!span) return end;
      state.bridge = span;
      return target;
    }
    let end = clamp(target, studio[axis], studio[axis + 1]);
    if (state.paths) {
      if (axis === 0 && across < studio[2])
        end = clamp(target, doorway[0] + edge, doorway[1] - edge);
      if (axis === 2 && across >= doorway[0] + edge && across <= doorway[1] - edge)
        end = Math.min(target, studio[3]);
    }
    for (const wall of walls) {
      if (across <= wall[cross] || across >= wall[cross + 1]) continue;
      if (from <= wall[axis]) end = Math.min(end, wall[axis]);
      else if (from >= wall[axis + 1]) end = Math.max(end, wall[axis + 1]);
    }
    return end;
  }
  // Retain the departure area until the character reaches the next landing.
  // Both ends overlap the deck. Reversing partway never changes the area.
  function checkSurface() {
    const { x, z, area, bridge } = state;
    if (supported(area, x, z, edge)) state.bridge = null;
    else if (bridge && supported(bridge.to, x, z, edge)) {
      state.area = bridge.to;
      state.bridge = null;
    } else if (!bridge) {
      state.bridge = spanAt(area, x, z);
    }
  }
  // Keep horizontal momentum after releasing a key or thumbstick. Steering
  // changes velocity, never the landing coordinates or time of contact.
  function advanceLeap(dt, input, azimuth) {
    const leap = state.leap;
    const h = Math.min(dt, leap.duration - leap.elapsed);
    const length = Math.hypot(input.x, input.z);
    let dx = state.vx * h,
      dz = state.vz * h;
    if (length > 0.15) {
      const s = Math.sin(azimuth),
        c = Math.cos(azimuth);
      const gain = leap.control * Math.min(1, length);
      const tx = (leap.speed * (input.x * c + input.z * s)) / length;
      const tz = (leap.speed * (-input.x * s + input.z * c)) / length;
      const vx = damp(state.vx, tx, gain, h);
      const vz = damp(state.vz, tz, gain, h);
      // Integrate the damped velocity exactly even when a mobile frame spans
      // several steps and the player changes heading halfway through the jump.
      const moveX = tx * h + (state.vx - vx) / gain;
      const moveZ = tz * h + (state.vz - vz) / gain;
      const left = leap.duration - leap.elapsed - h;
      // Only accept turns that leave a supported touchdown if the controls
      // are released now. No corrective snap at the end of the arc.
      if (roofs.canLand(leap.to, state.x + moveX + vx * left, state.z + moveZ + vz * left)) {
        dx = moveX;
        dz = moveZ;
        state.vx = vx;
        state.vz = vz;
      }
    }
    state.x += dx;
    state.z += dz;
    state.speed = Math.hypot(state.vx, state.vz);
    if (state.speed > 0.16)
      state.heading +=
        angleDelta(state.heading, Math.atan2(state.vx, state.vz)) * (1 - Math.exp(-h * 12));
    leap.elapsed += h;
    leap.t = leap.elapsed / leap.duration;
    state.y = Math.max(0, leap.elapsed * (leap.lift - 0.5 * leap.gravity * leap.elapsed));
    state.vy = leap.lift - leap.gravity * leap.elapsed;
    const { x, z } = state;
    leap.above = null;
    for (let i = 1; i < decks.length; i++) {
      if (!supported(i, x, z)) continue;
      leap.above = i;
      break;
    }
    leap.overGap = !leap.above && !(state.paths && spanAt(leap.from, x, z));
    if (leap.t < 1 - 1e-10) return;
    state.y = 0;
    state.leap = null;
    launchGravity = gravity;
    state.jumpsLanded++;
    state.area = leap.to;
    state.vy = 0;
    state.grounded = true;
    state.landing = 1;
  }
  function step(dt, input, azimuth) {
    if (state.leap) return advanceLeap(dt, input, azimuth);
    const sprint = state.power > 0 && state.powerPilot === 1 ? 9 : input.sprint ? 6.45 : 3.7;
    const stick = Math.hypot(input.x, input.z);
    const length = Math.max(1, stick);
    const right = (input.x / length) * sprint;
    const forward = (input.z / length) * sprint;
    const s = Math.sin(azimuth),
      c = Math.cos(azimuth);
    const sliding = state.slide > 0;
    const vx = state.vx,
      vz = state.vz;
    if (sliding) {
      // Lean into a slide without steering at full running speed. Holding
      // back brakes early. Friction builds as the pilot rises out of the skid.
      const t = 1 - (state.slide - dt * 0.5) / slideDuration;
      let heading = Math.atan2(vx, vz);
      const turn = angleDelta(heading, Math.atan2(input.x, input.z) + azimuth);
      const brake = stick > 0.35 && Math.abs(turn) > 2.2;
      if (stick > 0.12 && !brake) {
        const limit = 1.35 * dt * Math.min(1, stick);
        heading += clamp(turn, -limit, limit);
      }
      const drag = brake ? 12 : 0.8 + 1.95 * t * t;
      const speed = Math.hypot(vx, vz) * Math.exp(-drag * dt);
      state.vx = Math.sin(heading) * speed;
      state.vz = Math.cos(heading) * speed;
      state.slide = (brake && speed < 1.6) || state.slide <= dt + 1e-9 ? 0 : state.slide - dt;
    } else if (state.powerPilot === 3 && state.power > 0.72) {
      const impulse = 10 * (0.66 + 0.34 * smooth((state.power - 0.72) / 0.28));
      state.vx = Math.sin(dashYaw) * impulse;
      state.vz = Math.cos(dashYaw) * impulse;
    } else {
      // Keep launch speed when the thumb leaves the stick to tap jump.
      const gain = state.grounded ? 18 : slideJump ? 0.85 + 1.45 * Math.min(1, stick) : 5;
      state.vx = damp(state.vx, right * c + forward * s, gain, dt);
      state.vz = damp(state.vz, -right * s + forward * c, gain, dt);
    }
    const speed = Math.hypot(state.vx, state.vz);
    if (speed < 0.009) {
      state.vx = state.vz = 0;
    }
    if (speed > 0.16) {
      state.travelling = true;
      const target = Math.atan2(state.vx, state.vz);
      state.heading += angleDelta(state.heading, target) * (1 - Math.exp(-dt * 17));
    }
    if (buffer > 0 && state.grounded) {
      slideJump = state.slide > 0;
      state.grounded = false;
      state.travelling = true;
      state.vy = 7.15;
      launchGravity = gravity;
      buffer = 0;
    }
    if (!state.grounded && state.y === 0 && state.vy > 0) {
      const plan = planJump(roofs, state, pilot, input, azimuth);
      state.slide = 0;
      if (plan?.ready) {
        slideJump = false;
        state.leap = { ...plan, elapsed: 0, t: 0, overGap: false };
        state.jumpHint = null;
        state.landing = 0;
        state.vx = plan.dx * plan.speed;
        state.vz = plan.dz * plan.speed;
        return advanceLeap(dt, input, azimuth);
      }
    }
    buffer -= dt;
    state.landing = Math.max(0, state.landing - dt * 4.5);
    const prevX = state.x,
      prevZ = state.z;
    // Integrate the slide over the whole step to keep its range stable at
    // different refresh rates. The same edge checks apply to every step.
    const targetX = prevX + (sliding ? (vx + state.vx) * 0.5 : state.vx) * dt,
      targetZ = prevZ + (sliding ? (vz + state.vz) * 0.5 : state.vz) * dt;
    state.x = sweep(0, prevX, prevZ, targetX);
    state.z = sweep(2, prevZ, state.x, targetZ);
    if (state.x !== targetX) state.vx = 0;
    if (state.z !== targetZ) state.vz = 0;
    if (!state.vx && !state.vz) state.slide = 0;
    state.speed = Math.hypot(state.x - prevX, state.z - prevZ) / dt;
    if (state.grounded && !state.slide) state.cycle += state.speed * dt * 2.28;
    if (state.paths && !state.cyber) checkSurface();
    state.vy -= launchGravity * dt;
    state.y += state.vy * dt;
    if (state.y <= 0 && state.vy <= 0) {
      if (!state.grounded && state.vy < -2) state.landing = 1;
      state.grounded = true;
      state.vy = state.y = 0;
      slideJump = false;
      launchGravity = gravity;
    } else state.grounded = false;
  }
  function tick(dt, input, azimuth) {
    if (!Number.isFinite(dt) || dt < 0) return state;
    state.wave = clamp(state.wave - dt, 0, 1);
    // Travel consumes the transition frame, including overshoot.
    if (state.flight) {
      state.power = 0;
      advanceFlight(dt);
      return state;
    }
    // Split long frames to avoid tunnelling through thin walls on mobile GPUs.
    let left = Math.min(0.1, dt);
    while (left > 1e-9) {
      const t = Math.min(left, 1 / 100, state.slide || Infinity);
      step(t, input, azimuth);
      state.power = Math.max(0, state.power - t);
      left -= t;
    }
    state.power = Math.max(0, state.power - Math.max(0, dt - 0.1));
    if (state.power < 1e-9) state.power = 0;
    state.jumpHint = state.grounded ? planJump(roofs, state, pilot, input, azimuth) : null;
    return state;
  }
  return {
    state,
    home,
    fly,
    tick,
    jump,
    slide,
    usePower,
    setPilot,
    enterComputer,
    canStand,
    openPaths,
  };
}
