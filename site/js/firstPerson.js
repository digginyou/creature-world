// The visitor on foot: first-person eye-level exploring (Dec 23, at the
// user's direction — no zooming out, no overview). Pure maths, no
// three.js, shared by the page and the tests like terrain.js.
//
// Conventions: yaw 0 faces north (-z), matching a THREE camera with
// rotation order 'YXZ' and rotation.y = yaw. Forward is
// (-sin yaw, -cos yaw) in xz. Pitch positive looks up.

import { SHOP_IDS, inShopInterior } from './shopData.js?v=20270102h';
import { nearBlockers } from './collision.js?v=20270102h';

export const EYE = 1.7;
export const CAMERA_FOV = 62; // exact pre-controls FOV restored Dec 24
export const BODY_R = 0.35;
export const WALK_SPEED = 3.4;
export const FAST_SPEED = 6.8;
// the explorable world: cottage, library, park, shops and Winterpeg,
// with meadow and treeline margin — not off into the hills
export const BOUNDS = { x0: -48, x1: 268, z0: -34, z1: 126 }; // east/south edges follow the quadrupled town

export function createVisitor(x = -4, z = 21.8, yaw = Math.PI, pitch = 0) {
  return { x, z, yaw, pitch, vx: 0, vz: 0, bob: 0, speed: 0 };
}

export const forwardOf = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];
export const rightOf = (yaw) => [Math.cos(yaw), -Math.sin(yaw)];

// yaw that faces from one xz point toward another
export const yawToward = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// drag-look: pixels to radians, same gain mouse and touch so the
// world turns the same way on web and phone
export const LOOK_GAIN = 0.0026;
export function look(v, dxPx, dyPx) {
  v.yaw -= dxPx * LOOK_GAIN;
  v.pitch = clamp(v.pitch - dyPx * LOOK_GAIN, -1.35, 1.35);
  return v;
}

// circle-vs-AABB push-out, iterated so corners settle; the push is
// along the shallowest axis, which is what makes walls slide instead
// of stick. Only boxes crossing body height count: headers, roofs
// and floors never block a walker. Candidates come from collision.js's
// spatial grid (audit H11), re-queried each pass around the walker's
// current position — never a scan of the whole blocker list. The
// query radius covers any box whose BODY_R-expanded rect can contain
// the walker, plus room for a push to land beside a neighbour box;
// a deeper push (teleport into a building) is caught by the next
// pass's fresh query, so the pass cap is generous and only reached
// while still moving.
export function resolveCollisions(v, blockers, groundY = 0) {
  const lo = groundY + 0.25;
  const hi = groundY + EYE + 0.05;
  for (let pass = 0; pass < 8; pass += 1) {
    let moved = false;
    for (const b of nearBlockers(blockers, v.x, v.z, BODY_R + 0.85)) {
      if (b.y1 <= lo || b.y0 >= hi) continue;
      const x0 = b.x0 - BODY_R; const x1 = b.x1 + BODY_R;
      const z0 = b.z0 - BODY_R; const z1 = b.z1 + BODY_R;
      if (v.x <= x0 || v.x >= x1 || v.z <= z0 || v.z >= z1) continue;
      const pushW = v.x - x0; const pushE = x1 - v.x;
      const pushN = v.z - z0; const pushS = z1 - v.z;
      const m = Math.min(pushW, pushE, pushN, pushS);
      if (m === pushW) v.x = x0;
      else if (m === pushE) v.x = x1;
      else if (m === pushN) v.z = z0;
      else v.z = z1;
      moved = true;
    }
    if (!moved) break;
  }
  v.x = clamp(v.x, BOUNDS.x0, BOUNDS.x1);
  v.z = clamp(v.z, BOUNDS.z0, BOUNDS.z1);
  return v;
}

// one step of walking. input: { forward, strafe, fast } with
// forward/strafe in -1..1 relative to facing. Acceleration is damped
// (frame-rate independent) so starts and stops feel like feet, not
// a teleporting camera; substeps keep fast walking from tunnelling
// through thin walls on slow frames.
export function stepVisitor(v, input, dt, blockers, groundY = 0) {
  if (!(dt > 0)) return v;
  const [fx, fz] = forwardOf(v.yaw);
  const [rx, rz] = rightOf(v.yaw);
  let ix = fx * (input.forward ?? 0) + rx * (input.strafe ?? 0);
  let iz = fz * (input.forward ?? 0) + rz * (input.strafe ?? 0);
  const mag = Math.hypot(ix, iz);
  if (mag > 1) { ix /= mag; iz /= mag; }
  const top = input.fast ? FAST_SPEED : WALK_SPEED;
  const k = 1 - Math.exp(-9 * dt);
  v.vx += (ix * top - v.vx) * k;
  v.vz += (iz * top - v.vz) * k;
  const steps = Math.max(1, Math.ceil(dt / 0.04));
  const h = dt / steps;
  for (let i = 0; i < steps; i += 1) {
    // axis-separated: resolving x and z independently means a walker
    // pressing into a thin rail can never be ejected out the far side
    // by the shallowest-axis push (the Dec 24 loft-rail clip)
    v.x += v.vx * h;
    resolveCollisions(v, blockers, groundY);
    v.z += v.vz * h;
    resolveCollisions(v, blockers, groundY);
  }
  v.speed = Math.hypot(v.vx, v.vz);
  v.bob += v.speed * dt * 1.9;
  return v;
}

