// The public library: a stone-footed reading room across the park, with its own
// shelves, reading table and lamps. It adds no new lights of its own, so it costs
// nothing per frame beyond what is already drawn.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, instances, canvasTexture, glow, rng, between, choose } from './kit.js';

const R = rng(77);
const r = (a, b) => between(a, b, R);

export const LIBRARY = { x0: 23.6, x1: 32.4, z0: -0.4, z1: 6.4, height: 4.2, doorZ: 3 };

function signTexture() {
  return canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = '#2b1d12';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a15a';
    g.lineWidth = 7;
    g.strokeRect(11, 11, w - 22, h - 22);
    g.fillStyle = '#e8d6ae';
    g.font = 'bold 58px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PUBLIC LIBRARY', w / 2, h / 2 + 2);
  });
}

function booksOn(books, x0, x1, y, z) {
  let x = x0;
  while (x < x1 - 0.06) {
    const t = r(0.03, 0.06);
    const h = r(0.16, 0.27);
    books.push({ p: [x + t / 2, y + h / 2, z], s: [t, h, r(0.12, 0.2)], r: [0, 0, R() < 0.12 ? 0.16 : 0], c: choose([0x7a3b2a, 0x2f4a3c, 0x4a3b6a, 0x8a6a2a, 0x5a2a2a, 0x35506a], R) });
    x += t + r(0.004, 0.014);
  }
}

function interior(g) {
  const { x0, x1, z0, z1 } = LIBRARY;
  const boards = [];
  const books = [];
  const chairs = [];

  // three tall cases along the back wall
  for (const cx of [25.4, 28, 30.6]) {
    const w = 2.1;
    const top = 3.1;
    boards.push({ p: [cx, top, z0 + 0.62], s: [w, 0.08, 0.62] });
    boards.push({ p: [cx, 0.12, z0 + 0.62], s: [w, 0.12, 0.62] });
    for (const side of [-1, 1]) boards.push({ p: [cx + (side * w) / 2, top / 2, z0 + 0.62], s: [0.08, top, 0.62] });
    for (let k = 1; k <= 4; k += 1) {
      const y = 0.24 + k * 0.62;
      boards.push({ p: [cx, y, z0 + 0.62], s: [w - 0.12, 0.05, 0.56] });
      booksOn(books, cx - w / 2 + 0.1, cx + w / 2 - 0.1, y + 0.025, z0 + 0.66);
    }
  }
  instances(g, new THREE.BoxGeometry(1, 1, 1), std(0x5b4230, { map: TEX.wood, rough: 0.72 }), boards);
  instances(g, new THREE.BoxGeometry(1, 1, 1), std(0xffffff, { rough: 0.85 }), books, { shadow: false });

  // the long reading table and its chairs
  const tx = 27.8;
  const tz = 2.6;
  box(g, 3.2, 0.09, 1.25, MAT.wood, [tx, 0.8, tz]);
  box(g, 3.0, 0.16, 1.05, MAT.darkWood, [tx, 0.71, tz]);
  for (const dx of [-1.4, 1.4]) for (const dz of [-0.48, 0.48]) cyl(g, 0.06, 0.07, 0.72, MAT.darkWood, [tx + dx, 0.36, tz + dz], [0, 0, 0], 10);
  for (const [dx, dz, ry] of [[-0.6, 1.0, Math.PI], [0.6, 1.0, Math.PI], [-0.6, -1.0, 0], [0.6, -1.0, 0]]) {
    chairs.push({ p: [tx + dx, 0.45, tz + dz], s: [0.44, 0.06, 0.44], r: [0, ry, 0] });
    chairs.push({ p: [tx + dx, 0.72, tz + dz + (dz > 0 ? 0.19 : -0.19)], s: [0.44, 0.54, 0.06], r: [0, ry, 0] });
    for (const lx of [-0.17, 0.17]) for (const lz of [-0.17, 0.17]) chairs.push({ p: [tx + dx + lx, 0.22, tz + dz + lz], s: [0.05, 0.44, 0.05], r: [0, 0, 0] });
  }
  instances(g, new THREE.BoxGeometry(1, 1, 1), std(0x6b4f38, { map: TEX.wood, rough: 0.75 }), chairs);

  // a lamp hanging over the table, and the books left out on it
  cyl(g, 0.02, 0.02, 1.3, MAT.iron, [tx, 3.55, tz], [0, 0, 0], 8);
  cyl(g, 0.38, 0.15, 0.26, std(0x2c2622, { rough: 0.4, metal: 0.7, side: THREE.DoubleSide }), [tx, 2.85, tz], [0, 0, 0], 18);
  const bulb = ball(g, 0.1, new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 3.1, 1.8) }), [tx, 2.78, tz], [1, 1.1, 1]);
  bulb.castShadow = false;
  glow(g, 1.3, [tx, 2.74, tz], 0xffd9a0, 0.42);
  for (const [dx, dz, ry] of [[-0.7, 0.1, 0.3], [0.5, -0.15, -0.2], [0.9, 0.2, 0.5]]) {
    rbox(g, 0.34, 0.05, 0.26, std(choose([0x8a3a2a, 0x2f4a3c, 0x4a3b6a], R), { rough: 0.7 }), [tx + dx, 0.86, tz + dz], [0, ry, 0], 0.01);
  }

  // the desk in the corner, with a globe on it
  const dz = LIBRARY.z1 - 1.1;
  box(g, 1.9, 0.12, 0.7, MAT.wood, [24.8, 0.92, dz]);
  box(g, 1.8, 0.9, 0.6, MAT.darkWood, [24.8, 0.45, dz]);
  cyl(g, 0.05, 0.07, 0.34, MAT.brass, [25.3, 1.15, dz], [0, 0, 0], 10);
  ball(g, 0.2, std(0x3f6a8a, { rough: 0.45, metal: 0.15 }), [25.3, 1.45, dz], [1, 1.05, 1], 16);

  // a woven rug under the reading table
  const rug = add(g, new THREE.PlaneGeometry(4.4, 3.2), std(0x8a4a3c, { map: TEX.weave, rough: 0.95 }), [tx, 0.02, tz], [-Math.PI / 2, 0, 0], false);
  rug.receiveShadow = true;

  // something to read, left open on the table
  add(g, new THREE.PlaneGeometry(0.5, 0.36), MAT.paper, [tx - 1.0, 0.87, tz], [-Math.PI / 2, 0, 0.3], false);
}

