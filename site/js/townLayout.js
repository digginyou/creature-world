// Winterpeg's layout as pure data: where every building, street tree
// and signpost stands. Shared by town.js (which builds the meshes),
// interiors.js (which keeps the camera out of the buildings) and the
// tests, the same way shopData.js is shared. Deterministic: the same
// seed lays out the same town every load.
//
// Dec 22 rework (the user's six complaints): Main Street and the cross
// streets are wider, building fronts sit further back behind wider
// sidewalks with real gaps and varied setbacks/heights/roofs, street
// trees stand in the planting strip clear of the carriageway (canopy
// included), and signposts carry pointed blades that actually point.

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const MAIN_Z = 30;
export const CROSS = [38, 62, 86, 110];
export const TOWN_X0 = 6;
export const TOWN_X1 = 124;
// half-widths of the carriageways and how far building fronts sit
// from the street centre line (road + sidewalk + planting strip)
export const MAIN_HALF = 4.2;
export const CROSS_HALF = 3.6;
export const MAIN_FRONT = 7.2;
export const CROSS_FRONT = 6.6;

// the carriageways as rectangles, for tree/signpost clearance tests
export function roadRects() {
  return [
    { x0: TOWN_X0, x1: TOWN_X1, z0: MAIN_Z - MAIN_HALF, z1: MAIN_Z + MAIN_HALF },
    ...CROSS.map((cx) => ({ x0: cx - CROSS_HALF, x1: cx + CROSS_HALF, z0: 12, z1: 58 })),
  ];
}

// Every street surface a wild tree must keep out of (Dec 23): the
// carriageways, the connector road from the shops (two boxes in
// town.js, the second rotated — bounded here), and the plaza paving.
// The wild treelines predate Winterpeg and were never told about it:
// the southern band planted 8 trunks in the x=38 cross street and the
// eastern fringe 14 in Main Street itself.
export function streetRects() {
  return [
    ...roadRects(),
    { x0: -5, x1: 12, z0: 22.6, z1: 25.8 }, // connector, east along the shops apron
    { x0: 9, x1: 18, z0: 23.5, z1: 32 }, // connector curving south to Main
    { x0: 63, x1: 85, z0: 36, z1: 53 }, // plaza paving
  ];
}

// The built town as one keep-out rectangle for wild scatter: apron,
// buildings, sidewalks and streets together. Street trees planted by
// townTrees() are exempt by design (planting strip); everything wild
// stays outside, canopy included, so no trunk or crown overhangs a
// street. Margins: west edge clears Main Street's start (x=6) by a
// canopy, south edge clears the cross streets' ends (z=58).
export const TOWN_CLEAR = { x0: 3, x1: 128, z0: 8, z1: 62 };
export function clearOfTown(x, z, rad = 0) {
  const dx = Math.max(TOWN_CLEAR.x0 - x, 0, x - TOWN_CLEAR.x1);
  const dz = Math.max(TOWN_CLEAR.z0 - z, 0, z - TOWN_CLEAR.z1);
  return Math.hypot(dx, dz) > rad;
}

const NAMED = [
  { x: 44, side: -1, sign: "MABEL'S CAFÉ", floors: 2, w: 7.6 },
  { x: 56, side: -1, sign: 'THE DAILY CRUMB', floors: 2, w: 7.2 },
  { x: 48, side: 1, sign: 'STARLIGHT CINEMA', floors: 3, w: 9.2, cinema: true },
  { x: 94, side: 1, sign: 'POST OFFICE', floors: 2, w: 8.0 },
  { x: 20, side: -1, sign: 'WINTERPEG BOOKS', floors: 2, w: 7.4 },
  { x: 70, side: -1, sign: 'PRAIRIE FLOWERS', floors: 1, w: 6.4 },
  { x: 100, side: -1, sign: 'THE VELVET ANTLER', floors: 2, w: 8.2 },
  { x: 24, side: 1, sign: 'HOTEL WINTERPEG', floors: 3, w: 9.0 },
];

const ROOFS = ['pitched', 'flat', 'hip', 'gable', 'pitched', 'flat'];

