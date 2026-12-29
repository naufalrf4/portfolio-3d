import { setupGuestbook } from '../guestbook/composer.js';
import { guestMessages, renderWall } from '../guestbook/entries.js';
import { read, session } from '../../services/api.js';
import { element } from './reader-elements.js';
import { updateAchievements, awardSlides } from './achievements.js';
import { screenRows } from './screens.js';
import { showAbout, showPublications } from './editorial.js';
import { updateOverview } from './overview.js';
import {
  projectEntry,
  projectPath,
  projectRows,
  populateArchive,
  populateFeatured,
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
    title: 'I can float over the gap from Work to Contact. Run, then jump when the cue lights up.',
  },
  {
    author: 'Fuse · Demo',
    pilot: 2,
    title: 'The photo booth at Work has two parts. Look for the kiosk app and the hardware build.',
  },
  {
    author: 'Relay · Demo',
    pilot: 3,
    title: 'Pick a stop on the map. I’ll take the rail if you switch to Ride.',
  },
  {
    author: 'Prism · Demo',
    pilot: 5,
    title: 'Enter the studio computer and try Skyline Sprint. Swipe up to jump and down to slide.',
  },
  {
    author: 'Nau · Demo',
    pilot: 0,
    title: 'Open About for my timeline. Read my CV right here.',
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

export function portfolio(updateFeed, onProject) {
  const memo = new Map();
  const unpublished = new Set();
  let projects = savedWork;
  let wallVersion = 0;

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
    updateFeed(3, rows.length ? rows : [{ title: 'No published projects', path: '/projects' }]);
    return rows;
  }
  async function feed(area) {
    if (area === 5) {
      const version = wallVersion;
      const config = await session();
      const demo = !config.reads && !config.live && !config.unavailable;
      const data = demo ? null : await get('/guestbook');
      const rows = demo ? demoNotes : Array.isArray(data?.entries) ? guestMessages(data) : null;
      // An older read can finish after the composer refreshed the display.
      if (version === wallVersion) updateFeed(5, rows ?? []);
      return rows;
    }
    if (area === 2) {
      const data = (await get('/achievements')) || snapshot.achievements;
      updateFeed(2, awardSlides(data.achievements));
    }
    if (area === 3) currentProjects(await get('/projects'));
    if ([1, 4, 6, 7, 9, 10, 11].includes(area)) updateFeed(area, await screenRows(area, get));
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
  async function loadWall(main, signal) {
    const host = main.querySelector('#notes');
    const status = element('p', 'Loading public notes…');
    status.setAttribute('role', 'status');
    host.replaceChildren(status);
    const rows = await feed(5);
    if (signal.aborted || status.parentNode !== host) return;
    if (rows) return renderWall(host, rows);
    const config = await session();
    if (signal.aborted || status.parentNode !== host) return;
    status.textContent = 'Couldn’t load the guestbook.';
    const retry = element('button', 'Try again', 'plain');
    retry.type = 'button';
    retry.onclick = () => (config.unavailable ? location.reload() : loadWall(main, signal));
    host.append(retry);
  }
  async function load(main, path, signal) {
    if (signal.aborted) return;
    if (path === '/guestbook') {
      setupGuestbook(main, signal, () => {
        wallVersion++;
        memo.delete('/guestbook');
        loadWall(main, signal);
      });
      return loadWall(main, signal);
    }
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
    if (path === '/overview') {
      if (unpublished.size) populateFeatured(main, currentProjects());
      use('/projects', (data) => populateFeatured(main, currentProjects(data)));
      for (const route of ['/about', '/blogs', '/achievements'])
        use(route, (data) => updateOverview(main, route, data));
    }
    if (path === '/about' || path === '/achievements')
      use('/achievements', (data) => updateAchievements(main, data.achievements));
    if (path === '/publications') use('/blogs', (data) => showPublications(main, data.blogs));
    if (['/about', '/contact'].includes(path)) use('/about', (data) => showAbout(main, path, data));
    await Promise.all(tasks);
  }
  return { load, feed, get };
}
