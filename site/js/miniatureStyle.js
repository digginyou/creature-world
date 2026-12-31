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
import { townLayout, townTrees, yardFence, MARKET_STALLS, PARK, POND, MAIN_Z, ELM_Z, MARKET_Z, STREET_SIGNS, SIGNPOSTS } from './townLayout.js?v=20261231a';

export function resolveMiniatureStyle(params) {
  // default ON (2026-12-31); ?style=classic is a hidden escape hatch
  return params.get('style') !== 'classic';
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
  // a curl of cartoon smoke, frozen mid-puff
  [[0.05, 1.75, 0.2], [0.25, 2.2, 0.26], [0.55, 2.7, 0.32]].forEach(([dx, dy, r]) => ball(L.foam, r, chX + dx, y0 + rise * 0.82 + dy, chZ, 8));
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
  detailBuilding(L, s, i, { h, rise, y0, roof, frontW, gableFront });
}


// ---- miniature detail layer (2026-12-29, user: "add more details") ----
// Facade dressing is placed from the same window/door/sign geometry
// town.js uses (cols = floor(frontW/1.9), shop glass centred at
// +0.14*frontW, door at -frontW/4 for shops, sign board at y=2.75),
// so shutters frame glass, awnings sit under sign boards and nothing
// covers a door. Selection is by building index/tone only, never the shared
// random stream, so miniatureBlockers() can recompute exactly
// which solid props stand where.
const SHUTTERS = ['shutterGreen', 'shutterBlue', 'shutterRed'];
const FLOWERS = ['flowerRed', 'flowerPink', 'flowerYellow'];
function frontPt(s, along, out) {
  const { cx, cz, w, d, face, axis } = s;
  return axis === 'z'
    ? [cx + along, cz + face * (d / 2 + out)]
    : [cx + face * (w / 2 + out), cz + along];
}
// box on the facade: len along the front, dep out from the wall,
// tilt rotates around the along axis (awnings, brackets)
function fbox(list, s, along, out, y, len, h, dep, tilt = 0) {
  const [x, z] = frontPt(s, along, out);
  if (s.axis === 'z') box(list, len, h, dep, x, y, z, 0, s.face * tilt, 0);
  else box(list, dep, h, len, x, y, z, 0, 0, -s.face * tilt);
}
function fcyl(list, s, along, out, y, rad, h, seg = 8) {
  const [x, z] = frontPt(s, along, out);
  cyl(list, rad, rad, h, x, y, z, seg);
}
function barrel(L, x, z, s = 1) {
  cyl(L.woodLight, 0.3 * s, 0.34 * s, 0.78 * s, x, 0.39 * s, z, 10);
  cyl(L.iron, 0.355 * s, 0.355 * s, 0.07 * s, x, 0.2 * s, z, 10);
  cyl(L.iron, 0.345 * s, 0.345 * s, 0.07 * s, x, 0.62 * s, z, 10);
  cyl(L.timber, 0.29 * s, 0.29 * s, 0.05 * s, x, 0.8 * s, z, 10);
}
function crate(L, x, z, s = 1, ry = 0.3, y = 0) {
  box(L.woodLight, 0.72 * s, 0.62 * s, 0.72 * s, x, y + 0.31 * s, z, ry);
  box(L.timber, 0.78 * s, 0.09 * s, 0.78 * s, x, y + 0.6 * s, z, ry);
  box(L.timber, 0.78 * s, 0.09 * s, 0.78 * s, x, y + 0.05 * s, z, ry);
}
function flowerRow(L, s, along0, along1, out, y, seedI) {
  const n = Math.max(2, Math.round((along1 - along0) / 0.42));
  for (let k = 0; k <= n; k += 1) {
    const along = along0 + (k / n) * (along1 - along0);
    fbox(L.leaf, s, along, out, y, 0.3, 0.2, 0.26, 0);
    fbox(L[FLOWERS[(seedI + k) % 3]], s, along + 0.08, out + 0.05, y + 0.16, 0.17, 0.17, 0.17, 0);
  }
}

