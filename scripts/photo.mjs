// Takes the photos he asked for. Run by the workflow after his wake, only when world.json holds
// a photo with no file yet. Needs Chrome (preinstalled on the runner) and playwright-core
// (installed by the workflow into /tmp/pw). Never throws: a failed photo is retried twice, then dropped.
//
// Hi-res (2026-12-28, user: latest wide nice but low quality, make it much
// more defined for social media; revised 2026-12-29 evening): 1600x900 at
// deviceScaleFactor 1, JPEG 92, mild unsharp mask, stepped quality/size
// down only to fit Bluesky's 950KB cap. The first hi-res spec
// (2880x1620 + MSAA4 + 4096 shadows, quality=max) failed both seeded
// shots headless with no reason recorded; every failure now records
// photo.failure {stage, message, at} in world.json. Post photos
// (shot.view followWork) shoot his Follow framing: him + whatever he is
// working on, proven by page state (mode/activity/head in frame).
// Quality gate (2026-12-28, user: daytime shots too bright / completely wrong, unusable):
// every capture is measured (mean luminance, blown-white fraction, detail) in the page
// before it is kept. A blown or blank frame is reshot at lower exposure; a photo that
// still fails is NOT filed (no file, no post image) and retried next wake.
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFile, writeFile, rename, mkdir, rm, readdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHOTO_HIRES, manualShotFor, manualShotSpecOk } from '../brain/camera.mjs';

const root = fileURLToPath(new URL('../site/', import.meta.url));
const stateFile = join(root, 'state/world.json');
const albumDir = join(root, 'album');
const KEPT = 60;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg' };
// every named view the brain may seed — homeParkWide was missing here, so the
// v4 wide shot silently fell back to Follow view (a "completely wrong" photo)
const VIEWS = ['townWide', 'libraryTree', 'homeParkWide'];
const qualityPass = (q) => !!q && q.white <= 0.42 && q.mean <= 0.8 && q.mean >= 0.04 && q.detail >= 0.012;
// daytime shots (preview set) must actually look like day: 6.jpg night street
// passed at mean 0.177. Daylight snow wide at exposure 0.42 sits ~0.3-0.6.
const daylightPass = (q) => !!q && q.mean >= 0.28 && q.mean <= 0.72 && q.white <= 0.35 && q.dark <= 0.3 && q.detail >= 0.015;

const world = JSON.parse(await readFile(stateFile, 'utf8'));
const photos = world.album?.photos ?? [];
const todo = photos.filter((p) => !p.file && !p.failed);
if (!todo.length) {
  const keep0 = new Set(photos.slice(-KEPT).map((p) => p.file).filter(Boolean));
  await mkdir(albumDir, { recursive: true });
  for (const file of await readdir(albumDir)) if (!keep0.has(file)) await rm(join(albumDir, file), { force: true });
  console.log('No photos waiting.');
  process.exit(0);
}

async function measure(page, buffer) {
  return page.evaluate(async (b64) => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `data:image/jpeg;base64,${b64}`; });
    const c = document.createElement('canvas'); c.width = 160; c.height = 90;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, 160, 90);
    const d = g.getImageData(0, 0, 160, 90).data;
    let sum = 0; let white = 0; let dark = 0; let detail = 0; let prev = null;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      sum += lum;
      if (d[i] > 242 && d[i + 1] > 242 && d[i + 2] > 242) white += 1;
      if (lum < 0.08) dark += 1;
      if (prev !== null) detail += Math.abs(lum - prev);
      prev = lum;
    }
    const n = d.length / 4;
    return { mean: +(sum / n).toFixed(3), white: +(white / n).toFixed(3), dark: +(dark / n).toFixed(3), detail: +(detail / n).toFixed(4) };
  }, buffer.toString('base64'));
}

// Final encode: unsharp mask (mild, definition without halos) at full
// capture size, JPEG 92; only if over the Bluesky cap, step quality then
// width down (never below PHOTO_HIRES.minWidth). Returns buffer + dimensions.
async function encodeHiRes(page, buffer) {
  const out = await page.evaluate(async ({ b64, maxBytes, minWidth, quality }) => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `data:image/jpeg;base64,${b64}`; });
    const render = (w) => {
      const h = Math.round(img.height * w / img.width);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, w, h);
      // unsharp: out = in + 0.35 * (in - 3x3 blur), via a blurred copy
      const b = document.createElement('canvas'); b.width = w; b.height = h;
      const bg = b.getContext('2d'); bg.filter = 'blur(1.2px)'; bg.drawImage(c, 0, 0);
      const src = g.getImageData(0, 0, w, h); const blur = bg.getImageData(0, 0, w, h);
      const d = src.data; const bd = blur.data;
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, d[i + k] + 0.35 * (d[i + k] - bd[i + k])));
      g.putImageData(src, 0, 0);
      return c;
    };
    const blob = (c, q) => new Promise((res) => c.toBlob(res, 'image/jpeg', q));
    for (const w of [img.width, minWidth].filter((v, i, a) => v <= img.width && a.indexOf(v) === i)) {
      const c = render(w);
      for (const q of [quality / 100, 0.88, 0.84, 0.8]) {
        const bl = await blob(c, q);
        if (bl && bl.size <= maxBytes) {
          const buf = new Uint8Array(await bl.arrayBuffer());
          let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
          return { b64: btoa(s), width: c.width, height: c.height, bytes: bl.size, jpegQuality: Math.round(q * 100) };
        }
      }
    }
    return null;
  }, { b64: buffer.toString('base64'), maxBytes: PHOTO_HIRES.maxBytes, minWidth: PHOTO_HIRES.minWidth, quality: PHOTO_HIRES.jpegQuality });
  if (!out) throw new Error('hi-res encode could not fit the size cap');
  return { buffer: Buffer.from(out.b64, 'base64'), width: out.width, height: out.height, bytes: out.bytes, jpegQuality: out.jpegQuality };
}

