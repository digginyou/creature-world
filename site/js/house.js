// The cottage, cut open like a dollhouse: library, bedroom and workshop, with a front garden face.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, tube, lathe, instances, glow, glowTexture, rand, between, choose } from './kit.js?v=20270102h';
import { puffState } from './smokePath.js?v=20270102h';
import { registerSwingDoor } from './doors.js?v=20270102h';

export const BOOK_COLORS = [0x6d3326, 0x4a3524, 0x7a5a30, 0x38432f, 0x5b2430, 0x2f3440, 0x8a6b3f, 0x553a2a];
const bookMat = std(0xffffff, { map: TEX.spine, rough: 0.72 });

function shelfBooks(parent, x0, x1, y, z, maxH) {
  const list = [];
  let x = x0;
  while (x < x1 - 0.08) {
    if (rand() < 0.07) { x += between(0.25, 0.55); continue; } // gaps for jars
    const w = between(0.07, 0.17);
    const h = between(maxH * 0.6, maxH);
    const d = between(0.28, 0.4);
    const lean = rand() < 0.08 ? between(-0.18, 0.18) : 0;
    list.push({ p: [x + w / 2, y + h / 2, z], r: [0, 0, lean], s: [w, h, d], c: choose(BOOK_COLORS) });
    x += w + 0.008 + Math.abs(lean) * h * 0.6;
  }
  instances(parent, new THREE.BoxGeometry(1, 1, 1), bookMat, list);
}

function bottle(parent, pos, scale = 1) {
  const g = group(parent, pos);
  g.scale.setScalar(scale);
  lathe(g, [[0, 0], [0.16, 0.01], [0.2, 0.1], [0.18, 0.22], [0.06, 0.32], [0.05, 0.44], [0.07, 0.46]], MAT.glass);
  ball(g, 0.13, std(choose([0x6a4a1e, 0x2f4a32, 0x5a2630]), { rough: 0.3, transparent: true, opacity: 0.8 }), [0, 0.11, 0], [1.1, 0.7, 1.1]);
  cyl(g, 0.055, 0.045, 0.07, MAT.darkWood, [0, 0.49, 0]);
  torus(g, 0.065, 0.012, MAT.bone, [0, 0.36, 0], [Math.PI / 2, 0, 0]);
}

function skull(parent, pos, scale = 1) {
  const g = group(parent, pos);
  g.scale.setScalar(scale);
  ball(g, 0.13, MAT.bone, [0, 0.14, 0], [1, 1.05, 1]);
  rbox(g, 0.12, 0.08, 0.1, MAT.bone, [0, 0.04, 0.05]);
  const dark = std(0x1d140d);
  ball(g, 0.036, dark, [-0.045, 0.13, 0.115]);
  ball(g, 0.036, dark, [0.045, 0.13, 0.115]);
}

function bookcase(parent, x, z, width, height, levels) {
  const g = group(parent, [x, 0, z]);
  box(g, width, height, 0.05, MAT.wallPlanks, [0, height / 2, -0.24]);
  for (const side of [-1, 1]) rbox(g, 0.14, height, 0.52, MAT.darkWood, [(side * width) / 2, height / 2, 0]);
  const gap = (height - 0.2) / levels;
  for (let i = 0; i <= levels; i += 1) {
    const y = 0.1 + i * gap;
    rbox(g, width, 0.09, 0.52, MAT.darkWood, [0, y, 0]);
    if (i < levels) {
      shelfBooks(g, -width / 2 + 0.1, width / 2 - 0.1, y + 0.045, -0.02, gap - 0.18);
      if (i % 2 === 1) bottle(g, [between(-width / 2 + 0.4, width / 2 - 0.4), y + 0.045, 0.14], between(0.8, 1.15));
      if (i === 2) skull(g, [width * 0.28, y + 0.045, 0.16], 0.9);
    }
  }
  rbox(g, width + 0.24, 0.14, 0.62, MAT.darkWood, [0, height + 0.05, 0]);
  return g;
}

export function candle(parent, pos, { height = 0.42, lit = true } = {}) {
  const g = group(parent, pos);
  lathe(g, [[0, 0], [0.2, 0.005], [0.23, 0.05], [0.21, 0.05], [0.18, 0.025], [0, 0.02]], MAT.brass);
  torus(g, 0.07, 0.016, MAT.brass, [-0.27, 0.05, 0], [Math.PI / 2, 0, 0]);
  cyl(g, 0.075, 0.085, height, MAT.wax, [0, height / 2 + 0.02, 0]);
  for (let i = 0; i < 6; i += 1) {
    const a = rand() * Math.PI * 2;
    const len = between(0.05, height * 0.5);
    add(g, new THREE.CapsuleGeometry(0.014, len, 3, 8), MAT.wax, [Math.cos(a) * 0.078, height - len / 2, Math.sin(a) * 0.078]);
  }
  cyl(g, 0.007, 0.007, 0.05, std(0x201810), [0, height + 0.04, 0]);
  if (!lit) return { group: g };
  const flame = ball(g, 0.04, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.9, 1.1) }), [0, height + 0.11, 0], [0.8, 1.9, 0.8], 12);
  flame.castShadow = false;
  const halo = glow(g, 0.6, [0, height + 0.12, 0], 0xffaa50, 0.4);
  const light = new THREE.PointLight(0xffa24a, 6, 8, 1.8);
  light.position.set(0, height + 0.2, 0.05);
  g.add(light);
  return { group: g, flame, halo, light };
}

