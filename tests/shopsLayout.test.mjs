import test from 'node:test';
import assert from 'node:assert/strict';
import { SPOTS, NODES, EDGES, route } from '../site/js/nav.js';
import { SHOPS, SHOP_IDS, SHOP_DIM, TRAIL, nearTrail, inShops, inShopView, shopSpotPos, SHOPS_CLEARING, signWorld, SIGN_STYLE } from '../site/js/shopData.js';
import { mainSpotFor } from '../site/js/poseLogic.js';

// ---- the trail route ---------------------------------------------------------

test('the shops are reached by the trail from the front of the house', () => {
  const r = route('bedside', 'timberN');
  const order = ['frontYard', 'trailX', 'trailMid', 'trailEnd', 'plaza', 'timberN'];
  let at = -1;
  for (const node of order) {
    const i = r.indexOf(node);
    assert.ok(i > at, `${node} on the way, in order (route: ${r.join(' → ')})`);
    at = i;
  }
  const fromLibrary = route('libChair', 'inkN');
  assert.ok(fromLibrary.includes('trailX') && fromLibrary.includes('plaza'), `library route joins the trail (${fromLibrary.join(' → ')})`);
});

test('every spot sits on a real node and every node is reachable', () => {
  for (const [name, spot] of Object.entries(SPOTS)) {
    assert.ok(NODES[spot.node], `${name} uses node ${spot.node}`);
  }
  for (const node of Object.keys(NODES)) {
    const r = route('bedside', node);
    assert.equal(r.at(-1), node, `${node} reachable`);
    // a real path: consecutive stops are edges, never the [from, to] fallback
    for (let i = 1; i < r.length; i += 1) {
      assert.ok(EDGES.some(([a, b]) => (a === r[i - 1] && b === r[i]) || (a === r[i] && b === r[i - 1])), `${r[i - 1]} → ${r[i]} is an edge`);
    }
  }
  for (const [a, b] of EDGES) assert.ok(NODES[a] && NODES[b], `edge ${a}-${b} has both ends`);
});

test('shop spots stand in front of their buildings, facing them', () => {
  for (const id of SHOP_IDS) {
    const [cx, cz] = SHOPS[id].at;
    for (const kind of ['window', 'counter']) {
      const [x, z] = shopSpotPos(id, kind);
      assert.ok(z < cz - SHOP_DIM.front - 0.5, `${id} ${kind} stands north of the front wall`);
      assert.ok(z > cz - SHOP_DIM.front - 1.8, `${id} ${kind} stands close to the front`);
      assert.ok(Math.abs(x - cx) < 1.8, `${id} ${kind} stands before the building, not beside it`);
      assert.ok(inShops(x, z), `${id} ${kind} stands in the clearing`);
    }
  }
  const spots = ['hardwareWindow', 'hardwareCounter', 'gardenWindow', 'gardenCounter', 'bookWindow', 'bookCounter', 'plaza'];
  for (const name of spots) {
    assert.equal(SPOTS[name].group, 'shops', name);
    assert.equal(SPOTS[name].view, 'shops', name);
  }
  assert.equal(mainSpotFor('shops', 'browsing the windows', null), 'hardwareWindow');
  assert.equal(mainSpotFor('shops', 'standing in the clearing', null), 'plaza');
});

test('the three buildings stand apart, inside the clearing', () => {
  const centres = SHOP_IDS.map((id) => SHOPS[id].at);
  for (let i = 0; i < centres.length; i += 1) {
    for (let j = i + 1; j < centres.length; j += 1) {
      const d = Math.hypot(centres[i][0] - centres[j][0], centres[i][1] - centres[j][1]);
      assert.ok(d >= 4.5, `${SHOP_IDS[i]} and ${SHOP_IDS[j]} are separate buildings (${d.toFixed(1)} apart)`);
    }
    const [cx, cz] = centres[i];
    assert.ok(cx - SHOP_DIM.w / 2 > SHOPS_CLEARING.x0 && cx + SHOP_DIM.w / 2 < SHOPS_CLEARING.x1, `${SHOP_IDS[i]} fits the clearing east-west`);
    assert.ok(cz - SHOP_DIM.d / 2 > SHOPS_CLEARING.z0 && cz + SHOP_DIM.d / 2 < SHOPS_CLEARING.z1, `${SHOP_IDS[i]} fits the clearing north-south`);
  }
});

// ---- scatter exclusions -------------------------------------------------------

test('the trail, clearing and trail corridor keep the wild scatter out', () => {
  for (const [x, z] of TRAIL) assert.ok(nearTrail(x, z, 0.9), `trail point ${x},${z} is on the trail`);
  assert.ok(nearTrail(-3.4, 11, 0.9), 'a step off the trail centre still counts');
  assert.ok(!nearTrail(-1, 11, 0.9), 'the open meadow is not trail');
  assert.ok(!nearTrail(-4, 30, 0.9), 'the clearing beyond the trail end is not trail');

  assert.ok(inShops(-4, 23.4), 'the plaza is in the clearing');
  assert.ok(inShops(-12, 31), 'clearing corner');
  assert.ok(!inShops(21, -16.6), 'the old lane past the park is wild again');
  assert.ok(!inShops(-4, 10), 'the meadow trail is not the clearing');
  assert.ok(!inShops(16.6, -2.4), 'the park bench is not the clearing');

  for (const z of [-1, 0, 8, 16, 22]) assert.ok(inShopView(-4, z), `trail corridor covers z=${z}`);
  assert.ok(!inShopView(15, -13), 'the park forest is outside the corridor');
  assert.ok(!inShopView(-20, 25), 'west of the clearing is outside the corridor');
  assert.ok(!inShopView(21, -16), 'the old lane is outside the corridor');
});

// ---- eye-level at the plaza (Dec 23: no Shops camera any more) --------------
// The visitor arrives on foot at the plaza and turns to face each
// shop; its sign must sit in frame and read at that distance, even
// on a phone. FOV 62 is main.js's first-person lens.
const EYE = [-4, 1.7, 18]; // where the trail arrives at the plaza
const FOV = 62;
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

test('from the plaza, facing each shop puts its whole sign in frame', () => {
  for (const [label, aspect] of [['phone', 390 / 844], ['tablet', 4 / 3], ['desktop', 16 / 9]]) {
    for (const id of SHOP_IDS) {
      const c = signWorld(id);
      for (const dx of [-SIGN_STYLE.boardW / 2, SIGN_STYLE.boardW / 2]) {
        for (const dy of [-SIGN_STYLE.boardH / 2, SIGN_STYLE.boardH / 2]) {
          const [nx, ny, zc] = projectFacing(EYE, c, aspect, [c[0] + dx, c[1] + dy, c[2]]);
          assert.ok(zc > 0 && Math.abs(nx) <= 0.98 && Math.abs(ny) <= 0.98,
            `${label}: ${id} sign corner in frame (ndc ${nx.toFixed(2)}, ${ny.toFixed(2)})`);
        }
      }
      // and it reads: the board subtends a real angle from the plaza
      const dist = Math.hypot(c[0] - EYE[0], c[1] - EYE[1], c[2] - EYE[2]);
      const angular = 2 * Math.atan((SIGN_STYLE.boardH / 2) / dist) * (180 / Math.PI);
      assert.ok(angular > 1.8, `${label}: ${id} sign board ${angular.toFixed(1)} degrees tall from the plaza`);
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
      assert.ok(inShopView(x, z) || inShops(x, z) || z < 0, `trail point (${x.toFixed(1)}, ${z.toFixed(1)}) in a scatter-free corridor`);
    }
  }
});
