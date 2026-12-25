// Christmas in Winterpeg (Dec 24, the user's call): the seasonal
// layer as pure data, shared by the page (christmas.js builds the
// meshes), the brain (mind/instinct notice the season) and the
// tests, the same way shopData.js and townLayout.js are shared.
//
// The window is Winnipeg calendar dates: decorations go up Dec 1
// and come down after Jan 2. Outside it, nothing here is built and
// the brain says nothing about it. ?season=christmas forces it on
// for verification; ?season=off forces it off.
import { SHOPS, SHOP_DIM, shopLocal } from './shopData.js?v=20261224r';
import { townLayout, MAIN_Z, ELM_Z, MARKET_Z, MARKET_STALLS, POND, CROSS, PARK } from './townLayout.js?v=20261224r';

// {month, day} in Winnipeg time (sky.js winnipegNow, brain time)
export function isChristmas({ month, day } = {}) {
  if (!month || !day) return false;
  return (month === 12 && day >= 1) || (month === 1 && day <= 2);
}

// which Christmas a date belongs to, for the once-a-season first
// sighting: Dec 2026 and Jan 2027 are the same season (2026)
export function christmasSeasonYear({ year, month, day } = {}) {
  if (!isChristmas({ month, day })) return null;
  return month === 1 ? year - 1 : year;
}

// the plaza tree: south-west of the fountain (74, 44), clear of the
// benches (70/78, 47.5), the planters (66/82, 39/49) and every
// street — the paving runs x 63-85, z 36-53
// Night glow (Dec 24 fix): bulbs rode the window-pane curve
// (0.12 + night*1.2, max 1.32) at 5.5cm radius — luminance ~1.0,
// barely at the bloom threshold (0.95), invisible across a street
// while big lamp globes glowed. Bulbs get their own curve: tasteful
// coloured glass by day, clearly bright after dark, plus additive
// halo points whose opacity follows the same night value.
export const BULB_R = 0.085; // string-light bulb radius (was 0.055)
export const bulbEmissive = (night) => 0.45 + night * 3.4; // 0.45 day -> 3.85 night
export const haloOpacity = (night) => night * 0.8;

export const CHRISTMAS_TREE = { x: 68.5, z: 50.5, height: 9.6, trunkR: 0.42 };
// where Noodle stands to look at it, east of the trunk facing west
export const TREE_SPOT = { x: 72.2, z: 50.5 };
export const TREE_VIEW = { x: 74, z: 38.6, face: [CHRISTMAS_TREE.x, CHRISTMAS_TREE.z] };

// solid only while the tree stands (main.js adds these in season)
export const christmasBlockers = () => [{
  x0: CHRISTMAS_TREE.x - CHRISTMAS_TREE.trunkR, x1: CHRISTMAS_TREE.x + CHRISTMAS_TREE.trunkR,
  y0: 0, y1: CHRISTMAS_TREE.height,
  z0: CHRISTMAS_TREE.z - CHRISTMAS_TREE.trunkR, z1: CHRISTMAS_TREE.z + CHRISTMAS_TREE.trunkR,
}];

// string-light spans across Main Street (pole to pole over the
// carriageway, sagging), plus the market row and the plaza corners
export const LIGHT_SPANS = [
  ...[20, 32, 44, 56, 68, 80, 92, 104, 116, 140, 164, 188, 212, 236]
    .map((x) => ({ a: [x, 5.6, MAIN_Z - 6.7], b: [x, 5.6, MAIN_Z + 6.7], sag: 0.85 })),
  ...MARKET_STALLS.map((x) => ({ a: [x - 1.7, 2.75, MARKET_Z - 5.3], b: [x + 1.7, 2.75, MARKET_Z - 5.3], sag: 0.28 })),
  { a: [67, 3.9, 38.5], b: [81, 3.9, 38.5], sag: 0.5 },
  { a: [67, 3.9, 49.5], b: [CHRISTMAS_TREE.x, 7.6, CHRISTMAS_TREE.z], sag: 0.4 },
  { a: [81, 3.9, 49.5], b: [CHRISTMAS_TREE.x, 7.6, CHRISTMAS_TREE.z], sag: 0.4 },
  // over the grand library courtyard, lamp to lamp across the walkway
  { a: [130.9, 3.3, 57], b: [137.1, 3.3, 57], sag: 0.35 },
  { a: [130.9, 3.3, 62], b: [137.1, 3.3, 62], sag: 0.35 },
  { a: [118.6, 3.3, 54.6], b: [130.9, 3.3, 57], sag: 0.4 },
  { a: [149.4, 3.3, 54.6], b: [137.1, 3.3, 57], sag: 0.4 },
  { a: [118.6, 3.3, 63.2], b: [130.9, 3.3, 62], sag: 0.35 },
  { a: [149.4, 3.3, 63.2], b: [137.1, 3.3, 62], sag: 0.35 },
];

