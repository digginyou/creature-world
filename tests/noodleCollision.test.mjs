// Dec 25: Noodle's runtime collision — body capsule + head sphere
// against every blocker, sliding, substepped, steering, stuck
// recovery. He used to walk the nav graph with no collision at
// all and his head halfway disappeared into things.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NOODLE_BODY, NOODLE_HEAD, noodleIntersections, noodleClear,
  stepNoodle, resolveNoodle, legClear, steerWaypoint, nearestClear,
} from '../site/js/collision.js';
import { SPOTS, NODES, makeWalker } from '../site/js/nav.js';
import { BUILDINGS } from '../site/js/interiors.js';
import { christmasBlockers } from '../site/js/christmasData.js';
import { grandLibraryBlockers } from '../site/js/grandLibraryData.js';
import { bridgeBlockers } from '../site/js/crossings.js';
import { giftBlockers } from '../site/js/giftSpots.js';
import { keeperBlockers } from '../site/js/townLifeData.js';

const BLOCKERS = [
  ...BUILDINGS.flatMap((b) => b.blockers),
  ...christmasBlockers(),
  grandLibraryBlockers({ christmas: true }).at(-1),
  ...bridgeBlockers(), ...giftBlockers(), ...keeperBlockers(),
];
const fakeCreature = () => ({
  root: {
    position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    rotation: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
  },
});
const supportOf = (name, spot) => spot.supportY
  ?? (spot.seated || name === 'sleep' ? spot.pos[1] : null);

test('collision world covers town, library, shops, café, cottage, trees, signs, lamps, gifts, keepers', () => {
  assert.ok(BLOCKERS.length > 800, `${BLOCKERS.length} blockers`);
  for (const name of ['street lamp', 'parked car', 'power pole', 'gift', 'bed', 'workbench']) {
    assert.ok(BLOCKERS.some((b) => b.name === name), `blocker: ${name}`);
  }
  assert.ok(BLOCKERS.some((b) => b.name?.startsWith('keeper ')), 'keeper blockers');
  assert.ok(NOODLE_HEAD.radius > NOODLE_BODY.radius, 'head is the wide part');
  assert.ok(NOODLE_HEAD.centreY > 1.1, 'head centre above his torso');
});

test('every activity spot is body+head clear (support furniture exempt, sleep lying)', () => {
  for (const [name, spot] of Object.entries(SPOTS)) {
    const hits = noodleIntersections(spot.pos[0], spot.pos[1], spot.pos[2], BLOCKERS, {
      face: spot.face, supportY: supportOf(name, spot), lying: name === 'sleep',
    }).filter((h) => !(name === 'sleep' && h.part === 'body')); // lying on the bed
    assert.deepEqual(hits.map((h) => `${h.part}:${h.blocker.name ?? ''}`), [], `${name} spot clear`);
  }
});

test('sliding: pressing diagonally into a wall slides along it, never through', () => {
  const wall = [{ x0: -5, x1: 5, y0: 0, y1: 3, z0: -0.2, z1: 0 }];
  const p = { x: 0, y: 0, z: 1 };
  for (let i = 0; i < 60; i += 1) stepNoodle(p, 0.05, -0.05, wall, { face: Math.PI });
  assert.ok(p.z > 0.3, `stopped by the wall (z=${p.z.toFixed(2)})`);
  assert.ok(p.x > 1.5, `slid along it (x=${p.x.toFixed(2)})`);
  assert.ok(noodleClear(p.x, p.y, p.z, wall));
});

test('no tunnelling at low fps: one huge step cannot cross a thin rail', () => {
  const rail = [{ x0: -5, x1: 5, y0: 0, y1: 1.1, z0: -0.05, z1: 0.05 }];
  const p = { x: 0, y: 0, z: 1.2 };
  stepNoodle(p, 0, -2.4, rail, { face: Math.PI }); // a 1-second frame at full speed
  assert.ok(p.z > 0.2, `rail held (z=${p.z.toFixed(2)})`);
});

test('head sphere: a shelf at head height blocks him even when his body fits under', () => {
  const shelf = [{ x0: -2, x1: 2, y0: 1.15, y1: 2.2, z0: -0.3, z1: 0 }];
  const p = { x: 0, y: 0, z: 1 };
  for (let i = 0; i < 40; i += 1) stepNoodle(p, 0, -0.05, shelf, { face: Math.PI });
  assert.ok(p.z > 0.35, `head stopped him (z=${p.z.toFixed(2)})`);
  assert.ok(noodleClear(p.x, p.y, p.z, shelf));
});

test('resolve pushes him out of furniture he was placed inside', () => {
  const table = [{ x0: -1, x1: 1, y0: 0, y1: 0.95, z0: -0.5, z1: 0.5 }];
  const p = { x: 0.2, y: 0, z: 0.1 };
  resolveNoodle(p, table);
  assert.ok(noodleClear(p.x, p.y, p.z, table), 'pushed clear');
});

