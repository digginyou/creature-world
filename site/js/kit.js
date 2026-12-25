// Shared modelling kit: seeded randomness, hand-painted procedural textures, materials, mesh helpers.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE };

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rand = rng(1870);
export const between = (a, b, r = rand) => a + (b - a) * r();
export const choose = (list, r = rand) => list[Math.floor(r() * list.length)];

export function canvasTexture(w, h, paint, { repeat = [1, 1], srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function speckle(g, w, h, count, colors, size, alpha = 0.3) {
  g.globalAlpha = alpha;
  for (let i = 0; i < count; i += 1) {
    g.fillStyle = choose(colors);
    const s = between(size[0], size[1]);
    g.beginPath();
    g.ellipse(rand() * w, rand() * h, s, s * between(0.5, 1), rand() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

function grain(base, dark, light, planks) {
  return (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i += 1) {
      g.strokeStyle = rand() > 0.35 ? dark : light;
      g.globalAlpha = between(0.08, 0.35);
      g.lineWidth = between(0.5, 2.4);
      const y = rand() * h;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + between(-7, 7), w * 0.65, y + between(-7, 7), w, y + between(-3, 3));
      g.stroke();
    }
    g.globalAlpha = 0.5;
    for (let i = 0; i < 6; i += 1) {
      g.strokeStyle = dark;
      const x = rand() * w;
      const y = rand() * h;
      for (let r = 2; r < 11; r += 3) {
        g.beginPath();
        g.ellipse(x, y, r * 2.4, r * 0.7, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    if (planks) {
      g.globalAlpha = 0.85;
      g.fillStyle = '#120b06';
      for (let i = 0; i < planks; i += 1) {
        const y = (i * h) / planks;
        g.fillRect(0, y, w, 3);
        const x = rand() * w;
        g.fillRect(x, y, 3, h / planks);
      }
    }
    g.globalAlpha = 1;
  };
}

export function buildTextures() {
  const wood = canvasTexture(512, 512, grain('#6b4a2e', '#2a180c', '#a87a4c', 0));
  const planks = canvasTexture(512, 512, grain('#5a3c25', '#24140a', '#8f6540', 6));
  const clapboard = canvasTexture(512, 512, grain('#9a6a3e', '#55341c', '#c99561', 9));
  const bark = canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#4b3a2a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i += 1) {
      g.strokeStyle = choose(['#1e150d', '#2c2015', '#6e5a42', '#3a2c1e']);
      g.lineWidth = between(1, 6);
      let x = rand() * w;
      let y = rand() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 5; s += 1) {
        x += between(-7, 7);
        y += between(10, 34);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    speckle(g, w, h, 500, ['#5d6b2e', '#44521f'], [1, 4], 0.45);
  }, { repeat: [2, 2] });
  const plaster = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#e6d7bb';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2600, ['#fff7e6', '#c9b491', '#b8a17c'], [1, 7], 0.22);
  });
  const stone = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = '#6f624e';
    g.fillRect(0, 0, w, h);
    for (let row = 0; row < 5; row += 1) {
      let x = row % 2 ? -30 : 0;
      while (x < w) {
        const sw = between(55, 105);
        g.fillStyle = choose(['#c4b293', '#a8977a', '#b8a88c', '#97876c', '#cdbd9d']);
        g.beginPath();
        g.roundRect(x + 4, row * 51 + 4, sw - 8, 44, between(10, 20));
        g.fill();
        x += sw;
      }
    }
    speckle(g, w, h, 1400, ['#ffffff', '#4b4033'], [1, 3], 0.18);
  });
  const shingles = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#3b2a22';
    g.fillRect(0, 0, w, h);
    for (let row = 0; row < 10; row += 1) {
      for (let col = -1; col < 11; col += 1) {
        g.fillStyle = choose(['#6a4634', '#5a3a2c', '#76513b', '#4f362a']);
        g.beginPath();
        g.roundRect(col * 50 + (row % 2) * 25 + 2, row * 52, 46, 56, [2, 2, 18, 18]);
        g.fill();
        g.strokeStyle = '#2a1c15';
        g.stroke();
      }
    }
  }, { repeat: [3, 2] });
  const soil = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#3a271a';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 1600, ['#1f140c', '#54382400', '#5e432d', '#7a5a3c'], [1, 5], 0.8);
  });
  const dirt = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#7d603f';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3000, ['#5b432b', '#9a7c55', '#4a3622', '#b09670'], [1, 6], 0.6);
  });
  const ground = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#6d8440';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2200, ['#8fa655', '#51662c', '#7d7a3e'], [6, 28], 0.28);
    speckle(g, w, h, 9000, ['#a9bf66', '#3d5020', '#938a4c'], [1, 3], 0.45);
  }, { repeat: [14, 14] });
  const groundDry = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#8c7852';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2200, ['#a38e63', '#6f5d3c', '#8f7a4a'], [6, 28], 0.3);
    speckle(g, w, h, 9000, ['#b9a577', '#5a4a2e', '#9a8556'], [1, 3], 0.45);
    g.globalAlpha = 0.35;
    for (let i = 0; i < 2600; i += 1) {
      g.strokeStyle = choose(['#c2ae80', '#6a5836', '#a08c5c']);
      g.lineWidth = 1;
      const x = rand() * w;
      const y = rand() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + between(-6, 6), y + between(-9, 9));
      g.stroke();
    }
    g.globalAlpha = 1;
  }, { repeat: [14, 14] });
  const weave = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#d8d0c4';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.35;
    for (let i = 0; i < w; i += 4) {
      g.fillStyle = i % 8 ? '#ffffff' : '#6f665a';
      g.fillRect(i, 0, 2, h);
      g.fillRect(0, i, w, 2);
    }
    speckle(g, w, h, 900, ['#4a4238', '#ffffff'], [1, 2], 0.4);
  }, { repeat: [2, 2] });
  const patchwork = canvasTexture(1024, 1024, (g, w, h) => {
    const cell = w / 5;
    for (let i = 0; i < 5; i += 1) {
      for (let j = 0; j < 5; j += 1) {
        g.fillStyle = choose(['#8a6a45', '#6d3a36', '#59503a', '#9b825c', '#4b3b2e', '#75503a', '#66603f']);
        g.fillRect(i * cell, j * cell, cell, cell);
      }
    }
    g.globalAlpha = 0.25;
    for (let i = 0; i < w; i += 7) {
      g.fillStyle = i % 14 ? '#e9d9b8' : '#1c120a';
      g.fillRect(i, 0, 2, h);
      g.fillRect(0, i, w, 2);
    }
    speckle(g, w, h, 1800, ['#1d140c', '#d8c49c'], [2, 12], 0.18);
    g.globalAlpha = 1;
    g.strokeStyle = '#d9c8a2';
    g.lineWidth = 5;
    for (let i = 1; i < 5; i += 1) {
      for (let s = 8; s < w; s += 28) {
        g.beginPath();
        g.moveTo(i * cell - 9, s);
        g.lineTo(i * cell + 9, s + 8);
        g.moveTo(s, i * cell - 9);
        g.lineTo(s + 8, i * cell + 9);
        g.stroke();
      }
    }
  });
  const poster = canvasTexture(384, 512, (g, w, h) => {
    g.fillStyle = '#8d7452';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 500, ['#5d4630', '#b09870'], [3, 25], 0.25);
    g.fillStyle = '#2b1d12';
    g.beginPath();
    g.moveTo(192, 45);
    g.bezierCurveTo(20, 60, 55, 330, 40, 400);
    g.lineTo(345, 400);
    g.bezierCurveTo(330, 330, 365, 60, 192, 45);
    g.fill();
    g.fillStyle = '#cdbb94';
    g.beginPath();
    g.ellipse(192, 190, 72, 80, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(152, 245, 80, 45);
    g.fillStyle = '#24170d';
    for (const x of [163, 221]) {
      g.beginPath();
      g.ellipse(x, 198, 20, 23, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.beginPath();
    g.moveTo(192, 222);
    g.lineTo(180, 248);
    g.lineTo(204, 248);
    g.fill();
    for (let x = 164; x < 225; x += 12) g.fillRect(x, 264, 3, 26);
    g.strokeStyle = '#2b1d12';
    g.lineWidth = 3;
    for (let y = 428; y < 490; y += 17) {
      g.beginPath();
      g.moveTo(60, y);
      for (let x = 66; x < 325; x += 8) g.lineTo(x, y + between(-4, 4));
      g.stroke();
    }
  });
  const page = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#d9c493';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 200, ['#a8895a', '#efe0b8'], [3, 14], 0.3);
    g.strokeStyle = '#4b3418';
    g.globalAlpha = 0.7;
    for (let y = 34; y < 230; y += 17) {
      g.beginPath();
      g.moveTo(26, y);
      for (let x = 30; x < 230; x += 6) g.lineTo(x, y + between(-2.5, 2.5));
      g.stroke();
    }
    g.globalAlpha = 1;
  });
  const spine = canvasTexture(64, 256, (g, w, h) => {
    g.fillStyle = '#d0c4b4';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 220, ['#6b5d4a', '#ffffff'], [1, 6], 0.35);
    g.fillStyle = '#6f5c34';
    for (const y of [22, 34, 200, 214, 226]) g.fillRect(0, y, w, 5);
    g.fillStyle = '#efdcae';
    g.globalAlpha = 0.65;
    g.fillRect(14, 62, 36, 40);
  });
  return { wood, planks, clapboard, bark, plaster, stone, shingles, soil, dirt, ground, groundDry, weave, patchwork, poster, page, spine };
}

