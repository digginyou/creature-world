// The things he makes of the place: books he has read, inventions, treasures, plants.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, rng, canvasTexture, glowTexture } from './kit.js?v=20261228b';
import { BOOK_COLORS } from './house.js?v=20261228b';
import { pot } from './outdoors.js?v=20261228b';
import { buildStructure, buildStructurePartial, buildBenchDressing, buildBenchProject } from './structures.js?v=20261228b';
import { workCycle, benchWorkFor, BENCH_POS, BENCH_RY, benchLocalToWorld, benchDirToWorld, contactFromBounds, surfaceContactFromBoxes, pickSurfaceContact, pickFittingContact, creationPartBoxes, RENO_STAND, toolForReno } from './buildStages.js?v=20261228b';
import { buildCabinet, buildInvention, makeFind, CABINET, SHELF_Y } from './collection.js?v=20261228b';
import { buildGift } from './gifts.js?v=20261228b';
import { GIFT_SPOTS, giftLabelSize } from './giftSpots.js?v=20261228b';
import { giftRenderKind, giftKindLabel } from './giftKinds.js?v=20261228b';


// a small cream name card floating over each gift, readable at eye level
function giftLabel(gift) {
  const tex = canvasTexture(256, 72, (g, w, h) => {
    g.fillStyle = 'rgba(247,236,210,0.95)';
    g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 12); g.fill();
    g.strokeStyle = '#8a6a42'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#3a2a18'; g.textAlign = 'center';
    g.font = 'bold 25px Georgia, serif';
    g.fillText(String(gift.name ?? 'a gift').slice(0, 22), w / 2, 32);
    g.font = '20px Georgia, serif'; g.fillStyle = '#6a5232';
    g.fillText(`from ${String(gift.from ?? 'a visitor').slice(0, 20)}`, w / 2, 58);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  // local scale; the gift group is scaled 1.35, and update() re-sizes
  // the card by camera distance every frame (giftLabelSize) so it
  // never fills the view up close
  const s = giftLabelSize(3);
  sprite.scale.set(s.w / 1.35, s.h / 1.35, 1);
  sprite.position.y = 0.85;
  sprite.userData.giftLabel = true;
  return sprite;
}

const SLOTS = {
  workshop: [[-4.05, 0, -2.9], [-0.9, 0, -3.9], [-4.1, 0, -1.2], [-0.95, 0, -6.0 + 3.6]],
  garden: [[10.4, 0, 1.9], [3.0, 0, 3.9], [10.8, 0, -4.4], [7.4, 0, -6.0]],
  park: [[13.6, 0, 5.4], [20.8, 0, -4.9], [12.0, 0, -0.6], [23.4, 0, 3.4]],
};

// Textures that outlive any one belongings rebuild: the kit's shared
// surfaces, the glow sprite art, and (added lazily below) the dust-puff
// art. Disposing one of these would blank the static world, so the
// rebuild disposal guards them by identity.
const SHARED_TEXTURES = new Set([...Object.values(TEX), glowTexture]);

// H12: material.dispose() does NOT free its maps — every rebuild used
// to leak the per-build canvas textures (gift labels/art, collection
// art, dial faces) on the GPU for the life of the page. Dispose the
// maps of owned materials too: meshes flagged ownMaterial (the
// builders' convention for per-build materials) and sprites (gift
// labels, glows, puffs), guarding shared textures by identity and
// de-duping so a texture shared inside the subtree frees once.
// Memoised builder art (craft labels, coin/dial faces) on an owned
// mesh may be disposed here; THREE re-uploads a canvas texture on
// next use, so that costs one re-upload, never a blank surface.
export function disposeBelongings(root, sharedTextures = SHARED_TEXTURES) {
  const slots = ['map', 'alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap',
    'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap', 'specularMap',
    'gradientMap', 'matcap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap',
    'sheenColorMap', 'sheenRoughnessMap', 'specularColorMap', 'specularIntensityMap',
    'transmissionMap', 'thicknessMap', 'iridescenceMap', 'iridescenceThicknessMap', 'anisotropyMap'];
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const freeTexture = (tex) => {
    if (!tex?.isTexture || sharedTextures.has(tex) || textures.has(tex)) return;
    textures.add(tex);
    tex.dispose();
  };
  root.traverse((o) => {
    // geometries here are made per object; shared materials are left alone
    if ((o.isMesh || o.isInstancedMesh) && o.geometry && !geometries.has(o.geometry)) {
      geometries.add(o.geometry);
      o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose?.();
    }
    if (!o.material || !(o.userData?.ownMaterial || o.isSprite)) return;
    for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!material || materials.has(material)) continue;
      materials.add(material);
      for (const slot of slots) freeTexture(material[slot]);
      if (material.uniforms) for (const uniform of Object.values(material.uniforms)) freeTexture(uniform?.value);
      material.dispose();
    }
  });
  root.clear();
}

