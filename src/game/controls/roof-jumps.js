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

function clip(ray, lo, hi, position, velocity) {
  if (Math.abs(velocity) < 1e-8) return position >= lo && position <= hi;
  const a = (lo - position) / velocity,
    d = (hi - position) / velocity;
  ray.near = Math.max(ray.near, Math.min(a, d));
  ray.far = Math.min(ray.far, Math.max(a, d));
  return ray.far >= Math.max(0, ray.near);
}

// Reuse one interval per controller for the entire roof scan. Bevelled
// platforms also clip the ray against their four corner planes.
function interval(ray, [l, r, b, f], bevel, x, z, dx, dz) {
  ray.near = -Infinity;
  ray.far = Infinity;
  if (!clip(ray, l, r, x, dx) || !clip(ray, b, f, z, dz)) return false;
  return (
    !bevel ||
    (clip(ray, l + b + bevel, r + f - bevel, x + z, dx + dz) &&
      clip(ray, l - f + bevel, r - b - bevel, x - z, dx - dz))
  );
}

// The ray is only a takeoff preview. Neither the launch direction nor the
// eventual landing point is pulled toward a roof.
export function planJump({ decks, bevels, bridged, canLand, ray }, state, pilot, input, azimuth) {
  const { x, z, area: from, power, powerPilot } = state;
  if (!from || state.cyber || state.bridge || state.flight || state.leap) return null;
  const dashing = power > 0.72 && powerPilot === 3;
  const magnitude = Math.hypot(input.x, input.z);
  const momentum = Math.hypot(state.vx, state.vz);
  const coasting = magnitude < 0.15 || dashing || state.slide > 0;
  // One physics step of braking can precede a same-frame thumb release.
  // Stay above walking speed so releasing an ordinary walk cannot sprint.
  if (coasting && momentum < 4.1) return null;
  const s = Math.sin(azimuth),
    c = Math.cos(azimuth);
  const dx = coasting ? state.vx / momentum : (input.x * c + input.z * s) / magnitude;
  const dz = coasting ? state.vz / momentum : (-input.x * s + input.z * c) / magnitude;
  if (!interval(ray, decks[from], bevels[from], x, z, dx, dz) || ray.far > 3.25) return null;
  const distance = ray.far;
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
    if (
      !interval(ray, decks[i], bevels[i], x, z, dx, dz) ||
      ray.near < distance ||
      ray.near >= entry
    )
      continue;
    entry = ray.near;
    exit = ray.far;
    to = i;
  }
  // Preview short launches too, so the HUD can tell a walker to sprint or
  // approach the lip. A jump through a Studio wall can never be suggested.
  const gap = entry - distance;
  if (
    !to ||
    gap > Math.max(7.7, range) ||
    (interval(ray, decks[0], 0, x, z, dx, dz) && ray.near < entry)
  )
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
  const ready = range >= entry && range <= exit && canLand(to, x + dx * range, z + dz * range);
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
