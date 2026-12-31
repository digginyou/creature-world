// Mabel's Café + The Daily Crumb interiors, and the five named
// keepers behind Winterpeg's counters (Phase 1, Dec 25). town.js
// shells the two buildings (real door/window openings, upper
// storey solid); this furnishes the ground floors to match
// townLifeData's blockers: counter, glass display case of baked
// goods, tables and chairs, menu board, back shelves, warm
// pendant lights. Keepers are simple realistic figures — legs,
// coat, apron, head, hair — standing behind their counters in
// opening hours, with a gentle idle sway. They are built after
// the Low-tier static merge (main.js) so they stay animated and
// can step away when closed.
import { THREE, MAT, TEX, std, add, box, rbox, cyl, ball, torus, group, glow, canvasTexture } from './kit.js?v=20261231b';
import { VENUES, VENUE_IDS, KEEPERS, KEEPER_IDS, keeperOpen, venueFrontZ, venueBackZ, VENUE_FLOOR_Y, SHOP_KEEPER_LOCAL } from './townLifeData.js?v=20261231b';
import { shopLocal, shopFacing } from './shopData.js?v=20261231b';
import { registerSwingDoor } from './doors.js?v=20261231b';

const own = (m) => { m.userData.ownMaterial = true; return m; };

function menuTexture(venue) {
  return canvasTexture(512, 384, (c, w, h) => {
    c.fillStyle = '#2e2a24'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c9a86a'; c.lineWidth = 6; c.strokeRect(12, 12, w - 24, h - 24);
    c.fillStyle = '#f3ead8'; c.textAlign = 'center';
    c.font = 'bold 44px Georgia, serif';
    c.fillText(venue.name, w / 2, 66);
    c.font = '30px Georgia, serif'; c.textAlign = 'left';
    venue.menu.forEach((m, i) => {
      const y = 128 + i * 42;
      c.fillText(m.name.replace(/^an? /, ''), 52, y);
      c.textAlign = 'right'; c.fillText(`${m.price}c`, w - 52, y); c.textAlign = 'left';
    });
  });
}

// the glowing screen of the café's public computer
function screenTexture() {
  return canvasTexture(256, 192, (c, w, h) => {
    c.fillStyle = '#10261f'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#7dffb0'; c.textAlign = 'center';
    c.font = 'bold 24px monospace'; c.fillText('MABEL’S WI-FI', w / 2, 52);
    c.font = '17px monospace'; c.fillText('free for customers', w / 2, 84);
    c.fillText('password: BUN', w / 2, 112);
    c.fillRect(w / 2 - 70, 134, 140, 3);
    c.font = '15px monospace'; c.fillText('type a question_', w / 2, 164);
  });
}

// a baked good that reads at a glance: bun swirl, loaf, muffin
function baked(parent, kind, pos) {
  const g = group(parent, pos);
  if (kind === 'loaf') {
    own(rbox(g, 0.34, 0.16, 0.2, std(0xb57a3e, { map: TEX.plaster, rough: 0.85 }), [0, 0.08, 0], [0, 0.1, 0], 0.06));
    for (const dx of [-0.09, 0, 0.09]) box(g, 0.02, 0.012, 0.14, std(0xe3c493), [dx, 0.165, 0], [0, 0, 0.4]);
  } else if (kind === 'muffin') {
    cyl(g, 0.075, 0.055, 0.07, std(0xe8dcc0, { rough: 0.9 }), [0, 0.035, 0], undefined, 12);
    own(ball(g, 0.075, std(0x9a6a38, { rough: 0.9 }), [0, 0.085, 0], [1, 0.62, 1], 12));
  } else { // cinnamon bun: swirl disc
    cyl(g, 0.09, 0.095, 0.055, std(0xc98d4e, { rough: 0.85 }), [0, 0.028, 0], undefined, 14);
    torus(g, 0.05, 0.014, std(0x7a4a26, { rough: 0.9 }), [0, 0.058, 0], [Math.PI / 2, 0, 0]);
    torus(g, 0.02, 0.011, std(0x7a4a26, { rough: 0.9 }), [0, 0.06, 0], [Math.PI / 2, 0, 0]);
  }
  return g;
}

