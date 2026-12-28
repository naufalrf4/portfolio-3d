import { gameAudio } from '../features/audio/game.js';
import { welcome } from '../features/onboarding/welcome.js';
import { session } from '../services/api.js';
import { metadata } from '../shared/catalog.js';
import { stops as destinations, paths } from '../shared/paths.js';
// The same palette drives the typography, suit, emissive trim, sky and HUD.
export const roles = [
  ['Intro', 'Product Engineer', 'Gate', '#ff493e', '#6efff6', '~/nau', 'Nau', 'Neon Heights'],
  ['Software', 'Software Engineer', 'Drift', '#66faff', '#ff649e', '</>', 'Byte', 'Photon Bay'],
  ['Hardware', 'Hardware Engineer', 'Ignition', '#ffb42d', '#bda5ff', 'PCB', 'Fuse', 'The Foundry'],
  [
    'Infra',
    'Infrastructure Engineer',
    'Transit',
    '#be9bff',
    '#b1ff43',
    'SSH',
    'Relay',
    'Switchyard',
  ],
  ['AI', 'AI Engineer', 'Bloom', '#c2ff37', '#5cf1ff', 'AI', 'Echo', 'Aurora Forest'],
  ['Creative', 'Creative Engineer', 'Rift', '#ff629e', '#ffdc47', 'RGB', 'Prism', 'Prism Isles'],
];

const skills = ['Scan', 'Rush', 'Boost', 'Dash', 'Float', 'Echo'];
const categories = ['All', 'Web', 'Hardware', 'Infra', 'AI', 'Creative'];

