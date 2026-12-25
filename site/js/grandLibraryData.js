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
// plus a deep half-building loft mezzanine: ~4,240 m3, 10.7x the old volume.

// the hall was authored at the west lot; LIBRARY_OFFSET carries the
// whole authored layout (builder group, blockers, nooks) to the
// centre-of-town lot, so the interior is byte-for-byte the same hall
export const LIBRARY_OFFSET = { x: 112, z: 30.5 };

// Entablature sign: canvas aspect matches the 8.3 x 0.82 m board
// (~10.1:1) so lettering is not stretched, and the font is fitted
// by measurement — the old fixed 74px on a 1024px canvas overflowed
// both ends ("INTERPEG PUBLIC LIBRAR", W/Y clipped, live Dec 24).
export const LIBRARY_SIGN = {
  text: 'WINTERPEG PUBLIC LIBRARY',
  canvasW: 1664, canvasH: 164, padX: 64, startPx: 92,
  boardW: 8.3, boardH: 0.82,
};
export function fitSignFontSize(measureAt, text, maxWidth, startPx) {
  const w = measureAt(startPx, text);
  if (!(w > 0) || w <= maxWidth) return startPx;
  return Math.floor(startPx * (maxWidth / w));
}
const shiftRect = (r) => ({
  x0: r.x0 + LIBRARY_OFFSET.x, x1: r.x1 + LIBRARY_OFFSET.x,
  z0: r.z0 + LIBRARY_OFFSET.z, z1: r.z1 + LIBRARY_OFFSET.z,
});

