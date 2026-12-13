// The house he builds himself: blueprints, new walls, doors, and a kitchen and bathroom extension.
// Everything is drawn from `reno = { stage, progress, doneAt }`, so the house changes as he works.
import { THREE, MAT, TEX, std, add, rbox, cyl, ball, torus, group, canvasTexture } from './kit.js';
import { RENO_STAGES } from './growth.js';

const clamp = (v) => Math.max(0, Math.min(1, v));
const range = (f, i, n) => clamp(f * n - i); // the i-th of n equal slices of f

// ---------------------------------------------------------------- materials
const pine = () => std(0xffe0a8, { map: TEX.planks, rough: 0.9 });
const MATS = {};
const cached = (key, make) => (MATS[key] ??= make());
const lumber = () => cached('lumber', pine);
const raw = () => cached('raw', () => std(0xe6e1d2, { map: TEX.plaster, rough: 1 }));
const paintOf = (hex) => cached(`p${hex}`, () => std(hex, { map: TEX.plaster, rough: 0.92 }));
const trim = () => cached('trim', () => std(0xf1ead8, { rough: 0.6 }));
const white = () => cached('white', () => new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.3, emissive: 0x1a1a18 }));
const chrome = () => cached('chrome', () => new THREE.MeshStandardMaterial({ color: 0xcfd4d8, roughness: 0.25, metalness: 1, envMapIntensity: 6 }));
const glassMat = () => cached('glass', () => new THREE.MeshStandardMaterial({ color: 0x8fb4c4, roughness: 0.05, transparent: true, opacity: 0.3, envMapIntensity: 4, side: THREE.DoubleSide, depthWrite: false }));

const ROOMS = {
  library: 0x35503f, bedroom: 0xd9c3a3, workshop: 0x5f6d78, kitchen: 0xe3c566, bathroom: 0x9cc3c9,
};
const T = 0.2; // wall thickness
const SP = 0.62; // stud spacing

// A wall, built in its own frame: x is across the wall, z runs along it (u).
const WALLS = [
  { id: 'w1', origin: [-9.12, 0], rot: 0, u0: -7.96, u1: -0.3, H: 5.0, A: 'bedroom', B: 'library', ops: [{ u0: -2.41, u1: -1.11, y0: 0, y1: 3.2, kind: 'door', swing: 1, sign: ['Bedroom', 'Library'] }] },
  { id: 'w2', origin: [-4.45, 0], rot: 0, u0: -7.96, u1: -0.3, H: 5.0, A: 'workshop', B: 'bedroom', ops: [{ u0: -2.57, u1: -1.27, y0: 0, y1: 3.2, kind: 'door', swing: -1, sign: ['Workshop', 'Bedroom'] }] },
  { id: 'div', origin: [-17.4, 0], rot: 0, u0: -7.96, u1: -0.3, H: 4.6, A: 'kitchen', B: 'bathroom', ops: [{ u0: -3.25, u1: -1.95, y0: 0, y1: 3.1, kind: 'door', swing: 1, sign: ['Kitchen', 'Bathroom'] }] },
  { id: 'end', origin: [-20.1, 0], rot: 0, u0: -7.96, u1: -0.3, H: 4.6, A: 'bathroom', B: null, outside: 'B', ops: [{ u0: -6.7, u1: -5.4, y0: 1.7, y1: 3.4, kind: 'window' }] },
  { id: 'back', origin: [-20.1, -8.1], rot: Math.PI / 2, u0: 0.1, u1: 6.0, H: 4.6, A: null, B: 'inside', outside: 'A', ops: [{ u0: 3.95, u1: 5.35, y0: 1.55, y1: 3.3, kind: 'window' }] },
];
const OLD_ARCH = { u0: -3.3, u1: -1.9, y1: 3.2 }; // the doorway cut through the old library wall (x = -14.1)

function dispose(root) {
  root.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      if (o.userData.ownMaterial) o.material.dispose();
    } else if (o.isSprite) o.material.dispose();
  });
  root.clear();
}

