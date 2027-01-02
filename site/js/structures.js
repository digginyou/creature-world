// Building builders for structures Noodle adds to his world.
// The card shop is a full enterable building near the cottage.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, group, canvasTexture } from './kit.js?v=20270101b';
import { registerSwingDoor } from './doors.js?v=20270101b';

const SHOP_DIM = { w: 5.2, d: 4.4, front: 2.2, wallTop: 4.2, ridge: 5.8, door: { x: 1.4, w: 0.9, h: 1.9 } };

export function buildCardShop(scene, anim) {
  const g = group(scene, [3.8, 0, 1.6], 0.15);
  g.userData.shop = true;
  g.name = 'cardShop';

  // walls
  const wall = own(std(0x8a6a45, { map: TEX.wood, rough: 0.8 }));
  const trim = own(std(0x5a3e28, { map: TEX.wood, rough: 0.7 }));
  // back and sides
  rbox(g, SHOP_DIM.w, SHOP_DIM.wallTop, 0.12, wall, [0, SHOP_DIM.wallTop / 2, -SHOP_DIM.front]);
  rbox(g, 0.12, SHOP_DIM.wallTop, SHOP_DIM.d, wall, [-SHOP_DIM.w / 2, SHOP_DIM.wallTop / 2, 0]);
  rbox(g, 0.12, SHOP_DIM.wallTop, SHOP_DIM.d, wall, [SHOP_DIM.w / 2, SHOP_DIM.wallTop / 2, 0]);
  // front pieces around the door
  const dx = SHOP_DIM.door.x;
  const dw = SHOP_DIM.door.w;
  rbox(g, SHOP_DIM.w / 2 - dw / 2 - 0.1, SHOP_DIM.wallTop, 0.12, wall, [-SHOP_DIM.w / 4 - 0.2, SHOP_DIM.wallTop / 2, SHOP_DIM.front]);
  rbox(g, SHOP_DIM.w / 2 - dw / 2 - 0.1, SHOP_DIM.wallTop, 0.12, wall, [SHOP_DIM.w / 4 + 0.2, SHOP_DIM.wallTop / 2, SHOP_DIM.front]);
  rbox(g, dw + 0.2, 0.3, 0.12, wall, [dx, SHOP_DIM.door.h + 0.15, SHOP_DIM.front]); // header

  // roof
  const roof = own(std(0x6b4a32, { map: TEX.shingle, rough: 0.9 }));
  for (const side of [-1, 1]) {
    const roofMesh = add(g, new THREE.BoxGeometry(SHOP_DIM.w + 0.4, 0.08, SHOP_DIM.d / 2 + 0.3), roof, [0, SHOP_DIM.ridge - 0.4, side * SHOP_DIM.d / 4]);
    roofMesh.rotation.x = side * -0.35;
  }

  // door
  const hinge = group(g, [dx - dw / 2, 0, SHOP_DIM.front]);
  registerSwingDoor(anim, {
    id: 'card-shop',
    hinge,
    center: [3.8 + dx * Math.cos(0.15), 1.6 + dx * Math.sin(0.15)],
    normal: [Math.sin(0.15), Math.cos(0.15)],
    outsideSign: 1,
  });
  const door = group(hinge, [dw / 2, 0, 0]);
  rbox(door, dw, SHOP_DIM.door.h, 0.06, trim, [0, SHOP_DIM.door.h / 2, 0]);
  ball(door, 0.03, MAT.brass, [-0.3, 1.0, 0.04]);

  // sign
  const signTex = canvasTexture(512, 128, (c, w, h) => {
    c.fillStyle = '#3a2418';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#f3ead8';
    c.font = 'bold 48px Georgia, serif';
    c.textAlign = 'center';
    c.fillText("Noodle's Cards", w / 2, h / 2 + 8);
  });
  own(add(g, new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: signTex }), [0, 3.2, SHOP_DIM.front + 0.08]));

  // interior floor and simple shelves for cards
  const floor = own(std(0x4a3520, { map: TEX.wood, rough: 0.9 }));
  rbox(g, SHOP_DIM.w - 0.3, 0.08, SHOP_DIM.d - 0.3, floor, [0, 0.04, 0]);
  for (let i = 0; i < 4; i++) {
    rbox(g, 0.8, 1.2, 0.15, trim, [-1.6 + i * 1.1, 0.7, -1.2]);
  }

  return g;
}

function own(m) { m.userData.ownMaterial = true; return m; }
