// The real frame path, headless: synthetic pointer sequences drive
// the actual orbit brain exactly as controls.js does, main.js's
// preset maths places the camera, and every rendered frame is
// checked against the terrain and the buildings' solid geometry
// (interiors.js). This is the harness for the live failures of
// 2026-12-16: polar descents settling into a black hillside at the
// Shops and Overview, and Follow/Home orbits exiting through walls
// into black wall interiors. Round 2's clamps passed point checks
// (camera above ground, camera inside a box) while the sightline
// to the target ran through hillsides and partitions — so this
// harness asserts the sightline, not just the camera point.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as orbit from '../site/js/orbit.js';
import { groundHeight } from '../site/js/terrain.js';
import { BUILDINGS, buildingAt } from '../site/js/interiors.js';

const DT = 1 / 60;
const RPP = 1.87 / 1920; // controls.js radPerPx at desktop width

// main.js's VIEWS and flyTo maths, desktop aspect
const VIEWS = {
  world: { eye: [11, 14.5, 29], look: [8, 1.2, -4] },
  home: { eye: [-4.6, 3.1, 2.4], look: [-6.7, 1.25, -5.6] },
  overview: { eye: [-4, 31, 60], look: [-4, 0, -5] },
  workbench: { eye: [-1.4, 2.3, -0.6], look: [-2.55, 1.18, -6.3], fit: [1.4, 1.05], orbit: { minAz: -0.2, maxAz: 0.3, minPolar: 1.12, maxPolar: 1.48, minDist: 2.5, maxDist: 9.5 } },
  shelves: { eye: [-6.7, 3.55, -2.3], look: [-6.7, 3.65, -7.5], fit: [2.45, 1.5] },
  library: { eye: [-29.6, 3.3, 8.6], look: [-30.9, 1.6, -4.2] },
  shops: { eye: [-3.7, 5.6, 10], look: [-3.7, 2.0, 25], fit: [7.4, 2.4] },
};
function presetDest(name) {
  const { eye, look, fit } = VIEWS[name];
  const aspect = 1920 / 959;
  const to = { x: look[0], y: look[1], z: look[2] };
  const from = { x: eye[0], y: eye[1], z: eye[2] };
  let narrow = Math.max(1, Math.min(2.1, 1.35 / aspect));
  const dist = Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z);
  if (fit) {
    const tanV = Math.tan((36 * Math.PI) / 360);
    const need = Math.max(fit[0] / (tanV * aspect), fit[1] / tanV);
    narrow = Math.max(1, Math.min(4.5, need / dist));
  }
  const off = { x: (from.x - to.x) * narrow, y: (from.y - to.y) * narrow, z: (from.z - to.z) * narrow };
  return { target: to, ...orbit.sphericalFromOffset(off) };
}
function goInstant(state, name) {
  orbit.setFence(state, VIEWS[name].orbit ?? null);
  orbit.setInstant(state, presetDest(name));
}
function goFlight(state, name) {
  orbit.setFence(state, null);
  const dest = presetDest(name);
  const travel = Math.hypot(dest.target.x - state.cur.target.x, dest.target.y - state.cur.target.y, dest.target.z - state.cur.target.z)
    + Math.abs(dest.radius - state.cur.radius);
  orbit.flyTo(state, dest, Math.min(1.6, Math.max(0.8, 0.7 + travel * 0.015)));
  return VIEWS[name].orbit ?? null;
}

// ---- frame checks -------------------------------------------------

function rayInterval(o, d, b, expand = 0) {
  let t0 = -Infinity, t1 = Infinity;
  for (const [oc, dc, lo, hi] of [
    [o.x, d.x, b.x0 - expand, b.x1 + expand],
    [o.y, d.y, b.y0 - expand, b.y1 + expand],
    [o.z, d.z, b.z0 - expand, b.z1 + expand],
  ]) {
    if (Math.abs(dc) < 1e-12) {
      if (oc < lo || oc > hi) return null;
    } else {
      let ta = (lo - oc) / dc, tb = (hi - oc) / dc;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      if (t0 > t1) return null;
    }
  }
  return [t0, t1];
}
const insideBox = (p, b, e = 0) => p.x >= b.x0 - e && p.x <= b.x1 + e && p.y >= b.y0 - e && p.y <= b.y1 + e && p.z >= b.z0 - e && p.z <= b.z1 + e;

