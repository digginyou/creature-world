// Coral scenery (2026-12-29, extra-effort rework). The first
// prototype remapped the palette and "looks inverse, terrible";
// the props-only fix was too small to read as a place. This is
// actual scenery: coral trees and arches, glowing mushroom lamps,
// porcelain-coral accents at home / park / library / café, and
// stepping-stone paths — built as merged geometry in normal
// daylight. NO material, sky, fog, grade, bloom or exposure of
// the classic world is ever touched, and Noodle is untouched.
// Default OFF everywhere: stored choice ignored+cleared, only
// explicit ?style=coral or the Menu toggle this visit enables it.
// Toggle off / reload = exact classic world, blockers included
// (main.js rebuilds collision from coralBlockers() on toggle).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CORAL_STORAGE_KEY = 'cw-style';

export function resolveCoralStyle(params, stored) {
  void stored;
  return params.get('style') === 'coral';
}
export function storedCoralStyle() {
  try { localStorage.removeItem(CORAL_STORAGE_KEY); } catch { /* private mode */ }
  return null;
}
export function persistCoralStyle(on) {
  void on; // session-only; never persisted, reload = classic
  try {
    const url = new URL(location.href);
    if (url.searchParams.has('style')) {
      url.searchParams.delete('style');
      history.replaceState(null, '', url.toString());
    }
  } catch { /* non-browser (tests) */ }
}

// ---- layout tables: builders draw from these, coralBlockers()
// collides from these, so scenery and blockers cannot drift ----
export const CORAL_TREES = [
  // home clearing
  [7.5, -9, 1.15], [-9, -13, 1.3], [13, 3, 1.0], [-14, 4, 0.9],
  // park corners (clear of pond 223,81 rx8.5 and snowman 215,76)
  [211.5, 73, 1.25], [232.5, 73, 1.1], [211.5, 89, 1.05], [232.5, 89, 1.3],
  // library courtyard flanks (door walkway x=134 stays clear)
  [123, 61, 1.2], [145, 61, 1.2], [123, 71, 0.95], [145, 71, 0.95],
  // café street (Main St sidewalk, door x=42-46 stays clear)
  [35, 27.6, 1.0], [53, 27.6, 1.0],
  // plaza corners
  [62, 38, 1.1], [86, 38, 1.1], [62, 54, 1.0], [86, 54, 1.0],
];
export const CORAL_ARCHES = [
  // [x, z, ry] legs at local ±2.3 x, walkway through the middle
  [4.5, 1.5, 0.5],        // home trail
  [209, 81, Math.PI / 2], // park west entrance
  [134, 69, 0],           // library courtyard walkway
  [44, 28.2, 0],          // café front (legs clear of door swing)
  [74, 36, 0],            // plaza north entrance
];
export const CORAL_LAMPS = [
  [1, -6], [6, -1], [-4, 2], [10, -4],           // home
  [214, 75.5], [230, 75.5], [214, 86.5], [230, 86.5], // park pond ring
  [129, 64], [139, 64], [129, 72], [139, 72],     // library
  [38, 26.8], [50, 26.8],                          // café
  [66, 42], [82, 42], [66, 50], [82, 50],          // plaza
];
const CLUSTERS = [
  [4.8, -6.8], [9.5, -12.5], [-21, 5], [18.5, -4.5], [64, 37.5],
  [128.5, 62], [140, 62.5], [212, 79], [44, 25.8], [222, 73.5],
  [222, 88.5], [-6, -8], [74, 55],
];
// stepping-stone paths: [x0,z0,x1,z1,count]
const PATHS = [
  [2.7, -0.5, 8, 6, 7],        // cottage porch to trail
  [134, 74, 134, 64.5, 8],      // library walkway (stones flank centre)
  [209, 81, 216, 81, 6],        // park entrance to pond
  [36, 27, 52, 27, 9],          // café front
];

const propBox = (name, x, z, hx, hz, y0, y1) => ({
  name, x0: x - hx, x1: x + hx, y0, y1, z0: z - hz, z1: z + hz,
});
export function coralBlockers() {
  const boxes = [];
  for (const [x, z, s] of CORAL_TREES) boxes.push(propBox('coral tree', x, z, 0.42 * s, 0.42 * s, 0, 3.4 * s));
  for (const [x, z, ry] of CORAL_ARCHES) {
    for (const side of [-2.3, 2.3]) {
      boxes.push(propBox('coral arch leg',
        x + Math.cos(ry) * side, z - Math.sin(ry) * side, 0.3, 0.3, 0, 2.6));
    }
  }
  for (const [x, z] of CORAL_LAMPS) boxes.push(propBox('mushroom lamp', x, z, 0.22, 0.22, 0, 1.5));
  return boxes;
}

