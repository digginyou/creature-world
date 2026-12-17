// The camera's brain: a damped orbit around a target, in the style of
// drei's OrbitControls. Inputs move a goal; the rendered state eases
// after it with frame-rate-independent exponential damping, and flings
// carry their velocity along after release. Pure math on plain {x,y,z}
// vectors — no three.js, no DOM — so the tests run the same numbers
// the page does. The DOM wiring lives in controls.js.
//
// Spherical convention matches three.js: the camera sits at
// target + (r·sinφ·sinθ, r·cosφ, r·sinφ·cosθ), θ azimuth around Y
// from +Z, φ polar from +Y. The per-view orbit fences in main.js
// (the workbench cone) are written in this convention.

import { groundHeight } from './terrain.js';
import { BUILDINGS, buildingAt } from './interiors.js';

const TAU = Math.PI * 2;

// the rendered camera keeps this far above the terrain under it —
// the hills rise well past the old flat-ground guard, and a camera
// under them sees a black void with no way back
export const CAMERA_MARGIN = 0.35;

// the cottage shell numbers round 2 clamped to; kept because the
// orbit tests still state the shell invariant in these terms. The
// clamp itself now works on the ray against interiors.js boxes
// (see clampCameraPosition), whose margins keep the camera inside
// these bounds while the target is indoors
export const HOUSE = {
  minX: -14.1, maxX: 0.1, minZ: -8.1, maxZ: 0.1, topY: 5.2,
  camMinX: -13.65, camMaxX: -0.5, camMinZ: -7.65, camMinY: 0.3, camMaxY: 4.85,
  fullRadius: 20, fadeRadius: 24,
};

// Wider than the old stock limits (2..84) on purpose: the authored
// examine views sit ~1.6 units out and the phone Overview pullback
// reaches ~151, so tighter global limits would clamp the presets
// themselves. Per-view fences (the workbench) stay tighter.
export const GLOBAL_LIMITS = { minPolar: 0.02, maxPolar: Math.PI * 0.52, minDist: 0.8, maxDist: 180 };
// where the target may roam: every room and the shops clearing, with
// margin, but not off into the hills
export const TARGET_BOUNDS = { minX: -54, maxX: 42, minY: 0, maxY: 14, minZ: -34, maxZ: 50 };

// damping rates (per second): current closes on goal like
// exp(-rate·t), so 5.2 ≈ a 0.08-per-frame factor at 60fps
const LAMBDA = { rotate: 5.2, zoom: 6.0, pan: 6.0, follow: 4.2, inertia: 2.8 };
const IDLE_ROTATE_RATE = 0.0087; // rad/s — half a degree a second

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const damp = (cur, goal, lambda, dt) => goal + (cur - goal) * Math.exp(-lambda * dt);
export const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// the same angle, moved by whole turns to sit nearest a reference
const nearBranch = (a, ref) => a + TAU * Math.round((ref - a) / TAU);
const lerp = (a, b, k) => a + (b - a) * k;

export function sphericalFromOffset(o) {
  const radius = Math.hypot(o.x, o.y, o.z) || 0.0001;
  return { radius, polar: Math.acos(clamp(o.y / radius, -1, 1)), azimuth: Math.atan2(o.x, o.z) };
}

export function offsetFromSpherical(s, out = {}) {
  const sp = Math.sin(s.polar);
  out.x = s.radius * sp * Math.sin(s.azimuth);
  out.y = s.radius * Math.cos(s.polar);
  out.z = s.radius * sp * Math.cos(s.azimuth);
  return out;
}

// camera basis for a spherical state: where it looks, and which way
// is right and up on screen
function basisInto(s, out) {
  const sp = Math.sin(s.polar), cp = Math.cos(s.polar);
  const st = Math.sin(s.azimuth), ct = Math.cos(s.azimuth);
  out.forward.x = -sp * st; out.forward.y = -cp; out.forward.z = -sp * ct;
  out.right.x = ct; out.right.y = 0; out.right.z = -st;
  out.up.x = -st * cp; out.up.y = sp; out.up.z = -ct * cp;
  return out;
}
export function viewBasis(s) {
  return basisInto(s, { forward: {}, right: {}, up: {} });
}
// scratch basis for the input path, so panning allocates nothing
const BASIS = { forward: {}, right: {}, up: {} };

