// Audit (H7): per-builder + combined meshes/tris, low vs high, merge pass.
//
//   npm install --ignore-scripts   # three, pinned in package.json
//   npm run audit                  # full-detail numbers
//   npm run audit:low              # Low numbers + mergeStatic pass
//
// Cache-version handling: Node treats `kit.js?v=X`, `kit.js?v=Y` and
// bare `kit.js` as DIFFERENT module instances, each with its own LOW
// flag. This file used to import a stale kit version while the
// builders imported the current one, so setLowDetail(true) landed on
// a kit instance nothing else used and every --low number was wrong
// (full-detail geometry, merged). The current ?v= suffix is now read
// at runtime from site/js/main.js and used for kit AND every builder
// import, so all of them share the one kit instance the builders
// themselves import — and a site cache-version bump needs no edit
// here. Do not replace this with a literal version.
//
// The builder list mirrors main.js exactly, in order, including the
// builders main runs AFTER the Low mergeStatic pass (keepers,
// seasonal, sky, creature, belongings, renovation, grove): those are
// never merged in the real Low scene, so they are built after the
// merge here too, and the merge exclude-set is main's own (flames +
// halos, lamp glows, snow caps, snow-hidden meshes).
//
// Counts include every built mesh (hidden seasonal/arc groups too —
// that is the build/memory cost); TOTAL also reports visibleMeshes /
// visibleTris for the scene as set below (winter seasonal group,
// Christmas on, keepers at noon; sky.apply() deliberately not called,
// see the sky builder), which is closer to what a frame draws.
// Instanced meshes count once as a mesh and count x instances as tris.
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
  throw new Error(`audit: expected one uniform ?v= cache version in site/js/main.js, found ${versions.join(', ') || 'none'}`);
}
const V = `?v=${versions[0]}`;
const load = (name) => import(`./site/js/${name}.js${V}`);

const THREE = await import('three');
const low = process.argv.includes('--low');
const kit = await load('kit');
// Set before any builder runs, exactly like main.js: Low builds
// cheaper geometry from the first mesh.
kit.setLowDetail(low);
if (kit.lowDetail() !== low) throw new Error(`audit: kit LOW flag is ${kit.lowDetail()}, want ${low}`);

function stats(scene) {
  let meshes = 0, tris = 0, lights = 0, inst = 0, visibleMeshes = 0, visibleTris = 0;
  scene.traverse((o) => {
    if (o.isMesh) {
      meshes += 1;
      const g = o.geometry;
      const t = ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
      tris += t;
      if (o.isInstancedMesh) inst += 1;
      let visible = true;
      for (let p = o; p; p = p.parent) if (!p.visible) { visible = false; break; }
      if (visible) { visibleMeshes += 1; visibleTris += t; }
    }
    if (o.isLight) lights += 1;
  });
  return {
    meshes, tris: Math.round(tris), lights, inst,
    visibleMeshes, visibleTris: Math.round(visibleTris),
  };
}
const anim = { flames: [], lamps: [], night: [], panes: [], bulbs: [], bulbHalos: [], updates: [] };
const snow = { seasonal: [], ground: [], paths: [], canopy: [], foliage: [], pines: [], hide: [], mounds: [], roofs: [], caps: [] };

// Same deterministic world fixture as harness.mjs (see there): one of
// everything belongings.set() renders, so its cost is counted.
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

const house = await load('house');
const outdoors = await load('outdoors');
const shops = await load('shops');
const town = await load('town');
const cafe = await load('cafe');
const xmas = await load('christmas');
const lib = await load('grandLibrary');
const seasonalMod = await load('seasonal');
const skyMod = await load('sky');
const creature = await load('creature');
const belongingsMod = await load('belongings');
const renovationMod = await load('renovation');
const groveMod = await load('grove');

