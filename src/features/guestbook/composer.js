import { challenge, read, send, session } from '../../services/api.js';
import { element } from '../portfolio/reader-elements.js';
import { avatarURL } from './contract.js';
import { initials } from './entries.js';

function login(host, expired = false) {
  const note = element(
    'p',
    expired
      ? 'Your session expired. Copy your draft before signing in again.'
      : 'Leave a public note with your name and photo.'
  );
  const link = element('a');
  link.id = 'login';
  link.href = '/api/auth/guestbook-start';
  link.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" stroke="none">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>Sign in with Google`;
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
    <div class="note-submit"><button class="btn" type="submit">Post note</button><output role="status"></output></div>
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