const part = (parent, w, h, d, material, [x, y, z], rot) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  if (rot) m.rotation.set(...rot);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

const nameTex = (text) => canvasTexture(256, 72, (c) => {
  c.fillStyle = '#2a1d10'; c.fillRect(0, 0, 256, 72);
  c.strokeStyle = '#c9a455'; c.lineWidth = 4; c.strokeRect(5, 5, 246, 62);
  c.fillStyle = '#e8c878'; c.font = 'italic 36px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, 128, 38);
});

// ------------------------------------------------------------------ one wall
function buildWall(parent, w, lv) {
  const g = group(parent, [w.origin[0], 0, w.origin[1]], w.rot);
  const { u0, u1, H } = w;
  const inOpening = (u) => w.ops.some((o) => u > o.u0 - 0.08 && u < o.u1 + 0.08);

  // bottom and top plates
  const plateAt = (a, b, y0, y1, mat) => {
    if (b - a < 0.05) return;
    part(g, T, y1 - y0, b - a, mat, [0, (y0 + y1) / 2, (a + b) / 2]);
  };
  const limit = u0 + lv.plates * (u1 - u0);
  let cursor = u0;
  const doors = w.ops.filter((o) => o.y0 === 0).sort((a, b) => a.u0 - b.u0);
  for (const o of [...doors, { u0: u1, u1: u1 }]) {
    plateAt(cursor, Math.min(o.u0, limit), 0.0, 0.12, lumber());
    cursor = o.u1;
  }
  if (lv.studs > 0.7) plateAt(u0, u0 + clamp((lv.studs - 0.7) / 0.3) * (u1 - u0), H - 0.12, H, lumber());

  // studs
  const studs = [];
  for (let u = u0 + 0.06; u <= u1 - 0.05; u += SP) if (!inOpening(u)) studs.push({ u, y0: 0.12, y1: H - 0.12, s: 0.1 });
  for (const o of w.ops) {
    studs.push({ u: o.u0 - 0.06, y0: 0.12, y1: H - 0.12, s: 0.1 }, { u: o.u1 + 0.06, y0: 0.12, y1: H - 0.12, s: 0.1 });
    studs.push({ u: (o.u0 + o.u1) / 2, y0: o.y1, y1: o.y1 + 0.3, s: o.u1 - o.u0 + 0.14 });
    for (let u = o.u0 + 0.25; u < o.u1; u += SP) studs.push({ u, y0: o.y1 + 0.3, y1: H - 0.12, s: 0.1 });
    if (o.y0 > 0) {
      studs.push({ u: (o.u0 + o.u1) / 2, y0: o.y0 - 0.12, y1: o.y0, s: o.u1 - o.u0 + 0.14 });
      for (let u = o.u0 + 0.25; u < o.u1; u += SP) studs.push({ u, y0: 0.12, y1: o.y0 - 0.12, s: 0.1 });
    }
  }
  studs.sort((a, b) => a.u - b.u);
  studs.slice(0, Math.ceil(lv.studs * studs.length - 1e-9)).forEach((s) => part(g, T, s.y1 - s.y0, s.s, lumber(), [0, (s.y0 + s.y1) / 2, s.u]));

  // wallboard and paint, side by side in order A then B, and siding on the outside
  const faces = [['A', 1, w.A], ['B', -1, w.B]].filter(([, , room]) => room);
  const chunk = 1.22;
  const chunks = [];
  for (let a = u0; a < u1 - 0.01; a += chunk) chunks.push([a, Math.min(u1, a + chunk)]);
  faces.forEach(([side, dir, room], fi) => {
    const nShown = Math.ceil(range(lv.dry, fi, faces.length) * chunks.length - 1e-9);
    const nPainted = Math.ceil(range(lv.paint, fi, faces.length) * chunks.length - 1e-9);
    chunks.slice(0, nShown).forEach(([a, b], ci) => {
      const painted = ci < nPainted;
      const mat = painted ? paintOf(room === 'inside' ? ROOMS.kitchen : ROOMS[room]) : raw();
      const x = dir * (T / 2 + 0.016);
      // pieces of this chunk, minus the openings
      const pieces = [];
      let from = a;
      for (const o of w.ops.filter((q) => q.u1 > a && q.u0 < b).sort((p, q) => p.u0 - q.u0)) {
        if (o.u0 > from) pieces.push([from, Math.min(o.u0, b), 0, H]);
        const ca = Math.max(o.u0, a), cb = Math.min(o.u1, b);
        pieces.push([ca, cb, o.y1, H]);
        if (o.y0 > 0) pieces.push([ca, cb, 0, o.y0]);
        from = Math.max(from, o.u1);
      }
      if (from < b) pieces.push([from, b, 0, H]);
      for (const [pa, pb, y0, y1] of pieces) {
        if (pb - pa < 0.03) continue;
        part(g, 0.032, y1 - y0, pb - pa - 0.012, mat, [x, (y0 + y1) / 2, (pa + pb) / 2]);
        if (painted && y0 === 0) part(g, 0.05, 0.3, pb - pa - 0.012, std(0x4a3426, { map: TEX.wood, rough: 0.7 }), [dir * (T / 2 + 0.05), 0.15, (pa + pb) / 2]);
      }
    });
  });
  if (w.outside) {
    const dir = w.outside === 'A' ? 1 : -1;
    const n = Math.ceil(lv.siding * chunks.length - 1e-9);
    chunks.slice(0, n).forEach(([a, b]) => {
      for (let y = 0.17; y < H; y += 0.34) part(g, 0.05, 0.36, b - a - 0.01, MAT.clapboard, [dir * (T / 2 + 0.03), y, (a + b) / 2], [0, 0, 0]);
    });
  }

  // doors, windows and their trim
  w.ops.forEach((o, i) => {
    const f = range(lv.door, i, w.ops.length);
    if (f <= 0) return;
    const mid = (o.u0 + o.u1) / 2;
    const cw = T + 0.12;
    const frame = Math.min(1, f * 2);
    if (frame > 0.2) { part(g, cw, o.y1 - o.y0, 0.08, trim(), [0, (o.y0 + o.y1) / 2, o.u0 - 0.03]); }
    if (frame > 0.5) { part(g, cw, o.y1 - o.y0, 0.08, trim(), [0, (o.y0 + o.y1) / 2, o.u1 + 0.03]); }
    if (frame > 0.8) part(g, cw, 0.1, o.u1 - o.u0 + 0.16, trim(), [0, o.y1 + 0.02, mid]);
    if (o.kind === 'window') {
      if (f > 0.4) {
        part(g, cw, 0.09, o.u1 - o.u0 + 0.16, trim(), [0, o.y0 - 0.02, mid]);
        part(g, 0.04, 0.05, o.u1 - o.u0, trim(), [0, (o.y0 + o.y1) / 2, mid]).scale.set(1, (o.y1 - o.y0) / 0.05, 1);
        part(g, 0.04, o.y1 - o.y0, 0.05, trim(), [0, (o.y0 + o.y1) / 2, mid]);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(o.u1 - o.u0, o.y1 - o.y0), glassMat());
        pane.rotation.y = Math.PI / 2;
        pane.position.set(0, (o.y0 + o.y1) / 2, mid);
        g.add(pane);
      }
    } else if (f > 0.55) {
      const leaf = group(g, [0, 0, o.u0 + 0.02]);
      leaf.rotation.y = o.swing * 1.3 * clamp((f - 0.55) / 0.3);
      const width = o.u1 - o.u0 - 0.06;
      const door = std(0xa9764a, { map: TEX.wood, rough: 0.7 });
      part(leaf, 0.07, o.y1 - 0.05, width, door, [0, (o.y1 - 0.05) / 2, width / 2]);
      for (const y of [0.35, 0.8, 1.6, 2.4]) if (y < o.y1 - 0.4) part(leaf, 0.09, 0.05, width * 0.7, std(0x8a5a34, { map: TEX.wood, rough: 0.8 }), [0, y, width / 2]);
      ball(leaf, 0.05, MAT.brass, [o.swing * 0.06, 1.4, width - 0.12], undefined, 10);
    }
    // name plates over the doorway, once the paint is on
    if (o.sign && lv.paint > 0.5) {
      o.sign.forEach((label, k) => {
        if (!label) return;
        const dir = k === 0 ? 1 : -1;
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.27), new THREE.MeshStandardMaterial({ map: nameTex(label), roughness: 0.6, emissive: 0xffffff, emissiveMap: nameTex(label), emissiveIntensity: 0.25 }));
        sign.userData.ownMaterial = true;
        sign.rotation.y = dir * (Math.PI / 2);
        sign.position.set(dir * (T / 2 + 0.07), o.y1 + 0.36, mid);
        g.add(sign);
      });
    }
  });
  return g;
}

