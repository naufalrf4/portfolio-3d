import { currentRoute as route, markLocation, bindLinks, updateHead } from './routes.js';
import { record } from './telemetry.js';
import { motionPreference } from './motion.js';
import { radio } from '../features/audio/radio.js';
import { mountSocial } from '../features/social/reader.js';
import { portfolio } from '../features/portfolio/content.js';
import { session, send } from '../services/api.js';
import { setupLiveForms } from '../features/forms/interactions.js';
import { filterProjects, slide } from '../features/portfolio/projects.js';
import { setupHero } from './roles.js';
import { page, skills } from '../features/portfolio/pages.js';
import { mount } from '../features/play/scene.js';
import { decorate } from '../features/portfolio/reader-art.js';
import { setupGuide } from './guide.js';

const $ = (s) => document.querySelector(s);
const main = $('#content'),
  menu = $('#menu');
const notes = [];
let config;
const ready = session().then((result) => {
  config = result;
});
let signed = false,
  life;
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
  if (e.key !== 'Escape' || guide.open || $('#welcome').open) return;
  if (document.pointerLockElement) return game.clearInput();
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
const data = portfolio((id, rows) => game.setFeed(id, rows), notes, updateHead);
const game = setupHero(world, reduced, go, markLocation, data.feed);
const player = radio($('aside'), game.closeMap);
$('#explore-room').onclick = () => {
  settings(false);
  if (!panel.hidden || !transit.hidden) go('/');
  game.walk();
  $('#world canvas').focus({ preventScroll: true });
};
bindLinks(document);
function go(path, resume = false) {
  if (path !== route() || location.hash.startsWith('#/')) history.pushState({ resume }, '', path);
  render({ resume });
}
let currentPath = '';
async function render({ resume = false, instant = false } = {}) {
  life?.abort();
  life = new AbortController();
  const { signal } = life;
  const address = route();
  const [path, query] = address.split('?');
  const same = address === currentPath;
  const home = path === '/';
  currentPath = address;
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
  if (
    !config &&
    (path.startsWith('/projects/') ||
      [
        '/links',
        '/ngl',
        '/guestbook',
        '/contact',
        '/contact/meeting',
        '/auth/sign-in',
        '/auth/error',
        '/chat',
      ].includes(path))
  ) {
    await ready;
    if (signal.aborted) return;
  }
  main.innerHTML = home ? '' : page(path, config?.live ? config.signed : signed, notes, config);
  panel.dataset.route = path;
  document.body.dataset.route = path;
  bindLinks(main);
  updateHead(path);
  if (
    config?.unavailable &&
    ['/contact', '/contact/meeting', '/guestbook', '/chat', '/ngl', '/auth/sign-in'].includes(path)
  ) {
    main
      .querySelectorAll('form, #login, #call-picker, .ai-flow, .demo-label')
      .forEach((node) => node.remove());
    line(
      main,
      'The connection was interrupted. Reload this page to reconnect before sending anything.'
    );
  }
  if (!home) {
    decorate(main, path, signal);
    data.load(main, path, signal);
    if (!config?.unavailable || path !== '/ngl') mountSocial(main, path, signal, config);
    setupLiveForms(main, signal, config, {
      onNote() {
        data.refreshNotes();
        render();
      },
      onExpire() {
        go('/auth/error');
      },
    });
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
  if (!reduced.matches && !home && !instant && !same)
    focus.animate(
      [
        { transform: 'translateX(18%) skewX(-3deg)', clipPath: 'inset(0 0 0 70%)' },
        { transform: 'none', clipPath: 'inset(0)' },
      ],
      { duration: 300, easing: 'cubic-bezier(.21,.77,.35,1)' }
    );
  if ($('.scene')) {
    const host = $('.scene');
    mount(host, signal).catch(() => host.classList.remove('ready'));
  }
  const range = $('.demo input');
  if (range)
    range.oninput = () => {
      $('.demo').style.setProperty('--level', range.value + '%');
      $('.demo').style.setProperty('--size', 2 + range.value / 4 + 'px');
      $('.demo output').value = range.value + '%';
    };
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
main.onclick = async (e) => {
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
  if (b.id === 'login' && !config?.live) {
    signed = true;
    go('/guestbook');
  }
  if (b.id === 'logout') {
    if (config?.live) {
      const signal = life.signal;
      b.disabled = true;
      try {
        await send('/auth/logout', {}, signal);
      } catch (err) {
        if (!signal.aborted) {
          b.disabled = false;
          line(main, err.message);
        }
        return;
      }
      if (signal.aborted) return;
    }
    signed = false;
    render();
  }
  if (b.id === 'download') {
    const a = document.createElement('a');
    a.download = 'Naufal-Rizqullah-Firdaus.txt';
    a.href = URL.createObjectURL(
      new Blob([[...main.querySelectorAll('h2,p')].map((p) => p.innerText).join('\n')], {
        type: 'text/plain',
      })
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
};
main.onsubmit = (e) => {
  if (!['draft', 'note', 'contact'].includes(e.target.id)) return;
  e.preventDefault();
  const f = e.target,
    val = f.elements[0].value.trim(),
    out = f.querySelector('output');
  if (config?.live && f.id !== 'draft') return;
  if (!val) {
    out.value = 'Please enter some text.';
    return;
  }
  if (f.id === 'note') {
    notes.unshift(val);
    data.syncNotes();
    render();
    return;
  }
  out.value =
    f.id === 'draft'
      ? 'Template only · Today I worked on ' + val + '. Next, I’ll check the result.'
      : 'Message preview complete. Nothing was sent.';
};
render({ instant: true });
$('#boot-help').remove();
