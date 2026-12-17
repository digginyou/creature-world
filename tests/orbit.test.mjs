import test from 'node:test';
import assert from 'node:assert/strict';
import * as orbit from '../site/js/orbit.js';
import { groundHeight } from '../site/js/terrain.js';
import { BUILDINGS } from '../site/js/interiors.js';

// The camera is a damped orbit in the drei style: inputs move a
// goal, the rendered state eases after it, flings carry velocity,
// zoom closes on the cursor's anchor point, and per-view fences
// (the workbench cone) can never be crossed. These tests run the
// same pure math the page does (site/js/orbit.js).

const FOV = 36;
const tanV = Math.tan((FOV * Math.PI) / 360);
const WORKBENCH_FENCE = { minAz: -0.2, maxAz: 0.3, minPolar: 1.12, maxPolar: 1.48, minDist: 2.5, maxDist: 9.5 };

const make = (over = {}) => orbit.createOrbit({
  target: { x: 8, y: 1.2, z: -4 }, azimuth: 0.1, polar: 1.19, radius: 35, ...over,
});
const run = (state, seconds, dt = 1 / 60, opts = {}) => {
  for (let t = 0; t < seconds; t += dt) orbit.step(state, dt, opts);
};
// project a world point to NDC through a spherical camera state
function project(s, point, aspect = 2) {
  const cam = orbit.cameraPosition({ cur: s });
  const { forward, right, up } = orbit.viewBasis(s);
  const rel = { x: point.x - cam.x, y: point.y - cam.y, z: point.z - cam.z };
  const depth = rel.x * forward.x + rel.y * forward.y + rel.z * forward.z;
  return {
    x: (rel.x * right.x + rel.y * right.y + rel.z * right.z) / (depth * tanV * aspect),
    y: (rel.x * up.x + rel.y * up.y + rel.z * up.z) / (depth * tanV),
    depth,
  };
}
// a ray through an NDC point, from a spherical camera state
function rayThrough(s, ndcX, ndcY, aspect = 2) {
  const cam = orbit.cameraPosition({ cur: s });
  const { forward, right, up } = orbit.viewBasis(s);
  const dir = {
    x: forward.x + right.x * ndcX * tanV * aspect + up.x * ndcY * tanV,
    y: forward.y + right.y * ndcX * tanV * aspect + up.y * ndcY * tanV,
    z: forward.z + right.z * ndcX * tanV * aspect + up.z * ndcY * tanV,
  };
  const len = Math.hypot(dir.x, dir.y, dir.z);
  return { origin: cam, dir: { x: dir.x / len, y: dir.y / len, z: dir.z / len } };
}

test('spherical round-trips and matches the workbench preset', () => {
  const o = { x: 3, y: 13.3, z: 33 };
  const back = orbit.offsetFromSpherical(orbit.sphericalFromOffset(o));
  for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(back[k] - o[k]) < 1e-9, k);
  // the workbench eye/look from main.js lands inside its fence
  const s = orbit.sphericalFromOffset({ x: -1.4 + 2.55, y: 2.3 - 1.18, z: -0.6 + 6.3 });
  assert.ok(s.azimuth >= WORKBENCH_FENCE.minAz && s.azimuth <= WORKBENCH_FENCE.maxAz, `azimuth ${s.azimuth}`);
  assert.ok(s.polar >= WORKBENCH_FENCE.minPolar && s.polar <= WORKBENCH_FENCE.maxPolar, `polar ${s.polar}`);
  assert.ok(s.radius >= WORKBENCH_FENCE.minDist && s.radius <= WORKBENCH_FENCE.maxDist, `radius ${s.radius}`);
});

