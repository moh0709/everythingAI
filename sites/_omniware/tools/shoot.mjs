#!/usr/bin/env node
// OMNIWARE shoot: screenshot a scroll film at given timeline units, report JS
// errors, and compose a labelled contact sheet. Serves the site itself.
//
//   node sites/_omniware/tools/shoot.mjs sites/bygsmart --t 0,2.5,5,7.5 --sheet
//   node sites/_omniware/tools/shoot.mjs sites/bygsmart --t all --mobile --out /tmp/shots
//
// Options
//   --t <list|all|every:N>  timeline units (labels allowed). `all` = every label,
//                           `every:2` = every 2 units from 0 to the film length.
//   --w 1440 --h 900        viewport (default 1440x900)   --mobile = 390x844 @3x touch
//   --out <dir>             output folder (default <site>/.shots)
//   --wait 350              ms to settle after each jump (default 350)
//   --sheet                 also write sheet.png (contact sheet of all shots)
//   --freeze                freeze the idle-motion clock (deterministic frames)
//   --scale 1               deviceScaleFactor (default 1; use 2 for shots people see)
//   --page index.html       entry page   --query "fast"   extra query string
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { join, extname, resolve, normalize } from 'node:path';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);
function loadPlaywright() {
  try { return require('playwright'); } catch {}
  const root = execSync('npm root -g').toString().trim();
  return require(join(root, 'playwright'));
}
const { chromium, devices } = loadPlaywright();

const args = process.argv.slice(2);
const site = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.');
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const mobile = !!opt('mobile', false);
const W = +opt('w', mobile ? 390 : 1440), H = +opt('h', mobile ? 844 : 900);
const out = resolve(opt('out', join(site, '.shots')));
const wait = +opt('wait', 350);
const scale = +opt('scale', 1);
const page = opt('page', 'index.html');
const query = opt('query', '');
const tArg = String(opt('t', 'all'));

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain' };

function serve(dir) {
  return new Promise((res) => {
    const srv = createServer(async (req, resp) => {
      const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
      let f = join(dir, p);
      if (!f.startsWith(dir)) { resp.writeHead(403); return resp.end(); }
      if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
      try {
        const body = await readFile(f);
        resp.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' });
        resp.end(body);
      } catch { resp.writeHead(404); resp.end('not found'); }
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

const srv = await serve(site);
const url = `http://127.0.0.1:${srv.address().port}/${page}${query ? `?${query}` : ''}`;
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext(mobile
  ? { ...devices['iPhone 13'], viewport: { width: W, height: H } }
  : { viewport: { width: W, height: H }, deviceScaleFactor: scale });
const pg = await ctx.newPage();
const errors = [];
pg.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
pg.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
pg.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));

await pg.goto(url, { waitUntil: 'load' });
await pg.waitForFunction(() => window.__film && window.__film.ready, null, { timeout: 45000 });
if (opt('freeze', false)) await pg.evaluate(() => window.__film.freeze(1));
await pg.waitForTimeout(400);

const info = await pg.evaluate(() => ({ length: window.__film.length, labels: window.__film.labels }));
let times;
if (tArg === 'all') times = [0, ...Object.values(info.labels)].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
else if (tArg.startsWith('every:')) { const n = +tArg.slice(6); times = []; for (let t = 0; t <= info.length + 1e-6; t += n) times.push(+t.toFixed(3)); }
else times = tArg.split(',').map((s) => (Number.isNaN(+s) ? info.labels[s] ?? 0 : +s));

const shots = [];
for (const t of times) {
  await pg.evaluate((x) => window.__film.jump(x), t);
  await pg.waitForTimeout(wait);
  const name = `t-${String(t.toFixed(2)).padStart(6, '0')}.png`;
  await pg.screenshot({ path: join(out, name) });
  shots.push({ t, name });
}

if (opt('sheet', false) && shots.length) {
  const cols = shots.length > 12 ? 5 : 4;
  const cw = 360, ch = Math.round(cw * H / W);
  const cells = await Promise.all(shots.map(async (s) => `<figure><img src="data:image/png;base64,${(await readFile(join(out, s.name))).toString('base64')}"><figcaption>t = ${s.t}</figcaption></figure>`));
  const html = `<html><body style="margin:0;background:#111;font:12px ui-monospace,monospace;color:#ddd">
    <div style="display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:8px;padding:8px">${cells.join('')}</div>
    <style>figure{margin:0}img{width:${cw}px;height:${ch}px;display:block;object-fit:cover}figcaption{padding:3px 2px}</style></body></html>`;
  const sp = await browser.newPage({ viewport: { width: cols * (cw + 8) + 8, height: 200 } });
  await sp.setContent(html);
  await sp.screenshot({ path: join(out, 'sheet.png'), fullPage: true });
}

await writeFile(join(out, 'errors.txt'), errors.join('\n'));
console.log(`shots: ${shots.length} -> ${out}`);
console.log(errors.length ? `errors (${errors.length}):\n  ${errors.slice(0, 20).join('\n  ')}` : 'errors: none');
await browser.close();
srv.close();