// subtle head-bob, scaled by speed so standing still is still
export const bobOffset = (v) => Math.sin(v.bob * 2) * 0.028 * Math.min(1, v.speed / WALK_SPEED);

// where Explore teleports arrive, on foot and facing the place.
// (No location buttons in the UI any more — these serve ?view=
// links and tests; Follow/Explore are the only two buttons.)
export const TELEPORTS = {
  home: { x: 2.7, z: -2.2, face: [-2, -3.5] }, // the porch, facing the cottage door
  workbench: { x: -1.15, z: -2.7, face: [-2.55, -6.0] },
  shelves: { x: -6.7, z: -2.6, face: [-6.7, -7.5] },
  library: { x: 134, z: 63.6, face: [134, 53] }, // courtyard walkway, facing the grand doors
  libraryInside: { x: 134, z: 51.1, face: [134, 45], y: 0.22 }, // just inside the doors: stair ahead, tree east (right), fireplace left
  libraryTree: { x: 136.5, z: 51.5, face: [145.6, 47.5], y: 0.22, pitch: 0.18 }, // facing the east-hall Christmas tree (145.6,47.5), ~10m
  townWide: { x: 205, z: 124, face: [110, 58], y: 34, pitch: -0.28 },
  homeParkWide: { x: -44, z: -30, face: [42, 44], y: 26, pitch: -0.24 }, // NW elevated: cottage+park foreground, town SE background (photo; y pinned)
  libraryLoft: { x: 121.0, z: 41.5, face: [134, 48], y: 3.82 }, // deep full-width loft, over the stacks, facing the hall
  garden: { x: 2.9, z: 0.4, face: [6.5, -3.5] },
  park: { x: 14.4, z: 1.8, face: [16.6, -2.2] },
  shops: { x: 194, z: 25.6, face: [194, 19.6] }, // Timber & Tack front, east Main Street
  timber: { x: 194, z: 25.6, face: [194, 19.6] },
  seed: { x: 96, z: 91.6, face: [96, 86] }, // Seed & Soil front, Market Street
  ink: { x: 150, z: 72.0, face: [150, 77.4] }, // Ink & Paper front, Elm Avenue
  town: { x: 12, z: 30, face: [40, 30] },
  cafe: { x: 42.1, z: 24.6, face: [44, 19] }, // Mabel's Café door, Main Street
  cafeInside: { x: 43.4, z: 20.4, face: [46, 16.5], y: 0.12 }, // inside: counter + display case ahead
  bakery: { x: 54.2, z: 24.3, face: [56, 19] }, // The Daily Crumb door
  bakeryInside: { x: 55.4, z: 20.2, face: [57.8, 16.7], y: 0.12 },
  plaza: { x: 68, z: 42, face: [74, 44] },
  christmas: { x: 74, z: 38.6, face: [68.5, 50.5] }, // across the plaza to the Christmas tree
  eastTown: { x: 190, z: 73.2, face: [225, 53] }, // Elm Ave south sidewalk, NE across the street to the yard houses
  market: { x: 96, z: 96, face: [121, 103] },
  parkSquare: { x: 212.5, z: 81, face: [223, 81] },
  lookout: { x: 249.5, z: 108, face: [190, 72] }, // on the deck, back over town
  woods: { x: -20, z: 8, face: [-34, -4] },
  grove: { x: 8, z: -10, face: [-3, -14] },
  build: { x: -16.5, z: 4, face: [-17, -4] },
  world: { x: 12, z: 30, face: [40, 30] },
  overview: { x: 12, z: 30, face: [40, 30] },
  examine: { x: -6.7, z: -2.6, face: [-6.7, -7.5] },
  examineLow: { x: -6.7, z: -2.6, face: [-6.7, -7.5] },
};

export function teleport(v, name, blockers = [], groundY = 0) {
  const t = TELEPORTS[name];
  if (!t) return false;
  v.x = t.x; v.z = t.z;
  v.yaw = yawToward(t.x, t.z, t.face[0], t.face[1]);
  v.pitch = t.pitch ?? 0; v.vx = 0; v.vz = 0;
  // ground-aware: the lookout spawn stands on its deck, and the
  // platform box below must not eject it
  resolveCollisions(v, blockers, groundY);
  return true;
}

// which mood/lighting zone the visitor stands in
export function zoneAt(x, z) {
  if (x > -14.4 && x < 0.4 && z > -8.4 && z < 0.4) return 'home';
  if (x > 119.5 && x < 148.5 && z > 36 && z < 53) return 'library';
  if (SHOP_IDS.some((id) => inShopInterior(id, x, z))) return 'shops';
  if ((x > 40.2 && x < 47.8 && z > 15.2 && z < 22.8) || (x > 52.4 && x < 59.6 && z > 15.5 && z < 22.6)) return 'town'; // café/bakery interiors
  if (x > 6 && x < 268 && z > 8 && z < 126) return 'town';
  if (x > 8.5 && z > -16 && z < 9) return 'park';
  if (x > -14 && x < 8 && z > 19.5 && z < 31) return 'park'; // the old clearing, a meadow garden
  if (x > 0.4 && x < 10 && z > -8 && z < 4) return 'garden';
  return 'world';
}