test('damping converges the same at any frame rate', () => {
  const finals = [];
  for (const dt of [1 / 30, 1 / 60, 1 / 144, 1 / 240]) {
    const s = make();
    orbit.rotateBy(s, 1.1, -0.4, 0);
    orbit.zoomAt(s, 0.4, null);
    orbit.panByPixels(s, 120, -60, 900, FOV, 0);
    run(s, 2.5, dt);
    finals.push(structuredClone(s.cur));
  }
  // jittered frames land in the same place too
  const s = make();
  orbit.rotateBy(s, 1.1, -0.4, 0);
  orbit.zoomAt(s, 0.4, null);
  orbit.panByPixels(s, 120, -60, 900, FOV, 0);
  let t = 0;
  for (let i = 0; t < 2.5; i++) { const dt = [1 / 47, 1 / 23, 1 / 60, 1 / 91][i % 4]; orbit.step(s, dt); t += dt; }
  finals.push(structuredClone(s.cur));
  const first = finals[0];
  for (const f of finals.slice(1)) {
    assert.ok(Math.abs(f.azimuth - first.azimuth) < 1e-3, `azimuth ${f.azimuth} vs ${first.azimuth}`);
    assert.ok(Math.abs(f.polar - first.polar) < 1e-3);
    assert.ok(Math.abs(Math.log(f.radius / first.radius)) < 1e-3);
    assert.ok(Math.hypot(f.target.x - first.target.x, f.target.y - first.target.y, f.target.z - first.target.z) < 1e-3);
  }
});

test('zoom-to-cursor keeps the anchored point pixel-fixed', () => {
  const s = make();
  // a cursor point whose anchor sits above ground: the exact point
  // under the cursor stays under the cursor
  const ray = rayThrough(s.goal, 0.45, 0.2);
  const anchor = orbit.rayAnchor(s, ray.origin, ray.dir);
  assert.ok(anchor && anchor.y > 0, 'anchor exists above ground');
  const before = project(s.goal, anchor);
  assert.ok(Math.abs(before.x - 0.45) < 1e-6 && Math.abs(before.y - 0.2) < 1e-6, 'anchor starts under the cursor');
  orbit.zoomAt(s, 0.45, anchor);
  run(s, 3);
  const after = project(s.cur, anchor);
  assert.ok(Math.abs(after.x - before.x) < 1e-6, `ndc x drifted: ${after.x} vs ${before.x}`);
  assert.ok(Math.abs(after.y - before.y) < 1e-6, `ndc y drifted: ${after.y} vs ${before.y}`);
  assert.ok(Math.abs(s.cur.radius - 35 * 0.45) < 1e-6, 'radius scaled');
  // zooming back out by the inverse restores the radius but not
  // the target: zoom-out is dolly-only (round 5). Blending the
  // target away from the anchor on the way out marched it tick
  // after tick to the world bounds and lost the subject (the
  // Shops black-hillside settle); pulling back keeps the subject
  // the zoom-in chose, and the anchor re-engages on the way in.
  const zoomedTarget = { ...s.cur.target };
  orbit.zoomAt(s, 1 / 0.45, anchor);
  run(s, 3);
  assert.ok(Math.abs(s.cur.radius - 35) < 1e-6, 'radius restored');
  assert.ok(Math.hypot(s.cur.target.x - zoomedTarget.x, s.cur.target.y - zoomedTarget.y, s.cur.target.z - zoomedTarget.z) < 1e-6,
    'zoom-out leaves the target where the zoom-in put it');
  // a low cursor point anchors underground: the anchor is lifted to
  // the ground first, so the target never dives and the lifted
  // anchor is the pixel-fixed point
  const low = orbit.rayAnchor(s, ...Object.values(rayThrough(s.goal, 0.45, -0.35)));
  assert.ok(low.y < 0, 'low anchor starts underground');
  const lifted = { ...low, y: 0 };
  const liftedBefore = project(s.goal, lifted);
  orbit.zoomAt(s, 0.45, low);
  run(s, 3);
  assert.ok(s.cur.target.y >= 0, 'target stays above ground');
  const liftedAfter = project(s.cur, lifted);
  assert.ok(Math.abs(liftedAfter.x - liftedBefore.x) < 1e-6 && Math.abs(liftedAfter.y - liftedBefore.y) < 1e-6, 'lifted anchor pixel-fixed');
});

