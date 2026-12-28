import { read, send, challenge } from '../../services/api.js';
import { asset } from '../../shared/assets.js';
import { element, escape, externalLink } from '../portfolio/reader-elements.js';
import { maxMessage, messageText, mailbox } from './contract.js';
import { headline, linkGroups, networks, snapshot } from './links.js';

export function socialPage(path, config = {}) {
  if (path === '/links')
    return `
    <div class="eyebrow">Naufal Rizqullah Firdaus</div><h1>Links.</h1>
    <p class="social-intro social-bio">
      <img src="${asset('avatar.webp')}" width="48" height="48" alt="">
      <span><strong>nauatdev</strong><span data-profile-role>${headline}</span></span>
    </p>
    <div class="social-hub">
      <div class="social-state"><span role="status"></span>
        <button type="button" hidden>Try again</button></div>
      <div class="social-lists">${savedLists}</div>
      <a href="#/ngl" class="social-next" hidden>Send an anonymous note <span aria-hidden="true">→</span></a>
    </div>`;
  if (path !== '/ngl') return '';
  const live = config?.live === true;
  return `
    <div class="eyebrow">Anonymous message</div><h1>NGL.</h1>
    <p class="social-intro">Write me a note without signing your name. It won’t appear in the guestbook.</p>
    <div class="ngl-hub">
      <noscript><p>Enable JavaScript to verify and send your note.</p></noscript>
      <form id="ngl-form" autocomplete="off" method="post">
        <div class="ngl-address"><label for="ngl-text">To Naufal</label><span>No sign-in needed</span></div>
        <textarea id="ngl-text" name="content" rows="5" required maxlength="${maxMessage}" spellcheck="false"
          aria-describedby="ngl-count ngl-privacy" placeholder="What’s on your mind?"></textarea>
        <div class="ngl-meta">
          <span id="ngl-privacy">${live ? 'The server records your IP address, region and browser details.' : 'Local preview · Nothing will be sent.'}</span>
          <span id="ngl-count">0 / ${maxMessage}</span>
        </div>
        <div class="challenge" hidden></div>
        <div class="ngl-actions"><button type="submit" class="btn" disabled>${live ? 'Send message' : 'Preview message'} →</button>
          <output aria-live="polite">${live && config.siteKey === '' ? 'Verification is unavailable. Please try again later.' : ''}</output></div>
      </form>
      <div class="ngl-result" hidden>
        <h2 tabindex="-1">${live ? 'Message sent.' : 'Preview only.'}</h2>
        <p>${live ? 'Thanks for writing to me.' : 'Nothing was sent. Only you can see this note.'}</p>
        ${live ? '' : '<blockquote></blockquote><button class="btn" type="button" data-edit>Edit message</button>'}
        <button type="button" data-again>Write another</button>
      </div>
      <a href="#/guestbook" class="social-next">Leave a public guestbook note <span aria-hidden="true">→</span></a>
    </div>`;
}

// Only these fixed paths enter SVG markup. Profile labels remain plain text.
const marks = {
  github:
    '<path d="M12 .9C5.85.9.85 5.9.85 12.05c0 4.92 3.2 9.12 7.62 10.59.56.1.76-.24.76-.54v-2.12c-3.1.68-3.76-1.32-3.76-1.32-.5-1.3-1.24-1.63-1.24-1.63-1.02-.7.08-.68.08-.68 1.12.08 1.72 1.15 1.72 1.15 1 1.72 2.62 1.22 3.26.93.1-.72.4-1.21.72-1.49-2.48-.28-5.08-1.23-5.08-5.51 0-1.22.44-2.21 1.15-3-.11-.28-.49-1.42.11-2.96 0 0 .94-.3 3.07 1.14a10.62 10.62 0 0 1 5.59 0c2.13-1.44 3.06-1.14 3.06-1.14.61 1.54.23 2.68.12 2.96.71.79 1.14 1.78 1.14 3 0 4.29-2.6 5.22-5.09 5.5.4.35.76 1.03.76 2.07v3.1c0 .31.2.65.77.54A11.16 11.16 0 0 0 12 .9Z"/>',
  linkedin:
    '<path fill-rule="evenodd" d="M3 1h18q2 0 2 2v18q0 2-2 2H3q-2 0-2-2V3q0-2 2-2ZM4.2 9.3h3.3v10.5H4.2ZM5.85 4a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8Zm3.65 5.3h3.15v1.45c.56-.97 1.65-1.75 3.23-1.75 3.43 0 4.05 2.17 4.05 5v5.8h-3.28v-5.15c0-1.24 0-2.85-1.74-2.85-1.8 0-2.12 1.36-2.12 2.77v5.23H9.5Z"/>',
  instagram:
    '<g fill="none" stroke="currentColor" stroke-width="2.25"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.8"/><circle cx="12" cy="12" r="4.65"/></g><circle cx="17.95" cy="6.1" r="1.35"/>',
  twitter:
    '<path fill-rule="evenodd" d="M1.2 2h6.55l5.54 7.4L19.64 2h2.47l-7.66 8.92L22.9 22h-6.55l-6.04-8.03L3.41 22H.94l8.2-9.56ZM4.64 3.72 17.22 20.3h2.2L6.89 3.72Z"/>',
  youtube:
    '<path fill-rule="evenodd" d="M12 4c2.2 0 6.79.06 8.41.49a3 3 0 0 1 2.1 2.1c.44 1.66.49 4.1.49 5.41s-.05 3.75-.49 5.41a3 3 0 0 1-2.1 2.1C18.79 19.94 14.2 20 12 20s-6.79-.06-8.41-.49a3 3 0 0 1-2.1-2.1C1.05 15.75 1 13.31 1 12s.05-3.75.49-5.41a3 3 0 0 1 2.1-2.1C5.21 4.06 9.8 4 12 4Zm-2.3 4.4v7.2l6.2-3.6Z"/>',
  email:
    '<g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><rect x="1.8" y="4" width="20.4" height="16" rx="2.4"/><path d="m2.5 5.7 8.4 7a1.8 1.8 0 0 0 2.2 0l8.4-7"/></g>',
};

