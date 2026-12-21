// Winterpeg's layout as pure data: where every building stands. Shared by
// town.js (which builds the meshes) and interiors.js (which keeps the
// camera out of the buildings), the same way shopData.js is shared.
// Deterministic: the same seed lays out the same town every load.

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

const NAMED = [
  { x: 44, side: -1, sign: "MABEL'S CAFÉ", floors: 2 },
  { x: 56, side: -1, sign: 'THE DAILY CRUMB', floors: 2 },
  { x: 48, side: 1, sign: 'STARLIGHT CINEMA', floors: 3, cinema: true },
  { x: 94, side: 1, sign: 'POST OFFICE', floors: 2 },
  { x: 20, side: -1, sign: 'WINTERPEG BOOKS', floors: 2 },
  { x: 70, side: -1, sign: 'PRAIRIE FLOWERS', floors: 1 },
  { x: 100, side: -1, sign: 'THE VELVET ANTLER', floors: 2 },
  { x: 24, side: 1, sign: 'HOTEL WINTERPEG', floors: 3 },
];

export function townLayout() {
  const r = rng(4242);
  const between = (a, b) => a + (b - a) * r();
  const specs = [];

  // Main Street rows, fronts just behind the sidewalks
  const blocks = [[13, 34], [42, 58], [66, 82], [90, 106], [114, 123]];
  for (const side of [-1, 1]) {
    const frontZ = MAIN_Z + side * 5.7;
    for (const [bx0, bx1] of blocks) {
      if (side === 1 && bx0 === 66) continue; // the plaza block stays open
      let x = bx0;
      while (x < bx1 - 4.5) {
        const w = between(5.5, 8.5);
        const cx = x + w / 2;
        const d = between(6.5, 9);
        const cz = frontZ + side * (d / 2);
        const mine = NAMED.find((n) => n.side === side && Math.abs(n.x - cx) < w / 2 + 1.5);
        specs.push({
          cx, cz, w, d, face: -side, axis: 'z',
          floors: mine?.floors ?? (r() < 0.4 ? 3 : 2),
          shop: r() < 0.75 || !!mine,
          sign: mine?.sign ?? null,
          cinema: !!mine?.cinema,
          house: false,
        });
        x += w + between(0.3, 0.9);
      }
    }
  }

  // cross-street rows: houses and smaller blocks facing the side streets,
  // two deep on each side so the blocks fill in behind Main Street
  for (const cx of CROSS) {
    for (const side of [-1, 1]) {
      for (const depth of [8, 15.5]) {
        for (let z = 13; z < 57; z += between(5.8, 7.2)) {
          if (Math.abs(z - MAIN_Z) < 7.5) continue;
          if (r() < 0.12) continue;
          const hx = cx + side * (depth + between(-0.8, 0.8));
          if (hx > 62 && hx < 86 && z > 34 && z < 55) continue; // the plaza stays open
          if (r() < 0.55) {
            specs.push({
              cx: hx, cz: z, w: between(4.6, 6), d: between(4.4, 5.4),
              floors: r() < 0.5 ? 1 : 2, face: -side, axis: 'x', shop: false, sign: null, cinema: false, house: true,
            });
          } else {
            specs.push({
              cx: hx, cz: z, w: between(5.2, 6.6), d: between(5.2, 6.8),
              floors: 2, face: -side, axis: 'x', shop: false, sign: null, cinema: false, house: false,
            });
          }
        }
      }
    }
  }

  // back rows of houses, south and north
  for (let x = 16; x < 120; x += between(5.5, 7.5)) {
    if (x > 62 && x < 88) continue;
    specs.push({
      cx: x, cz: 53 + between(-1.5, 1.5), w: between(4.6, 6.2), d: between(4.4, 5.6),
      floors: r() < 0.5 ? 1 : 2, face: -1, axis: 'z', shop: false, sign: null, cinema: false, house: true,
    });
  }
  for (let x = 18; x < 118; x += between(5.5, 7.5)) {
    specs.push({
      cx: x, cz: 13.5 + between(-1, 1), w: between(4.6, 6.2), d: between(4.4, 5.6),
      floors: r() < 0.5 ? 1 : 2, face: 1, axis: 'z', shop: false, sign: null, cinema: false, house: true,
    });
  }

  // rows can crowd each other at block corners; earlier rows (Main Street
  // first) keep their ground and later ones give way
  const kept = [];
  for (const s of specs) {
    const clash = kept.some((k) => Math.abs(s.cx - k.cx) < (s.w + k.w) / 2 + 0.3 && Math.abs(s.cz - k.cz) < (s.d + k.d) / 2 + 0.3);
    if (!clash) kept.push(s);
  }
  return kept;
}

// axis-aligned solid boxes for the camera, in interiors.js terms
// Street trees as data too, so the camera can be kept out of their
// canopies the same way it is kept out of buildings. Trees keep clear of
// the shop-window spots where Noodle stands to browse.
export function townTrees() {
  const r = rng(777);
  const between = (a, b) => a + r() * (b - a);
  const trees = [];
  const clearOfSpots = (x, z) => ![[44, 25.4], [56, 25.4], [48, 34.6], [94, 34.6]]
    .some(([sx, sz]) => Math.abs(x - sx) < 3.4 && Math.abs(z - sz) < 2);
  for (let x = 12; x < 122; x += between(7, 11)) {
    if (CROSS.some((cx) => Math.abs(cx - x) < 5)) continue;
    if (clearOfSpots(x, MAIN_Z - 4.6)) trees.push({ x, z: MAIN_Z - 4.6, s: between(0.8, 1.15) });
    const x2 = x + between(-2, 2);
    if (r() < 0.7 && clearOfSpots(x2, MAIN_Z + 4.6)) trees.push({ x: x2, z: MAIN_Z + 4.6, s: between(0.8, 1.1) });
  }
  for (const cx of CROSS) for (let z = 16; z < 54; z += between(9, 13)) {
    if (Math.abs(z - MAIN_Z) < 7) continue;
    trees.push({ x: cx - 3.8, z, s: between(0.75, 1.05) });
  }
  trees.push({ x: 68, z: 37.5, s: 1.2 }, { x: 80, z: 50.5, s: 1.15 }, { x: 65, z: 51, s: 1.0 });
  return trees;
}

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
  return boxes;
}