test('zoom clamps at the distance limits; zoom-out is dolly-only, zoom-in moves the target by the clamped factor', () => {
  const s = make();
  const anchor = { x: 0, y: 0, z: 0 };
  const t0 = { ...s.goal.target };
  // zoom-out (round 5): radius clamps, target does not march
  orbit.zoomAt(s, 100, anchor);
  assert.equal(s.goal.radius, orbit.GLOBAL_LIMITS.maxDist);
  assert.ok(Math.hypot(s.goal.target.x - t0.x, s.goal.target.y - t0.y, s.goal.target.z - t0.z) < 1e-9,
    'zoom-out leaves the target fixed');
  // zoom-in: the target moves toward the anchor by the clamped factor
  orbit.zoomAt(s, 0.0001, anchor);
  assert.equal(s.goal.radius, orbit.GLOBAL_LIMITS.minDist);
  const f = orbit.GLOBAL_LIMITS.minDist / orbit.GLOBAL_LIMITS.maxDist;
  assert.ok(Math.abs(s.goal.target.x - (anchor.x + (t0.x - anchor.x) * f)) < 1e-9,
    'zoom-in moves the target by the clamped factor');
  // the deliberate zoom-in floor is 1.2 (round 5 I3)
  assert.equal(orbit.GLOBAL_LIMITS.minDist, 1.2);
});

test('pan clamps the target to the world bounds', () => {
  const s = make();
  orbit.panByPixels(s, -100000, 100000, 900, FOV, 0);
  const B = orbit.TARGET_BOUNDS;
  assert.equal(s.goal.target.x, B.maxX);
  assert.equal(s.goal.target.y, B.maxY);
  orbit.panByPixels(s, 100000, -100000, 900, FOV, 0);
  assert.equal(s.goal.target.x, B.minX);
  // the target rides on the terrain surface: panned into the
  // western hills it lifts to the ground there instead of sitting
  // at y=0 under the slope (camera round 3), still inside bounds
  assert.ok(s.goal.target.y >= B.minY && s.goal.target.y <= B.maxY, `y ${s.goal.target.y} in bounds`);
  assert.ok(s.goal.target.y >= groundHeight(s.goal.target.x, s.goal.target.z) - 0.05, 'target not under terrain');
  run(s, 3);
  assert.ok(s.cur.target.x >= B.minX && s.cur.target.x <= B.maxX);
  assert.ok(s.cur.target.z >= B.minZ && s.cur.target.z <= B.maxZ);
});

test('pan grabs the world: the grabbed point stays under the pointer', () => {
  const s = make();
  const ray = rayThrough(s.goal, 0.2, 0.1);
  const grabbed = orbit.rayAnchor(s, ray.origin, ray.dir);
  const before = project(s.goal, grabbed);
  orbit.panByPixels(s, 90, -40, 900, FOV, 0);
  run(s, 3);
  // after panning by (90,-40)px on a 1800x900 viewport, the grabbed
  // point has moved with the pointer by exactly that many pixels
  const after = project(s.cur, grabbed);
  assert.ok(Math.abs(after.x - (before.x + (90 / 1800) * 2)) < 1e-6, `x ${after.x}`);
  assert.ok(Math.abs(after.y - (before.y + (40 / 900) * 2)) < 1e-6, `y ${after.y}`);
});

test('global limits leave the authored presets unclamped', () => {
  // the closest authored view (examineLow, ~1.57 out) and the
  // widest (the phone Overview pullback, ~151 out) both survive
  const close = orbit.sphericalFromOffset({ x: 0.2, y: 0.4, z: 1.5 });
  const s = make();
  orbit.setInstant(s, { target: { x: -6.4, y: 2.6, z: -7.6 }, ...close });
  assert.ok(Math.abs(s.cur.radius - close.radius) < 1e-9, `close radius kept: ${s.cur.radius}`);
  const overview = orbit.sphericalFromOffset({ x: 0, y: 31 * 2.1, z: 65 * 2.1 });
  orbit.setInstant(s, { target: { x: -4, y: 0, z: -5 }, ...overview });
  assert.ok(Math.abs(s.cur.radius - overview.radius) < 1e-9, `overview radius kept: ${s.cur.radius}`);
  assert.ok(orbit.GLOBAL_LIMITS.minDist <= close.radius && orbit.GLOBAL_LIMITS.maxDist >= overview.radius);
});

