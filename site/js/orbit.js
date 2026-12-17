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

const TAU = Math.PI * 2;

// the rendered camera keeps this far above the terrain under it —
// the hills rise well past the old flat-ground guard, and a camera
// under them sees a black void with no way back
export const CAMERA_MARGIN = 0.35;

// the cottage shell (house.js): floor x -14.1..0.1, z -8.1..0.05,
// walls 5.2 tall on the back, west and east; the south face is the
// open dollhouse front. While the target is inside and the camera
// is at room distance, the camera slides along those walls instead
// of passing through them; the clamp fades out with distance so
// the Overview (whose target also sits in the footprint) is free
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
  // the camera itself never dips under the terrain beneath it:
  // polar gives way first (a view may look slightly up, like the
  // shelves, as long as the camera stays above the ground), so
  // orbiting at any distance slides the camera along the hills
  // instead of under them. The terrain under the camera moves as
  // polar changes, so settle it over a few passes; if even a
  // top-down camera would sit in a hill (target panned into one at
  // ground level), the target lifts instead
  for (let i = 0; i < 3; i++) {
    const sp = Math.sin(s.polar);
    const cx = s.target.x + s.radius * sp * Math.sin(s.azimuth);
    const cz = s.target.z + s.radius * sp * Math.cos(s.azimuth);
    const cy = s.target.y + s.radius * Math.cos(s.polar);
    const floorY = groundHeight(cx, cz) + CAMERA_MARGIN;
    if (cy >= floorY) break;
    const needed = (floorY - s.target.y) / s.radius;
    if (needed >= 1) { s.target.y += floorY - cy; break; }
    s.polar = Math.max(L.minPolar, Math.acos(clamp(needed, -1, 1)));
  }
  // polar ran out of room (a fence floor): lift the target the rest
  const sp = Math.sin(s.polar);
  const cy = s.target.y + s.radius * Math.cos(s.polar);
  const floorY = groundHeight(
    s.target.x + s.radius * sp * Math.sin(s.azimuth),
    s.target.z + s.radius * sp * Math.cos(s.azimuth),
  ) + CAMERA_MARGIN;
  if (cy < floorY) s.target.y += floorY - cy;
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

// the last word on where the rendered camera may sit: inside the
// cottage shell while the target is indoors at room distance (the
// camera slides along the walls, out through the open dollhouse
// front, and back in — never behind a real wall), and always above
// the terrain. The shell clamp blends in with the target's depth
// inside the house and out with distance, so flights and Follow
// crossing the doorway never pop
export function clampCameraPosition(pos, target, radius) {
  const depth = Math.min(
    target.x - HOUSE.minX, HOUSE.maxX - target.x,
    target.z - HOUSE.minZ, HOUSE.maxZ - target.z,
  );
  if (depth > 0 && target.y <= HOUSE.topY) {
    const byDepth = clamp(depth, 0, 1);
    const byRadius = radius <= HOUSE.fullRadius ? 1
      : radius >= HOUSE.fadeRadius ? 0
        : (HOUSE.fadeRadius - radius) / (HOUSE.fadeRadius - HOUSE.fullRadius);
    const blend = byDepth * byRadius;
    if (blend > 0) {
      pos.x += (clamp(pos.x, HOUSE.camMinX, HOUSE.camMaxX) - pos.x) * blend;
      pos.y += (clamp(pos.y, HOUSE.camMinY, HOUSE.camMaxY) - pos.y) * blend;
      pos.z += (Math.max(pos.z, HOUSE.camMinZ) - pos.z) * blend;
    }
  }
  pos.y = Math.max(pos.y, groundHeight(pos.x, pos.z) + CAMERA_MARGIN);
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
