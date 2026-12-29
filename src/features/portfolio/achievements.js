import { asset } from '../../shared/assets.js';
import { snapshot } from './portfolio-snapshot.js';
import {
  escape,
  externalLink,
  list,
  picture,
  publicImage,
  safeUrl,
  string,
} from './reader-elements.js';

// Match the published photo as well as the event. A new upload takes priority
// over the compressed poster even when the competition keeps its name.
const covers = new Map([
  ['JIASIC Hackathon Java Business Competition', ['jiasic', '1788553479231-jiasicc.png']],
  ['Dinus Application Competition', ['dinacom', '1788553378031-2.png']],
  ['Festival Teknik Informatika', ['festival-teknik-informatika', '1788553312694-1.png']],
  [
    'Student Innovation Competition in Climate, Energy, and Sustainability',
    ['climate-energy', '1788553509315-6.png'],
  ],
  ['Gelar Pangan Kreatif', ['gelar-pangan', '1788555244862-gpk.png']],
  [
    'Telkomathon, AI Engineering Stream',
    [
      'telkomathon',
      '1788553644142-___Telkom_Athon_Announcement___Telkom_Athon_AI_Engineering_StreamWe_are_proud_to_announce_that_p.jpg',
    ],
  ],
]);

// Year-only results keep the source order within that year.
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function awardDate(value) {
  const text = string(value).toLowerCase();
  const iso = /^(\d{4})(?:[-/](0?[1-9]|1[0-2])(?:-\d{2})?)?$/.exec(text);
  if (iso) return Number(iso[1]) * 100 + Number(iso[2] || 0);
  const named = /^([a-z]+|0?[1-9]|1[0-2])[ /-]+(\d{4})$/.exec(text);
  if (!named) return 0;
  const month = Number(named[1]) || months.indexOf(named[1].slice(0, 3)) + 1;
  return Number(named[2]) * 100 + month;
}

export function orderedAwards(rows) {
  return list(rows)
    .filter((item) => string(item.name) && item.visible !== false)
    .sort((a, b) => awardDate(b.monthYear) - awardDate(a.monthYear));
}

function results(rows) {
  return orderedAwards(rows).map((item) => {
    const name = string(item.name);
    const award = name.match(/^([1-9]\d*(?:st|nd|rd|th) place)\s+(.+)$/i);
    const title = award?.[2] || name;
    const photos = Array.isArray(item.photos)
      ? item.photos.map((src) => publicImage(src, 'achievements')).filter(Boolean)
      : [];
    const cover = covers.get(title);
    const local = cover && (!Object.hasOwn(item, 'photos') || photos[0]?.endsWith('/' + cover[1]));
    return {
      title,
      place: award?.[1] || '',
      date: string(item.monthYear),
      location: string(item.location),
      description: string(item.description),
      url: safeUrl(item.externalUrl)?.href,
      image: local ? 'awards/' + cover[0] + '.webp' : photos[0],
      photos,
    };
  });
}

export function awardSlides(rows) {
  return results(rows).map(({ title, place, date, location, image }) => ({
    title,
    sub: [place, date, place ? '' : location].filter(Boolean).join(' · '),
    path: '/achievements',
    ...(image && { image }),
  }));
}

const saved = results(snapshot.achievements.achievements);
const source = (image) => (image?.startsWith('awards/') ? asset(image) : image);

function caption(row) {
  const photo = row.image
    ? `<img src="${escape(source(row.image))}" alt="" loading="lazy" decoding="async" width="260" height="260">`
    : '';
  return `<span class="award-photo" aria-hidden="true">${photo}</span>
    <span class="award-caption">
      <span class="award-place" data-place="${escape(row.place)}">${escape(row.place)}</span>
      <span class="award-date">${escape(row.date)}</span>
      <strong>${escape(row.title)}</strong>
      <span class="award-org">${escape(row.location)}</span>
    </span>`;
}

function entry(row, index) {
  return `<details class="award-result"${index === 0 ? ' open' : ''}>
    <summary>${caption(row)}</summary>
    <div class="award-report">
      <p>${escape(row.description)}</p>
      <div class="award-links">${row.url ? `<a class="plain" href="${escape(row.url)}" aria-label="View document for ${escape(row.title)}" target="_blank" rel="noopener noreferrer">View document →</a>` : ''}</div>
    </div>
  </details>`;
}

export function achievementsPage() {
  return `<div class="award-book">
    <div class="eyebrow">Competition results</div>
    <h1>Achievements.</h1>
    <div id="award-list">${saved.map(entry).join('')}</div>
    <template>${entry({})}</template>
    <p role="status" hidden>No results are published yet.</p>
  </div>`;
}

export function achievementsPreview() {
  return `<section class="award-preview" id="awards">
    <a href="/achievements" data-path="/achievements">
      <h2>Achievements</h2>
      ${caption(saved[0])}
      <span class="award-all">All results <span aria-hidden="true">→</span></span>
    </a>
  </section>`;
}

function updateCaption(host, row) {
  const frame = host.querySelector('.award-photo');
  const src = source(row.image);
  if (frame.firstElementChild?.getAttribute('src') !== src) {
    frame.replaceChildren();
    if (src) {
      const photo = picture(src);
      photo.addEventListener(
        'error',
        () => {
          for (const link of host.querySelectorAll('.award-links a')) {
            if (link.href === src) link.remove();
          }
        },
        { once: true }
      );
      frame.append(photo);
    }
  }
  const badge = host.querySelector('.award-place');
  badge.dataset.place = row.place;
  badge.textContent = row.place;
  host.querySelector('.award-date').textContent = row.date;
  host.querySelector('.award-caption strong').textContent = row.title;
  host.querySelector('.award-org').textContent = row.location;
}

export function updateAchievements(main, rows) {
  if (!Array.isArray(rows)) return;
  const entries = results(rows);
  if (!entries.length && rows.some((row) => row?.visible !== false)) return;
  const preview = main.querySelector('.award-preview');
  if (preview) {
    preview.hidden = !entries.length;
    if (entries.length) updateCaption(preview, entries[0]);
    return;
  }
  const book = main.querySelector('.award-book');
  if (!book) return;
  const host = book.querySelector('#award-list');
  const existing = [...host.children];
  const template = book.querySelector('template').content.firstElementChild;
  book.querySelector('[role="status"]').hidden = entries.length > 0;
  entries.forEach((row, index) => {
    const result = existing[index] || template.cloneNode(true);
    // Preserve any disclosure a reader opened before the API responded.
    if (
      result.querySelector('.award-caption strong').textContent !== row.title ||
      result.querySelector('.award-date').textContent !== row.date
    )
      result.open = index === 0;
    updateCaption(result, row);
    result.querySelector('p').textContent = row.description;
    const links = result.querySelector('.award-links');
    const focused = links.contains(document.activeElement) && document.activeElement.href;
    function addLink(label, url) {
      const link = externalLink(label, url);
      link.setAttribute('aria-label', label + ' for ' + row.title);
      links.append(link);
    }
    links.replaceChildren();
    if (row.url) addLink('View document', row.url);
    row.photos.forEach((photo, i) => {
      addLink(row.photos.length > 1 ? 'Photo ' + (i + 1) : 'View photo', photo);
    });
    if (focused)
      [...links.children].find((a) => a.href === focused)?.focus({ preventScroll: true });
    if (!existing[index]) host.append(result);
  });
  for (const item of existing.slice(entries.length)) item.remove();
}