function checkFrame(state, label, violations) {
  const pos = orbit.cameraPosition(state, {});
  const t = state.cur.target;
  const at = (msg) => { if (violations.length < 12) violations.push(`${label}: ${msg} cam=(${pos.x.toFixed(2)},${pos.y.toFixed(2)},${pos.z.toFixed(2)}) tgt=(${t.x.toFixed(2)},${t.y.toFixed(2)},${t.z.toFixed(2)}) r=${state.cur.radius.toFixed(2)} pol=${state.cur.polar.toFixed(3)} az=${state.cur.azimuth.toFixed(3)}`); };

  // camera above the terrain under it
  const clearance = pos.y - groundHeight(pos.x, pos.z);
  if (clearance < 0.3) at(`camera ${clearance.toFixed(3)} above terrain (<0.3)`);

  // the sightline to the target clears the terrain: a camera legally
  // above its own patch of hillside still sees black when the slope
  // between it and the target rises through the view ray
  const dist = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
  const N = 48;
  let minSight = Infinity;
  for (let i = 2; i <= N; i++) {
    const f = i / N;
    const x = t.x + (pos.x - t.x) * f, y = t.y + (pos.y - t.y) * f, z = t.z + (pos.z - t.z) * f;
    minSight = Math.min(minSight, y - groundHeight(x, z));
  }
  if (minSight < 0.08) at(`sightline terrain clearance ${minSight.toFixed(3)} (<0.08) — slope blocks the view`);

  // never inside solid geometry, whatever the target is doing
  for (const b of BUILDINGS) {
    for (const box of b.blockers) {
      if (insideBox(pos, box, 0.05)) at(`camera inside ${b.id} geometry ${JSON.stringify(box)}`);
    }
  }

  // while the target is indoors at room distance, the camera stays
  // on the target's side of every wall: the segment to the target
  // crosses no blocker (doorway gaps and the open fronts are not
  // blockers; a blocker the target itself sits in — the bed, the
  // cabinet — may be exited, not crossed into)
  const hit = buildingAt(t);
  if (hit && hit.depth >= 0.3 && state.cur.radius <= 18) {
    const d = { x: (pos.x - t.x) / dist, y: (pos.y - t.y) / dist, z: (pos.z - t.z) / dist };
    for (const box of hit.building.blockers) {
      // furniture the target perches in or on (the chair he reads
      // in, the bed) is exited by the sightline, not crossed into
      const perch = t.x >= box.x0 - 0.1 && t.x <= box.x1 + 0.1
        && t.z >= box.z0 - 0.1 && t.z <= box.z1 + 0.1
        && t.y >= box.y0 - 0.1 && t.y <= box.y1 + 0.45;
      if (perch) continue;
      const iv = rayInterval(t, d, box, 0);
      if (iv && iv[0] > 0.25 && iv[0] < dist - 0.02) {
        at(`sightline crosses ${hit.building.id} blocker ${JSON.stringify(box)} at ${iv[0].toFixed(2)} of ${dist.toFixed(2)}`);
      }
    }
  }
  return pos;
}

// ---- pointer simulation (controls.js's exact calls) ---------------

function makeSim(name) {
  const state = orbit.createOrbit(presetDest(name));
  goInstant(state, name);
  const violations = [];
  let frame = 0;
  const stepFrame = (label, opts = {}) => {
    orbit.step(state, DT, opts);
    frame++;
    checkFrame(state, `${label} f${frame}`, violations);
  };
  return {
    state, violations,
    drag(label, dxPer, dyPer, frames, opts = {}) {
      state.dragging = true;
      for (let i = 0; i < frames; i++) {
        orbit.rotateBy(state, -dxPer * RPP, -dyPer * RPP, DT);
        stepFrame(label, opts);
      }
    },
    release(label, idleMs, settleFrames = 240, opts = {}) {
      state.dragging = false;
      orbit.endDrag(state, idleMs);
      for (let i = 0; i < settleFrames; i++) stepFrame(label, opts);
    },
    wheel(label, scale, times, opts = {}) {
      for (let i = 0; i < times; i++) { orbit.zoomAt(state, scale, null); stepFrame(label, opts); }
    },
    idle(label, frames, opts = {}) { for (let i = 0; i < frames; i++) stepFrame(label, opts); },
    flight(label, name, opts = {}) {
      const fence = goFlight(state, name);
      let guard = 0;
      while (state.flight && guard++ < 600) stepFrame(label, opts);
      if (fence) orbit.setFence(state, fence);
      for (let i = 0; i < 30; i++) stepFrame(label, opts);
    },
    assertClean(what) {
      assert.equal(violations.length, 0, `${what}:\n${violations.join('\n')}`);
    },
  };
}

// polar descent = dragging up (dy negative) drives polar toward its
// max and the camera down; a fling releases with the velocity kept
function polarFling(sim, label, opts = {}) {
  sim.drag(label, 0, -14, 26, opts);
  sim.release(label, 0, 300, opts);
}

test('Shops: zoomed out, polar descents and flings never settle into the hillside', () => {
  const sim = makeSim('shops');
  sim.wheel('shops zoom out', 1.12, 24); // radius ~15 -> ~240 clamped to 180
  sim.wheel('shops zoom in a touch', 0.92, 6);
  // swing round to the south side, then drive the camera down hard
  sim.drag('shops azimuth to south', -18, 0, 90);
  sim.release('shops azimuth settle', 200, 120);
  for (let i = 0; i < 4; i++) polarFling(sim, `shops polar fling ${i}`);
  // a full azimuthal sweep at descended polar, flinging as we go
  for (let k = 0; k < 8; k++) {
    sim.drag(`shops sweep ${k}`, -16, -6, 40);
    sim.release(`shops sweep fling ${k}`, 0, 200);
  }
  sim.assertClean('Shops polar descents');
});