// ---- merged-geometry builder (few draw calls, perf-safe) ----
const _m = new THREE.Matrix4(); const _q = new THREE.Quaternion(); const _e = new THREE.Euler();
function put(list, geo, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(s, s, s));
  geo.applyMatrix4(_m);
  list.push(geo.index ? geo.toNonIndexed() : geo);
}
const cyl = (list, rt, rb, h, x, y, z, ry = 0, rx = 0, rz = 0, seg = 7) =>
  put(list, new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, ry, rx, rz);
const ball = (list, rad, x, y, z, seg = 9) =>
  put(list, new THREE.SphereGeometry(rad, seg, Math.max(6, seg - 2)), x, y, z);
const cone = (list, rad, h, x, y, z, seg = 9) =>
  put(list, new THREE.ConeGeometry(rad, h, seg), x, y, z);

let seed = 1870;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

function coralTree(pink, teal, porcelain, x, z, s, flip) {
  const body = flip ? teal : pink;
  const tips = flip ? pink : teal;
  // porcelain root mound + tapered trunk
  ball(porcelain, 0.55 * s, x, 0.12 * s, z, 10);
  cyl(body, 0.16 * s, 0.34 * s, 2.2 * s, x, 1.1 * s, z, 0, 0, 0.06, 8);
  // branching crown: 6 limbs with glowing tip orbs
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + rnd() * 0.5;
    const lean = 0.55 + rnd() * 0.35;
    const bx = x + Math.cos(a) * 0.85 * s;
    const bz = z + Math.sin(a) * 0.85 * s;
    cyl(body, 0.05 * s, 0.13 * s, 1.7 * s, bx, 2.6 * s, bz, 0,
      Math.sin(a) * lean, -Math.cos(a) * lean, 6);
    ball(tips, 0.17 * s, x + Math.cos(a) * 1.55 * s, 3.35 * s, z + Math.sin(a) * 1.55 * s, 8);
    ball(tips, 0.11 * s, x + Math.cos(a + 0.4) * 1.15 * s, 3.0 * s, z + Math.sin(a + 0.4) * 1.15 * s, 7);
  }
  ball(tips, 0.24 * s, x, 3.7 * s, z, 9); // crown orb
}

function coralArch(pink, teal, porcelain, x, z, ry) {
  // half-torus crown in local space, rotated into place
  const crown = new THREE.TorusGeometry(2.3, 0.17, 8, 20, Math.PI);
  put(pink, crown, x, 2.55, z, ry);
  const inner = new THREE.TorusGeometry(1.95, 0.09, 7, 18, Math.PI);
  put(teal, inner, x, 2.55, z, ry);
  for (const side of [-2.3, 2.3]) {
    const lx = x + Math.cos(ry) * side;
    const lz = z - Math.sin(ry) * side;
    cyl(pink, 0.14, 0.26, 2.6, lx, 1.3, lz, 0, 0, side < 0 ? 0.05 : -0.05, 8);
    ball(porcelain, 0.42, lx, 0.1, lz, 9);
    ball(teal, 0.16, lx, 2.75, lz, 8);
  }
  // hanging orbs along the crown
  for (let i = 1; i <= 5; i += 1) {
    const a = (i / 6) * Math.PI;
    const lx = Math.cos(a) * 2.3;
    ball(i % 2 ? teal : pink, 0.13,
      x + Math.cos(ry) * lx, 2.55 + Math.sin(a) * 2.3 - 0.28, z - Math.sin(ry) * lx, 8);
  }
}

function mushroomLamp(porcelain, violet, x, z) {
  cyl(porcelain, 0.07, 0.12, 1.25, x, 0.62, z, 0, 0, 0, 7);
  cone(violet, 0.42, 0.4, x, 1.42, z, 10);
  ball(violet, 0.15, x, 1.22, z, 8); // glowing bulb under cap
  ball(porcelain, 0.26, x, 0.07, z, 8);
}

