export function avatarURL(value) {
  try {
    const url = new URL(value);
    if (
      url.origin === 'https://lh3.googleusercontent.com' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      /^\/a(?:-)?\/[a-zA-Z0-9_=-]{1,512}$/.test(url.pathname)
    )
      return url.href;
  } catch {}
}

const field = (value) => (typeof value === 'string' ? value : null);

// Admin owns moderation. Only copy its public display fields to the 3D client.
export function publicGuestbook(payload, status, json, error) {
  if (status !== 200 || payload?.success !== true || !Array.isArray(payload.data?.entries))
    return error(status === 503 || status === 504 ? status : 502, 'Guestbook unavailable.');
  const entries = payload.data.entries
    .filter((row) => typeof row?.message === 'string')
    .map(({ id, message, createdAt, user }) => ({
      id: field(id),
      message,
      createdAt: field(createdAt),
      user: { name: field(user?.name), image: avatarURL(user?.image) ?? null },
    }));
  return json({ success: true, data: { entries } });
}
