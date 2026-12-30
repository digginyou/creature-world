// Miniature-island style (2026-12-29): the buildings themselves
// change, not a finish on blocky boxes. Every town building from
// the shared layout gains a steep pitched tiled roof shell with
// tile rows and ridge, timber-framed facade, dormers, brick
// chimney, some turrets with spires; street trees become lumpy
// round miniature trees; the town sits on a sculpted island skirt
// with a grassy rim and glossy water. Warm diorama palette,
// clearcoat "glaze" materials. Layout, nav, collision, doors and
// enterables are untouched (overlay stays inside footprints),
// Noodle is untouched. Default OFF: explicit ?style=miniature or
// the Menu toggle this visit only; reload/toggle-off = classic.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { townLayout, townTrees } from './townLayout.js?v=20261229d';

export function resolveMiniatureStyle(params) {
  return params.get('style') === 'miniature';
}
export function persistMiniatureStyle() {
  try {
    const url = new URL(location.href);
    if (url.searchParams.has('style')) {
      url.searchParams.delete('style');
      history.replaceState(null, '', url.toString());
    }
  } catch { /* non-browser (tests) */ }
}

const _m = new THREE.Matrix4(); const _q = new THREE.Quaternion(); const _e = new THREE.Euler();
function put(list, geo, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e);
  _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(_m);
  list.push(geo.index ? geo.toNonIndexed() : geo);
}
const box = (l, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) =>
  put(l, new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz);
const cyl = (l, rt, rb, h, x, y, z, seg = 9, ry = 0, rx = 0, rz = 0) =>
  put(l, new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, ry, rx, rz);
const ball = (l, rad, x, y, z, seg = 9, sy = 1) =>
  put(l, new THREE.SphereGeometry(rad, seg, Math.max(6, seg - 2)), x, y, z, 0, 0, 0, 1, sy, 1);
const cone = (l, rad, h, x, y, z, seg = 10) =>
  put(l, new THREE.ConeGeometry(rad, h, seg), x, y, z);

