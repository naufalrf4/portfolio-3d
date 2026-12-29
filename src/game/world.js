import { pilots } from '../shared/pilots.js';
import { lighting } from './render/lighting.js';
import * as T from 'three';
import { createCyberspace } from './environment/cyberspace.js';
import { destination, frameJourney, journeyProgress } from './controls/journey.js';
import { createWalk } from './controls/walk.js';
import { createSkyways } from './environment/skyways.js';
import { createPlayers } from './peers/players.js';
import { createGear } from './character/gear.js';
import { createRunner } from './character/runner.js';
import { nextStop } from '../shared/paths.js';
import { createRoom } from './environment/room.js';
import { createCity } from './environment/city.js';
import { createDistrict, platforms } from './environment/district.js';
import { createRooftop } from './environment/rooftop.js';
import { createVehicles } from './environment/vehicles.js';
import { createPowers } from './render/powers.js';
import { createEffects } from './render/effects.js';
import { createDisplays } from './environment/displays.js';
import { createStations, nearestStation, stationShot } from './environment/stations.js';
import { createPrintPass } from './render/print-pass.js';
import { budgetMirror } from './render-budget.js';
import { graphics } from '../client/graphics.js';
import { createAnimator } from './character/poses.js';
import { bindControls } from './controls/controls.js';
import { clamp, angleDelta, createMovement, slideAmount, stops } from './controls/movement.js';

const { degToRad, lerp } = T.MathUtils;
const shots = [
  [10, 6],
  [-12, 9],
  [20, 6],
  [-23, 2],
  [3, 14],
  [23, 5],
];

// The world lives for one document, including when the reader is open. Every
// extension owns its resources, the renderer owns the single animation clock.
export function createWorld(hero, signal, reduced, ui) {
  if (signal.aborted) return null;
  const canvas = hero.querySelector('canvas');
  let gl;
  try {
    gl = canvas?.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'low-power',
    });
  } catch {
    // Some embedded browsers reject graphics contexts instead of returning null.
  }
  if (!gl || gl.isContextLost()) {
    ui.offline();
    return null;
  }
  const runtime = new AbortController();
  signal.addEventListener('abort', () => runtime.abort(), { once: true, signal: runtime.signal });
  try {
    return mountWorld(hero, canvas, gl, runtime, reduced, ui);
  } catch (error) {
    // A late failure, including a missing control, must release earlier owners.
    runtime.abort();
    if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    throw error;
  }
}

