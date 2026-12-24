// The grand library in Winterpeg (Dec 24): pure layout data shared by
// the builder, nav, collision, ground heights and tests. First built
// on Main Street's west block, it was moved the same day to the
// CENTRE of town at the user's word ("way too close to Noodle's
// home"): the hall stands between Main Street and Elm Avenue at
// x=134 (the town's east-west centre), fronting a big courtyard with
// a walkway down to Elm Avenue. The x=134 cross-street segment
// between Main and Elm is pedestrianised into the library grounds.
// The little library inside Noodle's cottage is his personal one and
// is untouched; this is the town's big library.
//
// Size, honestly: the old standalone library was 10.6 x 8.15 m
// (86 m2, walls 4.6 m, ~397 m3). This hall is 29 x 17 m (493 m2,
// 5.7x the footprint — a full 10x footprint would not fit any town
// block without eating a street) with 8.6 m walls and two storeys
// plus loft galleries: ~4,240 m3, 10.7x the old volume.

// the hall was authored at the west lot; LIBRARY_OFFSET carries the
// whole authored layout (builder group, blockers, nooks) to the
// centre-of-town lot, so the interior is byte-for-byte the same hall
export const LIBRARY_OFFSET = { x: 112, z: 30.5 };
const shiftRect = (r) => ({
  x0: r.x0 + LIBRARY_OFFSET.x, x1: r.x1 + LIBRARY_OFFSET.x,
  z0: r.z0 + LIBRARY_OFFSET.z, z1: r.z1 + LIBRARY_OFFSET.z,
});

export const GRAND_LOCAL = {
  x0: 7.5, x1: 36.5, z0: 5.5, z1: 22.5, // walls; front (south) faces Main Street
  cx: 22, cz: 14, wallH: 8.6, ridgeH: 11.0,
  floorY: 0.22, loftY: 3.82,
  door: { x0: 20.7, x1: 23.3, z: 22.5 },
  tree: { x: 22, z: 15.0, height: 6.4, trunkR: 0.34 }, // centre of the hall
  fireplace: { x: 8.3, z: 14.5 }, // west wall: left as you enter
  // the grand staircase: a wide central flight rises north to a
  // landing, then splits into two flights up to the north gallery
  stair: {
    lower: { x0: 19.5, x1: 24.5, zTop: 11.4, zBottom: 13.8 },
    landing: { x0: 16.5, x1: 27.5, z0: 10.0, z1: 11.4, y: 1.95 },
    upperW: { x0: 16.5, x1: 20.0, zTop: 7.2, zBottom: 10.0 },
    upperE: { x0: 24.0, x1: 27.5, zTop: 7.2, zBottom: 10.0 },
  },
};
export const GRAND = {
  ...GRAND_LOCAL,
  x0: GRAND_LOCAL.x0 + LIBRARY_OFFSET.x, x1: GRAND_LOCAL.x1 + LIBRARY_OFFSET.x,
  z0: GRAND_LOCAL.z0 + LIBRARY_OFFSET.z, z1: GRAND_LOCAL.z1 + LIBRARY_OFFSET.z,
  cx: GRAND_LOCAL.cx + LIBRARY_OFFSET.x, cz: GRAND_LOCAL.cz + LIBRARY_OFFSET.z,
  door: {
    x0: GRAND_LOCAL.door.x0 + LIBRARY_OFFSET.x,
    x1: GRAND_LOCAL.door.x1 + LIBRARY_OFFSET.x,
    z: GRAND_LOCAL.door.z + LIBRARY_OFFSET.z,
  },
  tree: { ...GRAND_LOCAL.tree, x: GRAND_LOCAL.tree.x + LIBRARY_OFFSET.x, z: GRAND_LOCAL.tree.z + LIBRARY_OFFSET.z },
  fireplace: { x: GRAND_LOCAL.fireplace.x + LIBRARY_OFFSET.x, z: GRAND_LOCAL.fireplace.z + LIBRARY_OFFSET.z },
  stair: Object.fromEntries(Object.entries(GRAND_LOCAL.stair).map(([k, f]) => [k, {
    ...f,
    x0: f.x0 + LIBRARY_OFFSET.x, x1: f.x1 + LIBRARY_OFFSET.x,
    ...(f.zTop !== undefined
      ? { zTop: f.zTop + LIBRARY_OFFSET.z, zBottom: f.zBottom + LIBRARY_OFFSET.z }
      : { z0: f.z0 + LIBRARY_OFFSET.z, z1: f.z1 + LIBRARY_OFFSET.z }),
  }])),
};
export const OLD_LIBRARY = { w: 10.6, d: 8.15, wallH: 4.6 };
export const grandFootprint = (GRAND.x1 - GRAND.x0) * (GRAND.z1 - GRAND.z0);
export const grandVolume = grandFootprint * GRAND.wallH;
export const oldVolume = OLD_LIBRARY.w * OLD_LIBRARY.d * OLD_LIBRARY.wallH;

