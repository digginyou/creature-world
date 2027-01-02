// Audit HIGH H5/H10/H12 (2026-12-25): frame/load freeze guards,
// diagnostic WebGL-context churn, belongings texture leak + rebuild diff.
// Unit tests where the code is importable (quality.js) or extractable
// as a self-contained function (belongings dispose/key — belongings.js
// itself imports three, so it cannot load in Node); source tests for
// the main.js wiring that only runs in a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  gpuName, hardwareCap, resetGpuCacheForTests, diagDue,
  validateWorld, isStateRegression, fetchJsonWithTimeout,
} from '../site/js/quality.js';

const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
const quality = readFileSync(new URL('../site/js/quality.js', import.meta.url), 'utf8');
const belongings = readFileSync(new URL('../site/js/belongings.js', import.meta.url), 'utf8');

// Extract a self-contained top-level function from a browser module
// and evaluate it, so its real code runs under test without three/DOM.
function extractFn(src, name) {
  const start = src.indexOf(`export function ${name}`);
  assert.ok(start >= 0, `${name} not found`);
  const end = src.indexOf('\n}\n', start);
  assert.ok(end > start, `${name} body not terminated`);
  const code = src.slice(start, end + 2).replace('export function', 'function');
  return new Function(`${code}; return ${name};`)();
}

// ---------- H10: GPU/hardware probe cached, diag gated ----------

test('H10 gpuName probes WebGL once and caches the answer', () => {
  let contexts = 0;
  globalThis.document = {
    createElement: () => ({
      getContext: () => {
        contexts += 1;
        return {
          getExtension: (name) => (name === 'WEBGL_debug_renderer_info'
            ? { UNMASKED_RENDERER_WEBGL: 1 }
            : { loseContext() {} }),
          getParameter: () => 'Intel(R) UHD Graphics',
        };
      },
    }),
  };
  try {
    resetGpuCacheForTests();
    assert.equal(gpuName(), 'Intel(R) UHD Graphics');
    assert.equal(gpuName(), 'Intel(R) UHD Graphics');
    assert.equal(hardwareCap(), 'low'); // modest GPU, from the same probe
    assert.equal(hardwareCap(), 'low');
    assert.equal(contexts, 1, `expected one WebGL probe, got ${contexts}`);
    // explicit env overrides still compute fresh (existing test seam)
    assert.equal(hardwareCap({ gpu: 'NVIDIA GeForce RTX 4070', coarse: false, small: false }), null);
    assert.equal(contexts, 1);
  } finally {
    delete globalThis.document;
    resetGpuCacheForTests();
  }
});

test('H10 diagDue: only while menu open, throttled, force on open', () => {
  assert.equal(diagDue({ menuOpen: false, now: 10_000, lastAt: 0 }), false);
  assert.equal(diagDue({ menuOpen: false, now: 10_000, lastAt: 0, force: true }), false);
  assert.equal(diagDue({ menuOpen: true, now: 1000, lastAt: 900 }), false);
  assert.equal(diagDue({ menuOpen: true, now: 1500, lastAt: 900 }), true);
  assert.equal(diagDue({ menuOpen: true, now: 1000, lastAt: 900, force: true }), true);
});

