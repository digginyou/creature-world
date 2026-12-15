// Three little shops down the road past the park: Timber & Tack, Seed & Soil,
// Ink & Paper. Each has a readable sign, a striped awning, a display window
// full of small real goods, and a serving counter where he buys and sells.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, glow, canvasTexture } from './kit.js';
import { SHOPS, SHOP_IDS, SHOP_FRONT_X } from './shopData.js';
import { pot, wateringCan } from './outdoors.js';

const own = (m) => { m.userData.ownMaterial = true; return m; };

function signTexture(shop) {
  return canvasTexture(640, 128, (c, w, h) => {
    c.fillStyle = shop.sign;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e8dcc0';
    c.lineWidth = 4;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#f3ead8';
    c.textAlign = 'center';
    c.font = 'bold 58px Georgia, serif';
    c.fillText(shop.name, w / 2, 62);
    c.font = '26px Georgia, serif';
    c.fillStyle = '#d8c9a8';
    c.fillText(shop.trade, w / 2, 100);
  });
}

function hangingSignTexture(id, shop) {
  return canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle = shop.sign;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e8dcc0';
    c.lineWidth = 4;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#f3ead8';
    c.strokeStyle = '#f3ead8';
    if (id === 'hardware') {
      c.save(); c.translate(64, 64); c.rotate(-0.6);
      c.fillRect(-6, -8, 12, 52); // handle
      c.fillRect(-26, -30, 52, 20); // head
      c.restore();
    } else if (id === 'garden') {
      c.beginPath(); c.ellipse(64, 56, 20, 30, 0.5, 0, Math.PI * 2); c.fill();
      c.lineWidth = 5; c.beginPath(); c.moveTo(52, 82); c.quadraticCurveTo(58, 96, 50, 106); c.stroke();
    } else {
      c.fillRect(38, 28, 52, 72);
      c.fillStyle = shop.sign; c.fillRect(60, 28, 4, 72);
      c.fillStyle = '#f3ead8'; c.fillRect(46, 40, 10, 4); c.fillRect(70, 40, 10, 4);
    }
  });
}

function awningTexture(shop) {
  return canvasTexture(128, 128, (c, w, h) => {
    for (let i = 0; i < 8; i += 1) {
      c.fillStyle = shop.awning[i % 2];
      c.fillRect(i * 16, 0, 16, h);
    }
  }, { repeat: [3, 1] });
}

