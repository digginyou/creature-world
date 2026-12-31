// Phase 3 seasonal + story-arc dressing, built the town's cheap
// way: a handful of merged vertex-coloured meshes, one group per
// season and one per arc prop, toggled by visibility. No per-frame
// work, Low halves the small scatter. Christmas dressing stays in
// christmas.js and is untouched; winter here is the non-Christmas
// snow/ice layer (snowbanks, snowman, skating markers), visible
// all winter including under the Christmas lights.
//
// Collision (audit H8): the solid props below are laid out from the
// prop tables in this file, and seasonalBlockers() derives their
// blocker boxes from the same tables, so a drawn prop and its
// blocker cannot drift apart. main.js must merge the blockers for
// the currently shown season/arc group into its collision world
// and rebuild that array whenever the shown group changes — see
// the wiring note on seasonalBlockers().
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lowDetail } from './kit.js?v=20261231a';
import { MARKET_STALLS, MARKET_Z, POND, PARK } from './townLayout.js?v=20261231a';
import { seasonForDate, arcView } from './phase3Data.js?v=20261231a';

const r = rng(325);
const pick = (list) => list[Math.floor(r() * list.length)];

function mergeAll(geos) {
  return mergeGeometries(geos.map((g) => {
    const out = g.index ? g.toNonIndexed() : g;
    out.deleteAttribute('uv');
    return out;
  }), false);
}
const _m = new THREE.Matrix4(); const _q = new THREE.Quaternion();
const _e = new THREE.Euler(); const _c = new THREE.Color();
function put(list, geo, hex, x, y, z, ry = 0, rx = 0, rz = 0) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(_m);
  _c.set(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  list.push(geo);
}
const box = (list, w, h, d, hex, x, y, z, ry = 0, rx = 0, rz = 0) =>
  put(list, new THREE.BoxGeometry(w, h, d), hex, x, y, z, ry, rx, rz);
const cyl = (list, rt, rb, h, hex, x, y, z, seg = 8) =>
  put(list, new THREE.CylinderGeometry(rt, rb, h, seg), hex, x, y, z);
const ball = (list, rad, hex, x, y, z, seg = 7) =>
  put(list, new THREE.SphereGeometry(rad, seg, Math.max(5, seg - 2)), hex, x, y, z);
const cone = (list, rad, h, hex, x, y, z, seg = 8) =>
  put(list, new THREE.ConeGeometry(rad, h, seg), hex, x, y, z);
const disc = (list, rad, hex, x, y, z, seg = 14) =>
  put(list, new THREE.CircleGeometry(rad, seg), hex, x, y, z, 0, -Math.PI / 2);

const STALL_Z = MARKET_Z - 5.3;
const scatter = (n) => Math.max(2, Math.round(n * (lowDetail() ? 0.5 : 1)));

// Solid-prop layout tables: the builders draw from these and
// seasonalBlockers() collides from these. Soft/flat dressing
// (puddles, crocus, lily pads, reeds, leaf piles, blankets,
// bunting overhead) deliberately has no blocker — it is walked
// over/through/under in the real world too. Props already inside
// an existing blocker (seed trays on the market stalls, skating
// cones on the pond) need no second box.
const SPRING_SHRUBS = [[64, 39], [84, 39], [64, 52], [84, 52]];
const SUMMER_PLANTERS = [[66, 39], [82, 39], [66, 52], [82, 52]];
const PICNICS = [[214, 74.5, 0xa84a4a], [231, 87, 0x4a5e8a], [218, 88.5, 0xc08a3e]]; // blanket + basket at x+0.6
const HAY_BALES = [[212.5, 87], [232, 74]];
// north-row centre bank sits east of the plaza entrance (x=74 is
// the plazaN nav node / entrance leg): at its old x=74 the bank
// swallowed the node, and with a real blocker Noodle would stick
// on its face forever instead of entering the plaza (H8)
const SNOWBANKS = [[64, 37.5], [77, 37.5], [84, 37.5], [64, 53.5], [84, 53.5]];
const SNOWMAN = { x: 215, z: 76 };
const ARC_BOARD = { x: 66, z: 44.6 }; // plaza notice board: book stack / lamp stand here
const SEED_BED_XS = [63, 65.2, 67.4];
const SEED_BED_Z = 56.5;
const FESTIVAL_STALL_XS = [68, 76, 84];
const FESTIVAL_STALL_Z = 40.5;
const HARVEST_CRATE_XS = [64.5, 66.1, 67.7];
const KINDNESS_PARCEL_XS = [63.5, 64.35, 65.2, 66.05, 66.9];

