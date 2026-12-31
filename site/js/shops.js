// Noodle's three shops on their scattered Winterpeg lots (moved
// Dec 23 late at the user's call): Timber & Tack the timber-frame
// workshop on east Main Street, Seed & Soil the glasshouse on
// Market Street, Ink & Paper the bookshop on Elm Avenue. Each has
// a readable sign, a real door standing ajar, and a stocked
// interior visitors and Noodle walk into — shelves, counter and
// centre table full of the goods the economy sells, price board
// by the till. The old clearing is a meadow garden on the trail
// into town.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, glow, canvasTexture, instances, rng } from './kit.js?v=20261230a';
import { SHOPS, SHOP_IDS, SHOP_DIM, SIGN_AT, SIGN_STYLE, SIGN_BACKING, GLASSHOUSE, APRON, apronAlpha, TRAIL, shopSpotPos, shopRotation, shopDoor, GOODS, GOODS_IDS } from './shopData.js?v=20261230a';
import { pot, wateringCan } from './outdoors.js?v=20261230a';
import { registerSwingDoor } from './doors.js?v=20261230a';

const own = (m) => { m.userData.ownMaterial = true; return m; };
const R = rng(7331);

function signTexture(shop) {
  const { canvasW: w, canvasH: h, namePx, tradePx } = SIGN_STYLE;
  return canvasTexture(w, h, (c) => {
    c.fillStyle = shop.sign;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f0e2c2';
    c.lineWidth = 8;
    c.strokeRect(14, 14, w - 28, h - 28);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    // a dark edge under the letters keeps them crisp from the
    // plaza; the warm fill is what glows after dark
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(24,14,6,0.9)';
    c.font = `bold ${namePx}px Georgia, serif`;
    c.lineWidth = 10;
    c.strokeText(shop.name, w / 2, h * 0.38);
    c.fillStyle = '#fff6e2';
    c.fillText(shop.name, w / 2, h * 0.38);
    c.font = `bold ${tradePx}px Georgia, serif`;
    c.lineWidth = 7;
    c.strokeText(shop.trade, w / 2, h * 0.74);
    c.fillStyle = '#eed9a8';
    c.fillText(shop.trade, w / 2, h * 0.74);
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
    [plankStack, [-2.45, 0.72, 2.3]], [paintPots, [-1.55, 0.72, 2.32]], [nailTin, [-0.65, 0.72, 2.32]],
    [hinge, [-2.35, 1.72, 2.3]], [glassPane, [-1.5, 1.72, 2.32]], [stringAndGlue, [-0.7, 1.72, 2.3]],
    [fabricRoll, [-0.35, 0.72, 2.28]],
  ],
  garden: [
    [seedRack, [-2.2, 0.72, 2.32]], [soilAndBulbs, [-1.1, 0.72, 2.3]], [labelJar, [-0.25, 0.72, 2.32]],
    [seedRack, [-0.55, 1.72, 2.32]],
  ],
  books: [
    [inkAndPaper, [-0.55, 1.72, 2.3]], [sketchbookDisplay, [-2.2, 1.72, 2.32]], [bookRow, [-1.35, 1.72, 2.32]],
  ],
};

// ---- shared pieces -----------------------------------------------------------
// glass that glows warm after dark; the sky drives every pane's emissive
function paneMaterial(anim, { side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.3, roughness: 0.08, emissive: 0xffb85a, emissiveIntensity: 0.12, depthWrite: false, side });
  anim.panes.push(m);
  return own(m);
}

// the serving counter under the shop window: shelf, brackets, brass
// bell and coin dish, wide enough for a real shopfront
function counterUnit(g, x, z) {
  rbox(g, 2.3, 0.06, 0.42, MAT.planks, [x, 0.92, z], [0, 0, 0], 0.01);
  for (const dx of [-1.0, 0, 1.0]) rbox(g, 0.07, 0.3, 0.07, MAT.darkWood, [x + dx, 0.76, z - 0.05], [0.5, 0, 0], 0.01);
  const bell = group(g, [x + 0.75, 0.95, z]);
  own(ball(bell, 0.04, MAT.brass, [0, 0.014, 0], [1, 0.55, 1], 12));
  ball(bell, 0.011, MAT.brass, [0, 0.042, 0], undefined, 8);
  cyl(g, 0.06, 0.045, 0.016, MAT.brass, [x - 0.7, 0.958, z], undefined, 12);
  for (let i = 0; i < 3; i += 1) cyl(g, 0.017, 0.017, 0.004, MAT.brass, [x - 0.72 + i * 0.027, 0.968, z - 0.01 + (i % 2) * 0.016], undefined, 10);
}

// the door in its opening (local x 1.2..2.2, 1.9 tall — the same
// door height as the town and the cottage), with its OPEN sign
function doorUnit(g, anim, id, shop, paneMat, style) {
  const { x: dx0, w } = SHOP_DIM.door;
  // the slab stands ajar on its hinge, swung into the shop, so the
  // doorway is a real opening visitors walk through
  const hinge = group(g, [dx0 - w / 2, 0, SHOP_DIM.front]);
  // swinging door (Dec 29): world centre/normal from the same
  // shopDoor() nav uses, so swing-away matches the real street side
  const sd = shopDoor(id);
  const nx = sd.outside[0] - sd.inside[0]; const nz = sd.outside[1] - sd.inside[1];
  const nl = Math.hypot(nx, nz) || 1;
  registerSwingDoor(anim, {
    id, hinge,
    center: [(sd.outside[0] + sd.inside[0]) / 2, (sd.outside[1] + sd.inside[1]) / 2],
    normal: [nx / nl, nz / nl], outsideSign: 1,
  });
  const door = group(hinge, [w / 2, 0, 0]);
  if (style === 'ledged') {
    for (const dx of [-0.33, 0, 0.33]) rbox(door, 0.31, 1.9, 0.06, MAT.darkWood, [dx, 1.13, 0], [0, 0, 0], 0.01);
    for (const y of [0.45, 1.8]) rbox(door, 1.0, 0.14, 0.07, MAT.darkWood, [0, y, 0.01]);
    rbox(door, 1.12, 0.12, 0.07, MAT.darkWood, [0, 1.12, 0.01], [0, 0, 0.62]);
    for (const y of [0.45, 1.8]) box(door, 0.2, 0.06, 0.08, MAT.iron, [-0.42, y, 0.02]);
    torus(door, 0.055, 0.009, MAT.iron, [0.32, 1.08, 0.07], [0.3, 0, 0]);
  } else if (style === 'glass') {
    const frame = own(std(shop.trim, { map: TEX.wood, rough: 0.75 }));
    for (const dx of [-0.45, 0.45]) rbox(door, 0.09, 1.9, 0.06, frame, [dx, 1.13, 0]);
    for (const y of [0.24, 1.13, 2.02]) rbox(door, w, 0.08, 0.06, frame, [0, y, 0]);
    own(box(door, 0.8, 0.82, 0.02, paneMat, [0, 1.58, 0]));
    own(box(door, 0.8, 0.82, 0.02, paneMat, [0, 0.68, 0]));
    ball(door, 0.035, MAT.brass, [-0.34, 1.1, 0.06], undefined, 10);
  } else {
    const trim = own(std(shop.trim, { map: TEX.wood, rough: 0.75 }));
    rbox(door, w, 1.9, 0.06, trim, [0, 1.13, 0], [0, 0, 0], 0.015);
    own(box(door, 0.5, 0.6, 0.065, paneMat, [0, 1.58, 0]));
    ball(door, 0.035, MAT.brass, [-0.36, 1.05, 0.06], undefined, 10);
  }
  const openTex = canvasTexture(128, 64, (c, w2, h) => {
    c.fillStyle = '#f3ead8'; c.fillRect(0, 0, w2, h);
    c.fillStyle = '#3a2418'; c.font = 'bold 36px Georgia, serif'; c.textAlign = 'center';
    c.fillText('OPEN', w2 / 2, 44);
  });
  own(add(door, new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshStandardMaterial({ map: openTex, roughness: 0.9 }), [0, 1.58, 0.045], [0, 0, 0], false));
  rbox(g, 1.25, 0.09, 0.42, MAT.stone, [dx0, 0.13, SHOP_DIM.front + 0.22], [0, 0, 0], 0.02); // doorstep
}

