// The things he builds into his world. One small, hand-made-looking model per kind.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, glow, canvasTexture } from './kit.js?v=20261225g';
import { STRUCTURES } from './growth.js?v=20261225g';
import { stageReveal, signpostStage, birdhouseStage, benchProjectSpec } from './buildStages.js?v=20261225g';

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

  birdhouse(g, f = 1) {
    const stage = birdhouseStage(f);
    const wall = std(0xb8532f, { map: TEX.clapboard, rough: 0.8 });
    const roofMat = std(0x4a3426, { map: TEX.wood, rough: 0.9 });
    if (stage === 0) {
      // the post still lying in the grass, panels stacked beside it
      cyl(g, 0.045, 0.055, 1.8, wood(), [0, 0.06, 0], [0, 0, Math.PI / 2 - 0.03], 8);
      for (let i = 0; i < 3; i += 1) own(box(g, 0.5, 0.03, 0.42, wall, [0.15, 0.02 + i * 0.032, 0.45], [0, i * 0.12, 0]));
      return;
    }
    cyl(g, 0.045, 0.055, 1.8, wood(), [0, 0.9, 0], undefined, 8);
    const house = group(g, [0, 1.95, 0]);
    // floor, then walls panel by panel
    own(box(house, 0.5, 0.04, 0.42, roofMat, [0, -0.21, 0]));
    if (stage >= 2) {
      for (const [x, z] of [[-0.235, -0.195], [0.235, -0.195], [-0.235, 0.195], [0.235, 0.195]]) own(box(house, 0.035, 0.46, 0.035, roofMat, [x, 0, z]));
      own(box(house, 0.5, 0.46, 0.03, wall, [0, 0, -0.195])); // back
      own(box(house, 0.03, 0.46, 0.42, wall, [-0.235, 0, 0])); // left side
    }
    if (stage >= 3) {
      own(box(house, 0.03, 0.46, 0.42, wall, [0.235, 0, 0])); // right side
      own(box(house, 0.5, 0.46, 0.03, wall, [0, 0, 0.195])); // front, with the door
      own(cyl(house, 0.085, 0.085, 0.02, std(0x120a05), [0, 0.03, 0.215], [Math.PI / 2, 0, 0], 16));
      own(torus(house, 0.09, 0.012, std(0xd9b24c, { rough: 0.4, metalness: 0.6 }), [0, 0.03, 0.222], [0, 0, 0]));
    }
    if (stage >= 4) {
      cyl(house, 0.012, 0.012, 0.16, wood(), [0, -0.1, 0.27], [Math.PI / 2, 0, 0], 6); // perch
      own(box(house, 0.62, 0.035, 0.52, roofMat, [-0.14, 0.33, 0], [0, 0, 0.62])); // first roof panel
    }
    if (stage >= 5) {
      // second panel: askew until the last stage, when he finally straightens it
      own(box(house, 0.62, 0.035, 0.52, roofMat, [0.14, 0.33, 0], [0, 0, stage >= 6 ? -0.62 : -0.48]));
    }
    if (stage >= 6) {
      own(ball(house, 0.05, std(0xd9b24c, { rough: 0.5 }), [0, 0.43, 0], undefined, 8));
      // a small chickadee already moved in
      const body = std(0xcfcfd2, { rough: 0.7 });
      ball(house, 0.06, body, [0.05, -0.14, 0.34], [1.2, 1, 1], 12);
      ball(house, 0.04, std(0x16161a), [0.09, -0.1, 0.36], undefined, 10);
    }
    // the next panel, leaning against the post until its turn
    if (stage === 2) own(box(g, 0.5, 0.46, 0.03, wall, [0.22, 0.24, 0.12], [0.28, 0.4, 0]));
    if (stage === 3) for (let i = 0; i < 2; i += 1) own(box(g, 0.62, 0.035, 0.52, roofMat, [0.1, 0.02 + i * 0.037, 0.4], [0, i * 0.15, 0]));
    if (stage === 4) own(box(g, 0.62, 0.035, 0.52, roofMat, [0.28, 0.3, 0.1], [0.3, 0.2, 0.15]));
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

  signpost(g, f = 1) {
    const stage = signpostStage(f);
    if (stage === 0) {
      // post lying down, arms stacked beside it, directions still undecided
      cyl(g, 0.06, 0.075, 2.2, wood(), [0, 0.08, 0], [0, 0, Math.PI / 2 - 0.03], 8);
      for (let i = 0; i < 3; i += 1) own(box(g, 0.95, 0.045, 0.24, std(0xb08a56, { map: TEX.wood, rough: 0.85 }), [0.1, 0.025 + i * 0.048, 0.45], [0, i * 0.1, 0]));
      return;
    }
    cyl(g, 0.06, 0.075, 2.2, wood(), [0, 1.1, 0], undefined, 8);
    const labels = [['Pond', 0.4, 1.85, 1], ['Home', -0.2, 1.52, -1], ['Somewhere', 0.7, 1.19, 1]];
    labels.forEach(([label, ry, y, dir], i) => {
      if (stage < 2 + i) return; // this arm is still on the ground
      const tex = canvasTexture(256, 64, (c) => {
        c.fillStyle = '#b08a56'; c.fillRect(0, 0, 256, 64);
        c.fillStyle = 'rgba(60,35,12,.25)';
        for (let k = 0; k < 40; k += 1) c.fillRect(0, (k * 7) % 64, 256, 1);
        c.fillStyle = '#2b1a0c'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(dir > 0 ? `${label} →` : `← ${label}`, 128, 34);
      });
      const arm = group(g, [0, y, 0], ry);
      // the newest arm hangs askew until the last stage straightens it
      if (stage === 4 && i === 2) arm.rotation.z = 0.16;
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
      // two nails through it into the post
      for (const dy of [-0.06, 0.06]) cyl(arm, 0.011, 0.011, 0.012, std(0x444444, { metal: 0.7, rough: 0.4 }), [dir * 0.02, dy, 0.028], [Math.PI / 2, 0, 0], 6);
    });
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
  // Phase 2 home projects (staged reveal by component order)
  'garden-bed'(g) {
    for (const [x,z,w,d] of [[0,-0.55,2.2,0.08],[0,0.55,2.2,0.08],[-1.06,0,0.08,1.18],[1.06,0,0.08,1.18]])
      own(rbox(g,w,0.42,d,MAT.planks,[x,0.21,z],undefined,0.01));
    own(box(g,2.0,0.3,0.95,std(0x3a2a1a,{rough:1}),[0,0.3,0]));
    for (let i=0;i<6;i++) { const x=-0.8+i*0.32;
      cyl(g,0.015,0.02,0.22,std(0x4a7a3a,{rough:1}),[x,0.55,0],undefined,6);
      ball(g,0.07,std(0x5a9a44,{rough:1}),[x,0.7,0],[1,0.7,1],8); }
  },
  bookshelf(g) {
    for (const x of [-0.55,0.55]) own(rbox(g,0.06,1.7,0.32,MAT.wood,[x,0.85,0],undefined,0.01));
    const cols=[0x8a3a2e,0x2e5a7a,0x4a7a3a,0xb08a3a,0x6a4a7a,0x9a6a4a];
    for (let sh=0;sh<4;sh++){ const y=0.12+sh*0.42;
      own(rbox(g,1.16,0.05,0.32,MAT.wood,[0,y,0],undefined,0.01));
      for (let i=0;i<7;i++) own(box(g,0.07,0.3,0.22,std(cols[(sh*7+i)%6],{rough:0.9}),[-0.42+i*0.13,y+0.18,0],[0,0,i===6?0.12:0])); }
    own(rbox(g,1.16,0.06,0.34,MAT.darkWood,[0,1.73,0],undefined,0.01));
  },
  quilt(g) {
    const cols=[0xb85a4a,0xe8d8b0,0x5a7a9a,0x7a9a5a,0xd8a05a,0x9a5a7a];
    for (let r=0;r<4;r++) for (let c=0;c<5;c++)
      own(rbox(g,0.34,0.045,0.34,std(cols[(r*5+c)%6],{rough:1,map:TEX.weave}),[-0.68+c*0.34,(r+c)%2?0.012:0,-0.51+r*0.34],undefined,0.015));
  },
  'pantry-shelves'(g) {
    for (let sh=0;sh<3;sh++){ const y=0.5+sh*0.5;
      own(rbox(g,1.3,0.05,0.3,MAT.planks,[0,y,0],undefined,0.01));
      for (let i=0;i<5;i++){ const x=-0.48+i*0.24;
        own(cyl(g,0.075,0.075,0.22,std(0xd8cdb8,{rough:0.4}),[x,y+0.14,0],undefined,12));
        own(cyl(g,0.08,0.08,0.03,MAT.darkWood,[x,y+0.27,0],undefined,12));
        own(box(g,0.09,0.06,0.01,std(0xf3ead8,{rough:1}),[x,y+0.14,0.078])); } }
  },
  'porch-repair'(g) {
    for (let i=0;i<6;i++) own(rbox(g,1.8,0.05,0.24,i%2?MAT.planks:MAT.wood,[0,0.06,-0.65+i*0.26],undefined,0.008));
    for (const x of [-0.8,0.8]) own(rbox(g,0.09,0.5,0.09,MAT.darkWood,[x,0.3,-0.65],undefined,0.01));
    own(rbox(g,1.8,0.06,0.08,MAT.darkWood,[0,0.56,-0.65],undefined,0.01));
    own(cyl(g,0.09,0.11,0.16,std(0x7a9a5a,{rough:0.8}),[0.65,0.17,0.45],undefined,12)); // paint pot, job done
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

// ---------------------------------------------------------------- construction
// A build in progress: components appear in build order as progress grows,
// the next piece leans nearby, and the site is dressed like work is happening.

let blueprintTex = null;
function blueprint() {
  if (blueprintTex) return blueprintTex;
  blueprintTex = canvasTexture(256, 192, (c, w, h) => {
    c.fillStyle = '#2c4a6e';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(230,240,250,.85)';
    c.lineWidth = 2;
    c.strokeRect(30, 40, 90, 110);
    c.beginPath(); c.moveTo(30, 40); c.lineTo(75, 14); c.lineTo(120, 40); c.stroke();
    c.beginPath(); c.arc(75, 85, 16, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(75, 150); c.lineTo(75, 178); c.stroke();
    c.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) { c.beginPath(); c.moveTo(150, 40 + i * 16); c.lineTo(150 + 60 + (i % 3) * 12, 40 + i * 16); c.stroke(); }
    c.beginPath(); c.moveTo(30, 166); c.lineTo(120, 166); c.stroke();
    c.fillStyle = 'rgba(230,240,250,.9)';
    c.font = '13px Georgia, serif';
    c.fillText('plan (ish)', 150, 140);
  });
  return blueprintTex;
}

function shavings(parent, n, spread, y = 0.012) {
  const pale = std(0xe3cda0, { rough: 1 });
  for (let i = 0; i < n; i += 1) {
    const a = i * 2.39;
    const r = spread * (0.3 + ((i * 37) % 10) / 14);
    const curl = own(add(parent, new THREE.TorusGeometry(0.016 + (i % 3) * 0.005, 0.0035, 4, 8, Math.PI * 1.3), pale, [Math.cos(a) * r, y + (i % 2) * 0.004, Math.sin(a) * r], [Math.PI / 2 + (i % 3) * 0.3, a, 0]));
    curl.castShadow = false;
  }
}

function nailsTin(parent, pos) {
  const tin = group(parent, pos);
  cyl(tin, 0.045, 0.04, 0.05, MAT.tin, [0, 0.025, 0], undefined, 12);
  for (let i = 0; i < 4; i += 1) cyl(tin, 0.0025, 0.0025, 0.045, std(0x555555, { metal: 0.8, rough: 0.3 }), [Math.cos(i * 1.9) * 0.018, 0.06, Math.sin(i * 1.9) * 0.018], [(i % 3 - 1) * 0.25, 0, (i % 2) * 0.3 - 0.15], 5);
  return tin;
}

// the dressing that says "work is happening here": planks, a sawhorse, the
// blueprint weighted down with a stone, shavings where the saw has been
export function buildSiteDressing(g, { ladder = false } = {}) {
  const d = group(g, [0.62, 0, 0.42]);
  d.rotation.y = 0.4;
  for (let i = 0; i < 3; i += 1) rbox(d, 0.9, 0.035, 0.14, MAT.planks, [0, 0.02 + i * 0.037, (i % 2) * 0.03], [0, (i - 1) * 0.06, 0], 0.008);
  rbox(d, 0.9, 0.035, 0.14, MAT.planks, [0.12, 0.15, 0.14], [0.48, 0.2, 0], 0.008);
  const horse = group(d, [-0.55, 0, -0.2], 0.3);
  rbox(horse, 0.7, 0.05, 0.09, MAT.wood, [0, 0.32, 0]);
  for (const [x, z] of [[-0.28, -0.06], [0.28, -0.06], [-0.28, 0.06], [0.28, 0.06]]) rbox(horse, 0.05, 0.34, 0.05, MAT.darkWood, [x, 0.16, z], [z > 0 ? 0.18 : -0.18, 0, x > 0 ? -0.12 : 0.12]);
  rbox(horse, 0.6, 0.03, 0.12, MAT.planks, [0.02, 0.36, 0], [0, 0.05, 0], 0.006);
  nailsTin(d, [0.28, 0, -0.22]);
  const bp = own(add(d, new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshStandardMaterial({ map: blueprint(), roughness: 0.9 }), [-0.2, 0.012, 0.32], [-Math.PI / 2, 0, 0.3], false));
  bp.castShadow = false;
  stoneBlob(d, 0.05, [0.0, 0.02, 0.45], 3);
  shavings(d, 9, 0.35);
  shavings(g, 6, 0.3);
  if (ladder) {
    const lad = group(g, [-0.42, 0, -0.15]);
    lad.rotation.set(-0.2, 0.5, 0);
    for (const s of [-1, 1]) cyl(lad, 0.022, 0.025, 1.7, MAT.wood, [s * 0.16, 0.85, 0], undefined, 8);
    for (let i = 0; i < 5; i += 1) cyl(lad, 0.014, 0.014, 0.32, MAT.darkWood, [0, 0.25 + i * 0.32, 0], [0, 0, Math.PI / 2], 8);
  }
  return d;
}

// the same story, bench-sized: shavings, nails, the plan under one corner
export function buildBenchDressing(parent) {
  const d = group(parent);
  shavings(d, 10, 0.22, 0.006);
  nailsTin(d, [0.24, 0, 0.1]).scale.setScalar(0.8);
  const bp = own(add(d, new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshStandardMaterial({ map: blueprint(), roughness: 0.9 }), [-0.26, 0.004, 0.08], [-Math.PI / 2, 0, -0.4], false));
  bp.castShadow = false;
  rbox(d, 0.4, 0.02, 0.08, MAT.planks, [-0.05, 0.01, -0.2], [0, 0.3, 0], 0.005);
  return d;
}

const STAGED = { signpost: true, birdhouse: true };
const TALL = new Set(['signpost', 'birdhouse', 'lamppost', 'scarecrow', 'feeder']);

// A project mid-build. fraction is progress 0..1. Staged kinds grow panel by
// panel; the rest reveal their components in the order they were built.
export function buildStructurePartial(parent, item, fraction, { pos, ry, scale = 1 } = {}) {
  const spec = STRUCTURES[item.kind];
  const make = builders[item.kind];
  if (!spec || !make) return null;
  const g = group(parent, pos ?? spec.pos, ry ?? spec.ry);
  g.scale.setScalar(scale);
  if (STAGED[item.kind]) {
    make(g, fraction);
  } else {
    make(g);
    const kids = [...g.children];
    const reveal = stageReveal(fraction, kids.length);
    kids.forEach((k, i) => { if (i >= reveal) k.visible = false; });
  }
  if (fraction < 1) buildSiteDressing(g, { ladder: TALL.has(item.kind) });
  g.userData.partial = fraction;
  return g;
}

// The bench copy of a staged project: exactly the parts its spec lists
// (buildStages.benchProjectSpec), at bench scale, with no site dressing —
// the ladder and plank stacks stay at the site. Returns the spec so the
// caller can place contact/hold from the same numbers the mesh was built
// from. Null for kinds without a bench spec (the caller measures bounds).
const BENCH_MATS = {
  wall: () => std(0xb8532f, { map: TEX.clapboard, rough: 0.8 }),
  roof: () => std(0x4a3426, { map: TEX.wood, rough: 0.9 }),
  wood: () => MAT.wood,
  armwood: () => std(0xb08a56, { map: TEX.wood, rough: 0.85 }),
  dark: () => std(0x2c2018, { rough: 0.9 }),
  brass: () => std(0xd9b24c, { rough: 0.4, metalness: 0.6 }),
};

export function buildBenchProject(parent, kind, fraction) {
  const spec = benchProjectSpec(kind, fraction);
  if (!spec) return null;
  const mats = {};
  const mat = (name) => (mats[name] ??= BENCH_MATS[name]());
  for (const p of spec.parts) {
    if (p.shape === 'box') own(box(parent, p.size[0], p.size[1], p.size[2], mat(p.mat), p.pos, p.rot));
    else if (p.shape === 'cyl') own(cyl(parent, p.size[0], p.size[0], p.size[1], mat(p.mat), p.pos, p.rot, 12));
    else if (p.shape === 'ball') own(ball(parent, p.size[0], mat(p.mat), p.pos, undefined, 10));
    else if (p.shape === 'torus') own(torus(parent, p.size[0], p.size[1], mat(p.mat), p.pos, p.rot));
  }
  return spec;
}