function stackedBook(parent, w, d, h, pos, ry) {
  const g = group(parent, pos, ry);
  const cover = std(choose(BOOK_COLORS), { map: TEX.wood, rough: 0.75, bump: 1 });
  rbox(g, w, 0.045, d, cover, [0, 0.022, 0]);
  rbox(g, w, 0.045, d, cover, [0, h - 0.022, 0]);
  box(g, w - 0.08, h - 0.09, d - 0.08, MAT.paper, [0.02, h / 2, 0]);
  rbox(g, 0.07, h, d, cover, [-w / 2 + 0.035, h / 2, 0]);
  for (const z of [-d * 0.3, d * 0.3]) box(g, 0.085, h + 0.006, 0.035, MAT.brass, [-w / 2 + 0.035, h / 2, z]);
}

function parchment(parent, pos, w, h, rz = 0, material = MAT.paper) {
  const mesh = add(parent, new THREE.PlaneGeometry(w, h), material, pos, [0, 0, rz], false);
  return mesh;
}

function library(house, anim) {
  const g = group(house);
  bookcase(g, -12.35, -7.55, 3.1, 4.6, 5);
  bookcase(g, -9.95, -7.65, 1.3, 3.2, 4);
  const side = bookcase(g, -13.65, -4.9, 3.6, 4.3, 5);
  side.rotation.y = Math.PI / 2;
  parchment(g, [-9.95, 4.05, -7.85], 0.95, 1.25, 0.04, std(0xffffff, { map: TEX.poster, rough: 0.9 }));
  parchment(g, [-9.3, 3.55, -7.84], 0.5, 0.7, -0.12);

  // brass rail and ladder
  cyl(g, 0.035, 0.035, 4.3, MAT.brass, [-11.7, 2.62, -7.18], [0, 0, Math.PI / 2]);
  const ladder = group(g, [-12.95, 0, -6.55]);
  ladder.rotation.x = -0.2;
  for (const s of [-0.28, 0.28]) rbox(ladder, 0.08, 3.1, 0.1, MAT.wood, [s, 1.5, 0]);
  for (let i = 0; i < 8; i += 1) cyl(ladder, 0.03, 0.03, 0.56, MAT.wood, [0, 0.3 + i * 0.36, 0], [0, 0, Math.PI / 2]);

  // reading table with its candle, and the stack of old books he perches on
  const table = group(g, [-11.25, 0, -4.15]);
  rbox(table, 2.5, 0.14, 1.45, MAT.wood, [0, 0.93, 0]);
  for (const x of [-1.1, 1.1]) for (const z of [-0.58, 0.58]) cyl(table, 0.07, 0.055, 0.88, MAT.darkWood, [x, 0.44, z]);
  rbox(table, 2.2, 0.12, 0.06, MAT.darkWood, [0, 0.8, 0.62]);
  anim.flames.push(candle(table, [-0.72, 1.0, 0.18]));
  let y = 1.0;
  for (const [w, d, h, ry] of [[1.05, 0.78, 0.2, 0.06], [0.98, 0.72, 0.17, -0.1], [0.9, 0.68, 0.15, 0.12]]) {
    stackedBook(table, w, d, h, [0.55, y, -0.1], ry);
    y += h;
  }
  const quill = group(table, [-0.1, 1.01, 0.42]);
  cyl(quill, 0.07, 0.085, 0.13, std(0x1a1d24, { rough: 0.2 }), [0, 0.06, 0]);
  add(quill, new THREE.ConeGeometry(0.05, 0.55, 6), MAT.bone, [0.04, 0.36, 0], [0, 0, -0.35]).scale.z = 0.2;
  parchment(table, [-0.15, 1.005, 0.05], 0.5, 0.62, 0).rotation.set(-Math.PI / 2, 0, 0.3);

  // floor clutter
  for (const [x, z, n] of [[-13.0, -2.6, 4], [-9.9, -6.5, 3]]) {
    let h0 = 0.02;
    for (let i = 0; i < n; i += 1) {
      const h = between(0.12, 0.2);
      stackedBook(g, between(0.55, 0.8), between(0.42, 0.55), h, [x, h0, z], between(-0.4, 0.4));
      h0 += h;
    }
  }
  const globe = group(g, [-10.0, 0, -5.6]);
  cyl(globe, 0.22, 0.28, 0.06, MAT.darkWood, [0, 0.03, 0]);
  cyl(globe, 0.035, 0.05, 0.62, MAT.darkWood, [0, 0.36, 0]);
  const sphere = ball(globe, 0.3, std(0x6f7a5c, { map: TEX.dirt, rough: 0.55 }), [0, 0.98, 0], null, 32);
  torus(globe, 0.34, 0.018, MAT.brass, [0, 0.98, 0], [0, 0, 0.4]);
  anim.updates.push((t) => { sphere.rotation.y = t * 0.12; });
  return g;
}