// the reserved town lot (building + portico + breathing room): the
// generic town rows and street trees keep off it
export const LIBRARY_LOT = { x0: 116.5, x1: 151.5, z0: 34.8, z1: 64.4 };

// the big courtyard in front of the doors, down to Elm Avenue's
// north sidewalk, and the paved walkway from the sidewalk through
// it to the portico steps
export const COURTYARD = { x0: 117, x1: 151, z0: 53, z1: 64.4 };
export const WALKWAY = { x0: 131.8, x1: 136.2, z0: 53, z1: 64.4 };
export const inCourtyard = (x, z) => x > COURTYARD.x0 && x < COURTYARD.x1 && z > COURTYARD.z0 && z < COURTYARD.z1;
export const onWalkway = (x, z) => x >= WALKWAY.x0 && x <= WALKWAY.x1 && z >= WALKWAY.z0 && z <= WALKWAY.z1;

// lots of smaller ornamental trees: rows flanking the walkway and
// the courtyard edges. s scales a ~3.4 m tree; canopy radius ~0.85*s
// stays clear of the walkway, doors, benches and lamps.
export const COURTYARD_TREES = [
  [128.6, 56.2], [139.4, 56.2], [128.6, 59.6], [139.4, 59.6], [128.6, 63.0], [139.4, 63.0],
  [124.8, 57.9], [143.2, 57.9], [124.8, 61.3], [143.2, 61.3],
  [120.8, 55.6], [147.2, 55.6], [120.8, 59.0], [147.2, 59.0], [120.8, 62.4], [147.2, 62.4],
  [122.8, 63.6], [145.2, 63.6],
].map(([x, z], i) => ({ x, z, s: 0.62 + ((i * 37) % 5) * 0.055, r: 0.85 * (0.62 + ((i * 37) % 5) * 0.055) }));
export const COURTYARD_LAMPS = [
  [130.9, 57.0], [137.1, 57.0], [130.9, 62.0], [137.1, 62.0],
  [118.6, 54.6], [149.4, 54.6], [118.6, 63.2], [149.4, 63.2],
];
export const COURTYARD_BENCHES = [
  { x: 126.4, z: 58.0, ry: Math.PI / 2 }, { x: 141.6, z: 58.0, ry: -Math.PI / 2 },
  { x: 126.4, z: 61.6, ry: Math.PI / 2 }, { x: 141.6, z: 61.6, ry: -Math.PI / 2 },
  { x: 122.5, z: 54.8, ry: 0 }, { x: 145.5, z: 54.8, ry: 0 },
];
// twin fountain centrepieces flanking the walkway (a centre fountain
// would block the walk to the doors)
export const COURTYARD_FOUNTAINS = [{ x: 126.4, z: 59.8, r: 1.15 }, { x: 141.6, z: 59.8, r: 1.15 }];
// low hedges round the courtyard, the south hedge split by the
// walkway gap where it meets Elm Avenue's sidewalk
export const COURTYARD_HEDGES = [
  { x0: 117.2, x1: 131.6, z0: 63.9, z1: 64.35 }, { x0: 136.4, x1: 150.8, z0: 63.9, z1: 64.35 },
  { x0: 117.2, x1: 117.65, z0: 53.6, z1: 64.1 }, { x0: 150.35, x1: 150.8, z0: 53.6, z1: 64.1 },
  { x0: 118.5, x1: 130.5, z0: 53.35, z1: 53.8 }, { x0: 137.5, x1: 149.5, z0: 53.35, z1: 53.8 },
];
export const onLibraryLot = (cx, cz, w, d) =>
  Math.abs(cx - (LIBRARY_LOT.x0 + LIBRARY_LOT.x1) / 2) < (w + (LIBRARY_LOT.x1 - LIBRARY_LOT.x0)) / 2
  && Math.abs(cz - (LIBRARY_LOT.z0 + LIBRARY_LOT.z1) / 2) < (d + (LIBRARY_LOT.z1 - LIBRARY_LOT.z0)) / 2;

