import { currentRoute as route, markLocation, bindLinks, updateHead } from './routes.js';
import { record } from './telemetry.js';
import { motionPreference } from './motion.js';
import { setupDisplay } from './display.js';
import { radio } from '../features/audio/radio.js';
import { mountSocial } from '../features/social/reader.js';
import { portfolio } from '../features/portfolio/content.js';
import { focusSelection } from '../features/portfolio/screens.js';
import { session } from '../services/api.js';
import { setupLiveForms } from '../features/forms/interactions.js';
import { filterProjects, slide } from '../features/portfolio/projects.js';
import { setupHero } from './roles.js';
import { page, skills } from '../features/portfolio/pages.js';
import { mountCv } from '../features/cv/viewer.js';
import { decorate } from '../features/portfolio/reader-art.js';
import { mountArcade } from '../features/play/arcade.js';
import { setupTour } from '../features/onboarding/tour.js';
import { openGate } from './route-gate.js';
import { setupGuide } from './guide.js';

const $ = (s) => document.querySelector(s);
const main = $('#content'),
  menu = $('#menu');
let config;
const ready = session().then((result) => {
  config = result;
});
let life;
const reduced = motionPreference($('#still'));
function closeMenu() {
  $('#nav').classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
  menu.textContent = 'Menu ☰';
}
let settingsTrigger;
function settings(open) {
  if (open) {
    settingsTrigger = document.activeElement;
    game.closeMap();
    game.clearInput();
  }
  closeMenu();
  $('#controls').hidden = !open;
  $('#help').setAttribute('aria-expanded', String(open));
  if (open) {
    $('#help-close').focus({ preventScroll: true });
    $('#controls').scrollTop = 0;
    if (settingsTrigger?.matches('.how-to'))
      $('#play-guide').scrollIntoView({ block: 'start', behavior: 'instant' });
  } else
    (settingsTrigger?.matches('.how-to') ? settingsTrigger : $('#help')).focus({
      preventScroll: true,
    });
}
$('#help').onclick = () => settings($('#controls').hidden);
$('#help-close').onclick = () => settings(false);
$('.how-to').onclick = () => settings(true);
menu.onclick = () => {
  if ($('#nav').classList.contains('open')) return closeMenu();
  if (!$('#controls').hidden) settings(false);
  game.closeMap();
  game.clearInput();
  $('#nav').classList.add('open');
  menu.setAttribute('aria-expanded', 'true');
  menu.textContent = 'Close ×';
};
$('#nav').onclick = closeMenu;
document.onkeydown = (e) => {
  if (e.key !== 'Escape' || guide.open || $('#tour').open || $('#welcome').open) return;
  if (document.pointerLockElement) return game.clearInput();
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  if ($('#nav').classList.contains('open')) {
    closeMenu();
    menu.focus();
  } else if (!$('#controls').hidden) settings(false);
  else if (!$('#deck').hidden) {
    $('#expand').click();
    $('#expand').focus();
  } else if (!$('#transit').hidden) game.skip();
  else if (!$('#panel').hidden) go('/', true);
  else if (!game.closeMap()) game.reset();
};
function line(parent, text) {
  const p = document.createElement('p');
  p.textContent = text;
  parent.append(p);
}

const transit = $('#transit'),
  panel = $('#panel'),
  world = $('#world');