const vec = (v) => ({ x: v.x, y: v.y, z: v.z });
const snap = (s) => ({ target: vec(s.target), azimuth: s.azimuth, polar: s.polar, radius: s.radius });
const dampVecInto = (cur, goal, lambda, dt) => {
  cur.x = damp(cur.x, goal.x, lambda, dt);
  cur.y = damp(cur.y, goal.y, lambda, dt);
  cur.z = damp(cur.z, goal.z, lambda, dt);
};
const clampTarget = (t) => {
  t.x = clamp(t.x, TARGET_BOUNDS.minX, TARGET_BOUNDS.maxX);
  t.y = clamp(t.y, TARGET_BOUNDS.minY, TARGET_BOUNDS.maxY);
  t.z = clamp(t.z, TARGET_BOUNDS.minZ, TARGET_BOUNDS.maxZ);
};

export function createOrbit(init) {
  const s = snap(init);
  return {
    cur: snap(s),
    goal: snap(s),
    vel: { azimuth: 0, polar: 0, pan: { x: 0, y: 0, z: 0 } },
    dragging: false,
    flight: null,
    fence: null,
    limits: GLOBAL_LIMITS,
    events: { flightEnded: false },
  };
}

// Hold a spherical state inside the fence (or the global limits)
// and the world bounds. The goal is clamped in full, so the damped
// approach never has to stop dead at a boundary. The rendered
// state is clamped softly (applyFence false): target bounds, the
// global polar/distance limits and the ground guard still hold,
// but the fence itself is eased into through the damping — a fence
// that goes up mid-flight (the visitor grabbed the camera) guides
// the camera in instead of snapping it. Starting inside a fence,
// the damped path to an in-fence goal never leaves it.
function clampSpherical(state, s, applyFence = true) {
  const L = applyFence ? state.limits : GLOBAL_LIMITS;
  s.polar = clamp(s.polar, L.minPolar, L.maxPolar);
  s.radius = clamp(s.radius, L.minDist, L.maxDist);
  if (applyFence && L.minAz !== undefined && L.maxAz !== undefined) {
    s.azimuth = clamp(nearBranch(s.azimuth, (L.minAz + L.maxAz) / 2), L.minAz, L.maxAz);
  }
  clampTarget(s.target);
  // a target panned into a hillside rides on the surface, not under it
  const gT = groundHeight(s.target.x, s.target.z);
  if (s.target.y < gT - 0.05) s.target.y = gT + 0.1;
  // The camera never dips under the terrain beneath it — and the
  // sightline to the target never runs through a hillside either.
  // Keeping only the camera point above ground (round 2) still
  // settled polar descents behind crests: the camera sat legally
  // 0.35 above its own slope while the slope between it and the
  // target rose through the view ray, filling the screen with
  // black hillside. So polar gives way until the whole segment
  // clears the terrain (clearance tapers toward the target, whose
  // own height is the floor there); if even a top-down camera
  // cannot clear it, the target lifts the rest. Orbiting at any
  // distance slides the camera along the hills instead of behind
  // them, and the camera xz moves as polar changes, so settle it
  // over a few passes.
  for (let iter = 0; iter < 4; iter++) {
    const sp = Math.sin(s.polar);
    const cx = s.target.x + s.radius * sp * Math.sin(s.azimuth);
    const cz = s.target.z + s.radius * sp * Math.cos(s.azimuth);
    const cy = s.target.y + s.radius * Math.cos(s.polar);
    const horiz = Math.hypot(cx - s.target.x, cz - s.target.z);
    const N = clamp(Math.ceil(horiz / 2), 16, 80);
    let cyReq = groundHeight(cx, cz) + CAMERA_MARGIN;
    for (let i = 0; i <= N; i++) {
      const f = 0.03 + (0.97 * i) / N;
      const g = groundHeight(
        s.target.x + (cx - s.target.x) * f,
        s.target.z + (cz - s.target.z) * f,
      );
      const req = s.target.y + (g + 0.13 + 0.24 * f - s.target.y) / f;
      if (req > cyReq) cyReq = req;
    }
    if (cy >= cyReq - 1e-4) break;
    const need = (cyReq - s.target.y) / s.radius;
    if (need >= 1) { s.target.y += cyReq - cy; continue; }
    const np = Math.acos(clamp(need, -1, 1));
    if (np < L.minPolar) {
      s.polar = L.minPolar;
      const cy2 = s.target.y + s.radius * Math.cos(s.polar);
      if (cy2 < cyReq) s.target.y += cyReq - cy2;
      break;
    }
    s.polar = np;
  }
  // the lift never takes the target out of its world bounds; the
  // rendered camera's own sightline backstop covers the rest
  if (s.target.y > TARGET_BOUNDS.maxY) s.target.y = TARGET_BOUNDS.maxY;
}