// ------------------------------------------------------------- the extension
const EXT = { x0: -20.1, x1: -14.1, z0: -8.1, z1: 0.05 };

function extension(parent, lv) {
  const g = group(parent);
  // piers and floor beams, then floor boards
  if (lv.floor > 0) {
    const stone = std(0x8e8b84, { map: TEX.stone, rough: 0.95, bump: 3 });
    const pierCount = Math.ceil(clamp(lv.floor * 2) * 8);
    for (let i = 0; i < pierCount; i += 1) {
      part(g, 0.45, 0.2, 0.45, stone, [EXT.x0 + 0.4 + (i % 4) * 1.75, 0.08, EXT.z0 + 0.5 + Math.floor(i / 4) * 7.2]);
    }
    const beams = Math.ceil(clamp(lv.floor * 2 - 0.4) * 14);
    for (let i = 0; i < beams; i += 1) part(g, 6.0, 0.14, 0.14, lumber(), [(EXT.x0 + EXT.x1) / 2, 0.07, EXT.z0 + 0.4 + i * 0.58]);
    const boards = Math.ceil(clamp(lv.floor * 2 - 1) * 14);
    for (let i = 0; i < boards; i += 1) part(g, 6.0, 0.05, 0.57, std(0xb98a5c, { map: TEX.planks, rough: 0.8 }), [(EXT.x0 + EXT.x1) / 2, 0.16, EXT.z0 + 0.4 + i * 0.58]);
  }
  // roof: rafters, boards, shingles
  if (lv.roof > 0) {
    const slope = -0.03;
    const cx = (EXT.x0 + EXT.x1) / 2 - 0.2;
    const rafters = Math.ceil(clamp(lv.roof / 0.4) * 13);
    for (let i = 0; i < rafters; i += 1) part(g, 6.6, 0.26, 0.14, lumber(), [cx, 4.71, EXT.z0 + 0.1 + i * 0.64], [0, 0, slope]);
    const boards = Math.ceil(clamp((lv.roof - 0.4) / 0.3) * 7);
    for (let i = 0; i < boards; i += 1) part(g, 6.7, 0.05, 0.58, std(0xcfa66e, { map: TEX.planks, rough: 0.9 }), [cx, 4.86, EXT.z0 - 0.2 + i * 0.6], [0, 0, slope]);
    const shingles = Math.ceil(clamp((lv.roof - 0.7) / 0.3) * 7);
    for (let i = 0; i < shingles; i += 1) part(g, 6.8, 0.07, 0.62, MAT.shingles, [cx, 4.93, EXT.z0 - 0.2 + i * 0.6], [0, 0, slope]);
  }
  return g;
}

