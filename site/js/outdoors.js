// Ground, the vegetable garden, the nature park and the forest around it all.
import { growTree } from './trees.js?v=20261225d';
import { GROVE } from './growth.js?v=20261225d';
import { inShops, inShopView, nearTrail } from './shopData.js?v=20261225d';
import { PATH, STREAM, POND, BRIDGES, deckLift } from './crossings.js?v=20261225d';
import { clearOfTown } from './townLayout.js?v=20261225d';
import { groundHeight, meadowDensity, SNOW_BLEND_GLSL } from './terrain.js?v=20261225d';
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, tube, lathe, instances, glowTexture, canvasTexture, rng, between, choose, lowDetail } from './kit.js?v=20261225d';

let R = rng(49);
// a separate stream for the western additions, so adding them never reshuffles the rest
const RW = rng(8801);
const withWest = (fn) => { const keep = R; R = RW; try { fn(); } finally { R = keep; } };
const r = (a, b) => between(a, b, R);

// Dirt path from the porch, past the garden, into the park
// (geometry in crossings.js, shared with the bridge decks).
const pathCurve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(x, 0, z)));
const pathSamples = pathCurve.getPoints(160);
export const nearPath = (x, z, d = 1.1) => pathSamples.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d);

// A path leaves the garden gate, runs along the front of the house and the
// meadow, and ends at the open front of the library to the west.
export const LIBRARY_PATH = [[3.3, 0.6], [2.4, 2.6], [1.2, 4.6], [-1, 5.0], [-6, 4.8], [-14, 4.8], [-21, 4.4], [-26, 3.2], [-30.6, 1.8]];
const libraryCurve = new THREE.CatmullRomCurve3(LIBRARY_PATH.map(([x, z]) => new THREE.Vector3(x, 0, z)));
const librarySamples = libraryCurve.getPoints(160);
export const nearLibraryPath = (x, z, d = 1) => librarySamples.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d);

// The stream behind the house and the pond by his bench
// (geometry in crossings.js).
const streamCurve = new THREE.CatmullRomCurve3(STREAM.map(([x, z]) => new THREE.Vector3(x, 0, z)));
const streamSamples = streamCurve.getPoints(220);
export const nearStream = (x, z, d = 1.5) =>
  streamSamples.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d) || (x - POND[0]) ** 2 + (z - POND[1]) ** 2 < (POND[2] + d) ** 2;

// the cottage and the rooms he will add on its west side
// the twelve grove spruces behind the cottage are managed by grove.js
const nearGrove = (x, z, d = 3) => GROVE.some(([gx, gz]) => (gx - x) ** 2 + (gz - z) ** 2 < d * d);
const inHouse = (x, z) => x > -22.5 && x < 1.8 && z > -9 && z < 1;
const inBed = (x, z) => x > 3.4 && x < 9.2 && z > -3.8 && z < 0.9;
// the library to the west, its front yard and the hammock clearing, kept clear of anything wild
export const inLibraryGrounds = (x, z) => x > -43.5 && x < -23.5 && z > -10 && z < 5;