export const GRAND_LOCAL = {
  x0: 7.5, x1: 36.5, z0: 5.5, z1: 22.5, // walls; front (south) faces Main Street
  cx: 22, cz: 14, wallH: 8.6, ridgeH: 11.0,
  floorY: 0.22, loftY: 3.82,
  door: { x0: 20.7, x1: 23.3, z: 22.5 },
  tree: { x: 33.6, z: 17.0, height: 6.4, trunkR: 0.34, canopyR: 1.85 }, // east side of the open half (Dec 25, user: centre tree was "right in the way" of doors/stair)
  fireplace: { x: 8.3, z: 18.0 }, // west wall, open half: left as you enter
  // the grand staircase (Dec 24, user: "one wide widening staircase
  // not the two wings halfway up"): ONE flight from the open hall
  // to the deep loft, flaring wider toward its foot — 7.8 m wide
  // at the bottom, 5.2 m at the top, no landing, no split.
  stair: { cx: 22, zTop: 11.9, zBottom: 18.0, widthTop: 5.2, widthBottom: 7.8 }, // set back north (Dec 25): 4.5 m entry hall inside the doors, arrival still 5.6 m deep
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
  stair: {
    ...GRAND_LOCAL.stair,
    cx: GRAND_LOCAL.stair.cx + LIBRARY_OFFSET.x,
    zTop: GRAND_LOCAL.stair.zTop + LIBRARY_OFFSET.z,
    zBottom: GRAND_LOCAL.stair.zBottom + LIBRARY_OFFSET.z,
  },
};
// Ground-floor furniture in local coords (Dec 25 circulation fix,
// user: "staircase is too close to the main front door so hard to
// walk either left or side side of main floor"). The flight is set
// back north, the tables are shorter and pulled outward, and the
// desk/catalogue sit in the front corners — so a generous entry
// hall opens inside the doors and a wide aisle runs down EACH side
// of the stair to the fireplace (west), the tree (east) and the
// under-loft stacks (both). Builder, blockers and tests share this.
export const LIBRARY_FURNITURE_LOCAL = {
  westTable: { x0: 12.65, x1: 15.65, z0: 16.9, z1: 18.3 },
  eastTable: { x0: 28.35, x1: 31.35, z0: 16.9, z1: 18.3 },
  desk: { x0: 28.3, x1: 32.1, z0: 20.3, z1: 21.5 },
  catalogue: { x0: 11.8, x1: 15.0, z0: 20.6, z1: 21.4 },
};
const FURN = LIBRARY_FURNITURE_LOCAL;
export const LIBRARY_CIRCULATION = {
  // clear entry hall: door wall to the stair foot / its stone base
  entryGap: GRAND_LOCAL.door.z - GRAND_LOCAL.stair.zBottom,
  entryClear: GRAND_LOCAL.door.z - (GRAND_LOCAL.stair.zBottom + 0.45),
  // narrowest aisle pinch beside the flared foot (stone base edge
  // to table edge); the flight only narrows going north
  westAisle: (GRAND_LOCAL.stair.cx - (GRAND_LOCAL.stair.widthBottom + 0.2) / 2) - FURN.westTable.x1,
  eastAisle: FURN.eastTable.x0 - (GRAND_LOCAL.stair.cx + (GRAND_LOCAL.stair.widthBottom + 0.2) / 2),
  // south mouths of the aisles, between base and desk/catalogue
  westMouth: (GRAND_LOCAL.stair.cx - (GRAND_LOCAL.stair.widthBottom + 0.2) / 2) - FURN.catalogue.x1,
  eastMouth: FURN.desk.x0 - (GRAND_LOCAL.stair.cx + (GRAND_LOCAL.stair.widthBottom + 0.2) / 2),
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

// the deep loft mezzanine (redesigned Dec 24 at the user's word:
// "the landing on top of the stairs doesn't allow for moving much.
// The landing/loft should be deep, more like half the building and
// not wrap around, with lots of shelves and books underneath").
// One deep mezzanine over the north half of the hall — 8.5 m deep,
// exactly half the 17 m building — with a generous open floor at
// the top of the stairs. No wrap-around galleries: the south half
// stays open to the roof (doors, east-side tree in season, fireplace, tables).
// Underneath the mezzanine is the stacks: shelf rows and aisles.
export const LOFT = {
  x0: GRAND.x0, x1: GRAND.x1, z0: GRAND.z0, z1: GRAND.z0 + 8.5, // edge at local z=14
  depth: 8.5,
};
// FULL-WIDTH slab over the north half (Dec 25 rebuild, user:
// mezzanine "too narrow, not nearly deep enough at top of stairs,
// still wraps around"): one deep floor wall-to-wall, the only
// opening the stair well where the widening flight comes up.
// Arrival at the stair top (local z=11.9) opens onto ~5.6 m of open
// floor before the north shelves; no side galleries, rails only
// along the south open edge either side of the well.
export const LOFT_SLAB_RECTS = [
  { x0: GRAND.x0, x1: GRAND.x0 + 11.8, z0: GRAND.z0, z1: LOFT.z1 }, // west deep floor
  { x0: GRAND.x1 - 11.8, x1: GRAND.x1, z0: GRAND.z0, z1: LOFT.z1 }, // east deep floor
  { x0: GRAND.x0 + 11.8, x1: GRAND.x1 - 11.8, z0: GRAND.z0, z1: GRAND.stair.zTop }, // centre arrival floor
];
export const LOFT_ARRIVAL_DEPTH = GRAND.stair.zTop - (GRAND.z0 + 0.8); // stair top to north shelves
export const LOFT_RECTS = LOFT_SLAB_RECTS;
export const inLoft = (x, z) => LOFT_SLAB_RECTS.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
export const underLoft = (x, z) => inGrandLibrary(x, z) && z <= LOFT.z1 && !inStair(x, z);
// half-width of the widening flight at world z: flares to the foot
export function stairHalfWidthAt(z) {
  const st = GRAND.stair;
  const t = Math.min(1, Math.max(0, (z - st.zTop) / (st.zBottom - st.zTop)));
  return (st.widthTop + (st.widthBottom - st.widthTop) * t) / 2;
}
export const inStair = (x, z) => z >= GRAND.stair.zTop && z <= GRAND.stair.zBottom
  && Math.abs(x - GRAND.stair.cx) <= stairHalfWidthAt(z);
export function stairY(x, z) {
  if (!inStair(x, z)) return null;
  const st = GRAND.stair;
  return GRAND.floorY + ((st.zBottom - z) / (st.zBottom - st.zTop)) * (GRAND.loftY - GRAND.floorY);
}

// ground height inside the hall. The same xz can be ground floor
// (under the loft) or loft (on it), so the caller passes the
// height the walker is already near and the nearest surface wins —
// climbing the stair carries you up, walking under the loft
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
  // north wall (8), south edge (4), stack ends (4) — none on the
  // west/east walls, so the deep floor never reads as wrap-around
  { id: 'nookNW', x: 9.8, z: 6.9, face: 0.5, kind: 'window' },
  { id: 'nookN1', x: 13.2, z: 6.9, face: 0.25, kind: 'alcove' },
  { id: 'nookN2', x: 16.6, z: 6.9, face: 0, kind: 'alcove' },
  { id: 'nookN3', x: 20.0, z: 6.9, face: 0, kind: 'alcove' },
  { id: 'nookN4', x: 24.0, z: 6.9, face: 0, kind: 'alcove' },
  { id: 'nookN5', x: 27.4, z: 6.9, face: -0.25, kind: 'alcove' },
  { id: 'nookN6', x: 30.8, z: 6.9, face: -0.25, kind: 'alcove' },
  { id: 'nookNE', x: 34.2, z: 6.9, face: -0.5, kind: 'window' },
  { id: 'nookEdgeW1', x: 10.5, z: 12.8, face: 0, kind: 'window' },
  { id: 'nookEdgeW2', x: 14.5, z: 12.8, face: 0, kind: 'alcove' },
  { id: 'nookEdgeE1', x: 29.5, z: 12.8, face: 0, kind: 'alcove' },
  { id: 'nookEdgeE2', x: 33.5, z: 12.8, face: 0, kind: 'window' },
  { id: 'nookStackW1', x: 10.0, z: 10.3, face: Math.PI / 2, kind: 'alcove' },
  { id: 'nookStackW2', x: 14.4, z: 10.3, face: -Math.PI / 2, kind: 'alcove' },
  { id: 'nookStackE1', x: 29.6, z: 10.3, face: Math.PI / 2, kind: 'alcove' },
  { id: 'nookStackE2', x: 33.8, z: 10.3, face: -Math.PI / 2, kind: 'alcove' },
].map((n) => ({ ...n, x: n.x + LIBRARY_OFFSET.x, z: n.z + LIBRARY_OFFSET.z }));

