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
//
// Dec 23 evening, the user's directive: "expand town map to quadruple
// the size." The old core (x 6-124, z 10-64, 37 buildings) is laid out
// by the original stream untouched; the new districts are appended by
// a second seeded stream so nothing already standing moves. Main
// Street runs east to x=236 through a residential east end (houses,
// yards, fences), and two southern avenues — Elm Avenue (z=68) and
// Market Street (z=96, workshops and stalls) — carry the town south
// to z=118, with Centennial Park and its skating pond in the
// south-east and a lookout beyond Market Street's east end. The built
// rect grows from 118x54 to 254x108: 4.3x the footprint, ~3.7x the
// buildings.

import { SHOPS, SHOP_DIM } from './shopData.js?v=20261229g';
import { LIBRARY_LOT, onLibraryLot } from './grandLibraryData.js?v=20261229g';

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const MAIN_Z = 30;
export const ELM_Z = 68; // the southern residential avenue
export const MARKET_Z = 96; // workshops, stalls, school, hall, arena
export const OLD_CROSS = [38, 62, 86, 110];
export const CROSS = [...OLD_CROSS, 134, 158, 182, 206, 230];
export const TOWN_X0 = 6;
export const TOWN_X1 = 260;
export const TOWN_Z0 = 10;
export const TOWN_Z1 = 118;
// the built town before the Dec 23 expansion, and as it now stands:
// the area ratio of these two rects is the "quadruple" measure
export const OLD_TOWN_RECT = { x0: 6, x1: 124, z0: 10, z1: 64 };
export const TOWN_RECT = { x0: TOWN_X0, x1: TOWN_X1, z0: TOWN_Z0, z1: TOWN_Z1 };
export const rectArea = (r) => (r.x1 - r.x0) * (r.z1 - r.z0);
// Centennial Park, its skating pond, and the east lookout
export const PARK = { x0: 210, x1: 234, z0: 72, z1: 90 };
export const POND = { x: 223, z: 81, rx: 8.5, rz: 4.6 };
export const LOOKOUT = { x: 248, z: 108 };
// the lookout deck (town.js builds it): 7.2 square, top at 4.7 with
// snow to ~4.82, stairs down the west side. Explore stands on it.
export const LOOKOUT_DECK = { half: 3.6, top: 4.82, stairX0: 240.2, stairX1: 244.4, stairHalf: 1.1 };
// deck/stair surface height at a world point, or null off the timber
export function lookoutGround(x, z) {
  if (Math.abs(x - LOOKOUT.x) <= LOOKOUT_DECK.half && Math.abs(z - LOOKOUT.z) <= LOOKOUT_DECK.half) {
    return LOOKOUT_DECK.top;
  }
  if (x >= LOOKOUT_DECK.stairX0 && x < LOOKOUT_DECK.stairX1 && Math.abs(z - LOOKOUT.z) <= LOOKOUT_DECK.stairHalf) {
    const t = (x - LOOKOUT_DECK.stairX0) / (LOOKOUT_DECK.stairX1 - LOOKOUT_DECK.stairX0);
    return 0.35 + t * (LOOKOUT_DECK.top - 0.35);
  }
  return null;
}
// market stalls along Market Street's north sidewalk
export const MARKET_STALLS = [24, 44, 64, 84, 104, 128, 148, 168, 188];
// Power poles as single-source data (audit H9): town.js builds the
// poles + sagging wires from these rows and townBlockers() collides
// the same coordinates. The rows start at different x (Main 17,
// Market 24); when the blocker loop hand-copied one start for both,
// Market Street's blockers sat 7 m west of the visual poles —
// walk-through poles and invisible walls.
export const POWER_POLE_ROWS = [
  { z: MAIN_Z - 6.9, xs: Array.from({ length: 19 }, (_, i) => 17 + i * 13) }, // 17..251
  { z: MARKET_Z + 6.9, xs: Array.from({ length: 18 }, (_, i) => 24 + i * 13) }, // 24..245
];
export const POWER_POLES = POWER_POLE_ROWS.flatMap(({ z, xs }) => xs.map((x) => ({ x, z })));
// half-widths of the carriageways and how far building fronts sit
// from the street centre line (road + sidewalk + planting strip)
export const MAIN_HALF = 4.2;
export const CROSS_HALF = 3.6;
export const ELM_HALF = 3.6;
export const MARKET_HALF = 4.2;
export const MAIN_FRONT = 7.2;
export const CROSS_FRONT = 6.6;
export const ELM_FRONT = 6.6;
export const MARKET_FRONT = 7.2;

