// The library, west of the cottage. Like the cottage it is cut open at the front so
// the whole room can be seen: big windows, a stone hearth, a loft ladder, window
// seats and a long reading table. It adds a single soft light and nothing else.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, instances, canvasTexture, glow, rng, between, choose } from './kit.js?v=20261224d';
import { candle } from './house.js?v=20261224d';

const R = rng(77);
const r = (a, b) => between(a, b, R);

export const LIBRARY = { x0: -36, x1: -25.4, z0: -8.1, z1: 0.05, height: 4.6, rise: 2.2 };
const T = 0.3; // wall thickness

const cream = std(0xe3d3b0, { map: TEX.plaster, rough: 0.95, bump: 0.6 });
const panel = std(0x6a4a30, { map: TEX.wood, rough: 0.6, bump: 1.2 });
const floorWood = std(0xb08860, { map: TEX.planks, rough: 0.55, bump: 1.2 });
const velvet = std(0x7a2f36, { map: TEX.weave, rough: 0.9 });
const forest = std(0x2f5a46, { map: TEX.weave, rough: 0.9 });
const stoneMat = MAT.stone;

function signTexture() {
  return canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = '#2b1d12';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a15a';
    g.lineWidth = 7;
    g.strokeRect(11, 11, w - 22, h - 22);
    g.fillStyle = '#e8d6ae';
    g.font = 'bold 66px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('THE LIBRARY', w / 2, h / 2 + 2);
  });
}

function booksOn(books, x0, x1, y, z, along = 'x') {
  let u = x0;
  while (u < x1 - 0.06) {
    const t = r(0.03, 0.06);
    const h = r(0.17, 0.3);
    const c = choose([0x7a3b2a, 0x2f4a3c, 0x4a3b6a, 0x8a6a2a, 0x5a2a2a, 0x35506a, 0x9a7a3a, 0x3a3a3a], R);
    const lean = R() < 0.1 ? 0.18 : 0;
    if (along === 'x') books.push({ p: [u + t / 2, y + h / 2, z], s: [t, h, r(0.14, 0.22)], r: [0, 0, lean], c });
    else books.push({ p: [z, y + h / 2, u + t / 2], s: [r(0.14, 0.22), h, t], r: [lean, 0, 0], c });
    u += t + r(0.004, 0.012);
  }
}

// A wall in two layers (clapboard outside, plaster inside) with rectangular holes.
// kind: 'back' runs along x at z0; 'west' and 'east' run along z.
function wall(g, kind, holes) {
  const { x0, x1, z0, z1, height: H } = LIBRARY;
  const a0 = kind === 'back' ? x0 : z0;
  const a1 = kind === 'back' ? x1 : z1;
  const outward = kind === 'east' ? 1 : -1;
  const fixed = kind === 'back' ? z0 : kind === 'west' ? x0 : x1;
  const layer = (off, thick, mat) => (u0, u1, y0, y1) => {
    if (u1 - u0 < 0.001 || y1 - y0 < 0.001) return;
    const c = fixed + outward * off;
    const m = (u0 + u1) / 2;
    const y = (y0 + y1) / 2;
    if (kind === 'back') box(g, u1 - u0, y1 - y0, thick, mat, [m, y, c]);
    else box(g, thick, y1 - y0, u1 - u0, mat, [c, y, m]);
  };
  const outer = layer(0.06, 0.12, MAT.clapboard);
  const inner = layer(-0.09, 0.12, cream);
  const sorted = [...holes].sort((a, b) => a.u0 - b.u0);
  const cut = (fn) => {
    let u = a0;
    for (const h of sorted) {
      fn(u, h.u0, 0, H);
      fn(h.u0, h.u1, 0, h.y0);
      fn(h.u0, h.u1, h.y1, H);
      u = h.u1;
    }
    fn(u, a1, 0, H);
  };
  cut(outer);
  cut(inner);
  // dark panelling up to the window sills inside
  const wainscot = (u0, u1) => {
    const c = fixed - outward * 0.2;
    const m = (u0 + u1) / 2;
    if (kind === 'back') box(g, u1 - u0, 1.0, 0.06, panel, [m, 0.5, c]);
    else box(g, 0.06, 1.0, u1 - u0, panel, [c, 0.5, m]);
    if (kind === 'back') rbox(g, u1 - u0, 0.08, 0.1, MAT.darkWood, [m, 1.03, c], [0, 0, 0], 0.02);
    else rbox(g, 0.1, 0.08, u1 - u0, MAT.darkWood, [c, 1.03, m], [0, 0, 0], 0.02);
  };
  let u = a0;
  for (const h of sorted) {
    wainscot(u, h.u0);
    u = h.u1;
  }
  wainscot(u, a1);
  // stone footing outside
  const sc = fixed + outward * 0.12;
  if (kind === 'back') box(g, a1 - a0 + 0.3, 0.5, 0.2, stoneMat, [(a0 + a1) / 2, 0.2, sc]);
  else box(g, 0.2, 0.5, a1 - a0, stoneMat, [sc, 0.2, (a0 + a1) / 2]);
  // a plate along the top
  if (kind === 'back') rbox(g, a1 - a0 + 0.3, 0.26, 0.4, MAT.darkWood, [(a0 + a1) / 2, H + 0.05, fixed], [0, 0, 0], 0.03);
  else rbox(g, 0.4, 0.26, a1 - a0 + 0.1, MAT.darkWood, [fixed, H + 0.05, (a0 + a1) / 2], [0, 0, 0], 0.03);
}

