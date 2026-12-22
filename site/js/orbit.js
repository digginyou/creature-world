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
export const GLOBAL_LIMITS = { minPolar: 0.02, maxPolar: Math.PI / 2 + 0.03, minDist: 1.2, maxDist: 180 };

// Round 5 invariants. The house is a dollhouse with an open front:
// orbiting outside it (through the open front, over the roofline)
// is normal and allowed. What the rendered camera may never do:
//   I1 settle inside terrain or geometry, or behind a slope that
//      fills the screen
//   I2 lose the subject from the central frame at settle
//   I3 collapse below 1.6 from orbit/fling gestures (a deliberate
//      zoom-in may go to 1.2 and is then respected)
//   I4 transit solid walls/partitions/furniture, or wedge so an
//      orbit cannot complete
//   I5 at max zoom-out settle behind an intervening crest: the
//      sightline clears the crest point by CREST_CLEAR and the
//      camera stands CAM_CREST_CLEAR above the ground there
export const GESTURE_FLOOR = 1.6;
export const CREST_CLEAR = 1.5;
export const CAM_CREST_CLEAR = 0.8;
// where the target may roam: every room, the shops clearing and the
// whole of Winterpeg (Main Street runs to x=124, the plaza to z=53),
// with margin, but not off into the hills. The old maxX=42/maxZ=34
// predated the town: panning or zooming anywhere in Winterpeg had
// its target clamped back west of the town gate, which is most of
// why exploring the town felt clunky (Dec 22 rework).
export const TARGET_BOUNDS = { minX: -50, maxX: 130, minY: 0, maxY: 14, minZ: -26, maxZ: 62 };

// damping rates (per second): current closes on goal like
// exp(-rate·t), so 7.5 ≈ a 0.12-per-frame factor at 60fps. Raised
// Dec 22 (rotate 5.2→7.5, zoom/pan 6.0→8.5, follow 4.2→5.5,
// inertia 2.8→3.6): the old rates lagged a beat behind the hand and
// flings glided too far, which read as clunky on web and mobile.
// Still exponential and frame-rate independent, just less syrup.
export const LAMBDA = { rotate: 7.5, zoom: 8.5, pan: 8.5, follow: 5.5, inertia: 3.6 };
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
    deflectMode: 'none',
    // round 5: the radius the user deliberately chose (zoom, flight,
    // preset) — orbit/fling gestures never render below the floor
    // it implies; the rendered spherical after the I1-I5 solve
    userRadius: s.radius,
    subjectVisible: false,
    render: null,
    renderStamp: '',
    lastCamPos: null,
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
// Sample the terrain along a sightline: the ground under the
// camera, the crest (highest ground sample between target and
// camera), and whether that crest rises above the target — the
// I5 case, where a grazing sightline hides the subject behind
// the slope even though the camera point itself is legal.
function sightlineStats(target, dir, radius) {
  const samples = [];
  let crestIdx = -1, crestGround = -Infinity;
  const N = clamp(Math.ceil(radius / 1.2), 24, 160);
  for (let i = 1; i <= N; i++) {
    const f = i / N;
    const g = groundHeight(target.x + dir.x * radius * f, target.z + dir.z * radius * f);
    samples.push({ i, f, g });
    if (f >= 0.08 && f <= 0.92 && g > crestGround) { crestGround = g; crestIdx = i; }
  }
  const camGround = groundHeight(target.x + dir.x * radius, target.z + dir.z * radius);
  return { samples, crestIdx, crestGround, camGround, crestAbove: crestGround > target.y + 0.25 };
}

// the camera height a sightline needs: CAMERA_MARGIN over its own
// ground (CAM_CREST_CLEAR on a crest sightline), the crest point
// cleared by CREST_CLEAR, and a base clearance that tapers to the
// target, whose own height is the floor there. With a subject to
// keep framed the whole sightline holds CREST_CLEAR above the
// terrain and the camera itself stands 1.55 over its ground — a
// ground-hugging camera loses the subject behind foreground
// slope texture even on flat ground. The 1.12 + 0.04 safety
// covers terrain peaks between samples.
function requiredCamY(target, dir, radius, subject = false) {
  const st = sightlineStats(target, dir, radius);
  let cyReq = st.camGround + (st.crestAbove ? CAM_CREST_CLEAR : CAMERA_MARGIN);
  if (subject) cyReq = Math.max(cyReq, st.camGround + 1.55);
  for (const sm of st.samples) {
    const taper = Math.min(1, sm.f / 0.12, (1 - sm.f) / 0.12);
    let base = Math.max(0.35 * Math.min(1, sm.f / 0.12), 0.006 * radius * taper);
    if (subject) base = Math.max(base, CREST_CLEAR * taper);
    const req = (sm.i === st.crestIdx && st.crestAbove ? CREST_CLEAR : base) * 1.12 + 0.04;
    cyReq = Math.max(cyReq, target.y + (sm.g + req - target.y) / sm.f);
  }
  return { cyReq, st };
}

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
  // black hillside. Round 5: polar gives way until the sightline
  // clears the crest point by CREST_CLEAR (I5) — and the target
  // never lifts to make up the difference: rounds 3-4 lifted it,
  // which moved the framing off the subject while the camera
  // still settled behind the slope. If even the minimum polar
  // cannot clear the crest at this radius, the rendered solve
  // shrinks the radius instead (updateRender).
  for (let iter = 0; iter < 4; iter++) {
    const dir = dirFromSpherical(s.azimuth, s.polar, {});
    const { cyReq } = requiredCamY(s.target, dir, s.radius, state.subjectVisible);
    const cy = s.target.y + dir.y * s.radius;
    if (cy >= cyReq - 1e-4) break;
    const np = Math.acos(clamp((cyReq - s.target.y) / s.radius, -1, 1));
    if (np < L.minPolar) { s.polar = L.minPolar; break; }
    s.polar = np;
  }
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
  state.deflectMode = 'none';
  clampSpherical(state, state.goal);
  state.cur = snap(state.goal);
  state.userRadius = state.goal.radius;
  state.render = null;
  state.renderStamp = '';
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
  state.userRadius = dest.radius;
  state.vel = { azimuth: 0, polar: 0, pan: { x: 0, y: 0, z: 0 } };
  state.velSamples = [];
}

