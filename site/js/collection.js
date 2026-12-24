// The collector's cabinet, and the finely made things that live in it:
// his inventions on little velvet plinths, his treasures in specimen dishes.
import { THREE, MAT, TEX, std, add, rbox, cyl, ball, torus, group, glow, canvasTexture, rng } from './kit.js?v=20261224f';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { brushed, hammered, rust, mottled, speckle, leafTexture, barbs, contact, labelTexture, birchBark, iceCracks } from './craft.js?v=20261224f';
import { objectForFind, frostForFind, ICY_OBJECTS } from './findObject.js?v=20261224f';

export const CABINET = { x: -6.7, z: -7.7, width: 4.4, bottom: 2.45, top: 4.85 };
// shelf top surfaces, bottom to top
export const SHELF_Y = [2.5, 3.29, 4.08];

const own = (mesh) => { mesh.userData.ownMaterial = true; return mesh; };
const brassMat = () => new THREE.MeshStandardMaterial({ color: 0xc9a455, roughness: 0.28, metalness: 1, envMapIntensity: 7 });
const lathe = (points, seg = 24) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// ---------------------------------------------------------------- inventions

const METAL = { brass: { rough: 0.3, metal: 1 }, iron: { rough: 0.5, metal: 0.85 } };

function partMaterial(part, done) {
  const base = new THREE.Color(part.color);
  let m;
  if (part.material === 'glass') {
    m = new THREE.MeshStandardMaterial({ color: base.clone().lerp(new THREE.Color(0xffffff), 0.35), roughness: 0.03, metalness: 0.05, transparent: true, opacity: 0.42, envMapIntensity: 9, side: THREE.DoubleSide, depthWrite: false });
  } else if (part.material === 'brass') {
    m = new THREE.MeshStandardMaterial({ color: base, roughness: 0.3, metalness: 1, roughnessMap: brushed(), bumpMap: hammered(), bumpScale: 0.45, envMapIntensity: 7 });
  } else if (part.material === 'iron') {
    m = new THREE.MeshStandardMaterial({ color: base, map: rust(), roughness: 0.52, metalness: 0.85, roughnessMap: brushed(), bumpMap: rust(), bumpScale: 0.5, envMapIntensity: 5 });
  } else if (part.material === 'paint') {
    m = new THREE.MeshStandardMaterial({ color: base, map: mottled(), roughness: 0.3, bumpMap: mottled(), bumpScale: 0.25, envMapIntensity: 4 });
  } else if (part.material === 'wood') {
    m = new THREE.MeshStandardMaterial({ color: base, map: TEX.wood, roughness: 0.48, bumpMap: TEX.wood, bumpScale: 0.7, envMapIntensity: 3 });
  } else if (part.material === 'cloth') {
    m = new THREE.MeshStandardMaterial({ color: base, map: TEX.weave, bumpMap: TEX.weave, bumpScale: 1.2, roughness: 1 });
  } else if (part.material === 'bone') {
    m = new THREE.MeshStandardMaterial({ color: base.clone().lerp(new THREE.Color(0xf0e6d0), 0.5), map: mottled(), roughness: 0.5, envMapIntensity: 3 });
  } else {
    m = new THREE.MeshStandardMaterial({ color: base, map: mottled(), roughness: 0.92, envMapIntensity: 2 });
  }
  // the room is dim: let every piece keep a little of its own colour so it never goes black
  if (part.glow) { m.emissive = base.clone(); m.emissiveIntensity = 0.95; }
  else if (part.material === 'glass') { m.emissive = base.clone().multiplyScalar(0.08); }
  else { m.emissive = base.clone().multiplyScalar(part.material === 'brass' || part.material === 'iron' ? 0.16 : 0.26); m.emissiveIntensity = 1; }
  if (!done) Object.assign(m, { transparent: true, opacity: 0.22, depthWrite: false, wireframe: true, emissive: new THREE.Color(0), map: null, bumpMap: null, roughnessMap: null, color: new THREE.Color(0x9a8a70) });
  return m;
}

// edges are bevelled so they catch the light like real turned and machined parts
function partGeometry({ shape, size: [x, y, z] }) {
  if (shape === 'sphere') return new THREE.SphereGeometry(0.5, 48, 32).scale(x, y, z);
  if (shape === 'cylinder') return lathe([[0, -0.5], [0.455, -0.5], [0.495, -0.47], [0.5, -0.43], [0.5, 0.43], [0.495, 0.47], [0.455, 0.5], [0, 0.5]], 56).scale(x, y, z);
  if (shape === 'cone') return lathe([[0, -0.5], [0.46, -0.5], [0.5, -0.46], [0.07, 0.45], [0.035, 0.485], [0, 0.5]], 56).scale(x, y, z);
  if (shape === 'torus') return new THREE.TorusGeometry(0.4, 0.09, 24, 72).scale(x, y, z);
  return new RoundedBoxGeometry(x, y, z, 4, Math.min(0.04, x / 2.4, y / 2.4, z / 2.4));
}

// brass bands, seams and rivets, merged into one piece so they cost one draw call
function hardwareFor(part) {
  const [sx, sy, sz] = part.size;
  const list = [];
  const ring = (y, rx, rz) => list.push(new THREE.TorusGeometry(1, 0.045, 10, 56).rotateX(Math.PI / 2).scale(rx * 1.004, Math.min(rx, rz), rz * 1.004).translate(0, y, 0));
  const metalish = ['brass', 'iron', 'paint', 'wood'].includes(part.material);
  if (part.shape === 'cylinder' && sy > 0.12 && sx > 0.09 && metalish) { ring(sy * 0.38, sx / 2, sz / 2); ring(-sy * 0.38, sx / 2, sz / 2); }
  if (part.shape === 'sphere' && sx > 0.16 && part.material !== 'glass' && metalish) ring(0, sx / 2, sz / 2);
  if (part.shape === 'box' && sx > 0.13 && sy > 0.13 && metalish) {
    for (const px of [-1, 1]) for (const py of [-1, 1]) list.push(new THREE.SphereGeometry(Math.min(0.016, sx * 0.07), 10, 8).scale(1, 1, 0.6).translate(px * (sx / 2 - 0.035), py * (sy / 2 - 0.035), sz / 2));
  }
  return list;
}

const plateMaterials = new Map();
const plateMaterial = (name) => {
  if (!plateMaterials.has(name)) plateMaterials.set(name, new THREE.MeshStandardMaterial({ map: labelTexture(name, { brass: true }), metalness: 0.55, roughness: 0.32, envMapIntensity: 4, emissive: 0x6a4a18, emissiveIntensity: 0.25 }));
  return plateMaterials.get(name);
};
let brassHardware;
const hardwareMaterial = () => (brassHardware ??= new THREE.MeshStandardMaterial({ color: 0xc9a455, roughness: 0.28, metalness: 1, envMapIntensity: 7, emissive: 0x2a1c08 }));

// ---------------------------------------------------------------- identity
// What the thing is, read from its kind and name: a stool gets legs and a
// stretcher ring, a teapot gets a spout and a handle, a lamp gets a shade
// and a lit bulb. Keyed on the creation kind the brain recorded, then on
// name words, laid over the existing parts so every creation reads as the
// thing it claims to be. The odd-era families below stay harmless: nothing
// matches them since the wipe. Unknown crafts fall back to honest trim:
// a base, peg joints and brass screws.

// realistic kinds the brain now makes (mirrors CREATION_KINDS in brain/state.mjs)
const REALISTIC_KINDS = new Set(['stool', 'chair', 'table', 'lamp', 'teapot', 'mug', 'planter', 'basket', 'shelf', 'toolbox', 'storage box', 'vase', 'clock', 'bird feeder', 'carved figure', 'framed picture', 'plant stand', 'candle holder', 'bookend', 'hook rail']);

const REALISTIC_FAMILIES = [
  ['stool', /\bstool\b/],
  ['chair', /\bchair\b/],
  ['plant stand', /\bplant stand\b/],
  ['table', /\btable\b/],
  ['teapot', /\bteapot\b/],
  ['mug', /\bmug|cup\b/],
  ['planter', /\bplanter|flowerpot|plant pot\b/],
  ['basket', /\bbasket\b/],
  ['shelf', /\bshelf|shelves\b/],
  ['toolbox', /\btoolbox\b/],
  ['storage box', /\bstorage box|keepsake box|trinket box|\bbox\b/],
  ['vase', /\bvase\b/],
  ['bird feeder', /\bbird ?feeder\b/],
  ['carved figure', /\bcarved|figure|statue|carving\b/],
  ['framed picture', /\bframed picture|picture frame|painting\b/],
  ['candle holder', /\bcandle ?holder|candlestick\b/],
  ['bookend', /\bbookend\b/],
  ['hook rail', /\bhook rail|coat hook\b/],
  ['lamp', /\blamp|lantern\b/],
  ['clock', /\bclock\b/],
];

const IDENTITY_FAMILIES = [
  ['footwear', /boot|slipper|shoe|sandal/],
  ['clock', /timekeeper|chronometer|watch/],
  ['gauge', /indicator|meter|gauge|barometer|thermometer/],
  ['engine', /engine|motor|turbine/],
  ['anchor', /anchor/],
  ['gavel', /magistrate|judge|court|verdict|gavel/],
  ['lamp', /soother|warmer|heater/],
  ['telescope', /tube|scope|telescope|spyglass/],
  ['actuator', /actuator|piston|ram|press/],
  ['trapper', /trapper|trap|cage|net|snare/],
  ['synchronizer', /synchron|harmon|twin|pair/],
  ['shield', /preventer|shield|guard|ward/],
  ['lock', /subjugator|lock|chain|warden|jailer/],
];

function identityFor(item) {
  if (item?.kind && REALISTIC_KINDS.has(item.kind)) return item.kind;
  const n = String(item?.name ?? '').toLowerCase();
  for (const [family, re] of REALISTIC_FAMILIES) if (re.test(n)) return family;
  for (const [family, re] of IDENTITY_FAMILIES) if (re.test(n)) return family;
  return 'craft';
}

const dialFaces = {};
function dialFace(kind) {
  if (dialFaces[kind]) return dialFaces[kind];
  const tex = canvasTexture(256, 256, (cx) => {
    cx.fillStyle = '#f2e7cd';
    cx.beginPath(); cx.arc(128, 128, 126, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = '#5a4326';
    cx.lineWidth = 5;
    cx.beginPath(); cx.arc(128, 128, 118, 0, Math.PI * 2); cx.stroke();
    if (kind === 'clock') {
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        cx.lineWidth = i % 3 === 0 ? 7 : 3;
        cx.beginPath();
        cx.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96);
        cx.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
        cx.stroke();
      }
      cx.strokeStyle = '#2c1e0e';
      cx.lineWidth = 9;
      cx.beginPath(); cx.moveTo(128, 128); cx.lineTo(180, 94); cx.stroke();
      cx.lineWidth = 6;
      cx.beginPath(); cx.moveTo(128, 128); cx.lineTo(110, 44); cx.stroke();
      cx.fillStyle = '#2c1e0e';
      cx.beginPath(); cx.arc(128, 128, 9, 0, Math.PI * 2); cx.fill();
    } else {
      for (let i = 0; i <= 10; i += 1) {
        const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
        cx.strokeStyle = i >= 8 ? '#a33b2a' : '#5a4326';
        cx.lineWidth = i % 5 === 0 ? 6 : 3;
        cx.beginPath();
        cx.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
        cx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
        cx.stroke();
      }
      cx.fillStyle = '#5a4326';
      cx.font = 'bold 25px Georgia, serif';
      cx.textAlign = 'center';
      cx.fillText(kind === 'spite' ? 'SPITE' : 'LEVEL', 128, 192);
    }
  });
  dialFaces[kind] = tex;
  return tex;
}

function addDial(parent, r, pos, kind = 'gauge', needleAngle = -0.7) {
  const g = group(parent, pos);
  own(cyl(g, r * 1.06, r * 1.06, r * 0.32, brassMat(), [0, 0, -r * 0.1], [Math.PI / 2, 0, 0], 28));
  own(torus(g, r, r * 0.09, brassMat(), [0, 0, r * 0.06]));
  const face = own(add(g, new THREE.CircleGeometry(r * 0.96, 28), new THREE.MeshStandardMaterial({ map: dialFace(kind), roughness: 0.6, emissive: 0x6a5a38, emissiveMap: dialFace(kind), emissiveIntensity: 0.55 }), [0, 0, r * 0.07], undefined, false));
  face.castShadow = false;
  if (kind !== 'clock') {
    const needleGeo = new THREE.BoxGeometry(r * 0.07, r * 0.78, 0.004);
    needleGeo.translate(0, r * 0.3, 0);
    const needle = own(add(g, needleGeo, std(0x8a2a1e, { rough: 0.4 }), [0, 0, r * 0.1]));
    needle.rotation.z = needleAngle;
    own(ball(g, r * 0.11, brassMat(), [0, 0, r * 0.11], undefined, 10));
  }
  return g;
}