// the big readable sign, at its SIGN_AT spot on the building, with a
// little lamp over it so the lettering reads after dark. Dark board,
// cream letters — the pattern the town signposts settled on.
function signUnit(g, anim, id, shop) {
  const { x, y, z } = SIGN_AT[id];
  const trim = own(std(shop.trim, { map: TEX.wood, rough: 0.75 }));
  if (id === 'garden') {
    // a solid board behind the sign, hung from a fascia beam on the
    // eave, so the lettering reads against dark wood with the glowing
    // glass and roof slope well behind it — mounted flat on the glass
    // the roof panes crossed the sign's top half and washed it out
    const back = own(std(0x1a2a12, { map: TEX.wood, rough: 0.9 }));
    rbox(g, SIGN_BACKING.w, SIGN_BACKING.h, SIGN_BACKING.t, back, [x, y, z + SIGN_BACKING.dz], [0, 0, 0], 0.01);
    const beamY = y + SIGN_BACKING.h / 2 + 0.08;
    rbox(g, SIGN_BACKING.w + 0.15, 0.12, 0.09, trim, [x, beamY, z + SIGN_BACKING.dz]);
    for (const dx of [-2.0, 2.0]) {
      rbox(g, 0.06, 0.18, 0.02, MAT.iron, [x + dx, beamY - 0.07, z + SIGN_BACKING.dz]);
      cyl(g, 0.02, 0.02, 0.34, MAT.iron, [x + dx, y - 0.42, (GLASSHOUSE.glassZ + z + SIGN_BACKING.dz) / 2], [Math.PI / 2, 0, 0], 6);
    }
    for (const s of [-1, 1]) {
      const rise = beamY - GLASSHOUSE.eaveY;
      const run = (z + SIGN_BACKING.dz) - GLASSHOUSE.glassZ;
      cyl(g, 0.035, 0.035, Math.hypot(rise, run), trim, [x + s * 2.55, GLASSHOUSE.eaveY + rise / 2, GLASSHOUSE.glassZ + run / 2], [Math.atan2(run, rise), 0, 0], 6);
    }
  }
  const tex = signTexture(shop);
  const signMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: SIGN_STYLE.emissive, emissiveMap: tex, emissiveIntensity: 0.12 });
  anim.panes.push(signMat); // rides the pane curve: faint by day, glowing at night
  const sign = own(add(g, new THREE.BoxGeometry(SIGN_STYLE.boardW, SIGN_STYLE.boardH, 0.06), signMat, [x, y, z]));
  sign.castShadow = true;
  rbox(g, SIGN_STYLE.boardW + 0.14, 0.08, 0.08, trim, [x, y + SIGN_STYLE.boardH / 2 + 0.03, z]);
  rbox(g, SIGN_STYLE.boardW + 0.14, 0.08, 0.08, trim, [x, y - SIGN_STYLE.boardH / 2 - 0.03, z]);
  // the sign lamps: an iron bar with two little lamps washing the face,
  // lit by a point light in front of the sign (the door lantern's light
  // sits behind the face and never reaches it)
  const lampY = y + SIGN_STYLE.lampUp;
  rbox(g, 2.9, 0.04, 0.04, MAT.iron, [x, lampY, z + 0.42]);
  for (const dx of [-1.3, 1.3]) {
    cyl(g, 0.014, 0.014, 0.44, MAT.iron, [x + dx, y + SIGN_STYLE.boardH / 2 + 0.18, z + 0.21], [Math.PI / 2.6, 0, 0], 5);
    own(cyl(g, 0.04, 0.05, 0.09, new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffb85a, emissiveIntensity: 1.4, transparent: true, opacity: 0.9 }), [x + dx, lampY - 0.06, z + 0.42], undefined, 6));
    own(add(g, new THREE.ConeGeometry(0.07, 0.055, 6), MAT.iron, [x + dx, lampY + 0.01, z + 0.42]));
  }
  const glowMesh = glow(g, 1.4, [x, lampY - 0.05, z + 0.45], 0xffc070, 0.4);
  const light = new THREE.PointLight(0xffc27a, 0, SIGN_STYLE.lampDist, SIGN_STYLE.lampDecay);
  light.position.set(x, lampY, z + SIGN_STYLE.lampOut);
  g.add(light);
  anim.night.push({ light, base: SIGN_STYLE.lampBase, mesh: glowMesh });
}

// a hanging sign on an iron bracket, for the walk up the trail
function hangingUnit(g, anim, id, shop, x, y, z) {
  const bracket = group(g, [x, y, z]);
  cyl(bracket, 0.016, 0.016, 0.62, MAT.iron, [0, 0, 0.15], [Math.PI / 2, 0, 0], 6);
  const hangTex = hangingSignTexture(id, shop);
  const hangMat = new THREE.MeshStandardMaterial({ map: hangTex, roughness: 0.85, emissive: SIGN_STYLE.emissive, emissiveMap: hangTex, emissiveIntensity: 0.12 });
  anim.panes.push(hangMat);
  const hangSide = std(shop.trim, { rough: 0.8 });
  const hang = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.55), [hangMat, hangMat, hangSide, hangSide, hangSide, hangSide]);
  hang.position.set(0, -0.38, 0.38);
  hang.castShadow = true;
  bracket.add(hang);
  cyl(bracket, 0.007, 0.007, 0.14, MAT.iron, [0, -0.07, 0.38], undefined, 5);
}

// a lantern by the door and warm light spilling out at night
function lanternUnit(g, anim, x, y, z, lightPos = [-0.2, 1.3, 0.7], base = 3.2) {
  const lantern = group(g, [x, y, z]);
  cyl(lantern, 0.014, 0.014, 0.2, MAT.iron, [0, 0.12, 0], [0, 0, 0.5], 5);
  own(cyl(lantern, 0.055, 0.065, 0.12, new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffb85a, emissiveIntensity: 1.4, transparent: true, opacity: 0.9 }), [0.04, 0, 0], undefined, 6));
  own(add(lantern, new THREE.ConeGeometry(0.095, 0.07, 6), MAT.iron, [0.04, 0.09, 0]));
  const glowMesh = glow(lantern, 0.85, [0.04, 0, 0], 0xffc070, 0.55);
  const light = new THREE.PointLight(0xffb060, 0, 9, 1.8);
  light.position.set(...lightPos);
  g.add(light);
  anim.night.push({ light, base, mesh: glowMesh });
}

// interior: dark back board and two long shelves of goods behind the
// shop window, at real goods size spread across a real shopfront
function interiorUnit(g, id, goods = WINDOW_GOODS[id]) {
  const { x: wx } = SHOP_DIM.window;
  own(box(g, 3.1, 2.3, 0.05, std(0x2e2015, { rough: 1 }), [wx, 1.65, 1.55]));
  for (const y of [0.7, 1.7]) rbox(g, 3.1, 0.04, 0.55, MAT.darkWood, [wx, y, 2.05]);
  for (const [make, pos] of goods) make(g, pos);
}

// a pitched roof: gable triangles, two panels, ridge cap, snow registered
function roofUnit(g, snowables, { eaveY = SHOP_DIM.wallTop, ridgeY = SHOP_DIM.ridge, halfSpan = 3.1, len = 7.2, mat = MAT.shingles, gableMat, trimMat, caps = true }) {
  const pitch = Math.atan2(ridgeY - eaveY, halfSpan);
  const panelLen = Math.hypot(halfSpan, ridgeY - eaveY) + 0.12;
  const gable = new THREE.Shape();
  gable.moveTo(-SHOP_DIM.front, 0); gable.lineTo(SHOP_DIM.front, 0); gable.lineTo(0, ridgeY - eaveY);
  for (const s of [-1, 1]) {
    const tri = own(add(g, new THREE.ExtrudeGeometry(gable, { depth: 0.08, bevelEnabled: false }), gableMat, [s * (SHOP_DIM.w / 2) - 0.04, eaveY, 0], [0, Math.PI / 2, 0]));
    tri.castShadow = true;
  }
  rbox(g, len - 0.4, 0.3, 0.06, trimMat, [0, eaveY + 0.08, SHOP_DIM.front + 0.01]); // frieze board closing wall to eave
  const panels = [];
  for (const s of [-1, 1]) {
    panels.push(rbox(g, len, 0.07, panelLen, mat, [0, (eaveY + ridgeY) / 2, s * halfSpan / 2], [s * pitch, 0, 0], 0.02));
  }
  rbox(g, len, 0.08, 0.18, trimMat, [0, ridgeY + 0.02, 0], [0, 0, 0], 0.02);
  if (caps) {
    g.updateMatrixWorld(true);
    for (const panel of panels) {
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      panel.getWorldPosition(pos);
      panel.getWorldQuaternion(quat);
      pos.y += 0.1;
      snowables.roofs.push({ pos, rot: new THREE.Euler().setFromQuaternion(quat), size: [len, panelLen] });
    }
  }
  return panels;
}

