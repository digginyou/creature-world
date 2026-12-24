// Winterpeg rework (Dec 22): the user's six complaints, pinned.
// Trees out of the streets, signposts that point, a walkable town,
// one snow treatment everywhere, roomier varied buildings, and web
// bubbles that linger long enough to read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { townLayout, townTrees, SIGNPOSTS, roadRects, MAIN_Z, MAIN_HALF, CROSS_HALF } from '../site/js/townLayout.js';
import { snowCover, capsVisible } from '../site/js/snowCover.js';
import { bubbleSeconds } from '../site/js/bubbleTime.js';
import { BOUNDS, createVisitor, stepVisitor } from '../site/js/firstPerson.js';

const rectDist = (x, z, b) => Math.hypot(
  Math.max(b.x0 - x, 0, x - b.x1),
  Math.max(b.z0 - z, 0, z - b.z1),
);

test('no street tree stands in a street, canopy included', () => {
  const trees = townTrees();
  assert.ok(trees.length >= 100, `expected a planted town, got ${trees.length} trees`);
  for (const t of trees) {
    for (const road of roadRects()) {
      assert.ok(rectDist(t.x, t.z, road) >= t.r,
        `tree at ${t.x.toFixed(1)},${t.z.toFixed(1)} canopy overhangs a street`);
    }
  }
});

test('buildings have breathing room and do not repeat cookie-cutter', () => {
  const specs = townLayout();
  assert.ok(specs.length >= 115, `expected the quadrupled town, got ${specs.length}`);
  for (let i = 0; i < specs.length; i += 1) {
    for (let j = i + 1; j < specs.length; j += 1) {
      const a = specs[i]; const b = specs[j];
      const dx = Math.max(Math.abs(a.cx - b.cx) - (a.w + b.w) / 2, 0);
      const dz = Math.max(Math.abs(a.cz - b.cz) - (a.d + b.d) / 2, 0);
      assert.ok(Math.hypot(dx, dz) >= 0.5, `buildings crowd near ${a.cx.toFixed(1)},${a.cz.toFixed(1)}`);
    }
    // fronts clear the widened carriageways: Main Street for the
    // old core, and each expansion building's own street
    if (specs[i].axis === 'z' && !specs[i].kind) {
      assert.ok(Math.abs(specs[i].cz - MAIN_Z) - specs[i].d / 2 >= MAIN_HALF + 2.4,
        `building at ${specs[i].cx.toFixed(1)} fronts too close to Main Street`);
    }
    if (specs[i].street != null) {
      const half = specs[i].street === 68 ? 3.6 : 4.2;
      assert.ok(Math.abs(specs[i].cz - specs[i].street) - specs[i].d / 2 >= half + 2.4,
        `building at ${specs[i].cx.toFixed(1)},${specs[i].cz.toFixed(1)} fronts too close to its street`);
    }
  }
  assert.ok(new Set(specs.map((s) => s.floors)).size >= 4, 'heights vary 1-4 floors');
  assert.ok(new Set(specs.map((s) => s.roof)).size >= 4, 'roof shapes vary');
  assert.ok(new Set(specs.map((s) => s.tone)).size >= 8, 'wall tones vary');
  assert.ok(new Set(specs.map((s) => s.w.toFixed(1))).size >= 12, 'widths vary');
  assert.ok(new Set(specs.map((s) => s.setback.toFixed(1))).size >= 6, 'setbacks vary');
});

test('signposts stand clear of the roads and every blade points somewhere real', () => {
  assert.ok(SIGNPOSTS.length >= 9);
  const places = {
    'Home & Meadow': [-4, 24], 'Main Street': null, 'Winterpeg Books': [20, 22],
    'Hotel Winterpeg': [24, 37], "Mabel's Café": [44, 22], 'Starlight Cinema': [48, 37],
    'Plaza & Fountain': [74, 44], 'Post Office': [94, 37], Fountain: [74, 44],
    'Clock Tower': [84, 39], 'Prairie Flowers': [70, 22],
    'The Velvet Antler': [100, 22], 'Water Tower': [120, 50],
    'Willow Diner': [142, 22], 'North Star Grocery': [170, 38],
    'Market Street': [96, 96], 'Timber & Tack': [194, 22], 'Seed & Soil': [96, 88], 'Ink & Paper': [150, 74],
    'Centennial Park': [222, 81], 'Winterpeg Chapel': [220, 22],
    'Community Hall': [74, 104], 'Winterpeg Arena': [121, 104],
    'Winterpeg School': [52, 88], 'Skating Pond': [223, 81],
    'East Lookout': [248, 108],
  };
  for (const post of SIGNPOSTS) {
    for (const road of roadRects()) {
      assert.ok(rectDist(post.x, post.z, road) > 0.4, `signpost at ${post.x},${post.z} in a street`);
    }
    assert.ok(post.blades.length >= 3);
    for (const blade of post.blades) {
      const target = places[blade.text];
      assert.ok(blade.text in places, `unknown blade ${blade.text}`);
      if (!target) continue; // Main Street runs both ways past the post
      const to = [target[0] - post.x, target[1] - post.z];
      const dot = blade.dir[0] * to[0] + blade.dir[1] * to[1];
      assert.ok(dot > 0, `"${blade.text}" blade at ${post.x},${post.z} points away from it`);
    }
  }
});

test('one snow treatment: an ordinary 3 cm pack reads snowy everywhere', () => {
  assert.equal(snowCover(0), 0);
  assert.ok(snowCover(0.03) >= 0.38, `3 cm cover ${snowCover(0.03)} too faint`);
  assert.equal(snowCover(0.075), 1);
  assert.ok(snowCover(0.02, 'blizzard') > snowCover(0.02));
  assert.ok(capsVisible(0.03), 'caps on trees/cars/benches show at 3 cm');
  assert.ok(!capsVisible(0.002), 'no caps on a bare dusting');
});

test('web bubbles linger; touch bubbles keep the old feel', () => {
  const poke = 'Hm! That tickles.';
  assert.equal(bubbleSeconds(poke, 6, { coarse: true }), 6);
  assert.ok(bubbleSeconds(poke, 6, { coarse: false }) >= 9.5, 'web poke bubble lingers');
  const long = 'I have been thinking about the fountain again and whether the ice remembers being water.';
  assert.ok(bubbleSeconds(long, 6, { coarse: false }) > bubbleSeconds(poke, 6, { coarse: false }),
    'longer lines get longer');
  assert.ok(bubbleSeconds(long, 6, { kind: 'think' }) >= bubbleSeconds(long, 6, { kind: 'say' }));
});

test('the visitor can walk the whole town, and walking answers fast', () => {
  // Dec 23: the orbit camera is gone; its roaming bounds became the
  // visitor's world bounds, which must still cover all of Winterpeg
  assert.ok(BOUNDS.x1 >= 260 && BOUNDS.z1 >= 118, 'visitor bounds cover the quadrupled Winterpeg');
  assert.ok(BOUNDS.x0 <= -40 && BOUNDS.z0 <= -30, 'and the cottage, library and woods');
  // half a second of walking reaches most of full speed (no laggy glide)
  const v = createVisitor(100, 44, -Math.PI / 2);
  for (let i = 0; i < 30; i += 1) stepVisitor(v, { forward: 1 }, 1 / 60, [], 0);
  assert.ok(v.speed > 3.0, `half a second in, walking at ${v.speed.toFixed(2)} of 3.4`);
  assert.ok(v.x > 101, 'and already moving east through town');
});