// the carriageways as rectangles, for tree/signpost clearance tests
export function roadRects() {
  return [
    { x0: TOWN_X0, x1: TOWN_X1, z0: MAIN_Z - MAIN_HALF, z1: MAIN_Z + MAIN_HALF },
    { x0: 14, x1: 256, z0: ELM_Z - ELM_HALF, z1: ELM_Z + ELM_HALF },
    { x0: 14, x1: 256, z0: MARKET_Z - MARKET_HALF, z1: MARKET_Z + MARKET_HALF },
    ...CROSS.filter((cx) => cx !== 230 && cx !== 134).map((cx) => ({ x0: cx - CROSS_HALF, x1: cx + CROSS_HALF, z0: 12, z1: 110 })),
    // the x=134 cross street gives way to the grand library and its
    // courtyard between Main Street and Elm Avenue (centre of town)
    { x0: 134 - CROSS_HALF, x1: 134 + CROSS_HALF, z0: 12, z1: MAIN_Z + MAIN_HALF },
    { x0: 134 - CROSS_HALF, x1: 134 + CROSS_HALF, z0: ELM_Z - ELM_HALF, z1: 110 },
    // the x=230 cross street gives way to Centennial Park between
    // Elm Avenue and Market Street
    { x0: 230 - CROSS_HALF, x1: 230 + CROSS_HALF, z0: 12, z1: ELM_Z + ELM_HALF },
    { x0: 230 - CROSS_HALF, x1: 230 + CROSS_HALF, z0: MARKET_Z - MARKET_HALF, z1: 110 },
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
    { x0: 116.5, x1: 151.5, z0: 34.8, z1: 64.4 }, // grand library + courtyard, centre of town
    { ...PARK }, // Centennial Park: green, paths and pond, no wild trees
  ];
}

// The built town as one keep-out rectangle for wild scatter: apron,
// buildings, sidewalks and streets together. Street trees planted by
// townTrees() are exempt by design (planting strip); everything wild
// stays outside, canopy included, so no trunk or crown overhangs a
// street. Margins: west edge clears Main Street's start (x=6) by a
// canopy, south edge clears the cross streets' ends (z=110) and the
// south back row, east edge clears Main Street's end (x=236).
export const TOWN_CLEAR = { x0: 3, x1: 264, z0: 8, z1: 122 };
export function clearOfTown(x, z, rad = 0) {
  const dx = Math.max(TOWN_CLEAR.x0 - x, 0, x - TOWN_CLEAR.x1);
  const dz = Math.max(TOWN_CLEAR.z0 - z, 0, z - TOWN_CLEAR.z1);
  return Math.hypot(dx, dz) > rad;
}

// Noodle's three shops stand on scattered town lots (Dec 23 late);
// shops.js builds them, so the generic rows reserve their ground.
// Footprint plus a breathing margin, in world axes (all three face
// a cardinal direction).
export const SHOP_LOTS = Object.entries(SHOPS).map(([id, shop]) => ({
  id, cx: shop.at[0], cz: shop.at[1], w: SHOP_DIM.w + 1.6, d: SHOP_DIM.d + 2.6,
}));
export const onShopLot = (cx, cz, w, d) => SHOP_LOTS.some((lot) =>
  Math.abs(cx - lot.cx) < (w + lot.w) / 2 && Math.abs(cz - lot.cz) < (d + lot.d) / 2);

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
  // streets, two deep on each side, spaced wider than before.
  // OLD_CROSS only: the new cross streets get their rows from the
  // expansion stream below, so the old core never reshuffles.
  for (const cx of OLD_CROSS) {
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
    // the grand library's centre-of-town lot (Dec 24) is reserved;
    // filtering here, after generation, keeps the seeded stream —
    // and every other building in the old core — exactly as it was.
    // (Its first west-block lot is a town row again: Winterpeg
    // Books and the north-side houses stand there once more.)
    if (onLibraryLot(s.cx, s.cz, s.w, s.d)) continue;
    const clash = kept.some((k) => Math.abs(s.cx - k.cx) < (s.w + k.w) / 2 + 0.55
      && Math.abs(s.cz - k.cz) < (s.d + k.d) / 2 + 0.55);
    if (!clash) kept.push(s);
  }
  return [...kept, ...newDistricts(kept)];
}