// the standard two-storey front wall, built around the shop window
// (x -2.8..-0.2, y 0.7..2.6), the door (x 1.2..2.2) and three upper
// windows (y 3.45..4.65); the sign band between floors stays solid
function frontWall(g, wallMat, trimMat) {
  const F = SHOP_DIM.front;
  const top = SHOP_DIM.wallTop;
  const h = top - 0.18;
  const cy = 0.18 + h / 2;
  // ground floor piers and spandrels
  box(g, 0.5, h, 0.1, wallMat, [-3.05, cy, F]);
  box(g, 1.4, h, 0.1, wallMat, [0.5, cy, F]);
  box(g, 1.1, h, 0.1, wallMat, [2.75, cy, F]);
  box(g, 2.6, 0.52, 0.1, wallMat, [-1.5, 0.44, F]); // under the window
  box(g, 2.6, top - 2.6, 0.1, wallMat, [-1.5, (top + 2.6) / 2, F]); // over the window, sign band + upper wall
  box(g, 1.0, top - 2.08, 0.1, wallMat, [1.7, (top + 2.08) / 2, F]); // over the door
  for (const s of [-1, 1]) rbox(g, 0.16, h, 0.16, trimMat, [s * (SHOP_DIM.w / 2), cy, F], [0, 0, 0], 0.02);
  // a floor band between storeys
  rbox(g, SHOP_DIM.w + 0.1, 0.14, 0.06, trimMat, [0, 2.78, F + 0.04]);
}

// shop window frame, mullions, and glass in the standard opening
function windowUnit(g, trimMat, paneMat) {
  const { x, w, y0, y1 } = SHOP_DIM.window;
  const F = SHOP_DIM.front;
  const cy = (y0 + y1) / 2;
  for (const [bw, bh, bx, by] of [
    [w + 0.16, 0.09, x, y1 + 0.04], [w + 0.16, 0.09, x, y0 - 0.04],
    [0.09, y1 - y0 + 0.1, x - w / 2 - 0.04, cy], [0.09, y1 - y0 + 0.1, x + w / 2 + 0.04, cy],
    [0.055, y1 - y0, x - w / 6, cy], [0.055, y1 - y0, x + w / 6, cy],
    [w, 0.05, x, cy],
  ]) {
    rbox(g, bw, bh, 0.12, trimMat, [bx, by, F], [0, 0, 0], 0.015);
  }
  own(add(g, new THREE.PlaneGeometry(w, y1 - y0), paneMat, [x, cy, F - 0.01], [0, 0, 0], false));
}

// two upper-storey windows flanking the sign, with sills, glowing
// after dark like the town's — a lived-in second floor over the shop
function upperWindows(g, trimMat, paneMat, snowables) {
  for (const x of [-2.45, 2.45]) {
    const y = 4.05;
    rbox(g, 1.0, 1.3, 0.08, trimMat, [x, y, SHOP_DIM.front + 0.01]);
    own(add(g, new THREE.PlaneGeometry(0.84, 1.14), paneMat, [x, y, SHOP_DIM.front + 0.06], [0, 0, 0], false));
    rbox(g, 0.045, 1.14, 0.04, trimMat, [x, y, SHOP_DIM.front + 0.07]);
    rbox(g, 0.84, 0.045, 0.04, trimMat, [x, y, SHOP_DIM.front + 0.07]);
    rbox(g, 1.14, 0.08, 0.18, trimMat, [x, y - 0.69, SHOP_DIM.front + 0.05]);
    snowables.mounds.push({ parent: g, p: [x, y - 0.62, SHOP_DIM.front + 0.05], s: [0.45, 0.05, 0.07] });
  }
}

// stone footing and plank floor every shop stands on
function footing(g) {
  rbox(g, SHOP_DIM.w + 0.35, 0.18, SHOP_DIM.d + 0.35, MAT.stone, [0, 0.09, 0], [0, 0, 0], 0.03);
  box(g, SHOP_DIM.w, 0.04, SHOP_DIM.d, MAT.planks, [0, 0.2, 0]);
}

// side and back walls at the shared two-storey height
function shellWalls(g, wallMat) {
  const h = SHOP_DIM.wallTop - 0.18;
  const cy = 0.18 + h / 2;
  box(g, SHOP_DIM.w, h, 0.1, wallMat, [0, cy, -SHOP_DIM.front]);
  for (const s of [-1, 1]) box(g, 0.1, h, SHOP_DIM.d, wallMat, [s * (SHOP_DIM.w / 2), cy, 0]);
}


// ---- stocked interiors -------------------------------------------------------
// Shelf runs, centre table and counter matching shopBlockers(), filled
// with the goods INTERIOR_DISPLAY lists. Bulk smalls (books, packets,
// pots, cans) are instanced so a stocked shop stays a handful of draw
// calls; hero pieces reuse the window-goods builders at real size.
const TINTS = [0xb03a2e, 0x3a5a8a, 0xd9a83a, 0x5f8a3a, 0x9a7ac8, 0xe8dcc0, 0x6d3326, 0x2c4a6e];
function shelfRun(g, x, z, ry, len) {
  const s = group(g, [x, 0, z], ry);
  for (const dx of [-len / 2 + 0.06, len / 2 - 0.06]) rbox(s, 0.08, 2.3, 0.42, MAT.darkWood, [dx, 1.37, 0]);
  for (const y of [0.32, 0.92, 1.52, 2.12]) rbox(s, len, 0.05, 0.44, MAT.planks, [0, y, 0]);
  rbox(s, len, 2.3, 0.04, MAT.darkWood, [0, 1.37, -0.21]);
  return s;
}
function centreTable(g) {
  const t = group(g, [-0.1, 0, -0.4]);
  rbox(t, 1.7, 0.06, 0.9, MAT.planks, [0, 0.88, 0], [0, 0, 0], 0.01);
  rbox(t, 1.55, 0.04, 0.78, MAT.planks, [0, 0.3, 0]);
  for (const dx of [-0.76, 0.76]) for (const dz of [-0.36, 0.36]) rbox(t, 0.08, 0.88, 0.08, MAT.darkWood, [dx, 0.44, dz]);
  return t;
}
function priceBoard(g, id) {
  const goods = GOODS_IDS.filter((k) => GOODS[k].shop === id);
  const tex = canvasTexture(512, 640, (c, w, h) => {
    c.fillStyle = '#2e2419'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f0e2c2'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = '#fff6e2'; c.textAlign = 'center';
    c.font = 'bold 54px Georgia, serif';
    c.fillText(SHOPS[id].name, w / 2, 84);
    c.font = '40px Georgia, serif'; c.textAlign = 'left';
    goods.forEach((k, i) => {
      const y = 168 + i * 52;
      c.fillStyle = '#eed9a8';
      c.fillText(GOODS[k].name.replace(/^an? /, ''), 48, y);
      c.textAlign = 'right';
      c.fillText(`${GOODS[k].price}c`, w - 48, y);
      c.textAlign = 'left';
    });
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xffe9c4, emissiveMap: tex, emissiveIntensity: 0.08 });
  own(add(g, new THREE.PlaneGeometry(0.85, 1.06), mat, [0.62, 1.72, SHOP_DIM.front - 0.08], [0, Math.PI, 0], false));
  rbox(g, 0.95, 1.16, 0.04, MAT.darkWood, [0.62, 1.72, SHOP_DIM.front - 0.04]);
}
function hangingLamps(g, anim) {
  for (const [x, z] of [[-1.4, 0.4], [1.2, -0.9]]) {
    cyl(g, 0.012, 0.012, 0.5, MAT.iron, [x, 2.55, z], undefined, 5);
    own(cyl(g, 0.07, 0.09, 0.14, new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffb85a, emissiveIntensity: 1.5, transparent: true, opacity: 0.92 }), [x, 2.24, z], undefined, 8));
    own(add(g, new THREE.ConeGeometry(0.13, 0.09, 8), MAT.iron, [x, 2.35, z]));
    const glowMesh = glow(g, 1.1, [x, 2.24, z], 0xffc070, 0.5);
    const light = new THREE.PointLight(0xffc27a, 0, 7, 1.7);
    light.position.set(x, 2.2, z);
    g.add(light);
    anim.night.push({ light, base: 2.6, mesh: glowMesh });
  }
}
function tagRow(g, x, y, z, n, ry = 0) {
  const tags = [];
  for (let i = 0; i < n; i += 1) tags.push({ p: [x + (i - (n - 1) / 2) * 0.42, y, z], s: [0.16, 0.09, 0.01], r: [0, ry, 0], c: 0xf3ead8 });
  instances(g, new THREE.BoxGeometry(1, 1, 1), std(0xffffff, { rough: 0.9 }), tags, { shadow: false });
}
const boxInstances = (g, list) => instances(g, new THREE.BoxGeometry(1, 1, 1), std(0xffffff, { rough: 0.8 }), list, { shadow: false });
const cylInstances = (g, list) => instances(g, new THREE.CylinderGeometry(0.5, 0.5, 1, 10), std(0xffffff, { rough: 0.6 }), list, { shadow: false });