// ---- the goods in the windows: small, real, and recognisable ---------------
function plankStack(g, pos) {
  const s = group(g, pos, 0.15);
  for (let i = 0; i < 3; i += 1) rbox(s, 0.52, 0.035, 0.13, MAT.planks, [0, 0.02 + i * 0.037, (i % 2) * 0.02], [0, (i - 1) * 0.05, 0], 0.006);
  rbox(s, 0.52, 0.035, 0.13, MAT.planks, [0.05, 0.16, 0.1], [0.5, 0.15, 0], 0.006);
}
function paintPots(g, pos) {
  const s = group(g, pos);
  [0xb03a2e, 0x3a5a8a, 0xd9a83a].forEach((c, i) => {
    cyl(s, 0.055, 0.055, 0.09, MAT.tin, [i * 0.13, 0.045, 0], undefined, 14);
    own(cyl(s, 0.057, 0.057, 0.015, std(c, { rough: 0.4 }), [i * 0.13, 0.095, 0], undefined, 14));
    own(cyl(s, 0.056, 0.056, 0.03, std(0xf3ead8, { rough: 0.8 }), [i * 0.13, 0.045, 0], undefined, 14));
  });
}
function nailTin(g, pos) {
  const s = group(g, pos);
  cyl(s, 0.05, 0.045, 0.07, MAT.tin, [0, 0.035, 0], undefined, 12);
  own(cyl(s, 0.045, 0.045, 0.01, std(0x2c2c2c, { rough: 0.6 }), [0, 0.072, 0], undefined, 12));
  for (let i = 0; i < 5; i += 1) cyl(s, 0.0025, 0.0025, 0.04, std(0x666666, { metal: 0.8, rough: 0.3 }), [Math.cos(i * 1.9) * 0.02, 0.09, Math.sin(i * 1.9) * 0.02], [(i % 3 - 1) * 0.3, 0, (i % 2) * 0.3], 5);
  // a packet of screws beside it
  own(rbox(s, 0.09, 0.12, 0.02, std(0xe8dcc0, { map: TEX.page, rough: 0.9 }), [0.12, 0.06, 0.02], [0, -0.3, 0], 0.004));
  own(box(s, 0.07, 0.03, 0.022, std(0x8a6a45, { rough: 0.6 }), [0.12, 0.1, 0.02], [0, -0.3, 0]));
}
function hinge(g, pos) {
  const s = group(g, pos, 0.4);
  const iron = std(0x3a3f46, { metal: 0.85, rough: 0.35 });
  own(box(s, 0.08, 0.11, 0.008, iron, [-0.04, 0.055, 0], [0, 0.5, 0]));
  own(box(s, 0.08, 0.11, 0.008, iron, [0.04, 0.055, 0], [0, -0.5, 0]));
  cyl(s, 0.008, 0.008, 0.12, MAT.brass, [0, 0.055, 0], undefined, 8);
}
function glassPane(g, pos) {
  const s = group(g, pos, -0.2);
  const frame = std(0x8a6a44, { map: TEX.wood, rough: 0.7 });
  own(box(s, 0.3, 0.42, 0.006, MAT.glass, [0, 0.21, 0], [-0.12, 0, 0]));
  for (const [w, h, x, y] of [[0.34, 0.03, 0, 0.42], [0.34, 0.03, 0, 0.005], [0.03, 0.42, -0.155, 0.21], [0.03, 0.42, 0.155, 0.21]]) {
    own(box(s, w, h, 0.02, frame, [x, y, 0.005], [-0.12, 0, 0]));
  }
}
function stringAndGlue(g, pos) {
  const s = group(g, pos);
  own(ball(s, 0.055, std(0xe3d3ae, { rough: 1 }), [0, 0.055, 0], undefined, 14));
  for (const r of [[0.4, 0, 0], [0, 0, 1.1], [1.2, 0.6, 0]]) torus(s, 0.056, 0.004, std(0xc9b285, { rough: 1 }), [0, 0.055, 0], r);
  cyl(s, 0.03, 0.035, 0.09, std(0xf3ead8, { rough: 0.5 }), [0.14, 0.045, 0], undefined, 12);
  own(add(s, new THREE.ConeGeometry(0.02, 0.045, 10), std(0xd9534f, { rough: 0.5 }), [0.14, 0.11, 0]));
  // sandpaper sheets, fanned
  for (let i = 0; i < 3; i += 1) own(box(s, 0.16, 0.004, 0.12, std(0xc9a06a, { rough: 1 }), [0.3, 0.005 + i * 0.005, 0.02], [0, i * 0.35, 0]));
}
function fabricRoll(g, pos) {
  const s = group(g, pos, 0.3);
  own(cyl(s, 0.05, 0.05, 0.36, std(0x9a3b34, { map: TEX.weave, rough: 1 }), [0, 0.05, 0], [0, 0, Math.PI / 2], 14));
  own(cyl(s, 0.045, 0.045, 0.32, std(0x4a6a8a, { map: TEX.weave, rough: 1 }), [0.02, 0.13, 0.03], [0, 0, Math.PI / 2], 14));
}
function seedRack(g, pos) {
  const s = group(g, pos, -0.1);
  rbox(s, 0.42, 0.05, 0.1, MAT.darkWood, [0, 0.025, 0]);
  rbox(s, 0.42, 0.16, 0.02, MAT.darkWood, [0, 0.08, -0.045]);
  [0x5f8a3a, 0xd97a2c, 0x9a7ac8, 0xd9b83a].forEach((c, i) => {
    own(rbox(s, 0.085, 0.125, 0.012, std(c, { rough: 0.8 }), [-0.15 + i * 0.1, 0.11, 0.01], [-0.12, 0, 0], 0.003));
    own(box(s, 0.06, 0.04, 0.013, std(0xf3ead8, { rough: 0.9 }), [-0.15 + i * 0.1, 0.13, 0.012], [-0.12, 0, 0]));
  });
}
function soilAndBulbs(g, pos) {
  const s = group(g, pos);
  own(rbox(s, 0.34, 0.2, 0.15, std(0x4a3520, { rough: 1 }), [0, 0.1, 0], [0, 0.2, 0], 0.04));
  own(box(s, 0.2, 0.1, 0.01, std(0xe8dcc0, { rough: 0.9 }), [0.03, 0.12, 0.078], [0, 0.2, 0]));
  own(box(s, 0.2, 0.03, 0.011, std(0x5f8a3a, { rough: 0.9 }), [0.03, 0.155, 0.078], [0, 0.2, 0]));
  const crate = group(s, [0.32, 0, 0.05], -0.3);
  for (const y of [0.03, 0.09]) for (const z of [-0.07, 0.07]) rbox(crate, 0.2, 0.03, 0.015, MAT.planks, [0, y, z]);
  for (const y of [0.03, 0.09]) for (const x of [-0.1, 0.1]) rbox(crate, 0.015, 0.03, 0.15, MAT.planks, [x, y, 0]);
  for (let i = 0; i < 5; i += 1) own(ball(crate, 0.032, std(0xe3d3ae, { rough: 0.9 }), [-0.05 + (i % 3) * 0.05, 0.11, (i % 2) * 0.05 - 0.02], [1, 1.15, 1], 8));
}
function labelJar(g, pos) {
  const s = group(g, pos);
  cyl(s, 0.05, 0.045, 0.1, MAT.glass, [0, 0.05, 0], undefined, 12);
  for (let i = 0; i < 4; i += 1) {
    const x = Math.cos(i * 1.7) * 0.02;
    const z = Math.sin(i * 1.7) * 0.02;
    cyl(s, 0.004, 0.004, 0.16, MAT.wood, [x, 0.13, z], [(i % 2 - 0.5) * 0.3, 0, (i % 3 - 1) * 0.25], 5);
    own(box(s, 0.045, 0.03, 0.004, std(0xf3ead8, { rough: 0.9 }), [x * 1.6, 0.21, z * 1.6], [0, i * 0.8, 0]));
  }
}
const BOOK_TINTS = [0x6d3326, 0x38432f, 0x5b2430, 0x2c4a6e, 0x7a5a2c, 0x4a3a5e];
function bookRow(g, pos, n = 6) {
  const s = group(g, pos);
  let x = -0.19;
  for (let i = 0; i < n; i += 1) {
    const h = 0.24 + ((i * 37) % 5) * 0.018;
    const w = 0.045 + ((i * 53) % 3) * 0.012;
    own(rbox(s, w, h, 0.17, std(BOOK_TINTS[i % BOOK_TINTS.length], { map: TEX.spine, rough: 0.7 }), [x + w / 2, h / 2, 0], [0, 0, i === n - 1 ? -0.14 : 0], 0.006));
    x += w + 0.008;
  }
  return s;
}
function openBook(g, pos) {
  const s = group(g, pos, 0.3);
  for (const side of [-1, 1]) {
    own(box(s, 0.16, 0.012, 0.22, std(0xffffff, { map: TEX.page, rough: 0.9 }), [side * 0.08, 0.02, 0], [0, 0, side * -0.1]));
    own(box(s, 0.17, 0.008, 0.23, std(0x6d3326, { rough: 0.7 }), [side * 0.08, 0.008, 0], [0, 0, side * -0.1]));
  }
}
function inkAndPaper(g, pos) {
  const s = group(g, pos);
  own(cyl(s, 0.035, 0.04, 0.06, std(0x14181f, { rough: 0.25 }), [0, 0.03, 0], undefined, 12));
  cyl(s, 0.02, 0.02, 0.02, MAT.brass, [0, 0.07, 0], undefined, 10);
  for (let i = 0; i < 3; i += 1) own(box(s, 0.2, 0.008, 0.28, std(0xf6f0de, { map: TEX.page, rough: 0.95 }), [0.17, 0.005 + i * 0.009, 0.02], [0, (i - 1) * 0.08, 0]));
  // pencils in a pot
  cyl(s, 0.04, 0.035, 0.09, MAT.terracotta, [0.34, 0.045, -0.02], undefined, 12);
  [0xd9a83a, 0xb03a2e, 0x3a5a8a, 0x5f8a3a].forEach((c, i) => {
    own(cyl(s, 0.005, 0.005, 0.2, std(c, { rough: 0.6 }), [0.34 + Math.cos(i * 1.8) * 0.015, 0.15, -0.02 + Math.sin(i * 1.8) * 0.015], [(i % 2 - 0.5) * 0.25, 0, (i % 3 - 1) * 0.2], 6));
  });
}
function sketchbookDisplay(g, pos) {
  const s = group(g, pos, -0.25);
  own(rbox(s, 0.24, 0.03, 0.32, std(0xe8dcc0, { map: TEX.page, rough: 0.85 }), [0, 0.015, 0], [0, 0, 0], 0.008));
  own(box(s, 0.24, 0.032, 0.05, std(0x5b2430, { rough: 0.7 }), [0, 0.016, -0.13]));
  own(cyl(s, 0.005, 0.005, 0.22, std(0xd9a83a, { rough: 0.6 }), [0.17, 0.01, 0.05], [0, 0, Math.PI / 2], 6));
  // a ribbon bookmark draped over the edge
  own(box(s, 0.03, 0.004, 0.2, std(0xb03a2e, { rough: 0.7 }), [-0.05, 0.035, 0.08], [0, 0.3, 0]));
  own(add(s, new THREE.ConeGeometry(0.014, 0.04, 8), std(0xd9b24c, { rough: 0.5 }), [-0.02, 0.02, 0.19], [Math.PI, 0, 0]));
}