function addGear(parent, r, pos, material, rot = [0, 0, 0]) {
  const pieces = [[new THREE.CylinderGeometry(r, r, r * 0.34, 20), M([0, 0, 0], [Math.PI / 2, 0, 0])]];
  const teeth = Math.max(7, Math.round(r * 60));
  for (let i = 0; i < teeth; i += 1) {
    const a = (i / teeth) * Math.PI * 2;
    pieces.push([new THREE.BoxGeometry(r * 0.2, r * 0.16, r * 0.34), M([Math.cos(a) * r * 1.04, Math.sin(a) * r * 1.04, 0], [0, 0, a])]);
  }
  pieces.push([new THREE.CylinderGeometry(r * 0.22, r * 0.22, r * 0.42, 12), M([0, 0, 0], [Math.PI / 2, 0, 0])]);
  return own(add(parent, mergedPieces(pieces), material, pos, rot));
}

function addPipe(parent, pts, r, material) {
  return own(add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 8), material, [0, 0, 0]));
}

// the material his parts mostly chose, so the identity details match his build
function craftMaterial(item) {
  const parts = (item.parts ?? []).filter(Boolean);
  const counts = {};
  for (const p of parts) counts[p.material] = (counts[p.material] ?? 0) + 1;
  const main = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'wood';
  const c = new THREE.Color(parts.find((p) => p.material === main)?.color ?? '#8a6a45');
  if (main === 'wood') return std(c, { map: TEX.wood, rough: 0.55, bump: 1.2 });
  if (main === 'cloth') return std(c, { map: TEX.weave, rough: 1, bump: 1.5 });
  if (main === 'brass') return brassMat();
  if (main === 'iron') return MAT.iron;
  if (main === 'glass') return new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0xffffff), 0.3), roughness: 0.08, transparent: true, opacity: 0.55, envMapIntensity: 8 });
  if (main === 'paint') return std(c, { rough: 0.35 });
  return std(c, { rough: 0.6 });
}

// Real things he can use or display, built to read at a glance: the seat and
// legs of a stool, the spout and handle of a teapot, the shade of a lamp.
function addRealisticIdentity(id, family, item, b) {
  const { top, centerX } = b;
  const name = String(item.name ?? '').toLowerCase();
  const W = Math.min(Math.max(b.width, 0.26), 0.8);
  const H = Math.max(top, 0.16);
  const mat = craftMaterial(item);
  const wood = std(0x9a6a38, { map: TEX.wood, rough: 0.55, bump: 1.2 });
  const green = std(0x4a7c43, { rough: 0.8 });
  const legs = (n, r, seatY, spread, legMat = mat) => {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 4;
      const x = centerX + Math.cos(a) * spread;
      const z = Math.sin(a) * spread;
      const leg = own(cyl(id, r, r * 1.15, seatY, legMat, [x, seatY / 2, z], undefined, 10));
      leg.rotation.set(Math.sin(a) * 0.1, 0, -Math.cos(a) * 0.1);
    }
  };

  if (family === 'stool' || family === 'plant stand') {
    const three = /three|3/.test(name) || family === 'plant stand';
    const seatR = family === 'plant stand' ? W * 0.36 : W * 0.5;
    own(cyl(id, seatR, seatR * 0.94, 0.035, mat, [centerX, H - 0.018, 0], undefined, 24));
    own(torus(id, seatR * 0.98, 0.008, wood, [centerX, H - 0.035, 0], [Math.PI / 2, 0, 0]));
    legs(three ? 3 : 4, 0.016, H - 0.03, seatR * 0.72);
    own(torus(id, seatR * 0.78, 0.007, wood, [centerX, H * (family === 'plant stand' ? 0.5 : 0.35), 0], [Math.PI / 2, 0, 0]));
    if (family === 'plant stand') own(cyl(id, seatR * 0.5, seatR * 0.38, 0.07, MAT.terracotta, [centerX, H + 0.035, 0], undefined, 14));
    return;
  }
  if (family === 'chair') {
    const seatY = H * 0.52;
    own(add(id, new RoundedBoxGeometry(W * 0.92, 0.035, W * 0.8, 2, 0.012), mat, [centerX, seatY, 0]));
    legs(4, 0.015, seatY, W * 0.36);
    for (const s of [-1, 1]) own(cyl(id, 0.014, 0.016, H - seatY, mat, [centerX + s * W * 0.38, (H + seatY) / 2, -W * 0.36], undefined, 10));
    own(add(id, new THREE.BoxGeometry(W * 0.84, 0.05, 0.02), mat, [centerX, H - 0.03, -W * 0.36]));
    own(add(id, new THREE.BoxGeometry(W * 0.84, 0.035, 0.018), mat, [centerX, seatY + (H - seatY) * 0.45, -W * 0.36]));
    own(add(id, new RoundedBoxGeometry(W * 0.7, 0.03, W * 0.6, 2, 0.012), std(0x7a4a5a, { map: TEX.weave, rough: 1 }), [centerX, seatY + 0.032, 0]));
    return;
  }
  if (family === 'table') {
    own(add(id, new RoundedBoxGeometry(W, 0.035, W * 0.72, 2, 0.012), mat, [centerX, H - 0.018, 0]));
    legs(4, 0.017, H - 0.03, W * 0.4);
    own(add(id, new THREE.BoxGeometry(W * 0.8, 0.02, W * 0.55), wood, [centerX, H * 0.24, 0]));
    own(add(id, new RoundedBoxGeometry(0.09, 0.025, 0.065, 2, 0.006), std(0x38432f, { map: TEX.spine, rough: 0.7 }), [centerX - W * 0.2, H + 0.012, 0], [0, 0.3, 0]));
    return;
  }
  if (family === 'lamp') {
    own(cyl(id, W * 0.3, W * 0.34, 0.025, brassMat(), [centerX, 0.013, 0], undefined, 20));
    own(cyl(id, 0.013, 0.016, H * 0.68, brassMat(), [centerX, H * 0.36, 0], undefined, 10));
    const shade = own(add(id, new THREE.CylinderGeometry(W * 0.3, W * 0.44, H * 0.34, 20, 1, true), std(0xf0e2c4, { map: TEX.weave, rough: 0.9, side: THREE.DoubleSide, emissive: 0xffc070, emissiveIntensity: 0.35 }), [centerX, H * 0.84, 0]));
    shade.castShadow = false;
    const bulb = own(ball(id, 0.032, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.4, 1.2) }), [centerX, H * 0.78, 0], undefined, 12));
    bulb.castShadow = false;
    glow(id, 0.6, [centerX, H * 0.8, 0], 0xffc070, 0.5);
    return;
  }
  if (family === 'teapot') {
    const r = W * 0.42;
    const body = own(ball(id, r, mat, [centerX, H * 0.44, 0], [1, 0.82, 1], 24));
    body.castShadow = true;
    own(cyl(id, r * 0.55, r * 0.62, 0.02, mat, [centerX, 0.012, 0], undefined, 20));
    const spout = own(add(id, new THREE.ConeGeometry(r * 0.3, r * 1.1, 12), mat, [centerX + r * 1.05, H * 0.55, 0], [0, 0, -0.8]));
    spout.castShadow = true;
    own(torus(id, r * 0.52, r * 0.11, mat, [centerX - r * 1.05, H * 0.5, 0], [0, 0, 0.2]));
    own(cyl(id, r * 0.5, r * 0.58, 0.025, mat, [centerX, H * 0.44 + r * 0.82, 0], undefined, 18));
    own(ball(id, r * 0.16, wood, [centerX, H * 0.44 + r * 0.98, 0], undefined, 12));
    return;
  }
  if (family === 'mug') {
    const r = W * 0.3;
    own(cyl(id, r * 1.5, r * 1.5, 0.014, std(0xe8e2d4, { rough: 0.4 }), [centerX, 0.007, 0], undefined, 22));
    own(cyl(id, r, r * 0.88, H * 0.72, mat, [centerX, H * 0.38, 0], undefined, 22));
    own(cyl(id, r * 0.88, r * 0.88, 0.012, std(0x3a2415, { rough: 0.25 }), [centerX, H * 0.72, 0], undefined, 22));
    own(torus(id, r * 0.55, r * 0.13, mat, [centerX + r * 1.1, H * 0.4, 0]));
    return;
  }
  if (family === 'planter') {
    const potH = H * 0.5;
    own(cyl(id, W * 0.42, W * 0.3, potH, MAT.terracotta, [centerX, potH / 2, 0], undefined, 20));
    own(torus(id, W * 0.42, 0.014, MAT.terracotta, [centerX, potH, 0], [Math.PI / 2, 0, 0]));
    own(cyl(id, W * 0.38, W * 0.38, 0.015, MAT.soil, [centerX, potH - 0.005, 0], undefined, 20));
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = own(ball(id, 0.055 + (i % 3) * 0.012, green, [centerX + Math.cos(a) * W * 0.2, potH + 0.07 + (i % 3) * 0.04, Math.sin(a) * W * 0.2], [1.3, 0.4, 0.7], 10));
      leaf.rotation.set(0.3, -a, 0.4);
    }
    own(ball(id, 0.06, green, [centerX, potH + 0.13, 0], [1, 0.8, 1], 12));
    return;
  }
  if (family === 'basket') {
    const bh = H * 0.55;
    own(cyl(id, W * 0.46, W * 0.33, bh, std(0xb89a62, { map: TEX.weave, rough: 1, bump: 2 }), [centerX, bh / 2, 0], undefined, 20));
    own(torus(id, W * 0.46, 0.013, wood, [centerX, bh, 0], [Math.PI / 2, 0, 0]));
    own(torus(id, W * 0.4, 0.011, wood, [centerX, bh + W * 0.16, 0], [0, 0, 0]));
    own(ball(id, 0.05, std(0xb03a2e, { rough: 0.5 }), [centerX - 0.06, bh + 0.02, 0.03], undefined, 12));
    own(ball(id, 0.045, std(0xd97b2f, { rough: 0.5 }), [centerX + 0.05, bh + 0.015, -0.02], undefined, 12));
    own(ball(id, 0.04, std(0xe3b83c, { rough: 0.5 }), [centerX + 0.01, bh + 0.03, 0.07], undefined, 12));
    return;
  }
  if (family === 'shelf') {
    for (const s of [-1, 1]) own(add(id, new THREE.BoxGeometry(0.025, H, W * 0.5), mat, [centerX + s * W * 0.46, H / 2, 0]));
    for (let i = 0; i < 3; i += 1) {
      const y = 0.03 + (i / 2) * (H - 0.06);
      own(add(id, new THREE.BoxGeometry(W * 0.92, 0.022, W * 0.5), mat, [centerX, y, 0]));
    }
    const bookCols = [0x6d3326, 0x38432f, 0x3f6a9a];
    bookCols.forEach((c, i) => own(add(id, new RoundedBoxGeometry(0.035, 0.11, 0.09, 2, 0.005), std(c, { map: TEX.spine, rough: 0.7 }), [centerX - W * 0.3 + i * 0.045, H * 0.52 + 0.065, 0], [0, 0, i === 2 ? 0.18 : 0])));
    own(cyl(id, 0.035, 0.028, 0.07, MAT.terracotta, [centerX + W * 0.28, H - 0.0 + 0.0, 0], undefined, 12));
    return;
  }
  if (family === 'toolbox' || family === 'storage box') {
    const bh = H * 0.52;
    own(add(id, new RoundedBoxGeometry(W, bh, W * 0.58, 2, 0.015), mat, [centerX, bh / 2, 0]));
    own(add(id, new RoundedBoxGeometry(W * 1.04, 0.045, W * 0.62, 2, 0.015), mat, [centerX, bh + 0.022, 0]));
    if (family === 'toolbox') {
      own(torus(id, W * 0.22, 0.012, wood, [centerX, bh + 0.09, 0]));
      for (const s of [-1, 1]) own(cyl(id, 0.01, 0.01, 0.05, wood, [centerX + s * W * 0.22, bh + 0.05, 0], undefined, 8));
    } else {
      for (const s of [-1, 1]) own(torus(id, 0.035, 0.008, brassMat(), [centerX + s * (W / 2 + 0.01), bh * 0.6, 0], [0, Math.PI / 2, 0]));
    }
    own(add(id, new THREE.BoxGeometry(0.05, 0.06, 0.012), brassMat(), [centerX, bh - 0.01, W * 0.3]));
    own(ball(id, 0.011, MAT.iron, [centerX, bh - 0.01, W * 0.31], undefined, 8));
    return;
  }
  if (family === 'vase') {
    const profile = [[0, 0], [0.3, 0], [0.44, 0.08], [0.5, 0.3], [0.42, 0.55], [0.24, 0.78], [0.2, 0.9], [0.27, 1]].map(([x, y]) => [x * W, y * H]);
    own(add(id, lathe(profile, 28), mat, [centerX, 0, 0]));
    for (let i = 0; i < 3; i += 1) {
      const a = i * 2.2;
      own(cyl(id, 0.004, 0.005, 0.16, green, [centerX + Math.cos(a) * 0.03, H + 0.06, Math.sin(a) * 0.03], [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25], 6));
      own(ball(id, 0.028, std([0xd98aa6, 0xe3b83c, 0xb03a2e][i], { rough: 0.55 }), [centerX + Math.cos(a) * 0.07, H + 0.15, Math.sin(a) * 0.07], [1, 0.8, 1], 10));
    }
    return;
  }
  if (family === 'bird feeder') {
    own(cyl(id, 0.02, 0.025, H * 0.4, wood, [centerX, H * 0.2, 0], undefined, 10));
    own(add(id, new RoundedBoxGeometry(W * 0.62, H * 0.42, W * 0.5, 2, 0.015), mat, [centerX, H * 0.62, 0]));
    for (const s of [-1, 1]) own(add(id, new THREE.BoxGeometry(W * 0.44, 0.02, W * 0.6), wood, [centerX + s * W * 0.19, H * 0.9, 0], [0, 0, s * -0.55]));
    own(add(id, new THREE.BoxGeometry(W * 0.7, 0.02, W * 0.34), wood, [centerX, H * 0.42, W * 0.3]));
    own(cyl(id, 0.008, 0.008, W * 0.5, wood, [centerX, H * 0.5, W * 0.38], [0, 0, Math.PI / 2], 8));
    own(cyl(id, 0.045, 0.045, 0.012, std(0x14100a, { rough: 0.9 }), [centerX, H * 0.66, W * 0.26], [Math.PI / 2, 0, 0], 14));
    for (let i = 0; i < 5; i += 1) own(ball(id, 0.008, std(0xe3b83c, { rough: 0.8 }), [centerX - 0.06 + i * 0.03, H * 0.435, W * 0.3], undefined, 6));
    return;
  }
  if (family === 'carved figure') {
    own(cyl(id, W * 0.42, W * 0.46, 0.025, wood, [centerX, 0.013, 0], undefined, 20));
    own(ball(id, W * 0.34, mat, [centerX, H * 0.42, 0], [1, 1.15, 0.9], 20));
    own(ball(id, W * 0.24, mat, [centerX, H * 0.82, 0.02], [1, 0.95, 0.95], 18));
    const bird = /bird|owl|duck|penguin/.test(name);
    for (const s of [-1, 1]) {
      if (bird) own(ball(id, 0.012, std(0x17100a, { rough: 0.3 }), [centerX + s * W * 0.09, H * 0.86, W * 0.2], undefined, 8));
      else own(add(id, new THREE.ConeGeometry(0.02, 0.05, 8), mat, [centerX + s * W * 0.14, H * 1.02, 0], [0, 0, s * -0.25]));
    }
    if (bird) own(add(id, new THREE.ConeGeometry(0.016, 0.045, 8), std(0xd98a2f, { rough: 0.5 }), [centerX, H * 0.8, W * 0.24], [Math.PI / 2, 0, 0]));
    else own(ball(id, 0.016, std(0x2e2118, { rough: 0.4 }), [centerX, H * 0.8, W * 0.22], [1.2, 0.8, 0.6], 10));
    own(add(id, new THREE.ConeGeometry(0.025, 0.08, 8), mat, [centerX, H * 0.35, -W * 0.3], [-0.7, 0, 0]));
    return;
  }
  if (family === 'framed picture') {
    const fw = W * 0.9;
    const fh = H * 0.82;
    const cy = fh / 2 + 0.02;
    const frame = group(id, [centerX, cy, 0]);
    frame.rotation.x = -0.1;
    for (const [x, y, w, h] of [[0, fh / 2, fw, 0.035], [0, -fh / 2, fw, 0.035], [-fw / 2, 0, 0.035, fh], [fw / 2, 0, 0.035, fh]]) {
      own(add(frame, new THREE.BoxGeometry(w, h, 0.025), wood, [x, y, 0]));
    }
    const art = canvasTexture(160, 120, (cx, w, h) => {
      const sky = cx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#a8c8e0'); sky.addColorStop(0.6, '#e8d9b0'); sky.addColorStop(1, '#7a9a5a');
      cx.fillStyle = sky; cx.fillRect(0, 0, w, h);
      cx.fillStyle = '#f4e2a0'; cx.beginPath(); cx.arc(w * 0.74, h * 0.28, 12, 0, Math.PI * 2); cx.fill();
      cx.fillStyle = '#5a7c43'; cx.beginPath(); cx.moveTo(0, h); cx.lineTo(w * 0.42, h * 0.55); cx.lineTo(w * 0.72, h); cx.fill();
      cx.fillStyle = '#8a5a33'; cx.fillRect(w * 0.56, h * 0.62, 18, 13);
    });
    const pic = own(add(frame, new THREE.PlaneGeometry(fw - 0.05, fh - 0.05), std(0xffffff, { map: art, rough: 0.6 }), [0, 0, 0.014], undefined, false));
    pic.castShadow = false;
    own(add(id, new THREE.BoxGeometry(0.02, fh * 0.7, 0.015), wood, [centerX, fh * 0.3, -0.09], [0.5, 0, 0]));
    return;
  }
  if (family === 'candle holder') {
    own(cyl(id, W * 0.36, W * 0.42, 0.022, brassMat(), [centerX, 0.011, 0], undefined, 20));
    own(cyl(id, 0.012, 0.018, H * 0.4, brassMat(), [centerX, H * 0.22, 0], undefined, 10));
    own(cyl(id, W * 0.2, W * 0.16, 0.035, brassMat(), [centerX, H * 0.44, 0], undefined, 16));
    own(cyl(id, W * 0.15, W * 0.15, H * 0.42, std(0xf0e6d0, { rough: 0.6 }), [centerX, H * 0.66, 0], undefined, 16));
    const flame = own(ball(id, 0.016, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.2, 0.9) }), [centerX, H * 0.92, 0], [0.7, 1.5, 0.7], 10));
    flame.castShadow = false;
    glow(id, 0.45, [centerX, H * 0.92, 0], 0xffb85a, 0.45);
    return;
  }
  if (family === 'bookend') {
    own(add(id, new THREE.BoxGeometry(W * 0.75, 0.02, W * 0.55), mat, [centerX, 0.01, 0]));
    own(add(id, new THREE.BoxGeometry(0.022, H * 0.85, W * 0.55), mat, [centerX - W * 0.36, H * 0.44, 0]));
    own(ball(id, 0.03, brassMat(), [centerX - W * 0.36, H * 0.55, 0], [0.5, 1, 1], 10));
    const cols = [0x6d3326, 0x3f6a9a, 0x38432f];
    cols.forEach((c, i) => own(add(id, new RoundedBoxGeometry(0.04, H * 0.7, W * 0.42, 2, 0.006), std(c, { map: TEX.spine, rough: 0.7 }), [centerX - W * 0.28 + i * 0.05, H * 0.37, 0], [0, 0, i === 2 ? -0.16 : 0])));
    return;
  }
  if (family === 'hook rail') {
    for (const s of [-1, 1]) own(add(id, new THREE.BoxGeometry(0.03, H * 0.62, 0.03), wood, [centerX + s * W * 0.42, H * 0.31, -0.03]));
    own(add(id, new RoundedBoxGeometry(W, H * 0.3, 0.03, 2, 0.01), mat, [centerX, H * 0.66, 0]));
    for (let i = -1; i <= 1; i += 1) {
      own(torus(id, 0.028, 0.007, brassMat(), [centerX + i * W * 0.3, H * 0.52, 0.03], [0.4, 0, 0]));
      own(ball(id, 0.011, brassMat(), [centerX + i * W * 0.3, H * 0.55, 0.055], undefined, 8));
    }
    return;
  }
  if (family === 'clock') {
    const r = Math.min(W * 0.42, H * 0.42);
    const cy = H * 0.62;
    own(add(id, new THREE.BoxGeometry(r * 2.2, H * 0.9, 0.05), mat, [centerX, H * 0.45, -0.03]));
    addDial(id, r, [centerX, cy, 0.01], 'clock');
    own(cyl(id, 0.006, 0.006, H * 0.3, brassMat(), [centerX, H * 0.3, 0.005], undefined, 8));
    own(cyl(id, 0.03, 0.03, 0.01, brassMat(), [centerX, H * 0.15, 0.005], [Math.PI / 2, 0, 0], 16));
    own(add(id, new THREE.BoxGeometry(r * 2.4, 0.025, 0.09), mat, [centerX, 0.013, 0]));
    return;
  }
  // craft: honest trim for a handmade thing — a base, peg joints, brass screws
  own(cyl(id, W * 0.48, W * 0.52, 0.022, wood, [centerX, 0.011, 0], undefined, 22));
  for (const [x, z] of [[-0.32, 0.2], [0.32, 0.2], [-0.32, -0.2], [0.32, -0.2]]) {
    own(cyl(id, 0.009, 0.009, 0.05, wood, [centerX + x * W, 0.045, z * W], undefined, 8));
  }
  for (const s of [-1, 1]) own(cyl(id, 0.008, 0.008, 0.006, brassMat(), [centerX + s * W * 0.3, H * 0.5, b.frontZ + 0.02], [Math.PI / 2, 0, 0], 10));
}