const groupLabels = [
  ['profiles', 'Profiles'],
  ['destinations', 'Explore'],
];
function glyph({ path, url, platform }) {
  if (Object.hasOwn(marks, platform))
    return `<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true" focusable="false">${marks[platform]}</svg>`;
  const drawing =
    path === '/'
      ? '<path d="M3 9.5 12 2l9 7.5V21H3ZM9 21v-8h6v8"/>'
      : path === '/ngl'
        ? '<path d="M2 5h20v14H2Zm0 0 10 8L22 5"/>'
        : url === 'https://photobon.id/'
          ? '<path d="M2 7h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="13" r="4"/>'
          : '<path d="m9 14 6-6M6 10l-2 2a5 5 0 0 0 7 7l2-2m5-4 2-2a5 5 0 0 0-7-7l-2 2"/>';
  return `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`;
}

function presentation(entry) {
  const { platform, label, url } = entry;
  if (!Object.hasOwn(marks, platform)) return { icon: 'destination-symbol', label };
  const network = networks[platform];
  const name = label.toLowerCase() === network.toLowerCase() ? network : label + ' · ' + network;
  return {
    icon: 'profile-symbol profile-' + platform,
    label: network,
    accessible: name + (url === mailbox ? ' — open email app' : ' — opens in a new tab'),
  };
}

// These seven reviewed links are available in HTML even with scripts disabled.
// The browser mounts any new CMS values through DOM text and URL properties.
const savedGroups = linkGroups(snapshot);
const savedLists = groupLabels
  .map(
    ([name, heading]) =>
      `<section class="social-${name}"><h2>${heading}</h2><ul>${savedGroups[name]
        .map((entry) => {
          const { icon, label, accessible } = presentation(entry);
          const destination = entry.path
            ? 'href="#' + escape(entry.path) + '"'
            : 'href="' +
              escape(entry.url) +
              '" data-track="profile-link"' +
              (entry.url === mailbox ? '' : ' target="_blank" rel="noopener noreferrer"');
          return `<li><a ${destination}${accessible ? ` aria-label="${escape(accessible)}"` : ''}>
      <span class="${icon}">${glyph(entry)}</span><span>${escape(label)}</span>${accessible ? '' : `<span aria-hidden="true">${entry.path ? '→' : '↗'}</span>`}
    </a></li>`;
        })
        .join('')}</ul></section>`
  )
  .join('');

function anchor(entry) {
  const { path, url } = entry;
  const { icon, label, accessible } = presentation(entry);
  const link = path || url === mailbox ? element('a') : externalLink(label, url, '');
  if (path) {
    link.dataset.path = path;
    link.href = location.protocol === 'file:' ? '#' + path : path;
  } else {
    if (url === mailbox) link.href = mailbox;
    link.dataset.track = 'profile-link';
  }
  const mark = element('span', null, icon);
  mark.innerHTML = glyph(entry);
  link.replaceChildren(mark, element('span', label));
  if (accessible) link.setAttribute('aria-label', accessible);
  else {
    const arrow = element('span', path ? '→' : '↗');
    arrow.setAttribute('aria-hidden', 'true');
    link.append(arrow);
  }
  return link;
}

function renderLinks(host, groups) {
  const sections = [];
  for (const [name, heading] of groupLabels) {
    if (!groups[name].length) continue;
    const section = element('section', null, 'social-' + name);
    const list = element('ul');
    for (const entry of groups[name]) {
      const item = element('li');
      item.append(anchor(entry));
      list.append(item);
    }
    section.append(element('h2', heading), list);
    sections.push(section);
  }
  host.replaceChildren(...sections);
}

