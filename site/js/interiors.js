// The buildings' solid geometry, as axis-aligned boxes: outer walls
// (with their real openings), the cottage's partitions with doorways,
// and the furniture nobody should end up inside. Pure data, no
// three.js — since Dec 23 these boxes are the visitor's collision
// world (firstPerson.js slides the walker along them) and the
// Follow camera's pull-in test (followCam.js), and the tests assert
// against the same boxes. Coordinates are read off house.js,
// publicLibrary.js, collection.js and shopData.js; boxes are the
// real geometry. The south side of both dollhouse buildings is
// open, so no wall box closes it — a visitor can walk in that way,
// the way the old camera looked in.

import { townBlockers } from './townLayout.js?v=20261223i';

const B = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });

export const BUILDINGS = [
  {
    id: 'cottage',
    indoor: true,
    footprint: { minX: -14.1, maxX: 0.1, minZ: -8.1, maxZ: 0.1, topY: 5.2 },
    blockers: [
      // outer walls: back, west (the boarded doorway counts as solid),
      // east in pieces around the real doorway he walks through
      B(-14.3, 0.3, 0, 5.2, -8.22, -7.98),
      B(-14.22, -13.98, 0, 5.2, -8.1, 0.1),
      B(-0.1, 0.2, 0, 5.2, -8.2, -3.1),
      B(-0.1, 0.2, 0, 5.2, -1.4, -0.9),
      B(-0.1, 0.2, 2.45, 5.2, -3.1, -1.4),
      // floor, and the roof over the back half (the front is open:
      // only three rafters cross it, so the boxes follow the slope).
      // No ceiling plane (round 5): orbiting over the roofline is a
      // normal dollhouse view; only the real roof geometry is solid.
      B(-14.3, 0.3, -2, 0.02, -8.3, 0.3),
      B(-14.7, 0.7, 5.15, 9, -8.9, -6.5),
      B(-14.7, 0.7, 6.3, 9, -6.5, -4.4),
      B(-14.12, -13.88, 6.35, 7.6, -5.0, -2.75),
      B(-14.12, -13.88, 5.2, 6.45, -2.75, -0.5),
      B(-7.12, -6.88, 6.35, 7.6, -5.0, -2.75),
      B(-7.12, -6.88, 5.2, 6.45, -2.75, -0.5),
      B(-0.12, 0.12, 6.35, 7.6, -5.0, -2.75),
      B(-0.12, 0.12, 5.2, 6.45, -2.75, -0.5),
      // partitions, with their doorway gaps (headers above the doors)
      B(-9.42, -9.28, 0, 3.2, -7.2, -2.4),
      B(-9.42, -9.28, 0, 3.2, -1.4, -0.9),
      B(-9.42, -9.28, 2.3, 3.2, -2.4, -1.4),
      B(-4.72, -4.58, 0, 3.2, -8.1, -6.75),
      B(-4.72, -4.58, 0, 3.2, -5.95, -2.9),
      B(-4.72, -4.58, 0, 3.2, -1.5, -0.9),
      B(-4.72, -4.58, 1.35, 3.2, -6.75, -5.95),
      B(-4.72, -4.58, 2.3, 3.2, -2.9, -1.5),
      // library room: bookcases, reading table, globe, ladder
      B(-13.9, -10.8, 0, 4.75, -7.81, -7.29),
      B(-10.6, -9.3, 0, 3.35, -7.91, -7.39),
      B(-13.91, -13.39, 0, 4.45, -6.7, -3.1),
      B(-12.5, -10.0, 0, 1.0, -4.88, -3.42),
      B(-10.35, -9.65, 0, 1.35, -5.95, -5.25),
      B(-13.3, -12.6, 0, 3.2, -6.9, -6.2),
      // bedroom: bed, cabinet on the back wall, nightstand, windowsill
      B(-8.55, -5.25, 0, 1.9, -7.0, -5.05),
      B(-8.9, -4.5, 2.25, 4.99, -7.95, -7.42),
      B(-5.25, -4.45, 0, 1.25, -6.7, -6.0),
      B(-7.5, -5.5, 1.5, 2.1, -7.97, -7.47),
      // workshop: bench, pegboard, east shelves, stool, crate, lamp
      B(-4.4, -0.7, 0, 1.35, -7.28, -5.82),
      B(-4.5, -0.6, 1.4, 3.3, -7.94, -7.7),
      B(-0.66, -0.08, 0, 3.3, -7.3, -5.3),
      B(-2.65, -1.75, 0, 0.8, -5.8, -4.9),
      B(-4.75, -3.95, 0, 0.6, -5.25, -4.55),
      B(-3.05, -1.75, 3.15, 3.95, -6.55, -5.25),
    ],
  },
  {
    id: 'library',
    indoor: true,
    footprint: { minX: -36, maxX: -25.4, minZ: -8.1, maxZ: 0.05, topY: 4.6 },
    blockers: [
      // walls (windows count as solid: the camera stays in the room),
      // the open front's posts and header beam, floor and beams
      B(-36.2, -25.2, 0, 4.6, -8.28, -7.92),
      B(-36.18, -35.82, 0, 4.6, -8.28, 0.2),
      B(-25.58, -25.22, 0, 4.6, -8.28, 0.2),
      B(-36.2, -25.2, 4.42, 4.85, -0.28, 0.12),
      B(-36.1, -35.7, 0, 4.9, -0.28, 0.12),
      B(-25.7, -25.3, 0, 4.9, -0.28, 0.12),
      B(-36.3, -25.1, -2, 0.02, -8.3, 0.3),
      // the back roof slope and the ceiling beams under it
      B(-36.3, -25.1, 4.55, 9, -8.3, -6.1),
      B(-36.3, -25.1, 5.65, 9, -6.1, -4.0),
      B(-34.74, -34.46, 4.33, 4.67, -8.3, 0.3),
      B(-32.34, -32.06, 4.33, 4.67, -8.3, 0.3),
      B(-29.94, -29.66, 4.33, 4.67, -8.3, 0.3),
      B(-27.54, -27.26, 4.33, 4.67, -8.3, 0.3),
      B(-26.14, -25.86, 4.33, 4.67, -8.3, 0.3),
      // bookcases along the walls
      B(-31.8, -29.6, 0, 3.8, -7.9, -7.3),
      B(-35.85, -35.15, 0, 3.7, -2.6, -0.2),
      B(-35.85, -35.15, 0, 3.7, -7.85, -6.45),
      B(-26.25, -25.55, 0, 3.7, -2.3, -0.3),
      B(-26.25, -25.55, 0, 3.7, -7.85, -6.35),
      // hearth, window seats, armchairs, tables, desk, chandelier, ladder
      B(-26.35, -25.5, 0, 3.35, -5.9, -2.5),
      B(-35.9, -35.1, 0, 0.65, -6.8, -2.4),
      B(-35.05, -31.75, 0, 0.65, -7.95, -7.25),
      B(-28.6, -27.4, 0, 1.3, -6.1, -4.8),
      B(-28.6, -27.4, 0, 1.3, -3.6, -2.3),
      B(-28.5, -27.5, 0, 0.6, -4.7, -3.7),
      B(-32.95, -29.05, 0, 0.95, -4.1, -2.7),
      B(-32.4, -29.6, 0, 1.15, -4.65, -2.15),
      B(-35.2, -32.8, 0, 1.1, -1.45, -0.5),
      B(-31.65, -30.35, 3.4, 3.9, -4.05, -2.75),
      B(-30.3, -29.7, 0, 3.6, -7.2, -6.7),
    ],
  },
  {
    id: 'shops',
    indoor: false,
    // the three shops at town scale (Dec 23): he and the visitor
    // stand on the plaza in front of them; the boxes are the real
    // buildings (6.6 wide, ridge 7.3) plus Timber's porch and
    // Ink's bay, so nobody walks through a shopfront
    footprint: { minX: -19.5, maxX: 12, minZ: 20, maxZ: 35, topY: 9 },
    blockers: [
      B(-17.1, -10.5, 0, 7.3, 26.8, 32.4), // Timber & Tack
      B(-16.9, -16.7, 0, 3.0, 25.35, 25.55), // porch posts
      B(-10.9, -10.7, 0, 3.0, 25.35, 25.55),
      B(-17.15, -10.45, 2.85, 3.35, 25.25, 26.9), // lean-to porch roof
      B(-7.3, -0.7, 0, 6.9, 27.4, 33.0), // Seed & Soil glasshouse
      B(2.5, 9.1, 0, 7.3, 26.8, 32.4), // Ink & Paper
      B(5.6, 9.0, 0, 2.9, 25.95, 26.85), // its bay window
    ],
  },
  {
    id: 'town',
    indoor: false,
    // Winterpeg: he and the visitor stand on streets and the plaza,
    // and nobody walks through a building's face.
    // The boxes come from the same layout town.js builds from.
    footprint: { minX: 8, maxX: 264, minZ: 8, maxZ: 122, topY: 18 }, // the quadrupled town
    blockers: townBlockers(),
  },
];

// how deep inside a building's footprint a point stands (negative
// outside), and which building that is
export function buildingAt(p) {
  let best = null;
  for (const b of BUILDINGS) {
    const f = b.footprint;
    if (p.y > f.topY) continue;
    const depth = Math.min(p.x - f.minX, f.maxX - p.x, p.z - f.minZ, f.maxZ - p.z);
    if (depth > 0 && (!best || depth > best.depth)) best = { building: b, depth };
  }
  return best;
}
