// Christmas in Winterpeg: the seasonal dressing, built the town's
// cheap way — merged vertex-coloured meshes (solid, emissive glow,
// snow caps), no per-frame work beyond the shared pane curve and
// the snow-cap visibility toggle. Only built in the Dec 1-Jan 2
// window (christmasData.js); outside it this file never runs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, glowTexture, lowDetail } from './kit.js?v=20261225b';
import {
  CHRISTMAS_TREE, BULB_R, LIGHT_SPANS, TOWN_LIGHT_SPANS, YARD_TREES, BOW_LAMPS, WREATHS, CANDLE_WINDOWS,
  POND_LANTERNS, PARK_TREES, COTTAGE,
} from './christmasData.js?v=20261225b';
import { capsVisible } from './snowCover.js?v=20261225b';

const r = rng(1225);
const pick = (list) => list[Math.floor(r() * list.length)];

const solid = [];
const glow = []; // string lights, candles, lanterns: one emissive mesh
const caps = []; // snow resting on branches and wreaths

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _c = new THREE.Color();

function mergeAll(geos) {
  return mergeGeometries(geos.map((g) => {
    const out = g.index ? g.toNonIndexed() : g;
    out.deleteAttribute('uv');
    return out;
  }), false);
}
function tint(geo, hex) {
  _c.set(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
function put(list, geo, hex, x, y, z, ry = 0, rx = 0, rz = 0) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(_m);
  list.push(tint(geo, hex));
}
const box = (list, w, h, d, hex, x, y, z, ry = 0, rx = 0, rz = 0) =>
  put(list, new THREE.BoxGeometry(w, h, d), hex, x, y, z, ry, rx, rz);
const cyl = (list, rt, rb, h, hex, x, y, z, seg = 8, ry = 0, rx = 0, rz = 0) =>
  put(list, new THREE.CylinderGeometry(rt, rb, h, seg), hex, x, y, z, ry, rx, rz);
const ball = (list, rad, hex, x, y, z, seg = 5) =>
  put(list, new THREE.SphereGeometry(rad, seg, Math.max(5, seg - 2)), hex, x, y, z);
const cone = (list, rad, h, hex, x, y, z, seg = 9) =>
  put(list, new THREE.ConeGeometry(rad, h, seg), hex, x, y, z);

const SNOW = 0xf1f4fa;
const GREENS = [0x2f5d3a, 0x356845, 0x2a5233, 0x3d7350];
const ORNAMENTS = [0xb83a3a, 0xd9a441, 0xe8e2cc, 0x7a9a4e, 0x9a4a6e];
const BULBS = [0xffd9a0, 0xffc070, 0xffe2b0, 0xffb45a]; // warm, mostly
const BULB_ACCENT = [0xd95a4a, 0x7ab87a, 0xe8c86a];

// one sagging string of bulbs between two points, with its wire
const wirePts = [];
const haloPts = []; // [x,y,z,hex] per bulb, for the night halo points
const halo = (x, y, z, hex) => haloPts.push([x, y, z, hex]);
function stringLights(a, b, sag, spacing = 0.7) {
  if (lowDetail()) spacing *= 1.9; // Low: ~half the bulbs, same spans/glow
  const dist = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(3, Math.round(dist / spacing));
  let prev = null;
  for (let i = 0; i <= n; i += 1) {
    const f = i / n;
    const x = a[0] + (b[0] - a[0]) * f;
    const y = a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * sag;
    const z = a[2] + (b[2] - a[2]) * f;
    if (prev) wirePts.push(...prev, x, y, z);
    prev = [x, y, z];
    if (i > 0 && i < n) {
      const hex = r() < 0.78 ? pick(BULBS) : pick(BULB_ACCENT);
      ball(glow, BULB_R, hex, x, y - 0.09, z, 6);
      halo(x, y - 0.09, z, hex);
    }
  }
}

// a spruce with tiered branches, ornaments, spiral lights and snow
// resting on the tiers; scale 1 = the plaza tree
function spruce(x, z, height, { ornaments = true, lights = true, gifts = false } = {}) {
  const s = height / CHRISTMAS_TREE.height;
  cyl(solid, 0.16 * s + 0.05, CHRISTMAS_TREE.trunkR * s + 0.08, 1.1 * s + 0.3, 0x5a4230, x, (1.1 * s + 0.3) / 2, z, 8);
  const tiers = 6;
  for (let i = 0; i < tiers; i += 1) {
    const f = i / (tiers - 1);
    const rad = (2.65 - f * 1.95) * s;
    const y = height * (0.16 + f * 0.68);
    const h = height * 0.3;
    cone(solid, rad, h, pick(GREENS), x, y + h / 2, z, lowDetail() ? 6 : 8);
    // snow resting on the tier's shoulders
    const cap = new THREE.ConeGeometry(rad * 0.82, h * 0.55, lowDetail() ? 6 : 8);
    put(caps, cap, SNOW, x, y + h * 0.72, z);
    if (ornaments) {
      const count = Math.round((13 - f * 7) * (lowDetail() ? 0.45 : 1));
      for (let k = 0; k < count; k += 1) {
        const a = r() * Math.PI * 2;
        const rr = rad * (0.82 + r() * 0.14);
        ball(solid, (0.085 + r() * 0.05) * Math.max(s, 0.45), pick(ORNAMENTS),
          x + Math.cos(a) * rr, y + h * (0.18 + r() * 0.4), z + Math.sin(a) * rr, 7);
      }
    }
  }
  if (lights) {
    // a spiral of warm bulbs winding up the tree
    const turns = 5.5;
    const count = Math.round(64 * Math.max(s, 0.35) * (lowDetail() ? 0.5 : 1));
    for (let i = 0; i < count; i += 1) {
      const f = i / count;
      const a = f * turns * Math.PI * 2;
      const rad = (2.7 - f * 2.05) * s;
      const y = height * (0.18 + f * 0.66);
      const hex = r() < 0.8 ? pick(BULBS) : pick(BULB_ACCENT);
      ball(glow, 0.09 * Math.max(s, 0.5), hex, x + Math.cos(a) * rad, y, z + Math.sin(a) * rad, 6);
      halo(x + Math.cos(a) * rad, y, z + Math.sin(a) * rad, hex);
    }
  }
  // star topper: two crossed flattened octahedra, warm gold
  const starY = height * 0.97;
  for (const ry of [0, Math.PI / 2]) {
    const star = new THREE.OctahedronGeometry(0.42 * Math.max(s, 0.4));
    star.scale(1, 1.5, 0.22);
    put(glow, star, 0xffd98a, x, starY, z, ry);
  }
  if (gifts) {
    // wrapped parcels and a bench-side crate at the base
    const wraps = [0xa83a3a, 0x4a7a6e, 0xc08a3e, 0x4a5e8a, 0x7a4a6e];
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      const rr = 1.55 + (i % 3) * 0.42;
      const gx = x + Math.cos(a) * rr;
      const gz = z + Math.sin(a) * rr;
      const w = 0.42 + r() * 0.3;
      const h = 0.3 + r() * 0.28;
      const hex = pick(wraps);
      box(solid, w, h, w * 0.8, hex, gx, h / 2, gz, r() * 0.9);
      box(solid, w + 0.03, 0.05, 0.09, 0xe8dcc0, gx, h + 0.01, gz, r() * 0.9);
      box(caps, w * 0.9, 0.06, w * 0.7, SNOW, gx, h + 0.06, gz, r() * 0.9);
    }
    // a low fence ring so the tree reads as the plaza's centrepiece
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      const fx = x + Math.cos(a) * 2.7;
      const fz = z + Math.sin(a) * 2.7;
      box(solid, 0.09, 0.62, 0.09, 0x6a4a34, fx, 0.31, fz);
      ball(glow, 0.05, pick(BULBS), fx, 0.68, fz, 6);
      const a2 = ((i + 1) / 14) * Math.PI * 2;
      const mx = x + Math.cos((a + a2) / 2) * 2.7;
      const mz = z + Math.sin((a + a2) / 2) * 2.7;
      box(solid, 1.32, 0.06, 0.05, 0x7a5a3e, mx, 0.48, mz, -(a + a2) / 2 + Math.PI / 2);
    }
  }
}