const guide = setupGuide(() => {
  closeMenu();
  game.closeMap();
  if (!$('#controls').hidden) settings(false);
  game.clearInput();
});
const data = portfolio((id, rows) => game.setFeed(id, rows), updateHead);
const player = radio($('aside'), () => game.closeMap());
const game = setupHero(world, reduced, go, markLocation, data.feed, player);
setupDisplay(() => {
  game.clearInput();
  closeMenu();
});
const tour = setupTour({
  onOpen() {
    game.clearInput();
    game.closeMap();
    player.close();
  },
  onClose() {
    game.clearInput();
  },
  cue: game.cue,
  music: player.music,
  setMusic: player.setMusic,
});
$('#replay-tour').onclick = () => {
  settings(false);
  tour.open();
};
$('#browse-2d').onclick = () => {
  settings(false);
  game.browse2D();
};
$('#explore-room').onclick = () => {
  settings(false);
  if (!panel.hidden || !transit.hidden) go('/');
  game.walk();
  $('#world canvas').focus({ preventScroll: true });
};
bindLinks(document);
function go(path, resume = false, selected) {
  if (path !== route() || location.hash.startsWith('#/')) history.pushState({ resume }, '', path);
  render({ resume, selected });
}
let currentPath = '';
async function render({ resume = false, instant = false, selected } = {}) {
  life?.abort();
  life = new AbortController();
  const { signal } = life;
  const address = route();
  const [path, query] = address.split('?');
  const same = address === currentPath;
  const home = path === '/';
  currentPath = address;
  tour.close();
  if (guide.open) guide.close();
  if ($('#welcome').open) $('#welcome').close();
  closeMenu();
  if (!$('#controls').hidden) settings(false);
  player.close();
  if (!home) {
    game.closeMap();
    game.clearInput();
  }
  world.inert = !home;
  document.body.classList.toggle('reading', !home);
  markLocation(path);
  if (instant && !home && !reduced.matches && !navigator.connection?.saveData) {
    openGate(game.pilot, path, signal);
  }
  if (
    !config &&
    (path.startsWith('/projects/') ||
      ['/links', '/ngl', '/contact', '/contact/meeting', '/chat', '/playground'].includes(path))
  ) {
    main.inert = true;
    main.setAttribute('aria-busy', 'true');
    await ready;
    if (signal.aborted) return;
  }
  main.inert = false;
  main.removeAttribute('aria-busy');
  main.innerHTML = home ? '' : page(path, config);
  panel.dataset.route = path;
  document.body.dataset.route = path;
  bindLinks(main);
  updateHead(path);
  if (config?.unavailable && ['/contact', '/contact/meeting', '/chat', '/ngl'].includes(path)) {
    main
      .querySelectorAll('form, #call-picker, .ai-flow, .demo-label')
      .forEach((node) => node.remove());
    line(
      main,
      'The connection was interrupted. Reload this page to reconnect before sending anything.'
    );
  }
  let contentReady, socialReady, formReady;
  if (!home) {
    decorate(main, path, signal);
    contentReady = data.load(main, path, signal);
    if (!config?.unavailable || path !== '/ngl')
      socialReady = mountSocial(main, path, signal, config, data.get);
    formReady = setupLiveForms(main, signal, config);
  }
  const tag = new URLSearchParams(query).get('focus');
  const focusWork =
    tag &&
    path === '/projects' &&
    [...main.querySelectorAll('[data-filter]')].some((b) => b.dataset.filter === tag);
  if (focusWork) filterProjects(main, tag);
  const heading = home ? 'Naufal Rizqullah Firdaus' : main.querySelector('h1').textContent;
  if (home) {
    transit.hidden = panel.hidden = true;
    // A blocked menu start is retried by the first game gesture.
    if (instant && !navigator.connection?.saveData) player.start();
    game.resume(!resume, signal);
  } else if (!same || panel.hidden) {
    panel.hidden = true;
    transit.hidden = instant || reduced.matches;
    transit.querySelector('span').textContent = heading;
    if (!transit.hidden) transit.querySelector('button').focus({ preventScroll: true });
    try {
      await game.present(path, signal, instant);
    } catch (error) {
      console.error('Route preview unavailable', error);
    }
    if (signal.aborted) return;
    game.pause();
    transit.hidden = true;
    panel.hidden = false;
  }
  if (!same) record(path, 'view');
  const focus = home ? $('#main') : $('.reader');
  focus.scrollTop = 0;
  if (focusWork) $('.filters').scrollIntoView({ block: 'start' });
  focus.focus({ preventScroll: true });
  if (selected) {
    Promise.allSettled([contentReady, socialReady, formReady]).then(([, , form]) => {
      if (signal.aborted || document.activeElement !== focus || focus.scrollTop) return;
      if (path === '/contact/meeting') form.value?.(selected.title);
      else focusSelection(main, path, selected);
    });
  }
  if (!reduced.matches && !home && !instant && !same)
    focus.animate(
      [
        { transform: 'translateX(18%) skewX(-3deg)', clipPath: 'inset(0 0 0 70%)' },
        { transform: 'none', clipPath: 'inset(0)' },
      ],
      { duration: 300, easing: 'cubic-bezier(.21,.77,.35,1)' }
    );
  if (path === '/playground') mountArcade(main, signal, game, config);
  if (path === '/cv') mountCv(main, signal);
}
transit.querySelector('button').onclick = () => game.skip();
$('.skip').onclick = (e) => {
  e.preventDefault();
  if (!transit.hidden) game.skip();
  else (panel.hidden ? $('#main') : $('.reader')).focus();
};
document.addEventListener('click', (e) => {
  const action = e.target.closest('[data-track]')?.dataset.track;
  if (action) record(panel.dataset.route, action);
  const a = e.target.closest('a[data-path]');
  if (
    !a ||
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.shiftKey
  )
    return;
  e.preventDefault();
  go(a.dataset.path, a.hasAttribute('data-resume'));
});
function restore() {
  if (currentPath !== route()) render({ resume: history.state?.resume });
}
window.addEventListener('hashchange', restore);
window.addEventListener('popstate', restore);
main.onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.filter) {
    const filter = b.dataset.filter;
    filterProjects(main, filter);
    currentPath = '/projects' + (filter === 'All' ? '' : '?focus=' + filter);
    history.replaceState(history.state, '', currentPath);
  }
  if (b.dataset.slide) slide(main, Number(b.dataset.slide));
  if (b.dataset.skill) {
    document
      .querySelectorAll('[data-skill]')
      .forEach((x) => x.setAttribute('aria-pressed', x === b));
    $('.skills p').textContent = skills[b.dataset.skill][1];
  }
};
main.onsubmit = (e) => {
  if (e.target.id !== 'contact') return;
  e.preventDefault();
  const f = e.target,
    val = f.elements[0].value.trim(),
    out = f.querySelector('output');
  if (config?.live) return;
  if (!val) {
    out.value = 'Please enter some text.';
    return;
  }
  out.value = 'Message preview complete. Nothing was sent.';
};
render({ instant: true });
tour.firstVisit();
$('#boot-help').remove();