// shelf runs as data so the book count is testable: length (m),
// shelf levels, and where the run stands. The builder fills each
// run with instanced spines at ~4.5 cm a book.
export const BOOK_RUNS = [
  // underneath the deep loft: the stacks — wall runs, four stack
  // rows with aisles between, and shelf walls under the loft edge
  { id: 'north-ground-west', len: 10.5, levels: 5 },
  { id: 'north-ground-east', len: 10.5, levels: 5 },
  { id: 'west-under', len: 5.2, levels: 5 },
  { id: 'east-under', len: 5.2, levels: 5 },
  { id: 'stacks-w1', len: 5.6, levels: 4 },
  { id: 'stacks-w2', len: 5.6, levels: 4 },
  { id: 'stacks-e1', len: 5.6, levels: 4 },
  { id: 'stacks-e2', len: 5.6, levels: 4 },
  // shelf walls under the loft edge, split by aisle mouths so the
  // stacks open naturally onto the hall
  { id: 'under-edge-west-a', len: 3.2, levels: 4 },
  { id: 'under-edge-west-b', len: 1.7, levels: 4 },
  { id: 'under-edge-east-a', len: 1.7, levels: 4 },
  { id: 'under-edge-east-b', len: 3.2, levels: 4 },
  // open south half walls
  { id: 'east-open', len: 5, levels: 5 },
  { id: 'front-west', len: 9, levels: 4 },
  { id: 'front-east', len: 9, levels: 4 },
  // on the deep loft: shelf walls round the nooks (no tables)
  { id: 'north-loft-west', len: 10.5, levels: 5 },
  { id: 'north-loft-east', len: 10.5, levels: 5 },
  { id: 'west-loft', len: 7, levels: 5 },
  { id: 'east-loft', len: 7, levels: 5 },
  { id: 'loft-stacks-west', len: 5.3, levels: 4 },
  { id: 'loft-stacks-east', len: 5.3, levels: 4 },
];
export const booksInRun = (run) => Math.floor(run.len / 0.045) * run.levels;
export const totalBooks = () => BOOK_RUNS.reduce((s, r) => s + booksInRun(r), 0);

const B = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });

// collision: walls with the real grand-door gap (windows solid),
// fireplace, tree trunk (seasonal — added by main in season),
// reading tables, librarian desk, card catalogue, shelf runs,
// stair balustrades, loft slabs and loft railings with the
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
    // fireplace, left (west) as you enter, in the open half
    B(x0, 9.1, 0, 4.6, 15.4, 20.6),
    B(x0, 9.7, 0, 0.35, 15.9, 20.1),
    // librarian desk + card catalogue tucked to the front corners,
    // out of both ground-floor aisles (Dec 25 circulation fix)
    B(FURN.desk.x0, FURN.desk.x1, 0, 1.15, FURN.desk.z0, FURN.desk.z1),
    B(FURN.catalogue.x0, FURN.catalogue.x1, 0, 1.5, FURN.catalogue.z0, FURN.catalogue.z1),
    // reading tables shortened and pulled outward: a clear aisle
    // >= 2.2 m runs down EACH side of the widening flight
    B(FURN.westTable.x0, FURN.westTable.x1, 0, 0.95, FURN.westTable.z0, FURN.westTable.z1),
    B(FURN.eastTable.x0, FURN.eastTable.x1, 0, 0.95, FURN.eastTable.z0, FURN.eastTable.z1),
    // underneath the loft, the stacks: wall runs, four stack rows
    // with walkable aisles, shelf walls under the loft edge
    B(8.4, 18.9, 0, 3.4, 5.7, 6.3), B(25.1, 35.6, 0, 3.4, 5.7, 6.3),
    B(7.7, 8.3, 0, 3.4, 8.3, 13.5), B(35.7, 36.3, 0, 3.4, 8.3, 20.4),
    B(11.2, 11.8, 0, 2.9, 7.6, 13.2), B(14.3, 14.9, 0, 2.9, 7.6, 13.2),
    B(29.1, 29.7, 0, 2.9, 7.6, 13.2), B(32.2, 32.8, 0, 2.9, 7.6, 13.2),
    B(8.6, 11.8, 0, 3.0, 13.44, 13.86), B(14.3, 16.0, 0, 3.0, 13.44, 13.86),
    B(28.0, 29.7, 0, 3.0, 13.44, 13.86), B(32.2, 35.4, 0, 3.0, 13.44, 13.86),
    B(8.6, 17.6, 0, 3.0, 21.7, 22.3), B(26.4, 35.4, 0, 3.0, 21.7, 22.3),
    // under-loft reading chairs at the aisle ends + edge columns
    B(9.55, 10.45, 0, 1.1, 12.2, 13.0), B(33.8, 34.7, 0, 1.1, 12.2, 13.0),
    B(11.8, 12.2, 0, L, 13.8, 14.2), B(31.8, 32.2, 0, L, 13.8, 14.2),
    // full-width deep loft slab, stair well the only opening
    B(x0, 19.3, L - 0.3, L - 0.05, z0, 14.0), B(24.7, x1, L - 0.3, L - 0.05, z0, 14.0),
    B(19.3, 24.7, L - 0.3, L - 0.05, z0, GRAND_LOCAL.stair.zTop),
    // rails ONLY along the south open edge either side of the well;
    // the stair balustrades guard the well sides, nothing wraps
    B(x0, 19.3, L, L + 1.05, 13.7, 14.0), B(24.7, x1, L, L + 1.05, 13.7, 14.0),
    // loft shelf walls behind/around the nooks (no tables upstairs)
    B(8.4, 18.9, L, L + 3.3, 5.7, 6.3), B(25.1, 35.6, L, L + 3.3, 5.7, 6.3),
    B(7.7, 8.3, L, L + 3.3, 6.5, 13.5), B(35.7, 36.3, L, L + 3.3, 6.5, 13.5),
    B(12.0, 12.4, L, L + 2.9, 7.6, 12.9), B(31.6, 32.0, L, L + 2.9, 7.6, 12.9), // loft stack rows
  ];
  // stair balustrades: stepped boxes following each flight's slope
  // on both edges, heights from the flight itself — a climber can't
  // fall off sideways, and no rail crosses a flight or the landing
  // balustrades follow the flare: stepped boxes along each widening
  // edge, heights from the flight itself
  const st = GRAND_LOCAL.stair;
  for (let i = 0; i < 10; i += 1) {
    const za = st.zTop + (i * (st.zBottom - st.zTop)) / 10;
    const zb = st.zTop + ((i + 1) * (st.zBottom - st.zTop)) / 10;
    const zm = (za + zb) / 2;
    const t = (zm - st.zTop) / (st.zBottom - st.zTop);
    const half = (st.widthTop + (st.widthBottom - st.widthTop) * t) / 2;
    const y = F + ((st.zBottom - zm) / (st.zBottom - st.zTop)) * (L - F);
    boxes.push(B(st.cx - half - 0.16, st.cx - half + 0.04, y - 0.35, y + 1.0, za, zb));
    boxes.push(B(st.cx + half - 0.04, st.cx + half + 0.16, y - 0.35, y + 1.0, za, zb));
  }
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
      ? B(b.x - 0.4, b.x + 0.4, 0, 1.05, b.z - 1.25, b.z + 1.25)
      : B(b.x - 1.25, b.x + 1.25, 0, 1.05, b.z - 0.4, b.z + 0.4));
  }
  for (const [x, z] of COURTYARD_LAMPS) boxes.push(B(x - 0.14, x + 0.14, 0, 3.1, z - 0.14, z + 0.14));
  for (const f of COURTYARD_FOUNTAINS) boxes.push(B(f.x - f.r, f.x + f.r, 0, 1.15, f.z - f.r, f.z + f.r));
  return boxes;
}
