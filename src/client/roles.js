import { gameAudio } from '../features/audio/game.js';
import { operator } from '../features/audio/operator.js';
import { welcome } from '../features/onboarding/welcome.js';
import { session } from '../services/api.js';
import { studio, studioTouch } from '../shared/assets.js';
import { metadata } from '../shared/catalog.js';
import { stops as destinations, nextStop, paths, platforms, tour } from '../shared/paths.js';
import { pilots } from '../shared/pilots.js';

export function setupHero(hero, reduced, go, markLocation, enterArea, player) {
  const buttons = hero.querySelectorAll('.roles button');
  let locationPath = '/',
    presence,
    lastRoster,
    noticeTimer;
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
        p.textContent = pilots[peer.role].name + ' / ' + peer.id.slice(-3).toUpperCase();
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
      const position = peer.cyber ? destinations[0] : peer;
      dot.setAttribute('cx', position.x);
      dot.setAttribute('cy', position.z);
    }
  }
  const controller = new AbortController();
  const sounds = gameAudio(hero, controller.signal, player);
  const comms = operator(hero, sounds, controller.signal);
  const onboarding = welcome(hero, controller.signal, sounds, comms);
  onboarding.change(pilots[0], null);
  let active = 0,
    stage,
    paused = false,
    lastArea = -1,
    lastStation;
  const $ = (selector) => hero.querySelector(selector);

  function select(i, restore = false) {
    if (active === i || (stage?.available && !stage.switchTo(i))) return;
    sounds.stop('power');
    clearTimeout(noticeTimer);
    $('.notice').hidden = true;
    active = i;
    const pilot = pilots[i];
    hero.dataset.pilot = pilot.name;
    $('.pilot small').textContent =
      String(i + 1).padStart(2, '0') + ' / ' + String(pilots.length).padStart(2, '0');
    document.documentElement.style.setProperty('--red', pilot.primary);
    document.documentElement.style.setProperty('--cyan', pilot.secondary);
    $('[data-command=power] span').textContent = pilot.skill;
    $('.identity p').textContent = pilot.title;
    $('.callsign strong').textContent = pilot.name;
    onboarding.change(pilot, restore ? null : !reduced.matches);
    if (!restore) {
      try {
        sessionStorage.setItem('nau:pilot', String(i));
      } catch {}
    }
    const work = $('.role-work');
    work.dataset.path = '/projects' + (i ? '?focus=' + pilot.category : '');
    work.href = (location.protocol === 'file:' ? '#' : '') + work.dataset.path;
    $('.loadout span').textContent = pilot.name;
    $('.loadout').setAttribute('aria-label', 'Switch pilot · ' + pilot.name);
    for (const [n, btn] of buttons.entries()) btn.setAttribute('aria-pressed', String(n === i));
    hero.classList.remove('impact');
    if (!restore && !reduced.matches) {
      void hero.offsetWidth;
      hero.classList.add('impact');
    }
  }
  try {
    const id = Number(sessionStorage.getItem('nau:pilot'));
    if (Number.isInteger(id) && pilots[id]) select(id, true);
  } catch {}
  $('.warp').onanimationend = () => hero.classList.remove('impact');
  reduced.addEventListener('change', () => hero.classList.remove('impact'));
  const cycle = (delta) => select((active + delta + pilots.length) % pilots.length);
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
  for (const [i, button] of buttons.entries()) button.onclick = () => select(i);
  // The picker is server-rendered. Enable its controls as soon as the shell owns input.
  for (const button of hero.querySelectorAll(
    '.identity button:disabled, .switches button:disabled'
  ))
    button.disabled = false;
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
    if (open && !hero.matches('.roaming:not(.flying,.inspecting)')) return;
    if (open) {
      sounds.cue('map');
      if (!document.querySelector('#deck').hidden) document.querySelector('#expand').click();
      stage?.clearInput();
    }
    mapButton.setAttribute('aria-expanded', String(open));
    hero.classList.toggle('mapping', open);
    $('#map').hidden = !open;
    if (open) {
      if (mapPose) markPosition(mapPose);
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
  let mapPose;
  function markPosition(state) {
    const pos = state.cyber ? destinations[0] : state;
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
  function update(state, stops, station) {
    mapPose = state;
    updateJump(state, stops);
    if (!hero.inert) comms.update(state, pilots[active], hero.classList.contains('autowalk'));
    if (!state.travelling && !$('#map').hidden) map(false);
    presence?.publish(state, active);
    const key = state.cyber ? 'Computer' : state.area;
    if (lastStation !== station || lastArea !== key) {
      lastStation = station;
      const prompt = $('[data-command="visit"]');
      prompt.classList.toggle('near', !!station);
      prompt.querySelector('span').textContent =
        station?.name ||
        (state.cyber ? 'Play' : state.area ? 'Open ' + stops[state.area].name : 'Inspect desk');
      hero.dataset.station = station?.path || '';
    }
    if (lastArea !== key) {
      $('.transport').hidden = state.cyber;
      lastArea = key;
      if (!hero.inert && state.area && !state.cyber) enterArea?.(state.area);
      locationPath = state.cyber ? '/playground' : stops[state.area].path;
      if (!hero.inert) markLocation(locationPath);
      hero.classList.toggle('in-computer', state.cyber);
      $('.place').textContent = state.cyber
        ? 'Studio computer'
        : state.area
          ? stops[state.area].name
          : 'Studio';
      $('.travel-actions [data-command="fly"] span').textContent = state.cyber
        ? 'Exit computer'
        : 'To ' + stops[nextStop(state.area)].name;
      if (!$('.destinations').childElementCount) {
        for (const segment of paths) {
          const { x1, z1, x2, z2 } = segment;
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          for (const [k, v] of Object.entries({ x1, z1, x2, z2 }))
            line.setAttribute(k.replace('z', 'y'), v);
          $('.route-lines').append(line);
        }
        tour.forEach((index, order) => {
          const { name, x, z } = stops[index];
          const button = document.createElement('button');
          const numberTag = document.createElement('span');
          numberTag.setAttribute('aria-hidden', 'true');
          numberTag.textContent = String(order + 1).padStart(2, '0');
          button.append(numberTag, ' ' + name);
          button.onclick = () => {
            map(false);
            if (mode === 'walk' && !hero.classList.contains('in-computer')) stage.walk(index);
            else stage.fly(index);
            $('.print canvas').focus({ preventScroll: true });
          };
          $('.destinations').append(button);
          const ns = 'http://www.w3.org/2000/svg';
          const number = document.createElementNS(ns, 'text');
          number.textContent = order + 1;
          number.setAttribute('x', x);
          number.setAttribute('text-anchor', 'middle');
          number.setAttribute('y', z + 1.2);
          $('.pins').append(number);
          const rect = document.createElementNS(ns, 'rect');
          const [l, r, back, front] = platforms[index - 1] ?? [-5.5, 5.5, -4.8, 4.2];
          for (const [k, v] of Object.entries({
            x: l,
            y: back,
            width: r - l,
            height: front - back,
          }))
            rect.setAttribute(k, v);
          $('.roof').append(rect);
        });
      }
      for (const [i, button] of [...$('.destinations').children].entries()) {
        button.setAttribute('aria-pressed', String(tour[i] === (state.cyber ? 0 : state.area)));
      }
    }
    if (state.travelling && !$('#map').hidden) markPosition(state);
  }
  const busy = () =>
    document.querySelector('#tour').open ||
    document.querySelector('#welcome').open ||
    document.querySelector('#guide').open ||
    !document.querySelector('#deck').hidden ||
    !document.querySelector('#controls').hidden ||
    document.querySelector('#nav').classList.contains('open');
  const quality = document.querySelector('#graphics');
  const enable = $('.enable-3d');
  const originalCanvas = $('.print canvas').cloneNode(false);
  quality.hidden = true;
  const walk = document.querySelector('#explore-room');
  walk.hidden = true;
  const offline = () => {
    if (!saveData) onboarding.offline();
    presence?.dispose();
    presence = null;
    lastRoster = null;
    document.getElementById('fps').hidden = true;
    $('.online').hidden = true;
    document.querySelector('#network-status').textContent = playerNames.offline;
    quality.hidden = walk.hidden = true;
  };
  async function start() {
    try {
      const { createWorld } = await import('../game/world.js');
      if (controller.signal.aborted) return;
      stage = createWorld(hero, controller.signal, reduced, {
        ready: onboarding.ready,
        update,
        turnPage: () => sounds.cue('slide', 0.23),
        notify: notification,
        next: () => cycle(1),
        select,
        busy,
        go,
        map,
        offline,
      });
      if (!stage) return;
      const running = stage;
      stage.switchTo(active);
      quality.hidden = walk.hidden = false;
      stage.pause(paused);
      Promise.all([session(), import('../game/peers/presence.js')])
        .then(([{ socket }, { connectPresence }]) => {
          if (stage !== running || !running.available || controller.signal.aborted) return;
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
  let saveData =
    navigator.connection?.saveData || matchMedia('(prefers-reduced-data: reduce)').matches;
  const preference = 'nau:2d';
  try {
    saveData ||= localStorage.getItem(preference) === '1';
  } catch {}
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
  enable.hidden = !saveData;
  enable.onclick = () => {
    try {
      localStorage.removeItem(preference);
    } catch {}
    saveData = false;
    enable.hidden = true;
    hero.classList.remove('offline');
    ready ??= start();
    $('.enter').focus({ preventScroll: true });
  };
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) controller.abort();
  });
  return {
    get pilot() {
      return pilots[active];
    },
    cue: sounds.cue,
    browse2D() {
      if (!stage?.available || hero.inert) return;
      try {
        localStorage.setItem(preference, '1');
      } catch {}
      saveData = true;
      comms.leave();
      stage.dispose();
      stage = ready = undefined;
      // The disposed renderer loses its context. Keep the next opt-in independent.
      $('.print canvas').replaceWith(originalCanvas.cloneNode(false));
      lastArea = -1;
      mapPose = undefined;
      markLocation('/');
      locationPath = '/';
      enable.hidden = false;
      $('.role-work').focus({ preventScroll: true });
    },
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
      comms.leave();
      sounds.silence();
      if (!instant) sounds.cue('open');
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
        if (source.getAttribute('srcset') !== studioTouch) source.srcset = studioTouch;
        const poster = $('.print img');
        if (poster.getAttribute('src') !== studio) poster.src = studio;
        poster.alt = 'Naufal in his studio above the city at night';
        if (!saveData) ready ??= start();
        await ready;
        if (signal.aborted) return;
        if (destination && stage?.available) {
          await stage.present(destination, true);
          if (signal.aborted) return;
        }
      }
      if (stage?.available) {
        stage.resume(home);
        if (!home && typeof lastArea === 'number' && lastArea > 0) enterArea?.(lastArea);
      }
      markLocation(home ? '/' : locationPath);
      map(false);
    },
    pause() {
      paused = true;
      if (stage?.available) stage.pause(true);
    },
  };
}
