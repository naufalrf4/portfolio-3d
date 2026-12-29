import { asset } from '../../shared/assets.js';
import { snapshot } from './portfolio-snapshot.js';
import { element, escape, list, picture, publicImage, string } from './reader-elements.js';

const localMarks = new Map(
  snapshot.about.experience
    .filter((item) => item.logoFile)
    .map((item) => [item.logoUrl, asset('profile/' + item.logoFile)])
);
const month = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
});
const isoMonth = /^(\d{4})-(0[1-9]|1[0-2])(?:-\d\d)?$/;
function dateLabel(value) {
  const match = isoMonth.exec(value);
  return match ? month.format(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)) : value;
}

export function career(about, type) {
  return list(about?.experience)
    .filter((entry) => entry.type === type && string(entry.title) && string(entry.organization))
    .sort((a, b) => string(b.startDate).localeCompare(string(a.startDate)))
    .map((entry) => {
      const organization = string(entry.organization);
      const start = string(entry.startDate);
      const end = string(entry.endDate);
      // Older CMS rows may have a complete period in startDate.
      const ongoing = type !== 'Certification' && isoMonth.test(start) && !end;
      const period = [dateLabel(start), ongoing ? 'Present' : dateLabel(end)]
        .filter(Boolean)
        .join(' – ');
      const logo = publicImage(entry.logoUrl, 'about');
      return {
        title: string(entry.title),
        organization,
        period,
        description: string(entry.description),
        location: string(entry.location),
        logo: localMarks.get(logo) || logo,
        initials: organization
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => Array.from(part)[0])
          .join('')
          .toUpperCase(),
      };
    });
}

export function skillGroups(about) {
  const groups = new Map();
  for (const skill of list(about?.skills)) {
    const name = string(skill.name);
    const category = string(skill.category);
    if (!name || !category) continue;
    if (!groups.has(category)) groups.set(category, new Set());
    groups.get(category).add(name);
  }
  return Array.from(groups, ([name, skills]) => [name, Array.from(skills).join(', ')]);
}

const labels = {
  Work: 'Experience',
  Education: 'Education',
  Organizational: 'Community',
  Certification: 'Certifications',
};

function savedRow(row) {
  const mark = row.logo
    ? `<img src="${escape(row.logo)}" alt="" width="48" height="48" loading="lazy" decoding="async">`
    : '';
  const description = `<p class="profile-description">${escape(row.description)}</p>`;
  const details = `<details class="profile-excerpt"${row.description ? '' : ' hidden'}><summary aria-label="Details for ${escape(row.title)}">Details</summary>${description}</details>`;
  return `<li>
    <span class="profile-mark" aria-hidden="true"><b>${escape(row.initials)}</b>${mark}</span>
    <div>
      <p class="profile-date">${escape(row.period)}</p>
      <p class="profile-role">${escape(row.title)}</p>
      <p class="profile-org">${escape(row.organization)}<span>${escape(row.location)}</span></p>
      ${details}
    </div>
  </li>`;
}

export function historySection(type) {
  const entries = career(snapshot.about, type);
  const rows = `<ol class="profile-history" data-history="${type}">${entries.map(savedRow).join('')}</ol>`;
  return `<details class="profile-track"${type === 'Work' ? ' open' : ''}>
    <summary>${labels[type]} <span>${entries.length}</span></summary>${rows}</details>`;
}

export function toolkit() {
  return `<dl class="profile-toolkit">${skillGroups(snapshot.about)
    .map(([name, skills]) => `<div><dt>${escape(name)}</dt><dd>${escape(skills)}</dd></div>`)
    .join('')}</dl>`;
}

function refreshHistory(host, rows) {
  const parent = host.parentElement;
  parent.hidden = rows.length === 0;
  if (!rows.length) return;
  const counter = parent.querySelector('summary span');
  if (counter) counter.textContent = String(rows.length);
  // Update in place. A visitor may already have opened and focused a role
  // while the public profile request was in flight.
  const existing = [...host.children];
  rows.forEach((row, index) => {
    const item = existing[index] || existing[0].cloneNode(true);
    const mark = item.querySelector('.profile-mark');
    if (
      mark.textContent !== row.initials ||
      mark.querySelector('img')?.getAttribute('src') !== row.logo
    ) {
      mark.replaceChildren(element('b', row.initials));
      if (row.logo) mark.append(picture(row.logo));
    }
    item.querySelector('.profile-date').textContent = row.period;
    const title = item.querySelector('.profile-role');
    const org = item.querySelector('.profile-org');
    const description = item.querySelector('.profile-description');
    if (description) description.textContent = row.description;
    const excerpt = item.querySelector('.profile-excerpt');
    if (excerpt) {
      excerpt.hidden = !row.description;
      if (
        !existing[index] ||
        title.textContent !== row.title ||
        org.firstChild.textContent !== row.organization
      )
        excerpt.open = false;
      excerpt.querySelector('summary').setAttribute('aria-label', 'Details for ' + row.title);
    }
    title.textContent = row.title;
    org.replaceChildren(row.organization, element('span', row.location));
    if (!existing[index]) host.append(item);
  });
  for (const item of existing.slice(rows.length)) item.remove();
}

export function portrait(about) {
  const url = publicImage(about?.avatarUrl, 'about');
  return url && url !== snapshot.about.avatarUrl ? url : asset('portrait.webp');
}

export function updateProfile(main, about) {
  const photo = main.querySelector('[data-portrait]');
  const source = portrait(about);
  if (photo && photo.getAttribute('src') !== source) {
    photo.onerror = () => {
      photo.onerror = null;
      photo.src = asset('portrait.webp');
    };
    photo.src = source;
  }
  for (const [key, selector] of [
    ['fullName', '[data-full-name]'],
    ['location', '[data-location]'],
    ['shortBio', '[data-intro]'],
    ['bio', '[data-story]'],
  ]) {
    const field = main.querySelector(selector);
    if (field && string(about[key])) field.textContent = string(about[key]);
  }
  const status = main.querySelector('[data-availability]');
  if (status) status.hidden = about.availabilityStatus !== 'available';
  const roles = main.querySelector('.profile-roles');
  if (roles && Array.isArray(about.roles))
    roles.textContent = about.roles.map(string).filter(Boolean).join(' · ');
  if (Array.isArray(about.experience)) {
    for (const host of main.querySelectorAll('[data-history]')) {
      refreshHistory(host, career(about, host.dataset.history));
    }
    const journey = main.querySelector('#journey');
    if (journey) journey.hidden = !journey.querySelector('.profile-track:not([hidden])');
  }
  if (Array.isArray(about.skills)) {
    const host = main.querySelector('.profile-toolkit');
    const groups = skillGroups(about);
    host.parentElement.hidden = !groups.length;
    host.replaceChildren(
      ...groups.map(([name, skills]) => {
        const row = element('div');
        row.append(element('dt', name), element('dd', skills));
        return row;
      })
    );
  }
}
