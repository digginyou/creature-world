// Round 4: the live conditions round 3's harness missed. The device
// browser that failed on 2026-12-16 21:30 EST renders slowly and at
// phone size, and every one of those facts changes the numbers:
//   - phone aspect: the Shops fit pullback puts the preset at radius
//     ~49, where round 3's indoor clamp (faded out by radius 30) is
//     inactive — the desktop harness orbited at radius 15, clamped.
//   - slow frames: pointermove delivery throttles to the frame rate,
//     so controls.js sees one event per frame carrying the summed
//     delta, with its dt capped at 0.1s — fling velocity comes out
//     several times too large at 5fps.
//   - wheel zoom uses the cursor anchor (round 3 tested anchor=null),
//     so repeated zoom-outs march the target away from the cursor.
//   - Follow's target walks and turns (round 3 kept it still).
// This harness drives raw pointer streams through controls.js's exact
// conversions at 390x844, sweeps frame dt over {1/5..1/60}, and
// asserts the rendered camera every frame: above terrain, sightline
// clear of terrain AND blockers, never collapsed closer than the
// visitor asked for, and settled states that keep the subject framed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as orbit from '../site/js/orbit.js';
import { makeControls } from '../site/js/controls.js';
import { groundHeight } from '../site/js/terrain.js';
import { BUILDINGS } from '../site/js/interiors.js';

const W = 390, H = 844; // phone CSS pixels (DPR does not change CSS px)
const ASPECT = W / H;
const FOV = 36;
const RPP = 1.87 / W; // controls.js radPerPx at phone width
const DTS = [1 / 5, 1 / 10, 1 / 20, 1 / 30, 1 / 60];

// mirrors main.js's frame step: main hands orbit.step the frame dt.
// Round 4 moved the cap+substepping inside step(), so main passes the
// raw frame dt (capped at 0.25s for tab-switch gaps) — keep in sync.
const frameStep = (s, rawDt, opts) => orbit.step(s, Math.min(rawDt, 0.25), opts);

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
  const to = { x: look[0], y: look[1], z: look[2] };
  const from = { x: eye[0], y: eye[1], z: eye[2] };
  let narrow = Math.max(1, Math.min(2.1, 1.35 / ASPECT));
  const dist = Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z);
  if (fit) {
    const tanV = Math.tan((FOV * Math.PI) / 360);
    const need = Math.max(fit[0] / (tanV * ASPECT), fit[1] / tanV);
    narrow = Math.max(1, Math.min(4.5, need / dist));
  }
  const off = { x: (from.x - to.x) * narrow, y: (from.y - to.y) * narrow, z: (from.z - to.z) * narrow };
  return { target: to, ...orbit.sphericalFromOffset(off) };
}
function goInstant(state, name) {
  orbit.setFence(state, VIEWS[name].orbit ?? null);
  orbit.setInstant(state, presetDest(name));
}

// ---- geometry helpers (same maths the page asserts against) -------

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
const isPerch = (t, b) => t.x >= b.x0 - 0.1 && t.x <= b.x1 + 0.1
  && t.z >= b.z0 - 0.1 && t.z <= b.z1 + 0.1
  && t.y >= b.y0 - 0.1 && t.y <= b.y1 + 0.45;

// building engagement as the fix defines it: target within the
// footprint expanded by 1.5 (porch and doorway included), below top
function engagedBuilding(t) {
  let best = null;
  for (const b of BUILDINGS) {
    const f = b.footprint;
    if (t.y > f.topY) continue;
    const depth = Math.min(t.x - f.minX, f.maxX - t.x, t.z - f.minZ, f.maxZ - t.z);
    if (depth > -1.5 && (!best || depth > best.depth)) best = { building: b, depth };
  }
  return best;
}

// project a world point to NDC through the rendered camera
function project(state, p) {
  const pos = orbit.cameraPosition(state, {});
  const t = state.cur.target;
  const fwd = { x: t.x - pos.x, y: t.y - pos.y, z: t.z - pos.z };
  const fl = Math.hypot(fwd.x, fwd.y, fwd.z) || 1;
  fwd.x /= fl; fwd.y /= fl; fwd.z /= fl;
  // right = normalize(cross(fwd, worldUp)) with three.js lookAt handedness
  let right = { x: -fwd.z, y: 0, z: fwd.x };
  const rl = Math.hypot(right.x, right.z) || 1;
  right = { x: right.x / rl, y: 0, z: right.z / rl };
  const up = {
    x: right.y * fwd.z - right.z * fwd.y,
    y: right.z * fwd.x - right.x * fwd.z,
    z: right.x * fwd.y - right.y * fwd.x,
  };
  const v = { x: p.x - pos.x, y: p.y - pos.y, z: p.z - pos.z };
  const zc = v.x * fwd.x + v.y * fwd.y + v.z * fwd.z;
  const tanV = Math.tan((FOV * Math.PI) / 360);
  return {
    x: (v.x * right.x + v.y * right.y + v.z * right.z) / (zc * tanV * ASPECT),
    y: (v.x * up.x + v.y * up.y + v.z * up.z) / (zc * tanV),
    z: zc,
  };
}

// pointer ray through the rendered camera, as main.js's rayAt builds it
function rayAt(state, px, py) {
  const pos = orbit.cameraPosition(state, {});
  const t = state.cur.target;
  const fwd = { x: t.x - pos.x, y: t.y - pos.y, z: t.z - pos.z };
  const fl = Math.hypot(fwd.x, fwd.y, fwd.z) || 1;
  fwd.x /= fl; fwd.y /= fl; fwd.z /= fl;
  let right = { x: -fwd.z, y: 0, z: fwd.x };
  const rl = Math.hypot(right.x, right.z) || 1;
  right = { x: right.x / rl, y: 0, z: right.z / rl };
  const up = {
    x: right.y * fwd.z - right.z * fwd.y,
    y: right.z * fwd.x - right.x * fwd.z,
    z: right.x * fwd.y - right.y * fwd.x,
  };
  const tanV = Math.tan((FOV * Math.PI) / 360);
  const nx = (px / W) * 2 - 1, ny = -(py / H) * 2 + 1;
  const dir = {
    x: fwd.x + right.x * nx * tanV * ASPECT + up.x * ny * tanV,
    y: fwd.y + right.y * nx * tanV * ASPECT + up.y * ny * tanV,
    z: fwd.z + right.z * nx * tanV * ASPECT + up.z * ny * tanV,
  };
  const dl = Math.hypot(dir.x, dir.y, dir.z);
  dir.x /= dl; dir.y /= dl; dir.z /= dl;
  return { origin: pos, dir };
}

