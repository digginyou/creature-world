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
import { BUILDINGS } from './interiors.js';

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
// maxPolar stops a hair past horizontal — the shelves view's
// authored eye sits 0.1 below its look point — but nowhere near
// the 93.6° that settled the Shops camera looking up into black
// sky (round 4); the crest-margin solver does the rest.
export const GLOBAL_LIMITS = { minPolar: 0.02, maxPolar: Math.PI / 2 + 0.03, minDist: 0.8, maxDist: 180 };
// where the target may roam: every room and the shops clearing, with
// margin, but not off into the hills — zoom-anchor drift used to
// march the Shops target to z=50, deep in the southern slope
export const TARGET_BOUNDS = { minX: -50, maxX: 42, minY: 0, maxY: 14, minZ: -26, maxZ: 34 };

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
    // fling velocity is estimated over a trailing time window of
    // input samples, stamped on this clock (advanced by step), so a
    // slow device delivering one fat pointer event per frame cannot
    // inflate it the way a per-event dt division did
    clock: 0,
    velSamples: [],
    // the indoor camera's current slide-around-the-walls deflection
    deflect: { az: 0, pol: 0 },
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
  // over a few passes. The required clearance grows with distance
  // (round 4): at 180 units a segment grazing a crest by 0.3 still
  // hides the subject behind the slope — the Shops zoom-out settle
  // — so mid-segment clearance scales with radius.
  for (let iter = 0; iter < 6; iter++) {
    const sp = Math.sin(s.polar);
    const cx = s.target.x + s.radius * sp * Math.sin(s.azimuth);
    const cz = s.target.z + s.radius * sp * Math.cos(s.azimuth);
    const cy = s.target.y + s.radius * Math.cos(s.polar);
    const horiz = Math.hypot(cx - s.target.x, cz - s.target.z);
    const N = clamp(Math.ceil(horiz / 1.2), 24, 160);
    let cyReq = groundHeight(cx, cz) + CAMERA_MARGIN;
    for (let i = 0; i <= N; i++) {
      const f = 0.03 + (0.97 * i) / N;
      const g = groundHeight(
        s.target.x + (cx - s.target.x) * f,
        s.target.z + (cz - s.target.z) * f,
      );
      // the 1.12 + 0.04 safety covers terrain peaks between samples
      const clear = Math.max(0.13 + 0.24 * f, 0.006 * s.radius * Math.min(1, f / 0.12, (1 - f) / 0.12)) * 1.12 + 0.04;
      const req = s.target.y + (g + clear - s.target.y) / f;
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
  state.velSamples = [];
  state.deflect = { az: 0, pol: 0 };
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
  state.velSamples = [];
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

// ---- fling velocity ------------------------------------------------
// Estimated over a trailing window of input samples stamped on the
// step clock, never from a single event's dt: on a slow device the
// browser delivers one pointer event per frame carrying the whole
// frame's movement, and dividing that by a dt capped at 0.1s
// overstated the fling several-fold (round 4's overshoot). The
// window spans at least ~0.12s of real time (two samples minimum),
// and the estimate is capped at a hard flick's speed.
const VEL_CAP = 5.5; // rad/s
const PAN_VEL_CAP = 60; // world units/s

function recordSample(state, dAz, dPol, dPan) {
  const samples = state.velSamples ?? (state.velSamples = []);
  samples.push({ t: state.clock ?? 0, az: dAz, pol: dPol, pan: dPan });
  while (samples.length > 2 && samples[0].t < (state.clock ?? 0) - 0.3) samples.shift();
  // include samples back to 0.12s ago, or at least the last two
  let i = samples.length - 1;
  let az = 0, pol = 0;
  const pan = { x: 0, y: 0, z: 0 };
  let oldest = samples[i].t;
  for (; i >= 0; i--) {
    const s = samples[i];
    az += s.az; pol += s.pol;
    pan.x += s.pan.x; pan.y += s.pan.y; pan.z += s.pan.z;
    oldest = s.t;
    if ((state.clock ?? 0) - s.t >= 0.12) break;
  }
  const span = Math.max((state.clock ?? 0) - oldest, 0.04);
  state.vel.azimuth = clamp(az / span, -VEL_CAP, VEL_CAP);
  state.vel.polar = clamp(pol / span, -VEL_CAP, VEL_CAP);
  const v = state.vel.pan;
  v.x = pan.x / span; v.y = pan.y / span; v.z = pan.z / span;
  const speed = Math.hypot(v.x, v.y, v.z);
  if (speed > PAN_VEL_CAP) { const k = PAN_VEL_CAP / speed; v.x *= k; v.y *= k; v.z *= k; }
}

// drag rotation. dt > 0 marks a real drag event and feeds the fling
// velocity window; pass 0 for keyboard turns, which should not fling
export function rotateBy(state, dAz, dPol, dt = 0) {
  const g = state.goal;
  g.azimuth += dAz;
  g.polar += dPol;
  clampSpherical(state, g);
  if (dt > 0) {
    recordSample(state, dAz, dPol, { x: 0, y: 0, z: 0 });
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
  if (dt > 0) recordSample(state, 0, 0, { x: ddx, y: ddy, z: ddz });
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
    // an anchor under the ground is lifted to the ground, so a low
    // cursor cannot drag the target down through the terrain
    const ay = clamp(Math.max(anchor.y, groundHeight(anchor.x, anchor.z)), B.minY, B.maxY);
    const az = clamp(anchor.z, B.minZ, B.maxZ);
    const t = state.goal.target;
    const prevY = t.y;
    t.x = ax + (t.x - ax) * s;
    t.y = ay + (t.y - ay) * s;
    t.z = az + (t.z - az) * s;
    // zooming out must never raise the target above both where it
    // was and the anchor: with a low cursor the raw blend marches
    // the target up into the air tick after tick (the Shops target
    // ended 5 units over the roofs). Zoom-in and high-cursor
    // zoom-out keep the anchor exactly pixel-fixed.
    if (s > 1) t.y = Math.min(t.y, Math.max(prevY, ay));
  }
  state.goal.radius = r1;
  clampSpherical(state, state.goal);
}

// where a pointer ray meets the plane through the goal target facing
// the camera — the zoom-to-cursor anchor of last resort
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

// where a pointer ray first meets the scene: a building's solid
// geometry (exact slab test) or the terrain (marched, then
// bisected). Zoom anchors here, on the thing actually under the
// cursor — a ground-plane anchor shoots past buildings at low
// polar angles and marches the target off across the meadow, and
// a target-plane anchor floats under the terrain for low cursors.
// Falls back to the target plane when the ray meets nothing.
export function sceneAnchor(state, origin, dir, out = {}) {
  const maxT = Math.max(30, state.goal.radius * 3);
  let bestT = Infinity;
  for (const b of BUILDINGS) {
    for (const box of b.blockers) {
      const iv = rayInterval(origin, dir, box, 0);
      if (iv && iv[0] > 0.1 && iv[0] < bestT) bestT = iv[0];
    }
  }
  // terrain: march until the ray dips under the ground, then bisect
  const stepT = 1.2;
  let prevT = 0;
  let prevAbove = origin.y - groundHeight(origin.x, origin.z);
  for (let t = stepT; t <= maxT; t += stepT) {
    const x = origin.x + dir.x * t, y = origin.y + dir.y * t, z = origin.z + dir.z * t;
    const above = y - groundHeight(x, z);
    if (above <= 0 && prevAbove > 0) {
      let lo = prevT, hi = t;
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        const mx = origin.x + dir.x * mid, my = origin.y + dir.y * mid, mz = origin.z + dir.z * mid;
        if (my - groundHeight(mx, mz) > 0) lo = mid; else hi = mid;
      }
      if (hi < bestT) bestT = hi;
      break;
    }
    prevT = t; prevAbove = above;
  }
  if (bestT === Infinity) return rayAnchor(state, origin, dir, out);
  out.x = origin.x + dir.x * bestT;
  out.y = origin.y + dir.y * bestT;
  out.z = origin.z + dir.z * bestT;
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
  if (idleMs > 80) {
    state.vel = { azimuth: 0, polar: 0, pan: { x: 0, y: 0, z: 0 } };
    state.velSamples = [];
  }
}

// ---- indoor collision -------------------------------------------
// Round 2 slid the camera along the cottage's outer box; live, that
// still failed: the box edge runs through the side bookcase and
// the cabinet, partitions cross the box, and the public library
// had no shell at all — orbits ended inside walls and furniture,
// or outside the building looking at its back. Round 3 clamped the
// ray from target to camera at the first solid box, blended by
// target depth and radius; live, the blend let the camera cross
// walls at room-scale radii, and where the ray stopped short the
// camera collapsed to 0.35 from its target — inside Button's eye
// on Follow orbits. Round 4 solves the camera position instead:
// along any direction the room allows a distance interval [floor,
// cap] (past furniture the target perches in, short of the first
// wall). The rendered radius is the desired radius clamped into
// that interval, and when the desired direction's interval cannot
// reach 2.2 units the direction itself deflects — the camera
// slides along the walls to the nearest direction that can, so
// orbiting a room never collapses into the subject and zooming
// out leaves through the dollhouse openings instead of popping
// through a wall. Engagement is binary (target within the
// footprint band, room-scale radius): a partial blend is exactly
// what let round 3's camera dwell across walls.

const INDOOR_MARGIN = 0.4; // camera keeps this far from solid geometry
const BAND_MARGIN = 0.12; // never inside geometry plus this, blend or not
const MIN_CAM_DIST = 0.35; // closest the clamp lets the camera sit to its target
const INDOOR_MIN_DIST = 2.2; // rendered distance floor indoors (no eye close-ups)
const INDOOR_MAX_RADIUS = 34; // beyond this the camera is an exterior view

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

const isPerch = (target, b) => target.x >= b.x0 - 0.1 && target.x <= b.x1 + 0.1
  && target.z >= b.z0 - 0.1 && target.z <= b.z1 + 0.1
  && target.y >= b.y0 - 0.1 && target.y <= b.y1 + 0.45;

// the distance interval a direction allows: the camera must sit at
// or beyond `floor` (out of furniture the target perches in, past
// its margin face) and at or short of `cap` (the first wall's real
// entry face minus a margin measured perpendicular to that face).
// cap < floor means the direction has no valid camera distance.
function allowedDistance(target, dir, blockers) {
  let cap = Infinity;
  let floor = 0;
  for (const b of blockers) {
    const ivE = rayInterval(target, dir, b, INDOOR_MARGIN);
    if (!ivE || ivE[1] <= 0) continue;
    if (isPerch(target, b)) { floor = Math.max(floor, ivE[1]); continue; }
    const ivU = rayInterval(target, dir, b, 0);
    if (ivU && ivU[0] > 0) {
      const along = INDOOR_MARGIN / Math.max(Math.abs(dir[ivU[2]]), 0.3);
      cap = Math.min(cap, ivU[0] - along);
    }
  }
  return { cap, floor, valid: cap >= floor };
}

// direction for a spherical state, as a unit vector
function dirFromSpherical(azimuth, polar, out = {}) {
  const sp = Math.sin(polar);
  out.x = sp * Math.sin(azimuth);
  out.y = Math.cos(polar);
  out.z = sp * Math.cos(azimuth);
  return out;
}

const DEFLECT_AZ = [0, 0.05, -0.05, 0.1, -0.1, 0.18, -0.18, 0.3, -0.3, 0.45, -0.45, 0.65, -0.65, 0.9, -0.9, 1.2, -1.2, 1.55, -1.55, 1.95, -1.95, 2.4, -2.4, 2.85, -2.85, Math.PI];
const DEFLECT_POL = [0, 0.12, -0.12, 0.25, -0.25, 0.4, -0.4, 0.6, -0.6, 0.85, -0.85, 1.15, -1.15];

// Solve the rendered camera position indoors: keep the desired
// direction when the room allows the desired radius (the common
// case, and every authored preset); otherwise slide along the
// walls. The deflection eases toward the chosen offset through
// valid directions only, so the slide never pops or crosses.
function solveIndoor(state, target, azimuth, polar, radius, blockers) {
  const dir = dirFromSpherical(azimuth, polar, {});
  const here = allowedDistance(target, dir, blockers);
  const need = Math.min(radius, INDOOR_MIN_DIST);
  const prev = state?.deflect ?? { az: 0, pol: 0 };
  if (here.valid && Math.min(here.cap, radius) >= radius - 1e-9 && prev.az === 0 && prev.pol === 0) {
    return { dir, r: Math.max(Math.min(radius, here.cap), here.floor), deflect: prev };
  }
  // score a candidate direction: achieved distance, minus a strong
  // preference for small deflections and for staying near the
  // previous deflection (continuity)
  const evaluate = (dAz, dPol) => {
    const p = clamp(polar + dPol, GLOBAL_LIMITS.minPolar, GLOBAL_LIMITS.maxPolar);
    const d = dirFromSpherical(azimuth + dAz, p, {});
    const a = allowedDistance(target, d, blockers);
    if (!a.valid) return null;
    const achieved = Math.min(a.cap, radius);
    const score = achieved - 6 * (Math.abs(dAz) + Math.abs(dPol))
      - 1.5 * (Math.abs(dAz - prev.az) + Math.abs(dPol - prev.pol));
    return { dAz, dPol: p - polar, dir: d, a, achieved, score };
  };
  let best = null;
  let bestAny = null;
  const consider = (cand) => {
    if (!cand) return;
    if (!bestAny || cand.score > bestAny.score) bestAny = cand;
    if (cand.achieved >= need - 1e-9 && (!best || cand.score > best.score)) best = cand;
  };
  for (const dAz of DEFLECT_AZ) for (const dPol of DEFLECT_POL) consider(evaluate(dAz, dPol));
  consider(evaluate(0, GLOBAL_LIMITS.minPolar - polar)); // straight up and over
  consider(evaluate(0, GLOBAL_LIMITS.maxPolar - polar));
  // refine around the leader: a target wedged in a pocket (behind
  // the bed, under the cabinet) may only have a narrow window of
  // valid directions, narrower than the coarse grid
  for (let round = 0; round < 2; round++) {
    const lead = best ?? bestAny;
    if (!lead) break;
    const before = lead;
    for (const dAz of [-0.16, -0.08, 0, 0.08, 0.16]) {
      for (const dPol of [-0.24, -0.12, 0, 0.12, 0.24]) {
        consider(evaluate(lead.dAz + dAz, lead.dPol + dPol));
      }
    }
    if ((best ?? bestAny) === before) break;
  }
  const chosen = best ?? bestAny;
  if (!chosen) {
    // no valid direction at all (target sealed in geometry): sit
    // at the minimum distance along the desired direction and let
    // the push-out backstop find the nearest face
    return { dir, r: MIN_CAM_DIST, deflect: prev };
  }
  // ease the deflection from the previous offset toward the chosen
  // one, at most 0.35 rad per frame, stopping at the farthest
  // sampled point on the way that still reaches the floor
  let useAz = chosen.dAz, usePol = chosen.dPol, use = chosen;
  const steps = 8;
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    const dAz = prev.az + (chosen.dAz - prev.az) * f;
    const dPol = prev.pol + (chosen.dPol - prev.pol) * f;
    if (Math.abs(dAz - prev.az) + Math.abs(dPol - prev.pol) > 0.35 && i > 1) break;
    const p = clamp(polar + dPol, GLOBAL_LIMITS.minPolar, GLOBAL_LIMITS.maxPolar);
    const d = dirFromSpherical(azimuth + dAz, p, {});
    const a = allowedDistance(target, d, blockers);
    if (!a.valid) break;
    const achieved = Math.min(a.cap, radius);
    if (best && achieved < need - 1e-9) break;
    useAz = dAz; usePol = p - polar; use = { dir: d, a, achieved };
    if (f === 1) break;
  }
  const r = Math.max(Math.min(radius, use.a.cap), use.a.floor);
  return { dir: use.dir, r, deflect: { az: useAz, pol: usePol } };
}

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
    })
      // never push the camera under the terrain: a box resting on
      // the ground (a shop, a bookcase) has its nearest face at
      // the floor, and the camera belongs on a side face instead
      .filter((c) => c.p.y >= groundHeight(c.p.x, c.p.z) + 0.15)
      .sort((a, b) => a.disp - b.disp);
    if (!cands.length) return;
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
// deflection solve above; everywhere, never inside solid geometry
// (the push-out backstop), and always with a terrain-clear
// sightline to the target at the distance-scaled crest margin.
export function clampCameraPosition(pos, target, radius, state = null, azimuth = null, polar = null) {
  const dx = pos.x - target.x, dy = pos.y - target.y, dz = pos.z - target.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist > 1e-6 && radius < INDOOR_MAX_RADIUS) {
    // engage while the target stands in or just beside a building
    // (porch and doorway included), so Follow crossing a threshold
    // never leaves the camera across a wall
    let hit = null;
    for (const b of BUILDINGS) {
      const f = b.footprint;
      if (target.y > f.topY) continue;
      const depth = Math.min(target.x - f.minX, f.maxX - target.x, target.z - f.minZ, f.maxZ - target.z);
      if (depth > -1.5 && (!hit || depth > hit.depth)) hit = { building: b, depth };
    }
    if (hit) {
      const sph = azimuth === null || polar === null
        ? sphericalFromOffset({ x: dx, y: dy, z: dz })
        : { azimuth, polar };
      const solved = solveIndoor(state, target, sph.azimuth, sph.polar, radius, hit.building.blockers);
      if (state) state.deflect = solved.deflect;
      pos.x = target.x + solved.dir.x * solved.r;
      pos.y = target.y + solved.dir.y * solved.r;
      pos.z = target.z + solved.dir.z * solved.r;
    }
  }
  // push out of geometry, raise for the sightline, then once more
  // each: a raise can lift the camera into a ceiling box, and a
  // push-out can leave it a hair over the ground
  pushOutOfGeometry(pos, target);
  terrainRaise(pos, target);
  pushOutOfGeometry(pos, target);
  terrainRaise(pos, target);
  return pos;
}

