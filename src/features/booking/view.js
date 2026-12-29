import { read, send, challenge } from '../../services/api.js';
import { element } from '../portfolio/reader-elements.js';
import {
  availabilityPath,
  availability,
  requestBooking,
  bookingDetails,
  shortDate,
  dateLabel,
  weekday,
  weekOffset,
  timeRange,
  slotLabel,
  samples,
} from './calendar.js';

export function bookingPage(config) {
  return `<div class="call-flow" id="call-picker">
    ${config?.live ? '' : '<small class="demo-label">Preview only · No reservation will be made</small>'}
    <div class="call-bar"><ol aria-label="Booking steps">
      <li aria-current="step">Date</li><li>Time</li><li>Details</li>
    </ol><button type="button" data-refresh aria-label="Refresh availability">↻ Refresh</button></div>
    <div class="call-header"><h2 tabindex="-1">Choose a date</h2><span>Jakarta · WIB (UTC+7)</span></div>
    <div class="call-status" role="status" aria-live="polite"></div>
    <div data-calendar></div>
    <div data-times hidden></div>
    <button type="button" class="call-back" hidden></button>
    <form method="post" id="book" hidden>
      <label>Name<input name="name" autocomplete="name" maxlength="100" required></label>
      <label>Email<input name="email" type="email" autocomplete="email" maxlength="255" required></label>
      <label class="call-wide">Phone (optional)<input name="phone" type="tel" autocomplete="tel" maxlength="20"></label>
      <label class="call-wide">What would you like to discuss? (optional)<textarea rows="3" name="notes" maxlength="1000"></textarea></label>
      <div class="challenge"></div>
      <button type="submit" class="btn">${config?.live ? 'Request a call' : 'Preview request'} →</button>
      <output aria-live="polite"></output>
    </form>
    <button type="button" class="call-sample" hidden>Try sample dates</button>
    <a href="#/contact" class="call-contact" hidden>Send a message instead →</a>
  </div>`;
}
export function setupBooking(root, signal, config) {
  const $ = (s) => root.querySelector(s);
  const form = $('#book'),
    submit = form.querySelector('.btn'),
    refresh = $('[data-refresh]'),
    back = $('.call-back');
  const calendar = $('[data-calendar]'),
    times = $('[data-times]'),
    title = $('.call-header h2'),
    status = $('.call-status');
  const contact = $('.call-contact'),
    demo = $('.call-sample'),
    out = $('output'),
    steps = [...root.querySelectorAll('ol li')];
  let model,
    day,
    slot,
    step = 1,
    busy = false;

  function stage(value, focus = true) {
    step = value;
    steps.forEach((node, i) => {
      if (i + 1 === step) node.setAttribute('aria-current', 'step');
      else node.removeAttribute('aria-current');
    });
    calendar.hidden = step !== 1;
    times.hidden = step !== 2;
    form.hidden = step !== 3;
    back.hidden = step === 1;
    refresh.hidden = step === 4;
    contact.hidden = demo.hidden = true;
    title.textContent = ['Choose a date', 'Pick a time', 'Your details', ''][step - 1];
    back.textContent =
      step === 4 ? '← Start again' : step === 3 ? '← Change time' : '← Change date';
    status.textContent = '';
    out.value = '';
    if (focus) title.focus({ preventScroll: false });
  }

  function renderDays(sample = false) {
    const { days, slots } = model;
    if (!slots.size) {
      status.textContent = [status.textContent, 'No open times in the next three weeks.']
        .filter(Boolean)
        .join(' ');
      contact.hidden = false;
      demo.hidden = !!config.live;
      return;
    }
    const range = element('div', null, 'call-range');
    range.append(
      element('strong', shortDate(days[0]) + ' – ' + shortDate(days.at(-1))),
      element('span', sample ? 'Sample times' : 'Highlighted dates are open')
    );
    const grid = element('div', null, 'call-dates');
    for (const label of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
      const week = element('span', label, 'call-week');
      week.setAttribute('aria-hidden', 'true');
      grid.append(week);
    }
    for (let i = 0; i < weekOffset(days[0]); i++) grid.append(element('i'));
    for (const key of days) {
      const available = slots.get(key);
      const cell = element('button');
      cell.type = 'button';
      cell.disabled = !available;
      cell.dataset.day = key;
      cell.setAttribute(
        'aria-description',
        dateLabel(key) + (available ? ', ' + available.length + ' available' : ', unavailable')
      );
      if (key === day) cell.setAttribute('aria-pressed', 'true');
      cell.append(
        element('span', weekday(key)),
        element('strong', String(Number(key.slice(-2)))),
        element('small', shortDate(key).split(' ')[1])
      );
      if (available) cell.onclick = () => chooseDay(key);
      grid.append(cell);
    }
    calendar.replaceChildren(range, grid);
  }

  function chooseDay(key, focus = true) {
    if (busy || signal.aborted || !model.slots.has(key)) return;
    day = key;
    stage(2, focus);
    status.textContent = dateLabel(day);
    times.replaceChildren();
    for (const option of model.slots.get(day)) {
      const b = element('button');
      b.type = 'button';
      b.dataset.slot = option.id;
      b.append(element('strong', timeRange(option)), element('span', option.duration + ' min'));
      b.onclick = () => {
        if (busy || signal.aborted) return;
        slot = option;
        stage(3);
        status.textContent = [
          dateLabel(day),
          timeRange(slot) + ' WIB',
          slot.duration + ' min',
        ].join(' · ');
        if (config.live && !config.siteKey) {
          out.value = 'Verification is unavailable. Please send a message instead.';
          submit.disabled = true;
          contact.hidden = false;
        }
      };
      times.append(b);
    }
  }
  let sample = false;
  async function load(notice = '', focus = false, useSample = false) {
    if (busy || signal.aborted) return;
    day = slot = null;
    stage(1, focus);
    busy = refresh.disabled = true;
    calendar.replaceChildren();
    calendar.setAttribute('aria-busy', 'true');
    status.textContent = 'Checking available dates…';
    try {
      sample = !config.live && (useSample || !config.reads);
      model = sample ? samples() : availability(await read(availabilityPath, signal));
      if (signal.aborted) return;
      status.textContent = notice;
      renderDays(sample);
    } catch {
      if (signal.aborted) return;
      status.textContent = [notice, 'Couldn’t load the calendar. Refresh to try again.']
        .filter(Boolean)
        .join(' ');
      contact.hidden = false;
      demo.hidden = !!config.live;
    } finally {
      busy = refresh.disabled = false;
      calendar.removeAttribute('aria-busy');
    }
  }
  refresh.onclick = () => load('', true);
  demo.onclick = () => load('', true, true);
  back.onclick = () => {
    if (busy || signal.aborted) return;
    if (step === 4) return load('', true, sample);
    if (step === 3) return chooseDay(day);
    stage(1);
    renderDays(sample);
  };
  form.onsubmit = async (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (busy || signal.aborted || step !== 3 || !slot || submit.disabled) return;
    const result = bookingDetails(slot, Object.fromEntries(new FormData(form)));
    if (result.error) {
      out.value = result.error;
      form.elements.namedItem(result.field).focus();
      return;
    }
    const fields = [...form.elements].filter((item) => item.name);
    fields.forEach((item) => (item.readOnly = true));
    busy = submit.disabled = back.disabled = refresh.disabled = true;
    out.value = config.live ? 'Checking verification…' : '';
    let stale = false;
    try {
      const receipt = config.live
        ? await requestBooking(slot, result.fields, config, $('.challenge'), signal, {
            challenge,
            send(...args) {
              out.value = 'Sending your request…';
              return send(...args);
            },
          })
        : { demo: true };
      if (signal.aborted) return;
      form.reset();
      stage(4, false);
      title.textContent = receipt.demo
        ? 'Preview complete'
        : receipt.pending
          ? 'Request received'
          : 'Call confirmed';
      const resultText = receipt.demo
        ? 'No reservation made.'
        : receipt.pending
          ? 'Pending approval. Check your email for updates.'
          : 'Check your email for details.';
      status.textContent = [dateLabel(day), timeRange(slot) + ' WIB', resultText].join(' · ');
      out.value = resultText;
      title.focus();
    } catch (err) {
      if (signal.aborted) return;
      stale = [404, 409].includes(err.status);
      out.value =
        err.code?.startsWith('VERIFICATION') || err.code?.includes('TURNSTILE')
          ? 'Verification failed. Please try again.'
          : err.status === 429
            ? 'Too many requests. Please wait five minutes.'
            : err.status === 400
              ? 'Check your details and refresh the available times.'
              : 'We couldn’t verify this request. Check your email before trying again.';
    } finally {
      busy = submit.disabled = back.disabled = refresh.disabled = false;
      fields.forEach((item) => (item.readOnly = false));
    }
    if (stale) load('That time is taken. Choose another date. Your details have been kept.', true);
  };
  // Reconcile a projected time with a fresh response. Let the visitor confirm
  // it in the picker, including when the old slot was withdrawn.
  function focusTime(label) {
    if (step !== 1 || busy || signal.aborted || !model) return;
    for (const [key, slots] of model.slots) {
      const index = slots.findIndex((item) => slotLabel(item) === label);
      if (index < 0) continue;
      chooseDay(key, false);
      times.children[index]?.focus();
      return;
    }
  }
  return load().then(() => focusTime);
}