// ---- per-frame assertions ------------------------------------------

function checkFrame(state, label, violations, { settled = false } = {}) {
  const pos = orbit.cameraPosition(state, {});
  const t = state.cur.target;
  const at = (msg) => {
    if (violations.length < 14) {
      violations.push(`${label}: ${msg} cam=(${pos.x.toFixed(2)},${pos.y.toFixed(2)},${pos.z.toFixed(2)}) tgt=(${t.x.toFixed(2)},${t.y.toFixed(2)},${t.z.toFixed(2)}) r=${state.cur.radius.toFixed(2)} pol=${state.cur.polar.toFixed(3)} az=${state.cur.azimuth.toFixed(3)}`);
    }
  };
  const dist = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);

  // (a) camera above terrain, sightline clear of terrain — with a
  // crest margin that grows with distance: a segment grazing a crest
  // at 180 units leaves the subject hidden behind the slope even
  // though the target point itself is technically visible
  const clearance = pos.y - groundHeight(pos.x, pos.z);
  if (clearance < 0.3) at(`camera ${clearance.toFixed(3)} above terrain (<0.3)`);
  const N = 64;
  let minSight = Infinity, minMidSight = Infinity;
  for (let i = 2; i <= N; i++) {
    const f = i / N;
    const x = t.x + (pos.x - t.x) * f, y = t.y + (pos.y - t.y) * f, z = t.z + (pos.z - t.z) * f;
    const c = y - groundHeight(x, z);
    minSight = Math.min(minSight, c);
    if (f >= 0.15 && f <= 0.85) minMidSight = Math.min(minMidSight, c);
  }
  if (minSight < 0.08) at(`sightline terrain clearance ${minSight.toFixed(3)} (<0.08)`);
  const crestMargin = Math.max(0.25, 0.006 * dist);
  if (minMidSight < crestMargin) at(`mid-sightline crest clearance ${minMidSight.toFixed(3)} (<${crestMargin.toFixed(2)}) — subject grazes a crest`);

  // never inside solid geometry
  for (const b of BUILDINGS) {
    for (const box of b.blockers) {
      if (insideBox(pos, box, 0.05)) at(`camera inside ${b.id} geometry ${JSON.stringify(box)}`);
    }
  }

  // lookAt must never degenerate
  if (dist < 0.5) at(`camera-target distance ${dist.toFixed(3)} (<0.5) — lookAt degenerates`);

  // (b) engaged with a building at room scale: no collapse, no wall crossing
  const hit = engagedBuilding(t);
  if (hit && state.cur.radius < 34) {
    // round 5 I3 floor: orbit/fling gestures never render below
    // 1.6 (a deliberate zoom-in may go to 1.2 and is respected)
    const userR = state.userRadius ?? state.cur.radius;
    const floor = Math.min(state.cur.radius, userR < 1.6 ? Math.max(1.2, userR) : 1.6);
    if (dist < floor - 0.06) at(`rendered distance ${dist.toFixed(2)} collapsed below ${floor.toFixed(2)} (desired ${state.cur.radius.toFixed(2)})`);
    const d = { x: (pos.x - t.x) / dist, y: (pos.y - t.y) / dist, z: (pos.z - t.z) / dist };
    for (const box of hit.building.blockers) {
      if (isPerch(t, box)) continue;
      const iv = rayInterval(t, d, box, 0);
      if (iv && iv[0] > 0.25 && iv[0] < dist - 0.02) {
        at(`sightline crosses ${hit.building.id} blocker ${JSON.stringify(box)} at ${iv[0].toFixed(2)} of ${dist.toFixed(2)}`);
      }
    }
  }

  // target projects to frame centre (lookAt) — assert the projection
  // machinery agrees, which fails when dist collapses toward zero
  const ndc = project(state, t);
  if (Math.abs(ndc.x) > 0.6 || Math.abs(ndc.y) > 0.6 || ndc.z <= 0) {
    at(`target projects to (${ndc.x.toFixed(2)},${ndc.y.toFixed(2)}) — outside central frame`);
  }

  // (c) settled: effective polar never looks up from below the subject
  if (settled) {
    const effPolar = Math.acos(Math.min(1, Math.max(-1, (pos.y - t.y) / Math.max(dist, 1e-6))));
    if (effPolar > 1.62) at(`settled effective polar ${effPolar.toFixed(3)} (>1.62) — camera below subject looking up`);
  }
  return pos;
}

// ---- live input simulation -----------------------------------------
// Pointer paths are velocities in CSS px/s. Delivery is throttled to
// the frame rate (one event per frame, summed delta), which is how a
// busy device browser behaves; controls.js's dt formula then caps at
// 0.1s while the delta accumulated over the whole frame.

function makeSim(name, dt) {
  const state = orbit.createOrbit(presetDest(name));
  goInstant(state, name);
  const violations = [];
  let frame = 0;
  const stepFrame = (label, opts = {}) => {
    frameStep(state, dt, opts);
    frame++;
    checkFrame(state, `${label} f${frame}`, violations);
  };
  const eventDt = Math.min(0.1, Math.max(0.001, dt)); // controls.js formula
  return {
    state, violations, dt,
    // drag at (vx, vy) px/s for `seconds` of wall time
    drag(label, vx, vy, seconds, opts = {}) {
      state.dragging = true;
      const frames = Math.max(1, Math.round(seconds / dt));
      for (let i = 0; i < frames; i++) {
        orbit.rotateBy(state, -vx * dt * RPP, -vy * dt * RPP, eventDt);
        stepFrame(label, opts);
      }
    },
    // right-drag / two-finger pan at (vx, vy) px/s
    pan(label, vx, vy, seconds, opts = {}) {
      state.dragging = true;
      const frames = Math.max(1, Math.round(seconds / dt));
      for (let i = 0; i < frames; i++) {
        orbit.panByPixels(state, vx * dt, vy * dt, H, FOV, eventDt);
        stepFrame(label, opts);
      }
    },
    release(label, idleMs, settleSeconds = 4, opts = {}) {
      state.dragging = false;
      orbit.endDrag(state, idleMs);
      const frames = Math.round(settleSeconds / dt);
      for (let i = 0; i < frames; i++) stepFrame(label, opts);
      checkFrame(state, `${label} SETTLED`, violations, { settled: true });
    },
    // wheel ticks at a cursor position, controls.js's exact scale
    // and anchor (the scene point under the cursor)
    wheel(label, deltaY, times, px = W / 2, py = H / 2, opts = {}) {
      for (let i = 0; i < times; i++) {
        const scale = Math.exp(deltaY * 0.0011);
        const r = rayAt(state, px, py);
        const anchor = orbit.sceneAnchor(state, r.origin, r.dir, {});
        orbit.zoomAt(state, Math.min(1.7, Math.max(0.6, scale)), anchor);
        stepFrame(label, opts);
      }
    },
    idle(label, seconds, opts = {}) {
      const frames = Math.round(seconds / dt);
      for (let i = 0; i < frames; i++) stepFrame(label, opts);
    },
    assertClean(what) {
      assert.equal(violations.length, 0, `${what}:\n${violations.join('\n')}`);
    },
  };
}