function quiltGeometry(w, l) {
  const geo = new THREE.PlaneGeometry(l, w, 60, 36);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const z = p.getY(i);
    const across = Math.min(1, Math.abs(z) / (w / 2));
    const drape = across > 0.72 ? -Math.pow((across - 0.72) / 0.28, 2) * 0.42 : 0;
    const lump = Math.exp(-((z * z) / 0.14)) * 0.27 * (0.75 + 0.25 * Math.sin(x * 3.2));
    const wrinkle = Math.sin(x * 9 + z * 4) * 0.012 + Math.sin(z * 13 - x * 5) * 0.01;
    p.setXYZ(i, x, lump + drape + wrinkle, -z);
  }
  geo.computeVertexNormals();
  return geo;
}

function bedroom(house, anim) {
  const g = group(house);
  const bed = group(g, [-6.9, 0, -6.1]);
  const frame = MAT.darkWood;
  for (const [x, h] of [[-1.5, 1.15], [1.5, 1.75]]) {
    for (const z of [-0.82, 0.82]) {
      rbox(bed, 0.2, h, 0.2, frame, [x, h / 2, z]);
      ball(bed, 0.1, frame, [x, h + 0.03, z], [1, 0.6, 1]);
    }
    rbox(bed, 0.1, h * 0.55, 1.5, MAT.wood, [x, h * 0.58, 0]);
  }
  for (const z of [-0.82, 0.82]) rbox(bed, 2.9, 0.26, 0.12, frame, [0, 0.5, z]);
  rbox(bed, 2.9, 0.22, 1.55, std(0xcbbd9c, { map: TEX.weave, rough: 1 }), [0, 0.64, 0], [0, 0, 0], 0.1);
  rbox(bed, 0.72, 0.26, 1.15, std(0x9c855f, { map: TEX.weave, rough: 1, bump: 2 }), [1.02, 0.86, 0], [0, 0, 0.18], 0.12);
  const quilt = std(0xffffff, { map: TEX.patchwork, rough: 1, bump: 2.5, side: THREE.DoubleSide });
  add(bed, quiltGeometry(1.9, 2.15), quilt, [-0.34, 0.78, 0]);
  rbox(bed, 0.24, 0.07, 1.4, std(0xb39a72, { map: TEX.weave, rough: 1 }), [0.7, 1.0, 0], [0, 0, 0.2], 0.03);

  const stand = group(g, [-4.85, 0, -6.35]);
  rbox(stand, 0.8, 0.1, 0.7, MAT.wood, [0, 0.86, 0]);
  rbox(stand, 0.68, 0.24, 0.6, frame, [0, 0.69, 0]);
  ball(stand, 0.04, MAT.brass, [0, 0.69, 0.32]);
  for (const x of [-0.3, 0.3]) for (const z of [-0.25, 0.25]) box(stand, 0.08, 0.6, 0.08, frame, [x, 0.3, z]);
  parchment(stand, [-0.05, 0.915, 0.05], 0.42, 0.5).rotation.set(-Math.PI / 2, 0, 0.4);
  anim.flames.push(candle(stand, [0.08, 0.92, 0], { height: 0.26 }));

  // braided rug, shelf, framed pictures
  for (let i = 0; i < 9; i += 1) {
    const ring = add(g, new THREE.TorusGeometry(0.16 + i * 0.13, 0.07, 6, 48), std(i % 2 ? 0x6d3a30 : 0x8a7350, { map: TEX.weave, rough: 1 }), [-6.8, 0.02, -3.4], [Math.PI / 2, 0, 0], false);
    ring.scale.set(1.3, 1, 0.28);
  }
  // (the back wall above the bed is the collector's cabinet, see collection.js)

  // the windowsill where indoor pots live
  rbox(g, 2.0, 0.09, 0.5, MAT.wood, [-6.5, 1.72, -7.72]);
  for (const x of [-7.35, -5.65]) rbox(g, 0.08, 0.35, 0.36, frame, [x, 1.54, -7.78]);
  return g;
}