export const inGrandLibrary = (x, z) => x > GRAND.x0 && x < GRAND.x1 && z > GRAND.z0 && z < GRAND.z1;

// loft galleries (enlarged Dec 24 at the user's word): deep north
// gallery, wide east/west galleries and a south gallery over the
// doors, so upstairs is a full walk-around loop lined with reading
// nooks and shelf walls — no tables upstairs. The middle of the
// hall stays open to the roof so the centre tree and the grand
// staircase read from the door.
export const LOFT_RECTS = [
  { x0: GRAND.x0, x1: GRAND.x1, z0: GRAND.z0, z1: GRAND.z0 + 4.0 }, // north gallery, 4 m deep
  { x0: GRAND.x0, x1: GRAND.x0 + 4.5, z0: GRAND.z0 + 4.0, z1: GRAND.z1 - 2.8 }, // west gallery, 4.5 m wide
  { x0: GRAND.x1 - 4.5, x1: GRAND.x1, z0: GRAND.z0 + 4.0, z1: GRAND.z1 - 2.8 }, // east gallery
  { x0: GRAND.x0, x1: GRAND.x1, z0: GRAND.z1 - 2.8, z1: GRAND.z1 }, // south gallery: the loop closes
];
export const inLoft = (x, z) => LOFT_RECTS.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
const inFlight = (f, x, z) => x >= f.x0 && x <= f.x1 && z >= f.zTop && z <= f.zBottom;
export const inStair = (x, z) => inFlight(GRAND.stair.lower, x, z)
  || inFlight(GRAND.stair.upperW, x, z) || inFlight(GRAND.stair.upperE, x, z)
  || (x >= GRAND.stair.landing.x0 && x <= GRAND.stair.landing.x1
    && z >= GRAND.stair.landing.z0 && z <= GRAND.stair.landing.z1);
// height on a flight at z: linear between its two ends
const flightY = (f, z, yBottom, yTop) => yBottom
  + ((f.zBottom - z) / (f.zBottom - f.zTop)) * (yTop - yBottom);
export function stairY(x, z) {
  const st = GRAND.stair;
  if (inFlight(st.lower, x, z)) return flightY(st.lower, z, GRAND.floorY, st.landing.y);
  if (inFlight(st.upperW, x, z)) return flightY(st.upperW, z, st.landing.y, GRAND.loftY);
  if (inFlight(st.upperE, x, z)) return flightY(st.upperE, z, st.landing.y, GRAND.loftY);
  if (x >= st.landing.x0 && x <= st.landing.x1 && z >= st.landing.z0 && z <= st.landing.z1) {
    return st.landing.y;
  }
  return null;
}

// ground height inside the hall. The same xz can be ground floor
// (under a gallery) or loft (on it), so the caller passes the
// height the walker is already near and the nearest surface wins —
// climbing the stair carries you up, walking under a gallery
// doesn't teleport you onto it.
export function libraryGround(x, z, nearY = GRAND.floorY) {
  if (!inGrandLibrary(x, z)) return null;
  if (inStair(x, z)) return stairY(x, z); // the flights are solid; no under-stair passage
  if (inLoft(x, z) && nearY > (GRAND.floorY + GRAND.loftY) / 2) return GRAND.loftY;
  return GRAND.floorY;
}

