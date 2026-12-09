#!/usr/bin/env node
// OMNIWARE record: render a scroll film to an MP4 preview, frame by frame.
// Every frame is exact (the timeline is jumped, idle motion runs on a frozen
// clock), so the video is smooth even where headless WebGL is slow.
//
//   node sites/_omniware/tools/record.mjs sites/bygsmart /tmp/film --speed 0.5 --fps 24
//   node sites/_omniware/tools/record.mjs sites/bygsmart /tmp/film-m --mobile --speed 0.7
//   -> <out>/f00000.jpg ... and <out>.mp4 (needs ffmpeg)
//
// Holds on the hero, plays the film at --speed units per second, holds on the
// end, then scrolls the after-content (FAQ, footer) if the page continues.
// Options: --w 1280 --h 800 (mobile: 390x844 @2x)  --fps 24  --speed 0.5
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { join, extname, resolve, normalize } from 'node:path';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);
function loadPlaywright() {
  try { return require('playwright'); } catch {}
  return require(join(execSync('npm root -g').toString().trim(), 'playwright'));
}
const { chromium, devices } = loadPlaywright();
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
if (!args[0] || !args[1] || args[1].startsWith('--')) { console.error('usage: record.mjs <site> <outDir> [--speed 0.5 --fps 24 --mobile]'); process.exit(1); }
const site = resolve(args[0]), out = resolve(args[1]);
const mobile = !!opt('mobile', false);
const W = +opt('w', mobile ? 390 : 1280), H = +opt('h', mobile ? 844 : 800);
const fps = +opt('fps', 24), speed = +opt('speed', 0.5);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.avif': 'image/avif' };
const srv = await new Promise((res) => {
  const s = createServer(async (req, resp) => {
    let f = join(site, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, ''));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    try { const b = await readFile(f); resp.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); resp.end(b); }
    catch { resp.writeHead(404); resp.end(); }
  });
  s.listen(0, '127.0.0.1', () => res(s));
});
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext(mobile ? { ...devices['iPhone 13'], viewport: { width: W, height: H }, deviceScaleFactor: 2 } : { viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const pg = await ctx.newPage();
const errors = [];
pg.on('pageerror', (e) => errors.push(e.message));
await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html?fast`, { waitUntil: 'load' });
await pg.waitForFunction(() => window.__film && window.__film.ready, null, { timeout: 60000 });
await pg.waitForTimeout(800);
const length = await pg.evaluate(() => window.__film.length);

let n = 0;
const shot = async () => { await pg.screenshot({ path: join(out, `f${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 }); n++; };
const settle = () => pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const at = async (t, clock) => { await pg.evaluate(([x, c]) => { window.__film.freeze(c); window.__film.jump(x); }, [t, clock]); await settle(); };

// hold on the hero, then play the film at `speed` units per second
const hold = Math.round(fps * 1.2);
for (let i = 0; i < hold; i++) { await at(0, i / fps); await shot(); }
const frames = Math.round((length / speed) * fps);
for (let i = 0; i <= frames; i++) {
  const t = (i / frames) * length;
  await at(t, (hold + i) / fps);
  await shot();
  if (i % 100 === 0) console.log(`t=${t.toFixed(2)} frame ${n}`);
}
for (let i = 0; i < Math.round(fps * 1.0); i++) await shot();
// then the page scrolls on into the FAQ and footer
const ys = await pg.evaluate(() => ({ from: window.__film.scrollFor(window.__film.length), to: document.documentElement.scrollHeight - innerHeight }));
const tail = Math.round(fps * 4);
for (let i = 1; i <= tail; i++) {
  const k = i / tail, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  await pg.evaluate((y) => { window.__film.lenis.scrollTo(y, { immediate: true, force: true }); }, ys.from + (ys.to - ys.from) * e);
  await settle();
  await shot();
}
for (let i = 0; i < Math.round(fps * 1.0); i++) await shot();
console.log(`frames: ${n}, errors: ${errors.length ? errors.join(' | ') : 'none'}`);
await browser.close();
srv.close();
try {
  execSync(`ffmpeg -y -loglevel error -framerate ${fps} -i "${join(out, 'f%05d.jpg')}" -c:v libx264 -preset slow -crf 21 -pix_fmt yuv420p -movflags +faststart "${out}.mp4"`);
  console.log(`video: ${out}.mp4`);
} catch { console.log('ffmpeg not found or failed: frames are in', out); }