function addIdentity(body, item, b, spinners, shownCount) {
  const family = identityFor(item);
  const name = String(item.name ?? '').toLowerCase();
  const id = group(body);
  id.userData.identity = family;
  const { top, frontZ, centerX, width } = b;
  const height = Math.max(top, 0.12);
  const dialR = Math.min(0.17, Math.max(0.07, height * 0.3));
  const front = frontZ + 0.015;
  const strut = (x, y, z0, z1) => own(add(id, new THREE.BoxGeometry(0.028, 0.028, Math.max(z1 - z0, 0.02)), MAT.iron, [x, y, (z0 + z1) / 2]));

  if (shownCount <= 1) {
    if (REALISTIC_KINDS.has(family) || family === 'craft') {
      // barely started: the materials are ready, boards leaning, nails waiting
      own(add(id, new THREE.BoxGeometry(0.3, 0.018, 0.09), MAT.wood, [centerX - 0.04, 0.045, front - 0.06], [0, 0.3, 0.45]));
      own(add(id, new THREE.BoxGeometry(0.26, 0.018, 0.08), MAT.wood, [centerX + 0.05, 0.03, front - 0.04], [0, -0.2, 0.35]));
      for (let i = 0; i < 3; i += 1) own(cyl(id, 0.003, 0.003, 0.035, MAT.iron, [centerX + 0.1 + i * 0.02, 0.012, front + 0.02], [Math.PI / 2, 0, i * 0.4], 6));
      return;
    }
    // barely started: one gear and a dial stub on the single part, promise of a machine
    addGear(id, 0.05, [centerX + 0.05, top + 0.01, 0.02], brassMat(), [0.4, 0, 0.3]);
    addDial(id, 0.045, [centerX - 0.04, top * 0.6, front], 'gauge', -0.9);
    return;
  }

  if (REALISTIC_KINDS.has(family) || family === 'craft') {
    addRealisticIdentity(id, family, item, b);
    return;
  }

  if (family === 'footwear') {
    const slipper = /slipper|sandal/.test(name);
    const boot = (x, flip) => {
      const bt = group(id, [x, 0.004, front + 0.03]);
      bt.rotation.y = flip ? 0.5 : -0.35;
      const leather = std(slipper ? 0x8a4a5a : 0x6a4630, { map: TEX.weave, rough: 0.85, bump: 2 });
      own(add(bt, new RoundedBoxGeometry(0.085, 0.016, 0.21, 2, 0.007), std(0x3a2a1c, { rough: 0.9 }), [0, 0.008, 0.01]));
      const toe = own(add(bt, new THREE.SphereGeometry(0.045, 14, 10), leather, [0, 0.032, 0.075]));
      toe.scale.set(0.95, 0.55, 1.5);
      own(add(bt, new THREE.BoxGeometry(0.07, 0.028, 0.05), std(0x2c2016, { rough: 0.9 }), [0, 0.014, -0.07]));
      if (slipper) {
        own(ball(bt, 0.022, std(0xe8dcc4, { rough: 1, map: TEX.weave }), [0, 0.062, 0.1], undefined, 10));
        own(torus(bt, 0.042, 0.008, leather, [0, 0.045, -0.01], [Math.PI / 2 - 0.35, 0, 0]));
      } else {
        own(cyl(bt, 0.038, 0.042, 0.09, leather, [0, 0.07, -0.045], undefined, 12));
        own(torus(bt, 0.04, 0.007, std(0x4a3220, { rough: 0.9 }), [0, 0.115, -0.045], [Math.PI / 2, 0, 0]));
        own(torus(bt, 0.043, 0.006, std(0x8a6a3a, { rough: 0.7 }), [0, 0.05, -0.02], [Math.PI / 2 - 0.3, 0, 0]));
        own(add(bt, new THREE.BoxGeometry(0.02, 0.016, 0.006), brassMat(), [0.045, 0.05, -0.02]));
        for (let i = 0; i < 3; i += 1) own(add(bt, new THREE.BoxGeometry(0.04, 0.004, 0.008), std(0xd8c8a8, { rough: 1 }), [0, 0.055 + i * 0.012, 0.015 - i * 0.016], [0.5, 0, 0]));
      }
    };
    boot(centerX - 0.1, false);
    boot(centerX + 0.1, true);
    return;
  }

  if (family === 'clock') {
    const cy = Math.min(top * 0.66, top - dialR * 0.4);
    strut(centerX, cy, 0, front);
    addDial(id, dialR, [centerX, cy, front + dialR * 0.1], 'clock');
    // alarm bells and the little hammer between them
    for (const s of [-1, 1]) {
      const bell = own(add(id, new THREE.SphereGeometry(dialR * 0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), brassMat(), [centerX + s * dialR * 0.85, cy + dialR * 1.05, front]));
      bell.rotation.z = s * -0.5;
    }
    own(add(id, new THREE.BoxGeometry(0.012, 0.05, 0.012), MAT.iron, [centerX, cy + dialR * 1.15, front], [0, 0, 0.3]));
    // pendulum hanging below the face
    own(cyl(id, 0.004, 0.004, 0.14, MAT.iron, [centerX, cy - dialR - 0.06, front - 0.01], undefined, 6));
    own(cyl(id, 0.028, 0.028, 0.008, brassMat(), [centerX, cy - dialR - 0.13, front - 0.01], [Math.PI / 2, 0, 0], 16));
    return;
  }

  if (family === 'gauge') {
    const cy = Math.min(top * 0.62, top - dialR * 0.3);
    strut(centerX, cy, 0, front);
    addDial(id, dialR, [centerX, cy, front + dialR * 0.1], /spite/.test(name) ? 'spite' : 'gauge', /spite/.test(name) ? 0.85 : -0.6);
    addPipe(id, [[centerX - dialR * 0.7, cy - dialR * 0.6, front - 0.02], [centerX - dialR * 0.9, cy - dialR * 1.3, front - 0.05], [centerX - dialR * 0.6, 0.03, front - 0.08]], 0.009, MAT.copper);
    if (/pinecone/.test(name)) {
      const cone = own(pineconeMesh(0x6a4a2c, 0.55));
      cone.position.set(centerX, top + 0.015, 0);
      cone.rotation.z = 0.25;
      id.add(cone);
      own(cyl(id, 0.008, 0.012, 0.05, MAT.iron, [centerX, top - 0.01, 0], undefined, 8));
    }
    return;
  }

  if (family === 'engine') {
    // governor: spinning arms with brass balls (cups, if it minds the weather)
    const gov = group(id, [centerX, top + 0.02, 0]);
    own(cyl(gov, 0.008, 0.008, 0.16, MAT.iron, [0, 0.06, 0], undefined, 8));
    const cups = /meteorolog|weather|wind/.test(name);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      own(add(gov, new THREE.BoxGeometry(0.09, 0.006, 0.006), MAT.iron, [Math.cos(a) * 0.045, 0.1, Math.sin(a) * 0.045], [0, -a, 0]));
      if (cups) {
        const cup = own(add(gov, new THREE.SphereGeometry(0.022, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), MAT.copper, [Math.cos(a) * 0.09, 0.1, Math.sin(a) * 0.09], [0, -a, Math.PI / 2]));
        cup.material = MAT.copper;
      } else {
        own(ball(gov, 0.02, brassMat(), [Math.cos(a) * 0.09, 0.085, Math.sin(a) * 0.09], undefined, 10));
      }
    }
    gov.userData.spin = 1.6;
    spinners.push(gov);
    // flywheel on the left flank
    const fx = centerX - width / 2 - 0.035;
    const fy = Math.max(height * 0.45, 0.09);
    own(torus(id, 0.085, 0.014, MAT.iron, [fx, fy, 0], [0, Math.PI / 2, 0]));
    for (let i = 0; i < 4; i += 1) own(add(id, new THREE.BoxGeometry(0.008, 0.16, 0.008), MAT.iron, [fx, fy, 0], [i * Math.PI / 4, 0, 0]));
    own(cyl(id, 0.018, 0.018, 0.05, brassMat(), [fx, fy, 0], [0, 0, Math.PI / 2], 10));
    // steam pipe over the top and down the back
    addPipe(id, [[centerX + width * 0.3, top - 0.02, 0], [centerX + width * 0.42, top + 0.06, -0.02], [centerX + width * 0.45, height * 0.4, -0.06]], 0.012, MAT.copper);
    strut(centerX + dialR * 0.4, height * 0.55, 0, front);
    addDial(id, dialR * 0.55, [centerX + dialR * 0.4, height * 0.55, front + 0.02], 'gauge', 0.3);
    return;
  }

  if (family === 'anchor') {
    const ax = centerX;
    const az = front + 0.05;
    const ah = Math.max(height * 0.95, 0.3);
    const anchor = group(id, [ax, 0.01, az]);
    anchor.rotation.x = -0.07;
    own(cyl(anchor, 0.016, 0.019, ah, MAT.iron, [0, ah / 2, 0], undefined, 10));
    own(torus(anchor, 0.035, 0.008, MAT.iron, [0, ah + 0.03, 0]));
    own(add(anchor, new THREE.BoxGeometry(0.24, 0.022, 0.022), MAT.wood, [0, ah - 0.07, 0], [0, 0, 0.03]));
    // arms curving up to pointed flukes
    for (const s of [-1, 1]) {
      addPipe(anchor, [[0, 0.05, 0], [s * 0.09, 0.02, 0], [s * 0.15, 0.07, 0]], 0.013, MAT.iron);
      own(add(anchor, new THREE.ConeGeometry(0.032, 0.07, 4), MAT.iron, [s * 0.16, 0.1, 0], [0, 0, s * -0.5]));
    }
    own(torus(id, 0.05, 0.012, std(0xb89a62, { rough: 1 }), [ax + 0.1, 0.014, az + 0.03], [Math.PI / 2, 0, 0]));
    own(torus(id, 0.04, 0.011, std(0xb89a62, { rough: 1 }), [ax + 0.1, 0.03, az + 0.03], [Math.PI / 2, 0, 0.4]));
    return;
  }

  if (family === 'gavel') {
    const bx = centerX - 0.08;
    const bz = front + 0.02;
    const headWood = std(0x6a4326, { map: TEX.wood, rough: 0.42, emissive: 0x201206 });
    const handleWood = std(0x9a6a38, { map: TEX.wood, rough: 0.5, emissive: 0x241608 });
    // sounding block: wide and brass-rimmed, so the gavel has something to strike
    own(cyl(id, 0.085, 0.095, 0.03, headWood, [bx, 0.015, bz], undefined, 24));
    own(torus(id, 0.088, 0.006, brassMat(), [bx, 0.03, bz], [Math.PI / 2, 0, 0]));
    // the gavel itself, resting head-down on the block, handle rising toward the viewer
    const gavel = group(id, [bx, 0.075, bz]);
    gavel.rotation.set(0, -0.35, 0.34);
    // barrel head: axis across the handle, brass-banded, capped ends
    own(cyl(gavel, 0.045, 0.045, 0.13, headWood, [0, 0, 0], [Math.PI / 2, 0, 0], 20));
    for (const s of [-1, 1]) {
      own(torus(gavel, 0.046, 0.007, brassMat(), [0, 0, s * 0.045]));
      own(cyl(gavel, 0.047, 0.047, 0.012, handleWood, [0, 0, s * 0.068], [Math.PI / 2, 0, 0], 20));
    }
    // handle: long, tapering, knobbed end
    own(cyl(gavel, 0.011, 0.015, 0.3, handleWood, [0.17, 0, 0], [0, 0, Math.PI / 2], 12));
    own(ball(gavel, 0.021, headWood, [0.325, 0, 0], undefined, 12));
    own(torus(gavel, 0.016, 0.004, brassMat(), [0.045, 0, 0], [0, Math.PI / 2, 0]));
    // the law book it argues with
    own(add(id, new RoundedBoxGeometry(0.12, 0.032, 0.085, 2, 0.006), std(0x6d3326, { map: TEX.spine, rough: 0.7 }), [bx + 0.2, 0.016, bz - 0.03], [0, -0.3, 0]));
    return;
  }

  if (family === 'lamp') {
    const ly = top + 0.03;
    own(cyl(id, 0.012, 0.016, 0.07, MAT.iron, [centerX, top + 0.01, 0], undefined, 8));
    own(cyl(id, 0.045, 0.055, 0.018, brassMat(), [centerX, ly + 0.02, 0], undefined, 16));
    const dome = own(add(id, new THREE.SphereGeometry(0.055, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb85a, emissiveIntensity: 1.6, transparent: true, opacity: 0.9, roughness: 0.3 }), [centerX, ly + 0.028, 0]));
    dome.castShadow = false;
    own(cyl(id, 0.01, 0.014, 0.035, brassMat(), [centerX, ly + 0.095, 0], undefined, 10));
    glow(id, 0.55, [centerX, ly + 0.05, 0], 0xffc070, 0.55);
    return;
  }

  if (family === 'telescope') {
    const ty = Math.max(top * 0.8, 0.16);
    const scope = group(id, [centerX, ty, front * 0.4]);
    scope.rotation.x = -0.38;
    own(cyl(scope, 0.032, 0.038, 0.34, brassMat(), [0, 0, 0.05], [Math.PI / 2, 0, 0], 16));
    own(torus(scope, 0.04, 0.008, MAT.iron, [0, 0, 0.2]));
    const lens = own(add(scope, new THREE.CircleGeometry(0.034, 18), new THREE.MeshStandardMaterial({ color: 0xbfe0ea, roughness: 0.05, emissive: 0x4a7a8a, emissiveIntensity: 0.7 }), [0, 0, 0.225], undefined, false));
    lens.castShadow = false;
    own(torus(scope, 0.034, 0.006, MAT.copper, [0, 0, -0.05]));
    own(cyl(scope, 0.01, 0.013, 0.06, MAT.iron, [0, 0, -0.15], [Math.PI / 2, 0, 0], 10));
    own(cyl(scope, 0.008, 0.009, 0.14, MAT.copper, [0, 0.045, 0.1], [Math.PI / 2, 0, 0], 8));
    // fork mount down to the body
    for (const s of [-1, 1]) own(add(id, new THREE.BoxGeometry(0.014, ty, 0.014), MAT.iron, [centerX + s * 0.045, ty / 2, front * 0.4]));
    own(cyl(id, 0.012, 0.012, 0.11, brassMat(), [centerX, ty, front * 0.4], [0, 0, Math.PI / 2], 10));
    return;
  }

  if (family === 'actuator') {
    const hx = centerX;
    const hz = front - 0.02;
    own(add(id, new RoundedBoxGeometry(0.13, 0.11, 0.12, 2, 0.015), MAT.iron, [hx, 0.06, hz]));
    own(cyl(id, 0.026, 0.026, 0.05, brassMat(), [hx, 0.065, hz + 0.08], [Math.PI / 2, 0, 0], 14));
    const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.12, metalness: 0.95, envMapIntensity: 8 });
    own(cyl(id, 0.013, 0.013, 0.17, chrome, [hx, 0.065, hz + 0.18], [Math.PI / 2, 0, 0], 12));
    own(add(id, new RoundedBoxGeometry(0.09, 0.09, 0.016, 2, 0.006), MAT.iron, [hx, 0.065, hz + 0.27]));
    for (const s of [-1, 1]) own(cyl(id, 0.005, 0.005, 0.2, chrome, [hx + s * 0.04, 0.03, hz + 0.16], [Math.PI / 2, 0, 0], 8));
    addDial(id, 0.042, [hx, 0.135, hz + 0.03], 'gauge', 0.5);
    addPipe(id, [[hx - 0.05, 0.11, hz - 0.03], [hx - 0.09, 0.16, hz - 0.08], [hx - 0.07, 0.03, hz - 0.1]], 0.008, MAT.copper);
    return;
  }

  if (family === 'trapper') {
    const cx = centerX + width * 0.28;
    const cz = front + 0.09;
    const s = 0.24;
    const cage = group(id, [cx, 0.005, cz]);
    cage.rotation.y = -0.3;
    const bar = MAT.iron;
    for (const [x, z] of [[-s / 2, -s / 2], [s / 2, -s / 2], [-s / 2, s / 2], [s / 2, s / 2]]) own(add(cage, new THREE.BoxGeometry(0.012, s, 0.012), bar, [x, s / 2, z]));
    for (const y of [0.006, s]) {
      own(add(cage, new THREE.BoxGeometry(s + 0.012, 0.012, 0.012), bar, [0, y, -s / 2]));
      own(add(cage, new THREE.BoxGeometry(s + 0.012, 0.012, 0.012), bar, [0, y, s / 2]));
      own(add(cage, new THREE.BoxGeometry(0.012, 0.012, s + 0.012), bar, [-s / 2, y, 0]));
      own(add(cage, new THREE.BoxGeometry(0.012, 0.012, s + 0.012), bar, [s / 2, y, 0]));
    }
    for (let i = -2; i <= 2; i += 1) {
      own(cyl(cage, 0.0035, 0.0035, s - 0.02, bar, [i * s * 0.18, s / 2, -s / 2], undefined, 6));
      own(cyl(cage, 0.0035, 0.0035, s - 0.02, bar, [-s / 2, s / 2, i * s * 0.18], undefined, 6));
      own(cyl(cage, 0.0035, 0.0035, s - 0.02, bar, [s / 2, s / 2, i * s * 0.18], undefined, 6));
    }
    // the door, ajar, because the draft keeps getting ideas
    const door = group(cage, [-s / 2, 0, s / 2]);
    door.rotation.y = 0.7;
    for (let i = 0; i <= 3; i += 1) own(cyl(door, 0.0035, 0.0035, s - 0.03, bar, [i * s * 0.27, s / 2, 0], undefined, 6));
    own(add(door, new THREE.BoxGeometry(s * 0.85, 0.01, 0.01), bar, [s * 0.4, s - 0.01, 0]));
    // the caught draft: a teal shimmer that never quite settles
    const draft = own(add(cage, new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshStandardMaterial({ color: 0x7ad8c8, emissive: 0x2a9a8a, emissiveIntensity: 1.1, transparent: true, opacity: 0.55 }), [0, s * 0.45, 0]));
    draft.scale.set(1, 1.5, 1);
    draft.castShadow = false;
    glow(cage, 0.4, [0, s * 0.45, 0], 0x5ad8b8, 0.4);
    for (let i = 0; i < 5; i += 1) {
      const star = own(add(cage, new THREE.OctahedronGeometry(0.006), new THREE.MeshStandardMaterial({ color: 0xc8f8e8, emissive: 0x8ad8c0, emissiveIntensity: 1.4 }), [Math.cos(i * 2.4) * 0.06, s * (0.3 + (i % 3) * 0.2), Math.sin(i * 2.4) * 0.06]));
      star.castShadow = false;
    }
    return;
  }

  if (family === 'synchronizer') {
    const cy = Math.min(top * 0.62, top - dialR * 0.3);
    const r2 = dialR * 0.72;
    strut(centerX - r2 * 1.15, cy, 0, front);
    strut(centerX + r2 * 1.15, cy, 0, front);
    addDial(id, r2, [centerX - r2 * 1.15, cy, front + 0.02], 'gauge', -0.5);
    addDial(id, r2, [centerX + r2 * 1.15, cy, front + 0.02], 'gauge', -0.5);
    own(add(id, new THREE.BoxGeometry(r2 * 2.3, 0.01, 0.01), brassMat(), [centerX, cy + r2 * 1.1, front]));
    addGear(id, 0.055, [centerX - 0.055, Math.max(cy - r2 - 0.09, 0.06), front], brassMat());
    addGear(id, 0.055, [centerX + 0.055, Math.max(cy - r2 - 0.09, 0.06), front], MAT.copper, [0, 0, Math.PI / 10]);
    return;
  }

  if (family === 'shield' || family === 'lock') {
    if (family === 'shield') {
      const sh = new THREE.Shape();
      sh.moveTo(-0.09, 0.11);
      sh.lineTo(0.09, 0.11);
      sh.lineTo(0.09, 0.0);
      sh.bezierCurveTo(0.09, -0.09, 0.04, -0.13, 0, -0.15);
      sh.bezierCurveTo(-0.04, -0.13, -0.09, -0.09, -0.09, 0.0);
      sh.lineTo(-0.09, 0.11);
      const shield = own(add(id, new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), std(0x3a3f46, { rough: 0.4, metal: 0.85, map: hammered(), bump: 2 }), [centerX, Math.min(top * 0.6, top - 0.05), front + 0.02]));
      shield.rotation.x = -0.06;
      own(ball(id, 0.024, brassMat(), [centerX, Math.min(top * 0.6, top - 0.05) + 0.01, front + 0.045], [1, 1, 0.5], 12));
      for (const [x, y] of [[-0.07, 0.09], [0.07, 0.09], [-0.07, -0.02], [0.07, -0.02], [0, -0.11]]) own(ball(id, 0.007, brassMat(), [centerX + x, Math.min(top * 0.6, top - 0.05) + y, front + 0.04], undefined, 8));
    }
    // padlock and a short chain, whichever family asked for it
    const ly = family === 'shield' ? 0.07 : Math.min(top * 0.55, top - 0.04);
    const lz = front + 0.05;
    own(add(id, new RoundedBoxGeometry(0.075, 0.065, 0.028, 2, 0.008), brassMat(), [centerX, ly, lz]));
    own(add(id, new THREE.TorusGeometry(0.026, 0.007, 8, 18, Math.PI), MAT.iron, [centerX, ly + 0.032, lz]));
    own(cyl(id, 0.008, 0.008, 0.005, std(0x14100a, { rough: 0.8 }), [centerX, ly + 0.005, lz + 0.016], [Math.PI / 2, 0, 0], 10));
    for (let i = 0; i < 5; i += 1) {
      const link = own(torus(id, 0.014, 0.004, MAT.iron, [centerX - 0.08 + i * 0.04, ly + 0.045 - Math.abs(i - 2) * -0.006, lz - 0.01], [0, i % 2 ? Math.PI / 2 : 0, 0]));
      link.scale.set(1, 1.35, 1);
    }
    return;
  }

  // anything unrecognised gets the honest craft trim
  addRealisticIdentity(id, 'craft', item, b);
}

