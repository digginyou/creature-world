import test from 'node:test';
import assert from 'node:assert/strict';
import { hillOut, groundHeight, meadowDensity, GROUND_BOUNDS } from '../site/js/terrain.js';
import { SHOPS, SHOP_IDS } from '../site/js/shopData.js';

// The land used to end at straight edges: the grass stopped at the
// meadow rectangles and the hills creased along the flat's border, so
// from the Shops and Overview cameras the world read as a floating
// platform. The hills now ease in and the grass feathers out; these
// tests hold both to account, and check the ground plane itself never
// runs out inside the frame.

test('the ground is flat where he lives and rises beyond', () => {
  for (const [x, z] of [[-4, -4], [16, -4], [-4, 27], [0, 0], [-30, 2]]) {
    assert.equal(hillOut(x, z), 0, `${x},${z} is on the flat`);
    assert.ok(Math.abs(groundHeight(x, z) + 0.02) < 1e-9, `${x},${z} sits at the flat height`);
  }
  assert.ok(groundHeight(-4, 46) > 0.5, 'the southern hills rise');
  assert.ok(groundHeight(-4, -32) > 0.5, 'the northern hills rise');
  assert.ok(groundHeight(43, 0) > 0.3, 'the eastern hills rise');
  assert.ok(groundHeight(-62, 0) > 0.5, 'the western hills rise');
  assert.ok(groundHeight(-4, 56) > groundHeight(-4, 46), 'the hills keep rising further out');
});

test('the hills ease in with no crease along the flat\u2019s edges', () => {
  // walk across each border of the flat and watch the slope: a crease
  // would show as a sudden jump in slope between neighbouring steps
  const transects = [
    ['south', (t) => [-4, 36 + t]],
    ['north', (t) => [-4, -22 - t]],
    ['east', (t) => [33 + t, 0]],
    ['west', (t) => [-52 - t, 0]],
  ];
  for (const [label, at] of transects) {
    let prevSlope = 0;
    for (let t = -3; t <= 8; t += 0.5) {
      const [x, z] = at(t);
      const [nx, nz] = at(t + 0.5);
      const slope = (groundHeight(nx, nz) - groundHeight(x, z)) / 0.5;
      assert.ok(Math.abs(slope - prevSlope) < 0.06, `${label}: slope eases at ${t} (${prevSlope.toFixed(3)} -> ${slope.toFixed(3)})`);
      prevSlope = slope;
    }
  }
});

test('the grass feathers out instead of ending at a straight edge', () => {
  assert.equal(meadowDensity(-4, 0), 1, 'home meadow is thick');
  assert.equal(meadowDensity(-4, 27), 1, 'shops meadow is thick');
  // across every old rectangle edge the density changes gradually
  const transects = [
    ['south edge', (t) => [-4, 33 + t]],
    ['east edge', (t) => [34 + t, 0]],
    ['west edge', (t) => [-50 - t, 0]],
    ['north edge', (t) => [-4, -22 - t]],
    ['south-east corner', (t) => [12 + t * 0.7, 33 + t * 0.7]],
  ];
  for (const [label, at] of transects) {
    let prev = 1;
    for (let t = 0; t <= 22; t += 2) {
      const [x, z] = at(t);
      const d = meadowDensity(x, z);
      assert.ok(prev - d < 0.25, `${label}: density falls gradually at ${t} (${prev.toFixed(2)} -> ${d.toFixed(2)})`);
      prev = d;
    }
    assert.ok(prev < 0.05, `${label}: grass has thinned away by twenty units out`);
  }
  // and grass still grows across the hill crease lines
  assert.ok(meadowDensity(-4, 36) > 0.3, 'grass crosses the southern crease');
  assert.ok(meadowDensity(33, 0) > 0.3, 'grass crosses the eastern crease');
});

const FOV = 36;
const tanV = Math.tan((FOV * Math.PI) / 360);
function frameRays(eye, look, aspect) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const fwd = norm(sub(look, eye));
  const right = norm(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  const rays = [];
  for (const nx of [-1, -0.5, 0, 0.5, 1]) {
    for (const ny of [-1, -0.5, 0, 0.5, 1]) {
      rays.push(norm([
        fwd[0] + right[0] * nx * tanV * aspect + up[0] * ny * tanV,
        fwd[1] + right[1] * nx * tanV * aspect + up[1] * ny * tanV,
        fwd[2] + right[2] * nx * tanV * aspect + up[2] * ny * tanV,
      ]));
    }
  }
  return rays;
}