test('a fence that goes up mid-flight eases in instead of snapping', () => {
  const s = make({ target: { x: -2.55, y: 1.18, z: -6.3 }, azimuth: 2.0, polar: 0.5, radius: 35 });
  orbit.setFence(s, WORKBENCH_FENCE);
  // the goal is inside at once; the rendered camera has not jumped
  assert.ok(s.goal.azimuth <= WORKBENCH_FENCE.maxAz && s.goal.radius <= WORKBENCH_FENCE.maxDist);
  assert.equal(s.cur.azimuth, 2.0, 'no snap on fence application');
  assert.equal(s.cur.radius, 35);
  run(s, 4);
  assert.ok(s.cur.azimuth >= WORKBENCH_FENCE.minAz - 1e-6 && s.cur.azimuth <= WORKBENCH_FENCE.maxAz + 1e-6, 'eased inside');
  assert.ok(s.cur.polar >= WORKBENCH_FENCE.minPolar - 1e-6 && s.cur.polar <= WORKBENCH_FENCE.maxPolar + 1e-6);
  assert.ok(s.cur.radius >= WORKBENCH_FENCE.minDist - 1e-6 && s.cur.radius <= WORKBENCH_FENCE.maxDist + 1e-6);
  assert.ok(orbit.settled(s));
});

test('the workbench fence can never be crossed, even mid-fling', () => {
  const s = make({ target: { x: -2.55, y: 1.18, z: -6.3 }, azimuth: 0.2, polar: 1.38, radius: 5.9 });
  orbit.setFence(s, WORKBENCH_FENCE);
  // a hard fling at the fence corner
  orbit.rotateBy(s, 3, -3, 0.016);
  orbit.zoomAt(s, 0.05, null);
  s.dragging = false;
  for (let i = 0; i < 900; i++) {
    orbit.step(s, 1 / 60);
    assert.ok(s.cur.azimuth >= WORKBENCH_FENCE.minAz - 1e-9 && s.cur.azimuth <= WORKBENCH_FENCE.maxAz + 1e-9, `azimuth ${s.cur.azimuth} at frame ${i}`);
    assert.ok(s.cur.polar >= WORKBENCH_FENCE.minPolar - 1e-9 && s.cur.polar <= WORKBENCH_FENCE.maxPolar + 1e-9, `polar ${s.cur.polar}`);
    assert.ok(s.cur.radius >= WORKBENCH_FENCE.minDist - 1e-9 && s.cur.radius <= WORKBENCH_FENCE.maxDist + 1e-9, `radius ${s.cur.radius}`);
    const cam = orbit.cameraPosition(s);
    assert.ok(cam.y > 0, 'camera stays above the floor');
  }
  // and the other corner
  orbit.rotateBy(s, -3, 3, 0.016);
  orbit.zoomAt(s, 40, null);
  for (let i = 0; i < 900; i++) {
    orbit.step(s, 1 / 60);
    assert.ok(s.cur.azimuth >= WORKBENCH_FENCE.minAz - 1e-9 && s.cur.azimuth <= WORKBENCH_FENCE.maxAz + 1e-9);
    assert.ok(s.cur.polar >= WORKBENCH_FENCE.minPolar - 1e-9 && s.cur.polar <= WORKBENCH_FENCE.maxPolar + 1e-9);
    assert.ok(s.cur.radius >= WORKBENCH_FENCE.minDist - 1e-9 && s.cur.radius <= WORKBENCH_FENCE.maxDist + 1e-9);
  }
});

test('a fling carries the goal after release, then settles', () => {
  const s = make();
  s.dragging = true;
  for (let i = 0; i < 6; i++) orbit.rotateBy(s, 0.05, 0, 1 / 60); // fast drag
  const atRelease = s.goal.azimuth;
  s.dragging = false;
  orbit.endDrag(s, 0);
  run(s, 3);
  const travelled = s.goal.azimuth - atRelease;
  assert.ok(travelled > 0.3, `inertia carried ${travelled} rad`);
  assert.ok(orbit.settled(s), 'comes to rest');
  // resting the pointer before release kills the fling
  const s2 = make();
  s2.dragging = true;
  for (let i = 0; i < 6; i++) orbit.rotateBy(s2, 0.05, 0, 1 / 60);
  const atRelease2 = s2.goal.azimuth;
  s2.dragging = false;
  orbit.endDrag(s2, 300);
  run(s2, 2);
  assert.ok(Math.abs(s2.goal.azimuth - atRelease2) < 1e-9, 'no fling after a held release');
});

