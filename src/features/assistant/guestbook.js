// Other clients can accept this tool. The 3D site never exposes its action
// ID or a prompt to provide a credential.
export function guestbookReply(sessionId) {
  return {
    sessionId,
    message:
      'The 3D guestbook is read-only. You can browse public notes or send Naufal a private message.',
    suggestedActions: [
      { type: 'open_page', target: '/guestbook', label: 'Read guestbook' },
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