// One invention on a velvet plinth. Returns { root, spinners, height }.
// With bench: true it builds the workbench workpiece instead: no plinth, the
// finished parts solid, and the next part hovering ghostly where it will fit.
export function buildInvention(parent, item, { scale = 1, pos = [0, 0, 0], bench = false } = {}) {
  const g = group(parent, pos);
  const spinners = [];
  if (!bench) {
    const plinth = group(g);
    own(cyl(plinth, 0.52, 0.56, 0.08, MAT.darkWood.clone(), [0, 0.04, 0], undefined, 48));
    own(torus(plinth, 0.5, 0.022, brassMat(), [0, 0.085, 0], [Math.PI / 2, 0, 0]));
    own(cyl(plinth, 0.47, 0.47, 0.012, std(0x4a1c24, { map: TEX.weave, rough: 1, bump: 1.2 }), [0, 0.09, 0], undefined, 48));
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.012), plateMaterial(String(item.name)));
    plate.position.set(0, 0.05, 0.545);
    plate.rotation.x = -0.25;
    plate.userData.ownMaterial = false;
    plinth.add(plate);
    // a soft dark patch under it so it sits on the velvet instead of floating
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: contact(), transparent: true, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.098;
    shade.userData.ownMaterial = true;
    g.add(shade);
  } else {
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: contact(), transparent: true, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.004;
    shade.userData.ownMaterial = true;
    g.add(shade);
  }
  const lift = bench ? 0.01 : 0.1;
  const body = group(g, [0, lift, 0]);
  const shown = Math.max(1, Math.ceil((item.parts.length * item.progress) / 100));
  let top = 0;
  let fitting = null;
  const bounds = { minX: Infinity, maxX: -Infinity, frontZ: -Infinity };
  const hardware = [];
  const tmp = new THREE.Object3D();
  item.parts.forEach((part, i) => {
    const done = i < shown;
    // on the bench, parts beyond the one being fitted are still in the parts tray
    if (bench && !done && i > shown) return;
    const rot = part.rot.map((d) => (d * Math.PI) / 180);
    const mesh = own(add(body, partGeometry(part), partMaterial(part, done), part.pos, rot));
    mesh.castShadow = done;
    if (done) {
      const r = Math.max(...part.size) / 2;
      bounds.minX = Math.min(bounds.minX, part.pos[0] - r);
      bounds.maxX = Math.max(bounds.maxX, part.pos[0] + r);
      bounds.frontZ = Math.max(bounds.frontZ, part.pos[2] + r);
      top = Math.max(top, part.pos[1] + part.size[1] / 2);
    } else if (bench) {
      // the part being fitted: hovering a breath above its seat, pulsing
      mesh.position.y += 0.05;
      mesh.material = mesh.material.clone();
      mesh.material.wireframe = false;
      fitting = mesh;
    }
    if (done && !part.spin) {
      tmp.position.set(...part.pos);
      tmp.rotation.set(...rot);
      tmp.updateMatrix();
      for (const geo of hardwareFor(part)) hardware.push(geo.applyMatrix4(tmp.matrix));
    } else if (done && part.spin) {
      // spinning parts carry their own trim
      const trim = hardwareFor(part);
      if (trim.length) {
        const merged = mergeGeometries(trim);
        const bits = new THREE.Mesh(merged, hardwareMaterial());
        bits.castShadow = false;
        mesh.add(bits);
      }
    }
    if (part.glow && done) glow(body, Math.max(...part.size) * 1.6, part.pos, new THREE.Color(part.color), 0.3);
    if (part.spin && item.progress >= 100) spinners.push(mesh);
  });
  if (hardware.length) {
    const bits = new THREE.Mesh(mergeGeometries(hardware), hardwareMaterial());
    bits.castShadow = true;
    body.add(bits);
  }
  // the identity layer: boots, faces, dials, cages — what the name promises
  addIdentity(body, item, {
    top: Math.max(top, 0.12),
    frontZ: Math.max(bounds.frontZ, 0.05),
    centerX: Number.isFinite(bounds.minX) ? (bounds.minX + bounds.maxX) / 2 : 0,
    width: Number.isFinite(bounds.minX) ? Math.max(bounds.maxX - bounds.minX, 0.1) : 0.2,
  }, spinners, shown);
  // a faint warm halo behind it, as if lit by the strip above
  if (!bench) glow(g, 1.3, [0, 0.5, -0.12], 0xffd8a0, 0.06);
  g.scale.setScalar(scale);
  return { root: g, spinners, height: (top + lift) * scale, fitting, top: top * scale };
}

