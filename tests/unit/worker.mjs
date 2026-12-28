// Bun loads the source directly. Under Node, compile the same Worker in
// memory so TypeScript dependencies get the Pages bundler's module resolution.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const entry = new URL('../../src/server/worker.js', import.meta.url);
const url = process.versions.bun
  ? entry.href
  : 'data:text/javascript;base64,' +
    execFileSync('bun', [
      'build',
      fileURLToPath(entry),
      '--target=browser',
      '--format=esm',
      '--minify',
    ]).toString('base64');
const { default: worker } = await import(url);
export default worker;
