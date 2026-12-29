// A public note always needs the dedicated composer and a fresh Turnstile check.
export function guestbookReply(sessionId) {
  return {
    sessionId,
    message:
      'You can sign in and post a public note in the guestbook. For a private message, use Contact.',
    suggestedActions: [
      { type: 'open_page', target: '/guestbook', label: 'Open guestbook' },
      { type: 'open_page', target: '/contact', label: 'Contact Naufal' },
    ],
  };
}

export function readerReply(reply) {
  if (
    reply.metadata?.intent === 'submit_guestbook' ||
    reply.pendingAction?.tool === 'submit_guestbook' ||
    /guestbook\s*token/i.test(reply.message)
  )
    return guestbookReply(reply.sessionId);
  return reply;
}
