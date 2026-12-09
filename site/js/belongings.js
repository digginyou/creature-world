// The things he makes of the place: books he has read, inventions, treasures, plants.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, rng } from './kit.js';
import { BOOK_COLORS } from './house.js';
import { pot } from './outdoors.js';

const SLOTS = {
  workshop: [[-4.05, 0, -2.9], [-0.9, 0, -3.9], [-4.1, 0, -1.2], [-0.95, 0, -6.0 + 3.6]],
  garden: [[10.4, 0, 1.9], [3.0, 0, 3.9], [10.8, 0, -4.4], [7.4, 0, -6.0]],
  park: [[13.6, 0, 5.4], [20.8, 0, -4.9], [12.0, 0, -0.6], [23.4, 0, 3.4]],
};

const MATERIAL = {
  wood: { map: TEX.wood, rough: 0.7 }, brass: { rough: 0.32, metal: 0.9 }, iron: { rough: 0.45, metal: 0.8 },
  cloth: { map: TEX.weave, rough: 1 }, glass: { rough: 0.06, transparent: true, opacity: 0.45 },
  bone: { rough: 0.7 }, snow: { rough: 0.9 }, paint: { rough: 0.45 },
};

function partGeometry({ shape, size: [x, y, z] }) {
  if (shape === 'sphere') return new THREE.SphereGeometry(0.5, 20, 14).scale(x, y, z);
  if (shape === 'cylinder') return new THREE.CylinderGeometry(0.5, 0.5, 1, 20).scale(x, y, z);
  if (shape === 'cone') return new THREE.ConeGeometry(0.5, 1, 20).scale(x, y, z);
  if (shape === 'torus') return new THREE.TorusGeometry(0.4, 0.09, 10, 28).scale(x, y, z);
  return new THREE.BoxGeometry(x, y, z);
}

function dispose(root) {
  root.traverse((o) => {
    // geometries here are made per object; shared materials are left alone
    if (o.isMesh || o.isInstancedMesh) {
      o.geometry.dispose();
      if (o.userData.ownMaterial) o.material.dispose();
    }
  });
  root.clear();
}