export const TEX = buildTextures();

export function std(color, { map = null, rough = 0.85, metal = 0, bump = 0, ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, map, roughness: rough, metalness: metal, ...rest });
  if (bump && map) {
    m.bumpMap = map;
    m.bumpScale = bump;
  }
  return m;
}

export const MAT = {
  wood: std(0xffffff, { map: TEX.wood, rough: 0.7, bump: 1.2 }),
  darkWood: std(0x8d7a68, { map: TEX.wood, rough: 0.68, bump: 1.4 }),
  planks: std(0xffffff, { map: TEX.planks, rough: 0.75, bump: 1.6 }),
  wallPlanks: std(0x8a7766, { map: TEX.planks, rough: 0.92, bump: 1.6 }),
  clapboard: std(0xffffff, { map: TEX.clapboard, rough: 0.78, bump: 1.5 }),
  bark: std(0xffffff, { map: TEX.bark, rough: 1, bump: 4 }),
  plaster: std(0xffffff, { map: TEX.plaster, rough: 0.95, bump: 0.8 }),
  stone: std(0xffffff, { map: TEX.stone, rough: 0.92, bump: 4 }),
  rock: std(0x9a917f, { map: TEX.plaster, rough: 0.95, bump: 2, flatShading: true }),
  shingles: std(0xffffff, { map: TEX.shingles, rough: 0.85, bump: 3 }),
  soil: std(0xffffff, { map: TEX.soil, rough: 1, bump: 4 }),
  dirt: std(0xffffff, { map: TEX.dirt, rough: 1, bump: 2 }),
  iron: std(0x4a4540, { rough: 0.45, metal: 0.8 }),
  tin: std(0x9aa0a0, { rough: 0.38, metal: 0.85 }),
  brass: std(0xb08a45, { rough: 0.34, metal: 0.9 }),
  copper: std(0xa8603a, { rough: 0.4, metal: 0.85 }),
  rust: std(0x7a4a30, { rough: 0.7, metal: 0.5 }),
  red: std(0x8e2f24, { rough: 0.45 }),
  terracotta: std(0xb0603c, { rough: 0.8, map: TEX.plaster }),
  bone: std(0xd9ccae, { rough: 0.7 }),
  wax: std(0xf3e3bd, { rough: 0.5, emissive: 0x6b4414, emissiveIntensity: 0.35 }),
  paper: std(0xffffff, { map: TEX.page, rough: 0.92, side: THREE.DoubleSide }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe0d4, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false }),
};

