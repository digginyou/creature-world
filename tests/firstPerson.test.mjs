import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createVisitor, stepVisitor, look, teleport, TELEPORTS, BOUNDS, BODY_R, EYE, zoneAt,
} from '../site/js/firstPerson.js';
import { BUILDINGS } from '../site/js/interiors.js';
import { townLayout, lookoutGround, LOOKOUT, LOOKOUT_DECK, roadRects, townTrees, yardFence } from '../site/js/townLayout.js';
import { SHOP_DIM, SHOPS, SIGN_AT, SIGN_STYLE, signWorld } from '../site/js/shopData.js';

const blockers = BUILDINGS.flatMap((b) => b.blockers);
const walk = (v, input, seconds, boxes = blockers) => {
  for (let t = 0; t < seconds; t += 1 / 60) stepVisitor(v, input, 1 / 60, boxes, 0);
  return v;
};

test('walking is relative to facing: north, east, and strafe', () => {
  const north = walk(createVisitor(0, 10, 0), { forward: 1 }, 2, []);
  assert.ok(north.z < 10 - 4 && Math.abs(north.x) < 0.01, `north: ${north.x}, ${north.z}`);
  const east = walk(createVisitor(0, 10, -Math.PI / 2), { forward: 1 }, 2, []);
  assert.ok(east.x > 4 && Math.abs(east.z - 10) < 0.01, `east: ${east.x}, ${east.z}`);
  const strafe = walk(createVisitor(0, 10, 0), { strafe: 1 }, 2, []);
  assert.ok(strafe.x > 4 && Math.abs(strafe.z - 10) < 0.01, `strafe right facing north goes east: ${strafe.x}, ${strafe.z}`);
  const diag = walk(createVisitor(0, 10, 0), { forward: 1, strafe: 1 }, 2, []);
  const straight = walk(createVisitor(0, 10, 0), { forward: 1 }, 2, []);
  assert.ok(Math.hypot(diag.x, diag.z - 10) <= Math.hypot(straight.x, straight.z - 10) + 0.05, 'diagonals are not faster');
});

test('drag-look turns and pitches, clamped; shift walks faster', () => {
  const v = createVisitor(0, 0, 0);
  look(v, 100, 0);
  assert.ok(v.yaw < -0.2, 'dragging right turns right');
  look(v, 0, -10000);
  assert.ok(v.pitch <= 1.35 && v.pitch > 1.3, 'pitch clamps looking up');
  const slow = walk(createVisitor(0, 10, 0), { forward: 1 }, 3, []);
  const fast = walk(createVisitor(0, 10, 0), { forward: 1, fast: true }, 3, []);
  assert.ok(10 - fast.z > (10 - slow.z) * 1.6, 'shift is meaningfully faster');
});

test('walls stop the visitor and slide instead of sticking', () => {
  const wall = [{ x0: -5, x1: 5, y0: 0, y1: 3, z0: 0, z1: 0.4 }];
  const headOn = walk(createVisitor(0, 3, 0), { forward: 1 }, 3, wall);
  assert.ok(headOn.z >= 0.4 + BODY_R - 0.01, `stopped at the wall face: z=${headOn.z}`);
  // walking diagonally into the wall keeps the sideways motion
  const diag = walk(createVisitor(-3, 3, 0), { forward: 1, strafe: 1 }, 3, wall);
  assert.ok(diag.z >= 0.4 + BODY_R - 0.01 && diag.x > 0.5, `slides east along the wall: ${diag.x}, ${diag.z}`);
  // a header above head height never blocks
  const header = [{ x0: -5, x1: 5, y0: EYE + 0.4, y1: 4, z0: 0, z1: 0.4 }];
  const under = walk(createVisitor(0, 3, 0), { forward: 1 }, 2, header);
  assert.ok(under.z < 0, 'walks under a door header');
});

test('the visitor cannot walk through the shops, cottage walls, or town', () => {
  // straight at Timber & Tack's window wall from Main Street (the
  // door gap is east of the window; the window wall stops him)
  const v = walk(createVisitor(192.5, 26, 0), { forward: 1 }, 4);
  assert.ok(v.z >= 22.4 + BODY_R - 0.02, `stopped at the shopfront: z=${v.z}`);
  // straight at the cottage back wall from inside
  const c = walk(createVisitor(-7, -3, 0), { forward: 1 }, 4);
  assert.ok(c.z >= -7.98 + BODY_R - 0.02 || c.x < -9.4 || c.x > -4.6, `inside stays inside: ${c.x}, ${c.z}`);
  // a Winterpeg building face on Main Street
  const t = walk(createVisitor(44, 30, 0), { forward: 1 }, 4);
  assert.ok(t.z > 20, `town building stops the walk: z=${t.z}`);
});