// shop roof points: visible from the plaza and from behind, unlike
// the signs — a settle is framed when a building actually shows
const SHOP_POINTS = [
  { x: -8.6, y: 4.5, z: 27.2 }, // Timber & Tack
  { x: -4.0, y: 3.0, z: 28.4 }, // Seed & Soil
  { x: 0.6, y: 4.3, z: 27.1 }, // Ink & Paper
];
function segmentClearance(a, b) {
  let m = Infinity;
  const N = 80;
  for (let i = 1; i < N; i++) {
    const f = i / N;
    m = Math.min(m, a.y + (b.y - a.y) * f - groundHeight(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f));
  }
  return m;
}
function assertShopsFramed(sim, label) {
  const pos = orbit.cameraPosition(sim.state, {});
  const t = sim.state.cur.target;
  const dist = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
  // the target must not have marched up into the air above the shops
  const lift = t.y - groundHeight(t.x, t.z);
  assert.ok(lift <= 3.5, `${label}: target lifted ${lift.toFixed(2)} above ground (zoom-anchor march) tgt=(${t.x.toFixed(1)},${t.y.toFixed(1)},${t.z.toFixed(1)})`);
  const visible = SHOP_POINTS.some((s) => {
    const n = project(sim.state, s);
    return n.z > 0 && Math.abs(n.x) <= 0.9 && Math.abs(n.y) <= 0.9 && segmentClearance(pos, s) >= 0.25;
  });
  assert.ok(visible, `${label}: no shop building visible (occluded or out of frame) cam=(${pos.x.toFixed(1)},${pos.y.toFixed(1)},${pos.z.toFixed(1)}) dist=${dist.toFixed(1)}`);
}

// a walking follow target: waypoints at ~1.1 u/s with pauses
function walkerPath(points) {
  return (t) => {
    let remaining = t * 1.1;
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const seg = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (remaining <= seg) {
        const f = seg === 0 ? 0 : remaining / seg;
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
      }
      remaining -= seg;
    }
    return points[points.length - 1];
  };
}