function plier(parent, pos, rz, grip) {
  const g = group(parent, pos);
  g.rotation.z = rz;
  for (const s of [-1, 1]) {
    cyl(g, 0.028, 0.028, 0.34, grip, [s * 0.065, -0.2, 0], [0, 0, s * 0.18], 8);
    cyl(g, 0.012, 0.025, 0.26, MAT.iron, [-s * 0.028, 0.11, 0], [0, 0, s * 0.14], 8);
  }
  cyl(g, 0.04, 0.04, 0.05, MAT.iron, [0, 0, 0], [Math.PI / 2, 0, 0]);
}

export function gear(parent, r, pos, material = MAT.brass, rot = [0, 0, 0]) {
  const g = group(parent, pos);
  g.rotation.set(...rot);
  torus(g, r, r * 0.17, material, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const teeth = Math.max(8, Math.round(r * 70));
  for (let i = 0; i < teeth; i += 1) {
    const a = (i / teeth) * Math.PI * 2;
    box(g, r * 0.2, r * 0.22, r * 0.24, material, [Math.cos(a) * r * 1.23, 0, Math.sin(a) * r * 1.23], [0, -a, 0]);
  }
  for (let i = 0; i < 3; i += 1) box(g, r * 1.9, r * 0.14, r * 0.14, material, [0, 0, 0], [0, (i * Math.PI) / 3, 0]);
  cyl(g, r * 0.2, r * 0.2, r * 0.45, material, [0, 0, 0]);
  return g;
}

function jar(parent, pos, scale = 1) {
  const g = group(parent, pos);
  g.scale.setScalar(scale);
  const screws = [];
  for (let i = 0; i < 60; i += 1) {
    screws.push({ p: [between(-0.12, 0.12), between(0.03, 0.27), between(-0.12, 0.12)], r: [rand() * 3, rand() * 3, rand() * 3] });
  }
  instances(g, new THREE.CylinderGeometry(0.012, 0.008, 0.11, 6), MAT.tin, screws, { shadow: false });
  cyl(g, 0.18, 0.18, 0.46, MAT.glass, [0, 0.23, 0]);
  cyl(g, 0.13, 0.13, 0.07, MAT.rust, [0, 0.5, 0]);
}

function workshop(house, anim) {
  const g = group(house);
  const bench = group(g, [-2.55, 0, -6.55]);
  rbox(bench, 3.7, 0.18, 1.45, MAT.planks, [0, 1.12, 0]);
  for (const x of [-1.7, 1.7]) for (const z of [-0.55, 0.55]) rbox(bench, 0.16, 1.05, 0.16, MAT.darkWood, [x, 0.53, z]);
  rbox(bench, 3.5, 0.08, 1.2, MAT.darkWood, [0, 0.35, 0]);

  // pegboard of tools
  box(g, 3.9, 1.9, 0.08, MAT.wallPlanks, [-2.55, 2.35, -7.9]);
  rbox(g, 3.8, 0.09, 0.4, MAT.darkWood, [-2.55, 3.05, -7.68]);
  plier(g, [-4.15, 2.45, -7.8], Math.PI, MAT.iron);
  plier(g, [-3.65, 2.35, -7.8], Math.PI, MAT.rust);
  plier(g, [-0.95, 2.6, -7.8], Math.PI, MAT.red);
  for (let i = 0; i < 6; i += 1) {
    const x = -3.2 + i * 0.27;
    cyl(g, 0.045, 0.045, 0.24, i % 2 ? MAT.wood : MAT.red, [x, 2.45, -7.78], [0, 0, 0], 10);
    cyl(g, 0.013, 0.013, between(0.3, 0.5), MAT.tin, [x, 2.15, -7.78], [0, 0, 0], 8);
  }
  const hammer = (parent, pos, rot) => {
    const h = group(parent, pos);
    h.rotation.set(...rot);
    cyl(h, 0.035, 0.045, 0.62, MAT.wood, [0, 0, 0]);
    rbox(h, 0.28, 0.1, 0.1, MAT.iron, [0, 0.32, 0]);
  };
  hammer(g, [-1.4, 2.25, -7.78], [0, 0, 0]);
  torus(g, 0.22, 0.025, MAT.iron, [-4.25, 1.75, -7.8]);
  const saw = group(g, [-1.7, 1.75, -7.83]);
  box(saw, 0.85, 0.2, 0.012, MAT.tin, [0, 0, 0], [0, 0, -0.06]);
  rbox(saw, 0.18, 0.26, 0.06, MAT.wood, [-0.5, 0.03, 0]);
  // boxes and coils up top
  for (const [x, w] of [[-3.9, 0.7], [-2.9, 0.5], [-1.2, 0.8]]) {
    rbox(g, w, 0.34, 0.34, MAT.wood, [x, 3.27, -7.68]);
    box(g, 0.14, 0.05, 0.02, MAT.brass, [x, 3.3, -7.5]);
  }
  for (let i = 0; i < 9; i += 1) torus(g, 0.12, 0.012, MAT.iron, [-2.35 + i * 0.045, 3.22, -7.65], [0, Math.PI / 2, 0]);

  // the bench top: clockwork in progress, kept to the right so the bench
  // workpiece (centre-left) never collides with it
  for (let i = 0; i < 11; i += 1) gear(bench, between(0.04, 0.12), [between(0.5, 1.5), 1.235, between(-0.35, 0.3)], choose([MAT.brass, MAT.brass, MAT.copper, MAT.iron]));
  const big = gear(bench, 0.17, [0.95, 1.28, 0.0]);
  gear(big, 0.08, [0, 0.07, 0], MAT.copper);
  anim.updates.push((t) => { big.rotation.y = t * 0.5; });
  const screws = [];
  for (let i = 0; i < 70; i += 1) screws.push({ p: [between(0.15, 1.6), 1.228, between(-0.4, 0.66)], r: [Math.PI / 2, 0, rand() * 6.3] });
  instances(bench, new THREE.CylinderGeometry(0.014, 0.01, 0.09, 6), MAT.tin, screws, { shadow: false });
  hammer(bench, [0.4, 1.26, 0.5], [Math.PI / 2, 0, 1.1]);
  const cutters = group(bench, [1.05, 1.25, 0.45]);
  cutters.rotation.set(-Math.PI / 2, 0, 0.7);
  plier(cutters, [0, 0, 0], 0, MAT.red);
  for (let i = 0; i < 3; i += 1) {
    const s = group(bench, [1.2 + i * 0.12, 1.24, -0.15 - i * 0.14]);
    s.rotation.y = 0.4;
    cyl(s, 0.04, 0.04, 0.22, MAT.wood, [0, 0, 0], [0, 0, Math.PI / 2], 10);
    cyl(s, 0.012, 0.012, 0.3, MAT.tin, [0.26, 0, 0], [0, 0, Math.PI / 2], 8);
  }
  const tray = group(bench, [-1.32, 1.21, 0.22], 0.2);
  box(tray, 0.95, 0.04, 0.6, MAT.wood, [0, 0.02, 0]);
  for (const z of [-0.29, 0, 0.29]) rbox(tray, 0.95, 0.2, 0.045, MAT.wood, [0, 0.12, z]);
  for (const x of [-0.46, -0.15, 0.16, 0.46]) rbox(tray, 0.045, 0.2, 0.62, MAT.wood, [x, 0.12, 0]);
  jar(bench, [-0.9, 1.21, -0.42]);
  jar(bench, [-0.42, 1.21, -0.48], 0.85);
  jar(bench, [1.55, 1.21, -0.4], 1.05);
  torus(bench, 0.24, 0.016, MAT.iron, [-1.45, 1.23, 0.55], [Math.PI / 2, 0, 0]);

  // hanging enamel lamp
  const lamp = group(g, [-2.4, 3.55, -5.9]);
  cyl(lamp, 0.012, 0.012, 1.7, MAT.iron, [0, 0.95, 0]);
  add(lamp, new THREE.CylinderGeometry(0.14, 0.62, 0.38, 32, 1, true), std(0x2c2622, { rough: 0.4, metal: 0.7, side: THREE.DoubleSide }), [0, 0, 0]);
  add(lamp, new THREE.CylinderGeometry(0.13, 0.59, 0.34, 32, 1, true), std(0xe8c88a, { emissive: 0xa06a28, emissiveIntensity: 0.9, side: THREE.BackSide }), [0, -0.01, 0], [0, 0, 0], false);
  cyl(lamp, 0.15, 0.15, 0.1, MAT.iron, [0, 0.22, 0]);
  torus(lamp, 0.62, 0.015, MAT.brass, [0, -0.19, 0], [Math.PI / 2, 0, 0]);
  const bulb = ball(lamp, 0.12, new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3, 1.4) }), [0, -0.13, 0], [1, 1.2, 1]);
  bulb.castShadow = false;
  glow(lamp, 1.5, [0, -0.15, 0], 0xffb866, 0.5);
  const light = new THREE.SpotLight(0xffb45e, 13, 9, 0.8, 0.8, 1.6);
  light.position.set(0, -0.2, 0);
  light.target.position.set(0, -3, -0.3);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.bias = -0.0004;
  lamp.add(light, light.target);
  anim.lamps.push({ light, base: 13 });

  // stool, side shelving and a crate of scrap
  const stool = group(g, [-2.2, 0, -5.35]);
  cyl(stool, 0.42, 0.42, 0.11, MAT.darkWood, [0, 0.72, 0]);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    cyl(stool, 0.045, 0.06, 0.75, MAT.darkWood, [Math.cos(a) * 0.27, 0.36, Math.sin(a) * 0.27], [Math.sin(a) * 0.13, 0, -Math.cos(a) * 0.13]);
  }
  const shelves = group(g, [-0.38, 0, -6.3], -Math.PI / 2);
  for (const x of [-0.9, 0.9]) rbox(shelves, 0.1, 3.2, 0.5, MAT.darkWood, [x, 1.6, 0]);
  for (let i = 0; i < 4; i += 1) {
    rbox(shelves, 1.9, 0.08, 0.55, MAT.darkWood, [0, 0.25 + i * 0.9, 0]);
    if (i < 2) rbox(shelves, between(0.5, 0.9), 0.4, 0.4, choose([MAT.rust, MAT.wood, MAT.iron]), [between(-0.35, 0.35), 0.5 + i * 0.9, 0]);
  }
  const crate = group(g, [-4.35, 0, -4.9], 0.3);
  rbox(crate, 0.7, 0.5, 0.55, MAT.wood, [0, 0.25, 0]);
  for (let i = 0; i < 6; i += 1) torus(crate, between(0.07, 0.15), 0.02, choose([MAT.rust, MAT.tin, MAT.copper]), [between(-0.22, 0.22), 0.55, between(-0.16, 0.16)], [rand() * 3, rand() * 3, 0]);
  return g;
}