function detailBuilding(L, s, i, ctx) {
  const { h, rise, y0, roof, frontW } = ctx;
  const cols = Math.max(2, Math.floor(frontW / 1.9));
  const shutter = L[SHUTTERS[(s.tone ?? i) % 3]];
  // shutters + window boxes on every real window row
  const rows = s.shop
    ? Array.from({ length: Math.max(0, s.floors - 1) }, (_, f) => 4.1 + f * 2.5)
    : Array.from({ length: s.floors }, (_, f) => 1.6 + f * 2.5);
  for (const wy of rows) {
    for (let c = 0; c < cols; c += 1) {
      const along = -frontW / 2 + (c + 0.5) * (frontW / cols);
      for (const side of [-1, 1]) {
        fbox(shutter, s, along + side * 0.62, 0.09, wy, 0.34, 1.22, 0.07);
        fbox(L.cream, s, along + side * 0.62, 0.13, wy + 0.28, 0.26, 0.08, 0.04);
        fbox(L.cream, s, along + side * 0.62, 0.13, wy - 0.28, 0.26, 0.08, 0.04);
      }
      // window box with flowers under the sill
      fbox(L.timber, s, along, 0.22, wy - 0.72, 1.05, 0.24, 0.34);
      flowerRow(L, s, along - 0.42, along + 0.42, 0.24, wy - 0.56, i + c);
    }
  }
  // striped shop awning over the glass, scalloped front edge,
  // tucked under the y=2.75 sign board
  if (s.shop) {
    const gw = frontW * 0.55; const gc = frontW * 0.14;
    const segs = Math.max(4, Math.round(gw / 0.62));
    for (let k = 0; k < segs; k += 1) {
      const along = gc - gw / 2 + ((k + 0.5) / segs) * gw;
      fbox(k % 2 ? L.cream : L.awningRed, s, along, 0.62, 2.34, gw / segs + 0.02, 0.07, 1.25, 0.42);
      fbox(k % 2 ? L.awningRed : L.cream, s, along, 1.18, 2.06, gw / segs - 0.08, 0.22, 0.06);
      { const [sx, sz] = frontPt(s, along, 1.22); ball(k % 2 ? L.awningRed : L.cream, (gw / segs) * 0.44, sx, 1.95, sz, 8, 0.7); }
    }
    // hanging sign on an iron bracket at the front corner, board
    // perpendicular to the facade so it reads along the street
    if (i % 2 === 0) {
      const along = frontW / 2 - 0.55;
      fbox(L.iron, s, along, 0.55, 3.42, 0.07, 0.07, 1.1);
      fbox(L.iron, s, along, 0.28, 3.18, 0.06, 0.62, 0.06, 0.7);
      fcyl(L.brass, s, along, 1.08, 3.42, 0.09, 0.12, 8);
      fbox(L.cream, s, along, 0.82, 2.88, 0.09, 0.78, 0.92);
      fbox(L[SHUTTERS[(i + 1) % 3]], s, along, 0.82, 2.88, 0.13, 0.58, 0.72);
      fbox(L.brass, s, along, 0.82, 2.88, 0.15, 0.2, 0.2);
    }
    // barrels and crates stacked by the shopfront corner
    const [bx, bz] = frontPt(s, -frontW / 2 + 0.55, 0.62);
    barrel(L, bx, bz); crate(L, bx, bz, 0.9, 0.4, 0.82);
    const [cx2, cz2] = frontPt(s, frontW / 2 - 0.5, 0.55);
    crate(L, cx2, cz2, 1, -0.25);
    const [bx2, bz2] = frontPt(s, frontW / 2 - 1.45, 0.55);
    barrel(L, bx2, bz2, 0.85);
  }
  // bay window on houses: plaster bay at the front edge (clear of
  // the centred door), lit glass, its own little tiled cap
  if (s.house && i % 3 === 0) {
    const along = frontW / 2 - 0.95;
    fbox(L.plaster, s, along, 0.34, 1.25, 1.55, 2.3, 0.68);
    fbox(L.glow, s, along, 0.7, 1.45, 1.15, 1.35, 0.07);
    fbox(L.timber, s, along, 0.72, 1.45, 0.09, 1.35, 0.09);
    fbox(L.timber, s, along, 0.72, 1.45, 1.15, 0.09, 0.09);
    fbox(L.stone, s, along, 0.4, 0.18, 1.7, 0.3, 0.85);
    const [px, pz] = frontPt(s, along, 0.38);
    put(roof, prism(s.axis === 'z' ? 1.95 : 1.05, s.axis === 'z' ? 1.05 : 1.95, 0.55), px, 2.42, pz, s.axis === 'z' ? 0 : Math.PI / 2);
    flowerRow(L, s, along - 0.55, along + 0.55, 0.78, 0.42, i);
  }
  // house porch: stone deck, two posts clear of the door, pitched
  // cap and a hanging lantern
  if (s.house && i % 2 === 0) {
    fbox(L.stone, s, 0, 0.62, 0.1, 2.9, 0.2, 1.25);
    for (const side of [-1, 1]) {
      fcyl(L.timber, s, side * 1.28, 1.08, 1.25, 0.09, 2.5, 8);
      fbox(L.timber, s, side * 1.28, 1.08, 2.42, 0.24, 0.14, 0.24);
    }
    const [px, pz] = frontPt(s, 0, 0.62);
    put(roof, prism(s.axis === 'z' ? 3.3 : 1.7, s.axis === 'z' ? 1.7 : 3.3, 0.72), px, 2.52, pz, s.axis === 'z' ? 0 : Math.PI / 2);
    fcyl(L.iron, s, 0, 1.05, 2.3, 0.03, 0.3, 6);
    fbox(L.glow, s, 0, 1.05, 2.02, 0.24, 0.3, 0.24);
    fbox(L.iron, s, 0, 1.05, 2.2, 0.32, 0.06, 0.32);
  }
  // stone path from the front door + flower beds either side
  if (s.house) {
    for (let k = 0; k < 4; k += 1) {
      fbox(k % 2 ? L.stone : L.cream, s, (k % 2 ? 0.14 : -0.14), 0.85 + k * 0.58, 0.045, 0.95, 0.09, 0.5);
    }
    for (const side of [-1, 1]) {
      const a0 = side < 0 ? -frontW / 2 + 0.3 : 0.95;
      const a1 = side < 0 ? -0.95 : frontW / 2 - 0.3;
      if (a1 - a0 < 0.7) continue;
      fbox(L.soil, s, (a0 + a1) / 2, 0.42, 0.14, a1 - a0, 0.28, 0.55);
      flowerRow(L, s, a0 + 0.2, a1 - 0.2, 0.42, 0.34, i + (side > 0 ? 1 : 0));
    }
  }
  // ivy climbing one front corner, leaf clusters + berries
  if (i % 2 === 1) {
    const along = -frontW / 2 + 0.32;
    for (let y = 0.45; y < h - 0.4; y += 0.52) {
      const wob = Math.sin(y * 2.1 + i) * 0.16;
      fbox(y % 1.04 < 0.52 ? L.leafDark : L.leaf, s, along + wob, 0.16, y, 0.52, 0.56, 0.22);
      if ((y * 10 + i) % 3 < 1) fbox(L.flowerRed, s, along + wob + 0.2, 0.3, y + 0.12, 0.13, 0.13, 0.13);
    }
  }
  // gutter along the front eave + downspout at the corner
  fbox(L.iron, s, 0, (s.axis === 'z' ? s.d : s.w) / 2 + 0.42 - (s.axis === 'z' ? s.d : s.w) / 2, h - 0.32, frontW + 0.7, 0.13, 0.2);
  fcyl(L.iron, s, frontW / 2 - 0.18, 0.16, (h - 0.3) / 2, 0.055, h - 0.3, 7);
  // ridge finials at both ends; weathervane on every fourth roof
  const ridgeY = y0 + rise;
  const ridgeLen = (s.axis === 'z' ? s.d : s.w) + 1.15;
  const gableFront = ctx.gableFront;
  for (const end of [-1, 1]) {
    const alongR = end * (ridgeLen / 2 - 0.12);
    const [fx, fz] = gableFront
      ? (s.axis === 'z' ? [s.cx, s.cz + alongR] : [s.cx + alongR, s.cz])
      : [s.cx + alongR, s.cz];
    ball(L.brass, 0.13, fx, ridgeY + 0.18, fz, 8);
    cone(L.brass, 0.09, 0.42, fx, ridgeY + 0.48, fz, 8);
  }
  if (i % 4 === 0) {
    const vx = s.cx; const vz = s.cz;
    cyl(L.iron, 0.035, 0.035, 0.95, vx, ridgeY + 0.45, vz, 6);
    ball(L.brass, 0.1, vx, ridgeY + 0.72, vz, 8);
    box(L.brass, 0.95, 0.05, 0.05, vx, ridgeY + 0.98, vz, (i % 8) * 0.4);
    box(L.brass, 0.3, 0.26, 0.04, vx - 0.42, ridgeY + 0.98, vz, (i % 8) * 0.4);
    cone(L.brass, 0.11, 0.34, vx + 0.58, ridgeY + 0.98, vz, 6);
    // little rooster silhouette above the arrow
    box(L.iron, 0.34, 0.2, 0.04, vx, ridgeY + 1.22, vz, (i % 8) * 0.4);
    box(L.iron, 0.12, 0.22, 0.04, vx + 0.18, ridgeY + 1.36, vz, (i % 8) * 0.4);
    box(L.iron, 0.2, 0.26, 0.04, vx - 0.22, ridgeY + 1.34, vz, (i % 8) * 0.4);
  }
  // yard fence overlay: cream pickets + gate arch with lantern,
  // on the shared yardFence line (gate gap stays walkable)
  const fence = yardFence(s);
  if (fence) {
    const z = fence.z + s.face * 0.07;
    for (let x = fence.x0 + 0.2; x < fence.x1 - 0.1; x += 0.46) {
      if (Math.abs(x - s.cx) < fence.gateHalf + 0.18) continue;
      box(L.cream, 0.13, 0.92, 0.06, x, 0.46, z);
      cone(L.cream, 0.1, 0.2, x, 1.02, z, 4);
    }
    box(L.cream, fence.x1 - fence.x0, 0.09, 0.05, (fence.x0 + fence.x1) / 2, 0.72, z - s.face * 0.04);
    for (const side of [-1, 1]) {
      cyl(L.timber, 0.09, 0.11, 1.9, s.cx + side * (fence.gateHalf + 0.22), 0.95, fence.z, 8);
      ball(L.brass, 0.11, s.cx + side * (fence.gateHalf + 0.22), 1.98, fence.z, 8);
    }
    box(L.timber, (fence.gateHalf + 0.22) * 2 + 0.3, 0.12, 0.12, s.cx, 1.86, fence.z);
    box(L.glow, 0.2, 0.26, 0.2, s.cx, 1.58, fence.z);
    // climbing roses over the gate arch
    for (let k = -2; k <= 2; k += 1) {
      ball(k % 2 ? L.leaf : L.leafDark, 0.24, s.cx + k * 0.34, 1.98 + (k === 0 ? 0.1 : 0), fence.z, 7, 0.8);
      box(L.flowerPink, 0.14, 0.14, 0.14, s.cx + k * 0.34 + 0.12, 2.12, fence.z + 0.14);
    }
  }
}