for (const dt of DTS) {
  const tag = `dt=1/${Math.round(1 / dt)}`;

  test(`Shops phone (${tag}): zoom-out at low cursor, polar flings keep the subject`, () => {
    const sim = makeSim('shops', dt);
    // drag up hard at the preset first (live failure 1, verbatim)
    sim.drag('shops preset polar drag', 0, -520, 0.5);
    sim.release('shops preset polar fling', 0, 4);
    assertShopsFramed(sim, 'preset polar fling');
    // zoom out hard with the cursor low in the frame (live failure 1)
    sim.wheel('shops zoom out low cursor', 120, 26, W / 2, 700);
    sim.release('shops zoom settle', 200, 2);
    assertShopsFramed(sim, 'after zoom-out');
    // drag up hard at the preset, fling, repeat (live failure 1)
    for (let i = 0; i < 3; i++) {
      sim.drag(`shops polar drag ${i}`, 0, -520, 0.5);
      sim.release(`shops polar fling ${i}`, 0, 4);
      assertShopsFramed(sim, `after polar fling ${i}`);
    }
    // azimuth flings both ways, then polar again from the new side
    sim.drag('shops azimuth fling cw', -700, 0, 0.45);
    sim.release('shops azimuth cw settle', 0, 4);
    sim.drag('shops azimuth fling ccw', 700, -200, 0.45);
    sim.release('shops azimuth ccw settle', 0, 4);
    sim.drag('shops polar drag late', 120, -520, 0.5);
    sim.release('shops polar late settle', 0, 4);
    assertShopsFramed(sim, 'after late polar fling');
    // zoom back in toward the shops with a centred cursor
    sim.wheel('shops zoom in', -120, 14, W / 2, H / 2);
    sim.release('shops final settle', 200, 2);
    assertShopsFramed(sim, 'final');
    sim.assertClean(`Shops phone ${tag}`);
  });

  test(`Follow at home phone (${tag}): 360 orbits around a walking Button`, () => {
    const sim = makeSim('home', dt);
    const path = walkerPath([
      { x: -6.45, y: 1.71, z: -6.08 }, // in bed
      { x: -6.7, y: 0.85, z: -3.4 }, // bedside
      { x: -5.2, y: 0.85, z: -1.8 }, // hall
      { x: -2.2, y: 1.37, z: -5.38 }, // bench seat
      { x: -7.8, y: 0.85, z: -6.0 }, // shelves
      { x: -6.45, y: 1.71, z: -6.08 }, // back to bed
    ]);
    let t = 0;
    const follow = () => ({ followTarget: path(t) });
    const tick = () => { t += dt; return follow(); };
    // settle onto him in bed, then orbit hard both ways (live failure 2)
    sim.idle('follow settle', 2, follow());
    sim.drag('follow orbit cw', 420, 0, 2.6, tick());
    sim.release('follow cw fling', 0, 3, tick());
    sim.drag('follow orbit ccw low', -420, -160, 2.6, tick());
    sim.release('follow ccw fling', 0, 3, tick());
    // he walks while the visitor keeps orbiting
    sim.drag('follow walk orbit', 300, -80, 6, tick());
    sim.release('follow walk fling', 0, 3, tick());
    sim.drag('follow walk orbit back', -300, 60, 6, tick());
    sim.release('follow final settle', 200, 3, tick());
    sim.assertClean(`Follow home phone ${tag}`);
  });

  test(`Home preset phone (${tag}): 360 orbit, polar flings, zoom-out orbit`, () => {
    const sim = makeSim('home', dt);
    sim.drag('home orbit cw', 380, 0, 2.8);
    sim.release('home cw fling', 0, 3);
    sim.drag('home orbit ccw low', -380, -180, 2.8);
    sim.release('home ccw fling', 0, 3);
    sim.drag('home polar drag', 0, -520, 0.6);
    sim.release('home polar fling', 0, 3);
    sim.wheel('home zoom out', 120, 12, W / 2, 620);
    sim.drag('home zoomed orbit', 420, -120, 2.6);
    sim.release('home zoomed fling', 0, 3);
    sim.wheel('home zoom in', -120, 8, W / 2, H / 2);
    sim.release('home final settle', 200, 2);
    sim.assertClean(`Home phone ${tag}`);
  });

  test(`Library preset phone (${tag}): orbits and zoomed orbits stay in the room`, () => {
    const sim = makeSim('library', dt);
    sim.drag('library orbit cw', 380, 0, 2.8);
    sim.release('library cw fling', 0, 3);
    sim.wheel('library zoom out', 120, 10, W / 2, 620);
    sim.drag('library zoomed orbit', -420, -140, 2.8);
    sim.release('library zoomed fling', 0, 3);
    sim.drag('library polar drag', 80, -520, 0.6);
    sim.release('library polar fling', 0, 3);
    sim.wheel('library zoom in', -120, 8, W / 2, H / 2);
    sim.drag('library final orbit', 300, 80, 2.2);
    sim.release('library final settle', 200, 2);
    sim.assertClean(`Library phone ${tag}`);
  });

  test(`Overview phone (${tag}): polar flings still pass (regression guard)`, () => {
    const sim = makeSim('overview', dt);
    for (let k = 0; k < 3; k++) {
      sim.drag(`overview azimuth ${k}`, -500, 0, 0.6);
      sim.release(`overview settle ${k}`, 200, 2);
      sim.drag(`overview polar ${k}`, 0, -520, 0.5);
      sim.release(`overview polar fling ${k}`, 0, 3);
      const pos = orbit.cameraPosition(sim.state, {});
      const t = sim.state.cur.target;
      const d = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
      assert.ok(d > 40, `overview camera not pulled indoors (dist ${d.toFixed(1)})`);
    }
    sim.assertClean(`Overview phone ${tag}`);
  });

  test(`Workbench phone (${tag}): fence cone still holds (regression guard)`, () => {
    const sim = makeSim('workbench', dt);
    sim.drag('bench drag west', 600, -400, 1.2);
    sim.release('bench west fling', 0, 3);
    sim.drag('bench drag east', -600, 400, 1.2);
    sim.release('bench east fling', 0, 3);
    sim.wheel('bench zoom out', 120, 10, W / 2, H / 2);
    sim.drag('bench orbit at fence', 300, -200, 1.6);
    sim.release('bench settle', 0, 3);
    sim.assertClean(`Workbench phone ${tag}`);
  });
}

// ---- round 5: reframed invariants, driven through controls.js -----
// Rounds 2-4 over-constrained ("camera stays in the room") and still
// failed live. The house is a dollhouse with an open front: orbiting
// outside it is fine. What must never happen is only:
//   I1 no settle inside terrain/geometry, no slope filling the screen
//   I2 at settle the subject is framed and visible (central 70%)
//   I3 distance never collapses below 1.6 from orbit/fling gestures
//      (deliberate zoom-in stops at 1.2)
//   I4 the camera never transits solid walls/partitions/furniture;
//      Follow orbits complete a full 360 without wedging
//   I5 Shops/Overview max zoom-out: sightline clears the intervening
//      crest by >= 1.5 at the crest point
// These tests drive the REAL controls.js (pointer/wheel/pinch events
// on a phone-size stub canvas), not orbit calls, so deltaMode,
// pointer capture and pinch pan+zoom interplay are the live ones.

function crestInfo(t, pos) {
  const horiz = Math.hypot(pos.x - t.x, pos.z - t.z);
  const N = Math.max(48, Math.min(240, Math.ceil(horiz / 0.75)));
  let crestGround = -Infinity, crestClear = Infinity, minClear = Infinity;
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const x = t.x + (pos.x - t.x) * f, y = t.y + (pos.y - t.y) * f, z = t.z + (pos.z - t.z) * f;
    const g = groundHeight(x, z);
    if (f >= 0.03) minClear = Math.min(minClear, y - g);
    if (f >= 0.08 && f <= 0.92 && g > crestGround) { crestGround = g; crestClear = y - g; }
  }
  return { crestGround, crestClear, minClear };
}

function segmentBlocker(t, pos, { allBuildings = true } = {}) {
  const dist = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
  if (dist < 1e-6) return null;
  const d = { x: (pos.x - t.x) / dist, y: (pos.y - t.y) / dist, z: (pos.z - t.z) / dist };
  for (const b of BUILDINGS) {
    if (!allBuildings && b.id === 'shops') continue;
    for (const box of b.blockers) {
      if (isPerch(t, box)) continue;
      const iv = rayInterval(t, d, box, 0);
      if (iv && iv[0] > 0.25 && iv[0] < dist - 0.02) return { building: b.id, box, at: iv[0], dist };
    }
  }
  return null;
}

