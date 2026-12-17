import test from 'node:test';
import assert from 'node:assert/strict';
import { SPOTS, NODES, EDGES, route } from '../site/js/nav.js';
import { SHOPS, SHOP_IDS, TRAIL, nearTrail, inShops, inShopView, shopSpotPos, SHOPS_CLEARING, signWorld, SIGN_BACKING } from '../site/js/shopData.js';
import { GROVE } from '../site/js/growth.js';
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
      assert.ok(z < cz - 1.2, `${id} ${kind} stands north of the front wall`);
      assert.ok(z > cz - 2.6, `${id} ${kind} stands close to the front`);
      assert.ok(Math.abs(x - cx) < 1.2, `${id} ${kind} stands before the building, not beside it`);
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
    assert.ok(cx - 2.2 > SHOPS_CLEARING.x0 && cx + 2.2 < SHOPS_CLEARING.x1, `${SHOP_IDS[i]} fits the clearing east-west`);
    assert.ok(cz - 2.4 > SHOPS_CLEARING.z0 && cz + 1.6 < SHOPS_CLEARING.z1, `${SHOP_IDS[i]} fits the clearing north-south`);
  }
});

// ---- scatter exclusions -------------------------------------------------------

test('the trail, clearing and camera corridor keep the wild scatter out', () => {
  for (const [x, z] of TRAIL) assert.ok(nearTrail(x, z, 0.9), `trail point ${x},${z} is on the trail`);
  assert.ok(nearTrail(-3.4, 11, 0.9), 'a step off the trail centre still counts');
  assert.ok(!nearTrail(-1, 11, 0.9), 'the open meadow is not trail');
  assert.ok(!nearTrail(-4, 30, 0.9), 'the clearing beyond the trail end is not trail');

  assert.ok(inShops(-4, 23.4), 'the plaza is in the clearing');
  assert.ok(inShops(-12, 31), 'clearing corner');
  assert.ok(!inShops(21, -16.6), 'the old lane past the park is wild again');
  assert.ok(!inShops(-4, 10), 'the meadow trail is not the clearing');
  assert.ok(!inShops(16.6, -2.4), 'the park bench is not the clearing');

  for (const z of [-20, -14, -4, 0, 8, 16, 24]) assert.ok(inShopView(-4, z), `corridor covers z=${z} on the sightline`);
  assert.ok(!inShopView(15, -13), 'the park forest is outside the corridor');
  assert.ok(!inShopView(-20, 25), 'west of the clearing is outside the corridor');
  assert.ok(!inShopView(21, -16), 'the old lane is outside the corridor');
});

// ---- the Shops camera ----------------------------------------------------------
// replicate main.js flyTo: pull back along the eye→look axis until the fit
// box fits the narrower of the two fields of view
const VIEW = { eye: [-3.7, 5.6, 10], look: [-3.7, 2.0, 25], fit: [7.4, 2.4] };
const FOV = 36;
function pulledEye(aspect) {
  const tanV = Math.tan((FOV * Math.PI) / 360);
  const need = Math.max(VIEW.fit[0] / (tanV * aspect), VIEW.fit[1] / tanV);
  const dist = Math.hypot(VIEW.eye[0] - VIEW.look[0], VIEW.eye[1] - VIEW.look[1], VIEW.eye[2] - VIEW.look[2]);
  const narrow = Math.max(1, Math.min(4.5, need / dist));
  return VIEW.look.map((v, i) => v + (VIEW.eye[i] - v) * narrow);
}
function project(eye, look, aspect, p) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const fwd = norm(sub(look, eye));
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
const TOPS = { hardware: 3.55, garden: 3.2, books: 4.45 };
function buildingCorners(id) {
  const [cx, cz] = SHOPS[id].at;
  const pts = [];
  for (const dx of [-1.9, 1.9]) for (const y of [0, TOPS[id]]) for (const dz of [-2.2, 1.35]) pts.push([cx + dx, y, cz + dz]);
  return pts;
}

