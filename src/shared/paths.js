// Metres on the common y = 0 surface. Stable stop indices also identify routes in the HUD.
export const stops = [
  { name: 'Studio', path: '/', x: 0, z: 0 },
  { name: 'About', path: '/about', x: 3, z: -12, bounds: [-6, 6, -16, -9] },
  { name: 'Achievements', path: '/achievements', x: 0, z: 11.5 },
  { name: 'Work', path: '/projects', x: 14, z: -26, bounds: [6, 18, -31, -20] },
  { name: 'Contact', path: '/contact', x: 14.5, z: -12, bounds: [10, 19, -16, -9] },
  { name: 'Guestbook', path: '/guestbook', x: -7, z: -25, bounds: [-14, 0, -29, -20] },
  { name: 'Services', path: '/services', x: -11.5, z: -12, bounds: [-16, -7, -16, -9] },
  { name: 'Publications', path: '/publications', x: -12, z: 11.5 },
  { name: 'Assistant', path: '/chat', x: 12, z: 11.5 },
  { name: 'CV', path: '/cv', x: -12, z: 0 },
  { name: 'Meeting', path: '/contact/meeting', x: 12, z: 0 },
  { name: 'Links', path: '/links', x: -9.5, z: -42, bounds: [-16, -3, -46, -35] },
  { name: 'Anonymous Message', path: '/ngl', x: 8.5, z: -42, bounds: [1, 16, -46, -35] },
];

// Physics, edge lights and the printable map share one footprint per landing.
export const platforms = stops
  .slice(1)
  .map(({ bounds, x, z }) => bounds ?? [x - 5, x + 5, z - 4, z + 4]);
export const suspended = new Set([
  '/achievements',
  '/guestbook',
  '/chat',
  '/contact/meeting',
  '/links',
]);

// The guided order is independent of physical deck IDs used by movement and Presence.
export const tour = [0, 1, 6, 5, 3, 4, 10, 8, 2, 7, 9, 11, 12];
export const stopNumber = (area) => tour.indexOf(area) + 1;
export const nextStop = (area) => tour[stopNumber(area) % tour.length];

// Permanent deck geometry stays at y=0. Each span overlaps its landing by
// 26 cm, with narrower return lanes alongside the rear-facing displays.
function span(from, to, x1, z1, x2, z2, width = 2.6) {
  return { from, to, x1, z1, x2, z2, width };
}
export const paths = [
  span(0, 1, 0, -4.54, 0, -9.26),
  span(1, 6, -5.74, -12, -7.26, -12),
  span(1, 4, 5.74, -12, 10.26, -12),
  span(1, 5, -2.06, -15.74, -2.06, -20.26),
  span(6, 5, -10.5, -15.74, -10.5, -20.26, 2),
  span(3, 4, 16.6, -20.26, 16.6, -15.74, 2),
  span(5, 3, -0.26, -25, 6.26, -25),
  span(5, 11, -4.8, -28.74, -4.8, -35.26),
  span(3, 12, 9.45, -30.74, 9.45, -35.26),
  span(11, 12, -3.26, -42, 1.26, -42),
  span(6, 9, -8.2, -9.26, -8.2, -3.74, 2),
  span(4, 10, 15.8, -9.26, 15.8, -3.74, 2),
  span(9, 7, -15.8, 3.74, -15.8, 7.76, 2),
  span(10, 8, 15.8, 3.74, 15.8, 7.76, 2),
  span(7, 2, -7.26, 11.5, -4.74, 11.5),
  span(2, 8, 4.74, 11.5, 7.26, 11.5),
];

// Travel cost includes the distance walked across the roofs. Routing only by
// stop count would miss the shorter of the two sides of the southern loop.
const landings = paths.flatMap(({ from, to, x1, z1, x2, z2 }) => [
  { area: from, x: x1, z: z1 },
  { area: to, x: x2, z: z2 },
]);
const vertices = [...landings, ...stops.map(({ x, z }, area) => ({ x, z, area }))];
function findRoutes() {
  const next = vertices.map(() => vertices.map((_, i) => i));
  const distance = vertices.map((a, i) =>
    vertices.map((b, j) => {
      // Neighbouring pairs of landing indices belong to the same physical bridge.
      const across = i < landings.length && (i ^ 1) === j;
      return across || a.area === b.area ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity;
    })
  );
  for (let k = 0; k < landings.length; k++)
    for (let i = 0; i < vertices.length; i++)
      for (let j = 0; j < vertices.length; j++) {
        const d = distance[i][k] + distance[k][j];
        if (d >= distance[i][j]) continue;
        distance[i][j] = d;
        next[i][j] = next[i][k];
      }
  return next;
}
let routes;
// The first waypoint is the departure landing. Each caller can consume the
// returned list destructively without changing later routes.
export function waypoints(from, to) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || !stops[from] || !stops[to]) return [];
  routes ??= findRoutes();
  let i = landings.length + from;
  const end = landings.length + to;
  const points = [];
  do {
    i = routes[i][end];
    points.push({ ...vertices[i] });
  } while (i !== end);
  return points;
}
