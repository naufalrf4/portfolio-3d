import { initials } from '../../features/guestbook/entries.js';
import * as T from 'three';
import { assembly } from './terminal-model.js';
import { asset } from '../../shared/assets.js';
import { stops } from '../controls/movement.js';
import { platforms } from './district.js';
import { work } from '../../features/portfolio/projects.js';

const ivory = '#fff5df';
const black = '#0b0a1d';
const decks = {
  1: work.map(([slug, title, type, , tech]) => ({
    title,
    sub: tech || type,
    image: 'work/' + slug + '.webp',
    path: '/projects/' + slug,
  })),
  2: [
    { title: 'Ink knot', sub: 'Grab the mesh and twist it.', path: '/playground/knot' },
    { title: 'Signal bench', sub: 'Change the strength of a sensor.', path: '/playground/sensor' },
    { title: 'Print screen', sub: 'Dial in your own halftone.', path: '/playground/dots' },
  ],
  3: [
    { title: 'Naufal Rizqullah Firdaus', sub: 'Product & creative engineer', image: 'avatar.webp' },
    { title: 'Software to hardware', sub: 'See how I design and build.', path: '/about' },
    { title: 'Curriculum vitae', sub: 'Read my experience and skills.', path: '/cv' },
  ],
  4: [
    { title: 'Get in touch', sub: 'contact@naufalrf.net' },
    {
      title: 'Book a meeting',
      sub: 'See my availability in Jakarta time.',
      path: '/contact/meeting',
    },
  ],
  5: [{ title: 'Visitor wall', sub: 'See who stopped by the studio.' }],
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
  7: [
    {
      title: 'Drawing a knot with triangles',
      sub: 'Creative coding · Field notes',
      path: '/publications/ink-knot',
    },
  ],
  8: [{ title: 'Ask about my work', sub: 'Talk to my portfolio assistant.' }],
  9: [
    {
      title: 'Naufal Rizqullah Firdaus',
      sub: 'Experience · Skills · Education',
      image: 'avatar.webp',
    },
  ],
  10: [{ title: 'Book a meeting', sub: 'View times in Jakarta · UTC+7' }],
  11: [{ title: 'Around the web', sub: 'Links, socials & more' }],
  12: [{ title: 'Leave a question', sub: 'Send an anonymous message.' }],
};
const headings = stops.map((stop) => stop.name);
const action = [
  '',
  'Open project',
  'Try experiment',
  'View profile',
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
function fit(ctx, text, x, y, width, height, maxLines) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
  let line = '',
    rows = [];
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > width) {
      rows.push(line);
      line = word;
    } else line = next;
  }
  rows.push(line);
  for (let i = 0; i < Math.min(rows.length, maxLines); i++) {
    const value = i === maxLines - 1 && rows.length > maxLines ? rows[i] + '…' : rows[i];
    ctx.fillText(value, x, y + i * height, width);
  }
}
// Each distant landmark has its own lit face. Only the active tower allocates
// the detailed display, which moves between mounts at the middle of a portal.
export function createDisplays({ compact, invalidate, controls }) {
  const root = new T.Group();
  const data = { ...decks };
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
    // The two large faces are painted on demand and uploaded into WebGL.
    // Keep their source on the CPU to avoid blocking on a GPU canvas readback.
    if (w >= 512) canvas.getContext('2d', { willReadFrequently: true });
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 2;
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
      blending: T.AdditiveBlending,
      uniforms: { t: { value: 0 }, tint: { value: trim.color } },
      vertexShader:
        'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;
      uniform float t;uniform vec3 tint;
      void main(){
        float beam = pow(.5+.5*cos(75.398*v.x+t*1.33),28.);
        float sweep = pow(.5+.5*cos(v.y*70.-t*7.),9.);
        float fade = 1.-smoothstep(.08,1.,v.y);
        gl_FragColor=vec4(tint,(.035+beam*.14+.032*sweep)*fade);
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
      opacity: 0.29,
      depthWrite: false,
    })
  );
  front.add(strip);
  const emblem = new T.Group();
  front.add(emblem);
  const knot = new T.Mesh(
    new T.TorusKnotGeometry(0.48, 0.124, 68, 7),
    new T.MeshStandardMaterial({
      color: 0x65ffed,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.45,
    })
  );
  emblem.add(knot);
  const disk = new T.Mesh(new T.TorusGeometry(0.78, 0.012, 4, 48), trim);
  emblem.add(disk);
  const bars = Array.from({ length: 12 }, (_, i) => {
    const bar = new T.Mesh(new T.BoxGeometry(0.076, 1, 0.072), i % 3 ? trim : neon);
    bar.position.x = (i - 5.5) * 0.12;
    emblem.add(bar);
    return bar;
  });
  const focusPlane = new T.Mesh(
    new T.PlaneGeometry(1.98, 1.26),
    new T.MeshBasicMaterial({ toneMapped: false, map: texture(512, 320) })
  );
  front.add(focusPlane);
  let area = 0,
    active = 0,
    primary,
    secondary,
    age = 0,
    disposed = false,
    selectedImage = null;
  const current = () => data[area]?.[active];
  const scroller = controls.querySelector('small');
  const rotate = controls.querySelector('.auto-slide');
  let timer = 0,
    enabled = true,
    canRotate = false;
  function stop() {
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
        else schedule();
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
  function paint() {
    if (!area || disposed) return;
    const entry = current();
    const map = display.material.map,
      c = map.image.getContext('2d');
    c.setTransform(map.image.width / 1024, 0, 0, map.image.height / 512, 0, 0);
    c.clearRect(0, 0, 1024, 512);
    c.save();
    c.beginPath();
    c.moveTo(62, 0);
    c.lineTo(635, 0);
    c.lineTo(672, 40);
    c.lineTo(642, 412);
    c.lineTo(1024, 412);
    c.lineTo(982, 512);
    c.lineTo(0, 512);
    c.lineTo(0, 62);
    c.closePath();
    c.clip();
    c.fillStyle = '#090728ed';
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = primary;
    c.fillRect(0, 0, 1024, 8);
    c.fillStyle = '#70e8ff0e';
    for (let n = -8; n < 15; n++) {
      c.beginPath();
      c.moveTo(n * 110, 512);
      c.lineTo(n * 110 + 350, 0);
      c.lineTo(n * 110 + 360, 0);
      c.lineTo(n * 110 + 10, 512);
      c.fill();
    }
    c.fillStyle = secondary;
    c.font = 'bold 28px monospace';
    c.fillText('~/nau  /  ' + two(area + 1), 70, 55);
    c.textAlign = 'right';
    c.fillText(two(active + 1) + ' / ' + two(data[area].length), 615, 55);
    c.textAlign = 'left';
    c.fillStyle = primary;
    c.font = '112px Cover, sans-serif';
    c.fillText(headings[area].toUpperCase(), 41, 164, 576);
    c.fillStyle = ivory;
    c.font = area === 5 ? 'bold 46px sans-serif' : '78px Cover, sans-serif';
    const message = area === 5 && entry.author;
    fit(
      c,
      message ? '“' + entry.title + '”' : entry.title,
      46,
      area === 5 ? 243 : 257,
      565,
      area === 5 ? 55 : 71,
      area === 5 ? 3 : 2
    );
    c.fillStyle = secondary;
    c.font = 'bold 31px monospace';
    c.fillText(message ? '— ' + entry.author : entry.sub || '', 47, 404, 558);
    c.fillStyle = primary;
    c.fillRect(0, 448, 1024, 64);
    c.fillStyle = black;
    c.font = 'bold 34px monospace';
    c.fillText('‹', 34, 488);
    c.fillText('›', 962, 488);
    c.textAlign = 'center';
    c.fillText((entry.action || action[area]).toUpperCase() + '  ↗', 512, 490, 720);
    c.textAlign = 'left';
    c.fillStyle = '#15082333';
    for (let y = 0; y < 512; y += 5) c.fillRect(0, y, 1024, 1);
    c.restore();
    c.strokeStyle = secondary;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(1, 140);
    c.lineTo(1, 62);
    c.lineTo(62, 2);
    c.lineTo(138, 2);
    c.moveTo(990, 412);
    c.lineTo(1021, 412);
    c.lineTo(981, 510);
    c.lineTo(870, 510);
    c.stroke();
    map.needsUpdate = true;
    emblem.visible = [2, 4, 6, 8, 12].includes(area);
    knot.visible = disk.visible = area === 2 || area === 6;
    for (const bar of bars) bar.visible = !knot.visible;
    focusPlane.visible = !emblem.visible;
    if (focusPlane.visible) paintTile(entry);
    scroller.textContent = two(active + 1) + ' / ' + two(data[area].length);
  }
  function paintTile(entry) {
    const map = focusPlane.material.map,
      c = map.image.getContext('2d');
    c.fillStyle = secondary;
    c.fillRect(0, 0, 512, 320);
    c.fillStyle = '#130f28';
    c.fillRect(7, 7, 498, 306);
    const pilot = Number.isInteger(entry.pilot);
    const url = pilot ? 'pilots.webp' : entry.avatar || entry.image;
    if (selectedImage && selectedImage.id !== url) releaseImage();
    if (url && !selectedImage) {
      const img = (selectedImage = new Image());
      img.id = url;
      img.decoding = 'async';
      img.onload = () => {
        if (!disposed && selectedImage === img && current()) {
          paintTile(current());
          invalidate(0.25);
        }
      };
      if (entry.avatar) {
        img.crossOrigin = 'anonymous';
        img.referrerPolicy = 'no-referrer';
        img.src = entry.avatar;
      } else img.src = asset(url);
    }
    if (area === 5 && entry.author) {
      c.save();
      c.translate(256, 143);
      c.fillStyle = primary;
      c.beginPath();
      c.arc(0, 0, 120, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = black;
      c.font = '105px Cover,sans-serif';
      c.textAlign = 'center';
      c.fillText(initials(entry.author), 0, 32, 165);
      if (url && selectedImage?.complete && selectedImage.naturalWidth) {
        c.beginPath();
        c.arc(0, 0, 111, 0, Math.PI * 2);
        c.clip();
        if (pilot) {
          const w = selectedImage.naturalWidth / 6;
          c.drawImage(
            selectedImage,
            w * entry.pilot,
            0,
            w,
            selectedImage.naturalHeight,
            -111,
            -111,
            222,
            222
          );
        } else c.drawImage(selectedImage, -111, -111, 222, 222);
      }
      c.restore();
      c.fillStyle = secondary;
      c.font = 'bold 25px monospace';
      c.textAlign = 'center';
      c.fillText(entry.author, 256, 300, 454);
      c.textAlign = 'left';
    } else if (url && selectedImage?.complete && selectedImage.naturalWidth) {
      const img = selectedImage;
      const factor = Math.min(484 / img.naturalWidth, 289 / img.naturalHeight);
      const width = img.naturalWidth * factor,
        height = img.naturalHeight * factor;
      c.drawImage(img, (512 - width) / 2, (320 - height) / 2, width, height);
    } else if (area === 5) {
      c.fillStyle = primary;
      c.fillRect(28, 43, 456, 212);
      c.beginPath();
      c.moveTo(77, 248);
      c.lineTo(77, 295);
      c.lineTo(149, 248);
      c.fill();
      c.fillStyle = black;
      c.font = 'bold 87px monospace';
      c.fillText('>_ ' + two(active + 1), 76, 177, 358);
      c.fillRect(70, 200, 350, 10);
    } else if (area === 10) {
      c.fillStyle = primary;
      c.fillRect(65, 43, 382, 52);
      for (let i = 0; i < 21; i++) {
        c.fillStyle = i === 11 ? primary : i % 5 === 0 ? secondary : '#363456';
        c.fillRect(66 + (i % 7) * 56, 110 + 55 * Math.floor(i / 7), 44, 44);
      }
    } else if (area === 11) {
      c.save();
      c.translate(256, 160);
      c.rotate(-0.47);
      c.lineWidth = 23;
      for (let i = -1; i <= 1; i += 2) {
        c.strokeStyle = i === 1 ? primary : secondary;
        c.beginPath();
        c.roundRect(i * 79 - 96, -53, 192, 106, 53);
        c.stroke();
      }
      c.restore();
    } else {
      c.fillStyle = primary;
      c.font = '96px Cover, sans-serif';
      c.fillText('Aa', 44, 130);
      c.fillStyle = secondary;
      c.fillRect(44, 154, 160, 7);
      for (let i = 0; i < 7; i++) {
        c.fillStyle = i === 0 ? secondary : ivory;
        c.fillRect(250, 64 + 28 * i, 193 - (i % 3) * 24, 11);
      }
    }
    map.needsUpdate = true;
  }
  function releaseImage() {
    if (!selectedImage) return;
    selectedImage.onload = null;
    selectedImage.removeAttribute('src');
    selectedImage = null;
  }
  function refresh() {
    stop();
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
    paint();
    invalidate(0.92);
  }
  function setFeed(id, rows) {
    data[id] = rows.length ? rows : decks[id];
    if (area === id) refresh();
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
      area = next;
      if (!area) releaseImage();
      if (area) {
        front.position.copy(faces[area - 1].position);
        refresh();
      }
    }
    front.visible = !!area;
    controls.hidden = !area || !visible || !!state.flight || data[area].length < 2;
    canRotate = !controls.hidden && !reduced && !state.falling;
    rotate.hidden = reduced;
    if (canRotate) schedule();
    else stop();
    if (!area) return;
    front.position.y = 3.16;
    const depth = view.position.distanceTo(front.position);
    const base = T.MathUtils.clamp(Math.min(view.aspect * 0.125, 0.153) * depth, 0.26, 1);
    // Grow the portrait screen upwards, keeping the emitter and the touch controls clear.
    const playerScale =
      view.aspect < 0.97 ? T.MathUtils.clamp(view.aspect * 0.182 * depth, base, 1) : base;
    const lift = (playerScale - base) * surface.parameters.height * 0.5 * (1 - reader);
    // As the reader opens, compose the entire projection alongside its pilot.
    const readerScale = Math.min(0.64, Math.max(0.34, view.aspect * depth * 0.035));
    const scale = T.MathUtils.lerp(playerScale, readerScale, reader);
    front.scale.setScalar(scale);
    front.position.y += lift;
    fan.position.y = (-1.56 - lift) / scale;

    fan.scale.y = 1 / scale;
    age += dt;
    const progress = reduced ? 1 : Math.min(age / 0.68, 1),
      force = (1 - progress) ** 3;
    const phase = area * 1.81;
    const idle = reduced ? 0 : Math.sin(time * 1.65 + phase);
    display.scale.set(1, 1 - 0.93 * force, 1);
    display.position.set(0, idle * 0.048, 0.026);
    display.rotation.y = -0.047 + idle * 0.033;
    fan.material.uniforms.t.value = time;
    led.rotation.z = time * 1.2;
    led.position.y = (-2.7 - lift + 0.074 * idle) / scale;
    strip.scale.x = 0.61;
    strip.position.set(-0.97, reduced ? 0 : 1.13 * Math.sin(time * 1.65), 0.13);
    const x = 1.84 + force * (area % 2 ? 0.65 : -0.4);
    focusPlane.position.set(x, 0.18 + idle * 0.12, 0.57 - 0.36 * force);
    focusPlane.rotation.set(-0.04, -0.19 + 0.16 * force, 0.032 - 0.08 * force);
    emblem.position.set(x, 0.18 + idle * 0.105, 0.72);
    knot.rotation.set(time * 0.38, phase + time * 0.61, force * 2);
    disk.rotation.y = idle * 0.43;
    for (let i = 0; i < bars.length; i++)
      bars[i].scale.y = 0.26 + Math.abs(Math.cos(i * 0.89 + time * 2)) * 1.24;
  }
  return {
    root,
    prepare(renderer) {
      renderer.initTexture(display.material.map);
      renderer.initTexture(focusPlane.material.map);
    },
    page,
    setFeed,
    update,
    setRole(role) {
      primary = role.primary;
      secondary = role.secondary;
      trim.color.set(secondary).multiplyScalar(1.8);
      neon.color.set(primary).multiplyScalar(1.4);
      knot.material.color.set(primary);
      knot.material.emissive.set(secondary);
      for (const f of faces) paintFace(f);
      paint();
    },
    pick(ray) {
      if (!root.visible || !area) return;
      const [hit] = ray
        .intersectObject(front, true)
        .filter(
          (h) =>
            h.object.visible && h.object.parent.visible && ![strip, fan, led].includes(h.object)
        );
      if (!hit) return;
      if (
        hit.object === display &&
        data[area].length > 1 &&
        (hit.uv.x < 0.15 || hit.uv.x > 0.85) &&
        hit.uv.y < 0.26
      ) {
        page(hit.uv.x < 0.5 ? -1 : 1);
        return { changed: true };
      }
      return { path: current().path || stops[area].path };
    },
    stop,
    dispose() {
      disposed = true;
      stop();
      rotate.onclick = null;
      controls.hidden = true;
      releaseImage();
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