function checkInvariants(state, label, violations, prevPos, { settled = false, subject = false } = {}) {
  const pos = orbit.cameraPosition(state, {});
  const t = state.cur.target;
  const at = (msg) => {
    if (violations.length < 16) {
      violations.push(`${label}: ${msg} cam=(${pos.x.toFixed(2)},${pos.y.toFixed(2)},${pos.z.toFixed(2)}) tgt=(${t.x.toFixed(2)},${t.y.toFixed(2)},${t.z.toFixed(2)}) r=${state.cur.radius.toFixed(2)} pol=${state.cur.polar.toFixed(3)} az=${state.cur.azimuth.toFixed(3)}`);
    }
  };
  const dist = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
  // I1: never inside terrain or geometry; sightline never through a slope
  const camClear = pos.y - groundHeight(pos.x, pos.z);
  if (camClear < 0.3) at(`I1 camera ${camClear.toFixed(3)} above terrain (<0.3)`);
  for (const b of BUILDINGS) {
    for (const box of b.blockers) {
      if (insideBox(pos, box, 0.05)) at(`I1 camera inside ${b.id} geometry ${JSON.stringify(box)}`);
    }
  }
  const crest = crestInfo(t, pos);
  if (crest.minClear < 0.08) at(`I1 sightline terrain clearance ${crest.minClear.toFixed(3)} (<0.08)`);
  // I4 transit: the path from last frame's camera to this one must
  // not pass through solid geometry (a pop through a wall is a transit)
  if (prevPos) {
    const steps = 24;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const p = { x: prevPos.x + (pos.x - prevPos.x) * f, y: prevPos.y + (pos.y - prevPos.y) * f, z: prevPos.z + (pos.z - prevPos.z) * f };
      let hit = false;
      for (const b of BUILDINGS) {
        for (const box of b.blockers) if (insideBox(p, box, 0.02)) { hit = true; break; }
        if (hit) break;
      }
      if (hit) { at('I4 camera path transits solid geometry between frames'); break; }
    }
  }
  // I3: no collapse below the gesture floor
  const userR = state.userRadius ?? state.cur.radius;
  const floor = userR < 1.6 ? Math.max(1.2, userR) : 1.6;
  if (dist < 1.2 - 1e-6) at(`I3 distance ${dist.toFixed(3)} below absolute min 1.2`);
  if (dist < floor - 0.02) at(`I3 distance ${dist.toFixed(3)} collapsed below floor ${floor.toFixed(2)} (userRadius ${userR.toFixed(2)})`);
  // I4/I2 visibility: a subject's sightline crosses no solid blocker
  if (subject) {
    const hit = segmentBlocker(t, pos);
    if (hit) at(`I4 sightline crosses ${hit.building} blocker at ${hit.at.toFixed(2)} of ${hit.dist.toFixed(2)} — subject hidden`);
  }
  if (settled) {
    const ndc = project(state, t);
    if (Math.abs(ndc.x) > 0.7 || Math.abs(ndc.y) > 0.7 || ndc.z <= 0) {
      at(`I2 target projects to (${ndc.x.toFixed(2)},${ndc.y.toFixed(2)}) — outside central 70%`);
    }
    if (subject) {
      const hit = segmentBlocker(t, pos);
      if (hit) at(`I2 subject occluded at settle by ${hit.building} blocker`);
    }
    // I5: an intervening crest (terrain rising above the target)
    // must clear the sightline by >= 1.5 at the crest point
    if (crest.crestGround > t.y + 0.25 && crest.crestClear < 1.5) {
      at(`I5 crest clearance ${crest.crestClear.toFixed(3)} (<1.5) at crest ground ${crest.crestGround.toFixed(2)}`);
    }
    if (camClear < 0.8 && crest.crestGround > t.y + 0.25) {
      at(`I1 settled camera only ${camClear.toFixed(3)} above terrain on a crest sightline — slope fills the screen`);
    }
  }
  return pos;
}

function makeLiveSim(name, dt, { subject = false } = {}) {
  const state = orbit.createOrbit(presetDest(name));
  goInstant(state, name);
  const handlers = new Map();
  const canvas = {
    clientWidth: W, clientHeight: H, style: {},
    setPointerCapture() {},
    addEventListener(type, fn) { handlers.set(type, fn); },
  };
  const prevAdd = globalThis.addEventListener;
  globalThis.addEventListener = () => {};
  const controls = makeControls({
    canvas, state, fov: FOV,
    rayAt: (x, y) => rayAt(state, x, y),
    onInput() {}, onTap() {}, onDoubleTap() {},
  });
  globalThis.addEventListener = prevAdd;
  const violations = [];
  let nowMs = 1000;
  let frame = 0;
  let prevPos = null;
  let opts = {};
  const fire = (type, event) => handlers.get(type)?.({ preventDefault() {}, ...event });
  const sim = {
    state, violations, dt,
    setOpts(o) { opts = o; },
    frame(label, checkOpts = {}) {
      controls.updateKeys(dt);
      frameStep(state, dt, opts);
      frame++;
      prevPos = checkInvariants(state, `${label} f${frame}`, violations, prevPos, { subject, ...checkOpts });
      return prevPos;
    },
    frames(label, n, checkOpts = {}) { for (let i = 0; i < n; i++) sim.frame(label, checkOpts); },
    settle(label, seconds = 4) {
      sim.frames(label, Math.round(seconds / dt));
      prevPos = checkInvariants(state, `${label} SETTLED`, violations, prevPos, { subject, settled: true });
    },
    down(x, y, id = 1, button = 0) { nowMs += 8; fire('pointerdown', { pointerId: id, clientX: x, clientY: y, button, timeStamp: nowMs }); },
    move(x, y, id = 1, { frameAfter = true } = {}) {
      nowMs += Math.max(8, dt * 1000);
      fire('pointermove', { pointerId: id, clientX: x, clientY: y, timeStamp: nowMs });
      if (frameAfter) sim.frame('move');
    },
    up(x, y, id = 1, button = 0) { nowMs += 8; fire('pointerup', { pointerId: id, clientX: x, clientY: y, button, timeStamp: nowMs }); },
    // one drag from (x0,y0) to (x1,y1) in `steps` move events; with
    // batched=true several moves land between frames (rapid input)
    drag(x0, y0, x1, y1, steps = 8, { batched = false, release = true, idleMs = 0 } = {}) {
      sim.down(x0, y0);
      for (let i = 1; i <= steps; i++) {
        const x = x0 + ((x1 - x0) * i) / steps, y = y0 + ((y1 - y0) * i) / steps;
        sim.move(x, y, 1, { frameAfter: !batched || i % 3 === 0 || i === steps });
      }
      if (release) { if (idleMs) nowMs += idleMs; sim.up(x1, y1); }
    },
    wheel(deltaY, x, y, { deltaMode = 0, ctrlKey = false, frameAfter = true } = {}) {
      nowMs += 16;
      fire('wheel', { clientX: x, clientY: y, deltaY, deltaMode, ctrlKey, timeStamp: nowMs });
      if (frameAfter) sim.frame('wheel');
    },
    pinchOut(cx, cy, { steps = 10 } = {}) {
      // fingers start 120px apart, close to 24px: zoom out, midpoint low
      sim.down(cx - 60, cy, 1); sim.down(cx + 60, cy, 2);
      for (let i = 1; i <= steps; i++) {
        const half = 60 - (48 * i) / steps;
        sim.move(cx - half, cy, 1, { frameAfter: false });
        sim.move(cx + half, cy, 2, { frameAfter: true });
      }
      sim.up(cx - 12, cy, 1); sim.up(cx + 12, cy, 2);
    },
    renderedAzimuth() {
      const pos = orbit.cameraPosition(state, {});
      const t = state.cur.target;
      return Math.atan2(pos.x - t.x, pos.z - t.z);
    },
    assertClean(what) {
      assert.equal(violations.length, 0, `${what}:\n${violations.join('\n')}`);
    },
  };
  return sim;
}