export function setFence(state, fence) {
  state.fence = fence ?? null;
  state.limits = state.fence ? { ...GLOBAL_LIMITS, ...state.fence } : GLOBAL_LIMITS;
  clampSpherical(state, state.goal);
  state.cur.azimuth = nearBranch(state.cur.azimuth, state.goal.azimuth);
  clampSpherical(state, state.cur, false);
}

export function setInstant(state, s) {
  state.cur = snap(s);
  state.goal = snap(s);
  state.flight = null;
  state.vel = { azimuth: 0, polar: 0, pan: { x: 0, y: 0, z: 0 } };
  clampSpherical(state, state.goal);
  state.cur = snap(state.goal);
}

// an eased flight: the rendered state arcs from where it is to the
// destination while the goal waits there, so cancelling mid-flight
// (any input does) leaves no jump
export function flyTo(state, to, dur = 1.2) {
  const dest = snap(to);
  clampSpherical(state, dest); // a destination is always legal, ground included
  const from = snap(state.cur);
  from.azimuth = nearBranch(from.azimuth, dest.azimuth);
  state.flight = { t: 0, dur: Math.max(0.05, dur), from, to: dest };
  state.goal = snap(dest);
  state.vel = { azimuth: 0, polar: 0, pan: { x: 0, y: 0, z: 0 } };
}

export function cancelFlight(state) {
  if (!state.flight) return;
  state.goal = snap(state.cur);
  state.flight = null;
}

// double-click focus: glide the target to a point, keeping the
// current angles and distance
export function focusFlight(state, point, dur = 0.8) {
  const to = snap(state.goal);
  to.target = vec(point);
  clampTarget(to.target);
  flyTo(state, to, dur);
}

// drag rotation. dt (seconds since the last move) feeds the fling
// velocity; pass 0 for keyboard turns, which should not fling
export function rotateBy(state, dAz, dPol, dt = 0) {
  const g = state.goal;
  g.azimuth += dAz;
  g.polar += dPol;
  clampSpherical(state, g);
  if (dt > 0) {
    const k = 0.45;
    state.vel.azimuth = clamp(state.vel.azimuth * (1 - k) + (dAz / dt) * k, -14, 14);
    state.vel.polar = clamp(state.vel.polar * (1 - k) + (dPol / dt) * k, -14, 14);
    // pushing against a fence should not store up a fling through it
    const L = state.limits;
    if (g.polar <= L.minPolar || g.polar >= L.maxPolar) state.vel.polar = 0;
    if (L.minAz !== undefined && (g.azimuth <= L.minAz || g.azimuth >= L.maxAz)) state.vel.azimuth = 0;
  }
}

// screen-space pan: the world follows the pointer. World-per-pixel is
// exact at the target's depth, so the grabbed point stays grabbed
export function panByPixels(state, dx, dy, viewportH, fovDeg, dt = 0) {
  const { right, up } = basisInto(state.goal, BASIS);
  const wpp = (2 * state.goal.radius * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, viewportH);
  const ddx = right.x * -dx * wpp + up.x * dy * wpp;
  const ddy = right.y * -dx * wpp + up.y * dy * wpp;
  const ddz = right.z * -dx * wpp + up.z * dy * wpp;
  panByDelta(state, ddx, ddy, ddz);
  if (dt > 0) {
    const k = 0.45;
    const v = state.vel.pan;
    v.x = v.x * (1 - k) + (ddx / dt) * k;
    v.y = v.y * (1 - k) + (ddy / dt) * k;
    v.z = v.z * (1 - k) + (ddz / dt) * k;
    const speed = Math.hypot(v.x, v.y, v.z);
    if (speed > 60) { const s = 60 / speed; v.x *= s; v.y *= s; v.z *= s; }
  }
}

