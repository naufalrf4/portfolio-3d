// A server session ID is useful for continuity. Approval instructions only
// come from a fresh response, never from restored browser storage.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId = (value) => typeof value === 'string' && uuid.test(value);
const tools = new Set(['create_booking', 'send_message', 'submit_guestbook']);
const localPages =
  /^\/(?:about|contact(?:\/meeting)?|services|projects(?:\/[a-z0-9_-]+)?|playground(?:\/[a-z0-9_-]+)?|publications(?:\/ink-knot)?|guestbook|cv|ngl|links|overview)?$/;
const safeText = (value, max = 16000) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';
const array = (value) => (Array.isArray(value) ? value : []);
export const messageLimit = 2000;
const stageTTL = 10 * 60 * 1000;

export function safeRoute(path) {
  if (typeof path !== 'string') return;
  if (path === '/contact#booking') return '/contact/meeting';
  if (path === '/#guestbook') return '/guestbook';
  if (localPages.test(path)) return path;
}

function suggestions(reply) {
  const links = [];
  for (const action of array(reply?.suggestedActions)) {
    const path = action?.type === 'open_page' ? safeRoute(action.target) : null;
    const label = safeText(action?.label, 90);
    if (path && label) links.push({ path, label });
  }
  for (const item of array(reply?.citations)) {
    const path = safeRoute(item?.route),
      label = safeText(item?.title || item?.routeLabel, 90);
    if (path && label && !links.some((link) => link.path === path)) links.push({ path, label });
  }
  return links.slice(0, 5);
}
export function staged(action, now = Date.now()) {
  if (!validId(action?.actionId) || !tools.has(action.tool) || !Array.isArray(action.missingFields))
    return;
  const missing = action.missingFields;
  if (missing.some((item) => !safeText(item, 90))) return;
  const description = safeText(action.description, 1200);
  if (!description) return;
  const options = [];
  if (action.tool === 'create_booking' && missing.includes('slotId')) {
    for (const option of array(action.slotOptions).slice(0, 20)) {
      const id = safeText(option?.slotId, 128),
        label = safeText(option?.label, 150);
      if (id && label) options.push({ id, label });
    }
  }
  return {
    tool: action.tool,
    actionId: action.actionId,
    description,
    missing,
    options,
    expires: now + stageTTL,
  };
}

function demo(message) {
  if (/\b(meet\w*|book\w*|call)\b/i.test(message) && !/guestbook/i.test(message)) {
    return {
      message: 'Would you like to preview a meeting request?',
      pendingAction: {
        tool: 'create_booking',
        actionId: '00000000-0000-0000-0000-000000000001',
        description: 'The demo will not reserve a time or send email.',
        missingFields: [],
      },
    };
  }
  const [content, target, label] = /guest|note|wall/i.test(message)
    ? [
        'Use the **guestbook** to leave a public note. You can try signing in locally.',
        '/guestbook',
        'Open guestbook',
      ]
    : /hardware|device|sensor/i.test(message)
      ? [
          '**ELSA IoT** connects an ESP32-S3 to a water monitoring dashboard using Firebase.',
          '/projects/elsa-iot-hardware-sensors',
          'Explore the sensor setup',
        ]
      : /stack|skill|tools|experience/i.test(message)
        ? [
            'Naufal builds web interfaces with **React** and **TypeScript**, and connects sensors using **ESP32** and **MQTT**.',
            '/about',
            'About Naufal',
          ]
        : [
            '**MonevHub** helps interns turn notes into reports they can review before submission.',
            '/projects/monevhub',
            'Read the case study',
          ];
  return { message: content, suggestedActions: [{ type: 'open_page', target, label }] };
}

