import { challenge, read, send, session } from '../../services/api.js';
import { element } from '../portfolio/reader-elements.js';
import { avatarURL } from './contract.js';
import { initials } from './entries.js';

function login(host, expired = false) {
  const note = element(
    'p',
    expired
      ? 'Your session expired. Copy your draft before signing in again.'
      : 'Sign in with Google to leave a note.'
  );
  const link = element('a', 'Sign in ↗', 'btn');
  link.id = 'login';
  link.href = '/api/auth/guestbook-start';
  host.replaceChildren(note, link);
}

function editor(host, visitor, signal, refresh) {
  host.innerHTML = `<form id="note" method="post">
    <div class="note-author">
      <span class="wall-portrait" aria-hidden="true"></span>
      <div><small>Posting as</small><strong></strong></div>
      <button id="logout" type="button">Sign out</button>
    </div>
    <label for="public-message">Leave a public note</label>
    <textarea id="public-message" name="message" required maxlength="500" rows="3" aria-describedby="note-privacy"></textarea>
    <div class="note-info"><small id="note-privacy">Your name, photo and note may appear on the public wall.</small><small id="note-count">0 / 500</small></div>
    <div class="challenge"></div>
    <div class="note-submit"><button class="btn" type="submit">Post note ↗</button><output role="status"></output></div>
    <div class="note-renew" hidden></div>
  </form>`;
  const find = (selector) => host.querySelector(selector);
  const form = find('#note'),
    field = find('textarea'),
    submit = find('[type=submit]'),
    logout = find('#logout'),
    out = find('output');
  const name = visitor.name || 'Guest';
  find('strong').textContent = name;
  const face = find('.wall-portrait');
  face.textContent = initials(name);
  const avatar = avatarURL(visitor.image);
  if (avatar) {
    const photo = element('img');
    photo.alt = '';
    photo.referrerPolicy = 'no-referrer';
    photo.onerror = () => photo.remove();
    photo.src = avatar;
    face.append(photo);
  }
  function pending(value) {
    field.readOnly = submit.disabled = logout.disabled = value;
    form.setAttribute('aria-busy', String(value));
  }
  const count = () => {
    find('#note-count').textContent = field.value.length + ' / 500';
  };
  field.oninput = count;
  logout.onclick = async () => {
    if (logout.disabled || signal.aborted) return;
    pending(true);
    try {
      await send('/auth/guestbook-logout', {}, signal);
      if (signal.aborted) return;
      login(host);
      find('#login').focus();
    } catch (e) {
      if (signal.aborted) return;
      pending(false);
      out.value = e.message;
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (signal.aborted || submit.disabled) return;
    const message = field.value.trim();
    if (!message || message.length > 500) {
      out.value = 'Enter a note of up to 500 characters.';
      field.focus();
      return;
    }
    pending(true);
    out.value = 'Checking verification…';
    try {
      const turnstileToken = await challenge(find('.challenge'), 'guestbook', signal);
      if (signal.aborted) return;
      out.value = 'Posting…';
      await send('/guestbook', { message, turnstileToken }, signal);
      if (signal.aborted) return;
      form.reset();
      count();
      out.value = 'Thanks! Your note was submitted.';
      refresh();
    } catch (e) {
      if (signal.aborted) return;
      if (e.status === 401) {
        const box = find('.note-renew');
        box.hidden = false;
        login(box, true);
        out.value = '';
        find('#login').focus();
      } else out.value = e.status === 400 ? 'Verification failed. Please try again.' : e.message;
    } finally {
      if (!signal.aborted) {
        pending(false);
        if (!find('.note-renew').hidden) submit.disabled = logout.disabled = true;
      }
    }
  };
}

export async function setupGuestbook(main, signal, refresh) {
  const host = main.querySelector('#write-note');
  const config = await session();
  if (!host || signal.aborted) return;
  if (!config.guestbookReady) {
    host.textContent =
      config.live || config.unavailable
        ? 'Sign-in is temporarily unavailable. You can still read public notes.'
        : 'Preview · Read only';
    return;
  }
  host.textContent = 'Checking sign-in…';
  try {
    const visitor = await read('/guestbook/session', signal);
    if (signal.aborted) return;
    if (visitor.signed === true) editor(host, visitor, signal, refresh);
    else login(host);
  } catch (e) {
    if (signal.aborted) return;
    const retry = element('button', 'Retry sign-in check', 'plain');
    retry.type = 'button';
    retry.onclick = () => setupGuestbook(main, signal, refresh);
    host.replaceChildren(element('p', e.message), retry);
  }
}