export function cancelFlight(state) {
  if (!state.flight) return;
  state.goal = snap(state.cur);
  state.userRadius = state.cur.radius;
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
  // zoom-IN keeps the anchor pixel-fixed. Zoom-OUT is dolly-only
  // (round 5): blending the target away from a foreground anchor
  // marched it tick after tick to the world bounds and lost the
  // subject — the Shops black-hillside settle. Pulling back keeps
  // the subject; the anchor re-engages on the way in.
  if (anchor && s < 1) {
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
    t.x = ax + (t.x - ax) * s;
    t.y = ay + (t.y - ay) * s;
    t.z = az + (t.z - az) * s;
  }
  state.goal.radius = r1;
  clampSpherical(state, state.goal);
  state.userRadius = state.goal.radius;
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
// The ray from the target to the camera stops at the first solid
// box, with margins measured perpendicular to the face entered;
// furniture the target perches in instead sets a floor the camera
// must sit beyond. Round 5 renders by that ray (see
// solveIndoorRender): radius = min(desired, room-exit - margin),
// deflecting only when even the gesture floor crosses a solid.

const INDOOR_MARGIN = 0.4; // camera keeps this far from solid geometry
const BAND_MARGIN = 0.12; // never inside geometry plus this, blend or not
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

// ---- round 5 rendered-camera solve --------------------------------
// The rendered camera is a spherical state of its own (state.render)
// that chases the desired spherical (state.cur) along paths that
// keep I1-I5. Indoors the radius is solved by ray: min(desired,
// room-exit along the ray - margin), so orbiting toward the open
// front lets the camera leave the dollhouse and orbiting toward a
// wall slides it along the wall at the gesture floor. Only when
// even the floor distance crosses a solid does the direction
// deflect, and then it travels a searched safe path (up over the
// obstruction sector, across, back down) — never a pop, never a
// wedge. Outdoors with a subject to keep framed (Shops, Follow),
// polar gives way so the sightline clears geometry and the crest
// by CREST_CLEAR; radius shrinks only when polar runs out.

function gestureFloor(state, desiredR) {
  const ur = state.userRadius ?? state.goal?.radius ?? desiredR;
  let floor = ur < GESTURE_FLOOR ? Math.max(GLOBAL_LIMITS.minDist, ur) : GESTURE_FLOOR;
  const fenceMin = state.limits?.minDist ?? 0;
  if (fenceMin > floor) floor = Math.min(fenceMin, desiredR);
  return floor;
}

function indoorBuilding(target, radius) {
  if (radius >= INDOOR_MAX_RADIUS) return null;
  let hit = null;
  for (const b of BUILDINGS) {
    if (!b.indoor) continue;
    const f = b.footprint;
    if (target.y > f.topY) continue;
    const depth = Math.min(target.x - f.minX, f.maxX - target.x, target.z - f.minZ, f.maxZ - target.z);
    if (depth > -1.5 && (!hit || depth > hit.depth)) hit = { building: b, depth };
  }
  return hit?.building ?? null;
}

// a target standing in (or just beside) an indoor building is a
// subject at any radius: zoomed out to 180 from the Library, the
// camera still owes the room a sightline through the open front,
// not through the west wall (the round-4 Library side exit)
function indoorFootprintTarget(target) {
  for (const b of BUILDINGS) {
    if (!b.indoor) continue;
    const f = b.footprint;
    if (target.y > f.topY) continue;
    const depth = Math.min(target.x - f.minX, f.maxX - target.x, target.z - f.minZ, f.maxZ - target.z);
    if (depth > -1.5) return true;
  }
  return false;
}

function shopsEngaged(target) {
  const b = BUILDINGS.find((x) => x.id === 'shops');
  if (!b) return false;
  const f = b.footprint;
  const depth = Math.min(target.x - f.minX, f.maxX - target.x, target.z - f.minZ, f.maxZ - target.z);
  return depth > -6 && target.y <= f.topY + 4;
}

// first solid crossing along a ray (perch furniture the target
// stands in excepted), or Infinity
function segmentBlockerDist(target, dir, maxDist) {
  let best = Infinity;
  for (const b of BUILDINGS) {
    for (const box of b.blockers) {
      if (isPerch(target, box)) continue;
      const iv = rayInterval(target, dir, box, 0);
      if (iv && iv[0] > 0.25 && iv[0] < maxDist - 0.02 && iv[0] < best) best = iv[0];
    }
  }
  return best;
}

const angStep = (from, to, maxStep) => from + clamp(wrapPi(to - from), -maxStep, maxStep);

// cap along the swept arc between two directions (sampled): the
// radius that keeps every intermediate direction clear
function sweptCap(target, a0, p0, a1, p1, blockers) {
  let cap = Infinity;
  const NA = 6, NP = 4;
  for (let i = 0; i <= NA; i++) {
    const az = a0 + wrapPi(a1 - a0) * (i / NA);
    for (let j = 0; j <= NP; j++) {
      const pol = p0 + (p1 - p0) * (j / NP);
      const a = allowedDistance(target, dirFromSpherical(az, pol, {}), blockers);
      if (!a.valid) return -Infinity;
      cap = Math.min(cap, a.cap);
    }
  }
  return cap;
}

// ---- round 6: subject-extent visibility + radius floor ------------
// Live Follow 360 (2026-12-17) failed two ways the round-5 solve
// could not see. (A) The segment to the target POINT cleared the
// partition while Noodle's body, ~0.85 below the follow point, was
// occluded by the partition header — only his zzz bubble showed.
// Visibility is therefore scored against the subject's extent
// (target, body base, and mid-body offsets), not the point alone.
// (B) The ray cap shrank the radius 17.80 -> 1.92 into the bed
// pocket instead of deflecting direction: a subject-visible orbit
// now holds a radius floor of 90% of the user's radius, deflecting
// azimuth/polar to keep it, and shrinks below the floor only when
// no direction at the floor has a clear subject segment.

function subjectPoints(target, subject) {
  if (!subject) return [target];
  const baseY = Math.max(0.35, target.y - 0.85);
  const midY = Math.max(0.35, target.y - 0.45);
  return [
    target,
    { x: target.x, y: baseY, z: target.z },
    { x: target.x - 0.4, y: midY, z: target.z },
    { x: target.x + 0.4, y: midY, z: target.z },
    { x: target.x, y: midY, z: target.z - 0.4 },
    { x: target.x, y: midY, z: target.z + 0.4 },
  ];
}

// distance from a point to a box (0 inside)
function boxDistance(p, b) {
  const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1);
  const dy = Math.max(b.y0 - p.y, 0, p.y - b.y1);
  const dz = Math.max(b.z0 - p.z, 0, p.z - b.z1);
  return Math.hypot(dx, dy, dz);
}

