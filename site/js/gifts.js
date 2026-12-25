// Gifts visitors leave him, built from what they wrote: a teddy gets fur, stitches
// and a bow; a mug gets coffee. Every gift is generated from its name and colour.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, canvasTexture, rng } from './kit.js?v=20261224p';

const mix = (hex, other, k) => new THREE.Color(hex).lerp(new THREE.Color(other), k);
const own = (mesh) => { mesh.userData.ownMaterial = true; return mesh; };

function furTexture(hex, seed) {
  const R = rng(seed);
  const base = new THREE.Color(hex);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = `#${base.getHexString()}`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i += 1) {
      const shade = base.clone().offsetHSL(0, 0, (R() - 0.5) * 0.16);
      g.strokeStyle = `rgba(${(shade.r * 255) | 0},${(shade.g * 255) | 0},${(shade.b * 255) | 0},0.55)`;
      const x = R() * w;
      const y = R() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (R() - 0.5) * 3, y + 3 + R() * 5);
      g.stroke();
    }
  });
}

function teddy(parent, gift, seed) {
  const R = rng(seed);
  const fur = std(0xffffff, { map: furTexture(gift.color, seed), rough: 1, bump: 1.6 });
  const cream = std(mix(gift.color, '#f0e2c4', 0.72), { rough: 1 });
  const dark = std(0x2e2118, { rough: 0.45 });
  const g = group(parent);
  const body = ball(g, 0.2, fur, [0, 0.21, 0], [1, 1.18, 0.92], 28);
  body.userData.ownMaterial = true; // one flagged mesh disposes the shared fur
  ball(g, 0.135, cream, [0, 0.19, 0.115], [1, 1.25, 0.55], 20); // belly
  for (let i = 0; i < 5; i += 1) box(g, 0.012, 0.03, 0.006, dark, [0, 0.3 - i * 0.055, 0.196 - Math.abs(i - 2) * 0.008], [0.2, 0, 0]); // belly stitches
  const head = group(g, [0, 0.53, 0.01]);
  head.rotation.z = 0.07;
  ball(head, 0.165, fur, [0, 0, 0], [1.05, 0.95, 0.95], 32);
  ball(head, 0.085, cream, [0, -0.045, 0.115], [1.25, 0.8, 0.75], 20); // muzzle
  ball(head, 0.032, dark, [0, -0.018, 0.185], [1.35, 0.75, 0.6], 14); // nose
  box(head, 0.008, 0.035, 0.006, dark, [0, -0.055, 0.178]);
  for (const s of [-1, 1]) {
    box(head, 0.03, 0.007, 0.006, dark, [s * 0.017, -0.075, 0.172], [0, 0, s * 0.5]); // mouth stitch
    const eye = ball(head, 0.021, std(0x17100a, { rough: 0.08 }), [s * 0.062, 0.035, 0.138], [1, 1.1, 0.6], 14);
    eye.material = new THREE.MeshPhysicalMaterial({ color: 0x17100a, roughness: 0.08, clearcoat: 1 });
    add(head, new THREE.SphereGeometry(0.006, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), [s * 0.055, 0.046, 0.156], [0, 0, 0], false);
    const ear = group(head, [s * 0.125, 0.125, -0.01]);
    ear.rotation.z = -s * (0.25 + R() * 0.15);
    ball(ear, 0.062, fur, [0, 0, 0], [1, 1, 0.55], 16);
    ball(ear, 0.038, cream, [0, 0, 0.028], [1, 1, 0.4], 12);
    const arm = add(g, new THREE.CapsuleGeometry(0.05, 0.13, 5, 12), fur, [s * 0.21, 0.3, 0.05], [0.4, 0, s * 0.85]);
    const leg = add(g, new THREE.CapsuleGeometry(0.062, 0.12, 5, 12), fur, [s * 0.11, 0.07, 0.16], [1.25, 0, s * 0.25]);
    ball(g, 0.052, cream, [s * 0.13, 0.045, 0.255], [1, 0.55, 1.25], 12); // paw pad
    for (const dx of [-0.02, 0, 0.02]) box(g, 0.006, 0.02, 0.005, dark, [s * 0.13 + dx, 0.07, 0.295]);
  }
  ball(g, 0.055, fur, [0, 0.1, -0.17], null, 12); // tail
  // a bow, because somebody loves him
  const bowMat = std(mix(gift.color, '#b03a2e', 0.55), { rough: 0.7 });
  const bow = group(g, [0, 0.4, 0.17]);
  for (const s of [-1, 1]) add(bow, new THREE.ConeGeometry(0.045, 0.09, 4), bowMat, [s * 0.05, 0, 0], [0, 0, s * Math.PI / 2]);
  ball(bow, 0.02, bowMat, [0, 0, 0.01], null, 10);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function critter(parent, gift, seed) {
  const name = gift.name.toLowerCase();
  const fur = std(0xffffff, { map: furTexture(gift.color, seed), rough: 1, bump: 1.4 });
  const cream = std(mix(gift.color, '#f0e2c4', 0.7), { rough: 1 });
  const dark = std(0x241a12, { rough: 0.3 });
  const g = group(parent);
  ball(g, 0.16, fur, [0, 0.17, 0], [1, 1.05, 0.95], 24);
  ball(g, 0.1, cream, [0, 0.14, 0.09], [1, 1.1, 0.6], 16);
  const head = group(g, [0, 0.42, 0.02]);
  ball(head, 0.13, fur, [0, 0, 0], [1.05, 0.95, 0.95], 24);
  for (const s of [-1, 1]) {
    ball(head, 0.018, dark, [s * 0.05, 0.02, 0.115], [1, 1.15, 0.6], 10);
    if (/bunny|rabbit/.test(name)) add(head, new THREE.CapsuleGeometry(0.03, 0.16, 4, 10), fur, [s * 0.06, 0.2, -0.01], [0, 0, -s * 0.18]);
    else if (/cat|owl|fox/.test(name)) add(head, new THREE.ConeGeometry(0.045, 0.1, 4), fur, [s * 0.085, 0.12, 0], [0, 0, -s * 0.2]);
    else ball(head, 0.045, fur, [s * 0.1, 0.1, 0], [1, 1, 0.55], 12);
    add(g, new THREE.CapsuleGeometry(0.04, 0.09, 4, 10), fur, [s * 0.16, 0.24, 0.04], [0.3, 0, s * 0.8]);
    add(g, new THREE.CapsuleGeometry(0.045, 0.08, 4, 10), fur, [s * 0.09, 0.05, 0.12], [1.2, 0, s * 0.2]);
  }
  if (/bird|duck|penguin|owl/.test(name)) add(head, new THREE.ConeGeometry(0.03, 0.07, 8), std(0xd98a2f, { rough: 0.5 }), [0, -0.02, 0.14], [Math.PI / 2, 0, 0]);
  else ball(head, 0.022, dark, [0, -0.02, 0.125], [1.3, 0.7, 0.6], 10);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

const builders = {
  teddy,
  critter,
  book(parent, gift) {
    const g = group(parent, [0, 0.03, 0], 0.4);
    const cover = std(gift.color, { map: TEX.wood, rough: 0.75 });
    rbox(g, 0.34, 0.05, 0.46, cover, [0, 0.025, 0], [0, 0, 0], 0.012);
    rbox(g, 0.31, 0.045, 0.43, std(0xffffff, { map: TEX.page }), [0.012, 0.055, 0]);
    rbox(g, 0.34, 0.02, 0.46, cover, [0, 0.085, 0], [0, 0, 0], 0.008);
    box(g, 0.16, 0.006, 0.2, MAT.brass, [0, 0.098, 0]);
    return g;
  },
  flower(parent, gift, seed) {
    const R = rng(seed);
    const g = group(parent);
    cyl(g, 0.09, 0.065, 0.22, std(mix(gift.color, '#7a4f2c', 0.4), { rough: 0.5 }), [0, 0.11, 0], [0, 0, 0], 14);
    const petal = std(gift.color, { rough: 0.55, emissive: gift.color, emissiveIntensity: 0.1 });
    const green = std(0x4a7c43, { rough: 0.8 });
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + R();
      const x = Math.cos(a) * 0.07;
      const z = Math.sin(a) * 0.07;
      const top = 0.42 + R() * 0.14;
      cyl(g, 0.008, 0.01, top - 0.2, green, [x / 2, (top + 0.2) / 2, z / 2], [z * 2, 0, -x * 2], 6);
      for (let p = 0; p < 6; p += 1) {
        const pa = (p / 6) * Math.PI * 2;
        ball(g, 0.032, petal, [x + Math.cos(pa) * 0.035, top, z + Math.sin(pa) * 0.035], [1, 0.55, 1], 8);
      }
      ball(g, 0.02, MAT.brass, [x, top + 0.008, z], null, 8);
    }
    return g;
  },
  mug(parent, gift) {
    const g = group(parent);
    const ceramic = std(gift.color, { rough: 0.3 });
    cyl(g, 0.11, 0.09, 0.2, ceramic, [0, 0.1, 0], [0, 0, 0], 20);
    cyl(g, 0.098, 0.098, 0.012, std(0x3a2415, { rough: 0.25 }), [0, 0.185, 0], [0, 0, 0], 20);
    torus(g, 0.062, 0.016, ceramic, [0.125, 0.1, 0], [0, 0, 0]);
    cyl(g, 0.14, 0.14, 0.015, std(0xe8e2d4, { rough: 0.4 }), [0, 0.008, 0], [0, 0, 0], 20);
    return g;
  },
  ball(parent, gift, seed) {
    const tex = canvasTexture(256, 128, (g, w, h) => {
      g.fillStyle = gift.color; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4ead5';
      for (let i = 0; i < 4; i += 1) g.fillRect((i * w) / 4 + 8, 0, 18, h);
    });
    const g = group(parent);
    own(ball(g, 0.17, std(0xffffff, { map: tex, rough: 0.35 }), [0, 0.17, 0], null, 28));
    return g;
  },
  car(parent, gift) {
    const g = group(parent, [0, 0, 0], 0.5);
    const paint = std(gift.color, { rough: 0.3, metal: 0.25 });
    rbox(g, 0.62, 0.16, 0.3, paint, [0, 0.15, 0], [0, 0, 0], 0.05);
    rbox(g, 0.34, 0.14, 0.27, paint, [-0.03, 0.29, 0], [0, 0, 0], 0.04);
    rbox(g, 0.3, 0.1, 0.28, std(0xbfd4e0, { rough: 0.15, metal: 0.4 }), [-0.03, 0.3, 0], [0, 0, 0], 0.03);
    for (const x of [-0.2, 0.2]) for (const z of [-0.15, 0.15]) {
      cyl(g, 0.075, 0.075, 0.05, std(0x22201e, { rough: 0.7 }), [x, 0.075, z], [Math.PI / 2, 0, 0], 16);
      cyl(g, 0.035, 0.035, 0.055, MAT.brass, [x, 0.075, z], [Math.PI / 2, 0, 0], 10);
    }
    for (const z of [-0.09, 0.09]) ball(g, 0.028, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 1.4) }), [0.315, 0.16, z], [0.5, 1, 1], 10);
    return g;
  },
  hat(parent, gift) {
    const g = group(parent);
    const feltMat = std(gift.color, { map: TEX.weave, rough: 1, bump: 1.5 });
    cyl(g, 0.24, 0.25, 0.025, feltMat, [0, 0.02, 0], [0, 0, 0], 24);
    ball(g, 0.15, feltMat, [0, 0.06, 0], [1, 0.85, 1], 20);
    torus(g, 0.152, 0.02, std(mix(gift.color, '#241606', 0.45), { rough: 0.8 }), [0, 0.045, 0], [Math.PI / 2, 0, 0]);
    return g;
  },
  scarf(parent, gift) {
    const g = group(parent);
    const knit = std(gift.color, { map: TEX.weave, rough: 1, bump: 2 });
    for (let i = 0; i < 3; i += 1) torus(g, 0.13 - i * 0.012, 0.035, knit, [0, 0.035 + i * 0.05, 0], [Math.PI / 2, 0, i * 0.4]);
    rbox(g, 0.11, 0.03, 0.3, knit, [0.1, 0.02, 0.16], [0, 0.3, 0], 0.01);
    for (let i = 0; i < 4; i += 1) box(g, 0.008, 0.008, 0.06, knit, [0.065 + i * 0.025, 0.015, 0.33]);
    return g;
  },
  treat(parent, gift) {
    const g = group(parent);
    if (/cookie|biscuit/.test(gift.name.toLowerCase())) {
      cyl(g, 0.16, 0.17, 0.045, std(0xc99a5b, { rough: 0.9 }), [0, 0.03, 0], [0, 0, 0], 20);
      const chip = std(0x3a2415, { rough: 0.5 });
      for (const [x, z] of [[-0.07, 0.03], [0.02, -0.06], [0.08, 0.05], [-0.02, 0.09], [0.05, 0.0]]) ball(g, 0.018, chip, [x, 0.055, z], [1, 0.6, 1], 8);
    } else {
      cyl(g, 0.09, 0.065, 0.11, std(gift.color, { map: TEX.weave, rough: 0.8 }), [0, 0.055, 0], [0, 0, 0], 14);
      const frost = std(mix(gift.color, '#ffffff', 0.55), { rough: 0.5 });
      ball(g, 0.095, frost, [0, 0.13, 0], [1, 0.7, 1], 16);
      ball(g, 0.06, frost, [0, 0.19, 0], [1, 0.8, 1], 12);
      ball(g, 0.028, std(0xb03a2e, { rough: 0.25 }), [0, 0.25, 0], null, 10);
    }
    cyl(g, 0.2, 0.2, 0.015, std(0xe8e2d4, { rough: 0.4 }), [0, 0.008, 0], [0, 0, 0], 20);
    return g;
  },
  stone(parent, gift, seed) {
    const g = group(parent);
    const gem = /gem|crystal/.test(gift.name.toLowerCase());
    const rock = add(g, new THREE.IcosahedronGeometry(0.16, 1), std(gift.color, { rough: gem ? 0.15 : 0.9, metal: gem ? 0.3 : 0, emissive: gem ? gift.color : 0x000000, emissiveIntensity: gem ? 0.25 : 0 }), [0, 0.11, 0], [0.4, seed, 0.2]);
    rock.scale.set(1, 0.75, 0.9);
    return g;
  },
  blocks(parent, gift, seed) {
    const R = rng(seed);
    const g = group(parent);
    const cols = [gift.color, '#3f6a9a', '#c9a455', '#4a7c43'];
    [[0, 0.075, 0], [0.16, 0.075, 0.05], [0.07, 0.225, 0.02], [-0.15, 0.075, -0.08]].forEach(([x, y, z], i) => {
      rbox(g, 0.15, 0.15, 0.15, std(cols[i % 4], { map: TEX.wood, rough: 0.7 }), [x, y, z], [0, R() * 0.5, 0], 0.015);
      box(g, 0.09, 0.09, 0.006, std(0xf4ead5, { rough: 0.8 }), [x, y, z + 0.078], [0, 0, 0]);
    });
    return g;
  },
  kite(parent, gift) {
    const g = group(parent, [0, 0.02, 0], 0.4);
    add(g, new THREE.ConeGeometry(0.2, 0.5, 4), std(gift.color, { rough: 0.6, side: THREE.DoubleSide }), [0, 0.25, 0], [Math.PI, Math.PI / 4, 0]).scale.set(1, 1, 0.12);
    cyl(g, 0.006, 0.006, 0.5, MAT.darkWood, [0, 0.25, 0.01], [0, 0, 0], 6);
    for (let i = 0; i < 4; i += 1) box(g, 0.05, 0.02, 0.005, std(i % 2 ? '#f4ead5' : gift.color, { rough: 0.7 }), [Math.sin(i * 1.7) * 0.05, -0.05 - i * 0.09, 0], [0, 0, i]);
    return g;
  },
  umbrella(parent, gift) {
    const g = group(parent, [0, 0, 0], 0.3);
    add(g, new THREE.ConeGeometry(0.3, 0.16, 12, 1, true), std(gift.color, { rough: 0.6, side: THREE.DoubleSide }), [0, 0.42, 0]);
    cyl(g, 0.012, 0.012, 0.5, MAT.darkWood, [0, 0.22, 0], [0, 0, 0], 8);
    torus(g, 0.05, 0.012, MAT.darkWood, [0.05, 0.0, 0], [0, 0, Math.PI]);
    return g;
  },
  plant(parent, gift) {
    const g = group(parent);
    cyl(g, 0.11, 0.08, 0.16, MAT.terracotta, [0, 0.08, 0], [0, 0, 0], 14);
    const green = std(0x4a7c43, { rough: 0.8 });
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = ball(g, 0.07, green, [Math.cos(a) * 0.07, 0.24 + (i % 3) * 0.05, Math.sin(a) * 0.07], [1.4, 0.25, 0.7], 8);
      leaf.rotation.set(0.3, -a, 0.5);
    }
    return g;
  },
  lamp(parent, gift) {
    const g = group(parent);
    cyl(g, 0.09, 0.11, 0.03, MAT.brass, [0, 0.015, 0], [0, 0, 0], 14);
    cyl(g, 0.014, 0.014, 0.3, MAT.brass, [0, 0.18, 0], [0, 0, 0], 8);
    add(g, new THREE.ConeGeometry(0.14, 0.14, 16, 1, true), std(gift.color, { rough: 0.7, side: THREE.DoubleSide, emissive: gift.color, emissiveIntensity: 0.25 }), [0, 0.38, 0]);
    ball(g, 0.035, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 2.6, 1.3) }), [0, 0.34, 0], null, 10);
    return g;
  },
  photo(parent, gift, seed) {
    const art = canvasTexture(128, 96, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#a8c8e0'); sky.addColorStop(0.6, '#e8d9b0'); sky.addColorStop(1, '#7a9a5a');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4e2a0'; g.beginPath(); g.arc(w * 0.75, h * 0.3, 11, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5a7c43'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.4, h * 0.55); g.lineTo(w * 0.7, h); g.fill();
      g.fillStyle = gift.color; g.fillRect(w * 0.55, h * 0.62, 16, 12);
    });
    const g = group(parent, [0, 0, 0], 0.3);
    rbox(g, 0.34, 0.26, 0.03, MAT.darkWood, [0, 0.15, 0], [-0.12, 0, 0], 0.01);
    own(add(g, new THREE.PlaneGeometry(0.28, 0.2), std(0xffffff, { map: art, rough: 0.6 }), [0, 0.152, 0.017], [-0.12, 0, 0], false));
    return g;
  },
  letter(parent, gift) {
    const g = group(parent, [0, 0.02, 0], -0.3);
    rbox(g, 0.36, 0.015, 0.24, std(0xf4ead5, { map: TEX.page, rough: 0.85 }), [0, 0.01, 0], [0, 0, 0], 0.005);
    add(g, new THREE.ConeGeometry(0.17, 0.12, 4), std(0xece0c4, { rough: 0.85 }), [0, 0.02, -0.05], [Math.PI / 2, Math.PI / 4, 0]).scale.set(1, 0.15, 1);
    cyl(g, 0.028, 0.028, 0.012, std(gift.color, { rough: 0.4 }), [0, 0.03, 0.01], [0, 0, 0], 12);
    box(g, 0.06, 0.006, 0.07, std(0x3f6a9a, { rough: 0.6 }), [0.13, 0.02, -0.07]);
    return g;
  },
  key(parent) {
    const g = group(parent, [0, 0.03, 0], 0.6);
    torus(g, 0.07, 0.018, MAT.brass, [-0.14, 0.02, 0], [Math.PI / 2, 0, 0]);
    cyl(g, 0.016, 0.016, 0.3, MAT.brass, [0.03, 0.02, 0], [0, 0, Math.PI / 2], 8);
    box(g, 0.03, 0.015, 0.07, MAT.brass, [0.13, 0.02, 0.04]);
    box(g, 0.03, 0.015, 0.05, MAT.brass, [0.18, 0.02, 0.03]);
    return g;
  },
  bell(parent) {
    const g = group(parent);
    add(g, new THREE.SphereGeometry(0.11, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), MAT.brass, [0, 0.1, 0]);
    cyl(g, 0.115, 0.12, 0.02, MAT.brass, [0, 0.045, 0], [0, 0, 0], 18);
    ball(g, 0.025, MAT.iron, [0, 0.03, 0], null, 8);
    torus(g, 0.035, 0.01, MAT.brass, [0, 0.23, 0]);
    return g;
  },
  instrument(parent, gift) {
    const g = group(parent, [0, 0, 0], 0.4);
    if (/guitar|violin/.test(gift.name.toLowerCase())) {
      ball(g, 0.16, std(gift.color, { map: TEX.wood, rough: 0.5 }), [0, 0.16, 0], [1, 1.1, 0.45], 18);
      ball(g, 0.11, std(gift.color, { map: TEX.wood, rough: 0.5 }), [0, 0.34, 0], [1, 1, 0.45], 16);
      ball(g, 0.045, std(0x241606, { rough: 0.8 }), [0, 0.28, 0.06], [1, 1, 0.4], 12);
      box(g, 0.05, 0.3, 0.03, MAT.darkWood, [0, 0.55, 0]);
    } else {
      cyl(g, 0.17, 0.17, 0.16, std(gift.color, { rough: 0.6 }), [0, 0.08, 0], [0, 0, 0], 20);
      cyl(g, 0.165, 0.165, 0.012, std(0xf4ead5, { rough: 0.7 }), [0, 0.165, 0], [0, 0, 0], 20);
      for (const s of [-1, 1]) cyl(g, 0.008, 0.012, 0.24, MAT.darkWood, [s * 0.08, 0.2, 0.05], [0.7, 0, s * 0.4], 6);
    }
    return g;
  },
  blanket(parent, gift) {
    const g = group(parent);
    const knit = std(gift.color, { map: TEX.weave, rough: 1, bump: 2 });
    rbox(g, 0.44, 0.09, 0.34, knit, [0, 0.045, 0], [0, 0.06, 0], 0.03);
    rbox(g, 0.4, 0.08, 0.3, std(mix(gift.color, '#f4ead5', 0.35), { map: TEX.weave, rough: 1 }), [0.01, 0.125, 0], [0, -0.05, 0], 0.03);
    for (let i = 0; i < 5; i += 1) box(g, 0.008, 0.008, 0.05, knit, [-0.16 + i * 0.08, 0.03, 0.19]);
    return g;
  },
  crane(parent, gift) {
    // an origami crane: flat folded planes, creases and all
    const g = group(parent, [0, 0.02, 0], 0.5);
    const paper = new THREE.MeshStandardMaterial({ color: mix(gift.color, '#ffffff', 0.55), roughness: 0.85, side: THREE.DoubleSide, flatShading: true, emissive: mix(gift.color, '#ffffff', 0.3), emissiveIntensity: 0.12 });
    const crease = new THREE.LineBasicMaterial({ color: mix(gift.color, '#1c2430', 0.45), transparent: true, opacity: 0.55 });
    const fold = (shape, pos, rot) => {
      const geo = new THREE.ShapeGeometry(shape);
      const m = own(add(g, geo, paper, pos, rot));
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), crease));
      return m;
    };
    const tri = (pts) => {
      const s = new THREE.Shape();
      s.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) s.lineTo(pts[i][0], pts[i][1]);
      s.closePath();
      return s;
    };
    // keel body: a shallow folded hull
    const body = own(add(g, new THREE.OctahedronGeometry(0.09, 0), paper, [0, 0.09, 0]));
    body.scale.set(0.55, 0.38, 1.5);
    // wings sweeping up and out
    for (const s of [-1, 1]) {
      fold(tri([[0, 0], [s * 0.24, 0.03], [s * 0.05, 0.11]]), [0, 0.1, 0.01], [0, s > 0 ? 0 : Math.PI, s * 0.5]);
    }
    // neck rising, head folded down into a beak
    fold(tri([[0, 0], [0.035, 0.02], [0.012, 0.16]]), [0, 0.1, 0.11], [-0.5, 0, 0]);
    fold(tri([[0, 0], [0.03, 0.008], [0.008, -0.05]]), [0, 0.235, 0.185], [0.4, 0, 0]);
    // tail
    fold(tri([[0, 0], [-0.03, 0.015], [-0.01, 0.14]]), [0, 0.1, -0.11], [0.55, 0, 0]);
    // a little wooden disc so it stands on the shelf like it means it
    cyl(g, 0.07, 0.08, 0.012, MAT.darkWood, [0, 0.006, 0], [0, 0, 0], 18);
    return g;
  },
  ottoman(parent, gift) {
    // a cushioned footstool, sized for one small heel
    const g = group(parent, [0, 0, 0], 0.4);
    const fabric = std(gift.color, { map: TEX.weave, rough: 1, bump: 1.8 });
    const cushionProfile = [[0, 0], [0.1, 0], [0.145, 0.015], [0.16, 0.05], [0.155, 0.09], [0.13, 0.115], [0.07, 0.128], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y));
    own(add(g, new THREE.LatheGeometry(cushionProfile, 28), fabric, [0, 0.075, 0]));
    torus(g, 0.152, 0.007, std(mix(gift.color, '#f4ead5', 0.4), { rough: 0.9 }), [0, 0.165, 0], [Math.PI / 2, 0, 0]); // piping
    const tuft = std(mix(gift.color, '#241606', 0.5), { rough: 0.7 });
    for (const [x, z] of [[0, 0], [0.07, 0.03], [-0.07, 0.03], [0.07, -0.05], [-0.07, -0.05]]) {
      ball(g, 0.011, tuft, [x, 0.2 - (x * x + z * z) * 0.6, z], [1, 0.4, 1], 8);
    }
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      ball(g, 0.0045, MAT.brass, [Math.cos(a) * 0.152, 0.088, Math.sin(a) * 0.152], null, 6); // nailhead trim
    }
    for (const [x, z] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) {
      cyl(g, 0.013, 0.018, 0.075, MAT.darkWood, [x, 0.038, z], [0, 0, 0], 10);
      ball(g, 0.016, MAT.darkWood, [x, 0.062, z], null, 8);
    }
    return g;
  },
  scroll(parent, gift) {
    // a rolled question, tied with ribbon, still waiting for its answer
    const g = group(parent, [0, 0.05, 0], 0.4);
    const paper = std(0xf4ead5, { map: TEX.page, rough: 0.85 });
    cyl(g, 0.045, 0.045, 0.34, paper, [0, 0, 0], [0, 0, Math.PI / 2], 18);
    const flap = add(g, new THREE.CylinderGeometry(0.047, 0.047, 0.2, 14, 1, true, 0, 1.5), std(0xf4ead5, { map: TEX.page, rough: 0.85, side: THREE.DoubleSide }), [-0.04, 0.004, 0.01], [0, 0, Math.PI / 2]);
    flap.rotation.y = 0.4;
    for (const s of [-1, 1]) {
      cyl(g, 0.012, 0.012, 0.03, MAT.darkWood, [s * 0.185, 0, 0], [0, 0, Math.PI / 2], 8);
      ball(g, 0.02, MAT.darkWood, [s * 0.205, 0, 0], null, 10);
    }
    torus(g, 0.048, 0.008, std(gift.color, { rough: 0.6 }), [0.02, 0, 0], [0, Math.PI / 2, 0]);
    const tagTex = canvasTexture(96, 96, (cx, w, h) => {
      cx.fillStyle = '#f4ead5';
      cx.fillRect(0, 0, w, h);
      cx.fillStyle = '#4a3520';
      cx.font = 'bold 64px Georgia, serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText('?', w / 2, h / 2 + 4);
    });
    const tag = own(add(g, new THREE.PlaneGeometry(0.055, 0.055), new THREE.MeshStandardMaterial({ map: tagTex, side: THREE.DoubleSide, roughness: 0.85 }), [0.02, -0.055, 0.03], [0.25, 0.2, 0.1], false));
    cyl(g, 0.002, 0.002, 0.03, std(0xb89a62, { rough: 1 }), [0.02, -0.025, 0.02], [0.2, 0, 0], 5);
    return g;
  },
  radio(parent, gift) {
    const g = group(parent, [0, 0, 0], 0.25);
    const body = std(gift.color, { map: TEX.wood, rough: 0.55 });
    rbox(g, 0.52, 0.34, 0.2, body, [0, 0.19, 0], [0, 0, 0], 0.03);
    cyl(g, 0.11, 0.11, 0.02, std(0x2e2418, { rough: 0.8 }), [-0.13, 0.19, 0.105], [Math.PI / 2, 0, 0], 20); // speaker
    for (let i = 0; i < 4; i += 1) box(g, 0.2, 0.012, 0.01, MAT.brass, [-0.13, 0.12 + i * 0.05, 0.115]);
    rbox(g, 0.16, 0.07, 0.015, std(0xf4e2a0, { emissive: 0xffc46b, emissiveIntensity: 0.7, rough: 0.4 }), [0.13, 0.27, 0.105]); // lit dial
    for (const x of [0.08, 0.18]) cyl(g, 0.028, 0.028, 0.03, MAT.brass, [x, 0.13, 0.11], [Math.PI / 2, 0, 0], 12); // knobs
    cyl(g, 0.006, 0.008, 0.55, MAT.iron, [0.2, 0.55, -0.04], [0, 0, -0.5], 6); // antenna
    ball(g, 0.014, MAT.brass, [0.335, 0.79, -0.04], null, 8);
    for (const x of [-0.2, 0.2]) box(g, 0.06, 0.04, 0.14, MAT.darkWood, [x, 0.02, 0]);
    return g;
  },
  gift(parent, gift) {
    const g = group(parent, [0, 0, 0], 0.35);
    const wrap = std(gift.color, { rough: 0.55 });
    const ribbon = std(mix(gift.color, '#f4ead5', 0.65), { rough: 0.5 });
    rbox(g, 0.3, 0.22, 0.3, wrap, [0, 0.11, 0], [0, 0, 0], 0.02);
    rbox(g, 0.32, 0.05, 0.32, wrap, [0, 0.245, 0], [0, 0, 0], 0.015);
    box(g, 0.06, 0.23, 0.31, ribbon, [0, 0.115, 0]);
    box(g, 0.31, 0.23, 0.06, ribbon, [0, 0.115, 0]);
    for (const s of [-1, 1]) torus(g, 0.045, 0.014, ribbon, [s * 0.045, 0.29, 0], [0, s * 0.5, s * 0.6]);
    return g;
  },
};

export function buildGift(parent, gift, seed = 1) {
  // the name is the truth here too: a paper crane is a crane even if it was
  // filed as a generic gift
  const name = String(gift.name ?? '').toLowerCase();
  const byName = /radio|record player|gramophone/.test(name) ? builders.radio
    : /crane|origami/.test(name) ? builders.crane
    : /ottoman|footstool|foot stool/.test(name) ? builders.ottoman
      : /question/.test(name) ? builders.scroll
        : null;
  const build = byName ?? builders[gift.kind] ?? builders.gift;
  const g = build(parent, gift, seed);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