let browser; let server;
try {
  const { chromium } = createRequire('/tmp/pw/')('playwright-core');
  server = http.createServer(async (req, res) => {
    const rel = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    const path = join(root, rel.endsWith('/') ? `${rel}index.html` : rel);
    if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
    try { const data = await readFile(path); res.writeHead(200, { 'Content-Type': types[extname(path)] || 'text/plain' }).end(data); } catch { res.writeHead(404).end(); }
  }).listen(8124);
  browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await mkdir(albumDir, { recursive: true });
  const stepStart = Date.now();
  for (const photo of todo.slice(0, 2)) {
    // the workflow kills this step at 6 minutes; if the first photo ate
    // most of it, leave the second waiting (no tries increment) so the
    // state write at the end always lands and failures stay recorded
    if (Date.now() - stepStart > 240_000) { console.log(`Photo ${photo.id} deferred: step budget, retries next wake.`); break; }
    // FAIL CLOSED (2026-12-29, ids 14-17): a manual wide/tree caption
    // without its shot spec must never be shot as a plain Follow frame
    // and filed under that caption. Mark failed; seedManualPhotos
    // removes + reseeds it correctly next wake.
    if (!manualShotSpecOk(photo)) {
      photo.failed = true;
      photo.failure = { stage: 'shot', message: `manual shot spec missing/mismatched for ${manualShotFor(photo)?.key}: shot=${JSON.stringify(photo.shot ?? null)}`.slice(0, 200), at: new Date().toISOString() };
      console.log(`::warning::Photo ${photo.id} refused: manual caption without shot spec, not filing a Follow frame.`);
      continue;
    }
    const page = await browser.newPage({ viewport: { width: PHOTO_HIRES.viewportWidth, height: PHOTO_HIRES.viewportHeight }, deviceScaleFactor: PHOTO_HIRES.deviceScaleFactor });
    // Freeze hook (2026-12-29 evening): wide v9 timed out inside
    // page.screenshot while the rAF loop kept SwiftShader busy rendering
    // full-town frames. Wrap rAF before load so capture can stop the loop
    // after __photoReady proves the seeded view rendered; the compositor
    // then screenshots the last presented frame uncontended.
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      let frozen = false;
      window.requestAnimationFrame = (cb) => (frozen ? 0 : raf(cb));
      window.__freezeFrames = () => { frozen = true; };
    });
    let stage = 'goto';
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e.message).slice(0, 120)));
    try {
      const baseExposure = typeof photo.shot?.exposure === 'number' ? photo.shot.exposure : 0.72;
      const exposures = [baseExposure, baseExposure * 0.8, baseExposure * 0.62, baseExposure * 0.48];
      let best = null;
      for (const exposure of exposures) {
        const q = new URLSearchParams({ photo: '1', quality: 'high', exposure: exposure.toFixed(3) });
        if (VIEWS.includes(photo.shot?.view)) q.set('view', photo.shot.view);
        if (typeof photo.shot?.fog === 'number') q.set('fog', photo.shot.fog);
        if (['winter', 'summer', 'spring', 'autumn'].includes(photo.shot?.preview)) q.set('preview', photo.shot.preview);
        if (photo.shot?.season === 'christmas') q.set('season', 'christmas');
        stage = 'goto';
        await page.goto(`http://localhost:8124/?${q}`, { timeout: 60000 });
        stage = 'ready';
        await page.waitForFunction(() => window.__photoReady === true, null, { timeout: 90000 });
        // subject/caption gate: the page must prove it rendered the seeded
        // view in daytime preview, not a stale Follow frame
        stage = 'state';
        const st = await page.evaluate(() => window.__photoState?.() ?? null);
        console.log(`Photo ${photo.id} ready: frame ${st?.frame} buffer ${st?.buffer?.join('x')} after ${Math.round((Date.now() - stepStart) / 1000)}s.`);
        if (photo.shot?.view === 'followWork') {
          // him + his work, in frame: Follow mode, same activity he was
          // drafted doing, head projected inside the frame (not a wall)
          if (!st || st.mode !== 'follow' || !st.spot || Math.abs(st.headX ?? 9) > 0.85 || Math.abs(st.headY ?? 9) > 0.85) throw new Error(`work-photo framing mismatch: ${JSON.stringify(st)}`);
        } else if (photo.shot?.view && (!st || st.view !== photo.shot.view || st.mode !== 'explore')) throw new Error(`photo state mismatch: ${JSON.stringify(st)}`);
        if (photo.shot?.preview && (!st || st.preview !== photo.shot.preview || !(st.night < 0.2))) throw new Error(`daytime preview not in effect: ${JSON.stringify(st)}`);
        stage = 'screenshot';
        await page.evaluate(() => window.__freezeFrames?.());
        await page.waitForTimeout(600); // let the last frame present
        const buffer = await page.screenshot({ type: 'jpeg', quality: PHOTO_HIRES.jpegQuality, timeout: 60000 });
        stage = 'measure';
        const metrics = await measure(page, buffer);
        console.log(`Photo ${photo.id} exposure ${exposure.toFixed(2)}: mean ${metrics.mean} white ${metrics.white} detail ${metrics.detail}`);
        if (!best || metrics.white < best.metrics.white) best = { buffer, metrics };
        if (photo.shot?.preview ? daylightPass(metrics) : qualityPass(metrics)) { best = { buffer, metrics }; break; }
        if (metrics.mean < 0.04) break;
      }
      // hi-res final encode, then gate the exact bytes that will be filed
      stage = 'encode';
      const hi = await encodeHiRes(page, best.buffer);
      stage = 'gate';
      const finalMetrics = await measure(page, hi.buffer);
      photo.quality = { ...finalMetrics, daylight: photo.shot?.preview ? daylightPass(finalMetrics) : false, pass: photo.shot?.preview ? daylightPass(finalMetrics) : qualityPass(finalMetrics), width: hi.width, height: hi.height, bytes: hi.bytes };
      if (!photo.quality.pass) throw new Error(`quality gate rejected (mean ${finalMetrics.mean}, white ${finalMetrics.white}, detail ${finalMetrics.detail})`);
      await writeFile(join(albumDir, `${photo.id}.jpg`), hi.buffer);
      console.log(`Photo ${photo.id} hi-res ${hi.width}x${hi.height} jpeg${hi.jpegQuality} ${Math.round(hi.bytes / 1024)}KB.`);
      delete photo.failure;
      photo.file = `${photo.id}.jpg`;
      photo.takenAt = new Date().toISOString();
      photo.diaryId = photo.diaryId ?? `photo-${photo.id}`;
      world.journal = [...(world.journal ?? []).filter((j) => j.id !== photo.diaryId), {
        id: photo.diaryId, photoId: photo.id, at: photo.takenAt,
        clock: photo.clock ?? photo.takenAt.slice(0, 10), location: photo.location || 'home',
        text: `I took a photograph. ${photo.caption}`,
        weather: world.weather?.summary ?? 'unknown', source: 'camera',
      }].slice(-400);
      console.log(`Photo ${photo.id} taken and passed the quality gate.`);
    } catch (error) {
      photo.tries = (photo.tries ?? 0) + 1;
      if (photo.tries >= 3) photo.failed = true;
      // record WHY in world.json (cleaner preserves it): the 2880px
      // failures left only a truncated Actions warning nobody saw
      photo.failure = { stage, message: (String(error.message) + (pageErrors.length ? ` | page: ${pageErrors[0]}` : '')).slice(0, 200), at: new Date().toISOString() };
      console.log(`::warning::Photo ${photo.id} failed at ${stage} (try ${photo.tries}): ${String(error.message).slice(0, 160)}`);
    } finally { await page.close().catch(() => {}); }
  }
} catch (error) {
  console.log(`::warning::Camera could not start: ${String(error.message).slice(0, 120)}`);
} finally {
  await browser?.close().catch(() => {});
  server?.close();
}
const keep = new Set(photos.slice(-KEPT).map((p) => p.file).filter(Boolean));
world.album.photos = photos.slice(-KEPT);
const fresh = JSON.parse(await readFile(stateFile, 'utf8'));
fresh.album = world.album;
if (world.journal) {
  const byId = new Map((fresh.journal ?? []).map((j) => [j.id ?? `at-${j.at}`, j]));
  for (const j of world.journal) if (j.id) byId.set(j.id, j);
  fresh.journal = [...byId.values()].slice(-400);
}
await writeFile(`${stateFile}.tmp`, `${JSON.stringify(fresh, null, 1)}\n`);
await rename(`${stateFile}.tmp`, stateFile);
await mkdir(albumDir, { recursive: true });
for (const file of await readdir(albumDir)) {
  if (!keep.has(file)) await rm(join(albumDir, file), { force: true });
}
process.exit(0);