export function add(parent, geometry, material, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], shadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Low tier (phones / integrated GPUs, Dec 24 black canvas): the kit
// itself builds cheaper geometry — plain boxes instead of rounded
// ones (~300 tris each, hundreds of them), fewer cylinder/sphere/
// torus segments. Set once by main before any builder runs; strong
// tiers never set it and keep the full-detail shapes.
let LOW = false;
export function setLowDetail(v) { LOW = Boolean(v); }
export function lowDetail() { return LOW; }

export const box = (p, w, h, d, material, pos, rot) => add(p, new THREE.BoxGeometry(w, h, d), material, pos, rot);
export const rbox = (p, w, h, d, material, pos, rot, radius = 0.04) =>
  LOW ? box(p, w, h, d, material, pos, rot)
    : add(p, new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.1, h / 2.1, d / 2.1)), material, pos, rot);
export const cyl = (p, rt, rb, h, material, pos, rot, seg = 18) =>
  add(p, new THREE.CylinderGeometry(rt, rb, h, LOW ? Math.min(seg, 8) : seg), material, pos, rot);
export const ball = (p, r, material, pos, scale, seg = 20) => {
  const s = LOW ? Math.min(seg, 10) : seg;
  const mesh = add(p, new THREE.SphereGeometry(r, s, Math.max(6, s - 4)), material, pos);
  if (scale) mesh.scale.set(...scale);
  return mesh;
};
export const torus = (p, r, tube, material, pos, rot, arc = Math.PI * 2) =>
  add(p, new THREE.TorusGeometry(r, tube, LOW ? 5 : 8, LOW ? 12 : 28, arc), material, pos, rot);