// The Dec 23 expansion districts, from their own seeded stream: the
// east residential end of Main Street, Elm Avenue and Market Street
// to the south, and the back rows behind them. Named places stand at
// exact lots first and the generic rows step around them (and around
// every cross street) the same way the old Main Street rows do.
const NAMED_NEW = [
  { x: 142, street: MAIN_Z, front: MAIN_FRONT, side: -1, sign: 'WILLOW DINER', floors: 2, w: 8.4, d: 7.0, shop: true, kind: 'diner' },
  { x: 170, street: MAIN_Z, front: MAIN_FRONT, side: 1, sign: 'NORTH STAR GROCERY', floors: 2, w: 9.0, d: 7.6, shop: true, kind: 'grocery' },
  { x: 218, street: MAIN_Z, front: MAIN_FRONT, side: 1, sign: 'MAPLE APARTMENTS', floors: 4, w: 10.5, d: 8.0, shop: false, kind: 'apartments' },
  { x: 220, street: MAIN_Z, front: MAIN_FRONT, side: -1, sign: 'WINTERPEG CHAPEL', floors: 1, w: 7.2, d: 7.0, shop: false, kind: 'chapel', roof: 'pitched' },
  { x: 29, street: MARKET_Z, front: MARKET_FRONT, side: -1, sign: 'ELM & IRON WORKSHOPS', floors: 1, w: 9.0, d: 7.0, shop: false, kind: 'workshop', roof: 'flat' },
  { x: 52, street: MARKET_Z, front: MARKET_FRONT, side: -1, sign: 'WINTERPEG SCHOOL', floors: 2, w: 11.0, d: 8.0, shop: false, kind: 'school' },
  { x: 74, street: MARKET_Z, front: MARKET_FRONT, side: 1, sign: 'COMMUNITY HALL', floors: 2, w: 9.6, d: 7.6, shop: false, kind: 'hall' },
  { x: 121, street: MARKET_Z, front: MARKET_FRONT, side: 1, sign: 'WINTERPEG ARENA', floors: 2, w: 13.0, d: 9.0, shop: false, kind: 'arena', roof: 'gable' },
];