function chair(parent, x, z, ry) {
  const g = group(parent, [x, VENUE_FLOOR_Y, z], ry);
  rbox(g, 0.44, 0.05, 0.42, MAT.darkWood, [0, 0.46, 0]);
  for (const dx of [-0.18, 0.18]) for (const dz of [-0.17, 0.17]) cyl(g, 0.025, 0.02, 0.46, MAT.darkWood, [dx, 0.23, dz], undefined, 8);
  for (const dx of [-0.18, 0.18]) rbox(g, 0.05, 0.52, 0.05, MAT.darkWood, [dx, 0.74, -0.19]);
  rbox(g, 0.42, 0.09, 0.04, MAT.darkWood, [0, 0.94, -0.19]);
  rbox(g, 0.42, 0.07, 0.04, MAT.darkWood, [0, 0.72, -0.19]);
  return g;
}

function buildVenue(scene, anim, id) {
  const v = VENUES[id];
  const g = group(scene);
  const x0 = v.cx - v.w / 2; const x1 = v.cx + v.w / 2;
  const z0 = venueBackZ(id); const z1 = venueFrontZ(id);
  const wallIn = own(std(id === 'cafe' ? 0xe6d3b3 : 0xead9bd, { map: TEX.plaster, rough: 0.95 }));
  // floor + interior wall skins (the shell's outer faces are town.js)
  box(g, v.w, 0.12, v.d, MAT.planks, [v.cx, VENUE_FLOOR_Y - 0.06, v.cz]);
  box(g, v.w, 2.6, 0.06, wallIn, [v.cx, 1.3, z0 + 0.15]);
  box(g, 0.06, 2.6, v.d, wallIn, [x0 + 0.15, 1.3, v.cz]);
  box(g, 0.06, 2.6, v.d, wallIn, [x1 - 0.15, 1.3, v.cz]);
  box(g, v.w, 0.08, v.d, own(std(0xd8c9a8, { map: TEX.planks, rough: 0.95 })), [v.cx, 2.62, v.cz]); // ceiling
  // door standing ajar on its hinge, OPEN sign in the glass
  const hinge = group(g, [v.doorX - 0.5, 0, z1]);
  // swinging door (Dec 29): front faces +z, panel runs +x from the
  // hinge, so an outside approach swings it inward positively
  registerSwingDoor(anim, { id, hinge, center: [v.doorX, z1], normal: [0, 1], outsideSign: 1 });
  const door = group(hinge, [0.5, 0, 0]);
  const doorMat = own(std(id === 'cafe' ? 0x6e3b3b : 0x39505e, { map: TEX.wood, rough: 0.7 }));
  rbox(door, 1.0, 0.85, 0.06, doorMat, [0, 0.55, 0]);
  for (const dx of [-0.46, 0.46]) rbox(door, 0.08, 1.05, 0.06, doorMat, [dx, 1.5, 0]);
  rbox(door, 1.0, 0.1, 0.06, doorMat, [0, 2.0, 0]);
  own(box(door, 0.84, 0.95, 0.02, MAT.glass, [0, 1.5, 0]));
  ball(door, 0.04, MAT.brass, [0.38, 1.02, 0.06]);
  // counter with display case of baked goods in front of it
  const c = v.counter;
  const cw = c.x1 - c.x0; const ccx = (c.x0 + c.x1) / 2;
  rbox(g, cw, 1.02, c.z1 - c.z0, own(std(0x6e4a32, { map: TEX.wood, rough: 0.7 })), [ccx, 0.51, (c.z0 + c.z1) / 2]);
  rbox(g, cw + 0.16, 0.06, c.z1 - c.z0 + 0.16, MAT.planks, [ccx, 1.05, (c.z0 + c.z1) / 2]);
  // till + bell + mug stack on the counter
  rbox(g, 0.42, 0.34, 0.38, MAT.iron, [c.x1 - 0.35, 1.25, (c.z0 + c.z1) / 2]);
  ball(g, 0.045, MAT.brass, [ccx - 0.7, 1.1, (c.z0 + c.z1) / 2], [1, 0.6, 1], 12);
  for (let i = 0; i < 3; i += 1) cyl(g, 0.05, 0.04, 0.08, std(0xf3ead8, { rough: 0.4 }), [c.x0 + 0.3, 1.12 + i * 0.075, (c.z0 + c.z1) / 2], undefined, 12);
  const caseZ = c.z1 + 0.28;
  rbox(g, cw - 0.3, 0.5, 0.55, own(std(0x5e4030, { map: TEX.wood, rough: 0.7 })), [ccx, 0.37, caseZ]);
  own(box(g, cw - 0.34, 0.42, 0.02, MAT.glass, [ccx, 0.83, caseZ + 0.27]));
  own(box(g, cw - 0.34, 0.02, 0.54, MAT.glass, [ccx, 1.05, caseZ]));
  for (const dx of [-(cw / 2 - 0.17), cw / 2 - 0.17]) own(box(g, 0.02, 0.42, 0.54, MAT.glass, [ccx + dx, 0.83, caseZ]));
  const kinds = id === 'cafe' ? ['bun', 'muffin', 'bun', 'loaf', 'bun', 'muffin'] : ['loaf', 'bun', 'loaf', 'muffin', 'bun', 'loaf'];
  kinds.forEach((kind, i) => {
    const bx = c.x0 + 0.45 + i * ((cw - 0.9) / (kinds.length - 1));
    cyl(g, 0.16, 0.13, 0.025, std(0xf3ead8, { rough: 0.35 }), [bx, 0.635, caseZ], undefined, 14);
    baked(g, kind, [bx, 0.65, caseZ]);
    if (i % 2 === 0) baked(g, 'bun', [bx + 0.12, 0.65, caseZ - 0.14]);
  });
  // back shelves: jars, tins, loaves / cups and teapots
  for (const sy of [1.35, 1.8]) {
    rbox(g, v.w - 1.2, 0.05, 0.34, MAT.darkWood, [v.cx, sy, z0 + 0.38]);
    for (let i = 0; i < 7; i += 1) {
      const sx = x0 + 0.8 + i * ((v.w - 1.6) / 6);
      if ((i + (sy > 1.5 ? 1 : 0)) % 3 === 2) baked(g, 'loaf', [sx, sy + 0.03, z0 + 0.38]);
      else {
        cyl(g, 0.09, 0.09, 0.24, MAT.glass, [sx, sy + 0.15, z0 + 0.38], undefined, 12);
        cyl(g, 0.095, 0.095, 0.04, MAT.brass, [sx, sy + 0.29, z0 + 0.38], undefined, 12);
        cyl(g, 0.075, 0.075, 0.16, std([0xc98d4e, 0x8a5a30, 0xe3c493][i % 3], { rough: 0.9 }), [sx, sy + 0.11, z0 + 0.38], undefined, 12);
      }
    }
  }
  // menu board on the back wall, west of the counter
  const menu = add(g, new THREE.PlaneGeometry(1.7, 1.28),
    own(new THREE.MeshStandardMaterial({ map: menuTexture(v), roughness: 0.9 })),
    [x0 + 1.35, 1.72, z0 + 0.2], [0, 0, 0], false);
  menu.receiveShadow = false;
  rbox(g, 1.82, 1.4, 0.05, MAT.darkWood, [x0 + 1.35, 1.72, z0 + 0.16]);
  // tables with chairs, a mug and a small vase on each
  for (const [tx, tz] of v.tables) {
    cyl(g, 0.58, 0.58, 0.05, MAT.planks, [tx, 0.74, tz], undefined, 18);
    cyl(g, 0.05, 0.07, 0.62, MAT.iron, [tx, 0.43, tz], undefined, 10);
    cyl(g, 0.3, 0.34, 0.04, MAT.iron, [tx, 0.14, tz], undefined, 14);
    chair(g, tx, tz + 0.85, Math.PI);
    chair(g, tx - 0.85, tz, Math.PI / 2);
    cyl(g, 0.045, 0.038, 0.075, std(0xb03a2e, { rough: 0.4 }), [tx + 0.22, 0.8, tz + 0.1], undefined, 12);
    cyl(g, 0.035, 0.05, 0.14, std(0x4a7a6e, { rough: 0.5 }), [tx - 0.18, 0.84, tz - 0.12], undefined, 10);
    ball(g, 0.05, std(0xd9534f, { rough: 0.8 }), [tx - 0.18, 0.95, tz - 0.12], undefined, 10);
  }
  // window bench + coat hooks by the door, broom in the corner
  rbox(g, v.windowW - 0.4, 0.09, 0.42, MAT.darkWood, [v.windowCx, 0.48, z1 - 0.42]);
  for (const dx of [-1, 1]) rbox(g, 0.08, 0.36, 0.36, MAT.darkWood, [v.windowCx + dx * (v.windowW / 2 - 0.45), 0.3, z1 - 0.42]);
  for (let i = 0; i < 3; i += 1) ball(g, 0.035, MAT.brass, [x0 + 0.35 + i * 0.3, 1.65, z1 - 0.2], undefined, 8);
  const broom = group(g, [x0 + 0.45, VENUE_FLOOR_Y, z0 + 0.75]);
  broom.rotation.z = 0.16;
  cyl(broom, 0.02, 0.02, 1.35, MAT.wood, [0, 0.85, 0], undefined, 8);
  add(broom, new THREE.ConeGeometry(0.11, 0.34, 10), std(0xc9a86a, { rough: 1 }), [0, 0.17, 0], [Math.PI, 0, 0]);
  // the public computer booth on the west wall: a desk, a chunky monitor facing the room, a keyboard
  if (id === 'cafe') {
    const dx = x0 + 0.6; const dz = 18.0;
    rbox(g, 0.8, 0.06, 1.5, MAT.planks, [dx, 0.76, dz]);
    for (const oz of [-0.65, 0.65]) rbox(g, 0.7, 0.72, 0.06, MAT.darkWood, [dx, 0.4, dz + oz]);
    rbox(g, 0.42, 0.36, 0.46, own(std(0xd9d0bd, { rough: 0.6 })), [dx - 0.1, 0.97, dz]);          // monitor body
    rbox(g, 0.2, 0.12, 0.3, own(std(0xd9d0bd, { rough: 0.6 })), [dx - 0.22, 0.82, dz]);            // its base
    const screen = add(g, new THREE.PlaneGeometry(0.4, 0.3),
      own(new THREE.MeshBasicMaterial({ map: screenTexture() })), [dx + 0.115, 0.99, dz], [0, Math.PI / 2, 0], false);
    screen.castShadow = false;
    rbox(g, 0.16, 0.025, 0.42, own(std(0xc7bfae, { rough: 0.7 })), [dx + 0.22, 0.8, dz]);          // keyboard
    glow(g, 0.7, [dx + 0.3, 0.99, dz], 0x7dffb0, 0.22);
  }
  // warm pendants over counter and tables (light budget culls)
  for (const [lx, lz] of [[ccx, caseZ + 0.4], [v.tables[0][0], v.tables[0][1]]]) {
    cyl(g, 0.012, 0.012, 0.55, MAT.iron, [lx, 2.32, lz], undefined, 6);
    add(g, new THREE.CylinderGeometry(0.07, 0.3, 0.24, 16, 1, true),
      own(std(0x2c4a3e, { rough: 0.4, metal: 0.5, side: THREE.DoubleSide })), [lx, 2.02, lz]);
    const bulb = ball(g, 0.055, new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.8, 1.3) }), [lx, 1.94, lz], undefined, 10);
    bulb.castShadow = false;
    glow(g, 0.85, [lx, 1.94, lz], 0xffb866, 0.4);
    const light = new THREE.PointLight(0xffb45e, 5, 8, 1.8);
    light.position.set(lx, 1.9, lz);
    g.add(light);
    anim.lamps.push({ light, base: 5 });
  }
  g.name = `venue-${id}`;
  return g;
}

