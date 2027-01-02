// Building builders for structures Noodle adds to his world.
// Shared with belongings.js (which places finished and partial builds)
// and the page. The card shop is a full enterable building near the cottage.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, group, canvasTexture } from './kit.js?v=20270102h';
import { registerSwingDoor } from './doors.js?v=20270102h';
import { STRUCTURES } from './growth.js?v=20270102h';

const own = (m) => { m.userData.ownMaterial = true; return m; };

function placeAt(spec, parent) {
  const g = group(parent, spec.pos ?? [0, 0, 0], spec.ry ?? 0);
  return g;
}

// Minimal visual builders so the import succeeds and the world loads.
// Finished structures and partials get a simple stand-in mesh; the real
// detailed models can replace these later without changing the call sites.
export function buildStructure(parent, item) {
  const spec = STRUCTURES[item.kind];
  if (!spec) return null;
  const g = placeAt(spec, parent);
  g.name = item.kind;
  // a simple marker that reads as "something he built"
  const body = own(std(0x8a6a45, { map: TEX.wood, rough: 0.8 }));
  rbox(g, 0.6, 1.1, 0.6, body, [0, 0.55, 0]);
  own(add(g, new THREE.ConeGeometry(0.45, 0.5, 6), own(std(0x6b4a32, { rough: 0.9 })), [0, 1.35, 0]));
  return g;
}

export function buildStructurePartial(parent, item, progress = 0.5, opts = {}) {
  const spec = STRUCTURES[item.kind];
  if (!spec) return null;
  const g = placeAt({ ...spec, pos: opts.pos ?? spec.pos, ry: opts.ry ?? spec.ry }, parent);
  if (opts.scale) g.scale.setScalar(opts.scale);
  g.name = item.kind + '-partial';
  const h = 0.3 + progress * 0.8;
  const body = own(std(0xa07850, { map: TEX.wood, rough: 0.85 }));
  rbox(g, 0.5, h, 0.5, body, [0, h / 2, 0]);
  // a few "materials" lying around so it looks mid-build
  if (progress < 0.9) {
    rbox(g, 0.4, 0.04, 0.15, body, [0.35, 0.02, 0.2], [0, 0.4, 0]);
    rbox(g, 0.15, 0.04, 0.4, body, [-0.3, 0.02, -0.15], [0, -0.3, 0]);
  }
  return g;
}

export function buildBenchDressing(parent) {
  // simple tools / materials on the bench while he works
  const g = group(parent);
  const wood = own(std(0x8a6a45, { map: TEX.wood, rough: 0.8 }));
  rbox(g, 0.25, 0.03, 0.12, wood, [-0.15, 0.02, 0.08]);
  cyl(g, 0.015, 0.015, 0.18, MAT.iron, [0.12, 0.09, 0], [0, 0, Math.PI / 2], 6);
  return g;
}

export function buildBenchProject(parent, kind, progress = 0.5) {
  const g = group(parent);
  const h = 0.15 + progress * 0.35;
  const wood = own(std(0x8a6a45, { map: TEX.wood, rough: 0.8 }));
  rbox(g, 0.35, h, 0.28, wood, [0, h / 2, 0]);
  return {
    contact: [0, h, 0.14],
    hold: [0.12, h * 0.6, 0],
    strokeDir: [1, 0, 0],
  };
}

// ---- Noodle's Gift Shop: enterable, on the empty lot west of the
// cross street between Main and Elm (Jan 2: moved off the garden patch
// by the cottage to the circled lot; restyled as a Winterpeg town shop —
// plaster walls, plinth, pitched snow roof, shopfront glass + awning,
// town sign board). Front faces east toward the street.
export const GIFT_SHOP = { x: 8, z: 49, ry: Math.PI / 2 };
const SHOP_DIM = { w: 5.2, d: 4.4, front: 2.2, wallTop: 4.2, ridge: 5.8, door: { x: 1.4, w: 0.9, h: 1.9 } };

