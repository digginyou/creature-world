// Follow Noodle: a cinematic camera locked to him (Dec 23). Framing
// depends on what he is doing — bench work is a close side angle on
// his hands, walking a trailing three-quarter, reading over his
// shoulder, sleeping a quiet wide. Dragging offsets the angle around
// him; the camera never zooms out to an overview and never leaves
// him. Pure maths, no three.js.

import { segmentBlockers } from './collision.js?v=20261229g';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const damp = (cur, goal, lambda, dt) => goal + (cur - goal) * Math.exp(-lambda * dt);

// dist: metres from him; height: camera height; az: angle around him
// relative to behind-his-back (0 = directly behind, + = his left
// side); lookH: height of the point the camera looks at on him.
export function framingFor({ spot = null, group = null, pose = 'idle', walking = false, location = null } = {}) {
  if (walking) {
    return location === 'town' || group === 'town'
      ? { dist: 4.6, height: 1.9, az: 0.55, lookH: 0.95, name: 'town-track' }
      : { dist: 4.2, height: 2.0, az: 0.45, lookH: 0.95, name: 'trailing' };
  }
  if (pose === 'sleep' || spot === 'sleep') return { dist: 5.4, height: 2.3, az: 0.7, lookH: 0.7, name: 'sleep-wide' };
  if (spot === 'workbench' || (group === 'workbench' && pose === 'tinker')) {
    return { dist: 2.7, height: 1.55, az: 0.95, lookH: 0.95, name: 'bench-close' };
  }
  if (spot === 'renoStand') return { dist: 3.3, height: 1.75, az: 0.8, lookH: 0.9, name: 'reno-side' };
  if (group === 'library') return { dist: 4.3, height: 2.3, az: -0.6, lookH: 1.0, name: 'grand-library' };
  if (pose === 'read') return { dist: 2.9, height: 1.65, az: -0.65, lookH: 0.95, name: 'over-shoulder' };
  if (/^(hardware|garden|book)(Browse|Counter)$/.test(spot ?? '')) {
    return { dist: 2.6, height: 1.75, az: 0.8, lookH: 0.95, name: 'shop-inside' };
  }
  if (group === 'shops') return { dist: 3.6, height: 1.8, az: 0.85, lookH: 0.95, name: 'counter' };
  if (group === 'town') return { dist: 4.4, height: 1.85, az: 0.6, lookH: 0.95, name: 'street' };
  if (group === 'garden' || group === 'park') return { dist: 4.0, height: 1.9, az: 0.55, lookH: 0.9, name: 'garden' };
  if (group === 'home') return { dist: 3.7, height: 1.85, az: 0.6, lookH: 0.95, name: 'home' };
  return { dist: 4.0, height: 2.0, az: 0.5, lookH: 0.95, name: 'default' };
}

export function createFollow(x = 0, y = 2, z = 6) {
  return {
    pos: { x, y, z }, look: { x: 0, y: 0.95, z: 0 },
    userAz: 0, userPitch: 0, zoom: 1, holdT: 0, framing: 'default',
  };
}

// Dec 26: a manual drag or scroll holds the shot for HOLD_S seconds,
// then the view eases back to the director's framing.
export const HOLD_S = 10;
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 1.8;
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// drag-look inside the follow: a full 360 around him (so his face is
// reachable from any spot), pitch bounded so the camera stays sane
export function followLook(f, dxPx, dyPx) {
  f.userAz = wrapPi(f.userAz - dxPx * 0.0032);
  f.userPitch = clamp(f.userPitch - dyPx * 0.0022, -0.55, 0.85);
  f.holdT = HOLD_S;
  return f;
}

// scroll wheel: in (negative deltaY) / out, also holds the shot
export function followZoom(f, deltaY) {
  f.zoom = clamp(f.zoom * Math.exp(deltaY * 0.0012), ZOOM_MIN, ZOOM_MAX);
  f.holdT = HOLD_S;
  return f;
}

// where the camera wants to be: behind him at the framing's angle.
// His facing: forward = (sin face, cos face) in xz (face 0 = south,
// toward the old viewer; PI = north).
export function desiredPos(target, face, framing, userAz = 0, userPitch = 0) {
  const az = framing.az + userAz;
  const backX = -Math.sin(face);
  const backZ = -Math.cos(face);
  const cos = Math.cos(az);
  const sin = Math.sin(az);
  // rotate the behind-him vector around Y by az
  const dx = backX * cos - backZ * sin;
  const dz = backX * sin + backZ * cos;
  return {
    x: target.x + dx * framing.dist,
    y: Math.max(0.55, target.y + framing.height + userPitch * framing.dist * 0.55),
    z: target.z + dz * framing.dist,
  };
}