// main.js order, split where main runs the Low mergeStatic pass.
// Christmas is forced on (main: Dec 1-Jan 2) so numbers cover it
// all year, matching harness.mjs.
const preMergeBuilders = [
  ['house', (s) => house.buildHouse(s, anim, snow)],
  ['readingGarden', (s) => lib.buildReadingGarden(s, anim, snow)],
  ['outdoors', (s) => outdoors.buildOutdoors(s, { quality: low ? 'low' : 'high', uniforms: { uTime: { value: 0 }, uWind: { value: 0.1 } }, snowables: snow, anim })],
  ['shops', (s) => shops.buildShops(s, snow, anim)],
  ['town', (s) => town.buildTown(s, anim)],
  ['cafeBakery', (s) => cafe.buildCafeBakery(s, anim)],
  ['christmas', (s) => xmas.buildChristmas(s, anim)],
  ['grandLibrary', (s) => lib.buildGrandLibrary(s, anim, snow, { christmas: true })],
  ['courtyard', (s) => lib.buildLibraryCourtyard(s, anim, snow, { christmas: true })],
];
let keepers = null;
let seasonal = null;
const postMergeBuilders = [
  ['keepers', (s) => { keepers = cafe.buildKeepers(s, anim); keepers.setHour(12); }],
  ['seasonal', (s) => {
    seasonal = seasonalMod.buildSeasonal(s, anim, { clock: { year: 2026, month: 12, day: 25, hour: 12 } });
    seasonal.set({
      clock: { year: 2026, month: 12, day: 25, hour: 12 },
      weather: { temp: -8, snowDepth: 0.2, sky: 'snow' },
      world: { storyArc: { id: 'festival-prep', chapter: 2, startedAt: '2026-06-01T00:00:00Z', chapterAt: '2026-06-01T00:00:00Z', chaptersDone: [0, 1] } },
    });
  }],
  // makeSky only, no sky.apply(): apply() rewrites instanced leaf
  // counts on earlier builders, which would misattribute their tris
  // to sky and understate the built cost. harness.mjs exercises
  // apply()/update(); here sky is measured as built, like the rest.
  ['sky', (s) => { skyMod.makeSky(s, {}, snow, low ? 'low' : 'high'); }],
  ['creature', (s) => { const c = creature.makeCreature(); s.add(c.root); }],
  ['belongings', (s) => { const b = belongingsMod.makeBelongings(s); b.set(world); }],
  ['renovation', (s) => { const r = renovationMod.makeRenovation(s); r.set(world.reno); }],
  ['grove', (s) => { const g = groveMod.makeGrove(s); g.set(world, Date.parse('2026-12-25T12:00:00Z')); }],
];

const scene = new THREE.Scene();
console.log('kit version:', versions[0], 'three revision:', THREE.REVISION, 'lowDetail:', kit.lowDetail());
let prev = stats(scene);
function runBuilders(builders) {
  for (const [name, fn] of builders) {
    fn(scene);
    const now = stats(scene);
    const delta = { meshes: now.meshes - prev.meshes, tris: now.tris - prev.tris, lights: now.lights - prev.lights };
    if (!(delta.meshes > 0)) throw new Error(`audit: builder ${name} added no meshes`);
    console.log(name.padEnd(16), JSON.stringify(delta));
    prev = now;
  }
}
runBuilders(preMergeBuilders);
if (low) {
  // main.js's merge exclude-set, verbatim: flames and their halos,
  // lamp glows, snow caps and snow-hidden meshes stay unmerged
  // because they are animated or toggled.
  const exclude = new Set();
  for (const f of anim.flames) { if (f.flame) exclude.add(f.flame); if (f.halo) exclude.add(f.halo); }
  for (const l of anim.lamps) if (l.mesh) exclude.add(l.mesh);
  for (const c of snow.caps ?? []) exclude.add(c);
  for (const d of anim.doors) d.hinge?.traverse((o) => exclude.add(o));
  for (const h of snow.hide ?? []) if (h.mesh) exclude.add(h.mesh);
  const r = kit.mergeStatic(scene, exclude);
  prev = stats(scene);
  console.log('MERGE'.padEnd(16), JSON.stringify({ ...r, excluded: exclude.size }), 'AFTER-MERGE', JSON.stringify(prev));
}
runBuilders(postMergeBuilders);
console.log('TOTAL', low ? 'LOW' : 'HIGH', JSON.stringify(prev));