function springProps(solid, flat) {
  // meltwater puddles on plaza + market street, crocus dots in the
  // park, seed trays on the stalls, budding shrubs by the plaza
  for (const [x, z, rad] of [[70, 42, 1.6], [79, 47, 1.2], [66, 50, 0.9], [88, 91, 1.4], [48, 92, 1.1], [216, 76, 1.3]]) {
    disc(flat, rad, 0x7fa8c8, x, 0.07, z);
  }
  for (let i = 0; i < scatter(36); i += 1) {
    const x = PARK.x0 + 2 + r() * (PARK.x1 - PARK.x0 - 4);
    const z = PARK.z0 + 2 + r() * (PARK.z1 - PARK.z0 - 4);
    if (((x - POND.x) / (POND.rx + 1)) ** 2 + ((z - POND.z) / (POND.rz + 1)) ** 2 < 1) continue;
    ball(solid, 0.09, pick([0x9a6ec8, 0xe8e2cc, 0xd9a441]), x, 0.14, z, 5);
    cyl(solid, 0.02, 0.02, 0.16, 0x4a7a3a, x, 0.07, z, 5);
  }
  for (const sx of MARKET_STALLS) {
    box(solid, 1.6, 0.16, 0.7, 0x6a4a34, sx - 0.6, 1.0, STALL_Z + 0.2);
    for (let i = 0; i < scatter(6); i += 1) {
      ball(solid, 0.09, 0x7ab85e, sx - 1.25 + i * 0.26, 1.16, STALL_Z + 0.2, 5);
    }
  }
  for (const [x, z] of SPRING_SHRUBS) {
    cyl(solid, 0.05, 0.07, 0.7, 0x5a4230, x, 0.35, z, 6);
    ball(solid, 0.55, 0xa8c86a, x, 1.0, z, 7);
  }
}
function summerProps(solid, flat) {
  // parasols over the market stalls, lily pads + reeds on the open
  // pond, picnic blankets in the park, flower planters on the plaza
  for (const sx of MARKET_STALLS) {
    cyl(solid, 0.04, 0.04, 2.6, 0x6a4a34, sx + 1.9, 1.3, STALL_Z + 1.2, 6);
    cone(solid, 1.5, 0.5, pick([0xa84a4a, 0x4a7a6e, 0xc08a3e, 0xe8e2cc]), sx + 1.9, 2.75, STALL_Z + 1.2, 9);
  }
  for (let i = 0; i < scatter(14); i += 1) {
    const a = r() * Math.PI * 2; const f = 0.35 + r() * 0.55;
    disc(flat, 0.32 + r() * 0.25, 0x4a7a4e,
      POND.x + Math.cos(a) * POND.rx * f, 0.12, POND.z + Math.sin(a) * POND.rz * f, 9);
  }
  for (let i = 0; i < scatter(18); i += 1) {
    const a = (i / 18) * Math.PI * 2;
    const x = POND.x + Math.cos(a) * (POND.rx + 0.8);
    const z = POND.z + Math.sin(a) * (POND.rz + 0.8);
    cyl(solid, 0.025, 0.035, 1.1, 0x5e7a3e, x, 0.55, z, 5);
    cyl(solid, 0.06, 0.06, 0.34, 0x6a4a2c, x, 1.2, z, 6);
  }
  for (const [x, z, hex] of PICNICS) {
    box(solid, 2.2, 0.05, 1.6, hex, x, 0.06, z, r() * 0.6);
    box(solid, 0.55, 0.35, 0.4, 0x9a7a52, x + 0.6, 0.24, z);
  }
  for (const [x, z] of SUMMER_PLANTERS) {
    box(solid, 1.5, 0.5, 0.6, 0x8a6a4e, x, 0.25, z);
    for (let i = 0; i < scatter(7); i += 1) {
      ball(solid, 0.13, pick([0xc85a7a, 0xd9a441, 0xe8e2cc, 0x9a6ec8]), x - 0.6 + i * 0.2, 0.62, z, 5);
    }
  }
}
function autumnProps(solid, flat) {
  // leaf piles, pumpkin crates at the stalls, hay bales in the park
  for (const [x, z] of [[68, 41], [80, 50], [74, 54], [214, 75], [230, 86], [90, 91]]) {
    cone(solid, 1.1, 0.55, pick([0xc86a2c, 0xd98a3e, 0xa84a2c]), x, 0.26, z, 9);
    disc(flat, 1.7, 0xb87a3a, x, 0.06, z, 12);
  }
  for (const sx of MARKET_STALLS) {
    box(solid, 1.3, 0.55, 0.9, 0x9a7a52, sx - 0.8, 0.28, STALL_Z + 1.5);
    for (let i = 0; i < scatter(4); i += 1) {
      ball(solid, 0.26, pick([0xd97a2c, 0xc86a2c, 0xe2a44a]), sx - 1.25 + i * 0.34, 0.72, STALL_Z + 1.5, 7);
    }
  }
  for (const [x, z] of HAY_BALES) {
    put(solid, new THREE.CylinderGeometry(0.75, 0.75, 1.1, 10), 0xd9b86a, x, 0.75, z, 0, 0, Math.PI / 2);
  }
}
function winterProps(solid, flat) {
  // snowbanks along the plaza, a snowman in the park, skating
  // markers on the pond ice, frozen puddles (Christmas adds its own)
  for (const [x, z] of SNOWBANKS) {
    ball(solid, 1.15, 0xf1f4fa, x, 0.32, z, 8);
  }
  const sx = SNOWMAN.x; const sz = SNOWMAN.z;
  ball(solid, 0.62, 0xf6f8fc, sx, 0.55, sz, 9);
  ball(solid, 0.44, 0xf6f8fc, sx, 1.42, sz, 9);
  ball(solid, 0.3, 0xf6f8fc, sx, 2.05, sz, 9);
  cone(solid, 0.07, 0.42, 0xd97a2c, sx, 2.02, sz + 0.42, 6);
  for (const side of [-1, 1]) {
    put(solid, new THREE.CylinderGeometry(0.035, 0.045, 0.95, 5), 0x5a4230,
      sx + side * 0.62, 1.55, sz, 0, 0, side * 0.9);
  }
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    cone(solid, 0.22, 0.5, 0xa84a4a,
      POND.x + Math.cos(a) * POND.rx * 0.72, 0.32, POND.z + Math.sin(a) * POND.rz * 0.72, 7);
  }
  for (const [x, z, rad] of [[70, 42, 1.5], [88, 91, 1.3]]) disc(flat, rad, 0xdcebf4, x, 0.07, z);
}

