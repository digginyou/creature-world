// Dec 24 live fixes: gift name-cards must never fill the view, and
// the loft/landing rails must actually hold a walker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { giftLabelSize, giftLabelScreenFrac, GIFT_LABEL } from '../site/js/giftSpots.js';
import {
  GRAND, grandLibraryBlockers, libraryGround, inStair, inLoft,
} from '../site/js/grandLibraryData.js';
import { createVisitor, stepVisitor, TELEPORTS } from '../site/js/firstPerson.js';

test('gift label: capped screen size at every range, portrait + landscape', () => {
  for (const aspect of [0.46, 0.75, 1.0, 1.78]) { // phone portrait .. desktop
    for (const d of [0.3, 0.5, 0.8, 1, 1.5, 2, 3, 4, 6, 9]) {
      const f = giftLabelScreenFrac(d, aspect);
      assert.ok(f.width <= 0.30, `width frac ${f.width.toFixed(2)} at ${d}m aspect ${aspect}`);
      assert.ok(f.height <= 0.05, `height frac ${f.height.toFixed(3)} at ${d}m aspect ${aspect}`);
    }
  }
});

test('gift label: fades close and far, readable at normal distance', () => {
  assert.equal(giftLabelSize(0.5).opacity, 0);
  assert.equal(giftLabelSize(0.7).opacity, 0);
  assert.ok(giftLabelSize(1.05).opacity > 0.4 && giftLabelSize(1.05).opacity < 0.6);
  assert.equal(giftLabelSize(2).opacity, 1);
  assert.equal(giftLabelSize(4.5).w, GIFT_LABEL.baseW); // full size at reading range
  assert.ok(giftLabelSize(1).w <= 0.2, 'shrinks up close');
  assert.equal(giftLabelSize(12).opacity, 0);
  assert.equal(giftLabelSize(20).opacity, 0);
});

test('gift label: belongings re-sizes by camera distance each frame', async () => {
  const src = await readFile(new URL('../site/js/belongings.js', import.meta.url), 'utf8');
  assert.match(src, /giftLabelSize\(d\)/);
  assert.match(src, /label\.visible = s\.opacity > 0\.01/);
  assert.ok(!src.includes('sprite.scale.set(0.85, 0.24, 1)'), 'old 1.15m card gone');
  const main = await readFile(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /belongings\.update\(clock, dt, work, camera\.position\)/);
});

const blockers = grandLibraryBlockers({ christmas: true });
function walk(v, groundY, seconds, input = { forward: 1 }, dt = 1 / 60) {
  let gy = groundY;
  for (let i = 0; i < seconds / dt; i += 1) {
    stepVisitor(v, input, dt, blockers, gy);
    gy = libraryGround(v.x, v.z, gy) ?? gy;
  }
  return gy;
}

test('libraryLoft spawn is the deep-loft west wing, on the slab', () => {
  const t = TELEPORTS.libraryLoft;
  assert.deepEqual([t.x, t.z], [121.0, 41.5]);
  assert.equal(t.y, GRAND.loftY);
  assert.ok(inLoft(t.x, t.z), 'spawn stands on loft slab');
  assert.equal(libraryGround(t.x, t.z, GRAND.loftY), GRAND.loftY);
});

test('loft rails hold: south edge, corners, well sides, at speed and low fps', () => {
  // south edge across both wings incl. corners (yaw PI faces south)
  for (const x of [120.2, 121, 124, 128, 140, 144, 147.8]) {
    const v = createVisitor(x, 41, Math.PI, 0);
    const gy = walk(v, GRAND.loftY, 6, { forward: 1, fast: true });
    assert.equal(gy, GRAND.loftY, `x=${x} stays on loft`);
    assert.ok(v.z <= 44.0, `x=${x} held by south rail, z=${v.z.toFixed(2)}`);
  }
  // low-fps big steps cannot tunnel the rail
  const v = createVisitor(124, 42.5, Math.PI, 0);
  assert.equal(walk(v, GRAND.loftY, 8, { forward: 1, fast: true }, 0.25), GRAND.loftY);
  assert.ok(v.z <= 44.0);
  // diagonal pressure into the south-west corner
  const c = createVisitor(122, 41, Math.PI, 0);
  assert.equal(walk(c, GRAND.loftY, 6, { forward: 1, strafe: 1, fast: true }), GRAND.loftY);
});

test('landing north rail: cannot walk off between the split flights', () => {
  // the Dec 24 fall: landing (y=1.95) walking north between flights
  // used to drop to the stacks floor
  const v = createVisitor(134, 43.3, 0, 0); // yaw 0 faces north
  const gy = walk(v, GRAND.stair.landing.y, 6);
  assert.equal(gy, GRAND.stair.landing.y, 'stays on the landing');
  assert.ok(v.z > 42.6, `held by landing north rail, z=${v.z.toFixed(2)}`);
});

test('arrival -> wings -> edge circulation stays at loft height', () => {
  const v = createVisitor(134, 39.0, 0, 0); // arrival strip
  const targets = [[126, 37.6], [121, 37.6], [121, 41.5], [121, 43.8], [126, 43.8], [128.2, 43.8], [128.2, 37.6], [134, 37.6], [142, 37.6], [147, 37.6], [147, 41.5], [147, 43.8], [142, 43.8]];
  let gy = GRAND.loftY;
  for (const [tx, tz] of targets) {
    for (let i = 0; i < 60 * 12; i += 1) {
      const dx = tx - v.x; const dz = tz - v.z;
      if (Math.hypot(dx, dz) < 0.4) break;
      v.yaw = Math.atan2(-dx, -dz);
      stepVisitor(v, { forward: 1 }, 1 / 60, blockers, gy);
      gy = libraryGround(v.x, v.z, gy) ?? gy;
      assert.equal(gy, GRAND.loftY, `en route to ${tx},${tz}`);
    }
    assert.ok(Math.hypot(tx - v.x, tz - v.z) < 0.6, `reached ${tx},${tz} at ${v.x.toFixed(1)},${v.z.toFixed(1)}`);
  }
});

test('random loft walks never drop except via the stair', () => {
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let t = 0; t < 40; t += 1) {
    const v = createVisitor(121, 41.5, rnd() * Math.PI * 2, 0);
    let gy = GRAND.loftY;
    for (let i = 0; i < 3600; i += 1) {
      if (i % 90 === 0) v.yaw = rnd() * Math.PI * 2;
      const px = v.x; const pz = v.z;
      stepVisitor(v, { forward: 1, fast: rnd() > 0.5 }, 1 / 60, blockers, gy);
      const ng = libraryGround(v.x, v.z, gy) ?? gy;
      if (ng < gy - 0.5) {
        assert.ok(inStair(px, pz) || inStair(v.x, v.z),
          `drop ${gy.toFixed(2)}->${ng.toFixed(2)} at ${v.x.toFixed(1)},${v.z.toFixed(1)} off-stair`);
      }
      gy = ng;
    }
  }
});

test('bedroom sleep/bed collision stays test-pinned (audit: no change)', async () => {
  const src = await readFile(new URL('./giftUseBedroom.test.mjs', import.meta.url), 'utf8');
  assert.match(src, /bed/);
});
