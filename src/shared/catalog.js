import { work } from '../features/portfolio/projects.js';
import { scenePoster, studio } from './assets.js';

export const site = 'https://3d.naufalrf.net';
export const owner = 'Naufal Rizqullah Firdaus';

const mainPages = [
  [
    '/',
    'Home',
    'Explore my studio, jump across the rooftops and open the screens to see what I build with software, electronics and AI.',
  ],
  [
    '/projects',
    'Projects',
    'Browse my projects, from receipt photo booths and aquarium sensors to web apps and AI tools.',
    'work',
  ],
  [
    '/playground',
    'Playground',
    'Rotate a mesh, tune a sensor signal or try a print effect in the interactive lab.',
    'play',
  ],
  [
    '/about',
    'About',
    'My path from hardware engineering to product work, and what I learned along the way.',
    'about',
  ],
  [
    '/services',
    'Services',
    'See examples of my work with applications, connected devices and automation.',
    'services',
  ],
  [
    '/publications',
    'Publications',
    'Technical notes and published work on water quality monitoring, sensor calibration and software.',
    'writing',
  ],
  [
    '/contact',
    'Contact',
    'Tell me about your project, ask a question or request a meeting.',
    'contact',
  ],
  [
    '/contact/meeting',
    'Book a meeting',
    'Choose an available time in Jakarta and submit a request for a call.',
    'meeting',
  ],
  [
    '/guestbook',
    'Guestbook',
    'Read public notes from visitors to Naufal’s portfolio.',
    'visitor-wall',
  ],
  [
    '/chat',
    'AI assistant',
    'Ask about my projects, tools or experience. Review any proposed action before it happens.',
    'assistant',
  ],
  ['/cv', 'CV', 'Read my engineering background and download my current CV.', 'cv'],
  [
    '/overview',
    'Field notes',
    'An introduction to my projects, experience and experiments, all in one place.',
  ],
  ['/links', 'Links', 'Find my profiles, websites and contact links.', 'links'],
  ['/ngl', 'NGL', 'Send Naufal a private, anonymous message.', 'ngl'],
];

export const directory = Object.fromEntries(mainPages.map(([path, label]) => [path, label]));

const pages = [
  ...mainPages,
  [
    '/playground/knot',
    'Ink knot',
    'Drag a three-dimensional knot to see how triangles describe a curve.',
    'circuit',
  ],
  [
    '/playground/report',
    'From notes to drafts',
    'Try turning a short daily note into a structured draft.',
    'circuit',
  ],
  [
    '/playground/sensor',
    'Signal bench',
    'Explore a simulated hardware signal by changing its strength.',
    'circuit',
  ],
  [
    '/playground/dots',
    'Print screen',
    'Change the distance between halftone dots to see how the texture reads.',
    'circuit',
  ],
  [
    '/publications/ink-knot',
    'Drawing a knot with triangles',
    'How rings and triangles describe a curve in three dimensions.',
    'writing',
  ],
  [
    '/auth/sign-in',
    'Visitor wall',
    'Read public guestbook notes without an account.',
    'visitor-wall',
  ],
  ['/auth/error', 'Return to the guestbook', 'Return to the public guestbook.', 'visitor-wall'],
  [
    '/404',
    'Off the map',
    'This destination could not be found. Return to the studio or browse the portfolio.',
  ],
];

export const catalog = new Map(
  pages.map(([path, label, description, view]) => [
    path,
    {
      path,
      label,
      description,
      poster: view ? scenePoster('views/' + view) : studio,
      indexable: !path.startsWith('/auth/') && !['/404', '/chat', '/ngl'].includes(path),
    },
  ])
);
for (const [slug, label, , description] of work) {
  const path = '/projects/' + slug;
  catalog.set(path, {
    path,
    label,
    description,
    poster: scenePoster('views/work'),
    indexable: true,
  });
}

export function metadata(path, project) {
  const detail = project?.path === path && path.startsWith('/projects/');
  const entry = detail
    ? {
        path,
        label: project.title,
        description: project.description || project.sub,
        poster: scenePoster('views/work'),
        indexable: true,
      }
    : catalog.get(path) || catalog.get('/404');
  if (!entry) throw new Error('Missing 404 metadata');
  const title = path === '/' ? 'nauatdev — ' + owner : entry.label + ' — nauatdev';
  const image =
    path.startsWith('/projects/') && catalog.has(path)
      ? '/assets/work/' + path.split('/')[2] + '.webp'
      : entry.poster;
  return {
    ...entry,
    title,
    image: detail && !catalog.has(path) && project.remote ? project.remote : site + image,
    canonical: site + entry.path,
  };
}

export function structuredData(path, project) {
  const data = metadata(path, project);
  const author = {
    '@type': 'Person',
    name: owner,
    alternateName: 'nauatdev',
    url: 'https://naufalrf.net/',
    jobTitle: 'Product Engineer',
    image: site + '/assets/avatar.webp',
  };
  return {
    '@context': 'https://schema.org',
    '@type': path.startsWith('/publications/')
      ? 'TechArticle'
      : path.startsWith('/projects/')
        ? 'CreativeWork'
        : 'WebPage',
    url: data.canonical,
    name: data.title,
    description: data.description,
    image: data.image,
    author,
    isPartOf: { '@type': 'WebSite', name: 'nauatdev', url: site + '/' },
  };
}
