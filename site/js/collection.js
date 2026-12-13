// The collector's cabinet, and the finely made things that live in it:
// his inventions on little velvet plinths, his treasures in specimen dishes.
import { THREE, MAT, TEX, std, add, rbox, cyl, ball, torus, group, glow, canvasTexture } from './kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { brushed, hammered, rust, mottled, speckle, leafTexture, barbs, contact, labelTexture } from './craft.js';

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

// One invention on a velvet plinth. Returns { root, spinners, height }.
export function buildInvention(parent, item, { scale = 1, pos = [0, 0, 0] } = {}) {
  const g = group(parent, pos);
  const spinners = [];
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
  const lift = 0.1;
  const body = group(g, [0, lift, 0]);
  const shown = Math.max(1, Math.ceil((item.parts.length * item.progress) / 100));
  let top = 0;
  const hardware = [];
  const tmp = new THREE.Object3D();
  item.parts.forEach((part, i) => {
    const done = i < shown;
    const rot = part.rot.map((d) => (d * Math.PI) / 180);
    const mesh = own(add(body, partGeometry(part), partMaterial(part, done), part.pos, rot));
    mesh.castShadow = done;
    top = Math.max(top, part.pos[1] + part.size[1] / 2);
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
  // a faint warm halo behind it, as if lit by the strip above
  glow(g, 1.3, [0, 0.5, -0.12], 0xffd8a0, 0.06);
  g.scale.setScalar(scale);
  return { root: g, spinners, height: (top + lift) * scale };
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

  switch (find.kind) {
    case 'leaf': {
      ownMesh(leafGeometry(), new THREE.MeshStandardMaterial({ map: leafTexture(find.color), roughness: 0.55, side: THREE.DoubleSide, emissive: c.clone().multiplyScalar(0.12), bumpMap: leafTexture(find.color), bumpScale: 1.4 }), [0, 0.016, 0], [-Math.PI / 2, 0, 0.5]);
      const stem = ownMesh(new THREE.CylinderGeometry(0.0035, 0.0055, 0.08, 8), mat({ roughness: 0.7 }), [0.07, 0.02, -0.13]);
      stem.rotation.set(Math.PI / 2, 0, 0.5);
      break;
    }
    case 'feather': {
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
      break;
    }
    case 'acorn': {
      const nut = ownMesh(lathe([[0, 0], [0.04, 0.012], [0.062, 0.05], [0.064, 0.09], [0.05, 0.125], [0.012, 0.14], [0, 0.142]], 32), mat({ roughness: 0.32 }), [0, 0.012, 0]);
      nut.rotation.z = 0.3;
      const cap = ownMesh(lathe([[0, 0], [0.066, -0.002], [0.074, 0.02], [0.068, 0.04], [0.03, 0.058], [0.006, 0.07], [0, 0.07]], 32), std(0x6a4a2c, { map: TEX.bark, rough: 0.85, bump: 5 }), [-0.012, 0.14, 0]);
      cap.rotation.z = 0.3;
      break;
    }
    case 'pinecone': {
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
      const cone = ownMesh(mergedPieces(pieces), std(c.clone().lerp(new THREE.Color(0xd8b890), 0.55), { map: TEX.bark, rough: 0.8, bump: 4, emissive: 0x2a1a0c }), [0, 0.04, 0]);
      cone.rotation.z = Math.PI / 2 - 0.25;
      cone.position.set(0.0, 0.085, 0);
      ownMesh(new THREE.CylinderGeometry(0.014, 0.02, 0.03, 8), std(0x4a3524, { map: TEX.bark, rough: 0.9 }), [-0.11, 0.07, 0], [0, 0, Math.PI / 2 - 0.25]);
      break;
    }
    case 'mushroom': {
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
      break;
    }
    case 'button': {
      const metal = new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.75, envMapIntensity: 6, bumpMap: brushed(), bumpScale: 0.4, emissive: c.clone().multiplyScalar(0.1) });
      ownMesh(lathe([[0, 0], [0.098, 0], [0.104, 0.004], [0.104, 0.016], [0.098, 0.022], [0, 0.022]], 48), metal, [0, 0.003, 0]);
      ownMesh(new THREE.TorusGeometry(0.082, 0.0085, 10, 48), metal, [0, 0.026, 0], [Math.PI / 2, 0, 0]);
      const hole = new THREE.MeshStandardMaterial({ color: 0x100a06, roughness: 1 });
      for (const [x, z] of [[-0.022, -0.022], [0.022, -0.022], [-0.022, 0.022], [0.022, 0.022]]) ownMesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.004, 14), hole, [x, 0.026, z]);
      const thread = new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.95, map: TEX.weave });
      for (const a of [0.785, -0.785]) ownMesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.075, 6), thread, [0, 0.03, 0], [0, a, Math.PI / 2]);
      break;
    }
    case 'bolt': {
      const metal = new THREE.MeshStandardMaterial({ color: c, map: rust(), roughness: 0.5, metalness: 0.85, bumpMap: rust(), bumpScale: 0.8, envMapIntensity: 5 });
      const pieces = [[new THREE.CylinderGeometry(0.048, 0.048, 0.03, 6), M([-0.1, 0.03, 0], [0, 0, Math.PI / 2])], [new THREE.CylinderGeometry(0.024, 0.024, 0.19, 16), M([0.012, 0.03, 0], [0, 0, Math.PI / 2])]];
      for (let k = 0; k < 11; k += 1) pieces.push([new THREE.TorusGeometry(0.0245, 0.0042, 6, 18), M([-0.06 + k * 0.0165, 0.03, 0], [0, Math.PI / 2, 0])]);
      const bolt = ownMesh(mergedPieces(pieces), metal, [0, 0.014, 0], [0, 0.4, 0]);
      bolt.position.y = 0.04;
      break;
    }
    case 'shell': {
      const pieces = [];
      for (let i = 0; i < 30; i += 1) {
        const tt = i / 29;
        const a = tt * Math.PI * 3.8;
        const rad = 0.006 + tt * 0.07;
        const size = 0.012 + tt * 0.05;
        pieces.push([new THREE.SphereGeometry(size, 14, 10), M([Math.cos(a) * rad, size * 0.8 + (1 - tt) * 0.022, Math.sin(a) * rad], [0, 0, 0], [1, 0.85, 1])]);
      }
      ownMesh(mergedPieces(pieces), new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0xf5ebdc), 0.35), map: speckle(), roughness: 0.22, envMapIntensity: 5, emissive: c.clone().multiplyScalar(0.12) }), [0, 0.0, 0], [0, seed, 0]);
      break;
    }
    case 'coin': {
      const faceTex = memoCoin();
      const metal = new THREE.MeshStandardMaterial({ color: c, map: faceTex, roughness: 0.34, metalness: 0.9, envMapIntensity: 6, bumpMap: faceTex, bumpScale: 1.5, emissive: c.clone().multiplyScalar(0.1) });
      const coin = ownMesh(new THREE.CylinderGeometry(0.095, 0.095, 0.01, 56), metal, [0, 0.02, 0], [0.08, seed, 0.04]);
      coin.userData.coin = true;
      ownMesh(new THREE.TorusGeometry(0.093, 0.005, 10, 56), metal, [0, 0.02, 0], [Math.PI / 2 + 0.08, 0, 0.04]);
      break;
    }
    case 'crystal': {
      const gem = new THREE.MeshStandardMaterial({ color: c, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.8, emissive: c, emissiveIntensity: 0.5, envMapIntensity: 9 });
      [[0, 0, 0.17, 0, 0], [-0.06, 0.03, 0.11, 0.35, 0.2], [0.06, -0.02, 0.12, -0.4, -0.1], [0.025, 0.07, 0.085, 0.15, -0.5], [-0.045, -0.06, 0.07, -0.25, 0.4], [0.08, 0.06, 0.05, 0.6, 0.3], [-0.085, 0.01, 0.055, -0.5, -0.4]].forEach(([x, z, h, rz, rx]) => {
        const s = group(t, [x, 0, z]);
        s.rotation.set(rx, 0, rz);
        own(cyl(s, 0.026, 0.034, h, gem, [0, h / 2, 0], undefined, 6));
        own(add(s, new THREE.ConeGeometry(0.026, 0.055, 6), gem, [0, h + 0.027, 0]));
      });
      // a rough bed of tiny crystals and the glow of the core
      const bed = [];
      for (let i = 0; i < 16; i += 1) { const a = i * 2.4; bed.push([new THREE.ConeGeometry(0.012, 0.045 + (i % 4) * 0.01, 5), M([Math.cos(a) * (0.06 + (i % 5) * 0.012), 0.02, Math.sin(a) * (0.06 + (i % 5) * 0.012)], [(i % 3) * 0.3, a, (i % 4) * 0.25 - 0.3])]); }
      ownMesh(mergedPieces(bed), gem, [0, 0, 0]);
      glow(t, 0.4, [0, 0.1, 0], c, 0.28);
      break;
    }
    case 'stick': {
      const bark = std(find.color, { map: TEX.bark, rough: 1, bump: 5 });
      const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
      ownMesh(new THREE.TubeGeometry(curve([[-0.17, 0.02, 0.03], [-0.07, 0.035, -0.015], [0.04, 0.03, 0.02], [0.17, 0.045, -0.025]]), 32, 0.0165, 10), bark, [0, 0, 0]);
      ownMesh(new THREE.TubeGeometry(curve([[-0.01, 0.035, 0], [0.03, 0.06, 0.05], [0.055, 0.075, 0.1]]), 12, 0.0085, 8), bark, [0, 0, 0]);
      ownMesh(new THREE.SphereGeometry(0.0175, 12, 10), std(0xd8c4a0, { rough: 0.9 }), [-0.17, 0.02, 0.03]);
      break;
    }
    default: {
      const rock = ownMesh(stoneGeometry(seed * 3.7), mat({ roughness: 0.82, map: speckle(), bumpMap: speckle(), bumpScale: 1.6 }), [0, 0.06, 0], [0, seed, 0]);
      rock.material.color = c.clone().lerp(new THREE.Color(0xffffff), 0.35);
    }
  }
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