export const group = (parent, [x, y, z] = [0, 0, 0], ry = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
};

export function tube(parent, points, radius, material, segments = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return add(parent, new THREE.TubeGeometry(curve, LOW ? Math.min(segments, 10) : segments, radius, LOW ? 5 : 7), material);
}

export function lathe(parent, profile, material, pos, seg = 24) {
  return add(parent, new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), LOW ? Math.min(seg, 10) : seg), material, pos);
}

// Low tier draw-call cut: merge every static plain mesh sharing a
// material into one mesh (world transforms baked in). ~2,400 meshes
// become a few hundred draws. Excluded, and left exactly as built:
// instanced meshes, sprites/points, transparent materials (sorting),
// invisible meshes (snow caps), anything under a userData.info node
// (click cards), and caller-named meshes (flames, lamp glows, caps).
export function mergeStatic(scene, exclude = new Set()) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  const doomed = [];
  const walk = (o, blocked) => {
    const here = blocked || Boolean(o.userData?.info) || exclude.has(o);
    if (!here && o.isMesh && !o.isInstancedMesh && o.visible && o.material && !Array.isArray(o.material) && !o.material.transparent) {
      const attrs = Object.keys(o.geometry.attributes).sort().join(',');
      // group by material look, not identity: hundreds of std() clones
      // share colour/map/roughness. Custom shader hooks stay unique.
      const m = o.material;
      const custom = m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile;
      const look = custom ? m.uuid : [m.type, m.color?.getHexString(), m.map?.uuid, m.alphaMap?.uuid,
        m.bumpMap?.uuid, m.roughness, m.metalness, m.emissive?.getHexString(), m.emissiveIntensity,
        m.emissiveMap?.uuid, m.opacity, m.side, m.flatShading, m.vertexColors].join('|');
      const key = `${look}|${attrs}`;
      if (!groups.has(key)) groups.set(key, { material: o.material, cast: o.castShadow, geos: [] });
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      groups.get(key).geos.push(g);
      doomed.push(o);
    }
    for (const c of [...o.children]) walk(c, here);
  };
  walk(scene, false);
  for (const o of doomed) o.parent?.remove(o);
  let merged = 0;
  for (const { material, cast, geos } of groups.values()) {
    if (geos.length < 2) {
      // singletons still need their mesh back, merged form is fine
    }
    const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    merged += 1;
  }
  return { removed: doomed.length, merged };
}

// Many copies of one shape, one draw call.
export function instances(parent, geometry, material, list, { shadow = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, list.length));
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  list.forEach((item, i) => {
    dummy.position.set(...item.p);
    dummy.rotation.set(...(item.r ?? [0, 0, 0]));
    dummy.scale.set(...(Array.isArray(item.s) ? item.s : [item.s ?? 1, item.s ?? 1, item.s ?? 1]));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (item.c !== undefined) mesh.setColorAt(i, c.set(item.c));
  });
  mesh.count = list.length;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

// A soft round glow sprite for flames and bulbs.
export const glowTexture = canvasTexture(128, 128, (g) => {
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,214,140,.55)');
  grad.addColorStop(1, 'rgba(255,170,70,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
});

export function glow(parent, size, pos, color = 0xffc070, opacity = 0.7) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sprite.scale.setScalar(size);
  sprite.position.set(...pos);
  parent.add(sprite);
  return sprite;
}
