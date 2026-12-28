import { conversation, messageLimit } from './conversation.js';
import { send } from '../../services/api.js';
import { element, markdown } from '../portfolio/reader-elements.js';

export function assistantPage(config) {
  return `<div class="ai-flow">
    <div class="ai-bar"><span>${config?.live ? 'History in this tab' : 'Local demo · Scripted replies'}</span>
      <button type="button" data-clear hidden>Clear chat</button>
    </div>
    <div id="thread" role="log" aria-live="polite" aria-label="Conversation" tabindex="0"></div>
    <form method="post" id="ask" autocomplete="off">
      <label for="assistant-message">Your question</label>
      <input id="assistant-message" name="message" required maxlength="2000" placeholder="Ask about my work…" enterkeyhint="send">
      <button class="btn" type="submit">Send →</button>
      <output aria-live="polite"></output>
    </form>
  </div>`;
}
const welcome = [
  'Show me a project',
  'What hardware do you use?',
  'What’s your tech stack?',
  'Book a meeting',
];
const sessions = new Map();
function active(live) {
  let storage;
  try {
    storage = window.sessionStorage;
  } catch {}
  if (!sessions.has(live)) sessions.set(live, conversation({ live, storage }));
  return sessions.get(live);
}
function link(path, label) {
  const a = element('a', label + ' ↗', 'ai-link');
  a.dataset.path = path;
  a.href = (location.protocol === 'file:' ? '#' : '') + path;
  return a;
}
function button(text, handler) {
  const node = element('button', text);
  node.type = 'button';
  node.onclick = (e) => {
    e.stopPropagation();
    handler();
  };
  return node;
}
export function setupAssistant(root, signal, config) {
  const state = active(config.live === true);
  const $ = (s) => root.querySelector(s);
  const log = $('#thread'),
    form = $('#ask'),
    input = form.elements.message,
    output = $('output'),
    clear = $('[data-clear]');
  const rows = new Map();
  let busy = false,
    timer;
  function emit(message, slot = false) {
    if (!message.trim()) {
      output.value = 'Please enter your question.';
      input.focus();
      return;
    }
    if (message.trim().length > messageLimit) {
      output.value = 'Keep your question to 2,000 characters.';
      return;
    }
    const text = slot
      ? state.pending?.options.find((item) => item.id === message)?.label
      : message.trim();
    execute(() => state.ask(message, send, signal, slot), !slot, text);
  }
  async function execute(call, reset, question) {
    if (busy || signal.aborted) return;
    busy = true;
    const prompt = input.value;
    log.setAttribute('aria-busy', 'true');
    for (const node of root.querySelectorAll('button')) node.disabled = true;
    input.readOnly = true;
    output.value = question ? 'Waiting for a reply…' : 'Checking your request…';
    let draft;
    try {
      const result = call();
      if (result) {
        if (question) {
          draft = messageNode({ role: 'user', text: question });
          log.append(draft);
          log.scrollTop = log.scrollHeight;
        }
        await result;
      }
      if (signal.aborted) return;
      if (reset && input.value === prompt) input.value = '';
      output.value = '';
    } catch (error) {
      if (signal.aborted) return;
      if (reset && question && !prompt) input.value = question;
      output.value =
        error.status === 429
          ? 'Too many requests. Try again in a minute.'
          : error.status === 409
            ? 'That action is no longer available.'
            : reset
              ? 'Couldn’t reach the assistant. Your question is still here.'
              : 'Couldn’t complete the request. Review the conversation.';
    } finally {
      if (!signal.aborted) {
        busy = false;
        draft?.remove();
        for (const node of root.querySelectorAll('button')) node.disabled = false;
        input.readOnly = false;
        render();
        log.removeAttribute('aria-busy');
        if (document.activeElement === document.body || root.contains(document.activeElement)) {
          input.focus({ preventScroll: true });
          form.scrollIntoView({ block: 'nearest' });
        }
      }
    }
  }
  function messageNode(message) {
    const mine = message.role === 'user';
    const node = element('div', null, 'ai-message ' + (mine ? 'question' : 'answer'));
    node.append(element('small', mine ? 'You' : '~/nau · Assistant'));
    if (mine) node.append(element('p', message.text));
    else markdown(node, message.text);
    return node;
  }
  function offer(action) {
    const panel = element('div', null, 'pending-action');
    const needTime = action.tool === 'create_booking' && action.missing.includes('slotId');
    panel.append(element('strong', needTime ? 'Choose a time in Jakarta' : action.description));
    if (action.missing.length) {
      const missing = action.missing.map((field) => (field === 'slotId' ? 'a time' : field));
      panel.append(element('p', 'Still needed · ' + missing.join(', ')));
      if (action.tool === 'create_booking' && action.missing.includes('name')) {
        panel.append(element('p', 'Start your reply with “My name is…” and include your email.'));
      }
      if (action.options.length) {
        const options = element('div', null, 'ai-slots');
        const extra = element('div', null, 'ai-slots');
        for (const [index, slot] of action.options.entries()) {
          const choice = button(slot.label, () => emit(slot.id, true));
          choice.dataset.assistantSlot = slot.id;
          (index < 3 ? options : extra).append(choice);
        }
        panel.append(options);
        if (action.options.length > 3) {
          const more = element('details');
          more.append(
            element('summary', 'More times (' + (action.options.length - 3) + ')'),
            extra
          );
          panel.append(more);
        }
      } else if (action.missing.includes('slotId'))
        panel.append(link('/contact/meeting', 'Check availability'));
    } else {
      if (config.live)
        panel.append(
          element(
            'p',
            {
              create_booking: 'Confirming requests a real meeting and may send an email.',
              submit_guestbook: 'Confirming publishes a note to the guestbook.',
              send_message: 'Confirming sends the message to Naufal.',
            }[action.tool]
          )
        );
      const yes = button('Confirm', () => execute(() => state.decide(action, true, send, signal)));
      yes.dataset.decision = 'yes';
      panel.append(yes);
    }
    const no = button('Cancel', () => execute(() => state.decide(action, false, send, signal)));
    no.dataset.decision = 'no';
    panel.append(no);
    log.append(panel);
    timer = setTimeout(
      () => {
        if (signal.aborted || state.pending !== action) return;
        panel.replaceChildren(element('p', 'Action expired. Ask again for a new one.'));
      },
      Math.max(0, action.expires - Date.now())
    );
  }
  function render() {
    clearTimeout(timer);
    log.querySelector('.pending-action')?.remove();
    log.querySelector('.ai-welcome')?.remove();
    clear.hidden = !state.messages.length;
    if (!state.messages.length) {
      rows.clear();
      log.replaceChildren();
      const intro = element('div', null, 'ai-welcome');
      intro.append(
        element('p', 'Ask about Naufal’s projects, engineering experience or availability.')
      );
      const prompts = element('div', null, 'ai-prompts');
      for (const label of welcome)
        prompts.append(
          button(label, () => {
            input.value = label;
            emit(label);
          })
        );
      intro.append(prompts);
      log.append(intro);
      return;
    }
    // Replacing a live log would announce the entire transcript every turn.
    const retained = new Set(state.messages);
    for (const [message, node] of rows) {
      if (!retained.has(message)) {
        node.remove();
        rows.delete(message);
      } else if (message !== state.messages.at(-1)) {
        node.querySelectorAll('.ai-link').forEach((link) => link.remove());
      }
    }
    for (const message of state.messages) {
      if (rows.has(message)) continue;
      const node = messageNode(message);
      rows.set(message, node);
      if (message === state.messages.at(-1))
        for (const { path, label } of message.links || []) node.append(link(path, label));
      log.append(node);
    }
    if (state.pending) offer(state.pending);
    revealLatest();
  }
  function revealLatest() {
    if (!log.clientHeight) return;
    // Start large replies at the first line. For a short reply the browser
    // clamps this to the bottom, keeping the earlier question in view.
    const last = rows.get(state.messages.at(-1));
    if (last)
      log.scrollTop += last.getBoundingClientRect().top - log.getBoundingClientRect().top - 4;
  }
  clear.onclick = () => {
    if (!busy && !signal.aborted) {
      state.clear();
      render();
      output.value = input.value = '';
      input.focus();
    }
  };
  form.onsubmit = (e) => {
    e.stopPropagation();
    e.preventDefault();
    emit(input.value);
  };
  render();
  // The parent reveals the reader only after the camera transition.
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(revealLatest) : null;
  observer?.observe(log);
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timer);
      observer?.disconnect();
    },
    { once: true }
  );
}
