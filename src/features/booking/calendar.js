// Admin groups wall-clock slots by Jakarta date. Noon UTC keeps day-key
// arithmetic independent of the visitor’s date, DST and machine timezone.
export const horizon = 21;
export const availabilityPath = '/bookings/available?days=' + horizon;
const zone = 'Asia/Jakarta';
const format = (options) => new Intl.DateTimeFormat('en-GB', { ...options, timeZone: zone });
const parts = format({ day: '2-digit', month: '2-digit', year: 'numeric' });
const full = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const compact = format({ day: 'numeric', month: 'short' });
const week = format({ weekday: 'short' });
const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const noon = (day) => new Date(day + 'T12:00:00Z');
export function dayKey(now = Date.now()) {
  const fields = Object.fromEntries(
    parts.formatToParts(now).map((part) => [part.type, part.value])
  );
  return [fields.year, fields.month, fields.day].join('-');
}
export function dayRange(now = Date.now()) {
  const date = noon(dayKey(now));
  return Array.from({ length: horizon + 1 }, (_, i) =>
    new Date(date.getTime() + i * 86400000).toISOString().slice(0, 10)
  );
}
export const dateLabel = (key) => full.format(noon(key));
export const shortDate = (key) => compact.format(noon(key));
export const weekday = (key) => week.format(noon(key));
export const weekOffset = (key) => (noon(key).getUTCDay() + 6) % 7;
export const startsAt = (slot) => Date.parse(slot.date + 'T' + slot.startTime + ':00+07:00');
export const timeRange = (slot) =>
  slot.startTime + ' – ' + slot.endTime + (slot.endTime <= slot.startTime ? ' (+1 day)' : '');
export const slotLabel = (slot) => shortDate(slot.date) + ' · ' + timeRange(slot);

export function availability(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new TypeError('Invalid availability');
  const days = dayRange(now),
    ids = new Set(),
    slots = new Map();
  for (const date of days) {
    const entries = raw[date];
    if (!Array.isArray(entries)) continue;
    const valid = [];
    for (const item of entries) {
      if (
        !item ||
        item.date !== date ||
        typeof item.id !== 'string' ||
        !item.id.trim() ||
        ids.has(item.id)
      )
        continue;
      const { id, startTime, endTime, duration } = item;
      if (
        typeof startTime !== 'string' ||
        !clock.test(startTime) ||
        typeof endTime !== 'string' ||
        !clock.test(endTime)
      )
        continue;
      if (!Number.isInteger(duration) || duration <= 0 || startsAt(item) <= now) continue;
      ids.add(id);
      valid.push({ id, date, startTime, endTime, duration });
    }
    if (valid.length)
      slots.set(
        date,
        valid.sort((a, b) => a.startTime.localeCompare(b.startTime))
      );
  }
  return { days, slots };
}
// Deterministic fixtures are available only in the visibly labelled preview.
export function samples(now = Date.now()) {
  const raw = {};
  for (const [i, date] of dayRange(now).entries()) {
    if (!i || weekOffset(date) >= 5 || i % 4 === 0) continue;
    raw[date] = (i % 3 ? ['10', '14'] : ['14']).map((hour) => ({
      id: 'preview-' + date + '-' + hour,
      date,
      startTime: hour + ':00',
      endTime: hour + ':30',
      duration: 30,
    }));
  }
  return availability(raw, now);
}

export function bookingDetails(slot, values) {
  const fields = { slotId: slot.id };
  for (const key of ['name', 'email', 'phone', 'notes']) {
    const value = typeof values[key] === 'string' ? values[key].trim() : '';
    if (value) fields[key] = value;
  }
  if (!fields.name || fields.name.length > 100)
    return { field: 'name', error: 'Enter your name in 100 characters or fewer.' };
  if (
    !fields.email ||
    fields.email.length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)
  )
    return { field: 'email', error: 'Enter a valid email address.' };
  if (fields.phone && (fields.phone.length < 8 || fields.phone.length > 20))
    return {
      field: 'phone',
      error: 'Enter a phone number of 8 to 20 characters or leave it blank.',
    };
  if (fields.notes?.length > 1000)
    return { field: 'notes', error: 'Use 1,000 characters or fewer for notes.' };
  return { fields };
}
// Use a fresh token for this one request. A response can be pending even
// when the API's human-readable envelope says “Booking confirmed”.
export async function requestBooking(slot, fields, { live, siteKey }, widget, signal, services) {
  if (signal.aborted) throw signal.reason;
  if (!live) return { demo: true };
  if (!siteKey || slot.id.startsWith('preview-') || fields.slotId !== slot.id)
    throw Object.assign(new Error('Verification unavailable.'), {
      code: 'VERIFICATION_UNAVAILABLE',
    });
  const turnstileToken = await services.challenge(widget, 'booking', signal);
  if (signal.aborted) throw signal.reason;
  if (typeof turnstileToken !== 'string' || !turnstileToken.trim())
    throw Object.assign(new Error('Verification failed.'), { code: 'VERIFICATION_FAILED' });
  if (startsAt(slot) <= Date.now())
    throw Object.assign(new Error('Slot expired.'), { status: 409 });
  const receipt = await services.send('/bookings', { ...fields, turnstileToken }, signal);
  if (signal.aborted) throw signal.reason;
  if (
    !receipt?.id ||
    !['PENDING', 'CONFIRMED'].includes(receipt.status) ||
    receipt.date !== slot.date ||
    receipt.time !== slot.startTime
  )
    throw Object.assign(new Error('Unexpected booking response.'), { code: 'UNCERTAIN' });
  return { pending: receipt.status === 'PENDING' };
}