function terrainRaise(pos, target) {
  for (let pass = 0; pass < 3; pass++) {
    const horiz = Math.hypot(pos.x - target.x, pos.z - target.z);
    const distNow = Math.hypot(pos.x - target.x, pos.y - target.y, pos.z - target.z);
    const N = clamp(Math.ceil(horiz / 1.2), 24, 160);
    let cyReq = groundHeight(pos.x, pos.z) + CAMERA_MARGIN;
    for (let i = 0; i <= N; i++) {
      const f = 0.03 + (0.97 * i) / N;
      const g = groundHeight(
        target.x + (pos.x - target.x) * f,
        target.z + (pos.z - target.z) * f,
      );
      const clear = Math.max(0.13 + 0.24 * f, 0.006 * distNow * Math.min(1, f / 0.12, (1 - f) / 0.12)) * 1.12 + 0.04;
      const req = target.y + (g + clear - target.y) / f;
      if (req > cyReq) cyReq = req;
    }
    if (pos.y >= cyReq - 1e-4) break;
    pos.y = cyReq;
  }
}

export function cameraPosition(state, out = {}) {
  const o = offsetFromSpherical(state.cur, out);
  o.x += state.cur.target.x;
  o.y += state.cur.target.y;
  o.z += state.cur.target.z;
  return clampCameraPosition(o, state.cur.target, state.cur.radius, state, state.cur.azimuth, state.cur.polar);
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
// the Overview's slow drift. Returns { flightEnded }.
//
// The frame is integrated in substeps of at most 1/60s (round 4):
// the device browser renders at 5-20fps under load, and a single
// 0.2s step made inertia travel and clamp settling depend on the
// frame rate. Substepped, the same input stream produces the same
// camera path at any frame rate. dt is capped at 0.3s so a
// tab-switch gap cannot teleport the camera.
export function step(state, dt, opts = {}) {
  const events = state.events;
  events.flightEnded = false;
  if (!(dt > 0)) return events;
  dt = Math.min(dt, 0.3);
  const n = Math.max(1, Math.ceil(dt / (1 / 60)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    state.clock = (state.clock ?? 0) + h;
    stepOnce(state, h, opts, events);
  }
  return events;
}

function stepOnce(state, dt, opts, events) {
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
    return;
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
}