// ------------------------------------------------------------------ treasures

function leafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.16);
  s.bezierCurveTo(0.14, -0.1, 0.15, 0.06, 0, 0.19);
  s.bezierCurveTo(-0.15, 0.06, -0.14, -0.1, 0, -0.16);
  const geo = new THREE.ShapeGeometry(s, 16);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    uv.setXY(i, (p.getX(i) + 0.16) / 0.32, (p.getY(i) + 0.16) / 0.35);
    p.setZ(i, 0.035 * (1 - Math.min(1, Math.abs(p.getX(i)) / 0.15) ** 2) + 0.008 * Math.sin(p.getY(i) * 24) + 0.012 * Math.abs(p.getX(i)) * (p.getY(i) + 0.2));
  }
  geo.computeVertexNormals();
  return geo;
}

function stoneGeometry(seed) {
  const geo = new THREE.IcosahedronGeometry(0.1, 5);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.14 * Math.sin(x * 38 + seed) * Math.cos(z * 33 + seed * 2) + 0.07 * Math.sin(y * 61 + seed * 3) + 0.03 * Math.sin((x + z) * 120 + seed);
    p.setXYZ(i, x * n * 1.15, y * n * 0.72, z * n);
    uv.setXY(i, x * 5 + 0.5, z * 5 + 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}

// merge many small pieces (given as [geometry, matrix]) into one mesh
function mergedPieces(pieces) {
  const geos = pieces.map(([geo, m]) => geo.applyMatrix4(m));
  return mergeGeometries(geos);
}
const M = (pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));

// A specimen dish with the treasure on it and a paper label. About 0.4 wide.
// The treasure is built from what its name says it is (findObject.js): a
// "cracked pinecone" renders as a pinecone even when its kind says acorn, and
// winter in the name (frozen, frost-bitten, ice-locked) wears visible frost.

const iceMaterial = (color, opacity = 0.55) => new THREE.MeshPhysicalMaterial({
  color, roughness: 0.12, metalness: 0, transparent: true, opacity,
  clearcoat: 1, envMapIntensity: 8, emissive: new THREE.Color(color).multiplyScalar(0.12),
});

