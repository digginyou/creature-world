// The grand library (Dec 24): Winterpeg's big public library, built
// grand in the centre of town (moved there the same day from Main
// Street's west block — too close to Noodle's home) — two
// storeys, a deep half-building loft mezzanine of reading nooks
// with the stacks underneath it, a wide central staircase,
// a big fireplace on the left as you enter, and (in season) a lit
// Christmas tree in the centre of the hall. Noodle's little personal
// library inside his cottage is untouched. The old standalone site
// west of the cottage becomes a reading garden (below).
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, instances, canvasTexture, glow, rng, between, choose, lowDetail } from './kit.js?v=20261224v';
import {
  GRAND_LOCAL as GRAND, LIBRARY_OFFSET, READING_NOOKS, BOOK_RUNS, stairY,
  COURTYARD, WALKWAY, COURTYARD_TREES, COURTYARD_LAMPS, COURTYARD_BENCHES,
  COURTYARD_FOUNTAINS, COURTYARD_HEDGES, LIBRARY_SIGN, fitSignFontSize,
} from './grandLibraryData.js?v=20261224v';

const R = rng(20261224);
const r = (a, b) => between(a, b, R);
const brick = std(0x9a5a44, { map: TEX.clapboard, rough: 0.9, bump: 1.4 });
const stoneTrim = std(0xd8cbb2, { map: TEX.stone, rough: 0.85, bump: 1.2 });
const cream = std(0xe6d7b8, { map: TEX.plaster, rough: 0.95, bump: 0.5 });
const panel = std(0x5f4028, { map: TEX.wood, rough: 0.62, bump: 1.1 });
const floorWood = std(0xa87e56, { map: TEX.planks, rough: 0.55, bump: 1.1 });
const velvet = std(0x6e2a32, { map: TEX.weave, rough: 0.92 });
const forest = std(0x2f5a46, { map: TEX.weave, rough: 0.92 });
const leather = std(0x7a4a2c, { map: TEX.weave, rough: 0.7 });
const BOOK_COLOURS = [0x7a3b2a, 0x2f4a3c, 0x4a3b6a, 0x8a6a2a, 0x5a2a2a, 0x35506a, 0x9a7a3a, 0x3a3a3a, 0x6a2f4a, 0x2a5a5a];

