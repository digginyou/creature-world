// The buildings' solid geometry, as axis-aligned boxes: outer walls
// (with their real openings), the cottage's partitions with doorways,
// and the furniture nobody should end up inside. Pure data, no
// three.js — since Dec 23 these boxes are the visitor's collision
// world (firstPerson.js slides the walker along them) and the
// Follow camera's pull-in test (followCam.js), and the tests assert
// against the same boxes. Coordinates are read off house.js,
// grandLibraryData.js, collection.js and shopData.js; boxes are the
// real geometry. The south side of both dollhouse buildings is
// open, so no wall box closes it — a visitor can walk in that way,
// the way the old camera looked in.

import { townBlockers } from './townLayout.js?v=20270102h';
import { GRAND, grandLibraryBlockers } from './grandLibraryData.js?v=20270102h';
import { SHOPS, SHOP_IDS, SHOP_DIM, shopBlockers } from './shopData.js?v=20270102h';
import { VENUES, VENUE_IDS, venueBlockers } from './townLifeData.js?v=20270102h';

const B = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });


// Cottage furniture as a named, exported blocker set (Dec 25,
// closing the Dec 24 path-audit gap): every solid piece Noodle
// or the visitor could walk through, read off house.js /
// collection.js. The nav audit sweeps every route against these;
// the only intended intersection is the sleep climb onto the bed.
export const COTTAGE_FURNITURE_BLOCKERS = [
  // library room: bookcases, reading table, globe, ladder
  { name: 'library bookcase west', ...B(-13.9, -10.8, 0, 4.75, -7.81, -7.29) },
  { name: 'library bookcase small', ...B(-10.6, -9.3, 0, 3.35, -7.91, -7.39) },
  { name: 'library bookcase side', ...B(-13.91, -13.39, 0, 4.45, -6.7, -3.1) },
  { name: 'reading table', ...B(-12.5, -10.0, 0, 1.0, -4.88, -3.42) },
  { name: 'globe', ...B(-10.35, -9.65, 0, 1.35, -5.95, -5.25) },
  { name: 'library ladder', ...B(-13.3, -12.6, 0, 3.2, -6.9, -6.2) },
  // bedroom: bed, cabinet on the back wall, nightstand, windowsill
  { name: 'bed', ...B(-8.55, -5.25, 0, 1.9, -7.0, -5.05) },
  { name: 'collector cabinet', ...B(-8.9, -4.5, 2.25, 4.99, -7.95, -7.42) },
  { name: 'nightstand', ...B(-5.25, -4.45, 0, 1.25, -6.7, -6.0) },
  { name: 'windowsill', ...B(-7.5, -5.5, 1.5, 2.1, -7.97, -7.47) },
  // workshop: bench, pegboard, east shelves, stool, crate, lamp
  { name: 'workbench', ...B(-4.4, -0.7, 0, 1.35, -7.28, -5.82) },
  { name: 'pegboard', ...B(-4.5, -0.6, 1.4, 3.3, -7.94, -7.7) },
  { name: 'workshop shelves', ...B(-0.66, -0.08, 0, 3.3, -7.3, -5.3) },
  { name: 'workshop stool', ...B(-2.65, -1.75, 0, 0.8, -5.8, -4.9) },
  { name: 'scrap crate', ...B(-4.75, -3.95, 0, 0.6, -5.25, -4.55) },
  { name: 'workshop lamp', ...B(-3.05, -1.75, 3.15, 3.95, -6.55, -5.25) },
];
export const cottageBlockers = () => BUILDINGS.find((b) => b.id === 'cottage').blockers;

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
      ...COTTAGE_FURNITURE_BLOCKERS,
    ],
  },
  {
    // the grand library in Winterpeg (Dec 24): walls with the real
    // door gap, fireplace left, deep loft mezzanine + under-stacks,
    // grand stair balustrades — boxes from grandLibraryData, the
    // same data the builder and tests use. The east-side Christmas
    // tree's blocker joins in season via main.js.
    id: 'library',
    indoor: true,
    footprint: { minX: GRAND.x0, maxX: GRAND.x1, minZ: GRAND.z0, maxZ: GRAND.z1, topY: GRAND.ridgeH },
    blockers: grandLibraryBlockers(),
  },
  {
    // the old standalone library site: a reading garden now
    id: 'reading-garden',
    indoor: false,
    footprint: { minX: -36, maxX: -25.4, minZ: -8.1, maxZ: 0.05, topY: 1.6 },
    blockers: [
      B(-36.2, -25.2, -2, 0.18, -8.3, 0.3), // foundation slab
      B(-36.2, -32.8, 0, 0.85, -7.3, -5.7), B(-28.7, -25.3, 0, 0.85, -7.3, -5.7),
      B(-36.2, -32.8, 0, 0.85, -2.3, -0.7), B(-28.7, -25.3, 0, 0.85, -2.3, -0.7),
      B(-31.9, -29.5, 0, 1.1, -7.6, -6.8), B(-31.9, -29.5, 0, 1.1, -1.2, -0.4),
    ],
  },
  {
    // Noodle's Gift Shop (Jan 2): empty lot west of the cross street,
    // front facing east; wall boxes around the real door gap
    id: 'gift-shop',
    indoor: true,
    footprint: { minX: 5.8, maxX: 10.2, minZ: 46.4, maxZ: 51.6, topY: 5.8 },
    blockers: [
      B(5.68, 5.92, 0, 4.2, 46.4, 51.6), // back (west)
      B(5.8, 10.2, 0, 4.2, 46.28, 46.52), // north side
      B(5.8, 10.2, 0, 4.2, 51.48, 51.72), // south side
      B(10.08, 10.32, 0, 4.2, 46.4, 47.15), // front, north of door
      B(10.08, 10.32, 0, 4.2, 48.05, 51.6), // front, south of door
      B(10.08, 10.32, 1.9, 4.2, 47.15, 48.05), // door header
    ],
  },
  // Noodle's three shops on their Winterpeg lots: enterable, with
  // wall boxes around the real door gap and furniture boxes inside
  // (shopData.shopBlockers, shared with the tests)
  ...SHOP_IDS.map((id) => {
    const [cx, cz] = SHOPS[id].at;
    return {
      id: `shop-${id}`,
      indoor: true,
      footprint: {
        minX: cx - SHOP_DIM.w / 2, maxX: cx + SHOP_DIM.w / 2,
        minZ: cz - SHOP_DIM.front, maxZ: cz + SHOP_DIM.front, topY: 7.3,
      },
      blockers: shopBlockers(id),
    };
  }),
  // Mabel's Café + The Daily Crumb (Phase 1): enterable, walls
  // with the real door/window openings, counter/display/tables
  // (townLifeData.venueBlockers, shared with builder + tests)
  ...VENUE_IDS.map((id) => {
    const v = VENUES[id];
    return {
      id: `venue-${id}`,
      indoor: true,
      footprint: {
        minX: v.cx - v.w / 2, maxX: v.cx + v.w / 2,
        minZ: v.cz - v.d / 2, maxZ: v.cz + v.d / 2, topY: 7.8,
      },
      blockers: venueBlockers(id),
    };
  }),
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