// is the segment origin->pos free of solid blockers (perch
// furniture the origin stands in excepted)?
function segmentClearFrom(origin, pos, blockers) {
  const dist = Math.hypot(pos.x - origin.x, pos.y - origin.y, pos.z - origin.z);
  if (dist < 1e-9) return true;
  const d = { x: (pos.x - origin.x) / dist, y: (pos.y - origin.y) / dist, z: (pos.z - origin.z) / dist };
  for (const box of blockers) {
    if (isPerch(origin, box)) continue;
    const iv = rayInterval(origin, d, box, 0);
    if (iv && iv[0] > 0.25 && iv[0] < dist - 0.02) return false;
  }
  return true;
}

// can the subject actually be seen from this spherical state: the
// camera stands >=0.3 outside every blocker and every subject
// point's segment to it is clear
function viewClear(target, az, pol, r, blockers, subject) {
  const d = dirFromSpherical(az, pol, {});
  const pos = { x: target.x + d.x * r, y: target.y + d.y * r, z: target.z + d.z * r };
  for (const box of blockers) if (boxDistance(pos, box) < 0.3) return false;
  for (const p of subjectPoints(target, subject)) {
    if (!segmentClearFrom(p, pos, blockers)) return false;
  }
  return true;
}

function radiusFloor(state, desiredR) {
  const base = gestureFloor(state, desiredR);
  if (!state.subjectVisible) return base;
  const ur = state.userRadius ?? desiredR;
  if (ur < GESTURE_FLOOR) return base;
  return Math.max(base, Math.min(desiredR, ur * 0.9));
}

// search the full azimuth circle at several polars for a direction
// that holds the radius floor with a clear subject segment; scored
// primarily by closeness to the DESIRED direction (round 5 scored
// travel from the current direction first, so the candidate stayed
// wherever the camera already was and the render pinned while the
// goal azimuth moved on). With relax=true the floor drops to the
// gesture floor and the score maximizes the achievable radius.
function searchDeflection(target, prev, desired, floorR, blockers, prevPos, subject, relax = false) {
  const polars = [desired.pol, 1.45, 1.2, 1.0, 0.85, 0.7, 0.55, 0.4, 0.25, GLOBAL_LIMITS.minPolar, GLOBAL_LIMITS.maxPolar];
  const reachable = (az, pol, r) => {
    if (!prevPos) return true;
    const d = dirFromSpherical(az, pol, {});
    const pos = { x: target.x + d.x * r, y: target.y + d.y * r, z: target.z + d.z * r };
    const dx = pos.x - prevPos.x, dy = pos.y - prevPos.y, dz = pos.z - prevPos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1e-9) return true;
    const dd = { x: dx / dist, y: dy / dist, z: dz / dist };
    for (const b of BUILDINGS) {
      for (const box of b.blockers) {
        const iv = rayInterval(prevPos, dd, box, 0.02);
        if (iv && iv[0] < dist && iv[1] > 0) return false;
      }
    }
    return true;
  };
  const minR = relax ? GESTURE_FLOOR : floorR;
  let best = null;
  for (let k = 0; k < 72; k++) {
    const az = desired.az + (k / 72) * TAU;
    for (const pol of polars) {
      const a = allowedDistance(target, dirFromSpherical(az, pol, {}), blockers);
      if (!a.valid || a.cap < minR) continue;
      const r = Math.min(desired.r, a.cap);
      if (!viewClear(target, az, pol, r, blockers, subject)) continue;
      if (!reachable(az, pol, r)) continue;
      const closeness = Math.abs(wrapPi(az - desired.az)) * 3 + Math.abs(pol - desired.pol) * 1.2
        + Math.abs(wrapPi(az - prev.az)) * 0.4 + Math.abs(pol - prev.pol) * 0.3;
      const score = relax ? closeness - r * 2 : closeness - r * 0.01;
      if (!best || score < best.score) best = { az, pol, cap: a.cap, floor: a.floor, r, score };
    }
  }
  return best;
}