// ------------------------------------------------------------ the fit-out
function fixtures(parent, f) {
  const g = group(parent);
  const items = [
    // kitchen
    () => { // fridge
      const fr = group(g, [-14.65, 0.16, -7.4]);
      part(fr, 0.85, 2.5, 0.8, std(0xb8d4c8, { rough: 0.3 }), [0, 1.25, 0]);
      part(fr, 0.8, 0.02, 0.02, std(0x7a8e86), [0, 1.62, 0.41]);
      part(fr, 0.05, 0.6, 0.05, chrome(), [-0.32, 1.9, 0.43]);
      part(fr, 0.05, 0.5, 0.05, chrome(), [-0.32, 1.1, 0.43]);
    },
    () => { // counter with sink
      const c = group(g, [-15.7, 0.16, -7.6]);
      part(c, 1.5, 0.95, 0.72, std(0xb08a5c, { map: TEX.wood, rough: 0.7 }), [0, 0.475, 0]);
      for (const x of [-0.37, 0.37]) part(c, 0.7, 0.8, 0.02, std(0x8a6a44, { map: TEX.wood, rough: 0.7 }), [x, 0.45, 0.37]);
      part(c, 1.58, 0.07, 0.78, std(0x3b3a38, { rough: 0.4 }), [0, 0.985, 0]);
      part(c, 0.6, 0.02, 0.42, chrome(), [0, 1.025, 0.02]);
      part(c, 0.58, 0.05, 0.4, std(0x1a1a1a, { rough: 0.3 }), [0, 1.0, 0.02]);
      cyl(c, 0.025, 0.025, 0.4, chrome(), [0, 1.2, -0.26], undefined, 8);
      part(c, 0.05, 0.05, 0.22, chrome(), [0, 1.4, -0.16]);
    },
    () => { // stove
      const s = group(g, [-16.9, 0.16, -7.55]);
      part(s, 0.8, 0.95, 0.7, std(0x2c2f33, { rough: 0.35 }), [0, 0.475, 0]);
      part(s, 0.8, 0.04, 0.7, std(0x1a1b1d, { rough: 0.3 }), [0, 0.97, 0]);
      for (const [x, z] of [[-0.2, -0.15], [0.2, -0.15], [-0.2, 0.17], [0.2, 0.17]]) cyl(s, 0.1, 0.1, 0.02, std(0x40262a, { rough: 0.5 }), [x, 1.0, z], undefined, 20);
      part(s, 0.6, 0.35, 0.02, std(0x15161a, { rough: 0.2 }), [0, 0.5, 0.36]);
      cyl(s, 0.4, 0.4, 0.04, chrome(), [0, 2.9, 0.0], undefined, 4).scale.set(1, 1, 0.8);
    },
    () => { // upper cabinets
      for (const [x, w] of [[-17.0, 0.8], [-15.0, 0.9]]) {
        part(g, w, 0.9, 0.42, std(0xb08a5c, { map: TEX.wood, rough: 0.7 }), [x, 3.5, -7.8]);
        ball(g, 0.03, MAT.brass, [x + w / 2 - 0.1, 3.3, -7.58], undefined, 8);
      }
    },
    () => { // kitchen table and two stools
      const t = group(g, [-15.8, 0.16, -4.3]);
      cyl(t, 0.55, 0.55, 0.06, std(0xc9a068, { map: TEX.wood, rough: 0.6 }), [0, 0.95, 0], undefined, 24);
      cyl(t, 0.06, 0.08, 0.92, MAT.darkWood, [0, 0.47, 0], undefined, 10);
      cyl(t, 0.3, 0.3, 0.04, MAT.darkWood, [0, 0.03, 0], undefined, 16);
      for (const a of [0.6, 3.7]) {
        const s = group(t, [Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85]);
        cyl(s, 0.22, 0.22, 0.06, std(0x7a2a24, { rough: 0.8 }), [0, 0.62, 0], undefined, 16);
        for (const [x, z] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) cyl(s, 0.02, 0.02, 0.6, MAT.darkWood, [x, 0.3, z], undefined, 6);
      }
      const bowl = cyl(t, 0.16, 0.1, 0.1, std(0xe9e2d0, { rough: 0.4 }), [0.1, 1.03, 0.05], undefined, 16);
      for (const [x, z] of [[0.06, 0.02], [0.14, 0.08], [0.1, 0.0]]) ball(t, 0.05, std(0xc9302c, { rough: 0.4 }), [x, 1.1, z], undefined, 10);
      void bowl;
    },
    // bathroom
    () => { // bathtub
      const b = group(g, [-18.95, 0.16, -7.55]);
      part(b, 2.0, 0.75, 0.82, white(), [0, 0.375, 0]);
      part(b, 1.82, 0.04, 0.64, std(0x7fb4c8, { rough: 0.05, transparent: true, opacity: 0.85, emissive: 0x143848 }), [0, 0.68, 0]);
      for (const x of [-0.85, 0.85]) cyl(b, 0.06, 0.05, 0.1, chrome(), [x, -0.0, 0.3], undefined, 8);
      cyl(b, 0.025, 0.025, 0.35, chrome(), [-0.88, 1.0, -0.38], undefined, 8);
      part(b, 0.05, 0.05, 0.22, chrome(), [-0.88, 1.17, -0.28]);
    },
    () => { // toilet
      const t = group(g, [-17.75, 0.16, -5.2], Math.PI / 2);
      cyl(t, 0.2, 0.17, 0.4, white(), [0, 0.2, 0.05], undefined, 18);
      ball(t, 0.22, white(), [0, 0.44, 0.1], [1, 0.5, 1.15], 18);
      part(t, 0.4, 0.55, 0.17, white(), [0, 0.7, -0.22]);
      cyl(t, 0.02, 0.02, 0.07, chrome(), [0.12, 1.0, -0.22], undefined, 8);
    },
    () => { // basin and mirror
      const wash = group(g, [-19.55, 0.16, -3.4], Math.PI / 2);
      cyl(wash, 0.1, 0.13, 0.78, white(), [0, 0.39, 0], undefined, 14);
      ball(wash, 0.27, white(), [0, 0.88, 0], [1.2, 0.45, 0.9], 20);
      cyl(wash, 0.02, 0.02, 0.2, chrome(), [0, 1.02, -0.13], undefined, 8);
      const mirror = group(g, [-20.0, 2.4, -3.4], Math.PI / 2);
      part(mirror, 0.75, 1.0, 0.05, MAT.darkWood, [0, 0, 0]);
      part(mirror, 0.62, 0.88, 0.02, std(0xdfe9ee, { rough: 0.05, metal: 1, envMapIntensity: 6 }), [0, 0, 0.03]);
    },
  ];
  items.slice(0, Math.ceil(f * items.length - 1e-9)).forEach((make) => make());
  return g;
}

