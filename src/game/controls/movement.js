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
function onSpan({ x1, z1, x2, z2, width }, x, z) {
  return x1 === x2
    ? x >= x1 - width / 2 && x <= x1 + width / 2 && z >= Math.min(z1, z2) && z <= Math.max(z1, z2)
    : z >= z1 - width / 2 && z <= z1 + width / 2 && x >= Math.min(x1, x2) && x <= Math.max(x1, x2);
}
const gravity = 19;
export const slideDuration = 0.72;
// Also the street surface in district.js. Contact is solved analytically so a
// slow frame cannot skip through the roadway or start the joint response early.
export const streetY = -13;
const recoveryTime = 0.82;
const smooth = (t) => t * t * (3 - 2 * t);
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
    bridged: (from, to, x1, z1, x2, z2) =>
      exits[from]?.some((path) => path.to === to && onSpan(path, x1, z1) && onSpan(path, x2, z2)),
  };
  function supported(index, x, z) {
    const bounds = decks[index];
    if (index === 0 && state.paths && inside(doorway, x, z)) return true;
    if (!bounds || !inside(bounds, x, z)) return false;
    if (!bevels[index]) return true;
    const [l, r, b, f] = bounds;
    return Math.min(x - l, r - x) + Math.min(z - b, f - z) >= bevels[index];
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
    falling: null,
    respawns: 0,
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
    launchGravity = gravity,
    dashYaw = 0;
  function home() {
    Object.assign(state, initial, { respawns: state.respawns, jumpsLanded: state.jumpsLanded });
    buffer = 0;
    launchGravity = gravity;
  }
  function openPaths() {
    state.paths = true;
  }
  function setPilot(index) {
    if (Number.isInteger(index) && modes[index]) pilot = index;
    state.jumpHint = null;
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
    if (!state.flight && !state.falling && !state.leap) buffer = 0.15;
  }
  function slide() {
    if (
      !state.grounded ||
      state.flight ||
      state.falling ||
      state.leap ||
      state.power ||
      state.slide ||
      buffer > 0 ||
      Math.hypot(state.vx, state.vz) < 2.5
    )
      return false;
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
      state.falling ||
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
  function fly(index, instant = false, activePilot = 0) {
    if (
      state.flight ||
      (state.falling && !instant) ||
      !Number.isInteger(index) ||
      !stops[index] ||
      !decks[index]
    )
      return;
    const { x, z } = stops[index];
    const dx = x - state.x,
      dz = z - state.z;
    state.travelling = true;
    if (dx || dz) state.heading = Math.atan2(dx, dz);
    state.vx = state.vz = state.vy = state.speed = buffer = 0;
    state.falling = null;
    state.bridge = null;
    state.leap = state.jumpHint = null;
    launchGravity = gravity;
    state.power = state.wave = state.slide = 0;
    if (instant || (!state.cyber && state.area === index && !dx && !dz)) {
      place(index);
      state.landing = 1;
      return;
    }
    const pilot = Number.isInteger(activePilot) && modes[activePilot] ? activePilot : 0;
    // The circuit is not in city space. Use its portal to exit in any suit.
    const [via, altitude, rate] = modes[state.cyber ? 0 : pilot];
    const distance = Math.hypot(dx, dz);
    const height = via === 'gate' ? 0 : altitude + Math.min(1.6, distance * 0.026);
    const curve = via === 'glide' ? 0.082 : via === 'aircar' ? -0.037 : 0;
    state.landing = 0;
    state.flight = {
      index,
      pilot,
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
  function loseFooting() {
    const { x, y, z, vx, vz, vy, cycle } = state;
    const speed = Math.hypot(vx, vz);
    const push = clamp(speed, 3.5, 6.45) / Math.max(0.00001, speed);
    const impactSpeed = Math.sqrt(vy * vy + 2 * gravity * (y - streetY));
    const airTime = (vy + impactSpeed) / gravity;
    const yaw = speed > 0.01 ? Math.atan2(vx, vz) : state.heading;
    state.falling = {
      phase: 'freefall',
      floorY: streetY,
      airTime,
      impactTime: 0,
      impactSpeed,
      yaw,
      steer: 0,
      x,
      y,
      z,
      vx: vx * push,
      vz: vz * push,
      vy,
      elapsed: 0,
      t: 0,
      duration: airTime + recoveryTime,
      spin: Math.cos(cycle) >= 0 ? 1 : -1,
      force: Math.min(1, 0.57 + speed * 0.067),
    };
    state.travelling = true;
    state.grounded = false;
    state.bridge = null;
    state.leap = state.jumpHint = null;
    state.landing = state.power = state.wave = state.slide = state.speed = buffer = 0;
  }
  function advanceFall(dt, input, azimuth) {
    const f = state.falling;
    const inAir = Math.max(0, Math.min(dt, f.airTime - f.elapsed));
    f.elapsed = Math.min(f.duration, f.elapsed + dt);
    f.t = f.elapsed / f.duration;
    if (f.t >= 1) {
      const pathsOpen = state.paths;
      home();
      state.paths = pathsOpen;
      state.respawns++;
      state.travelling = true;
      state.heading = Math.PI;
      return;
    }
    // Air control is lateral to the departure vector. It cannot reverse the
    // fall into a wall or change the time at which the feet touch the street.
    const yaw = azimuth - f.yaw;
    const lateral = clamp(input.x * Math.cos(yaw) + input.z * Math.sin(yaw), -1, 1);
    f.steer = damp(f.steer, 0.37 * lateral, 4.4, inAir);
    const age = Math.min(f.elapsed, f.airTime);
    const drag = Math.exp(-8.8 * age);
    const sideX = Math.cos(f.yaw),
      sideZ = -Math.sin(f.yaw);
    state.x = f.x + (f.vx * (1 - drag)) / 8.8 + sideX * f.steer;
    state.z = f.z + (f.vz * (1 - drag)) / 8.8 + sideZ * f.steer;
    if (f.elapsed >= f.airTime) {
      f.phase = 'impact';
      f.impactTime = f.elapsed - f.airTime;
      state.y = f.floorY;
      state.vx = state.vz = state.vy = 0;
      state.grounded = true;
      return;
    }
    const reach = 4.4 * (0.37 * lateral - f.steer);
    state.y = Math.max(f.floorY, f.y + f.vy * age - gravity * age * age * 0.5);
    state.vx = f.vx * drag + sideX * reach;
    state.vz = f.vz * drag + sideZ * reach;
    state.vy = f.vy - gravity * age;
  }
  // Sweep each axis against the indoor boundaries and room furniture. An
  // outdoor step is free to leave its deck and is checked for support below.
  function sweep(axis, from, across, target) {
    if (from === target) return from;
    if (!state.cyber && (state.area !== 0 || state.bridge)) return target;
    const deck = state.cyber ? circuit : studio;
    let end = clamp(target, deck[axis], deck[axis + 1]);
    if (state.cyber) return end;
    // The wall remains solid on either side of the opened doorway. On the
    // far side of the threshold the bridge itself has unguarded edges.
    if (state.paths) {
      if (axis === 0 && across < studio[2]) end = clamp(target, doorway[0], doorway[1]);
      if (axis === 2 && across >= doorway[0] && across <= doorway[1])
        end = Math.min(target, studio[3]);
    }
    const cross = 2 - axis;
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
    if (supported(area, x, z)) {
      state.bridge = null;
      return true;
    }
    if (!state.paths) return false;
    if (bridge && supported(bridge.to, x, z)) {
      state.area = bridge.to;
      state.bridge = null;
      return true;
    }
    if (bridge) return onSpan(bridge, x, z);
    state.bridge = exits[area]?.find((path) => decks[path.to] && onSpan(path, x, z)) ?? null;
    return !!state.bridge;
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
      dx = tx * h + (state.vx - vx) / gain;
      dz = tz * h + (state.vz - vz) / gain;
      state.vx = vx;
      state.vz = vz;
    }
    // A late turn must not let a jumper approach the indoor scene through
    // the outside walls. Only the existing doorway admits a pedestrian.
    if (inside(loft, state.x + dx, state.z + dz)) {
      if (state.x < loft[0] || state.x > loft[1]) dx = state.vx = 0;
      if (state.z < loft[2] || state.z > loft[3]) dz = state.vz = 0;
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
    const landing = decks.findIndex((_, index) => index > 0 && supported(index, x, z));
    const bridge =
      landing < 0 &&
      state.paths &&
      exits[leap.from].find((path) => decks[path.to] && onSpan(path, x, z));
    leap.above = landing > 0 ? landing : null;
    leap.overGap = landing < 0 && !bridge;
    if (leap.t < 1 - 1e-10) return;
    state.y = 0;
    state.leap = null;
    launchGravity = gravity;
    if (landing > 0) {
      if (landing !== leap.from) state.jumpsLanded++;
      state.area = landing;
    } else {
      if (!bridge) return loseFooting();
      state.bridge = bridge;
    }
    state.vy = 0;
    state.grounded = true;
    state.landing = 1;
  }
  function step(dt, input, azimuth) {
    if (state.leap) return advanceLeap(dt, input, azimuth);
    const sprint = state.power > 0 && state.powerPilot === 1 ? 9 : input.sprint ? 6.45 : 3.7;
    const length = Math.max(1, Math.hypot(input.x, input.z));
    const right = (input.x / length) * sprint;
    const forward = (input.z / length) * sprint;
    const s = Math.sin(azimuth),
      c = Math.cos(azimuth);
    const gain = state.grounded ? 18 : 5;
    if (state.slide > 0) {
      // Carry only the launch momentum through the existing collision sweep.
      // A jump keeps that velocity, even on the frame the stick is released.
      const drag = Math.exp(-2.15 * dt);
      state.vx *= drag;
      state.vz *= drag;
      state.slide = Math.max(0, state.slide - dt);
    } else if (state.powerPilot === 3 && state.power > 0.72) {
      const impulse = 10 * (0.66 + 0.34 * smooth((state.power - 0.72) / 0.28));
      state.vx = Math.sin(dashYaw) * impulse;
      state.vz = Math.cos(dashYaw) * impulse;
    } else {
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
      state.slide = 0;
      state.grounded = false;
      state.travelling = true;
      state.vy = 7.15;
      launchGravity = gravity;
      buffer = 0;
    }
    if (!state.grounded && state.y === 0 && state.vy > 0) {
      const plan = planJump(roofs, state, pilot, input, azimuth);
      if (plan && plan.range > plan.distance) {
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
    const targetX = prevX + state.vx * dt,
      targetZ = prevZ + state.vz * dt;
    state.x = sweep(0, prevX, prevZ, targetX);
    state.z = sweep(2, prevZ, state.x, targetZ);
    if (state.x !== targetX) state.vx = 0;
    if (state.z !== targetZ) state.vz = 0;
    if (!state.vx && !state.vz) state.slide = 0;
    state.speed = Math.hypot(state.x - prevX, state.z - prevZ) / dt;
    if (state.grounded && !state.slide) state.cycle += state.speed * dt * 2.28;
    if (!state.cyber && !checkSurface()) {
      loseFooting();
      return;
    }
    state.vy -= launchGravity * dt;
    state.y += state.vy * dt;
    if (state.y <= 0 && state.vy <= 0) {
      if (!state.grounded && state.vy < -2) state.landing = 1;
      state.grounded = true;
      state.vy = state.y = 0;
      launchGravity = gravity;
    } else state.grounded = false;
  }
  function tick(dt, input, azimuth) {
    if (!Number.isFinite(dt) || dt < 0) return state;
    state.wave = clamp(state.wave - dt, 0, 1);
    // Travel and recovery consume the transition frame, including overshoot.
    if (state.flight) {
      state.power = 0;
      advanceFlight(dt);
      return state;
    }
    if (state.falling) {
      state.power = 0;
      advanceFall(dt, input, azimuth);
      return state;
    }
    // Split long frames to avoid tunnelling through thin walls on mobile GPUs.
    let left = Math.min(0.1, dt);
    while (left > 1e-9) {
      const t = Math.min(left, 1 / 100);
      step(t, input, azimuth);
      state.power = Math.max(0, state.power - t);
      left -= t;
      if (state.falling) {
        advanceFall(Math.max(0, left), input, azimuth);
        break;
      }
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