// a polar at which the azimuth sweep from prev to cand stays clear
// at the radius floor with the subject visible, or null
function safeSweepPolar(target, prev, cand, floorR, blockers, subject) {
  for (let pol = Math.min(prev.pol, cand.pol); pol >= GLOBAL_LIMITS.minPolar - 1e-9; pol -= 0.05) {
    let ok = true;
    for (let i = 0; i <= 10 && ok; i++) {
      const az = prev.az + wrapPi(cand.az - prev.az) * (i / 10);
      const a = allowedDistance(target, dirFromSpherical(az, pol, {}), blockers);
      if (!a.valid || a.cap < floorR) { ok = false; break; }
      if (!viewClear(target, az, pol, Math.min(cand.r, a.cap), blockers, subject)) ok = false;
    }
    if (ok) return pol;
  }
  return null;
}

function solveIndoorRender(state, target, desired, floorDist, blockers, dt) {
  const prev = state.render;
  const subject = !!state.subjectVisible;
  const floorR = radiusFloor(state, desired.r);
  const dirD = dirFromSpherical(desired.az, desired.pol, {});
  const aD = allowedDistance(target, dirD, blockers);
  const maxStep = Math.max(0.2, 8 * dt);
  const expand = 16 * dt;
  const approachR = (rTarget) => (rTarget < prev.r ? rTarget : Math.min(rTarget, prev.r + expand));
  const prevPos = state.lastCamPos ?? (() => {
    const d = dirFromSpherical(prev.az, prev.pol, {});
    return { x: target.x + d.x * prev.r, y: target.y + d.y * prev.r, z: target.z + d.z * prev.r };
  })();
  // can the camera travel in a straight line from where it is to
  // this endpoint without crossing solid geometry?
  const reachable = (az, pol, r) => {
    const d = dirFromSpherical(az, pol, {});
    const pos = { x: target.x + d.x * r, y: target.y + d.y * r, z: target.z + d.z * r };
    const dx = pos.x - prevPos.x, dy = pos.y - prevPos.y, dz = pos.z - prevPos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1e-9) return true;
    const dd = { x: dx / dist, y: dy / dist, z: dz / dist };
    for (const b of BUILDINGS) {
      for (const box of b.blockers) {
        const iv = rayInterval(prevPos, dd, box, 0.02);
        if (iv && iv[0] < dist && iv[1] > 0) return false;
      }
    }
    return true;
  };
  // ray mode: the desired direction itself holds the radius floor
  // with the subject visible. Radius-by-ray at the direction the
  // camera will actually render next (rate-limited toward the
  // desired one), bounded by the cap over the swept arc to it.
  if (aD.valid && aD.cap >= floorR) {
    const nextAz = angStep(prev.az, desired.az, maxStep);
    const nextPol = prev.pol + clamp(desired.pol - prev.pol, -maxStep, maxStep);
    const aN = allowedDistance(target, dirFromSpherical(nextAz, nextPol, {}), blockers);
    const cap = sweptCap(target, prev.az, prev.pol, nextAz, nextPol, blockers);
    if (aN.valid && aN.cap >= floorR && cap >= floorR) {
      const rT = Math.max(Math.min(desired.r, cap, aN.cap), Math.min(aN.floor, cap));
      const r = approachR(rT);
      if (viewClear(target, nextAz, nextPol, r, blockers, subject) && reachable(nextAz, nextPol, r)) {
        state.render = { az: nextAz, pol: nextPol, r };
        state.deflectMode = 'ray';
        return;
      }
    }
  }
  // deflection: the desired direction (or the arc to it) cannot
  // hold the radius floor with the subject visible. Search a
  // direction that can; only when none exists does the radius
  // give way (relaxed search maximizes the achievable radius).
  // The search is cached on the desired state: at a settle the
  // desired spherical stops moving and the same candidate is
  // re-verified instead of re-searched every frame.
  const cacheKey = [desired.az, desired.pol, desired.r, target.x, target.y, target.z, floorR, subject ? 1 : 0]
    .map((v) => v.toFixed(3)).join(',');
  let cand = null;
  const cached = state._deflectCache;
  if (cached && cached.key === cacheKey && cached.cand
    && viewClear(target, cached.cand.az, cached.cand.pol, cached.cand.r, blockers, subject)
    && reachable(cached.cand.az, cached.cand.pol, cached.cand.r)) {
    cand = cached.cand;
  } else {
    cand = searchDeflection(target, prev, desired, floorR, blockers, prevPos, subject)
      ?? searchDeflection(target, prev, desired, floorR, blockers, prevPos, subject, true);
    state._deflectCache = { key: cacheKey, cand };
  }
  if (!cand) {
    // no direction holds even the gesture floor with a clear
    // subject segment (target sealed in a pocket): rise to the
    // top at the best cap there; the push-out backstop keeps the
    // camera out of geometry meanwhile
    const a = allowedDistance(target, dirFromSpherical(prev.az, GLOBAL_LIMITS.minPolar, {}), blockers);
    state.render = { az: prev.az, pol: GLOBAL_LIMITS.minPolar, r: Math.max(0.35, Math.min(desired.r, a.cap)) };
    state.deflectMode = 'emergency';
    return;
  }
  const jumpToCand = () => {
    state.render = { az: cand.az, pol: cand.pol, r: cand.r };
    state.deflectMode = 'deflect';
  };
  const safePol = safeSweepPolar(target, prev, cand, floorR, blockers, subject);
  let az = prev.az, pol = prev.pol;
  if (safePol !== null && Math.abs(wrapPi(cand.az - prev.az)) > 0.02 && prev.pol > safePol + 0.02) {
    pol = prev.pol + clamp(safePol - prev.pol, -maxStep, maxStep); // rise first
  } else {
    az = angStep(prev.az, cand.az, maxStep);
    pol = prev.pol + clamp(cand.pol - prev.pol, -maxStep, maxStep);
  }
  const a = allowedDistance(target, dirFromSpherical(az, pol, {}), blockers);
  if (!a.valid || a.cap < GESTURE_FLOOR) { jumpToCand(); return; }
  const r = approachR(Math.min(desired.r, a.cap));
  if (!viewClear(target, az, pol, r, blockers, subject) || !reachable(az, pol, r)) {
    // the stepped endpoint loses the subject or sits behind a
    // wall corner from here; the candidate's endpoint is
    // reachable and visible by construction
    jumpToCand();
    return;
  }
  state.render = { az, pol, r };
  state.deflectMode = 'deflect';
}