// reading nooks upstairs: cozy tucked-in alcoves between shelves —
// window seat or armchair, lamp, side table — never open rows.
// face is the creature facing convention (0 = south, toward viewer).
export const READING_NOOKS = [
  // north gallery (5), west (4), east (4), south over the doors (3)
  { id: 'nookNW', x: 10.2, z: 6.9, face: 0.5, kind: 'window' },
  { id: 'nookN1', x: 14.8, z: 6.9, face: 0.25, kind: 'alcove' },
  { id: 'nookN2', x: 22.0, z: 6.9, face: 0, kind: 'alcove' },
  { id: 'nookN3', x: 29.2, z: 6.9, face: -0.25, kind: 'alcove' },
  { id: 'nookNE', x: 33.8, z: 6.9, face: -0.5, kind: 'window' },
  { id: 'nookW1', x: 9.3, z: 11.2, face: Math.PI / 2, kind: 'alcove' },
  { id: 'nookW2', x: 9.3, z: 13.9, face: Math.PI / 2, kind: 'window' },
  { id: 'nookW3', x: 9.3, z: 16.6, face: Math.PI / 2, kind: 'alcove' },
  { id: 'nookW4', x: 9.3, z: 19.0, face: Math.PI / 2, kind: 'window' },
  { id: 'nookE1', x: 34.7, z: 11.2, face: -Math.PI / 2, kind: 'alcove' },
  { id: 'nookE2', x: 34.7, z: 13.9, face: -Math.PI / 2, kind: 'window' },
  { id: 'nookE3', x: 34.7, z: 16.6, face: -Math.PI / 2, kind: 'alcove' },
  { id: 'nookE4', x: 34.7, z: 19.0, face: -Math.PI / 2, kind: 'window' },
  { id: 'nookSW', x: 13.0, z: 21.1, face: Math.PI, kind: 'window' },
  { id: 'nookS', x: 22.0, z: 21.1, face: Math.PI, kind: 'alcove' },
  { id: 'nookSE', x: 31.0, z: 21.1, face: Math.PI, kind: 'window' },
].map((n) => ({ ...n, x: n.x + LIBRARY_OFFSET.x, z: n.z + LIBRARY_OFFSET.z }));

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
  { id: 'north-loft-west', len: 10.5, levels: 5 },
  { id: 'north-loft-east', len: 10.5, levels: 5 },
  { id: 'west-loft', len: 10.5, levels: 5 },
  { id: 'east-loft', len: 10.5, levels: 5 },
  { id: 'south-loft-west', len: 9, levels: 4 },
  { id: 'south-loft-east', len: 9, levels: 4 },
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
  const { x0, x1, z0, z1, wallH: H, floorY: F, loftY: L } = GRAND_LOCAL;
  const boxes = [
    B(x0 - 0.2, x1 + 0.2, 0, H, z0 - 0.2, z0 + 0.2), // north wall
    B(x0 - 0.2, x0 + 0.2, 0, H, z0, z1), // west wall
    B(x1 - 0.2, x1 + 0.2, 0, H, z0, z1), // east wall
    B(x0 - 0.2, GRAND_LOCAL.door.x0, 0, H, z1 - 0.2, z1 + 0.2), // front, west of doors
    B(GRAND_LOCAL.door.x1, x1 + 0.2, 0, H, z1 - 0.2, z1 + 0.2), // front, east of doors
    B(GRAND_LOCAL.door.x0, GRAND_LOCAL.door.x1, 3.4, H, z1 - 0.2, z1 + 0.2), // door header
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
    // loft slabs (solid from above; heads below pass under): the
    // enlarged walk-around loop — north gallery split around the
    // upper flights, wide side galleries, south gallery over doors
    B(x0, 16.5, L - 0.3, L - 0.05, z0, 9.5), B(27.5, x1, L - 0.3, L - 0.05, z0, 9.5),
    B(16.5, 27.5, L - 0.3, L - 0.05, z0, 7.2), // top landing strip
    B(x0, 12.0, L - 0.3, L - 0.05, 9.5, 19.7), B(32.0, x1, L - 0.3, L - 0.05, 9.5, 19.7),
    B(x0, x1, L - 0.3, L - 0.05, 19.7, z1),
    // gallery railings on every open edge of the loop, gaps only at
    // the stair mouth (north centre) — never across the walkway
    B(12.0, 16.5, L, L + 1.05, 9.35, 9.65), B(27.5, 32.0, L, L + 1.05, 9.35, 9.65),
    B(11.85, 12.15, L, L + 1.05, 9.5, 19.7), B(31.85, 32.15, L, L + 1.05, 9.5, 19.7),
    B(12.0, 32.0, L, L + 1.05, 19.55, 19.85),
    // loft shelf walls behind/around the nooks (no tables upstairs)
    B(8.4, 18.9, L, L + 3.3, 5.7, 6.3), B(25.1, 35.6, L, L + 3.3, 5.7, 6.3),
    B(7.7, 8.3, L, L + 3.3, 9.7, 20.2), B(35.7, 36.3, L, L + 3.3, 9.7, 20.2),
    B(8.6, 17.6, L, L + 2.7, 21.7, 22.3), B(26.4, 35.4, L, L + 2.7, 21.7, 22.3),
    // stair landing platform + its rails (south edge split by the
    // central flight, side edges closed)
    B(16.5, 27.5, 1.65, 1.9, 10.0, 11.4),
    B(16.5, 19.5, 1.95, 3.0, 11.25, 11.55), B(24.5, 27.5, 1.95, 3.0, 11.25, 11.55),
    B(16.35, 16.65, 1.95, 3.0, 10.0, 11.4), B(27.35, 27.65, 1.95, 3.0, 10.0, 11.4),
  ];
  // stair balustrades: stepped boxes following each flight's slope
  // on both edges, heights from the flight itself — a climber can't
  // fall off sideways, and no rail crosses a flight or the landing
  const flightRails = (f, yBottom, yTop) => {
    for (let i = 0; i < 6; i += 1) {
      const za = f.zTop + (i * (f.zBottom - f.zTop)) / 6;
      const zb = f.zTop + ((i + 1) * (f.zBottom - f.zTop)) / 6;
      const y = yBottom + ((f.zBottom - (za + zb) / 2) / (f.zBottom - f.zTop)) * (yTop - yBottom);
      boxes.push(B(f.x0 - 0.16, f.x0 + 0.04, y - 0.35, y + 1.0, za, zb));
      boxes.push(B(f.x1 - 0.04, f.x1 + 0.16, y - 0.35, y + 1.0, za, zb));
    }
  };
  const st = GRAND_LOCAL.stair;
  flightRails(st.lower, F, st.landing.y);
  flightRails(st.upperW, st.landing.y, L);
  flightRails(st.upperE, st.landing.y, L);
  // the authored interior boxes above are in west-lot coordinates;
  // carry them to the centre lot, then add the courtyard furniture
  const moved = boxes.map((b) => ({
    ...b,
    x0: b.x0 + LIBRARY_OFFSET.x, x1: b.x1 + LIBRARY_OFFSET.x,
    z0: b.z0 + LIBRARY_OFFSET.z, z1: b.z1 + LIBRARY_OFFSET.z,
  }));
  moved.push(...courtyardBlockers());
  if (christmas) {
    const t = GRAND.tree;
    moved.push(B(t.x - 1.15, t.x + 1.15, 0, 2.2, t.z - 1.15, t.z + 1.15)); // tree + parcel ring
  }
  return moved;
}