function buildCoralScenery() {
  seed = 1870;
  const pink = []; const teal = []; const violet = []; const porcelain = []; const stone = [];
  CORAL_TREES.forEach(([x, z, s], i) => coralTree(pink, teal, porcelain, x, z, s, i % 2 === 1));
  for (const [x, z, ry] of CORAL_ARCHES) coralArch(pink, teal, porcelain, x, z, ry);
  for (const [x, z] of CORAL_LAMPS) mushroomLamp(porcelain, violet, x, z);
  // ground clusters: small coral fans + mushroom caps
  for (const [cx, cz] of CLUSTERS) {
    for (let i = 0; i < 9; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = 0.25 + rnd() * 1.1;
      const x = cx + Math.cos(a) * r; const z = cz + Math.sin(a) * r;
      const s = 0.5 + rnd() * 0.9;
      if (i % 3 === 2) {
        cyl(porcelain, 0.035 * s, 0.055 * s, 0.36 * s, x, 0.18 * s, z, 0, 0, 0, 6);
        cone(violet, 0.2 * s, 0.2 * s, x, 0.44 * s, z, 8);
      } else {
        cyl(i % 3 ? teal : pink, 0.016 * s, 0.05 * s, 0.85 * s, x, 0.42 * s, z,
          rnd() * Math.PI, (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6, 5);
        ball(i % 3 ? pink : teal, 0.07 * s, x, 0.88 * s, z, 6);
      }
    }
  }
  // stepping-stone paths with porcelain rims (flat: walked over)
  for (const [x0, z0, x1, z1, n] of PATHS) {
    for (let i = 0; i < n; i += 1) {
      const t = n === 1 ? 0 : i / (n - 1);
      const x = x0 + (x1 - x0) * t + (i % 2 ? 0.32 : -0.32);
      const z = z0 + (z1 - z0) * t;
      cyl(stone, 0.42, 0.48, 0.09, x, 0.045, z, rnd() * Math.PI, 0, 0, 9);
      cyl(porcelain, 0.3, 0.34, 0.11, x, 0.055, z, 0, 0, 0, 9);
    }
  }
  // porcelain eggs / orbs as park + library accents
  for (const [x, z, s] of [[218, 74.5, 0.5], [228, 87.5, 0.65], [127, 66, 0.55],
    [141, 66, 0.55], [40, 25.6, 0.4], [48, 25.6, 0.4], [-3, -7, 0.6]]) {
    ball(porcelain, s, x, s * 0.82, z, 11);
    const ring = new THREE.TorusGeometry(s * 0.92, 0.035, 6, 18);
    put(pink, ring, x, s * 0.82, z, 0, Math.PI / 2.4);
  }

  const group = new THREE.Group();
  group.name = 'coral-scenery';
  group.visible = false;
  const mats = {
    pink: new THREE.MeshStandardMaterial({ color: 0xf2785c, emissive: 0xd84a30, emissiveIntensity: 0.22, roughness: 0.55 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x3fc9b8, emissive: 0x1a9a8c, emissiveIntensity: 0.22, roughness: 0.55 }),
    violet: new THREE.MeshStandardMaterial({ color: 0xa86ae0, emissive: 0x7a3ac8, emissiveIntensity: 0.3, roughness: 0.5 }),
    porcelain: new THREE.MeshStandardMaterial({ color: 0xf4ead9, emissive: 0x6a5a48, emissiveIntensity: 0.06, roughness: 0.35 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x8a7a6e, roughness: 0.9 }),
  };
  const lists = { pink, teal, violet, porcelain, stone };
  let tris = 0;
  for (const [key, list] of Object.entries(lists)) {
    if (!list.length) continue;
    for (const g of list) g.deleteAttribute('uv');
    const merged = mergeGeometries(list, false);
    tris += merged.attributes.position.count / 3;
    const mesh = new THREE.Mesh(merged, mats[key]);
    mesh.castShadow = key !== 'stone';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.userData = { mats, tris, meshes: group.children.length };
  return group;
}

export function createCoralStyle({ scene }) {
  const scenery = buildCoralScenery();
  scene.add(scenery);
  let enabled = false;
  return {
    get enabled() { return enabled; },
    setEnabled(on) { enabled = Boolean(on); scenery.visible = enabled; },
    suspend() {},
    resume() {},
    update(t, night) {
      if (!enabled) return;
      const breathe = 0.85 + 0.15 * Math.sin(t * 1.6);
      const { mats } = scenery.userData;
      const glow = 0.16 + night * 0.75 * breathe; // gentle by day, alive at night
      mats.pink.emissiveIntensity = glow;
      mats.teal.emissiveIntensity = glow;
      mats.violet.emissiveIntensity = glow + 0.1;
    },
    stats: scenery.userData,
  };
}
