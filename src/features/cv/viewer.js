import { read, session } from '../../services/api.js';

const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const control = (key, label, path) =>
  `<button type="button" data-cv="${key}" aria-label="${label}" title="${label}">${icon(path)}</button>`;

export function cvMarkup() {
  return `<div id="cv-reader">
    <div class="cv-tools">
      <h1>Curriculum vitae</h1>
      <div class="cv-pages" role="group" aria-label="Pages" hidden>
        ${control('prev', 'Previous page', 'M15 5l-7 7 7 7')}
        <span id="cv-count" aria-live="polite" aria-atomic="true"></span>
        ${control('next', 'Next page', 'M9 5l7 7-7 7')}
      </div>
      <div class="cv-size" role="group" aria-label="Zoom" hidden>
        ${control('minus', 'Zoom out', 'M5 12h14')}
        <button type="button" data-cv="fit" title="Fit to width">Fit</button>
        ${control('plus', 'Zoom in', 'M5 12h14M12 5v14')}
      </div>
      <button type="button" data-cv="text" aria-pressed="false" hidden>
        ${icon('M4 6h16M4 12h11M4 18h14')}Text view
      </button>
    </div>
    <div id="cv-view" role="region" tabindex="0" aria-label="CV page" hidden>
      <canvas id="cv-page" width="1" height="1" role="img"></canvas>
      <div id="cv-text" role="document" hidden></div>
    </div>
    <div class="cv-message">
      <svg viewBox="0 0 104 104" aria-hidden="true" stroke-width="3">
        <path d="M21 8h54l16 20v66H21Z" fill="var(--red)" stroke="var(--red)"/>
        <path d="M13 4h53l19 19v64H13Z" fill="var(--paper)" stroke="var(--ink)"/>
        <path d="M66 4v19h19M25 24h25M25 38h46M25 47h46M25 56h29" stroke="var(--ink)"/>
        <path d="M57 67h34l6 7-6 7H57Z" fill="var(--cyan)" stroke="var(--ink)"/>
      </svg>
      <span id="cv-status" role="status"></span>
      <button type="button" data-cv="retry" hidden>Try again</button>
      <noscript>Enable JavaScript to read my CV here.</noscript>
    </div>
  </div>`;
}

