import * as T from 'three';
import { assembly } from './terminal-model.js';
import { createVisitorWall, mixNotes, sameNotes } from './visitor-wall.js';
import { drawPanel, drawPlate, drawPreview, projectionSource } from './projection-paint.js';
import { stops, platforms } from '../../shared/paths.js';
import { work } from '../../features/portfolio/projects.js';

const ivory = '#fff5df';
const decks = {
  1: [
    {
      title: 'Naufal Rizqullah Firdaus',
      sub: 'Product & creative engineer',
      image: 'portrait.webp',
    },
    { title: 'Software to hardware', sub: 'See how I design and build.', path: '/about' },
    { title: 'Curriculum vitae', sub: 'Read my résumé here.', path: '/cv', action: 'View CV' },
  ],
  2: [{ title: 'Achievements', sub: 'Browse competitions and awards.', path: '/achievements' }],
  3: work.map(([slug, title, type, , tech]) => ({
    title,
    sub: tech || type,
    image: 'work/' + slug + '.webp',
    path: '/projects/' + slug,
  })),
  4: [
    { title: 'Get in touch', sub: 'contact@naufalrf.net' },
    {
      title: 'Book a meeting',
      sub: 'See my availability in Jakarta time.',
      path: '/contact/meeting',
      action: 'Check dates',
    },
  ],
  5: [{ title: 'Visitor wall', sub: 'Open the guestbook to see public notes.' }],
  6: [
    {
      title: 'Product engineering',
      sub: 'Web apps, interfaces and APIs',
      path: '/projects?focus=Web',
    },
    {
      title: 'Hardware & IoT',
      sub: 'Sensors, devices and dashboards',
      path: '/projects?focus=Hardware',
    },
    { title: 'AI & automation', sub: 'Tools for everyday workflows', path: '/projects?focus=AI' },
  ],
  7: [{ title: 'Technical writing', sub: 'Browse my articles.', path: '/publications' }],
  8: [{ title: 'Ask about my work', sub: 'Talk to my portfolio assistant.' }],
  9: [
    {
      title: 'Naufal Rizqullah Firdaus',
      sub: 'Read my résumé here.',
      image: 'portrait.webp',
    },
  ],
  10: [{ title: 'Book a meeting', sub: 'View times in Jakarta · UTC+7' }],
  11: [{ title: 'Around the web', sub: 'Links, socials & more' }],
  12: [{ title: 'Leave a question', sub: 'Send an anonymous message.' }],
};
const headings = stops.map((stop) => stop.name);
const action = [
  '',
  'View profile',
  'View achievements',
  'Open project',
  'Contact',
  'Open guestbook',
  'View work',
  'Read more',
  'Start a chat',
  'View CV',
  'Check dates',
  'Browse links',
  'Open NGL',
];
const two = (n) => String(n).padStart(2, '0');
const sameSlide = (a, b) =>
  a.title === b.title &&
  a.sub === b.sub &&
  a.image === b.image &&
  a.remote === b.remote &&
  a.path === b.path &&
  a.action === b.action;