function assertShopsFramedLive(sim, label) {
  const pos = orbit.cameraPosition(sim.state, {});
  const visible = SHOP_POINTS.some((s) => {
    const n = project(sim.state, s);
    return n.z > 0 && Math.abs(n.x) <= 0.9 && Math.abs(n.y) <= 0.9 && segmentClearance(pos, s) >= 1.5;
  });
  assert.ok(visible, `${label}: no shop building framed with crest clearance >=1.5 cam=(${pos.x.toFixed(1)},${pos.y.toFixed(1)},${pos.z.toFixed(1)})`);
}

for (const dt of DTS) {
  const tag = `dt=1/${Math.round(1 / dt)}`;

  test(`R5 Shops wheel zoom-out x30 (${tag}): low and centred cursors keep shops framed`, () => {
    for (const [label, px, py] of [['low', W / 2, 700], ['centred', W / 2, H / 2]]) {
      const sim = makeLiveSim('shops', dt, { subject: true });
      for (let i = 0; i < 30; i++) sim.wheel(100, px, py);
      sim.settle(`shops wheel ${label}`, 3);
      assertShopsFramedLive(sim, `wheel ${label}`);
      sim.assertClean(`Shops wheel ${label} ${tag}`);
    }
    // line-mode deltas (deltaMode 1) reach the same place
    const sim = makeLiveSim('shops', dt, { subject: true });
    for (let i = 0; i < 30; i++) sim.wheel(3, W / 2, 700, { deltaMode: 1 });
    sim.settle('shops wheel line-mode', 3);
    assertShopsFramedLive(sim, 'wheel line-mode');
    sim.assertClean(`Shops wheel line-mode ${tag}`);
  });

  test(`R5 Shops pinch zoom-out + polar flings (${tag})`, () => {
    const sim = makeLiveSim('shops', dt, { subject: true });
    sim.pinchOut(W / 2, 700);
    sim.settle('shops pinch settle', 3);
    assertShopsFramedLive(sim, 'after pinch out');
    sim.drag(W / 2, 700, W / 2, 60, 10); // polar drag up hard
    sim.settle('shops polar fling', 4);
    assertShopsFramedLive(sim, 'after polar fling');
    sim.drag(380, 422, 10, 60, 10, { batched: true });
    sim.settle('shops batched polar', 4);
    assertShopsFramedLive(sim, 'after batched polar');
    sim.assertClean(`Shops pinch/polar ${tag}`);
  });

  test(`R5 batched rapid full-width drags (${tag}): Shops, Home, Library`, () => {
    for (const name of ['shops', 'home', 'library']) {
      const sim = makeLiveSim(name, dt, { subject: true });
      for (let k = 0; k < 4; k++) {
        sim.drag(10, 422, 380, 422, 3, { batched: true });
        sim.frames(`batched ${name} gap`, 2);
      }
      sim.settle(`batched ${name}`, 4);
      for (let k = 0; k < 4; k++) {
        sim.drag(380, 500, 10, 300, 3, { batched: true });
      }
      sim.settle(`batched ${name} back`, 4);
      if (name === 'shops') assertShopsFramedLive(sim, 'batched shops');
      sim.assertClean(`batched drags ${name} ${tag}`);
    }
  });

  test(`R5 polar extremes (${tag}): Home, Follow, Library`, () => {
    for (const name of ['home', 'library']) {
      const sim = makeLiveSim(name, dt, { subject: true });
      sim.drag(W / 2, 100, W / 2, 1000, 12); // polar -> min (top-down)
      sim.settle(`${name} top-down`, 3);
      sim.drag(W / 2, 1000, W / 2, 100, 12); // polar -> max (low)
      sim.settle(`${name} low`, 3);
      sim.drag(10, 1000, 380, 100, 12, { batched: true });
      sim.settle(`${name} diagonal extreme`, 4);
      sim.assertClean(`polar extremes ${name} ${tag}`);
    }
    // Follow: Button in bed, polar extremes while following
    const sim = makeLiveSim('home', dt, { subject: true });
    sim.setOpts({ followTarget: { x: -6.45, y: 1.71, z: -6.08 } });
    sim.frames('follow settle', Math.round(2 / dt));
    sim.drag(W / 2, 100, W / 2, 1000, 12);
    sim.settle('follow top-down', 3);
    sim.drag(W / 2, 1000, W / 2, 100, 12);
    sim.settle('follow low', 3);
    sim.assertClean(`polar extremes follow ${tag}`);
  });

  test(`R5 Follow 360 completion (${tag}): rendered azimuth sweeps a full turn, Button visible`, () => {
    const sim = makeLiveSim('home', dt, { subject: true });
    const path = walkerPath([
      { x: -6.45, y: 1.71, z: -6.08 },
      { x: -6.7, y: 0.85, z: -3.4 },
      { x: -5.2, y: 0.85, z: -1.8 },
      { x: -7.8, y: 0.85, z: -6.0 },
      { x: -6.45, y: 1.71, z: -6.08 },
    ]);
    let t = 0;
    const tick = () => { t += dt; sim.setOpts({ followTarget: path(t) }); };
    sim.frames('follow360 settle', Math.round(2 / dt));
    let swept = 0, lastAz = sim.renderedAzimuth();
    const track = () => {
      const az = sim.renderedAzimuth();
      swept += Math.abs(Math.atan2(Math.sin(az - lastAz), Math.cos(az - lastAz)));
      lastAz = az;
    };
    // four full-width drags in one direction, tracking rendered azimuth
    for (let k = 0; k < 4; k++) {
      sim.down(10, 422);
      for (let i = 1; i <= 10; i++) { tick(); sim.move(10 + (370 * i) / 10, 422); track(); }
      sim.up(380, 422);
      for (let i = 0; i < Math.round(1.5 / dt); i++) { tick(); sim.frame('follow360 glide'); track(); }
    }
    sim.settle('follow360 final', 3);
    assert.ok(swept >= 5.5, `rendered azimuth swept ${swept.toFixed(2)} rad (<5.5) — orbit wedged`);
    sim.assertClean(`Follow 360 ${tag}`);
  });

  test(`R5 Library zoomed-out side orbit (${tag})`, () => {
    const sim = makeLiveSim('library', dt, { subject: true });
    for (let i = 0; i < 20; i++) sim.wheel(100, W / 2, H / 2);
    sim.settle('library zoomed settle', 2);
    sim.drag(10, 422, 380, 422, 10); // to the side azimuth
    sim.settle('library side settle', 3);
    sim.drag(10, 422, 380, 422, 10);
    sim.settle('library side orbit 2', 3);
    sim.drag(380, 700, 10, 100, 10, { batched: true });
    sim.settle('library side polar', 4);
    sim.assertClean(`Library zoomed side orbit ${tag}`);
  });

  test(`R5 deliberate zoom-in floor (${tag}): stops at 1.2, orbit keeps it`, () => {
    const sim = makeLiveSim('home', dt, { subject: true });
    for (let i = 0; i < 40; i++) sim.wheel(-100, W / 2, H / 2);
    sim.settle('zoom-in settle', 2);
    const pos = orbit.cameraPosition(sim.state, {});
    const t = sim.state.cur.target;
    const dist = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
    assert.ok(dist >= 1.2 - 1e-6 && dist <= 1.45, `deliberate zoom-in settled at ${dist.toFixed(3)} (want ~1.2)`);
    sim.drag(10, 422, 380, 422, 10);
    sim.settle('zoomed orbit settle', 3);
    sim.assertClean(`zoom-in floor ${tag}`);
  });

  test(`R5 Overview wheel zoom-out + polar flings (${tag}): crest clears by 1.5`, () => {
    const sim = makeLiveSim('overview', dt, { subject: false });
    for (let i = 0; i < 30; i++) sim.wheel(100, W / 2, 700);
    sim.settle('overview zoom settle', 3);
    sim.drag(W / 2, 700, W / 2, 60, 10);
    sim.settle('overview polar fling', 4);
    sim.drag(380, 422, 10, 422, 10, { batched: true });
    sim.settle('overview azimuth', 3);
    sim.drag(W / 2, 700, W / 2, 60, 10);
    sim.settle('overview polar fling 2', 4);
    sim.assertClean(`Overview R5 ${tag}`);
  });
}