function lamppost(L, x, z, basket) {
  cyl(L.iron, 0.16, 0.22, 0.5, x, 0.25, z, 9);
  cyl(L.iron, 0.055, 0.075, 3.1, x, 1.95, z, 8);
  cyl(L.brass, 0.11, 0.11, 0.12, x, 2.6, z, 8);
  box(L.iron, 0.7, 0.06, 0.06, x, 3.32, z); // ladder bar
  box(L.glow, 0.34, 0.46, 0.34, x, 3.72, z);
  box(L.iron, 0.42, 0.07, 0.42, x, 3.48, z);
  cone(L.iron, 0.4, 0.42, x, 4.16, z, 4);
  ball(L.brass, 0.09, x, 4.44, z, 8);
  if (basket) {
    cyl(L.timber, 0.3, 0.2, 0.3, x, 2.95, z, 9);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      box(L[FLOWERS[k % 3]], 0.16, 0.16, 0.16, x + Math.cos(a) * 0.3, 3.18, z + Math.sin(a) * 0.3);
      box(L.leaf, 0.2, 0.24, 0.2, x + Math.cos(a + 0.5) * 0.32, 2.98, z + Math.sin(a + 0.5) * 0.32);
    }
  }
}
const LAMP_SPOTS = [];
for (let x = 18; x < 254; x += 22) { LAMP_SPOTS.push([x, MAIN_Z - 6.7]); LAMP_SPOTS.push([x + 11, MAIN_Z + 6.7]); }
for (let x = 26; x < 254; x += 26) {
  LAMP_SPOTS.push([x, ELM_Z - 5.9]); LAMP_SPOTS.push([x + 13, ELM_Z + 5.9]);
  LAMP_SPOTS.push([x + 6, MARKET_Z - 6.6]); LAMP_SPOTS.push([x + 19, MARKET_Z + 6.6]);
}
LAMP_SPOTS.push([66, 37.6], [82, 37.6], [66, 50.4], [82, 50.4], [212, 73.2], [233, 73.2], [212, 88.8], [233, 88.8]);

