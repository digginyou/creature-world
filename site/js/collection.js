// The collector's cabinet, and the finely made things that live in it:
// his inventions on little velvet plinths, his treasures in specimen dishes.
import { THREE, MAT, TEX, std, add, rbox, cyl, ball, torus, group, glow, canvasTexture } from './kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const CABINET = { x: -6.7, z: -7.7, width: 4.4, bottom: 2.45, top: 4.85 };
// shelf top surfaces, bottom to top
export const SHELF_Y = [2.5, 3.29, 4.08];

const own = (mesh) => { mesh.userData.ownMaterial = true; return mesh; };
const brassMat = () => new THREE.MeshStandardMaterial({ color: 0xc9a455, roughness: 0.28, metalness: 1, envMapIntensity: 7 });
const lathe = (points, seg = 24) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// ---------------------------------------------------------------- inventions

const METAL = { brass: { rough: 0.26, metal: 1 }, iron: { rough: 0.38, metal: 0.9 } };

function partMaterial(part, done) {
  const base = new THREE.Color(part.color);
  let m;
  if (part.material === 'glass') {
    m = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.04, transparent: true, opacity: 0.5, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 5 });
  } else if (METAL[part.material]) {
    m = new THREE.MeshStandardMaterial({ color: base, roughness: METAL[part.material].rough, metalness: METAL[part.material].metal, envMapIntensity: 7 });
  } else if (part.material === 'paint') {
    m = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 3 });
  } else if (part.material === 'wood') {
    m = new THREE.MeshStandardMaterial({ color: base, map: TEX.wood, roughness: 0.62, bumpMap: TEX.wood, bumpScale: 0.6, envMapIntensity: 2 });
  } else if (part.material === 'cloth') {
    m = new THREE.MeshStandardMaterial({ color: base, map: TEX.weave, roughness: 1 });
  } else {
    m = new THREE.MeshStandardMaterial({ color: base, roughness: part.material === 'snow' ? 0.95 : 0.6, envMapIntensity: 2 });
  }
  // the room is dim: let every piece keep a little of its own colour so it never goes black
  if (part.glow) { m.emissive = base.clone(); m.emissiveIntensity = 1.5; }
  else { m.emissive = base.clone().multiplyScalar(0.16); m.emissiveIntensity = 1; }
  if (!done) Object.assign(m, { transparent: true, opacity: 0.16, depthWrite: false, wireframe: true });
  return m;
}

function partGeometry({ shape, size: [x, y, z] }) {
  if (shape === 'sphere') return new THREE.SphereGeometry(0.5, 32, 20).scale(x, y, z);
  if (shape === 'cylinder') return new THREE.CylinderGeometry(0.5, 0.5, 1, 32).scale(x, y, z);
  if (shape === 'cone') return new THREE.ConeGeometry(0.5, 1, 32).scale(x, y, z);
  if (shape === 'torus') return new THREE.TorusGeometry(0.4, 0.09, 16, 48).scale(x, y, z);
  return new RoundedBoxGeometry(x, y, z, 3, Math.min(0.035, x / 2.2, y / 2.2, z / 2.2));
}

// One invention on a velvet plinth. Returns { root, spinners, height }.
export function buildInvention(parent, item, { scale = 1, pos = [0, 0, 0] } = {}) {
  const g = group(parent, pos);
  const spinners = [];
  const plinth = group(g);
  own(cyl(plinth, 0.52, 0.56, 0.08, MAT.darkWood.clone(), [0, 0.04, 0], undefined, 40));
  own(torus(plinth, 0.5, 0.022, brassMat(), [0, 0.085, 0], [Math.PI / 2, 0, 0]));
  own(cyl(plinth, 0.47, 0.47, 0.012, std(0x35161c, { map: TEX.weave, rough: 1 }), [0, 0.09, 0], undefined, 40));
  own(rbox(plinth, 0.3, 0.07, 0.018, brassMat(), [0, 0.05, 0.545], [-0.25, 0, 0], 0.01));
  const lift = 0.1;
  const body = group(g, [0, lift, 0]);
  const shown = Math.max(1, Math.ceil((item.parts.length * item.progress) / 100));
  let top = 0;
  item.parts.forEach((part, i) => {
    const done = i < shown;
    const mesh = own(add(body, partGeometry(part), partMaterial(part, done), part.pos, part.rot.map((d) => (d * Math.PI) / 180)));
    mesh.castShadow = done;
    top = Math.max(top, part.pos[1] + part.size[1] / 2);
    if (part.glow && done) glow(body, Math.max(...part.size) * 1.7, part.pos, new THREE.Color(part.color), 0.4);
    if (part.spin && item.progress >= 100) spinners.push(mesh);
  });
  g.scale.setScalar(scale);
  return { root: g, spinners, height: (top + lift) * scale };
}

