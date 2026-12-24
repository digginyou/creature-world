// Dec 23 user report: "still trees in the streets and the creek
// doesn't have a bridge where it's needed." The wild treelines
// predate Winterpeg and were never excluded from it (14 trunks in
// Main Street, 8 in the x=38 cross street), and the park path
// crosses the creek twice with only one span, whose deck Explore
// feet ignored. These tests pin both fixes with the same numbers
// the page plants and walks on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { streetRects, clearOfTown, TOWN_CLEAR } from '../site/js/townLayout.js';
import { BRIDGES, deckHeight, deckLift, bridgeBlockers, curveSamples, PATH, STREAM } from '../site/js/crossings.js';

// kit.js rng, replicated: the treelines draw from their own stream
function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (a, b, r) => a + (b - a) * r();
const inRect = (x, z, r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
const rectDist = (x, z, r) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));

// the southern + eastern treelines exactly as outdoors.js draws them
// (high quality), with the town exclusion addTree now applies
function treelines() {
  const RT = rng(90210);
  const r = (a, b) => between(a, b, RT);
  const planted = [];
  let south = 0;
  let guard = 0;
  while (south < 170 && guard < 170 * 6) {
    guard += 1;
    const x = r(-72, 62);
    const z = r(38, 80);
    const band = 0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, (z - 38) / 42));
    if (RT() > band) continue;
    const s = r(1.0, 1.8);
    if (clearOfTown(x, z, 1.6 * s)) planted.push([x, z, s]);
    south += 1;
  }
  let east = 0;
  guard = 0;
  while (east < 75 && guard < 75 * 6) {
    guard += 1;
    const x = r(46, 96);
    const z = r(-26, 36);
    if (RT() > 0.55) continue;
    const s = r(1.0, 1.7);
    if (clearOfTown(x, z, 1.6 * s)) planted.push([x, z, s]);
    east += 1;
  }
  // the Dec 23 bands beyond the quadrupled town's south/east edges
  let south2 = 0;
  guard = 0;
  while (south2 < 110 && guard < 110 * 6) {
    guard += 1;
    const x = r(-30, 272);
    const z = r(124, 162);
    if (RT() > 0.75) continue;
    const s = r(1.0, 1.8);
    if (clearOfTown(x, z, 1.6 * s)) planted.push([x, z, s]);
    south2 += 1;
  }
  let east2 = 0;
  guard = 0;
  while (east2 < 85 && guard < 85 * 6) {
    guard += 1;
    const x = r(266, 302);
    const z = r(-26, 124);
    if (RT() > 0.6) continue;
    const s = r(1.0, 1.7);
    if (clearOfTown(x, z, 1.6 * s)) planted.push([x, z, s]);
    east2 += 1;
  }
  return planted;
}

test('no wild treeline trunk or canopy stands in any street', () => {
  const trees = treelines();
  assert.ok(trees.length > 140, `treelines not denuded: ${trees.length} planted`);
  for (const [x, z, s] of trees) {
    for (const rect of streetRects()) {
      assert.ok(!inRect(x, z, rect), `trunk at ${x.toFixed(1)},${z.toFixed(1)} in street ${JSON.stringify(rect)}`);
      assert.ok(rectDist(x, z, rect) > 1.45 * s, `canopy at ${x.toFixed(1)},${z.toFixed(1)} overhangs street`);
    }
    assert.ok(clearOfTown(x, z, 1.6 * s));
  }
});

test('town keep-out covers streets, connector and plaza with canopy margin', () => {
  for (const rect of streetRects()) {
    // every street corner is inside the keep-out, expanded by 2.5
    for (const [x, z] of [[rect.x0, rect.z0], [rect.x1, rect.z0], [rect.x0, rect.z1], [rect.x1, rect.z1]]) {
      if (x < TOWN_CLEAR.x0) continue; // connector west end sits in the shops clearing
      assert.ok(!clearOfTown(x, z, 0), `street corner ${x},${z} outside keep-out`);
    }
  }
  assert.ok(clearOfTown(-20, 50, 2.5), 'west woods still plantable');
  assert.ok(clearOfTown(60, 132, 2.5), 'south of the bigger town still plantable');
  assert.ok(clearOfTown(60, 0, 2.5), 'north of town still plantable');
  assert.ok(clearOfTown(274, 60, 2.5), 'east of the bigger town still plantable');
  assert.ok(!clearOfTown(150, 68, 0), 'Elm Avenue is inside the keep-out');
  assert.ok(!clearOfTown(222, 81, 0), 'Centennial Park is inside the keep-out');
});

test('both creek crossings of the park path have a bridge', () => {
  assert.equal(BRIDGES.length, 2);
  const path = curveSamples(PATH, 160);
  const stream = curveSamples(STREAM, 220);
  // every path sample in the water (stream half-width ~0.9) is on a deck
  let wet = 0;
  for (const [x, z] of path) {
    const d = Math.min(...stream.map(([sx, sz]) => Math.hypot(x - sx, z - sz)));
    if (d < 0.9) {
      wet += 1;
      assert.ok(deckHeight(x, z) !== null, `path in creek at ${x.toFixed(1)},${z.toFixed(1)} with no deck`);
    }
  }
  assert.ok(wet >= 8, `both crossings sampled (${wet} wet samples)`);
  for (const b of BRIDGES) assert.ok(b.streamDist < 0.2, 'bridge centred on the stream');
});

test('deck height follows the planks and feathers to the bank', () => {
  for (const b of BRIDGES) {
    assert.ok(Math.abs(deckHeight(b.x, b.z) - deckLift(0)) < 1e-9, 'centre at full lift');
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    // walk the centre line end to end: always on deck, never a step
    let prev = null;
    for (let lz = -2.3; lz <= 2.3; lz += 0.1) {
      const y = deckHeight(b.x + lz * sin, b.z + lz * cos);
      assert.ok(y !== null, `gap in deck at local z ${lz.toFixed(1)}`);
      if (prev !== null) assert.ok(Math.abs(y - prev) < 0.08, 'no pop stepping on');
      prev = y;
    }
    // off the side is not deck
    assert.equal(deckHeight(b.x + 1.4 * cos, b.z - 1.4 * sin), null);
  }
});

test('railings guard the sides, never the walking line', () => {
  const boxes = bridgeBlockers();
  assert.equal(boxes.length, BRIDGES.length * 12);
  for (const b of BRIDGES) {
    for (const box of boxes) {
      assert.ok(!(b.x > box.x0 && b.x < box.x1 && b.z > box.z0 && b.z < box.z1), 'centre line clear');
    }
  }
});
