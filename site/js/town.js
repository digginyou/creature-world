// Winterpeg: the little town down the road east of the shops. Built the
// cheap way on purpose — every wall, roof, car and bench is merged into a
// handful of vertex-coloured meshes, lamps and poles are instanced, and
// the only per-frame work is two material tweaks (snow and the fountain).
// A whole town for about twenty draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, canvasTexture } from './kit.js?v=20261230a';
import {
  townLayout, townTrees, SIGNPOSTS, STREET_SIGNS, MAIN_Z, ELM_Z, MARKET_Z, CROSS,
  TOWN_X0, TOWN_X1, MAIN_HALF, CROSS_HALF, ELM_HALF, MARKET_HALF,
  PARK, POND, LOOKOUT, MARKET_STALLS, yardFence, POWER_POLE_ROWS,
} from './townLayout.js?v=20261230a';
import { snowCover, capsVisible } from './snowCover.js?v=20261230a';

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

function building(cx, cz, w, d, floors, face, { shop = false, sign = null, roofType = null, axis = 'z', tone = null, kind = null, enterable = false } = {}) {
  const h = floors * 2.5 + 0.6;
  // the layout's tone index keeps neighbours from matching by chance
  const wall = tone == null ? pick(WALLS) : WALLS[tone % WALLS.length];
  const front = axis === 'z' ? cz + face * (d / 2) : cx + face * (w / 2);
  const frontW = axis === 'z' ? w : d;
  if (enterable) {
    // Phase 1: café/bakery ground floor is a real room (cafe.js
    // furnishes it). Shell walls with the door/window openings
    // townLifeData blockers describe; upper storey stays solid.
    const z0 = cz - d / 2; const z1 = cz + d / 2;
    const doorX = cx - w / 4; const winCx = cx + w * 0.14; const winW = w * 0.55;
    box(solid, w, h - 2.6, d, wall, cx, 2.6 + (h - 2.6) / 2, cz); // upper storey
    box(solid, w, 2.6, 0.24, wall, cx, 1.3, z0); // back
    box(solid, 0.24, 2.6, d, wall, cx - w / 2, 1.3, cz); // west
    box(solid, 0.24, 2.6, d, wall, cx + w / 2, 1.3, cz); // east
    const piece = (a, b, y0, y1) => { if (b > a) box(solid, b - a, y1 - y0, 0.24, wall, (a + b) / 2, (y0 + y1) / 2, z1); };
    piece(cx - w / 2, doorX - 0.5, 0, 2.6);
    piece(doorX + 0.5, winCx - winW / 2, 0, 2.6);
    piece(winCx + winW / 2, cx + w / 2, 0, 2.6);
    piece(winCx - winW / 2, winCx + winW / 2, 0, 0.35);
    piece(winCx - winW / 2, winCx + winW / 2, 1.9, 2.6);
    piece(doorX - 0.5, doorX + 0.5, 2.05, 2.6);
    // window frame + mullions, glass left open to the warm room
    box(solid, winW + 0.16, 0.1, 0.3, TRIM, winCx, 1.93, z1);
    box(solid, winW + 0.16, 0.1, 0.34, TRIM, winCx, 0.32, z1);
    for (const fx of [-winW / 2, -winW / 6, winW / 6, winW / 2]) box(solid, 0.07, 1.55, 0.1, TRIM, winCx + fx, 1.12, z1);
    box(solid, winW, 0.06, 0.08, TRIM, winCx, 1.12, z1);
  } else {
    box(solid, w, h, d, wall, cx, h / 2, cz);
  }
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
  if (axis === 'z' && !enterable) {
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
      if (!enterable) box(panes, gw, 1.5, 0.07, 0xffe2b0, cx + frontW * 0.14, 1.05, front + face * 0.05);
      box(solid, gw + 0.2, 0.1, 0.12, TRIM, cx + frontW * 0.14, 1.86, front + face * 0.06);
      box(solid, gw + 0.5, 0.07, 1.0, awnHex, cx + frontW * 0.14, 2.15, front + face * 0.5, 0, face * 0.35, 0);
      box(caps, gw + 0.4, 0.09, 0.95, SNOW, cx + frontW * 0.14, 2.24, front + face * 0.5, 0, face * 0.35, 0);
    } else {
      box(panes, 0.07, 1.5, gw, 0xffe2b0, front + face * 0.05, 1.05, cz + frontW * 0.14);
      box(solid, 0.12, 0.1, gw + 0.2, TRIM, front + face * 0.06, 1.86, cz + frontW * 0.14);
      box(solid, 1.0, 0.07, gw + 0.5, awnHex, front + face * 0.5, 2.15, cz + frontW * 0.14, 0, 0, -face * 0.35);
      box(caps, 0.95, 0.09, gw + 0.4, SNOW, front + face * 0.5, 2.24, cz + frontW * 0.14, 0, 0, -face * 0.35);
    }
    windows(cx, cz, front, face, frontW, floors - 1, 4.1, axis);
  } else {
    windows(cx, cz, front, face, frontW, floors, 1.6, axis);
    if (kind === 'workshop' && axis === 'z') {
      // a wide roller door and a personnel door beside it
      box(solid, 2.6, 2.3, 0.09, 0x7d8894, cx + frontW * 0.16, 1.15, front + face * 0.05);
      for (let i = 0; i < 4; i += 1) box(solid, 2.6, 0.07, 0.11, 0x5d666f, cx + frontW * 0.16, 0.45 + i * 0.55, front + face * 0.06);
      box(caps, 2.7, 0.1, 0.3, SNOW, cx + frontW * 0.16, 2.36, front + face * 0.12);
    }
  }
  // named places carry their board whether or not they trade:
  // school, hall, arena, chapel and apartments sign like shops do
  if (sign && axis === 'z') {
    signs.push({ text: sign, x: cx, y: 2.75, z: front + face * 0.12, face, w: Math.min(frontW * 0.85, 7.5) });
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

function paintSign(g, text, y0 = 0) {
  g.fillStyle = '#2e2419';
  g.fillRect(0, y0, 512, 96);
  g.strokeStyle = '#ffbe66';
  g.lineWidth = 4;
  g.strokeRect(6, y0 + 6, 500, 84);
  g.fillStyle = '#f3e6cc';
  g.font = '600 44px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, y0 + 52, 480);
}

// a signpost blade: cream board, dark letters, and a bold arrow at
// the pointed end — the blade itself is cut to a point in geometry,
// so it reads as pointing even before the letters resolve
function paintBlade(g, text, arrowLeft = false, y0 = 0) {
  {
    // the back face's texture runs toward the post, so its arrow
    // is painted at the texture's left end (the tip side) with the
    // text after it; lettering itself is never mirrored
    const textX = arrowLeft ? 150 : 26;
    g.fillStyle = '#2e2419';
    g.fillRect(0, y0, 640, 96);
    g.strokeStyle = '#ffbe66';
    g.lineWidth = 6;
    g.strokeRect(5, y0 + 5, 630, 86);
    g.fillStyle = '#f7ecd2';
    g.font = '800 56px Arial, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(text.toUpperCase(), textX, y0 + 52, 440);
    // arrow shaft and head at the tip end, amber so it reads in fog
    g.fillStyle = '#ffbe66';
    if (arrowLeft) {
      g.fillRect(66, y0 + 42, 62, 12);
      g.beginPath();
      g.moveTo(66, y0 + 22); g.lineTo(18, y0 + 48); g.lineTo(66, y0 + 74); g.closePath();
      g.fill();
    } else {
      g.fillRect(512, y0 + 42, 62, 12);
      g.beginPath();
      g.moveTo(574, y0 + 22); g.lineTo(622, y0 + 48); g.lineTo(574, y0 + 74); g.closePath();
      g.fill();
    }
  }
}

// a street-name blade: deep green board, big cream capitals, amber
// border — readable at a glance from across the intersection
function paintStreetSign(g, text, y0 = 0) {
  g.fillStyle = '#173d2a';
  g.fillRect(0, y0, 768, 128);
  g.strokeStyle = '#ffbe66';
  g.lineWidth = 8;
  g.strokeRect(7, y0 + 7, 754, 114);
  g.fillStyle = '#fff6dd';
  g.font = '800 68px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 384, y0 + 68, 720);
}

export function buildTown(scene, anim) {
  const X0 = TOWN_X0; const X1 = TOWN_X1;

  // --- ground apron, streets, sidewalks ---
  box(roads, 258, 0.03, 114, 0x8f978c, 133, 0.005, 64); // town apron, old core to the new east/south edges
  box(roads, X1 - X0, 0.05, MAIN_HALF * 2, 0x3a3f46, (X0 + X1) / 2, 0.03, MAIN_Z); // Main Street, widened Dec 22, extended east Dec 23
  box(roads, 242, 0.05, ELM_HALF * 2, 0x3d4249, 135, 0.03, ELM_Z); // Elm Avenue
  box(roads, 242, 0.05, MARKET_HALF * 2, 0x3a3f46, 135, 0.03, MARKET_Z); // Market Street
  // the connector: east along the shops apron, then curving south to Main
  // Street — it slips past Ink & Paper's east wall, never through a shop
  box(roads, 17, 0.05, 3.2, 0x3a3f46, 3.5, 0.03, 24.2);
  box(roads, 9, 0.05, 5.2, 0x3a3f46, 13.5, 0.03, 27.6, -0.92);
  for (const cx of CROSS) {
    if (cx === 230) {
      // the x=230 street stops at Centennial Park and resumes south of it
      box(roads, CROSS_HALF * 2, 0.05, 59.6, 0x3d4249, cx, 0.03, 41.8);
      box(roads, CROSS_HALF * 2, 0.05, 18.2, 0x3d4249, cx, 0.03, 100.9);
    } else if (cx === 134) {
      // the x=134 street gives way to the grand library and its
      // courtyard between Main Street and Elm Avenue
      box(roads, CROSS_HALF * 2, 0.05, 22.2, 0x3d4249, cx, 0.03, 23.1);
      box(roads, CROSS_HALF * 2, 0.05, 45.6, 0x3d4249, cx, 0.03, 87.2);
    } else {
      box(roads, CROSS_HALF * 2, 0.05, 98, 0x3d4249, cx, 0.03, 61);
    }
  }
  // wide sidewalks with a planting strip at their outer edge, where
  // the street trees stand clear of the carriageway
  box(roads, X1 - X0, 0.07, 3.0, 0x9aa0a3, (X0 + X1) / 2, 0.04, MAIN_Z - 5.7);
  box(roads, X1 - X0, 0.07, 3.0, 0x9aa0a3, (X0 + X1) / 2, 0.04, MAIN_Z + 5.7);
  box(roads, 242, 0.07, 2.4, 0x969ca0, 135, 0.04, ELM_Z - 5.4);
  box(roads, 242, 0.07, 2.4, 0x969ca0, 135, 0.04, ELM_Z + 5.4);
  box(roads, 242, 0.07, 3.0, 0x9aa0a3, 135, 0.04, MARKET_Z - 6.0);
  box(roads, 242, 0.07, 3.0, 0x9aa0a3, 135, 0.04, MARKET_Z + 6.0);
  for (const cx of CROSS) {
    const segs = cx === 230 ? [[41.8, 59.6], [100.9, 18.2]] : cx === 134 ? [[23.1, 22.2], [87.2, 45.6]] : [[61, 98]];
    for (const [cz, len] of segs) {
      box(roads, 2.4, 0.07, len, 0x969ca0, cx - 4.8, 0.04, cz);
      box(roads, 2.4, 0.07, len, 0x969ca0, cx + 4.8, 0.04, cz);
    }
  }
  // centre dashes and crosswalks
  for (const [streetZ, xStart, xEnd] of [[MAIN_Z, X0 + 3, X1], [ELM_Z, 17, 254], [MARKET_Z, 17, 254]]) {
    for (let x = xStart; x < xEnd - 2; x += 4) {
      if (CROSS.some((cx) => Math.abs(cx - x) < 5.2)) continue;
      box(roads, 1.8, 0.06, 0.22, 0xe8e2cc, x, 0.055, streetZ);
    }
  }
  for (const cx of CROSS) {
    for (const [streetZ, off, len] of [[MAIN_Z, 6.4, 7.4], [ELM_Z, 5.6, 5.8], [MARKET_Z, 6.2, 7.0]]) {
      for (let i = -2; i <= 2; i += 1) box(roads, 0.55, 0.06, len, 0xe8e2cc, cx + i * 1.05, 0.055, streetZ - off);
      // no crosswalk into the library's back wall south of Main at x=134;
      // the Elm Avenue crossing feeds the courtyard walkway instead
      if (cx === 134 && streetZ === MAIN_Z) continue;
      for (let i = -2; i <= 2; i += 1) box(roads, 0.55, 0.06, len, 0xe8e2cc, cx + i * 1.05, 0.055, streetZ + off);
    }
  }
  // plaza paving
  box(roads, 22, 0.06, 17, 0xb0a894, 74, 0.035, 44.5);
  // Centennial Park: green, perimeter paths, entrance path from the west
  box(roads, PARK.x1 - PARK.x0, 0.05, PARK.z1 - PARK.z0, 0x7d9a5e, (PARK.x0 + PARK.x1) / 2, 0.035, (PARK.z0 + PARK.z1) / 2);
  box(roads, PARK.x1 - PARK.x0, 0.06, 1.8, 0xb0a894, (PARK.x0 + PARK.x1) / 2, 0.045, PARK.z0 + 1.2);
  box(roads, PARK.x1 - PARK.x0, 0.06, 1.8, 0xb0a894, (PARK.x0 + PARK.x1) / 2, 0.045, PARK.z1 - 1.2);
  box(roads, 1.8, 0.06, PARK.z1 - PARK.z0, 0xb0a894, PARK.x1 - 1.2, 0.045, (PARK.z0 + PARK.z1) / 2);
  box(roads, 5.0, 0.06, 2.4, 0xb0a894, PARK.x0 + 2.0, 0.045, POND.z);

  // --- every building in the layout: the old core first, so its
  // dressing draws from the same stream positions as before, then
  // the Dec 23 expansion districts ---
  const layout = townLayout();
  for (const s of layout.filter((b) => !b.kind)) {
    building(s.cx, s.cz, s.w, s.d, s.floors, s.face, {
      shop: s.shop, sign: s.sign, axis: s.axis,
      roofType: s.roof, tone: s.tone,
      enterable: s.sign === "MABEL'S CAFÉ" || s.sign === 'THE DAILY CRUMB',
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
  for (const s of layout.filter((b) => b.kind)) {
    building(s.cx, s.cz, s.w, s.d, s.floors, s.face, {
      shop: s.shop, sign: s.sign, axis: s.axis,
      roofType: s.roof, tone: s.tone,
      enterable: s.sign === "MABEL'S CAFÉ" || s.sign === 'THE DAILY CRUMB', kind: s.kind,
    });
    const frontZ = s.cz + s.face * (s.d / 2);
    if (s.house) box(solid, 1.8, 0.12, 1.0, 0x8a6a4e, s.cx, 0.06, frontZ + s.face * 0.5);
    if (s.yard) {
      // lawn, picket fence with a gate gap, side fences back to the
      // house corners; snow along every top rail
      const f = yardFence(s);
      const lawnD = Math.abs(frontZ - f.z);
      box(roads, s.w + 1.2, 0.045, lawnD, 0x86a464, s.cx, 0.03, (frontZ + f.z) / 2);
      const rail = (x0, x1, z) => {
        if (x1 - x0 < 0.2) return;
        box(solid, x1 - x0, 0.07, 0.05, TRIM, (x0 + x1) / 2, 0.82, z);
        box(solid, x1 - x0, 0.07, 0.05, TRIM, (x0 + x1) / 2, 0.45, z);
        box(caps, x1 - x0, 0.08, 0.12, SNOW, (x0 + x1) / 2, 0.92, z);
      };
      rail(f.x0, s.cx - f.gateHalf, f.z);
      rail(s.cx + f.gateHalf, f.x1, f.z);
      for (let x = f.x0 + 0.3; x < f.x1; x += 1.35) {
        if (Math.abs(x - s.cx) < f.gateHalf + 0.25) continue;
        box(solid, 0.11, 0.95, 0.11, TRIM, x, 0.48, f.z);
      }
      for (const fx of [f.x0, f.x1]) {
        const sideD = Math.abs(frontZ - f.z);
        box(solid, 0.05, 0.07, sideD, TRIM, fx, 0.82, (frontZ + f.z) / 2);
        box(caps, 0.12, 0.08, sideD, SNOW, fx, 0.92, (frontZ + f.z) / 2);
      }
    }
    if (s.kind === 'workshop' || s.kind === 'grocery' || s.kind === 'hardware') {
      // crates and a barrel by the front corner, snow on top
      const bx = s.cx - s.w / 2 + 0.9;
      box(solid, 0.85, 0.85, 0.85, 0x9a7a52, bx, 0.43, frontZ + s.face * 0.75);
      box(solid, 0.7, 0.7, 0.7, 0x8a6a44, bx + 0.15, 1.2, frontZ + s.face * 0.75, 0.4);
      box(caps, 0.74, 0.11, 0.74, SNOW, bx + 0.15, 1.6, frontZ + s.face * 0.75, 0.4);
      cyl(solid, 0.34, 0.34, 0.9, 0x6e5a44, bx + 1.15, 0.45, frontZ + s.face * 0.7, 9);
      cyl(caps, 0.36, 0.36, 0.1, SNOW, bx + 1.15, 0.95, frontZ + s.face * 0.7, 9);
    }
    if (s.kind === 'chapel') {
      // a little steeple over the front gable, cross and all
      const tz = s.cz + s.face * (s.d / 2 - 0.85);
      box(solid, 1.5, 5.4, 1.5, TRIM, s.cx, 2.7, tz);
      put(solid, new THREE.ConeGeometry(1.25, 1.9, 4), 0x54606e, s.cx, 6.35, tz, Math.PI / 4);
      put(caps, new THREE.ConeGeometry(0.85, 1.3, 4), SNOW, s.cx, 6.75, tz, Math.PI / 4);
      box(solid, 0.09, 0.95, 0.09, 0xffbe66, s.cx, 7.75, tz);
      box(solid, 0.55, 0.09, 0.09, 0xffbe66, s.cx, 7.9, tz);
      box(panes, 0.55, 1.5, 0.07, 0xffe2b0, s.cx, 3.6, tz + s.face * 0.78);
    }
    if (s.kind === 'school') {
      // flagpole on the front lawn and a bench by the door
      const fx = s.cx + 4.2; const fz = frontZ + s.face * 2.4;
      cyl(solid, 0.05, 0.07, 5.6, 0x9aa0a3, fx, 2.8, fz, 7);
      box(solid, 1.15, 0.65, 0.04, 0xb8543e, fx + 0.6, 5.15, fz);
      ball(solid, 0.11, 0xffbe66, fx, 5.68, fz, 7);
      box(roads, s.w * 0.8, 0.045, 2.6, 0x86a464, s.cx, 0.03, frontZ + s.face * 1.6);
    }
    if (s.kind === 'hall') {
      // entrance steps and a columned porch under a snow slab
      for (let i = 0; i < 3; i += 1) {
        box(solid, 3.4 - i * 0.5, 0.16, 0.55, 0x9aa0a3, s.cx, 0.08 + i * 0.15, frontZ + s.face * (1.25 - i * 0.42));
      }
      for (const px of [-2.6, -0.9, 0.9, 2.6]) cyl(solid, 0.13, 0.15, 3.1, TRIM, s.cx + px, 1.85, frontZ + s.face * 1.35, 8);
      box(solid, 6.4, 0.22, 1.9, 0x8d8578, s.cx, 3.5, frontZ + s.face * 0.85);
      box(caps, 6.45, 0.14, 1.95, SNOW, s.cx, 3.68, frontZ + s.face * 0.85);
    }
    if (s.kind === 'arena') {
      // double doors and a team-colour band across the front
      box(solid, 2.4, 2.5, 0.1, 0x39505e, s.cx, 1.25, frontZ + s.face * 0.06);
      box(solid, s.w * 0.92, 0.55, 0.09, 0xa84a4a, s.cx, 3.35, frontZ + s.face * 0.06);
      box(caps, 2.6, 0.12, 0.5, SNOW, s.cx, 2.62, frontZ + s.face * 0.2);
    }
    if (s.kind === 'apartments') {
      // balconies up the front, snow on every slab
      for (let fl = 1; fl < s.floors; fl += 1) {
        for (const px of [-3.2, 0, 3.2]) {
          const y = fl * 2.5 + 0.35;
          box(solid, 2.0, 0.14, 0.95, 0x9aa0a3, s.cx + px, y, frontZ + s.face * 0.5);
          box(solid, 2.0, 0.5, 0.06, 0x5d666f, s.cx + px, y + 0.35, frontZ + s.face * 0.95);
          box(caps, 2.04, 0.1, 0.12, SNOW, s.cx + px, y + 0.65, frontZ + s.face * 0.95);
        }
      }
    }
    if (s.kind === 'diner') {
      // a chrome band and a lit strip under the sign
      box(solid, s.w * 0.94, 0.4, 0.09, 0xc9d2d8, s.cx, 2.35, frontZ + s.face * 0.06);
      box(panes, s.w * 0.94, 0.14, 0.1, 0xff9a7a, s.cx, 3.12, frontZ + s.face * 0.07);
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

  // --- water tower, east of the library (moved Dec 24: its old
  // (120,50) lot is inside the centre-of-town library now) ---
  {
    const wx = 156; const wz = 44;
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
  benchAt(POND.x, 74.8, false); // Noodle's pond bench, facing the ice
  benchAt(216, 88.6, true);
  benchAt(230, 88.6, true);
  benchAt(142, 35.9, false); // across from the diner
  benchAt(52, 101.7, true); // across from the school
  benchAt(196, 63.2, false); // Elm Avenue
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
  car(146, 26.9, 0, 0x4a7a6e); car(174, 33.1, Math.PI, 0xc08a3e); car(198, 26.9, 0, 0x7a8aa8);
  car(224, 33.1, Math.PI, 0xa84a4a); car(244, 26.9, 0, 0x5a7a5e);
  car(44, ELM_Z - 2.6, 0, 0x8a8f96); car(96, ELM_Z + 2.6, Math.PI, 0xb8543e); car(170, ELM_Z - 2.6, 0, 0xd9c9a8);
  car(64, MARKET_Z + 3.1, Math.PI, 0x4a6e8a); car(140, MARKET_Z - 3.1, 0, 0x6e4a6e); car(196, MARKET_Z + 3.1, Math.PI, 0xc9c2b4);

  // --- street lamps (instanced) and power poles with sagging wires ---
  const lampAt = [];
  for (let x = 12; x < 254; x += 11) { lampAt.push([x, MAIN_Z - 6.7]); lampAt.push([x + 5.5, MAIN_Z + 6.7]); }
  for (let x = 20; x < 254; x += 13) {
    lampAt.push([x, ELM_Z - 5.9]); lampAt.push([x + 6.5, ELM_Z + 5.9]);
    lampAt.push([x + 3, MARKET_Z - 6.6]); lampAt.push([x + 9.5, MARKET_Z + 6.6]);
  }
  for (const [lx, lz] of [[67, 38.5], [81, 38.5], [67, 49.5], [81, 49.5], [74, 37.8],
    [212, 73.4], [232, 73.4], [212, 88.6], [232, 88.6], [222, 73.2]]) lampAt.push([lx, lz]);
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

  const wirePts = [];
  // pole coordinates are single-source layout data (POWER_POLE_ROWS,
  // audit H9): the same rows townBlockers() collides, so a visual
  // pole and its blocker can never drift apart again
  const poleRow = (z, xs) => {
    const tops = xs;
    for (const x of xs) {
      cyl(solid, 0.11, 0.14, 6.4, 0x5e4a36, x, 3.2, z, 6);
      box(solid, 1.7, 0.1, 0.1, 0x5e4a36, x, 5.9, z);
      box(caps, 1.74, 0.09, 0.16, SNOW, x, 5.99, z);
    }
    for (let i = 0; i < tops.length - 1; i += 1) {
      for (const off of [-0.7, 0.7]) {
        const xa = tops[i] + off; const xb = tops[i + 1] + off;
        let prev = null;
        for (let k = 0; k <= 8; k += 1) {
          const f = k / 8;
          const pt = [xa + (xb - xa) * f, 5.9 - Math.sin(f * Math.PI) * 0.55, z];
          if (prev) wirePts.push(...prev, ...pt);
          prev = pt;
        }
      }
    }
  };
  for (const { z, xs } of POWER_POLE_ROWS) poleRow(z, xs);
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wirePts), 3));
  scene.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x22262c })));

  // --- Centennial Park: skating pond with boards, entrance sign ---
  const pondMat = new THREE.MeshStandardMaterial({ color: 0x5e93b8, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.9 });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 28), pondMat);
  pond.rotation.x = -Math.PI / 2;
  pond.scale.set(POND.rx, POND.rz, 1);
  pond.position.set(POND.x, 0.09, POND.z);
  scene.add(pond);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const bx = POND.x + Math.cos(a) * (POND.rx + 0.35);
    const bz = POND.z + Math.sin(a) * (POND.rz + 0.35);
    const tangent = -Math.atan2(Math.cos(a) * POND.rz, -Math.sin(a) * POND.rx);
    box(solid, 3.1, 0.5, 0.12, i % 2 ? 0xe8e2cc : 0xa84a4a, bx, 0.3, bz, tangent);
    box(caps, 3.14, 0.1, 0.2, SNOW, bx, 0.6, bz, tangent);
  }
  for (const px of [210.9, 213.1]) cyl(solid, 0.07, 0.09, 2.6, 0x4a3826, px, 1.3, 75.45, 7);
  box(solid, 2.9, 0.75, 0.1, 0x2e2419, 212, 2.15, 75.45);
  box(caps, 2.94, 0.11, 0.18, SNOW, 212, 2.58, 75.45);
  signs.push({ text: 'CENTENNIAL PARK', x: 212, y: 2.15, z: 75.38, face: -1, w: 2.8 });

  // Phase 2 weekly-rhythm notice boards (plaza + market street)
  for (const [nx, nz, face] of [[66, 44.6, -1], [88, 58.5, 1]]) {
    for (const px of [nx - 1.1, nx + 1.1]) cyl(solid, 0.06, 0.08, 2.2, 0x4a3826, px, 1.1, nz, 7);
    box(solid, 2.6, 1.15, 0.09, 0x2e4a3a, nx, 1.65, nz);
    box(caps, 2.64, 0.09, 0.16, SNOW, nx, 2.27, nz);
  }
  signs.push({ text: 'THIS WEEK IN WINTERPEG', x: 66, y: 1.95, z: 44.53, face: -1, w: 2.5 });
  signs.push({ text: 'FRI MARKET · TUE STORY HOUR', x: 66, y: 1.45, z: 44.53, face: -1, w: 2.5 });
  signs.push({ text: 'WED MABEL SPECIAL · SAT CLEANUP', x: 88, y: 1.7, z: 58.57, face: 1, w: 2.5 });

  // --- market stalls along Market Street's north sidewalk ---
  for (const sx of MARKET_STALLS) {
    const sz = MARKET_Z - 5.3;
    for (const [px, pz] of [[-1.5, -0.7], [1.5, -0.7], [-1.5, 0.7], [1.5, 0.7]]) {
      cyl(solid, 0.05, 0.06, 2.3, 0x6a4a34, sx + px, 1.15, sz + pz, 6);
    }
    box(solid, 3.3, 0.75, 1.5, 0x8a6a4e, sx, 0.55, sz);
    const canopyHex = pick([0xa84a4a, 0x4a7a6e, 0xc08a3e, 0x4a5e8a]);
    box(solid, 3.7, 0.08, 2.1, canopyHex, sx, 2.42, sz, 0, 0.16, 0);
    box(caps, 3.74, 0.1, 2.05, SNOW, sx, 2.52, sz, 0, 0.16, 0);
    for (let i = 0; i < 3; i += 1) {
      ball(solid, 0.21, pick([0xd98a3e, 0xa84a4a, 0x7a9a4e, 0xe2d7bd]), sx - 1 + i, 1.08, sz + 0.25, 7);
    }
    box(solid, 0.7, 0.7, 0.7, 0x9a7a52, sx + 2.1, 0.35, sz + 0.4, 0.3);
    box(caps, 0.74, 0.1, 0.74, SNOW, sx + 2.1, 0.75, sz + 0.4, 0.3);
  }

  // --- the east lookout: a timber deck on legs, stairs from the west ---
  {
    const lx = LOOKOUT.x; const lz = LOOKOUT.z;
    for (const [px, pz] of [[-3.1, -3.1], [3.1, -3.1], [-3.1, 3.1], [3.1, 3.1]]) {
      cyl(solid, 0.17, 0.2, 4.4, 0x6a4a34, lx + px, 2.2, lz + pz, 7);
    }
    box(solid, 7.2, 0.3, 7.2, 0x8a6a4e, lx, 4.55, lz);
    box(caps, 7.24, 0.12, 7.24, SNOW, lx, 4.76, lz);
    // railing on three sides; the west side is the stair opening
    for (const [rx, rz, rw, rd] of [[0, -3.5, 7.2, 0.09], [0, 3.5, 7.2, 0.09], [3.5, 0, 0.09, 7.2]]) {
      box(solid, rw, 0.08, rd, 0x6a4a34, lx + rx, 5.65, lz + rz);
      box(caps, rw + 0.04, 0.09, rd + 0.08, SNOW, lx + rx, 5.73, lz + rz);
      box(solid, rw, 0.06, rd, 0x6a4a34, lx + rx, 5.15, lz + rz);
    }
    for (let i = 0; i < 8; i += 1) {
      box(solid, 0.55, 0.14, 2.2, 0x8a6a4e, lx - 3.85 - i * 0.52, 4.15 - i * 0.55, lz);
      box(caps, 0.57, 0.08, 2.24, SNOW, lx - 3.85 - i * 0.52, 4.26 - i * 0.55, lz);
    }
    box(solid, 0.1, 1.1, 2.6, 0x2e2419, lx - 3.62, 3.4, lz);
    signs.push({ text: 'EAST LOOKOUT', x: lx - 3.7, y: 3.4, z: lz, face: -1, axis: 'x', w: 2.5 });
  }

  // --- signs ---
  {
    const tex = canvasTexture(512, 96 * signs.length, (g) => {
      signs.forEach((s, i) => paintSign(g, s.text, i * 96));
    });
    const planes = signs.map((s, i) => {
      const geo = new THREE.PlaneGeometry(s.w, s.w * 0.19);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k += 1) {
        uv.setY(k, (signs.length - 1 - i + uv.getY(k)) / signs.length);
      }
      const ry = s.axis === 'x' ? (s.face > 0 ? Math.PI / 2 : -Math.PI / 2) : (s.face > 0 ? 0 : Math.PI);
      geo.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(s.x, s.y, s.z));
      return geo;
    });
    scene.add(new THREE.Mesh(
      mergeAll(planes, true),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }),
    ));
  }

  // --- directional signposts: pointed blades that actually point ---
  // (the Dec 21 complaint was rectangular name boards; these name a
  // place and point the way to it, from the gate, the bakery corner,
  // the plaza and the east end)
  const bladeFaces = [];
  for (const post of SIGNPOSTS) {
    cyl(solid, 0.09, 0.12, 4.4, 0x4a3826, post.x, 2.2, post.z, 7);
    ball(solid, 0.15, 0xffbe66, post.x, 4.52, post.z, 8);
    const finialCap = new THREE.SphereGeometry(0.12, 7, 5); finialCap.scale(1, 0.45, 1);
    put(caps, finialCap, SNOW, post.x, 4.63, post.z);
    post.blades.forEach((blade, i) => {
      const len = Math.hypot(blade.dir[0], blade.dir[1]) || 1;
      const dx = blade.dir[0] / len; const dz = blade.dir[1] / len;
      const ry = -Math.atan2(dz, dx);
      const y = 3.9 - i * 0.68;
      // the pointed board itself
      const shape = new THREE.Shape();
      shape.moveTo(0, -0.32); shape.lineTo(2.8, -0.32); shape.lineTo(3.6, 0);
      shape.lineTo(2.8, 0.32); shape.lineTo(0, 0.32); shape.closePath();
      const board = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false });
      board.translate(0, 0, -0.035);
      put(solid, board, 0x2e2419, post.x, y, post.z, ry);
      // snow along the blade's top edge
      const cxp = post.x + dx * 1.55; const czp = post.z + dz * 1.55;
      box(caps, 2.9, 0.1, 0.14, SNOW, cxp, y + 0.35, czp, ry);
      // lettered faces, both sides, collected for one atlas mesh
      for (const sideSign of [1, -1]) {
        const px = -dz * sideSign; const pz = dx * sideSign; // blade normal
        bladeFaces.push({
          text: blade.text, arrowLeft: sideSign < 0, // back face: arrow at the tip end of its texture (live-checked Dec 22)
          x: post.x + dx * 1.66 + px * 0.045, y, z: post.z + dz * 1.66 + pz * 0.045,
          ry: sideSign > 0 ? ry : ry + Math.PI,
        });
      }
    });
  }

  {
    const tex = canvasTexture(640, 96 * bladeFaces.length, (g) => {
      bladeFaces.forEach((f, i) => paintBlade(g, f.text, f.arrowLeft, i * 96));
    });
    const planes = bladeFaces.map((f, i) => {
      const geo = new THREE.PlaneGeometry(3.3, 0.6);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k += 1) {
        uv.setY(k, (bladeFaces.length - 1 - i + uv.getY(k)) / bladeFaces.length);
      }
      geo.applyMatrix4(new THREE.Matrix4().makeRotationY(f.ry).setPosition(f.x, f.y, f.z));
      return geo;
    });
    // a whisper of emissive from the same texture keeps the letters
    // readable in fog and at dusk, like a lit sign
    scene.add(new THREE.Mesh(
      mergeAll(planes, true),
      new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.5, roughness: 0.8 }),
    ));
  }

  // --- street-name signs: one post per intersection corner ---
  // Avenue blade along x (faces +/-z, read from the lane), lane
  // blade along z (faces +/-x, read from the avenue). Each face is
  // its own plane rotated to face outward, so lettering is never
  // mirrored; boards are centred on the post (two-way streets).
  {
    const faces = [];
    for (const s of STREET_SIGNS) {
      cyl(solid, 0.07, 0.1, 3.7, 0x2e4a38, s.x, 1.85, s.z, 8);
      ball(solid, 0.13, 0xffbe66, s.x, 3.82, s.z, 8);
      box(solid, 4.6, 0.68, 0.09, 0x173d2a, s.x, 3.28, s.z); // avenue blade
      box(solid, 0.09, 0.68, 4.6, 0x173d2a, s.x, 2.52, s.z); // lane blade
      box(caps, 4.6, 0.09, 0.16, SNOW, s.x, 3.66, s.z);
      box(caps, 0.16, 0.09, 4.6, SNOW, s.x, 2.9, s.z);
      faces.push(
        { text: s.avenue, x: s.x, y: 3.28, z: s.z + 0.055, ry: 0 },
        { text: s.avenue, x: s.x, y: 3.28, z: s.z - 0.055, ry: Math.PI },
        { text: s.lane, x: s.x + 0.055, y: 2.52, z: s.z, ry: Math.PI / 2 },
        { text: s.lane, x: s.x - 0.055, y: 2.52, z: s.z, ry: -Math.PI / 2 },
      );
    }
    const tex = canvasTexture(768, 128 * faces.length, (g) => {
      faces.forEach((f, i) => paintStreetSign(g, f.text, i * 128));
    });
    const planes = faces.map((f, i) => {
      const geo = new THREE.PlaneGeometry(4.5, 0.62);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k += 1) {
        uv.setY(k, (faces.length - 1 - i + uv.getY(k)) / faces.length);
      }
      geo.applyMatrix4(new THREE.Matrix4().makeRotationY(f.ry).setPosition(f.x, f.y, f.z));
      return geo;
    });
    scene.add(new THREE.Mesh(
      mergeAll(planes, true),
      new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.7 }),
    ));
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
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;',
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
      // transparent water just reads as a dark disc. The skating
      // pond freezes on the same terms as the fountain.
      for (const mat of [waterMat, pondMat]) {
        mat.color.set(frozen ? 0xdcebf4 : 0x5e93b8);
        mat.emissive.set(frozen ? 0x27333f : 0x000000);
        mat.roughness = frozen ? 0.65 : 0.25;
        mat.opacity = frozen ? 1 : 0.9;
      }
    }
    water.position.y = 0.52 + (frozen ? 0 : Math.sin(t * 1.7) * 0.008);
  });

  return { solidMesh, paneMesh, roadMesh, capMesh };
}
