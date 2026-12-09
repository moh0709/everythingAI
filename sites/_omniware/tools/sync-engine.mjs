#!/usr/bin/env node
// Copy the OMNIWARE runtime (sites/_omniware/omniware) into a site so the site
// is self-contained and can be hosted or published on its own.
//
//   node sites/_omniware/tools/sync-engine.mjs sites/bygsmart
import { cp, rm, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../omniware');
const site = resolve(process.argv[2] || '.');
if (!existsSync(join(site, 'index.html'))) {
  console.error(`No index.html in ${site}: pass the site folder.`);
  process.exit(1);
}
const dest = join(site, 'omniware');
await rm(dest, { recursive: true, force: true });
await cp(src, dest, { recursive: true });
const v = (await readFile(join(src, 'VERSION'), 'utf8')).trim();
console.log(`OMNIWARE ${v} -> ${dest}`);