// earliest t in (0,1] where segment a->b enters a blocker box
// (expanded by margin), or null. Slab method per axis over the
// spatial grid's candidates for the segment (audit H11) — the
// subset is a superset of the boxes the segment can enter, so the
// earliest t is identical to a full scan's.
export function segmentBlockerT(a, b, blockers, margin = 0.4) { // Dec 25: wider margin so Follow never frames his head inside furniture
  let best = null;
  for (const box of segmentBlockers(blockers, a, b, margin)) {
    let t0 = 0;
    let t1 = 1;
    let ok = true;
    for (const axis of ['x', 'y', 'z']) {
      const lo = box[`${axis}0`] - margin;
      const hi = box[`${axis}1`] + margin;
      const d = b[axis] - a[axis];
      if (Math.abs(d) < 1e-9) {
        if (a[axis] < lo || a[axis] > hi) { ok = false; break; }
      } else {
        let ta = (lo - a[axis]) / d;
        let tb = (hi - a[axis]) / d;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta);
        t1 = Math.min(t1, tb);
        if (t0 > t1) { ok = false; break; }
      }
    }
    if (ok && t0 > 0.02 && t0 <= 1 && (best === null || t0 < best)) best = t0;
  }
  return best;
}

// portrait screens crop the sides of every shot, so the camera
// stands a little further back as the aspect narrows — bounded, and
// never past the widest framing, so it can't become an overview
export function aspectDist(dist, aspect = 1.6) {
  const scale = clamp(1.12 / Math.max(0.4, aspect), 1, 1.3);
  return Math.min(5.4, dist * scale);
}

// Where the shot can actually stand. The director's angle is tried
// first; when a wall would pull it in hard (the bedroom: sleep-wide
// wants 5.4 m behind him, the back wall allows ~1.7 m, and he fills
// the frame cropped), the camera swings around him toward the open
// side of the room instead of accepting the close-up. Candidates are
// scored by the distance they really achieve, minus a penalty for
// straying from the director's angle and from where the camera
// already is (so the choice doesn't flip frame to frame).
const SWING = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.25, -2.25, 2.7, -2.7, Math.PI];
export function clearShot(target, face, framing, userAz, userPitch, blockers, aspect, curAz = null, zoom = 1) {
  const eff = { ...framing, dist: aspectDist(framing.dist, aspect) * zoom };
  const look = { x: target.x, y: target.y + framing.lookH, z: target.z };
  let best = null;
  for (const off of SWING) {
    // the visitor's drag offset rides on top of whichever base angle
    // wins, so dragging still looks around him from the open side
    const want = desiredPos(target, face, eff, userAz + off, userPitch);
    const t = segmentBlockerT(look, want, blockers);
    const keep = t === null ? 1 : Math.max(0.32, t * 0.88);
    const achieved = keep * eff.dist;
    let score = achieved - 0.55 * Math.abs(off);
    if (curAz !== null) {
      let d = Math.abs((framing.az + userAz + off) - curAz) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      score -= 0.35 * d;
    }
    if (!best || score > best.score) best = { want, keep, achieved, off, score };
    if (off === 0 && keep >= 0.85) break; // director's shot is clear; don't wander
  }
  const want = { ...best.want };
  if (best.keep < 1) {
    want.x = look.x + (want.x - look.x) * best.keep;
    want.z = look.z + (want.z - look.z) * best.keep;
    // still pulled in: climb as it closes, so the shot looks down on
    // him and the bed/workpiece instead of cropping at his arm
    const climb = (1 - best.keep) * 1.6;
    want.y = look.y + (want.y - look.y) * best.keep + climb;
  }
  return { want, look, keep: best.keep, achieved: best.achieved, swing: best.off };
}

// one frame of follow: ease toward the framing (smooth transitions
// when his activity changes), swing to the open side when a wall
// crosses the shot, and keep the look point on him.
export function stepFollow(f, { target, face, framing, dt, blockers = [], aspect = 1.6 }) {
  const holding = f.holdT > 0;
  if (holding) f.holdT = Math.max(0, f.holdT - dt);
  if (framing.name !== f.framing) {
    f.framing = framing.name;
    // a new shot eases the visitor's offset back toward the
    // director's angle instead of snapping it away (not mid-hold)
    if (!holding) { f.userAz *= 0.35; f.userPitch *= 0.35; }
  }
  if (!holding && (f.userAz || f.userPitch || f.zoom !== 1)) {
    // hold over: glide back to the automatic view
    const k = Math.exp(-2.2 * dt);
    f.userAz *= k; f.userPitch *= k; f.zoom = 1 + (f.zoom - 1) * k;
    if (Math.abs(f.userAz) < 0.002) f.userAz = 0;
    if (Math.abs(f.userPitch) < 0.002) f.userPitch = 0;
    if (Math.abs(f.zoom - 1) < 0.002) f.zoom = 1;
  }
  // current camera angle around him, in the same az terms, for the
  // anti-flip penalty
  const backX = -Math.sin(face); const backZ = -Math.cos(face);
  const cx = f.pos.x - target.x; const cz = f.pos.z - target.z;
  const curAz = Math.atan2(backX * cz - backZ * cx, backX * cx + backZ * cz);
  const { want, look: lookWant } = clearShot(target, face, framing, f.userAz, f.userPitch, blockers, aspect, curAz, f.zoom);
  const lambda = 3.4;
  f.pos.x = damp(f.pos.x, want.x, lambda, dt);
  f.pos.y = damp(f.pos.y, want.y, lambda, dt);
  f.pos.z = damp(f.pos.z, want.z, lambda, dt);
  f.look.x = damp(f.look.x, lookWant.x, 7, dt);
  f.look.y = damp(f.look.y, lookWant.y, 7, dt);
  f.look.z = damp(f.look.z, lookWant.z, 7, dt);
  return f;
}
