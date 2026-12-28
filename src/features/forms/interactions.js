import { send, challenge } from '../../services/api.js';
import { element } from '../portfolio/reader-elements.js';
import { setupAssistant } from '../assistant/view.js';
import { setupBooking } from '../booking/view.js';

export { assistantPage } from '../assistant/view.js';
export { bookingPage } from '../booking/view.js';

const actions = {
  contact: ['contact', '/contact', 'Send message', 'Thanks. Your message was sent.'],
  note: ['guestbook', '/guestbook', 'Post note', 'Your note was submitted.'],
};

export function setupLiveForms(main, signal, config, { onNote, onExpire } = {}) {
  if (signal.aborted) return;
  const assistant = main.querySelector('.ai-flow');
  if (assistant) return setupAssistant(assistant, signal, config || {});
  const booking = main.querySelector('#call-picker');
  if (booking) return setupBooking(booking, signal, config || {});
  const f = main.querySelector('form');
  if (!config?.live || !f || !Object.hasOwn(actions, f.id)) return;
  f.querySelector('.demo-label')?.remove();
  const [intent, endpoint, label, success] = actions[f.id];
  const button = f.querySelector('.btn'),
    out = f.querySelector('output');
  button.textContent = label + ' →';
  const widget = element('div', null, 'challenge');
  f.insertBefore(widget, button);
  if (!config.siteKey || (f.id === 'note' && !config.guestbookReady)) {
    button.disabled = true;
    out.value = 'Verification is unavailable. Please try again later.';
  }
  f.onsubmit = async (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (signal.aborted || button.disabled) return;
    const fields = Object.fromEntries(new FormData(f));
    delete fields['cf-turnstile-response'];
    for (const name of Object.keys(fields)) {
      fields[name] = fields[name].trim();
      if (!fields[name]) {
        out.value = 'Please complete each field.';
        return;
      }
    }
    button.disabled = true;
    out.value = 'Checking verification…';
    try {
      const turnstileToken = await challenge(widget, intent, signal);
      out.value = 'Sending…';
      await send(endpoint, { ...fields, turnstileToken }, signal);
      if (signal.aborted) return;
      f.reset();
      out.value = success;
      if (f.id === 'note') onNote();
      else button.disabled = false;
    } catch (err) {
      if (signal.aborted) return;
      out.value = err.message;
      if (err.status === 401 && f.id === 'note') onExpire();
      else button.disabled = false;
    }
  };
}