test('double-tap focus lands the target on the tapped ground point', () => {
  const s = make();
  const ray = rayThrough(s.goal, 0.3, -0.25);
  const point = orbit.planePoint(ray.origin, ray.dir, 0);
  assert.ok(point && point.y === 0);
  orbit.focusFlight(s, point, 0.8);
  run(s, 1.0);
  assert.ok(Math.hypot(s.cur.target.x - point.x, s.cur.target.z - point.z) < 1e-9, 'target on the point');
  assert.equal(s.cur.target.y, 0);
  assert.equal(s.cur.azimuth, 0.1, 'angles kept');
  assert.ok(Math.abs(s.cur.radius - 35) < 1e-9, 'distance kept');
  // a tap beyond the world edge clamps to the bounds
  const far = orbit.planePoint(rayThrough(s.goal, -0.98, -0.9).origin, rayThrough(s.goal, -0.98, -0.9).dir, 0);
  orbit.focusFlight(s, { x: -500, y: 0, z: 500 }, 0.8);
  run(s, 1.0);
  assert.equal(s.cur.target.x, orbit.TARGET_BOUNDS.minX);
  assert.equal(s.cur.target.z, orbit.TARGET_BOUNDS.maxZ);
  assert.ok(far === null || Number.isFinite(far.x));
});

test('flights arrive exactly, and cancelling one leaves no jump', () => {
  const s = make();
  const dest = { target: { x: -3.7, y: 2.0, z: 25 }, azimuth: 0.05, polar: 1.32, radius: 16 };
  orbit.flyTo(s, dest, 1.4);
  run(s, 0.5);
  const mid = structuredClone(s.cur);
  orbit.cancelFlight(s);
  assert.deepEqual(s.cur, mid, 'cancel does not move the camera');
  run(s, 1);
  assert.ok(Math.hypot(s.cur.target.x - mid.target.x, s.cur.target.z - mid.target.z) < 1e-9, 'stays where the cancel left it');
  orbit.flyTo(s, dest, 1.4);
  let ended = false;
  for (let t = 0; t < 2; t += 1 / 60) ended = orbit.step(s, 1 / 60).flightEnded || ended;
  assert.ok(ended, 'flight reported its end');
  assert.ok(Math.abs(s.cur.azimuth - dest.azimuth) < 1e-9 && Math.abs(s.cur.polar - dest.polar) < 1e-9
    && Math.abs(s.cur.radius - dest.radius) < 1e-9
    && Math.hypot(s.cur.target.x - dest.target.x, s.cur.target.y - dest.target.y, s.cur.target.z - dest.target.z) < 1e-9, 'arrived exactly');
});

test('following keeps up with a moving target and preserves the orbit', () => {
  const s = make();
  const walker = { x: -28, y: 1, z: -3 };
  for (let t = 0; t < 6; t += 1 / 60) {
    walker.x += 1.4 / 60; // ambling east
    walker.z += 0.5 / 60;
    orbit.step(s, 1 / 60, { followTarget: { ...walker } });
  }
  const lag = Math.hypot(s.cur.target.x - walker.x, s.cur.target.z - walker.z);
  assert.ok(lag < 1.2, `lag ${lag} while walking`);
  for (let t = 0; t < 3; t += 1 / 60) orbit.step(s, 1 / 60, { followTarget: { ...walker } });
  assert.ok(Math.hypot(s.cur.target.x - walker.x, s.cur.target.y - walker.y, s.cur.target.z - walker.z) < 0.02, 'settles on him');
  assert.equal(s.cur.azimuth, 0.1, 'orbit angle untouched by following');
  assert.ok(Math.abs(s.cur.radius - 35) < 1e-9, 'distance untouched by following');
  // orbiting while following still works
  orbit.rotateBy(s, 0.8, 0, 0);
  for (let t = 0; t < 2; t += 1 / 60) orbit.step(s, 1 / 60, { followTarget: { ...walker } });
  assert.ok(Math.abs(s.cur.azimuth - 0.9) < 1e-3);
  assert.ok(Math.hypot(s.cur.target.x - walker.x, s.cur.target.z - walker.z) < 0.05);
});

test('idle drift turns the goal slowly and only when asked', () => {
  const s = make();
  run(s, 4, 1 / 60, { idleRotate: true });
  const turned = s.goal.azimuth - 0.1;
  assert.ok(turned > 0.03 && turned < 0.04, `drifted ${turned} rad in 4s (half a degree a second)`);
  const s2 = make();
  run(s2, 4);
  assert.equal(s2.goal.azimuth, 0.1);
});