test('the Shops view frames all three buildings at phone, tablet and desktop aspects', () => {
  for (const [label, aspect] of [['phone', 390 / 844], ['tablet', 4 / 3], ['desktop', 16 / 9]]) {
    const eye = pulledEye(aspect);
    for (const id of SHOP_IDS) {
      for (const p of buildingCorners(id)) {
        const [nx, ny, zc] = project(eye, VIEW.look, aspect, p);
        assert.ok(zc > 0, `${label}: ${id} corner ${p} in front of the camera`);
        assert.ok(Math.abs(nx) <= 0.96, `${label}: ${id} corner ${p} fits horizontally (ndc x ${nx.toFixed(2)})`);
        assert.ok(ny >= -0.98 && ny <= 0.98, `${label}: ${id} corner ${p} fits vertically (ndc y ${ny.toFixed(2)})`);
      }
    }
    const [px, py] = project(eye, VIEW.look, aspect, [-4, 0.4, 23.4]);
    assert.ok(Math.abs(px) <= 0.96 && py >= -0.98, `${label}: the plaza is in frame`);
    // the camera never ends up inside the cottage
    const inCottage = eye[0] > -22.5 && eye[0] < 1.8 && eye[2] > -9 && eye[2] < 1 && eye[1] < 6;
    assert.ok(!inCottage, `${label}: camera at ${eye.map((v) => v.toFixed(1))} stays out of the cottage`);
  }
});

test('all three signs clear the status card in the top-left corner', () => {
  // the status card (#status) is fixed top-left: 12px in, 340px wide on
  // desktop/tablet (nearly the whole width on a phone), and grows with his
  // thought — a long thought plus the alert line reaches ~315px down.
  // The rects below are that worst case, padded a little.
  const CARDS = { desktop: [430, 330], tablet: [430, 330], phone: [378, 180] };
  const SCREENS = { desktop: [1920, 959], tablet: [1024, 768], phone: [390, 844] };
  for (const [label, aspect] of [['phone', 390 / 844], ['tablet', 4 / 3], ['desktop', 1920 / 959]]) {
    const eye = pulledEye(aspect);
    const [W, H] = SCREENS[label];
    const [cardRight, cardBottom] = CARDS[label];
    for (const id of SHOP_IDS) {
      const c = signWorld(id);
      const pts = [];
      // the sign board and its trim: 2.42 wide, 0.5 tall overall;
      // the glasshouse sign's backing board is bigger, so it is the
      // rect that must clear the card
      const halfW = id === 'garden' ? SIGN_BACKING.w / 2 : 1.21;
      const halfH = id === 'garden' ? SIGN_BACKING.h / 2 + 0.06 : 0.25;
      for (const dx of [-halfW, halfW]) for (const dy of [-halfH, halfH]) pts.push(project(eye, VIEW.look, aspect, [c[0] + dx, c[1] + dy, c[2]]));
      const xs = pts.map((p) => ((p[0] + 1) / 2) * W);
      const ys = pts.map((p) => ((1 - p[1]) / 2) * H);
      const left = Math.min(...xs);
      const top = Math.min(...ys);
      assert.ok(pts.every((p) => p[2] > 0), `${label}: ${id} sign in front of the camera`);
      assert.ok(left >= cardRight + 10 || top >= cardBottom + 10,
        `${label}: ${id} sign clears the card (left ${left.toFixed(0)} vs ${cardRight}, top ${top.toFixed(0)} vs ${cardBottom})`);
      assert.ok(Math.max(...xs) <= W - 4 && Math.max(...ys) <= H - 4, `${label}: ${id} sign fully on screen`);
    }
  }
});

test('the sightline to the shops crosses only tree-free ground', () => {
  for (const [label, aspect] of [['phone', 390 / 844], ['tablet', 4 / 3], ['desktop', 16 / 9]]) {
    const eye = pulledEye(aspect);
    for (const id of SHOP_IDS) {
      const target = [SHOPS[id].at[0], 1.5, SHOPS[id].at[1]];
      for (let i = 0; i <= 40; i += 1) {
        const t = i / 40;
        const x = eye[0] + (target[0] - eye[0]) * t;
        const z = eye[2] + (target[2] - eye[2]) * t;
        assert.ok(inShopView(x, z) || inShops(x, z), `${label}: sightline to ${id} at (${x.toFixed(1)}, ${z.toFixed(1)}) is scatter-free`);
      }
    }
  }
  // the grove spruces behind the cottage stand ~9.6 tall; the portrait
  // sightline passes well over every one near its axis
  const eye = pulledEye(390 / 844);
  for (const [gx, gz] of GROVE) {
    if (Math.abs(gx - (-4)) > 2.5) continue;
    const t = (gz - eye[2]) / (VIEW.look[2] - eye[2]);
    if (t < 0 || t > 1) continue;
    const y = eye[1] + (VIEW.look[1] - eye[1]) * t;
    assert.ok(y > 10.5, `sightline clears the grove spruce at ${gx},${gz} (y ${y.toFixed(1)})`);
  }
});