const WINDOW_GOODS = {
  hardware: [
    [plankStack, [-0.78, 0.58, 0.78]], [paintPots, [-0.18, 0.58, 0.8]], [nailTin, [0.42, 0.58, 0.8]],
    [hinge, [-0.72, 1.28, 0.78]], [glassPane, [-0.25, 1.28, 0.8]], [stringAndGlue, [0.35, 1.28, 0.78]],
    [fabricRoll, [0.75, 0.58, 0.75]],
  ],
  garden: [
    [seedRack, [-0.55, 0.58, 0.8]], [soilAndBulbs, [0.25, 0.58, 0.78]], [labelJar, [0.72, 0.58, 0.8]],
    [seedRack, [0.55, 1.28, 0.8]],
  ],
  books: [
    [bookRow, [-0.55, 0.58, 0.8]], [openBook, [0.25, 0.58, 0.82]], [inkAndPaper, [0.62, 1.28, 0.78]],
    [sketchbookDisplay, [-0.45, 1.28, 0.8]], [bookRow, [0.35, 1.28, 0.8]],
  ],
};

// ---- one storefront ---------------------------------------------------------
function buildShop(scene, id, snowables, anim) {
  const shop = SHOPS[id];
  const g = group(scene, [SHOP_FRONT_X + 1.2, 0, shop.z], -Math.PI / 2);
  const wall = own(std(shop.wall, { map: TEX.clapboard, rough: 0.85, bump: 1.5 }));
  const trim = own(std(shop.trim, { map: TEX.wood, rough: 0.75 }));

  // stone footing and floor
  rbox(g, 2.95, 0.18, 2.65, MAT.stone, [0, 0.09, 0], [0, 0, 0], 0.03);
  box(g, 2.7, 0.04, 2.4, MAT.planks, [0, 0.2, 0]);

  // back and side walls
  box(g, 2.7, 2.2, 0.08, wall, [0, 1.28, -1.2]);
  for (const s of [-1, 1]) box(g, 0.08, 2.2, 2.4, wall, [s * 1.35, 1.28, 0]);
  // front wall, built around the window (x -1.02..0.08, y 0.55..1.75) and door (x 0.55..1.1)
  box(g, 0.33, 2.2, 0.08, wall, [-1.185, 1.28, 1.2]);
  box(g, 0.47, 2.2, 0.08, wall, [0.315, 1.28, 1.2]);
  box(g, 0.25, 2.2, 0.08, wall, [1.225, 1.28, 1.2]);
  box(g, 1.1, 0.37, 0.08, wall, [-0.47, 0.365, 1.2]); // under the window
  box(g, 1.1, 0.45, 0.08, wall, [-0.47, 1.975, 1.2]); // over the window
  box(g, 0.55, 0.3, 0.08, wall, [0.825, 2.05, 1.2]); // over the door
  for (const s of [-1, 1]) rbox(g, 0.12, 2.2, 0.12, trim, [s * 1.35, 1.28, 1.2], [0, 0, 0], 0.02);

  // window frame, mullions, and glass that glows warm after dark
  for (const [w, h, x, y] of [[1.22, 0.07, -0.47, 1.785], [1.22, 0.07, -0.47, 0.515], [0.07, 1.34, -1.055, 1.15], [0.07, 1.34, 0.115, 1.15], [0.045, 1.2, -0.47, 1.15], [1.1, 0.04, -0.47, 1.15]]) {
    rbox(g, w, h, 0.1, trim, [x, y, 1.2], [0, 0, 0], 0.015);
  }
  const pane = own(add(g, new THREE.PlaneGeometry(1.1, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.3, roughness: 0.08, emissive: 0xffb85a, emissiveIntensity: 0.12, depthWrite: false }),
    [-0.47, 1.15, 1.19], [0, 0, 0], false));
  anim.panes.push(pane.material);

  // the serving counter under the window, with its bell and coin dish
  rbox(g, 1.05, 0.05, 0.3, MAT.planks, [0.15, 0.82, 1.36], [0, 0, 0], 0.01);
  for (const x of [-0.3, 0.6]) rbox(g, 0.06, 0.24, 0.06, trim, [x, 0.68, 1.32], [0.5, 0, 0], 0.01);
  const bell = group(g, [0.45, 0.845, 1.36]);
  own(ball(bell, 0.035, MAT.brass, [0, 0.012, 0], [1, 0.55, 1], 12));
  ball(bell, 0.01, MAT.brass, [0, 0.038, 0], undefined, 8);
  cyl(g, 0.055, 0.04, 0.015, MAT.brass, [-0.12, 0.852, 1.36], undefined, 12);
  for (let i = 0; i < 3; i += 1) cyl(g, 0.016, 0.016, 0.004, MAT.brass, [-0.14 + i * 0.025, 0.862, 1.35 + (i % 2) * 0.015], undefined, 10);

  // door with a little window and an OPEN sign
  const door = group(g, [0.825, 0, 1.2]);
  rbox(door, 0.55, 1.9, 0.05, trim, [0, 1.13, 0], [0, 0, 0], 0.015);
  own(box(door, 0.3, 0.42, 0.055, pane.material, [0, 1.62, 0]));
  const openTex = canvasTexture(128, 64, (c, w, h) => {
    c.fillStyle = '#f3ead8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3a2418'; c.font = 'bold 36px Georgia, serif'; c.textAlign = 'center';
    c.fillText('OPEN', w / 2, 44);
  });
  own(add(door, new THREE.PlaneGeometry(0.24, 0.12), new THREE.MeshStandardMaterial({ map: openTex, roughness: 0.9 }), [0, 1.62, 0.032], [0, 0, 0], false));
  ball(door, 0.03, MAT.brass, [-0.2, 1.05, 0.05], undefined, 10);
  rbox(g, 0.7, 0.08, 0.3, MAT.stone, [0.825, 0.22, 1.35], [0, 0, 0], 0.02); // doorstep

  // interior: dark back board and two shelves of goods behind the glass
  own(box(g, 1.7, 1.5, 0.04, std(0x2e2015, { rough: 1 }), [-0.2, 1.05, 0.42]));
  for (const y of [0.56, 1.26]) rbox(g, 1.7, 0.035, 0.42, MAT.darkWood, [-0.2, y, 0.66]);
  for (const [make, pos] of WINDOW_GOODS[id]) make(g, pos);
  if (id === 'garden') {
    pot(g, [-0.75, 1.28, 0.8], 0.5);
    pot(g, [-0.45, 1.28, 0.8], 0.42);
    const sprout = group(g, [-0.75, 1.5, 0.8]);
    own(ball(sprout, 0.07, std(0x5f8a3a, { rough: 0.8 }), [0, 0.03, 0], [1.2, 0.7, 1.2], 8));
    wateringCan(g, [0.78, 1.28, 0.75], 2.6, 0.4);
  }
  if (id === 'hardware') plankStack(g, [0.72, 1.28, 0.72]);

  // awning over window and door
  const awnTex = awningTexture(shop);
  const awn = own(add(g, new THREE.BoxGeometry(2.5, 0.03, 0.62), new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.95, side: THREE.DoubleSide }), [0, 1.94, 1.48], [0.32, 0, 0]));
  awn.castShadow = true;
  own(add(g, new THREE.BoxGeometry(2.5, 0.14, 0.02), new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.95, side: THREE.DoubleSide }), [0, 1.78, 1.76], [0, 0, 0]));
  for (const x of [-1.15, 1.15]) cyl(g, 0.015, 0.015, 0.62, MAT.iron, [x, 1.8, 1.45], [0.9, 0, 0], 6);

  // the big readable sign under the eave, and a hanging sign for the walk down the lane
  const sign = own(add(g, new THREE.BoxGeometry(2.3, 0.38, 0.05),
    new THREE.MeshStandardMaterial({ map: signTexture(shop), roughness: 0.85, emissive: 0x33240f, emissiveMap: signTexture(shop), emissiveIntensity: 0.35 }),
    [0, 2.23, 1.26]));
  sign.castShadow = true;
  rbox(g, 2.42, 0.06, 0.07, trim, [0, 2.45, 1.26]);
  rbox(g, 2.42, 0.06, 0.07, trim, [0, 2.01, 1.26]);
  const bracket = group(g, [1.32, 2.3, 1.45]);
  cyl(bracket, 0.014, 0.014, 0.5, MAT.iron, [0, 0, 0.12], [Math.PI / 2, 0, 0], 6);
  const hangTex = hangingSignTexture(id, shop);
  const hangMat = new THREE.MeshStandardMaterial({ map: hangTex, roughness: 0.85, emissive: 0x33240f, emissiveMap: hangTex, emissiveIntensity: 0.35 });
  const hangSide = std(shop.trim, { rough: 0.8 });
  const hang = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.42), [hangMat, hangMat, hangSide, hangSide, hangSide, hangSide]);
  hang.position.set(0, -0.3, 0.3);
  hang.castShadow = true;
  bracket.add(hang);
  cyl(bracket, 0.006, 0.006, 0.12, MAT.iron, [0, -0.06, 0.3], undefined, 5);

  // pitched roof with gables; snow caps registered in world space. The roof
  // sits a little high so the sign fits in the clear band under the eave.
  const gable = new THREE.Shape();
  gable.moveTo(-1.2, 0); gable.lineTo(1.2, 0); gable.lineTo(0, 0.82);
  for (const s of [-1, 1]) {
    const tri = own(add(g, new THREE.ExtrudeGeometry(gable, { depth: 0.06, bevelEnabled: false }), wall, [s * 1.32 - 0.03, 2.38, 0], [0, Math.PI / 2, 0]));
    tri.castShadow = true;
  }
  rbox(g, 2.7, 0.24, 0.05, trim, [0, 2.44, 1.21]); // frieze board closing wall to eave
  const panels = [];
  for (const s of [-1, 1]) {
    const panel = rbox(g, 3.0, 0.06, 1.78, MAT.shingles, [0, 2.78, s * 0.75], [s * 0.51, 0, 0], 0.02);
    panels.push(panel);
  }
  rbox(g, 3.0, 0.07, 0.16, trim, [0, 3.23, 0], [0, 0, 0], 0.02);
  g.updateMatrixWorld(true);
  for (const panel of panels) {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    panel.getWorldPosition(pos);
    panel.getWorldQuaternion(quat);
    pos.y += 0.09;
    snowables.roofs.push({ pos, rot: new THREE.Euler().setFromQuaternion(quat), size: [3.0, 1.8] });
  }

  // a lantern by the door and warm light spilling from the window at night
  const lantern = group(g, [1.24, 1.95, 1.34]);
  cyl(lantern, 0.012, 0.012, 0.16, MAT.iron, [0, 0.1, 0], [0, 0, 0.5], 5);
  own(cyl(lantern, 0.045, 0.055, 0.1, new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffb85a, emissiveIntensity: 1.4, transparent: true, opacity: 0.9 }), [0.03, 0, 0], undefined, 6));
  own(add(lantern, new THREE.ConeGeometry(0.08, 0.06, 6), MAT.iron, [0.03, 0.08, 0]));
  const glowMesh = glow(lantern, 0.7, [0.03, 0, 0], 0xffc070, 0.55);
  const light = new THREE.PointLight(0xffb060, 0, 8, 1.8);
  light.position.set(-0.2, 1.3, 0.7);
  g.add(light);
  anim.night.push({ light, base: 3.2, mesh: glowMesh });

  return g;
}