export function conversation({ live = false, storage } = {}) {
  const key = 'nauatdev.3d.chat.' + (live ? 'live' : 'demo') + '.v1';
  let id, pending, lastSlot;
  const messages = [];
  try {
    const stored = JSON.parse(storage?.getItem(key) || 'null');
    if (validId(stored?.sessionId)) id = stored.sessionId;
    const history = array(stored?.messages).slice(-36);
    for (const item of history) {
      const text = safeText(item?.text);
      if (!text || !['assistant', 'user'].includes(item.role)) continue;
      const links = [];
      if (item === history.at(-1) && item.role === 'assistant') {
        for (const entry of array(item.links).slice(0, 5)) {
          const path = safeRoute(entry?.path),
            label = safeText(entry?.label, 90);
          if (path && label) links.push({ path, label });
        }
      }
      messages.push({ role: item.role, text, links });
    }
  } catch {}
  function append(role, text, links = []) {
    messages.push({ role, text, links });
    if (messages.length > 36) messages.shift();
    try {
      storage?.setItem(
        key,
        JSON.stringify({
          sessionId: id,
          messages: messages.map((entry) => ({
            role: entry.role,
            text: entry.text,
            ...(entry === messages.at(-1) && entry.links.length ? { links: entry.links } : {}),
          })),
        })
      );
    } catch {}
  }
  function showLabel(text) {
    return lastSlot ? text.replaceAll(lastSlot.id, () => lastSlot.label) : text;
  }
  function handleReply(raw) {
    if (!safeText(raw?.message) || (live && !validId(raw?.sessionId)))
      throw new Error('Invalid reply');
    if (live) id = raw.sessionId;
    const guestToken = /guestbook token|guestbookToken/i.test(raw.message);
    pending = guestToken ? undefined : staged(raw.pendingAction);
    if (pending) pending.description = showLabel(pending.description);
    const entry = guestToken
      ? 'Open the guestbook to sign in and post a note. Keep sign-in codes private.'
      : showLabel(safeText(raw.message));
    append(
      'assistant',
      entry,
      guestToken ? [{ path: '/guestbook', label: 'Open guestbook' }] : suggestions(raw)
    );
    if (!pending) lastSlot = undefined;
  }
  return {
    messages,
    get pending() {
      return pending;
    },
    get sessionId() {
      return id;
    },
    ask(value, request, signal, slot) {
      const message = value.trim();
      if (!message || message.length > messageLimit || signal.aborted) return;
      if (slot) {
        lastSlot = pending?.options.find((item) => item.id === message);
        if (!lastSlot) return;
      }
      if (!live) {
        append('user', message);
        handleReply(demo(message));
        return;
      }
      return request('/rag/chat', { ...(id ? { sessionId: id } : {}), message }, signal).then(
        (reply) => {
          if (signal.aborted) return;
          if (!safeText(reply?.message) || !validId(reply?.sessionId))
            throw new Error('Invalid reply');
          append('user', slot ? lastSlot.label : message);
          handleReply(reply);
        }
      );
    },
    decide(action, confirm, request, signal) {
      if (
        !action ||
        action !== pending ||
        signal.aborted ||
        typeof confirm !== 'boolean' ||
        (confirm && action.missing.length)
      )
        return;
      pending = undefined;
      if (action.expires <= Date.now()) {
        append('assistant', 'This action expired. Ask again to review a fresh one.');
        return;
      }
      if (!live) {
        append(
          'assistant',
          confirm ? 'Confirmed locally. No meeting was booked.' : 'Action cancelled.'
        );
        return;
      }
      // The service consumes the action before executing it. Do not replay
      // ambiguous failures or infer success from a 200 response.
      return request(
        '/rag/chat/confirm',
        { actionId: action.actionId, sessionId: id, confirm },
        signal
      ).then(
        (reply) => {
          if (signal.aborted) return;
          const text =
            reply?.success === true
              ? confirm
                ? showLabel(safeText(reply.message) || 'Action completed.')
                : 'Action cancelled.'
              : 'This action could not be completed. Please start a new request.';
          append('assistant', text);
          lastSlot = undefined;
        },
        (error) => {
          if (signal.aborted) return;
          if (error.status === 429) pending = action;
          else
            append(
              'assistant',
              error.status === 409
                ? 'This action is no longer available. Ask again.'
                : 'I couldn’t verify the result. Check before making another request.'
            );
          throw error;
        }
      );
    },
    clear() {
      messages.length = 0;
      id = pending = lastSlot = undefined;
      try {
        storage?.removeItem(key);
      } catch {}
    },
  };
}