// ------------------------------------------------------------ blueprints
function blueprintTexture(p) {
  return canvasTexture(1024, 512, (c) => {
    c.fillStyle = '#1b3f7a';
    c.fillRect(0, 0, 1024, 512);
    c.strokeStyle = 'rgba(255,255,255,.12)';
    c.lineWidth = 1;
    for (let x = 0; x < 1024; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 512); c.stroke(); }
    for (let y = 0; y < 512; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke(); }
    c.strokeStyle = '#f2f7ff';
    c.fillStyle = '#f2f7ff';
    c.lineWidth = 3;
    c.font = '26px Georgia, serif';
    c.textAlign = 'center';
    // five rooms: bathroom | kitchen | library | bedroom | workshop, scaled from the real plan
    const rooms = [['Bathroom', 0, 2.7], ['Kitchen', 2.7, 6.0], ['Library', 6.0, 11.0], ['Bedroom', 11.0, 15.5], ['Workshop', 15.5, 20.2]];
    const k = 960 / 20.2;
    const top = 110, bottom = 430;
    const shown = Math.ceil(clamp((p - 0.1) / 0.8) * rooms.length - 1e-9);
    if (p > 0.05) c.strokeRect(32, top, 960, bottom - top);
    rooms.slice(0, shown).forEach(([name, a, b], i) => {
      if (i > 0) { c.beginPath(); c.moveTo(32 + a * k, top); c.lineTo(32 + a * k, bottom); c.stroke(); }
      c.fillText(name, 32 + ((a + b) / 2) * k, (top + bottom) / 2);
      // a door swing arc
      if (i > 0) { c.lineWidth = 2; c.beginPath(); c.arc(32 + a * k, bottom - 70, 38, -Math.PI / 2, 0); c.stroke(); c.lineWidth = 3; }
    });
    if (p > 0.9) {
      c.font = 'italic 34px Georgia, serif';
      c.fillText('The Plan (very important)', 512, 62);
      c.font = '18px Georgia, serif';
      c.fillText('measure twice, cut once, lose pencil', 512, 470);
    }
  });
}