function solveOutdoorRender(state, target, desired, floorDist, subject) {
  // terrain first: polar gives way until the sightline clears
  // (crest by CREST_CLEAR); radius shrinks only when polar runs out
  const terrainSolve = (az, pol, r) => {
    for (let iter = 0; iter < 12; iter++) {
      const dir = dirFromSpherical(az, pol, {});
      const { cyReq } = requiredCamY(target, dir, r, subject);
      const cy = target.y + dir.y * r;
      if (cy >= cyReq - 1e-4) return { pol, r, ok: true };
      if (cyReq <= target.y + r) pol = Math.max(GLOBAL_LIMITS.minPolar, Math.acos(clamp((cyReq - target.y) / r, -1, 1)));
      else {
        r *= 0.85;
        if (r < floorDist) return { pol, r: floorDist, ok: false };
      }
    }
    return { pol, r, ok: false };
  };
  let { pol, r } = terrainSolve(desired.az, desired.pol, desired.r);
  let az = desired.az;
  let mode = pol !== desired.pol || r !== desired.r ? 'crest' : 'open';
  const dir = dirFromSpherical(az, pol, {});
  const cross = segmentBlockerDist(target, dir, r);
  // round 6: visibility is scored on the subject's extent, not
  // the target point alone (the Follow partition-header
  // occlusion) — but only for a real subject (following, or the
  // Shops framing). A room-centre preset target has no body
  // below it; extent segments from inside the furniture would
  // fail every candidate and collapse the radius to the stop
  // fallback (Library preset, round-6 harness).
  const extent = !!state.subjectVisible || shopsEngaged(target);
  const allBlockers = BUILDINGS.flatMap((b) => b.blockers);
  if (subject && !viewClear(target, az, pol, r, allBlockers, extent)) {
    // the subject must stay visible: search the full circle for a
    // direction whose sightline clears geometry and terrain —
    // through the dollhouse open front, over the roofline, around
    // the building. Nearest to the desired direction wins.
    let best = null;
    const polars = [desired.pol, 1.5, 1.35, 1.2, 1.0, 0.7, 0.4, GLOBAL_LIMITS.minPolar];
    for (let k = 0; k < 26; k++) {
      const caz = desired.az + (k / 26) * TAU;
      for (const cpol0 of polars) {
        const solved = terrainSolve(caz, cpol0, desired.r);
        if (!solved.ok) continue;
        if (!viewClear(target, caz, solved.pol, solved.r, allBlockers, extent)) continue;
        const score = Math.abs(wrapPi(caz - desired.az)) * 2 + Math.abs(solved.pol - desired.pol)
          + (desired.r - solved.r) * 0.01;
        if (!best || score < best.score) best = { az: caz, pol: solved.pol, r: solved.r, score };
      }
    }
    if (best) {
      az = best.az; pol = best.pol; r = best.r; mode = 'deflect';
    } else {
      r = Math.max(0.35, cross - INDOOR_MARGIN);
      mode = 'stop';
    }
  } else if (!subject) {
    // exterior view: sightline occlusion by a building is a normal
    // orbit position; only the camera itself must stay out of the
    // geometry — stop short of a box it would enter
    const pos = { x: target.x + dir.x * r, y: target.y + dir.y * r, z: target.z + dir.z * r };
    for (const b of BUILDINGS) {
      for (const box of b.blockers) {
        if (pos.x > box.x0 - 0.02 && pos.x < box.x1 + 0.02 && pos.y > box.y0 - 0.02 && pos.y < box.y1 + 0.02
          && pos.z > box.z0 - 0.02 && pos.z < box.z1 + 0.02) {
          const iv = rayInterval(target, dir, box, 0);
          if (iv && iv[0] > 0) { r = Math.max(0.35, iv[0] - INDOOR_MARGIN); mode = 'stop'; }
        }
      }
    }
  }
  state.render = { az, pol, r };
  state.deflectMode = mode;
}

function renderStampOf(cur) {
  return [cur.azimuth, cur.polar, cur.radius, cur.target.x, cur.target.y, cur.target.z]
    .map((v) => v.toFixed(9)).join(',');
}

