// Audit HIGH H8/H9/H11 regression tests (2026-12-25 audit):
//  H8 seasonal/arc props collide (seasonalBlockers from prop data)
//  H9 Market Street power-pole blockers align with the visual poles
//     (single-source POWER_POLE_ROWS in townLayout.js)
//  H11 visitor + Follow collision use collision.js's spatial grid,
//     never a full blocker scan, with results identical to one
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

// seasonal.js imports three from the browser importmap (CDN) and
// kit.js with it; neither exists in node (audit H6 is separate).
// Stub just those two modules so the pure prop-data/blocker logic
// and buildSeasonal's group toggling can run here. Everything else
// (townLayout, phase3Data, nav, interiors) is the real code.
const dataUrl = (src) => `data:text/javascript,${encodeURIComponent(src)}`;
const threeStub = dataUrl(`
  export class Matrix4 { compose() {} }
  export class Quaternion { setFromEuler() {} }
  export class Euler { set() {} }
  export class Color { set() { this.r = 0; this.g = 0; this.b = 0; } }
  export class Vector3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }
  class Geo {
    constructor() { this.index = null; this.attributes = { position: { count: 3 } }; }
    applyMatrix4() {} setAttribute() {} deleteAttribute() {}
    toNonIndexed() { return this; }
  }
  export class BoxGeometry extends Geo {}
  export class CylinderGeometry extends Geo {}
  export class SphereGeometry extends Geo {}
  export class ConeGeometry extends Geo {}
  export class CircleGeometry extends Geo {}
  export class BufferAttribute { constructor(arr, n) { this.array = arr; this.itemSize = n; } }
  export class MeshStandardMaterial { constructor(opts) { Object.assign(this, opts); } }
  export class Mesh { constructor(geo, mat) { this.geometry = geo; this.material = mat; } }
  export class Group {
    constructor() { this.children = []; this.visible = true; }
    add(c) { this.children.push(c); }
  }
`);
const addonsStub = dataUrl('export const mergeGeometries = (geos) => geos[0] ?? {};');
const kitStub = dataUrl(`
  export function rng(seed = 1) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  export const lowDetail = () => false;
`);
register(dataUrl(`
  const three = ${JSON.stringify(threeStub)};
  const addons = ${JSON.stringify(addonsStub)};
  const kit = ${JSON.stringify(kitStub)};
  export async function resolve(specifier, context, next) {
    if (specifier === 'three') return { url: three, shortCircuit: true };
    if (specifier.startsWith('three/addons/')) return { url: addons, shortCircuit: true };
    if (specifier.includes('/kit.js')) return { url: kit, shortCircuit: true };
    return next(specifier, context);
  }
`));

const { seasonalBlockers, buildSeasonal, ARC_PROPS } = await import('../site/js/seasonal.js');
const { POWER_POLE_ROWS, POWER_POLES, townBlockers, MARKET_Z, MAIN_Z } =
  await import('../site/js/townLayout.js');
const { createVisitor, resolveCollisions, stepVisitor, BODY_R, EYE, BOUNDS } =
  await import('../site/js/firstPerson.js');
const { segmentBlockerT, clearShot, framingFor } = await import('../site/js/followCam.js');
const { noodleClear, noodleIntersections, nearBlockers, segmentBlockers } =
  await import('../site/js/collision.js');
const { SPOTS, NODES, makeWalker } = await import('../site/js/nav.js');
const { BUILDINGS } = await import('../site/js/interiors.js');
const { christmasBlockers } = await import('../site/js/christmasData.js');
const { grandLibraryBlockers } = await import('../site/js/grandLibraryData.js');
const { bridgeBlockers } = await import('../site/js/crossings.js');
const { giftBlockers } = await import('../site/js/giftSpots.js');
const { keeperBlockers } = await import('../site/js/townLifeData.js');

// the static collision world main.js assembles, before seasonal props
const BASE_BLOCKERS = [
  ...BUILDINGS.flatMap((b) => b.blockers),
  ...bridgeBlockers(), ...giftBlockers(), ...keeperBlockers(),
  ...christmasBlockers(), grandLibraryBlockers({ christmas: true }).at(-1),
];
const names = (boxes) => boxes.map((b) => b.name);
const count = (boxes, name) => boxes.filter((b) => b.name === name).length;

