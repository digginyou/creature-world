// Ground, the vegetable garden, the nature park and the forest around it all.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, tube, lathe, instances, glowTexture, rng, between, choose } from './kit.js';

const R = rng(49);
const r = (a, b) => between(a, b, R);

// Dirt path from the porch, past the garden, into the park.
export const PATH = [[1.2, -2.25], [2.8, -1.2], [4.0, 1.2], [6.5, 2.9], [10, 3.0], [13.5, 2.0], [16.5, 0.2], [18.5, -2.5], [18.8, -6], [17.5, -10], [18.5, -15], [17, -22]];
const pathCurve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(x, 0, z)));
const pathSamples = pathCurve.getPoints(160);
export const nearPath = (x, z, d = 1.1) => pathSamples.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d);

const inHouse = (x, z) => x > -15 && x < 1.8 && z > -9 && z < 1;
const inBed = (x, z) => x > 3.4 && x < 9.2 && z > -3.8 && z < 0.9;

// Meshes that sway in the wind.
function swayMaterial(material, uniforms, amount) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.vertexShader = `uniform float uTime;\nuniform float uWind;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.7;
      #else
        float phase = 0.0;
      #endif
      float bend = ${amount.toFixed(3)} * (0.25 + uWind) * max(position.y + 0.4, 0.0);
      transformed.x += sin(uTime * (1.4 + uWind * 2.5) + phase) * bend;
      transformed.z += cos(uTime * 1.1 + phase * 1.3) * bend * 0.5;`,
    );
  };
  return material;
}

function leafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.quadraticCurveTo(0.42, -0.12, 0, 0.55);
  s.quadraticCurveTo(-0.42, -0.12, 0, -0.5);
  const geo = new THREE.ShapeGeometry(s, 4);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setZ(i, Math.abs(p.getX(i)) * 0.45);
  geo.computeVertexNormals();
  return geo;
}