test('steering: blocked leg detours around, clear leg needs none, never off a loft edge', () => {
  const box = [{ x0: -0.5, x1: 0.5, y0: 0, y1: 2, z0: -0.5, z1: 0.5 }];
  assert.equal(steerWaypoint([-3, 0, 0], [-1.5, 0, 0], box), null);
  const wp = steerWaypoint([-3, 0, 0], [3, 0, 0], box);
  assert.ok(wp, 'detour found');
  assert.ok(legClear([-3, 0, 0], wp, box) && legClear(wp, [3, 0, 0], box));
  // loft: a detour south of the rail (into air) must be rejected
  const loft = [
    { x0: 120, x1: 148, y0: 3.5, y1: 3.77, z0: 36, z1: 44.2 }, // slab
    { x0: 120, x1: 148, y0: 3.82, y1: 4.87, z0: 44.2, z1: 44.5 }, // rail
    { x0: 124, x1: 124.4, y0: 3.82, y1: 6.7, z0: 38.1, z1: 43.4 }, // stack
  ];
  const wp2 = steerWaypoint([123.05, 3.82, 43.3], [125.8, 3.82, 43.3], loft);
  if (wp2) assert.ok(wp2[2] <= 44.2, `detour stays on the slab (z=${wp2[2]})`);
});

test('nearestClear finds floor beside furniture, not inside it', () => {
  const clear = nearestClear(-7.25, 0, -5.98, BLOCKERS, { maxR: 2.2 }); // middle of the bed
  assert.ok(clear && noodleClear(clear[0], clear[1], clear[2], BLOCKERS));
});

test('walk simulation: spot-to-spot across all zones, zero deep intersections, always arrives', () => {
  const names = Object.keys(SPOTS);
  for (let i = 0; i < names.length; i += 1) {
    const a = names[i];
    const b = names[(i + 7) % names.length];
    const creature = fakeCreature();
    const walker = makeWalker(creature, { blockers: BLOCKERS });
    walker.teleport(a);
    walker.go(b);
    let t = 0;
    while (walker.walking && t < 300) {
      walker.update(1 / 30);
      t += 1 / 30;
      const p = creature.root.position;
      // seat/climb transitions may brush his support; nothing may
      // swallow him (depth beyond a brush = walking through)
      const deep = noodleIntersections(p.x, p.y, p.z, BLOCKERS, { face: creature.root.rotation.y })
        .filter((h) => h.depth > 0.16 && h.blocker.y1 > Math.max(p.y, supportOf(a, SPOTS[a]) ?? 0, supportOf(b, SPOTS[b]) ?? 0) + 0.38); // not his seat/support
      assert.deepEqual(deep.map((h) => `${h.part}:${h.blocker.name ?? ''}:${h.depth.toFixed(2)}`), [],
        `${a} -> ${b} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
    }
    assert.ok(!walker.walking, `${a} -> ${b} arrives`);
    assert.equal(walker.target, b);
  }
});

test('random walks: seeded spot hops never end inside anything', () => {
  let seed = 42;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const names = Object.keys(SPOTS);
  const creature = fakeCreature();
  const walker = makeWalker(creature, { blockers: BLOCKERS });
  walker.teleport('home');
  for (let hop = 0; hop < 14; hop += 1) {
    const dest = names[Math.floor(rnd() * names.length)];
    walker.go(dest);
    let t = 0;
    while (walker.walking && t < 300) { walker.update(1 / 20); t += 1 / 20; }
    assert.ok(!walker.walking, `hop to ${dest} arrives`);
    const p = creature.root.position;
    const spot = SPOTS[dest];
    const hits = noodleIntersections(p.x, p.y, p.z, BLOCKERS, {
      face: spot.face, supportY: supportOf(dest, spot), lying: dest === 'sleep',
    }).filter((h) => !(dest === 'sleep' && h.part === 'body'));
    assert.deepEqual(hits, [], `settled clear at ${dest}`);
  }
});

test('nav nodes stand clear at their floor height', () => {
  for (const [name, n] of Object.entries(NODES)) {
    const y = n[2] ?? (name.startsWith('lib') || ['timberIn', 'seedIn', 'inkIn'].includes(name)
      ? 0.22 : ['cafeIn', 'bakeryIn'].includes(name) ? 0.12 : 0);
    const hits = noodleIntersections(n[0], y, n[1], BLOCKERS)
      .filter((h) => h.depth > 0.05);
    assert.deepEqual(hits.map((h) => `${h.part}:${h.blocker.name ?? ''}`), [], `node ${name} clear`);
  }
});
