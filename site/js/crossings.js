// Where the dirt path crosses the creek, as pure data (Dec 23).
// The park path crosses the stream twice — the stream loops back
// across it — but only the first crossing had a bridge, and neither
// deck was walkable in Explore (the visitor's ground height ignored
// the planks). This module owns the path/stream geometry, finds both
// crossings the same way outdoors.js always found the first, and
// gives the deck height so feet follow the planks. No three.js, so
// the tests run the same numbers the page does.

// Dirt path from the porch, past the garden, into the park.
export const PATH = [[1.2, -2.25], [2.8, -1.2], [4.0, 1.2], [6.5, 2.9], [10, 3.0], [13.5, 2.0], [16.5, 0.2], [18.5, -2.5], [18.8, -6], [17.5, -10], [18.5, -15], [17, -22]];

// A long stream comes down out of the western woods, runs the whole
// way behind the house, and empties into the pond by his bench.
export const STREAM = [
  [-52, -19.6], [-40, -19.2], [-29, -18.9], [-19, -18.5], [-13, -17.2], [-7, -16.4], [-1, -16.8], [5, -15.6], [10, -14.2],
  [14.5, -12.4], [18.2, -10.2], [20.4, -8.4], [19.2, -6.9], [16.6, -6.1], [14.4, -5.2],
];
export const POND = [13.6, -4.6, 1.9];

// Centripetal Catmull-Rom, matching THREE.CatmullRomCurve3.getPoint
// (the curve outdoors.js builds the ribbons from) in two dimensions.
export function catmullPoint(pts, t) {
  const l = pts.length;
  const p = (l - (t === 1 ? 1 : 0)) * t;
  let intPoint = Math.floor(p);
  let weight = p - intPoint;
  if (t === 1) { intPoint = l - 2; weight = 1; }
  const p0 = pts[intPoint === 0 ? 0 : intPoint - 1];
  const p1 = pts[intPoint];
  const p2 = pts[intPoint > l - 2 ? l - 1 : intPoint + 1];
  const p3 = pts[intPoint > l - 3 ? l - 1 : intPoint + 2];
  const pow = 0.25; // centripetal
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let dt0 = Math.pow(dist(p0, p1), pow);
  let dt1 = Math.pow(dist(p1, p2), pow);
  let dt2 = Math.pow(dist(p2, p3), pow);
  if (dt1 < 1e-4) dt1 = 1.0;
  if (dt0 < 1e-4) dt0 = dt1;
  if (dt2 < 1e-4) dt2 = dt1;
  const out = [0, 0];
  for (let axis = 0; axis < 2; axis += 1) {
    let t1x = (p1[axis] - p0[axis]) / dt0 - (p2[axis] - p0[axis]) / (dt0 + dt1) + (p2[axis] - p1[axis]) / dt1;
    let t2x = (p2[axis] - p1[axis]) / dt1 - (p3[axis] - p1[axis]) / (dt1 + dt2) + (p3[axis] - p2[axis]) / dt2;
    t1x *= dt1;
    t2x *= dt1;
    const c0 = p1[axis];
    const c1 = t1x;
    const c2 = -3 * p1[axis] + 3 * p2[axis] - 2 * t1x - t2x;
    const c3 = 2 * p1[axis] - 2 * p2[axis] + t1x + t2x;
    out[axis] = c0 + c1 * weight + c2 * weight * weight + c3 * weight * weight * weight;
  }
  return out;
}

// THREE Curve.getPoints(divisions): parametric samples, endpoints in.
export const curveSamples = (pts, divisions) =>
  Array.from({ length: divisions + 1 }, (_, i) => catmullPoint(pts, i / divisions));

// The footbridges: one at each place the path meets the stream.
// Found as the two closest approaches of the sampled path to the
// sampled stream, kept apart so both crossings get their own span.
// angle is the group yaw outdoors.js builds with (atan2 of the path
// tangent); local +z runs along the path, local x across the deck.
export const BRIDGE_HALF_LEN = 1.9;
export const BRIDGE_HALF_WID = 0.75;
export const deckLift = (z) => 0.2 + 0.2 * (1 - (z / BRIDGE_HALF_LEN) ** 2);

function findBridges() {
  const path = curveSamples(PATH, 160);
  const stream = curveSamples(STREAM, 220);
  const dist = path.map(([x, z]) => Math.min(...stream.map(([sx, sz]) => Math.hypot(x - sx, z - sz))));
  const order = dist.map((d, i) => [d, i]).sort((a, b) => a[0] - b[0]);
  const picked = [];
  for (const [d, i] of order) {
    if (d > 1.2) break;
    if (picked.some((j) => Math.abs(j - i) < 12)) continue;
    picked.push(i);
    if (picked.length === 2) break;
  }
  return picked.sort((a, b) => a - b).map((i) => {
    const [x, z] = path[i];
    const [nx, nz] = path[Math.min(i + 1, path.length - 1)];
    const [px, pz] = path[Math.max(i - 1, 0)];
    return { x, z, angle: Math.atan2(nx - px, nz - pz), sample: i, streamDist: dist[i] };
  });
}
export const BRIDGES = findBridges();

// world point -> bridge-local (across, along)
function toLocal(b, x, z) {
  const dx = x - b.x;
  const dz = z - b.z;
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  // group yaw angle: local +z maps to (sin, cos), local +x to (cos, -sin)
  return [dx * cos - dz * sin, dx * sin + dz * cos];
}

// deck surface height at a world point, or null off the planks.
// The ends feather down to the bank so stepping on never pops.
export function deckHeight(x, z) {
  let best = null;
  for (const b of BRIDGES) {
    const [lx, lz] = toLocal(b, x, z);
    if (Math.abs(lx) > BRIDGE_HALF_WID || Math.abs(lz) > BRIDGE_HALF_LEN + 0.45) continue;
    const t = Math.max(0, (Math.abs(lz) - BRIDGE_HALF_LEN) / 0.45);
    const y = deckLift(Math.min(Math.abs(lz), BRIDGE_HALF_LEN)) * (1 - t * t) + 0.02 * t * t;
    if (best === null || y > best) best = y;
  }
  return best;
}

// railing boxes so the visitor crosses on the deck instead of
// stepping off the side into the creek mid-span; the ends stay open
export function bridgeBlockers() {
  const boxes = [];
  for (const b of BRIDGES) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k += 1) {
        const lz = -1.5 + k * 0.6;
        const lx = side * (BRIDGE_HALF_WID + 0.06);
        const cos = Math.cos(b.angle);
        const sin = Math.sin(b.angle);
        const wx = b.x + lx * cos + lz * sin;
        const wz = b.z - lx * sin + lz * cos;
        boxes.push({ x0: wx - 0.16, x1: wx + 0.16, y0: 0, y1: 1.1, z0: wz - 0.16, z1: wz + 0.16 });
      }
    }
  }
  return boxes;
}