function frondGeometry() {
  // a fern frond: spine with paired leaflets, arching outward
  const verts = [];
  const normals = [];
  const arch = (t) => [t * 1.0, Math.sin(t * 2.5) * 0.55];
  for (let i = 1; i < 11; i += 1) {
    const t = i / 11;
    const [x, y] = arch(t);
    const [x2, y2] = arch(t + 0.07);
    const w = 0.22 * (1 - t) + 0.04;
    for (const s of [-1, 1]) {
      verts.push(x, y, 0, x2, y2, 0, x2 + 0.05, y2 - 0.03, s * w);
      for (let k = 0; k < 3; k += 1) normals.push(0, 1, 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

function boughGeometry() {
  const geo = new THREE.ConeGeometry(1, 1.5, 26, 5, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const tooth = Math.round((a / (Math.PI * 2)) * 26) % 2 ? 1.18 : 0.8;
    const jitter = 1 + Math.sin(a * 7 + y * 11) * 0.12;
    p.setXYZ(i, x * tooth * jitter, y - (tooth > 1 ? 0.14 : 0) * (0.75 - y), z * tooth * jitter);
  }
  geo.computeVertexNormals();
  return geo;
}

function groundPlane(scene, snowables) {
  const geo = new THREE.PlaneGeometry(180, 150, 150, 125);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const z = p.getZ(i);
    // flat where he lives, rolling hills further out
    const out = Math.max(0, Math.abs(x - 5) - 26, -z - 20, z - 16);
    p.setY(i, out * (0.12 + 0.07 * Math.sin(x * 0.11) * Math.cos(z * 0.13)) - 0.02);
  }
  geo.computeVertexNormals();
  const material = std(0xffffff, { map: TEX.ground, rough: 1 });
  add(scene, geo, material, [0, 0, 0], [0, 0, 0], false);
  snowables.ground.push(material);

  // the path: a ribbon that follows the curve
  const verts = [];
  const uvs = [];
  const idx = [];
  const pts = pathCurve.getPoints(220);
  pts.forEach((pt, i) => {
    const tangent = pathCurve.getTangent(i / 220);
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const w = 0.78 + Math.sin(i * 0.33) * 0.1 + R() * 0.07;
    for (const s of [-1, 1]) verts.push(pt.x + side.x * w * s, 0.012, pt.z + side.z * w * s);
    uvs.push(0, i * 0.12, 1, i * 0.12);
    if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  });
  const ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  ribbon.setIndex(idx);
  ribbon.computeVertexNormals();
  const dirt = MAT.dirt.clone();
  dirt.side = THREE.DoubleSide;
  add(scene, ribbon, dirt, [0, 0, 0], [0, 0, 0], false);
  snowables.paths.push(dirt);

  const pebbles = [];
  for (let i = 0; i < 700; i += 1) {
    const pt = pathCurve.getPoint(R());
    pebbles.push({ p: [pt.x + r(-0.9, 0.9), 0.015, pt.z + r(-0.9, 0.9)], s: [r(0.025, 0.085), r(0.015, 0.035), r(0.025, 0.085)], r: [0, r(0, 6), 0], c: choose([0xb5a68b, 0x8f8069, 0xcdbfa2, 0x75664f], R) });
  }
  instances(scene, new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { rough: 0.95 }), pebbles, { shadow: false });
}

function greenery(scene, uniforms, quality, snowables) {
  // grass tufts
  const blade = new THREE.ConeGeometry(0.018, 0.3, 3, 2);
  blade.translate(0, 0.15, 0);
  const tufts = [];
  const want = quality === 'low' ? 2600 : 7000;
  let guard = 0;
  while (tufts.length < want && guard < want * 6) {
    guard += 1;
    const x = r(-22, 34);
    const z = r(-22, 14);
    if (inHouse(x, z) || inBed(x, z) || nearPath(x, z, 0.85)) continue;
    const cx = r(0.7, 1.35);
    for (let k = 0; k < 3; k += 1) tufts.push({ p: [x + r(-0.09, 0.09), -0.02, z + r(-0.09, 0.09)], r: [r(-0.35, 0.35), r(0, 6), r(-0.35, 0.35)], s: [1, cx * r(0.5, 1.1), 1], c: choose([0x7f9a4a, 0x9db35c, 0x67823b, 0xaebd68], R) });
  }
  const grass = instances(scene, blade, swayMaterial(std(0xffffff, { rough: 0.95 }), uniforms, 0.22), tufts, { shadow: false });
  snowables.hide.push({ mesh: grass, depth: 0.12 });

  // ferns through the park
  const fronds = [];
  for (let i = 0; i < (quality === 'low' ? 70 : 150); i += 1) {
    const x = r(11, 31);
    const z = r(-17, 9);
    if (nearPath(x, z, 1.4) || (Math.abs(x - 16.6) < 1.6 && Math.abs(z + 2.4) < 1.6)) continue;
    const s = r(0.55, 1.15);
    const tint = choose([0x4d6b32, 0x5f7f3a, 0x3f592a, 0x728a40], R);
    for (let k = 0; k < 8; k += 1) fronds.push({ p: [x, 0.05, z], r: [0, (k / 8) * Math.PI * 2 + r(-0.3, 0.3), r(-0.15, 0.35)], s, c: tint });
  }
  const ferns = instances(scene, frondGeometry(), swayMaterial(std(0xffffff, { rough: 0.85, side: THREE.DoubleSide }), uniforms, 0.05), fronds);
  snowables.foliage.push(ferns.material);

  // fallen leaves
  const litter = [];
  for (let i = 0; i < 900; i += 1) {
    const x = r(11, 27);
    const z = r(-11, 8);
    litter.push({ p: [x, 0.03 + R() * 0.015, z], r: [-Math.PI / 2 + r(-0.25, 0.25), 0, r(0, 6)], s: r(0.09, 0.19), c: choose([0x9a6a30, 0x7d5a2c, 0xb0813a, 0x6a4a26], R) });
  }
  const leaves = instances(scene, leafGeometry(), std(0xffffff, { rough: 0.9, side: THREE.DoubleSide }), litter, { shadow: false });
  snowables.hide.push({ mesh: leaves, depth: 0.05 });
}

function trees(scene, uniforms, quality, snowables) {
  const trunks = [];
  const crowns = [];
  const spruce = [];
  const big = [[12.3, -3.6, 0.85], [13.4, -9.4, 0.7], [23.0, -4.4, 0.95], [21.8, -10.8, 0.75], [24.8, 2.4, 0.7], [15.2, -13.5, 0.6], [22.0, 6.2, 0.45]];

  for (const [x, z, thick] of big) {
    const g = group(scene, [x, 0, z]);
    const height = r(7.5, 10);
    const geo = new THREE.CylinderGeometry(thick * 0.6, thick, height, 22, 12);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const y = p.getY(i) / height + 0.5;
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + Math.sin(a * 7 + y * 5) * 0.07 + Math.pow(1 - y, 6) * (0.55 + Math.sin(a * 4) * 0.3);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    add(g, geo, MAT.bark, [0, height / 2, 0]);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + r(-0.4, 0.4);
      tube(g, [[Math.cos(a) * thick * 0.7, thick * 0.9, Math.sin(a) * thick * 0.7], [Math.cos(a) * thick * 1.5, 0.22, Math.sin(a) * thick * 1.5], [Math.cos(a + 0.2) * thick * 2.4, -0.06, Math.sin(a + 0.2) * thick * 2.4]], thick * 0.16, MAT.bark, 12);
    }
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + r(-0.5, 0.5);
      const y = r(height * 0.55, height * 0.88);
      const end = [Math.cos(a) * r(2, 3.4), y + r(0.9, 2), Math.sin(a) * r(2, 3.4)];
      tube(g, [[0, y, 0], [end[0] * 0.5, y + 0.7, end[2] * 0.5], end], thick * 0.17, MAT.bark, 12);
      crowns.push([x + end[0], end[1], z + end[2], r(1.1, 1.8)]);
    }
    crowns.push([x, height + 0.5, z, r(1.8, 2.4)]);
  }

  // the surrounding forest and a couple of garden trees
  const addTree = (x, z, s) => {
    const ground = Math.max(0, Math.abs(x - 5) - 26, -z - 20, z - 16) * 0.11;
    if (R() < 0.42) {
      spruce.push([x, ground, z, s]);
      return;
    }
    trunks.push({ p: [x, ground + 1.6 * s, z], s: [s, s, s], r: [r(-0.05, 0.05), r(0, 6), r(-0.05, 0.05)] });
    for (let k = 0; k < 3; k += 1) crowns.push([x + r(-0.9, 0.9) * s, ground + (3.3 + r(0, 1.3)) * s, z + r(-0.9, 0.9) * s, r(0.8, 1.25) * s]);
  };
  for (let i = 0; i < (quality === 'low' ? 110 : 220); i += 1) {
    const x = r(-40, 52);
    const z = r(-44, -10.5);
    if (nearPath(x, z, 2)) continue;
    addTree(x, z, r(0.8, 1.6));
  }
  for (let i = 0; i < 46; i += 1) addTree(r(29, 44), r(-10, 15), r(0.9, 1.5));
  for (let i = 0; i < 30; i += 1) addTree(r(-34, -17), r(-12, 14), r(0.9, 1.5));
  addTree(10.2, -8.2, 1.15);
  for (let i = 0; i < 34; i += 1) {
    const x = r(9, 30);
    const z = r(-19, -11);
    if (!nearPath(x, z, 1.8)) {
      trunks.push({ p: [x, 2.2, z], s: [0.9, 1.4, 0.9], r: [0, r(0, 6), r(-0.06, 0.06)] });
      for (let k = 0; k < 3; k += 1) crowns.push([x + r(-1, 1), r(2.2, 6), z + r(-1, 1), r(1.1, 1.8)]);
    }
  }

  instances(scene, new THREE.CylinderGeometry(0.17, 0.3, 3.2, 9), MAT.bark, trunks);

  const leaves = [];
  const perCrown = quality === 'low' ? 70 : 150;
  for (const [x, y, z, s] of crowns) {
    const near = x > 8 && z > -14;
    const n = near ? perCrown * 2 : perCrown * 0.6;
    const size = near ? 0.34 : 0.62;
    for (let i = 0; i < n; i += 1) {
      const u = R() * Math.PI * 2;
      const v = Math.acos(2 * R() - 1);
      const rad = s * Math.cbrt(r(0.25, 1));
      leaves.push({ p: [x + Math.sin(v) * Math.cos(u) * rad, y + Math.cos(v) * rad * 0.7, z + Math.sin(v) * Math.sin(u) * rad], r: [r(-1.4, 0.2), r(0, 6), r(-0.6, 0.6)], s: size * r(0.7, 1.25), c: choose([0x55742f, 0x6d8c3a, 0x3f5c27, 0x8aa047, 0x4a6a30], R) });
    }
  }
  const canopy = instances(scene, leafGeometry(), swayMaterial(std(0xffffff, { rough: 0.8, side: THREE.DoubleSide }), uniforms, 0.09), leaves);
  snowables.canopy.push(canopy);

  const tiers = [];
  for (const [x, y, z, s] of spruce) {
    for (let k = 0; k < 4; k += 1) tiers.push({ p: [x, y + (1.1 + k * 0.95) * s, z], s: [s * (1.45 - k * 0.28), s * 1.1, s * (1.45 - k * 0.28)], r: [0, r(0, 6), 0], c: choose([0x2f4a32, 0x39563a, 0x28402c], R) });
  }
  const pines = instances(scene, boughGeometry(), std(0xffffff, { rough: 0.95, flatShading: true, side: THREE.DoubleSide }), tiers);
  snowables.pines.push(pines.material);
}