// pitched roof prism: width w (x), depth d (z), rise h, ridge along x
function prism(w, d, h) {
  const hw = w / 2; const hd = d / 2;
  const v = [
    -hw, 0, hd, hw, 0, hd, hw, h, 0, -hw, 0, hd, hw, h, 0, -hw, h, 0,
    hw, 0, -hd, -hw, 0, -hd, -hw, h, 0, hw, 0, -hd, -hw, h, 0, hw, h, 0,
    -hw, 0, -hd, -hw, 0, hd, -hw, h, 0,
    hw, 0, hd, hw, 0, -hd, hw, h, 0,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
  geo.computeVertexNormals();
  return geo;
}
// thin gable triangle facing +z, base width w, height h
function gable(w, h) {
  const v = [-w / 2, 0, 0, w / 2, 0, 0, 0, h, 0];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  geo.computeVertexNormals();
  return geo;
}

let seed = 4242;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

const ROOF_LISTS = ['roofRed', 'roofSlate', 'roofBrown', 'roofTeal'];

function miniatureBuilding(L, s, i) {
  const { cx, cz, w, d, floors, face, axis } = s;
  const h = floors * 2.5 + 0.6;
  const roof = L[ROOF_LISTS[(s.tone ?? i) % ROOF_LISTS.length]];
  const gableFront = !s.shop && (axis === 'x' || rnd() < 0.55);
  const rise = Math.min(3.4, Math.max(1.9, Math.min(w, d) * 0.58));
  const y0 = h - 0.18;
  // steep tiled roof shell, generous overhang swallows the old roof
  if (gableFront) {
    // ridge front-to-back: gable faces the street, like the reference
    const rw = (axis === 'z' ? w : d) + 1.15;
    const rd = (axis === 'z' ? d : w) + 1.15;
    put(roof, prism(rw, rd, rise), cx, y0, cz, axis === 'z' ? Math.PI / 2 : 0);
    // tile rows down both slopes (slopes face ±x when axis z)
    const slope = Math.atan2(rise, rw / 2);
    for (let row = 0; row < 5; row += 1) {
      const t = 0.14 + row * 0.19;
      const off = (rw / 2) * t; const y = y0 + rise * (1 - t) + 0.06;
      if (axis === 'z') {
        box(roof, 0.36, 0.07, rd - 0.1, cx + off, y, cz, 0, 0, -slope);
        box(roof, 0.36, 0.07, rd - 0.1, cx - off, y, cz, 0, 0, slope);
      } else {
        box(roof, rd - 0.1, 0.07, 0.36, cx, y, cz + off, 0, slope, 0);
        box(roof, rd - 0.1, 0.07, 0.36, cx, y, cz - off, 0, -slope, 0);
      }
    }
    // plaster gable + timber bargeboards on the street face
    const front = axis === 'z' ? cz + face * (d / 2) : cx + face * (w / 2);
    const gw = (axis === 'z' ? w : d) - 0.1;
    if (axis === 'z') {
      put(L.plaster, gable(gw, rise - 0.25), cx, y0 + 0.05, front + face * 0.06, face > 0 ? 0 : Math.PI);
      const bl = Math.hypot(gw / 2, rise);
      const ba = Math.atan2(rise, gw / 2);
      box(L.timber, bl, 0.14, 0.1, cx - gw / 4, y0 + rise / 2, front + face * 0.12, 0, 0, ba);
      box(L.timber, bl, 0.14, 0.1, cx + gw / 4, y0 + rise / 2, front + face * 0.12, 0, 0, -ba);
      box(L.timber, 0.14, rise - 0.3, 0.1, cx, y0 + rise / 2, front + face * 0.12);
      // round attic window in the gable
      cyl(L.glow, 0.3, 0.3, 0.09, cx, y0 + rise * 0.42, front + face * 0.1, 12, 0, Math.PI / 2);
    } else {
      put(L.plaster, gable(gw, rise - 0.25), front + face * 0.06, y0 + 0.05, cz, face > 0 ? Math.PI / 2 : -Math.PI / 2);
      cyl(L.glow, 0.3, 0.3, 0.09, front + face * 0.1, y0 + rise * 0.42, cz, 12, 0, 0, Math.PI / 2);
    }
    // ridge beam
    if (axis === 'z') cyl(L.timber, 0.09, 0.09, rd, cx, y0 + rise + 0.03, cz, 7, 0, Math.PI / 2);
    else cyl(L.timber, 0.09, 0.09, rd, cx, y0 + rise + 0.03, cz, 7, 0, 0, Math.PI / 2);
  } else {
    // ridge along the street: classic shop roof, dormers on the slope
    const rw = w + 1.15; const rd = d + 1.15;
    put(roof, prism(rw, rd, rise), cx, y0, cz);
    const slope = Math.atan2(rise, rd / 2);
    for (let row = 0; row < 5; row += 1) {
      const t = 0.14 + row * 0.19;
      const off = (rd / 2) * t; const y = y0 + rise * (1 - t) + 0.06;
      box(roof, rw - 0.1, 0.07, 0.36, cx, y, cz + off, 0, slope, 0);
      box(roof, rw - 0.1, 0.07, 0.36, cx, y, cz - off, 0, -slope, 0);
    }
    cyl(L.timber, 0.09, 0.09, rw, cx, y0 + rise + 0.03, cz, 7, 0, 0, Math.PI / 2);
    // dormers poking through the street slope
    const nD = w > 6.4 ? 2 : 1;
    for (let k = 0; k < nD; k += 1) {
      const dx = nD === 1 ? 0 : (k ? w / 4.4 : -w / 4.4);
      const dz = face * (rd / 4);
      const dy = y0 + rise * 0.52;
      box(L.plaster, 0.95, 1.05, 0.95, cx + dx, dy, cz + dz);
      put(roof, prism(1.25, 1.25, 0.62), cx + dx, dy + 0.52, cz + dz, Math.PI / 2);
      box(L.glow, 0.55, 0.68, 0.08, cx + dx, dy, cz + dz + face * 0.5);
      box(L.timber, 0.72, 0.09, 0.1, cx + dx, dy + 0.4, cz + dz + face * 0.51);
    }
  }
  // brick chimney with cap and pots, near the ridge
  const chX = cx + (rnd() - 0.5) * w * 0.45;
  const chZ = cz + (rnd() - 0.5) * d * 0.3;
  box(L.brick, 0.62, 1.7, 0.62, chX, y0 + rise * 0.82, chZ);
  box(L.stone, 0.82, 0.16, 0.82, chX, y0 + rise * 0.82 + 0.9, chZ);
  cyl(L.brick, 0.13, 0.16, 0.42, chX - 0.15, y0 + rise * 0.82 + 1.15, chZ, 8);
  cyl(L.brick, 0.13, 0.16, 0.42, chX + 0.15, y0 + rise * 0.82 + 1.15, chZ, 8);
  // timber-framed facade: corner posts, floor beams, studs, braces.
  // Strips sit proud of the wall; floor beams land between window
  // rows, studs at panel divisions, so glass and doors stay clear.
  const frontW = axis === 'z' ? w : d;
  const front = axis === 'z' ? cz + face * (d / 2) : cx + face * (w / 2);
  const at = (along, y, thick, len, horiz, ang = 0) => {
    if (axis === 'z') {
      if (horiz) box(L.timber, len, thick, 0.1, cx + along, y, front + face * 0.08, 0, 0, ang);
      else box(L.timber, thick, len, 0.1, cx + along, y, front + face * 0.08, 0, 0, ang);
    } else if (horiz) box(L.timber, 0.1, thick, len, front + face * 0.08, y, cz + along, ang, 0, 0);
    else box(L.timber, 0.1, len, thick, front + face * 0.08, y, cz + along, ang, 0, 0);
  };
  for (let f = 0; f <= floors; f += 1) at(0, 0.28 + f * 2.5, 0.2, frontW + 0.06, true);
  const studs = Math.max(2, Math.round(frontW / 1.7));
  for (let k = 0; k <= studs; k += 1) {
    at(-frontW / 2 + (k / studs) * frontW, h / 2, k === 0 || k === studs ? 0.24 : 0.15, h - 0.2, false);
  }
  // diagonal braces in the top-floor panels, alternating lean
  for (let k = 0; k < studs; k += 1) {
    const along = -frontW / 2 + ((k + 0.5) / studs) * frontW;
    at(along, h - 1.35, 0.12, 1.7, false, (k % 2 ? -1 : 1) * 0.62);
  }
  // stone plinth course + flower boxes under the sign line
  at(0, 0.55, 0.5, frontW + 0.14, true);
  // turret with spire on larger buildings, at a front corner
  if ((w > 6.6 || floors >= 3) && i % 3 === 0) {
    const tx = axis === 'z' ? cx + (i % 2 ? 1 : -1) * (w / 2 - 0.55) : front - face * 0.55;
    const tz = axis === 'z' ? front - face * 0.55 : cz + (i % 2 ? 1 : -1) * (d / 2 - 0.55);
    cyl(L.plaster, 0.85, 0.95, h + 0.7, tx, (h + 0.7) / 2, tz, 11);
    cone(L.roofSlate, 1.25, 2.3, tx, h + 0.7 + 1.15, tz, 11);
    ball(L.glow, 0.16, tx, h + 3.15, tz, 8);
    cyl(L.glow, 0.26, 0.26, 0.08, tx, h - 0.9, tz + (axis === 'z' ? face * 0.88 : 0), 10, 0, Math.PI / 2);
  }
  // porch canopy over the front, on corbels (no posts: no new collision)
  if (s.shop) {
    const cw = frontW * 0.62;
    if (axis === 'z') {
      put(roof, prism(cw, 1.5, 0.55), cx, 2.62, front + face * 0.62);
      box(L.timber, cw, 0.12, 0.12, cx, 2.6, front + face * 1.32);
    } else {
      put(roof, prism(1.5, cw, 0.55), front + face * 0.62, 2.62, cz, Math.PI / 2);
      box(L.timber, 0.12, 0.12, cw, front + face * 1.32, 2.6, cz);
    }
  }
}

function lumpyTree(L, x, z, s, i) {
  cyl(L.trunk, 0.1 * s, 0.17 * s, 1.5 * s, x, 0.75 * s, z, 7);
  if (i % 4 === 3) {
    // tiered miniature pine, like the reference's stacked tree
    ball(L.leafDark, 1.05 * s, x, 1.9 * s, z, 10, 0.55);
    ball(L.leaf, 0.82 * s, x, 2.75 * s, z, 10, 0.55);
    ball(L.leafDark, 0.58 * s, x, 3.5 * s, z, 9, 0.7);
    cone(L.leaf, 0.42 * s, 1.1 * s, x, 4.35 * s, z, 9);
  } else {
    // lumpy round canopy: overlapping glazed blobs, never a cone
    ball(L.leaf, 1.15 * s, x, 2.35 * s, z, 10, 0.92);
    ball(L.leafLight, 0.8 * s, x + 0.65 * s, 2.9 * s, z + 0.3 * s, 9, 0.9);
    ball(L.leafDark, 0.72 * s, x - 0.7 * s, 2.75 * s, z - 0.25 * s, 9, 0.9);
    ball(L.leafLight, 0.55 * s, x + 0.1 * s, 3.45 * s, z - 0.4 * s, 8, 0.9);
    ball(L.leaf, 0.5 * s, x - 0.35 * s, 1.85 * s, z + 0.65 * s, 8, 0.9);
  }
}

function island(L) {
  // sculpted island: rock skirt under the whole town, grassy rim of
  // flattened blobs, glossy water beyond. Centre/radii cover home
  // clearing through the lookout; top sits just below ground level
  // so streets and lawns are never covered.
  const cx = 122; const cz = 56; const rx = 168; const rz = 76;
  const skirt = new THREE.CylinderGeometry(1, 0.8, 3.4, 56, 1, true);
  put(L.rock, skirt, cx, -1.85, cz, 0, 0, 0, rx, 1, rz);
  const belly = new THREE.CylinderGeometry(0.8, 0.25, 3.2, 40, 1, true);
  put(L.rockDark, belly, cx, -5.1, cz, 0, 0, 0, rx, 1, rz);
  for (let i = 0; i < 110; i += 1) {
    const a = (i / 110) * Math.PI * 2;
    const wob = 1 + Math.sin(a * 7) * 0.012 + Math.sin(a * 13) * 0.008;
    const x = cx + Math.cos(a) * rx * wob;
    const z = cz + Math.sin(a) * rz * wob;
    const s = 2.6 + rnd() * 2.2;
    ball(i % 3 ? L.grass : L.rock, s, x, -0.55 - rnd() * 0.5, z, 8, 0.42);
    if (i % 5 === 0) ball(L.leaf, s * 0.55, x * 0.995 + cx * 0.005, 0.25, z * 0.995 + cz * 0.005, 8, 0.75);
  }
  const water = new THREE.CircleGeometry(1, 56);
  put(L.water, water, cx, -3.1, cz, 0, -Math.PI / 2, 0, rx * 1.45, rz * 1.9, 1);
}

function buildMiniature() {
  seed = 4242;
  const L = {
    roofRed: [], roofSlate: [], roofBrown: [], roofTeal: [],
    timber: [], plaster: [], brick: [], stone: [], glow: [],
    leaf: [], leafLight: [], leafDark: [], trunk: [],
    rock: [], rockDark: [], grass: [], water: [],
  };
  const specs = townLayout();
  specs.forEach((s, i) => miniatureBuilding(L, s, i));
  townTrees().forEach((t, i) => lumpyTree(L, t.x, t.z, t.s, i));
  island(L);
  const glaze = (color, rough = 0.34, extra = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: rough, clearcoat: 0.65, clearcoatRoughness: 0.32, ...extra,
  });
  const mats = {
    roofRed: glaze(0xa34a34), roofSlate: glaze(0x46586a),
    roofBrown: glaze(0x7d4b2e), roofTeal: glaze(0x2f6d68),
    timber: glaze(0x5a3d26, 0.5), plaster: glaze(0xf0e2c4, 0.42),
    brick: glaze(0x9a5a44, 0.55), stone: glaze(0x8d8578, 0.6),
    glow: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb85c, emissiveIntensity: 0.85, roughness: 0.4 }),
    leaf: glaze(0x4d7d3a, 0.55), leafLight: glaze(0x77a84e, 0.55),
    leafDark: glaze(0x33582e, 0.58), trunk: glaze(0x5f4230, 0.6),
    rock: glaze(0x7a6a58, 0.62), rockDark: glaze(0x55483c, 0.66),
    grass: glaze(0x5d8a44, 0.58),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x1d5f78, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08,
      transparent: true, opacity: 0.94,
    }),
  };
  const group = new THREE.Group();
  group.name = 'miniature-style';
  group.visible = false;
  let tris = 0;
  for (const [key, list] of Object.entries(L)) {
    if (!list.length) continue;
    for (const g of list) g.deleteAttribute('uv');
    const merged = mergeGeometries(list, false);
    tris += merged.attributes.position.count / 3;
    const mesh = new THREE.Mesh(merged, mats[key]);
    mesh.castShadow = !['water', 'grass', 'rock', 'rockDark', 'glow'].includes(key);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.userData = { tris, meshes: group.children.length, buildings: specs.length };
  return group;
}

export function createMiniatureStyle({ scene }) {
  const group = buildMiniature();
  scene.add(group);
  let enabled = false;
  return {
    get enabled() { return enabled; },
    setEnabled(on) { enabled = Boolean(on); group.visible = enabled; },
    stats: group.userData,
  };
}