function stoneWall(L, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  const mx = (x0 + x1) / 2; const mz = (z0 + z1) / 2;
  box(L.stone, len, 0.62, 0.42, mx, 0.31, mz, ry);
  const n = Math.floor(len / 0.85);
  for (let k = 0; k <= n; k += 1) {
    const t = n === 0 ? 0.5 : k / n;
    box(k % 2 ? L.rock : L.cream, 0.72, 0.2, 0.52,
      x0 + (x1 - x0) * t, 0.72, z0 + (z1 - z0) * t, ry + (k % 2 ? 0.05 : -0.05));
  }
  for (const [px, pz] of [[x0, z0], [x1, z1]]) {
    box(L.stone, 0.62, 1.05, 0.62, px, 0.52, pz, ry);
    ball(L.cream, 0.3, px, 1.22, pz, 9, 0.85);
  }
}
function bench(L, x, z, ry) {
  const c = Math.cos(ry); const s = Math.sin(ry);
  const at = (lx, lz) => [x + lx * c - lz * s, z + lx * s + lz * c];
  for (const side of [-1, 1]) {
    const [lx, lz] = at(side * 0.85, 0);
    box(L.iron, 0.1, 0.5, 0.55, lx, 0.25, lz, ry);
    const [bx, bz] = at(side * 0.85, -0.26);
    box(L.iron, 0.1, 0.95, 0.1, bx, 0.48, bz, ry);
  }
  for (let k = 0; k < 3; k += 1) {
    const [sx, sz] = at(0, -0.16 + k * 0.17);
    box(L.woodLight, 1.95, 0.07, 0.15, sx, 0.52, sz, ry);
  }
  for (let k = 0; k < 2; k += 1) {
    const [sx, sz] = at(0, -0.28);
    box(L.woodLight, 1.95, 0.16, 0.06, sx, 0.78 + k * 0.26, sz, ry);
  }
}
function boat(L, x, z, ry, hullList, sail) {
  const c = Math.cos(ry); const s = Math.sin(ry);
  const at = (lx, lz) => [x + lx * c - lz * s, z + lx * s + lz * c];
  const [hx, hz] = at(0, 0);
  box(hullList, 3.4, 0.75, 1.25, hx, -2.72, hz, ry);
  const [bx, bz] = at(2.05, 0);
  put(hullList, prism(1.5, 1.2, 0.72), bx, -3.08, bz, ry + Math.PI / 2);
  box(L.cream, 3.5, 0.14, 1.38, hx, -2.3, hz, ry);
  box(L.woodLight, 2.9, 0.1, 0.95, hx, -2.42, hz, ry);
  if (sail) {
    cyl(L.timber, 0.06, 0.08, 3.6, hx, -0.55, hz, 7);
    const [sx, sz] = at(0.75, 0.05);
    put(L.sail, gable(2.5, 2.9), sx, -2.15, sz, ry + Math.PI / 2);
    const [fx, fz] = at(0.28, 0);
    box(L.flowerRed, 0.55, 0.3, 0.04, fx, 1.32, fz, ry);
    const [jx, jz] = at(-1.15, 0.05);
    put(L.cream, gable(1.5, 2.0), jx, -2.15, jz, ry + Math.PI / 2);
  } else {
    for (const side of [-1, 1]) {
      const [ox, oz] = at(-0.2, side * 0.95);
      box(L.woodLight, 1.7, 0.06, 0.14, ox, -2.45, oz, ry + side * 0.5);
    }
    barrel(L, hx, hz, 0.75);
  }
  // foam wake trailing behind
  const [wx, wz] = at(-2.9, 0);
  box(L.foam, 2.6, 0.05, 0.85, wx, -3.02, wz, ry);
}