export function wateringCan(parent, pos, ry, s = 1) {
  const g = group(parent, pos, ry);
  g.scale.setScalar(s);
  cyl(g, 0.3, 0.33, 0.55, MAT.tin, [0, 0.28, 0], [0, 0, 0], 28);
  for (const y of [0.04, 0.5]) torus(g, 0.32, 0.016, MAT.tin, [0, y, 0], [Math.PI / 2, 0, 0]);
  cyl(g, 0.04, 0.075, 0.68, MAT.tin, [0.5, 0.42, 0], [0, 0, -0.95]);
  cyl(g, 0.13, 0.05, 0.12, MAT.tin, [0.8, 0.63, 0], [0, 0, -0.95]);
  torus(g, 0.24, 0.025, MAT.tin, [-0.05, 0.55, 0], [0, 0, 0], Math.PI);
  torus(g, 0.19, 0.025, MAT.tin, [-0.3, 0.3, 0], [0, 0, Math.PI / 2], Math.PI);
}

export function pot(parent, pos, s = 1) {
  const g = group(parent, pos);
  g.scale.setScalar(s);
  lathe(g, [[0, 0], [0.22, 0], [0.31, 0.44], [0.35, 0.45], [0.35, 0.55], [0.29, 0.55], [0.28, 0.47], [0, 0.45]], MAT.terracotta);
  cyl(g, 0.28, 0.28, 0.02, MAT.soil, [0, 0.47, 0]);
  return g;
}