// The page and its decoded pixels belong to this route visit. Changing zoom
// only changes the presentation, never the backing store or the API request.
export async function mountCv(main, signal) {
  const root = main.querySelector('#cv-reader');
  if (!root || signal.aborted) return;
  const find = (selector) => root.querySelector(selector);
  const button = (key) => find('[data-cv="' + key + '"]');
  const tools = find('.cv-tools');
  const view = find('#cv-view');
  const canvas = find('#cv-page');
  const text = find('#cv-text');
  const status = find('#cv-status');
  const message = find('.cv-message');
  const retry = button('retry');
  const toggle = button('text');
  const image = new Image();
  let page = 1,
    total = 0,
    zoom = 100,
    busy = false,
    readingText = false;

  function releasePage() {
    image.removeAttribute('src');
    canvas.width = canvas.height = 0;
    text.textContent = '';
  }
  signal.addEventListener('abort', releasePage, { once: true });

  function resize(level) {
    const top = view.scrollTop / (view.scrollHeight || 1);
    const center = (view.scrollLeft + view.clientWidth / 2) / (view.scrollWidth || 1);
    const max = readingText ? 175 : 300;
    zoom = Math.min(max, Math.max(75, level));
    view.style.setProperty('--cv-zoom', zoom / 100);
    button('plus').disabled = zoom >= max;
    button('minus').disabled = zoom <= 75;
    const fit = button('fit');
    fit.textContent = zoom === 100 ? 'Fit' : zoom + '%';
    fit.setAttribute('aria-label', 'Fit to width. Zoom ' + zoom + '%');
    view.scrollLeft = center * view.scrollWidth - view.clientWidth / 2;
    view.scrollTop = top * view.scrollHeight;
  }

  function showPage(level) {
    canvas.hidden = readingText;
    text.hidden = !readingText;
    toggle.setAttribute('aria-pressed', String(readingText));
    resize(level);
    view.scrollTop = view.scrollLeft = 0;
  }

  async function load(number) {
    if (busy || signal.aborted || number < 1 || (total && number > total)) return;
    busy = true;
    page = number;
    tools.setAttribute('aria-busy', 'true');
    view.hidden = retry.hidden = true;
    releasePage();
    message.hidden = false;
    status.textContent = 'Opening page ' + page + '…';
    try {
      const config = await session();
      if (signal.aborted) return;
      if (!config.reads) {
        status.textContent = config.unavailable
          ? 'Reconnect and reload this page to read my CV.'
          : 'My CV is available on the live site. This preview is offline.';
        return;
      }
      const data = await read('/cv?page=' + page, signal);
      if (signal.aborted) return;
      if (
        data?.page !== page ||
        !Number.isInteger(data.total) ||
        data.total < page ||
        data.total > 12 ||
        typeof data.image !== 'string' ||
        data.image.length < 44 ||
        !data.image.startsWith('iVBORw0KGgo')
      )
        throw new Error();
      image.src = 'data:image/png;base64,' + data.image;
      await image.decode();
      if (signal.aborted) return;
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const paper = canvas.getContext('2d');
      paper?.drawImage(image, 0, 0);
      text.textContent = typeof data.text === 'string' ? data.text.trim() : '';
      if (!paper && !text.textContent) throw new Error();
      total = data.total;
      canvas.setAttribute('aria-label', 'CV page ' + page + ' of ' + total);
      toggle.hidden = !paper || !text.textContent;
      if (toggle.hidden) readingText = !paper;
      message.hidden = true;
      view.hidden = find('.cv-size').hidden = false;
      status.textContent = '';
      showPage(zoom);
    } catch {
      if (signal.aborted) return;
      find('.cv-size').hidden = toggle.hidden = true;
      status.textContent = 'Couldn’t open page ' + page + '. Check your connection and try again.';
      retry.hidden = false;
    } finally {
      image.removeAttribute('src');
      busy = false;
      tools.removeAttribute('aria-busy');
      if (!signal.aborted && total) {
        find('.cv-pages').hidden = false;
        find('#cv-count').textContent = page + ' / ' + total;
        button('prev').disabled = page <= 1;
        button('next').disabled = page >= total;
      }
    }
  }

  root.addEventListener(
    'click',
    async (event) => {
      const key = event.target.closest('[data-cv]')?.dataset.cv;
      if (!key || busy) return;
      if (key === 'text') {
        readingText = !readingText;
        showPage(100);
      } else if (key === 'prev' || key === 'next' || key === 'retry') {
        const focus = document.activeElement;
        await load(page + (key === 'prev' ? -1 : key === 'next' ? 1 : 0));
        if (
          !signal.aborted &&
          (document.activeElement === focus || document.activeElement === document.body)
        )
          (view.hidden ? retry : view).focus({ preventScroll: true });
      } else resize(key === 'fit' ? 100 : zoom + (key === 'plus' ? 25 : -25));
    },
    { signal }
  );

  // The browser handles touch panning, pinch gestures and keyboard scrolling.
  // Pointer capture adds mouse dragging without a global move listener.
  let drag;
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      drag = { x: event.clientX + view.scrollLeft, y: event.clientY + view.scrollTop };
    },
    { signal }
  );
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (!drag) return;
      view.scrollLeft = drag.x - event.clientX;
      view.scrollTop = drag.y - event.clientY;
    },
    { signal }
  );
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      drag = null;
    },
    { signal }
  );
  view.addEventListener('contextmenu', (event) => event.preventDefault(), { signal });
  const reader = root.closest('.reader') || root;
  reader.addEventListener(
    'keydown',
    (event) => {
      if (event.target !== reader && !root.contains(event.target)) return;
      if (event.ctrlKey || event.metaKey) {
        if (['s', 'p'].includes(event.key.toLowerCase())) event.preventDefault();
        return;
      }
      if (event.target !== view || event.altKey) return;
      const key = { '+': 'plus', '=': 'plus', '-': 'minus', 0: 'fit' }[event.key];
      if (key) {
        event.preventDefault();
        button(key).click();
      }
    },
    { signal }
  );

  await load(1);
}