function detailTown(L) {
  // ornate lampposts with hanging baskets along every avenue
  LAMP_SPOTS.forEach(([x, z], i) => lamppost(L, x, z, i % 2 === 0));
  // bunting strung across Main Street between the lamp rows
  for (let x = 29; x < 250; x += 22) {
    for (let k = 0; k <= 16; k += 1) {
      const t = k / 16;
      const z = MAIN_Z - 6.7 + t * 13.4;
      const y = 4.35 - Math.sin(t * Math.PI) * 0.85;
      if (k < 16) box(L.iron, 0.05, 0.05, 0.86, x, y - 0.04, z + 0.42);
      box(L[FLOWERS[k % 3]], 0.3, 0.42, 0.05, x, y - 0.28, z, 0, 0, (k % 2 ? 0.16 : -0.16));
    }
  }
  // market stalls: striped canopies, goods, crates, bunting, lanterns
  MARKET_STALLS.forEach((sx, i) => {
    const sz = MARKET_Z - 5.3;
    const canopy = [L.awningRed, L.awningTeal, L.awningGold][i % 3];
    for (let k = 0; k < 6; k += 1) {
      box(k % 2 ? L.cream : canopy, 0.66, 0.08, 2.5, sx - 1.65 + k * 0.66, 2.72, sz, 0, 0.22, 0);
      box(k % 2 ? canopy : L.cream, 0.55, 0.3, 0.06, sx - 1.65 + k * 0.66, 2.38, sz + 1.22);
    }
    put(canopy, prism(4.15, 0.5, 0.42), sx, 2.86, sz - 0.1);
    box(L.cream, 2.2, 0.5, 0.08, sx, 2.02, sz + 1.18); // stall sign board
    box(L.timber, 1.8, 0.12, 0.1, sx, 2.02, sz + 1.2);
    for (let k = 0; k < 5; k += 1) {
      ball(L[FLOWERS[(i + k) % 3]], 0.24, sx - 1.2 + k * 0.6, 1.12, sz + 0.35, 8, 0.85);
      box(L.leaf, 0.34, 0.22, 0.34, sx - 1.2 + k * 0.6, 0.98, sz - 0.25);
    }
    crate(L, sx + 2.15, sz + 0.55, 1, 0.3);
    barrel(L, sx - 2.2, sz + 0.6, 0.95);
    for (const side of [-1, 1]) {
      box(L.glow, 0.2, 0.28, 0.2, sx + side * 1.72, 2.18, sz + 1.05);
      cone(L.iron, 0.24, 0.22, sx + side * 1.72, 2.42, sz + 1.05, 4);
    }
  });
  // Centennial Park: low stone walls with gate gaps, flower beds,
  // benches, pond bridge, lily pads, reeds and shore rocks
  const { x0, x1, z0, z1 } = PARK;
  stoneWall(L, x0, z0, 219, z0); stoneWall(L, 227, z0, x1, z0);
  stoneWall(L, x0, z1, 219, z1); stoneWall(L, 227, z1, x1, z1);
  stoneWall(L, x0, z0, x0, 78); stoneWall(L, x0, 84, x0, z1);
  stoneWall(L, x1, z0, x1, 78); stoneWall(L, x1, 84, x1, z1);
  for (const [gx, gz] of [[223, z0], [223, z1]]) {
    for (const side of [-1, 1]) {
      box(L.stone, 0.7, 1.7, 0.7, gx + side * 2.1, 0.85, gz);
      ball(L.cream, 0.36, gx + side * 2.1, 1.92, gz, 9, 0.85);
      box(L.glow, 0.24, 0.32, 0.24, gx + side * 2.1, 2.32, gz);
      cone(L.iron, 0.3, 0.3, gx + side * 2.1, 2.62, gz, 4);
    }
    box(L.timber, 4.9, 0.16, 0.16, gx, 2.62, gz);
    box(L.cream, 2.6, 0.55, 0.09, gx, 2.24, gz);
  }
  for (const [bx, bz, ry] of [[216, 76, 0.5], [230, 76, -0.5], [216, 86, 2.6], [230, 86, -2.6], [223, 74.6, 0]]) {
    bench(L, bx, bz, ry);
  }
  for (const [fx, fz] of [[213.5, 75], [232.5, 75], [213.5, 87], [232.5, 87]]) {
    cyl(L.soil, 1.5, 1.65, 0.32, fx, 0.16, fz, 12);
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * Math.PI * 2;
      box(L[FLOWERS[k % 3]], 0.24, 0.24, 0.24, fx + Math.cos(a) * 1.05, 0.48, fz + Math.sin(a) * 1.05);
      box(L.leaf, 0.3, 0.3, 0.3, fx + Math.cos(a + 0.35) * 0.55, 0.42, fz + Math.sin(a + 0.35) * 0.55);
    }
    ball(L.leafLight, 0.55, fx, 0.62, fz, 9, 0.8);
  }
  // arched stone bridge over the pond's narrow waist
  for (let k = 0; k <= 10; k += 1) {
    const t = k / 10;
    const z = POND.z - 5.6 + t * 11.2;
    const y = 0.35 + Math.sin(t * Math.PI) * 1.05;
    box(L.stone, 2.3, 0.28, 1.25, POND.x, y, z, 0, Math.cos(t * Math.PI) * 0.42, 0);
    for (const side of [-1, 1]) {
      box(L.cream, 0.16, 0.55, 0.16, POND.x + side * 1.02, y + 0.42, z);
      if (k < 10) box(L.timber, 0.12, 0.12, 1.3, POND.x + side * 1.02, y + 0.74, z + 0.56, 0, Math.cos((t + 0.05) * Math.PI) * 0.42, 0);
    }
  }
  for (let k = 0; k < 14; k += 1) {
    const a = (k / 14) * Math.PI * 2 + 0.2;
    const rx = POND.x + Math.cos(a) * (POND.rx + 0.85);
    const rz = POND.z + Math.sin(a) * (POND.rz + 0.85);
    ball(k % 2 ? L.rock : L.stone, 0.42 + (k % 3) * 0.14, rx, 0.12, rz, 8, 0.65);
    if (k % 2 === 0) {
      cyl(L.leafDark, 0.035, 0.05, 1.25, rx, 0.62, rz, 6);
      cyl(L.soil, 0.09, 0.09, 0.42, rx, 1.32, rz, 7); // cattail head
    }
  }
  for (const [lx, lz] of [[218, 79], [228.5, 83], [220, 84.2], [226, 78.2]]) {
    cyl(L.leaf, 0.55, 0.55, 0.06, lx, 0.14, lz, 10);
    box(L.flowerPink, 0.2, 0.18, 0.2, lx + 0.2, 0.26, lz);
  }
  // plaza dressing: flower beds, benches, sign finials
  for (const [fx, fz] of [[66.5, 40.5], [81.5, 40.5], [66.5, 47.5], [81.5, 47.5]]) {
    box(L.soil, 3.4, 0.34, 1.5, fx, 0.17, fz);
    box(L.stone, 3.6, 0.2, 1.7, fx, 0.08, fz);
    for (let k = 0; k < 8; k += 1) {
      box(L[FLOWERS[k % 3]], 0.24, 0.26, 0.24, fx - 1.45 + k * 0.42, 0.52, fz + (k % 2 ? 0.32 : -0.32));
      box(L.leaf, 0.32, 0.3, 0.32, fx - 1.25 + k * 0.42, 0.44, fz);
    }
  }
  bench(L, 69, 44, Math.PI / 2); bench(L, 79, 44, -Math.PI / 2);
  bench(L, 74, 39.2, 0); bench(L, 74, 48.8, Math.PI);
  for (const p of STREET_SIGNS) {
    ball(L.brass, 0.14, p.x, 3.78, p.z, 8);
    cone(L.brass, 0.1, 0.34, p.x, 4.02, p.z, 8);
  }
  for (const p of SIGNPOSTS) {
    ball(L.brass, 0.16, p.x, 4.62, p.z, 8);
    box(L.glow, 0.22, 0.3, 0.22, p.x, 4.28, p.z);
  }
  // island shore: rocks, foam ring, dock with boats on the south
  // shore, sailboats out on the glossy water
  for (let k = 0; k < 64; k += 1) {
    const a = (k / 64) * Math.PI * 2;
    const wob = 1 + Math.sin(a * 7) * 0.012 + Math.sin(a * 13) * 0.008;
    const x = 122 + Math.cos(a) * 168 * wob;
    const z = 56 + Math.sin(a) * 76 * wob;
    if (k % 2 === 0) ball(k % 4 ? L.rock : L.rockDark, 1.5 + (k % 3) * 0.7, x, -2.2, z, 8, 0.62);
    box(L.foam, 7.5, 0.14, 1.1, 122 + Math.cos(a) * 172, -2.98, 56 + Math.sin(a) * 79, -a + Math.PI / 2);
  }
  // dock reaching south from the shore at x=150
  for (let k = 0; k < 9; k += 1) {
    const z = 123 + k * 1.55;
    box(L.woodLight, 3.0, 0.22, 1.42, 150, -0.55 - k * 0.16, z);
    for (const side of [-1, 1]) {
      cyl(L.timber, 0.14, 0.17, 3.4, 150 + side * 1.35, -2.1 - k * 0.16, z, 8);
      if (k % 3 === 0) ball(L.brass, 0.12, 150 + side * 1.35, -0.32 - k * 0.16, z, 8);
    }
  }
  box(L.glow, 0.3, 0.42, 0.3, 150, 0.15, 135.2);
  cyl(L.iron, 0.07, 0.09, 2.6, 150, -0.9, 135.2, 8);
  cone(L.iron, 0.42, 0.45, 150, 0.58, 135.2, 4);
  barrel(L, 148.9, 124.2, 1); crate(L, 151.2, 124.6, 1, 0.4);
  boat(L, 145.5, 132, 0.5, L.awningTeal, false);
  boat(L, 158, 138, -0.7, L.awningRed, true);
  boat(L, 96, 146, 0.25, L.roofSlate, true);
  boat(L, 196, 128, 2.6, L.awningGold, true);
  boat(L, -38, 92, 1.2, L.awningTeal, true);
  // stepping-stone paths: plaza to library lane, park gates to pond
  for (let k = 0; k < 12; k += 1) {
    cyl(k % 2 ? L.stone : L.cream, 0.62, 0.7, 0.12, 88 + k * 2.1, 0.06, 52 + Math.sin(k * 0.8) * 0.7, 9);
  }
  for (let k = 0; k < 6; k += 1) {
    cyl(L.stone, 0.58, 0.66, 0.12, 223 + Math.sin(k) * 0.5, 0.06, 73.2 + k * 0.75, 9);
    cyl(L.cream, 0.58, 0.66, 0.12, 223 + Math.cos(k) * 0.5, 0.06, 88.8 - k * 0.75, 9);
  }
}