function windows(g, anim) {
  const { x0, x1, z0, z1 } = LIBRARY;
  const pane = new THREE.MeshStandardMaterial({ color: 0x3d4f58, emissive: 0xffc070, emissiveIntensity: 0.2, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
  anim.panes.push(pane);
  for (const [x, z, ry] of [[x0 + 2.6, z1, 0], [x0 + 6.0, z1, 0], [x0 + 2.6, z0, 0], [x0 + 6.0, z0, 0]]) {
    add(g, new THREE.PlaneGeometry(1.3, 1.7), pane, [x, 2.5, z], [0, ry, 0], false);
    for (const dz of [-0.72, 0, 0.72]) rbox(g, 0.09, 1.9, 0.09, MAT.clapboard, [x + dz, 2.5, z], [0, 0, 0], 0.02);
    for (const y of [1.6, 2.5, 3.4]) rbox(g, 1.5, 0.09, 0.09, MAT.clapboard, [x, y, z], [0, 0, 0], 0.02);
  }
}

export function buildPublicLibrary(scene, anim, snowables) {
  const { x0, x1, z0, z1, height: H, doorZ } = LIBRARY;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const g = group(scene);

  box(g, x1 - x0 + 0.2, 0.2, z1 - z0 + 0.2, MAT.planks.clone(), [cx, -0.09, cz]).material.map = TEX.planks.clone();
  const floorMap = g.children[g.children.length - 1].material.map;
  floorMap.repeat.set(2.4, 2);
  floorMap.needsUpdate = true;

  // walls, with a wide opening facing the path
  box(g, 0.28, H, z1 - z0, MAT.plaster, [x1 - 0.14, H / 2, cz]);
  box(g, x1 - x0, H, 0.28, MAT.plaster, [cx, H / 2, z0 + 0.14]);
  box(g, x1 - x0, H, 0.28, MAT.plaster, [cx, H / 2, z1 - 0.14]);
  const mouth0 = doorZ - 1.25;
  const mouth1 = doorZ + 1.25;
  box(g, 0.28, H, mouth0 - z0, MAT.plaster, [x0 + 0.14, H / 2, (z0 + mouth0) / 2]);
  box(g, 0.28, H, z1 - mouth1, MAT.plaster, [x0 + 0.14, H / 2, (mouth1 + z1) / 2]);
  box(g, 0.28, H - 3.1, mouth1 - mouth0, MAT.plaster, [x0 + 0.14, (3.1 + H) / 2, doorZ]);

  // stone footing and sill
  for (const [w, d, px, pz] of [[x1 - x0 + 0.4, 0.3, cx, z0], [x1 - x0 + 0.4, 0.3, cx, z1], [0.3, z1 - z0, x0, cz], [0.3, z1 - z0, x1, cz]]) {
    box(g, w, 0.46, d, MAT.stone, [px, 0.21, pz]);
  }

  // gabled roof, ridge running east and west
  const rise = 1.75;
  const slope = Math.atan2(rise, (z1 - z0) / 2);
  const run = (z1 - z0) / 2 + 0.5;
  for (const side of [-1, 1]) {
    const roof = rbox(g, x1 - x0 + 1.0, 0.18, run + 0.4, MAT.shingles, [cx, H + rise / 2, cz + (side * run) / 2], [side * slope, 0, 0]);
    snowables.roofs.push({ pos: roof.position.clone().add(new THREE.Vector3(0, 0.14, 0)), rot: roof.rotation.clone(), size: [x1 - x0 + 1.0, run + 0.4] });
  }
  rbox(g, x1 - x0 + 1.1, 0.2, 0.28, MAT.darkWood, [cx, H + rise + 0.05, cz]);

  // the gable ends
  const shape = new THREE.Shape();
  shape.moveTo(z0, 0);
  shape.lineTo(z1, 0);
  shape.lineTo(cz, rise);
  const gable = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
  for (const x of [x0, x1 - 0.22]) add(g, gable, MAT.clapboard, [x, H, 0], [0, -Math.PI / 2, 0]);

  // door frame, an open door, and two stone steps up from the path
  for (const z of [mouth0, mouth1]) rbox(g, 0.36, 3.2, 0.14, MAT.darkWood, [x0 + 0.1, 1.6, z]);
  rbox(g, 0.36, 0.16, mouth1 - mouth0 + 0.14, MAT.darkWood, [x0 + 0.1, 3.14, doorZ]);
  const door = group(g, [x0 + 0.2, 0, mouth1 - 0.1]);
  door.rotation.y = -1.95;
  rbox(door, 0.08, 2.4, 1.35, MAT.clapboard, [0, 1.2, -0.68]);
  for (const y of [0.55, 1.9]) box(door, 0.12, 0.08, 1.15, MAT.iron, [0, y, -0.66]);
  ball(door, 0.055, MAT.brass, [-0.08, 1.2, -1.2]);
  box(g, 3.0, 0.16, 1.7, MAT.stone, [x0 - 0.95, 0.07, doorZ]);
  box(g, 2.4, 0.16, 1.5, MAT.stone, [x0 - 0.5, 0.2, doorZ]);

  // a board over the door
  const board = add(g, new THREE.PlaneGeometry(2.5, 0.62), std(0xffffff, { map: signTexture(), rough: 0.8 }), [x0 - 0.02, 3.62, doorZ], [0, -Math.PI / 2, 0], false);
  board.castShadow = false;

  // two lanterns flanking the door: flame, halo, no real light
  for (const z of [doorZ - 1.7, doorZ + 1.7]) {
    const post = group(g, [x0 - 1.0, 0, z]);
    cyl(post, 0.06, 0.08, 2.0, MAT.iron, [0, 1.0, 0], [0, 0, 0], 10);
    rbox(post, 0.22, 0.3, 0.22, MAT.iron, [0, 2.15, 0], [0, 0, 0], 0.02);
    const flame = box(post, 0.13, 0.18, 0.2, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2, 0.9) }), [0, 2.13, 0]);
    flame.castShadow = false;
    glow(post, 0.9, [0, 2.12, 0], 0xffb866, 0.4);
  }

  windows(g, anim);
  interior(g);
  g.name = 'publicLibrary';
  return g;
}