export function townLayout() {
  const r = rng(4242);
  const between = (a, b) => a + (b - a) * r();
  const pick = (list) => list[Math.floor(r() * list.length)];
  const specs = [];

  const dress = (s) => {
    s.roof = s.house ? pick(['pitched', 'gable', 'hip']) : pick(ROOFS);
    s.tone = Math.floor(r() * 12);
    return s;
  };

  // the named places stand first, at the exact spots Noodle walks to,
  // so the rows below give way around them instead of swallowing them
  for (const n of NAMED) {
    const d = between(6.2, 7.8);
    const setback = between(0, 0.7);
    const frontZ = MAIN_Z + n.side * (MAIN_FRONT + setback);
    specs.push(dress({
      cx: n.x, cz: frontZ + n.side * (d / 2), w: n.w, d, face: -n.side, axis: 'z',
      floors: n.floors, shop: true, sign: n.sign, cinema: !!n.cinema, house: false, setback,
    }));
  }

  // Main Street rows: wider lots, real gaps (1.4-3.0, was 0.3-0.9),
  // fronts jittered back from the sidewalk, heights 1-4 floors
  const blocks = [[12, 33], [43, 57], [67, 81], [91, 105], [115, 123]];
  for (const side of [-1, 1]) {
    for (const [bx0, bx1] of blocks) {
      if (side === 1 && bx0 === 67) continue; // the plaza block stays open
      let x = bx0 + between(0, 1.2);
      while (x < bx1 - 4.6) {
        const w = between(4.6, 8.2);
        // step around a named place's lot instead of generating a
        // building on top of it and discarding the whole sequence
        const namedLot = NAMED.find((n) => n.side === side
          && x < n.x + n.w / 2 + 1.1 && x + w > n.x - n.w / 2 - 1.1);
        if (namedLot && x < namedLot.x - namedLot.w / 2 - 5.2) {
          // a narrower building fits in the space before the named lot
          const fitW = namedLot.x - namedLot.w / 2 - 1.2 - x;
          const d0 = between(5.4, 7.6);
          const setback0 = between(0, 1.8);
          const roll0 = r();
          specs.push(dress({
            cx: x + fitW / 2, cz: MAIN_Z + side * (MAIN_FRONT + setback0) + side * (d0 / 2),
            w: fitW, d: d0, face: -side, axis: 'z',
            floors: roll0 < 0.2 ? 1 : roll0 < 0.65 ? 2 : 3,
            shop: r() < 0.72, sign: null, cinema: false, house: false, setback: setback0,
          }));
          x = namedLot.x + namedLot.w / 2 + between(1.1, 1.8);
          continue;
        }
        if (namedLot) { x = namedLot.x + namedLot.w / 2 + between(1.1, 1.8); continue; }
        const cx = x + w / 2;
        const d = between(5.4, 7.6);
        const setback = between(0, 1.8);
        const frontZ = MAIN_Z + side * (MAIN_FRONT + setback);
        const roll = r();
        specs.push(dress({
          cx, cz: frontZ + side * (d / 2), w, d, face: -side, axis: 'z',
          floors: roll < 0.14 ? 1 : roll < 0.55 ? 2 : roll < 0.84 ? 3 : 4,
          shop: r() < 0.72, sign: null, cinema: false, house: false, setback,
        }));
        x += w + between(1.1, 2.4);
      }
    }
  }

  // cross-street rows: houses and smaller blocks facing the side
  // streets, two deep on each side, spaced wider than before
  for (const cx of CROSS) {
    for (const side of [-1, 1]) {
      for (const depth of [9.9, 17.6]) {
        for (let z = 13.5; z < 56; z += between(7.0, 9.0)) {
          if (Math.abs(z - MAIN_Z) < 9.5) continue;
          if (r() < 0.08) continue;
          const hx = cx + side * (depth + between(-0.9, 0.9));
          if (hx > 61 && hx < 87 && z > 34 && z < 56) continue; // the plaza stays open
          if (hx < 10 || hx > 121) continue;
          const house = r() < 0.55;
          specs.push(dress({
            cx: hx, cz: z, w: house ? between(4.2, 5.6) : between(4.8, 6.0),
            d: house ? between(4.0, 5.0) : between(4.6, 6.0),
            floors: house ? (r() < 0.5 ? 1 : 2) : (r() < 0.3 ? 3 : 2),
            face: -side, axis: 'x', shop: false, sign: null, cinema: false, house,
            setback: between(0, 1.2),
          }));
        }
      }
    }
  }

  // back rows of houses, south and north, with garden gaps
  for (let x = 16; x < 120; x += between(6.8, 9.0)) {
    if (x > 61 && x < 89) continue;
    specs.push(dress({
      cx: x, cz: 55.5 + between(-1.4, 1.4), w: between(4.4, 6.0), d: between(4.0, 5.2),
      floors: r() < 0.5 ? 1 : 2, face: -1, axis: 'z', shop: false, sign: null, cinema: false, house: true,
      setback: between(0, 1.2),
    }));
  }
  // a second south tier, facing the first across a garden lane
  for (let x = 20; x < 118; x += between(7.2, 9.4)) {
    if (x > 61 && x < 89) continue;
    specs.push(dress({
      cx: x, cz: 49.5 + between(-1, 1), w: between(4.4, 6.0), d: between(4.0, 5.2),
      floors: r() < 0.5 ? 1 : 2, face: 1, axis: 'z', shop: false, sign: null, cinema: false, house: true,
      setback: between(0, 1.2),
    }));
  }
  for (let x = 18; x < 118; x += between(6.8, 9.0)) {
    specs.push(dress({
      cx: x, cz: 12.5 + between(-1, 1), w: between(4.4, 6.0), d: between(4.0, 5.2),
      floors: r() < 0.5 ? 1 : 2, face: 1, axis: 'z', shop: false, sign: null, cinema: false, house: true,
      setback: between(0, 1.2),
    }));
  }

  // rows can crowd each other at block corners; earlier rows (the
  // named places and Main Street first) keep their ground and later
  // ones give way. The 0.55 margin is the minimum breathing room
  // between any two buildings anywhere in town.
  const kept = [];
  for (const s of specs) {
    const clash = kept.some((k) => Math.abs(s.cx - k.cx) < (s.w + k.w) / 2 + 0.55
      && Math.abs(s.cz - k.cz) < (s.d + k.d) / 2 + 0.55);
    if (!clash) kept.push(s);
  }
  return kept;
}