function panByDelta(state, dx, dy, dz) {
  state.goal.target.x += dx;
  state.goal.target.y += dy;
  state.goal.target.z += dz;
  clampSpherical(state, state.goal);
}

export function panWorld(state, delta) {
  panByDelta(state, delta.x, delta.y, delta.z);
}

// zoom by a scale factor (<1 zooms in). With an anchor point the
// target slides so the anchor stays under the cursor: camera and
// target both close on the anchor by the same factor, which keeps
// the anchor pixel-fixed by similar triangles
export function zoomAt(state, scale, anchor = null) {
  const L = state.limits;
  const r0 = state.goal.radius;
  const r1 = clamp(r0 * scale, L.minDist, L.maxDist);
  const s = r1 / r0;
  if (anchor && s !== 1) {
    // keep the anchor inside the world box: the new target is then a
    // blend of two in-bounds points, so the bounds clamp below can
    // never kick in and shove the anchor off the cursor
    const B = TARGET_BOUNDS;
    const ax = clamp(anchor.x, B.minX, B.maxX);
    const ay = clamp(anchor.y, B.minY, B.maxY);
    const az = clamp(anchor.z, B.minZ, B.maxZ);
    const t = state.goal.target;
    t.x = ax + (t.x - ax) * s;
    t.y = ay + (t.y - ay) * s;
    t.z = az + (t.z - az) * s;
  }
  state.goal.radius = r1;
  clampSpherical(state, state.goal);
}

// where a pointer ray meets the plane through the goal target facing
// the camera — the zoom-to-cursor anchor
export function rayAnchor(state, origin, dir, out = {}) {
  const sp = Math.sin(state.goal.polar), cp = Math.cos(state.goal.polar);
  const fx = -sp * Math.sin(state.goal.azimuth);
  const fy = -cp;
  const fz = -sp * Math.cos(state.goal.azimuth);
  const denom = dir.x * fx + dir.y * fy + dir.z * fz;
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((state.goal.target.x - origin.x) * fx
    + (state.goal.target.y - origin.y) * fy
    + (state.goal.target.z - origin.z) * fz) / denom;
  if (t <= 0) return null;
  out.x = origin.x + dir.x * t;
  out.y = origin.y + dir.y * t;
  out.z = origin.z + dir.z * t;
  return out;
}

// where a ray meets a horizontal plane (the ground, for focus)
export function planePoint(origin, dir, y = 0) {
  if (Math.abs(dir.y) < 1e-6) return null;
  const t = (y - origin.y) / dir.y;
  if (t <= 0) return null;
  return { x: origin.x + dir.x * t, y, z: origin.z + dir.z * t };
}

// the pointer rested before letting go: no fling
export function endDrag(state, idleMs) {
  if (idleMs > 80) state.vel = { azimuth: 0, polar: 0, pan: { x: 0, y: 0, z: 0 } };
}

// ---- indoor collision -------------------------------------------
// Round 2 slid the camera along the cottage's outer box; live, that
// still failed: the box edge runs through the side bookcase and
// the cabinet, partitions cross the box, and the public library
// had no shell at all — orbits ended inside walls and furniture,
// or outside the building looking at its back. The clamp now works
// on the ray from the target to the camera: the camera stops
// INDOOR_MARGIN short of the first solid box (interiors.js) the
// ray would cross, so it slides along real walls, passes through
// real doorways and out the open dollhouse fronts, and can never
// sit on the far side of a partition from its target. A blocker
// the target itself sits in (the bed, the cabinet, the bench) is
// exited, not crossed into. Engagement blends in with the
// target's depth inside the building and out with distance, so
// flights and Follow crossing a doorway never pop, and the
// Overview (target in the footprint, camera far out) stays free.

const INDOOR_MARGIN = 0.4; // camera keeps this far from solid geometry
const BAND_MARGIN = 0.12; // never inside geometry plus this, blend or not
const MIN_CAM_DIST = 0.35; // closest the clamp lets the camera sit to its target

const inBox = (p, b) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1 && p.z >= b.z0 && p.z <= b.z1;