test('world bounds keep the visitor in the explorable world', () => {
  const v = walk(createVisitor(120, 30, -Math.PI / 2), { forward: 1, fast: true }, 10, []);
  assert.ok(v.x <= BOUNDS.x1, `east bound holds: ${v.x}`);
  const w = walk(createVisitor(-40, 0, Math.PI / 2), { forward: 1, fast: true }, 10, []);
  assert.ok(w.x >= BOUNDS.x0, `west bound holds: ${w.x}`);
});

test('every ?view= teleport lands clear of blockers, facing its place', () => {
  for (const [name, t] of Object.entries(TELEPORTS)) {
    const v = createVisitor();
    const ground = lookoutGround(t.x, t.z) ?? 0;
    assert.ok(teleport(v, name, blockers, ground), `${name} teleports`);
    assert.ok(Math.abs(v.x - t.x) < 0.01 && Math.abs(v.z - t.z) < 0.01,
      `${name} lands at its spawn, not ejected: ${v.x}, ${v.z}`);
    for (const b of blockers) {
      if (b.y1 <= ground + 0.25 || b.y0 >= ground + EYE + 0.05) continue;
      const inside = v.x > b.x0 - BODY_R + 0.01 && v.x < b.x1 + BODY_R - 0.01
        && v.z > b.z0 - BODY_R + 0.01 && v.z < b.z1 + BODY_R - 0.01;
      assert.ok(!inside, `${name} lands inside a blocker at ${v.x.toFixed(2)}, ${v.z.toFixed(2)}`);
    }
    const dx = t.face[0] - v.x;
    const dz = t.face[1] - v.z;
    const dot = (-Math.sin(v.yaw)) * dx + (-Math.cos(v.yaw)) * dz;
    assert.ok(dot > 0, `${name} faces its place`);
  }
});

test('zones follow the visitor for lighting mood', () => {
  assert.equal(zoneAt(-7, -4), 'home');
  assert.equal(zoneAt(134, 44.5), 'library'); // the grand library, centre of town (Dec 24)
  assert.equal(zoneAt(-4, 24), 'park'); // the old clearing is a meadow garden now
  assert.equal(zoneAt(194, 19.6), 'shops'); // inside Timber & Tack
  assert.equal(zoneAt(96, 86), 'shops'); // inside Seed & Soil
  assert.equal(zoneAt(150, 77.4), 'shops'); // inside Ink & Paper
  assert.equal(zoneAt(60, 30), 'town');
  assert.equal(zoneAt(16, 0), 'park');
});

test('the shops stand at town proportions (Dec 23 rescale)', () => {
  // town buildings: 5-9 wide, two storeys 5.6, ridge above that
  assert.ok(SHOP_DIM.w >= 5 && SHOP_DIM.w <= 9, `shop width ${SHOP_DIM.w} in town range`);
  assert.ok(SHOP_DIM.wallTop >= 5.0 && SHOP_DIM.wallTop <= 5.8, `two storeys to the eave: ${SHOP_DIM.wallTop}`);
  assert.ok(SHOP_DIM.ridge >= 6.5 && SHOP_DIM.ridge <= 8.5, `ridge ${SHOP_DIM.ridge}`);
  assert.equal(SHOP_DIM.door.h, 1.9, 'the same 1.9 door as town and cottage');
  // three distinct buildings scattered across town districts
  const centres = Object.values(SHOPS).map((s) => s.at);
  for (let i = 0; i < centres.length; i += 1) {
    for (let j = i + 1; j < centres.length; j += 1) {
      const d = Math.hypot(centres[i][0] - centres[j][0], centres[i][1] - centres[j][1]);
      assert.ok(d >= 40, `shops scattered, not clustered (${d.toFixed(0)} apart)`);
    }
  }
  for (const [id, shop] of Object.entries(SHOPS)) {
    const [sx, sy, sz] = signWorld(id);
    // sign centred over the shopfront, proud of the front wall
    const along = (sx - shop.at[0]) * shop.face[0] + (sz - shop.at[1]) * shop.face[1];
    const across = (sx - shop.at[0]) * shop.face[1] - (sz - shop.at[1]) * shop.face[0];
    assert.ok(Math.abs(across) < 0.01, `${id} sign centred over the shopfront`);
    assert.ok(sy > 3 && sy < SHOP_DIM.ridge, `${id} sign on the building face at ${sy}`);
    assert.ok(along > SHOP_DIM.front - 0.4, `${id} sign proud of the front wall`);
    assert.ok(SIGN_STYLE.boardW >= 4, 'sign board readable from the street');
    assert.ok(SIGN_AT[id].y - SIGN_STYLE.boardH / 2 > 2.6, `${id} sign clears the shop window`);
  }
});