// a wreath: torus of green with berries and a bow, facing `face`
function wreath({ x, y, z, face, r: rad }) {
  const ry = Math.atan2(face[0], face[1]);
  const ring = new THREE.TorusGeometry(rad, rad * 0.34, 6, 12);
  put(solid, ring, pick(GREENS), x, y, z, ry);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4;
    // berry positions in the wreath plane, rotated to face outward
    const lx = Math.cos(a) * rad;
    const ly = Math.sin(a) * rad;
    const wx = x + lx * Math.cos(ry);
    const wz = z - lx * Math.sin(ry);
    ball(solid, 0.035, i % 3 ? 0xb83a3a : 0xd9a441, wx, y + ly, wz, 6);
  }
  // bow at the bottom
  const bx = x + face[0] * 0.06;
  const bz = z + face[1] * 0.06;
  box(solid, 0.16, 0.1, 0.06, 0xa83a3a, bx, y - rad - 0.05, bz, ry, 0, 0.5);
  box(solid, 0.16, 0.1, 0.06, 0xa83a3a, bx, y - rad - 0.05, bz, ry, 0, -0.5);
  const cap = new THREE.SphereGeometry(rad * 0.7, 7, 5);
  cap.scale(1, 0.32, 0.5);
  put(caps, cap, SNOW, x, y + rad + 0.04, z, ry);
}