// slab ray/box interval along a unit direction; null when missed.
// Also reports the entry axis, so margins can be measured
// perpendicular to the face the ray actually enters
function rayInterval(o, d, b, expand) {
  let t0 = -Infinity, t1 = Infinity, axis = null;
  const axes = [
    ['x', o.x, d.x, b.x0 - expand, b.x1 + expand],
    ['y', o.y, d.y, b.y0 - expand, b.y1 + expand],
    ['z', o.z, d.z, b.z0 - expand, b.z1 + expand],
  ];
  for (const [name, oc, dc, lo, hi] of axes) {
    if (Math.abs(dc) < 1e-12) {
      if (oc < lo || oc > hi) return null;
    } else {
      let ta = (lo - oc) / dc, tb = (hi - oc) / dc;
      if (ta > tb) { const t = ta; ta = tb; tb = t; }
      if (ta > t0) { t0 = ta; axis = name; }
      if (tb < t1) t1 = tb;
      if (t0 > t1) return null;
    }
  }
  return [t0, t1, axis];
}

// how far along the ray the camera may sit. A box the target
// perches in or on (the bed he sleeps in, the chair he reads in,
// the bench he works at, the cabinet the shelves view aims into)
// is exited: the camera sits just past its margin face, and boxes
// whose margin zone ends inside that exit (the stool under the
// bench ray) don't block. Every other box blocks at its real
// entry face minus the margin — including when the target stands
// inside the margin zone near a wall, where the camera stops on
// the target's side instead of being pushed through.
function rayClampDistance(target, dir, dist, blockers) {
  let perchExit = 0;
  const blocks = [];
  for (const b of blockers) {
    const ivE = rayInterval(target, dir, b, INDOOR_MARGIN);
    if (!ivE || ivE[1] <= 0) continue;
    if (isPerch(target, b)) { perchExit = Math.max(perchExit, ivE[1]); continue; }
    const ivU = rayInterval(target, dir, b, 0);
    if (ivU && ivU[0] > 0) blocks.push(ivU);
  }
  let d = Math.max(dist, perchExit);
  for (const ivU of blocks) {
    // a wall entry before the perch exit wins: the camera stops at
    // the wall face and the push-out below finds it a valid spot.
    // The margin is perpendicular to the entry face: a ray running
    // nearly parallel to a wall stops further back along itself.
    if (d > ivU[0]) {
      const along = INDOOR_MARGIN / Math.max(Math.abs(dir[ivU[2]]), 0.3);
      d = Math.max(ivU[0] - along, MIN_CAM_DIST);
    }
  }
  return { d, perchExit };
}

const isPerch = (target, b) => target.x >= b.x0 - 0.1 && target.x <= b.x1 + 0.1
  && target.z >= b.z0 - 0.1 && target.z <= b.z1 + 0.1
  && target.y >= b.y0 - 0.1 && target.y <= b.y1 + 0.45;