function planTable(parent, p) {
  const g = group(parent, [-12.4, 0, -1.0], 0.2);
  const wood = MAT.darkWood;
  for (const [x, z] of [[-0.75, -0.45], [0.75, -0.45], [-0.75, 0.45], [0.75, 0.45]]) part(g, 0.08, 1.05, 0.08, wood, [x, 0.52, z]);
  const board = group(g, [0, 1.12, 0]);
  board.rotation.x = -0.18;
  part(board, 1.7, 0.07, 1.1, wood, [0, 0, 0]);
  const tex = blueprintTexture(p);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22 }));
  sheet.userData.ownMaterial = true;
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(0, 0.045, 0);
  board.add(sheet);
  // a pencil, a ruler and a rolled-up spare plan
  cyl(board, 0.012, 0.012, 0.28, std(0xe0b030), [0.55, 0.06, 0.4], [0, 0, Math.PI / 2], 6).rotation.set(0, 0.5, Math.PI / 2);
  part(board, 0.6, 0.012, 0.07, std(0xd8c8a0, { rough: 0.6 }), [-0.5, 0.05, 0.42], [0, -0.1, 0]);
  cyl(g, 0.06, 0.06, 0.8, std(0xe8e0d0, { rough: 0.9 }), [0.9, 0.12, 0.5], [0, 0, Math.PI / 2], 12).rotation.set(0.2, 0.3, Math.PI / 2);
  return g;
}