// a pinecone's overlapping scales, merged into one mesh; the inventions borrow it too
function pineconeMesh(color, scale = 1) {
  const pieces = [];
  const rows = 9;
  for (let j = 0; j < rows; j += 1) {
    const t01 = j / (rows - 1);
    const rad = 0.075 * Math.sin(Math.PI * (0.12 + t01 * 0.82)) ** 0.8 + 0.008;
    const y = 0.012 + t01 * 0.15;
    const n = Math.max(5, Math.round(10 - t01 * 4));
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * Math.PI * 2 + j * 0.62;
      pieces.push([new THREE.SphereGeometry(0.022 - t01 * 0.006, 7, 5), M([Math.cos(a) * rad, y, Math.sin(a) * rad], [0, -a, -0.5 + t01 * 0.3], [1.15, 0.42, 0.85])]);
    }
  }
  const mesh = new THREE.Mesh(mergedPieces(pieces), std(new THREE.Color(color).lerp(new THREE.Color(0xd8b890), 0.55), { map: TEX.bark, rough: 0.8, bump: 4, emissive: 0x2a1a0c }));
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// winter worn visibly: an ice skin under the thing, snow dusting on top, sparkle,
// and for the truly ice-locked, little drips frozen mid-fall
function frostDressing(t, { top, radius, level, seed }) {
  const R = rng(seed * 131 + 17);
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fb, roughness: 0.92, emissive: 0x36424e, emissiveIntensity: 0.35 });
  const sparkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, emissive: 0xbfd8e8, emissiveIntensity: 0.8 });
  const disc = own(add(t, new THREE.CylinderGeometry(radius * 1.45, radius * 1.6, 0.005, 28), iceMaterial(0xdceef6, 0.5), [0, 0.003, 0]));
  disc.castShadow = false;
  const n = Math.round(6 + level * 9);
  for (let i = 0; i < n; i += 1) {
    const a = R() * Math.PI * 2;
    const rr = radius * (0.2 + R() * 0.72);
    const s = own(add(t, new THREE.SphereGeometry(0.008 + R() * 0.013, 8, 6), snowMat, [Math.cos(a) * rr, top * (0.45 + R() * 0.55), Math.sin(a) * rr]));
    s.scale.y = 0.45;
    s.castShadow = false;
  }
  for (let i = 0; i < 5; i += 1) {
    const a = R() * Math.PI * 2;
    const spark = own(add(t, new THREE.OctahedronGeometry(0.0045), sparkMat, [Math.cos(a) * radius * R(), top * (0.6 + R() * 0.4), Math.sin(a) * radius * R()]));
    spark.castShadow = false;
  }
  if (level >= 1) {
    for (const a of [0.6, 2.4, 4.4]) {
      const drip = own(add(t, new THREE.ConeGeometry(0.005, 0.032, 7), iceMaterial(0xe4f2f8, 0.65), [Math.cos(a) * radius * 0.92, top * 0.6, Math.sin(a) * radius * 0.92], [Math.PI, 0, 0]));
      drip.castShadow = false;
    }
  }
}