const dispose = disposeBelongings;

// H12 diff key for one belongings section: identical slice, identical
// key, no rebuild. Returns null when the slice cannot be keyed, which
// the caller treats as "always rebuild" rather than risk stale props.
export function belongingsSectionKey(value) {
  try {
    return JSON.stringify(value) ?? 'undefined';
  } catch {
    return null;
  }
}

export function makeBelongings(scene) {
  const books = group(scene);
  const inventions = group(scene);
  const finds = group(scene);
  const plants = group(scene);
  const built = group(scene);
  const gifts = group(scene);
  const benchWork = group(scene); // the workpiece on his bench while he tinkers
  benchWork.visible = false;
  const renoWork = group(scene); // the timber on the reno sawhorse while he works it
  renoWork.visible = false;
  let reno = null; // { contact, hold, strokeDir, tool, puff, baseY }
  let swayers = [];
  let hubs = [];
  let work = null; // { contact, tool, fitting, fittingY, puff, baseY }
  buildCabinet(scene);
  // H12: sections rebuild only when their slice of the world changes
  // (see set()), so click targets and spinners are kept per section —
  // a skipped section keeps its entries instead of losing them to a
  // blanket reset, and a rebuilt section replaces only its own.
  let spinners = [];
  const spinnersBySection = {};
  let giftLabels = [];
  let clickable = [];
  const clickableBySection = {};
  const sectionKeys = {};
  let currentSection = null;
  const tag = (object, info) => {
    object.userData.info = info;
    (clickableBySection[currentSection] ??= []).push(object);
  };
  const addSpinners = (list) => {
    (spinnersBySection[currentSection] ??= []).push(...list);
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
    const info = (item) => ({ kind: item.progress >= 100 ? 'Creation' : `Creation, ${item.progress}% built`, title: item.name, body: item.description, extra: item.inspiredBy?.length ? `Made from: ${item.inspiredBy.join(', ')}` : undefined });
    // full-size pieces stand where he built them
    const used = { workshop: [], garden: [], park: [] };
    for (const item of list) used[item.zone]?.push(item);
    for (const [zone, items] of Object.entries(used)) {
      items.slice(-SLOTS[zone].length).forEach((item, n) => {
        const built = buildInvention(inventions, item, { pos: SLOTS[zone][n] });
        addSpinners(built.spinners);
        tag(built.root, info(item));
      });
    }
    // every one of them also has a small maquette in the collector's cabinet
    const shelved = list.slice(-12).reverse(); // newest first, at eye level
    shelved.forEach((item, i) => {
      const tier = i < 6 ? 1 : 2;
      const col = i % 6;
      const built = buildInvention(inventions, item, { scale: 0.64, pos: [CABINET.x - 1.75 + col * 0.7, SHELF_Y[tier], CABINET.z + 0.02] });
      addSpinners(built.spinners);
      tag(built.root, info(item));
    });
    if (shelved.length <= 6) shelfDecor(inventions);
  }

  // until the top shelf fills with his work: a few old books and a brass hourglass
  function shelfDecor(parent) {
    const y = SHELF_Y[2];
    const g = group(parent, [CABINET.x, y, CABINET.z + 0.02]);
    [[-1.7, 0.2, 0.3, 0.05], [-1.7, 0.14, 0.27, 0.2], [-1.68, 0.11, 0.25, -0.1]].forEach(([x, h, w, ry], i) => {
      rbox(g, w, h, 0.2, std([0x6d3326, 0x38432f, 0x5b2430][i], { map: TEX.spine, rough: 0.7 }), [x, 0.06 + [0, 0.2, 0.34][i] + h / 2 - 0.05, 0], [0, ry, 0], 0.015);
    });
    const brass = MAT.brass;
    const hg = group(g, [1.65, 0, 0]);
    for (const yy of [0.02, 0.5]) cyl(hg, 0.12, 0.12, 0.04, brass, [0, yy, 0]);
    for (const a of [0, 2.1, 4.2]) cyl(hg, 0.012, 0.012, 0.48, brass, [Math.cos(a) * 0.1, 0.26, Math.sin(a) * 0.1], undefined, 6);
    cyl(hg, 0.09, 0.012, 0.2, std(0xd8ecf0, { rough: 0.05, opacity: 0.4, transparent: true }), [0, 0.38, 0]);
    cyl(hg, 0.012, 0.09, 0.2, std(0xd8ecf0, { rough: 0.05, opacity: 0.4, transparent: true }), [0, 0.14, 0]);
    cyl(hg, 0.07, 0.01, 0.12, std(0xe0c080, { rough: 0.9 }), [0, 0.13, 0]);
  }

  function setFinds(list) {
    dispose(finds);
    // treasures sit in specimen dishes along the bottom shelf of the cabinet, newest at the front
    list.slice(-16).reverse().forEach((find, i) => {
      const front = i < 8;
      const col = i % 8;
      const x = CABINET.x - 1.75 + col * 0.5 + (front ? 0 : 0.25);
      const g = makeFind(finds, find, [x, SHELF_Y[0] + (front ? 0 : 0.1), CABINET.z + (front ? 0.1 : -0.12)], i + 1);
      g.scale.setScalar(0.85);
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

  // what the shops have added to his life: a sketchbook on his table, a
  // bookmark by his chair, labels in the bed, supplies by the bench
  const shopping = group(scene);
  function setShopping(world) {
    dispose(shopping);
    if (world.sketchbook) {
      const sb = group(shopping, [-11.15, 1.0, -3.55], 0.4);
      rbox(sb, 0.3, 0.035, 0.4, std(0xe8dcc0, { map: TEX.page, rough: 0.85 }), [0, 0.02, 0], [0, 0, 0], 0.01);
      box(sb, 0.3, 0.038, 0.06, std(0x5b2430, { rough: 0.7 }), [0, 0.02, -0.16]);
      cyl(sb, 0.006, 0.006, 0.24, std(0xd9a83a, { rough: 0.6 }), [0.22, 0.01, 0.06], [0, 0, Math.PI / 2], 6);
      tag(sb, { kind: 'Sketchbook', title: 'His sketchbook', body: `${world.sketches ?? 0} sketches so far, bought at Ink & Paper.` });
    }
    if (world.bookmark) {
      const bm = group(shopping, [-30.35, 0.92, -3.05], 0.7);
      box(bm, 0.035, 0.005, 0.24, std(0xb03a2e, { rough: 0.7 }), [0, 0, 0]);
      add(bm, new THREE.ConeGeometry(0.016, 0.05, 8), std(0xd9b24c, { rough: 0.5 }), [0, 0, 0.14], [Math.PI / 2, 0, 0]);
      tag(bm, { kind: 'Bookmark', title: 'His ribbon bookmark', body: 'Bought at Ink & Paper. He is very proud of it.' });
    }
    const labels = world.supplies?.labels ?? 0;
    if (labels > 0) {
      (world.plants ?? []).filter((p) => p.place === 'bed').slice(-8).slice(0, labels * 2).forEach((item, i) => {
        const x = 4.4 + (i % 4) * 1.25;
        const z = -2.35 + Math.floor(i / 4) * 1.7;
        const lab = group(shopping, [x + 0.22, 0.28, z + 0.12], 0.4);
        cyl(lab, 0.006, 0.006, 0.22, MAT.wood, [0, 0.08, 0], [0.15, 0, 0], 5);
        box(lab, 0.09, 0.055, 0.005, std(0xf3ead8, { rough: 0.9 }), [0, 0.2, 0.01], [0.15, 0, 0]);
      });
    }
    const s = world.supplies ?? {};
    if ((s.plank ?? 0) > 0 || (s.paint ?? 0) > 0 || (s.nails ?? 0) > 0) {
      const crate = group(shopping, [-1.15, 0, -3.15], 0.3);
      for (let i = 0; i < Math.min(s.plank ?? 0, 4); i += 1) rbox(crate, 0.62, 0.035, 0.14, MAT.planks, [0, 0.02 + i * 0.037, (i % 2) * 0.02], [0, (i - 1) * 0.05, 0], 0.008);
      if ((s.paint ?? 0) > 0) {
        cyl(crate, 0.055, 0.055, 0.09, MAT.tin, [0.42, 0.045, 0.1], undefined, 12);
        cyl(crate, 0.057, 0.057, 0.015, std(0xb03a2e, { rough: 0.4 }), [0.42, 0.095, 0.1], undefined, 12);
      }
      if ((s.nails ?? 0) > 0) cyl(crate, 0.045, 0.04, 0.06, MAT.tin, [-0.42, 0.03, 0.12], undefined, 12);
      const held = Object.entries(s).filter(([, n]) => n > 0).map(([id, n]) => `${id} x${n}`).join(', ');
      tag(crate, { kind: 'Supplies', title: 'Shop supplies by the bench', body: held });
    }
  }

  function setStructures(list, projects = []) {
    dispose(built);
    hubs = [];
    for (const item of list) {
      const g = buildStructure(built, item);
      if (!g) continue;
      hubs.push(...(g.userData.spinners ?? []));
      tag(g, { kind: 'Built by him', title: item.name, body: item.why, extra: `Finished ${new Date(item.at).toLocaleDateString()}` });
    }
    // and the ones still going up: partial builds at their sites, growing
    // with progress, dressed like work is happening
    for (const p of projects.filter((x) => !x.doneAt)) {
      const g = buildStructurePartial(built, { kind: p.builds, name: p.name }, (p.progress ?? 0) / 100);
      if (!g) continue;
      tag(g, { kind: `Building, ${p.progress}%`, title: p.name, body: p.why, extra: p.note });
    }
  }

  // The workpiece on the bench while he tinkers: the project his activity
  // names, the creation he is fitting together, or the project furthest
  // along (selection lives in benchWorkFor, shared with the tests). The
  // contact and hold points come from the piece's own geometry — its spec
  // for staged projects, its measured bounds otherwise — so the tool and
  // the holding hand land on the mesh that is actually drawn.
  // bounds of a subtree in the holder's own coordinates, so contact math
  // and the holder transform stay in one frame
  function localBounds(root, holder) {
    holder.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(holder.matrixWorld).invert();
    const box3 = new THREE.Box3();
    const v = new THREE.Vector3();
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
        v.set(x, y, z).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        box3.expandByPoint(v);
      }
    });
    return { min: box3.min.toArray(), max: box3.max.toArray() };
  }

  // per-mesh bounds in holder coordinates, for surface contact picking.
  // The contact-shade plane and the hovering fitting part are not work
  // surfaces: the shade once widened the bounds past the piece's front
  // face and floated the toolbox contact in air (bench round 4).
  function localBoxes(root, holder, exclude = null) {
    holder.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(holder.matrixWorld).invert();
    const boxes = [];
    const v = new THREE.Vector3();
    root.traverse((o) => {
      if (!o.isMesh || o === exclude) return;
      if (o.geometry?.type === 'PlaneGeometry' && o.material?.isMeshBasicMaterial) return;
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      const box3 = new THREE.Box3();
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
        v.set(x, y, z).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        box3.expandByPoint(v);
      }
      if (!box3.isEmpty()) boxes.push({ min: box3.min.toArray(), max: box3.max.toArray() });
    });
    return boxes;
  }

  // contact + hold on the piece's real top surface; the bounds-corner
  // fallback only when no surface sample lands
  function surfaceContact(root, holder, exclude = null) {
    const picked = surfaceContactFromBoxes(localBoxes(root, holder, exclude));
    return picked ?? contactFromBounds(localBounds(root, holder));
  }

  // real surface points over a workpiece: rays cast straight down on a
  // grid, keeping the hits that struck top-facing geometry. A bounding
  // box's top is a surface only for boxes — the lamp's identity shade
  // is a cone, and the box picker put the contact in air above its
  // slope (bench round 5). Ray hits are on the rendered mesh by
  // construction, whatever shape it is.
  const raycaster = new THREE.Raycaster();
  function surfaceHits(root, holder, exclude = null) {
    const bounds = localBounds(root, holder);
    if (!Number.isFinite(bounds.min[0])) return [];
    holder.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(holder.matrixWorld).invert();
    const meshes = [];
    root.traverse((o) => {
      if (!o.isMesh || o === exclude) return;
      if (o.geometry?.type === 'PlaneGeometry' && o.material?.isMeshBasicMaterial) return;
      meshes.push(o);
    });
    if (!meshes.length) return [];
    const hits = [];
    const N = 11;
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3(0, -1, 0);
    const normal = new THREE.Vector3();
    for (let i = 0; i < N; i += 1) {
      for (let j = 0; j < N; j += 1) {
        const lx = bounds.min[0] + ((bounds.max[0] - bounds.min[0]) * i) / (N - 1);
        const lz = bounds.min[2] + ((bounds.max[2] - bounds.min[2]) * j) / (N - 1);
        origin.set(lx, bounds.max[1] + 0.6, lz).applyMatrix4(holder.matrixWorld);
        raycaster.set(origin, dir);
        raycaster.far = 2.5;
        const hit = raycaster.intersectObjects(meshes, false)[0];
        if (!hit?.face) continue;
        normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        if (normal.y < 0.3) continue;
        const p = hit.point.clone().applyMatrix4(inv);
        hits.push({ x: p.x, y: p.y, z: p.z });
      }
    }
    return hits;
  }

  // why the bench has no work, for the debug overlay's reason code
  let workError = null;

  function setBenchWork(world) {
    dispose(benchWork);
    work = null;
    workError = null;
    const chosen = benchWorkFor(world);
    if (!chosen) return;
    const holder = group(benchWork, BENCH_POS, BENCH_RY);
    // the workpiece rocks and bounces around its own base while he works
    // it; the rock group pivots there. (Rotating benchWork itself pivoted
    // at the world origin and swung the piece ~0.09 off the contact —
    // bench round 4.)
    const rock = group(holder);
    let tool = chosen.tool;
    let fitting = null;
    let contactLocal;
    let holdLocal;
    let strokeLocal = [1, 0, 0];
    let strokeAmp = null;
    try {
      if (chosen.source === 'creation') {
        const invention = chosen.item;
        const builtInv = buildInvention(rock, invention, { bench: true, scale: 0.55 });
        addSpinners(builtInv.spinners);
        fitting = builtInv.fitting;
        const pieceHits = surfaceHits(builtInv.root, holder, fitting);
        const fitPick = fitting ? pickFittingContact(surfaceHits(fitting, holder), pieceHits) : null;
        const picked = fitPick ?? pickSurfaceContact(pieceHits) ?? surfaceContact(builtInv.root, holder, fitting);
        ({ contact: contactLocal, hold: holdLocal, strokeDir: strokeLocal } = picked);
        strokeAmp = picked.strokeAmp ?? null;
        if (picked.tool) tool = picked.tool;
        tag(holder, { kind: `Creation, ${invention.progress}% built`, title: invention.name, body: invention.description });
      } else {
        const project = chosen.item;
        const spec = buildBenchProject(rock, project.builds, (project.progress ?? 0) / 100);
        if (spec) {
          contactLocal = spec.contact;
          holdLocal = spec.hold;
          strokeLocal = spec.strokeDir;
        } else {
          // kinds without a bench spec: build the partial, scale it to bench
          // height from its measured bounds, and work on its front-top edge
          const g = buildStructurePartial(rock, { kind: project.builds, name: project.name }, (project.progress ?? 0) / 100, { pos: [0, 0, 0], ry: 0, scale: 1 });
          if (!g) throw new Error('no bench partial');
          const b = localBounds(g, holder);
          const h = Math.max(0.05, b.max[1] - b.min[1]);
          const s = Math.min(0.8, Math.max(0.08, 0.45 / h));
          g.scale.setScalar(s);
          g.position.y = -b.min[1] * s;
          const picked = pickSurfaceContact(surfaceHits(g, holder)) ?? surfaceContact(g, holder);
          ({ contact: contactLocal, hold: holdLocal, strokeDir: strokeLocal } = picked);
          strokeAmp = picked.strokeAmp ?? null;
        }
        tag(holder, { kind: `Building, ${project.progress}%`, title: project.name, body: project.why, extra: project.note });
      }
    } catch (error) {
      // a workpiece on the bench must always yield work: fall back to
      // contact math from the part list alone, with a plain block
      // standing in for the piece if the real build died midway
      workError = String(error?.message ?? error).slice(0, 60);
      const boxes = chosen.source === 'creation' ? creationPartBoxes(chosen.item) : [];
      const picked = surfaceContactFromBoxes(boxes)
        ?? contactFromBounds(boxes.length
          ? { min: [Math.min(...boxes.map((b) => b.min[0])), Math.min(...boxes.map((b) => b.min[1])), Math.min(...boxes.map((b) => b.min[2]))], max: [Math.max(...boxes.map((b) => b.max[0])), Math.max(...boxes.map((b) => b.max[1])), Math.max(...boxes.map((b) => b.max[2]))] }
          : { min: [-0.15, 0, -0.1], max: [0.15, 0.25, 0.1] });
      ({ contact: contactLocal, hold: holdLocal, strokeDir: strokeLocal } = picked);
      if (!rock.children.length) {
        const b = boxes.length ? picked : null;
        box(rock, 0.3, 0.25, 0.2, MAT.wood, [0, 0.125, 0]);
        void b;
      }
    }
    try { buildBenchDressing(holder); } catch { /* dressing is cosmetic; work stands */ }
    const contact = new THREE.Vector3(...benchLocalToWorld(contactLocal));
    const hold = new THREE.Vector3(...benchLocalToWorld(holdLocal));
    // a little dust puff where the tool lands
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, opacity: 0, depthWrite: false }));
    puff.position.copy(contact).add(new THREE.Vector3(0, 0.03, 0));
    puff.scale.setScalar(0.06);
    benchWork.add(puff);
    work = { contact, hold, strokeDir: benchDirToWorld(strokeLocal), strokeAmp, tool, source: chosen.source, rock, fitting, fittingY: fitting ? fitting.position.y : 0, puff, baseY: BENCH_POS[1] };
    benchWork.visible = false;
  }

  let puffTex = null;
  function puffTexture() {
    if (puffTex) return puffTex;
    puffTex = canvasTexture(64, 64, (c, w, h) => {
      const grad = c.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(240,230,210,.9)');
      grad.addColorStop(1, 'rgba(240,230,210,0)');
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
    });
    SHARED_TEXTURES.add(puffTex); // reused by every puff; never freed on rebuild
    return puffTex;
  }

  function workInfo() {
    return work ? { kind: 'bench', source: work.source, contact: work.contact, hold: work.hold, strokeDir: work.strokeDir, strokeAmp: work.strokeAmp, tool: work.tool, benchY: work.baseY } : null;
  }

  // for the debug overlay's reason code: is there work, and if the
  // build failed, what said so
  function workState() {
    return { hasWork: Boolean(work), source: work?.source ?? null, error: workError };
  }

  // the timber across the reno sawhorse, present while the
  // renovation runs: his chisel (or saw, hammer, brush) lands on
  // it, his other hand holds it — the bench contract, at the stand
  function setRenoWork(world) {
    dispose(renoWork);
    reno = null;
    const r = world?.reno;
    if (!r || r.doneAt || r.stage < 1 || r.stage > 7) return;
    const timber = box(renoWork, RENO_STAND.size[0], RENO_STAND.size[1], RENO_STAND.size[2],
      std(0xc9a06b, { map: TEX.wood, rough: 0.85 }), RENO_STAND.pos);
    box(renoWork, RENO_STAND.size[0] * 0.96, 0.012, RENO_STAND.size[2] * 0.8,
      std(0xdcbc86, { map: TEX.wood, rough: 0.9 }), [RENO_STAND.pos[0], RENO_STAND.topY - 0.004, RENO_STAND.pos[2]]);
    const contact = new THREE.Vector3(...RENO_STAND.contact);
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, opacity: 0, depthWrite: false }));
    puff.position.copy(contact).add(new THREE.Vector3(0, 0.03, 0));
    puff.scale.setScalar(0.06);
    renoWork.add(puff);
    reno = {
      contact,
      hold: new THREE.Vector3(...RENO_STAND.hold),
      strokeDir: RENO_STAND.strokeDir,
      tool: toolForReno(world?.now?.activity, r.stage),
      puff,
      baseY: RENO_STAND.topY,
      timber,
    };
    renoWork.visible = false;
  }

  function renoWorkInfo() {
    return reno ? { kind: 'reno', contact: reno.contact, hold: reno.hold, strokeDir: reno.strokeDir, tool: reno.tool, benchY: reno.baseY } : null;
  }

  function setGifts(list) {
    dispose(gifts);
    swayers = [];
    giftLabels = [];
    list.slice(-12).forEach((gift, i) => {
      const spot = GIFT_SPOTS[i % GIFT_SPOTS.length];
      const round = Math.floor(i / GIFT_SPOTS.length);
      const g = buildGift(gifts, gift, i + 11);
      g.scale.setScalar(1.35); // bigger, easier to spot at eye level
      g.position.set(spot.pos[0] + round * 0.55, spot.pos[1], spot.pos[2] + round * 0.35);
      g.rotation.y = (i * 0.7) % (Math.PI * 2);
      const label = giftLabel(gift);
      g.add(label);
      giftLabels.push(label);
      const kind = giftRenderKind(gift);
      if (kind === 'teddy' || kind === 'critter') swayers.push(g);
      g.traverse((o) => { if (o.name === 'giftSpinner') addSpinners([o]); });
      tag(g, { kind: 'Gift', title: gift.name, body: `A real ${giftKindLabel(gift)} · left by ${gift.from} · ${spot.place}${gift.uses ? ` · used ${gift.uses}x` : ''}`, extra: gift.note });
    });
  }

  // H12: rebuild a section only when its slice of the world changed.
  // A fresh poll (weather drift, a new thought) used to rebuild every
  // shelf, leaking textures and hitching; now unchanged sections keep
  // their meshes, click targets and spinners untouched. The key is
  // recorded only on success, so a failed section retries next poll.
  function runSection(name, slice, build, onError) {
    const key = belongingsSectionKey(slice);
    if (key !== null && sectionKeys[name] === key) return;
    clickableBySection[name] = [];
    spinnersBySection[name] = [];
    currentSection = name;
    try {
      build();
      if (key !== null) sectionKeys[name] = key;
    } catch (error) {
      onError?.(error);
    } finally {
      currentSection = null;
    }
  }

  function set(world) {
    // work first, each guarded: a cosmetic build failure must never
    // starve the bench of its workpiece (bench round 5)
    runSection('bench',
      [world.now?.activity, world.inventions ?? [], world.projects ?? []],
      () => setBenchWork(world),
      (error) => { workError = String(error?.message ?? error).slice(0, 60); });
    runSection('reno',
      [world.reno ?? null, world.now?.activity],
      () => setRenoWork(world)); // reno timber is rebuilt next set on failure
    const guard = (name, slice, build) => runSection(name, slice, build);
    // one shelf failing must not blank the rest (runSection catches)
    guard('structures', [world.structures ?? [], world.projects ?? []],
      () => setStructures(world.structures ?? [], world.projects ?? []));
    guard('books', world.books ?? [], () => setBooks(world.books ?? []));
    guard('inventions', world.inventions ?? [], () => setInventions(world.inventions ?? []));
    guard('finds', world.finds ?? [], () => setFinds(world.finds ?? []));
    guard('plants', world.plants ?? [], () => setPlants(world.plants ?? []));
    guard('gifts', world.gifts ?? [], () => setGifts(world.gifts ?? []));
    guard('shopping',
      [world.sketchbook, world.bookmark, world.sketches, world.supplies ?? null, world.plants ?? []],
      () => setShopping(world));
    clickable = Object.values(clickableBySection).flat();
    spinners = Object.values(spinnersBySection).flat();
  }

  const labelWorld = new THREE.Vector3();
  function update(t, dt, activeWork = null, cameraPos = null) {
    // name cards: cap screen size, fade when close/far (see giftSpots)
    if (cameraPos) {
      for (const label of giftLabels) {
        label.getWorldPosition(labelWorld);
        const d = labelWorld.distanceTo(cameraPos);
        const s = giftLabelSize(d);
        label.scale.set(s.w / 1.35, s.h / 1.35, 1);
        label.material.opacity = s.opacity;
        label.visible = s.opacity > 0.01;
      }
    }
    for (const mesh of spinners) mesh.rotation.y += dt * 1.4;
    for (const hub of hubs) hub.rotation.z -= dt * (1.1 + Math.sin(t * 0.7) * 0.6);
    swayers.forEach((g, i) => { g.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.035; });
    // the bench workpiece: visible while he tinkers, answering the tool.
    // Bounce and dust run on the same workCycle clock as his hands, so the
    // puff lands exactly when the hammer does.
    benchWork.visible = Boolean(activeWork && work && activeWork.kind !== 'reno');
    renoWork.visible = Boolean(activeWork && reno && activeWork.kind === 'reno');
    if (renoWork.visible) {
      const cyc = workCycle(t, activeWork.tool);
      reno.timber.rotation.z = activeWork.tool === 'chisel' || activeWork.tool === 'saw' ? cyc.stroke * 0.15 : 0;
      reno.puff.material.opacity = activeWork.tool === 'hammer' ? cyc.strike * 0.9 : 0.2 * cyc.env + 0.65 * cyc.strike;
      reno.puff.scale.setScalar(0.13 + 0.12 * cyc.strike);
    }
    if (benchWork.visible) {
      const cyc = workCycle(t, activeWork.tool);
      // rock/bounce pivot at the piece's base (work.rock), so the surface
      // stays under the tool instead of swinging around the world origin
      if (activeWork.tool === 'hammer') {
        work.rock.rotation.z = 0;
        work.rock.position.y = cyc.strike * 0.02;
        work.puff.material.opacity = cyc.strike * 0.9;
        work.puff.scale.setScalar(0.16 + (1 - cyc.strike) * 0.24);
      } else if (activeWork.tool === 'saw') {
        // the piece rocks with the stroke and sawdust puffs at each bite
        work.rock.rotation.z = cyc.stroke * 0.3;
        work.rock.position.y = Math.abs(cyc.stroke) * 0.01;
        work.puff.material.opacity = 0.2 * cyc.env + 0.65 * cyc.strike;
        work.puff.scale.setScalar(0.14 + 0.12 * cyc.strike);
      } else if (activeWork.tool === 'brush') {
        work.rock.rotation.z = cyc.sweep * 0.3;
        work.rock.position.y = 0;
        work.puff.material.opacity = 0.3 * cyc.env;
        work.puff.scale.setScalar(0.13);
      } else {
        work.rock.rotation.z = 0;
        work.rock.position.y = 0;
        work.puff.material.opacity = 0.15 * cyc.env;
        work.puff.scale.setScalar(0.1);
      }
      if (work.fitting) {
        work.fitting.material.opacity = 0.2 + 0.13 * (0.5 + 0.5 * Math.sin(t * 4));
        work.fitting.position.y = work.fittingY + Math.sin(t * 2) * 0.008;
      }
    }
  }

  return { set, update, workInfo, workState, renoWorkInfo, get clickable() { return clickable; } };
}