function newDistricts(existing) {
  const r = rng(20261223);
  const between = (a, b) => a + (b - a) * r();
  const pick = (list) => list[Math.floor(r() * list.length)];
  const out = [];
  let lastTone = -1;
  const dress = (s) => {
    s.roof = s.roof ?? (s.house ? pick(['pitched', 'gable', 'hip'])
      : s.kind === 'workshop' ? pick(['flat', 'flat', 'pitched']) : pick(ROOFS));
    // never the same wall tone as the neighbour just placed
    s.tone = (lastTone + 1 + Math.floor(r() * 10)) % 12;
    lastTone = s.tone;
    return s;
  };
  const place = (s) => {
    const clash = onShopLot(s.cx, s.cz, s.w, s.d) || onLibraryLot(s.cx, s.cz, s.w, s.d)
      || [...existing, ...out].some((k) => Math.abs(s.cx - k.cx) < (s.w + k.w) / 2 + 0.55
      && Math.abs(s.cz - k.cz) < (s.d + k.d) / 2 + 0.55);
    if (!clash) out.push(dress(s));
    return !clash;
  };

  for (const n of NAMED_NEW) {
    const setback = between(0.1, 0.6);
    place({
      cx: n.x, cz: n.street + n.side * (n.front + setback + n.d / 2),
      w: n.w, d: n.d, face: -n.side, axis: 'z', floors: n.floors,
      shop: n.shop, sign: n.sign, cinema: false, house: false,
      kind: n.kind, roof: n.roof ?? null, setback,
      street: n.street, side: n.side, front: n.front,
    });
  }

  // one generic row fronting an east-west street. kindMix decides
  // house / shop / workshop per lot; yards (lawn + picket fence) go
  // to houses where yard is set, with a deeper setback to hold them.
  const row = ({ x0, x1, street, side, front, houseP, shopP, yard = false, gap = [1.1, 1.9] }) => {
    let x = x0 + between(0, 1.4);
    while (x < x1 - 4.4) {
      const w = between(4.2, 6.4);
      const cx = x + w / 2;
      const cross = CROSS.find((c) => Math.abs(cx - c) < w / 2 + 5.6);
      if (cross !== undefined) { x = cross + 5.7; continue; }
      const namedLot = NAMED_NEW.find((n) => n.street === street && n.side === side
        && x < n.x + n.w / 2 + 1.1 && x + w > n.x - n.w / 2 - 1.1);
      if (namedLot) { x = namedLot.x + namedLot.w / 2 + between(1.2, 2.0); continue; }
      // the lookout platform keeps its lot on Market Street's south side
      if (street === MARKET_Z && side === 1 && x < LOOKOUT.x + 9 && x + w > LOOKOUT.x - 9.5) {
        x = LOOKOUT.x + 9.1; continue;
      }
      if (cx + w / 2 > x1) break;
      const roll = r();
      const house = roll < houseP;
      const shop = !house && roll < houseP + shopP;
      const kind = house ? 'house' : shop ? 'shop' : 'workshop';
      const d = house ? between(4.4, 5.8) : between(5.6, 7.4);
      const hasYard = house && yard;
      const setback = hasYard ? between(1.4, 2.8) : between(0, 1.6);
      const floors = house ? (r() < 0.55 ? 1 : 2)
        : kind === 'workshop' ? (r() < 0.6 ? 1 : 2)
          : (r() < 0.5 ? 2 : r() < 0.8 ? 3 : 1);
      place({
        cx, cz: street + side * (front + setback + d / 2), w, d,
        face: -side, axis: 'z', floors, shop, sign: null, cinema: false,
        house, kind, yard: hasYard, setback, street, side, front,
      });
      x += w + between(gap[0], gap[1]);
    }
  };

  // a back row of houses on a garden lane, facing the given way
  const backRow = ({ x0, x1, cz, face, yard = false }) => {
    let x = x0 + between(0, 2);
    while (x < x1 - 4.4) {
      const w = between(4.4, 5.9);
      const cx = x + w / 2;
      const cross = CROSS.find((c) => Math.abs(cx - c) < w / 2 + 5.2);
      if (cross !== undefined) { x = cross + 5.3; continue; }
      if (cx + w / 2 > x1) break;
      const d = between(4.2, 5.4);
      place({
        cx, cz: cz + between(-0.8, 0.8), w, d, face, axis: 'z',
        floors: r() < 0.55 ? 1 : 2, shop: false, sign: null, cinema: false,
        house: true, kind: 'house', yard, setback: between(0, 1.2),
        street: null, side: -face, front: null,
      });
      x += w + between(1.7, 3.0);
    }
  };

  // east residential: Main Street east of the old core, houses with
  // yards and fences among a few shops, both sides
  row({ x0: 127, x1: 255, street: MAIN_Z, side: -1, front: MAIN_FRONT, houseP: 0.66, shopP: 0.34, yard: true });
  row({ x0: 127, x1: 255, street: MAIN_Z, side: 1, front: MAIN_FRONT, houseP: 0.66, shopP: 0.34, yard: true });
  backRow({ x0: 129, x1: 254, cz: 12.6, face: 1 }); // north back row, east
  backRow({ x0: 129, x1: 254, cz: 50.5, face: 1, yard: true }); // garden-lane row between Main and Elm, east
  // Elm Avenue: houses south of the old core and east, yards east;
  // the south row pauses for Centennial Park and resumes beyond it
  row({ x0: 127, x1: 255, street: ELM_Z, side: -1, front: ELM_FRONT, houseP: 0.85, shopP: 0.15, yard: true });
  row({ x0: 16, x1: 207, street: ELM_Z, side: 1, front: ELM_FRONT, houseP: 0.8, shopP: 0.2, yard: true });
  row({ x0: 238, x1: 255, street: ELM_Z, side: 1, front: ELM_FRONT, houseP: 0.85, shopP: 0.15, yard: true });
  // Market Street: workshops and shops, stalls on the north sidewalk
  row({ x0: 16, x1: 207, street: MARKET_Z, side: -1, front: MARKET_FRONT, houseP: 0.12, shopP: 0.43, gap: [1.2, 2.0] });
  row({ x0: 238, x1: 255, street: MARKET_Z, side: -1, front: MARKET_FRONT, houseP: 0.3, shopP: 0.4, gap: [1.2, 2.0] });
  row({ x0: 16, x1: 255, street: MARKET_Z, side: 1, front: MARKET_FRONT, houseP: 0.12, shopP: 0.43, gap: [1.2, 2.0] });
  backRow({ x0: 24, x1: 204, cz: 81.6, face: 1 }); // lane houses in the Elm/Market block interiors
  backRow({ x0: 20, x1: 252, cz: 114.6, face: -1 }); // south back row
  return out;
}

