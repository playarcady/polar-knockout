/* Run `npm run stamp` after changing any js or css. It tags every file with a version in index.html, so a browser
   never mixes saved copies of old files with new ones. `npm test` fails if this was forgotten. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const here = f => new URL(f, import.meta.url), js = readdirSync(here('js')).filter(f => f.endsWith('.js')).sort();
const hash = createHash('sha256'); for (const f of ['style.css', ...js.map(f => 'js/' + f)]) hash.update(f).update(readFileSync(here(f)));
const v = hash.digest('hex').slice(0, 8);
export const before = readFileSync(here('index.html'), 'utf8');
export const after = before
  .replace(/style\.css(\?v=\w+)?"/, `style.css?v=${v}"`)
  .replace(/src="js\/game\.js(\?v=\w+)?"/, `src="js/game.js?v=${v}"`)
  .replace(/<script type="importmap">.*?<\/script>/s, `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(js.map(f => [`./js/${f}`, `./js/${f}?v=${v}`])) })}</script>`);
if (process.argv[2] === 'write') writeFileSync(here('index.html'), after);