const FIND_BUILDERS = {
  leaf({ t, c, mat, ownMesh, find }) {
    ownMesh(leafGeometry(), new THREE.MeshStandardMaterial({ map: leafTexture(find.color), roughness: 0.55, side: THREE.DoubleSide, emissive: c.clone().multiplyScalar(0.12), bumpMap: leafTexture(find.color), bumpScale: 1.4 }), [0, 0.016, 0], [-Math.PI / 2, 0, 0.5]);
    const stem = ownMesh(new THREE.CylinderGeometry(0.0035, 0.0055, 0.08, 8), mat({ roughness: 0.7 }), [0.07, 0.02, -0.13]);
    stem.rotation.set(Math.PI / 2, 0, 0.5);
    return { top: 0.05, radius: 0.15 };
  },
  feather({ c, ownMesh, find }) {
    const vane = ownMesh(new THREE.PlaneGeometry(0.11, 0.36, 8, 14), new THREE.MeshStandardMaterial({ map: barbs(find.color), side: THREE.DoubleSide, roughness: 0.45, emissive: c.clone().multiplyScalar(0.1) }), [0, 0.024, 0], [-Math.PI / 2, 0, 0.35]);
    const p = vane.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const y = p.getY(i);
      const edge = (Math.abs(y) / 0.18) ** 2.2;
      p.setX(i, p.getX(i) * (1 - edge * 0.9) * (y > 0 ? 1 : 0.72) + 0.012 * Math.sin(y * 30) * Math.abs(p.getX(i)) * 8);
      p.setZ(i, 0.03 * (p.getX(i) / 0.1) ** 2 + 0.01 * y);
    }
    vane.geometry.computeVertexNormals();
    const quill = ownMesh(new THREE.CylinderGeometry(0.0025, 0.0055, 0.42, 8), new THREE.MeshStandardMaterial({ color: 0xece2cc, roughness: 0.4 }), [0, 0.027, 0]);
    quill.rotation.set(-Math.PI / 2, 0, 0.35);
    return { top: 0.06, radius: 0.17 };
  },
  acorn({ mat, ownMesh }) {
    const nut = ownMesh(lathe([[0, 0], [0.04, 0.012], [0.062, 0.05], [0.064, 0.09], [0.05, 0.125], [0.012, 0.14], [0, 0.142]], 32), mat({ roughness: 0.32 }), [0, 0.012, 0]);
    nut.rotation.z = 0.3;
    const cap = ownMesh(lathe([[0, 0], [0.066, -0.002], [0.074, 0.02], [0.068, 0.04], [0.03, 0.058], [0.006, 0.07], [0, 0.07]], 32), std(0x6a4a2c, { map: TEX.bark, rough: 0.85, bump: 5 }), [-0.012, 0.14, 0]);
    cap.rotation.z = 0.3;
    return { top: 0.2, radius: 0.075 };
  },
  pinecone({ t, c, ownMesh }) {
    const cone = own(pineconeMesh(c));
    cone.rotation.z = Math.PI / 2 - 0.25;
    cone.position.set(0.0, 0.085, 0);
    t.add(cone);
    ownMesh(new THREE.CylinderGeometry(0.014, 0.02, 0.03, 8), std(0x4a3524, { map: TEX.bark, rough: 0.9 }), [-0.11, 0.07, 0], [0, 0, Math.PI / 2 - 0.25]);
    return { top: 0.16, radius: 0.13 };
  },
  mushroom({ mat, ownMesh }) {
    ownMesh(lathe([[0, 0], [0.034, 0], [0.027, 0.06], [0.022, 0.12], [0.026, 0.128], [0, 0.128]], 24), new THREE.MeshStandardMaterial({ color: 0xece0c8, roughness: 0.75, map: mottled() }), [0, 0, 0]);
    ownMesh(new THREE.TorusGeometry(0.03, 0.006, 8, 24), new THREE.MeshStandardMaterial({ color: 0xf2e8d2, roughness: 0.8 }), [0, 0.09, 0], [Math.PI / 2, 0, 0]);
    ownMesh(lathe([[0, 0.002], [0.11, 0], [0.118, 0.014], [0.1, 0.05], [0.055, 0.088], [0.012, 0.099], [0, 0.1]], 40), mat({ roughness: 0.4, map: mottled(), side: THREE.DoubleSide }), [0, 0.112, 0]);
    const gills = ownMesh(new THREE.CircleGeometry(0.108, 40), new THREE.MeshStandardMaterial({ map: canvasTexture(128, 128, (cx, w, h) => {
      cx.fillStyle = '#e6d6b4';
      cx.fillRect(0, 0, w, h);
      cx.strokeStyle = 'rgba(120,90,50,0.55)';
      for (let i = 0; i < 90; i += 1) { cx.beginPath(); cx.moveTo(w / 2, h / 2); cx.lineTo(w / 2 + Math.cos(i * 0.07) * w / 2, h / 2 + Math.sin(i * 0.07) * h / 2); cx.stroke(); }
    }), roughness: 0.9 }), [0, 0.113, 0], [Math.PI / 2, 0, 0]);
    gills.material.side = THREE.FrontSide;
    const dot = new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.6 });
    for (let i = 0; i < 9; i += 1) {
      const rr = 0.015 + (i % 4) * 0.02;
      const sz = 0.008 + ((i * 7) % 5) * 0.0024;
      const s = ownMesh(new THREE.SphereGeometry(sz, 10, 8), dot, [Math.cos(i * 2.4) * rr, 0.2 - rr * 0.8 - (i % 3) * 0.004, Math.sin(i * 2.4) * rr]);
      s.scale.set(1, 0.4, 1);
    }
    return { top: 0.22, radius: 0.12 };
  },
  button({ c, ownMesh }) {
    const metal = new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.75, envMapIntensity: 6, bumpMap: brushed(), bumpScale: 0.4, emissive: c.clone().multiplyScalar(0.1) });
    ownMesh(lathe([[0, 0], [0.098, 0], [0.104, 0.004], [0.104, 0.016], [0.098, 0.022], [0, 0.022]], 48), metal, [0, 0.003, 0]);
    ownMesh(new THREE.TorusGeometry(0.082, 0.0085, 10, 48), metal, [0, 0.026, 0], [Math.PI / 2, 0, 0]);
    const hole = new THREE.MeshStandardMaterial({ color: 0x100a06, roughness: 1 });
    for (const [x, z] of [[-0.022, -0.022], [0.022, -0.022], [-0.022, 0.022], [0.022, 0.022]]) ownMesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.004, 14), hole, [x, 0.026, z]);
    const thread = new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.95, map: TEX.weave });
    for (const a of [0.785, -0.785]) ownMesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.075, 6), thread, [0, 0.03, 0], [0, a, Math.PI / 2]);
    return { top: 0.04, radius: 0.1 };
  },
  bolt({ c, ownMesh }) {
    const metal = new THREE.MeshStandardMaterial({ color: c, map: rust(), roughness: 0.5, metalness: 0.85, bumpMap: rust(), bumpScale: 0.8, envMapIntensity: 5 });
    const pieces = [[new THREE.CylinderGeometry(0.048, 0.048, 0.03, 6), M([-0.1, 0.03, 0], [0, 0, Math.PI / 2])], [new THREE.CylinderGeometry(0.024, 0.024, 0.19, 16), M([0.012, 0.03, 0], [0, 0, Math.PI / 2])]];
    for (let k = 0; k < 11; k += 1) pieces.push([new THREE.TorusGeometry(0.0245, 0.0042, 6, 18), M([-0.06 + k * 0.0165, 0.03, 0], [0, Math.PI / 2, 0])]);
    const bolt = ownMesh(mergedPieces(pieces), metal, [0, 0.014, 0], [0, 0.4, 0]);
    bolt.position.y = 0.04;
    return { top: 0.07, radius: 0.12 };
  },
  shell({ c, ownMesh, seed }) {
    const pieces = [];
    for (let i = 0; i < 30; i += 1) {
      const tt = i / 29;
      const a = tt * Math.PI * 3.8;
      const rad = 0.006 + tt * 0.07;
      const size = 0.012 + tt * 0.05;
      pieces.push([new THREE.SphereGeometry(size, 14, 10), M([Math.cos(a) * rad, size * 0.8 + (1 - tt) * 0.022, Math.sin(a) * rad], [0, 0, 0], [1, 0.85, 1])]);
    }
    ownMesh(mergedPieces(pieces), new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0xf5ebdc), 0.35), map: speckle(), roughness: 0.22, envMapIntensity: 5, emissive: c.clone().multiplyScalar(0.12) }), [0, 0.0, 0], [0, seed, 0]);
    return { top: 0.12, radius: 0.1 };
  },
  coin({ c, ownMesh, seed }) {
    const faceTex = memoCoin();
    const metal = new THREE.MeshStandardMaterial({ color: c, map: faceTex, roughness: 0.34, metalness: 0.9, envMapIntensity: 6, bumpMap: faceTex, bumpScale: 1.5, emissive: c.clone().multiplyScalar(0.1) });
    const coin = ownMesh(new THREE.CylinderGeometry(0.095, 0.095, 0.01, 56), metal, [0, 0.02, 0], [0.08, seed, 0.04]);
    coin.userData.coin = true;
    ownMesh(new THREE.TorusGeometry(0.093, 0.005, 10, 56), metal, [0, 0.02, 0], [Math.PI / 2 + 0.08, 0, 0.04]);
    return { top: 0.03, radius: 0.1 };
  },
  crystal({ t, c, ownMesh }) {
    const gem = new THREE.MeshStandardMaterial({ color: c, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.8, emissive: c, emissiveIntensity: 0.5, envMapIntensity: 9 });
    [[0, 0, 0.17, 0, 0], [-0.06, 0.03, 0.11, 0.35, 0.2], [0.06, -0.02, 0.12, -0.4, -0.1], [0.025, 0.07, 0.085, 0.15, -0.5], [-0.045, -0.06, 0.07, -0.25, 0.4], [0.08, 0.06, 0.05, 0.6, 0.3], [-0.085, 0.01, 0.055, -0.5, -0.4]].forEach(([x, z, h, rz, rx]) => {
      const s = group(t, [x, 0, z]);
      s.rotation.set(rx, 0, rz);
      own(cyl(s, 0.026, 0.034, h, gem, [0, h / 2, 0], undefined, 6));
      own(add(s, new THREE.ConeGeometry(0.026, 0.055, 6), gem, [0, h + 0.027, 0]));
    });
    const bed = [];
    for (let i = 0; i < 16; i += 1) { const a = i * 2.4; bed.push([new THREE.ConeGeometry(0.012, 0.045 + (i % 4) * 0.01, 5), M([Math.cos(a) * (0.06 + (i % 5) * 0.012), 0.02, Math.sin(a) * (0.06 + (i % 5) * 0.012)], [(i % 3) * 0.3, a, (i % 4) * 0.25 - 0.3])]); }
    ownMesh(mergedPieces(bed), gem, [0, 0, 0]);
    glow(t, 0.4, [0, 0.1, 0], c, 0.28);
    return { top: 0.24, radius: 0.12 };
  },
  stick({ ownMesh, find }) {
    const bark = std(find.color, { map: TEX.bark, rough: 1, bump: 5 });
    const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    ownMesh(new THREE.TubeGeometry(curve([[-0.17, 0.02, 0.03], [-0.07, 0.035, -0.015], [0.04, 0.03, 0.02], [0.17, 0.045, -0.025]]), 32, 0.0165, 10), bark, [0, 0, 0]);
    ownMesh(new THREE.TubeGeometry(curve([[-0.01, 0.035, 0], [0.03, 0.06, 0.05], [0.055, 0.075, 0.1]]), 12, 0.0085, 8), bark, [0, 0, 0]);
    ownMesh(new THREE.SphereGeometry(0.0175, 12, 10), std(0xd8c4a0, { rough: 0.9 }), [-0.17, 0.02, 0.03]);
    return { top: 0.08, radius: 0.17 };
  },
  stone({ c, mat, ownMesh, seed }) {
    const rock = ownMesh(stoneGeometry(seed * 3.7), mat({ roughness: 0.82, map: speckle(), bumpMap: speckle(), bumpScale: 1.6 }), [0, 0.06, 0], [0, seed, 0]);
    rock.material.color = c.clone().lerp(new THREE.Color(0xffffff), 0.35);
    return { top: 0.13, radius: 0.11 };
  },
  icicle({ t, c, ownMesh }) {
    const ice = iceMaterial(c.clone().lerp(new THREE.Color(0xffffff), 0.25), 0.6);
    const g = group(t, [-0.15, 0.05, 0]);
    g.rotation.z = -1.62; // lying with the tip drooping, the way it fell
    const spike = own(add(g, lathe([[0, 0], [0.03, 0.004], [0.034, 0.03], [0.028, 0.1], [0.02, 0.18], [0.011, 0.25], [0.003, 0.3], [0, 0.305]], 20), ice, [0, 0, 0]));
    spike.castShadow = false;
    [[0.05, 0.033], [0.11, 0.027], [0.17, 0.021], [0.23, 0.015]].forEach(([y, r]) => {
      const ring = own(add(g, new THREE.TorusGeometry(r, 0.0035, 6, 18), ice, [0, y, 0], [Math.PI / 2, 0, 0]));
      ring.castShadow = false;
    });
    const drop = own(add(g, new THREE.SphereGeometry(0.008, 10, 8), ice, [0, 0.315, 0]));
    drop.scale.y = 1.4;
    drop.castShadow = false;
    const mound = ownMesh(new THREE.SphereGeometry(0.045, 12, 8), iceMaterial(0xe8f4f8, 0.7), [-0.15, 0.012, 0]);
    mound.scale.set(1.2, 0.4, 1);
    mound.castShadow = false;
    return { top: 0.1, radius: 0.16 };
  },
  mitten({ t, c, ownMesh }) {
    const knit = new THREE.MeshStandardMaterial({ color: c, map: TEX.weave, bumpMap: TEX.weave, bumpScale: 1.6, roughness: 1, emissive: c.clone().multiplyScalar(0.15) });
    const cuffMat = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.72), map: TEX.weave, bumpMap: TEX.weave, bumpScale: 2, roughness: 1 });
    const s = new THREE.Shape();
    s.moveTo(-0.055, 0);
    s.lineTo(-0.055, 0.16);
    s.bezierCurveTo(-0.055, 0.215, -0.03, 0.24, 0.005, 0.24);
    s.bezierCurveTo(0.045, 0.24, 0.06, 0.215, 0.06, 0.17);
    s.lineTo(0.06, 0.125);
    s.bezierCurveTo(0.095, 0.12, 0.105, 0.1, 0.095, 0.082); // the thumb
    s.bezierCurveTo(0.085, 0.065, 0.065, 0.06, 0.06, 0.055);
    s.lineTo(0.06, 0);
    s.lineTo(-0.055, 0);
    const g = group(t, [0, 0.018, 0.07]);
    g.rotation.set(-1.25, 0, 0.3);
    own(add(g, new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.013, bevelSize: 0.013, bevelSegments: 2, curveSegments: 14 }), knit, [0, 0, -0.015]));
    own(add(g, new RoundedBoxGeometry(0.132, 0.05, 0.058, 2, 0.014), cuffMat, [0.002, 0.024, 0.015]));
    for (let i = 0; i < 6; i += 1) own(add(g, new THREE.BoxGeometry(0.007, 0.042, 0.004), cuffMat, [-0.045 + i * 0.019, 0.024, 0.046]));
    // thumb seam stitches
    const stitch = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.9 });
    for (let i = 0; i < 3; i += 1) own(add(g, new THREE.BoxGeometry(0.016, 0.004, 0.003), stitch, [0.062, 0.075 + i * 0.016, 0.033], [0, 0, 0.5]));
    // the loop for the string that lost the other one
    own(add(g, new THREE.TorusGeometry(0.016, 0.004, 6, 14), cuffMat, [-0.062, 0.012, 0.02], [0.4, 0.3, 0]));
    return { top: 0.09, radius: 0.11 };
  },
  wire({ c, ownMesh }) {
    const copper = new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0xd88a4a), 0.35), roughness: 0.35, metalness: 0.9, bumpMap: brushed(), bumpScale: 0.3, envMapIntensity: 6, emissive: 0x2a1408 });
    const pts = [[-0.16, 0.012, 0.05], [-0.08, 0.02, -0.02], [-0.01, 0.012, 0.03], [0.05, 0.03, -0.03], [0.1, 0.045, 0.02], [0.13, 0.03, 0.06], [0.11, 0.015, 0.09]];
    ownMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 48, 0.0075, 8), copper, [0, 0, 0]);
    const cut = new THREE.MeshStandardMaterial({ color: 0xe8a860, roughness: 0.25, metalness: 0.95, envMapIntensity: 7 });
    ownMesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.004, 10), cut, [-0.16, 0.012, 0.05], [0.6, 0, 1.2]);
    return { top: 0.055, radius: 0.16 };
  },
  washer({ c, ownMesh }) {
    const metal = new THREE.MeshStandardMaterial({ color: c, map: rust(), roughness: 0.5, metalness: 0.8, bumpMap: rust(), bumpScale: 0.7, envMapIntensity: 5 });
    const ring = ownMesh(lathe([[0.034, 0], [0.082, 0], [0.09, 0.007], [0.09, 0.017], [0.082, 0.024], [0.034, 0.024], [0.028, 0.017], [0.028, 0.007], [0.034, 0]], 44), metal, [0, 0.004, 0]);
    ring.rotation.set(0.05, 0.4, 0.03);
    const under = ownMesh(lathe([[0.026, 0], [0.06, 0], [0.066, 0.005], [0.066, 0.013], [0.06, 0.018], [0.026, 0.018], [0.021, 0.013], [0.021, 0.005], [0.026, 0]], 36), metal, [0.05, 0.001, 0.045]);
    under.rotation.y = 1.1;
    return { top: 0.03, radius: 0.1 };
  },
  bark({ t, ownMesh }) {
    const outer = new THREE.MeshStandardMaterial({ map: birchBark(), roughness: 0.75, bumpMap: birchBark(), bumpScale: 0.8, emissive: 0x2a2418, emissiveIntensity: 0.4 });
    const inner = new THREE.MeshStandardMaterial({ color: 0xc9a06a, roughness: 0.9, side: THREE.BackSide });
    const g = group(t, [0, 0.075, 0]);
    g.rotation.set(0, 0.5, Math.PI / 2 - 0.12);
    own(add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.27, 26, 1, true, 0, 2.5), outer, [0, 0, 0]));
    own(add(g, new THREE.CylinderGeometry(0.067, 0.067, 0.27, 26, 1, true, 0, 2.5), inner, [0, 0, 0]));
    // a flap peeling away from one edge
    const flapGeo = new THREE.PlaneGeometry(0.07, 0.1, 4, 6);
    const fp = flapGeo.attributes.position;
    for (let i = 0; i < fp.count; i += 1) fp.setZ(i, (fp.getX(i) ** 2) * 3.2 + fp.getY(i) * 0.15);
    flapGeo.computeVertexNormals();
    ownMesh(flapGeo, new THREE.MeshStandardMaterial({ map: birchBark(), roughness: 0.8, side: THREE.DoubleSide }), [0.1, 0.05, 0.05], [-0.7, 0.4, 0.2]);
    return { top: 0.15, radius: 0.14 };
  },
  seedpod({ c, ownMesh }) {
    const shellMat = new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0x8a6a42), 0.3), map: TEX.bark, roughness: 0.85, side: THREE.DoubleSide, bumpMap: TEX.bark, bumpScale: 1.5 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 0.9, side: THREE.DoubleSide });
    const scoop = () => new THREE.SphereGeometry(0.055, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const a = ownMesh(scoop(), shellMat, [-0.045, 0.035, 0], [0.4, 0.3, 0.9]);
    a.scale.set(1.7, 0.55, 1);
    const b = ownMesh(scoop(), innerMat, [0.05, 0.03, 0.02], [-0.3, -0.4, -0.8]);
    b.scale.set(1.7, 0.55, 1);
    const seedMat = new THREE.MeshStandardMaterial({ color: 0x6a3a1e, roughness: 0.3, envMapIntensity: 4 });
    [[-0.02, 0.045, 0.01], [0.015, 0.04, -0.02], [0.045, 0.035, 0.03], [0.09, 0.016, 0.07]].forEach(([x, y, z]) => {
      const s = ownMesh(new THREE.SphereGeometry(0.015, 12, 10), seedMat, [x, y, z]);
      s.scale.set(1, 0.8, 1.25);
    });
    ownMesh(new THREE.CylinderGeometry(0.006, 0.009, 0.05, 7), shellMat, [-0.11, 0.03, -0.02], [0, 0, 1.1]);
    return { top: 0.07, radius: 0.13 };
  },
  needle({ c, ownMesh }) {
    const green = new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0x2e6b34), 0.55), roughness: 0.45, emissive: 0x0a1a0c });
    const mk = (pts) => ownMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, 0.0032, 6), green, [0, 0, 0]);
    mk([[-0.16, 0.012, 0.02], [-0.05, 0.02, -0.005], [0.06, 0.016, 0.01], [0.17, 0.026, -0.015]]);
    mk([[-0.15, 0.014, 0.035], [-0.04, 0.024, 0.03], [0.07, 0.02, 0.045], [0.16, 0.012, 0.06]]);
    ownMesh(new THREE.CylinderGeometry(0.006, 0.008, 0.03, 7), new THREE.MeshStandardMaterial({ color: 0x6a4a2c, roughness: 0.9 }), [-0.155, 0.014, 0.028], [0.2, 0, 1.35]);
    return { top: 0.03, radius: 0.17 };
  },
  lint({ c, ownMesh, seed }) {
    const R = rng(seed * 71 + 3);
    const fluff = new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0xd8d2c4), 0.5), map: mottled(), bumpMap: mottled(), bumpScale: 1.2, roughness: 1, emissive: 0x1c1a16 });
    for (let i = 0; i < 10; i += 1) {
      const a = R() * Math.PI * 2;
      const rr = R() * 0.05;
      const s = ownMesh(new THREE.SphereGeometry(0.02 + R() * 0.02, 10, 8), fluff, [Math.cos(a) * rr, 0.018 + R() * 0.02, Math.sin(a) * rr]);
      s.scale.set(1.2, 0.55, 1.1);
    }
    const fiber = new THREE.MeshStandardMaterial({ color: 0xe4ded0, roughness: 1 });
    for (let i = 0; i < 5; i += 1) {
      const a = R() * Math.PI * 2;
      const pts = [[Math.cos(a) * 0.03, 0.03, Math.sin(a) * 0.03], [Math.cos(a) * 0.07, 0.045 + R() * 0.02, Math.sin(a) * 0.07], [Math.cos(a) * 0.1, 0.03, Math.sin(a) * 0.1]];
      ownMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 10, 0.0016, 5), fiber, [0, 0, 0]);
    }
    return { top: 0.06, radius: 0.09 };
  },
  sand({ c, ownMesh, seed }) {
    const R = rng(seed * 37 + 5);
    const mound = ownMesh(new THREE.SphereGeometry(0.075, 16, 10), new THREE.MeshStandardMaterial({ color: c, map: speckle(), roughness: 1, bumpMap: speckle(), bumpScale: 1.4 }), [0, 0.004, 0]);
    mound.scale.set(1, 0.22, 1);
    const pieces = [];
    for (let i = 0; i < 22; i += 1) {
      const a = R() * Math.PI * 2;
      const rr = Math.sqrt(R()) * 0.09;
      pieces.push([new THREE.IcosahedronGeometry(0.005 + R() * 0.007, 0), M([Math.cos(a) * rr, 0.012 + (0.09 - rr) * 0.12, Math.sin(a) * rr], [R() * 3, R() * 3, 0])]);
    }
    ownMesh(mergedPieces(pieces), new THREE.MeshStandardMaterial({ color: 0xd8b878, roughness: 0.6, flatShading: true, envMapIntensity: 3 }), [0, 0, 0]);
    ownMesh(new THREE.IcosahedronGeometry(0.016, 0), new THREE.MeshStandardMaterial({ color: 0xf0dca8, roughness: 0.25, flatShading: true, envMapIntensity: 6, emissive: 0x33240c }), [0.02, 0.028, 0.01], [0.4, 0.8, 0.2]);
    return { top: 0.045, radius: 0.1 };
  },
  raindrop({ c, ownMesh, name }) {
    const calcified = /calcified|mineral/.test(name);
    const dropMat = calcified
      ? new THREE.MeshStandardMaterial({ color: 0xeef2ee, map: speckle(), roughness: 0.5, bumpMap: speckle(), bumpScale: 1, emissive: 0x2a3030 })
      : iceMaterial(c.clone().lerp(new THREE.Color(0xffffff), 0.3), 0.42);
    const drop = ownMesh(lathe([[0, 0], [0.032, 0.004], [0.047, 0.03], [0.042, 0.07], [0.022, 0.11], [0.005, 0.14], [0, 0.148]], 28), dropMat, [0, 0.006, 0]);
    drop.castShadow = false;
    ownMesh(new THREE.CylinderGeometry(0.055, 0.062, 0.005, 24), iceMaterial(0xdceef6, 0.55), [0, 0.003, 0]);
    return { top: 0.155, radius: 0.06 };
  },
  iceshard({ c, ownMesh }) {
    const ice = iceMaterial(c.clone().lerp(new THREE.Color(0xffffff), 0.2), 0.62);
    ice.flatShading = true;
    const outline = new THREE.Shape();
    outline.moveTo(-0.1, -0.045);
    outline.lineTo(-0.03, 0.075);
    outline.lineTo(0.045, 0.095);
    outline.lineTo(0.105, 0.015);
    outline.lineTo(0.06, -0.06);
    outline.lineTo(-0.035, -0.08);
    outline.closePath();
    const shard = ownMesh(new THREE.ExtrudeGeometry(outline, { depth: 0.013, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 }), ice, [0, 0.012, 0], [-Math.PI / 2 + 0.14, 0, 0.4]);
    shard.castShadow = false;
    const vein = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, transparent: true, opacity: 0.75 });
    [[-0.05, 0.02, 0.5], [0.0, -0.01, -0.4], [0.04, 0.03, 1.1]].forEach(([x, z, a]) => {
      const v = ownMesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.09, 5), vein, [x, 0.03, z], [Math.PI / 2, 0, a]);
      v.castShadow = false;
    });
    [[0.11, 0.05, 0.03], [-0.09, -0.07, 0.022]].forEach(([x, z, s]) => {
      const chip = ownMesh(new THREE.ConeGeometry(s, s * 1.6, 4), ice, [x, 0.014, z], [0.4, x * 8, 0.2]);
      chip.castShadow = false;
    });
    return { top: 0.045, radius: 0.12 };
  },
  quartz({ t, c, ownMesh }) {
    const gem = iceMaterial(c.clone().lerp(new THREE.Color(0xffffff), 0.45), 0.78);
    gem.flatShading = true;
    gem.roughness = 0.06;
    const g = group(t, [0.01, 0.02, 0]);
    g.rotation.set(0.12, 0.4, 0.28);
    own(cyl(g, 0.027, 0.035, 0.13, gem, [0, 0.065, 0], undefined, 6));
    own(add(g, new THREE.ConeGeometry(0.027, 0.055, 6), gem, [0, 0.157, 0]));
    const base = ownMesh(new THREE.IcosahedronGeometry(0.045, 1), new THREE.MeshStandardMaterial({ color: 0x8a8478, map: speckle(), roughness: 0.95, flatShading: true }), [0, 0.018, 0]);
    base.scale.set(1.2, 0.5, 1.1);
    return { top: 0.19, radius: 0.07 };
  },
  puddle({ c, ownMesh, seed }) {
    const geo = new THREE.CircleGeometry(0.115, 30);
    const p = geo.attributes.position;
    for (let i = 1; i < p.count; i += 1) {
      const x = p.getX(i), y = p.getY(i);
      const a = Math.atan2(y, x);
      const n = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.09 * Math.sin(a * 7 + seed * 2);
      p.setXY(i, x * n, y * n);
    }
    geo.computeVertexNormals();
    const disc = ownMesh(geo, new THREE.MeshPhysicalMaterial({ map: iceCracks(), color: c.clone().lerp(new THREE.Color(0xffffff), 0.35), roughness: 0.1, transparent: true, opacity: 0.92, clearcoat: 1, envMapIntensity: 7 }), [0, 0.008, 0], [-Math.PI / 2, 0, seed]);
    disc.castShadow = false;
    ownMesh(new THREE.CylinderGeometry(0.1, 0.11, 0.004, 26), iceMaterial(0xcfe4ee, 0.5), [0, 0.003, 0]);
    return { top: 0.02, radius: 0.13 };
  },
  shadow({ c, ownMesh }) {
    const mat = new THREE.MeshBasicMaterial({ map: contact(), transparent: true, opacity: 0.92, color: c.clone().multiplyScalar(0.5), depthWrite: false });
    const a = ownMesh(new THREE.CircleGeometry(0.105, 26), mat, [0, 0.006, 0], [-Math.PI / 2, 0, 0.4]);
    a.scale.set(1.35, 1, 1);
    a.castShadow = false;
    const b = ownMesh(new THREE.CircleGeometry(0.06, 20), mat, [0.07, 0.007, 0.04], [-Math.PI / 2, 0, 0]);
    b.castShadow = false;
    return { top: 0.01, radius: 0.13 };
  },
};