// a yard house's front fence line (with a gate gap at the middle),
// shared by town.js which draws it and townBlockers which collides
export function yardFence(s) {
  if (!s.yard) return null;
  const z = s.street != null
    ? s.street + s.side * (s.front + 0.15)
    : s.cz + s.face * (s.d / 2 + 1.9);
  return { z, x0: s.cx - s.w / 2 - 0.6, x1: s.cx + s.w / 2 + 0.6, gateHalf: 0.55 };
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
  const spots = [[44, 24.2], [56, 24.2], [48, 35.6], [94, 35.8],
    [142, 24.2], [170, 35.8], [194, 24.2], [218, 35.8], [220, 24.2],
    [52, 90.4], [74, 101.6], [121, 101.6], [223, 74.8], [212.5, 81],
    [194, 24.2], [98, 90.4], [150, 73.2], [134, 63]]; // shops' fronts + library walkway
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
    if (x > LIBRARY_LOT.x0 - rad && x < LIBRARY_LOT.x1 + rad
      && z > LIBRARY_LOT.z0 - rad && z < LIBRARY_LOT.z1 + rad) return false;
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
  for (const cx of OLD_CROSS) {
    for (const side of [-1, 1]) {
      for (let z = 16; z < 54; z += between(8, 11)) {
        if (Math.abs(z - MAIN_Z) < 8.4) continue;
        if (cx === 86 && side === -1 && z > 34) continue; // plaza edge
        plant(cx + side * 5.85, z + between(-1, 1), between(0.75, 1.02));
      }
    }
  }
  plant(70.5, 38.4, 1.2); // clear of the plaza signpost blades plant(80, 50.5, 1.15); plant(66, 50.5, 1.0); plant(82.5, 43, 1.05);

  // the expansion districts, planted from their own stream so the
  // old town's trees stand exactly where they did. Same rule: whole
  // canopy clear of every carriageway, plus clear of signposts,
  // market stalls and the skating pond.
  const r2 = rng(31337);
  const between2 = (a, b) => a + r2() * (b - a);
  const plantNew = (x, z, s) => {
    const rad = 1.15 * s;
    if (!clear(x, z, rad)) return;
    if (SIGNPOSTS.some((p) => Math.hypot(x - p.x, z - p.z) < rad + 2.2)) return;
    if (MARKET_STALLS.some((sx) => Math.abs(x - sx) < 2.6 && Math.abs(z - 90.7) < 2.4)) return;
    const pondD = ((x - POND.x) / (POND.rx + rad)) ** 2 + ((z - POND.z) / (POND.rz + rad)) ** 2;
    if (pondD < 1) return;
    trees.push({ x, z, s, r: rad });
  };
  // Main Street east, both planting strips
  for (let x = 126; x < 254; x += between2(7, 10.5)) {
    if (CROSS.some((cx) => Math.abs(cx - x) < 5.6)) continue;
    plantNew(x, MAIN_Z - 6.35, between2(0.8, 1.12));
    if (r2() < 0.85) plantNew(x + between2(-2.4, 2.4), MAIN_Z + 6.35, between2(0.8, 1.08));
  }
  // Elm Avenue and Market Street planting strips
  for (let x = 19; x < 254; x += between2(8, 11.5)) {
    if (CROSS.some((cx) => Math.abs(cx - x) < 5.6)) continue;
    plantNew(x, ELM_Z - 4.9, between2(0.7, 0.9));
    if (!(x > PARK.x0 - 3 && x < PARK.x1 + 3)) plantNew(x + between2(-2, 2), ELM_Z + 4.9, between2(0.7, 0.9));
    plantNew(x + between2(-2, 2), MARKET_Z - 5.7, between2(0.72, 0.95));
    plantNew(x, MARKET_Z + 5.7, between2(0.72, 0.95));
  }
  // cross streets south of Main, and the new ones north of it too
  for (const cx of CROSS) {
    for (const side of [-1, 1]) {
      for (let z = 15; z < 107; z += between2(9, 12.5)) {
        if (Math.abs(z - MAIN_Z) < 8.4 || Math.abs(z - ELM_Z) < 7.2 || Math.abs(z - MARKET_Z) < 7.8) continue;
        if (cx <= 110 && z < 56) continue; // the old core already planted these
        const x = cx + side * 5.85;
        if (x > PARK.x0 - 1 && x < PARK.x1 + 1 && z > PARK.z0 - 1 && z < PARK.z1 + 1) continue;
        plantNew(x, z + between2(-1, 1), between2(0.72, 0.98));
      }
    }
  }
  // Centennial Park shade trees, clear of pond and paths
  for (const [x, z, s] of [[214, 74.6, 1.15], [231.5, 74.8, 1.05], [214, 87.6, 1.1],
    [231.5, 87.4, 1.2], [218, 87.8, 0.95], [228, 74.4, 0.9]]) plantNew(x, z, s);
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
      { text: 'Home & Meadow', dir: [-1, -0.25] },
      { text: 'Main Street', dir: [1, 0] },
      { text: 'Public Library', dir: [1, 0.55] }, // centre of town, off Elm Avenue
      { text: 'Hotel Winterpeg', dir: [1, 0.05] },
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
      { text: 'Clock Tower', dir: [1, -0.05] },
      { text: 'Main Street', dir: [0.1, -1] },
      { text: 'Public Library', dir: [1, 0.45] },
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
  {
    x: 126.5, z: 35.9, // where the old core meets the east end
    blades: [
      { text: 'Willow Diner', dir: [1, -0.35] },
      { text: 'North Star Grocery', dir: [1, 0.1] },
      { text: 'Public Library', dir: [0.35, 1] },
      { text: 'Plaza & Fountain', dir: [-1, 0.3] },
    ],
  },
  {
    x: 177.5, z: 24.4, // east Main Street, before the hardware corner
    blades: [
      { text: 'Timber & Tack', dir: [1, -0.1] },
      { text: 'Centennial Park', dir: [0.85, 0.75] },
      { text: 'Winterpeg Chapel', dir: [1, -0.25] },
      { text: "Mabel's Café", dir: [-1, 0.05] },
    ],
  },
  {
    x: 81.5, z: 90.3, // Market Street by the hall corner
    blades: [
      { text: 'Community Hall', dir: [-0.5, 0.85] },
      { text: 'Seed & Soil', dir: [1, -0.05] },
      { text: 'Winterpeg School', dir: [-1, -0.1] },
      { text: 'Main Street', dir: [0.15, -1] },
    ],
  },
  {
    x: 210.5, z: 101.7, // Market Street at the park's south-west corner
    blades: [
      { text: 'Centennial Park', dir: [0.7, -0.85] },
      { text: 'Skating Pond', dir: [0.85, -0.7] },
      { text: 'East Lookout', dir: [1, 0.2] },
      { text: 'Winterpeg Arena', dir: [-1, -0.05] },
    ],
  },
  {
    x: 129.5, z: 63.1, // Elm Avenue, where the south town begins
    blades: [
      { text: 'Public Library', dir: [0.15, -1] },
      { text: 'Willow Diner', dir: [0.5, -1] },
      { text: 'Ink & Paper', dir: [1, 0.35] },
      { text: 'Plaza & Fountain', dir: [-0.85, -0.6] },
    ],
  },
];