// ------------------------------------------------------------- site props
function props(parent, stage) {
  const g = group(parent);
  if (stage >= 1 && stage <= 9) {
    // a lumber stack and a sawhorse in the front of the bedroom
    const stack = group(g, [-8.0, 0, -0.75], 0.1);
    for (let i = 0; i < 6; i += 1) part(stack, 2.0, 0.1, 0.22, lumber(), [0, 0.06 + i * 0.1, (i % 2) * 0.12 - 0.06]);
    const horse = group(g, [-6.9, 0, -0.7]);
    part(horse, 1.0, 0.07, 0.12, lumber(), [0, 0.7, 0]);
    for (const x of [-0.4, 0.4]) { part(horse, 0.07, 0.7, 0.07, lumber(), [x, 0.35, 0.1], [0.3, 0, 0]); part(horse, 0.07, 0.7, 0.07, lumber(), [x, 0.35, -0.1], [-0.3, 0, 0]); }
    part(horse, 0.8, 0.02, 0.1, chrome(), [0.05, 0.76, 0]);
    // sawdust
    const dust = std(0xe9cf9a, { rough: 1 });
    for (let i = 0; i < 14; i += 1) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.1 + (i % 4) * 0.04, 8), dust);
      m.rotation.x = -Math.PI / 2;
      m.position.set(-7.6 + (i % 5) * 0.4 + Math.sin(i) * 0.2, 0.02, -1.0 + (i % 3) * 0.3);
      g.add(m);
    }
  }
  if (stage === 10) {
    for (const [x, z, c] of [[-7.3, -0.8, 0x3b6e4f], [-6.8, -0.6, 0xe3c566]]) {
      cyl(g, 0.17, 0.17, 0.3, std(0xc9c9c9, { rough: 0.4, metal: 0.6 }), [x, 0.15, z], undefined, 14);
      cyl(g, 0.16, 0.16, 0.02, std(c, { rough: 0.5 }), [x, 0.31, z], undefined, 14);
    }
  }
  return g;
}

