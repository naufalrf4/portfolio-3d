import { messageText, profileRows } from './contract.js';
export { publicSocialLinks } from './contract.js';

// The Worker owns origin, write gate, JSON shape, timezone, trusted IP and
// per-minute rate limiting. Admin still verifies the ngl-message challenge.
export const messageForm = {
  source: '/ngl',
  required: ['content', 'turnstileToken'],
  limit: 5,
};

export function prepareMessage(body) {
  const text = messageText(body?.content);
  const token = body?.turnstileToken;
  if (!text || typeof token !== 'string' || !token.trim() || token.length > 2048) return false;
  body.content = text;
  return true;
}

// Narrow both envelopes. Never reflect upstream diagnostics, submitted content
// or arbitrary metadata from an Admin row back to the browser.
export function messageResult(payload, status, json, error) {
  if (status === 200 && payload?.success === true && payload.data?.success === true)
    return json({ success: true, data: { success: true } });
  if (status === 429) return error(429, 'Please try again in a minute.');
  if (status === 400 || status === 422) return error(400, 'Check your message and verify again.');
  if (status === 503 || status === 504) return error(status, 'Message service unavailable.');
  return error(502, 'Could not confirm delivery.');
}

export function publicLinks(payload, status, json, error) {
  if (status === 200 && payload?.success === true && Array.isArray(payload.data))
    return json({ success: true, data: profileRows(payload.data) });
  return error(status === 503 || status === 504 ? status : 502, 'Links are unavailable.');
}
