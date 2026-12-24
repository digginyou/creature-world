// The grove behind the cottage: twelve spruces he fells for lumber, each replaced on
// the spot by a seedling that grows back over a month, and the log pile beside the house.
import { THREE, MAT, std, add, cyl, group } from './kit.js?v=20261223j';
import { GROVE, groveSize } from './growth.js?v=20261223j';

const greens = [0x2f4a32, 0x39563a, 0x28402c, 0x34503a];
const needle = greens.map((c) => std(c, { rough: 0.95, flatShading: true }));
const cut = std(0xd9b27a, { rough: 0.8 });
const logMat = std(0x8a6038, { map: MAT.bark.map, rough: 0.9 });

function spruce(parent, [x, z], i) {
  const g = group(parent, [x, 0, z], i * 1.7);
  cyl(g, 0.24, 0.42, 9.0, MAT.bark, [0, 4.5, 0], [0, 0, 0], 8);
  for (let k = 0; k < 7; k += 1) {
    const radius = 2.5 - k * 0.3;
    add(g, new THREE.ConeGeometry(radius, 2.7, 9), needle[(i + k) % needle.length], [0, 1.9 + k * 1.05, 0], [0, k * 0.6, 0]);
  }
  return g;
}

function stump(parent, [x, z]) {
  const g = group(parent, [x, 0, z]);
  cyl(g, 0.4, 0.5, 0.45, MAT.bark, [0, 0.22, 0], [0, 0, 0], 12);
  cyl(g, 0.38, 0.38, 0.03, cut, [0, 0.46, 0], [0, 0, 0], 12);
  return g;
}

export function makeGrove(scene) {
  const root = group(scene);
  let shown = null;

  function set(world, now = Date.now()) {
    const forest = world?.forest ?? { slots: {}, felled: 0 };
    const sizes = GROVE.map((_, i) => groveSize(forest, i, now));
    const logs = Math.min(12, Math.ceil((world?.wood ?? 0) / 5));
    const key = JSON.stringify([sizes.map((v) => Math.round(v * 40)), logs]);
    if (key === shown) return;
    shown = key;
    root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    root.clear();
    GROVE.forEach((pos, i) => {
      const size = sizes[i];
      if (size >= 1) { spruce(root, pos, i); return; }
      if (size < 0.75) stump(root, pos);
      const young = spruce(root, [pos[0] + 0.35, pos[1] + 0.2], i);
      young.scale.setScalar(size);
    });
    // a pile of cut logs by the back wall, as tall as his stock of lumber
    const pile = group(root, [-6.4, 0, -9.4], 0.08);
    let n = 0;
    for (let row = 0; row < 4 && n < logs; row += 1) {
      for (let c = 0; c < 4 - row && n < logs; c += 1) {
        const log = cyl(pile, 0.17, 0.17, 2.2, logMat, [(c - (3 - row) / 2) * 0.36, 0.17 + row * 0.31, 0], [0, 0, Math.PI / 2], 10);
        log.rotation.set(0, 0, Math.PI / 2);
        n += 1;
      }
    }
  }
  return { set };
}