export function buildCafeBakery(scene, anim) {
  for (const id of VENUE_IDS) buildVenue(scene, anim, id);
}

// ---- keeper figures --------------------------------------------------------
// Behind-counter spots for the three shops, in shop-local terms
// (counter under the window at local z ~2.0, keeper behind it).


function keeperFigure(keeper) {
  const g = new THREE.Group();
  const coat = own(std(keeper.coat, { map: TEX.weave ?? TEX.plaster, rough: 0.9 }));
  const apron = own(std(keeper.apron, { rough: 0.95 }));
  const skin = own(std(keeper.skin, { rough: 0.65 }));
  const hair = own(std(keeper.hair, { rough: 0.95 }));
  const trousers = own(std(0x3c3630, { rough: 0.95 }));
  // legs + shoes
  for (const dx of [-0.11, 0.11]) {
    cyl(g, 0.075, 0.06, 0.78, trousers, [dx, 0.39, 0], undefined, 10);
    rbox(g, 0.11, 0.07, 0.26, own(std(0x2e2118, { rough: 0.6 })), [dx, 0.035, 0.05]);
  }
  // torso: coat, apron front, collar
  const torso = group(g, [0, 0.78, 0]);
  rbox(torso, 0.46, 0.62, 0.27, coat, [0, 0.31, 0], [0, 0, 0], 0.09);
  rbox(torso, 0.38, 0.55, 0.03, apron, [0, 0.26, 0.145]);
  rbox(torso, 0.4, 0.06, 0.29, apron, [0, 0.52, 0]); // apron strap band
  cyl(torso, 0.09, 0.11, 0.09, coat, [0, 0.65, 0], undefined, 12);
  // arms: sleeves down, forearms forward onto the counter
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = group(torso, [side * 0.27, 0.55, 0]);
    const upper = cyl(shoulder, 0.06, 0.05, 0.34, coat, [side * 0.03, -0.16, 0.02], [0.25, 0, side * 0.12], 10);
    upper.castShadow = true;
    cyl(shoulder, 0.045, 0.04, 0.3, skin, [side * 0.05, -0.38, 0.16], [1.05, 0, side * 0.05], 10);
    ball(shoulder, 0.05, skin, [side * 0.06, -0.44, 0.3], [0.85, 0.6, 1.15], 10);
    arms.push(shoulder);
  }
  // head: face, nose, eyes, hair (bun or cap of hair)
  const head = group(torso, [0, 0.82, 0]);
  ball(head, 0.145, skin, [0, 0.08, 0], [0.92, 1.05, 0.98], 16);
  ball(head, 0.032, skin, [0, 0.05, 0.14], [0.8, 1.1, 0.9], 8);
  for (const dx of [-0.052, 0.052]) ball(head, 0.014, own(std(0x241a12, { rough: 0.4 })), [dx, 0.1, 0.128], undefined, 8);
  const cap = ball(head, 0.152, hair, [0, 0.13, -0.025], [0.96, 0.92, 1.0], 16);
  cap.scale.y = 0.92;
  if (keeper.bun) ball(head, 0.075, hair, [0, 0.24, -0.11], undefined, 12);
  else rbox(head, 0.24, 0.07, 0.05, hair, [0, 0.2, 0.1]); // fringe
  g.userData.parts = { torso, head, arms };
  return g;
}