// Meshes that sway in the wind.
function swayMaterial(material, uniforms, amount) {
  const season = { uLeaf: { value: 1 }, uTint: { value: new THREE.Color(0xffffff) }, uTintAmt: { value: 0 } };
  material.userData.season = season;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.uniforms.uLeaf = season.uLeaf;
    shader.uniforms.uTint = season.uTint;
    shader.uniforms.uTintAmt = season.uTintAmt;
    shader.fragmentShader = `uniform vec3 uTint;\nuniform float uTintAmt;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float sl = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
      diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (0.55 + sl * 1.6), uTintAmt);`,
    );
    shader.vertexShader = `uniform float uTime;\nuniform float uWind;\nuniform float uLeaf;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed *= uLeaf;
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

function boughGeometry(low = false) {
  const seg = low ? 12 : 26;
  const geo = new THREE.ConeGeometry(1, 1.5, seg, low ? 3 : 5, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const tooth = Math.round((a / (Math.PI * 2)) * seg) % 2 ? 1.18 : 0.8;
    const jitter = 1 + Math.sin(a * 7 + y * 11) * 0.12;
    p.setXYZ(i, x * tooth * jitter, y - (tooth > 1 ? 0.14 : 0) * (0.75 - y), z * tooth * jitter);
  }
  geo.computeVertexNormals();
  return geo;
}

// the land's shape (flat, then hills easing in) lives in terrain.js
function groundPlane(scene, snowables, low = false) {
  // Low: 320k ground tris -> ~25k; hills still read, texture carries detail
  const geo = low ? new THREE.PlaneGeometry(492, 470, 112, 108) : new THREE.PlaneGeometry(492, 470, 410, 390);
  geo.rotateX(-Math.PI / 2);
  geo.translate(74, 0, 65);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2.74, uv.getY(i) * 3.14);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const z = p.getZ(i);
    // flat where he lives, rolling hills further out
    p.setY(i, groundHeight(x, z));
  }
  geo.computeVertexNormals();
  const material = std(0xffffff, { map: TEX.ground, rough: 1 });
  const blend = { uDormant: { value: 0 }, uSnow: { value: 0 } };
  material.userData.dormant = blend;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDry = { value: TEX.groundDry };
    shader.uniforms.uDormant = blend.uDormant;
    shader.uniforms.uSnow = blend.uSnow;
    shader.fragmentShader = `uniform sampler2D uDry;\nuniform float uDormant;\nuniform float uSnow;\n${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uDry, vMapUv).rgb * diffuse, uDormant);
      ${SNOW_BLEND_GLSL}`,
    );
  };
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
  for (let i = 0; i < (low ? 180 : 700); i += 1) {
    const pt = pathCurve.getPoint(R());
    pebbles.push({ p: [pt.x + r(-0.9, 0.9), 0.015, pt.z + r(-0.9, 0.9)], s: [r(0.025, 0.085), r(0.015, 0.035), r(0.025, 0.085)], r: [0, r(0, 6), 0], c: choose([0xb5a68b, 0x8f8069, 0xcdbfa2, 0x75664f], R) });
  }
  instances(scene, new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { rough: 0.95 }), pebbles.filter((p) => !inShops(p.p[0], p.p[2])), { shadow: false });

  // the path to the library door
  const spur = MAT.dirt.clone();
  spur.side = THREE.DoubleSide;
  add(scene, ribbonGeo(libraryCurve, 160, () => 0.66, 0.014, 0.14), spur, [0, 0, 0], [0, 0, 0], false);
  snowables.paths.push(spur);
}

function greenery(scene, uniforms, quality, snowables) {
  // grass tufts
  const blade = new THREE.ConeGeometry(0.018, 0.3, 3, 2);
  blade.translate(0, 0.15, 0);
  const tufts = [];
  const want = quality === 'low' ? 1100 : 9500;
  let guard = 0;
  while (tufts.length < want && guard < want * 6) {
    guard += 1;
    const x = r(-50, 34);
    const z = r(-22, 14);
    if (inHouse(x, z) || inBed(x, z) || inLibraryGrounds(x, z) || nearPath(x, z, 0.85) || nearLibraryPath(x, z, 0.85) || nearStream(x, z, 1.3)) continue;
    const cx = r(0.7, 1.35);
    for (let k = 0; k < 3; k += 1) tufts.push({ p: [x + r(-0.09, 0.09), -0.02, z + r(-0.09, 0.09)], r: [r(-0.35, 0.35), r(0, 6), r(-0.35, 0.35)], s: [1, cx * r(0.5, 1.1), 1], c: choose([0x7f9a4a, 0x9db35c, 0x67823b, 0xaebd68], R) });
  }
  // the southern meadow the trail crosses: its own tufts, drawn after the
  // originals so the old grass never reshuffles
  const southWant = quality === 'low' ? 280 : 2300;
  guard = 0;
  let south = 0;
  while (south < southWant && guard < southWant * 6) {
    guard += 1;
    const x = r(-20, 12);
    const z = r(14, 33);
    if (inShops(x, z) || nearTrail(x, z, 0.85)) continue;
    const cx = r(0.7, 1.35);
    for (let k = 0; k < 3; k += 1) tufts.push({ p: [x + r(-0.09, 0.09), -0.02, z + r(-0.09, 0.09)], r: [r(-0.35, 0.35), r(0, 6), r(-0.35, 0.35)], s: [1, cx * r(0.5, 1.1), 1], c: choose([0x7f9a4a, 0x9db35c, 0x67823b, 0xaebd68], R) });
    south += 1;
  }
  // the outskirts: grass thinning gradually into the hills on every side,
  // so the meadow never ends at a straight edge. Its own random stream,
  // drawn last, so the older grass never reshuffles.
  const RO = rng(5150);
  const rO = (a, b) => between(a, b, RO);
  const outWant = quality === 'low' ? 500 : 3800;
  let out = 0;
  guard = 0;
  while (out < outWant && guard < outWant * 8) {
    guard += 1;
    const x = rO(-74, 54);
    const z = rO(-44, 58);
    const density = meadowDensity(x, z);
    if (density >= 1 || RO() > density) continue;
    if (inHouse(x, z) || inBed(x, z) || inLibraryGrounds(x, z) || nearPath(x, z, 0.85) || nearLibraryPath(x, z, 0.85) || nearStream(x, z, 1.3) || inShops(x, z) || nearTrail(x, z, 0.85) || !clearOfTown(x, z, 0.3)) continue;
    const y = groundHeight(x, z);
    const cx = rO(0.7, 1.35);
    for (let k = 0; k < 3; k += 1) tufts.push({ p: [x + rO(-0.09, 0.09), y, z + rO(-0.09, 0.09)], r: [rO(-0.35, 0.35), rO(0, 6), rO(-0.35, 0.35)], s: [1, cx * rO(0.5, 1.1), 1], c: choose([0x7f9a4a, 0x9db35c, 0x67823b, 0xaebd68], RO) });
    out += 1;
  }
  const grass = instances(scene, blade, swayMaterial(std(0xffffff, { rough: 0.95 }), uniforms, 0.22), tufts.filter((t) => !inShops(t.p[0], t.p[2]) && !nearTrail(t.p[0], t.p[2], 0.9)), { shadow: false });
  snowables.hide.push({ mesh: grass, depth: 0.12 });
  snowables.seasonal.push({ mesh: grass, kind: 'grass' });

  // ferns through the park
  const fronds = [];
  for (let i = 0; i < (quality === 'low' ? 28 : 150); i += 1) {
    const x = r(11, 31);
    const z = r(-17, 9);
    if (nearPath(x, z, 1.4) || nearStream(x, z, 1.2) || inLibraryGrounds(x, z) || (Math.abs(x - 16.6) < 1.6 && Math.abs(z + 2.4) < 1.6)) continue;
    const s = r(0.55, 1.15);
    const tint = choose([0x4d6b32, 0x5f7f3a, 0x3f592a, 0x728a40], R);
    for (let k = 0; k < 8; k += 1) fronds.push({ p: [x, 0.05, z], r: [0, (k / 8) * Math.PI * 2 + r(-0.3, 0.3), r(-0.15, 0.35)], s, c: tint });
  }
  const ferns = instances(scene, frondGeometry(), swayMaterial(std(0xffffff, { rough: 0.85, side: THREE.DoubleSide }), uniforms, 0.05), fronds.filter((f) => !inShops(f.p[0], f.p[2])));
  snowables.foliage.push(ferns.material);
  snowables.seasonal.push({ mesh: ferns, kind: 'fern' });

  // fallen leaves
  const litter = [];
  for (let i = 0; i < (quality === 'low' ? 260 : 900); i += 1) {
    const x = r(11, 27);
    const z = r(-11, 8);
    if (nearStream(x, z, 1.2) || inLibraryGrounds(x, z) || nearLibraryPath(x, z, 1.1)) continue;
    litter.push({ p: [x, 0.03 + R() * 0.015, z], r: [-Math.PI / 2 + r(-0.25, 0.25), 0, r(0, 6)], s: r(0.09, 0.19), c: choose([0x9a6a30, 0x7d5a2c, 0xb0813a, 0x6a4a26], R) });
  }
  const leaves = instances(scene, leafGeometry(), std(0xffffff, { rough: 0.9, side: THREE.DoubleSide }), litter.filter((l) => !inShops(l.p[0], l.p[2])), { shadow: false });
  snowables.hide.push({ mesh: leaves, depth: 0.05, season: 'litter' });
}

// trunk boxes for the visitor's collision world (Dec 23): filled by
// trees() below with exactly the trees that survive the scatter
// filters, so nobody walks through a trunk that is really there
export const TREE_BLOCKERS = [];
const trunkBox = (x, z, r) => ({ x0: x - r, x1: x + r, y0: 0, y1: 6, z0: z - r, z1: z + r });

function trees(scene, uniforms, quality, snowables) {
  const low = quality === 'low';
  const near = [0, 1, 2, 3].map((i) => growTree({ seed: 100 + i, levels: low ? 2 : 4, sides: low ? 5 : 7 }));
  const far = [0, 1, 2, 3].map((i) => growTree({ seed: 200 + i, levels: low ? 2 : 3, sides: low ? 4 : 5 }));
  const placed = Array.from({ length: 8 }, () => []);
  const leaves = [];
  const spruce = [];
  const palette = [0x55742f, 0x6d8c3a, 0x3f5c27, 0x8aa047, 0x4a6a30];
  const hang = (x, y, z, count, size, scale) => {
    for (let k = 0; k < count; k += 1) {
      leaves.push({ p: [x + r(-0.3, 0.3) * scale, y + r(-0.25, 0.25) * scale, z + r(-0.3, 0.3) * scale], r: [r(-1.4, 0.2), r(0, 6), r(-0.6, 0.6)], s: size * r(0.7, 1.25), c: choose(palette, R) });
    }
  };

  // seven old giants near the trail, each with its own branching crown
  const big = [[12.3, -3.6, 0.85], [13.4, -9.4, 0.7], [23.0, -4.4, 0.95], [21.8, -10.8, 0.75], [34.0, -1.6, 0.7], [15.2, -13.5, 0.6], [32.4, 10.8, 0.5]];
  const giant = ([x, z, thick], n) => {
    if (!clearOfTown(x, z, 3)) return;
    if (nearStream(x, z, 2.6)) return;
    TREE_BLOCKERS.push(trunkBox(x, z, thick * 0.55));
    const g = group(scene, [x, 0, z]);
    const tree = growTree({ seed: 300 + n, height: r(8, 10), trunk: thick * 0.75, levels: low ? 3 : 5, sides: low ? 6 : 10 });
    add(g, tree.geometry, MAT.bark);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + r(-0.4, 0.4);
      tube(g, [[Math.cos(a) * thick * 0.5, thick * 0.9, Math.sin(a) * thick * 0.5], [Math.cos(a) * thick * 1.4, 0.22, Math.sin(a) * thick * 1.4], [Math.cos(a + 0.2) * thick * 2.4, -0.06, Math.sin(a + 0.2) * thick * 2.4]], thick * 0.16, MAT.bark, 12);
    }
    for (const t of tree.tips) hang(x + t.x, t.y, z + t.z, low ? 2 : 5, low ? 0.55 : 0.4, 1.2);
  };
  big.forEach(giant);

  const plant = (x, ground, z, s) => {
    if (!clearOfTown(x, z, 1.6 * s)) return;
    const isNear = x > 8 && z > -14;
    const idx = Math.floor(R() * 4);
    const tree = (isNear ? near : far)[idx];
    const rot = r(0, 6.28);
    placed[(isNear ? 0 : 4) + idx].push({ p: [x, ground, z], r: [0, rot, 0], s });
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    // deep in the forest, in the haze, a few bigger leaves do the job of many small ones
    const deep = z < -32;
    const per = isNear ? (low ? 2 : 6) : deep ? 1 : low ? 1 : 3;
    const size = (isNear ? (low ? 0.55 : 0.36) : deep ? 1.0 : low ? 0.85 : 0.6) * Math.max(0.85, s * 0.9);
    for (const t of tree.tips) hang(x + (t.x * cos + t.z * sin) * s, ground + t.y * s, z + (-t.x * sin + t.z * cos) * s, per, size, s);
  };
  const addTree = (x, z, s) => {
    if (!clearOfTown(x, z, 1.6 * s)) return;
    if (nearStream(x, z, 2.2) || inHouse(x, z) || nearGrove(x, z, 3.2) || inLibraryGrounds(x, z) || nearLibraryPath(x, z, 2.2)) return;
    const ground = groundHeight(x, z);
    if (R() < 0.42) spruce.push([x, ground, z, s]);
    else plant(x, ground, z, s);
  };
  // the great forest behind the cottage: far deeper and wider than the old fringe, densest close to the house
  for (let i = 0; i < (low ? 200 : 440); i += 1) {
    const x = r(-70, 80);
    const z = -10.5 - Math.pow(R(), 1.6) * 80;
    if (nearPath(x, z, 2)) continue;
    addTree(x, z, r(0.8, 1.7));
  }
  for (let i = 0; i < 46; i += 1) addTree(r(29, 44), r(-10, 15), r(0.9, 1.5));
  for (let i = 0; i < 30; i += 1) { const x = r(-23, -17); const z = r(-12, 14); if (!inHouse(x, z) && z > -9) addTree(x, z, r(0.9, 1.5)); }
  addTree(10.2, -8.2, 1.15);
  for (let i = 0; i < 34; i += 1) {
    const x = r(9, 30);
    const z = r(-19, -11);
    if (!nearPath(x, z, 1.8) && !nearStream(x, z, 2.2)) plant(x, 0, z, r(1.0, 1.4));
  }
  // the wider western woods, and the two old trees at the library's left end
  // that a hammock will hang between
  withWest(() => {
    for (let i = 0; i < (low ? 40 : 90); i += 1) {
      const x = r(-70, -44);
      const z = r(-30, 16);
      if (!nearStream(x, z, 2.2)) addTree(x, z, r(0.9, 1.6));
    }
    for (let i = 0; i < (low ? 26 : 60); i += 1) {
      const x = r(-60, -21);
      const z = r(-30, -11);
      if (!nearStream(x, z, 2.2)) addTree(x, z, r(0.9, 1.6));
    }
    giant([-39.6, -6.3, 1.05], 20);
    giant([-39.3, -1.5, 1.0], 21);
  });
  // the far treelines: a southern band behind the shops and a sparse
  // eastern fringe, so the hills read as wooded country from every view
  // instead of bare ground running out. Their own stream, planted last.
  const RT = rng(90210);
  const keepR = R;
  R = RT;
  try {
    const southWant = low ? 70 : 170;
    let south = 0;
    let guard = 0;
    while (south < southWant && guard < southWant * 6) {
      guard += 1;
      const x = r(-72, 62);
      const z = r(38, 80);
      const band = 0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, (z - 38) / 42));
      if (RT() > band) continue;
      addTree(x, z, r(1.0, 1.8));
      south += 1;
    }
    const eastWant = low ? 30 : 75;
    let east = 0;
    guard = 0;
    while (east < eastWant && guard < eastWant * 6) {
      guard += 1;
      const x = r(46, 96);
      const z = r(-26, 36);
      if (RT() > 0.55) continue;
      addTree(x, z, r(1.0, 1.7));
      east += 1;
    }
    // Dec 23: Winterpeg quadrupled east and south, swallowing most
    // of the two bands above (clearOfTown rejects them). Plant the
    // treelines again beyond the new edges so the town still sits
    // in wooded country instead of on a bare plain.
    const south2Want = low ? 45 : 110;
    let south2 = 0;
    guard = 0;
    while (south2 < south2Want && guard < south2Want * 6) {
      guard += 1;
      const x = r(-30, 272);
      const z = r(124, 162);
      if (RT() > 0.75) continue;
      addTree(x, z, r(1.0, 1.8));
      south2 += 1;
    }
    const east2Want = low ? 35 : 85;
    let east2 = 0;
    guard = 0;
    while (east2 < east2Want && guard < east2Want * 6) {
      guard += 1;
      const x = r(266, 302);
      const z = r(-26, 124);
      if (RT() > 0.6) continue;
      addTree(x, z, r(1.0, 1.7));
      east2 += 1;
    }
  } finally {
    R = keepR;
  }
  [...near, ...far].forEach((tree, i) => {
    const kept = placed[i].filter((t) => !inShops(t.p[0], t.p[2]) && !inShopView(t.p[0], t.p[2]) && !nearTrail(t.p[0], t.p[2], 2.2) && clearOfTown(t.p[0], t.p[2], 1.6 * (t.s ?? 1)));
    for (const t of kept) TREE_BLOCKERS.push(trunkBox(t.p[0], t.p[2], 0.22 * (t.s ?? 1)));
    if (kept.length) instances(scene, tree.geometry, MAT.bark, kept);
  });

  const canopyLeaves = leaves.filter((l) => !inShops(l.p[0], l.p[2]) && !inShopView(l.p[0], l.p[2]) && !nearTrail(l.p[0], l.p[2], 2.2) && clearOfTown(l.p[0], l.p[2], 0));
  const canopy = instances(scene, leafGeometry(), swayMaterial(std(0xffffff, { rough: 0.8, side: THREE.DoubleSide }), uniforms, 0.09), canopyLeaves);
  canopy.userData.total = canopyLeaves.length;
  snowables.canopy.push(canopy);
  snowables.seasonal.push({ mesh: canopy, kind: 'canopy' });

  // evergreens stay green all year
  const tiers = [];
  for (const [x, y, z, s] of spruce) {
    const mine = [];
    for (let k = 0; k < (z < -32 ? 3 : 4); k += 1) mine.push({ p: [x, y + (1.1 + k * 0.95) * s, z], s: [s * (1.45 - k * 0.28), s * 1.1, s * (1.45 - k * 0.28)], r: [0, r(0, 6), 0], c: choose([0x2f4a32, 0x39563a, 0x28402c], R) });
    if (!inShops(x, z) && !inShopView(x, z) && !nearTrail(x, z, 2.2) && clearOfTown(x, z, 1.6 * s)) {
      tiers.push(...mine);
      TREE_BLOCKERS.push(trunkBox(x, z, 0.2 * s));
    }
  }
  const pines = instances(scene, boughGeometry(low), std(0xffffff, { rough: 0.95, flatShading: true, side: THREE.DoubleSide }), tiers);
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
  for (let i = 0; i < (lowDetail() ? 140 : 500); i += 1) clods.push({ p: [r(-2.45, 2.45), 0.28, r(-1.85, 1.85)], r: [r(0, 3), r(0, 3), r(0, 3)], s: [r(0.03, 0.09), r(0.015, 0.045), r(0.03, 0.09)], c: choose([0x3b281a, 0x58391f, 0x2a1c12, 0x80592f], R) });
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
  snowables.seasonal.push({ mesh: bushes, kind: 'shrub' });
  snowables.hide.push({ mesh: blooms, depth: 0.01, cold: true, season: 'bloom' });
  // picket fence
  const pickets = [];
  for (let x = 2.2; x <= 11.4; x += 0.36) pickets.push({ p: [x, 0.48, -9.6], s: [0.15, 0.95 + r(-0.05, 0.05), 0.07] });
  instances(g, new THREE.BoxGeometry(1, 1, 1), timber, pickets);
  for (const y of [0.32, 0.72]) rbox(g, 9.4, 0.08, 0.06, timber, [6.8, y, -9.66]);
}

function meadow(scene, uniforms, snowables) {
  const leaves = [];
  const blooms = [];
  for (const [x, z, s] of [[-17.5, 7.2, 0.9], [-13, 5.5, 0.7], [-9, 7.5, 0.55], [-1.8, 7.0, 0.6], [0.6, 4.6, 0.75], [-0.8, 8.8, 0.5], [9.5, 6.6, 0.65], [12.8, 7.4, 0.9], [19.5, 7.8, 0.8], [-22.5, 8.6, 1.1], [2.9, 8.2, 0.45]]) {
    bush(leaves, blooms, x, z, s, [0xf2e6d8, 0xe9c14e, 0xc78adf, 0xe8746a]);
  }
  for (let i = 0; i < 420; i += 1) {
    const x = r(-18, 14);
    const z = r(2.5, 12);
    if (nearPath(x, z, 1.1)) continue;
    blooms.push({ p: [x, r(0.12, 0.24), z], s: r(0.035, 0.065), c: choose([0xf6f0de, 0xf1cf55, 0xb99be0, 0xe98a7a], R) });
  }
  const shrubs = instances(scene, leafGeometry(), swayMaterial(std(0xffffff, { rough: 0.8, side: THREE.DoubleSide }), uniforms, 0.05), leaves);
  const flowers = instances(scene, new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { rough: 0.7 }), blooms.filter((b) => !nearTrail(b.p[0], b.p[2], 0.9)), { shadow: false });
  snowables.foliage.push(shrubs.material);
  snowables.seasonal.push({ mesh: shrubs, kind: 'shrub' });
  snowables.hide.push({ mesh: flowers, depth: 0.01, cold: true, season: 'bloom' });
}

function ribbonGeo(curve, n, half, y, uvScale) {
  const verts = [];
  const uvs = [];
  const idx = [];
  curve.getPoints(n).forEach((pt, i) => {
    const t = curve.getTangent(i / n);
    const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
    const w = half(i);
    for (const s of [-1, 1]) verts.push(pt.x + side.x * w * s, y, pt.z + side.z * w * s);
    uvs.push(0, i * uvScale, 1, i * uvScale);
    if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function waterMaterial() {
  const map = canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#3b6a6e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i += 1) {
      g.strokeStyle = choose(['#9fd0d0', '#7ab4ba', '#d7f0ec', '#285458'], R);
      g.globalAlpha = between(0.12, 0.5, R);
      g.lineWidth = between(1, 3.5, R);
      const x = R() * w;
      const y = R() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + r(-12, 12), y + 14, x + r(-12, 12), y + 30, x + r(-6, 6), y + r(40, 80));
      g.stroke();
    }
  });
  return new THREE.MeshPhysicalMaterial({ map, color: 0xffffff, roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6, side: THREE.DoubleSide });
}

// A wooden footbridge at each place the park path crosses the creek
// (crossings.js finds both; the stream loops back across the path, so
// one span was never enough). Deck profile is deckLift from
// crossings.js, the same numbers Explore walks on.
function bridge(scene, snowables) {
  const snowMat = std(0xe8eef4, { rough: 0.9 });
  for (const b of BRIDGES) {
    const g = group(scene, [b.x, 0, b.z], b.angle);
    for (let k = 0; k <= 12; k += 1) {
      const z = -1.8 + k * 0.3;
      rbox(g, 1.5, 0.07, 0.27, k % 2 ? MAT.wood : MAT.darkWood, [0, deckLift(z), z], [Math.sin(z * 0.9) * 0.18, 0, 0], 0.02);
      const cap = rbox(g, 1.44, 0.035, 0.24, snowMat, [0, deckLift(z) + 0.05, z], [Math.sin(z * 0.9) * 0.18, 0, 0], 0.015);
      snowables.caps.push(cap);
    }
    for (const x of [-0.62, 0.62]) {
      for (let k = 0; k < 12; k += 1) {
        const z0 = -1.8 + k * 0.3;
        rbox(g, 0.1, 0.1, 0.34, MAT.darkWood, [x, deckLift(z0 + 0.15) - 0.07, z0 + 0.15], [Math.atan2(deckLift(z0 + 0.3) - deckLift(z0), 0.3) * -1, 0, 0], 0.02);
      }
      for (const z of [-1.7, -0.6, 0.6, 1.7]) rbox(g, 0.1, 0.62, 0.1, MAT.darkWood, [x * 1.08, deckLift(z) + 0.28, z], [0, 0, 0], 0.03);
      for (let k = 0; k < 6; k += 1) {
        const z0 = -1.7 + k * 0.567;
        rbox(g, 0.07, 0.07, 0.62, MAT.wood, [x * 1.08, deckLift(z0 + 0.28) + 0.5, z0 + 0.28], [-Math.atan2(deckLift(z0 + 0.567) - deckLift(z0), 0.567), 0, 0], 0.02);
        const railCap = rbox(g, 0.09, 0.03, 0.6, snowMat, [x * 1.08, deckLift(z0 + 0.28) + 0.55, z0 + 0.28], [-Math.atan2(deckLift(z0 + 0.567) - deckLift(z0), 0.567), 0, 0], 0.012);
        snowables.caps.push(railCap);
      }
    }
    for (const z of [-2.0, 2.0]) rbox(g, 2.0, 0.34, 0.7, MAT.stone, [0, 0.1, z], [0, 0, 0], 0.08);
  }
}

function stream(scene, uniforms, snowables, anim) {
  const g = group(scene);
  const water = waterMaterial();
  const bank = std(0x3a2a1c, { map: TEX.soil, rough: 1, side: THREE.DoubleSide });
  const n = 240;
  const wide = (i) => 0.78 + Math.sin(i * 0.21) * 0.16 + (i > n - 28 ? (i - (n - 28)) * 0.012 : 0);
  add(g, ribbonGeo(streamCurve, n, (i) => wide(i) + 0.55 + Math.sin(i * 0.5) * 0.12, 0.012, 0.1), bank, [0, 0, 0], [0, 0, 0], false);
  add(g, ribbonGeo(streamCurve, n, wide, 0.034, 0.16), water, [0, 0, 0], [0, 0, 0], false);

  // the pond
  const pondGeo = new THREE.CircleGeometry(1, 40);
  pondGeo.rotateX(-Math.PI / 2);
  const pp = pondGeo.attributes.position;
  for (let i = 1; i < pp.count; i += 1) {
    const a = Math.atan2(pp.getZ(i), pp.getX(i));
    const k = 1 + Math.sin(a * 3) * 0.13 + Math.sin(a * 5 + 1) * 0.07;
    pp.setX(i, pp.getX(i) * k);
    pp.setZ(i, pp.getZ(i) * k);
  }
  const mud = add(g, pondGeo.clone(), bank, [POND[0], 0.013, POND[1]], [0, 0, 0], false);
  mud.scale.set(POND[2] + 0.7, 1, POND[2] + 0.55);
  const pond = add(g, pondGeo.clone(), water, [POND[0], 0.036, POND[1]], [0, 0, 0], false);
  pond.scale.set(POND[2], 1, POND[2] * 0.9);

  // bank stones, reeds and cattails
  const stones = [];
  const reeds = [];
  const lilies = [];
  const blooms = [];
  const pts = streamCurve.getPoints(n);
  pts.forEach((pt, i) => {
    const t = streamCurve.getTangent(i / n);
    const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
    for (const s of [-1, 1]) {
      if (R() < 0.7) {
        const d = wide(i) + r(0.05, 0.5);
        stones.push({ p: [pt.x + side.x * d * s, 0.03, pt.z + side.z * d * s], s: [r(0.1, 0.34), r(0.07, 0.2), r(0.1, 0.34)], r: [r(0, 3), r(0, 6), 0], c: choose([0x9a917f, 0x7d7566, 0xb0a78f], R) });
      }
      if (R() < 0.5) {
        const d = wide(i) + r(0.3, 0.9);
        for (let k = 0; k < 5; k += 1) reeds.push({ p: [pt.x + side.x * d * s + r(-0.12, 0.12), 0, pt.z + side.z * d * s + r(-0.12, 0.12)], s: [1, r(0.4, 0.85), 1], r: [r(-0.15, 0.15), r(0, 6), r(-0.15, 0.15)], c: choose([0x6c8a3c, 0x829a48, 0x58742e], R) });
      }
    }
  });
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2;
    const d = POND[2] * r(1.0, 1.35);
    const x = POND[0] + Math.cos(a) * d;
    const z = POND[1] + Math.sin(a) * d * 0.92;
    stones.push({ p: [x, 0.04, z], s: [r(0.14, 0.4), r(0.1, 0.24), r(0.14, 0.4)], r: [0, r(0, 6), 0], c: choose([0x9a917f, 0x7d7566, 0xb0a78f], R) });
    if (i % 2 === 0) for (let k = 0; k < 5; k += 1) reeds.push({ p: [x + r(-0.2, 0.2), 0, z + r(-0.2, 0.2)], s: [1, r(0.45, 0.9), 1], r: [r(-0.15, 0.15), r(0, 6), r(-0.15, 0.15)], c: choose([0x6c8a3c, 0x829a48], R) });
  }
  for (let i = 0; i < 9; i += 1) {
    const a = r(0, 6.3);
    const d = r(0.2, 1.4);
    const x = POND[0] + Math.cos(a) * d;
    const z = POND[1] + Math.sin(a) * d * 0.85;
    lilies.push({ p: [x, 0.05, z], r: [-Math.PI / 2, 0, r(0, 6)], s: r(0.18, 0.3), c: choose([0x4f8a3c, 0x62a047], R) });
    if (i % 3 === 0) blooms.push({ p: [x, 0.09, z], s: 0.07, c: 0xf0b8c8 });
  }
  instances(g, new THREE.DodecahedronGeometry(1, 1), MAT.rock, stones);
  const blade = new THREE.ConeGeometry(0.022, 1, 4, 3);
  blade.translate(0, 0.5, 0);
  const reedMesh = instances(g, blade, swayMaterial(std(0xffffff, { rough: 0.8, side: THREE.DoubleSide }), uniforms, 0.1), reeds, { shadow: false });
  instances(g, new THREE.CircleGeometry(1, 14), std(0xffffff, { rough: 0.6, side: THREE.DoubleSide }), lilies, { shadow: false });
  const flowerMesh = instances(g, new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { rough: 0.5 }), blooms, { shadow: false });
  snowables.hide.push({ mesh: reedMesh, depth: 0.05 }, { mesh: flowerMesh, depth: 0.01, cold: true, season: 'bloom' });
  snowables.seasonal.push({ mesh: reedMesh, kind: 'grass' });
  bridge(scene, snowables);

  // flowing water; it stills and whitens when it is properly cold
  anim.updates.push((t, dt, weather) => {
    const frozen = (weather?.temp ?? 10) < -3;
    water.color.set(frozen ? 0xe4eef4 : 0xffffff);
    water.opacity = frozen ? 0.97 : 0.86;
    if (!frozen) water.map.offset.y -= dt * 0.22 * (1 + (weather?.sky === 'rain' || weather?.sky === 'storm' ? 0.8 : 0));
  });
}

function park(scene, snowables) {
  const g = group(scene);
  // the little bench
  const bench = group(g, [16.6, 0, -2.4], -2.39);
  rbox(bench, 1.9, 0.12, 0.66, MAT.wood, [0, 0.56, 0]);
  rbox(bench, 1.9, 0.03, 0.04, MAT.darkWood, [0, 0.625, 0]);
  for (const x of [-0.74, 0.74]) for (const z of [-0.2, 0.2]) rbox(bench, 0.12, 0.56, 0.12, MAT.darkWood, [x, 0.27, z], [z * 0.35, 0, x * -0.12]);
  snowables.mounds.push({ parent: bench, p: [-0.62, 0.62, 0], s: [0.3, 0.07, 0.3] });
  // a second bench out where the park runs deep, facing the water
  const far = group(g, [24.6, 0, -7.6], 2.5);
  rbox(far, 1.9, 0.12, 0.66, MAT.wood, [0, 0.56, 0]);
  rbox(far, 1.9, 0.03, 0.04, MAT.darkWood, [0, 0.625, 0]);
  for (const x of [-0.74, 0.74]) for (const z of [-0.2, 0.2]) rbox(far, 0.12, 0.56, 0.12, MAT.darkWood, [x, 0.27, z], [z * 0.35, 0, x * -0.12]);
  snowables.mounds.push({ parent: far, p: [-0.62, 0.62, 0], s: [0.3, 0.07, 0.3] });

  // a ring of stones where somebody once had a fire
  const ring = group(g, [27.8, 0, 9.4]);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    const st = add(ring, new THREE.DodecahedronGeometry(r(0.2, 0.3), 1), MAT.rock, [Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85], [r(0, 3), r(0, 3), 0]);
    st.scale.y = 0.7;
  }
  const ash = add(ring, new THREE.CircleGeometry(0.72, 16), std(0x2a2521, { rough: 1 }), [0, 0.03, 0], [-Math.PI / 2, 0, 0], false);
  ash.receiveShadow = false;
  for (const [x, z, ry] of [[0.1, 0, 0.6], [-0.2, 0.15, -0.9]]) cyl(ring, 0.09, 0.11, 1.1, std(0x241b14, { rough: 1 }), [x, 0.1, z], [0, ry, Math.PI / 2]);

  // mossy rocks, mushrooms, a fallen log
  const rocks = [];
  for (let i = 0; i < 64; i += 1) {
    const x = r(11, 33);
    const z = r(-16, 12);
    if (nearPath(x, z, 1.2) || nearLibraryPath(x, z, 1.2) || nearStream(x, z, 1.4) || inLibraryGrounds(x, z)) continue;
    const s = r(0.14, 0.55);
    rocks.push({ x, z, s, rx: r(0, 3), ry: r(0, 3), mound: i % 3 === 0 });
  }
  for (const { x, z, s, rx, ry, mound } of rocks) {
    if (inShops(x, z)) continue;
    const rock = add(g, new THREE.DodecahedronGeometry(s, 1), MAT.rock, [x, s * 0.35, z], [rx, ry, 0]);
    rock.scale.y = 0.65;
    if (mound) snowables.mounds.push({ parent: g, p: [x, s * 0.72, z], s: [s * 0.8, s * 0.25, s * 0.8] });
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
  groundPlane(scene, snowables, quality === 'low');
  greenery(scene, uniforms, quality, snowables);
  trees(scene, uniforms, quality, snowables);
  garden(scene, uniforms, snowables);
  park(scene, snowables);
  meadow(scene, uniforms, snowables);
  stream(scene, uniforms, snowables, anim);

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