// ---- round 6: the live Follow-360 failures (2026-12-17) -----------
// Round 5 passed Home/Library/Shops live but Follow 360 around a
// sleeping Button still failed, with ?debugcam evidence:
//   settle 2: dist 17.80, deflect (1.606,-0.151), settled — Button
//     hidden behind the partition (only the zzz bubble visible):
//     the segment to the target POINT cleared the partition
//     header, the segment to his body below it did not.
//   settle 3: render pinned at az 5.453 while goal az advanced to
//     5.642 — the transit walk broke at the wall sector each frame.
//   settle 4: dist 1.92 (collapsed from userR 17.80), black — the
//     ray cap shrank into the bed pocket instead of deflecting.
// This scenario is that exact setup: static bed target, goal
// radius 17.80, four full-width drags. Per frame: subject-extent
// segments clear, camera >=0.3 outside every blocker, dist >=1.6.
// At settle: dist >= 17.8*0.9 (direction deflects, radius holds),
// subject visible, and the rendered azimuth keeps travelling
// (no pinning) while the goal azimuth sweeps the full circle.

function boxDistance(p, b) {
  const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1);
  const dy = Math.max(b.y0 - p.y, 0, p.y - b.y1);
  const dz = Math.max(b.z0 - p.z, 0, p.z - b.z1);
  return Math.hypot(dx, dy, dz);
}