test('the camera never dips under the ground, but may look slightly up', () => {
  // the shelves view: eye below its look point, polar past horizontal
  const shelves = orbit.sphericalFromOffset({ x: 0, y: -0.1, z: 5.2 });
  assert.ok(shelves.polar > Math.PI / 2);
  const s = orbit.createOrbit({ target: { x: -6.7, y: 3.65, z: -7.5 }, ...shelves });
  orbit.setInstant(s, { target: { x: -6.7, y: 3.65, z: -7.5 }, ...shelves });
  assert.ok(Math.abs(s.cur.polar - shelves.polar) < 1e-9, 'authored polar preserved');
  assert.ok(Math.abs(orbit.cameraPosition(s).y - 3.55) < 1e-9, 'camera at the authored eye height');
  // the same polar at a ground-level target would bury the camera:
  // polar gives way instead
  const low = make({ target: { x: 0, y: 0, z: 0 }, polar: Math.PI * 0.52, radius: 40 });
  orbit.setInstant(low, { target: { x: 0, y: 0, z: 0 }, azimuth: 0, polar: Math.PI * 0.52, radius: 40 });
  assert.ok(orbit.cameraPosition(low).y >= 0.12 - 1e-9, `camera y ${orbit.cameraPosition(low).y}`);
  orbit.rotateBy(low, 0, 2, 0);
  run(low, 2);
  assert.ok(orbit.cameraPosition(low).y >= 0.12 - 1e-9, 'still above ground after dragging down');
  // a focus flight to the ground from a past-horizontal polar: the
  // destination itself is made legal, so no frame dips under
  const s2 = make({ target: { x: 0, y: 3, z: 0 }, polar: 1.63, radius: 7 });
  orbit.setInstant(s2, { target: { x: 0, y: 3, z: 0 }, azimuth: 0, polar: 1.63, radius: 7 });
  orbit.focusFlight(s2, { x: -30, y: 0, z: 27 }, 0.8);
  for (let i = 0; i < 180; i++) {
    orbit.step(s2, 1 / 60);
    assert.ok(orbit.cameraPosition(s2).y >= 0.12 - 1e-9, `frame ${i}: camera y ${orbit.cameraPosition(s2).y}`);
  }
});

test('orbiting at zoom extremes slides along the hills, never under them', () => {
  // the live failure: fully zoomed out from the Shops, an orbit drag
  // settled the camera underground in a black void. The old guard
  // measured against flat y=0; the hills south of the clearing rise
  // far past it. Sweep the worst cases frame by frame.
  const cases = [
    { target: { x: -3.7, y: 2.0, z: 25 }, radius: orbit.GLOBAL_LIMITS.maxDist }, // Shops, fully out
    { target: { x: -4, y: 0, z: -5 }, radius: orbit.GLOBAL_LIMITS.maxDist }, // Overview target, fully out
    { target: { x: -3.7, y: 2.0, z: 25 }, radius: 120 },
  ];
  for (const c of cases) {
    for (const polar of [orbit.GLOBAL_LIMITS.maxPolar, 1.5, 1.2]) {
      const s = orbit.createOrbit({ ...c, azimuth: 0, polar });
      orbit.setInstant(s, { ...c, azimuth: 0, polar });
      s.dragging = true;
      let swept = 0;
      for (let i = 0; i < 60 * 24; i++) {
        orbit.rotateBy(s, (Math.PI * 2) / (60 * 24), 0, 1 / 60); // one slow full turn
        orbit.step(s, 1 / 60);
        const cam = orbit.cameraPosition(s);
        const clearance = cam.y - groundHeight(cam.x, cam.z);
        assert.ok(clearance >= orbit.CAMERA_MARGIN - 1e-9,
          `r=${c.radius} polar=${polar} frame ${i}: clearance ${clearance.toFixed(3)} at (${cam.x.toFixed(1)}, ${cam.z.toFixed(1)})`);
        swept = s.goal.azimuth;
      }
      // the orbit kept moving the whole way round: the clamp slides
      // along the terrain instead of sticking fast
      assert.ok(swept > Math.PI * 2 - 0.05, `swept ${swept.toFixed(2)} rad`);
    }
  }
  // a fling at max zoom-out from the Shops also stays above ground
  const s = orbit.createOrbit({ target: { x: -3.7, y: 2.0, z: 25 }, azimuth: 3.1, polar: orbit.GLOBAL_LIMITS.maxPolar, radius: orbit.GLOBAL_LIMITS.maxDist });
  orbit.setInstant(s, { target: { x: -3.7, y: 2.0, z: 25 }, azimuth: 3.1, polar: orbit.GLOBAL_LIMITS.maxPolar, radius: orbit.GLOBAL_LIMITS.maxDist });
  s.dragging = true;
  orbit.rotateBy(s, 0.4, 0.2, 1 / 60);
  s.dragging = false;
  orbit.endDrag(s, 0);
  for (let i = 0; i < 900; i++) {
    orbit.step(s, 1 / 60);
    const cam = orbit.cameraPosition(s);
    assert.ok(cam.y - groundHeight(cam.x, cam.z) >= orbit.CAMERA_MARGIN - 1e-9, `fling frame ${i} above terrain`);
  }
  assert.ok(orbit.settled(s), 'fling settles above ground');
});