// ------------------------------------------------------------- the whole job
export function makeRenovation(scene) {
  const root = group(scene);
  let shown = null;

  function levelsFor(reno) {
    if (!reno) return null;
    const stage = reno.doneAt ? RENO_STAGES + 1 : reno.stage;
    const f = reno.doneAt ? 1 : clamp(reno.progress / 100);
    const fr = (n) => (stage > n ? 1 : stage === n ? f : 0);
    return { stage: reno.doneAt ? 10 : stage, f, fr };
  }

  function set(reno) {
    const key = JSON.stringify([reno?.stage, reno?.progress, reno?.doneAt]);
    if (key === shown) return;
    shown = key;
    dispose(root);
    const L = levelsFor(reno);
    if (!L) return;
    const { fr } = L;
    planTable(root, L.stage === 0 ? L.f : 1);
    if (L.stage >= 1) {
      const drySlice = (i, n) => range(fr(7), i, n);
      const lvl = {
        w1: { plates: fr(1), studs: fr(2), dry: drySlice(0, 5), door: range(fr(8), 0, 6), paint: range(fr(10), 0, 5), siding: 0 },
        w2: { plates: fr(1), studs: fr(3), dry: drySlice(1, 5), door: range(fr(8), 1, 6), paint: range(fr(10), 1, 5), siding: 0 },
        div: { plates: fr(5) > 0 ? 1 : clamp((fr(4) - 0.7) / 0.3), studs: range(fr(5), 2, 3), dry: drySlice(2, 5), door: range(fr(8), 2, 6), paint: range(fr(10), 2, 5), siding: 0 },
        end: { plates: fr(5) > 0 ? 1 : clamp((fr(4) - 0.7) / 0.3), studs: range(fr(5), 0, 3), dry: drySlice(3, 5), door: range(fr(8), 4, 6), paint: range(fr(10), 3, 5), siding: clamp((fr(6) - 0.5) / 0.5) },
        back: { plates: fr(5) > 0 ? 1 : clamp((fr(4) - 0.7) / 0.3), studs: range(fr(5), 1, 3), dry: drySlice(4, 5), door: range(fr(8), 5, 6), paint: range(fr(10), 4, 5), siding: clamp((fr(6) - 0.5) / 0.5) },
      };
      for (const w of WALLS) buildWall(root, w, lvl[w.id]);
      extension(root, { floor: fr(4), roof: fr(6) });
      // the doorway knocked through the old library wall
      if (fr(8) > 0) {
        const a = OLD_ARCH;
        const f = range(fr(8), 3, 6);
        const g = group(root, [-14.1, 0, 0]);
        if (f > 0.1) part(g, 0.3, a.y1, 0.1, trim(), [0, a.y1 / 2, a.u0 - 0.04]);
        if (f > 0.4) part(g, 0.3, a.y1, 0.1, trim(), [0, a.y1 / 2, a.u1 + 0.04]);
        if (f > 0.7) part(g, 0.3, 0.12, a.u1 - a.u0 + 0.2, trim(), [0, a.y1 + 0.04, (a.u0 + a.u1) / 2]);
        if (f > 0.5) part(g, 0.3, 0.14, a.u1 - a.u0, MAT.stone, [0, 0.07, (a.u0 + a.u1) / 2]);
      } else {
        // until then the doorway site is boarded over, looking like the old wall
        part(root, 0.26, OLD_ARCH.y1, OLD_ARCH.u1 - OLD_ARCH.u0, MAT.wallPlanks, [-14.1, OLD_ARCH.y1 / 2, (OLD_ARCH.u0 + OLD_ARCH.u1) / 2]);
      }
      if (fr(9) > 0) fixtures(root, fr(9));
    }
    props(root, L.stage);
    root.traverse((o) => { if (o.isMesh && o.material && !MATS_HAS(o.material)) o.userData.ownMaterial = o.userData.ownMaterial ?? false; });
  }
  return { set };
}

function MATS_HAS(material) { return Object.values(MATS).includes(material); }