// staged arc props: one small merged group per prop name, shown
// only while that chapter is the live one (notice-board line lives
// in the diary; this is the visible world change)
function arcProps(prop) {
  const solid = []; const flat = [];
  if (prop === 'seed-catalogue' || prop === 'book-stack') {
    box(solid, 0.9, 0.12, 0.65, 0x4a7a4e, ARC_BOARD.x, 1.32, ARC_BOARD.z, 0.2);
    box(solid, 0.8, 0.1, 0.58, 0xa84a4a, ARC_BOARD.x, 1.44, ARC_BOARD.z, -0.15);
    box(solid, 0.7, 0.1, 0.5, 0x4a5e8a, ARC_BOARD.x, 1.55, ARC_BOARD.z, 0.35);
  } else if (prop === 'seed-trays' || prop === 'green-shoots' || prop === 'garden-rows') {
    for (let i = 0; i < 3; i += 1) {
      box(solid, 1.7, 0.22, 0.8, 0x6a4a34, SEED_BED_XS[i], 0.14, SEED_BED_Z);
      for (let k = 0; k < scatter(6); k += 1) {
        ball(solid, prop === 'seed-trays' ? 0.07 : 0.13, 0x6ab85e, 62.4 + i * 2.2 + k * 0.26, 0.34, SEED_BED_Z, 5);
      }
    }
  } else if (prop === 'reading-lamp') {
    cyl(solid, 0.05, 0.07, 1.5, 0x3a3a3a, ARC_BOARD.x, 0.75, ARC_BOARD.z, 6);
    cone(solid, 0.42, 0.45, 0x2e6e4e, ARC_BOARD.x, 1.65, ARC_BOARD.z, 9);
    ball(solid, 0.13, 0xffd9a0, ARC_BOARD.x, 1.48, ARC_BOARD.z, 7);
  } else if (prop === 'bunting' || prop === 'festival-stalls') {
    for (let i = 0; i < scatter(16); i += 1) {
      const f = i / 15;
      const x = 62 + f * 24; const y = 4.1 - Math.sin(f * Math.PI) * 0.7;
      cone(solid, 0.3, 0.55, pick([0xa84a4a, 0xd9a441, 0x4a7a6e, 0x4a5e8a]), x, y, ARC_BOARD.z, 4);
    }
    if (prop === 'festival-stalls') {
      for (const sx of FESTIVAL_STALL_XS) {
        box(solid, 2.6, 0.8, 1.2, 0x8a6a4e, sx, 0.4, FESTIVAL_STALL_Z);
        box(solid, 3.0, 0.08, 1.7, pick([0xa84a4a, 0x4a7a6e, 0xc08a3e]), sx, 2.2, FESTIVAL_STALL_Z, 0, 0.14);
      }
    }
  } else if (prop === 'harvest-crates' || prop === 'harvest-loaves') {
    for (let i = 0; i < 3; i += 1) {
      box(solid, 1.25, 0.55, 0.9, 0x9a7a52, HARVEST_CRATE_XS[i], 0.28, ARC_BOARD.z);
      for (let k = 0; k < scatter(3); k += 1) {
        ball(solid, 0.24, prop === 'harvest-loaves' ? 0xd9a45e : 0xd97a2c, 64.2 + i * 1.6 + k * 0.34, 0.7, ARC_BOARD.z, 7);
      }
    }
  } else if (prop === 'kindness-parcels') {
    // fixed count on every tier (not scatter()): each drawn parcel
    // has a blocker, so Low must not draw fewer than it collides
    for (const px of KINDNESS_PARCEL_XS) {
      box(solid, 0.55, 0.4, 0.45, pick([0xa84a4a, 0x4a7a6e, 0xc08a3e, 0xe8e2cc]), px, 0.22, ARC_BOARD.z, r() * 0.5);
      box(solid, 0.58, 0.08, 0.12, 0xe8e2cc, px, 0.44, ARC_BOARD.z, r() * 0.5);
    }
  }
  return { solid, flat };
}
export const ARC_PROPS = ['seed-catalogue', 'seed-trays', 'garden-rows', 'green-shoots',
  'book-stack', 'reading-lamp', 'bunting', 'festival-stalls',
  'harvest-crates', 'harvest-loaves', 'kindness-parcels'];