function stockedInterior(g, anim, id) {
  const F = SHOP_DIM.front;
  // ceiling + beams over the ground floor (the glasshouse keeps its glass)
  if (id !== 'garden') {
    box(g, SHOP_DIM.w, 0.08, SHOP_DIM.d, MAT.planks, [0, 2.84, 0]);
    for (const z of [-1.9, -0.4, 1.1]) rbox(g, SHOP_DIM.w, 0.14, 0.12, MAT.darkWood, [0, 2.74, z]);
  }
  // warm rug in the middle of the floor, clear of the door path
  own(box(g, 2.6, 0.02, 2.2, std(id === 'books' ? 0x5b2430 : id === 'garden' ? 0x4a6a3a : 0x7a4a2c, { map: TEX.weave, rough: 1 }), [-0.4, 0.235, -0.2]));
  hangingLamps(g, anim);
  priceBoard(g, id);
  const back = shelfRun(g, -0.4, -2.4, 0, 5.2);
  const left = shelfRun(g, -2.9, -0.65, Math.PI / 2, 3.0);
  const right = shelfRun(g, 2.9, -1.0, -Math.PI / 2, 2.4);
  const table = centreTable(g);
  tagRow(g, -0.4, 0.98, -2.14, 6);
  tagRow(g, -0.4, 1.58, -2.14, 6);
  const levels = [0.35, 0.95, 1.55, 2.15];
  if (id === 'hardware') {
    // planks leaning and stacked, paint cans and tins in rows
    const planks = [];
    for (let i = 0; i < 14; i += 1) planks.push({ p: [-2.2 + (i % 7) * 0.24, 0.55 + Math.floor(i / 7) * 0.62, -2.42], s: [0.18, 1.05, 0.05], r: [0.18, 0, 0], c: 0xc9a06a });
    boxInstances(g, planks);
    const cans = [];
    for (let i = 0; i < 20; i += 1) cans.push({ p: [0.1 + (i % 10) * 0.21, levels[1 + Math.floor(i / 10)] + 0.09, -2.4], s: [0.15, 0.18, 0.15], c: TINTS[i % TINTS.length] });
    cylInstances(g, cans);
    paintPots(back, [-1.9, 1.55, 0.02]); nailTin(back, [-1.1, 1.55, 0.02]); hinge(back, [-0.3, 1.55, 0.02]);
    glassPane(back, [1.15, 0.35, 0.05]); glassPane(back, [1.75, 0.35, 0.02]);
    stringAndGlue(table, [-0.55, 0.91, -0.1]); fabricRoll(table, [0.25, 0.91, 0.05]); plankStack(table, [0.45, 0.32, 0]);
    // hammers and saws on the left run, rope coils and buckets right
    const hammers = [];
    for (let i = 0; i < 5; i += 1) hammers.push({ p: [-2.88, 1.25, -1.7 + i * 0.42], s: [0.05, 0.42, 0.05], r: [0, 0, 0.12], c: 0x8a6a44 });
    boxInstances(g, hammers);
    const heads = [];
    for (let i = 0; i < 5; i += 1) heads.push({ p: [-2.86, 1.48, -1.7 + i * 0.42], s: [0.07, 0.09, 0.2], c: 0x3a3f46 });
    boxInstances(g, heads);
    for (let i = 0; i < 4; i += 1) {
      own(box(left, 0.5, 0.11, 0.01, std(0xb9c0c8, { metal: 0.85, rough: 0.3 }), [-0.8 + i * 0.5, 0.62, 0.05], [0, 0, -0.18]));
      rbox(left, 0.1, 0.14, 0.03, MAT.darkWood, [-1.05 + i * 0.5, 0.6, 0.05], [0, 0, -0.18], 0.01);
    }
    for (let i = 0; i < 5; i += 1) torus(right, 0.14, 0.045, std(0xc9b285, { rough: 1 }), [-0.8 + i * 0.4, 1.72, 0.02], [0.2, 0, 0]);
    const buckets = [];
    for (let i = 0; i < 4; i += 1) buckets.push({ p: [2.88, 0.52, -1.8 + i * 0.45], s: [0.34, 0.34, 0.34], c: 0x8a929c });
    cylInstances(g, buckets);
    for (let i = 0; i < 3; i += 1) {
      rbox(right, 0.52, 0.24, 0.26, std(TINTS[i], { rough: 0.6 }), [-0.6 + i * 0.62, 1.07, 0], [0, 0.05, 0], 0.02);
      rbox(right, 0.3, 0.05, 0.06, MAT.darkWood, [-0.6 + i * 0.62, 1.22, 0]);
    }
    nailTin(table, [-0.1, 0.91, 0.18]); paintPots(table, [0.55, 0.91, -0.22]);
  } else if (id === 'garden') {
    const packets = [];
    for (let i = 0; i < 24; i += 1) packets.push({ p: [-2.35 + (i % 12) * 0.19, levels[2 + Math.floor(i / 12)] + 0.11, -2.36], s: [0.15, 0.22, 0.02], r: [-0.1, 0, 0], c: TINTS[i % TINTS.length] });
    boxInstances(g, packets);
    const pots = [];
    for (let i = 0; i < 16; i += 1) pots.push({ p: [-2.88, levels[Math.floor(i / 8)] + 0.11, -1.75 + (i % 8) * 0.34], s: [0.24, 0.22, 0.24], c: 0xb06a48 });
    cylInstances(g, pots);
    const plants = [];
    for (let i = 0; i < 14; i += 1) plants.push({ p: [-1.9 + (i % 7) * 0.42, levels[1] + 0.2, -2.4 + Math.floor(i / 7) * 0.02], s: [0.3, 0.34, 0.3], c: i % 3 ? 0x5f8a3a : 0x7fae5a });
    instances(g, new THREE.SphereGeometry(0.5, 8, 6), std(0xffffff, { rough: 0.9 }), plants, { shadow: false });
    const plantPots = [];
    for (let i = 0; i < 14; i += 1) plantPots.push({ p: [-1.9 + (i % 7) * 0.42, levels[1] + 0.02, -2.4], s: [0.2, 0.16, 0.2], c: 0xb06a48 });
    cylInstances(g, plantPots);
    seedRack(table, [-0.5, 0.91, -0.05]); labelJar(table, [0.25, 0.91, 0.1]);
    soilAndBulbs(back, [1.55, 0.35, 0.02]); soilAndBulbs(right, [-0.5, 0.35, 0.02]);
    for (let i = 0; i < 5; i += 1) wateringCan(g, [2.82, levels[1], -1.75 + i * 0.42], -Math.PI / 2, 0.42);
    const trowels = [];
    for (let i = 0; i < 6; i += 1) trowels.push({ p: [0.45 + i * 0.09, 0.95, -0.28], s: [0.05, 0.02, 0.3], r: [0, i * 0.2, 0], c: 0x8a929c });
    boxInstances(table, trowels);
    const trays = [];
    for (let i = 0; i < 6; i += 1) trays.push({ p: [-0.6 + (i % 3) * 0.55, 0.38 + Math.floor(i / 3) * 0.02, 0.05], s: [0.48, 0.06, 0.34], c: 0x3a3f46 });
    boxInstances(table, trays);
    for (let i = 0; i < 4; i += 1) {
      pot(right, [-0.75 + i * 0.5, 1.55, 0.02], 0.55);
      own(ball(right, 0.12, std(TINTS[i], { rough: 0.6 }), [-0.75 + i * 0.5, 1.98, 0.02], [1.1, 0.75, 1.1], 8));
    }
  } else {
    // bookcases: instanced spines filling back and side runs
    const books = [];
    for (const y of levels) {
      let x = -2.85;
      while (x < 1.9) {
        const w = 0.05 + ((books.length * 37) % 4) * 0.014;
        const h = 0.34 + ((books.length * 53) % 5) * 0.035;
        books.push({ p: [x + w / 2, y + h / 2, -2.42], s: [w, h, 0.24], c: BOOK_TINTS[books.length % BOOK_TINTS.length] });
        x += w + 0.012;
      }
    }
    for (const y of levels.slice(0, 3)) {
      let z = -2.0;
      while (z < 0.55) {
        const w = 0.05 + ((books.length * 41) % 4) * 0.014;
        const h = 0.34 + ((books.length * 59) % 5) * 0.035;
        books.push({ p: [-2.9, y + h / 2, z + w / 2], s: [0.24, h, w], c: BOOK_TINTS[books.length % BOOK_TINTS.length] });
        z += w + 0.012;
      }
    }
    boxInstances(g, books);
    const notebooks = [];
    for (let i = 0; i < 12; i += 1) notebooks.push({ p: [2.88, levels[1 + Math.floor(i / 6)] + 0.16, -1.75 + (i % 6) * 0.3], s: [0.05, 0.32, 0.24], c: TINTS[i % TINTS.length] });
    boxInstances(g, notebooks);
    const envelopes = [];
    for (let i = 0; i < 14; i += 1) envelopes.push({ p: [-0.65 + (i % 7) * 0.19, 0.93 + Math.floor(i / 7) * 0.012, 0.22], s: [0.17, 0.008, 0.11], r: [0, (i % 3 - 1) * 0.15, 0], c: 0xf3ead8 });
    boxInstances(table, envelopes);
    inkAndPaper(table, [-0.55, 0.91, -0.18]); sketchbookDisplay(table, [0.35, 0.91, -0.05]);
    openBook(table, [0.1, 0.32, 0.05]); bookRow(table, [-0.55, 0.32, -0.05], 7);
    for (let i = 0; i < 4; i += 1) openBook(right, [-0.75 + i * 0.5, 1.55, 0.02]);
    const ribbons = [];
    for (let i = 0; i < 8; i += 1) ribbons.push({ p: [2.86, 1.72, -1.7 + i * 0.2], s: [0.02, 0.34, 0.05], c: TINTS[i % TINTS.length] });
    boxInstances(g, ribbons);
  }
  return { back, left, right, table };
}

