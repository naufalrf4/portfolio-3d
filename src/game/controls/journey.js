// Directions are in world metres. Each route has a physical destination and a
// final composition. The reader covers the right of the shot on wide screens.
import * as T from 'three';
import { clamp } from './movement.js';
import { stops } from '../../shared/paths.js';

function roofShot(roof, place, [dx, height, dz], [u, v, w]) {
  const { x, z } = stops[roof];
  return { place, roof, eye: [x + dx, height, z + dz], look: [x + u, v, z + w] };
}

const screen = [-3.35, 1.668, -1.162];
const shots = {
  about: roofShot(1, 'The mural', [-1.2, 1.68, 4.66], [-0.02, 1.86, -2.18]),
  projects: roofShot(3, 'Work rooftop', [-1.5, 1.9, 5.5], [-0.03, 2, -2.32]),
  contact: roofShot(4, 'Signal tower', [1.3, 1.45, 4.7], [-0.1, 2, -1.3]),
  achievements: roofShot(2, 'Winners’ gallery', [-1.55, 2.1, 4.25], [0, 1.95, -1.36]),
  computer: { place: 'Inside the computer', portal: true, playable: true },
  arcade: {
    place: 'Inside the computer',
    portal: true,
    eye: [0.12, 1.45, 4.36],
    look: [0, 1.25, -2.73],
  },
  publications: roofShot(7, 'Press rooftop', [-1.05, 2.7, 4.18], [0.06, 1.85, -1.38]),
  auth: roofShot(5, 'Guestbook access', [-1.22, 1.9, 3.9], [0.15, 1.97, -1.18]),
  guestbook: roofShot(5, 'Message board', [1.56, 2.51, 4.4], [0, 1.84, -1.18]),
  services: roofShot(6, 'Workshop', [-1.5, 1.84, 4.33], [-0.04, 1.81, -2.16]),
  chat: roofShot(8, 'AI station', [-1.74, 1.59, 4.44], [-0.08, 1.97, -2.26]),
  cv: roofShot(9, 'Archive', [-1.42, 2.18, 4.33], [-0.06, 1.92, -1.38]),
  meeting: roofShot(10, 'Observatory', [1.06, 2.85, 4.13], [0.08, 1.91, -1.1]),
  links: roofShot(11, 'Link dock', [-1.2, 1.52, 4.05], [0.1, 1.86, -1.14]),
  ngl: roofShot(12, 'Radio tower', [1.43, 1.25, 4.29], [0.11, 1.85, -1.32]),
  overview: { place: 'Studio', eye: [1.32, 1.41, 3.64], look: [0, 1.04, 0] },
  missing: {
    place: 'Outside city limits',
    roof: 1,
    eye: [2.76, 9.71, -2.34],
    look: [-1, 4.7, -23.52],
  },
};

export function destination(path) {
  if (path === '/contact/meeting') return shots.meeting;
  if (path === '/playground') return shots.arcade;
  const area = path.split('/')[1];
  return Object.hasOwn(shots, area) ? shots[area] : shots.missing;
}
const smooth = (t) => T.MathUtils.smoothstep(t, 0, 1);
const vector = new T.Vector3();
function move(v, coords, amount) {
  v.lerp(vector.fromArray(coords), amount);
}

const rideOffsets = [0, -0.59, 0.27, 0.59, -0.33, 0.53];

export function frameRide(eye, aim, state, lift, portrait, aspect = 1) {
  const {
    x,
    y,
    z,
    flight: { dx, dz, pilot },
  } = state;
  const weight = T.MathUtils.smoothstep(lift, 0.04, 0.9);
  if (!weight) return;
  // Orbit around the pilot. A straight blend can pass through their head
  // when a return trip heads toward the camera.
  const sweep = 0.68 * Math.atan2(-dx, Math.abs(dz)) + rideOffsets[pilot] * lift;
  const turn = Math.atan2(eye.x - x, eye.z - z) + sweep * weight;
  // Let the aircar and glider clear both edges on narrow phones. Ease the
  // look-ahead back in as the viewport widens, including during rotation.
  const wideRide = portrait && (pilot === 1 || pilot === 5);
  const fit = wideRide ? 1 - T.MathUtils.smoothstep(aspect, 0.58, 0.9) : 0;
  const distance = wideRide ? clamp(3.95 / aspect, 6.2, 10) : portrait ? 6.2 : 4.75;
  const range = T.MathUtils.lerp(Math.hypot(eye.x - x, eye.z - z), distance, weight);
  eye.set(
    x + Math.sin(turn) * range,
    T.MathUtils.lerp(eye.y, y + 2.12 + lift * 1.17, weight),
    z + Math.cos(turn) * range
  );
  const ahead = (0.91 - 0.75 * fit) / (Math.hypot(dx, dz) || 1);
  aim.lerp(vector.set(x + dx * ahead, y + 0.95, z + dz * ahead), weight);
}

export function frameJourney(view, aim, shot, t, portrait, atDesk) {
  const { eye, look, roof, portal } = shot;
  const baseFov = portrait ? 58 : 48;
  if (portal && t < 0.56) {
    // Align with the CRT before moving through its glass.
    const close = smooth(t / 0.36),
      dive = atDesk ? smooth(t / 0.56) : smooth((t - 0.31) / 0.25);
    if (!atDesk) move(view.position, [-2.57, 1.77, 0.85], close);
    move(view.position, atDesk ? [-3.24, 1.67, -0.87] : [-3.307, 1.67, -1.05], dive);
    move(aim, atDesk ? [-3.284, 1.668, -0.992] : screen, close);
    view.fov = T.MathUtils.lerp(baseFov, 74, dive);
  } else if (portal) {
    const pull = smooth((t - 0.56) / 0.36);
    // An actual desk entry ends on the active follow camera. A reader needs
    // the offset composition to leave space for its content.
    if (!shot.playable) {
      view.position.fromArray(eye);
      aim.fromArray(look);
      view.fov = baseFov;
    }
    move(view.position, [0, 1.53, -3.87], 1 - pull);
    aim.z = Math.min(aim.z, view.position.z - 1.5);
    view.fov = T.MathUtils.lerp(81, view.fov, pull);
  } else {
    const settle = roof ? smooth((t - 0.49) / 0.51) : smooth(t);
    move(view.position, eye, settle);
    move(aim, look, settle);
    view.fov = T.MathUtils.lerp(view.fov, baseFov, settle);
  }
  view.lookAt(aim);
  if (shot.playable) {
    view.updateProjectionMatrix();
    return;
  }
  const w = innerWidth,
    h = innerHeight;
  const shift = portrait || w < 820 ? 0 : w < 1100 ? 0.36 : 0.335;
  view.setViewOffset(w, h, w * shift * smooth((t - 0.72) / 0.28), 0, w, h);
}

export function journeyProgress(now, shot) {
  return clamp((now - shot.start) / shot.duration, 0, 1);
}