// ---- H9: pole blockers align with visual poles --------------------

test('H9: power pole rows are the visual rows (Main x=17.., Market x=24..)', () => {
  assert.equal(POWER_POLE_ROWS.length, 2);
  const [main, market] = POWER_POLE_ROWS;
  assert.equal(main.z, MAIN_Z - 6.9);
  assert.deepEqual(main.xs, Array.from({ length: 19 }, (_, i) => 17 + i * 13));
  assert.equal(market.z, MARKET_Z + 6.9);
  assert.deepEqual(market.xs, Array.from({ length: 18 }, (_, i) => 24 + i * 13));
});

test('H9: pole blocker centres equal POWER_POLES exactly, no 7 m offset', () => {
  const poles = townBlockers().filter((b) => b.name === 'power pole');
  assert.deepEqual(
    poles.map((b) => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 })),
    POWER_POLES,
  );
  // the old invisible wall west of the first Market pole is gone,
  // and the visual pole itself now collides
  assert.ok(!poles.some((b) => Math.abs((b.x0 + b.x1) / 2 - 17) < 0.01
    && Math.abs((b.z0 + b.z1) / 2 - (MARKET_Z + 6.9)) < 0.01));
  const atPole = createVisitor(24, MARKET_Z + 6.9, 0);
  resolveCollisions(atPole, poles, 0);
  assert.ok(Math.hypot(atPole.x - 24, atPole.z - (MARKET_Z + 6.9)) > 0.3,
    'visitor is pushed out of the visual Market pole');
  const atOldWall = createVisitor(17, MARKET_Z + 6.9, 0);
  resolveCollisions(atOldWall, poles, 0);
  assert.deepEqual([atOldWall.x, atOldWall.z], [17, MARKET_Z + 6.9],
    'no invisible wall where the offset blocker used to stand');
});