// which season group is actually visible for a season state:
// shoulder periods show the outgoing season until the blend
// passes halfway (buildSeasonal.set and seasonalBlockers share
// this so the visible group and its blockers always agree)
const shownSeason = (season) => (season
  ? (season.shoulder && season.blend < 0.5 ? season.from : season.id)
  : null);

const propBox = (name, x, z, hx, hz, y0, y1) => ({
  name, x0: x - hx, x1: x + hx, y0, y1, z0: z - hz, z1: z + hz,
});
const SEASON_BLOCKERS = {
  spring: () => SPRING_SHRUBS.map(([x, z]) => propBox('budding shrub', x, z, 0.35, 0.35, 0, 1.5)),
  summer: () => [
    ...MARKET_STALLS.map((sx) => propBox('parasol pole', sx + 1.9, STALL_Z + 1.2, 0.09, 0.09, 0, 2.6)),
    ...SUMMER_PLANTERS.map(([x, z]) => propBox('flower planter', x, z, 0.75, 0.3, 0, 0.55)),
    ...PICNICS.map(([x, z]) => propBox('picnic basket', x + 0.6, z, 0.28, 0.2, 0, 0.42)),
  ],
  autumn: () => [
    ...MARKET_STALLS.map((sx) => propBox('pumpkin crate', sx - 0.8, STALL_Z + 1.5, 0.65, 0.45, 0, 0.85)),
    ...HAY_BALES.map(([x, z]) => propBox('hay bale', x, z, 0.55, 0.75, 0, 1.5)),
  ],
  winter: () => [
    ...SNOWBANKS.map(([x, z]) => propBox('snowbank', x, z, 0.8, 0.8, 0, 1.1)),
    propBox('snowman', SNOWMAN.x, SNOWMAN.z, 0.55, 0.55, 0, 2.3),
  ],
};
const ARC_BLOCKERS = {
  'seed-catalogue': () => [propBox('arc book stack', ARC_BOARD.x, ARC_BOARD.z, 0.45, 0.33, 1.25, 1.62)],
  'book-stack': () => ARC_BLOCKERS['seed-catalogue'](),
  'seed-trays': () => SEED_BED_XS.map((x) => propBox('seed bed', x, SEED_BED_Z, 0.85, 0.4, 0, 0.4)),
  'green-shoots': () => ARC_BLOCKERS['seed-trays'](),
  'garden-rows': () => ARC_BLOCKERS['seed-trays'](),
  'reading-lamp': () => [propBox('reading lamp', ARC_BOARD.x, ARC_BOARD.z, 0.15, 0.15, 0, 1.85)],
  bunting: () => [], // overhead at ~3.4-4.1 m: nothing to collide with
  'festival-stalls': () => FESTIVAL_STALL_XS.map((x) => propBox('festival stall', x, FESTIVAL_STALL_Z, 1.5, 0.85, 0, 2.35)),
  'harvest-crates': () => HARVEST_CRATE_XS.map((x) => propBox('harvest crate', x, ARC_BOARD.z, 0.625, 0.45, 0, 0.85)),
  'harvest-loaves': () => ARC_BLOCKERS['harvest-crates'](),
  'kindness-parcels': () => KINDNESS_PARCEL_XS.map((x) => propBox('kindness parcel', x, ARC_BOARD.z, 0.28, 0.23, 0, 0.48)),
};