test('the ground never runs out inside the Shops or Overview frames', () => {
  const shopsView = { eye: [-3.7, 5.6, 10], look: [-3.7, 2.0, 25], fit: [7.4, 2.4] };
  const pulled = (aspect) => {
    const need = Math.max(shopsView.fit[0] / (tanV * aspect), shopsView.fit[1] / tanV);
    const dist = Math.hypot(shopsView.eye[0] - shopsView.look[0], shopsView.eye[1] - shopsView.look[1], shopsView.eye[2] - shopsView.look[2]);
    const narrow = Math.max(1, Math.min(4.5, need / dist));
    return shopsView.look.map((v, i) => v + (shopsView.eye[i] - v) * narrow);
  };
  const cameras = [
    ['shops desktop', pulled(1920 / 959), shopsView.look, 1920 / 959],
    ['shops phone', pulled(390 / 844), shopsView.look, 390 / 844],
    ['overview desktop', [-4, 31, 60], [-4, 0, -5], 1920 / 959],
    ['overview phone', [-4, 31, 60], [-4, 0, -5], 390 / 844],
  ];
  for (const [label, eye, look, aspect] of cameras) {
    for (const dir of frameRays(eye, look, aspect)) {
      if (dir[1] >= -0.01) continue; // at or above the horizon: sky, which is fine
      // march the ray against the real land: the hills rise to meet it,
      // so the ground must catch every downward ray well inside the
      // plane's edge — no frame ray may run off the world
      let hit = null;
      for (let t = 0.5; t < 400; t += 0.5) {
        const x = eye[0] + dir[0] * t;
        const y = eye[1] + dir[1] * t;
        const z = eye[2] + dir[2] * t;
        if (x < GROUND_BOUNDS.x0 || x > GROUND_BOUNDS.x1 || z < GROUND_BOUNDS.z0 || z > GROUND_BOUNDS.z1) break;
        if (y <= groundHeight(x, z)) { hit = [x, z]; break; }
      }
      assert.ok(hit, `${label}: frame ray [${dir.map((v) => v.toFixed(2))}] meets the ground`);
      assert.ok(hit[0] > GROUND_BOUNDS.x0 + 4 && hit[0] < GROUND_BOUNDS.x1 - 4 && hit[1] > GROUND_BOUNDS.z0 + 4 && hit[1] < GROUND_BOUNDS.z1 - 4,
        `${label}: ground meets the ray at (${hit[0].toFixed(1)}, ${hit[1].toFixed(1)}), clear of the plane's edge`);
    }
  }
  // the shops themselves stand on the flat, inside the ground
  for (const id of SHOP_IDS) {
    const [x, z] = SHOPS[id].at;
    assert.equal(hillOut(x, z), 0, `${id} stands on the flat`);
  }
});

test('the Shops ground holds at orbit and zoom extremes', () => {
  const view = { eye: [-3.7, 5.6, 10], look: [-3.7, 2.0, 25], fit: [7.4, 2.4] };
  const pulled = (aspect) => {
    const need = Math.max(view.fit[0] / (tanV * aspect), view.fit[1] / tanV);
    const dist = Math.hypot(view.eye[0] - view.look[0], view.eye[1] - view.look[1], view.eye[2] - view.look[2]);
    const narrow = Math.max(1, Math.min(4.5, need / dist));
    return view.look.map((v, i) => v + (view.eye[i] - v) * narrow);
  };
  // swing the eye around the look point the way a visitor dragging the
  // orbit would: sideways, lower and higher, zoomed in and out
  const orbited = (eye, az, lift, zoom) => {
    const d = [eye[0] - view.look[0], (eye[1] - view.look[1]) * lift, eye[2] - view.look[2]];
    const cos = Math.cos(az);
    const sin = Math.sin(az);
    return [
      view.look[0] + (d[0] * cos + d[2] * sin) * zoom,
      Math.max(0.6, view.look[1] + d[1] * zoom),
      view.look[2] + (-d[0] * sin + d[2] * cos) * zoom,
    ];
  };
  const cameras = [];
  for (const [label, aspect] of [['phone', 390 / 844], ['tablet', 4 / 3], ['desktop', 1920 / 959]]) {
    const eye = pulled(aspect);
    for (const az of [-0.55, 0.55]) for (const lift of [0.55, 1.5]) for (const zoom of [0.45, 1.7]) {
      cameras.push([`${label} az${az} lift${lift} zoom${zoom}`, orbited(eye, az, lift, zoom), aspect]);
    }
  }
  for (const [label, eye, aspect] of cameras) {
    for (const dir of frameRays(eye, view.look, aspect)) {
      if (dir[1] >= -0.01) continue;
      let hit = null;
      for (let t = 0.5; t < 400; t += 0.5) {
        const x = eye[0] + dir[0] * t;
        const y = eye[1] + dir[1] * t;
        const z = eye[2] + dir[2] * t;
        if (x < GROUND_BOUNDS.x0 || x > GROUND_BOUNDS.x1 || z < GROUND_BOUNDS.z0 || z > GROUND_BOUNDS.z1) break;
        if (y <= groundHeight(x, z)) { hit = [x, z]; break; }
      }
      assert.ok(hit, `${label}: frame ray [${dir.map((v) => v.toFixed(2))}] meets the ground`);
      assert.ok(hit[0] > GROUND_BOUNDS.x0 + 4 && hit[0] < GROUND_BOUNDS.x1 - 4 && hit[1] > GROUND_BOUNDS.z0 + 4 && hit[1] < GROUND_BOUNDS.z1 - 4,
        `${label}: ground meets the ray at (${hit[0].toFixed(1)}, ${hit[1].toFixed(1)}), clear of the plane's edge`);
    }
  }
});