test('H9: town.js builds poles from the single-source rows, no hand-copied starts', () => {
  const town = readFileSync(new URL('../site/js/town.js', import.meta.url), 'utf8');
  assert.match(town, /POWER_POLE_ROWS/);
  assert.match(town, /for \(const \{ z, xs \} of POWER_POLE_ROWS\) poleRow\(z, xs\)/);
  assert.doesNotMatch(town, /poleRow\((MAIN_Z|MARKET_Z)/);
});

// ---- H8: seasonal/arc blockers ------------------------------------

test('H8: every season exports blockers for its solid props', () => {
  assert.deepEqual(names(seasonalBlockers('spring')),
    ['budding shrub', 'budding shrub', 'budding shrub', 'budding shrub']);
  const summer = seasonalBlockers('summer');
  assert.equal(count(summer, 'parasol pole'), 9);
  assert.equal(count(summer, 'flower planter'), 4);
  assert.equal(count(summer, 'picnic basket'), 3);
  const autumn = seasonalBlockers('autumn');
  assert.equal(count(autumn, 'pumpkin crate'), 9);
  assert.equal(count(autumn, 'hay bale'), 2);
  const winter = seasonalBlockers('winter');
  assert.equal(count(winter, 'snowbank'), 5);
  assert.equal(count(winter, 'snowman'), 1);
  for (const boxes of [summer, autumn, winter]) {
    for (const b of boxes) {
      assert.ok(b.x0 < b.x1 && b.y0 < b.y1 && b.z0 < b.z1, `sane box ${b.name}`);
    }
  }
});

test('H8: every arc prop exports blockers (bunting overhead: none)', () => {
  const expected = {
    'seed-catalogue': 1, 'book-stack': 1, 'seed-trays': 3, 'green-shoots': 3,
    'garden-rows': 3, 'reading-lamp': 1, bunting: 0, 'festival-stalls': 3,
    'harvest-crates': 3, 'harvest-loaves': 3, 'kindness-parcels': 5,
  };
  for (const prop of ARC_PROPS) {
    const boxes = seasonalBlockers({ shown: null, arcProp: prop });
    assert.equal(boxes.length, expected[prop], `${prop} blocker count`);
  }
  assert.deepEqual(seasonalBlockers({ shown: null, arcProp: null }), []);
  assert.deepEqual(seasonalBlockers({}), []);
  assert.deepEqual(seasonalBlockers(null), []);
  assert.deepEqual(seasonalBlockers({ season: 'nope', arcProp: 'nope' }), []);
});

test('H8: state forms agree — string, shown/arcProp, season object, clock+world', () => {
  const winter = seasonalBlockers('winter');
  assert.deepEqual(seasonalBlockers({ season: 'winter' }), winter);
  assert.deepEqual(seasonalBlockers({ shown: 'winter', arcProp: null }), winter);
  assert.deepEqual(
    seasonalBlockers({ clock: { year: 2027, month: 1, day: 20, hour: 12 } }), winter);
  // shoulder: outgoing season shows (and collides) until blend >= 0.5
  const shoulder = { id: 'spring', from: 'winter', to: 'spring', shoulder: true, blend: 0.2 };
  assert.deepEqual(seasonalBlockers({ season: shoulder }), winter);
  assert.deepEqual(seasonalBlockers({ season: { ...shoulder, blend: 0.8 } }),
    seasonalBlockers('spring'));
  // clock + world arc derivation, as main.refresh would pass it
  const festival = seasonalBlockers({
    clock: { year: 2026, month: 7, day: 15, hour: 12 },
    world: { storyArc: { id: 'festival-prep', chapter: 2 } },
  });
  assert.equal(count(festival, 'parasol pole'), 9);
  assert.equal(count(festival, 'festival stall'), 3);
  assert.equal(count(festival, 'snowbank'), 0);
  // explicit nulls from set() mean "hidden": no derivation overrides them
  assert.deepEqual(seasonalBlockers({
    shown: null, arcProp: null,
    clock: { year: 2027, month: 1, day: 20, hour: 12 },
    world: { storyArc: { id: 'festival-prep', chapter: 2 } },
  }), []);
});

test('H8: buildSeasonal.set state drives blockers for the visible groups', () => {
  const scene = { children: [], add(c) { this.children.push(c); } };
  const seasonal = buildSeasonal(scene, {}, { clock: { year: 2027, month: 1, day: 20, hour: 12 } });
  let state = seasonal.set({ clock: { year: 2027, month: 1, day: 20, hour: 12 }, world: null });
  assert.equal(state.shown, 'winter');
  assert.equal(seasonal.groups['season:winter'].visible, true);
  assert.equal(count(seasonalBlockers(state), 'snowbank'), 5);
  state = seasonal.set({
    clock: { year: 2026, month: 7, day: 15, hour: 12 },
    world: { storyArc: { id: 'festival-prep', chapter: 3 } },
  });
  assert.equal(state.shown, 'summer');
  assert.equal(state.arcProp, 'festival-stalls');
  assert.equal(seasonal.groups['season:winter'].visible, false);
  assert.equal(seasonal.groups['arc:festival-stalls'].visible, true);
  const boxes = seasonalBlockers(state);
  assert.equal(count(boxes, 'festival stall'), 3);
  assert.equal(count(boxes, 'snowbank'), 0, 'hidden season does not collide');
});

test('H8: visitor and Noodle collide with the props, clear beside them', () => {
  const winter = seasonalBlockers('winter');
  assert.equal(noodleClear(77, 0, 37.5, winter), false, 'snowbank centre is solid');
  assert.equal(noodleClear(74, 0, 36.85, winter), true, 'plaza entrance node stays clear');
  assert.equal(noodleClear(215, 0, 76, winter), false, 'snowman is solid');
  assert.equal(noodleClear(74, 0, 34, winter), true, 'clear of the snowbank');
  const festival = seasonalBlockers({ shown: 'summer', arcProp: 'festival-stalls' });
  assert.equal(noodleClear(76, 0, 40.5, festival), false, 'festival stall is solid');
  const autumn = seasonalBlockers('autumn');
  assert.equal(noodleClear(63.2, 0, 92.2, autumn), false, 'pumpkin crate is solid');
  assert.equal(noodleClear(212.5, 0, 87, autumn), false, 'hay bale is solid');
  // visitor walking south into a festival stall stops at its face
  const v = createVisitor(76, 38.6, Math.PI); // yaw PI faces +z (south)
  for (let i = 0; i < 180; i += 1) stepVisitor(v, { forward: 1 }, 1 / 60, festival, 0);
  assert.ok(v.z < 40.5 - 0.85, `stopped north of the stall (z=${v.z.toFixed(2)})`);
  assert.ok(v.z > 38.6, 'but did walk up to it');
  // visitor walking into a parasol pole is stopped by the pole
  const pole = festival.find((b) => b.name === 'parasol pole');
  const px = (pole.x0 + pole.x1) / 2; const pz = (pole.z0 + pole.z1) / 2;
  const w = createVisitor(px, pz - 2, Math.PI);
  for (let i = 0; i < 180; i += 1) stepVisitor(w, { forward: 1 }, 1 / 60, [pole], 0);
  assert.ok(w.z < pz, `stopped at the parasol pole (z=${w.z.toFixed(2)} < ${pz})`);
});

test('H8: no activity spot stands inside a seasonal/arc blocker', () => {
  const supportOf = (name, spot) => spot.supportY
    ?? (spot.seated || name === 'sleep' ? spot.pos[1] : null);
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    for (const arcProp of [null, ...ARC_PROPS]) {
      const boxes = seasonalBlockers({ shown: season, arcProp });
      for (const [name, spot] of Object.entries(SPOTS)) {
        const hits = noodleIntersections(spot.pos[0], spot.pos[1], spot.pos[2], boxes, {
          face: spot.face, supportY: supportOf(name, spot), lying: name === 'sleep',
        });
        assert.deepEqual(hits.map((h) => `${h.part}:${h.blocker.name}`), [],
          `${name} clear in ${season}/${arcProp ?? 'no arc'}`);
      }
    }
  }
});