export function makeFind(parent, find, pos, seed = 1) {
  const g = group(parent, pos);
  const c = new THREE.Color(find.color);
  const mat = (opts = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, emissive: c.clone().multiplyScalar(0.2), ...opts });
  // glazed dish with a brass rim
  own(add(g, lathe([[0, 0], [0.14, 0], [0.19, 0.014], [0.205, 0.034], [0.196, 0.038], [0.18, 0.026], [0.14, 0.016], [0, 0.016]], 48), std(0x3a2418, { rough: 0.25, metal: 0.1, emissive: 0x120a05 })), [0, 0, 0]);
  own(torus(g, 0.2, 0.0085, brassMat(), [0, 0.037, 0], [Math.PI / 2, 0, 0]));
  own(cyl(g, 0.15, 0.15, 0.004, std(0x241810, { rough: 0.9 }), [0, 0.018, 0], undefined, 36));
  const t = group(g, [0, 0.022, 0]);
  const ownMesh = (geo, material, p, r) => own(add(t, geo, material, p, r));
  const name = String(find.name ?? '').toLowerCase();
  const object = objectForFind(find.name, find.kind);
  g.userData.object = object;
  const metrics = (FIND_BUILDERS[object] ?? FIND_BUILDERS.stone)({ t, c, mat, ownMesh, seed, find, name }) ?? { top: 0.08, radius: 0.09 };
  const frost = frostForFind(find.name);
  if (frost > 0 && !ICY_OBJECTS.has(object)) frostDressing(t, { ...metrics, level: frost, seed });
  // his label, leaning against the dish: the name of the thing, in his hand
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.062, 0.005), new THREE.MeshStandardMaterial({ map: labelTexture(find.name ?? '', { w: 384, h: 160 }), roughness: 0.9, emissive: 0x3a3020, emissiveIntensity: 0.4 }));
  card.position.set(0, 0.032, 0.265);
  card.rotation.x = -1.0;
  card.userData.ownMaterial = true;
  g.add(card);
  return g;
}

let coinFace;
function memoCoin() {
  return (coinFace ??= canvasTexture(256, 256, (cx, w, h) => {
    cx.fillStyle = '#c8c8c8';
    cx.fillRect(0, 0, w, h);
    cx.strokeStyle = '#fff';
    cx.lineWidth = 10;
    cx.beginPath(); cx.arc(w / 2, h / 2, 108, 0, 7); cx.stroke();
    cx.lineWidth = 3;
    cx.beginPath(); cx.arc(w / 2, h / 2, 92, 0, 7); cx.stroke();
    cx.fillStyle = '#fff';
    for (let i = 0; i < 12; i += 1) { const a = (i / 12) * Math.PI * 2; cx.beginPath(); cx.moveTo(w / 2 + Math.cos(a) * 30, h / 2 + Math.sin(a) * 30); cx.lineTo(w / 2 + Math.cos(a + 0.1) * 80, h / 2 + Math.sin(a + 0.1) * 80); cx.lineTo(w / 2 + Math.cos(a - 0.1) * 80, h / 2 + Math.sin(a - 0.1) * 80); cx.fill(); }
    cx.beginPath(); cx.arc(w / 2, h / 2, 30, 0, 7); cx.fill();
    cx.fillStyle = '#777';
    cx.beginPath(); cx.arc(w / 2, h / 2, 14, 0, 7); cx.fill();
  }));
}

// ------------------------------------------------------------------- cabinet

// Built once. belongings.js sets the things on its shelves.
export function buildCabinet(scene) {
  const { x, z, width: W, bottom, top } = CABINET;
  const g = group(scene, [x, 0, z]);
  const H = top - bottom;
  const wood = MAT.darkWood;
  const brass = brassMat();
  const plain = (w, h, d, material, pos) => add(g, new THREE.BoxGeometry(w, h, d), material, pos, undefined, false);

  // carcass: back, sides, cornice, plinth
  rbox(g, W, H, 0.04, std(0x1d1a16, { map: TEX.wood, rough: 0.9 }), [0, bottom + H / 2, -0.23]);
  for (const s of [-1, 1]) rbox(g, 0.12, H + 0.1, 0.52, wood, [s * (W / 2 - 0.06), bottom + H / 2, 0]);
  rbox(g, W + 0.26, 0.16, 0.6, wood, [0, top + 0.06, 0.02]);
  rbox(g, W + 0.1, 0.07, 0.56, wood, [0, top - 0.035, 0]);
  rbox(g, W + 0.12, 0.2, 0.56, wood, [0, bottom - 0.08, 0.02]);
  // velvet lining behind the things
  rbox(g, W - 0.24, H - 0.12, 0.02, std(0x6a2e36, { map: TEX.weave, rough: 1, emissive: 0x2a0c10, emissiveIntensity: 0.6 }), [0, bottom + H / 2, -0.2], undefined, 0.005);

  // shelves, each lit by a thin warm strip hidden under the one above
  const strip = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffc27a, emissiveIntensity: 1.9 });
  SHELF_Y.forEach((y, i) => {
    rbox(g, W - 0.2, 0.06, 0.5, wood, [0, y - 0.03, 0], undefined, 0.015);
    rbox(g, W - 0.2, 0.012, 0.04, brass, [0, y + 0.003, 0.25], undefined, 0.004);
    const above = i + 1 < SHELF_Y.length ? SHELF_Y[i + 1] - 0.065 : top - 0.075;
    plain(W - 0.5, 0.02, 0.05, strip, [0, above, 0.18]);
  });
  // a low step at the back of the treasure shelf so two rows can be seen
  rbox(g, W - 0.5, 0.1, 0.22, wood, [0, SHELF_Y[0] + 0.05, -0.1], undefined, 0.015);

  // glass front with slim brass mullions
  const pane = new THREE.MeshBasicMaterial({ color: 0xcfe0e8, transparent: true, opacity: 0.05, depthWrite: false });
  add(g, new THREE.PlaneGeometry(W - 0.24, H - 0.1), pane, [0, bottom + H / 2, 0.28], undefined, false);
  for (const mx of [-W / 6, W / 6]) plain(0.025, H - 0.1, 0.03, brass, [mx, bottom + H / 2, 0.285]);

  // name plate on the cornice
  const plateTex = canvasTexture(512, 96, (c) => {
    c.fillStyle = '#2a1d10';
    c.fillRect(0, 0, 512, 96);
    c.fillStyle = '#e8c878';
    c.font = 'italic 52px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('His Collection', 256, 52);
  });
  add(g, new THREE.PlaneGeometry(1.5, 0.28), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5, metalness: 0.4, emissive: 0xffffff, emissiveMap: plateTex, emissiveIntensity: 0.35 }), [0, top + 0.07, 0.335], undefined, false);

  return g;
}
