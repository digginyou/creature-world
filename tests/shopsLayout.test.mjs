import test from 'node:test';
import assert from 'node:assert/strict';
import { SPOTS, NODES, EDGES, route } from '../site/js/nav.js';
import {
  SHOPS, SHOP_IDS, SHOP_DIM, TRAIL, nearTrail, inShops, inShopView,
  shopSpotPos, shopDoor, inShopInterior, shopBlockers,
  interiorItemCount, INTERIOR_DISPLAY, GOODS, signWorld, SIGN_STYLE,
} from '../site/js/shopData.js';
import { mainSpotFor } from '../site/js/poseLogic.js';
import { roadRects, townLayout } from '../site/js/townLayout.js';
import { createVisitor, stepVisitor, BODY_R } from '../site/js/firstPerson.js';
import { BUILDINGS } from '../site/js/interiors.js';

const blockers = BUILDINGS.flatMap((b) => b.blockers);

// ---- the walk into town ------------------------------------------------------

test('the shops are reached by the trail, the clearing garden and the road', () => {
  for (const node of ['timberIn', 'seedIn', 'inkIn']) {
    const r = route('porch', node);
    const order = ['frontYard', 'trailX', 'trailMid', 'trailEnd', 'plaza', 'roadN'];
    let at = -1;
    for (const n of order) {
      const i = r.indexOf(n);
      assert.ok(i > at, `${n} on the way to ${node}, in order (route: ${r.join(' → ')})`);
      at = i;
    }
    assert.equal(r.at(-1), node);
  }
  const fromLibrary = route('libLoftN', 'inkIn');
  assert.ok(fromLibrary.includes('libStairTop') && fromLibrary.includes('libDoorOut'),
    `library route comes down the grand stair and out the doors (${fromLibrary.join(' → ')})`);
});

test('every spot sits on a real node and every node is reachable', () => {
  for (const [name, spot] of Object.entries(SPOTS)) {
    assert.ok(NODES[spot.node], `${name} uses node ${spot.node}`);
  }
  for (const node of Object.keys(NODES)) {
    const r = route('bedside', node);
    assert.equal(r.at(-1), node, `${node} reachable`);
    for (let i = 1; i < r.length; i += 1) {
      assert.ok(EDGES.some(([a, b]) => (a === r[i - 1] && b === r[i]) || (a === r[i] && b === r[i - 1])),
        `${r[i - 1]} → ${r[i]} is an edge`);
    }
  }
  for (const [a, b] of EDGES) assert.ok(NODES[a] && NODES[b], `edge ${a}-${b} has both ends`);
});

// ---- inside the shops --------------------------------------------------------

test('browse and counter spots stand inside their shop, on the floor', () => {
  const names = { hardware: ['hardwareBrowse', 'hardwareCounter'], garden: ['gardenBrowse', 'gardenCounter'], books: ['bookBrowse', 'bookCounter'] };
  for (const id of SHOP_IDS) {
    for (const kind of ['browse', 'counter']) {
      const [x, z] = shopSpotPos(id, kind);
      assert.ok(inShopInterior(id, x, z), `${id} ${kind} inside the building (${x}, ${z})`);
    }
    for (const name of names[id]) {
      assert.equal(SPOTS[name].group, 'town', name);
      assert.equal(SPOTS[name].pos[1], 0.22, `${name} stands on the shop floor`);
      const [x, , z] = SPOTS[name].pos;
      assert.ok(inShopInterior(id, x, z), `${name} inside ${id}`);
      for (const b of shopBlockers(id)) {
        if (b.y0 >= 1.9) continue;
        assert.ok(!(x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1), `${name} inside furniture`);
      }
    }
  }
  assert.equal(SPOTS.plaza.group, 'park', 'the old clearing is park now');
  assert.equal(mainSpotFor('shops', 'browsing the shelves', null), 'hardwareBrowse');
  assert.equal(mainSpotFor('shops', 'at the counter', { id: 'books', action: 'buy' }), 'bookCounter');
  assert.equal(mainSpotFor('shops', 'buying seeds', { id: 'garden', action: 'browse' }), 'gardenBrowse');
});

