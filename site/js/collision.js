// Noodle's runtime collision (Dec 25): he used to walk the audited
// nav graph with NO collision at all, so any leg that drifted, any
// spot near furniture, and his very large head (0.52 m radius,
// centre 1.24 m above his root — far wider than his 0.31 m torso)
// clipped through objects. This is the real thing: a body capsule
// plus a head sphere, slid axis-separated against every blocker
// box, substepped so low frame rates cannot tunnel, with steering
// detours when a leg is blocked and stuck recovery that never
// teleports. Pure maths, shared by nav.js and the tests.

export const NOODLE_BODY = { radius: 0.34, y0: 0.08, y1: 1.02 }; // torso 0.31 + margin
export const NOODLE_HEAD = { radius: 0.47, centreY: 1.24, forward: 0.03 }; // skull 0.52 wide; 0.47 lets him squeeze 1.0 m doorways, ears/felt compress
// he can step onto thresholds, rugs, floor slabs and low kerbs
export const STEP_UP = 0.3;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Spatial grid over the blocker set, cached by array identity so
// the per-frame cost stays tiny even on Low (thousands of boxes).
// Shared by Noodle (below), the visitor (firstPerson.js) and the
// Follow camera (followCam.js) — audit H11: none of them may scan
// the whole blocker list per frame. Callers that change the set
// (main.js swapping seasonal props in/out) must assign a NEW array
// rather than mutating in place; a length change is also detected
// and rebuilt, but a same-length in-place edit is not.
const grids = new WeakMap();
function gridFor(blockers) {
  let g = grids.get(blockers);
  if (g && g.length === blockers.length) return g;
  const cell = 4;
  const map = new Map();
  blockers.forEach((b, i) => {
    const x0 = Math.floor(b.x0 / cell); const x1 = Math.floor(b.x1 / cell);
    const z0 = Math.floor(b.z0 / cell); const z1 = Math.floor(b.z1 / cell);
    // huge boxes (town buildings are not huge; roofs/floors can be)
    // go in every cell they cover, capped — beyond that, always-check
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 400) {
      const k = 'big';
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(i);
      return;
    }
    for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
      const k = `${x},${z}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(i);
    }
  });
  g = { cell, map, length: blockers.length };
  grids.set(blockers, g);
  return g;
}
// Every blocker whose xz rect overlaps the query rect, plus the
// always-check huge boxes — a superset of the boxes that can touch
// anything inside the rect, in original array order so sequential
// push-out settles exactly as a full scan would.
function blockersInRect(blockers, qx0, qz0, qx1, qz1) {
  const { cell, map } = gridFor(blockers);
  const seen = new Set(map.get('big') ?? []);
  const x0 = Math.floor(qx0 / cell); const x1 = Math.floor(qx1 / cell);
  const z0 = Math.floor(qz0 / cell); const z1 = Math.floor(qz1 / cell);
  for (let cx = x0; cx <= x1; cx += 1) for (let cz = z0; cz <= z1; cz += 1) {
    for (const i of map.get(`${cx},${cz}`) ?? []) seen.add(i);
  }
  return [...seen].sort((a, b) => a - b).map((i) => blockers[i]);
}
// Blockers that could touch a disc of radius r at (x, z).
export function nearBlockers(blockers, x, z, r = 1.2) {
  return blockersInRect(blockers, x - r, z - r, x + r, z + r);
}
// Blockers that could touch segment a->b ({x, y, z} points) expanded
// by margin in xz: the segment's bounding rect, grid-queried. Any
// box the expanded segment enters overlaps that rect, so the
// earliest-hit result over this subset equals the full scan's.
export function segmentBlockers(blockers, a, b, margin = 0) {
  return blockersInRect(blockers,
    Math.min(a.x, b.x) - margin, Math.min(a.z, b.z) - margin,
    Math.max(a.x, b.x) + margin, Math.max(a.z, b.z) + margin);
}

// Is this box solid for him at root height y? Floors, thresholds
// and anything he can step onto are ground, not obstacles. When
// seated/lying, his support furniture (top near his root) is not
// an obstacle either — but his HEAD must still clear everything.
function solidFor(b, y, supportY) {
  if (b.y1 <= y + STEP_UP) return false;
  if (supportY != null && b.y1 <= supportY + 0.38 && b.y0 <= supportY + 0.1) return false;
  return true;
}

// every intersection of body capsule / head sphere with blockers
// at root position (x, y, z) facing `face`. Empty = truly clear.
export function noodleIntersections(x, y, z, blockers, { face = 0, supportY = null, lying = false } = {}) {
  const hits = [];
  const hx = x + Math.sin(face) * NOODLE_HEAD.forward;
  const hz = z + Math.cos(face) * NOODLE_HEAD.forward;
  const hy = y + NOODLE_HEAD.centreY;
  for (const b of nearBlockers(blockers, x, z, 1.6)) {
    if (solidFor(b, y, supportY) && b.y1 > y + NOODLE_BODY.y0 && b.y0 < y + NOODLE_BODY.y1) {
      const cx = clamp(x, b.x0, b.x1); const cz = clamp(z, b.z0, b.z1);
      const d = Math.hypot(x - cx, z - cz);
      if (d < NOODLE_BODY.radius) hits.push({ part: 'body', depth: NOODLE_BODY.radius - d, blocker: b });
    }
    if (!lying && b.y1 > y + STEP_UP) {
      const cx = clamp(hx, b.x0, b.x1);
      const cy = clamp(hy, b.y0, b.y1);
      const cz = clamp(hz, b.z0, b.z1);
      const d = Math.hypot(hx - cx, hy - cy, hz - cz);
      // support furniture below a seated head is not a head hit
      const support = supportY != null && b.y1 <= supportY + 0.38;
      if (d < NOODLE_HEAD.radius && !support) {
        hits.push({ part: 'head', depth: NOODLE_HEAD.radius - d, blocker: b });
      }
    }
  }
  return hits;
}
export const noodleClear = (x, y, z, blockers, opts) =>
  noodleIntersections(x, y, z, blockers, opts).length === 0;

// Push him out of every box he overlaps: circle-vs-AABB for the
// body, sphere-vs-AABB (projected to xz) for the head, iterated
// so corners settle. Sliding falls out of axis-separated steps
// in stepNoodle; this resolve is the safety net each substep.
export function resolveNoodle(p, blockers, { face = 0, supportY = null } = {}) {
  for (let pass = 0; pass < 4; pass += 1) {
    const hits = noodleIntersections(p.x, p.y, p.z, blockers, { face, supportY });
    if (!hits.length) break;
    // deepest first, one push per pass keeps corners stable
    hits.sort((a, b) => b.depth - a.depth);
    const { part, blocker: b } = hits[0];
    const r = part === 'head' ? NOODLE_HEAD.radius : NOODLE_BODY.radius;
    const ox = part === 'head' ? Math.sin(face) * NOODLE_HEAD.forward : 0;
    const oz = part === 'head' ? Math.cos(face) * NOODLE_HEAD.forward : 0;
    const cx = p.x + ox; const cz = p.z + oz;
    const qx = clamp(cx, b.x0, b.x1); const qz = clamp(cz, b.z0, b.z1);
    let dx = cx - qx; let dz = cz - qz;
    const d = Math.hypot(dx, dz);
    if (d > 1e-6) {
      // head sphere: horizontal push only needs to cover the
      // horizontal share of the radius at this height
      let need = r;
      if (part === 'head') {
        const hy = p.y + NOODLE_HEAD.centreY;
        const cy = clamp(hy, b.y0, b.y1);
        const dy = Math.abs(hy - cy);
        need = Math.sqrt(Math.max(0.01, r * r - dy * dy));
      }
      p.x += (dx / d) * (need - d + 0.001);
      p.z += (dz / d) * (need - d + 0.001);
    } else {
      // centre inside the box: exit by the shallowest face
      const pushW = cx - (b.x0 - r); const pushE = (b.x1 + r) - cx;
      const pushN = cz - (b.z0 - r); const pushS = (b.z1 + r) - cz;
      const m = Math.min(pushW, pushE, pushN, pushS);
      if (m === pushW) p.x = b.x0 - r - ox;
      else if (m === pushE) p.x = b.x1 + r - ox;
      else if (m === pushN) p.z = b.z0 - r - oz;
      else p.z = b.z1 + r - oz;
    }
  }
  return p;
}

// Move by (dx, dz) with collision: substeps of at most 4 cm so a
// 0.25 s frame at walking speed cannot tunnel a thin rail, each
// axis resolved separately so he slides along walls and furniture
// instead of sticking or being ejected out the far side.
// Returns the distance actually moved (for stuck detection).
export function stepNoodle(p, dx, dz, blockers, opts = {}) {
  const dist = Math.hypot(dx, dz);
  if (!dist) { resolveNoodle(p, blockers, opts); return 0; }
  const steps = Math.max(1, Math.ceil(dist / 0.04));
  const sx = dx / steps; const sz = dz / steps;
  const x0 = p.x; const z0 = p.z;
  for (let i = 0; i < steps; i += 1) {
    p.x += sx;
    resolveNoodle(p, blockers, opts);
    p.z += sz;
    resolveNoodle(p, blockers, opts);
  }
  return Math.hypot(p.x - x0, p.z - z0);
}

// Is the straight leg a->b clear for body+head the whole way?
// Sampled every 8 cm at the higher of the two root heights'
// interpolation (stairs rise gradually).
export function legClear(a, b, blockers, opts = {}) {
  const dist = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(1, Math.ceil(dist / 0.08));
  const face = Math.atan2(b[0] - a[0], b[2] - a[2]);
  for (let i = 0; i <= n; i += 1) {
    const f = i / n;
    const x = a[0] + (b[0] - a[0]) * f;
    const y = a[1] + (b[1] - a[1]) * f;
    const z = a[2] + (b[2] - a[2]) * f;
    if (!noodleClear(x, y, z, blockers, { ...opts, face })) return false;
  }
  return true;
}

// Steering: when the direct leg is blocked, find a detour point
// around the offending box(es) — expanded corners and edge
// midpoints, shortest clear two-leg path wins. Null when the
// direct leg is already clear or no single detour works (the
// walker then re-routes via nav nodes / sidesteps).
export function steerWaypoint(a, b, blockers, opts = {}, depth = 0) {
  if (legClear(a, b, blockers, opts)) return null;
  const midX = (a[0] + b[0]) / 2; const midZ = (a[2] + b[2]) / 2;
  const candidates = [];
  const seen = new Set();
  for (const box of nearBlockers(blockers, midX, midZ, Math.hypot(b[0] - a[0], b[2] - a[2]) / 2 + 1.5)) {
    if (!solidFor(box, Math.min(a[1], b[1]), opts.supportY ?? null)) continue;
    const m = NOODLE_HEAD.radius + 0.3; // corner clearance for the head sphere on diagonal legs
    const pts = [
      [box.x0 - m, box.z0 - m], [box.x1 + m, box.z0 - m],
      [box.x0 - m, box.z1 + m], [box.x1 + m, box.z1 + m],
      [(box.x0 + box.x1) / 2, box.z0 - m], [(box.x0 + box.x1) / 2, box.z1 + m],
      [box.x0 - m, (box.z0 + box.z1) / 2], [box.x1 + m, (box.z0 + box.z1) / 2],
    ];
    for (const [x, z] of pts) {
      const k = `${x.toFixed(2)},${z.toFixed(2)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      candidates.push([x, (a[1] + b[1]) / 2, z]);
    }
  }
  // a detour must stand on something: never steer him off the
  // loft edge or a deck into air just because air is "clear"
  const hasSupport = (c) => c[1] <= 0.35 || nearBlockers(blockers, c[0], c[2], 0.01).some((b) =>
    c[0] >= b.x0 && c[0] <= b.x1 && c[2] >= b.z0 && c[2] <= b.z1
    && b.y1 <= c[1] + 0.35 && b.y1 >= c[1] - 1.2);
  let best = null;
  for (const c of candidates) {
    if (!hasSupport(c)) continue;
    if (!noodleClear(c[0], c[1], c[2], blockers, opts)) continue;
    if (!legClear(a, c, blockers, opts) || !legClear(c, b, blockers, opts)) continue;
    const cost = Math.hypot(c[0] - a[0], c[2] - a[2]) + Math.hypot(b[0] - c[0], b[2] - c[2]);
    if (!best || cost < best.cost) best = { point: c, cost };
  }
  if (best) return best.point;
  // two-point detour: around a parked car on a cross street, one
  // corner is rarely enough — go to a clear corner, then steer again
  if (depth < 1) {
    const sorted = candidates
      .filter((c) => hasSupport(c) && noodleClear(c[0], c[1], c[2], blockers, opts)
        && legClear(a, c, blockers, opts))
      .sort((p, q) => (Math.hypot(p[0] - a[0], p[2] - a[2]) + Math.hypot(b[0] - p[0], b[2] - p[2]))
        - (Math.hypot(q[0] - a[0], q[2] - a[2]) + Math.hypot(b[0] - q[0], b[2] - q[2])));
    for (const c of sorted.slice(0, 6)) {
      if (steerWaypoint(c, b, blockers, opts, depth + 1)) return c;
    }
  }
  return null;
}

// nearest clear standing point to (x, y, z) within maxR — used to
// settle spots/teleports and hop-downs without ever placing him
// inside furniture. Spiral of candidate rings, closest first.
export function nearestClear(x, y, z, blockers, { maxR = 1.2, ...opts } = {}) {
  if (noodleClear(x, y, z, blockers, opts)) return [x, y, z];
  for (let r = 0.1; r <= maxR; r += 0.1) {
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const nx = x + Math.sin(a) * r; const nz = z + Math.cos(a) * r;
      if (noodleClear(nx, y, nz, blockers, opts)) return [nx, y, nz];
    }
  }
  return null;
}