export function buildCardShop(scene, anim) {
  const g = group(scene, [GIFT_SHOP.x, 0, GIFT_SHOP.z], GIFT_SHOP.ry);
  g.userData.shop = true;
  g.name = 'cardShop';

  const wall = own(std(0xd3a7a0, { rough: 0.9 })); // town WALLS plaster tone
  const trim = own(std(0xf2ead8, { rough: 0.8 })); // town TRIM cream
  const plinth = own(std(0x8d8578, { rough: 0.95 }));

  // stone plinth so it sits on the ground like every town building
  rbox(g, SHOP_DIM.w + 0.15, 0.35, SHOP_DIM.d + 0.15, plinth, [0, 0.17, 0]);

  // back and sides
  rbox(g, SHOP_DIM.w, SHOP_DIM.wallTop, 0.12, wall, [0, SHOP_DIM.wallTop / 2, -SHOP_DIM.front]);
  rbox(g, 0.12, SHOP_DIM.wallTop, SHOP_DIM.d, wall, [-SHOP_DIM.w / 2, SHOP_DIM.wallTop / 2, 0]);
  rbox(g, 0.12, SHOP_DIM.wallTop, SHOP_DIM.d, wall, [SHOP_DIM.w / 2, SHOP_DIM.wallTop / 2, 0]);

  // front pieces around the door and the wide shopfront window
  const dx = SHOP_DIM.door.x;
  const dw = SHOP_DIM.door.w;
  const winCx = -SHOP_DIM.w * 0.18, winW = SHOP_DIM.w * 0.42;
  const seg = (a, b, y0, y1) => { if (b > a) rbox(g, b - a, y1 - y0, 0.12, wall, [(a + b) / 2, (y0 + y1) / 2, SHOP_DIM.front]); };
  seg(-SHOP_DIM.w / 2, winCx - winW / 2, 0, SHOP_DIM.wallTop);
  seg(winCx + winW / 2, dx - dw / 2, 0, SHOP_DIM.wallTop);
  seg(dx + dw / 2, SHOP_DIM.w / 2, 0, SHOP_DIM.wallTop);
  seg(winCx - winW / 2, winCx + winW / 2, 0, 0.35);
  seg(winCx - winW / 2, winCx + winW / 2, 1.9, SHOP_DIM.wallTop);
  seg(dx - dw / 2, dx + dw / 2, SHOP_DIM.door.h, SHOP_DIM.wallTop);
  // shopfront glass + frame + mullions, warm like the town shops
  const glass = own(std(0xffe2b0, { rough: 0.35 }));
  rbox(g, winW, 1.55, 0.06, glass, [winCx, 1.12, SHOP_DIM.front]);
  rbox(g, winW + 0.16, 0.1, 0.16, trim, [winCx, 1.93, SHOP_DIM.front + 0.03]);
  rbox(g, winW + 0.16, 0.1, 0.18, trim, [winCx, 0.32, SHOP_DIM.front + 0.03]);
  for (const fx of [-winW / 2, -winW / 6, winW / 6, winW / 2]) rbox(g, 0.07, 1.55, 0.1, trim, [winCx + fx, 1.12, SHOP_DIM.front + 0.03]);
  // awning with snow, town shop style
  const awn = own(std(0x4a7a6e, { rough: 0.85 }));
  const awning = rbox(g, winW + 0.5, 0.07, 1.0, awn, [winCx, 2.15, SHOP_DIM.front + 0.5]);
  awning.rotation.x = 0.35;
  const awnSnow = rbox(g, winW + 0.4, 0.09, 0.95, own(std(0xf1f4fa, { rough: 0.95 })), [winCx, 2.24, SHOP_DIM.front + 0.5]);
  awnSnow.rotation.x = 0.35;
  // upper windows, lit panes with cream lintels
  for (const wx of [-1.7, 0, 1.7]) {
    rbox(g, 0.85, 1.15, 0.07, glass, [wx, 3.35, SHOP_DIM.front + 0.04]);
    rbox(g, 1.0, 0.09, 0.1, trim, [wx, 3.97, SHOP_DIM.front + 0.05]);
  }

  // pitched roof in a town ROOFS tone, snow on both slopes, chimney
  const roof = own(std(0x7a4a3a, { map: TEX.shingle, rough: 0.9 }));
  const snow = own(std(0xf1f4fa, { rough: 0.95 }));
  for (const side of [-1, 1]) {
    const roofMesh = add(g, new THREE.BoxGeometry(SHOP_DIM.w + 0.5, 0.1, SHOP_DIM.d / 2 + 0.45), roof, [0, SHOP_DIM.ridge - 0.55, side * SHOP_DIM.d / 4]);
    roofMesh.rotation.x = side * -0.42;
    const cap = add(g, new THREE.BoxGeometry(SHOP_DIM.w + 0.3, 0.14, SHOP_DIM.d / 2 + 0.2), snow, [0, SHOP_DIM.ridge - 0.42, side * SHOP_DIM.d / 4]);
    cap.rotation.x = side * -0.42;
  }
  rbox(g, 0.5, 1.1, 0.5, own(std(0x9a6a58, { rough: 0.9 })), [-1.4, SHOP_DIM.ridge - 0.2, 0]);

  // swinging door, town door green
  const hinge = group(g, [dx - dw / 2, 0, SHOP_DIM.front]);
  registerSwingDoor(anim, {
    id: 'card-shop',
    hinge,
    center: [GIFT_SHOP.x + SHOP_DIM.front, GIFT_SHOP.z - dx],
    normal: [1, 0],
    outsideSign: 1,
  });
  const door = group(hinge, [dw / 2, 0, 0]);
  rbox(door, dw, SHOP_DIM.door.h, 0.06, own(std(0x3f5a44, { rough: 0.8 })), [0, SHOP_DIM.door.h / 2, 0]);
  ball(door, 0.03, MAT.brass, [-0.3, 1.0, 0.04]);

  // sign board, painted like every named town shop (town.js paintSign)
  const signTex = canvasTexture(512, 96, (c, w, h) => {
    c.fillStyle = '#2e2419';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ffbe66';
    c.lineWidth = 4;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#f3e6cc';
    c.font = '600 44px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText("Noodle's Gift Shop", w / 2, h / 2 + 2, 480);
  });
  own(add(g, new THREE.PlaneGeometry(4.4, 0.82), new THREE.MeshStandardMaterial({ map: signTex }), [0, 2.75, SHOP_DIM.front + 0.12]));

  // interior floor + simple shelves
  const floor = own(std(0x4a3520, { map: TEX.wood, rough: 0.9 }));
  rbox(g, SHOP_DIM.w - 0.3, 0.08, SHOP_DIM.d - 0.3, floor, [0, 0.04, 0]);
  const shelf = own(std(0x5a3e28, { map: TEX.wood, rough: 0.7 }));
  for (let i = 0; i < 4; i++) {
    rbox(g, 0.8, 1.2, 0.15, shelf, [-1.6 + i * 1.1, 0.7, -1.2]);
  }

  return g;
}