function mountLinks(main, signal, config) {
  const hub = main.querySelector('.social-hub');
  const role = main.querySelector('[data-profile-role]');
  const lists = hub.querySelector('.social-lists');
  const status = hub.querySelector('[role=status]');
  const retry = hub.querySelector('button');
  const next = hub.querySelector('.social-next');
  function show(rows, about) {
    const groups = linkGroups(rows, about);
    const tagline = typeof about?.tagline === 'string' ? about.tagline.trim() : '';
    if (role) role.textContent = tagline && tagline.length <= 64 ? tagline : headline;
    renderLinks(lists, groups);
    next.hidden = groups.destinations.some((link) => link.path === '/ngl');
    return groups;
  }
  async function refresh() {
    const retrying = document.activeElement === retry;
    retry.disabled = true;
    status.textContent = 'Loading links…';
    lists.setAttribute('aria-busy', 'true');
    const [links, about] = await Promise.allSettled([
      read('/links', signal),
      read('/about', signal),
    ]);
    if (signal.aborted) return;
    const unavailable = links.status === 'rejected' || !Array.isArray(links.value);
    const groups = show(unavailable ? snapshot : links.value, about.value);
    lists.removeAttribute('aria-busy');
    const empty = !groups.profiles.length && !groups.destinations.length;
    status.textContent = unavailable
      ? 'Live links unavailable. Showing saved links.'
      : empty
        ? 'No links are published yet.'
        : '';
    if (retrying && !unavailable && [retry, document.body].includes(document.activeElement))
      (lists.querySelector('a') || next).focus();
    retry.hidden = !unavailable;
    retry.disabled = false;
  }
  retry.addEventListener('click', refresh, { signal });
  if (config?.reads) return refresh();
  show(snapshot);
}

function mountMessage(hub, signal, config) {
  const form = hub.querySelector('form'),
    input = form.querySelector('textarea');
  const submit = form.querySelector('button'),
    status = form.querySelector('output');
  const widget = form.querySelector('.challenge'),
    count = form.querySelector('#ngl-count');
  const result = hub.querySelector('.ngl-result'),
    preview = result.querySelector('blockquote');
  const live = config?.live === true,
    available = !live || !!config.siteKey;
  let busy = false,
    cooldown;
  function sync() {
    count.textContent = input.value.length + ' / ' + maxMessage;
    submit.disabled = busy || !!cooldown || !available || !messageText(input.value);
  }
  function compose(clear) {
    if (clear) form.reset();
    if (preview) preview.textContent = '';
    result.hidden = true;
    form.hidden = false;
    status.value = '';
    sync();
    input.focus();
  }
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(cooldown);
      input.value = '';
      if (preview) preview.textContent = '';
    },
    { once: true }
  );
  result.querySelector('[data-edit]')?.addEventListener('click', () => compose(false), { signal });
  result.querySelector('[data-again]').addEventListener('click', () => compose(true), { signal });
  input.addEventListener(
    'input',
    () => {
      if (!busy && !cooldown && available) status.value = '';
      sync();
    },
    { signal }
  );
  form.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const content = messageText(input.value);
      if (!content || busy || cooldown || !available || signal.aborted) return;
      busy = true;
      input.readOnly = true;
      sync();
      try {
        if (live) {
          status.value = 'Checking verification…';
          widget.hidden = false;
          const turnstileToken = await challenge(widget, 'ngl-message', signal);
          if (signal.aborted) return;
          widget.hidden = true;
          status.value = 'Sending…';
          const response = await send('/messages', { content, turnstileToken }, signal);
          if (signal.aborted) return;
          if (response?.success !== true) throw new Error('Invalid receipt');
          form.reset();
        } else preview.textContent = content;
        status.value = '';
        form.hidden = true;
        result.hidden = false;
        result.querySelector('h2').focus();
      } catch (error) {
        if (signal.aborted) return;
        if (error?.status === 429) {
          status.value = 'Too many attempts. Try again in a minute.';
          cooldown = setTimeout(() => {
            cooldown = undefined;
            status.value = 'You can try again now.';
            sync();
          }, 60000);
        } else {
          status.value =
            error?.status === 400 || error?.code?.startsWith('VERIFICATION_')
              ? 'Verification failed. Please try again.'
              : 'Delivery could not be confirmed. Your draft is still here.';
        }
      } finally {
        busy = false;
        widget.hidden = true;
        input.readOnly = false;
        if (!signal.aborted) sync();
      }
    },
    { signal }
  );
  sync();
}

export function mountSocial(main, path, signal, config) {
  if (signal.aborted) return;
  if (path === '/links') return mountLinks(main, signal, config);
  if (path === '/ngl') mountMessage(main.querySelector('.ngl-hub'), signal, config);
}