for (const dt of DTS) {
  const tag = `dt=1/${Math.round(1 / dt)}`;
  test(`R6 Follow 360 in bed (${tag}): radius holds, subject visible, no pinning`, () => {
    const sim = makeLiveSim('home', dt, { subject: true });
    const BED = { x: -6.45, y: 1.71, z: -6.08 };
    sim.setOpts({ followTarget: BED, subjectVisible: true });
    assert.ok(Math.abs(sim.state.goal.radius - 17.8) < 0.05, `goal radius ${sim.state.goal.radius.toFixed(2)} (want 17.80)`);
    const extra = [];
    const extraCheck = (label) => {
      const pos = orbit.cameraPosition(sim.state, {});
      const t = sim.state.cur.target;
      const base = { x: t.x, y: Math.max(0.35, t.y - 0.85), z: t.z };
      const hitB = segmentBlocker(base, pos);
      if (hitB && extra.length < 10) extra.push(`${label}: body segment crosses ${hitB.building} blocker at ${hitB.at.toFixed(2)} of ${hitB.dist.toFixed(2)} cam=(${pos.x.toFixed(2)},${pos.y.toFixed(2)},${pos.z.toFixed(2)})`);
      for (const b of BUILDINGS) {
        for (const box of b.blockers) {
          const d = boxDistance(pos, box);
          if (d < 0.3 && extra.length < 10) extra.push(`${label}: camera ${d.toFixed(3)} from ${b.id} blocker (<0.3) cam=(${pos.x.toFixed(2)},${pos.y.toFixed(2)},${pos.z.toFixed(2)})`);
        }
      }
    };
    const frameX = (label) => { sim.frame(label); extraCheck(label); };
    const framesX = (label, n) => { for (let i = 0; i < n; i++) frameX(label); };
    let swept = 0, lastAz = sim.renderedAzimuth();
    const track = () => {
      const az = sim.renderedAzimuth();
      swept += Math.abs(Math.atan2(Math.sin(az - lastAz), Math.cos(az - lastAz)));
      lastAz = az;
    };
    framesX('r6 follow settle', Math.round(2 / dt));
    for (let k = 1; k <= 4; k++) {
      sim.down(10, 422);
      for (let i = 1; i <= 10; i++) {
        sim.move(10 + (370 * i) / 10, 422, 1, { frameAfter: false });
        frameX(`r6 drag ${k}`);
        track();
      }
      sim.up(380, 422);
      framesX(`r6 settle ${k}`, Math.round(4 / dt));
      track();
      const pos = orbit.cameraPosition(sim.state, {});
      const t = sim.state.cur.target;
      const dist = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
      assert.ok(dist >= 17.8 * 0.9 - 0.05,
        `settle ${k}: dist ${dist.toFixed(2)} collapsed below 16.02 (userR 17.80) mode=${sim.state.deflectMode} cam=(${pos.x.toFixed(2)},${pos.y.toFixed(2)},${pos.z.toFixed(2)})`);
      const base = { x: t.x, y: Math.max(0.35, t.y - 0.85), z: t.z };
      assert.equal(segmentBlocker(t, pos), null, `settle ${k}: target segment blocked`);
      assert.equal(segmentBlocker(base, pos), null, `settle ${k}: body segment blocked — Button hidden`);
      const ndc = project(sim.state, t);
      assert.ok(Math.abs(ndc.x) <= 0.7 && Math.abs(ndc.y) <= 0.7 && ndc.z > 0,
        `settle ${k}: target projects to (${ndc.x.toFixed(2)},${ndc.y.toFixed(2)})`);
      const renderAz = sim.renderedAzimuth();
      const goalGap = Math.abs(Math.atan2(Math.sin(renderAz - sim.state.goal.azimuth), Math.cos(renderAz - sim.state.goal.azimuth)));
      assert.ok(goalGap <= 0.35 || (dist >= 17.8 * 0.9 - 0.05 && !segmentBlocker(base, pos)),
        `settle ${k}: render azimuth ${goalGap.toFixed(2)} rad from goal with no clear subject segment`);
    }
    assert.ok(swept >= 2.2, `rendered azimuth swept ${swept.toFixed(2)} rad (<2.2) — render pinned`);
    assert.equal(extra.length, 0, `R6 extra checks ${tag}:\n${extra.join('\n')}`);
    sim.assertClean(`R6 Follow 360 bed ${tag}`);
  });

  // Live pass 1 (2026-12-17): at Overview dist 180 after a horizon
  // fling the settled flag stayed false for minutes — azimuth
  // creep in a crest-deflected settle. The rendered state must
  // reach settled within ~2s of input ending and then hold still.
  test(`R6 Overview horizon fling (${tag}): settled within 2s, no azimuth creep`, () => {
    for (const idle of [false, true]) {
      const sim = makeLiveSim('overview', dt, { subject: false });
      if (idle) sim.setOpts({ idleRotate: true });
      for (let i = 0; i < 30; i++) sim.wheel(100, W / 2, 700);
      sim.settle('r6 overview zoom', 2);
      sim.drag(10, 1400 / 2, 380, 60, 10); // horizon fling with azimuth
      let settledAt = null;
      const total = Math.round(7 / dt);
      const azSamples = [];
      for (let i = 0; i < total; i++) {
        sim.frame('r6 overview settle watch');
        const t = (i + 1) * dt;
        if (settledAt === null && orbit.settled(sim.state)) settledAt = t;
        if (settledAt !== null) azSamples.push(sim.renderedAzimuth());
      }
      assert.ok(settledAt !== null && settledAt <= 2,
        `idle=${idle}: settled at ${settledAt === null ? 'never' : settledAt.toFixed(2) + 's'} (>2s) mode=${sim.state.deflectMode}`);
      let drift = 0;
      for (let i = 1; i < azSamples.length; i++) {
        drift = Math.max(drift, Math.abs(Math.atan2(Math.sin(azSamples[i] - azSamples[0]), Math.cos(azSamples[i] - azSamples[0]))));
      }
      assert.ok(drift < 0.001, `idle=${idle}: render azimuth drifted ${drift.toFixed(5)} rad after settling (>=0.001)`);
      sim.assertClean(`R6 Overview creep idle=${idle} ${tag}`);
    }
  });

  // Live nit (2026-12-17): in the workbench-fenced Follow view the
  // settled flag stayed false at every settle — goal polar rested at
  // the fence minimum (1.120) while the terrain solve held cur a hair
  // below it (1.107-1.109), so the cur-vs-goal epsilon never tripped.
  // Settled now measures against the solved (fence-eased) goal.
  test(`R6 workbench-fence follow (${tag}): resting at the fence limit reports settled`, () => {
    const sim = makeLiveSim('workbench', dt, { subject: true });
    sim.setOpts({ followTarget: { x: -2.2, y: 1.37, z: -5.38 }, subjectVisible: true });
    sim.settle('r6 bench follow settle-in', 2);
    // live geometry: follow radius ~5.9 (the preset distance). At the
    // fit-pullback radius the terrain solve never binds and the gap
    // this test exists for cannot form.
    for (let i = 0; i < 40 && sim.state.cur.radius > 6.0; i++) sim.wheel(-100, W / 2, H / 2);
    sim.settle('r6 bench follow zoom settle', 2);
    sim.drag(195, 60, 195, 800, 12); // polar down hard, azimuth untouched: goal rests at fence minPolar
    let settledAt = null;
    const total = Math.round(5 / dt);
    for (let i = 0; i < total; i++) {
      sim.frame('r6 bench fence settle watch');
      const t = (i + 1) * dt;
      if (settledAt === null && orbit.settled(sim.state)) settledAt = t;
    }
    assert.ok(Math.abs(sim.state.goal.polar - 1.12) < 0.01,
      `goal polar ${sim.state.goal.polar.toFixed(3)} should rest at the fence minimum 1.12`);
    assert.ok(settledAt !== null && settledAt <= 2,
      `settled at ${settledAt === null ? 'never' : settledAt.toFixed(2) + 's'} (>2s) curPol=${sim.state.cur.polar.toFixed(3)} goalPol=${sim.state.goal.polar.toFixed(3)}`);
    sim.assertClean(`R6 workbench fence settle ${tag}`);
  });
}