export function buildChristmas(scene, anim) {
  // the plaza tree, with parcels and its fence ring
  spruce(CHRISTMAS_TREE.x, CHRISTMAS_TREE.z, CHRISTMAS_TREE.height, { gifts: true });

  // strings across Main Street, the market stalls and the plaza
  for (const span of LIGHT_SPANS) stringLights(span.a, span.b, span.sag);
  // town-wide (Dec 24): across every street in Winterpeg. Wider
  // bulb spacing keeps the merged glow mesh phone-sane; poles at
  // each end carry the spans where no building stands.
  for (const span of TOWN_LIGHT_SPANS) {
    stringLights(span.a, span.b, span.sag, 1.05);
    for (const end of [span.a, span.b]) {
      cyl(solid, 0.055, 0.075, end[1], 0x3a3430, end[0], end[1] / 2, end[2], 6);
      ball(glow, 0.07, 0xffd9a0, end[0], end[1] + 0.05, end[2], 6);
    }
  }
  // lit trees in front yards across town
  for (const [tx, tz] of YARD_TREES) spruce(tx, tz, 2.6 + r() * 0.9, {});
  // garlands along the market stall canopies' front edge
  for (const span of LIGHT_SPANS.slice(14, 23)) {
    stringLights([span.a[0], span.a[1] - 0.32, span.a[2] + 0.95],
      [span.b[0], span.b[1] - 0.32, span.b[2] + 0.95], 0.22, 0.42);
  }

  // lamp-post bows with a short garland wrap
  for (const [lx, lz] of BOW_LAMPS) {
    cyl(solid, 0.14, 0.14, 0.3, pick(GREENS), lx, 2.55, lz, 7);
    box(solid, 0.24, 0.13, 0.07, 0xa83a3a, lx, 2.42, lz + 0.13, 0, 0, 0.55);
    box(solid, 0.24, 0.13, 0.07, 0xa83a3a, lx, 2.42, lz + 0.13, 0, 0, -0.55);
    ball(glow, 0.045, pick(BULBS), lx, 2.55, lz + 0.16, 6);
  }

  for (const w of WREATHS) wreath(w);

  // window candles in town houses
  for (const c of CANDLE_WINDOWS) {
    cyl(solid, 0.035, 0.045, 0.22, 0xe8e2cc, c.x, c.y - 0.08, c.z, 6);
    ball(glow, 0.05, 0xffc070, c.x, c.y + 0.09, c.z, 6);
    box(glow, 0.3, 0.42, 0.03, 0xffd9a0, c.x - c.face[0] * 0.04, c.y, c.z - c.face[1] * 0.04,
      Math.atan2(c.face[0], c.face[1]));
  }

  // skating pond lanterns on short posts
  for (const [lx, lz] of POND_LANTERNS) {
    cyl(solid, 0.045, 0.06, 0.95, 0x4a3826, lx, 0.48, lz, 6);
    box(solid, 0.24, 0.3, 0.24, 0x2e2a26, lx, 1.1, lz);
    box(glow, 0.17, 0.22, 0.17, 0xffc070, lx, 1.1, lz);
    cone(solid, 0.22, 0.16, 0x3a3430, lx, 1.33, lz, 4);
    box(caps, 0.3, 0.06, 0.3, SNOW, lx, 1.44, lz);
  }

  // small lit trees in Centennial Park
  for (const [tx, tz] of PARK_TREES) spruce(tx, tz, 3.4 + r() * 0.9, {});

  // Noodle's cottage: porch garland, wreath (in WREATHS), a small
  // tree inside by the window and a candle on the sill
  stringLights(COTTAGE.garland.a, COTTAGE.garland.b, COTTAGE.garland.sag, 0.34);
  spruce(COTTAGE.tree.x, COTTAGE.tree.z, COTTAGE.tree.height, {});
  cyl(solid, 0.04, 0.05, 0.26, 0xe8e2cc, COTTAGE.candle.x, COTTAGE.candle.y, COTTAGE.candle.z, 6);
  ball(glow, 0.055, 0xffc070, COTTAGE.candle.x, COTTAGE.candle.y + 0.18, COTTAGE.candle.z, 6);

  // --- merge and add (three draw calls + the wires) ---
  const solidMesh = new THREE.Mesh(mergeAll(solid),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 }));
  solidMesh.castShadow = true;
  solidMesh.receiveShadow = true;
  scene.add(solidMesh);

  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x000000, vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.35,
  });
  glowMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;',
    );
  };
  const glowMesh = new THREE.Mesh(mergeAll(glow), glowMat);
  scene.add(glowMesh);
  (anim.bulbs ??= []).push(glowMat); // main.js drives the bulb curve
  // additive halo points at every bulb: the visible glow after dark
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(
    new Float32Array(haloPts.flatMap(([x, y, z]) => [x, y, z])), 3));
  haloGeo.setAttribute('color', new THREE.BufferAttribute(
    new Float32Array(haloPts.flatMap(([, , , hex]) => { _c.set(hex); return [_c.r, _c.g, _c.b]; })), 3));
  const haloMat = new THREE.PointsMaterial({
    map: glowTexture, size: 0.6, sizeAttenuation: true, vertexColors: true,
    transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const haloMesh = new THREE.Points(haloGeo, haloMat);
  haloMesh.frustumCulled = false;
  scene.add(haloMesh);
  (anim.bulbHalos ??= []).push(haloMat);

  const capMesh = new THREE.Mesh(mergeAll(caps),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: 0x232c3a }));
  capMesh.visible = false;
  scene.add(capMesh);
  anim.updates.push((t, dt, weather) => {
    capMesh.visible = capsVisible(weather?.snowDepth, weather?.sky ?? 'clear');
  });

  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wirePts), 3));
  scene.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x22262c })));

  return { solidMesh, glowMesh, capMesh, haloMesh, haloCount: haloPts.length };
}