// Blocker boxes for the seasonal + arc props currently shown
// (audit H8). Accepts, in order of preference:
//   seasonalBlockers(seasonal.set({...}))  // { shown, arcProp } — preferred
//   seasonalBlockers({ season: 'winter', arcProp: 'festival-stalls' })
//   seasonalBlockers({ clock, weather, world })  // same args as set()
//   seasonalBlockers('winter')
// Unknown/absent season or prop contributes no boxes.
//
// main.js wiring (integrator): keep the static set as baseBlockers,
// and rebuild the live array whenever the shown group changes —
// always a NEW array, never an in-place mutation, because
// collision.js caches its spatial grid by array identity:
//   import { buildSeasonal, seasonalBlockers } from './seasonal.js'; // + version query
//   const baseBlockers = [...BUILDINGS..., ...];  // today's blockers
//   let blockers = baseBlockers;
//   let seasonalKey = null;
//   const applySeasonal = (args) => {
//     const state = seasonal.set(args);
//     const key = `${state.shown}|${state.arcProp}`;
//     if (key !== seasonalKey) {
//       seasonalKey = key;
//       blockers = [...baseBlockers, ...seasonalBlockers(state)];
//     }
//   };
// Call applySeasonal({ clock: winnipegNow() }) right after
// buildSeasonal(...), and replace the seasonal.set({...}) call in
// refresh() with applySeasonal({...same args...}). The walker
// already reads blockers through () => blockers, and the visitor /
// Follow read the variable per frame, so all three pick up the
// rebuilt array with no other change.
export function seasonalBlockers(state = {}) {
  const s = typeof state === 'string' ? { season: state } : (state ?? {});
  // an explicit shown/arcProp (the set() return) wins even when
  // null: that group is hidden, so it must not collide
  let shown = 'shown' in s ? s.shown : (typeof s.season === 'string' ? s.season : null);
  if (!('shown' in s) && !shown && s.season && typeof s.season === 'object') {
    shown = shownSeason(s.season);
  }
  if (!('shown' in s) && !shown && s.clock) {
    shown = shownSeason(seasonForDate(s.clock, s.weather ?? null));
  }
  const arcProp = 'arcProp' in s ? s.arcProp
    : (s.arc?.prop ?? s.prop ?? (s.world ? arcView(s.world)?.prop : null) ?? null);
  return [
    ...(SEASON_BLOCKERS[shown]?.() ?? []),
    ...(ARC_BLOCKERS[arcProp]?.() ?? []),
  ];
}