// Build all five keepers; returns { setHour } so main can step
// them away outside opening hours. Idle sway rides anim.updates.
export function buildKeepers(scene, anim) {
  const figures = {};
  for (const id of KEEPER_IDS) {
    const keeper = KEEPERS[id];
    const fig = keeperFigure(keeper);
    if (keeper.venue) {
      fig.position.set(keeper.at[0], VENUE_FLOOR_Y, keeper.at[1]);
      fig.rotation.y = keeper.face;
    } else {
      const [lx, lz] = SHOP_KEEPER_LOCAL[keeper.shop];
      const [x, z] = shopLocal(keeper.shop, lx, lz);
      fig.position.set(x, 0.22, z);
      fig.rotation.y = shopFacing(keeper.shop, 0, 1);
    }
    fig.name = `keeper-${id}`;
    fig.userData.info = {
      kind: keeper.place, title: keeper.name,
      body: `${keeper.name} keeps ${keeper.place}. Open ${keeper.hours[0]}:00–${keeper.hours[1]}:00.`,
      extra: keeper.greetings[0],
    };
    scene.add(fig);
    figures[id] = fig;
    const phase = KEEPER_IDS.indexOf(id) * 1.7;
    anim.updates.push((t) => {
      if (!fig.visible) return;
      const { torso, head, arms } = fig.userData.parts;
      torso.rotation.z = Math.sin(t * 0.55 + phase) * 0.022;
      torso.position.y = 0.78 + Math.sin(t * 1.1 + phase) * 0.006;
      head.rotation.y = Math.sin(t * 0.32 + phase) * 0.28;
      arms[0].rotation.x = Math.sin(t * 0.8 + phase) * 0.07;
      arms[1].rotation.x = Math.sin(t * 0.8 + phase + 1.4) * 0.07;
    });
  }
  return {
    figures,
    setHour(hour) {
      for (const id of KEEPER_IDS) figures[id].visible = keeperOpen(id, hour);
    },
  };
}