test('orbiting an indoor target keeps the camera inside the cottage shell', () => {
  // Round 3 replaced round 2's shell box with a ray clamp against
  // the real geometry (interiors.js): the invariant is now that
  // the camera never sits inside solid geometry and its sightline
  // to the target never crosses a wall or partition — sliding
  // along walls, through doorways, and out the open dollhouse
  // front are all fine. (The box bounds failed live: the box edge
  // runs through the bookcase and cabinet.)
  const cottage = BUILDINGS.find((b) => b.id === 'cottage');
  const target = { x: -7, y: 1, z: -4 };
  const perch = (box) => target.x >= box.x0 - 0.1 && target.x <= box.x1 + 0.1
    && target.z >= box.z0 - 0.1 && target.z <= box.z1 + 0.1
    && target.y >= box.y0 - 0.1 && target.y <= box.y1 + 0.45;
  const segCross = (cam, box) => {
    const d = { x: cam.x - target.x, y: cam.y - target.y, z: cam.z - target.z };
    const dist = Math.hypot(d.x, d.y, d.z);
    d.x /= dist; d.y /= dist; d.z /= dist;
    let t0 = -Infinity, t1 = Infinity;
    for (const [o, dc, lo, hi] of [[target.x, d.x, box.x0, box.x1], [target.y, d.y, box.y0, box.y1], [target.z, d.z, box.z0, box.z1]]) {
      if (Math.abs(dc) < 1e-12) { if (o < lo || o > hi) return false; } else {
        let ta = (lo - o) / dc, tb = (hi - o) / dc;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        if (t0 > t1) return false;
      }
    }
    return t0 > 0.25 && t0 < dist - 0.02;
  };
  const inside = (cam) => cottage.blockers.every((box) => {
    const inBox = cam.x > box.x0 - 0.05 && cam.x < box.x1 + 0.05
      && cam.y > box.y0 - 0.05 && cam.y < box.y1 + 0.05
      && cam.z > box.z0 - 0.05 && cam.z < box.z1 + 0.05;
    return !inBox && (perch(box) || !segCross(cam, box));
  });
  // Follow distance around a target deep in the house: a full turn
  // at several polars never puts the camera behind a real wall
  for (const polar of [0.3, 1.0, 1.45, orbit.GLOBAL_LIMITS.maxPolar]) {
    const s = orbit.createOrbit({ target: { x: -7, y: 1, z: -4 }, azimuth: 0, polar, radius: 8 });
    orbit.setInstant(s, { target: { x: -7, y: 1, z: -4 }, azimuth: 0, polar, radius: 8 });
    s.dragging = true;
    for (let i = 0; i < 720; i++) {
      orbit.rotateBy(s, (Math.PI * 2) / 720, 0, 1 / 60);
      orbit.step(s, 1 / 60);
      const cam = orbit.cameraPosition(s);
      assert.ok(inside(cam), `polar ${polar} frame ${i}: camera (${cam.x.toFixed(2)}, ${cam.y.toFixed(2)}, ${cam.z.toFixed(2)}) inside the shell`);
    }
  }
  // an outdoor target is unaffected: the camera is exactly where the
  // spherical state puts it
  const out = orbit.createOrbit({ target: { x: 8, y: 1.2, z: -4 }, azimuth: 2.2, polar: 1.45, radius: 8 });
  orbit.setInstant(out, { target: { x: 8, y: 1.2, z: -4 }, azimuth: 2.2, polar: 1.45, radius: 8 });
  const raw = orbit.offsetFromSpherical(out.cur);
  const cam = orbit.cameraPosition(out);
  assert.ok(Math.abs(cam.x - (raw.x + 8)) < 1e-9 && Math.abs(cam.z - (raw.z - 4)) < 1e-9, 'outdoor camera unclamped');
  // the authored Home view (eye in the front yard, target indoors)
  // renders from its authored eye: the open dollhouse front is not
  // a wall
  const home = orbit.sphericalFromOffset({ x: -4.6 + 6.7, y: 3.1 - 1.25, z: 2.4 + 5.6 });
  const hs = orbit.createOrbit({ target: { x: -6.7, y: 1.25, z: -5.6 }, ...home });
  orbit.setInstant(hs, { target: { x: -6.7, y: 1.25, z: -5.6 }, ...home });
  const hcam = orbit.cameraPosition(hs);
  assert.ok(Math.hypot(hcam.x + 4.6, hcam.y - 3.1, hcam.z - 2.4) < 1e-9, `home eye kept (${hcam.x.toFixed(2)}, ${hcam.y.toFixed(2)}, ${hcam.z.toFixed(2)})`);
  // the Overview (target in the footprint, camera far out) is free
  const ov = orbit.sphericalFromOffset({ x: 0, y: 31, z: 65 });
  const os = orbit.createOrbit({ target: { x: -4, y: 0, z: -5 }, ...ov });
  orbit.setInstant(os, { target: { x: -4, y: 0, z: -5 }, ...ov });
  const ocam = orbit.cameraPosition(os);
  assert.ok(Math.hypot(ocam.x + 4, ocam.y - 31, ocam.z - 60) < 1e-9, 'overview eye kept');
});