// Walls between the rooms, cut with doorways so he can still walk through.
function partitions(house) {
  const g = group(house);
  const H = 3.2;
  const T = 0.14;
  const plans = [
    { x: -9.35, runs: [[-7.2, -2.4], [-1.4, -0.9]], doors: [[-2.4, -1.4]], niches: [] },
    { x: -4.65, runs: [[-8.1, -6.75], [-5.95, -2.9], [-1.5, -0.9]], doors: [[-2.9, -1.5]], niches: [[-6.75, -5.95, 1.35]] },
  ];
  for (const plan of plans) {
    const capRail = (z0, z1) => rbox(g, T + 0.08, 0.1, z1 - z0, MAT.darkWood, [plan.x, H + 0.02, (z0 + z1) / 2]);
    const skin = (y0, y1, z0, z1) => box(g, T, y1 - y0, z1 - z0, MAT.wallPlanks, [plan.x, (y0 + y1) / 2, (z0 + z1) / 2]);
    for (const [z0, z1] of plan.runs) {
      skin(0, H, z0, z1);
      rbox(g, T + 0.06, 0.22, z1 - z0, MAT.darkWood, [plan.x, 0.11, (z0 + z1) / 2]);
      capRail(z0, z1);
    }
    for (const [z0, z1] of plan.doors) {
      const mid = (z0 + z1) / 2;
      skin(2.3, H, z0, z1);
      capRail(z0, z1);
      rbox(g, T + 0.1, 0.12, z1 - z0 + 0.24, MAT.darkWood, [plan.x, 2.28, mid]);
      for (const z of [z0, z1]) rbox(g, T + 0.1, 2.34, 0.12, MAT.darkWood, [plan.x, 1.17, z]);
      box(g, T + 0.03, 0.1, z1 - z0, MAT.stone, [plan.x, 0.05, mid]);
    }
    for (const [z0, z1, base] of plan.niches) {
      skin(base, H, z0, z1);
      capRail(z0, z1);
      rbox(g, T + 0.1, 0.1, z1 - z0 + 0.2, MAT.darkWood, [plan.x, base - 0.04, (z0 + z1) / 2]);
    }
  }
  g.name = 'housePartitions';
  return g;
}