function updateRender(state, dt) {
  const cur = state.cur;
  const desired = { az: cur.azimuth, pol: cur.polar, r: cur.radius };
  if (!state.render) state.render = { ...desired };
  state.render.az = nearBranch(state.render.az, desired.az);
  const floorDist = gestureFloor(state, desired.r);
  const building = indoorBuilding(cur.target, desired.r);
  const prevRender = { ...state.render };
  const prevTarget = state.lastTarget ? { ...state.lastTarget } : { ...cur.target };
  if (building) solveIndoorRender(state, cur.target, desired, floorDist, building.blockers, dt);
  else solveOutdoorRender(state, cur.target, desired, floorDist,
    state.subjectVisible || shopsEngaged(cur.target) || indoorFootprintTarget(cur.target));
  // I4 transit guard: the straight path from last frame's camera
  // to this one must not pass through solid geometry (a chord
  // across a partition corner, a target translation mid-orbit).
  // If it would, travel only the largest clear fraction of the
  // way this frame; the rest lands next frame.
  if (state.lastCamPos) {
    const cand = { ...state.render };
    const posAt = (f) => {
      const az = prevRender.az + wrapPi(cand.az - prevRender.az) * f;
      const pol = prevRender.pol + (cand.pol - prevRender.pol) * f;
      const r = prevRender.r + (cand.r - prevRender.r) * f;
      const d = dirFromSpherical(az, pol, {});
      // the render always applies the current target, so the
      // transit test must too — testing an interpolated target
      // let the real camera clip corners the test cleared
      return { az, pol, r, pos: { x: cur.target.x + d.x * r, y: cur.target.y + d.y * r, z: cur.target.z + d.z * r } };
    };
    // exact segment/box test, no sampling: a sampled test and the
    // harness's differently-sampled test disagreed on thin boxes
    const transitClear = (pos) => {
      const dx = pos.x - state.lastCamPos.x, dy = pos.y - state.lastCamPos.y, dz = pos.z - state.lastCamPos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 1e-9) return true;
      const d = { x: dx / dist, y: dy / dist, z: dz / dist };
      for (const b of BUILDINGS) {
        for (const box of b.blockers) {
          const iv = rayInterval(state.lastCamPos, d, box, 0.02);
          if (iv && iv[0] < dist && iv[1] > 0) return false;
        }
      }
      return true;
    };
    const sightClear = (at) => segmentBlockerDist(cur.target, dirFromSpherical(at.az, at.pol, {}), at.r) === Infinity;
    const full = posAt(1);
    if (!transitClear(full.pos)) {
      // Walk the arc in substeps instead of chord-cutting: each
      // substep caps its radius by the ray cap at its own
      // direction, so the camera slides along the wall it orbits
      // past. Round 6: when a substep's cap drops below the
      // radius floor, the walk raises polar (over the partition
      // top) instead of breaking — breaking at the wall sector
      // every frame pinned the render azimuth while the goal
      // moved on (live Follow settle 3). The walk holds only
      // when no polar at that azimuth keeps the subject visible.
      const transitBlockers = building ? building.blockers : BUILDINGS.flatMap((b) => b.blockers);
      const transitSubject = !!state.subjectVisible || shopsEngaged(cur.target);
      const floorR = building ? radiusFloor(state, desired.r) : floorDist;
      const capAt = (az, pol) => {
        const d = dirFromSpherical(az, pol, {});
        if (building) {
          const a = allowedDistance(cur.target, d, building.blockers);
          return a.valid ? a.cap : -Infinity;
        }
        const cross = segmentBlockerDist(cur.target, d, desired.r);
        return cross === Infinity ? Infinity : cross - INDOOR_MARGIN;
      };
      const segClearFrom = (from, pos) => {
        const dx = pos.x - from.x, dy = pos.y - from.y, dz = pos.z - from.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 1e-9) return true;
        const dd = { x: dx / dist, y: dy / dist, z: dz / dist };
        for (const b of BUILDINGS) {
          for (const box of b.blockers) {
            const iv = rayInterval(from, dd, box, 0.02);
            if (iv && iv[0] < dist && iv[1] > 0) return false;
          }
        }
        return true;
      };
      const posOf = (az, pol, r) => {
        const d = dirFromSpherical(az, pol, {});
        return { x: cur.target.x + d.x * r, y: cur.target.y + d.y * r, z: cur.target.z + d.z * r };
      };
      const dAz = wrapPi(cand.az - prevRender.az);
      const dPol = cand.pol - prevRender.pol;
      const substeps = Math.max(1, Math.ceil(Math.max(Math.abs(dAz), Math.abs(dPol)) / 0.1));
      let good = { az: prevRender.az, pol: prevRender.pol, r: prevRender.r };
      let goodPos = posAt(0).pos;
      for (let i = 1; i <= substeps; i++) {
        const f = i / substeps;
        const az = prevRender.az + dAz * f;
        const polT = prevRender.pol + dPol * f;
        const rT = prevRender.r + (cand.r - prevRender.r) * f;
        // try the arc polar, then raised polars (over the wall),
        // then a transient shrink to the cap; take the first that
        // keeps the subject visible and the path clear
        let chosen = null;
        for (let pol = polT; pol >= GLOBAL_LIMITS.minPolar - 1e-9 && !chosen; pol -= 0.08) {
          const cap = capAt(az, pol);
          if (cap < floorR) continue;
          const r = Math.min(rT, cap);
          const pos = posOf(az, pol, r);
          if (viewClear(cur.target, az, pol, r, transitBlockers, transitSubject) && segClearFrom(goodPos, pos)) {
            chosen = { az, pol, r, pos };
          }
        }
        if (!chosen) {
          const cap = capAt(az, polT);
          if (cap >= GESTURE_FLOOR) {
            const r = Math.min(rT, cap);
            const pos = posOf(az, polT, r);
            if (viewClear(cur.target, az, polT, r, transitBlockers, transitSubject) && segClearFrom(goodPos, pos)) {
              chosen = { az, pol: polT, r, pos };
            }
          }
        }
        if (!chosen) break; // wall sector with no visible route: hold; the solve re-routes next frame
        good = { az: chosen.az, pol: chosen.pol, r: chosen.r };
        goodPos = chosen.pos;
      }
      // the walked arc is the path; the harness checks the straight
      // segment between frames, so the endpoint must also clear it
      if (transitClear(goodPos)) {
        state.render = good;
      } else {
        // fall back to the largest straight-line fraction that
        // clears the transit, holds the gesture floor, AND keeps
        // the subject visible at a radius the sightline cap
        // allows (the uncapped interpolation settled beyond the
        // library corner in the R5 batched-drag scenario)
        let lo = 0, hi = 1;
        for (let i = 0; i < 12; i++) {
          const mid = (lo + hi) / 2;
          const at = posAt(mid);
          const capF = capAt(at.az, at.pol);
          const rF = Math.min(at.r, capF);
          const posF = posOf(at.az, at.pol, rF);
          if (transitClear(posF) && capF >= GESTURE_FLOOR
            && viewClear(cur.target, at.az, at.pol, rF, transitBlockers, transitSubject)) lo = mid; else hi = mid;
        }
        const at = posAt(lo);
        state.render = { az: at.az, pol: at.pol, r: Math.min(at.r, capAt(at.az, at.pol)) };
      }
      state.deflectMode = 'transit';
    }
  }
  // backstops: never inside geometry, never under the terrain.
  // If a backstop moves the camera, the render state snaps to
  // where the camera actually is, so the next frame continues
  // from truth instead of fighting the correction.
  const pos = renderPos(state, {});
  const before = { ...pos };
  pushOutOfGeometry(pos, cur.target);
  const g = groundHeight(pos.x, pos.z);
  if (pos.y < g + CAMERA_MARGIN) pos.y = g + CAMERA_MARGIN;
  if (pos.x !== before.x || pos.y !== before.y || pos.z !== before.z) {
    const sph = sphericalFromOffset({ x: pos.x - cur.target.x, y: pos.y - cur.target.y, z: pos.z - cur.target.z });
    state.render = { az: nearBranch(sph.azimuth, desired.az), pol: sph.polar, r: sph.radius };
    state.deflectMode = 'pushout';
  }
  state.lastCamPos = pos;
  state.lastTarget = { ...cur.target };
  state.deflect = { az: wrapPi(state.render.az - desired.az), pol: state.render.pol - desired.pol };
  state.renderStamp = renderStampOf(cur);
}