export function makeBelongings(scene) {
  const books = group(scene);
  const inventions = group(scene);
  const finds = group(scene);
  const plants = group(scene);
  let spinners = [];
  let clickable = [];
  const tag = (object, info) => {
    object.userData.info = info;
    clickable.push(object);
  };

  // his own shelf by the library, one book per thing learned
  const shelf = group(scene, [-13.3, 0, -1.75], Math.PI / 2.4);
  for (const x of [-0.78, 0.78]) rbox(shelf, 0.08, 1.7, 0.4, MAT.darkWood, [x, 0.85, 0]);
  for (let i = 0; i < 4; i += 1) rbox(shelf, 1.64, 0.06, 0.42, MAT.darkWood, [0, 0.08 + i * 0.52, 0]);

  function setBooks(list) {
    dispose(books);
    books.position.copy(shelf.position);
    books.rotation.copy(shelf.rotation);
    list.slice(-36).forEach((book, i) => {
      const R = rng(i + 7);
      const h = 0.3 + R() * 0.12;
      const color = BOOK_COLORS[Math.floor(R() * BOOK_COLORS.length)];
      const material = std(color, { map: TEX.spine, rough: 0.7, emissive: 0x3a2408, emissiveIntensity: 0.35 });
      const row = Math.floor(i / 12);
      const mesh = rbox(books, 0.1, h, 0.3, material, [-0.68 + (i % 12) * 0.12, 0.11 + (2 - row) * 0.52 + h / 2, 0.01]);
      mesh.userData.ownMaterial = true;
      tag(mesh, { kind: 'Book', title: book.topic, body: book.learned, extra: book.joke, url: book.url });
    });
  }

  function setInventions(list) {
    dispose(inventions);
    spinners = [];
    const used = { workshop: [], garden: [], park: [] };
    for (const item of list) used[item.zone]?.push(item);
    for (const [zone, items] of Object.entries(used)) {
      items.slice(-SLOTS[zone].length).forEach((item, n) => {
        const g = group(inventions, SLOTS[zone][n]);
        cyl(g, 0.55, 0.62, 0.16, MAT.darkWood, [0, 0.08, 0]);
        const shown = Math.max(1, Math.ceil((item.parts.length * item.progress) / 100));
        item.parts.forEach((part, i) => {
          const done = i < shown;
          const material = std(part.color, { ...MATERIAL[part.material] });
          if (part.glow) { material.emissive.set(part.color); material.emissiveIntensity = 1.6; }
          // unbuilt pieces show as a faint blueprint
          if (!done) Object.assign(material, { transparent: true, opacity: 0.14, depthWrite: false, wireframe: true });
          const mesh = add(g, partGeometry(part), material, [part.pos[0], part.pos[1] + 0.18, part.pos[2]], part.rot.map((d) => (d * Math.PI) / 180));
          mesh.userData.ownMaterial = true;
          mesh.castShadow = done;
          if (part.spin && item.progress >= 100) spinners.push(mesh);
        });
        const plaque = box(g, 0.34, 0.12, 0.04, MAT.brass, [0, 0.12, 0.6]);
        plaque.geometry = plaque.geometry.clone();
        tag(g, { kind: item.progress >= 100 ? 'Invention' : `Invention, ${item.progress}% built`, title: item.name, body: item.description });
      });
    }
  }

  function setFinds(list) {
    dispose(finds);
    // treasures line up on a plank in the bedroom corner
    const plank = group(finds, [-8.45, 0, -4.6], Math.PI / 2);
    rbox(plank, 2.3, 0.08, 0.5, MAT.wood.clone(), [0, 0.7, 0]);
    for (const x of [-1.05, 1.05]) rbox(plank, 0.08, 0.7, 0.45, MAT.darkWood.clone(), [x, 0.35, 0]);
    list.slice(-12).forEach((find, i) => {
      const g = group(plank, [-0.95 + (i % 6) * 0.38, 0.75, i < 6 ? 0.1 : -0.12]);
      const m = std(find.color, { rough: find.kind === 'crystal' ? 0.1 : 0.7, emissive: find.color, emissiveIntensity: find.kind === 'crystal' ? 0.5 : 0.06, flatShading: true });
      const own = (mesh) => { mesh.userData.ownMaterial = true; return mesh; };
      if (find.kind === 'leaf') own(ball(g, 0.11, m, [0, 0.03, 0], [0.7, 0.12, 1.2], 10));
      else if (find.kind === 'feather') own(ball(g, 0.12, m, [0, 0.04, 0], [0.28, 0.12, 1.3], 10));
      else if (find.kind === 'acorn') { own(ball(g, 0.07, m, [0, 0.07, 0], [1, 1.25, 1])); ball(g, 0.075, MAT.darkWood.clone(), [0, 0.13, 0], [1, 0.55, 1]); }
      else if (find.kind === 'mushroom') { cyl(g, 0.025, 0.035, 0.1, MAT.bone.clone(), [0, 0.05, 0]); own(ball(g, 0.08, m, [0, 0.11, 0], [1, 0.55, 1])); }
      else if (find.kind === 'button') own(cyl(g, 0.08, 0.08, 0.03, m, [0, 0.02, 0]));
      else if (find.kind === 'crystal') own(add(g, new THREE.OctahedronGeometry(0.09), m, [0, 0.11, 0])).scale.y = 1.5;
      else if (find.kind === 'stick') own(cyl(g, 0.018, 0.026, 0.3, m, [0, 0.03, 0], [Math.PI / 2, 0.4, 0]));
      else own(add(g, new THREE.DodecahedronGeometry(0.085, 0), m, [0, 0.06, 0]));
      tag(g, { kind: 'Treasure', title: find.name, body: find.note });
    });
  }

  function plant(parent, item, seed) {
    const R = rng(seed);
    const g = group(parent);
    const k = 0.35 + (item.growth / 100) * 0.9;
    const green = std(0x5f8a3a, { rough: 0.8 });
    cyl(g, 0.022, 0.032, 0.55 * k, green, [0, 0.275 * k, 0]).userData.ownMaterial = true;
    for (let i = 0; i < 3 + Math.floor(item.growth / 12); i += 1) {
      const a = i * 2.4;
      const leaf = ball(g, 0.11 * k, green, [Math.cos(a) * 0.1 * k, (0.08 + R() * 0.4) * k, Math.sin(a) * 0.1 * k], [1.3, 0.22, 0.7], 8);
      leaf.rotation.set(0, -a, 0.4);
    }
    if (item.growth >= 55) {
      const petal = std(item.color, { rough: 0.55, emissive: item.color, emissiveIntensity: 0.08 });
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ball(g, 0.065 * k, petal, [Math.cos(a) * 0.07 * k, 0.58 * k, Math.sin(a) * 0.07 * k], [1, 0.6, 1], 10).userData.ownMaterial = i === 0;
      }
      ball(g, 0.045 * k, MAT.brass.clone(), [0, 0.6 * k, 0], null, 10);
    }
    tag(g, { kind: item.place === 'pot' ? 'Windowsill plant' : 'Garden plant', title: item.name, body: `${Math.round(item.growth)}% grown` });
    return g;
  }

  function setPlants(list) {
    dispose(plants);
    list.filter((p) => p.place === 'pot').slice(-6).forEach((item, i) => {
      const x = -7.3 + i * 0.32;
      const p = pot(plants, [x, 1.765, -7.68], 0.32);
      p.traverse((o) => { if (o.isMesh) o.geometry = o.geometry.clone(); });
      plant(plants, item, i + 31).position.set(x, 1.9, -7.68);
      plants.children.at(-1).scale.setScalar(0.65);
    });
    list.filter((p) => p.place === 'bed').slice(-8).forEach((item, i) => {
      plant(plants, item, i + 53).position.set(4.4 + (i % 4) * 1.25, 0.28, -2.35 + Math.floor(i / 4) * 1.7);
    });
  }

  function set(world) {
    clickable = [];
    setBooks(world.books ?? []);
    setInventions(world.inventions ?? []);
    setFinds(world.finds ?? []);
    setPlants(world.plants ?? []);
  }

  function update(t, dt) {
    for (const mesh of spinners) mesh.rotation.y += dt * 1.4;
  }

  return { set, update, get clickable() { return clickable; } };
}

