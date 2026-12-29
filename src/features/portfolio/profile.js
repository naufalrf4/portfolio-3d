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

function toolGroups(about) {
  const groups = new Map();
  for (const skill of list(about?.skills)) {
    const name = string(skill.name);
    const category = string(skill.category);
    if (!name || !category) continue;
    if (!groups.has(category)) groups.set(category, new Set());
    groups.get(category).add(name);
  }
  return Array.from(groups, ([name, skills]) => [name, Array.from(skills)]);
}

export function skillGroups(about) {
  return toolGroups(about).map(([name, skills]) => [name, skills.join(', ')]);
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

const symbols = new Map([
  ['Frontend', 'M2 4H22V20H2ZM2 9H22M9 9V20M5 6.5H6M13 13H18M13 16H16'],
  ['Backend', 'M2 4H22V10H2ZM2 14H22V20H2ZM6 7H7M6 17H7M14 7H18M14 17H18'],
  ['Database', 'M4 6C4 1 20 1 20 6S4 11 4 6V18C4 23 20 23 20 18V6M4 12C4 17 20 17 20 12'],
  [
    'DevOps & Cloud',
    'M8 18H6A5 5 0 0 1 6 8A7 7 0 0 1 19 10A4 4 0 0 1 18 18H16M12 21V10L8 14M12 10L16 14',
  ],
  ['Agentic AI', 'M2 9H8V15H2ZM16 2H22V8H16ZM16 16H22V22H16ZM8 12H12V5H16M12 12V19H16'],
  [
    'IoT & Hardware',
    'M5 5H19V19H5ZM9 9H15V15H9ZM9 2V5M15 2V5M9 19V22M15 19V22M2 9H5M2 15H5M19 9H22M19 15H22',
  ],
  ['Testing & Automation', 'M4 4H20V21H4ZM8 12L11 15L16 9M9 2H15'],
  ['Tools & Design', 'M3 17L17 3L21 7L7 21H3ZM14 6L18 10M13 21H22'],
  ['Systems & Languages', 'M7 6L1 12L7 18M17 6L23 12L17 18M15 3L9 21'],
  ['Radio', 'M4 8Q12 1 20 8M7 12Q12 7 17 12M10 16Q12 14 14 16M12 20V19'],
  ['Camera', 'M2 7H7L9 4H15L17 7H22V20H2ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13'],
  ['Controls', 'M4 7H20L22 18H19L16 15H8L5 18H2ZM6 11H10M8 9V13M15 12H15.1M18 10H18.1'],
  ['Calendar', 'M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M8 15L11 18L16 13'],
  ['Mail', 'M2 5H22V19H2ZM2 6L12 13L22 6'],
  ['Services', 'M2 7H22V21H2ZM8 7V3H16V7M2 12H22M12 11V14'],
]);

// Only local drawing paths enter the SVG. New CMS categories use a toolbox.
export function profileIcon(name) {
  const path = symbols.get(name) || symbols.get('Services');
  return `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
}

export function toolkit() {
  return `<dl class="profile-toolkit">${toolGroups(snapshot.about)
    .map(
      ([name, skills]) =>
        `<div><dt>${profileIcon(name)}${escape(name)}</dt><dd><ul>${skills.map((skill) => `<li>${escape(skill)}</li>`).join('')}</ul></dd></div>`
    )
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
  const host = main.querySelector('.profile-toolkit');
  if (host && Array.isArray(about.skills)) {
    const groups = toolGroups(about);
    host.parentElement.hidden = !groups.length;
    host.replaceChildren(
      ...groups.map(([name, skills]) => {
        const row = element('div');
        const term = element('dt');
        term.innerHTML = profileIcon(name);
        term.append(name);
        const definition = element('dd');
        const tools = element('ul');
        tools.append(...skills.map((skill) => element('li', skill)));
        definition.append(tools);
        row.append(term, definition);
        return row;
      })
    );
  }
}
