// The things he builds into his world. One small, hand-made-looking model per kind.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, glow, canvasTexture } from './kit.js';
import { STRUCTURES } from './growth.js';

const own = (m) => { m.userData.ownMaterial = true; return m; };
const wood = () => MAT.wood;
const rope = () => std(0xb89a62, { rough: 1 });

function stoneBlob(parent, r, pos, seed, colour = 0x8c8a84) {
  const geo = new THREE.IcosahedronGeometry(r, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.14 * Math.sin(x * 9 / r + seed) * Math.cos(z * 8 / r + seed * 2);
    p.setXYZ(i, x * n * 1.1, y * n * 0.7, z * n);
  }
  geo.computeVertexNormals();
  const m = add(parent, geo, std(colour, { map: TEX.stone, rough: 0.95, bump: 3 }), pos, [0, seed, 0]);
  return own(m);
}

const builders = {
  scarecrow(g) {
    cyl(g, 0.05, 0.06, 2.1, wood(), [0, 1.05, 0], undefined, 8);
    rbox(g, 1.5, 0.07, 0.07, wood(), [0, 1.5, 0], [0, 0, 0.04], 0.02);
    // plaid shirt
    const plaid = std(0xffffff, { map: TEX.weave, rough: 1, color: 0x9a3b34 });
    own(rbox(g, 0.6, 0.62, 0.3, plaid, [0, 1.3, 0], undefined, 0.08));
    for (const s of [-1, 1]) own(rbox(g, 0.5, 0.24, 0.2, plaid, [s * 0.5, 1.5, 0], [0, 0, s * -0.12], 0.07));
    // straw cuffs and trouser patches
    const straw = std(0xd9bf6a, { rough: 1 });
    for (let i = 0; i < 9; i += 1) for (const s of [-1, 1]) cyl(g, 0.012, 0.012, 0.2, straw, [s * (0.74 + (i % 3) * 0.02), 1.46 + (i % 3) * 0.03, (i - 4) * 0.012], [0.4 * (i - 4), 0, Math.PI / 2 + 0.3 * (i % 3 - 1)], 4);
    for (let i = 0; i < 7; i += 1) cyl(g, 0.012, 0.012, 0.24, straw, [(i - 3) * 0.08, 0.96, 0.15], [0.9, 0, (i - 3) * 0.2], 4);
    own(rbox(g, 0.55, 0.5, 0.26, std(0x4a5a78, { rough: 1, map: TEX.weave }), [0, 0.84, 0], undefined, 0.07));
    // burlap head with button eyes and a stitched smile
    const burlap = std(0xc9a972, { map: TEX.weave, rough: 1 });
    own(ball(g, 0.3, burlap, [0, 1.85, 0], [1, 1.05, 0.95], 24));
    const dark = std(0x1c1208, { rough: 0.6 });
    for (const s of [-1, 1]) {
      ball(g, 0.055, dark, [s * 0.11, 1.9, 0.27], undefined, 12);
      torus(g, 0.032, 0.007, std(0xd8d0c0), [s * 0.11, 1.9, 0.318], [0, 0, 0]);
    }
    for (let i = -3; i <= 3; i += 1) cyl(g, 0.008, 0.008, 0.045, dark, [i * 0.04, 1.745 + Math.abs(i) * -0.004 + (3 - Math.abs(i)) * -0.002, 0.28], [0.3, 0, i * 0.18], 4);
    // floppy straw hat
    own(cyl(g, 0.5, 0.5, 0.03, std(0xcfae5a, { rough: 1, map: TEX.weave }), [0, 2.06, 0], undefined, 28));
    own(cyl(g, 0.22, 0.26, 0.2, std(0xcfae5a, { rough: 1, map: TEX.weave }), [0, 2.17, 0], undefined, 20));
    own(torus(g, 0.25, 0.03, std(0x7a2a24, { rough: 0.8 }), [0, 2.1, 0], [Math.PI / 2, 0, 0]));
    // a crow, unbothered
    const crow = std(0x18181c, { rough: 0.5, emissive: 0x08080a });
    ball(g, 0.075, crow, [0.74, 1.6, 0.02], [1.3, 1, 0.9], 12);
    ball(g, 0.045, crow, [0.82, 1.67, 0.02], undefined, 10);
    cone(g, 0.014, 0.05, std(0xd8a030), [0.87, 1.66, 0.02], [0, 0, -Math.PI / 2]);
    box(g, 0.1, 0.012, 0.04, crow, [0.66, 1.57, 0.02], [0, 0, 0.35]);
  },

  birdhouse(g) {
    cyl(g, 0.045, 0.055, 1.8, wood(), [0, 0.9, 0], undefined, 8);
    const house = group(g, [0, 1.95, 0]);
    own(rbox(house, 0.5, 0.46, 0.42, std(0xb8532f, { map: TEX.clapboard, rough: 0.8 }), [0, 0, 0], undefined, 0.02));
    for (const s of [-1, 1]) own(box(house, 0.62, 0.035, 0.52, std(0x4a3426, { map: TEX.wood, rough: 0.9 }), [s * 0.14, 0.33, 0], [0, 0, s * -0.62]));
    own(cyl(house, 0.085, 0.085, 0.02, std(0x120a05), [0, 0.03, 0.215], [Math.PI / 2, 0, 0], 16));
    own(torus(house, 0.09, 0.012, std(0xd9b24c, { rough: 0.4, metalness: 0.6 }), [0, 0.03, 0.222], [0, 0, 0]));
    cyl(house, 0.012, 0.012, 0.16, wood(), [0, -0.1, 0.27], [Math.PI / 2, 0, 0], 6);
    own(ball(house, 0.05, std(0xd9b24c, { rough: 0.5 }), [0, 0.43, 0], undefined, 8));
    // a small chickadee already moved in
    const body = std(0xcfcfd2, { rough: 0.7 });
    ball(house, 0.06, body, [0.05, -0.14, 0.34], [1.2, 1, 1], 12);
    ball(house, 0.04, std(0x16161a), [0.09, -0.1, 0.36], undefined, 10);
  },

  sundial(g) {
    own(cyl(g, 0.3, 0.38, 0.18, std(0x9c9a92, { map: TEX.stone, rough: 0.95, bump: 3 }), [0, 0.09, 0], undefined, 8));
    own(cyl(g, 0.15, 0.2, 0.55, std(0x9c9a92, { map: TEX.stone, rough: 0.95, bump: 3 }), [0, 0.45, 0], undefined, 8));
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a455, roughness: 0.3, metalness: 1, envMapIntensity: 5, emissive: 0x2a2008 });
    own(cyl(g, 0.34, 0.34, 0.03, brass, [0, 0.74, 0], undefined, 32));
    const tex = canvasTexture(256, 256, (c) => {
      c.fillStyle = 'rgba(0,0,0,0)';
      c.clearRect(0, 0, 256, 256);
      c.strokeStyle = '#3a2a10';
      c.lineWidth = 3;
      for (let i = 0; i < 13; i += 1) {
        const a = Math.PI + (i / 12) * Math.PI;
        c.beginPath(); c.moveTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70); c.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); c.stroke();
      }
      c.beginPath(); c.arc(128, 128, 118, Math.PI, 2 * Math.PI); c.stroke();
    });
    const face = own(add(g, new THREE.CircleGeometry(0.33, 32), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), [0, 0.757, 0], [-Math.PI / 2, 0, 0], false));
    face.userData.ownMaterial = true;
    // the gnomon: a brass triangle, leaning a little the wrong way
    const tri = new THREE.Shape();
    tri.moveTo(0, 0); tri.lineTo(0.3, 0); tri.lineTo(0, 0.24);
    const gn = own(add(g, new THREE.ExtrudeGeometry(tri, { depth: 0.012, bevelEnabled: false }), brass, [-0.012, 0.76, 0], [0, -Math.PI / 2 + 0.2, 0]));
    gn.castShadow = true;
    stoneBlob(g, 0.08, [0.36, 0.05, 0.3], 2);
  },

  pinwheel(g) {
    cyl(g, 0.025, 0.03, 1.5, wood(), [0, 0.75, 0], undefined, 8);
    const hub = group(g, [0, 1.5, 0.06]);
    const colours = [0xd9534f, 0xf2c14e, 0x4f8fd9, 0x5fae5a];
    const blade = new THREE.Shape();
    blade.moveTo(0, 0); blade.lineTo(0.36, 0); blade.lineTo(0.04, 0.3); blade.lineTo(0, 0);
    colours.forEach((c, i) => {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(blade), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.12 }));
      m.userData.ownMaterial = true;
      m.rotation.z = (i * Math.PI) / 2;
      m.castShadow = true;
      hub.add(m);
    });
    ball(hub, 0.04, std(0xd9b24c, { rough: 0.4, metalness: 0.7 }), [0, 0, 0.02], undefined, 10);
    hub.userData.spin = 1;
    g.userData.spinners = [hub];
  },

  signpost(g) {
    cyl(g, 0.06, 0.075, 2.2, wood(), [0, 1.1, 0], undefined, 8);
    const labels = [['Pond', 0.4, 1.85, 1], ['Home', -0.2, 1.52, -1], ['Somewhere', 0.7, 1.19, 1]];
    for (const [label, ry, y, dir] of labels) {
      const tex = canvasTexture(256, 64, (c) => {
        c.fillStyle = '#b08a56'; c.fillRect(0, 0, 256, 64);
        c.fillStyle = 'rgba(60,35,12,.25)';
        for (let i = 0; i < 40; i += 1) c.fillRect(0, (i * 7) % 64, 256, 1);
        c.fillStyle = '#2b1a0c'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(dir > 0 ? `${label} →` : `← ${label}`, 128, 34);
      });
      const arm = group(g, [0, y, 0], ry);
      const side = std(0x8a6a40, { map: TEX.wood, rough: 0.8 });
      const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0x3a2410, emissiveMap: tex, emissiveIntensity: 0.3 });
      const shape = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.045), [side, side, side, side, face, face]);
      shape.castShadow = true;
      shape.position.x = dir * 0.38;
      arm.add(shape);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 3), shape.material[0]);
      tip.rotation.z = -dir * Math.PI / 2;
      tip.scale.set(1, 1, 0.19);
      tip.position.x = dir * 0.88;
      arm.add(tip);
    }
    stoneBlob(g, 0.14, [0.15, 0.05, 0.12], 5);
    stoneBlob(g, 0.1, [-0.14, 0.04, 0.1], 7);
  },

  cairn(g) {
    const sizes = [[0.34, 0.1], [0.27, 0.085], [0.2, 0.07], [0.14, 0.06], [0.09, 0.05]];
    let y = 0;
    sizes.forEach(([r, h], i) => {
      y += h * 0.9;
      const s = stoneBlob(g, r, [Math.sin(i * 2.2) * 0.03, y, Math.cos(i * 1.7) * 0.03], i * 1.3 + 1, [0x8c8a84, 0x7d7b76, 0x9a978f, 0x75726c, 0x888580][i]);
      s.scale.y = 0.6;
      y += h * 0.9;
    });
    // a very small flag, because every project deserves one
    cyl(g, 0.008, 0.008, 0.3, wood(), [0.02, y + 0.12, 0], undefined, 5);
    const flag = own(add(g, new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshStandardMaterial({ color: 0xd9534f, side: THREE.DoubleSide, roughness: 0.8 }), [0.1, y + 0.22, 0], [0, 0, 0]));
    flag.castShadow = true;
  },

  feeder(g) {
    cyl(g, 0.045, 0.055, 1.7, wood(), [0, 0.85, 0], undefined, 8);
    box(g, 0.7, 0.03, 0.03, wood(), [0.28, 1.68, 0]);
    const cage = group(g, [0.55, 1.45, 0]);
    cyl(cage, 0.01, 0.01, 0.2, std(0x444444), [0, 0.3, 0], undefined, 4);
    own(cyl(cage, 0.12, 0.12, 0.32, new THREE.MeshStandardMaterial({ color: 0xcfe0e8, roughness: 0.05, transparent: true, opacity: 0.4, envMapIntensity: 4 }), [0, 0.05, 0], undefined, 16));
    own(cyl(cage, 0.1, 0.1, 0.2, std(0xd9a84a, { rough: 0.9 }), [0, -0.02, 0], undefined, 12));
    cyl(cage, 0.14, 0.14, 0.035, wood(), [0, -0.12, 0], undefined, 16);
    own(add(cage, new THREE.ConeGeometry(0.2, 0.12, 16), std(0x7a3a24, { rough: 0.8 }), [0, 0.27, 0]));
    for (const a of [0, 2.1, 4.2]) cyl(cage, 0.008, 0.008, 0.1, wood(), [Math.cos(a) * 0.13, -0.18, Math.sin(a) * 0.13], [0, 0, 0], 4);
    stoneBlob(g, 0.12, [0.18, 0.05, 0.1], 3, 0x8a8880);
  },

  lamppost(g) {
    const iron = std(0x1d1d20, { rough: 0.5, metal: 0.8 });
    cyl(g, 0.12, 0.16, 0.14, iron, [0, 0.07, 0], undefined, 10);
    cyl(g, 0.035, 0.05, 2.3, iron, [0, 1.25, 0], undefined, 10);
    torus(g, 0.07, 0.015, iron, [0, 0.6, 0], [Math.PI / 2, 0, 0]);
    box(g, 0.3, 0.03, 0.03, iron, [0.13, 2.18, 0]);
    const lamp = group(g, [0.27, 2.04, 0]);
    own(cyl(lamp, 0.14, 0.1, 0.05, iron, [0, -0.17, 0], undefined, 4));
    own(cyl(lamp, 0.12, 0.12, 0.3, new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffb85a, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }), [0, 0, 0], undefined, 4));
    own(add(lamp, new THREE.ConeGeometry(0.2, 0.16, 4), iron, [0, 0.23, 0], [0, Math.PI / 4, 0]));
    ball(lamp, 0.04, iron, [0, 0.34, 0], undefined, 8);
    glow(lamp, 1.1, [0, 0, 0], 0xffc070, 0.5);
    g.scale.setScalar(0.85);
    g.userData.lamp = true;
  },

  picnic(g) {
    const tex = canvasTexture(256, 256, (c) => {
      c.fillStyle = '#f3ead8'; c.fillRect(0, 0, 256, 256);
      c.fillStyle = 'rgba(200,60,60,.75)';
      for (let i = 0; i < 8; i += 1) { c.fillRect(i * 32, 0, 16, 256); c.fillRect(0, i * 32, 256, 16); }
    }, { repeat: [1, 1] });
    own(add(g, new THREE.BoxGeometry(1.6, 0.02, 1.3), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), [0, 0.012, 0], [0, 0.1, 0]));
    // wicker basket with a loaf peeking out
    const basket = group(g, [-0.3, 0, -0.15], 0.3);
    own(cyl(basket, 0.26, 0.21, 0.26, std(0xb88a4a, { map: TEX.weave, rough: 1 }), [0, 0.15, 0], undefined, 16));
    own(add(basket, new THREE.TorusGeometry(0.22, 0.018, 8, 24, Math.PI), std(0xa07a3e, { rough: 1 }), [0, 0.28, 0], [0, 0, 0]));
    own(ball(basket, 0.1, std(0xcf9b4e, { rough: 0.9 }), [0.06, 0.31, 0.03], [2, 0.8, 0.9], 12));
    for (const [x, z] of [[0.3, 0.1], [0.44, -0.08], [0.2, 0.32]]) ball(g, 0.055, std(0xc9302c, { rough: 0.4, emissive: 0x300808 }), [x, 0.07, z], undefined, 12);
    // a flask, a book, a tiny hat for sitting
    own(cyl(g, 0.06, 0.06, 0.25, std(0x4f7a8a, { rough: 0.35, metal: 0.4 }), [0.55, 0.14, -0.3], undefined, 12));
    rbox(g, 0.26, 0.04, 0.2, std(0x6d3326, { map: TEX.spine, rough: 0.7 }), [0.1, 0.04, -0.4], [0, 0.4, 0], 0.01);
  },

  firepit(g) {
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      stoneBlob(g, 0.13, [Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5], i + 1, [0x8c8a84, 0x77746e, 0x9a978f][i % 3]);
    }
    own(cyl(g, 0.4, 0.4, 0.03, std(0x1a1410, { rough: 1 }), [0, 0.02, 0], undefined, 18));
    const char = std(0x1c120c, { rough: 1, map: TEX.bark });
    for (let i = 0; i < 4; i += 1) own(cyl(g, 0.045, 0.05, 0.5, char, [0, 0.1 + (i % 2) * 0.07, 0], [Math.PI / 2, i * 0.8, 0.1], 6));
    const ember = new THREE.MeshStandardMaterial({ color: 0xff6a20, emissive: 0xff5a10, emissiveIntensity: 2.2 });
    for (let i = 0; i < 6; i += 1) own(ball(g, 0.035, ember, [Math.cos(i * 1.9) * 0.15, 0.14, Math.sin(i * 1.9) * 0.15], [1, 0.6, 1], 6));
    glow(g, 1.4, [0, 0.3, 0], 0xff8a30, 0.5);
    // three log seats
    for (const a of [0.4, 2.5, 4.4]) {
      const seat = group(g, [Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25], -a);
      own(cyl(seat, 0.2, 0.2, 0.42, std(0x8a6a44, { map: TEX.bark, rough: 1, bump: 3 }), [0, 0.21, 0], undefined, 14));
      own(cyl(seat, 0.18, 0.18, 0.012, std(0xc9a068, { map: TEX.wood, rough: 0.8 }), [0, 0.426, 0], undefined, 14));
    }
  },
};

function cone(parent, r, h, material, pos, rot) {
  return add(parent, new THREE.ConeGeometry(r, h, 8), material, pos, rot);
}

// Builds a structure at its fixed spot. Returns the group, which may carry spinners.
export function buildStructure(parent, item) {
  const spec = STRUCTURES[item.kind];
  const make = builders[item.kind];
  if (!spec || !make) return null;
  const g = group(parent, spec.pos, spec.ry);
  make(g);
  return g;
}
