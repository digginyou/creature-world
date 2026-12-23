// Winterpeg: the little town down the road east of the shops. Built the
// cheap way on purpose — every wall, roof, car and bench is merged into a
// handful of vertex-coloured meshes, lamps and poles are instanced, and
// the only per-frame work is two material tweaks (snow and the fountain).
// A whole town for about twenty draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, canvasTexture } from './kit.js';
import { townLayout, townTrees, SIGNPOSTS, MAIN_Z, CROSS, TOWN_X0, TOWN_X1, MAIN_HALF, CROSS_HALF } from './townLayout.js?v=20261223c';
import { snowCover, capsVisible } from './snowCover.js';

// layout comes from townLayout.js (shared with the camera's blockers);
// this stream only picks colours, windows and other dressing
const r = rng(777);
const pick = (list) => list[Math.floor(r() * list.length)];
const between = (a, b) => a + (b - a) * r();

const solid = []; // walls, roofs, cars, benches, trees: one vertex-coloured mesh
const panes = []; // lit windows and lamp globes: one emissive mesh
const caps = []; // snow caps, shown when snow lies
const roads = []; // asphalt, sidewalks, dashes, plaza paving
const signs = []; // named shop signs, one small canvas texture each

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _c = new THREE.Color();

// mergeGeometries needs one attribute set and one indexing scheme across
// every input: boxes/cylinders are indexed with uvs, prism roofs are not.
// Normalize both away (the clock faces keep their uvs for the texture).
function mergeAll(geos, keepUv = false) {
  const norm = geos.map(g => {
    const out = g.index ? g.toNonIndexed() : g;
    if (!keepUv) out.deleteAttribute('uv');
    return out;
  });
  return mergeGeometries(norm, false);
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
const cyl = (list, rt, rb, h, hex, x, y, z, seg = 10, ry = 0, rx = 0, rz = 0) =>
  put(list, new THREE.CylinderGeometry(rt, rb, h, seg), hex, x, y, z, ry, rx, rz);
const ball = (list, rad, hex, x, y, z, seg = 8) =>
  put(list, new THREE.SphereGeometry(rad, seg, Math.max(5, seg - 2)), hex, x, y, z);

// a pitched roof prism: width w (x), depth d (z), rise h, ridge along x
function prism(w, d, h) {
  const hw = w / 2; const hd = d / 2;
  const v = [
    // south slope
    -hw, 0, hd, hw, 0, hd, hw, h, 0, -hw, 0, hd, hw, h, 0, -hw, h, 0,
    // north slope
    hw, 0, -hd, -hw, 0, -hd, -hw, h, 0, hw, 0, -hd, -hw, h, 0, hw, h, 0,
    // west gable
    -hw, 0, -hd, -hw, 0, hd, -hw, h, 0,
    // east gable
    hw, 0, hd, hw, 0, -hd, hw, h, 0,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
  geo.computeVertexNormals();
  return geo;
}

const WALLS = [0xd8c9a8, 0xc9a689, 0xb7c0b2, 0xa8b6c4, 0xd3a7a0, 0xe2d7bd, 0xbfae94, 0x9fb4a4, 0xc7b8d4, 0xd9b380, 0xb98d6e, 0x93a8b8];
const ROOFS = [0x7a4a3a, 0x5d6d7e, 0x6b4a5a, 0x4f6355, 0x8a5a44, 0x54606e, 0x74553c, 0x47586b];
const SNOW = 0xf1f4fa;
const TRIM = 0xf2ead8;
const DARK_GLASS = 0x2c3844;

// windows along a front wall; axis 'z' fronts face ±z (Main Street),
// axis 'x' fronts face ±x (the cross streets)
function windows(cx, cz, front, face, w, floors, h0 = 1.6, axis = 'z') {
  const cols = Math.max(2, Math.floor(w / 1.9));
  for (let f = 0; f < floors; f += 1) {
    for (let i = 0; i < cols; i += 1) {
      if (r() < 0.12) continue;
      const along = -w / 2 + (i + 0.5) * (w / cols);
      const y = h0 + f * 2.5;
      const lit = r() < 0.38;
      const hex = lit ? 0xffd9a0 : DARK_GLASS;
      if (axis === 'z') {
        box(lit ? panes : solid, 0.85, 1.15, 0.07, hex, cx + along, y, front + face * 0.04);
        box(solid, 1.0, 0.09, 0.1, TRIM, cx + along, y + 0.62, front + face * 0.05);
      } else {
        box(lit ? panes : solid, 0.07, 1.15, 0.85, hex, front + face * 0.04, y, cz + along);
        box(solid, 0.1, 0.09, 1.0, TRIM, front + face * 0.05, y + 0.62, cz + along);
      }
    }
  }
}

function building(cx, cz, w, d, floors, face, { shop = false, sign = null, roofType = null, axis = 'z', tone = null } = {}) {
  const h = floors * 2.5 + 0.6;
  // the layout's tone index keeps neighbours from matching by chance
  const wall = tone == null ? pick(WALLS) : WALLS[tone % WALLS.length];
  const front = axis === 'z' ? cz + face * (d / 2) : cx + face * (w / 2);
  const frontW = axis === 'z' ? w : d;
  box(solid, w, h, d, wall, cx, h / 2, cz);
  // a slightly darker plinth so buildings sit on the ground, not in it
  box(solid, w + 0.15, 0.35, d + 0.15, 0x8d8578, cx, 0.17, cz);
  const roof = roofType ?? (r() < 0.45 ? 'pitched' : 'flat');
  const roofHex = tone == null ? pick(ROOFS) : ROOFS[(tone * 3 + 1) % ROOFS.length];
  if (roof === 'hip') {
    // a pyramid cap, squashed to the footprint, snow on top
    const rise = between(1.3, 2.1);
    const cone = new THREE.ConeGeometry(0.72, rise, 4);
    cone.scale(w + 0.5, 1, d + 0.5);
    put(solid, cone, roofHex, cx, h + rise / 2, cz, Math.PI / 4);
    box(caps, w * 0.42, 0.16, d * 0.42, SNOW, cx, h + rise * 0.78, cz);
    if (r() < 0.5) box(solid, 0.5, 1.0, 0.5, 0x9a6a58, cx + between(-w / 4, w / 4), h + rise * 0.55, cz);
  } else if (roof === 'gable') {
    // pitched the other way: ridge across the street frontage
    const rise = between(1.1, 1.9);
    put(solid, prism(d + 0.5, w + 0.5, rise), roofHex, cx, h, cz, Math.PI / 2);
    const slope = Math.atan2(rise, (w + 0.5) / 2);
    const panelLen = Math.hypot(rise, (w + 0.5) / 2);
    box(caps, panelLen, 0.17, d + 0.3, SNOW, cx + (w + 0.5) / 4, h + rise / 2 + 0.03, cz, 0, 0, -slope);
    box(caps, panelLen, 0.17, d + 0.3, SNOW, cx - (w + 0.5) / 4, h + rise / 2 + 0.03, cz, 0, 0, slope);
    if (r() < 0.6) box(solid, 0.5, 1.1, 0.5, 0x9a6a58, cx, h + rise * 0.7, cz + between(-d / 4, d / 4));
  } else if (roof === 'pitched') {
    const rise = between(1.1, 1.9);
    put(solid, prism(w + 0.5, d + 0.5, rise), roofHex, cx, h, cz);
    // snow on both slopes
    const slope = Math.atan2(rise, (d + 0.5) / 2);
    const panelLen = Math.hypot(rise, (d + 0.5) / 2);
    box(caps, w + 0.3, 0.17, panelLen, 0xf1f4fa, cx, h + rise / 2 + 0.03, cz + (d + 0.5) / 4, 0, slope, 0);
    box(caps, w + 0.3, 0.17, panelLen, 0xf1f4fa, cx, h + rise / 2 + 0.03, cz - (d + 0.5) / 4, 0, -slope, 0);
    if (r() < 0.6) box(solid, 0.5, 1.1, 0.5, 0x9a6a58, cx + between(-w / 4, w / 4), h + rise * 0.7, cz);
  } else {
    box(solid, w + 0.3, 0.32, d + 0.3, roofHex, cx, h + 0.16, cz);
    box(caps, w + 0.2, 0.18, d + 0.2, 0xf1f4fa, cx, h + 0.4, cz);
    if (r() < 0.5) box(solid, between(0.8, 1.6), 0.5, between(0.8, 1.4), 0x9aa0a3, cx + between(-w / 4, w / 4), h + 0.55, cz + between(-d / 4, d / 4));
  }
  // door, shopfront and windows, placed along whichever wall fronts the street
  const doorAlong = shop ? -frontW / 4 : between(-frontW / 4, frontW / 4);
  const doorHex = pick([0x5a4030, 0x39505e, 0x6e3b3b, 0x3f5a44]);
  if (axis === 'z') {
    box(solid, 0.95, 1.9, 0.09, doorHex, cx + doorAlong, 0.95, front + face * 0.05);
    box(solid, 1.3, 0.12, 0.5, TRIM, cx + doorAlong, 2.05, front + face * 0.2);
  } else {
    box(solid, 0.09, 1.9, 0.95, doorHex, front + face * 0.05, 0.95, cz + doorAlong);
    box(solid, 0.5, 0.12, 1.3, TRIM, front + face * 0.2, 2.05, cz + doorAlong);
  }
  if (shop) {
    // wide shopfront glass, an awning, and a sign board
    const gw = frontW * 0.55;
    const awnHex = pick([0xa84a4a, 0x4a7a6e, 0x4a5e8a, 0xc08a3e]);
    if (axis === 'z') {
      box(panes, gw, 1.5, 0.07, 0xffe2b0, cx + frontW * 0.14, 1.05, front + face * 0.05);
      box(solid, gw + 0.2, 0.1, 0.12, TRIM, cx + frontW * 0.14, 1.86, front + face * 0.06);
      box(solid, gw + 0.5, 0.07, 1.0, awnHex, cx + frontW * 0.14, 2.15, front + face * 0.5, 0, face * 0.35, 0);
      box(caps, gw + 0.4, 0.09, 0.95, SNOW, cx + frontW * 0.14, 2.24, front + face * 0.5, 0, face * 0.35, 0);
      if (sign) signs.push({ text: sign, x: cx, y: 2.75, z: front + face * 0.12, face, w: Math.min(frontW * 0.85, 6.5) });
    } else {
      box(panes, 0.07, 1.5, gw, 0xffe2b0, front + face * 0.05, 1.05, cz + frontW * 0.14);
      box(solid, 0.12, 0.1, gw + 0.2, TRIM, front + face * 0.06, 1.86, cz + frontW * 0.14);
      box(solid, 1.0, 0.07, gw + 0.5, awnHex, front + face * 0.5, 2.15, cz + frontW * 0.14, 0, 0, -face * 0.35);
      box(caps, 0.95, 0.09, gw + 0.4, SNOW, front + face * 0.5, 2.24, cz + frontW * 0.14, 0, 0, -face * 0.35);
    }
    windows(cx, cz, front, face, frontW, floors - 1, 4.1, axis);
  } else {
    windows(cx, cz, front, face, frontW, floors, 1.6, axis);
  }
}

function tree(x, z, s = 1) {
  cyl(solid, 0.09 * s, 0.13 * s, 1.1 * s, 0x6a4a34, x, 0.55 * s, z, 6);
  // snow settles on town trees exactly as on the cottage pines:
  // a pale cap on every tier, shown by the shared caps mesh
  if (r() < 0.5) {
    put(solid, new THREE.ConeGeometry(0.85 * s, 2.4 * s, 7), pick([0x3f6b4a, 0x4a7a52, 0x375f42]), x, 2.1 * s, z);
    put(solid, new THREE.ConeGeometry(0.6 * s, 1.7 * s, 7), pick([0x4a7a52, 0x54855a]), x, 3.1 * s, z);
    put(caps, new THREE.ConeGeometry(0.8 * s, 1.6 * s, 7), SNOW, x, 2.8 * s, z);
    put(caps, new THREE.ConeGeometry(0.56 * s, 1.25 * s, 7), SNOW, x, 3.6 * s, z);
  } else {
    ball(solid, 0.95 * s, pick([0x5a8a4e, 0x6a9a52, 0x4f7d46]), x, 2.0 * s, z, 7);
    ball(solid, 0.65 * s, pick([0x6a9a52, 0x7aa85e]), x + 0.4 * s, 2.6 * s, z + 0.2 * s, 6);
    const capA = new THREE.SphereGeometry(0.8 * s, 7, 5); capA.scale(1, 0.42, 1);
    put(caps, capA, SNOW, x, 2.62 * s, z);
    const capB = new THREE.SphereGeometry(0.52 * s, 6, 5); capB.scale(1, 0.42, 1);
    put(caps, capB, SNOW, x + 0.4 * s, 3.08 * s, z + 0.2 * s);
  }
}

function car(x, z, ry, hex) {
  const parts = [];
  const add = (geo, c, px, py, pz) => { geo.translate(px, py, pz); parts.push(tint(geo, c)); };
  add(new THREE.BoxGeometry(3.4, 0.62, 1.55), hex, 0, 0.55, 0);
  add(new THREE.BoxGeometry(1.8, 0.55, 1.4), hex, -0.15, 1.1, 0);
  add(new THREE.BoxGeometry(1.7, 0.4, 1.44), DARK_GLASS, -0.15, 1.12, 0);
  for (const [wx, wz] of [[-1.15, 0.72], [1.15, 0.72], [-1.15, -0.72], [1.15, -0.72]]) {
    const wheel = new THREE.CylinderGeometry(0.3, 0.3, 0.16, 8);
    wheel.rotateX(Math.PI / 2);
    add(wheel, 0x24262a, wx, 0.3, wz);
  }
  const merged = mergeAll(parts);
  const cols = merged.attributes.color; // per-part colours, kept across put()'s tint
  put(solid, merged, 0xffffff, x, 0, z, ry);
  solid[solid.length - 1].setAttribute('color', cols);
  // snow on the roof and bonnet, turned with the car
  const cos = Math.cos(ry); const sin = Math.sin(ry);
  const at = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
  const [rx0, rz0] = at(-0.15, 0);
  box(caps, 1.85, 0.14, 1.45, SNOW, rx0, 1.44, rz0, ry);
  const [bx0, bz0] = at(1.25, 0);
  box(caps, 0.95, 0.12, 1.5, SNOW, bx0, 0.92, bz0, ry);
}

function signTexture(text) {
  return canvasTexture(512, 96, (g) => {
    g.fillStyle = '#2e2419';
    g.fillRect(0, 0, 512, 96);
    g.strokeStyle = '#ffbe66';
    g.lineWidth = 4;
    g.strokeRect(6, 6, 500, 84);
    g.fillStyle = '#f3e6cc';
    g.font = '600 44px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 52, 480);
  });
}

// a signpost blade: cream board, dark letters, and a bold arrow at
// the pointed end — the blade itself is cut to a point in geometry,
// so it reads as pointing even before the letters resolve
function bladeTexture(text, arrowLeft = false) {
  return canvasTexture(640, 96, (g) => {
    // the back face's texture runs toward the post, so its arrow
    // is painted at the texture's left end (the tip side) with the
    // text after it; lettering itself is never mirrored
    const textX = arrowLeft ? 150 : 26;
    g.fillStyle = '#2e2419';
    g.fillRect(0, 0, 640, 96);
    g.strokeStyle = '#ffbe66';
    g.lineWidth = 6;
    g.strokeRect(5, 5, 630, 86);
    g.fillStyle = '#f7ecd2';
    g.font = '700 50px Georgia, serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(text, textX, 52, 440);
    // arrow shaft and head at the tip end, amber so it reads in fog
    g.fillStyle = '#ffbe66';
    if (arrowLeft) {
      g.fillRect(66, 42, 62, 12);
      g.beginPath();
      g.moveTo(66, 22); g.lineTo(18, 48); g.lineTo(66, 74); g.closePath();
      g.fill();
    } else {
      g.fillRect(512, 42, 62, 12);
      g.beginPath();
      g.moveTo(574, 22); g.lineTo(622, 48); g.lineTo(574, 74); g.closePath();
      g.fill();
    }
  });
}

export function buildTown(scene, anim) {
  const X0 = TOWN_X0; const X1 = TOWN_X1;

  // --- ground apron, streets, sidewalks ---
  box(roads, 130, 0.03, 56, 0x8f978c, 70, 0.005, 37); // town apron
  box(roads, X1 - X0, 0.05, MAIN_HALF * 2, 0x3a3f46, (X0 + X1) / 2, 0.03, MAIN_Z); // Main Street, widened Dec 22
  // the connector: east along the shops apron, then curving south to Main
  // Street — it slips past Ink & Paper's east wall, never through a shop
  box(roads, 17, 0.05, 3.2, 0x3a3f46, 3.5, 0.03, 24.2);
  box(roads, 9, 0.05, 5.2, 0x3a3f46, 13.5, 0.03, 27.6, -0.92);
  for (const cx of CROSS) box(roads, CROSS_HALF * 2, 0.05, 46, 0x3d4249, cx, 0.03, 35);
  // wide sidewalks with a planting strip at their outer edge, where
  // the street trees stand clear of the carriageway
  box(roads, X1 - X0, 0.07, 3.0, 0x9aa0a3, (X0 + X1) / 2, 0.04, MAIN_Z - 5.7);
  box(roads, X1 - X0, 0.07, 3.0, 0x9aa0a3, (X0 + X1) / 2, 0.04, MAIN_Z + 5.7);
  for (const cx of CROSS) {
    box(roads, 2.4, 0.07, 46, 0x969ca0, cx - 4.8, 0.04, 35);
    box(roads, 2.4, 0.07, 46, 0x969ca0, cx + 4.8, 0.04, 35);
  }
  // centre dashes and crosswalks
  for (let x = X0 + 3; x < X1 - 2; x += 4) {
    if (CROSS.some((cx) => Math.abs(cx - x) < 5.2)) continue;
    box(roads, 1.8, 0.06, 0.22, 0xe8e2cc, x, 0.055, MAIN_Z);
  }
  for (const cx of CROSS) {
    for (let i = -2; i <= 2; i += 1) box(roads, 0.55, 0.06, 7.4, 0xe8e2cc, cx + i * 1.05, 0.055, MAIN_Z - 6.4);
    for (let i = -2; i <= 2; i += 1) box(roads, 0.55, 0.06, 7.4, 0xe8e2cc, cx + i * 1.05, 0.055, MAIN_Z + 6.4);
  }
  // plaza paving
  box(roads, 22, 0.06, 17, 0xb0a894, 74, 0.035, 44.5);

  // --- every building in the layout ---
  for (const s of townLayout()) {
    building(s.cx, s.cz, s.w, s.d, s.floors, s.face, {
      shop: s.shop, sign: s.sign, axis: s.axis,
      roofType: s.roof, tone: s.tone,
    });
    if (s.house) {
      if (s.axis === 'z') box(solid, 1.8, 0.12, 1.0, 0x8a6a4e, s.cx, 0.06, s.cz + s.face * (s.d / 2 + 0.5));
      else box(solid, 1.0, 0.12, 1.8, 0x8a6a4e, s.cx + s.face * (s.w / 2 + 0.5), 0.06, s.cz);
    }
    if (s.cinema) {
      // marquee with a row of bulbs, over the south sidewalk
      const mz = s.cz - s.d / 2 - 0.9;
      box(solid, s.w * 0.8, 0.18, 1.6, 0x6e3b3b, s.cx, 3.3, mz);
      box(caps, s.w * 0.8, 0.13, 1.6, SNOW, s.cx, 3.46, mz);
      box(solid, s.w * 0.8, 1.1, 0.18, 0x6e3b3b, s.cx, 2.75, mz - 0.8);
      for (let i = 0; i < 9; i += 1) ball(panes, 0.09, 0xffd9a0, s.cx - s.w * 0.36 + i * s.w * 0.09, 3.32, mz - 0.85, 6);
    }
  }

  // --- clock tower on the plaza's north-east corner ---
  {
    const tx = 84; const tz = 39;
    box(solid, 4.2, 13, 4.2, 0xc9b18c, tx, 6.5, tz);
    box(solid, 4.8, 0.5, 4.8, 0x8d8578, tx, 13.2, tz);
    box(caps, 4.9, 0.16, 4.9, SNOW, tx, 13.53, tz);
    put(solid, new THREE.ConeGeometry(3.1, 3.4, 4), 0x54606e, tx, 15.1, tz, Math.PI / 4);
    put(caps, new THREE.ConeGeometry(2.2, 2.4, 4), SNOW, tx, 15.75, tz, Math.PI / 4); // snow on the spire
    ball(solid, 0.28, 0xffbe66, tx, 17.1, tz, 8);
    box(solid, 1.6, 2.2, 0.1, 0x2c3844, tx, 11.4, tz + 2.12); // bell opening
    const clockTex = canvasTexture(128, 128, (g) => {
      g.fillStyle = '#f3e6cc'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
      g.strokeStyle = '#2e2419'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.stroke();
      g.lineWidth = 7; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 26); g.stroke();
      g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(92, 74); g.stroke();
    });
    const faces = [];
    for (const [fx, fz, ry] of [[0, 2.13, 0], [0, -2.13, Math.PI], [2.13, 0, Math.PI / 2], [-2.13, 0, -Math.PI / 2]]) {
      const p = new THREE.PlaneGeometry(2.2, 2.2);
      p.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(tx + fx, 9.6, tz + fz));
      faces.push(p);
    }
    const clockMesh = new THREE.Mesh(mergeAll(faces, true), new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.7 }));
    scene.add(clockMesh);
  }

  // --- water tower at the east end ---
  {
    const wx = 120; const wz = 50;
    for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      cyl(solid, 0.14, 0.14, 7.5, 0x6a6f76, wx + lx * 0.8, 3.75, wz + lz * 0.8, 6, 0, lz * 0.06, -lx * 0.06);
    }
    cyl(solid, 2.6, 2.6, 3.2, 0xa8b6c4, wx, 9.2, wz, 12);
    put(solid, new THREE.ConeGeometry(2.9, 1.4, 12), 0x7a4a3a, wx, 11.5, wz);
    box(caps, 3.4, 0.12, 3.4, 0xf1f4fa, wx, 12.0, wz);
  }

  // --- fountain, benches, plaza dressing ---
  cyl(solid, 2.3, 2.5, 0.55, 0x9aa0a3, 74, 0.28, 44, 14);
  cyl(solid, 0.22, 0.3, 1.3, 0x8d9399, 74, 1.0, 44, 8);
  cyl(solid, 0.85, 0.5, 0.25, 0x9aa0a3, 74, 1.7, 44, 10);
  cyl(caps, 2.42, 2.42, 0.14, SNOW, 74, 0.6, 44, 14); // snow ring on the rim
  cyl(caps, 0.8, 0.8, 0.12, SNOW, 74, 1.88, 44, 10);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x5e93b8, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.9 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.05, 20), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(74, 0.52, 44);
  scene.add(water);
  const benchAt = (x, z, faceNorth) => {
    box(solid, 1.7, 0.09, 0.45, 0x8a6a4e, x, 0.48, z);
    box(solid, 1.7, 0.4, 0.07, 0x8a6a4e, x, 0.78, z + (faceNorth ? 0.22 : -0.22));
    box(solid, 0.09, 0.48, 0.4, 0x3c3c40, x - 0.75, 0.24, z);
    box(solid, 0.09, 0.48, 0.4, 0x3c3c40, x + 0.75, 0.24, z);
    box(caps, 1.74, 0.11, 0.5, SNOW, x, 0.58, z);
    box(caps, 1.74, 0.1, 0.14, SNOW, x, 1.02, z + (faceNorth ? 0.22 : -0.22));
  };
  benchAt(70, 47.5, true); // Noodle's bench, facing the fountain
  benchAt(78, 47.5, true);
  benchAt(70, 40.5, false);
  benchAt(78, 40.5, false);
  benchAt(20, 35.9, false);
  benchAt(104, 24.1, true);
  // plaza planters and a phone booth
  for (const [px, pz] of [[66, 39], [82, 39], [66, 49], [82, 49]]) {
    box(solid, 1.6, 0.5, 1.6, 0x8d8578, px, 0.25, pz);
    ball(solid, 0.62, 0x4f7d46, px, 0.85, pz, 7);
    const planterCap = new THREE.SphereGeometry(0.55, 7, 5); planterCap.scale(1, 0.4, 1);
    put(caps, planterCap, SNOW, px, 1.32, pz);
    box(caps, 1.66, 0.1, 1.66, SNOW, px, 0.55, pz);
  }
  box(solid, 0.95, 2.3, 0.95, 0xa83a3a, 68.6, 1.15, 36.9);
  box(panes, 0.7, 1.2, 0.06, 0xffe2b0, 68.6, 1.5, 36.4);
  box(solid, 1.1, 0.15, 1.1, 0x7e2c2c, 68.6, 2.38, 36.9);
  box(caps, 1.14, 0.13, 1.14, SNOW, 68.6, 2.52, 36.9);
  // vending machines by the cinema
  box(solid, 0.9, 1.7, 0.7, 0x4a7a9e, 43.5, 0.85, 36.8);
  box(panes, 0.6, 0.8, 0.05, 0xbfe0f2, 43.5, 1.15, 36.43);
  box(caps, 0.94, 0.12, 0.74, SNOW, 43.5, 1.76, 36.8);
  box(solid, 0.9, 1.7, 0.7, 0xb8543e, 44.6, 0.85, 36.8);
  box(panes, 0.6, 0.8, 0.05, 0xffe2b0, 44.6, 1.15, 36.43);
  box(caps, 0.94, 0.12, 0.74, SNOW, 44.6, 1.76, 36.8);

  // --- trees along the sidewalks and cross streets (positions are layout
  // data, shared with the camera's blockers) ---
  for (const t of townTrees()) tree(t.x, t.z, t.s);

  // --- parked cars ---
  car(18, 26.9, 0, 0xb8543e); car(31, 33.1, Math.PI, 0x4a6e8a); car(52, 26.9, 0, 0xd9b380);
  car(68, 33.1, Math.PI, 0x5a7a5e); car(92, 26.9, 0, 0x8a8f96); car(108, 33.1, Math.PI, 0x6e4a6e);
  car(35.6, 44, Math.PI / 2, 0xc9c2b4);

  // --- street lamps (instanced) and power poles with sagging wires ---
  const lampAt = [];
  for (let x = 12; x < 122; x += 11) { lampAt.push([x, MAIN_Z - 6.7]); lampAt.push([x + 5.5, MAIN_Z + 6.7]); }
  for (const [lx, lz] of [[67, 38.5], [81, 38.5], [67, 49.5], [81, 49.5], [74, 37.8]]) lampAt.push([lx, lz]);
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.09, 3.4, 6);
  poleGeo.translate(0, 1.7, 0);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x3c4148, roughness: 0.8 }), lampAt.length);
  const globeGeo = new THREE.SphereGeometry(0.21, 8, 6);
  globeGeo.translate(0, 3.5, 0);
  const globeMat = new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffc070, emissiveIntensity: 0.12, roughness: 0.4 });
  const globes = new THREE.InstancedMesh(globeGeo, globeMat, lampAt.length);
  lampAt.forEach(([lx, lz], i) => {
    _m.makeTranslation(lx, 0, lz);
    poles.setMatrixAt(i, _m);
    globes.setMatrixAt(i, _m);
  });
  poles.castShadow = true;
  scene.add(poles, globes);
  anim.panes.push(globeMat);

  const poleTops = [];
  for (let x = 17; x < 120; x += 13) {
    cyl(solid, 0.11, 0.14, 6.4, 0x5e4a36, x, 3.2, MAIN_Z - 6.9, 6);
    box(solid, 1.7, 0.1, 0.1, 0x5e4a36, x, 5.9, MAIN_Z - 6.9);
    box(caps, 1.74, 0.09, 0.16, SNOW, x, 5.99, MAIN_Z - 6.9);
    poleTops.push(x);
  }
  const wirePts = [];
  for (let i = 0; i < poleTops.length - 1; i += 1) {
    for (const off of [-0.7, 0.7]) {
      const x0 = poleTops[i] + off; const x1 = poleTops[i + 1] + off;
      let prev = null;
      for (let s = 0; s <= 8; s += 1) {
        const f = s / 8;
        const p = [x0 + (x1 - x0) * f, 5.9 - Math.sin(f * Math.PI) * 0.55, MAIN_Z - 6.9];
        if (prev) wirePts.push(...prev, ...p);
        prev = p;
      }
    }
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wirePts), 3));
  scene.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x22262c })));

  // --- signs ---
  for (const s of signs) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w, s.w * 0.19),
      new THREE.MeshStandardMaterial({ map: signTexture(s.text), roughness: 0.8 }),
    );
    mesh.position.set(s.x, s.y, s.z);
    mesh.rotation.y = s.face > 0 ? 0 : Math.PI;
    scene.add(mesh);
  }

  // --- directional signposts: pointed blades that actually point ---
  // (the Dec 21 complaint was rectangular name boards; these name a
  // place and point the way to it, from the gate, the bakery corner,
  // the plaza and the east end)
  for (const post of SIGNPOSTS) {
    cyl(solid, 0.08, 0.11, 3.9, 0x4a3826, post.x, 1.95, post.z, 7);
    ball(solid, 0.14, 0xffbe66, post.x, 4.02, post.z, 8);
    const finialCap = new THREE.SphereGeometry(0.12, 7, 5); finialCap.scale(1, 0.45, 1);
    put(caps, finialCap, SNOW, post.x, 4.13, post.z);
    post.blades.forEach((blade, i) => {
      const len = Math.hypot(blade.dir[0], blade.dir[1]) || 1;
      const dx = blade.dir[0] / len; const dz = blade.dir[1] / len;
      const ry = -Math.atan2(dz, dx);
      const y = 3.5 - i * 0.64;
      // the pointed board itself
      const shape = new THREE.Shape();
      shape.moveTo(0, -0.27); shape.lineTo(2.8, -0.27); shape.lineTo(3.55, 0);
      shape.lineTo(2.8, 0.27); shape.lineTo(0, 0.27); shape.closePath();
      const board = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false });
      board.translate(0, 0, -0.035);
      put(solid, board, 0x2e2419, post.x, y, post.z, ry);
      // snow along the blade's top edge
      const cxp = post.x + dx * 1.55; const czp = post.z + dz * 1.55;
      box(caps, 2.9, 0.1, 0.14, SNOW, cxp, y + 0.3, czp, ry);
      // lettered faces, both sides
      for (const sideSign of [1, -1]) {
        const tex = bladeTexture(blade.text, sideSign < 0); // back face: arrow at the tip end of its texture (live-checked Dec 22)
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(3.3, 0.5),
          // a whisper of emissive from the same texture keeps the
          // letters readable in fog and at dusk, like a lit sign
          new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.38, roughness: 0.8 }),
        );
        const px = -dz * sideSign; const pz = dx * sideSign; // blade normal
        mesh.position.set(post.x + dx * 1.66 + px * 0.045, y, post.z + dz * 1.66 + pz * 0.045);
        mesh.rotation.y = sideSign > 0 ? ry : ry + Math.PI;
        scene.add(mesh);
      }
    });
  }

  // --- merge and add ---
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 });
  const solidMesh = new THREE.Mesh(mergeAll(solid), solidMat);
  solidMesh.castShadow = true;
  solidMesh.receiveShadow = true;
  scene.add(solidMesh);

  const paneMat = new THREE.MeshStandardMaterial({ color: 0x000000, vertexColors: true, emissive: 0xffc070, emissiveIntensity: 0.12, roughness: 0.35 });
  // emissive with vertex colours tints by the colour attribute via emissive map trick:
  // use the colour attribute as the emissive colour through onBeforeCompile-free route —
  // MeshStandardMaterial multiplies emissive by emissiveMap only, so instead bake the
  // glow into a bright vertex colour and let the panes list drive intensity.
  paneMat.emissive = new THREE.Color(0xffffff);
  paneMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor;',
    );
  };
  const paneMesh = new THREE.Mesh(mergeAll(panes), paneMat);
  scene.add(paneMesh);
  anim.panes.push(paneMat);

  const roadMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const roadMesh = new THREE.Mesh(mergeAll(roads), roadMat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  const capMesh = new THREE.Mesh(
    mergeAll(caps),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: 0x232c3a }),
  );
  capMesh.visible = false;
  scene.add(capMesh);

  // Winterpeg lives in the same Winnipeg weather as Noodle's cottage:
  // snow settles on roofs and streets with the snowpack, rain darkens the
  // asphalt and makes it shine, and the fountain freezes below zero. The
  // street colours live in vertex colours, so snow and wet are painted
  // into the attribute itself (only when the mix actually moves).
  const roadColors = roadMesh.geometry.attributes.color;
  const roadBaseColors = roadColors.array.slice();
  let wet = 0;
  let paintedSnow = -1;
  let paintedWet = -1;
  anim.updates.push((t, dt, weather) => {
    const sky = weather?.sky ?? 'clear';
    // the same cover fraction the cottage meadow uses (snowCover.js):
    // one weather, one snow treatment, everywhere in the world
    const snow = snowCover(weather?.snowDepth, sky);
    capMesh.visible = capsVisible(weather?.snowDepth, sky);
    const wetTarget = (sky === 'rain' || sky === 'storm') ? 1 : 0;
    wet += (wetTarget - wet) * Math.min(1, dt * 0.5);
    roadMat.roughness = 0.95 - wet * 0.45;
    if (Math.abs(snow - paintedSnow) > 0.01 || Math.abs(wet - paintedWet) > 0.02) {
      paintedSnow = snow;
      paintedWet = wet;
      const arr = roadColors.array;
      const snowMix = snow * 0.85;
      const wetMix = wet * (1 - snow) * 0.45;
      for (let i = 0; i < arr.length; i += 3) {
        for (let c = 0; c < 3; c += 1) {
          const base = roadBaseColors[i + c];
          const snowy = base + (0.93 - base) * snowMix;
          arr[i + c] = snowy * (1 - wetMix);
        }
      }
      roadColors.needsUpdate = true;
    }
    const frozen = (weather?.temp ?? 10) < 0 || snow > 0.25;
    if (frozen !== water.userData.frozen) {
      water.userData.frozen = frozen;
      // matte, opaque, sky-lit ice reads pale after dark; glossy
      // transparent water just reads as a dark disc
      waterMat.color.set(frozen ? 0xdcebf4 : 0x5e93b8);
      waterMat.emissive.set(frozen ? 0x27333f : 0x000000);
      waterMat.roughness = frozen ? 0.65 : 0.25;
      waterMat.opacity = frozen ? 1 : 0.9;
    }
    water.position.y = 0.52 + (frozen ? 0 : Math.sin(t * 1.7) * 0.008);
  });

  return { solidMesh, paneMesh, roadMesh, capMesh };
}