// ---- Timber & Tack: the timber-frame workshop -------------------------------
function shopGroup(scene, id) {
  const [x, z] = SHOPS[id].at;
  return group(scene, [x, 0, z], shopRotation(id)); // front toward its street
}

function buildTimber(scene, snowables, anim) {
  const shop = SHOPS.hardware;
  const g = shopGroup(scene, 'hardware');
  const plaster = own(std(0xd9c4a3, { map: TEX.clapboard, rough: 0.9, bump: 1.2, side: THREE.DoubleSide }));
  const beam = own(std(0x4a3220, { map: TEX.wood, rough: 0.8 }));
  const paneMat = paneMaterial(anim);

  footing(g);
  shellWalls(g, plaster);
  frontWall(g, plaster, beam);
  // exposed timber frame: posts, rails and braces over the plaster
  const top = SHOP_DIM.wallTop;
  for (const s of [-1, 1]) {
    rbox(g, 0.18, top - 0.18, 0.18, beam, [s * (SHOP_DIM.w / 2), (top + 0.18) / 2, -SHOP_DIM.front], [0, 0, 0], 0.02);
    for (const y of [top - 0.12, 2.78, 0.35]) rbox(g, 0.12, 0.16, SHOP_DIM.d, beam, [s * (SHOP_DIM.w / 2 + 0.03), y, 0]);
    for (const z of [-1.9, 0, 1.9]) rbox(g, 0.12, top - 0.18, 0.12, beam, [s * (SHOP_DIM.w / 2 + 0.03), (top + 0.18) / 2, z]);
    rbox(g, 0.1, 2.0, 0.1, beam, [s * (SHOP_DIM.w / 2 + 0.03), 1.55, -0.95], [0.65, 0, 0]);
    rbox(g, 0.1, 2.0, 0.1, beam, [s * (SHOP_DIM.w / 2 + 0.03), 1.55, 0.95], [-0.65, 0, 0]);
    rbox(g, 0.1, 1.8, 0.1, beam, [s * (SHOP_DIM.w / 2 + 0.03), 3.95, -0.95], [-0.6, 0, 0]);
    rbox(g, 0.1, 1.8, 0.1, beam, [s * (SHOP_DIM.w / 2 + 0.03), 3.95, 0.95], [0.6, 0, 0]);
  }
  rbox(g, SHOP_DIM.w + 0.15, 0.17, 0.12, beam, [0, top - 0.1, SHOP_DIM.front + 0.02]);
  rbox(g, SHOP_DIM.w + 0.15, 0.15, 0.12, beam, [0, 0.3, SHOP_DIM.front + 0.02]);
  for (const x of [-2.9, -0.1, 2.9]) rbox(g, 0.13, 2.6, 0.13, beam, [x, 1.5, SHOP_DIM.front + 0.03]);
  for (const s of [-1, 1]) rbox(g, 0.1, 0.95, 0.1, beam, [s * 3.0, 4.65, SHOP_DIM.front + 0.03], [0, 0, s * 0.6]);

  windowUnit(g, beam, paneMat);
  upperWindows(g, beam, paneMat, snowables);
  counterUnit(g, -1.3, 2.0);
  doorUnit(g, anim, 'hardware', shop, paneMat, 'ledged');
  interiorUnit(g, 'hardware');
  stockedInterior(g, anim, 'hardware');

  // a lean-to porch over the shopfront, posts at the plaza edge; the
  // sign hangs on the wall above it, clear of the porch roof
  for (const x of [-3.0, 3.0]) cyl(g, 0.07, 0.085, 2.95, beam, [x, 1.48, 4.15], undefined, 8);
  const lean = rbox(g, 6.7, 0.06, 1.65, MAT.planks, [0, 3.08, 3.5], [0.22, 0, 0], 0.01);
  g.updateMatrixWorld(true);
  {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    lean.getWorldPosition(pos);
    lean.getWorldQuaternion(quat);
    pos.y += 0.08;
    snowables.roofs.push({ pos, rot: new THREE.Euler().setFromQuaternion(quat), size: [6.7, 1.65] });
  }
  signUnit(g, anim, 'hardware', shop);
  hangingUnit(g, anim, 'hardware', shop, 3.0, 2.85, 4.15);
  lanternUnit(g, anim, -3.0, 2.55, 4.2, [-1.5, 1.6, 2.2]);

  roofUnit(g, snowables, { gableMat: plaster, trimMat: beam });
  for (const s of [-1, 1]) {
    rbox(g, 0.4, 0.14, 0.14, beam, [s * (SHOP_DIM.w / 2 + 0.25), SHOP_DIM.ridge - 0.08, 0]);
    rbox(g, 0.11, 1.9, 0.11, beam, [s * (SHOP_DIM.w / 2 + 0.02), (SHOP_DIM.wallTop + SHOP_DIM.ridge) / 2, 0]);
  }

  // the yard: plank stacks, a sawbuck with a log, firewood, crates, a barrel
  const yard = group(g, [-4.15, 0, 3.6], 0.1);
  for (let i = 0; i < 6; i += 1) rbox(yard, 1.6, 0.05, 0.22, MAT.planks, [0, 0.05 + i * 0.052, (i % 2) * 0.04], [0, (i - 2) * 0.03, 0], 0.008);
  for (let i = 0; i < 4; i += 1) rbox(yard, 1.6, 0.05, 0.22, MAT.planks, [0.2, 0.38 + i * 0.052, 0.06], [0, 0.12, 0], 0.008);
  const buck = group(yard, [-0.2, 0, 1.3], 0.4);
  for (const dx of [-0.4, 0.4]) for (const s of [-1, 1]) rbox(buck, 0.07, 0.65, 0.07, beam, [dx, 0.28, s * 0.12], [s * 0.5, 0, 0]);
  cyl(buck, 0.11, 0.12, 1.1, MAT.bark, [0, 0.62, 0], [0, 0, Math.PI / 2], 10);
  const saw = group(buck, [0.12, 0.69, 0.16], 0.3);
  own(box(saw, 0.55, 0.12, 0.008, std(0xb9c0c8, { metal: 0.85, rough: 0.3 }), [0, 0, 0], [0.2, 0, -0.15]));
  rbox(saw, 0.1, 0.14, 0.03, MAT.darkWood, [-0.33, -0.01, 0], [0.2, 0, -0.15], 0.01);
  const woodpile = group(g, [3.95, 0, 1.2], 0.05);
  for (let row = 0; row < 4; row += 1) for (let i = 0; i < 5 - row; i += 1) {
    cyl(woodpile, 0.08, 0.08, 0.7, MAT.bark, [(i - (4 - row) / 2) * 0.17, 0.08 + row * 0.14, 0], [Math.PI / 2, 0, 0], 8);
  }
  const crate = (x, z, y, ry) => {
    const c = group(g, [x, y, z], ry);
    rbox(c, 0.62, 0.44, 0.62, MAT.planks, [0, 0.22, 0], [0, 0, 0], 0.015);
    for (const yy of [0.07, 0.37]) rbox(c, 0.66, 0.06, 0.66, MAT.darkWood, [0, yy, 0]);
    return c;
  };
  crate(-3.95, 4.35, 0, 0.2);
  crate(-3.9, 4.3, 0.45, -0.15);
  const barrel = group(g, [4.05, 0, 3.2]);
  cyl(barrel, 0.28, 0.28, 0.66, MAT.wood, [0, 0.33, 0], undefined, 14);
  for (const y of [0.12, 0.55]) torus(barrel, 0.285, 0.013, MAT.iron, [0, y, 0], [Math.PI / 2, 0, 0]);
  snowables.mounds.push({ parent: barrel, p: [0, 0.68, 0], s: [0.23, 0.06, 0.23] });
  snowables.mounds.push({ parent: g, p: [-3.9, 0.93, 4.3], s: [0.26, 0.06, 0.26] });
  // a ladder leaning by the door, up toward the porch roof
  const ladder = group(g, [3.55, 0, 3.5], -0.15);
  for (const dx of [-0.19, 0.19]) rbox(ladder, 0.055, 3.4, 0.045, MAT.wood, [dx, 1.55, 0], [-0.28, 0, 0]);
  for (let i = 0; i < 8; i += 1) {
    const h = -1.3 + i * 0.37;
    cyl(ladder, 0.02, 0.02, 0.38, MAT.wood, [0, 1.55 + h * Math.cos(0.28), -h * Math.sin(0.28)], [0, 0, Math.PI / 2], 6);
  }
  return g;
}