function windowFrame(g, anim, kind, h) {
  const { x0, x1, z0 } = LIBRARY;
  const fixed = kind === 'back' ? z0 : kind === 'west' ? x0 : x1;
  const w = h.u1 - h.u0;
  const ht = h.y1 - h.y0;
  const mid = (h.u0 + h.u1) / 2;
  const ym = (h.y0 + h.y1) / 2;
  const win = group(g, kind === 'back' ? [mid, ym, fixed] : [fixed, ym, mid], kind === 'back' ? 0 : Math.PI / 2);
  const pane = new THREE.MeshStandardMaterial({ color: 0x4a6068, emissive: 0xffc070, emissiveIntensity: 0.2, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  anim.panes.push(pane);
  add(win, new THREE.PlaneGeometry(w, ht), pane, [0, 0, 0], [0, 0, 0], false);
  // frame, mullions and a little arch of glass bars
  for (const sx of [-1, 1]) rbox(win, 0.12, ht + 0.12, 0.3, MAT.clapboard, [sx * (w / 2 + 0.02), 0, 0], [0, 0, 0], 0.02);
  for (const sy of [-1, 1]) rbox(win, w + 0.16, 0.12, 0.3, MAT.clapboard, [0, sy * (ht / 2 + 0.02), 0], [0, 0, 0], 0.02);
  const cols = Math.max(2, Math.round(w / 1.0));
  for (let i = 1; i < cols; i += 1) rbox(win, 0.06, ht, 0.1, MAT.clapboard, [-w / 2 + (w * i) / cols, 0, 0], [0, 0, 0], 0.01);
  for (const f of [0.34, 0.67]) rbox(win, w, 0.06, 0.1, MAT.clapboard, [0, -ht / 2 + ht * f, 0], [0, 0, 0], 0.01);
  // sill, and a stone sill outside
  rbox(win, w + 0.4, 0.1, 0.52, MAT.darkWood, [0, -ht / 2 - 0.08, 0.08], [0, 0, 0], 0.02);
  // curtains tied back at each side
  for (const sx of [-1, 1]) {
    const c = add(win, new THREE.PlaneGeometry(0.42, ht + 0.3, 6, 1), forest, [sx * (w / 2 + 0.2), 0.1, 0.2], [0, 0, 0], false);
    c.material.side = THREE.DoubleSide;
  }
  rbox(win, w + 0.7, 0.05, 0.06, MAT.brass, [0, ht / 2 + 0.2, 0.22], [0, 0, 0], 0.01);
}

function bookcase(g, boards, books, cx, cz, w, top, facing) {
  // facing 'z': against the back wall, books face +z. 'x+': against west wall facing +x, 'x-': east wall facing -x
  const d = 0.55;
  const put = (u, y, su, sy, sd) => {
    if (facing === 'z') boards.push({ p: [cx + u, y, cz], s: [su, sy, sd] });
    else boards.push({ p: [cx, y, cz + u], s: [sd, sy, su] });
  };
  put(0, top, w + 0.1, 0.1, d + 0.05);
  put(0, 0.1, w, 0.2, d);
  for (const s of [-1, 1]) put((s * w) / 2, top / 2, 0.08, top, d);
  boards.push(facing === 'z' ? { p: [cx, top / 2, cz - d / 2 + 0.02], s: [w, top, 0.04] } : { p: [cx + (facing === 'x+' ? -d / 2 + 0.02 : d / 2 - 0.02), top / 2, cz], s: [0.04, top, w] });
  const rows = Math.floor((top - 0.3) / 0.46);
  for (let k = 1; k <= rows; k += 1) {
    const y = 0.22 + k * 0.46;
    put(0, y, w - 0.08, 0.045, d - 0.04);
    if (facing === 'z') booksOn(books, cx - w / 2 + 0.08, cx + w / 2 - 0.08, y + 0.022, cz + 0.02, 'x');
    else booksOn(books, cz - w / 2 + 0.08, cz + w / 2 - 0.08, y + 0.022, cx + (facing === 'x+' ? 0.02 : -0.02), 'z');
  }
}

function interior(g, anim) {
  const { x0, x1, z0, z1, height: H } = LIBRARY;
  const cx = (x0 + x1) / 2;
  const boards = [];
  const books = [];
  const bz = z0 + 0.5;

  // floor: warm boards with an inlaid border
  box(g, x1 - x0 + 0.1, 0.2, z1 - z0 + 0.1, floorWood.clone(), [cx, -0.09, (z0 + z1) / 2]);
  const floor = g.children[g.children.length - 1];
  floor.material.map = TEX.planks.clone();
  floor.material.map.repeat.set(3.4, 3);
  floor.material.map.needsUpdate = true;

  // shelves: back wall between the windows, and the ends of the side walls
  bookcase(g, boards, books, cx, bz, 2.1, 3.7, 'z');
  bookcase(g, boards, books, x0 + 0.5, z1 - 1.45, 2.3, 3.6, 'x+');
  bookcase(g, boards, books, x1 - 0.5, z1 - 1.3, 2.0, 3.6, 'x-');
  bookcase(g, boards, books, x1 - 0.5, z0 + 1.0, 1.4, 3.6, 'x-');
  bookcase(g, boards, books, x0 + 0.5, z0 + 0.95, 1.3, 3.6, 'x+');
  instances(g, new THREE.BoxGeometry(1, 1, 1), std(0x5b4230, { map: TEX.wood, rough: 0.6 }), boards);
  instances(g, new THREE.BoxGeometry(1, 1, 1), std(0xffffff, { map: TEX.spine, rough: 0.7 }), books, { shadow: false });

  // a rolling ladder on a brass rail along the back bookcase
  rbox(g, 2.5, 0.05, 0.05, MAT.brass, [cx, 3.45, bz + 0.34], [0, 0, 0], 0.01);
  const ladder = group(g, [cx + 0.7, 0, bz + 0.45], 0);
  for (const sx of [-0.22, 0.22]) rbox(ladder, 0.05, 3.5, 0.05, MAT.darkWood, [sx, 1.7, 0.18], [-0.12, 0, 0], 0.01);
  for (let k = 0; k < 8; k += 1) rbox(ladder, 0.5, 0.04, 0.07, MAT.darkWood, [0, 0.3 + k * 0.42, 0.18 - k * 0.0145], [0, 0, 0], 0.01);

  // window seat under the big west window, with cushions
  const wz = -4.6;
  rbox(g, 0.7, 0.45, 4.3, MAT.darkWood, [x0 + 0.5, 0.25, wz], [0, 0, 0], 0.03);
  rbox(g, 0.64, 0.14, 4.1, velvet, [x0 + 0.5, 0.55, wz], [0, 0, 0], 0.06);
  for (const dz of [-1.5, -0.2, 1.4]) rbox(g, 0.28, 0.4, 0.5, std(choose([0xc9a15a, 0x2f5a46, 0xe3d3b0], R), { map: TEX.weave, rough: 0.9 }), [x0 + 0.38, 0.8, wz + dz], [0.1, 0.2, 0.3], 0.1);
  // another seat in the left back window
  rbox(g, 3.3, 0.42, 0.6, MAT.darkWood, [-33.4, 0.23, z0 + 0.5], [0, 0, 0], 0.03);
  rbox(g, 3.1, 0.14, 0.55, forest, [-33.4, 0.51, z0 + 0.5], [0, 0, 0], 0.06);

  // the stone hearth on the east wall
  const hz = -4.2;
  box(g, 0.8, 3.2, 3.3, stoneMat, [x1 - 0.55, 1.6, hz]);
  rbox(g, 1.0, 0.16, 3.6, MAT.darkWood, [x1 - 0.55, 3.25, hz], [0, 0, 0], 0.03);
  box(g, 0.2, 1.2, 1.6, std(0x120d0a, { rough: 1 }), [x1 - 0.96, 0.75, hz]);
  const ember = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 1.9, 0.5) });
  for (const [dz, s] of [[-0.35, 0.7], [0, 1], [0.35, 0.75]]) {
    const f = add(g, new THREE.ConeGeometry(0.17 * s, 0.6 * s, 6), ember, [x1 - 1.0, 0.45 + 0.3 * s, hz + dz], [0, 0, 0], false);
    anim.updates.push((t) => f.scale.set(1, 1 + Math.sin(t * 9 + dz * 7) * 0.12 + Math.sin(t * 17 + dz) * 0.06, 1));
  }
  cyl(g, 0.09, 0.09, 1.2, std(0x241b14, { rough: 1 }), [x1 - 1.0, 0.18, hz], [Math.PI / 2, 0, 0]);
  glow(g, 2.6, [x1 - 1.4, 0.8, hz], 0xff9a4a, 0.5);
  rbox(g, 0.5, 0.3, 1.3, MAT.stone, [x1 - 1.35, 0.15, hz], [0, 0, 0], 0.03); // hearthstone lip
  // mantel things: clock, candles, a small globe
  box(g, 0.14, 0.42, 0.34, MAT.darkWood, [x1 - 0.75, 3.5, hz]);
  ball(g, 0.1, std(0xe8d6ae), [x1 - 0.7, 3.5, hz]);
  g.add(candle(g, [x1 - 0.75, 3.33, hz - 1.0], { height: 0.3, lit: false }).group);
  g.add(candle(g, [x1 - 0.75, 3.33, hz + 1.0], { height: 0.36, lit: false }).group);
  // a framed painting above it
  rbox(g, 0.08, 1.0, 1.5, MAT.brass, [x1 - 0.3, 3.9, hz], [0, 0, 0], 0.02);
  box(g, 0.05, 0.84, 1.34, std(0x4a6a4a, { rough: 0.9 }), [x1 - 0.34, 3.9, hz]);

  // two armchairs by the fire, a low table between
  const rug = add(g, new THREE.PlaneGeometry(4.4, 3.4), std(0x7a3b3a, { map: TEX.weave, rough: 0.95 }), [x1 - 2.8, 0.025, hz], [-Math.PI / 2, 0, 0], false);
  rug.receiveShadow = true;
  for (const dz of [-1.25, 1.25]) {
    const ch = group(g, [x1 - 2.6, 0, hz + dz], dz < 0 ? Math.PI / 2 + 0.3 : Math.PI / 2 - 0.3);
    rbox(ch, 0.95, 0.4, 0.9, velvet, [0, 0.34, 0], [0, 0, 0], 0.1);
    rbox(ch, 0.95, 0.8, 0.2, velvet, [0, 0.8, -0.42], [-0.1, 0, 0], 0.1);
    for (const sx of [-0.5, 0.5]) rbox(ch, 0.14, 0.34, 0.8, velvet, [sx, 0.62, 0], [0, 0, 0], 0.06);
    for (const px of [-0.4, 0.4]) for (const pz of [-0.36, 0.36]) cyl(ch, 0.04, 0.05, 0.16, MAT.darkWood, [px, 0.08, pz], [0, 0, 0], 8);
  }
  cyl(g, 0.45, 0.45, 0.06, MAT.darkWood, [x1 - 2.6, 0.5, hz], [0, 0, 0], 20);
  cyl(g, 0.06, 0.08, 0.5, MAT.darkWood, [x1 - 2.6, 0.25, hz], [0, 0, 0], 10);
  g.add(candle(g, [x1 - 2.6, 0.53, hz], { height: 0.2, lit: false }).group);

  // the long reading table, with green-shaded lamps, chairs and books left out
  const tx = -31.0;
  const tz = -3.4;
  box(g, 3.8, 0.1, 1.3, MAT.wood, [tx, 0.82, tz]);
  box(g, 3.5, 0.18, 1.1, MAT.darkWood, [tx, 0.72, tz]);
  for (const dx of [-1.7, 1.7]) for (const dz of [-0.5, 0.5]) cyl(g, 0.07, 0.08, 0.74, MAT.darkWood, [tx + dx, 0.37, tz + dz], [0, 0, 0], 10);
  const rail = [];
  for (const [dx, dz, ry] of [[-1.1, 1.0, Math.PI], [0, 1.0, Math.PI], [1.1, 1.0, Math.PI], [-1.1, -1.0, 0], [0, -1.0, 0], [1.1, -1.0, 0]]) {
    rail.push({ p: [tx + dx, 0.46, tz + dz], s: [0.46, 0.06, 0.46], r: [0, ry, 0] });
    rail.push({ p: [tx + dx, 0.78, tz + dz + (dz > 0 ? 0.2 : -0.2)], s: [0.46, 0.6, 0.06], r: [0, ry, 0] });
    for (const lx of [-0.18, 0.18]) for (const lz of [-0.18, 0.18]) rail.push({ p: [tx + dx + lx, 0.22, tz + dz + lz], s: [0.05, 0.44, 0.05], r: [0, 0, 0] });
  }
  instances(g, new THREE.BoxGeometry(1, 1, 1), std(0x6b4f38, { map: TEX.wood, rough: 0.7 }), rail);
  const shade = std(0x1f6b45, { rough: 0.4, metal: 0.1, side: THREE.DoubleSide });
  for (const dx of [-1.0, 1.0]) {
    cyl(g, 0.02, 0.02, 0.34, MAT.brass, [tx + dx, 1.04, tz], [0, 0, 0], 8);
    cyl(g, 0.08, 0.16, 0.16, shade, [tx + dx, 1.28, tz], [0, 0, 0], 14);
    ball(g, 0.05, new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 1.6) }), [tx + dx, 1.2, tz]);
    glow(g, 0.8, [tx + dx, 1.2, tz], 0xffd9a0, 0.4);
  }
  for (const [dx, dz, ry] of [[-0.4, 0.2, 0.3], [0.2, -0.25, -0.2], [0.6, 0.3, 0.5], [-1.5, -0.2, 0.1]]) {
    rbox(g, 0.34, 0.05, 0.26, std(choose([0x8a3a2a, 0x2f4a3c, 0x4a3b6a, 0x9a7a3a], R), { rough: 0.7 }), [tx + dx, 0.9, tz + dz], [0, ry, 0], 0.01);
  }
  add(g, new THREE.PlaneGeometry(0.5, 0.36), MAT.paper, [tx - 0.9, 0.88, tz + 0.1], [-Math.PI / 2, 0, 0.3], false);

  // chandelier over the table
  cyl(g, 0.02, 0.02, 1.0, MAT.iron, [tx, H + 0.1, tz], [0, 0, 0], 8);
  torus(g, 0.55, 0.03, MAT.iron, [tx, 3.55, tz], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    g.add(candle(g, [tx + Math.cos(a) * 0.55, 3.55, tz + Math.sin(a) * 0.55], { height: 0.12, lit: false }).group);
    ball(g, 0.035, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3, 1.2) }), [tx + Math.cos(a) * 0.55, 3.78, tz + Math.sin(a) * 0.55], [0.8, 1.7, 0.8], 8);
  }
  glow(g, 2.2, [tx, 3.7, tz], 0xffd9a0, 0.34);

  // reading table rug
  const rug2 = add(g, new THREE.PlaneGeometry(5.0, 3.0), std(0x3f5a4a, { map: TEX.weave, rough: 0.95 }), [tx, 0.022, tz], [-Math.PI / 2, 0, 0], false);
  rug2.receiveShadow = true;

  // circulation desk with a brass bell, a stamp and a globe, by the front-left
  const dx0 = x0 + 2.0;
  const dz0 = z1 - 1.0;
  rbox(g, 2.2, 1.0, 0.7, MAT.darkWood, [dx0, 0.5, dz0], [0, 0, 0], 0.03);
  rbox(g, 2.4, 0.1, 0.9, MAT.wood, [dx0, 1.03, dz0], [0, 0, 0], 0.03);
  const bell = add(g, new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.brass, [dx0 - 0.7, 1.08, dz0]);
  bell.castShadow = true;
  cyl(g, 0.03, 0.03, 0.04, MAT.brass, [dx0 - 0.7, 1.2, dz0], [0, 0, 0], 8);
  cyl(g, 0.05, 0.08, 0.34, MAT.brass, [dx0 + 0.55, 1.25, dz0], [0, 0, 0], 10);
  ball(g, 0.22, std(0x3f6a8a, { rough: 0.45, metal: 0.15 }), [dx0 + 0.55, 1.62, dz0], [1, 1.05, 1], 18);
  torus(g, 0.25, 0.015, MAT.brass, [dx0 + 0.55, 1.62, dz0], [0.4, 0, 0.3]);

  // a stool and a stack of books for the high shelves, potted plants in corners
  cyl(g, 0.22, 0.24, 0.05, MAT.wood, [x1 - 0.9, 0.5, z1 - 0.6], [0, 0, 0], 14);
  for (const a of [0, 2.1, 4.2]) cyl(g, 0.025, 0.03, 0.5, MAT.darkWood, [x1 - 0.9 + Math.cos(a) * 0.17, 0.25, z1 - 0.6 + Math.sin(a) * 0.17], [0, 0, 0], 6);
  for (const [px, pz, s] of [[x0 + 0.9, z1 - 0.4, 1], [x1 - 0.8, z0 + 0.9, 1.2], [-28.6, z0 + 0.7, 0.9]]) {
    cyl(g, 0.22 * s, 0.17 * s, 0.4 * s, MAT.terracotta, [px, 0.2 * s, pz], [0, 0, 0], 12);
    const leaves = [];
    for (let i = 0; i < 26; i += 1) leaves.push({ p: [px + r(-0.18, 0.18) * s, (0.5 + r(0, 0.9)) * s, pz + r(-0.18, 0.18) * s], s: r(0.1, 0.19) * s, r: [r(0, 3), r(0, 3), 0], c: choose([0x3f6a3a, 0x4f7a34, 0x2f5a2c], R) });
    instances(g, new THREE.IcosahedronGeometry(1, 0), std(0xffffff, { rough: 0.8, flatShading: true }), leaves);
  }

  // framed pictures between the windows, wall sconces with a glow
  rbox(g, 1.1, 0.8, 0.06, MAT.brass, [-34.9 + 0.0, 3.9, z0 + 0.22], [0, 0, 0], 0.02);
  box(g, 0.96, 0.66, 0.04, std(0x6a5a8a, { rough: 0.9 }), [-34.9, 3.9, z0 + 0.25]);
  rbox(g, 1.0, 0.8, 0.06, MAT.brass, [-26.5 - 0.2, 3.9, z0 + 0.22], [0, 0, 0], 0.02);
  box(g, 0.86, 0.66, 0.04, std(0x8a6a4a, { rough: 0.9 }), [-26.7, 3.9, z0 + 0.25]);
  for (const [sx, sz] of [[-29.6, z0 + 0.3], [-31.8, z0 + 0.3]]) {
    rbox(g, 0.12, 0.3, 0.14, MAT.brass, [sx, 2.4, sz], [0, 0, 0], 0.02);
    ball(g, 0.06, new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 1.2) }), [sx, 2.6, sz + 0.05], [0.8, 1.5, 0.8], 8);
    glow(g, 0.9, [sx, 2.6, sz + 0.06], 0xffc070, 0.4);
  }

  // ceiling beams, front to back
  for (const x of [-34.6, -32.2, -29.8, -27.4, -26.0]) rbox(g, 0.24, 0.3, z1 - z0 + 0.5, MAT.darkWood, [x, H - 0.1, (z0 + z1) / 2], [0, 0, 0], 0.03);

  // one warm light for the whole room, dimmed with the others
  const light = new THREE.PointLight(0xffb870, 8, 13, 1.6);
  light.position.set(cx, 3.2, -3.2);
  g.add(light);
  anim.lamps.push({ light, base: 8 });
}

