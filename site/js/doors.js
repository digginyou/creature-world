// Swinging doors for every enterable building (Dec 29): hinged
// panels that swing open as Noodle or the visitor approaches, from
// either side, and ease shut behind them. Soundless, and purely
// visual — a door panel is never a collision blocker, so nobody
// can be trapped by one. Builders register their existing hinged
// door group here; main.js feeds actor positions every frame.
//
// Geometry contract per door:
//   hinge       THREE.Group at the hinge line; rotation.y = angle
//   center      [x, z] world centre of the doorway
//   normal      [x, z] unit vector pointing OUT of the building
//   outsideSign rotation sign that swings the panel INWARD when an
//               actor approaches from outside (so it opens away
//               from them); approaching from inside flips it.

export const DOOR_RADIUS = 2.7; // actor this close starts the swing
export const DOOR_FULL = 1.35; // actor this close: fully open
export const DOOR_OPEN = 1.78; // radians, just past square

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// How open a door wants to be for the nearest actor, and which way
// it swings. Pure, so tests can pin the behaviour without a scene.
export function doorWant(door, actors) {
  let best = null;
  for (const a of actors) {
    if (!a || !Number.isFinite(a.x) || !Number.isFinite(a.z)) continue;
    const dx = a.x - door.center[0];
    const dz = a.z - door.center[1];
    const dist = Math.hypot(dx, dz);
    if (dist > door.radius) continue;
    if (!best || dist < best.dist) {
      best = { dist, side: dx * door.normal[0] + dz * door.normal[1] };
    }
  }
  if (!best) return { amount: 0, sign: door.sign ?? door.outsideSign };
  const t = clamp01((door.radius - best.dist) / (door.radius - door.full));
  const amount = t * t * (3 - 2 * t); // smoothstep, no snap at the edge
  // Swing away from the approaching actor. The sign latches while
  // the door is meaningfully open, so crossing the threshold does
  // not swing the panel back through the person passing; it only
  // re-decides once the door has mostly closed again.
  const wanted = best.side >= 0 ? door.outsideSign : -door.outsideSign;
  const sign = (door.amount ?? 0) > 0.18 && door.sign ? door.sign : wanted;
  return { amount, sign };
}

// One spring step toward the wanted angle, with a little overshoot
// so it reads as a swung door settling, not a servo. Clamped so a
// panel can never swing through its own wall.
export function stepDoor(door, actors, dt) {
  const want = doorWant(door, actors);
  door.amount = want.amount;
  door.sign = want.sign;
  const target = door.closed + want.sign * door.open * want.amount;
  const step = Math.min(0.05, Math.max(0, dt));
  door.vel += ((target - door.angle) * 42 - door.vel * 9.5) * step;
  door.angle += door.vel * step;
  const limit = door.open + 0.22;
  if (door.angle > door.closed + limit) { door.angle = door.closed + limit; door.vel = Math.min(0, door.vel); }
  if (door.angle < door.closed - limit) { door.angle = door.closed - limit; door.vel = Math.max(0, door.vel); }
  if (door.hinge) door.hinge.rotation.y = door.angle;
  return door.angle;
}

export function registerSwingDoor(anim, spec) {
  const door = {
    id: spec.id,
    hinge: spec.hinge,
    center: spec.center,
    normal: spec.normal,
    outsideSign: spec.outsideSign,
    closed: spec.closed ?? 0,
    open: spec.open ?? DOOR_OPEN,
    radius: spec.radius ?? DOOR_RADIUS,
    full: spec.full ?? DOOR_FULL,
    angle: spec.closed ?? 0,
    vel: 0,
    amount: 0,
    sign: spec.outsideSign,
  };
  if (door.hinge) door.hinge.rotation.y = door.angle;
  (anim.doors ??= []).push(door);
  return door;
}

export function updateSwingDoors(doors, actors, dt) {
  for (const door of doors ?? []) stepDoor(door, actors, dt);
}
