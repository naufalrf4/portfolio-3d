import { guestMessages, renderWall } from '../guestbook/entries.js';
import { read, session } from '../../services/api.js';
import { element } from './reader-elements.js';
import { showAbout, showAwards, showPublications, publications } from './editorial.js';
import {
  projectEntry,
  projectPath,
  projectRows,
  populateArchive,
  showProject,
  projectUnavailable,
} from './project-reader.js';
import { snapshot } from './portfolio-snapshot.js';
import { work } from './projects.js';

export { safeUrl, element, externalLink, markdown } from './reader-elements.js';
export { projectEntry } from './project-reader.js';

// Directions from the fictional pilots make the wall playable offline.
const demoNotes = [
  {
    author: 'Byte · Demo',
    pilot: 1,
    title: 'The studio computer is a door. Inspect the desk and step inside.',
  },
  {
    author: 'Echo · Demo',
    pilot: 4,
    title:
      'I can float over the gap from About to Publications. Run, then jump when the cue lights up.',
  },
  {
    author: 'Fuse · Demo',
    pilot: 2,
    title: 'The photo booth at Work has two parts. Look for the kiosk app and the hardware build.',
  },
];

const savedWork = work.map(([slug, title, type, description, tech], i) => ({
  slug,
  title,
  type,
  description,
  sub: tech || type,
  path: '/projects/' + slug,
  image: 'work/' + slug + '.webp',
  featured: i < 3,
}));

export function portfolio(updateFeed, localNotes = [], onProject) {
  const memo = new Map();
  const unpublished = new Set();
  let published = [];
  let projects = savedWork;
  function notes() {
    return [...localNotes.map((title) => ({ title, author: 'You · Local preview' })), ...published];
  }
  function syncNotes() {
    updateFeed(5, notes());
  }

  // Only shared room feeds are cached. Project detail must check publication
  // on every visit; a 404 or 410 always wins over the bundled snapshot.
  async function get(route) {
    const config = await session();
    if (!config.reads) return null;
    const recent = memo.get(route);
    if (recent && Date.now() - recent.at < 45000) return recent.value;
    const value = read(route).catch(() => {
      if (memo.get(route)?.value === value) memo.delete(route);
      return null;
    });
    memo.set(route, { value, at: Date.now() });
    return value;
  }
  function currentProjects(data) {
    if (Array.isArray(data?.projects)) {
      const rows = projectRows(data.projects);
      if (rows.length || !data.projects.length) projects = rows;
    }
    const rows = projects.filter((item) => !unpublished.has(item.path));
    // An empty list resets the 3D screen to its default deck. Use a neutral
    // archive link when the CMS has deliberately unpublished every project.
    updateFeed(1, rows.length ? rows : [{ title: 'No published projects', path: '/projects' }]);
    return rows;
  }
  async function feed(area) {
    if (area === 5) {
      const config = await session();
      if (!config.reads && !config.live) {
        published = demoNotes;
        syncNotes();
        return true;
      }
      const data = await get('/guestbook');
      if (Array.isArray(data?.entries)) {
        published = guestMessages(data);
        syncNotes();
        return true;
      }
      return false;
    }
    if (area === 1) currentProjects(await get('/projects'));
    if (area === 7) {
      const data = (await get('/blogs')) || snapshot.blogs;
      const rows = publications(data.blogs).map((blog) => ({
        title: blog.title,
        sub: blog.source,
        path: '/publications',
      }));
      updateFeed(7, [
        {
          title: 'Drawing a knot with triangles',
          sub: 'Creative coding · Field notes',
          path: '/publications/ink-knot',
        },
        ...rows,
      ]);
    }
  }

  async function loadProject(main, path, signal) {
    if (signal.aborted) return;
    if (unpublished.has(path)) projectUnavailable(main, { missing: true });
    const config = await session();
    if (signal.aborted || !config.reads) return;
    const retry = () => loadProject(main, path, signal);
    let data;
    try {
      data = await read(path, signal);
    } catch (error) {
      if (signal.aborted) return;
      if (error.status === 404 || error.status === 410) {
        unpublished.add(path);
        memo.delete('/projects');
        currentProjects();
        projectUnavailable(main, { missing: true });
        onProject?.('/404');
      } else if (!unpublished.has(path) && !savedWork.some((entry) => entry.path === path)) {
        projectUnavailable(main, { retry });
      }
      return;
    }
    if (signal.aborted) return;
    const entry = projectEntry(data);
    if (entry?.path !== path) {
      projectUnavailable(main, { retry });
      return;
    }
    if (unpublished.delete(path)) memo.delete('/projects');
    onProject?.(path, entry);
    showProject(main, data, entry);
  }
  async function loadWall(main, path, signal) {
    const host = main.querySelector('#notes');
    renderWall(host, notes());
    const success = await feed(5);
    const { reads } = await session();
    if (signal.aborted) return;
    renderWall(host, notes());
    if (reads && !success) {
      const retry = element('button', 'Couldn’t load the wall. Retry', 'plain');
      retry.type = 'button';
      retry.onclick = () => load(main, path, signal);
      host.prepend(retry);
    }
  }
  async function load(main, path, signal) {
    if (signal.aborted) return;
    if (path === '/guestbook') return loadWall(main, path, signal);
    if (projectPath.test(path)) return loadProject(main, path, signal);
    const tasks = [];
    function use(route, apply) {
      tasks.push(
        get(route).then((data) => {
          if (!signal.aborted && data) apply(data);
        })
      );
    }
    if (path === '/projects') {
      if (unpublished.size) populateArchive(main, currentProjects());
      use('/projects', (data) => populateArchive(main, currentProjects(data)));
    }
    if (path === '/projects' || path === '/about')
      use('/achievements', (data) => showAwards(main, data.achievements));
    if (path === '/publications') use('/blogs', (data) => showPublications(main, data.blogs));
    if (['/about', '/contact', '/cv'].includes(path))
      use('/about', (data) => showAbout(main, path, data));
    await Promise.all(tasks);
  }
  return {
    load,
    feed,
    syncNotes,
    refreshNotes() {
      memo.delete('/guestbook');
    },
  };
}