function bush(list, blooms, x, z, s, flowers) {
  for (let i = 0; i < 80; i += 1) {
    const u = R() * Math.PI * 2;
    const v = R() * 1.5;
    const rad = s * r(0.55, 1);
    list.push({ p: [x + Math.sin(v) * Math.cos(u) * rad, Math.cos(v) * rad * 0.95 + 0.08, z + Math.sin(v) * Math.sin(u) * rad], r: [r(-1.2, 0.4), r(0, 6), r(-0.8, 0.8)], s: r(0.16, 0.28) * Math.max(0.7, s), c: choose([0x55782f, 0x6f9440, 0x40602a], R) });
  }
  const tint = choose(flowers, R);
  for (let i = 0; i < 16; i += 1) {
    const u = R() * Math.PI * 2;
    const v = R() * 1.2;
    blooms.push({ p: [x + Math.sin(v) * Math.cos(u) * s, Math.cos(v) * s + 0.1, z + Math.sin(v) * Math.sin(u) * s], r: [r(0, 3), r(0, 3), 0], s: r(0.07, 0.12), c: tint });
  }
}

function garden(scene, uniforms, snowables) {
  const g = group(scene);
  // the raised bed
  const bed = group(g, [6.3, 0, -1.45]);
  box(bed, 5.1, 0.26, 3.9, MAT.soil, [0, 0.14, 0]);
  const timber = MAT.wood.clone();
  timber.color.set(0xd9b98c);
  for (const z of [-2.0, 2.0]) rbox(bed, 5.45, 0.4, 0.2, timber, [0, 0.2, z]);
  for (const x of [-2.62, 2.62]) rbox(bed, 0.2, 0.4, 3.85, timber, [x, 0.2, 0]);
  const clods = [];
  for (let i = 0; i < 500; i += 1) clods.push({ p: [r(-2.45, 2.45), 0.28, r(-1.85, 1.85)], r: [r(0, 3), r(0, 3), r(0, 3)], s: [r(0.03, 0.09), r(0.015, 0.045), r(0.03, 0.09)], c: choose([0x3b281a, 0x58391f, 0x2a1c12, 0x80592f], R) });
  const clodMesh = instances(bed, new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { rough: 1 }), clods, { shadow: false });
  // seedlings that were here when he moved in
  const sprigs = [];
  const radishes = [];
  for (const [x, z, h] of [[-1.9, -0.9, 0.5], [-0.8, -1.2, 0.62], [0.35, -0.3, 0.85], [1.6, -1.1, 0.45], [-1.6, 0.7, 0.3], [-0.5, 1.0, 0.28], [0.9, 0.9, 0.5], [1.9, 0.4, 0.36]]) {
    for (let i = 0; i < 14; i += 1) {
      const y = r(0.1, h);
      sprigs.push({ p: [x + r(-0.14, 0.14), 0.28 + y, z + r(-0.14, 0.14)], r: [r(-1.5, -0.5), r(0, 6), r(-0.4, 0.4)], s: r(0.1, 0.19), c: choose([0x6d9a3f, 0x85ae4c, 0x58823a], R) });
    }
    sprigs.push({ p: [x, 0.28 + h / 2, z], s: [0.07, h * 1.1, 0.07], c: 0x5f8236 });
    if (z > 0.5) radishes.push({ p: [x + 0.25, 0.31, z + 0.1], s: [0.07, 0.08, 0.07], c: 0xa8324a });
  }
  const seedlings = instances(bed, leafGeometry(), swayMaterial(std(0xffffff, { rough: 0.8, side: THREE.DoubleSide }), uniforms, 0.08), sprigs);
  const roots = instances(bed, new THREE.SphereGeometry(1, 10, 8), std(0xffffff, { rough: 0.5 }), radishes);
  snowables.hide.push({ mesh: seedlings, depth: 0.1, cold: true }, { mesh: roots, depth: 0.1, cold: true }, { mesh: clodMesh, depth: 0.1 });
  for (const [x, z, ry] of [[-0.9, 0.1, 0.6], [1.55, 1.25, -0.5]]) {
    const trowel = group(bed, [x, 0.34, z], ry);
    cyl(trowel, 0.05, 0.05, 0.34, MAT.wood, [-0.28, 0.03, 0], [0, 0, Math.PI / 2]);
    add(trowel, new THREE.ConeGeometry(0.16, 0.42, 4), MAT.tin, [0.12, 0, 0], [0, 0, -Math.PI / 2]).scale.z = 1;
    trowel.children[1].scale.set(1, 1, 0.28);
  }
  // mounds of snow over the bed once winter arrives
  for (let i = 0; i < 14; i += 1) snowables.mounds.push({ parent: bed, p: [r(-1.9, 1.9), 0.3, r(-1.3, 1.3)], s: [r(0.5, 0.9), r(0.1, 0.2), r(0.4, 0.8)] });
  for (const [x, z] of [[-2.2, -2], [0, -2], [2.2, -2], [-1.1, 2], [1.3, 2]]) snowables.mounds.push({ parent: bed, p: [x, 0.4, z], s: [0.75, 0.09, 0.14] });

  // mulch, stepping stones, tools, pots
  const mulch = [];
  for (let i = 0; i < 900; i += 1) {
    const x = r(2.6, 10.4);
    const z = r(-4.4, 2.2);
    if (inBed(x, z) || nearPath(x, z, 0.6)) continue;
    mulch.push({ p: [x, 0.02 + R() * 0.02, z], r: [0, r(0, 6), r(-0.2, 0.2)], s: [r(0.08, 0.2), 0.025, r(0.035, 0.07)], c: choose([0x8a5a32, 0x6d4526, 0xa8743f, 0x5a3a20], R) });
  }
  const chips = instances(g, new THREE.BoxGeometry(1, 1, 1), std(0xffffff, { rough: 0.95 }), mulch, { shadow: false });
  snowables.hide.push({ mesh: chips, depth: 0.08 });
  for (const [x, z] of [[9.6, 0.8], [10.0, -0.4], [9.7, -1.7]]) rbox(g, 0.85, 0.09, 0.6, MAT.rock, [x, 0.04, z], [0, r(-0.4, 0.4), 0], 0.04);
  wateringCan(g, [9.7, 0, -2.9], -2.6, 1.15);
  wateringCan(g, [2.4, 0, -5.4], 0.5);
  pot(g, [10.25, 0, -1.2], 1.25);
  const flowers = [];
  const bloomList = [];
  for (const [x, z, s] of [[1.3, -5.9, 1], [1.5, -4.1, 0.75], [1.1, -0.3, 0.9], [2.2, 1.9, 0.7]]) {
    pot(g, [x, 0, z], s);
    bush(flowers, bloomList, x, z, s * 0.34, [0xe8746a, 0xf2e6d8, 0xc78adf]);
    flowers.slice(-80).forEach((leaf) => { leaf.p[1] += 0.45 * s; });
    bloomList.slice(-16).forEach((bloom) => { bloom.p[1] += 0.45 * s; });
  }
  // hydrangeas along the house and roses at the back
  for (const [x, z] of [[1.0, -7.1], [1.7, -7.9], [0.9, -9.0], [2.8, -8.5]]) bush(flowers, bloomList, x, z, r(0.65, 0.95), [0xa9b8ea, 0xc3a6e0, 0xe9a8c4, 0xdfe8d0]);
  for (const [x, z, s] of [[8.6, -7.4, 1.25], [9.8, -6.1, 0.95], [7.2, -8.3, 0.9], [11, -7.6, 1.1], [5.0, -8.8, 0.75]]) bush(flowers, bloomList, x, z, s, [0xd9546a, 0xe87a80, 0xf0a4a0]);
  const bushes = instances(g, leafGeometry(), swayMaterial(std(0xffffff, { rough: 0.8, side: THREE.DoubleSide }), uniforms, 0.05), flowers);
  const blooms = instances(g, new THREE.DodecahedronGeometry(1, 1), std(0xffffff, { rough: 0.65, flatShading: true }), bloomList);
  snowables.foliage.push(bushes.material);
  snowables.hide.push({ mesh: blooms, depth: 0.01, cold: true });
  // picket fence
  const pickets = [];
  for (let x = 2.2; x <= 11.4; x += 0.36) pickets.push({ p: [x, 0.48, -9.6], s: [0.15, 0.95 + r(-0.05, 0.05), 0.07] });
  instances(g, new THREE.BoxGeometry(1, 1, 1), timber, pickets);
  for (const y of [0.32, 0.72]) rbox(g, 9.4, 0.08, 0.06, timber, [6.8, y, -9.66]);
}