// ---- the lane ----------------------------------------------------------------
function laneDressing(scene, snowables) {
  const g = group(scene);
  // dirt apron in front of the storefronts
  const apronMat = MAT.dirt.clone();
  apronMat.side = THREE.DoubleSide;
  const apron = add(g, new THREE.PlaneGeometry(1.95, 9.4), apronMat, [19.78, 0.014, -16.6], [-Math.PI / 2, 0, 0], false);
  apron.receiveShadow = true;
  snowables.paths.push(apronMat);
  // stepping stones from the path to each counter
  for (const id of SHOP_IDS) {
    for (let i = 0; i < 3; i += 1) {
      const st = add(g, new THREE.CylinderGeometry(0.2 + (i % 2) * 0.04, 0.23, 0.05, 9), MAT.rock, [19.15 + i * 0.42, 0.025, SHOPS[id].z + 0.15 + (i % 2) * 0.08], [0, i * 1.3, 0]);
      st.scale.z = 0.8;
    }
  }
  // a signpost where the road meets the lane
  const sign = group(g, [18.95, 0, -12.25], 0.15);
  cyl(sign, 0.05, 0.065, 1.5, MAT.darkWood, [0, 0.75, 0], undefined, 8);
  const boardTex = canvasTexture(256, 80, (c, w, h) => {
    c.fillStyle = '#b08a56'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2b1a0c'; c.font = 'bold 40px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Shops →', w / 2, h / 2);
  });
  const boardSide = std(0x8a6a40, { map: TEX.wood, rough: 0.8 });
  const boardFace = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.8, emissive: 0x3a2410, emissiveMap: boardTex, emissiveIntensity: 0.3 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 0.04), [boardSide, boardSide, boardSide, boardSide, boardFace, boardFace]);
  board.position.set(0.1, 1.32, 0);
  board.rotation.y = Math.PI; // readable walking south from the bridge
  board.castShadow = true;
  sign.add(board);
  ball(sign, 0.05, MAT.darkWood, [0, 1.53, 0], undefined, 8);

  // crates and a barrel by Timber & Tack, pots by Seed & Soil, a book crate by Ink & Paper
  const crate = (x, z, y, ry) => {
    const c = group(g, [x, y, z], ry);
    rbox(c, 0.5, 0.36, 0.5, MAT.planks, [0, 0.18, 0], [0, 0, 0], 0.015);
    for (const yy of [0.06, 0.3]) rbox(c, 0.54, 0.05, 0.54, MAT.darkWood, [0, yy, 0]);
    return c;
  };
  crate(20.35, -12.35, 0, 0.2);
  crate(20.3, -12.4, 0.37, -0.15);
  const barrel = group(g, [20.4, 0, -15.35]);
  cyl(barrel, 0.24, 0.24, 0.55, MAT.wood, [0, 0.28, 0], undefined, 14);
  for (const y of [0.1, 0.46]) torus(barrel, 0.245, 0.012, MAT.iron, [0, y, 0], [Math.PI / 2, 0, 0]);
  snowables.mounds.push({ parent: barrel, p: [0, 0.57, 0], s: [0.2, 0.06, 0.2] });
  for (const [x, z, s] of [[20.3, -15.7, 0.8], [20.35, -17.7, 0.65]]) {
    pot(g, [x, 0, z], s);
    own(ball(g, 0.2 * s, std(0x5f8a3a, { rough: 0.85 }), [x, 0.5 * s + 0.18, z], [1.2, 0.8, 1.2], 10));
    own(ball(g, 0.05, std(0xe8746a, { rough: 0.5 }), [x + 0.12, 0.5 * s + 0.3, z + 0.08], undefined, 8));
  }
  const books = crate(20.35, -20.7, 0, 0.35);
  bookRow(books, [0, 0.36, 0], 5);
  snowables.mounds.push({ parent: g, p: [20.35, 0.78, -12.38], s: [0.22, 0.06, 0.22] });
}

export function buildShops(scene, snowables, anim) {
  for (const id of SHOP_IDS) buildShop(scene, id, snowables, anim);
  laneDressing(scene, snowables);
}
