// Equal-height landings. The six arcs trade speed, hang time and in-air control
// while keeping the same 6 m gaps attainable without spending a power.
const profiles = [
  { speed: 8.94, lift: 8.12, gravity: 19, control: 2.6 }, // Nau, balanced
  { speed: 9.73, lift: 7.65, gravity: 19, control: 1.7 }, // Byte, flat sprint
  { speed: 8.72, lift: 8.97, gravity: 20.4, control: 1.8 }, // Fuse, powerful takeoff
  { speed: 9.37, lift: 7.98, gravity: 19.6, control: 3.65 }, // Relay, sharp turns
  { speed: 7.92, lift: 7.21, gravity: 14.7, control: 2.3 }, // Echo, hang time
  { speed: 8.46, lift: 7.95, gravity: 16.85, control: 3.35 }, // Prism, glide
];

// Entry and exit distances along the player's heading. Bevelled platforms are
// clipped against their four corner planes as well as the axis-aligned bounds.
function interval([l, r, b, f], bevel, x, z, dx, dz) {
  let near = -Infinity,
    far = Infinity;
  function clip(lo, hi, position, velocity) {
    if (Math.abs(velocity) < 1e-8) return position >= lo && position <= hi;
    const a = (lo - position) / velocity,
      d = (hi - position) / velocity;
    near = Math.max(near, Math.min(a, d));
    far = Math.min(far, Math.max(a, d));
    return far >= Math.max(0, near);
  }
  if (!clip(l, r, x, dx) || !clip(b, f, z, dz)) return null;
  if (
    bevel &&
    (!clip(l + b + bevel, r + f - bevel, x + z, dx + dz) ||
      !clip(l - f + bevel, r - b - bevel, x - z, dx - dz))
  )
    return null;
  return { near, far };
}

// The ray is only a takeoff preview. Neither the launch direction nor the
// eventual landing point is pulled toward a roof.
export function planJump({ decks, bevels, bridged }, state, pilot, input, azimuth) {
  const { x, z, area: from, power, powerPilot } = state;
  if (!from || state.cyber || state.bridge || state.flight || state.falling || state.leap)
    return null;
  const dashing = power > 0.72 && powerPilot === 3;
  const magnitude = Math.hypot(input.x, input.z);
  const momentum = Math.hypot(state.vx, state.vz);
  const coasting = magnitude < 0.15 || dashing;
  // One physics step of braking can precede a same-frame thumb release.
  // Stay above walking speed so releasing an ordinary walk cannot sprint.
  if (coasting && momentum < 4.1) return null;
  const s = Math.sin(azimuth),
    c = Math.cos(azimuth);
  const dx = coasting ? state.vx / momentum : (input.x * c + input.z * s) / magnitude;
  const dz = coasting ? state.vz / momentum : (-input.x * s + input.z * c) / magnitude;
  const distance = interval(decks[from], bevels[from], x, z, dx, dz)?.far;
  if (!(distance >= 0 && distance <= 3.25)) return null;
  const powered = power > 0 && (powerPilot === 2 || powerPilot === 4) && state.vy > 0;
  if (powered) pilot = powerPilot;
  const profile = profiles[pilot];
  const rush = power > 0 && powerPilot === 1;
  const sprint = coasting || powered || (!!input.sprint && magnitude > 0.75) || rush;
  const speed = rush || dashing ? 10 : sprint ? profile.speed : 3.7 * Math.min(1, magnitude);
  const lift = powered ? state.vy : sprint ? profile.lift * (rush ? 1.04 : 1) : 7.15;
  const gravity = powered ? (pilot === 4 ? 19 * 0.58 : 19) : sprint ? profile.gravity : 19;
  const duration = (2 * lift) / gravity,
    range = duration * speed;
  let entry = Infinity,
    exit = 0,
    to = 0;
  for (let i = 1; i < decks.length; i++) {
    if (i === from) continue;
    const hit = interval(decks[i], bevels[i], x, z, dx, dz);
    if (!hit || hit.near < distance || hit.near >= entry) continue;
    entry = hit.near;
    exit = hit.far;
    to = i;
  }
  // Preview short launches too, so the HUD can tell a walker to sprint or
  // approach the lip. A jump through a Studio wall can never be suggested.
  const gap = entry - distance;
  if (!to || gap > Math.max(7.7, range) || interval(decks[0], 0, x, z, dx, dz)?.near < entry)
    return null;
  // Preserve ordinary walking and jumping along a bridge. An oblique launch
  // that clears its side must still be able to reach the next roof.
  if (
    state.paths &&
    bridged(
      from,
      to,
      x + dx * (distance + 0.1),
      z + dz * (distance + 0.1),
      x + dx * (entry - 0.1),
      z + dz * (entry - 0.1)
    )
  )
    return null;
  const ready = range >= entry + 0.035 && range <= exit - 0.035;
  return {
    from,
    to,
    gap,
    distance,
    ready,
    sprint,
    pilot,
    dx,
    dz,
    lift,
    gravity,
    duration,
    range,
    speed,
    control: profile.control,
  };
}