test('H10 main diag is menu-gated and static facts are built once', () => {
  const diag = main.slice(main.indexOf('function updateDiag'), main.indexOf('function placeExploreCamera'));
  assert.match(diag, /diagDue\(\{ menuOpen:/);
  assert.match(diag, /classList\.contains\('open'\)/);
  assert.match(diag, /if \(!diagStatic\)/);
  assert.match(main, /menuBtn'\)\?\.addEventListener\('click', \(\) => updateDiag\(0, true\)\)/);
  assert.match(quality, /cachedGpuName/);
  assert.match(quality, /cachedHardwareCap/);
});

// ---------- H5: load validation / regression / timeout ----------

const goodWorld = () => ({
  ticks: 461,
  updatedAt: '2026-12-24T04:55:16.788Z',
  now: { location: 'home', activity: 'sleeping', thought: 'zzz', say: 'mmnh' },
  weather: { temp: -13, fetchedAt: '2026-12-24T04:00:00Z', snowDepth: 0.03 },
  books: [], structures: [], guestbook: [], gifts: [], inventions: [],
  finds: [], plants: [], projects: [], quips: ['Hm!'], journal: [],
});

test('H5 validateWorld accepts a real-shaped world, normalises optionals', () => {
  const checked = validateWorld(goodWorld());
  assert.equal(checked.ok, true);
  const sparse = goodWorld();
  delete sparse.gifts;
  sparse.quips = 'not-a-list';
  sparse.now.thought = 42;
  const fixed = validateWorld(sparse);
  assert.equal(fixed.ok, true);
  assert.deepEqual(fixed.world.gifts, []);
  assert.deepEqual(fixed.world.quips, []);
  assert.equal(fixed.world.now.thought, '');
});

test('H5 validateWorld rejects poisoned core shapes', () => {
  for (const bad of [null, [], 'world', 7]) assert.equal(validateWorld(bad).ok, false);
  const cases = [
    { now: null }, { now: { activity: 'x' } }, { now: { location: 'home' } },
    { ticks: '461' }, { ticks: -1 }, { ticks: NaN },
    { updatedAt: 'not-a-date' }, { updatedAt: 123 },
    { books: {} }, { structures: null }, { weather: 'cold' },
  ];
  for (const patch of cases) {
    assert.equal(validateWorld({ ...goodWorld(), ...patch }).ok, false, JSON.stringify(patch));
  }
});

test('H5 isStateRegression: ticks/updatedAt monotonic, equal is fine', () => {
  const prev = goodWorld();
  assert.equal(isStateRegression(null, prev), false);
  assert.equal(isStateRegression(prev, goodWorld()), false); // equal: weather drift
  assert.equal(isStateRegression(prev, { ...goodWorld(), ticks: 462 }), false);
  assert.equal(isStateRegression(prev, { ...goodWorld(), ticks: 460 }), true);
  assert.equal(isStateRegression(prev, { ...goodWorld(), updatedAt: '2026-12-24T04:00:00Z' }), true);
  assert.equal(isStateRegression(prev, { ...goodWorld(), ticks: 999, updatedAt: '2026-12-23T00:00:00Z' }), true);
});

test('H5 fetchJsonWithTimeout: success, HTTP error, hard timeout', async () => {
  const okFetch = async () => ({ ok: true, json: async () => ({ ticks: 1 }) });
  assert.deepEqual(await fetchJsonWithTimeout(okFetch, 'x', 1000), { ticks: 1 });

  const errFetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await assert.rejects(fetchJsonWithTimeout(errFetch, 'x', 1000), /503/);

  // a fetch that hangs and ignores the abort signal still times out
  const hangFetch = () => new Promise(() => {});
  await assert.rejects(fetchJsonWithTimeout(hangFetch, 'x', 20), /timed out after 20ms/);

  // the abort signal is passed through for well-behaved fetches
  let sawSignal = false;
  const signalFetch = async (url, opts) => {
    sawSignal = Boolean(opts.signal) && opts.cache === 'no-store';
    return { ok: true, json: async () => ({}) };
  };
  await fetchJsonWithTimeout(signalFetch, 'x', 1000);
  assert.equal(sawSignal, true);
});

test('H5 main load: in-flight guard, timeout, validation, regression', () => {
  const load = main.slice(main.indexOf('async function load()'), main.indexOf('function poke()'));
  assert.match(load, /if \(loadInFlight\) return;/);
  assert.match(load, /loadInFlight = true;/);
  assert.match(load, /finally \{\s*loadInFlight = false;/);
  assert.match(load, /fetchJsonWithTimeout\(.*10_000\)/s);
  assert.match(load, /validateWorld\(raw\)/);
  assert.match(load, /isStateRegression\(prev, next\)/);
  // scene setters individually guarded so one failure blocks nothing
  assert.match(load, /try \{ belongings\.set\(world\); \} catch/);
  assert.match(load, /try \{ grove\.set\(world\); \} catch/);
  assert.match(load, /try \{ renovation\.set\(/);
});

test('H5 frame: rAF scheduled first, body guarded, recovery notice', () => {
  const frame = main.slice(main.indexOf('function frame(now)'), main.indexOf('function frameBody(now)'));
  const raf = frame.indexOf('requestAnimationFrame(frame)');
  const body = frame.indexOf('frameBody(now)');
  assert.ok(raf >= 0 && body > raf, 'rAF must be scheduled before the body runs');
  assert.match(frame, /try \{/);
  assert.match(frame, /catch \(error\) \{\s*noteFrameError\(error\);/);
  // exactly two schedulings left: the wrapper and the boot kick
  assert.equal(main.match(/requestAnimationFrame\(frame\)/g).length, 2);
  const frameBody = main.slice(main.indexOf('function frameBody(now)'), main.indexOf('const apply = sky.apply'));
  assert.ok(!frameBody.includes('requestAnimationFrame'), 'frameBody must not schedule');
  assert.match(main, /function noteFrameError\(error\)/);
  assert.match(main, /frameErrorStreak >= 3/);
  assert.match(main, /showRenderNotice\('Something in the world hit a snag and recovered\.'\)/);
  assert.match(main, /if \(composer && !plainRender\) plainRender = true;/);
});

test('H5 refresh is guarded and keeps the last good view', () => {
  assert.match(main, /function refresh\(\) \{[\s\S]{0,200}?try \{\s*coral\.suspend\(\);\s*refreshBody\(\);/);
  assert.match(main, /function refreshBody\(\)/);
  assert.match(main, /refreshErrors >= 2/);
});

// ---------- H12: belongings dispose + diff ----------

test('H12 disposeBelongings frees owned maps, guards shared, dedupes', () => {
  const disposeBelongings = extractFn(belongings, 'disposeBelongings');
  const tex = () => ({ isTexture: true, disposed: 0, dispose() { this.disposed += 1; } });
  const mat = (extra = {}) => ({ disposed: 0, dispose() { this.disposed += 1; }, ...extra });
  const shared = tex();
  const giftArt = tex();
  const labelTex = tex();
  const uniformTex = tex();
  const sharedMat = mat({ map: shared }); // e.g. MAT.wood: not owned
  const ownMat = mat({ map: giftArt, bumpMap: giftArt, emissiveMap: shared });
  const spriteMat = mat({ map: labelTex });
  const glowMat = mat({ map: shared });
  const shaderMat = mat({ uniforms: { t: { value: uniformTex }, n: { value: 3 } } });
  const geo = () => ({ disposed: 0, dispose() { this.disposed += 1; } });
  const g1 = geo();
  const nodes = [
    { isMesh: true, geometry: g1, material: sharedMat, userData: {} },
    { isMesh: true, geometry: g1, material: ownMat, userData: { ownMaterial: true } },
    { isMesh: true, geometry: geo(), material: [ownMat, shaderMat], userData: { ownMaterial: true } },
    { isSprite: true, material: spriteMat, userData: {} },
    { isSprite: true, material: glowMat, userData: {} },
    { userData: {} },
  ];
  let cleared = false;
  const root = { traverse: (fn) => nodes.forEach(fn), clear: () => { cleared = true; } };
  disposeBelongings(root, new Set([shared]));
  assert.equal(cleared, true);
  assert.equal(g1.disposed, 1, 'shared geometry freed once');
  assert.equal(shared.disposed, 0, 'shared texture must survive');
  assert.equal(sharedMat.disposed, 0, 'unowned material left alone');
  assert.equal(giftArt.disposed, 1, 'owned map freed once across slots/meshes');
  assert.equal(labelTex.disposed, 1, 'sprite label map freed');
  assert.equal(uniformTex.disposed, 1, 'uniform texture freed');
  assert.equal(ownMat.disposed, 1);
  assert.equal(spriteMat.disposed, 1);
  assert.equal(glowMat.disposed, 1, 'glow material freed, its shared map guarded');
  assert.equal(shaderMat.disposed, 1);
});

test('H12 belongingsSectionKey: stable for equal slices, null if unkeyable', () => {
  const key = extractFn(belongings, 'belongingsSectionKey');
  assert.equal(key([{ a: 1 }]), key([{ a: 1 }]));
  assert.notEqual(key([{ a: 1 }]), key([{ a: 2 }]));
  const circular = {};
  circular.self = circular;
  assert.equal(key(circular), null);
});

test('H12 belongings set() diffs sections and keeps per-section entries', () => {
  assert.match(belongings, /const SHARED_TEXTURES = new Set\(\[\.\.\.Object\.values\(TEX\), glowTexture\]\)/);
  assert.match(belongings, /SHARED_TEXTURES\.add\(puffTex\)/);
  assert.match(belongings, /function runSection\(name, slice, build, onError\)/);
  assert.match(belongings, /if \(key !== null && sectionKeys\[name\] === key\) return;/);
  for (const section of ['bench', 'reno', 'structures', 'books', 'inventions', 'finds', 'plants', 'gifts', 'shopping']) {
    assert.ok(belongings.includes(`'${section}'`), `section ${section} wired`);
  }
  assert.match(belongings, /clickableBySection/);
  assert.match(belongings, /spinnersBySection/);
  assert.ok(!belongings.includes('clickable = [];\n    // work first'), 'blanket clickable reset gone');
});

// ---------- invariants the task told us to preserve ----------

test('preserved: debugcamOverlay early, cache version uniform at 20270101b', () => {
  const decl = main.indexOf('let debugcamOverlay');
  const use = main.indexOf('if (debugcamOverlay)');
  assert.ok(decl >= 0 && use > decl);
  assert.equal(main.match(/let debugcamOverlay/g).length, 1);
  for (const src of [main, belongings]) {
    const versions = [...src.matchAll(/\?v=([0-9a-z]+)/g)].map((m) => m[1]);
    assert.ok(versions.length > 0);
    assert.deepEqual([...new Set(versions)], ['20270101b'], 'uniform cache version 20270101b');
  }
});