// courtyard collision: tree trunks + canopies, hedges (walkway gap
// left open), benches, lamps and the twin fountains
export function courtyardBlockers() {
  const boxes = [];
  for (const t of COURTYARD_TREES) {
    boxes.push(B(t.x - 0.16, t.x + 0.16, 0, 1.6, t.z - 0.16, t.z + 0.16));
    boxes.push(B(t.x - t.r, t.x + t.r, 1.5, 3.6, t.z - t.r, t.z + t.r));
  }
  for (const h of COURTYARD_HEDGES) boxes.push(B(h.x0, h.x1, 0, 0.75, h.z0, h.z1));
  for (const b of COURTYARD_BENCHES) {
    const along = Math.abs(Math.sin(b.ry)) > 0.5;
    boxes.push(along
      ? B(b.x - 0.35, b.x + 0.35, 0, 0.95, b.z - 1.05, b.z + 1.05)
      : B(b.x - 1.05, b.x + 1.05, 0, 0.95, b.z - 0.35, b.z + 0.35));
  }
  for (const [x, z] of COURTYARD_LAMPS) boxes.push(B(x - 0.14, x + 0.14, 0, 3.1, z - 0.14, z + 0.14));
  for (const f of COURTYARD_FOUNTAINS) boxes.push(B(f.x - f.r, f.x + f.r, 0, 1.15, f.z - f.r, f.z + f.r));
  return boxes;
}