// final safety, whatever the blend or flight did: the camera never
// sits inside solid geometry. Push it out through the nearest face
// that lands outside every box — walls and the furniture against
// them overlap in margin space, so a blind shallowest-axis push
// can bounce between two boxes; trying all six faces and keeping
// the smallest valid move cannot.
function pushOutOfGeometry(pos, target) {
  const e = BAND_MARGIN;
  const visited = new Set();
  const insideAny = (p) => {
    for (const b of BUILDINGS) {
      for (const box of b.blockers) {
        if (p.x > box.x0 - e && p.x < box.x1 + e
          && p.y > box.y0 - e && p.y < box.y1 + e
          && p.z > box.z0 - e && p.z < box.z1 + e) return box;
      }
    }
    return null;
  };
  for (let iter = 0; iter < 6; iter++) {
    const box = insideAny(pos);
    if (!box) return;
    const cands = [
      { axis: 'x', v: box.x0 - e }, { axis: 'x', v: box.x1 + e },
      { axis: 'y', v: box.y0 - e }, { axis: 'y', v: box.y1 + e },
      { axis: 'z', v: box.z0 - e }, { axis: 'z', v: box.z1 + e },
    ].map((c) => {
      const p = { x: pos.x, y: pos.y, z: pos.z };
      p[c.axis] = c.v;
      return { p, disp: Math.abs(c.v - pos[c.axis]) };
    }).sort((a, b) => a.disp - b.disp);
    // prefer a face the target can actually see: the segment from
    // the target to the candidate must cross no solid box (perch
    // furniture excepted), so the camera never pops through a wall
    // to the far side when a same-side face exists. A non-crossing
    // face inside another box's margin still wins over a crossing
    // exit: the next pass steps out of that box on the same side.
    const crosses = (p) => {
      const dd = Math.hypot(p.x - target.x, p.y - target.y, p.z - target.z);
      if (dd < 1e-6) return false;
      const dir = { x: (p.x - target.x) / dd, y: (p.y - target.y) / dd, z: (p.z - target.z) / dd };
      for (const b of BUILDINGS) {
        for (const bx of b.blockers) {
          if (isPerch(target, bx)) continue;
          const iv = rayInterval(target, dir, bx, 0);
          if (iv && iv[0] > 0.25 && iv[0] < dd - 0.02) return true;
        }
      }
      return false;
    };
    const key = (p) => `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`;
    const fresh = cands.filter((c) => !visited.has(key(c.p)));
    const pick = fresh.find((c) => !crosses(c.p) && !insideAny(c.p))
      ?? fresh.find((c) => !crosses(c.p))
      ?? fresh.find((c) => !insideAny(c.p))
      ?? fresh[0] ?? cands[0];
    visited.add(key(pick.p));
    pos.x = pick.p.x; pos.y = pick.p.y; pos.z = pick.p.z;
  }
}

// the last word on where the rendered camera may sit. Indoors, the
// ray clamp above (blended); everywhere, never inside solid
// geometry — during a blend or a flight the camera is pushed to
// the nearer face along its ray rather than dwelling in a wall —
// and always with a terrain-clear sightline to the target.
export function clampCameraPosition(pos, target, radius) {
  const dx = pos.x - target.x, dy = pos.y - target.y, dz = pos.z - target.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist > 1e-6) {
    const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
    let d = dist;
    const hit = buildingAt(target);
    if (hit) {
      const byDepth = clamp(hit.depth / 0.6, 0, 1);
      const byRadius = radius <= 18 ? 1 : radius >= 30 ? 0 : (30 - radius) / 12;
      const e = byDepth * byRadius;
      if (e > 0) {
        const { d: dc } = rayClampDistance(target, dir, dist, hit.building.blockers);
        d = dist + (dc - dist) * e;
      }
      // crossing safety: a partial blend (target near a doorway,
      // mid-flight) must still never leave the camera across a
      // solid wall from its target — the blend fades through
      // openings, not through walls. Faded by radius alone, so a
      // far-out Overview orbit stays free.
      if (byRadius > 0) {
        const { perchExit } = rayClampDistance(target, dir, dist, hit.building.blockers);
        let dSafe = d;
        for (const b of hit.building.blockers) {
          if (isPerch(target, b)) continue;
          const ivU = rayInterval(target, dir, b, 0);
          if (ivU && ivU[0] > 0.25 && d > ivU[0]) {
            dSafe = Math.min(dSafe, Math.max(ivU[0] - 0.02, MIN_CAM_DIST));
          }
        }
        d = d + (Math.min(d, dSafe) - d) * byRadius;
      }
    }
    if (d !== dist) {
      pos.x = target.x + dir.x * d;
      pos.y = target.y + dir.y * d;
      pos.z = target.z + dir.z * d;
    }
  }
  pushOutOfGeometry(pos, target);
  // terrain sightline backstop: raise the camera until the segment
  // to the target clears the ground (the spherical clamp normally
  // settles this first; this covers blended and flight frames)
  for (let pass = 0; pass < 2; pass++) {
    const horiz = Math.hypot(pos.x - target.x, pos.z - target.z);
    const N = clamp(Math.ceil(horiz / 2), 16, 80);
    let cyReq = groundHeight(pos.x, pos.z) + CAMERA_MARGIN;
    for (let i = 0; i <= N; i++) {
      const f = 0.03 + (0.97 * i) / N;
      const g = groundHeight(
        target.x + (pos.x - target.x) * f,
        target.z + (pos.z - target.z) * f,
      );
      const req = target.y + (g + 0.13 + 0.24 * f - target.y) / f;
      if (req > cyReq) cyReq = req;
    }
    if (pos.y >= cyReq - 1e-4) break;
    pos.y = cyReq;
  }
  return pos;
}