// Town-wide lights (Dec 24, later the same day): string lights
// strung across EVERY street in Winterpeg, so after dark the whole
// town glows — Main Street end to end, Elm Avenue, Market Street,
// every cross street, and the Centennial Park paths. Spans hang at
// 5.4 m (sagging to ~4.6 m: clear of doors, signs, Noodle and the
// visitor), pole to pole across each carriageway. Each span is
// tagged with its street so tests can prove no street was missed.
export const TOWN_LIGHT_SPANS = (() => {
  const spans = [];
  const acrossEW = (street, z, half, x0, x1, step) => {
    for (let x = x0; x <= x1; x += step) {
      if (CROSS.some((cx) => Math.abs(cx - x) < 5)) continue; // not over intersections
      spans.push({ street, a: [x, 5.4, z - half], b: [x, 5.4, z + half], sag: 0.8 });
    }
  };
  acrossEW('Main Street', MAIN_Z, 6.7, 14, 252, 11);
  acrossEW('Elm Avenue', ELM_Z, 5.9, 20, 252, 11);
  acrossEW('Market Street', MARKET_Z, 6.6, 20, 252, 11);
  for (const cx of CROSS) {
    for (const z of [18, 48, 82, 110]) {
      if (cx === 230 && z === 82) continue; // Centennial Park, no street there
      if (cx === 134 && z === 48) continue; // library grounds, no street there
      spans.push({
        street: `Cross Street x=${cx}`,
        a: [cx - 5.9, 5.4, z], b: [cx + 5.9, 5.4, z], sag: 0.75,
      });
    }
  }
  // park paths: across the green, pond lanterns already ring the ice
  for (const [x, z] of [[214, 81], [218, 75.5], [228, 75.5], [218, 87], [228, 87], [232, 81]]) {
    spans.push({ street: 'Centennial Park', a: [x - 3.4, 4.6, z], b: [x + 3.4, 4.6, z], sag: 0.55 });
  }
  void PARK;
  return spans;
})();
export const LIGHT_STREETS = [...new Set(TOWN_LIGHT_SPANS.map((s) => s.street))];

// small lit trees in front yards across town (deterministic subset
// of yard houses, clear of their fences and gates)
export const YARD_TREES = (() => {
  const out = [];
  townLayout().forEach((s, i) => {
    if (!s.house || !s.yard || i % 4 !== 0) return;
    const front = s.street != null ? s.street + s.side * (s.front + 1.1) : s.cz + s.face * (s.d / 2 + 1.2);
    out.push([s.cx + s.w / 2 + 0.9, front]);
  });
  return out.slice(0, 26);
})();