// A straight segment must not cross a solid blocker at body height.
function segmentClear(ax, az, bx, bz, boxes, r = 0.18) {
  const steps = Math.max(8, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1));
  for (let i = 0; i <= steps; i += 1) {
    const x = ax + (bx - ax) * (i / steps);
    const z = az + (bz - az) * (i / steps);
    for (const b of boxes) {
      if (b.y1 <= 0.3 || b.y0 >= 1.9) continue;
      if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return [x, z, b];
    }
  }
  return null;
}

test('his route walks through each door, never through a wall', () => {
  for (const id of SHOP_IDS) {
    const door = shopDoor(id);
    const boxes = shopBlockers(id);
    assert.equal(segmentClear(...door.outside, ...door.inside, boxes), null,
      `${id} door gap clear for his body`);
    for (const kind of ['browse', 'counter']) {
      const [x, z] = shopSpotPos(id, kind);
      const hit = segmentClear(...door.inside, x, z, boxes);
      assert.equal(hit, null, `${id} inside→${kind} crosses furniture at ${hit?.[0]},${hit?.[1]}`);
    }
    const r = route('porch', { hardware: 'timberIn', garden: 'seedIn', books: 'inkIn' }[id]);
    assert.ok(r.at(-2).endsWith('Door'), `${id} route enters through its door node`);
  }
});

test('the visitor can walk in through each door and browse inside', () => {
  for (const id of SHOP_IDS) {
    const door = shopDoor(id);
    const [fx, fz] = SHOPS[id].face;
    const yaw = Math.atan2(fx, fz);
    const v = createVisitor(door.outside[0] + fx * 1.2, door.outside[1] + fz * 1.2, yaw);
    for (let i = 0; i < 60 * 4; i += 1) stepVisitor(v, { forward: 1 }, 1 / 60, blockers);
    assert.ok(inShopInterior(id, v.x, v.z),
      `${id}: visitor walked in (${v.x.toFixed(2)}, ${v.z.toFixed(2)})`);
    // the window wall still stops him
    const wx = SHOPS[id].at[0] + (fx ? 0 : -1.5 * fz);
    const wz = SHOPS[id].at[1] + (fz ? 0 : 1.5);
    const w = createVisitor(wx + fx * 3.4, wz + fz * 3.4, yaw);
    for (let i = 0; i < 60 * 3; i += 1) stepVisitor(w, { forward: 1 }, 1 / 60, blockers);
    assert.ok(!inShopInterior(id, w.x, w.z), `${id}: window wall holds (${w.x.toFixed(2)}, ${w.z.toFixed(2)})`);
  }
});

test('each interior is stocked with many items, including its real goods', () => {
  for (const id of SHOP_IDS) {
    assert.ok(interiorItemCount(id) >= 100, `${id} stocks ${interiorItemCount(id)} display items`);
    const items = INTERIOR_DISPLAY[id].map((d) => d.item);
    assert.ok(new Set(items).size >= 10, `${id} has ${new Set(items).size} kinds of merchandise`);
    for (const [gid, g] of Object.entries(GOODS)) {
      if (g.shop !== id) continue;
      assert.ok(INTERIOR_DISPLAY[id].some((d) => d.goods === gid),
        `${id} displays its ${gid} for sale`);
    }
  }
});

// ---- placement in town -------------------------------------------------------

test('the three shops stand scattered in town, clear of streets and buildings', () => {
  const roads = roadRects();
  const specs = townLayout();
  for (const id of SHOP_IDS) {
    const [cx, cz] = SHOPS[id].at;
    assert.ok(cx > 40, `${id} is in Winterpeg, not the clearing`);
    const box = { x0: cx - SHOP_DIM.w / 2, x1: cx + SHOP_DIM.w / 2, z0: cz - SHOP_DIM.d / 2, z1: cz + SHOP_DIM.d / 2 };
    for (const r of roads) {
      const ox = Math.min(box.x1, r.x1) - Math.max(box.x0, r.x0);
      const oz = Math.min(box.z1, r.z1) - Math.max(box.z0, r.z0);
      assert.ok(!(ox > 0.01 && oz > 0.01), `${id} stands on a street`);
    }
    for (const s of specs) {
      const overlap = Math.abs(cx - s.cx) < (SHOP_DIM.w + s.w) / 2 - 0.2
        && Math.abs(cz - s.cz) < (SHOP_DIM.d + s.d) / 2 - 0.2;
      assert.ok(!overlap, `${id} overlaps the building at ${s.cx},${s.cz}`);
    }
    const door = shopDoor(id);
    for (const b of blockers) {
      if (b.y1 <= 0.3 || b.y0 >= 1.9) continue;
      assert.ok(!(door.outside[0] > b.x0 - BODY_R && door.outside[0] < b.x1 + BODY_R
        && door.outside[1] > b.z0 - BODY_R && door.outside[1] < b.z1 + BODY_R),
      `${id} doorstep blocked`);
    }
  }
  const districts = SHOP_IDS.map((id) => SHOPS[id].district);
  assert.equal(new Set(districts).size, 3, 'three different districts');
});