test('eastTown preset frames east residential houses and yards at portrait aspect', () => {
  const t = TELEPORTS.eastTown;
  const v = createVisitor();
  teleport(v, 'eastTown', blockers, 0);
  assert.ok(Math.abs(v.x - t.x) < 0.01 && Math.abs(v.z - t.z) < 0.01,
    `eastTown spawn is not ejected by a blocker: ${v.x}, ${v.z}`);
  // On the Elm Avenue sidewalk, not in the carriageway or its centre:
  // every road rect clears the visitor's body.
  for (const road of roadRects()) {
    const inside = v.x > road.x0 - BODY_R && v.x < road.x1 + BODY_R
      && v.z > road.z0 - BODY_R && v.z < road.z1 + BODY_R;
    assert.ok(!inside, `eastTown spawn stands in a street at ${v.x}, ${v.z}`);
  }
  const [fx, fz] = [-Math.sin(v.yaw), -Math.cos(v.yaw)];
  // The page camera is 62 degrees vertical (main.js). At phone
  // portrait aspect 0.46 the horizontal half-angle is only
  // atan(tan(31deg) * 0.46) = 15.45 degrees — the old ~55 degree
  // half-cone test passed a spawn that framed no houses on a phone.
  const portraitHalf = Math.atan(Math.tan((62 / 2) * Math.PI / 180) * 0.46);
  const inPortraitCone = (x, z, maxDist) => {
    const dx = x - t.x; const dz = z - t.z;
    const d = Math.hypot(dx, dz);
    return d >= 10 && d <= maxDist
      && Math.acos((dx * fx + dz * fz) / d) <= portraitHalf;
  };
  const yardHouses = townLayout().filter((b) => b.house && b.yard);
  const framed = yardHouses.filter((b) => inPortraitCone(b.cx, b.cz, 55));
  const near = yardHouses.filter((b) => inPortraitCone(b.cx, b.cz, 45));
  assert.ok(framed.length >= 3,
    `eastTown frames ${framed.length} yard houses in the portrait cone`);
  assert.ok(near.length >= 3,
    `eastTown frames ${near.length} yard houses within 45 m at portrait aspect`);
  // Their front fence lines (the yards themselves) are in frame too.
  const fences = yardHouses
    .map((b) => yardFence(b))
    .filter((f) => f && inPortraitCone((f.x0 + f.x1) / 2, f.z, 55));
  assert.ok(fences.length >= 3,
    `eastTown frames ${fences.length} yard fence lines in the portrait cone`);
});

test('lookout preset stands on the deck facing back over town', () => {
  const t = TELEPORTS.lookout;
  assert.equal(lookoutGround(t.x, t.z), LOOKOUT_DECK.top, 'spawn ground is the deck top');
  assert.ok(Math.abs(t.x - LOOKOUT.x) <= LOOKOUT_DECK.half
    && Math.abs(t.z - LOOKOUT.z) <= LOOKOUT_DECK.half, 'spawn is on the deck');
  const v = createVisitor();
  teleport(v, 'lookout', blockers, lookoutGround(t.x, t.z));
  assert.ok(Math.abs(v.x - t.x) < 0.01, 'platform box does not eject the deck spawn');
  const [fx] = [-Math.sin(v.yaw), -Math.cos(v.yaw)];
  assert.ok(fx < -0.5, `faces west back over town: fx=${fx.toFixed(2)}`);
  // stairs ramp down westward; off the timber is null
  const mid = lookoutGround(242.3, LOOKOUT.z);
  assert.ok(mid > 1 && mid < LOOKOUT_DECK.top, `stair ramp height ${mid}`);
  assert.equal(lookoutGround(LOOKOUT.x, LOOKOUT.z + 10), null);
  // railing stops a deck walker at the east edge
  const w = createVisitor(t.x, t.z, -Math.PI / 2); // facing east
  for (let i = 0; i < 180; i += 1) stepVisitor(w, { forward: 1 }, 1 / 60, blockers, LOOKOUT_DECK.top);
  assert.ok(w.x < LOOKOUT.x + LOOKOUT_DECK.half, `railing holds: x=${w.x.toFixed(2)}`);
});

test('east-end street pines are canopy-clear of Main Street', () => {
  const main = roadRects()[0];
  for (const t of townTrees().filter((t) => t.x > 230 && Math.abs(t.z - 30) < 10)) {
    const dz = Math.max(main.z0 - t.z, 0, t.z - main.z1);
    assert.ok(dz > t.r, `pine at ${t.x.toFixed(1)},${t.z} canopy clears carriageway`);
  }
});