// Street trees as data too, so the camera can be kept out of their
// canopies the same way it is kept out of buildings. Every tree
// stands in the planting strip behind the sidewalk: its whole canopy
// (radius r) clears the carriageway, the buildings and the spots
// where Noodle stands to browse.
export function townTrees() {
  const r = rng(777);
  const between = (a, b) => a + r() * (b - a);
  const buildings = townLayout();
  const spots = [[44, 24.2], [56, 24.2], [48, 35.6], [94, 35.8]];
  const clear = (x, z, rad) => {
    for (const road of roadRects()) {
      const dx = Math.max(road.x0 - x, 0, x - road.x1);
      const dz = Math.max(road.z0 - z, 0, z - road.z1);
      if (Math.hypot(dx, dz) < rad + 0.25) return false;
    }
    for (const b of buildings) {
      const dx = Math.max(b.cx - b.w / 2 - x, 0, x - (b.cx + b.w / 2));
      const dz = Math.max(b.cz - b.d / 2 - z, 0, z - (b.cz + b.d / 2));
      if (Math.hypot(dx, dz) < rad * 0.72) return false;
    }
    return !spots.some(([sx, sz]) => Math.abs(x - sx) < 3.2 && Math.abs(z - sz) < 2.2);
  };
  const trees = [];
  const plant = (x, z, s) => {
    const rad = 1.15 * s;
    if (clear(x, z, rad)) trees.push({ x, z, s, r: rad });
  };
  for (let x = 13; x < 122; x += between(6.5, 9.5)) {
    if (CROSS.some((cx) => Math.abs(cx - x) < 5.6)) continue;
    plant(x, MAIN_Z - 6.35, between(0.8, 1.12));
    if (r() < 0.85) plant(x + between(-2.4, 2.4), MAIN_Z + 6.35, between(0.8, 1.08));
  }
  for (const cx of CROSS) {
    for (const side of [-1, 1]) {
      for (let z = 16; z < 54; z += between(8, 11)) {
        if (Math.abs(z - MAIN_Z) < 8.4) continue;
        if (cx === 86 && side === -1 && z > 34) continue; // plaza edge
        plant(cx + side * 5.85, z + between(-1, 1), between(0.75, 1.02));
      }
    }
  }
  plant(70.5, 38.4, 1.2); // clear of the plaza signpost blades plant(80, 50.5, 1.15); plant(66, 50.5, 1.0); plant(82.5, 43, 1.05);
  return trees;
}