function flowerBox(parent, pos, ry) {
  const g = group(parent, pos, ry);
  rbox(g, 1.7, 0.3, 0.34, MAT.clapboard, [0, 0, 0]);
  const leaves = [];
  const blooms = [];
  for (let i = 0; i < 90; i += 1) leaves.push({ p: [between(-0.82, 0.82), between(0.13, 0.34), between(-0.12, 0.24)], s: between(0.05, 0.1), r: [rand() * 3, rand() * 3, 0], c: choose([0x4f7a34, 0x6a9442, 0x3f6430]) });
  for (let i = 0; i < 22; i += 1) blooms.push({ p: [between(-0.78, 0.78), between(0.25, 0.46), between(0.02, 0.25)], s: between(0.045, 0.075), c: choose([0xd9534f, 0xe8746a, 0xc9404a, 0xf2e6d8]) });
  instances(g, new THREE.IcosahedronGeometry(1, 0), std(0xffffff, { rough: 0.8, flatShading: true }), leaves);
  instances(g, new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { rough: 0.7 }), blooms);
  return g;
}

function shell(house, anim, snowables) {
  const g = group(house);
  // floor, back wall, left wall
  box(g, 14.2, 0.2, 8.1, MAT.planks.clone(), [-7, -0.09, -4]).material.map = TEX.planks.clone();
  const floorMap = g.children[g.children.length - 1].material.map;
  floorMap.repeat.set(3, 3);
  floorMap.needsUpdate = true;
  box(g, 14.4, 5.2, 0.24, MAT.wallPlanks, [-7, 2.6, -8.1]);
  // the west wall, with room for the doorway he will cut through to the new kitchen
  box(g, 0.24, 5.2, 4.9, MAT.wallPlanks, [-14.1, 2.6, -5.65]);
  // (the opening is 1.4 wide, boarded over by the renovation until he knocks through)
  box(g, 0.24, 5.2, 2.0, MAT.wallPlanks, [-14.1, 2.6, -0.9]);
  box(g, 0.24, 2.0, 1.4, MAT.wallPlanks, [-14.1, 4.2, -2.6]);
  box(g, 14.4, 1.0, 0.1, MAT.stone, [-7, 0.5, -8.27]);
  // posts and beams
  for (const x of [-14, -9.35, -4.65, 0]) rbox(g, 0.24, 5.2, 0.3, MAT.darkWood, [x, 2.6, -7.9]);
  rbox(g, 14.4, 0.28, 0.34, MAT.darkWood, [-7, 5.15, -7.88]);
  for (const x of [-9.35, -4.65]) rbox(g, 0.22, 0.26, 3.4, MAT.darkWood, [x, 5.15, -6.3]);

  // right wall: the cottage face the garden sees (stone footing, plaster, window, door)
  const wall = group(g, [0, 0, 0]);
  const piece = (z0, z1, y0, y1, mat) => box(wall, 0.3, y1 - y0, z1 - z0, mat, [0.05, (y0 + y1) / 2, (z0 + z1) / 2]);
  piece(-8.2, -6.5, 1.35, 5.2, MAT.plaster);
  piece(-4.8, -3.1, 1.35, 5.2, MAT.plaster);
  piece(-6.5, -4.8, 1.35, 1.75, MAT.plaster);
  piece(-6.5, -4.8, 3.3, 5.2, MAT.plaster);
  piece(-3.1, -1.4, 2.45, 5.2, MAT.clapboard);
  piece(-1.4, -0.9, 0, 5.2, MAT.clapboard);
  box(wall, 0.4, 1.35, 5.1, MAT.stone, [0.08, 0.675, -5.65]);
  // window
  const frame = MAT.clapboard;
  for (const z of [-6.5, -5.65, -4.8]) rbox(wall, 0.42, 1.62, 0.1, frame, [0.08, 2.52, z]);
  for (const y of [1.75, 2.55, 3.32]) rbox(wall, 0.44, 0.1, 1.8, frame, [0.08, y, -5.65]);
  const pane = add(wall, new THREE.PlaneGeometry(1.7, 1.55), new THREE.MeshStandardMaterial({ color: 0x35464f, emissive: 0xffb45a, emissiveIntensity: 0.2, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.8, side: THREE.DoubleSide }), [0.06, 2.53, -5.65], [0, Math.PI / 2, 0], false);
  anim.panes.push(pane.material);
  flowerBox(wall, [0.4, 1.55, -5.65], Math.PI / 2);
  for (const z of [-6.32, -4.98]) add(wall, new THREE.PlaneGeometry(0.34, 1.45, 6, 1), std(0xe9dfca, { map: TEX.weave, side: THREE.DoubleSide }), [-0.12, 2.55, z], [0, Math.PI / 2, 0], false);
  // doorway, with the door propped open
  for (const z of [-3.1, -1.4]) rbox(wall, 0.46, 2.55, 0.16, MAT.darkWood, [0.08, 1.27, z]);
  rbox(wall, 0.46, 0.18, 1.86, MAT.darkWood, [0.08, 2.52, -2.25]);
  const door = group(wall, [0.22, 0, -3.02]);
  // swinging cottage door: panel runs +z from the hinge, doorway
  // faces +x to the porch, so an outside approach swings it inward
  // with a negative rotation (Dec 29; was propped open at 1.9)
  registerSwingDoor(anim, { id: 'cottage', hinge: door, center: [0.15, -2.25], normal: [1, 0], outsideSign: -1 });
  rbox(door, 0.1, 2.35, 1.5, MAT.clapboard, [0, 1.2, 0.76]);
  for (const y of [0.5, 1.8]) box(door, 0.13, 0.08, 1.3, MAT.iron, [0, y, 0.7]);
  ball(door, 0.06, MAT.brass, [0.09, 1.15, 1.3]);
  // porch step, awning and lantern
  rbox(g, 1.15, 0.16, 2.2, MAT.stone, [0.75, 0.05, -2.25]);
  const awning = rbox(g, 1.4, 0.12, 2.6, MAT.shingles, [0.75, 2.95, -2.25], [0, 0, -0.38]);
  snowables.roofs.push({ pos: awning.position.clone().add(new THREE.Vector3(0.02, 0.1, 0)), rot: awning.rotation.clone(), size: [1.4, 2.6] });
  for (const z of [-3.4, -1.1]) rbox(g, 0.12, 2.75, 0.12, MAT.darkWood, [1.28, 1.37, z]);
  const lantern = group(g, [0.42, 2.2, -0.95]);
  rbox(lantern, 0.2, 0.3, 0.2, MAT.iron, [0, 0, 0]);
  const flame = box(lantern, 0.13, 0.2, 0.22, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.9, 0.8) }), [0, 0, 0]);
  add(lantern, new THREE.ConeGeometry(0.19, 0.14, 4), MAT.iron, [0, 0.22, 0], [0, Math.PI / 4, 0]);
  const porch = new THREE.PointLight(0xffab55, 0, 7, 1.8);
  porch.position.set(0.4, 0, 0.1);
  lantern.add(porch);
  anim.night.push({ light: porch, base: 7, mesh: flame });

  // gable and the back slope of the roof (front stays open so you can see in)
  const gable = new THREE.Shape();
  gable.moveTo(-8.2, 0);
  gable.lineTo(-0.9, 0);
  gable.lineTo(-0.9, 0.35);
  gable.lineTo(-4.55, 2.25);
  gable.lineTo(-8.2, 0.35);
  const gableGeo = new THREE.ExtrudeGeometry(gable, { depth: 0.24, bevelEnabled: false });
  for (const x of [-14.22, -0.07]) add(g, gableGeo, MAT.clapboard, [x, 5.2, 0], [0, -Math.PI / 2, 0]).position.x = x + 0.24;
  const slope = Math.atan2(2.05, 3.65);
  const roof = rbox(g, 15.4, 0.16, 4.6, MAT.shingles, [-7, 6.55, -6.55], [-slope, 0, 0]);
  snowables.roofs.push({ pos: roof.position.clone().add(new THREE.Vector3(0, 0.13, 0.04)), rot: roof.rotation.clone(), size: [15.4, 4.6] });
  rbox(g, 15.5, 0.2, 0.3, MAT.darkWood, [-7, 7.62, -4.55]);
  // front rafters, to suggest the missing half
  for (const x of [-14, -7, 0]) rbox(g, 0.18, 0.18, 4.5, MAT.darkWood, [x, 6.45, -2.75], [slope, 0, 0]);
  // chimney with smoke
  rbox(g, 0.9, 2.4, 0.9, MAT.stone, [-4.65, 7.2, -6.8]);
  rbox(g, 1.1, 0.18, 1.1, MAT.rock, [-4.65, 8.45, -6.8]);
  const puffs = [];
  for (let i = 0; i < 12; i += 1) {
    const puff = ball(g, 0.3, new THREE.MeshBasicMaterial({ color: 0xcfc8c0, transparent: true, opacity: 0.15, depthWrite: false }), [-4.65, 8.6, -6.8], null, 10);
    puff.castShadow = false;
    puff.receiveShadow = false;
    puffs.push(puff);
  }
  anim.updates.push((t, dt, weather) => {
    const drift = Math.min(1, (weather?.wind ?? 10) / 45);
    puffs.forEach((puff, i) => {
      const age = (t * 0.12 + i / puffs.length) % 1;
      const s = puffState(age, drift, i, t);
      puff.position.set(s.x, s.y, s.z);
      puff.scale.setScalar(s.scale);
      puff.material.opacity = s.opacity;
    });
  });
  // stone footing along the open front
  box(g, 14.4, 0.3, 0.3, MAT.stone, [-7, -0.05, 0.12]);
}

export function buildHouse(scene, anim, snowables) {
  const house = group(scene);
  shell(house, anim, snowables);
  library(house, anim);
  bedroom(house, anim);
  workshop(house, anim);
  partitions(house);
  // soft fill so the corners are never pure black
  for (const [x, color, power] of [[-11.5, 0xffb870, 7], [-7, 0xd9a878, 5], [-2.4, 0xffb060, 4]]) {
    const light = new THREE.PointLight(color, power, 8.5, 1.7);
    light.position.set(x, 3.6, -3.4);
    house.add(light);
    anim.lamps.push({ light, base: power });
  }
  // dust motes turning in the lamplight
  const n = 260;
  const positions = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) positions.set([between(-13.5, -0.5), between(0.5, 4.2), between(-7.5, -1)], i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTexture, color: 0xffd9a0, size: 0.04, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  house.add(motes);
  anim.updates.push((t) => {
    const p = geo.attributes.position;
    for (let i = 0; i < n; i += 1) {
      p.setY(i, 0.5 + ((positions[i * 3 + 1] + t * 0.05) % 3.7));
      p.setX(i, positions[i * 3] + Math.sin(t * 0.3 + i) * 0.12);
    }
    p.needsUpdate = true;
  });
  return house;
}
