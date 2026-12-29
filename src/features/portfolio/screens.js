import { availability, availabilityPath, slotLabel } from '../booking/calendar.js';
import { linkGroups, snapshot as savedLinks } from '../social/links.js';
import { mailbox } from '../social/contract.js';
import { owner } from '../../shared/catalog.js';
import { publications, publicationLabel } from './editorial.js';
import { snapshot } from './portfolio-snapshot.js';
import { career, skillGroups, portrait } from './profile.js';
import { string } from './reader-elements.js';

// These rows are presentation data only. Every interaction stays inside the
// portfolio and opens a reader where the live record is checked again.
function profileRows(about, cv) {
  const name = string(about.fullName) || owner;
  const role = Array.isArray(about.roles) && string(about.roles[0]);
  const rows = [
    {
      title: name,
      sub: role || string(about.tagline) || 'Product engineer',
      image: portrait(about),
    },
  ];
  for (const type of cv ? ['Work', 'Education'] : ['Work']) {
    for (const item of career(about, type).slice(0, cv ? 1 : 2)) {
      rows.push({
        title: item.title,
        sub: [item.organization, item.period].filter(Boolean).join(' · '),
        image: item.logo,
      });
    }
  }
  if (!cv)
    rows.push({
      title: 'Curriculum vitae',
      sub: 'Read my résumé here.',
      path: '/cv',
      action: 'View CV',
    });
  return rows;
}

const services = [
  ['Software engineering', 'Frontend', 'Web'],
  ['Hardware & IoT', 'IoT & Hardware', 'Hardware'],
  ['AI & automation', 'Agentic AI', 'AI'],
];

// A selection lives only for this navigation. Match against the refreshed
// reader before focusing, without adding visitor text to history or analytics.
export function focusSelection(main, path, selected) {
  const selector = {
    '/about': '[data-history="Work"] .profile-role',
    '/achievements': '.award-caption strong',
    '/guestbook': '.wall-entry p',
    '/publications': '.blog-line strong',
    '/links': '.social-lists a span:nth-child(2)',
  }[path];
  if (!selector) return;
  const label = [...main.querySelectorAll(selector)].find((node) => {
    if (path === '/links') {
      // A platform badge can have a custom CMS label in its accessible name.
      const name = node.closest('a').getAttribute('aria-label');
      if (name?.startsWith(selected.title + ' · ')) return true;
      return node.textContent.trim().toLowerCase() === selected.title.toLowerCase();
    }
    if (node.textContent.trim() !== selected.title) return false;
    if (path !== '/guestbook') return true;
    const item = node.closest('.wall-entry');
    return (
      item.querySelector('small').textContent === selected.author &&
      item.querySelector('time')?.dateTime === selected.date
    );
  });
  const target = label?.closest('summary, a, .wall-entry, .profile-role');
  if (!target) return;
  const details = target.closest('details');
  if (details) details.open = true;
  if (target.tabIndex < 0) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'center' });
}

export async function screenRows(area, get) {
  if (area === 7) {
    const data = (await get('/blogs')) || snapshot.blogs;
    const rows = publications(data.blogs).map((blog) => ({
      title: blog.title,
      sub: publicationLabel(blog),
    }));
    return rows.length
      ? rows
      : [{ title: 'No publications yet', sub: 'Check back for new articles.' }];
  }
  if (area === 10) {
    const raw = await get(availabilityPath);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
    const rows = [];
    for (const slots of availability(raw).slots.values())
      for (const slot of slots) {
        rows.push({
          title: slotLabel(slot),
          sub: 'Jakarta time · ' + slot.duration + ' min · Check availability',
        });
      }
    return rows.length
      ? rows
      : [
          {
            title: 'No open times',
            sub: 'Send a message to arrange a call.',
            action: 'Contact',
            path: '/contact',
          },
        ];
  }
  const [profile, links] = await Promise.all([get('/about'), area === 11 ? get('/links') : null]);
  const about = profile || snapshot.about;
  if (area === 1 || area === 9) return profileRows(about, area === 9);
  if (area === 6) {
    const tools = new Map(skillGroups(about));
    return services.map(([title, category, focus]) => ({
      title,
      sub: tools.get(category)?.split(', ').slice(0, 5).join(' · ') || 'Explore selected projects',
      path: '/projects?focus=' + focus,
    }));
  }
  const { profiles, destinations } = linkGroups(links || savedLinks, about);
  if (area === 4)
    return [
      { title: 'Get in touch', sub: mailbox.slice(7) },
      ...(profiles.length
        ? [
            {
              title: 'Find me online',
              sub: profiles
                .slice(0, 4)
                .map((row) => row.label)
                .join(' · '),
              action: 'My links',
              path: '/links',
            },
          ]
        : []),
      {
        title: 'Book a meeting',
        sub: 'See my availability in Jakarta time.',
        path: '/contact/meeting',
        action: 'Check dates',
      },
    ];
  return [...profiles, ...destinations].map(({ label, platform, path }) => ({
    title: label,
    sub: platform ? 'Social profile' : 'Open my link directory',
    ...(path && path !== '/' && { path, action: 'Open here', sub: 'In this portfolio' }),
  }));
}
