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
    const floor = Math.min(state.cur.radius, 2.2);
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
