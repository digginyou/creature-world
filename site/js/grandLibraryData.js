// The grand library in Winterpeg (Dec 24): pure layout data shared by
// the builder, nav, collision, ground heights and tests. It stands on
// the old Winterpeg Books lot, widened across the north side of Main
// Street's west block. The little library inside Noodle's cottage is
// his personal one and is untouched; this is the town's big library.
//
// Size, honestly: the old standalone library was 10.6 x 8.15 m
// (86 m2, walls 4.6 m, ~397 m3). This hall is 29 x 17 m (493 m2,
// 5.7x the footprint — a full 10x footprint would not fit any town
// block without eating a street) with 8.6 m walls and two storeys
// plus loft galleries: ~4,240 m3, 10.7x the old volume.

export const GRAND = {
  x0: 7.5, x1: 36.5, z0: 5.5, z1: 22.5, // walls; front (south) faces Main Street
  cx: 22, cz: 14, wallH: 8.6, ridgeH: 11.0,
  floorY: 0.22, loftY: 3.82,
  door: { x0: 20.7, x1: 23.3, z: 22.5 },
  tree: { x: 22, z: 14.5, height: 6.4, trunkR: 0.34 }, // centre of the hall
  fireplace: { x: 8.3, z: 14.5 }, // west wall: left as you enter
  stair: { x0: 19, x1: 25, zTop: 7.0, zBottom: 11.5 }, // grand stair, rising north
};
export const OLD_LIBRARY = { w: 10.6, d: 8.15, wallH: 4.6 };
export const grandFootprint = (GRAND.x1 - GRAND.x0) * (GRAND.z1 - GRAND.z0);
export const grandVolume = grandFootprint * GRAND.wallH;
export const oldVolume = OLD_LIBRARY.w * OLD_LIBRARY.d * OLD_LIBRARY.wallH;

// the reserved town lot (building + portico + breathing room): the
// generic town rows and street trees keep off it
export const LIBRARY_LOT = { x0: 6.4, x1: 37.6, z0: 4.4, z1: 24.2 };
export const onLibraryLot = (cx, cz, w, d) =>
  Math.abs(cx - (LIBRARY_LOT.x0 + LIBRARY_LOT.x1) / 2) < (w + (LIBRARY_LOT.x1 - LIBRARY_LOT.x0)) / 2
  && Math.abs(cz - (LIBRARY_LOT.z0 + LIBRARY_LOT.z1) / 2) < (d + (LIBRARY_LOT.z1 - LIBRARY_LOT.z0)) / 2;

export const inGrandLibrary = (x, z) => x > GRAND.x0 && x < GRAND.x1 && z > GRAND.z0 && z < GRAND.z1;

// loft galleries: a north gallery across the back (the stair lands
// in its middle) and side galleries east and west, lined with
// reading nooks. The middle of the hall stays open to the roof so
// the centre tree and the grand stair read from the door.
export const LOFT_RECTS = [
  { x0: GRAND.x0, x1: GRAND.x1, z0: GRAND.z0, z1: 8.2 }, // north gallery
  { x0: GRAND.x0, x1: 10.7, z0: 8.2, z1: 20.2 }, // west gallery
  { x0: 33.3, x1: GRAND.x1, z0: 8.2, z1: 20.2 }, // east gallery
];
export const inLoft = (x, z) => LOFT_RECTS.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
export const inStair = (x, z) => x >= GRAND.stair.x0 && x <= GRAND.stair.x1
  && z >= GRAND.stair.zTop && z <= GRAND.stair.zBottom;
export const stairY = (z) => GRAND.floorY
  + ((GRAND.stair.zBottom - z) / (GRAND.stair.zBottom - GRAND.stair.zTop)) * (GRAND.loftY - GRAND.floorY);