// ---- Seed & Soil: the glasshouse ---------------------------------------------
function buildSeed(scene, snowables, anim) {
  const shop = SHOPS.garden;
  const g = shopGroup(scene, 'garden');
  const frame = own(std(shop.trim, { map: TEX.wood, rough: 0.7 }));
  const brick = own(std(0xa06048, { map: TEX.stone, rough: 0.95, bump: 2, side: THREE.DoubleSide }));
  const glass = paneMaterial(anim, { side: THREE.DoubleSide });
  const { eaveY, ridgeY, halfSpan } = GLASSHOUSE;
  const F = SHOP_DIM.front;

  footing(g);
  // a brick base a metre high, then glass to the eaves
  box(g, SHOP_DIM.w, 0.82, 0.1, brick, [0, 0.59, -F]);
  for (const s of [-1, 1]) box(g, 0.1, 0.82, SHOP_DIM.d, brick, [s * (SHOP_DIM.w / 2), 0.59, 0]);
  box(g, 4.5, 0.82, 0.1, brick, [-1.05, 0.59, F]);
  box(g, 1.1, 0.82, 0.1, brick, [2.75, 0.59, F]);
  box(g, 1.0, eaveY - 2.08, 0.1, brick, [1.7, (eaveY + 2.08) / 2, F]); // over the door
  // glass panes with green frame bars, front, sides and back
  const glassWall = (w, x, z, ry) => {
    const s = group(g, [x, 0, z], ry);
    const h = eaveY - 1.0;
    own(add(s, new THREE.PlaneGeometry(w, h), glass, [0, 1.0 + h / 2, 0], [0, 0, 0], false));
    for (const y of [1.0, 2.35, 3.7, eaveY]) rbox(s, w + 0.06, 0.07, 0.08, frame, [0, y, 0]);
    const bars = Math.max(2, Math.round(w / 0.85));
    for (let i = 0; i <= bars; i += 1) rbox(s, 0.065, h + 0.05, 0.08, frame, [-w / 2 + (i * w) / bars, 1.0 + h / 2, 0]);
    return s;
  };
  glassWall(4.5, -1.05, F, 0); // front, left of the door
  glassWall(1.1, 2.75, F, 0);
  glassWall(SHOP_DIM.w, 0, -F, Math.PI);
  glassWall(SHOP_DIM.d, -(SHOP_DIM.w / 2), 0, Math.PI / 2);
  glassWall(SHOP_DIM.d, SHOP_DIM.w / 2, 0, -Math.PI / 2);
  for (const s of [-1, 1]) rbox(g, 0.14, eaveY - 0.18, 0.14, frame, [s * (SHOP_DIM.w / 2), (eaveY + 0.18) / 2, F], [0, 0, 0], 0.02);

  counterUnit(g, -0.4, F + 0.22);
  doorUnit(g, anim, 'garden', shop, glass, 'glass');
  signUnit(g, anim, 'garden', shop);
  const post = group(g, [4.1, 0, 3.9]);
  cyl(post, 0.05, 0.06, 2.6, frame, [0, 1.3, 0], undefined, 8);
  hangingUnit(post, anim, 'garden', shop, 0, 2.55, 0);
  lanternUnit(g, anim, 2.55, 2.4, F + 0.18, [0, 1.8, 0], 3.6);

  // a glass roof: two slopes of panes in green rafters, no snow caps —
  // the warmth inside melts it off (the frame and sign still carry snow)
  const pitch = Math.atan2(ridgeY - eaveY, halfSpan);
  const panelLen = Math.hypot(halfSpan, ridgeY - eaveY) + 0.1;
  for (const s of [-1, 1]) {
    const slope = group(g, [0, (eaveY + ridgeY) / 2, s * halfSpan / 2], 0);
    slope.rotation.x = s * pitch;
    own(add(slope, new THREE.PlaneGeometry(SHOP_DIM.w + 0.3, panelLen), glass, [0, 0, 0], [-Math.PI / 2, 0, 0], false));
    for (let i = 0; i <= 8; i += 1) rbox(slope, 0.065, 0.06, panelLen, frame, [-(SHOP_DIM.w / 2 + 0.15) + i * ((SHOP_DIM.w + 0.3) / 8), 0.01, 0]);
    for (const zz of [-panelLen / 2, -panelLen / 6, panelLen / 6, panelLen / 2]) rbox(slope, SHOP_DIM.w + 0.3, 0.06, 0.065, frame, [0, 0.01, zz]);
  }
  rbox(g, SHOP_DIM.w + 0.3, 0.08, 0.16, frame, [0, ridgeY + 0.02, 0], [0, 0, 0], 0.02);
  const tri = new THREE.Shape();
  tri.moveTo(-F, 0); tri.lineTo(F, 0); tri.lineTo(0, ridgeY - eaveY);
  for (const s of [-1, 1]) {
    const t = own(add(g, new THREE.ShapeGeometry(tri), glass, [s * (SHOP_DIM.w / 2), eaveY, 0], [0, s * Math.PI / 2, 0], false));
    t.castShadow = false;
    rbox(g, 0.07, ridgeY - eaveY, 0.07, frame, [s * (SHOP_DIM.w / 2), eaveY + (ridgeY - eaveY) / 2, 0]);
  }

  stockedInterior(g, anim, 'garden');
  // outside: plant benches flanking the front, pots and soil by the door
  const benchOut = (x, z, ry) => {
    const b = group(g, [x, 0, z], ry);
    rbox(b, 2.0, 0.06, 0.62, MAT.planks, [0, 0.56, 0]);
    for (const dx of [-0.85, 0.85]) for (const dz of [-0.22, 0.22]) rbox(b, 0.07, 0.56, 0.07, MAT.darkWood, [dx, 0.28, dz]);
    const blooms = [0xe8746a, 0xf2e6d8, 0xc78adf, 0xe8b84a];
    [-0.72, -0.24, 0.24, 0.72].forEach((dx, i) => {
      pot(b, [dx, 0.59, 0], 0.6);
      own(ball(b, 0.15, std(0x5f8a3a, { rough: 0.85 }), [dx, 0.98, 0], [1.2, 0.8, 1.2], 9));
      own(ball(b, 0.045, std(blooms[i % 4], { rough: 0.5 }), [dx + 0.09, 1.08, 0.05], undefined, 7));
    });
    snowables.mounds.push({ parent: b, p: [0, 0.62, 0], s: [0.85, 0.05, 0.24] });
    return b;
  };
  benchOut(-4.35, 3.3, 0.06);
  benchOut(4.35, 3.3, -0.06);
  for (let i = 0; i < 3; i += 1) pot(g, [3.85, i * 0.19, 2.6], 0.8 - i * 0.07);
  soilAndBulbs(g, [-3.95, 0, 2.9]);
  wateringCan(g, [3.7, 0, 1.7], -2.2, 0.9);
  return g;
}