test('H8: no nav node stands inside a seasonal/arc blocker', () => {
  // a node inside a prop is a stuck walker: he can never arrive at
  // a point collision pushes him out of (the plazaN snowbank, H8)
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    for (const arcProp of [null, ...ARC_PROPS]) {
      const boxes = seasonalBlockers({ shown: season, arcProp });
      for (const [name, n] of Object.entries(NODES)) {
        const y = n[2] ?? (name.startsWith('lib') || ['timberIn', 'seedIn', 'inkIn'].includes(name)
          ? 0.22 : ['cafeIn', 'bakeryIn'].includes(name) ? 0.12 : 0);
        const hits = noodleIntersections(n[0], y, n[1], boxes)
          .filter((h) => h.depth > 0.05);
        assert.deepEqual(hits.map((h) => `${h.part}:${h.blocker.name}`), [],
          `node ${name} clear in ${season}/${arcProp ?? 'no arc'}`);
      }
    }
  }
});

test('H8: Noodle still reaches the plaza through snowbanks and festival stalls', () => {
  const fakeCreature = () => ({
    root: {
      position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
      rotation: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    },
  });
  for (const state of [
    { shown: 'winter', arcProp: null },
    { shown: 'summer', arcProp: 'festival-stalls' },
  ]) {
    const boxes = [...BASE_BLOCKERS, ...seasonalBlockers(state)];
    const creature = fakeCreature();
    const walker = makeWalker(creature, { blockers: () => boxes });
    walker.teleport('townGate');
    walker.go('townPlaza');
    let t = 0;
    while (walker.walking && t < 180) {
      walker.update(1 / 30);
      t += 1 / 30;
      const p = creature.root.position;
      const deep = noodleIntersections(p.x, p.y, p.z, boxes,
        { face: creature.root.rotation.y }).filter((h) => h.depth > 0.16);
      assert.deepEqual(deep.map((h) => `${h.part}:${h.blocker.name ?? ''}`), [],
        `${state.shown}/${state.arcProp} deep hit at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
    }
    assert.ok(!walker.walking, `arrives in ${state.shown}/${state.arcProp}`);
    assert.equal(walker.target, 'townPlaza');
  }
});

// ---- H11: grid-backed visitor/Follow, identical to full scan ------

const seeded = (seed) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
function randomBlockers(rnd, n) {
  const boxes = [];
  for (let i = 0; i < n; i += 1) {
    const x = -20 + rnd() * 160; const z = -10 + rnd() * 110;
    const w = 0.1 + rnd() * 6; const d = 0.1 + rnd() * 6;
    const y0 = rnd() < 0.2 ? 2 + rnd() * 3 : 0;
    boxes.push({
      name: `b${i}`, x0: x - w / 2, x1: x + w / 2, y0, y1: y0 + 0.3 + rnd() * 4,
      z0: z - d / 2, z1: z + d / 2,
    });
  }
  // one huge box (grid "big" always-check path) and cell-boundary boxes
  boxes.push({ name: 'huge', x0: -100, x1: 100, y0: 5, y1: 6, z0: -100, z1: 100 });
  boxes.push({ name: 'edge', x0: 4, x1: 8, y0: 0, y1: 3, z0: 4, z1: 8 });
  return boxes;
}
// the pre-H11 full-scan algorithms, as the equivalence oracle
function resolveBrute(v, blockers, groundY = 0) {
  const lo = groundY + 0.25;
  const hi = groundY + EYE + 0.05;
  for (let pass = 0; pass < 8; pass += 1) {
    let moved = false;
    for (const b of blockers) {
      if (b.y1 <= lo || b.y0 >= hi) continue;
      const x0 = b.x0 - BODY_R; const x1 = b.x1 + BODY_R;
      const z0 = b.z0 - BODY_R; const z1 = b.z1 + BODY_R;
      if (v.x <= x0 || v.x >= x1 || v.z <= z0 || v.z >= z1) continue;
      const pushW = v.x - x0; const pushE = x1 - v.x;
      const pushN = v.z - z0; const pushS = z1 - v.z;
      const m = Math.min(pushW, pushE, pushN, pushS);
      if (m === pushW) v.x = x0;
      else if (m === pushE) v.x = x1;
      else if (m === pushN) v.z = z0;
      else v.z = z1;
      moved = true;
    }
    if (!moved) break;
  }
  v.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, v.x));
  v.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, v.z));
  return v;
}
function segmentBrute(a, b, blockers, margin) {
  let best = null;
  for (const box of blockers) {
    let t0 = 0; let t1 = 1; let ok = true;
    for (const axis of ['x', 'y', 'z']) {
      const lo = box[`${axis}0`] - margin;
      const hi = box[`${axis}1`] + margin;
      const d = b[axis] - a[axis];
      if (Math.abs(d) < 1e-9) {
        if (a[axis] < lo || a[axis] > hi) { ok = false; break; }
      } else {
        let ta = (lo - a[axis]) / d;
        let tb = (hi - a[axis]) / d;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        if (t0 > t1) { ok = false; break; }
      }
    }
    if (ok && t0 > 0.02 && t0 <= 1 && (best === null || t0 < best)) best = t0;
  }
  return best;
}

test('H11: grid resolveCollisions matches the full scan on random worlds', () => {
  const rnd = seeded(20261225);
  for (let trial = 0; trial < 6; trial += 1) {
    const boxes = randomBlockers(rnd, 400);
    for (let i = 0; i < 120; i += 1) {
      const x = -15 + rnd() * 150; const z = -5 + rnd() * 100;
      const a = resolveCollisions(createVisitor(x, z, 0), boxes, 0);
      const b = resolveBrute(createVisitor(x, z, 0), boxes, 0);
      assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9,
        `trial ${trial} at ${x.toFixed(2)},${z.toFixed(2)}: grid ${a.x},${a.z} vs scan ${b.x},${b.z}`);
    }
  }
  // and on the real collision world, every teleport-ish plaza point
  const real = [...BASE_BLOCKERS, ...seasonalBlockers({ shown: 'winter', arcProp: 'festival-stalls' })];
  for (let x = 60; x <= 90; x += 2.5) {
    for (let z = 34; z <= 56; z += 2.5) {
      const a = resolveCollisions(createVisitor(x, z, 0), real, 0);
      const b = resolveBrute(createVisitor(x, z, 0), real, 0);
      assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9,
        `plaza ${x},${z}: grid ${a.x},${a.z} vs scan ${b.x},${b.z}`);
    }
  }
});

test('H11: grid segmentBlockerT matches the full scan on random segments', () => {
  const rnd = seeded(777);
  for (let trial = 0; trial < 6; trial += 1) {
    const boxes = randomBlockers(rnd, 400);
    for (let i = 0; i < 150; i += 1) {
      const a = { x: -10 + rnd() * 140, y: rnd() * 3, z: rnd() * 90 };
      const b = { x: a.x + (rnd() - 0.5) * 12, y: rnd() * 3, z: a.z + (rnd() - 0.5) * 12 };
      const margin = [0, 0.4, 1][i % 3];
      assert.equal(segmentBlockerT(a, b, boxes, margin), segmentBrute(a, b, boxes, margin),
        `trial ${trial} segment ${i} margin ${margin}`);
    }
  }
});

test('H11: near/segment candidates are small subsets, in original order', () => {
  const boxes = [...BASE_BLOCKERS, ...seasonalBlockers('winter')];
  assert.ok(boxes.length > 800, `${boxes.length} real blockers`);
  const near = nearBlockers(boxes, 74, 44, 1.2);
  assert.ok(near.length < 40, `${near.length} near candidates`);
  const seg = segmentBlockers(boxes, { x: 74, y: 2, z: 44 }, { x: 70, y: 2, z: 40 }, 0.4);
  assert.ok(seg.length < 60, `${seg.length} segment candidates`);
  const idx = near.map((b) => boxes.indexOf(b));
  assert.deepEqual(idx, [...idx].sort((p, q) => p - q), 'original order preserved');
});

test('H11: no full scans — blocker accesses stay tiny after grid warm-up', () => {
  const rnd = seeded(42);
  const far = [];
  for (let i = 0; i < 3000; i += 1) {
    const x = 400 + rnd() * 400; const z = 400 + rnd() * 400;
    far.push({ name: 'far', x0: x, x1: x + 2, y0: 0, y1: 3, z0: z, z1: z + 2 });
  }
  const wall = { name: 'wall', x0: 73, x1: 75, y0: 0, y1: 3, z0: 43.8, z1: 44.2 };
  const backing = [...far, wall];
  let accesses = 0;
  const counted = new Proxy(backing, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && /^\d+$/.test(prop)) accesses += 1;
      return Reflect.get(target, prop, receiver);
    },
  });
  // warm the grid (one O(n) build, cached by array identity)
  resolveCollisions(createVisitor(74, 42, 0), counted, 0);
  accesses = 0;
  const v = createVisitor(74, 42, Math.PI);
  stepVisitor(v, { forward: 1 }, 0.25, counted, 0); // worst-case dt: 7 substeps x2 resolves
  assert.ok(accesses < 100, `stepVisitor touched ${accesses} of ${backing.length} blockers`);
  accesses = 0;
  const shot = clearShot({ x: 74, y: 0, z: 42 }, 0, framingFor({ group: 'town' }),
    0, 0, counted, 1.6, null); // up to 14 swing candidates
  assert.ok(shot.want, 'shot computed');
  assert.ok(accesses < 300, `clearShot touched ${accesses} of ${backing.length} blockers`);
});

test('H11: grid rebuilds on length change; seasonal array swap re-collides', () => {
  const boxes = [{ name: 'far', x0: 200, x1: 202, y0: 0, y1: 3, z0: 200, z1: 202 }];
  const v = createVisitor(77, 37.5, 0);
  resolveCollisions(v, boxes, 0);
  assert.deepEqual([v.x, v.z], [77, 37.5]);
  boxes.push(...seasonalBlockers('winter')); // length change: grid must rebuild
  resolveCollisions(v, boxes, 0);
  assert.ok(Math.hypot(v.x - 77, v.z - 37.5) > 0.5, 'pushed out of the added snowbank');
  // the main.js pattern: a fresh array per shown group
  const inWinter = resolveCollisions(createVisitor(77, 37.5, 0),
    [...BASE_BLOCKERS, ...seasonalBlockers('winter')], 0);
  const inSummer = resolveCollisions(createVisitor(77, 37.5, 0),
    seasonalBlockers('summer'), 0);
  assert.ok(Math.hypot(inWinter.x - 77, inWinter.z - 37.5) > 0.5, 'snowbank collides in winter');
  assert.deepEqual([inSummer.x, inSummer.z], [77, 37.5], 'and is gone in summer');
});
