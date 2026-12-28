// Headless builder harness (audit H6): real three.js, every builder
// main.js runs, in main.js order, plus frame-loop drives.
//
// Run from a clean checkout with:
//   npm install --ignore-scripts   # three, pinned exactly in
//                                  # package.json devDependencies to
//                                  # the version site/index.html loads
//                                  # from the CDN importmap (0.187.0)
//   npm run harness
//
// Cache-version handling (audit H7): Node treats `kit.js?v=X` and
// `kit.js?v=Y` (and bare `kit.js`) as DIFFERENT module instances, each
// with its own LOW flag in kit.js. The builders import kit with the
// site's current ?v= suffix, so this file must import kit — and every
// builder — with that same suffix or setLowDetail() lands on a kit
// instance nothing else uses. The suffix is therefore read at runtime
// from site/js/main.js instead of being hardcoded here: when the site
// cache version is bumped, this file follows automatically and needs
// no matching edit. Do not replace this with a literal version.
import { readFileSync } from 'node:fs';

globalThis.document = {
  createElement: () => ({
    width: 0, height: 0,
    getContext: () => new Proxy({}, {
      get: (t, k) => {
        if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
        if (k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
        if (k === 'measureText') return (s) => ({ width: String(s).length * 40 });
        return typeof k === 'string' ? (() => {}) : undefined;
      },
      set: () => true,
    }),
  }),
};
globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.matchMedia = () => ({ matches: false });

const mainSrc = readFileSync(new URL('./site/js/main.js', import.meta.url), 'utf8');
const versions = [...new Set([...mainSrc.matchAll(/\?v=([A-Za-z0-9]+)/g)].map((m) => m[1]))];
if (versions.length !== 1) {
  throw new Error(`harness: expected one uniform ?v= cache version in site/js/main.js, found ${versions.join(', ') || 'none'}`);
}
const V = `?v=${versions[0]}`;
const load = (name) => import(`./site/js/${name}.js${V}`);

const THREE = await import('three');
const kit = await load('kit');
kit.setLowDetail(false); // harness builds the full-detail world, like main on Max/Optimal
if (kit.lowDetail()) throw new Error('harness: kit LOW flag did not clear');

const { buildHouse } = await load('house');
const { buildGrandLibrary, buildLibraryCourtyard, buildReadingGarden } = await load('grandLibrary');
const { buildOutdoors } = await load('outdoors');
const { buildShops } = await load('shops');
const { buildTown } = await load('town');
const { buildCafeBakery, buildKeepers } = await load('cafe');
const { buildChristmas } = await load('christmas');
const { bulbEmissive, haloOpacity } = await load('christmasData');
const { buildSeasonal } = await load('seasonal');
const { makeSky } = await load('sky');
const { makeCreature } = await load('creature');
const { makeBelongings } = await load('belongings');
const { makeRenovation } = await load('renovation');
const { makeGrove } = await load('grove');

// Deterministic stand-in for world.json, shaped like the live state
// main.js feeds belongings/grove/renovation, with one of everything
// belongings.set() renders (its per-section guards swallow errors, so
// the clickable/mesh assertions below are what prove each section ran).
const world = {
  now: { activity: 'building a birdhouse', location: 'workbench' },
  books: [
    { topic: 'Winnipeg', learned: 'It is cold.', joke: 'Very.', url: 'https://en.wikipedia.org/wiki/Winnipeg' },
    { topic: 'Bees', learned: 'They dance.', joke: 'Waggle.', url: 'https://en.wikipedia.org/wiki/Bee' },
  ],
  inventions: [{
    name: 'Harness Widget', description: 'Built by the harness.', progress: 50, zone: 'workshop',
    inspiredBy: ['a bolt'],
    parts: [
      { shape: 'box', size: [0.6, 0.4, 0.3], pos: [0, 0.2, 0], rot: [0, 0, 0], material: 'wood', color: '#a0522d', spin: false, glow: false },
      { shape: 'sphere', size: [0.18], pos: [0, 0.55, 0], rot: [0, 0, 0], material: 'brass', color: '#c9a455', spin: true, glow: true },
    ],
  }],
  finds: [
    { name: 'a harness leaf', kind: 'leaf', color: '#c76a2b', note: 'Crisp.' },
    { name: 'a harness stone', kind: 'stone', color: '#8c8a82', note: 'Round.' },
  ],
  plants: [
    { name: 'Sill Sprout', place: 'pot', growth: 70, color: 0xd86a8a },
    { name: 'Bed Bloom', place: 'bed', growth: 80, color: 0xe3c566 },
  ],
  gifts: [
    { name: 'a small teddy bear', kind: 'teddy', color: '#2f7f7a', from: 'Harness', note: 'Soft.' },
    { name: 'a small brass key', kind: 'key', color: '#8a5a33', from: 'Harness', note: 'Shiny.' },
  ],
  structures: [{ kind: 'signpost', name: 'signpost', why: 'Directions.', zone: 'park', at: '2026-12-16T00:15:12.883Z' }],
  projects: [{ name: 'birdhouse', builds: 'birdhouse', progress: 38, why: 'For birds.', note: 'Sanding.' }],
  sketchbook: true, sketches: 3, bookmark: true,
  supplies: { plank: 2, paint: 1, nails: 1, labels: 1 },
  reno: { stage: 3, progress: 50 },
  forest: { slots: { 0: { felledAt: '2026-12-20T00:00:00.000Z', plantedAt: '2026-12-20T00:00:00.000Z' } }, felled: 1 },
  wood: 24,
};

const scene = new THREE.Scene();
const anim = { flames: [], lamps: [], night: [], panes: [], bulbs: [], bulbHalos: [], updates: [] };
const snowables = { seasonal: [], ground: [], paths: [], canopy: [], foliage: [], pines: [], hide: [], mounds: [], roofs: [], caps: [] };
const uniforms = { uTime: { value: 0 }, uWind: { value: 0.1 } };

function meshCount() {
  let n = 0;
  scene.traverse((o) => { if (o.isMesh) n += 1; });
  return n;
}
// Every builder main.js runs must actually add meshes headlessly; a
// builder that silently builds nothing (or is dropped from this list)
// is exactly the Dec 24 class of crash H6 exists to catch.
const built = {};
function step(name, fn) {
  const before = meshCount();
  const out = fn();
  const added = meshCount() - before;
  if (!(added > 0)) throw new Error(`harness: builder ${name} added no meshes`);
  built[name] = added;
  return out;
}

// main.js order. Christmas is forced on (main builds it Dec 1-Jan 2)
// so the harness covers it all year; the Low mergeStatic pass main
// runs between courtyard and keepers is exercised by audit.mjs --low.
step('house', () => buildHouse(scene, anim, snowables));
step('readingGarden', () => buildReadingGarden(scene, anim, snowables));
step('outdoors', () => buildOutdoors(scene, { quality: 'high', uniforms, snowables, anim }));
step('shops', () => buildShops(scene, snowables, anim));
step('town', () => buildTown(scene, anim));
step('cafeBakery', () => buildCafeBakery(scene, anim));
const xmas = step('christmas', () => buildChristmas(scene, anim));
const lib = step('grandLibrary', () => buildGrandLibrary(scene, anim, snowables, { christmas: true }));
const court = step('courtyard', () => buildLibraryCourtyard(scene, anim, snowables, { christmas: true }));
const keepers = step('keepers', () => buildKeepers(scene, anim));
const seasonal = step('seasonal', () => buildSeasonal(scene, anim, { clock: { year: 2026, month: 12, day: 25, hour: 12 } }));
const sky = step('sky', () => makeSky(scene, {}, snowables, 'high'));
const creature = step('creature', () => { const c = makeCreature(); scene.add(c.root); return c; });
const belongings = step('belongings', () => { const b = makeBelongings(scene); b.set(world); return b; });
step('renovation', () => { const r = makeRenovation(scene); r.set(world.reno); return r; });
step('grove', () => { const g = makeGrove(scene); g.set(world, Date.parse('2026-12-25T12:00:00Z')); return g; });

if (belongings.workState().error) throw new Error(`harness: belongings bench work failed: ${belongings.workState().error}`);
if (!(belongings.clickable.length >= 10)) {
  throw new Error(`harness: belongings produced only ${belongings.clickable.length} clickable objects; a guarded section likely failed silently`);
}

let meshes = 0, tris = 0, lights = 0;
scene.traverse((o) => {
  if (o.isMesh) {
    meshes += 1;
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
  }
  if (o.isLight) lights += 1;
});
console.log('kit version:', versions[0], 'three revision:', THREE.REVISION);
console.log('builders:', JSON.stringify(built));
console.log('library books:', lib.books, 'meshes:', lib.meshes, 'courtyard trees:', court.trees, 'courtyard meshes:', court.meshes);
console.log('scene meshes:', meshes, 'tris:', Math.round(tris), 'lights:', lights);
console.log('halo bulbs:', xmas.haloCount, 'bulb mats:', anim.bulbs.length,
  'halo mats:', anim.bulbHalos.length, 'flames:', anim.flames.length,
  'belongings clickable:', belongings.clickable.length);

// main.js frame-loop drives, verbatim shape, day + night
for (const night of [0, 1]) {
  anim.flames.forEach((f, i) => {
    const flick = 1 + Math.sin(i) * 0.07;
    f.light.intensity = (f.base ?? 4.2) * flick;
    f.flame.scale.set(0.8, 1.9 * flick, 0.8);
    if (f.halo) f.halo.material.opacity = (f.haloBase ?? 0.36) * flick;
  });
  for (const pane of anim.panes) pane.emissiveIntensity = 0.12 + night * 1.2;
  for (const bulb of anim.bulbs) bulb.emissiveIntensity = bulbEmissive(night);
  for (const halo of anim.bulbHalos) halo.opacity = haloOpacity(night);
  console.log(`night=${night} bulbEmissive=${anim.bulbs[0].emissiveIntensity.toFixed(2)}`,
    `haloOpacity=${anim.bulbHalos[0].opacity.toFixed(2)} paneMax=${(0.12 + night * 1.2).toFixed(2)}`);
}
for (const update of anim.updates) update(1.25, 0.016);

// keepers step away outside opening hours, come back inside them
keepers.setHour(3);
if (Object.values(keepers.figures).some((f) => f.visible)) throw new Error('harness: keepers visible at 03:00');
keepers.setHour(12);
if (!Object.values(keepers.figures).some((f) => f.visible)) throw new Error('harness: no keepers visible at 12:00');

// sky apply/update, day snow + night clear (snow-cover paths included)
for (const [weather, clock] of [
  [{ sky: 'snow', temp: -8, wind: 14, cloud: 90, snowDepth: 0.2, alerts: [] }, { year: 2026, month: 12, day: 25, hour: 12, minute: 0 }],
  [{ sky: 'clear', temp: 18, wind: 6, cloud: 10, snowDepth: 0, alerts: [] }, { year: 2026, month: 7, day: 15, hour: 23, minute: 0 }],
]) {
  const state = sky.apply(weather, clock);
  if (!Number.isFinite(state.night)) throw new Error('harness: sky.apply returned no night fraction');
  sky.update(2.5, 0.016);
}
belongings.update(2.5, 0.016, belongings.workInfo(), new THREE.Vector3(0, 1.6, 4));
void creature;

// Phase 3: seasonal + arc prop groups, every season shown in turn
for (const [month, day, want] of [[4, 20, 'spring'], [7, 15, 'summer'], [10, 6, 'autumn'], [1, 20, 'winter']]) {
  const out = seasonal.set({ clock: { year: 2026, month, day, hour: 12 }, weather: { temp: 10, snowDepth: 0, sky: 'clear' }, world: { storyArc: { id: 'festival-prep', chapter: 2, startedAt: '2026-06-01T00:00:00Z', chapterAt: '2026-06-01T00:00:00Z', chaptersDone: [0, 1] } } });
  if (out.shown !== want) throw new Error(`seasonal shown ${out.shown}, want ${want}`);
  if (!seasonal.groups[`season:${want}`].visible) throw new Error(`season group ${want} not visible`);
  if (!seasonal.groups['arc:festival-stalls'].visible) throw new Error('arc prop not visible');
}
console.log('seasonal meshes:', seasonal.meshes, 'groups:', Object.keys(seasonal.groups).length);
console.log('HARNESS CLEAN');