// Solid miniature props collide only while the style is shown;
// main.js rebuilds blockers on toggle exactly like coral. Flat
// dressing (paths, beds, awnings, shutters, ivy) never collides.
export function miniatureBlockers() {
  const boxes = [];
  const add = (x, z, hw, hd, y1, name) => boxes.push({
    name, x0: x - hw, x1: x + hw, y0: 0, y1, z0: z - hd, z1: z + hd,
  });
  for (const [x, z] of LAMP_SPOTS) add(x, z, 0.2, 0.2, 3.6, 'miniature lamppost');
  townLayout().forEach((s, i) => {
    const frontW = s.axis === 'z' ? s.w : s.d;
    if (s.shop) {
      const [bx, bz] = frontPt(s, -frontW / 2 + 0.55, 0.62);
      add(bx, bz, 0.45, 0.45, 1.7, 'miniature barrels');
      const [cx2, cz2] = frontPt(s, frontW / 2 - 0.5, 0.55);
      add(cx2, cz2, 0.5, 0.5, 1.2, 'miniature crates');
    }
    if (s.house && i % 3 === 0) {
      const [bx, bz] = frontPt(s, frontW / 2 - 0.95, 0.34);
      add(bx, bz, s.axis === 'z' ? 0.85 : 0.42, s.axis === 'z' ? 0.42 : 0.85, 2.5, 'miniature bay window');
    }
    if (s.house && i % 2 === 0) {
      for (const side of [-1, 1]) {
        const [px, pz] = frontPt(s, side * 1.28, 1.08);
        add(px, pz, 0.16, 0.16, 2.5, 'miniature porch post');
      }
    }
    const fence = yardFence(s);
    if (fence) {
      for (const side of [-1, 1]) add(s.cx + side * (fence.gateHalf + 0.22), fence.z, 0.18, 0.18, 2.0, 'miniature gate post');
    }
  });
  for (const sx of MARKET_STALLS) {
    add(sx + 2.15, MARKET_Z - 5.3 + 0.55, 0.5, 0.5, 0.9, 'miniature stall crate');
    add(sx - 2.2, MARKET_Z - 5.3 + 0.6, 0.42, 0.42, 0.9, 'miniature stall barrel');
  }
  const { x0, x1, z0, z1 } = PARK;
  const wall = (ax, az, bx, bz) => boxes.push({
    name: 'miniature park wall',
    x0: Math.min(ax, bx) - 0.25, x1: Math.max(ax, bx) + 0.25, y0: 0, y1: 0.95,
    z0: Math.min(az, bz) - 0.25, z1: Math.max(az, bz) + 0.25,
  });
  wall(x0, z0, 219, z0); wall(227, z0, x1, z0);
  wall(x0, z1, 219, z1); wall(227, z1, x1, z1);
  wall(x0, z0, x0, 78); wall(x0, 84, x0, z1);
  wall(x1, z0, x1, 78); wall(x1, 84, x1, z1);
  add(150, 129.5, 1.7, 6.8, 0.4, 'miniature dock');
  return boxes;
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


// ---- Noodle's cottage charm (2026-12-30, user: "Noodles home should also be that style") ----
// Geometry mirrors house.js shell(): x -14..0, z -8.2..0, walls 5.2 high,
// back roof slope eave (z -8.375, y 5.525) to ridge (z -4.725, y 7.575),
// open dollhouse front, garden face on +x with window, door and awning.
// Everything is thin trim or low dressing, nothing blocks the doorway,
// the cutaway front stays open, the chimney/smoke/doors stay untouched.
function cottageCharm(L) {
  const sl = Math.atan2(2.05, 3.65); const cs = Math.cos(sl); const sn = Math.sin(sl);
  const slopeLen = Math.hypot(3.65, 2.05);
  const onRoof = (u, lift) => [-8.375 + u * cs - lift * sn, 5.525 + u * sn + lift * cs];
  // striped tile courses over the back slope, scalloped eave
  for (let k = 0; k < 8; k += 1) {
    const u = 0.32 + k * 0.5;
    const [z, y] = onRoof(u, 0.11);
    box(k % 2 ? L.roofBrown : L.roofRed, 15.5, 0.07, 0.46, -7, y, z, 0, -sl, 0);
  }
  for (let i = 0; i < 31; i += 1) {
    const [z, y] = onRoof(0.1, 0.1);
    ball(L.roofRed, 0.27, -14.4 + i * 0.5, y, z, 8, 0.55);
  }
  // ridge cap + painted finials
  cyl(L.cream, 0.14, 0.14, 15.7, -7, 7.7, -4.6, 8, 0, 0, Math.PI / 2);
  for (const x of [-14.5, 0.55]) { ball(L.flowerRed, 0.2, x, 7.72, -4.6, 8); cone(L.flowerRed, 0.12, 0.6, x, 8.05, -4.6, 8); }
  // painted barge boards + round attic windows on both gables
  const ang = Math.atan2(1.9, 3.65); const blen = Math.hypot(3.65, 1.9);
  for (const x of [0.24, -14.3]) {
    box(L.cream, 0.1, 0.2, blen, x, 6.5, -6.375, 0, -ang, 0);
    box(L.cream, 0.1, 0.2, blen, x, 6.5, -2.725, 0, ang, 0);
    cyl(L.cream, 0.55, 0.55, 0.08, x, 6.15, -4.55, 16, 0, 0, Math.PI / 2);
    cyl(L.glow, 0.4, 0.4, 0.1, x + (x > 0 ? 0.03 : -0.03), 6.15, -4.55, 16, 0, 0, Math.PI / 2);
    box(L.cream, 0.12, 0.07, 0.85, x + (x > 0 ? 0.04 : -0.04), 6.15, -4.55);
    box(L.cream, 0.12, 0.85, 0.07, x + (x > 0 ? 0.04 : -0.04), 6.15, -4.55);
    for (let k = 0; k < 6; k += 1) ball(L.flowerPink, 0.09, x + (x > 0 ? 0.12 : -0.12), 5.62, -4.9 + k * 0.12, 6);
  }
  // paint the dark clapboard beside the door, and a cream ceiling under the roof slope
  box(L.awningTeal, 0.05, 2.5, 2.2, 0.25, 3.85, -2.0);
  for (let z = -2.8; z <= -1.2; z += 0.55) box(L.cream, 0.07, 2.5, 0.08, 0.27, 3.85, z);
  box(L.awningTeal, 0.05, 2.4, 0.5, 0.25, 1.2, -1.15);
  { const [z, y] = onRoof(2.1, -0.14); box(L.plaster, 15.3, 0.05, 4.0, -7, y, z, 0, -sl, 0); }
  // painted stripes on the roof's under-rafters
  for (const x of [-14, -10.5, -7, -3.5, 0]) { const [z, y] = onRoof(2.1, -0.2); box(L.flowerRed, 0.2, 0.1, 4.0, x, y, z, 0, -sl, 0); }
  // painted corner trim + eave band on the garden face
  for (const z of [-8.28, -0.9]) box(L.cream, 0.14, 5.2, 0.2, 0.24, 2.6, z);
  box(L.cream, 0.14, 0.22, 7.5, 0.24, 5.12, -4.55);
  box(L.awningTeal, 0.1, 0.55, 7.2, 0.2, 0.9, -4.55);
  // window: shutters with hearts, sill, planter blooms
  for (const z of [-6.82, -4.48]) {
    box(L.shutterBlue, 0.09, 1.62, 0.5, 0.3, 2.52, z);
    ball(L.flowerRed, 0.1, 0.36, 2.9, z, 6);
    for (const dy of [-0.35, 0.35]) box(L.cream, 0.1, 0.06, 0.38, 0.35, 2.52 + dy, z);
  }
  box(L.cream, 0.2, 0.09, 2.1, 0.34, 1.7, -5.65);
  for (let k = 0; k < 7; k += 1) ball(FLOWERS_C[k % 3] === 0 ? L.flowerRed : FLOWERS_C[k % 3] === 1 ? L.flowerPink : L.flowerYellow, 0.13, 0.42, 1.78, -6.5 + k * 0.28, 6);
  // scalloped porch awning edge + hearts
  for (let z = -3.45; z <= -1.04; z += 0.3) ball(Math.round(z * 10) % 2 ? L.awningRed : L.cream, 0.15, 1.45, 2.68, z, 7, 0.8);
  // hanging sign on an iron arm
  box(L.iron, 0.9, 0.05, 0.05, 0.7, 4.05, -7.45);
  box(L.woodLight, 0.08, 0.55, 1.05, 1.0, 3.55, -7.45);
  box(L.cream, 0.1, 0.3, 0.8, 1.03, 3.55, -7.45);
  ball(L.flowerRed, 0.1, 1.08, 3.58, -7.45, 6);
  for (const dz of [-0.4, 0.4]) box(L.iron, 0.02, 0.5, 0.02, 1.0, 3.82, -7.45 + dz);
  // fairy lights along the eave, bunting across the open front
  for (let k = 0; k <= 22; k += 1) {
    const z = -8.1 + (k / 22) * 7.2; const sag = Math.sin((k / 22) * Math.PI) * 0.22;
    ball(L.glow, 0.07, 0.34, 4.95 - sag, z, 6);
  }
  const flags = [L.flowerRed, L.awningGold, L.awningTeal, L.flowerPink];
  for (let k = 0; k < 28; k += 1) {
    const x = -13.7 + k * 0.49; const sag = Math.sin((k / 27) * Math.PI) * 0.45;
    put(flags[k % 4], gable(0.34, 0.4), x, 4.95 - sag - 0.35, 0.18, 0, 0, Math.PI);
  }
  box(L.iron, 14.2, 0.03, 0.03, -7, 5.02, 0.17);
  // garden: flower beds, stepping stones, picket fence, mailbox, pumpkins, mushrooms
  for (const [z0, z1] of [[-8.0, -3.7], [-0.9, 0.5]]) {
    box(L.soil, 0.9, 0.18, z1 - z0, 0.78, 0.09, (z0 + z1) / 2);
    for (let z = z0 + 0.15; z < z1; z += 0.32) {
      ball(L.leafLight, 0.2, 0.62, 0.36, z, 6);
      ball([L.flowerRed, L.flowerPink, L.flowerYellow][Math.round(z * 7) % 3 < 0 ? 0 : Math.abs(Math.round(z * 7)) % 3], 0.13, 0.94, 0.4, z + 0.08, 6);
    }
  }
  for (let k = 0; k < 4; k += 1) cyl(L.stone, 0.36, 0.38, 0.06, 1.95 + k * 0.85, 0.03, -2.25 + (k % 2 ? 0.16 : -0.16), 9);
  const rail = (z0, z1) => { for (const y of [0.25, 0.55]) box(L.cream, 0.06, 0.07, z1 - z0, 4.2, y, (z0 + z1) / 2); };
  for (const [z0, z1] of [[-8.0, -4.6], [-0.2, 1.0]]) {
    rail(z0, z1);
    for (let z = z0; z <= z1; z += 0.28) { box(L.cream, 0.07, 0.74, 0.12, 4.2, 0.37, z); cone(L.cream, 0.09, 0.14, 4.2, 0.8, z, 4); }
  }
  box(L.woodLight, 0.12, 1.0, 0.12, 3.3, 0.5, -4.2);
  box(L.flowerRed, 0.5, 0.3, 0.32, 3.3, 1.08, -4.2); cyl(L.flowerRed, 0.16, 0.16, 0.5, 3.3, 1.23, -4.2, 8, 0, 0, Math.PI / 2);
  for (const [x, z, r] of [[1.9, -6.6, 0.32], [2.3, -6.2, 0.2], [1.6, -0.3, 0.26]]) {
    ball(L.awningGold, r, x, r * 0.7, z, 8, 0.75); cyl(L.leafDark, 0.04, 0.05, 0.12, x, r * 1.4, z, 5);
  }
  for (const [x, z, r] of [[1.4, -7.5, 0.22], [1.75, -7.8, 0.14], [1.0, -4.0, 0.16]]) {
    cyl(L.cream, r * 0.4, r * 0.5, r * 1.6, x, r * 0.8, z, 6);
    ball(L.flowerRed, r, x, r * 1.7, z, 8, 0.6);
    for (const [dx, dz] of [[0.35, 0], [-0.3, 0.2], [0, -0.35]]) ball(L.cream, r * 0.16, x + dx * r * 1.6, r * 2, z + dz * r * 1.6, 4);
  }
}
const FLOWERS_C = [0, 1, 2];

function buildMiniature() {
  seed = 4242;
  const L = {
    roofRed: [], roofSlate: [], roofBrown: [], roofTeal: [],
    timber: [], plaster: [], brick: [], stone: [], glow: [],
    leaf: [], leafLight: [], leafDark: [], trunk: [],
    rock: [], rockDark: [], grass: [], water: [],
    shutterGreen: [], shutterBlue: [], shutterRed: [],
    awningRed: [], awningTeal: [], awningGold: [], cream: [],
    flowerRed: [], flowerPink: [], flowerYellow: [],
    iron: [], brass: [], woodLight: [], soil: [], foam: [], sail: [],
  };
  const specs = townLayout();
  specs.forEach((s, i) => miniatureBuilding(L, s, i));
  townTrees().forEach((t, i) => lumpyTree(L, t.x, t.z, t.s, i));
  island(L);
  detailTown(L);
  cottageCharm(L);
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
    shutterGreen: glaze(0x3f6b4a, 0.45), shutterBlue: glaze(0x3d5a80, 0.45),
    shutterRed: glaze(0x8a3b34, 0.45), awningRed: glaze(0xb04a42, 0.5),
    awningTeal: glaze(0x2f7d74, 0.5), awningGold: glaze(0xd09a3e, 0.5),
    cream: glaze(0xf6ecd4, 0.42), flowerRed: glaze(0xc23b4e, 0.5),
    flowerPink: glaze(0xe58bb1, 0.5), flowerYellow: glaze(0xe8c84a, 0.5),
    iron: glaze(0x2e3438, 0.42), brass: glaze(0xc9a24a, 0.3),
    woodLight: glaze(0xb08a5e, 0.55), soil: glaze(0x4a3826, 0.7),
    foam: glaze(0xf4f8f2, 0.35), sail: glaze(0xf8f2e2, 0.5),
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
    mesh.castShadow = !['water', 'grass', 'rock', 'rockDark', 'glow', 'foam', 'soil'].includes(key);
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