function meadow(scene, uniforms, snowables) {
  const leaves = [];
  const blooms = [];
  for (const [x, z, s] of [[-15.5, 2, 0.9], [-13, 5.5, 0.7], [-9, 7.5, 0.55], [-2.5, 6.8, 0.6], [0.6, 4.6, 0.75], [-0.8, 8.8, 0.5], [9.5, 6.6, 0.65], [12.8, 7.4, 0.9], [19.5, 7.8, 0.8], [-16.5, -3, 1.1], [2.9, 8.2, 0.45]]) {
    bush(leaves, blooms, x, z, s, [0xf2e6d8, 0xe9c14e, 0xc78adf, 0xe8746a]);
  }
  for (let i = 0; i < 420; i += 1) {
    const x = r(-18, 14);
    const z = r(2.5, 12);
    if (nearPath(x, z, 1.1)) continue;
    blooms.push({ p: [x, r(0.12, 0.24), z], s: r(0.035, 0.065), c: choose([0xf6f0de, 0xf1cf55, 0xb99be0, 0xe98a7a], R) });
  }
  const shrubs = instances(scene, leafGeometry(), swayMaterial(std(0xffffff, { rough: 0.8, side: THREE.DoubleSide }), uniforms, 0.05), leaves);
  const flowers = instances(scene, new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { rough: 0.7 }), blooms, { shadow: false });
  snowables.foliage.push(shrubs.material);
  snowables.hide.push({ mesh: flowers, depth: 0.01, cold: true });
}

