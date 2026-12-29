// Run on an Astro production build. Browser transfers are measured separately.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dist = process.env.DIST_DIR
  ? pathToFileURL(process.env.DIST_DIR + '/')
  : new URL('../dist/', import.meta.url);
export const limits = {
  homeJS: 150 * 1024,
  readerJS: 100 * 1024,
  home: 1024 ** 2,
  scene: 2 * 1024 ** 2,
};
const files = readdirSync(dist, { recursive: true }).map((p) => '/' + p.replaceAll('\\', '/'));
const read = (path) => readFileSync(new URL(path.slice(1), dist));
const sizes = new Map();
function size(path) {
  if (!sizes.has(path)) {
    const data = read(path);
    sizes.set(path, Math.min(data.length, gzipSync(data, { level: 9 }).length));
  }
  return sizes.get(path);
}
const sum = (paths) => [...paths].reduce((total, path) => total + size(path), 0);
const chunks = files.filter((p) => p.startsWith('/_astro/') && /\.m?js$/.test(p));
const sources = new Map(chunks.map((path) => [path, read(path).toString()]));
const world = chunks.filter(
  (p) => sources.get(p).includes('jumpsLanded') && sources.get(p).includes('jumpTarget')
);
const three = chunks.filter((p) => /__THREE__|THREE\.WebGLRenderer:/.test(sources.get(p)));
assert.ok(
  world.length && three.length,
  'Build dist and verify the engine markers before measuring'
);

function initial(path) {
  const html = read(path).toString();
  const js = new Set();
  function include(file) {
    if (js.has(file)) return;
    assert.ok(sources.has(file), 'Missing built script ' + file);
    js.add(file);
    // Follow static imports, side effects and re-exports, never import().
    const links = sources
      .get(file)
      .matchAll(/(?:^|[;}])\s*(?:import|export)\s*(?:[^;'"`]*?\bfrom\s*)?["'`]([^"'`]+)["'`]/gm);
    for (const [, link] of links) include(new URL(link, 'https://build.invalid' + file).pathname);
  }
  for (const [, link] of html.matchAll(
    /<(?:script|link)\b[^>]*?(?:src|href)="(\/_astro\/[^"]+\.m?js)"/g
  ))
    include(link);
  assert.ok(js.size, 'No initial script for ' + path);
  for (const file of [...world, ...three])
    assert.ok(!js.has(file), 'Scene in initial bundle ' + path);
  return js;
}
export const shell = initial('/index.html');
const readers = files.filter((p) => p !== '/index.html' && p.endsWith('.html'));
assert.ok(readers.length, 'Build the reader routes first');
const readerJS = Math.max(...readers.map((path) => sum(initial(path))));
const styles = files.filter((p) => p.startsWith('/_astro/') && p.endsWith('.css'));
const font = read('/index.html')
  .toString()
  .match(/\/assets\/display\.(?:woff2|ttf)\b/)?.[0];
assert.ok(font, 'No display font preloaded on Home');
const homeMedia = [
  '/favicon.svg',
  font,
  '/assets/pilots.webp',
  '/assets/nau.webmanifest',
  '/assets/app-192.png',
];
const poster = Math.max(size('/assets/studio.webp'), size('/assets/studio-touch.webp'));
const lazy = chunks.filter((path) => !shell.has(path));
const sceneMedia = files.filter((p) =>
  /^\/assets\/(?:face\.webp|portrait\.webp|asphalt.*\.webp|rooftop\.hdr|.*\.(?:glb|ktx2))$/.test(p)
);
export const sceneFiles = new Set([...lazy, ...sceneMedia]);
const values = {
  homeJS: sum(shell),
  readerJS,
  home: sum(shell) + sum(styles) + size('/index.html') + sum(homeMedia) + poster,
  scene: sum(lazy) + sum(sceneMedia),
};
const failures = Object.keys(limits).filter((key) => values[key] > limits[key]);
const report = {
  ok: !failures.length,
  limits,
  values,
  failures,
  readerCount: readers.length,
  method:
    'Bytes at gzip level 9 or raw if smaller. Home uses the larger responsive poster. Radio, optional sound and article images are separate.',
  chunks: chunks.map((path) => ({ path, initial: shell.has(path), bytes: size(path) })),
  homeMedia: Object.fromEntries(homeMedia.map((path) => [path, size(path)])),
  sceneMedia: Object.fromEntries(sceneMedia.map((path) => [path, size(path)])),
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const json = JSON.stringify(report, null, 2);
  if (process.env.REPORT) writeFileSync(process.env.REPORT, json + '\n');
  console.log(json);
  if (failures.length) process.exitCode = 1;
}