// ground height inside the hall. The same xz can be ground floor
// (under a gallery) or loft (on it), so the caller passes the
// height the walker is already near and the nearest surface wins —
// climbing the stair carries you up, walking under a gallery
// doesn't teleport you onto it.
export function libraryGround(x, z, nearY = GRAND.floorY) {
  if (!inGrandLibrary(x, z)) return null;
  if (inStair(x, z)) return stairY(z); // the ramp is solid; no under-stair passage
  if (inLoft(x, z) && nearY > (GRAND.floorY + GRAND.loftY) / 2) return GRAND.loftY;
  return GRAND.floorY;
}

// reading nooks upstairs: cozy tucked-in alcoves between shelves —
// window seat or armchair, lamp, side table — never open rows.
// face is the creature facing convention (0 = south, toward viewer).
export const READING_NOOKS = [
  { id: 'nookNW', x: 10.6, z: 6.9, face: 0.5, kind: 'window' },
  { id: 'nookN1', x: 15.2, z: 6.9, face: 0.25, kind: 'alcove' },
  { id: 'nookN2', x: 28.8, z: 6.9, face: -0.25, kind: 'alcove' },
  { id: 'nookNE', x: 33.4, z: 6.9, face: -0.5, kind: 'window' },
  { id: 'nookW1', x: 9.1, z: 11.0, face: Math.PI / 2, kind: 'alcove' },
  { id: 'nookW2', x: 9.1, z: 15.2, face: Math.PI / 2, kind: 'window' },
  { id: 'nookW3', x: 9.1, z: 19.0, face: Math.PI / 2, kind: 'alcove' },
  { id: 'nookE1', x: 34.9, z: 11.0, face: -Math.PI / 2, kind: 'alcove' },
  { id: 'nookE2', x: 34.9, z: 15.2, face: -Math.PI / 2, kind: 'window' },
  { id: 'nookE3', x: 34.9, z: 19.0, face: -Math.PI / 2, kind: 'alcove' },
];

// shelf runs as data so the book count is testable: length (m),
// shelf levels, and where the run stands. The builder fills each
// run with instanced spines at ~4.5 cm a book.
export const BOOK_RUNS = [
  { id: 'north-ground-west', len: 10.5, levels: 5 },
  { id: 'north-ground-east', len: 10.5, levels: 5 },
  { id: 'west-ground', len: 11, levels: 5 },
  { id: 'east-ground', len: 11, levels: 5 },
  { id: 'front-west', len: 9, levels: 4 },
  { id: 'front-east', len: 9, levels: 4 },
  { id: 'stacks-a', len: 8, levels: 4 },
  { id: 'stacks-b', len: 8, levels: 4 },
  { id: 'north-loft-west', len: 9.5, levels: 4 },
  { id: 'north-loft-east', len: 9.5, levels: 4 },
  { id: 'west-loft', len: 10, levels: 4 },
  { id: 'east-loft', len: 10, levels: 4 },
];
export const booksInRun = (run) => Math.floor(run.len / 0.045) * run.levels;
export const totalBooks = () => BOOK_RUNS.reduce((s, r) => s + booksInRun(r), 0);

const B = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });

// collision: walls with the real grand-door gap (windows solid),
// fireplace, tree trunk (seasonal — added by main in season),
// reading tables, librarian desk, card catalogue, shelf runs,
// stair balustrades, loft slabs and gallery railings with the
// stair opening left walkable.
export function grandLibraryBlockers({ christmas = false } = {}) {
  const { x0, x1, z0, z1, wallH: H, floorY: F, loftY: L } = GRAND;
  const boxes = [
    B(x0 - 0.2, x1 + 0.2, 0, H, z0 - 0.2, z0 + 0.2), // north wall
    B(x0 - 0.2, x0 + 0.2, 0, H, z0, z1), // west wall
    B(x1 - 0.2, x1 + 0.2, 0, H, z0, z1), // east wall
    B(x0 - 0.2, GRAND.door.x0, 0, H, z1 - 0.2, z1 + 0.2), // front, west of doors
    B(GRAND.door.x1, x1 + 0.2, 0, H, z1 - 0.2, z1 + 0.2), // front, east of doors
    B(GRAND.door.x0, GRAND.door.x1, 3.4, H, z1 - 0.2, z1 + 0.2), // door header
    B(x0, x1, -2, F, z0, z1), // floor slab
    // fireplace, left (west) as you enter: stone breast + hearth
    B(x0, 9.1, 0, 4.6, 11.9, 17.1),
    B(x0, 9.7, 0, 0.35, 12.4, 16.6),
    // librarian desk + card catalogue near the doors
    B(25.6, 29.4, 0, 1.15, 19.6, 20.8),
    B(14.2, 17.4, 0, 1.5, 20.6, 21.4),
    // long reading tables either side of the tree
    B(13.2, 17.8, 0, 0.95, 12.9, 14.3),
    B(26.2, 30.8, 0, 0.95, 12.9, 14.3),
    B(13.2, 17.8, 0, 0.95, 16.4, 17.8),
    B(26.2, 30.8, 0, 0.95, 16.4, 17.8),
    // ground shelf runs against the walls + two stack rows
    B(8.4, 18.9, 0, 3.4, 5.7, 6.3), B(25.1, 35.6, 0, 3.4, 5.7, 6.3),
    B(7.7, 8.3, 0, 3.4, 8.6, 19.6), B(35.7, 36.3, 0, 3.4, 8.6, 19.6),
    B(8.6, 17.6, 0, 3.0, 21.7, 22.3), B(26.4, 35.4, 0, 3.0, 21.7, 22.3),
    B(11.2, 11.8, 0, 2.6, 9.6, 17.6), B(32.2, 32.8, 0, 2.6, 9.6, 17.6),
    // loft slabs (solid from above; heads below pass under), the
    // north slab split around the stair mouth so climbers pass
    B(x0, 19, L - 0.3, L - 0.05, z0, 8.2), B(25, x1, L - 0.3, L - 0.05, z0, 8.2),
    B(19, 25, L - 0.3, L - 0.05, z0, GRAND.stair.zTop),
    B(x0, 10.7, L - 0.3, L - 0.05, 8.2, 20.2), B(33.3, x1, L - 0.3, L - 0.05, 8.2, 20.2),
    // gallery railings along the open edges, stair mouth left open
    B(10.7, 19.0, L, L + 1.05, 8.05, 8.35), B(25.0, 33.3, L, L + 1.05, 8.05, 8.35),
    B(10.55, 10.85, L, L + 1.05, 8.2, 20.2), B(33.15, 33.45, L, L + 1.05, 8.2, 20.2),
    B(x0, 10.7, L, L + 1.05, 20.05, 20.35), B(33.3, x1, L, L + 1.05, 20.05, 20.35),
    // loft shelf runs behind the nooks
    B(8.4, 17.9, L, L + 2.9, 5.7, 6.3), B(26.1, 35.6, L, L + 2.9, 5.7, 6.3),
    B(7.7, 8.3, L, L + 2.9, 9.4, 19.4), B(35.7, 36.3, L, L + 2.9, 9.4, 19.4),
  ];
  // stair balustrades: stepped boxes following the ramp on both
  // sides, so a climber can't fall off the grand stair sideways
  for (let i = 0; i < 6; i += 1) {
    const za = GRAND.stair.zTop + (i * (GRAND.stair.zBottom - GRAND.stair.zTop)) / 6;
    const zb = GRAND.stair.zTop + ((i + 1) * (GRAND.stair.zBottom - GRAND.stair.zTop)) / 6;
    const y = stairY((za + zb) / 2);
    boxes.push(B(GRAND.stair.x0 - 0.18, GRAND.stair.x0 + 0.05, y - 0.4, y + 1.0, za, zb));
    boxes.push(B(GRAND.stair.x1 - 0.05, GRAND.stair.x1 + 0.18, y - 0.4, y + 1.0, za, zb));
  }
  if (christmas) {
    const t = GRAND.tree;
    boxes.push(B(t.x - 1.15, t.x + 1.15, 0, 2.2, t.z - 1.15, t.z + 1.15)); // tree + parcel ring
  }
  return boxes;
}