function mountWorld(hero, canvas, gl, runtime, reduced, ui) {
  const compact = innerHeight < 581 || innerWidth <= 820 || matchMedia('(pointer:coarse)').matches;
  const monitor = graphics(compact, runtime.signal, requestResize);
  const { budget } = monitor;
  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: false });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  const world = new T.Scene();
  world.background = new T.Color(0x20112d);
  const view = new T.PerspectiveCamera(50, 1, 0.065, 145);
  const on = (node, event, handler, capture = false) =>
    node.addEventListener(event, handler, { signal: runtime.signal, capture });
  const cleanup = [];
  let frame = 0,
    frames = 0,
    suggested2D = false,
    paused = false,
    disposed = false;
  let last = 0,
    elapsed = 0,
    runUntil = 0,
    changedAt = -5,
    active = 0;
  let journey = null,
    cyber;
  let inspecting = false,
    resizePending = true,
    w = 0,
    h = 0;
  const current = { yaw: 0, pitch: 8, distance: 0, roam: 0, inspect: 0, skid: 0, stride: 0 };
  const target = { ...current };

  function own(part) {
    cleanup.push(() => part.dispose());
    if (part.root) world.add(part.root);
    return part;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    resolveJourney();
    cancelAnimationFrame(frame);
    runtime.abort();
    if (hero.classList.contains('mapping')) ui.map(false);
    hero.classList.remove('live', 'roaming', 'inspecting', 'flying', 'autowalk', 'in-computer');
    canvas.tabIndex = -1;
    for (const release of cleanup.reverse()) {
      try {
        release();
      } catch {
        // A lost context must not prevent the remaining disposers from running.
      }
    }
    cleanup.length = 0;
    world.clear();
    renderer.dispose();
    if (!gl.isContextLost()) renderer.forceContextLoss();
    ui.offline();
  }
  runtime.signal.addEventListener('abort', dispose, { once: true });
  on(canvas, 'webglcontextlost', dispose);
  function invalidate(seconds = 0) {
    if (disposed || document.hidden || paused) return;
    if (typeof seconds === 'number') runUntil = Math.max(runUntil, elapsed + seconds);
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function requestResize() {
    resizePending = true;
    invalidate();
  }

  let focused = null;
  const light = own(lighting(world, hdr, compact, invalidate));
  light.prepare(budget.direct);
  const city = own(createCity({ compact }));
  const district = own(createDistrict({ compact, invalidate }));
  const room = own(createRoom({ invalidate, compact }));
  const actor = own(createRunner({ compact, invalidate }));
  const effects = own(createEffects());
  const stations = own(createStations());
  const displays = own(
    createDisplays({ compact, invalidate, controls: hero.querySelector('.screen-controls') })
  );
  const gear = own(createGear());
  const roof = own(createRooftop({ compact, hdr }));
  const post = own(createPrintPass(renderer, { compact, hdr }));

  const movement = createMovement(platforms, room.obstacles);
  const mirror = own(budgetMirror(roof.root, compact));
  const { state } = movement;
  const walker = createWalk(movement);
  const skyways = own(createSkyways({ compact }));
  const stopButton = hero.querySelector('.stop-walk');
  const players = own(
    createPlayers({
      compact,
      invalidate: (seconds) => {
        if (state.travelling && !state.flight) invalidate(seconds);
      },
      canStand: movement.canStand,
    })
  );
  const vehicles = own(createVehicles({ compact }));
  const powers = own(createPowers(actor, platforms));
  const animate = createAnimator(actor);
  const themed = [
    actor,
    room,
    city,
    district,
    gear,
    vehicles,
    skyways,
    light,
    roof,
    post,
    effects,
    powers,
    stations,
    displays,
  ];
  // Compile against the same HDR target used by the runway and holograms.
  // Doing this after first paint keeps driver linking out of the first crossing.
  const warmTravel = () => {
    renderer.compile(skyways.root, view, world);
    renderer.compile(stations.root, view, world);
    renderer.compile(displays.root, view, world);
    displays.prepare(renderer);
  };
  // A nearby HDR can finish before first draw. Avoid compiling the entire
  // studio twice, while still showing the fallback on a slow connection.
  const lightDeadline = hdr && !compact && !budget.direct ? performance.now() + 140 : 0;
  const tracking = new T.Vector3();
  const aim = new T.Vector3(),
    desk = new T.Vector3(-3.4, 1.63, -1.65);
  const deskEye = new T.Vector3(-2.11, 2.37, 0.27);
  function setOrbit(yaw, pitch) {
    target.yaw = yaw;
    target.pitch = clamp(pitch, -4, 62);
    canvas.dataset.yaw = yaw.toFixed(2);
    canvas.dataset.pitch = target.pitch.toFixed(2);
  }
  function orient(yaw, pitch) {
    current.yaw = yaw - T.MathUtils.radToDeg(angleDelta(degToRad(current.yaw), degToRad(yaw)));
    setOrbit(yaw, pitch);
  }
  function inspect(on) {
    if (state.flight || state.area !== 0 || (on && state.bridge)) return;
    if (on) controls.unlock();
    inspecting = on;
    hero.classList.toggle('inspecting', on);
    target.inspect = Number(on);
    invalidate(1.1);
  }
  function resolveJourney() {
    if (!journey?.finish) return;
    clearTimeout(journey.guard);
    journey.finish();
    journey.finish = null;
  }
  function finishWithoutFrame() {
    if (!journey?.finish) return;
    // A hidden tab might never have reached the portal crossing. Commit the
    // destination before the caller resumes input, without issuing a GPU draw.
    journey.skip = true;
    advanceJourney(performance.now());
    resolveJourney();
  }
  function resume(home) {
    resolveJourney();
    focused = null;
    journey = null;
    delete canvas.dataset.shot;
    paused = false;
    if (home) reset();
    else {
      if (!inspecting) target.inspect = 0;
      invalidate(1);
    }
  }
  function reset() {
    walker.cancel();
    controls.unlock();
    movement.home();
    target.distance = 0;
    inspect(false);
    orient(...shots[active]);
    current.roam = 0;
    invalidate(1.25);
  }
  const powerButton = hero.querySelector('[data-command=power]');
  let recharge;
  runtime.signal.addEventListener('abort', () => clearTimeout(recharge), { once: true });
  function power() {
    if (!state.travelling || inspecting || powerButton.disabled || !movement.usePower(active))
      return;
    const hints = [
      'Scan · Holograms highlighted',
      'Rush · Move to sprint',
      'Boost · Rocket jump',
      'Dash · Fast step',
      'Float · Low gravity',
      'Echo · Afterimage',
    ];
    ui.notify(hints[active], 1200);
    powerButton.disabled = true;
    recharge = setTimeout(() => (powerButton.disabled = false), 2400);
    invalidate(1.55);
  }
  function wave() {
    if (!state.travelling || inspecting || state.flight || state.wave) return;
    state.wave = 1;
    ui.notify('Waving to nearby players', 1250);
    invalidate(1.24);
  }
  function walk(index) {
    if (state.flight || state.leap || state.cyber) return;
    if (reduced.matches) return fly(index);
    controls.clear();
    inspect(false);
    if (!walker.start(index)) return;
    target.distance = 0;
    orient(0, 13);
    stopButton.textContent = 'Stop walk · ' + stops[index].name + ' ×';
    invalidate(1);
  }
  function fly(index = state.cyber ? 0 : nextStop(state.area)) {
    if (state.flight) return;
    inspect(false);
    controls.clear();
    orient(0, index === 0 ? 9 : 5);
    target.distance = 0;
    walker.cancel();
    movement.openPaths();
    // The default pilot borrows local transit when visiting other parts of the world.
    const travel = active || [0, 0, 2, 3, 5, 4, 3, 2, 3, 0, 5, 4, 2][index];
    movement.fly(index, reduced.matches, travel);
    const f = state.flight;
    state.heading = f && f.via !== 'gate' ? Math.atan2(f.dx, f.dz) : Math.PI;
    invalidate((f?.duration || 0) + 1.65);
  }
  function visit() {
    if (state.flight) return;
    const station = nearestStation(state);
    if (!inspecting && station) openStation(station);
    else if (state.cyber) ui.go('/playground');
    else if (state.area) ui.go(stops[state.area].path);
    else if (inspecting) enterComputer();
    else inspect(true);
  }
  function openStation(station) {
    focused = station;
    ui.go(station.path);
  }
  function roam() {
    movement.openPaths();
    inspect(false);
    state.travelling = true;
    state.heading = Math.PI;
    orient(0, 15);
    invalidate(1.25);
  }
  const picker = new T.Raycaster();
  function pick(event) {
    const box = canvas.getBoundingClientRect();
    picker.setFromCamera(
      new T.Vector2(
        ((event.clientX - box.x) * 2) / box.width - 1,
        1 - ((event.clientY - box.y) * 2) / box.height
      ),
      view
    );
    const work = gear.hit(picker);
    if (work) {
      ui.go(work);
      return;
    }
    const sign = stations.pick(picker);
    if (sign) {
      openStation(sign);
      return;
    }
    const display = displays.pick(picker);
    if (display) {
      if (display.path) ui.go(display.path, false, display.selected);
      return;
    }
    if (!state.travelling && !inspecting && picker.intersectObject(actor.root, true).length) {
      ui.next();
      return;
    }
    if (state.area === 0) {
      const [hit] = picker.intersectObject(room.terminal, true);
      if (hit) {
        if (!inspecting) inspect(true);
        else if (hit.object.material.emissiveMap) {
          const path = room.shortcut(hit.uv);
          if (path === '/playground') enterComputer();
          else ui.go(path);
        } else ui.next();
        return;
      }
    }
    const [pinned] = state.area === 0 ? picker.intersectObject(room.notes, true) : [];
    if (pinned) {
      ui.go(pinned.point.x > room.noteCenter.x ? '/guestbook' : '/publications');
      return;
    }
  }
  const controls = bindControls(hero, canvas, runtime.signal, {
    invalidate,
    enabled: () =>
      !paused &&
      !disposed &&
      !journey &&
      !hero.inert &&
      !hero.classList.contains('mapping') &&
      !ui.busy(),
    slide: () => {
      if (inspecting || !movement.slide()) return;
      walker.cancel();
      invalidate(1.2);
    },
    jump: () => {
      inspect(false);
      walker.cancel();
      movement.jump();
      invalidate(1.5);
    },
    orbit: (dx, dy) => {
      if (inspecting) inspect(false);
      setOrbit(target.yaw + dx, target.pitch + dy);
      invalidate(0.8);
    },
    zoom: (delta) => {
      target.distance = clamp(target.distance + delta, -0.85, 2.9);
      invalidate(0.8);
    },
    next: ui.next,
    select: ui.select,
    inspect: () => inspect(!inspecting),
    computer: enterComputer,
    earlier: () => {
      displays.page(-1);
      ui.turnPage();
    },
    later: () => {
      displays.page(1);
      ui.turnPage();
    },
    visit,
    openItem() {
      if (state.flight) return;
      const target = displays.selection();
      if (target) ui.go(target.path, false, target.selected);
      else visit();
    },
    power,
    wave,
    play: () => walk(nextStop(0)),
    stop: () => {
      walker.cancel();
      invalidate(0.7);
    },
    fly: () => fly(),
    reset,
    roam,
    pick,
    map: ui.map,
  });

  // The reader can be opened from a station, a URL or another panel. At most
  // one approach is active. The last composed frame remains available on resize.
  async function enterComputer() {
    if (journey || state.flight || state.cyber) return;
    await present('/computer', false);
    if (!disposed && !hero.inert && state.cyber) {
      resume(false);
      canvas.focus({ preventScroll: true });
    }
  }
  function present(path, instant) {
    if (
      focused &&
      path !== focused.path &&
      !(focused.path === '/guestbook' && path.startsWith('/auth/'))
    )
      focused = null;
    const shot = focused ? stationShot(focused, state) : destination(path);
    if (state.cyber && shot.portal && !shot.playable) {
      // Reopen the arcade at the terminal without replaying the room entry.
      resolveJourney();
      journey = null;
      canvas.dataset.shot = shot.place;
      return;
    }
    if (disposed) return;
    walker.cancel();
    if (journey?.shot === shot && !journey.finish) return;
    resolveJourney();
    paused = false;
    controls.unlock();
    const inStudio = state.area === 0 && !state.flight;
    const atDesk = inspecting && inStudio;
    if (!shot.stay && (state.flight || state.cyber || (!shot.roof && !inStudio))) reset();
    if (shot.portal && !cyber) {
      try {
        cyber = own(createCyberspace({ compact }));
        cyber.setRole(pilots[active]);
      } catch {
        // The arcade is accessible even if the computer scene fails.
        dispose();
        return;
      }
    }
    const alreadyHere = !!shot.roof && shot.roof === state.area && !state.cyber && !state.flight;
    if (shot.roof) {
      if (!alreadyHere) fly(shot.roof);
    } else if (!shot.stay) {
      movement.home();
      inspect(false);
      current.inspect = atDesk ? 1 : 0;
      if (atDesk && shot.portal) target.inspect = 1;
      target.distance = 0;
      if (shot.portal) state.heading = -1.94;
    }
    canvas.dataset.shot = shot.place;
    const duration =
      instant || reduced.matches
        ? 1
        : shot.portal
          ? atDesk
            ? 1290
            : 1630
          : alreadyHere || shot.stay
            ? 470
            : shot.roof
              ? Math.max(1420, (state.flight?.duration || 0) * 1190)
              : 810;
    return new Promise((finish) => {
      journey = {
        shot,
        finish,
        // Background tabs and suspended GPU drivers can withhold the final animation frame.
        guard: setTimeout(finishWithoutFrame, duration + 550),
        duration,
        start: performance.now(),
        progress: 0,
        skip: instant,
        atDesk,
      };
      invalidate();
    });
  }
  function advanceJourney(now) {
    if (!journey) return 0;
    const { shot, skip } = journey;
    const t = (journey.progress = skip || reduced.matches ? 1 : journeyProgress(now, journey));
    if (shot.roof && state.flight) {
      const f = state.flight;
      // Route travel is wall-clock driven even on a slow first shader compile.
      f.elapsed = Math.max(0, Math.min(t / 0.81, 1) * f.duration);
    }
    if (shot.portal && t >= 0.56 && !state.cyber) {
      movement.enterComputer();
      target.inspect = current.inspect = 0;
      current.roam = 1;
      orient(0, 15);
    }
    return !reduced.matches && shot.portal ? Math.max(0, 1 - Math.abs(t - 0.56) * 14) : 0;
  }
  function camera(dt, pulse) {
    const portrait = w / h < 0.97;
    target.roam = Number(state.travelling);
    const running = !reduced.matches && state.travelling && !state.flight && !inspecting;
    target.skid = running ? slideAmount(state.slide) : 0;
    target.stride = running ? T.MathUtils.smoothstep(state.speed, 3.65, 6.9) : 0;
    const k = reduced.matches ? 1 : 1 - Math.exp(-dt * 10);
    for (const key in current) current[key] = lerp(current[key], target[key], k);
    const { yaw, pitch, roam, inspect, distance, skid, stride } = current;
    const arc = degToRad(yaw + pulse * 4);
    const elevation = degToRad(pitch);
    const flight = state.flight ? Math.sin(Math.PI * state.flight.t) : 0;
    const leap = state.leap && !reduced.matches ? Math.sin(Math.PI * state.leap.t) : 0;
    let follow = portrait ? 4.95 : 4.25;
    if (portrait && state.cyber) {
      // Fit the 6.6 m terminal row at 64° vertical FOV. Close in when
      // leaving the entry or turning away so we stay inside the circuit.
      const overview =
        (1 - T.MathUtils.smoothstep(Math.hypot(state.x, state.z), 0.55, 2.75)) *
        T.MathUtils.smoothstep(Math.cos(arc), 0.86, 1);
      follow = lerp(follow, clamp((5.4 * h) / w - 2, follow, 11.5), overview);
    }
    const r = lerp(portrait ? 5.33 : 3.52, follow, roam) + distance - flight * 0.39 + stride * 0.12;
    const radius = r * Math.cos(elevation);
    const building = state.area && !state.cyber;
    const lift = lerp(0.94, state.cyber ? 1.42 : building ? (portrait ? 2 : 1.82) : 1.09, roam);
    const y = state.y;
    aim.set(state.x, lift + y * 0.76 - skid * 0.32, state.z);
    view.position.set(
      state.x + Math.sin(arc) * radius,
      Math.max(0.33, lift + y * 0.86 + r * Math.sin(elevation) + leap * 0.5 - skid * 0.65),
      state.z + Math.cos(arc) * radius
    );
    const shoulder = (portrait ? (state.cyber ? 0 : 0.12) : 0.71) * roam * (1 - flight);
    const sideX = Math.cos(arc) * shoulder,
      sideZ = -Math.sin(arc) * shoulder;
    view.position.x += sideX;
    view.position.z += sideZ;
    aim.x += sideX;
    aim.z += sideZ;
    if (state.travelling && !state.flight && state.speed < 0.05 && !inspecting)
      state.heading += angleDelta(state.heading, arc + Math.PI) * k;
    aim.lerp(desk, inspect);
    view.position.lerp(deskEye, inspect);
    if (portrait && inspect > 0) {
      view.position.x += 0.03 * inspect;
      view.position.z += 2.25 * inspect;
      aim.x -= 0.04 * inspect;
    }
    const f = state.flight,
      riding = f && f.via !== 'gate';
    if (riding) {
      const weight = T.MathUtils.smoothstep(flight, 0.04, 0.63);
      const yaw = Math.atan2(f.dx, f.dz);
      const turn = yaw + [0.0, -0.59, 0.27, 0.59, -0.33, 0.53][f.pilot] * flight;
      const range = portrait ? 6.2 : 4.75;
      view.position.lerp(
        tracking.set(
          state.x - Math.sin(turn) * range,
          y + 2.12 + flight * 1.17,
          state.z - Math.cos(turn) * range
        ),
        weight
      );
      aim.lerp(
        tracking.set(state.x + 0.91 * Math.sin(yaw), y + 0.95, state.z + 0.91 * Math.cos(yaw)),
        weight
      );
    }
    view.lookAt(aim);
    if (!reduced.matches)
      view.rotateZ(
        (0.028 * (1 - roam) + 0.063 * pulse - 0.045 * flight - 0.029 * skid) * (1 - inspect)
      );
    view.fov =
      lerp(portrait ? 54 : 43, portrait ? 64 : 53, roam) +
      flight * 6 +
      pulse * 3 +
      leap * 4 +
      2.1 * stride +
      3.8 * skid;
    const cover = (1 - roam) * (1 - inspect);
    view.setViewOffset(
      w,
      h,
      portrait ? 0 : -w * 0.18 * cover,
      portrait ? h * (0.23 * cover + (building ? -0.015 : 0.036) * roam) : 0,
      w,
      h
    );
    if (journey) frameJourney(view, aim, journey.shot, journey.progress, portrait, journey.atDesk);
    room.root.visible = !state.cyber;
    roof.root.visible = room.root.visible && room.updateVisibility(view.position, state);
    skyways.root.visible = state.paths && room.root.visible;
    city.root.visible = !state.cyber;
    district.root.visible = !state.cyber;
    if (cyber) cyber.root.visible = state.cyber;
    actor.root.visible = inspect < 0.82;
    if (state.flight?.via === 'gate' && Math.abs(state.flight.t - 0.5) < 0.075)
      actor.root.visible = false;
    if (journey?.shot.portal && journey.progress > 0.19 && journey.progress < 0.75)
      actor.root.visible = false;
  }

  function size() {
    if (disposed) return;
    resizePending = false;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    const { width, height, ratio } = budget.size(w, h, devicePixelRatio);
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    light.prepare(budget.direct);
    post.resize(width, height, budget.mode);
    mirror.setMode(budget.mode);
    monitor.update();
    canvas.dataset.quality = budget.preset;
    canvas.dataset.fpsLimit = String(budget.fpsLimit);
    canvas.dataset.renderMode = budget.mode;
    canvas.dataset.pixelRatio = ratio.toFixed(3);
    canvas.dataset.renderPixels = String(width * height);
    canvas.dataset.frameMs = budget.frameMs.toFixed(1);
  }
  // Updating attributes can invalidate HUD styles even when the value is unchanged.
  const metrics = canvas.dataset;
  function report(key, value) {
    if (metrics[key] !== value) metrics[key] = value;
  }
  function syncMode(station = nearestStation(state)) {
    hero.classList.toggle('roaming', state.travelling);
    hero.classList.toggle('flying', !!state.flight);
    hero.classList.toggle('autowalk', walker.active);
    if (stopButton.hidden === walker.active) stopButton.hidden = !walker.active;
    report('walk', walker.active ? stops[walker.destination].name : '');
    report('bridge', state.bridge ? state.bridge.from + '-' + state.bridge.to : '');
    report('jumpTarget', state.jumpHint ? stops[state.jumpHint.to].name : '');
    report('jumpReady', String(!!state.jumpHint?.ready));
    report('leap', state.leap ? stops[state.leap.to].name : '');
    report('jumpsLanded', String(state.jumpsLanded));
    report('transfer', state.flight?.via || '');
    report('power', state.power > 0 ? String(state.powerPilot) : '');
    report('sliding', String(state.slide > 0));
    report('wave', String(state.wave > 0));
    report('area', state.cyber ? 'Computer' : stops[state.area].name);
    report('position', state.x.toFixed(2) + ',' + state.y.toFixed(2) + ',' + state.z.toFixed(2));
    ui.update(state, stops, station);
  }
  let due = 0;
  function draw(now) {
    frame = 0;
    if (disposed || paused || document.hidden) return;
    try {
      if (walker.active && (hero.classList.contains('mapping') || ui.busy())) {
        suspend();
        return;
      }
      if (
        !frames &&
        !journey &&
        !state.travelling &&
        !world.environment &&
        performance.now() < lightDeadline
      ) {
        invalidate();
        return;
      }
      if (!resizePending && last && now < due - 1.25) {
        invalidate();
        return;
      }
      if (resizePending) size();
      const period = 1000 / budget.fpsLimit;
      // Keep the fractional remainder on high refresh screens. A suspended
      // tab or slow frame must not start a burst of catch-up renders.
      due = (!last || now - due > period * 0.8 ? now : due) + period;
      if (!w || !h) {
        last = 0;
        finishWithoutFrame();
        return;
      }
      renderFrame(now);
    } catch {
      // Restore the static portfolio and unblock navigation on context failure.
      dispose();
    }
  }
  function renderFrame(now) {
    const started = performance.now();
    const continuous = !!last;
    const wallStep = last ? (now - last) / 1000 : 1 / 60;
    const dt = clamp(wallStep, 0.001, 0.095);
    last = now;
    elapsed += dt;
    const transit = advanceJourney(now);
    const input = controls.input;
    if ((input.x || input.z) && inspecting) inspect(false);
    const walking = state.travelling;
    const transfer = state.flight;
    if (transfer && !journey) transfer.elapsed += wallStep;
    if (input.x || input.z || state.flight || inspecting) walker.cancel();
    if (walker.active) {
      const arrived = walker.advance(dt);
      if (arrived !== undefined) {
        orient(0, arrived ? 5 : 12);
        invalidate(1.35);
      } else if (state.speed > 0.3) {
        const yaw = walker.yaw(degToRad(current.yaw));
        setOrbit(T.MathUtils.radToDeg(yaw), state.bridge ? 16 : 11);
      }
    } else if (!journey?.shot.stay) movement.tick(dt, input, degToRad(current.yaw));
    if (transfer && !state.flight) invalidate(1.62);
    if (!walking && state.travelling) {
      target.pitch = 15;
      invalidate(1.15);
    }
    const phase = clamp((elapsed - changedAt) / 0.59, 0, 1);
    const pulse = reduced.matches ? 0 : Math.max(transit, Math.sin(phase * Math.PI) ** 2);
    const entrance = reduced.matches ? 0 : Math.max(0, 1 - elapsed / 0.41) ** 2 * 1.15;
    if (!reduced.matches && elapsed >= 0.41 && elapsed - dt < 0.41 && !state.travelling)
      state.landing = 1;
    const t = reduced.matches ? 0 : elapsed;
    camera(dt, pulse);
    const station = nearestStation(state);
    stations.update(state, view, station, t, !inspecting);
    displays.update(
      state,
      t,
      dt,
      reduced.matches,
      !inspecting && !journey && !state.leap,
      view,
      journey?.shot.roof ? T.MathUtils.smoothstep(journey.progress, 0.55, 1) : 0
    );
    light.update(pulse, state, dt, reduced.matches);
    if (state.cyber) cyber.update(t, pulse);
    else {
      city.update(t, pulse);
      if (room.root.visible)
        room.update(t, pulse, current.inspect, state.paths, dt, reduced.matches);
      if (skyways.root.visible) skyways.update(state, t, reduced.matches, walker.route);
      if (district.root.visible) district.update(t, pulse);
      if (roof.root.visible) roof.update(state);
    }
    animate(state, active, dt, t, pulse, reduced.matches, entrance);
    report('players', String(players.update(state, dt, t, reduced.matches)));
    gear.update(actor, state, t, pulse, journey || inspecting);
    effects.update(view, state, t, reduced.matches);
    powers.update(state, t, reduced.matches);
    vehicles.root.visible = !state.cyber;
    if (vehicles.root.visible) vehicles.update(state, t, reduced.matches);
    if (!budget.direct) {
      try {
        if (roof.root.visible) mirror.update(now, state.speed > 0.3, view);
        post.draw(world, view, elapsed, pulse, !compact && frames === 2 ? warmTravel : null);
      } catch (error) {
        if (gl.isContextLost()) throw error;
        // Recover from an unsupported HDR or post-processing target once.
        renderer.resetState();
        budget.setQuality('lite');
        size();
      }
    }
    if (budget.direct) {
      renderer.setRenderTarget(null);
      renderer.render(world, view);
    }
    if (!frames) {
      hero.classList.add('live');
      canvas.tabIndex = 0;
      ui.ready();
    }
    canvas.dataset.frames = String(++frames);
    syncMode(station);
    if (continuous && !journey && !hero.classList.contains('mapping')) {
      const before = budget.windows;
      const changed = budget.sample(wallStep * 1000, performance.now() - started);
      if (changed) {
        // Resizing a WebGL canvas clears it. Reallocate just before drawing
        // the next frame, keeping the current one intact while idle.
        resizePending = true;
        invalidate();
      }
      if (before !== budget.windows) {
        canvas.dataset.frameMs = budget.frameMs.toFixed(1);
        monitor.report();
        if (
          !suggested2D &&
          !changed &&
          budget.mode === 'economy' &&
          budget.frameMs > 65 &&
          (input.x || input.z) &&
          state.speed > 0.3 &&
          !state.flight &&
          !ui.busy()
        ) {
          suggested2D = true;
          ui.notify('Low FPS? Try Settings → Browse in 2D.', 3400);
        }
      }
    } else budget.reset();
    if (journey?.progress === 1) {
      resolveJourney();
      last = 0;
      return;
    }
    if (
      journey ||
      input.x ||
      input.z ||
      state.speed > 0.01 ||
      !state.grounded ||
      walker.active ||
      state.flight ||
      state.power ||
      state.slide ||
      state.wave ||
      state.landing > 0 ||
      elapsed < runUntil
    )
      invalidate();
    else {
      last = 0;
      monitor.idle();
    }
  }
  const resize = new ResizeObserver(requestResize);
  cleanup.push(() => resize.disconnect());
  resize.observe(canvas);
  function suspend() {
    displays.stop();
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    budget.reset();
    monitor.idle();
  }
  on(document, 'visibilitychange', () => {
    if (document.hidden) suspend();
    else requestResize();
  });
  // A paused walk wakes on the event that dismisses the map or a dialog.
  // Keeping the previous speed must not keep a hidden route rendering.
  for (const event of ['click', 'keyup', 'close']) {
    on(
      window,
      event,
      () => {
        if (walker.active) invalidate();
      },
      true
    );
  }
  on(reduced, 'change', () => invalidate(1));
  invalidate();
  return {
    sync: syncMode,
    walk,
    players: players.set,
    join(peer) {
      if (disposed || state.flight) return;
      if (peer.cyber) enterComputer();
      else fly(peer.area);
    },
    clearInput: controls.unlock,
    setFeed(id, rows) {
      displays.setFeed(id, rows);
    },
    reset,
    roam,
    fly,
    dispose,
    resume,
    present,
    skip() {
      if (journey) {
        journey.skip = true;
        invalidate();
      }
    },
    get available() {
      return !disposed;
    },
    pause(value) {
      paused = value;
      controls.unlock();
      if (value) suspend();
      else invalidate(0.5);
    },
    switchTo(index) {
      if (disposed) return;
      active = index;
      movement.setPilot(index);
      const role = pilots[index];
      cyber?.setRole(role);
      if (frames && !reduced.matches) changedAt = elapsed;
      for (const piece of themed) piece.setRole(role);
      if (!state.travelling && !inspecting) orient(...shots[index]);
      invalidate(1.45);
    },
  };
}