export function buildPublicLibrary(scene, anim, snowables) {
  const { x0, x1, z0, z1, height: H, rise } = LIBRARY;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const g = group(scene);

  // walls: big windows on every side but the open front
  const backHoles = [{ u0: -34.9, u1: -31.9, y0: 0.95, y1: 3.75 }, { u0: -29.5, u1: -26.5, y0: 0.95, y1: 3.75 }];
  const westHoles = [{ u0: -6.9, u1: -2.3, y0: 0.95, y1: 3.8 }];
  const eastHoles = [{ u0: -7.6, u1: -6.5, y0: 1.2, y1: 3.5 }, { u0: -1.9, u1: -0.8, y0: 1.2, y1: 3.5 }];
  wall(g, 'back', backHoles);
  wall(g, 'west', westHoles);
  wall(g, 'east', eastHoles);
  backHoles.forEach((h) => windowFrame(g, anim, 'back', h));
  westHoles.forEach((h) => windowFrame(g, anim, 'west', h));
  eastHoles.forEach((h) => windowFrame(g, anim, 'east', h));

  // posts at the open front, a stone footing, and a low sill rail
  for (const x of [x0 + 0.1, x1 - 0.1]) rbox(g, 0.3, H + 0.3, 0.34, MAT.darkWood, [x, (H + 0.3) / 2, z1 - 0.1], [0, 0, 0], 0.03);
  rbox(g, x1 - x0 + 0.4, 0.34, 0.4, MAT.darkWood, [cx, H + 0.05, z1 - 0.1], [0, 0, 0], 0.03);
  box(g, x1 - x0 + 0.5, 0.3, 0.3, stoneMat, [cx, -0.05, z1 + 0.12]);

  // roof: the back slope only, like the cottage, with front rafters to suggest the rest
  const run = cz - z0;
  const slope = Math.atan2(rise, run);
  const over = 0.6;
  const len = Math.hypot(run + over, rise + over * Math.tan(slope)) + 0.1;
  const roof = rbox(g, x1 - x0 + 1.2, 0.18, len, MAT.shingles, [cx, H + rise / 2 - (over * Math.tan(slope)) / 2 + 0.05, (z0 - over + cz) / 2], [-slope, 0, 0], 0.03);
  snowables.roofs.push({ pos: roof.position.clone().add(new THREE.Vector3(0, 0.13, 0.04)), rot: roof.rotation.clone(), size: [x1 - x0 + 1.2, len] });
  rbox(g, x1 - x0 + 1.3, 0.22, 0.3, MAT.darkWood, [cx, H + rise + 0.08, cz], [0, 0, 0], 0.03);
  for (const x of [x0, cx, x1]) rbox(g, 0.18, 0.18, run + 0.1, MAT.darkWood, [x, H + rise / 2 + 0.02, cz + run / 2], [slope, 0, 0], 0.02);
  const shape = new THREE.Shape();
  shape.moveTo(z0, 0);
  shape.lineTo(z1, 0);
  shape.lineTo(cz, rise);
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false });
  for (const x of [x0 - 0.15, x1 + 0.15]) {
    const gab = add(g, gableGeo, MAT.clapboard, [x + 0.15, H, 0], [0, -Math.PI / 2, 0]);
    gab.position.x = x + 0.15;
  }
  // a round attic window in each gable
  for (const x of [x0 - 0.17, x1 + 0.17]) {
    torus(g, 0.38, 0.05, MAT.darkWood, [x, H + 0.95, cz], [0, Math.PI / 2, 0]);
    add(g, new THREE.CircleGeometry(0.34, 18), new THREE.MeshStandardMaterial({ color: 0x4a6068, emissive: 0xffc070, emissiveIntensity: 0.2, roughness: 0.1, side: THREE.DoubleSide }), [x, H + 0.95, cz], [0, Math.PI / 2, 0], false);
  }

  // the chimney, up the east end
  const chimney = rbox(g, 1.1, H + rise + 1.6, 3.5, stoneMat, [x1 + 0.45, (H + rise + 1.6) / 2 - 0.1, -4.2], [0, 0, 0], 0.04);
  rbox(g, 1.3, 0.2, 3.7, MAT.rock, [x1 + 0.45, H + rise + 1.5, -4.2], [0, 0, 0], 0.03);
  const puffs = [];
  for (let i = 0; i < 8; i += 1) {
    const puff = ball(g, 0.3, new THREE.MeshBasicMaterial({ color: 0xcfc8c0, transparent: true, opacity: 0.2, depthWrite: false }), [x1 + 0.45, H + rise + 1.7, -4.2], null, 10);
    puff.castShadow = false;
    puff.receiveShadow = false;
    puffs.push(puff);
  }
  anim.updates.push((t, dt, weather) => {
    const drift = Math.min(1, (weather?.wind ?? 10) / 45);
    puffs.forEach((puff, i) => {
      const age = (t * 0.12 + i / puffs.length) % 1;
      puff.position.set(x1 + 0.45 + age * age * 6 * drift + Math.sin(t + i) * 0.12, H + rise + 1.7 + age * (3 - drift * 2), -4.2);
      puff.scale.setScalar(0.5 + age * 1.6);
      puff.material.opacity = 0.24 * (1 - age);
    });
  });
  void chimney;

  // the sign over the open front, two lanterns, and a stone step
  const board = add(g, new THREE.PlaneGeometry(3.0, 0.75), std(0xffffff, { map: signTexture(), rough: 0.8 }), [cx, H + 0.62, z1 + 0.1], [0, 0, 0], false);
  board.castShadow = false;
  for (const x of [x0 - 0.6, x1 + 0.6]) {
    const post = group(g, [x, 0, z1 + 1.2]);
    cyl(post, 0.06, 0.08, 2.1, MAT.iron, [0, 1.05, 0], [0, 0, 0], 10);
    rbox(post, 0.22, 0.3, 0.22, MAT.iron, [0, 2.25, 0], [0, 0, 0], 0.02);
    const flame = box(post, 0.13, 0.18, 0.2, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2, 0.9) }), [0, 2.23, 0]);
    flame.castShadow = false;
    glow(post, 0.9, [0, 2.22, 0], 0xffb866, 0.4);
  }
  box(g, 5.0, 0.16, 1.2, stoneMat, [cx - 0.5, 0.0, z1 + 0.7]);

  interior(g, anim);
  g.name = 'library';
  return g;
}