// ---- scatter exclusions (the clearing remnant) -------------------------------

test('the trail, clearing garden and corridor keep the wild scatter out', () => {
  for (const [x, z] of TRAIL) assert.ok(nearTrail(x, z, 0.9), `trail point ${x},${z} is on the trail`);
  assert.ok(nearTrail(-3.4, 11, 0.9), 'a step off the trail centre still counts');
  assert.ok(!nearTrail(-1, 11, 0.9), 'the open meadow is not trail');

  assert.ok(inShops(-4, 23.4), 'the clearing garden');
  assert.ok(!inShops(21, -16.6), 'the old lane past the park is wild again');
  assert.ok(!inShops(-4, 10), 'the meadow trail is not the clearing');
  assert.ok(!inShops(16.6, -2.4), 'the park bench is not the clearing');

  for (const z of [-1, 0, 8, 16, 22]) assert.ok(inShopView(-4, z), `trail corridor covers z=${z}`);
  assert.ok(!inShopView(15, -13), 'the park forest is outside the corridor');
  assert.ok(!inShopView(-20, 25), 'west of the clearing is outside the corridor');
});

// ---- eye-level sign legibility from the street -------------------------------
const FOV = 62; // CAMERA_FOV exact pre-controls
function projectFacing(eye, target, aspect, p) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const fwd = norm(sub(target, eye));
  const right = norm(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  const d = sub(p, eye);
  const zc = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
  const tanV = Math.tan((FOV * Math.PI) / 360);
  return [
    (d[0] * right[0] + d[1] * right[1] + d[2] * right[2]) / (zc * tanV * aspect),
    (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / (zc * tanV),
    zc,
  ];
}

test('from the pavement, facing each shop puts its whole sign in frame', () => {
  for (const [label, aspect] of [['phone', 390 / 844], ['tablet', 4 / 3], ['desktop', 16 / 9]]) {
    for (const id of SHOP_IDS) {
      const c = signWorld(id);
      const [fx, fz] = SHOPS[id].face;
      const eye = [c[0] + fx * 9, 1.7, c[2] + fz * 9];
      for (const dx of [-SIGN_STYLE.boardW / 2, SIGN_STYLE.boardW / 2]) {
        for (const dy of [-SIGN_STYLE.boardH / 2, SIGN_STYLE.boardH / 2]) {
          const corner = [c[0] + fz * dx, c[1] + dy, c[2] - fx * dx];
          const [nx, ny, zc] = projectFacing(eye, c, aspect, corner);
          assert.ok(zc > 0 && Math.abs(nx) <= 0.98 && Math.abs(ny) <= 0.98,
            `${label}: ${id} sign corner in frame (ndc ${nx.toFixed(2)}, ${ny.toFixed(2)})`);
        }
      }
      const dist = Math.hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]);
      const angular = 2 * Math.atan((SIGN_STYLE.boardH / 2) / dist) * (180 / Math.PI);
      assert.ok(angular > 1.8, `${label}: ${id} sign board ${angular.toFixed(1)} degrees tall from the pavement`);
    }
  }
});

test('the walk down the trail crosses only scatter-free ground', () => {
  for (let i = 0; i < TRAIL.length - 1; i += 1) {
    const [ax, az] = TRAIL[i];
    const [bx, bz] = TRAIL[i + 1];
    for (let k = 0; k <= 10; k += 1) {
      const x = ax + (bx - ax) * (k / 10);
      const z = az + (bz - az) * (k / 10);
      assert.ok(nearTrail(x, z, 1.2), `trail walk point (${x.toFixed(1)}, ${z.toFixed(1)}) is on the trail`);
      assert.ok(inShopView(x, z) || inShops(x, z) || z < 0 || x > 8,
        `trail point (${x.toFixed(1)}, ${z.toFixed(1)}) in a scatter-free corridor`);
    }
  }
});