function renderPos(state, out) {
  const r = state.render;
  const dir = dirFromSpherical(r.az, r.pol, {});
  out.x = state.cur.target.x + dir.x * r.r;
  out.y = state.cur.target.y + dir.y * r.r;
  out.z = state.cur.target.z + dir.z * r.r;
  return out;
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

// kept for callers that hold a position rather than a state: solve
// it through the same render path
export function clampCameraPosition(pos, target, radius, state = null, azimuth = null, polar = null) {
  const sph = azimuth === null || polar === null
    ? sphericalFromOffset({ x: pos.x - target.x, y: pos.y - target.y, z: pos.z - target.z })
    : { azimuth, polar };
  const tmp = {
    cur: { target: vec(target), azimuth: sph.azimuth, polar: sph.polar, radius },
    goal: { target: vec(target), azimuth: sph.azimuth, polar: sph.polar, radius },
    limits: state?.limits ?? GLOBAL_LIMITS,
    userRadius: state?.userRadius ?? radius,
    subjectVisible: state?.subjectVisible ?? false,
    render: null, renderStamp: '',
  };
  updateRender(tmp, 1);
  const solved = renderPos(tmp, pos);
  if (state) { state.deflect = tmp.deflect; state.deflectMode = tmp.deflectMode; }
  return solved;
}

export function cameraPosition(state, out = {}) {
  if (!state.render || state.renderStamp !== renderStampOf(state.cur)) {
    // stateless solve (tests, one-off reads): start from the
    // desired spherical and solve with a full second of travel
    state.render = { az: state.cur.azimuth, pol: state.cur.polar, r: state.cur.radius };
    updateRender(state, 1);
  }
  return renderPos(state, out);
}

// everything the ?debugcam overlay shows, computed from the same
// numbers the page renders with
export function cameraDiagnostics(state, dt = 0) {
  const pos = cameraPosition(state, {});
  const t = state.cur.target;
  const dist = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
  const dir = dist > 1e-9
    ? { x: (pos.x - t.x) / dist, y: (pos.y - t.y) / dist, z: (pos.z - t.z) / dist }
    : dirFromSpherical(state.cur.azimuth, state.cur.polar, {});
  const st = sightlineStats(t, dir, dist);
  let sightMin = Infinity;
  for (const sm of st.samples) {
    if (sm.f < 0.03) continue;
    sightMin = Math.min(sightMin, t.y + dir.y * dist * sm.f - sm.g);
  }
  const crestClear = st.crestIdx >= 0
    ? t.y + dir.y * dist * (st.crestIdx / st.samples.length) - st.crestGround
    : null;
  return {
    target: { ...t },
    camPos: pos,
    goal: { azimuth: state.goal.azimuth, polar: state.goal.polar, radius: state.goal.radius },
    cur: { azimuth: state.cur.azimuth, polar: state.cur.polar, radius: state.cur.radius },
    render: state.render ? { ...state.render } : null,
    dist,
    userRadius: state.userRadius ?? state.cur.radius,
    deflectMode: state.deflectMode ?? 'none',
    deflect: { ...(state.deflect ?? { az: 0, pol: 0 }) },
    terrainClear: pos.y - groundHeight(pos.x, pos.z),
    sightMin,
    crestClear,
    crestGround: st.crestGround,
    subjectVisible: !!state.subjectVisible,
    // round 6: does the subject's whole extent (not just the
    // target point) have a clear segment to the camera, and what
    // radius floor is the solve holding?
    segClear: (() => {
      const all = BUILDINGS.flatMap((b) => b.blockers);
      for (const box of all) if (boxDistance(pos, box) < 0.3) return false;
      for (const p of subjectPoints(t, !!state.subjectVisible)) {
        if (!segmentClearFrom(p, pos, all)) return false;
      }
      return true;
    })(),
    floorR: radiusFloor(state, state.cur.radius),
    settled: settled(state),
    dt,
  };
}

// The goal as the rendered state is allowed to reach it: clamped the
// way cur is clamped (global limits + terrain solve, fence eased).
// Under the workbench fence the goal rests at the fence's minPolar
// (1.120) while the terrain solve holds cur a hair below it
// (1.107-1.109 live) — comparing cur against the raw goal never
// settled. Settled and the settle snap both measure against this.
function solvedGoal(state) {
  const g = snap(state.goal);
  clampSpherical(state, g, false);
  return g;
}

export function settled(state) {
  if (state.flight) return false;
  const c = state.cur, g = solvedGoal(state), v = state.vel;
  return Math.abs(wrapPi(g.azimuth - c.azimuth)) < 0.0005
    && Math.abs(g.polar - c.polar) < 0.0005
    && Math.abs(Math.log(g.radius / c.radius)) < 0.001
    && Math.hypot(g.target.x - c.target.x, g.target.y - c.target.y, g.target.z - c.target.z) < 0.005
    && Math.abs(v.azimuth) < 0.01 && Math.abs(v.polar) < 0.01
    && Math.hypot(v.pan.x, v.pan.y, v.pan.z) < 0.02;
}

// advance one frame. opts.followTarget: a point the goal target
// should keep up with (Noodle, while following). opts.idleRotate:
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
  state.subjectVisible = !!(opts.subjectVisible || opts.followTarget);
  const n = Math.max(1, Math.ceil(dt / (1 / 60)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    state.clock = (state.clock ?? 0) + h;
    stepOnce(state, h, opts, events);
  }
  updateRender(state, dt);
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
  // Overview idle drift is a deliberate slow orbit, but only in an
  // open settle: in a crest/deflection settle it read live as
  // endless azimuth creep with settled stuck false (2026-12-17)
  if (opts.idleRotate && (state.deflectMode === 'open' || state.deflectMode === 'none' || !state.deflectMode)) {
    goal.azimuth += IDLE_ROTATE_RATE * dt;
  }
  clampSpherical(state, goal);

  cur.azimuth = nearBranch(cur.azimuth, goal.azimuth);
  // near rest, damp harder so the exponential tail cannot creep:
  // with the plain rate the azimuth gap needed ~2.3s to fall under
  // the settled epsilon after a hard fling
  const vMag = Math.max(Math.abs(state.vel.azimuth), Math.abs(state.vel.polar),
    Math.hypot(state.vel.pan.x, state.vel.pan.y, state.vel.pan.z));
  const lamR = vMag < 0.1 ? 10 : LAMBDA.rotate;
  cur.azimuth = damp(cur.azimuth, goal.azimuth, lamR, dt);
  cur.polar = damp(cur.polar, goal.polar, lamR, dt);
  cur.radius = Math.exp(damp(Math.log(cur.radius), Math.log(goal.radius), LAMBDA.zoom, dt));
  dampVecInto(cur.target, goal.target, LAMBDA.pan, dt);
  clampSpherical(state, cur, false);
  // settle snap: within epsilon of the goal with the fling spent,
  // land exactly on it (advancing the goal by the inertia travel
  // still owed) so the rendered state reaches a fixed point
  // instead of creeping asymptotically — settled within ~2s of
  // input ending, render azimuth drift zero thereafter
  // measure against the solved goal (see solvedGoal): under a fence
  // the raw goal can sit a hair beyond where cur is allowed to rest,
  // and snapping to the raw goal would be undone by the clamp every
  // frame, leaving settled false forever
  const sg = solvedGoal(state);
  const azGap = Math.abs(wrapPi(sg.azimuth - cur.azimuth));
  const polGap = Math.abs(sg.polar - cur.polar);
  const rGap = Math.abs(Math.log(sg.radius / cur.radius));
  const tGap = Math.hypot(sg.target.x - cur.target.x, sg.target.y - cur.target.y, sg.target.z - cur.target.z);
  if (azGap < 0.004 && polGap < 0.004 && rGap < 0.004 && tGap < 0.02 && vMag < 0.03 && !state.dragging) {
    goal.azimuth += state.vel.azimuth / LAMBDA.inertia;
    goal.polar += state.vel.polar / LAMBDA.inertia;
    goal.target.x += state.vel.pan.x / LAMBDA.inertia;
    goal.target.y += state.vel.pan.y / LAMBDA.inertia;
    goal.target.z += state.vel.pan.z / LAMBDA.inertia;
    clampSpherical(state, goal);
    const landed = solvedGoal(state);
    cur.azimuth = nearBranch(landed.azimuth, cur.azimuth);
    cur.polar = landed.polar;
    cur.radius = landed.radius;
    cur.target.x = landed.target.x;
    cur.target.y = landed.target.y;
    cur.target.z = landed.target.z;
    state.vel = { azimuth: 0, polar: 0, pan: { x: 0, y: 0, z: 0 } };
    state.velSamples = [];
  }
}
