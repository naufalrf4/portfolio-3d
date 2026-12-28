// Directions are in world metres. Each route has a physical destination and a
// final composition. The reader covers the right of the shot on wide screens.
import * as T from 'three';
import { clamp } from './movement.js';

const screen = [-3.35, 1.668, -1.162];
const shots = {
  projects: {
    place: 'Work rooftop',
    roof: 1,
    eye: [1.8, 1.68, -7.34],
    look: [2.98, 1.86, -14.18],
  },
  about: { place: 'The mural', roof: 3, eye: [12.5, 1.9, -20.5], look: [13.97, 2, -28.32] },
  contact: { place: 'Signal tower', roof: 4, eye: [9.8, 1.45, -37.3], look: [8.4, 2, -43.3] },
  playground: {
    place: 'Play rooftop',
    roof: 2,
    eye: [-10.55, 2.1, -20.75],
    look: [-9, 1.95, -26.16],
  },
  computer: { place: 'Inside the computer', portal: true, playable: true },
  experiment: {
    place: 'Inside the computer',
    portal: true,
    eye: [0.12, 1.45, 4.36],
    look: [0, 1.25, -2.73],
  },
  publications: {
    place: 'Press rooftop',
    roof: 7,
    eye: [13.45, 2.7, -7.82],
    look: [14.56, 1.85, -13.38],
  },
  auth: {
    place: 'Guestbook access',
    roof: 5,
    eye: [-10.72, 1.9, -38.1],
    look: [-9.35, 1.97, -43.18],
  },
  guestbook: {
    place: 'Message board',
    roof: 5,
    eye: [-7.94, 2.51, -37.6],
    look: [-9.5, 1.84, -43.18],
  },
  services: { place: 'Workshop', roof: 6, eye: [-13, 1.84, -7.67], look: [-11.54, 1.81, -14.16] },
  chat: { place: 'AI station', roof: 8, eye: [-13.74, 1.59, 4.44], look: [-12.08, 1.97, -2.26] },
  cv: { place: 'Archive', roof: 9, eye: [10.58, 2.18, 4.33], look: [11.94, 1.92, -1.38] },
  meeting: { place: 'Observatory', roof: 10, eye: [1.06, 2.85, 15.63], look: [0.08, 1.91, 10.4] },
  links: { place: 'Link dock', roof: 11, eye: [-13.2, 1.52, 15.55], look: [-11.9, 1.86, 10.36] },
  ngl: { place: 'Radio tower', roof: 12, eye: [13.43, 1.25, 15.79], look: [12.11, 1.85, 10.18] },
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
  if (path.startsWith('/playground/')) return shots.experiment;
  const area = path.split('/')[1];
  return Object.hasOwn(shots, area) ? shots[area] : shots.missing;
}
const smooth = (t) => T.MathUtils.smoothstep(t, 0, 1);
const vector = new T.Vector3();
function move(v, coords, amount) {
  v.lerp(vector.fromArray(coords), amount);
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