// ---- Ink & Paper: the two-storey bookshop ------------------------------------
function buildInk(scene, snowables, anim) {
  const shop = SHOPS.books;
  const g = shopGroup(scene, 'books');
  const wall = own(std(shop.wall, { map: TEX.clapboard, rough: 0.85, bump: 1.5, side: THREE.DoubleSide }));
  const cream = own(std(0xe8dcc0, { map: TEX.wood, rough: 0.75 }));
  const paneMat = paneMaterial(anim);
  const F = SHOP_DIM.front;

  footing(g);
  shellWalls(g, wall);
  frontWall(g, wall, cream);
  upperWindows(g, cream, paneMat, snowables);

  // the bay window: three glass sides under its own cap roof, sized
  // to the shop window it fronts
  const bay = group(g, [SHOP_DIM.window.x, 0, 0]);
  rbox(bay, 3.0, 0.08, 0.85, cream, [0, 0.62, F + 0.32], [0, 0, 0], 0.015); // bay sill
  rbox(bay, 2.2, 0.05, 0.45, MAT.darkWood, [0, 0.72, F + 0.3]); // display shelf inside
  const bayPane = (x1, z1, x2, z2) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const mid = [(x1 + x2) / 2, 1.65, (z1 + z2) / 2];
    const ry = Math.atan2(-dz, dx);
    own(add(bay, new THREE.PlaneGeometry(len, 1.9), paneMat, mid, [0, ry, 0], false));
    for (const y of [0.7, 1.65, 2.6]) rbox(bay, len + 0.04, 0.06, 0.07, cream, [mid[0], y, mid[2]], [0, ry, 0], 0.01);
    for (const t of [0, 0.33, 0.67, 1]) rbox(bay, 0.06, 1.96, 0.07, cream, [x1 + dx * t, 1.65, z1 + dz * t], [0, ry, 0], 0.01);
  };
  bayPane(-1.05, F + 0.72, 1.05, F + 0.72);
  bayPane(-1.3, F, -1.05, F + 0.72);
  bayPane(1.05, F + 0.72, 1.3, F);
  const cap = rbox(bay, 3.2, 0.06, 1.05, MAT.shingles, [0, 2.82, F + 0.3], [0.4, 0, 0], 0.015);
  rbox(bay, 3.2, 0.11, 0.035, cream, [0, 2.68, F + 0.78]);
  g.updateMatrixWorld(true);
  {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    cap.getWorldPosition(pos);
    cap.getWorldQuaternion(quat);
    pos.y += 0.07;
    snowables.roofs.push({ pos, rot: new THREE.Euler().setFromQuaternion(quat), size: [3.2, 1.05] });
  }
  bookRow(bay, [-0.55, 0.75, F + 0.3], 7);
  openBook(bay, [0.45, 0.75, F + 0.34]);
  interiorUnit(g, 'books');
  stockedInterior(g, anim, 'books');

  // the counter stands inside, under the bay window
  counterUnit(g, SHOP_DIM.window.x, 2.0);
  doorUnit(g, anim, 'books', shop, paneMat, 'panel');
  // a striped awning over the door only
  const awnTex = awningTexture(shop);
  const awn = own(add(g, new THREE.BoxGeometry(1.7, 0.035, 0.75), new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.95, side: THREE.DoubleSide }), [SHOP_DIM.door.x, 2.32, F + 0.32], [0.32, 0, 0]));
  awn.castShadow = true;
  own(add(g, new THREE.BoxGeometry(1.7, 0.16, 0.025), new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.95, side: THREE.DoubleSide }), [SHOP_DIM.door.x, 2.16, F + 0.66], [0, 0, 0]));
  snowables.mounds.push({ parent: g, p: [SHOP_DIM.door.x, 2.42, F + 0.3], s: [0.7, 0.05, 0.3] });
  signUnit(g, anim, 'books', shop);
  hangingUnit(g, anim, 'books', shop, 3.35, 2.9, F + 0.35);
  lanternUnit(g, anim, 2.55, 2.4, F + 0.18);

  roofUnit(g, snowables, { gableMat: wall, trimMat: cream });
  // a brick chimney and a round attic window in the front gable
  const chimney = group(g, [-2.0, 0, -1.2]);
  rbox(chimney, 0.55, 2.6, 0.55, own(std(0x9a5a44, { map: TEX.stone, rough: 0.95, bump: 2 })), [0, 6.4, 0], [0, 0, 0], 0.02);
  rbox(chimney, 0.68, 0.1, 0.68, MAT.stone, [0, 7.72, 0]);
  cyl(chimney, 0.11, 0.13, 0.26, MAT.terracotta, [0, 7.88, 0], undefined, 10);
  snowables.mounds.push({ parent: chimney, p: [0, 7.79, 0], s: [0.26, 0.05, 0.26] });
  const attic = group(g, [0, 6.15, F + 0.06]);
  torus(attic, 0.24, 0.045, cream, [0, 0, 0], [0, 0, 0]);
  own(add(attic, new THREE.CircleGeometry(0.23, 20), paneMat, [0, 0, -0.01], [0, 0, 0], false));
  rbox(attic, 0.04, 0.46, 0.02, cream, [0, 0, 0.005]);
  rbox(attic, 0.46, 0.04, 0.02, cream, [0, 0, 0.005]);

  // flower boxes under the bay, and the book cart by the door
  for (const dx of [-0.75, 0.75]) {
    const fb = group(g, [SHOP_DIM.window.x + dx, 0.48, F + 0.82]);
    rbox(fb, 1.15, 0.17, 0.2, MAT.darkWood, [0, 0, 0], [0, 0, 0], 0.015);
    for (let i = 0; i < 6; i += 1) {
      own(ball(fb, 0.065, std(0x5f8a3a, { rough: 0.85 }), [-0.45 + i * 0.18, 0.12, 0], [1.1, 0.7, 1.1], 7));
      own(ball(fb, 0.032, std([0xe8746a, 0xf2e6d8, 0xc78adf][i % 3], { rough: 0.5 }), [-0.45 + i * 0.18, 0.18, 0.04], undefined, 6));
    }
    snowables.mounds.push({ parent: fb, p: [0, 0.13, 0], s: [0.45, 0.04, 0.08] });
  }
  const cart = group(g, [4.35, 0, 3.5], -0.35);
  rbox(cart, 1.5, 0.06, 0.8, MAT.planks, [0, 0.62, 0], [0, 0, 0], 0.015);
  for (const s of [-1, 1]) {
    rbox(cart, 1.5, 0.2, 0.05, MAT.darkWood, [0, 0.74, s * 0.38]);
    const wheel = group(cart, [s * 0.12, 0.36, s * 0.45]);
    torus(wheel, 0.36, 0.03, MAT.darkWood, [0, 0, 0], [0, 0, 0]);
    for (let i = 0; i < 3; i += 1) cyl(wheel, 0.016, 0.016, 0.7, MAT.darkWood, [0, 0, 0], [0, 0, (i * Math.PI) / 3], 5);
    ball(wheel, 0.05, MAT.brass, [0, 0, 0], undefined, 8);
  }
  for (const s of [-1, 1]) cyl(cart, 0.022, 0.022, 0.85, MAT.darkWood, [0.92, 0.5, s * 0.27], [0, 0, 1.1], 6);
  bookRow(cart, [-0.35, 0.65, 0], 6);
  bookRow(cart, [0.4, 0.65, 0.06], 5);
  for (const dx of [-0.65, 0.65]) cyl(cart, 0.022, 0.022, 0.75, MAT.darkWood, [dx, 1.0, 0], undefined, 6);
  rbox(cart, 1.6, 0.035, 0.9, own(std(0x9a3b34, { map: TEX.weave, rough: 1 })), [0, 1.4, 0], [0.08, 0, 0], 0.01);
  snowables.mounds.push({ parent: cart, p: [0, 1.45, 0], s: [0.65, 0.05, 0.35] });
  return g;
}