// Street-name signs at EVERY intersection (2026-12-29, user: signs
// were "wacky", each corner needs a clear sign pointed correctly).
// Cross streets were unnamed; they get winter-tree lane names west
// to east. One post on the south-east sidewalk corner of each
// crossing, two perpendicular blades: the avenue blade runs along
// its avenue (readable from the cross street), the lane blade runs
// along its lane (readable from the avenue). Blades are centred on
// the post and lettered on both faces, so no face is mirrored and
// neither blade falsely points one way along a two-way street.
export const CROSS_STREET_NAMES = {
  38: 'BIRCH LANE', 62: 'PINE LANE', 86: 'CEDAR LANE', 110: 'MAPLE LANE',
  134: 'LIBRARY LANE', 158: 'SPRUCE LANE', 182: 'JUNIPER LANE',
  206: 'WILLOW LANE', 230: 'PARK LANE',
};
export const AVENUES = [
  { name: 'MAIN STREET', z: MAIN_Z, half: MAIN_HALF },
  { name: 'ELM AVENUE', z: ELM_Z, half: ELM_HALF },
  { name: 'MARKET STREET', z: MARKET_Z, half: MARKET_HALF },
];
export const STREET_SIGNS = AVENUES.flatMap((av) => CROSS.map((cx) => ({
  x: cx + CROSS_HALF + 1.1, // south-east corner, on the sidewalk
  z: av.z + av.half + 1.1, // clear of both carriageways and fronts
  avenue: av.name, lane: CROSS_STREET_NAMES[cx], cx, avenueZ: av.z,
})));