function signTexture() {
  const { text, canvasW, canvasH, padX, startPx } = LIBRARY_SIGN;
  return canvasTexture(canvasW, canvasH, (g, w, h) => {
    g.fillStyle = '#241708'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a15a'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#f0dcb0';
    // fit by measurement so the full name always clears the border
    const px = fitSignFontSize((size, t) => {
      g.font = `bold ${size}px Georgia, serif`;
      return g.measureText(t).width;
    }, text, w - padX * 2, startPx);
    g.font = `bold ${px}px Georgia, serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 3);
  });
}

// one shelf run: case + instanced spines collected into `books`
function shelfRun(g, books, cx, cz, len, levels, baseY, alongX = true) {
  const h = 0.62 * levels + 0.25;
  if (alongX) {
    box(g, len, h, 0.42, panel, [cx, baseY + h / 2, cz]);
    box(g, len + 0.16, 0.12, 0.52, MAT.darkWood, [cx, baseY + h + 0.06, cz]);
  } else {
    box(g, 0.42, h, len, panel, [cx, baseY + h / 2, cz]);
    box(g, 0.52, 0.12, len + 0.16, MAT.darkWood, [cx, baseY + h + 0.06, cz]);
  }
  for (let lv = 0; lv < levels; lv += 1) {
    const y = baseY + 0.18 + lv * 0.62;
    let u = -len / 2 + 0.12;
    while (u < len / 2 - 0.18) {
      const t = r(0.028, 0.055) * (lowDetail() ? 2.3 : 1); const bh = r(0.24, 0.42); // Low: fatter spines, ~55% fewer instances
      const lean = R() < 0.06 ? 0.16 : 0;
      const c = choose(BOOK_COLOURS, R);
      if (alongX) books.push({ p: [cx + u + t / 2, y + bh / 2, cz + 0.1], s: [t, bh, r(0.18, 0.26)], r: [0, 0, lean], c });
      else books.push({ p: [cx + 0.1, y + bh / 2, cz + u + t / 2], s: [r(0.18, 0.26), bh, t], r: [lean, 0, 0], c });
      u += t + r(0.002, 0.01);
    }
  }
}

function armchair(g, x, y, z, ry, mat = velvet) {
  const c = group(g, [x, y, z], ry);
  rbox(c, 0.86, 0.34, 0.8, mat, [0, 0.32, 0], [0, 0, 0], 0.08);
  rbox(c, 0.86, 0.95, 0.24, mat, [0, 0.82, -0.32], [-0.1, 0, 0], 0.08);
  rbox(c, 0.2, 0.55, 0.78, mat, [-0.42, 0.58, 0], [0, 0, 0], 0.07);
  rbox(c, 0.2, 0.55, 0.78, mat, [0.42, 0.58, 0], [0, 0, 0], 0.07);
  rbox(c, 0.62, 0.14, 0.58, leather, [0, 0.52, 0.04], [0, 0, 0], 0.05);
  return c;
}

function tableLamp(g, anim, x, y, z) {
  cyl(g, 0.05, 0.09, 0.42, MAT.brass, [x, y + 0.21, z], [0, 0, 0], 10);
  const shade = cyl(g, 0.16, 0.22, 0.24,
    std(0x2f6a4a, { rough: 0.5, emissive: 0xffc070, emissiveIntensity: 0.55 }),
    [x, y + 0.52, z], [0, 0, 0], 14);
  anim.panes.push(shade.material);
  glow(g, 0.85, [x, y + 0.5, z], 0xffc070, 0.32);
}

function tallWindow(g, anim, x, z, ry, w = 1.7, h = 4.6, y = 3.4) {
  const win = group(g, [x, y, z], ry);
  const pane = new THREE.MeshStandardMaterial({
    color: 0x54666e, emissive: 0xffc070, emissiveIntensity: 0.22,
    roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.6,
    side: THREE.DoubleSide, depthWrite: false,
  });
  anim.panes.push(pane);
  add(win, new THREE.PlaneGeometry(w, h), pane, [0, 0, 0], [0, 0, 0], false);
  for (const sx of [-1, 1]) rbox(win, 0.16, h + 0.2, 0.3, stoneTrim, [sx * (w / 2 + 0.05), 0, 0], [0, 0, 0], 0.03);
  rbox(win, w + 0.3, 0.2, 0.34, stoneTrim, [0, h / 2 + 0.08, 0], [0, 0, 0], 0.03);
  rbox(win, w + 0.3, 0.16, 0.4, stoneTrim, [0, -h / 2 - 0.05, 0], [0, 0, 0], 0.03);
  for (const f of [-0.25, 0, 0.25]) rbox(win, 0.07, h, 0.1, MAT.darkWood, [w * f, 0, 0], [0, 0, 0], 0.01);
  for (const f of [-0.33, 0, 0.33]) rbox(win, w, 0.07, 0.1, MAT.darkWood, [0, h * f, 0], [0, 0, 0], 0.01);
  // arched top light
  const arch = add(win, new THREE.CircleGeometry(w / 2, 18, 0, Math.PI), pane, [0, h / 2, 0], [0, 0, 0], false);
  arch.castShadow = false;
}

export function buildGrandLibrary(scene, anim, snowables, { christmas = false } = {}) {
  const { x0, x1, z0, z1, cx, wallH: H, floorY: F, loftY: L } = GRAND;
  const g = group(scene, [LIBRARY_OFFSET.x, 0, LIBRARY_OFFSET.z]);
  const books = [];
  const W = x1 - x0; const D = z1 - z0;

  // --- shell: brick walls, stone trim, plaster inside ---
  box(g, W + 0.4, H, 0.4, brick, [cx, H / 2, z0]); // north
  box(g, 0.4, H, D, brick, [x0, H / 2, (z0 + z1) / 2]); // west
  box(g, 0.4, H, D, brick, [x1, H / 2, (z0 + z1) / 2]); // east
  box(g, GRAND.door.x0 - x0 + 0.2, H, 0.4, brick, [(x0 + GRAND.door.x0) / 2 - 0.1, H / 2, z1]);
  box(g, x1 - GRAND.door.x1 + 0.2, H, 0.4, brick, [(GRAND.door.x1 + x1) / 2 + 0.1, H / 2, z1]);
  box(g, GRAND.door.x1 - GRAND.door.x0, H - 3.4, 0.4, brick, [cx, (H + 3.4) / 2, z1]);
  // inner plaster skins + dark wainscot
  box(g, W, H, 0.08, cream, [cx, H / 2, z0 + 0.24]);
  box(g, 0.08, H, D, cream, [x0 + 0.24, H / 2, (z0 + z1) / 2]);
  box(g, 0.08, H, D, cream, [x1 - 0.24, H / 2, (z0 + z1) / 2]);
  box(g, W, 1.15, 0.1, panel, [cx, 0.58, z0 + 0.3]);
  // stone footing, cornice, floor
  box(g, W + 0.9, 0.55, D + 0.9, MAT.stone, [cx, 0.16, (z0 + z1) / 2]);
  box(g, W + 0.7, 0.4, D + 0.7, stoneTrim, [cx, H + 0.1, (z0 + z1) / 2]);
  box(g, W, 0.24, D, floorWood, [cx, F - 0.12, (z0 + z1) / 2]);
  // roof: two great slopes, snow registered like every town roof
  const roofLen = Math.hypot(D / 2 + 0.7, GRAND.ridgeH - H);
  const roofAng = Math.atan2(GRAND.ridgeH - H, D / 2 + 0.7);
  for (const s of [-1, 1]) {
    const roof = box(g, W + 1.4, 0.18, roofLen, MAT.shingles,
      [cx, (H + GRAND.ridgeH) / 2 + 0.25, (z0 + z1) / 2 + s * (D / 4 + 0.3)], [s * roofAng, 0, 0]);
    snowables.roofs.push({ pos: roof.position.clone().add(new THREE.Vector3(LIBRARY_OFFSET.x, 0.14, LIBRARY_OFFSET.z)), rot: roof.rotation.clone(), size: [W + 1.2, roofLen] });
  }
  box(g, W + 1.5, 0.3, 0.5, stoneTrim, [cx, GRAND.ridgeH + 0.32, (z0 + z1) / 2]);
  // gable triangles (east/west) as rotated boxes clipped by eye
  for (const gx of [x0, x1]) box(g, 0.4, GRAND.ridgeH - H, D * 0.62, brick, [gx, (H + GRAND.ridgeH) / 2, (z0 + z1) / 2]);

  // --- portico + grand doors + sign ---
  for (const px of [19.2, 20.6, 23.4, 24.8]) {
    cyl(g, 0.3, 0.36, 5.6, stoneTrim, [px, 2.8, z1 + 1.5], [0, 0, 0], 14);
    box(g, 0.95, 0.35, 0.95, stoneTrim, [px, 5.75, z1 + 1.5]);
    box(g, 0.95, 0.4, 0.95, stoneTrim, [px, 0.2, z1 + 1.5]);
  }
  box(g, 8.6, 0.5, 2.6, stoneTrim, [cx, 6.15, z1 + 1.2]);
  const ped = box(g, 8.6, 0.35, 2.8, MAT.shingles, [cx, 6.85, z1 + 1.2], [0.32, 0, 0]);
  snowables.roofs.push({ pos: ped.position.clone().add(new THREE.Vector3(LIBRARY_OFFSET.x, 0.12, LIBRARY_OFFSET.z)), rot: ped.rotation.clone(), size: [8.4, 2.8] });
  // sign on the portico entablature's front face, clear of the
  // portico roof (the facade sign was half-hidden behind it at eye
  // level and unreadable at night): lamp-lit, emissive at night
  box(g, 8.6, 0.95, 0.18, panel, [cx, 6.15, z1 + 2.52]);
  const signTex = signTexture();
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex, emissive: 0xffffff, emissiveMap: signTex,
    emissiveIntensity: 0.35, roughness: 0.6,
  });
  anim.panes.push(signMat); // night curve lights the lettering
  const sign = add(g, new THREE.PlaneGeometry(LIBRARY_SIGN.boardW, LIBRARY_SIGN.boardH), signMat, [cx, 6.15, z1 + 2.62], [0, 0, 0], false);
  sign.castShadow = false;
  for (const sx of [-3.6, 3.6]) { // sign lamps washing the board
    cyl(g, 0.04, 0.06, 0.3, MAT.brass, [cx + sx, 6.78, z1 + 2.62], [0, 0, 0], 8);
    const lampBall = ball(g, 0.11,
      std(0xf3e3bd, { emissive: 0xffc070, emissiveIntensity: 0.55, rough: 0.4 }), [cx + sx, 6.62, z1 + 2.62]);
    (anim.bulbs ??= []).push(lampBall.material);
    glow(g, 1.15, [cx + sx, 6.62, z1 + 2.7], 0xffc070, 0.5);
  }
  // double doors, one leaf ajar, brass handles, warm light inside
  for (const s of [-1, 1]) {
    const leaf = group(g, [cx + s * 1.3, 0, z1], s < 0 ? 0.5 : 0);
    rbox(leaf, 1.28, 3.38, 0.12, panel, [-s * 0.64, 1.69, 0], [0, 0, 0], 0.02);
    rbox(leaf, 0.86, 1.5, 0.05, MAT.darkWood, [-s * 0.64, 2.35, 0.07], [0, 0, 0], 0.01);
    ball(leaf, 0.07, MAT.brass, [-s * 0.14, 1.55, 0.14]);
  }
  box(g, 4.6, 0.22, 2.2, MAT.stone, [cx, 0.11, z1 + 1.0]); // threshold steps
  box(g, 5.6, 0.12, 3.0, MAT.stone, [cx, 0.05, z1 + 1.4]);

  // --- tall windows: front, sides, back ---
  for (const wx of [11, 15.5, 28.5, 33]) tallWindow(g, anim, wx, z1 + 0.22, 0);
  for (const wx of [11, 15.5, 22, 28.5, 33]) tallWindow(g, anim, wx, z0 - 0.22, Math.PI);
  for (const wz of [9.5, 14, 18.5]) {
    tallWindow(g, anim, x0 - 0.22, wz, -Math.PI / 2);
    tallWindow(g, anim, x1 + 0.22, wz, Math.PI / 2);
  }

  // --- the deep loft mezzanine over the north half (8.5 m deep,
  // half the building; no wrap-around galleries). Two deep wings
  // either side of the stair well plus the north arrival strip;
  // generous open floor at the top of the stairs, railings along
  // the loft edge and round the well, gaps only at the flights. ---
  for (const rect of [
    { x0, x1: 16.5, z0, z1: 14.0 }, { x0: 27.5, x1, z0, z1: 14.0 },
    { x0: 16.5, x1: 27.5, z0, z1: 9.3 },
  ]) {
    box(g, rect.x1 - rect.x0, 0.28, rect.z1 - rect.z0, floorWood,
      [(rect.x0 + rect.x1) / 2, L - 0.14, (rect.z0 + rect.z1) / 2]);
    box(g, rect.x1 - rect.x0, 0.16, rect.z1 - rect.z0, panel,
      [(rect.x0 + rect.x1) / 2, L - 0.36, (rect.z0 + rect.z1) / 2]);
  }
  // fascia beam along the loft edge + carpet on the deep floor
  for (const [fx0, fx1] of [[x0, 16.5], [27.5, x1]]) {
    box(g, fx1 - fx0, 0.5, 0.24, MAT.darkWood, [(fx0 + fx1) / 2, L - 0.25, 14.02]);
  }
  for (const [rx, rz, rw, rd] of [
    [12.2, 10.2, 7.2, 6.4], [31.8, 10.2, 7.2, 6.4], // deep wing carpets
    [22, 7.6, 9.5, 2.6], // arrival strip
  ]) box(g, rw, 0.035, rd, velvet, [rx, L + 0.02, rz]);
  const rail = (rx0, rx1, rz0, rz1, baseY = L) => {
    const alongX = (rx1 - rx0) > (rz1 - rz0);
    const len = alongX ? rx1 - rx0 : rz1 - rz0;
    const mx = (rx0 + rx1) / 2; const mz = (rz0 + rz1) / 2;
    if (alongX) rbox(g, len, 0.1, 0.16, MAT.darkWood, [mx, baseY + 1.02, mz], [0, 0, 0], 0.03);
    else rbox(g, 0.16, 0.1, len, MAT.darkWood, [mx, baseY + 1.02, mz], [0, 0, 0], 0.03);
    const balusters = [];
    for (let u = 0.3; u < len - 0.2; u += 0.42) {
      balusters.push({ p: alongX ? [rx0 + u, baseY + 0.5, mz] : [mx, baseY + 0.5, rz0 + u], s: [0.07, 1.0, 0.07] });
    }
    instances(g, new THREE.BoxGeometry(1, 1, 1), panel, balusters);
  };
  rail(x0, 16.5, 13.7, 14.0); rail(27.5, x1, 13.7, 14.0); // loft south edge, full wing width
  rail(16.35, 16.65, 9.3, 14.0); rail(27.35, 27.65, 9.3, 14.0); // well sides
  rail(20.0, 24.0, 9.15, 9.45); // well rail between the flights
  // support columns under the loft edge and wing corners
  for (const [px, pz] of [[12.0, 14.0], [32.0, 14.0], [16.5, 14.0], [27.5, 14.0],
    [12.0, 9.5], [32.0, 9.5]]) {
    cyl(g, 0.17, 0.2, L - F, panel, [px, (L + F) / 2, pz], [0, 0, 0], 12);
    box(g, 0.55, 0.22, 0.55, MAT.darkWood, [px, L - 0.45, pz]);
  }
  // warm lamps hanging under the loft over the stacks aisles
  for (const [lx, lz] of [[13.05, 8.6], [13.05, 11.6], [30.95, 8.6], [30.95, 11.6]]) {
    cyl(g, 0.025, 0.025, 0.5, MAT.iron, [lx, L - 0.65, lz], [0, 0, 0], 6);
    const shade = cyl(g, 0.14, 0.24, 0.22,
      std(0x2f6a4a, { rough: 0.5, emissive: 0xffc070, emissiveIntensity: 0.55 }),
      [lx, L - 0.98, lz], [0, 0, 0], 12);
    anim.panes.push(shade.material);
    glow(g, 1.3, [lx, L - 1.05, lz], 0xffc070, 0.45);
  }
  for (const [lx, lz] of [[13.05, 10.1], [30.95, 10.1]]) {
    const light = new THREE.PointLight(0xffc98a, 13, 13, 1.6);
    light.position.set(lx, L - 1.1, lz);
    g.add(light);
    anim.lamps.push({ light, base: 13 });
  }
  // reading chairs at the under-loft aisle ends
  armchair(g, 10.0, F, 12.6, Math.PI, forest);
  armchair(g, 34.25, F, 12.6, Math.PI, forest);

  // --- the grand staircase, rebuilt truly grand: a wide central
  // flight rises to a landing, then splits into two flights up to
  // the deep loft. Carpet runner, newel posts with ball finials,
  // balustrades along every flight edge following its slope.
  // (The old single flight's handrails were rotated -slope, tilting
  // them the wrong way; slope rails here use +slope so they rise
  // toward the north with the steps.) ---
  const { stair } = GRAND;
  const flight = (f, yBottom, yTop, steps) => {
    for (let i = 0; i < steps; i += 1) {
      const z = f.zBottom - ((i + 0.5) * (f.zBottom - f.zTop)) / steps;
      const y = yBottom + ((f.zBottom - z) / (f.zBottom - f.zTop)) * (yTop - yBottom);
      box(g, f.x1 - f.x0, 0.16, (f.zBottom - f.zTop) / steps + 0.06,
        floorWood, [(f.x0 + f.x1) / 2, y - 0.08, z]);
      box(g, Math.min(3.2, (f.x1 - f.x0) - 0.7), 0.05, (f.zBottom - f.zTop) / steps + 0.02,
        velvet, [(f.x0 + f.x1) / 2, y + 0.015, z]);
    }
    // solid stringers + handrails + balusters along both edges
    const slope = Math.atan2(yTop - yBottom, f.zBottom - f.zTop);
    const railLen = Math.hypot(f.zBottom - f.zTop, yTop - yBottom) + 0.7;
    const balusters = [];
    for (const sx of [f.x0 + 0.12, f.x1 - 0.12]) {
      box(g, 0.24, 0.85, railLen, panel,
        [sx, (yBottom + yTop) / 2 - 0.12, (f.zTop + f.zBottom) / 2], [slope, 0, 0]);
      rbox(g, 0.2, 0.12, railLen, MAT.darkWood,
        [sx, (yBottom + yTop) / 2 + 0.95, (f.zTop + f.zBottom) / 2], [slope, 0, 0], 0.04);
      for (let u = 0.25; u < 1; u += 0.09) {
        const z = f.zBottom - u * (f.zBottom - f.zTop);
        const y = yBottom + u * (yTop - yBottom);
        balusters.push({ p: [sx, y + 0.48, z], s: [0.07, 0.95, 0.07] });
      }
    }
    instances(g, new THREE.BoxGeometry(1, 1, 1), panel, balusters);
  };
  const newel = (x, y, z) => {
    cyl(g, 0.13, 0.17, 1.15, panel, [x, y + 0.57, z], [0, 0, 0], 12);
    box(g, 0.4, 0.18, 0.4, MAT.darkWood, [x, y + 0.09, z]);
    ball(g, 0.19, MAT.darkWood, [x, y + 1.28, z]);
  };
  flight(stair.lower, F, stair.landing.y, 11);
  // landing platform with carpet, rails on its south/side edges
  box(g, stair.landing.x1 - stair.landing.x0, 0.3, stair.landing.z1 - stair.landing.z0,
    floorWood, [cx, stair.landing.y - 0.15, (stair.landing.z0 + stair.landing.z1) / 2]);
  box(g, stair.landing.x1 - stair.landing.x0 - 0.6, 0.04, stair.landing.z1 - stair.landing.z0 - 0.3,
    velvet, [cx, stair.landing.y + 0.02, (stair.landing.z0 + stair.landing.z1) / 2]);
  rail(16.5, 19.5, 13.35, 13.65, stair.landing.y);
  rail(24.5, 27.5, 13.35, 13.65, stair.landing.y);
  rail(16.35, 16.65, 12.1, 13.5, stair.landing.y);
  rail(27.35, 27.65, 12.1, 13.5, stair.landing.y);
  rail(20.0, 24.0, 11.95, 12.25, stair.landing.y); // landing north, between flights
  flight(stair.upperW, stair.landing.y, L, 13);
  flight(stair.upperE, stair.landing.y, L, 13);
  // newel posts: foot of the central flight, landing corners, tops
  newel(stair.lower.x0 + 0.12, F, stair.lower.zBottom + 0.18);
  newel(stair.lower.x1 - 0.12, F, stair.lower.zBottom + 0.18);
  newel(16.62, stair.landing.y, 13.5); newel(27.38, stair.landing.y, 13.5);
  newel(stair.upperW.x0 + 0.12, L, stair.upperW.zTop - 0.15);
  newel(stair.upperW.x1 - 0.12, L, stair.upperW.zTop - 0.15);
  newel(stair.upperE.x0 + 0.12, L, stair.upperE.zTop - 0.15);
  newel(stair.upperE.x1 - 0.12, L, stair.upperE.zTop - 0.15);

  // --- shelves everywhere (BOOK_RUNS) ---
  const runAt = {
    'north-ground-west': [13.65, 6.0, F, true], 'north-ground-east': [30.35, 6.0, F, true],
    'west-under': [8.0, 10.9, F, false], 'east-under': [36.0, 10.9, F, false],
    'stacks-w1': [11.5, 10.4, F, false], 'stacks-w2': [14.6, 10.4, F, false],
    'stacks-e1': [29.4, 10.4, F, false], 'stacks-e2': [32.5, 10.4, F, false],
    'under-edge-west-a': [10.2, 13.65, F, true], 'under-edge-west-b': [15.15, 13.65, F, true],
    'under-edge-east-a': [28.85, 13.65, F, true], 'under-edge-east-b': [33.8, 13.65, F, true],
    'east-open': [36.0, 17.9, F, false],
    'front-west': [13.1, 22.0, F, true], 'front-east': [30.9, 22.0, F, true],
    'north-loft-west': [13.65, 6.0, L, true], 'north-loft-east': [30.35, 6.0, L, true],
    'west-loft': [8.0, 10.0, L, false], 'east-loft': [36.0, 10.0, L, false],
    'loft-stacks-west': [12.2, 10.25, L, false], 'loft-stacks-east': [31.8, 10.25, L, false],
  };
  for (const run of BOOK_RUNS) {
    const [sx, sz, sy, alongX] = runAt[run.id];
    shelfRun(g, books, sx, sz, run.len, run.levels, sy, alongX);
  }
  const bookMesh = instances(g, new THREE.BoxGeometry(1, 1, 1),
    std(0xffffff, { rough: 0.85 }), books, { shadow: false });

  // --- reading tables with green lamps + chairs ---
  for (const [tx, tz] of [[15.5, 17.9], [28.5, 17.9]]) {
    rbox(g, 4.6, 0.14, 1.4, MAT.darkWood, [tx, F + 0.78, tz], [0, 0, 0], 0.03);
    for (const dx of [-2.05, 2.05]) for (const dz of [-0.55, 0.55]) {
      box(g, 0.14, 0.78, 0.14, panel, [tx + dx, F + 0.39, tz + dz]);
    }
    for (const dx of [-1.4, 0, 1.4]) {
      tableLamp(g, anim, tx + dx, F + 0.85, tz);
      armchair(g, tx + dx, F, tz - 1.25, 0, forest);
      armchair(g, tx + dx, F, tz + 1.25, Math.PI, forest);
      // an open book left on the table
      box(g, 0.42, 0.035, 0.3, MAT.paper, [tx + dx + 0.3, F + 0.88, tz + 0.25], [0, r(-0.4, 0.4), 0]);
    }
  }
  // librarian desk + card catalogue by the doors
  rbox(g, 3.8, 1.05, 1.2, panel, [27.5, F + 0.53, 20.2], [0, 0, 0], 0.03);
  rbox(g, 4.0, 0.1, 1.4, MAT.darkWood, [27.5, F + 1.1, 20.2], [0, 0, 0], 0.02);
  tableLamp(g, anim, 26.2, F + 1.15, 20.2);
  box(g, 0.5, 0.3, 0.36, leather, [28.6, F + 1.3, 20.2]);
  rbox(g, 3.2, 1.45, 0.8, panel, [15.8, F + 0.73, 21.0], [0, 0, 0], 0.03);
  const drawers = [];
  for (let i = 0; i < 8; i += 1) for (let j = 0; j < 4; j += 1) {
    drawers.push({ p: [14.55 + i * 0.36, F + 0.32 + j * 0.34, 20.58], s: [0.3, 0.27, 0.04], c: 0x8a6a44 });
  }
  instances(g, new THREE.BoxGeometry(1, 1, 1), std(0xffffff, { rough: 0.7 }), drawers, { shadow: false });

  // --- fireplace, left (west) as you enter ---
  const fp = group(g, [0, 0, 0]);
  box(fp, 1.6, 4.6, 5.2, MAT.stone, [x0 + 0.8, 2.3, GRAND.fireplace.z]);
  box(fp, 0.5, 7.6, 2.2, MAT.stone, [x0 + 0.45, 4.6, GRAND.fireplace.z]); // chimney breast
  box(fp, 0.9, 1.7, 2.4, std(0x1a120c, { rough: 1 }), [x0 + 1.25, 0.95, GRAND.fireplace.z]); // firebox
  rbox(fp, 0.55, 0.22, 5.6, MAT.darkWood, [x0 + 1.55, 2.15, GRAND.fireplace.z], [0, 0, 0], 0.03); // mantel
  box(fp, 2.2, 0.18, 4.2, MAT.stone, [x0 + 1.1, 0.09, GRAND.fireplace.z]); // hearth
  for (let i = 0; i < 5; i += 1) {
    cyl(fp, 0.09, 0.1, 1.1, MAT.bark, [x0 + 1.35, 0.32 + (i % 2) * 0.16, GRAND.fireplace.z - 0.5 + i * 0.24],
      [Math.PI / 2.3, 0, r(-0.3, 0.3)], 8);
  }
  const flame = ball(fp, 0.42, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.4, 0.7) }),
    [x0 + 1.4, 0.85, GRAND.fireplace.z], [0.8, 1.9, 1.6], 14);
  flame.castShadow = false;
  const halo = glow(fp, 2.6, [x0 + 1.8, 1.0, GRAND.fireplace.z], 0xff9040, 0.5);
  const fireLight = new THREE.PointLight(0xff9040, 26, 15, 1.7);
  fireLight.position.set(x0 + 2.4, 1.4, GRAND.fireplace.z);
  fp.add(fireLight);
  // main.js frame loop drives every flame's halo + light base:
  // the entry MUST carry halo (missing it crashed the loop -> black canvas)
  anim.flames.push({ light: fireLight, flame, halo, base: 26, haloBase: 0.5 });
  // mantel dressing: clock, candlesticks, framed picture above
  rbox(fp, 0.16, 0.55, 0.7, MAT.darkWood, [x0 + 1.55, 2.55, GRAND.fireplace.z], [0, 0, 0], 0.03);
  cyl(fp, 0.2, 0.2, 0.05, MAT.bone, [x0 + 1.65, 2.62, GRAND.fireplace.z], [0, 0, Math.PI / 2], 18);
  for (const dz of [-2.2, 2.2]) {
    cyl(fp, 0.05, 0.09, 0.4, MAT.brass, [x0 + 1.55, 2.46, GRAND.fireplace.z + dz], [0, 0, 0], 10);
    glow(fp, 0.55, [x0 + 1.55, 2.78, GRAND.fireplace.z + dz], 0xffc070, 0.45);
  }
  box(fp, 0.1, 1.7, 2.6, MAT.brass, [x0 + 0.78, 3.6, GRAND.fireplace.z]);
  box(fp, 0.06, 1.5, 2.4, std(0x35506a, { map: TEX.plaster, rough: 0.9 }), [x0 + 0.85, 3.6, GRAND.fireplace.z]);
  // fireside rug + armchairs + wood stack
  cyl(g, 2.3, 2.3, 0.045, velvet, [11.6, F + 0.03, GRAND.fireplace.z], [0, 0, 0], 26);
  armchair(g, 11.8, F, GRAND.fireplace.z - 1.7, -Math.PI / 2 + 0.4);
  armchair(g, 11.8, F, GRAND.fireplace.z + 1.7, -Math.PI / 2 - 0.4);
  armchair(g, 12.6, F, GRAND.fireplace.z, -Math.PI / 2, leather);
  for (let i = 0; i < 8; i += 1) {
    cyl(g, 0.09, 0.1, 0.95, MAT.bark, [x0 + 1.5, 0.28 + Math.floor(i / 4) * 0.2, 21.0 + (i % 4) * 0.22],
      [Math.PI / 2, 0, 0], 8);
  }

  // --- reading nooks upstairs: alcoves between shelf dividers,
  // each with armchair or window seat and a bracket lamp (no tables) ---
  for (const nook of READING_NOOKS) {
    const lz = nook.z - LIBRARY_OFFSET.z;
    const lx = nook.x - LIBRARY_OFFSET.x;
    const ry = lz < 8 ? 0 : lx < 10 ? Math.PI / 2 : lx > 34 ? -Math.PI / 2 : 0; // north / west / east / loft-edge nooks
    const n = group(g, [nook.x - LIBRARY_OFFSET.x, L, nook.z - LIBRARY_OFFSET.z], ry);
    // alcove cheeks: shelf dividers either side, architrave above;
    // divider spines are one instanced mesh per nook
    const dividerBooks = [];
    for (const s of [-1, 1]) {
      box(n, 0.34, 2.5, 1.5, panel, [s * 1.35, 1.25, -0.45]);
      for (let lv = 0; lv < 4; lv += 1) {
        let u = -0.62;
        while (u < 0.55) {
          const t = r(0.03, 0.055); const bh = r(0.24, 0.4);
          dividerBooks.push({
            p: [s * 1.35, 0.35 + lv * 0.55 + bh / 2, -0.45 + u],
            s: [0.2, bh, t], c: choose(BOOK_COLOURS, R),
          });
          u += t + 0.012;
        }
      }
    }
    instances(n, new THREE.BoxGeometry(1, 1, 1), std(0xffffff, { rough: 0.85 }), dividerBooks, { shadow: false });
    rbox(n, 3.1, 0.24, 1.6, MAT.darkWood, [0, 2.62, -0.45], [0, 0, 0], 0.03);
    if (nook.kind === 'window') {
      // window seat with cushions under the tall window
      rbox(n, 2.2, 0.5, 0.85, panel, [0, 0.25, -0.75], [0, 0, 0], 0.04);
      rbox(n, 2.05, 0.18, 0.75, forest, [0, 0.58, -0.75], [0, 0, 0], 0.06);
      rbox(n, 0.5, 0.5, 0.16, velvet, [-0.7, 0.85, -1.0], [-0.25, 0.2, 0], 0.07);
      rbox(n, 0.5, 0.5, 0.16, leather, [0.7, 0.85, -1.0], [-0.25, -0.2, 0], 0.07);
    } else {
      armchair(n, 0, 0, -0.55, 0, R() < 0.5 ? velvet : leather);
    }
    // no tables upstairs: the lamp sits on a shelf bracket in the
    // divider, a book waits on the seat
    box(n, 0.5, 0.07, 0.5, MAT.darkWood, [1.08, 0.98, -0.5]);
    tableLamp(n, anim, 1.08, 1.02, -0.5);
    box(n, 0.34, 0.05, 0.26, std(choose(BOOK_COLOURS, R), { rough: 0.8 }), [0.35, 0.72, -0.35], [0, 0.4, 0]);
    cyl(n, 0.95, 0.95, 0.04, velvet, [0, 0.03, -0.2], [0, 0, 0], 20); // nook rug
  }

  // --- warm hall lights (few real lights, many glows) ---
  for (const [lx, lz, base] of [[15.5, 18, 30], [28.5, 18, 30], [cx, 20.5, 22]]) {
    const light = new THREE.PointLight(0xffc98a, base, 26, 1.6);
    light.position.set(lx, 6.4, lz);
    g.add(light);
    anim.lamps.push({ light, base });
    cyl(g, 0.03, 0.03, 1.6, MAT.iron, [lx, 7.6, lz], [0, 0, 0], 6);
    ball(g, 0.34, std(0xf3e3bd, { emissive: 0xffc070, emissiveIntensity: 0.8, rough: 0.4 }), [lx, 6.6, lz]);
    glow(g, 2.2, [lx, 6.6, lz], 0xffc070, 0.35);
  }

  // --- centre Christmas tree, in season ---
  let treeStats = null;
  if (christmas) {
    const t = GRAND.tree;
    const tree = group(g, [t.x, F, t.z]);
    cyl(tree, 0.16, 0.24, 0.9, MAT.bark, [0, 0.45, 0], [0, 0, 0], 10);
    cyl(tree, 1.5, 1.65, 0.22, velvet, [0, 0.11, 0], [0, 0, 0], 22);
    const greens = [0x2f5a3c, 0x35684a, 0x2a4f36];
    const tiers = 6;
    for (let i = 0; i < tiers; i += 1) {
      const fr = i / tiers;
      const rad = 1.85 * (1 - fr * 0.78);
      const y = 1.15 + i * 0.82;
      add(tree, new THREE.ConeGeometry(rad, 1.5, 18),
        std(greens[i % 3], { map: TEX.weave, rough: 0.95 }), [0, y, 0]);
      add(tree, new THREE.ConeGeometry(rad * 0.82, 0.5, 18),
        std(0xe8eef2, { rough: 0.9 }), [0, y + 0.42, 0]); // snow dusting
    }
    const ornaments = [];
    const bulbs = [];
    for (let i = 0; i < 170; i += 1) {
      const fr = R();
      const y = 1.0 + fr * 4.7;
      const rad = 1.85 * (1 - (fr * 0.82)) * 0.96;
      const a = R() * Math.PI * 2;
      const item = { p: [Math.cos(a) * rad, y, Math.sin(a) * rad], s: r(0.07, 0.12) };
      if (i % 2) bulbs.push({ ...item, c: choose([0xffc070, 0xff8a6a, 0xffe9a8], R) });
      else ornaments.push({ ...item, c: choose([0xb83a3a, 0xc9a15a, 0x35506a, 0xe8e2cc], R) });
    }
    instances(tree, new THREE.SphereGeometry(0.5, 10, 8),
      std(0xffffff, { rough: 0.35, metal: 0.4 }), ornaments, { shadow: false });
    const bulbMesh = instances(tree, new THREE.SphereGeometry(0.5, 8, 6),
      std(0x000000, { emissive: 0xffffff, emissiveIntensity: 0.45, rough: 0.4 }), bulbs, { shadow: false });
    (anim.bulbs ??= []).push(bulbMesh.material); // bulb curve, not panes
    // gold star
    const star = ball(tree, 0.3, std(0xc9a15a, { emissive: 0xffc070, emissiveIntensity: 0.9, metal: 0.7, rough: 0.3 }),
      [0, t.height + 0.25, 0], [1, 1.35, 0.35], 10);
    star.castShadow = false;
    glow(tree, 1.7, [0, t.height + 0.25, 0], 0xffd9a0, 0.55);
    const treeLight = new THREE.PointLight(0xffc98a, 20, 17, 1.6);
    treeLight.position.set(0, 3.4, 0);
    tree.add(treeLight);
    anim.lamps.push({ light: treeLight, base: 20 });
    // parcels + reading chairs around the tree
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2 + r(-0.2, 0.2);
      const px = Math.cos(a) * r(1.7, 2.1); const pz = Math.sin(a) * r(1.7, 2.1);
      rbox(tree, r(0.4, 0.65), r(0.3, 0.5), r(0.4, 0.6),
        std(choose([0x8e2f24, 0x2f5a46, 0x35506a, 0xc9a15a], R), { rough: 0.7 }),
        [px, 0.22, pz], [0, r(0, 3), 0], 0.02);
    }
    for (const a of [0.6, 2.4, 4.2]) {
      armchair(g, t.x + Math.cos(a) * 3.1, F, t.z + Math.sin(a) * 3.1, -a + Math.PI / 2, leather);
    }
    treeStats = { ornaments: ornaments.length, bulbs: bulbs.length };
  }

  let meshes = 0;
  g.traverse((o) => { if (o.isMesh) meshes += 1; });
  return { group: g, books: books.length, meshes, tree: treeStats, bookMesh };
}


// The library courtyard (Dec 24, centre-of-town move): a big paved
// court in front of the portico, a walkway from Elm Avenue's
// sidewalk to the doors, rows of smaller ornamental trees, low
// hedges, benches, lamps and twin fountains flanking the walkway.
// In season the trees carry lights and string lights cross the court
// (christmasData spans); garland bows hang on the courtyard lamps.
export function buildLibraryCourtyard(scene, anim, snowables, { christmas = false } = {}) {
  const g = group(scene, [0, 0, 0]);
  const cx = (COURTYARD.x0 + COURTYARD.x1) / 2;
  const cz = (COURTYARD.z0 + COURTYARD.z1) / 2;
  const cw = COURTYARD.x1 - COURTYARD.x0;
  const cd = COURTYARD.z1 - COURTYARD.z0;
  // paved court, snow-dusted; the walkway lighter and bordered
  box(g, cw, 0.09, cd, std(0xa89c86, { map: TEX.stone, rough: 0.95 }), [cx, 0.045, cz]);
  box(g, WALKWAY.x1 - WALKWAY.x0, 0.12, WALKWAY.z1 - WALKWAY.z0,
    std(0xc4b89c, { map: TEX.stone, rough: 0.9 }), [cx, 0.06, cz]);
  for (const s of [-1, 1]) {
    box(g, 0.22, 0.16, cd, MAT.stone, [cx + s * ((WALKWAY.x1 - WALKWAY.x0) / 2 + 0.11), 0.08, cz]);
  }
  for (let z = COURTYARD.z0 + 0.8; z < COURTYARD.z1; z += 1.6) {
    box(g, WALKWAY.x1 - WALKWAY.x0 - 0.3, 0.025, 0.09, MAT.stone, [cx, 0.125, z]);
  }
  // snow dusting patches off the walkway
  const dust = [];
  for (let i = 0; i < 26; i += 1) {
    const x = r(COURTYARD.x0 + 1, COURTYARD.x1 - 1);
    if (Math.abs(x - cx) < 2.8) continue;
    dust.push({ p: [x, 0.1, r(COURTYARD.z0 + 0.7, COURTYARD.z1 - 0.7)], s: [r(1.2, 2.6), 0.035, r(0.8, 1.8)] });
  }
  instances(g, new THREE.BoxGeometry(1, 1, 1), std(0xe8eef2, { rough: 0.92 }), dust, { shadow: false });
  // planting beds along the facade and round the tree rows
  for (const [bx0, bx1] of [[118.5, 130.5], [137.5, 149.5]]) {
    box(g, bx1 - bx0, 0.3, 1.1, MAT.soil, [(bx0 + bx1) / 2, 0.15, 54.35]);
  }
  // hedges with snow resting on top
  const hedgeMat = std(0x2f5a3c, { map: TEX.weave, rough: 0.95 });
  for (const h of COURTYARD_HEDGES) {
    const hw = h.x1 - h.x0; const hd = h.z1 - h.z0;
    rbox(g, hw, 0.72, hd, hedgeMat, [(h.x0 + h.x1) / 2, 0.42, (h.z0 + h.z1) / 2], [0, 0, 0], 0.12);
    const cap = box(g, hw, 0.09, hd, std(0xe8eef2, { rough: 0.9 }),
      [(h.x0 + h.x1) / 2, 0.82, (h.z0 + h.z1) / 2]);
    snowables.caps.push(cap);
  }
  // smaller ornamental trees, snow-capped; lit in season
  const greens = [0x2f5a3c, 0x35684a, 0x2a4f36];
  const bulbs = [];
  const ornaments = [];
  for (const [i, t] of COURTYARD_TREES.entries()) {
    const tree = group(g, [t.x, 0, t.z]);
    cyl(tree, 0.09, 0.13, 1.15, MAT.bark, [0, 0.57, 0], [0, 0, 0], 8);
    cyl(tree, 0.62, 0.72, 0.18, MAT.soil, [0, 0.09, 0], [0, 0, 0], 14);
    for (let tier = 0; tier < 3; tier += 1) {
      const rad = t.r * (1.25 - tier * 0.34);
      const y = 1.25 + tier * 0.72 * t.s + 0.35;
      add(tree, new THREE.ConeGeometry(rad, 1.25, 12),
        std(greens[(i + tier) % 3], { map: TEX.weave, rough: 0.95 }), [0, y, 0]);
      const cap = add(tree, new THREE.ConeGeometry(rad * 0.8, 0.42, 12),
        std(0xe8eef2, { rough: 0.9 }), [0, y + 0.34, 0]);
      cap.castShadow = false;
      snowables.caps.push(cap);
    }
    if (christmas) {
      for (let k = 0; k < 22; k += 1) {
        const f = R();
        const a = R() * Math.PI * 2;
        const rad = t.r * (1.2 - f * 0.75);
        const item = { p: [t.x + Math.cos(a) * rad, 1.15 + f * 2.0, t.z + Math.sin(a) * rad], s: r(0.06, 0.1) };
        if (k % 2) bulbs.push({ ...item, c: choose([0xffc070, 0xff8a6a, 0xffe9a8], R) });
        else ornaments.push({ ...item, c: choose([0xb83a3a, 0xc9a15a, 0x35506a], R) });
      }
    }
  }
  if (christmas) {
    instances(g, new THREE.SphereGeometry(0.5, 8, 6),
      std(0xffffff, { rough: 0.35, metal: 0.4 }), ornaments, { shadow: false });
    const bulbMesh = instances(g, new THREE.SphereGeometry(0.5, 8, 6),
      std(0x000000, { emissive: 0xffffff, emissiveIntensity: 0.45, rough: 0.4 }), bulbs, { shadow: false });
    (anim.bulbs ??= []).push(bulbMesh.material);
  }
  // benches facing the walkway and fountains: unmistakably
  // bench-shaped at eye level — long slatted seat and back,
  // armrests, iron legs, pale wood against the paving, snow only
  // resting thinly on the back rail so the shape still reads
  const benchWood = std(0xb08a5e, { map: TEX.planks, rough: 0.75 });
  for (const b of COURTYARD_BENCHES) {
    const bench = group(g, [b.x, 0, b.z], b.ry);
    for (const dz of [-0.24, 0, 0.24]) {
      rbox(bench, 2.4, 0.09, 0.2, benchWood, [0, 0.5, dz], [0, 0, 0], 0.03); // seat slats
    }
    for (const dy of [0.78, 1.02]) {
      rbox(bench, 2.4, 0.18, 0.08, benchWood, [0, dy, -0.34], [-0.12, 0, 0], 0.03); // back slats
    }
    for (const s of [-1.05, 1.05]) {
      box(bench, 0.12, 0.5, 0.62, MAT.iron, [s, 0.25, 0]); // leg frames
      rbox(bench, 0.1, 0.08, 0.72, MAT.darkWood, [s, 0.72, 0], [0, 0, 0], 0.03); // armrests
      box(bench, 0.09, 0.62, 0.09, MAT.iron, [s, 0.72, -0.32]); // back posts
    }
    const cap = box(bench, 2.42, 0.05, 0.12, std(0xe8eef2, { rough: 0.9 }), [0, 1.13, -0.37]);
    snowables.caps.push(cap);
  }
  // twin fountains, iced over in winter
  for (const f of COURTYARD_FOUNTAINS) {
    const fg = group(g, [f.x, 0, f.z]);
    cyl(fg, f.r, f.r + 0.12, 0.62, MAT.stone, [0, 0.31, 0], [0, 0, 0], 20);
    cyl(fg, f.r - 0.14, f.r - 0.14, 0.08, std(0xbcd4de, { rough: 0.25 }), [0, 0.6, 0], [0, 0, 0], 20);
    cyl(fg, 0.16, 0.24, 0.85, MAT.stone, [0, 0.95, 0], [0, 0, 0], 12);
    cyl(fg, 0.52, 0.34, 0.2, MAT.stone, [0, 1.42, 0], [0, 0, 0], 16);
    ball(fg, 0.17, MAT.stone, [0, 1.66, 0]);
    const rim = add(fg, new THREE.TorusGeometry(f.r - 0.02, 0.07, 8, 24),
      std(0xe8eef2, { rough: 0.9 }), [0, 0.64, 0], [Math.PI / 2, 0, 0]);
    rim.castShadow = false;
    snowables.caps.push(rim);
  }
  // lamps along the walkway and at the corners, warm after dark
  for (const [i, [lx, lz]] of COURTYARD_LAMPS.entries()) {
    cyl(g, 0.055, 0.085, 3.0, MAT.iron, [lx, 1.5, lz], [0, 0, 0], 10);
    cyl(g, 0.3, 0.2, 0.22, MAT.iron, [lx, 3.28, lz], [0, 0, 0], 10);
    const globe = ball(g, 0.24,
      std(0xf3e3bd, { emissive: 0xffc070, emissiveIntensity: 0.55, rough: 0.4 }), [lx, 3.05, lz]);
    // bulb curve, not the dim pane curve: the courtyard must read
    // as glowing from across Elm Avenue after dark
    (anim.bulbs ??= []).push(globe.material);
    glow(g, 2.6, [lx, 3.05, lz], 0xffc070, 0.65);
    const light = new THREE.PointLight(0xffc98a, 14, 15, 1.7);
    light.position.set(lx, 3.05, lz);
    g.add(light);
    anim.lamps.push({ light, base: 14 });
  }
  let meshes = 0;
  g.traverse((o) => { if (o.isMesh) meshes += 1; });
  return { group: g, meshes, trees: COURTYARD_TREES.length };
}

// The old standalone library site west of the cottage, now a reading
// garden: foundation outline, raised beds, benches, a little sign.
// His personal library is inside the cottage; the town has the big one.
export function buildReadingGarden(scene, anim, snowables) {
  const g = group(scene, [0, 0, 0]);
  const cx = -30.7; const cz = -4;
  box(g, 11.4, 0.14, 9.0, MAT.stone, [cx, 0.05, cz]); // old foundation slab
  box(g, 10.6, 0.1, 8.15, std(0x6a7a52, { map: TEX.plaster, rough: 1 }), [cx, 0.14, cz]);
  for (const [bx, bz] of [[-34.5, -6.5], [-27, -6.5], [-34.5, -1.5], [-27, -1.5]]) {
    rbox(g, 3.4, 0.5, 1.5, MAT.darkWood, [bx, 0.38, bz], [0, 0, 0], 0.03);
    box(g, 3.1, 0.16, 1.2, MAT.soil, [bx, 0.66, bz]);
    for (let i = 0; i < 7; i += 1) {
      ball(g, r(0.16, 0.26), std(choose([0x4a7a4a, 0x5a8a52, 0x3c6a44], R), { map: TEX.weave, rough: 0.95 }),
        [bx - 1.3 + i * 0.44, 0.85, bz + r(-0.3, 0.3)], [1, 0.75, 1], 10);
    }
    const cap = box(g, 3.5, 0.09, 1.6, std(0xe8eef2, { rough: 0.9 }), [bx, 0.78, bz]);
    snowables.caps.push(cap);
  }
  for (const [bx, bz, ry] of [[cx, -7.2, 0], [cx, -0.8, Math.PI]]) {
    const bench = group(g, [bx, 0, bz], ry);
    rbox(bench, 2.2, 0.12, 0.55, MAT.darkWood, [0, 0.48, 0], [0, 0, 0], 0.03);
    rbox(bench, 2.2, 0.5, 0.1, MAT.darkWood, [0, 0.85, -0.28], [-0.15, 0, 0], 0.03);
    for (const s of [-0.9, 0.9]) box(bench, 0.12, 0.48, 0.5, MAT.iron, [s, 0.24, 0]);
    const cap = box(bench, 2.25, 0.07, 0.6, std(0xe8eef2, { rough: 0.9 }), [0, 0.57, 0]);
    snowables.caps.push(cap);
  }
  // little sign where the library door stood
  const signG = group(g, [-29, 0, 1.6], 0.2);
  cyl(signG, 0.06, 0.08, 1.5, MAT.darkWood, [0, 0.75, 0], [0, 0, 0], 8);
  rbox(signG, 1.9, 0.5, 0.08, panel, [0, 1.45, 0], [0, 0, 0], 0.02);
  const tex = canvasTexture(512, 140, (c, w, h) => {
    c.fillStyle = '#2b1d12'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c9a15a'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#e8d6ae'; c.font = 'bold 52px Georgia, serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('READING GARDEN', w / 2, h / 2 + 2);
  });
  add(signG, new THREE.PlaneGeometry(1.82, 0.44),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), [0, 1.45, 0.05], [0, 0, 0], false);
  return { group: g };
}