test('Overview: polar flings clear the slopes and the orbit stays free', () => {
  const sim = makeSim('overview');
  for (let k = 0; k < 6; k++) {
    sim.drag(`overview azimuth ${k}`, -20, 0, 30);
    sim.release(`overview settle ${k}`, 200, 90);
    polarFling(sim, `overview polar fling ${k}`);
    const pos = orbit.cameraPosition(sim.state, {});
    const t = sim.state.cur.target;
    const d = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
    assert.ok(d > 40, `overview camera not pulled indoors (dist ${d.toFixed(1)})`);
  }
  sim.assertClean('Overview polar flings');
});

test('Follow at the library: full orbits stay inside the room', () => {
  const sim = makeSim('library');
  const follow = { followTarget: { x: -28, y: 1.35, z: -2.95 } }; // Button reading
  sim.idle('library follow settle', 60, follow);
  sim.drag('library orbit cw', 6, 0, 220, follow);
  sim.release('library cw settle', 200, 120, follow);
  sim.drag('library orbit ccw', -6, 0, 220, follow);
  sim.release('library ccw fling', 0, 300, follow);
  sim.drag('library orbit low', 7, -5, 160, follow);
  sim.release('library low fling', 0, 300, follow);
  sim.assertClean('Follow library orbit');
});

test('Follow at the library shelves and window: orbits stay inside', () => {
  for (const [label, ft] of [
    ['libShelf', { x: -30.7, y: 1.2, z: -6.7 }],
    ['libWindow', { x: -35.4, y: 1.47, z: -4.6 }],
    ['libFire', { x: -28, y: 1.35, z: -5.45 }],
  ]) {
    const sim = makeSim('library');
    const follow = { followTarget: ft };
    sim.idle(`${label} settle`, 90, follow);
    sim.drag(`${label} orbit`, 6, -2, 200, follow);
    sim.release(`${label} fling`, 0, 300, follow);
    sim.drag(`${label} orbit back`, -8, 3, 160, follow);
    sim.release(`${label} settle`, 200, 120, follow);
    sim.assertClean(`Follow ${label} orbit`);
  }
});

test('Home: full orbits stay inside the cottage', () => {
  const sim = makeSim('home');
  sim.drag('home orbit cw', 5, 0, 260);
  sim.release('home cw settle', 200, 120);
  sim.drag('home orbit ccw low', -6, -4, 220);
  sim.release('home ccw fling', 0, 300);
  sim.drag('home orbit high', 6, 6, 200);
  sim.release('home high fling', 0, 300);
  sim.assertClean('Home orbit');
});

test('Follow at the cottage table and bed: orbits stay inside', () => {
  for (const [label, view, ft] of [
    ['homeTable', 'home', { x: -11.25, y: 1.2, z: -3.3 }],
    ['sleep', 'home', { x: -6.45, y: 1.71, z: -6.08 }],
    ['homeShelf', 'shelves', { x: -7.8, y: 1.2, z: -6.0 }],
  ]) {
    const sim = makeSim(view);
    const follow = { followTarget: ft };
    sim.idle(`${label} settle`, 90, follow);
    sim.drag(`${label} orbit`, 6, -2, 220, follow);
    sim.release(`${label} fling`, 0, 300, follow);
    sim.drag(`${label} orbit back`, -7, 4, 180, follow);
    sim.release(`${label} settle`, 200, 120, follow);
    sim.assertClean(`Follow ${label} orbit`);
  }
});

test('flights between presets never pass through geometry', () => {
  const sim = makeSim('home');
  for (const name of ['overview', 'shops', 'library', 'home', 'workbench', 'shelves', 'library', 'overview', 'home']) {
    sim.flight(`flight to ${name}`, name);
  }
  sim.assertClean('preset flights');
});

test('workbench fence: aggressive drags keep the camera in the bench room', () => {
  const sim = makeSim('workbench');
  sim.drag('bench drag west', 30, -20, 120);
  sim.release('bench west fling', 0, 300);
  sim.drag('bench drag east', -30, 20, 120);
  sim.release('bench east fling', 0, 300);
  sim.wheel('bench zoom out', 1.15, 20);
  sim.drag('bench orbit at fence', 12, -8, 160);
  sim.release('bench settle', 0, 300);
  sim.assertClean('workbench fence');
});

test('preset framing is unchanged by the clamps', () => {
  for (const name of Object.keys(VIEWS)) {
    const s = orbit.createOrbit(presetDest(name));
    goInstant(s, name);
    const pos = orbit.cameraPosition(s, {});
    const dest = presetDest(name);
    const raw = orbit.offsetFromSpherical(dest);
    const eye = { x: raw.x + dest.target.x, y: raw.y + dest.target.y, z: raw.z + dest.target.z };
    const off = Math.hypot(pos.x - eye.x, pos.y - eye.y, pos.z - eye.z);
    assert.ok(off < 0.05, `${name} preset eye moved by ${off.toFixed(3)}`);
  }
});