// ---- the trail and the clearing ----------------------------------------------
function ribbonGeo(curve, n, half, y, uvScale) {
  const verts = [];
  const uvs = [];
  const idx = [];
  curve.getPoints(n).forEach((pt, i) => {
    const t = curve.getTangent(i / n);
    const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
    const w = half(i);
    for (const s of [-1, 1]) verts.push(pt.x + side.x * w * s, y, pt.z + side.z * w * s);
    uvs.push(0, i * uvScale, 1, i * uvScale);
    if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function lampPost(scene, anim, x, z, ry) {
  const g = group(scene, [x, 0, z], ry);
  cyl(g, 0.035, 0.055, 1.9, MAT.iron, [0, 0.95, 0], undefined, 8);
  cyl(g, 0.012, 0.012, 0.34, MAT.iron, [0.14, 1.86, 0], [0, 0, Math.PI / 2], 5);
  own(cyl(g, 0.05, 0.06, 0.11, new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffb85a, emissiveIntensity: 1.4, transparent: true, opacity: 0.9 }), [0.3, 1.78, 0], undefined, 6));
  own(add(g, new THREE.ConeGeometry(0.09, 0.07, 6), MAT.iron, [0.3, 1.87, 0]));
  const glowMesh = glow(g, 0.85, [0.3, 1.78, 0], 0xffc070, 0.5);
  const light = new THREE.PointLight(0xffb060, 0, 7, 1.8);
  light.position.set(0.3, 1.78, 0);
  g.add(light);
  anim.night.push({ light, base: 2.4, mesh: glowMesh });
}

function trailSign(scene, anim) {
  const sign = group(scene, [-3.05, 0, 1.75], 0.1);
  cyl(sign, 0.05, 0.065, 1.6, MAT.darkWood, [0, 0.8, 0], undefined, 8);
  ball(sign, 0.05, MAT.darkWood, [0, 1.63, 0], undefined, 8);
  const board = (text, y, dir) => {
    const tex = canvasTexture(256, 80, (c, w, h) => {
      c.fillStyle = '#b08a56'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#2b1a0c'; c.font = 'bold 42px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, w / 2, h / 2);
    });
    const side = std(0x8a6a40, { map: TEX.wood, rough: 0.8 });
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffdfae, emissiveMap: tex, emissiveIntensity: 0.12 });
    anim.panes.push(face);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 0.04), [side, side, side, side, face, face]);
    b.position.set(0, y, 0);
    b.castShadow = true;
    sign.add(b);
    // a little wooden arrow under the board, pointing the way
    const arrow = group(sign, [0, y - 0.24, 0]);
    rbox(arrow, 0.06, 0.05, 0.3, MAT.darkWood, [0, 0, dir * 0.08]);
    own(add(arrow, new THREE.ConeGeometry(0.07, 0.16, 4), MAT.darkWood, [0, 0, dir * 0.3], [dir * Math.PI / 2, 0, 0]));
  };
  board('Winterpeg', 1.38, 1); // south, then east to town
  board('Home', 0.92, -1); // north, back to the house
}

function buildTrail(scene, snowables, anim) {
  const g = group(scene);
  const curve = new THREE.CatmullRomCurve3(TRAIL.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const dirt = MAT.dirt.clone();
  dirt.side = THREE.DoubleSide;
  add(g, ribbonGeo(curve, 150, (i) => 0.72 + Math.sin(i * 0.3) * 0.08, 0.012, 0.12), dirt, [0, 0, 0], [0, 0, 0], false);
  snowables.paths.push(dirt);

  // edge stones lining the way, and a few pebbles worn into the dirt
  const stones = [];
  const pts = curve.getPoints(150);
  pts.forEach((pt, i) => {
    if (i % 6 !== 0) return;
    const t = curve.getTangent(i / 150);
    const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
    for (const s of [-1, 1]) {
      if (R() < 0.25) continue;
      const d = 0.88 + R() * 0.18;
      stones.push({ p: [pt.x + side.x * d * s, 0.03, pt.z + side.z * d * s], s: [0.09 + R() * 0.08, 0.05 + R() * 0.04, 0.09 + R() * 0.08], r: [R() * 3, R() * 6, 0], c: [0xb5a68b, 0x8f8069, 0xcdbfa2][i % 3] });
    }
    if (R() < 0.6) stones.push({ p: [pt.x + (R() - 0.5) * 0.8, 0.015, pt.z + (R() - 0.5) * 0.8], s: [0.03 + R() * 0.04, 0.015, 0.03 + R() * 0.04], r: [0, R() * 6, 0], c: 0xcdbfa2 });
  });
  instances(g, new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { rough: 0.95 }), stones, { shadow: false });

  // the garden apron where the shops used to stand, its dirt feathering into the
  // meadow at every edge instead of ending at a straight line
  const apronMat = MAT.dirt.clone();
  apronMat.side = THREE.DoubleSide;
  apronMat.transparent = true;
  apronMat.depthWrite = false;
  apronMat.alphaMap = canvasTexture(160, 64, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
      const x = APRON.cx + (i / (w - 1) - 0.5) * APRON.w;
      const z = APRON.cz + (j / (h - 1) - 0.5) * APRON.d;
      const a = Math.round(apronAlpha(x, z) * 255);
      const k = (j * w + i) * 4;
      img.data[k] = a; img.data[k + 1] = a; img.data[k + 2] = a; img.data[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, { srgb: false });
  const apron = add(g, new THREE.PlaneGeometry(APRON.w, APRON.d), apronMat, [APRON.cx, 0.013, APRON.cz], [-Math.PI / 2, 0, 0], false);
  apron.renderOrder = 1;
  apron.receiveShadow = true;
  snowables.paths.push(apronMat);
  trailSign(scene, anim);
  lampPost(scene, anim, -5.3, 9.5, 0.4);
  lampPost(scene, anim, -2.7, 17, -2.6);
  lampPost(scene, anim, -9.5, 22.4, 0.9);
  lampPost(scene, anim, 1.5, 22.4, -2.2);
  // a bench at the garden edge, facing the beds
  const bench = group(scene, [-8.6, 0, 23.2], Math.PI + 0.15);
  rbox(bench, 1.9, 0.12, 0.66, MAT.wood, [0, 0.56, 0]);
  rbox(bench, 1.9, 0.03, 0.04, MAT.darkWood, [0, 0.625, 0]);
  for (const x of [-0.74, 0.74]) for (const z of [-0.2, 0.2]) rbox(bench, 0.12, 0.56, 0.12, MAT.darkWood, [x, 0.27, z], [z * 0.35, 0, x * -0.12]);
  snowables.mounds.push({ parent: bench, p: [-0.62, 0.62, 0], s: [0.3, 0.07, 0.3] });
  // the old shops clearing is a meadow garden now: raised beds where
  // the shopfronts stood, dormant under the snow, waiting for spring
  for (const [bx, bz] of [[-11.5, 27.5], [-7.5, 27.5], [-3.5, 27.5], [0.5, 27.5], [-9.5, 24.6], [-1.5, 24.6]]) {
    const bed = group(scene, [bx, 0, bz], 0);
    rbox(bed, 3.2, 0.34, 1.3, MAT.darkWood, [0, 0.17, 0]);
    rbox(bed, 3.0, 0.1, 1.1, std(0x4a3826, { rough: 1 }), [0, 0.36, 0]);
    for (let i = 0; i < 5; i += 1) {
      const sx = -1.2 + i * 0.6;
      rbox(bed, 0.05, 0.42, 0.05, MAT.wood, [sx, 0.55, 0], [0.12, 0, 0.06]);
      snowables.mounds.push({ parent: bed, p: [sx, 0.44, 0], s: [0.24, 0.06, 0.4] });
    }
  }
  // low anchors in the meadow foreground, so the walk down the trail
  // has something to hold onto in snow and after dark
  for (const [x, z, s] of [[-7.6, 15.5, 0.5], [-0.6, 18.5, 0.42], [-8.2, 20.6, 0.36], [0.4, 15.2, 0.3]]) {
    snowables.mounds.push({ parent: scene, p: [x, 0.02, z], s: [s, s * 0.22, s * 0.8] });
  }
  const anchorRocks = [];
  for (const [x, z, s] of [[-6.9, 17.8, 0.3], [-1.3, 20.9, 0.24], [-7.9, 12.8, 0.2]]) {
    anchorRocks.push({ p: [x, s * 0.3, z], s: [s, s * 0.62, s * 0.85], r: [0.4, x * 1.7, 0.2], c: 0x8f8574 });
  }
  instances(scene, new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { rough: 0.95 }), anchorRocks, { shadow: false });
}

export function buildShops(scene, snowables, anim) {
  buildTimber(scene, snowables, anim);
  buildSeed(scene, snowables, anim);
  buildInk(scene, snowables, anim);
  buildTrail(scene, snowables, anim);
}
