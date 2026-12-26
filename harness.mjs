// Headless harness: real three.js, builder path + frame-loop drives.
globalThis.document = {
  createElement: () => ({
    width: 0, height: 0,
    getContext: () => new Proxy({}, {
      get: (t, k) => (k === 'createRadialGradient' || k === 'createLinearGradient')
        ? () => ({ addColorStop() {} })
        : k === 'measureText' ? () => ({ width: 10 })
        : (typeof k === 'string' ? (() => {}) : undefined),
      set: () => true,
    }),
  }),
};
globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null, setItem() {} };

const THREE = await import('three');
const { buildChristmas } = await import('./site/js/christmas.js');
const { buildGrandLibrary, buildLibraryCourtyard } = await import('./site/js/grandLibrary.js');
const { buildTown } = await import('./site/js/town.js');
const { bulbEmissive, haloOpacity } = await import('./site/js/christmasData.js');
const { buildSeasonal } = await import('./site/js/seasonal.js');

const scene = new THREE.Scene();
const anim = { flames: [], lamps: [], night: [], panes: [], bulbs: [], bulbHalos: [], updates: [] };
const snowables = { seasonal: [], ground: [], paths: [], canopy: [], foliage: [], pines: [], hide: [], mounds: [], roofs: [], caps: [] };
const xmas = buildChristmas(scene, anim);
buildTown(scene, anim);
const lib = buildGrandLibrary(scene, anim, snowables, { christmas: true });
const court = buildLibraryCourtyard(scene, anim, snowables, { christmas: true });
let meshes=0, tris=0, lights=0;
scene.traverse(o=>{ if(o.isMesh){meshes++; const g=o.geometry; tris += (g.index?g.index.count:g.attributes.position.count)/3 * (o.isInstancedMesh?o.count:1);} if(o.isLight) lights++; });
console.log('library books:', lib.books, 'meshes:', lib.meshes, 'courtyard trees:', court.trees, 'courtyard meshes:', court.meshes);
console.log('scene meshes:', meshes, 'tris:', Math.round(tris), 'lights:', lights);
console.log('halo bulbs:', xmas.haloCount, 'bulb mats:', anim.bulbs.length,
  'halo mats:', anim.bulbHalos.length, 'flames:', anim.flames.length);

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
// Phase 3: seasonal + arc prop groups, every season shown in turn
const seasonal = buildSeasonal(scene, anim, { clock: { year: 2026, month: 12, day: 25, hour: 12 } });
for (const [month, day, want] of [[4, 20, 'spring'], [7, 15, 'summer'], [10, 6, 'autumn'], [1, 20, 'winter']]) {
  const out = seasonal.set({ clock: { year: 2026, month, day, hour: 12 }, weather: { temp: 10, snowDepth: 0, sky: 'clear' }, world: { storyArc: { id: 'festival-prep', chapter: 2, startedAt: '2026-06-01T00:00:00Z', chapterAt: '2026-06-01T00:00:00Z', chaptersDone: [0, 1] } } });
  if (out.shown !== want) throw new Error(`seasonal shown ${out.shown}, want ${want}`);
  if (!seasonal.groups[`season:${want}`].visible) throw new Error(`season group ${want} not visible`);
  if (!seasonal.groups['arc:festival-stalls'].visible) throw new Error('arc prop not visible');
}
console.log('seasonal meshes:', seasonal.meshes, 'groups:', Object.keys(seasonal.groups).length);
console.log('HARNESS CLEAN');