// Directional signposts: a post with pointed blades, each blade
// naming a place and pointing the way to it (dir is a unit-ish
// [dx, dz] in world axes; +x east along Main Street, +z south).
// Positions sit on sidewalks/plaza corners, clear of the roads.
export const SIGNPOSTS = [
  {
    x: 16.8, z: 24.4, // the town gate, north sidewalk, clear of the gate tree
    blades: [
      { text: 'Shops & Home', dir: [-1, -0.25] },
      { text: 'Main Street', dir: [1, 0] },
      { text: 'Winterpeg Books', dir: [1, -0.15] },
      { text: 'Hotel Winterpeg', dir: [1, 0.3] },
    ],
  },
  {
    x: 57.5, z: 24.4, // by the bakery, before the plaza cross street
    blades: [
      { text: "Mabel's Café", dir: [-1, -0.1] },
      { text: 'Starlight Cinema', dir: [-0.85, 0.5] },
      { text: 'Plaza & Fountain', dir: [0.8, 0.6] },
      { text: 'Post Office', dir: [1, 0.15] },
    ],
  },
  {
    x: 67.2, z: 36.8, // plaza north-west corner, clear of the cross street
    blades: [
      { text: 'Fountain', dir: [0.85, 0.65] },
      { text: 'Clock Tower', dir: [1, 0.12] },
      { text: 'Main Street', dir: [0.1, -1] },
      { text: 'Prairie Flowers', dir: [0.45, -0.9] },
    ],
  },
  {
    x: 105.5, z: 35.9, // east end, south sidewalk
    blades: [
      { text: 'Post Office', dir: [-1, 0.1] },
      { text: 'The Velvet Antler', dir: [-0.6, -0.8] },
      { text: 'Water Tower', dir: [0.85, 0.85] },
      { text: 'Plaza & Fountain', dir: [-1, 0.35] },
    ],
  },
];

// axis-aligned solid boxes for the camera, in interiors.js terms
export function townBlockers() {
  const boxes = townLayout().map((s) => ({
    x0: s.cx - s.w / 2 - 0.12, x1: s.cx + s.w / 2 + 0.12,
    y0: 0, y1: s.floors * 2.5 + 2.8,
    z0: s.cz - s.d / 2 - 0.12, z1: s.cz + s.d / 2 + 0.12,
  }));
  boxes.push({ x0: 81.8, x1: 86.2, y0: 0, y1: 17.4, z0: 36.8, z1: 41.2 }); // clock tower
  boxes.push({ x0: 117, x1: 123, y0: 0, y1: 12.3, z0: 47, z1: 53 }); // water tower
  boxes.push({ x0: 71.4, x1: 76.6, y0: 0, y1: 2.0, z0: 41.4, z1: 46.6 }); // fountain
  for (const t of townTrees()) {
    boxes.push({ x0: t.x - 1.15 * t.s, x1: t.x + 1.15 * t.s, y0: 1.9 * t.s, y1: 5.6 * t.s, z0: t.z - 1.15 * t.s, z1: t.z + 1.15 * t.s }); // canopy
    boxes.push({ x0: t.x - 0.22, x1: t.x + 0.22, y0: 0, y1: 2.2 * t.s, z0: t.z - 0.22, z1: t.z + 0.22 }); // trunk
  }
  for (const p of SIGNPOSTS) {
    boxes.push({ x0: p.x - 0.18, x1: p.x + 0.18, y0: 0, y1: 3.4, z0: p.z - 0.18, z1: p.z + 0.18 }); // signpost
  }
  return boxes;
}