function park(scene, snowables) {
  const g = group(scene);
  // the little bench
  const bench = group(g, [16.6, 0, -2.4], -0.35);
  rbox(bench, 1.9, 0.12, 0.66, MAT.wood, [0, 0.56, 0]);
  rbox(bench, 1.9, 0.03, 0.04, MAT.darkWood, [0, 0.625, 0]);
  for (const x of [-0.74, 0.74]) for (const z of [-0.2, 0.2]) rbox(bench, 0.12, 0.56, 0.12, MAT.darkWood, [x, 0.27, z], [z * 0.35, 0, x * -0.12]);
  snowables.mounds.push({ parent: bench, p: [-0.62, 0.62, 0], s: [0.3, 0.07, 0.3] });
  // mossy rocks, mushrooms, a fallen log
  for (let i = 0; i < 38; i += 1) {
    const x = r(11, 27);
    const z = r(-12, 8);
    if (nearPath(x, z, 1.2)) continue;
    const s = r(0.14, 0.55);
    const rock = add(g, new THREE.DodecahedronGeometry(s, 1), MAT.rock, [x, s * 0.35, z], [r(0, 3), r(0, 3), 0]);
    rock.scale.y = 0.65;
    if (i % 3 === 0) snowables.mounds.push({ parent: g, p: [x, s * 0.72, z], s: [s * 0.8, s * 0.25, s * 0.8] });
  }
  const log = group(g, [21.4, 0.4, 0.4], 0.8);
  cyl(log, 0.4, 0.46, 3.2, MAT.bark, [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const x of [-1.61, 1.61]) cyl(log, x < 0 ? 0.44 : 0.38, x < 0 ? 0.44 : 0.38, 0.04, std(0xc29a68, { map: TEX.wood }), [x, 0, 0], [0, 0, Math.PI / 2]);
  snowables.mounds.push({ parent: log, p: [0, 0.4, 0], s: [1.5, 0.13, 0.3] });
  for (const [x, z] of [[20.4, 1.7], [20.8, 1.9], [13.0, -1.2], [14.1, -6.4], [14.4, -6.1], [22.4, -2.2]]) {
    const s = r(0.7, 1.3);
    cyl(g, 0.04 * s, 0.06 * s, 0.24 * s, MAT.bone, [x, 0.12 * s, z]);
    ball(g, 0.15 * s, std(0xa84a30, { rough: 0.5 }), [x, 0.24 * s, z], [1, 0.55, 1]);
  }
  // a signpost
  const sign = group(g, [11.6, 0, 3.9], 0.2);
  cyl(sign, 0.07, 0.09, 1.5, MAT.darkWood, [0, 0.75, 0]);
  rbox(sign, 1.15, 0.32, 0.08, MAT.wood, [0.2, 1.35, 0]);
  rbox(sign, 0.95, 0.26, 0.08, MAT.wood, [-0.15, 0.98, 0]);
}

export function buildOutdoors(scene, { quality, uniforms, snowables, anim }) {
  groundPlane(scene, snowables);
  greenery(scene, uniforms, quality, snowables);
  trees(scene, uniforms, quality, snowables);
  garden(scene, uniforms, snowables);
  park(scene, snowables);
  meadow(scene, uniforms, snowables);

  // fireflies on warm evenings, drifting motes by day
  const n = 140;
  const base = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) base.set([r(10, 25), r(0.4, 4.5), r(-10, 5)], i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
  const flies = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTexture, color: 0xffe6a0, size: 0.13, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(flies);
  anim.updates.push((t, dt, weather) => {
    flies.visible = (weather?.temp ?? 15) > 4 && !['rain', 'storm', 'snow', 'blizzard'].includes(weather?.sky);
    const p = geo.attributes.position;
    for (let i = 0; i < n; i += 1) {
      p.setXYZ(i, base[i * 3] + Math.sin(t * 0.31 + i) * 0.5, base[i * 3 + 1] + Math.sin(t * 0.52 + i * 2) * 0.3, base[i * 3 + 2] + Math.cos(t * 0.27 + i) * 0.5);
    }
    p.needsUpdate = true;
  });

  // snow caps, hidden until there is snow on the ground
  const snow = std(0xf1f4fa, { rough: 0.85 });
  snowables.caps = [];
  for (const m of snowables.mounds) {
    const cap = ball(m.parent, 1, snow, m.p, m.s, 14);
    cap.visible = false;
    snowables.caps.push(cap);
  }
  for (const roof of snowables.roofs) {
    const cap = rbox(scene, roof.size[0], 0.12, roof.size[1], snow, roof.pos.toArray(), [0, 0, 0], 0.06);
    cap.rotation.copy(roof.rot);
    cap.visible = false;
    snowables.caps.push(cap);
  }
}
