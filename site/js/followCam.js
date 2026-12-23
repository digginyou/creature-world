// Follow Noodle: a cinematic camera locked to him (Dec 23). Framing
// depends on what he is doing — bench work is a close side angle on
// his hands, walking a trailing three-quarter, reading over his
// shoulder, sleeping a quiet wide. Dragging offsets the angle around
// him; the camera never zooms out to an overview and never leaves
// him. Pure maths, no three.js.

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
  if (pose === 'read' || group === 'library') return { dist: 2.9, height: 1.65, az: -0.65, lookH: 0.95, name: 'over-shoulder' };
  if (group === 'shops') return { dist: 3.6, height: 1.8, az: 0.85, lookH: 0.95, name: 'counter' };
  if (group === 'town') return { dist: 4.4, height: 1.85, az: 0.6, lookH: 0.95, name: 'street' };
  if (group === 'garden' || group === 'park') return { dist: 4.0, height: 1.9, az: 0.55, lookH: 0.9, name: 'garden' };
  if (group === 'home') return { dist: 3.7, height: 1.85, az: 0.6, lookH: 0.95, name: 'home' };
  return { dist: 4.0, height: 2.0, az: 0.5, lookH: 0.95, name: 'default' };
}

export function createFollow(x = 0, y = 2, z = 6) {
  return {
    pos: { x, y, z }, look: { x: 0, y: 0.95, z: 0 },
    userAz: 0, userPitch: 0, framing: 'default',
  };
}

// drag-look inside the follow: offset around him, bounded so the
// visitor can look around him but the shot stays his
export function followLook(f, dxPx, dyPx) {
  f.userAz = clamp(f.userAz - dxPx * 0.0032, -2.4, 2.4);
  f.userPitch = clamp(f.userPitch - dyPx * 0.0022, -0.55, 0.85);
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
// (expanded by margin), or null. Slab method per axis.
export function segmentBlockerT(a, b, blockers, margin = 0.28) {
  let best = null;
  for (const box of blockers) {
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

// one frame of follow: ease toward the framing (smooth transitions
// when his activity changes), pull in when a wall crosses the shot,
// and keep the look point on him.
export function stepFollow(f, { target, face, framing, dt, blockers = [] }) {
  if (framing.name !== f.framing) {
    f.framing = framing.name;
    // a new shot eases the visitor's offset back toward the
    // director's angle instead of snapping it away
    f.userAz *= 0.35;
    f.userPitch *= 0.35;
  }
  const want = desiredPos(target, face, framing, f.userAz, f.userPitch);
  const lookWant = { x: target.x, y: target.y + framing.lookH, z: target.z };
  // never let the shot pass through a wall: stop short of the first
  // blocker between him and the desired camera spot
  const t = segmentBlockerT(lookWant, want, blockers);
  if (t !== null) {
    const keep = Math.max(0.32, t * 0.88);
    want.x = lookWant.x + (want.x - lookWant.x) * keep;
    want.y = lookWant.y + (want.y - lookWant.y) * keep;
    want.z = lookWant.z + (want.z - lookWant.z) * keep;
  }
  const lambda = 3.4;
  f.pos.x = damp(f.pos.x, want.x, lambda, dt);
  f.pos.y = damp(f.pos.y, want.y, lambda, dt);
  f.pos.z = damp(f.pos.z, want.z, lambda, dt);
  f.look.x = damp(f.look.x, lookWant.x, 7, dt);
  f.look.y = damp(f.look.y, lookWant.y, 7, dt);
  f.look.z = damp(f.look.z, lookWant.z, 7, dt);
  return f;
}