// axis-aligned solid boxes for the camera, in interiors.js terms
export function townBlockers() {
  // café/bakery are enterable (Phase 1): their wall/furniture
  // boxes come from townLifeData.venueBlockers via interiors.js,
  // not one solid building box here
  const boxes = townLayout().filter((s) => s.sign !== "MABEL'S CAFÉ" && s.sign !== 'THE DAILY CRUMB').map((s) => ({
    x0: s.cx - s.w / 2 - 0.12, x1: s.cx + s.w / 2 + 0.12,
    y0: 0, y1: s.floors * 2.5 + 2.8,
    z0: s.cz - s.d / 2 - 0.12, z1: s.cz + s.d / 2 + 0.12,
  }));
  boxes.push({ x0: 81.8, x1: 86.2, y0: 0, y1: 17.4, z0: 36.8, z1: 41.2 }); // clock tower
  boxes.push({ x0: 153, x1: 159, y0: 0, y1: 12.3, z0: 41, z1: 47 }); // water tower
  boxes.push({ x0: 71.4, x1: 76.6, y0: 0, y1: 2.0, z0: 41.4, z1: 46.6 }); // fountain
  for (const t of townTrees()) {
    boxes.push({ x0: t.x - 1.15 * t.s, x1: t.x + 1.15 * t.s, y0: 1.9 * t.s, y1: 5.6 * t.s, z0: t.z - 1.15 * t.s, z1: t.z + 1.15 * t.s }); // canopy
    boxes.push({ x0: t.x - 0.22, x1: t.x + 0.22, y0: 0, y1: 2.2 * t.s, z0: t.z - 0.22, z1: t.z + 0.22 }); // trunk
  }
  for (const p of SIGNPOSTS) {
    boxes.push({ x0: p.x - 0.18, x1: p.x + 0.18, y0: 0, y1: 3.9, z0: p.z - 0.18, z1: p.z + 0.18 }); // signpost
  }
  for (const p of STREET_SIGNS) {
    boxes.push({ name: 'street sign', x0: p.x - 0.16, x1: p.x + 0.16, y0: 0, y1: 3.6, z0: p.z - 0.16, z1: p.z + 0.16 });
  }
  // the skating pond, the lookout platform, the market stalls and
  // the park entrance sign are solid too
  boxes.push({ x0: POND.x - POND.rx, x1: POND.x + POND.rx, y0: 0, y1: 0.55, z0: POND.z - POND.rz, z1: POND.z + POND.rz });
  boxes.push({ x0: LOOKOUT.x - 3.5, x1: LOOKOUT.x + 3.5, y0: 0, y1: 4.6, z0: LOOKOUT.z - 3.5, z1: LOOKOUT.z + 3.5 });
  boxes.push({ x0: LOOKOUT.x - 7.7, x1: LOOKOUT.x - 3.5, y0: 0, y1: 4.4, z0: LOOKOUT.z - 1.3, z1: LOOKOUT.z + 1.3 }); // its stairs
  // deck railings (north, south, east; west is the stair opening) so
  // a visitor on the deck can't walk off the edge
  boxes.push({ x0: LOOKOUT.x - 3.6, x1: LOOKOUT.x + 3.6, y0: 4.7, y1: 5.8, z0: LOOKOUT.z - 3.65, z1: LOOKOUT.z - 3.4 });
  boxes.push({ x0: LOOKOUT.x - 3.6, x1: LOOKOUT.x + 3.6, y0: 4.7, y1: 5.8, z0: LOOKOUT.z + 3.4, z1: LOOKOUT.z + 3.65 });
  boxes.push({ x0: LOOKOUT.x + 3.4, x1: LOOKOUT.x + 3.65, y0: 4.7, y1: 5.8, z0: LOOKOUT.z - 3.6, z1: LOOKOUT.z + 3.6 });
  for (const sx of MARKET_STALLS) {
    boxes.push({ x0: sx - 1.7, x1: sx + 1.7, y0: 0, y1: 2.5, z0: MARKET_Z - 6.1, z1: MARKET_Z - 4.5 });
  }
  boxes.push({ x0: 210.7, x1: 213.3, y0: 0, y1: 2.6, z0: 75.2, z1: 75.7 }); // park sign
  // yard fences, with the gate gap left walkable
  for (const s of townLayout()) {
    const f = yardFence(s);
    if (!f) continue;
    boxes.push({ x0: f.x0, x1: s.cx - f.gateHalf, y0: 0, y1: 1.0, z0: f.z - 0.09, z1: f.z + 0.09 });
    boxes.push({ x0: s.cx + f.gateHalf, x1: f.x1, y0: 0, y1: 1.0, z0: f.z - 0.09, z1: f.z + 0.09 });
  }
  // street lamps, power poles and parked cars (Dec 25: Noodle's
  // runtime collision; poles are single-source POWER_POLES above,
  // lamps/cars still mirror town.js's lists)
  const lampAt = [];
  for (let x = 12; x < 254; x += 11) { lampAt.push([x, MAIN_Z - 6.7]); lampAt.push([x + 5.5, MAIN_Z + 6.7]); }
  for (let x = 20; x < 254; x += 13) {
    lampAt.push([x, ELM_Z - 5.9]); lampAt.push([x + 6.5, ELM_Z + 5.9]);
    lampAt.push([x + 3, MARKET_Z - 6.6]); lampAt.push([x + 9.5, MARKET_Z + 6.6]);
  }
  for (const [lx, lz] of [[67, 38.5], [81, 38.5], [67, 49.5], [81, 49.5], [74, 37.8],
    [212, 73.4], [232, 73.4], [212, 88.6], [232, 88.6], [222, 73.2]]) lampAt.push([lx, lz]);
  for (const [lx, lz] of lampAt) {
    boxes.push({ name: 'street lamp', x0: lx - 0.11, x1: lx + 0.11, y0: 0, y1: 3.4, z0: lz - 0.11, z1: lz + 0.11 });
  }
  for (const { x, z } of POWER_POLES) {
    boxes.push({ name: 'power pole', x0: x - 0.16, x1: x + 0.16, y0: 0, y1: 6.4, z0: z - 0.16, z1: z + 0.16 });
  }
  const cars = [
    [18, 26.9, 0], [31, 33.1, Math.PI], [52, 26.9, 0], [68, 33.1, Math.PI], [92, 26.9, 0], [108, 33.1, Math.PI],
    [35.6, 44, Math.PI / 2], [146, 26.9, 0], [174, 33.1, Math.PI], [198, 26.9, 0], [224, 33.1, Math.PI], [244, 26.9, 0],
    [44, ELM_Z - 2.6, 0], [96, ELM_Z + 2.6, Math.PI], [170, ELM_Z - 2.6, 0],
    [64, MARKET_Z + 3.1, Math.PI], [140, MARKET_Z - 3.1, 0], [196, MARKET_Z + 3.1, Math.PI],
  ];
  for (const [cx, cz, ry] of cars) {
    const alongX = Math.abs(Math.sin(ry)) < 0.5;
    const hw = alongX ? 2.1 : 0.95; const hd = alongX ? 0.95 : 2.1;
    boxes.push({ name: 'parked car', x0: cx - hw, x1: cx + hw, y0: 0, y1: 1.55, z0: cz - hd, z1: cz + hd });
  }
  return boxes;
}
