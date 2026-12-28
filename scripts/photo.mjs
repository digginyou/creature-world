// Takes the photos he asked for. Run by the workflow after his wake, only when world.json holds
// a photo with no file yet. Needs Chrome (preinstalled on the runner) and playwright-core
// (installed by the workflow into /tmp/pw). Never throws: a failed photo is retried twice, then dropped.
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFile, writeFile, rename, mkdir, rm, readdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../site/', import.meta.url));
const stateFile = join(root, 'state/world.json');
const albumDir = join(root, 'album');
const KEPT = 60;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg' };

const world = JSON.parse(await readFile(stateFile, 'utf8'));
const photos = world.album?.photos ?? [];
const todo = photos.filter((p) => !p.file && !p.failed);
if (!todo.length) { console.log('No photos waiting.'); process.exit(0); }

let browser; let server;
try {
  const { chromium } = createRequire('/tmp/pw/')('playwright-core');
  server = http.createServer(async (req, res) => {
    const rel = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    const path = join(root, rel.endsWith('/') ? `${rel}index.html` : rel);
    if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
    try { const d = await readFile(path); res.writeHead(200, { 'Content-Type': types[extname(path)] || 'text/plain' }).end(d); } catch { res.writeHead(404).end(); }
  }).listen(8124);
  browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await mkdir(albumDir, { recursive: true });
  for (const photo of todo.slice(0, 2)) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    try {
      // owner-requested shots name a view + daytime preview; his own photos are Follow view as-is
      const q = new URLSearchParams({ photo: '1', quality: 'high' });
      if (['townWide', 'libraryTree'].includes(photo.shot?.view)) q.set('view', photo.shot.view);
      if (typeof photo.shot?.exposure === 'number') q.set('exposure', photo.shot.exposure);
      if (typeof photo.shot?.fog === 'number') q.set('fog', photo.shot.fog);
      if (['winter', 'summer', 'spring', 'autumn'].includes(photo.shot?.preview)) q.set('preview', photo.shot.preview);
      if (photo.shot?.season === 'christmas') q.set('season', 'christmas');
      await page.goto(`http://localhost:8124/?${q}`, { timeout: 60000 });
      await page.waitForFunction(() => window.__photoReady === true, null, { timeout: 90000 });
      await page.screenshot({ path: join(albumDir, `${photo.id}.jpg`), type: 'jpeg', quality: 80, timeout: 60000 });
      photo.file = `${photo.id}.jpg`;
      console.log(`Photo ${photo.id} taken.`);
    } catch (error) {
      photo.tries = (photo.tries ?? 0) + 1;
      if (photo.tries >= 3) photo.failed = true;
      console.log(`::warning::Photo ${photo.id} failed: ${String(error.message).slice(0, 120)}`);
    } finally { await page.close().catch(() => {}); }
  }
} catch (error) {
  console.log(`::warning::Camera could not start: ${String(error.message).slice(0, 120)}`);
} finally {
  await browser?.close().catch(() => {});
  server?.close();
}
// keep the album folder to the photos still listed
const keep = new Set(photos.slice(-KEPT).map((p) => p.file).filter(Boolean));
world.album.photos = photos.slice(-KEPT);
const fresh = JSON.parse(await readFile(stateFile, 'utf8')); // the file may have moved on while we shot
fresh.album = world.album;
await writeFile(`${stateFile}.tmp`, `${JSON.stringify(fresh, null, 1)}\n`);
await rename(`${stateFile}.tmp`, stateFile);
await mkdir(albumDir, { recursive: true });
for (const f of await readdir(albumDir)) {
  if (!keep.has(f)) await rm(join(albumDir, f), { force: true });
}
process.exit(0);