// ------------------------------------------------------------------ treasures

let veinTex;
const featherTexture = () => (veinTex ??= canvasTexture(128, 256, (c) => {
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 128, 256);
  c.strokeStyle = 'rgba(0,0,0,.2)';
  c.lineWidth = 1;
  for (let y = 0; y < 256; y += 4) {
    c.beginPath();
    c.moveTo(64, y); c.lineTo(8 + (y % 7), y - 22);
    c.moveTo(64, y); c.lineTo(120 - (y % 7), y - 22);
    c.stroke();
  }
}));

function leafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.16);
  s.bezierCurveTo(0.14, -0.1, 0.15, 0.06, 0, 0.19);
  s.bezierCurveTo(-0.15, 0.06, -0.14, -0.1, 0, -0.16);
  const geo = new THREE.ShapeGeometry(s, 14);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setZ(i, 0.035 * (1 - Math.min(1, Math.abs(p.getX(i)) / 0.15) ** 2) + 0.008 * Math.sin(p.getY(i) * 24));
  geo.computeVertexNormals();
  return geo;
}

function stoneGeometry(seed) {
  const geo = new THREE.IcosahedronGeometry(0.1, 3);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.18 * Math.sin(x * 38 + seed) * Math.cos(z * 33 + seed * 2) + 0.08 * Math.sin(y * 61 + seed * 3);
    p.setXYZ(i, x * n * 1.15, y * n * 0.72, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

// A specimen dish with the treasure on it and a paper label. About 0.4 wide.
export function makeFind(parent, find, pos, seed = 1) {
  const g = group(parent, pos);
  const c = new THREE.Color(find.color);
  const mat = (opts = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, emissive: c.clone().multiplyScalar(0.14), ...opts });
  // dish
  own(cyl(g, 0.2, 0.17, 0.035, MAT.darkWood.clone(), [0, 0.018, 0], undefined, 36));
  own(torus(g, 0.19, 0.012, brassMat(), [0, 0.036, 0], [Math.PI / 2, 0, 0]));
  own(cyl(g, 0.17, 0.17, 0.006, std(0x3a2a20, { rough: 1 }), [0, 0.038, 0], undefined, 36));
  const t = group(g, [0, 0.042, 0]);
  const ownMesh = (geo, material, p, r) => own(add(t, geo, material, p, r));

  switch (find.kind) {
    case 'leaf': {
      ownMesh(leafGeometry(), mat({ side: THREE.DoubleSide, roughness: 0.6 }), [0, 0.012, 0], [-Math.PI / 2, 0, 0.5]);
      const stem = ownMesh(new THREE.CylinderGeometry(0.004, 0.006, 0.07, 6), mat(), [0.07, 0.016, -0.13]);
      stem.rotation.set(Math.PI / 2, 0, 0.5);
      break;
    }
    case 'feather': {
      const vane = ownMesh(new THREE.PlaneGeometry(0.1, 0.34, 6, 10), mat({ side: THREE.DoubleSide, roughness: 0.5, map: featherTexture() }), [0, 0.02, 0], [-Math.PI / 2, 0, 0.35]);
      const p = vane.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        const y = p.getY(i);
        p.setX(i, p.getX(i) * (1 - (Math.abs(y) / 0.17) ** 2.2 * 0.9) * (y > 0 ? 1 : 0.7));
        p.setZ(i, 0.025 * (p.getX(i) / 0.1) ** 2);
      }
      vane.geometry.computeVertexNormals();
      const quill = ownMesh(new THREE.CylinderGeometry(0.003, 0.005, 0.4, 6), new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.5 }), [0, 0.024, 0]);
      quill.rotation.set(-Math.PI / 2, 0, 0.35);
      break;
    }
    case 'acorn': {
      const nut = ownMesh(lathe([[0, 0], [0.04, 0.012], [0.062, 0.05], [0.064, 0.09], [0.05, 0.125], [0, 0.13]]), mat({ roughness: 0.45 }), [0, 0.012, 0]);
      nut.rotation.z = 0.3;
      const cap = ownMesh(lathe([[0, 0], [0.066, -0.002], [0.074, 0.02], [0.068, 0.04], [0.03, 0.058], [0, 0.06]]), std(0x5b4026, { map: TEX.bark, rough: 0.9, bump: 3 }), [-0.012, 0.14, 0]);
      cap.rotation.z = 0.3;
      cap.userData.ownMaterial = true;
      break;
    }
    case 'mushroom': {
      ownMesh(lathe([[0, 0], [0.032, 0], [0.026, 0.06], [0.02, 0.12], [0, 0.12]], 20), new THREE.MeshStandardMaterial({ color: 0xece0c8, roughness: 0.8 }), [0, 0, 0]);
      ownMesh(lathe([[0, 0], [0.11, 0], [0.115, 0.012], [0.095, 0.05], [0.05, 0.085], [0, 0.095]], 28), mat({ roughness: 0.55, side: THREE.DoubleSide }), [0, 0.105, 0]);
      const dot = new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.7 });
      for (let i = 0; i < 7; i += 1) {
        const r = 0.02 + (i % 3) * 0.025;
        const s = ownMesh(new THREE.SphereGeometry(0.011, 8, 6), dot, [Math.cos(i * 2.4) * r, 0.2 - (i % 3) * 0.02, Math.sin(i * 2.4) * r]);
        s.scale.set(1, 0.45, 1);
      }
      break;
    }
    case 'button': {
      const metal = new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.7, envMapIntensity: 5, emissive: c.clone().multiplyScalar(0.12) });
      ownMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 40), metal, [0, 0.012, 0]);
      ownMesh(new THREE.TorusGeometry(0.085, 0.01, 10, 40), metal, [0, 0.026, 0], [Math.PI / 2, 0, 0]);
      const hole = new THREE.MeshStandardMaterial({ color: 0x120c08, roughness: 1 });
      for (const [x, z] of [[-0.022, -0.022], [0.022, -0.022], [-0.022, 0.022], [0.022, 0.022]]) ownMesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 10), hole, [x, 0.025, z]);
      const thread = new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.9 });
      for (const a of [0.785, -0.785]) ownMesh(new THREE.CylinderGeometry(0.003, 0.003, 0.075, 5), thread, [0, 0.028, 0], [0, a, Math.PI / 2]);
      break;
    }
    case 'crystal': {
      const gem = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, transparent: true, opacity: 0.82, clearcoat: 1, emissive: c, emissiveIntensity: 0.55, envMapIntensity: 6 });
      [[0, 0, 0.17, 0, 0], [-0.06, 0.03, 0.11, 0.35, 0.2], [0.06, -0.02, 0.12, -0.4, -0.1], [0.025, 0.07, 0.085, 0.15, -0.5], [-0.045, -0.06, 0.07, -0.25, 0.4]].forEach(([x, z, h, rz, rx]) => {
        const s = group(t, [x, 0, z]);
        s.rotation.set(rx, 0, rz);
        own(cyl(s, 0.026, 0.034, h, gem, [0, h / 2, 0], undefined, 6));
        own(add(s, new THREE.ConeGeometry(0.026, 0.05, 6), gem, [0, h + 0.025, 0]));
      });
      glow(t, 0.4, [0, 0.1, 0], c, 0.28);
      break;
    }
    case 'stick': {
      const bark = std(find.color, { map: TEX.bark, rough: 1, bump: 3 });
      const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
      ownMesh(new THREE.TubeGeometry(curve([[-0.17, 0.02, 0.03], [-0.07, 0.035, -0.015], [0.04, 0.03, 0.02], [0.17, 0.045, -0.025]]), 24, 0.016, 8), bark, [0, 0, 0]);
      ownMesh(new THREE.TubeGeometry(curve([[-0.01, 0.035, 0], [0.03, 0.06, 0.05], [0.055, 0.075, 0.1]]), 10, 0.008, 6), bark, [0, 0, 0]);
      ownMesh(new THREE.SphereGeometry(0.017, 10, 8), bark, [-0.17, 0.02, 0.03]);
      break;
    }
    default: {
      const rock = ownMesh(stoneGeometry(seed * 3.7), mat({ roughness: 0.92, flatShading: true }), [0, 0.06, 0], [0, seed, 0]);
      rock.material.map = TEX.stone;
      rock.material.bumpMap = TEX.stone;
      rock.material.bumpScale = 2;
    }
  }
  // paper label leaning against the dish
  add(g, new THREE.BoxGeometry(0.17, 0.085, 0.006), MAT.paper, [0, 0.052, 0.215], [-0.35, 0, 0], false).userData.ownMaterial = false;
  return g;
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
  rbox(g, W - 0.24, H - 0.12, 0.02, std(0x3a1a20, { map: TEX.weave, rough: 1 }), [0, bottom + H / 2, -0.2], undefined, 0.005);

  // shelves, each lit by a thin warm strip hidden under the one above
  const strip = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffc27a, emissiveIntensity: 1.1 });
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

  // small warm lamps inside, so the things are properly lit from any view
  for (const [lx, ly] of [[-1.5, 3.55], [1.5, 3.55], [0, 2.95], [0, 4.3]]) {
    const l = new THREE.PointLight(0xffc888, 0.9, 3.4, 1.8);
    l.position.set(lx, ly, 0.35);
    g.add(l);
  }
  return g;
}
