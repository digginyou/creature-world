// Winterpeg rework (Dec 22): the user's six complaints, pinned.
// Trees out of the streets, signposts that point, snappier camera,
// one snow treatment everywhere, roomier varied buildings, and web
// bubbles that linger long enough to read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { townLayout, townTrees, SIGNPOSTS, roadRects, MAIN_Z, MAIN_HALF, CROSS_HALF } from '../site/js/townLayout.js';
import { snowCover, capsVisible } from '../site/js/snowCover.js';
import { bubbleSeconds } from '../site/js/bubbleTime.js';
import * as orbit from '../site/js/orbit.js';

const rectDist = (x, z, b) => Math.hypot(
  Math.max(b.x0 - x, 0, x - b.x1),
  Math.max(b.z0 - z, 0, z - b.z1),
);

test('no street tree stands in a street, canopy included', () => {
  const trees = townTrees();
  assert.ok(trees.length >= 20, `expected a planted town, got ${trees.length} trees`);
  for (const t of trees) {
    for (const road of roadRects()) {
      assert.ok(rectDist(t.x, t.z, road) >= t.r,
        `tree at ${t.x.toFixed(1)},${t.z.toFixed(1)} canopy overhangs a street`);
    }
  }
});

test('buildings have breathing room and do not repeat cookie-cutter', () => {
  const specs = townLayout();
  assert.ok(specs.length >= 34, `expected a real town, got ${specs.length}`);
  for (let i = 0; i < specs.length; i += 1) {
    for (let j = i + 1; j < specs.length; j += 1) {
      const a = specs[i]; const b = specs[j];
      const dx = Math.max(Math.abs(a.cx - b.cx) - (a.w + b.w) / 2, 0);
      const dz = Math.max(Math.abs(a.cz - b.cz) - (a.d + b.d) / 2, 0);
      assert.ok(Math.hypot(dx, dz) >= 0.5, `buildings crowd near ${a.cx.toFixed(1)},${a.cz.toFixed(1)}`);
    }
    // fronts clear the widened carriageways
    if (specs[i].axis === 'z') {
      assert.ok(Math.abs(specs[i].cz - MAIN_Z) - specs[i].d / 2 >= MAIN_HALF + 2.4,
        `building at ${specs[i].cx.toFixed(1)} fronts too close to Main Street`);
    }
  }
  assert.ok(new Set(specs.map((s) => s.floors)).size >= 4, 'heights vary 1-4 floors');
  assert.ok(new Set(specs.map((s) => s.roof)).size >= 4, 'roof shapes vary');
  assert.ok(new Set(specs.map((s) => s.tone)).size >= 8, 'wall tones vary');
  assert.ok(new Set(specs.map((s) => s.w.toFixed(1))).size >= 12, 'widths vary');
  assert.ok(new Set(specs.map((s) => s.setback.toFixed(1))).size >= 6, 'setbacks vary');
});

test('signposts stand clear of the roads and every blade points somewhere real', () => {
  assert.ok(SIGNPOSTS.length >= 4);
  const places = {
    'Shops & Home': [-4, 24], 'Main Street': null, 'Winterpeg Books': [20, 22],
    'Hotel Winterpeg': [24, 37], "Mabel's Café": [44, 22], 'Starlight Cinema': [48, 37],
    'Plaza & Fountain': [74, 44], 'Post Office': [94, 37], Fountain: [74, 44],
    'Clock Tower': [84, 39], 'Prairie Flowers': [70, 22],
    'The Velvet Antler': [100, 22], 'Water Tower': [120, 50],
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

test('the camera target can roam the whole town, and damping answers faster', () => {
  const B = orbit.TARGET_BOUNDS;
  assert.ok(B.maxX >= 124 && B.maxZ >= 53, 'target bounds cover Winterpeg');
  assert.ok(orbit.LAMBDA.rotate >= 7.5 && orbit.LAMBDA.zoom >= 8.5 && orbit.LAMBDA.pan >= 8.5);
  // a pan goal in the east end of town is not clamped back west
  const s = orbit.createOrbit({ target: { x: 100, y: 1, z: 44 }, azimuth: 0, polar: 1, radius: 20 });
  orbit.panWorld(s, { x: 10, y: 0, z: 5 });
  assert.ok(s.goal.target.x > 105, `east-town pan clamped to ${s.goal.target.x}`);
  // the rendered state closes most of the gap within half a second
  const s2 = orbit.createOrbit({ target: { x: 0, y: 1, z: 0 }, azimuth: 0, polar: 1, radius: 20 });
  orbit.rotateBy(s2, 1, 0, 0);
  for (let i = 0; i < 30; i += 1) orbit.step(s2, 1 / 60);
  assert.ok(Math.abs(s2.cur.azimuth - s2.goal.azimuth) < 0.05,
    `half a second after a drag the camera still lags ${Math.abs(s2.cur.azimuth - s2.goal.azimuth)} rad`);
});
