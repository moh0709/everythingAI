#!/usr/bin/env node
// Scaffold a new OMNIWARE site from the template.
//
//   node sites/_omniware/tools/new-site.mjs my-brand "My Brand"
//   -> sites/my-brand/ (template + omniware runtime), ready to open.
import { cp, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const slug = process.argv[2];
const name = process.argv[3] || slug;
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error('usage: new-site.mjs <slug a-z0-9-> ["Display Name"]');
  process.exit(1);
}
const dest = resolve(here, '../..', slug);
if (existsSync(dest)) { console.error(`${dest} already exists`); process.exit(1); }
await cp(resolve(here, '../template'), dest, { recursive: true });
await cp(resolve(here, '../omniware'), join(dest, 'omniware'), { recursive: true });
for (const f of ['index.html', 'js/main.js', 'README.md']) {
  const p = join(dest, f);
  if (!existsSync(p)) continue;
  await writeFile(p, (await readFile(p, 'utf8')).replaceAll('__NAME__', name).replaceAll('__SLUG__', slug));
}
console.log(`Created ${dest}
Next:
  1. Write the storyboard (skills/omniware/references/storyboard-template.md)
  2. python3 -m http.server -d ${dest} 8080   ->  http://localhost:8080
  3. node sites/_omniware/tools/shoot.mjs ${dest} --t all --sheet`);