export function setupHero(hero, reduced, go, markLocation, enterArea) {
  const grid = hero.querySelector('.roles');
  let locationPath = '/',
    presence,
    lastRoster,
    noticeTimer,
    lastRespawn = 0,
    falling = false,
    firstVisit = true;
  const mapDots = new Map();
  const playerNames = {
    local: 'Local play · Open another window to join.',
    online: 'Live · Choose a player to meet them.',
    offline: 'Solo play · Players unavailable.',
    connecting: 'Connecting to live players…',
  };
  function notification(message, length = 2400) {
    const node = $('.notice');
    clearTimeout(noticeTimer);
    node.textContent = message;
    node.hidden = false;
    noticeTimer = setTimeout(() => {
      node.hidden = true;
    }, length);
  }
  function roster({ status, players }) {
    if (!stage?.available) return;
    stage.players(players);
    const on = $('.online'),
      list = document.querySelector('#crew-list');
    const playing = players.filter((p) => !p.transit);
    const tag = JSON.stringify([status, ...playing.map((p) => [p.id, p.role, p.area, p.cyber])]);
    if (tag !== lastRoster) {
      document.querySelector('#network-status').textContent =
        playerNames[status] || playerNames.offline;
      on.hidden = playing.length === 0;
      on.querySelector('span').textContent = playing.length + 1 + ' players';
      list.replaceChildren();
      $('.peer-pins').replaceChildren();
      mapDots.clear();
      for (const peer of playing) {
        const p = document.createElement('button'),
          action = document.createElement('small');
        p.textContent = roles[peer.role][6] + ' / ' + peer.id.slice(-3).toUpperCase();
        action.textContent =
          'Join · ' + (peer.cyber ? 'Computer' : destinations[peer.area].name) + ' →';
        p.append(action);
        p.onclick = () => {
          document.querySelector('#guide').close();
          if (hero.inert) go('/', true);
          stage.join(peer);
        };
        list.append(p);
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('r', 0.89);
        $('.peer-pins').append(dot);
        mapDots.set(peer.id, dot);
      }
      lastRoster = tag;
    }
    for (const peer of playing) {
      const dot = mapDots.get(peer.id);
      const position = peer.cyber ? destinations[2] : peer;
      dot.setAttribute('cx', position.x);
      dot.setAttribute('cy', position.z);
    }
  }
  const controller = new AbortController();
  const sounds = gameAudio(controller.signal);
  const showUniverse = welcome(hero, controller.signal, sounds);
  showUniverse(0, roles[0], null);
  let lastTransit = false,
    lastPower = false,
    lastImpact = false,
    firstRoof = true;
  const skillSounds = ['scan', 'glide', 'spark', 'magnetic', 'leaves', 'switch'];
  let active = 0,
    stage,
    paused = false,
    lastArea = -1,
    lastStation;
  const $ = (selector) => hero.querySelector(selector);

  function select(i) {
    if (active === i || hero.matches('.flying,.falling')) return;
    active = i;
    const [, , , primary, secondary, , pilot] = roles[i];
    hero.dataset.pilot = pilot;
    $('.pilot small').textContent = '0' + (i + 1) + ' / 06';
    document.documentElement.style.setProperty('--red', primary);
    document.documentElement.style.setProperty('--cyan', secondary);
    $('[data-command=power] span').textContent = skills[i];
    $('[data-command=power]').setAttribute('aria-label', 'Use ' + skills[i] + ' power');
    const tag = categories[i];
    $('.identity p').textContent = roles[i][1];
    $('.callsign strong').textContent = pilot;
    showUniverse(i, roles[i], !reduced.matches);
    const work = $('.role-work');
    work.dataset.path = '/projects' + (i ? '?focus=' + tag : '');
    work.href = (location.protocol === 'file:' ? '#' : '') + work.dataset.path;
    $('.loadout').textContent = pilot + ' ⇄';
    for (const [n, btn] of [...grid.children].entries())
      btn.setAttribute('aria-pressed', String(n === i));
    hero.classList.remove('impact');
    if (!reduced.matches) {
      void hero.offsetWidth;
      hero.classList.add('impact');
    }
    stage?.switchTo(i, roles[i]);
  }
  $('.warp').onanimationend = () => hero.classList.remove('impact');
  reduced.addEventListener('change', () => hero.classList.remove('impact'));
  const cycle = (delta) => select((active + delta + roles.length) % roles.length);
  hero.dataset.pilot = roles[0][6];
  $('.loadout').textContent = roles[0][6] + ' ⇄';
  $('.prev').onclick = () => cycle(-1);
  $('.next').onclick = () => cycle(1);
  window.addEventListener(
    'keydown',
    (event) => {
      if (
        hero.inert ||
        busy() ||
        hero.classList.contains('roaming') ||
        hero.classList.contains('inspecting') ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.target.closest?.('input,textarea,select,[contenteditable]')
      )
        return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      if (!event.repeat) cycle(event.key === 'ArrowRight' ? 1 : -1);
    },
    { signal: controller.signal }
  );
  roles.forEach(([name], i) => {
    const button = document.createElement('button');
    const [, , , color, , , pilot, city] = roles[i];
    button.setAttribute('aria-label', pilot + ', ' + city + ', ' + name);
    button.title = pilot + ' · ' + city;
    button.style.setProperty('--dye', color);
    button.style.setProperty('--portrait', i * 20 + '%');
    button.textContent = pilot;
    button.setAttribute('aria-pressed', String(i === 0));
    button.onclick = () => select(i);
    grid.append(button);
  });
  const small = matchMedia('(max-width:820px), (pointer: coarse), (max-height:580px)');
  let mode = 'walk';
  const picks = [...hero.querySelectorAll('[data-mode]')];
  for (const button of picks)
    button.onclick = () => {
      mode = button.dataset.mode;
      for (const b of picks) b.setAttribute('aria-pressed', String(b === button));
    };
  const mapButton = $('.map-toggle');
  function map(open = mapButton.getAttribute('aria-expanded') !== 'true') {
    if (open && !hero.matches('.roaming:not(.flying,.falling,.inspecting)')) return;
    if (open) {
      sounds.cue('select');
      if (!document.querySelector('#deck').hidden) document.querySelector('#expand').click();
      stage?.clearInput();
    }
    mapButton.setAttribute('aria-expanded', String(open));
    hero.classList.toggle('mapping', open);
    $('#map').hidden = !open;
    if (open) {
      $('#map').scrollTop = 0;
      (
        $('#map .transport:not([hidden]) [aria-pressed=true]') ||
        $('.destinations [aria-pressed=true]')
      )?.focus();
    }
  }
  map(false);
  mapButton.onclick = () => map();
  small.onchange = () => map(false);
  const jumpGuide = $('#jump-guide');
  let jumpCue = '';
  function updateJump(state, stops) {
    const hint = state.jumpHint;
    const key =
      hint && !state.leap ? [hint.to, hint.ready, hint.sprint, small.matches].join('/') : '';
    if (key === jumpCue) return;
    jumpCue = key;
    jumpGuide.hidden = !key;
    if (!key) return;
    jumpGuide.classList.toggle('ready', hint.ready);
    jumpGuide.querySelector('b').textContent =
      stops[hint.to].name + ' · ' + Math.round(hint.gap) + ' m';
    jumpGuide.querySelector('small').textContent = hint.ready
      ? small.matches
        ? 'Tap ↑ now'
        : 'Space · Jump now'
      : hint.sprint
        ? 'Closer to the edge'
        : small.matches
          ? 'Push stick fully'
          : 'Hold Shift to sprint';
  }
  function update(state, stops, station) {
    updateJump(state, stops);
    if (!lastTransit && state.flight && !hero.inert) sounds.cue('glide');
    lastTransit = !!state.flight;
    if (!lastPower && state.power > 0) sounds.cue(skillSounds[state.powerPilot]);
    lastPower = state.power > 0;
    if (!state.travelling && !$('#map').hidden) map(false);
    presence?.publish(state, active);
    const impact = state.falling?.phase === 'impact';
    if (impact && !lastImpact) {
      sounds.cue('land');
      notification('Impact!', 780);
    }
    lastImpact = impact;
    if (falling !== !!state.falling) {
      falling = !!state.falling;
      hero.classList.toggle('falling', falling);
      if (falling) notification('Free fall!', 1400);
    }
    if (state.respawns !== lastRespawn) {
      lastRespawn = state.respawns;
      notification('Back in the studio · M for the map');
    }
    if (firstVisit && state.travelling && !state.flight && !hero.inert) {
      firstVisit = false;
      notification(
        small.matches
          ? 'Drag to look · Tap a hologram · Map to travel'
          : 'Move with WASD · E to open · M to travel',
        4700
      );
    }
    const key = state.cyber ? 'Computer' : state.area;
    if (lastStation !== station || lastArea !== key) {
      lastStation = station;
      const prompt = $('[data-command="visit"]');
      prompt.classList.toggle('near', !!station);
      prompt.querySelector('span').textContent =
        station?.name || (state.area ? 'Open ' + stops[state.area].name : 'Inspect desk');
      hero.dataset.station = station?.path || '';
    }
    if (lastArea !== key) {
      $('.transport').hidden = state.cyber;
      lastArea = key;
      if (state.cyber && !hero.inert) sounds.cue('circuit');
      if (firstRoof && state.area === 1 && !state.cyber && !hero.inert) {
        firstRoof = false;
        sounds.cue('rooftop');
      }
      if (state.area && !state.cyber) enterArea?.(state.area);
      locationPath = stops[state.area].path;
      if (!hero.inert) markLocation(locationPath);
      hero.classList.toggle('in-computer', state.cyber);
      $('.place').textContent = state.cyber
        ? 'Play / Circuit'
        : state.area
          ? stops[state.area].name
          : 'Studio';
      $('.travel-actions [data-command="fly"] span').textContent =
        'To ' + stops[state.area + 1 === stops.length ? 1 : state.area + 1].name;
      if (!$('.destinations').childElementCount) {
        for (const segment of paths) {
          const a = stops[segment.from],
            b = stops[segment.to];
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          for (const [k, v] of Object.entries({ x1: a.x, z1: a.z, x2: b.x, z2: b.z }))
            line.setAttribute(k.replace('z', 'y'), v);
          $('.route-lines').append(line);
        }
        stops.forEach(({ name, x, z }, index) => {
          const button = document.createElement('button');
          button.textContent = String(index + 1).padStart(2, '0') + ' ' + name;
          button.onclick = () => {
            map(false);
            if (mode === 'walk' && !hero.classList.contains('in-computer')) stage.walk(index);
            else stage.fly(index);
            $('.print canvas').focus({ preventScroll: true });
            stage.capture();
          };
          $('.destinations').append(button);
          const ns = 'http://www.w3.org/2000/svg';
          const number = document.createElementNS(ns, 'text');
          number.textContent = index + 1;
          number.setAttribute('x', x);
          number.setAttribute('text-anchor', 'middle');
          number.setAttribute('y', z + 1.2);
          $('.pins').append(number);
          const rect = document.createElementNS(ns, 'rect');
          for (const [k, v] of Object.entries({
            x: x - 4.65,
            y: z - 3.45,
            width: 9.3,
            height: 6.9,
          }))
            rect.setAttribute(k, v);
          $('.roof').append(rect);
        });
      }
      for (const [i, button] of [...$('.destinations').children].entries()) {
        button.setAttribute('aria-pressed', String(i === state.area));
      }
    }
    if (state.travelling) {
      const pos = state.cyber ? stops[2] : state;
      $('.here').setAttribute(
        'transform',
        'translate(' +
          pos.x +
          ' ' +
          pos.z +
          ') rotate(' +
          (180 - (state.heading * 180) / Math.PI) +
          ')'
      );
    }
  }
  const busy = () =>
    document.querySelector('#welcome').open ||
    document.querySelector('#guide').open ||
    !document.querySelector('#controls').hidden ||
    document.querySelector('#nav').classList.contains('open');
  const quality = document.querySelector('[data-command="quality"]');
  quality.hidden = true;
  const walk = document.querySelector('#explore-room');
  walk.hidden = true;
  const offline = () => {
    presence?.dispose();
    $('.online').hidden = true;
    document.querySelector('#network-status').textContent = playerNames.offline;
    quality.hidden = walk.hidden = true;
  };
  async function start() {
    try {
      const { createWorld } = await import('../game/world.js');
      if (controller.signal.aborted) return;
      stage = createWorld(hero, controller.signal, reduced, {
        update,
        notify: notification,
        next: () => cycle(1),
        roles,
        select,
        busy,
        go,
        map,
        offline,
      });
      if (!stage) return;
      stage.switchTo(active, roles[active]);
      quality.hidden = walk.hidden = false;
      stage.pause(paused);
      Promise.all([session(), import('../game/peers/presence.js')])
        .then(([{ socket }, { connectPresence }]) => {
          if (!stage.available || controller.signal.aborted) return;
          presence = connectPresence({ socket, signal: controller.signal, onChange: roster });
          stage.sync();
        })
        .catch(() => {
          document.querySelector('#network-status').textContent = playerNames.offline;
        });
    } catch (error) {
      stage?.dispose();
      offline();
      console.error('3D scene unavailable', error);
    }
  }
  const saveData =
    navigator.connection?.saveData || matchMedia('(prefers-reduced-data: reduce)').matches;
  let ready, skipLoading;
  // A slow WebGL import must never lock a reader behind the travel screen.
  async function waitForStage(signal) {
    let timer, release;
    const cancel = new Promise((resolve) => {
      release = resolve;
    });
    skipLoading = release;
    signal.addEventListener('abort', release, { once: true });
    timer = setTimeout(release, 1800);
    await Promise.race([ready, cancel]);
    clearTimeout(timer);
    signal.removeEventListener('abort', release);
    if (skipLoading === release) skipLoading = null;
  }
  let pendingStop;
  if (saveData) {
    const enable = $('.enable-3d');
    enable.hidden = false;
    enable.onclick = () => {
      enable.hidden = true;
      ready ??= start();
    };
  }
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) controller.abort();
  });
  return {
    setFeed(id, rows) {
      if (stage?.available) stage.setFeed(id, rows);
    },
    clearInput() {
      if (stage?.available) stage.clearInput();
    },
    reset() {
      if (stage?.available) stage.reset();
    },
    walk() {
      if (stage?.available) {
        stage.reset();
        stage.roam();
      }
    },
    closeMap() {
      if (!hero.classList.contains('roaming') || $('#map').hidden) return false;
      map(false);
      mapButton.focus();
      return true;
    },
    async present(path, signal, instant) {
      sounds.silence();
      if (!instant) sounds.cue('select');
      pendingStop = path;
      if (!stage?.available) {
        const poster = metadata(path).poster;
        const source = $('.print source');
        if (source.getAttribute('srcset') !== poster) source.srcset = poster;
        $('.print img').src = poster;
      }
      if (!stage && ready && !instant && !reduced.matches) await waitForStage(signal);
      if (signal.aborted || !stage?.available) return;
      paused = false;
      await stage.present(path, instant);
    },
    skip() {
      skipLoading?.();
      stage?.skip();
    },
    async resume(home, signal) {
      paused = false;
      const destination = !home && pendingStop;
      pendingStop = null;
      if (!stage?.available) {
        const source = $('.print source');
        if (source.getAttribute('srcset') !== '/assets/studio-touch.webp')
          source.srcset = '/assets/studio-touch.webp';
        const poster = $('.print img');
        if (poster.getAttribute('src') !== '/assets/studio.webp')
          poster.src = '/assets/studio.webp';
        poster.alt = 'Naufal in his studio above the city at night';
        if (!saveData) ready ??= start();
        await ready;
        if (signal.aborted) return;
        if (destination && stage?.available) {
          await stage.present(destination, true);
          if (signal.aborted) return;
        }
      }
      if (stage?.available) stage.resume(home);
      if (!home && hero.classList.contains('roaming')) stage?.capture();
      markLocation(home ? '/' : locationPath);
      map(false);
    },
    pause() {
      paused = true;
      if (stage?.available) stage.pause(true);
    },
  };
}