test('a full session never puts the camera under the ground or the target out of bounds', () => {
  const s = make();
  const B = orbit.TARGET_BOUNDS;
  const script = [
    () => { s.dragging = true; orbit.rotateBy(s, 2.2, 1.4, 1 / 60); },
    () => { s.dragging = false; orbit.endDrag(s, 0); },
    () => orbit.zoomAt(s, 0.2, orbit.rayAnchor(s, ...Object.values(rayThrough(s.goal, -0.6, 0.5)))),
    () => orbit.panByPixels(s, 400, 300, 800, FOV, 1 / 60),
    () => orbit.focusFlight(s, { x: -30, y: 0, z: 27 }, 0.8),
    () => { s.dragging = true; orbit.rotateBy(s, -1, -2, 1 / 60); orbit.zoomAt(s, 5, null); },
    () => { s.dragging = false; orbit.endDrag(s, 0); },
    () => orbit.flyTo(s, { target: { x: -2.55, y: 1.18, z: -6.3 }, azimuth: 0.2, polar: 1.38, radius: 5.9 }, 1.2),
  ];
  for (const act of script) {
    act();
    for (let i = 0; i < 120; i++) {
      orbit.step(s, 1 / 60);
      const cam = orbit.cameraPosition(s);
      assert.ok(Number.isFinite(cam.x + cam.y + cam.z), 'no NaNs');
      assert.ok(cam.y > 0.02, `camera above ground: ${cam.y}`);
      assert.ok(s.cur.target.x >= B.minX && s.cur.target.x <= B.maxX, 'target x in bounds');
      assert.ok(s.cur.target.y >= B.minY && s.cur.target.y <= B.maxY, 'target y in bounds');
      assert.ok(s.cur.target.z >= B.minZ && s.cur.target.z <= B.maxZ, 'target z in bounds');
      assert.ok(s.cur.polar >= orbit.GLOBAL_LIMITS.minPolar && s.cur.polar <= orbit.GLOBAL_LIMITS.maxPolar, 'polar in limits');
    }
  }
  assert.ok(orbit.settled(s), 'session comes to rest');
});