const BUILDERS = { spring: springProps, summer: summerProps, autumn: autumnProps, winter: winterProps };

export function buildSeasonal(scene, anim, { clock = null, weather = null } = {}) {
  const groups = {};
  let meshes = 0;
  const addGroup = (key, { solid, flat }) => {
    const group = new THREE.Group();
    if (solid.length) {
      const mesh = new THREE.Mesh(mergeAll(solid),
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 }));
      mesh.castShadow = true; mesh.receiveShadow = true;
      group.add(mesh); meshes += 1;
    }
    if (flat.length) {
      const mesh = new THREE.Mesh(mergeAll(flat),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, transparent: true, opacity: 0.88 }));
      mesh.receiveShadow = true;
      group.add(mesh); meshes += 1;
    }
    group.visible = false;
    scene.add(group);
    groups[key] = group;
    return group;
  };
  for (const [id, build] of Object.entries(BUILDERS)) {
    const solid = []; const flat = [];
    build(solid, flat);
    addGroup(`season:${id}`, { solid, flat });
  }
  for (const prop of ARC_PROPS) addGroup(`arc:${prop}`, arcProps(prop));
  void anim;

  // one call from main.refresh: season from the Winnipeg clock +
  // real weather, arc prop from world state. Shoulder periods show
  // the outgoing season until the blend passes halfway.
  function set({ clock: at = clock, weather: w = weather, world = null } = {}) {
    const season = at ? seasonForDate(at, w) : null;
    const shown = shownSeason(season);
    for (const id of Object.keys(BUILDERS)) {
      groups[`season:${id}`].visible = id === shown;
    }
    const arc = world ? arcView(world) : null;
    for (const prop of ARC_PROPS) {
      groups[`arc:${prop}`].visible = Boolean(arc && arc.prop === prop);
    }
    return { season, shown, arcProp: arc?.prop ?? null };
  }
  set({});
  return { groups, meshes, set };
}