// Each distant landmark has its own lit face. Only the active tower allocates
// the detailed display, which moves between mounts at the middle of a portal.
export function createDisplays({ compact, invalidate, controls }) {
  const root = new T.Group();
  const data = { ...decks };
  let visitors = [],
    previous;
  const slate = new T.MeshStandardMaterial({ color: 0x1a1834, roughness: 0.28, metalness: 0.74 });
  const trim = new T.MeshBasicMaterial({ color: 0xaaf9ff });
  const neon = new T.MeshBasicMaterial({ color: 0xef4753 });
  const mounts = assembly(root, false, true);
  const surface = new T.PlaneGeometry(5.42, 2.71);
  const faces = [];
  function texture(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    // The large faces are painted on demand and uploaded into WebGL.
    // Keep their source on the CPU to avoid blocking on a GPU canvas readback.
    if (w >= 512) canvas.getContext('2d', { willReadFrequently: true });
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    // Sample the text canvas directly. Downsampled mip levels blur small
    // letterforms and require a new pyramid on every page change.
    if (w >= 320) {
      tex.generateMipmaps = false;
      tex.minFilter = T.LinearFilter;
    } else tex.anisotropy = 2;
    return tex;
  }
  const layer = (map) =>
    new T.Mesh(
      surface,
      new T.MeshBasicMaterial({ map, toneMapped: false, transparent: true, depthWrite: false })
    );
  for (const [area, stop] of stops.entries()) {
    if (!area) continue;
    const x = stop.x,
      z = platforms[area - 1][2] + 0.33;
    const f = layer(texture(256, 128));
    f.position.set(x, 2.85, z);
    f.userData.area = area;
    root.add(f);
    faces.push(f);
    // A recessed emitter replaces the solid billboard. The luminous image is suspended above it.
    mounts.disc(slate, 0.74, 0.024, [x, 0.012, z], [0, 0, 0]);
    mounts.disc(trim, 0.56, 0.005, [x, 0.027, z], [0, 0, 0]);
    mounts.disc(slate, 0.43, 0.006, [x, 0.03, z], [0, 0, 0]);
    mounts.disc(neon, 0.21, 0.004, [x, 0.037, z], [0, 0, 0]);
  }
  mounts.build();
  const display = layer(texture(compact ? 768 : 1152, compact ? 384 : 576));
  // A fan of laser paths and scan lines links the floating pieces to one emitter.
  const fan = new T.Mesh(
    new T.CylinderGeometry(2.77, 0.16, 2.61, 28, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      uniforms: { t: { value: 0 }, tint: { value: trim.color }, visibility: { value: 1 } },
      vertexShader:
        'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;
      uniform float t;uniform vec3 tint;uniform float visibility;
      void main(){
        float beam = pow(.5+.5*cos(75.398*v.x+t*1.33),28.);
        float sweep = pow(.5+.5*cos(v.y*70.-t*7.),9.);
        float fade = 1.-smoothstep(.08,1.,v.y);
        gl_FragColor=vec4(tint,(.019+beam*.09+.021*sweep)*fade*visibility);
      }`,
    })
  );
  fan.position.y = -1.285;
  fan.scale.z = 0.24;
  const led = new T.Mesh(new T.TorusGeometry(0.76, 0.014, 4, 48, 4.7), trim);
  led.position.y = -2.35;
  led.rotation.x = Math.PI / 2;
  const front = new T.Group();
  front.add(fan, led);
  front.add(display);
  root.add(front);
  const strip = new T.Mesh(
    new T.PlaneGeometry(5.37, 0.029),
    new T.MeshBasicMaterial({
      color: 0xbfffff,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
    })
  );
  front.add(strip);
  const focusPlane = layer(texture(512, 360));
  focusPlane.scale.set(2.21 / surface.parameters.width, 1.56 / surface.parameters.height, 1);
  focusPlane.name = 'Rooftop artwork';
  focusPlane.renderOrder = 2;
  display.name = 'Rooftop copy';
  display.renderOrder = 1;
  strip.renderOrder = 2;
  front.add(focusPlane);
  const previews = [1, 2].map((step) => {
    const card = layer(compact ? texture(320, 160) : texture(448, 224));
    card.name = 'Rooftop preview ' + step;
    card.userData.step = step;
    card.renderOrder = 2;
    card.visible = false;
    front.add(card);
    return card;
  });
  const tiles = [focusPlane, ...previews];
  const images = new Map();
  let wall,
    area = 0,
    active = 0,
    primary,
    secondary,
    age = 0,
    disposed = false;
  const current = () => data[area]?.[active];
  const scroller = controls.querySelector('small');
  const open = controls.querySelector('.frame-count');
  function selection(entry = current()) {
    if (!entry || !front.visible || !root.visible) return;
    const path = entry.path || stops[area].path;
    if (path !== stops[area].path || ![1, 2, 5, 7, 10, 11].includes(area)) return { path };
    return { path, selected: entry };
  }
  const rotate = controls.querySelector('.auto-slide');
  let timer = 0,
    enabled = true,
    canRotate = false;
  function stop() {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
  }
  function schedule() {
    if (!enabled || !canRotate || timer || disposed) return;
    timer = setTimeout(
      () => {
        timer = 0;
        if (
          !document.hidden &&
          !controls.closest('.mapping,.inspecting') &&
          !controls.closest('[inert]') &&
          (!controls.matches(':focus-within') || document.activeElement === rotate)
        )
          page(1, false);
      },
      area === 5 ? 8200 : 6700
    );
  }
  rotate.onclick = () => {
    enabled = !enabled;
    rotate.setAttribute('aria-pressed', String(enabled));
    rotate.textContent = enabled ? 'Ⅱ' : '▶';
    if (enabled) schedule();
    else stop();
  };
  function paintFace(face) {
    const map = face.material.map,
      c = map.image.getContext('2d');
    c.clearRect(0, 0, 256, 128);
    c.fillStyle = '#06081cab';
    c.fillRect(0, 42, 256, 60);
    c.fillStyle = primary;
    c.fillRect(0, 39, 68, 3);
    c.fillStyle = secondary;
    c.fillRect(188, 102, 68, 3);
    c.fillStyle = ivory;
    c.textAlign = 'center';
    c.font = '52px Cover, sans-serif';
    c.fillText(headings[face.userData.area].toUpperCase(), 128, 88, 234);
    map.needsUpdate = true;
  }
  function paint(step = 0) {
    if (!area || disposed) return;
    scroller.textContent = two(active + 1) + ' / ' + two(data[area].length);
    const item = current();
    const title = item.author ? 'Note by ' + item.author : item.title;
    open.setAttribute('aria-description', title);
    display.visible = area !== 5;
    if (area === 5) {
      if (!wall) {
        const [left, right] = platforms[area - 1];
        const map = compact ? texture(1280, 640) : texture(1920, 960);
        wall = createVisitorWall(right - left - 0.6, map, invalidate);
        front.add(wall.mesh);
      }
      wall.mesh.visible = true;
      for (const card of tiles) card.visible = false;
      wall.show(data[area], active, primary, secondary, step);
      return;
    }
    const entry = current();
    const map = display.material.map;
    drawPanel(
      map.image,
      area,
      active,
      data[area],
      entry.action || action[area],
      primary,
      secondary
    );
    map.needsUpdate = true;
    // Retain the intersection of successive windows. A single step promotes
    // an already decoded thumbnail and admits at most one new picture.
    const deck = data[area];
    const needed = new Set();
    for (const [offset, tile] of tiles.entries()) {
      tile.visible = offset < deck.length;
      if (!tile.visible) {
        tile.userData.url = null;
        continue;
      }
      const index = (active + offset) % deck.length;
      const row = deck[index];
      const withArt = !offset || row.image || row.remote || area === 6 || area === 4;
      const url = withArt ? projectionSource(area, index, row) : undefined;
      tile.userData.index = index;
      tile.userData.url = url;
      if (url) needed.add(url);
    }
    releaseImages(needed);
    for (const url of needed) {
      if (images.has(url)) continue;
      const img = new Image();
      images.set(url, img);
      img.decoding = 'async';
      if (url.startsWith('https:')) {
        img.crossOrigin = 'anonymous';
        img.referrerPolicy = 'no-referrer';
      }
      img.onload = () => {
        if (disposed || images.get(url) !== img) return;
        for (const tile of tiles) if (tile.userData.url === url) paintTile(tile);
        invalidate(0.25);
      };
      img.src = url;
    }
    for (const tile of tiles) if (tile.visible) paintTile(tile);
  }
  function paintTile(tile) {
    const { url, index } = tile.userData;
    const map = tile.material.map;
    const img = images.get(url);
    const ready = img?.complete && img.naturalWidth ? img : null;
    if (tile === focusPlane) drawPlate(map.image, area, ready, primary, secondary);
    else drawPreview(map.image, area, index, data[area][index], ready, primary, secondary);
    map.needsUpdate = true;
  }
  function releaseImages(keep) {
    for (const [url, img] of images) {
      if (keep?.has(url)) continue;
      img.onload = null;
      img.removeAttribute('src');
      images.delete(url);
    }
  }
  function refresh() {
    stop();
    if (area === 5) data[5] = visitors.length ? mixNotes(visitors, previous) : decks[5];
    active = 0;
    age = 0;
    paint();
    invalidate(0.91);
  }
  function page(delta, manual = true) {
    if (manual) stop();
    if (!area || data[area].length < 2) return;
    active = (active + delta + data[area].length) % data[area].length;
    age = 0;
    paint(delta);
    invalidate(0.92);
  }
  function setFeed(id, rows) {
    if (id === 5) {
      if (sameNotes(visitors, rows)) return;
      visitors = rows;
      if (area === id) {
        previous = current();
        refresh();
      }
      return;
    }
    const next = rows.length ? rows : decks[id];
    const old = data[id];
    if (old.length === next.length && old.every((row, i) => sameSlide(row, next[i]))) return;
    const selected = old[active];
    data[id] = next;
    if (area !== id) return;
    if (next.length === 1) stop();
    const match = next.findIndex(
      (row) =>
        row.path === selected.path &&
        (row.title === selected.title || selected.path?.startsWith('/projects/'))
    );
    if (match < 0) return refresh();
    active = match;
    paint();
    invalidate(0.25);
  }
  function update(state, time, dt, reduced, visible, view, reader = 0) {
    const scan = state.powerPilot === 0 && state.power > 0;
    const strength = scan ? (reduced ? 0.5 : Math.sin(state.power * Math.PI)) : 0;
    const next = state.cyber ? 0 : state.area;
    for (const f of faces) {
      // Keep the camera path through the landing clear of double-sided signs.
      f.visible = f.userData.area !== next && f.userData.area !== state.leap?.to;
      f.scale.setScalar(0.82 + strength * 0.34);
      f.material.opacity = 0.75 + 0.25 * strength;
    }
    root.visible = !state.cyber;
    if (next !== area) {
      if (area === 5) {
        previous = current();
        wall.hide();
      }
      releaseImages();
      area = next;
      if (area) {
        front.position.copy(faces[area - 1].position);
        refresh();
      }
    }
    const clearance = view.position.z - front.position.z;
    // The follow camera can orbit through an emitter. Fade the fan before
    // its additive shell fills the view and hide the reverse side.
    front.visible = !!area && clearance > 0.45;
    fan.material.uniforms.visibility.value = T.MathUtils.smoothstep(clearance, 0.7, 2.6);
    controls.hidden = !front.visible || !visible || !!state.flight || data[area].length < 2;
    canRotate = !controls.hidden && !reduced && !document.hidden;
    rotate.hidden = reduced;
    if (canRotate) schedule();
    else stop();
    if (!front.visible) return;
    front.position.y = 3.16;
    const depth = view.position.distanceTo(front.position);
    const base = T.MathUtils.clamp(Math.min(view.aspect * 0.125, 0.153) * depth, 0.26, 1);
    // Grow the portrait screen upwards, keeping the emitter and the touch controls clear.
    const portrait = view.aspect < 0.97;
    const stacked = view.aspect < 0.66;
    const multi = area !== 5 && data[area].length > 1;
    const height = view.view?.fullHeight ?? Infinity;
    const shortWide = !portrait && height <= 580;
    let playerScale = portrait ? T.MathUtils.clamp(view.aspect * 0.182 * depth, base, 1) : base;
    if (multi) {
      // Leave the top HUD clear. Two cards above the main plate take
      // more vertical space than two cards next to it at the wider FOV.
      const byWidth = view.aspect * (stacked ? 0.182 : portrait ? 0.133 : 0.106);
      const byHeight = stacked
        ? (0.47 - 118 / height) / 3.38
        : (0.45 - (shortWide ? 55 : 141) / height) / surface.parameters.height;
      playerScale = T.MathUtils.clamp(Math.min(byWidth, byHeight) * depth, 0.22, 1);
    }
    const phoneMargin = area === 5 && view.aspect < 0.7 ? 0.18 : 0;
    const lift =
      ((playerScale - base) * surface.parameters.height * 0.5 + phoneMargin) * (1 - reader);
    // As the reader opens, compose the entire projection alongside its pilot.
    const readerScale = Math.min(0.64, Math.max(0.34, view.aspect * depth * 0.035));
    const scale = T.MathUtils.lerp(area === 5 ? 1 : playerScale, readerScale, reader);
    front.scale.setScalar(scale);
    front.position.y += lift;
    fan.position.y = (-1.56 - lift) / scale;

    fan.scale.y = 1 / scale;
    age += dt;
    const progress = reduced ? 1 : Math.min(age / 0.68, 1),
      force = (1 - progress) ** 3;
    const phase = area * 1.81;
    const idle = reduced ? 0 : Math.sin(time * 1.65 + phase);
    fan.material.uniforms.t.value = reduced ? 0 : time;
    led.rotation.z = reduced ? 0 : time * 1.2;
    led.position.y = (-2.7 - lift + 0.074 * idle) / scale;
    fan.scale.x = area === 5 ? 2.2 : 1;
    strip.visible = area !== 5 && !reduced;
    if (area === 5) {
      const approach = reduced ? 0 : T.MathUtils.clamp(stops[area].z - state.z, 0, 3.7);
      wall.update(progress, approach * (1 - reader));
      return;
    }
    // The illustrator's plate floats in front of the type. Move them
    // through different depths while preserving character height on the page.
    const spread = multi ? 1 - T.MathUtils.smoothstep(reader, 0.14, 0.62) : 0;
    let side = view.aspect < 1.5 ? -0.73 : 0;
    if (portrait) side = -1.36;
    if (shortWide && view.aspect >= 1.72) side = view.view.fullWidth < 605 ? 0.9 : 0.56;
    const offset = stacked ? 0 : side * spread;
    const drop = stacked ? -0.32 * spread : 0;
    // The achievement cups project past the rear lip of their landing.
    const cups = area === 2 && !stacked;
    const cardDepth = cups ? 0.35 / scale : -0.085 - 0.3 * force;
    for (let i = 0; i < previews.length; i++) {
      const card = previews[i];
      card.visible = spread > 0 && card.userData.step < data[area].length;
      if (!card.visible) continue;
      const pair = data[area].length > 2;
      const x = stacked ? (pair ? (i - 0.5) * 2.79 : 0) : offset + (cups ? 4.12 : 4.28);
      const y = stacked ? drop + 2.116 : pair ? (0.5 - i) * 1.405 : 0;
      card.material.opacity = spread;
      card.scale.setScalar(cups ? 0.454 : 0.486);
      card.position.set(x, (cups ? y * 0.94 - 0.07 : y) + idle * (i ? 0.018 : -0.018), cardDepth);
      card.rotation.y = stacked ? 0 : -0.085;
    }
    display.position.set(offset - 0.14 * force, drop + idle * 0.03, 0.026 - 0.28 * force);
    display.rotation.y = -0.033 + idle * 0.015;
    strip.scale.x = 0.61;
    strip.position.set(offset - 0.97, drop + 1.13 * Math.sin(time * 1.65), 0.13);
    focusPlane.position.set(
      offset + 1.76 + force * 0.24,
      drop + 0.21 + idle * 0.058,
      0.36 - 0.19 * force
    );
    focusPlane.rotation.set(-0.018, -0.15 + 0.19 * force, 0.036 - 0.11 * force);
  }
  return {
    root,
    prepare(renderer) {
      renderer.initTexture(display.material.map);
      for (const tile of tiles) renderer.initTexture(tile.material.map);
    },
    page,
    setFeed,
    update,
    setRole(role) {
      primary = role.primary;
      secondary = role.secondary;
      trim.color.set(secondary).multiplyScalar(1.12);
      neon.color.set(primary);
      for (const f of faces) paintFace(f);
      paint();
    },
    selection,
    pick(ray) {
      if (!root.visible || !front.visible || !area) return;
      const [hit] = ray
        .intersectObject(front, true)
        .filter(
          (h) =>
            h.object.visible && h.object.parent.visible && ![strip, fan, led].includes(h.object)
        );
      if (!hit) return;
      if (previews.includes(hit.object)) {
        page(hit.object.userData.step);
        return { changed: true };
      }
      if (hit.object === wall?.mesh && data[area].length > 1 && hit.uv.y < 0.11) {
        const x = hit.uv.x * 3 - 1;
        if (x >= 0 && x <= 1 && (x < 0.18 || x > 0.82)) {
          page(x < 0.5 ? -1 : 1);
          return { changed: true };
        }
      }
      if (
        hit.object === display &&
        data[area].length > 1 &&
        (hit.uv.x < 0.15 || hit.uv.x > 0.85) &&
        hit.uv.y < 0.26
      ) {
        page(hit.uv.x < 0.5 ? -1 : 1);
        return { changed: true };
      }
      if (hit.object === wall?.mesh) return selection(wall.noteAt(hit.uv));
      return selection();
    },
    stop,
    dispose() {
      disposed = true;
      stop();
      rotate.onclick = null;
      controls.hidden = true;
      releaseImages();
      wall?.hide();
      const meshes = new Set(),
        materials = new Set();
      root.traverse((node) => {
        if (node.isMesh) {
          meshes.add(node.geometry);
          materials.add(node.material);
        }
      });
      for (const geo of meshes) geo.dispose();
      for (const mat of materials) {
        mat.map?.dispose();
        mat.dispose();
      }
    },
  };
}