// lamp posts that get a garland bow (same rows town.js plants:
// Main/Elm/Market strips, every other lamp so it stays tasteful)
export const BOW_LAMPS = (() => {
  const out = [];
  for (let x = 12, i = 0; x < 254; x += 11, i += 1) {
    if (i % 2 === 0) out.push([x, MAIN_Z - 6.7]);
    if (i % 2 === 1) out.push([x + 5.5, MAIN_Z + 6.7]);
  }
  for (let x = 20, i = 0; x < 254; x += 13, i += 1) {
    if (i % 2 === 0) { out.push([x, ELM_Z - 5.9]); out.push([x + 3, MARKET_Z - 6.6]); }
    if (i % 2 === 1) { out.push([x + 6.5, ELM_Z + 5.9]); out.push([x + 9.5, MARKET_Z + 6.6]); }
  }
  // the library courtyard lamps wear garland bows too
  out.push([130.9, 57], [137.1, 57], [130.9, 62], [137.1, 62],
    [118.6, 54.6], [149.4, 54.6], [118.6, 63.2], [149.4, 63.2]);
  return out;
})();

// wreaths: on the three shop doors (beside the opening, never over
// the OPEN sign), the café and bakery doors, and Noodle's cottage
// wall beside his door. face = unit vector the wreath looks along.
export const WREATHS = (() => {
  const out = [];
  for (const id of Object.keys(SHOPS)) {
    // door centre is local (SHOP_DIM.door.x, front); hang the wreath
    // on the wall just beside it, proud of the front face
    const [x, z] = shopLocal(id, SHOP_DIM.door.x - 0.95, SHOP_DIM.front + 0.14);
    out.push({ x, y: 1.62, z, face: SHOPS[id].face, r: 0.34, where: SHOPS[id].name });
  }
  const specs = townLayout();
  for (const sign of ["MABEL'S CAFÉ", 'THE DAILY CRUMB']) {
    const s = specs.find((b) => b.sign === sign);
    if (!s) continue;
    const front = s.cz + s.face * (s.d / 2);
    // town.js puts a shop door at -w/4 along the front
    out.push({ x: s.cx - s.w / 4, y: 1.45, z: front + s.face * 0.16, face: [0, s.face], r: 0.32, where: sign });
  }
  // the grand library's doors: a wreath each side of the portico
  out.push({ x: 131.9, y: 2.1, z: 53.35, face: [0, 1], r: 0.42, where: 'Winterpeg Public Library' });
  out.push({ x: 136.1, y: 2.1, z: 53.35, face: [0, 1], r: 0.42, where: 'Winterpeg Public Library' });
  // the cottage east wall, beside the doorway (house.js: door at
  // z -3.1..-1.4 on x~0.2, porch posts at x 1.28)
  out.push({ x: 0.34, y: 1.78, z: -3.55, face: [1, 0], r: 0.36, where: 'cottage' });
  return out;
})();

// window candles: a deterministic subset of town houses, one warm
// candle glow in a front window each
export const CANDLE_WINDOWS = (() => {
  const out = [];
  townLayout().forEach((s, i) => {
    if (!s.house || i % 3 !== 0) return;
    if (s.axis === 'z') {
      const front = s.cz + s.face * (s.d / 2);
      out.push({ x: s.cx - s.w / 4, y: 1.72, z: front + s.face * 0.1, face: [0, s.face] });
    } else {
      const front = s.cx + s.face * (s.w / 2);
      out.push({ x: front + s.face * 0.1, y: 1.72, z: s.cz - s.d / 4, face: [s.face, 0] });
    }
  });
  return out;
})();

// lanterns around the skating pond boards and small lit trees in
// Centennial Park (clear of the pond ellipse and the paths)
export const POND_LANTERNS = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 + 0.31;
  return [POND.x + Math.cos(a) * (POND.rx + 1.15), POND.z + Math.sin(a) * (POND.rz + 1.15)];
});
export const PARK_TREES = [[216.5, 76.5], [229.5, 76.2], [216.5, 85.8], [229.5, 85.5], [222.5, 88.3]];

// Noodle's cottage dressing: garland swag between the porch posts
// and a small tree inside by the east window (house.js coords)
export const COTTAGE = {
  garland: { a: [1.28, 2.62, -3.4], b: [1.28, 2.62, -1.1], sag: 0.34 },
  tree: { x: -1.15, z: -5.55, height: 1.9 },
  candle: { x: 0.02, y: 1.86, z: -5.65 },
};