export function cameraPosition(state, out = {}) {
  const o = offsetFromSpherical(state.cur, out);
  o.x += state.cur.target.x;
  o.y += state.cur.target.y;
  o.z += state.cur.target.z;
  return clampCameraPosition(o, state.cur.target, state.cur.radius);
}

export function settled(state) {
  if (state.flight) return false;
  const c = state.cur, g = state.goal, v = state.vel;
  return Math.abs(wrapPi(g.azimuth - c.azimuth)) < 0.0005
    && Math.abs(g.polar - c.polar) < 0.0005
    && Math.abs(Math.log(g.radius / c.radius)) < 0.001
    && Math.hypot(g.target.x - c.target.x, g.target.y - c.target.y, g.target.z - c.target.z) < 0.005
    && Math.abs(v.azimuth) < 0.01 && Math.abs(v.polar) < 0.01
    && Math.hypot(v.pan.x, v.pan.y, v.pan.z) < 0.02;
}

// advance one frame. opts.followTarget: a point the goal target
// should keep up with (Button, while following). opts.idleRotate:
// the Overview's slow drift. Returns { flightEnded }
export function step(state, dt, opts = {}) {
  const events = state.events;
  events.flightEnded = false;
  if (!(dt > 0)) return events;
  const { cur, goal } = state;

  if (state.flight) {
    const f = state.flight;
    f.t = Math.min(1, f.t + dt / f.dur);
    const k = f.t * f.t * (3 - 2 * f.t);
    cur.target.x = lerp(f.from.target.x, f.to.target.x, k);
    cur.target.y = lerp(f.from.target.y, f.to.target.y, k);
    cur.target.z = lerp(f.from.target.z, f.to.target.z, k);
    cur.azimuth = lerp(f.from.azimuth, f.to.azimuth, k);
    cur.polar = lerp(f.from.polar, f.to.polar, k);
    cur.radius = Math.exp(lerp(Math.log(f.from.radius), Math.log(f.to.radius), k));
    clampSpherical(state, cur, false);
    if (f.t >= 1) {
      state.flight = null;
      state.cur = snap(f.to);
      state.goal = snap(f.to);
      clampSpherical(state, state.cur);
      clampSpherical(state, state.goal);
      events.flightEnded = true;
    }
    return events;
  }

  // a released fling keeps carrying the goal, slowing as it goes
  if (!state.dragging) {
    const v = state.vel;
    if (v.azimuth || v.polar || v.pan.x || v.pan.y || v.pan.z) {
      goal.azimuth += v.azimuth * dt;
      goal.polar += v.polar * dt;
      goal.target.x += v.pan.x * dt;
      goal.target.y += v.pan.y * dt;
      goal.target.z += v.pan.z * dt;
      const decay = Math.exp(-LAMBDA.inertia * dt);
      v.azimuth *= decay;
      v.polar *= decay;
      v.pan.x *= decay;
      v.pan.y *= decay;
      v.pan.z *= decay;
      if (Math.abs(v.azimuth) < 0.002) v.azimuth = 0;
      if (Math.abs(v.polar) < 0.002) v.polar = 0;
      if (Math.hypot(v.pan.x, v.pan.y, v.pan.z) < 0.005) { v.pan.x = 0; v.pan.y = 0; v.pan.z = 0; }
    }
  }

  if (opts.followTarget) dampVecInto(goal.target, opts.followTarget, LAMBDA.follow, dt);
  if (opts.idleRotate) goal.azimuth += IDLE_ROTATE_RATE * dt;
  clampSpherical(state, goal);

  cur.azimuth = nearBranch(cur.azimuth, goal.azimuth);
  cur.azimuth = damp(cur.azimuth, goal.azimuth, LAMBDA.rotate, dt);
  cur.polar = damp(cur.polar, goal.polar, LAMBDA.rotate, dt);
  cur.radius = Math.exp(damp(Math.log(cur.radius), Math.log(goal.radius), LAMBDA.zoom, dt));
  dampVecInto(cur.target, goal.target, LAMBDA.pan, dt);
  clampSpherical(state, cur, false);
  return events;
}
