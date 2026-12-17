import test from 'node:test';
import assert from 'node:assert/strict';

// The Workbench camera watches him work at the bench. Its first eye sat
// west of the room's partition wall, so the bench was seen through the
// wall and its doorway. The eye now sits inside the bench room and the
// orbit is fenced to the cone that keeps every sightline clear. This
// test replicates main.js's VIEWS.workbench and checks the whole cone
// against the cottage geometry in house.js.

const VIEW = {
  eye: [-1.4, 2.3, -0.6],
  look: [-2.55, 1.18, -6.3],
  fit: [1.4, 1.05],
  orbit: { minAz: -0.2, maxAz: 0.3, minPolar: 1.12, maxPolar: 1.48, minDist: 2.5, maxDist: 9.5 },
};
const FOV = 36;
const tanV = Math.tan((FOV * Math.PI) / 360);

// occluders as [x0, x1, y0, y1, z0, z1], from house.js: the partition at
// x=-4.65 (runs, door header and posts, the bench-height niche), the
// back wall, the east wall with its window (the pane is murky glass, so
// the whole window counts), the propped-open door panel, the pegboard
// behind the bench and the back beam.
const P = [-4.72, -4.58];
const PP = [-4.77, -4.53];
const E = [-0.12, 0.28];
const BOXES = [
  [...P, 0, 3.2, -8.1, -6.75], [...P, 0, 3.2, -5.95, -2.9], [...P, 0, 3.2, -1.5, -0.9],
  [...PP, 2.22, 3.2, -3.02, -1.38],
  [...PP, 0, 2.34, -2.96, -2.84], [...PP, 0, 2.34, -1.56, -1.44],
  [...PP, 1.27, 3.2, -6.85, -5.85],
  [...P, 3.2, 3.32, -8.1, -6.75], [...P, 3.2, 3.32, -5.95, -2.9], [...P, 3.2, 3.32, -1.5, -0.9],
  [-14.2, 0.2, 0, 5.2, -8.22, -7.98],
  [...E, 0, 1.35, -8.2, -3.1],
  [...E, 1.35, 5.2, -8.2, -6.5], [...E, 1.35, 5.2, -4.8, -3.1],
  [...E, 1.35, 3.3, -6.5, -4.8], [...E, 3.3, 5.2, -6.5, -4.8],
  [...E, 2.45, 5.2, -3.1, -1.4],
  [...E, 0, 2.55, -3.18, -3.02], [...E, 0, 2.55, -1.48, -1.32],
  [...E, 2.43, 2.61, -3.18, -1.32],
  [...E, 0, 5.2, -1.4, -0.9],
  [0.15, 1.75, 0.05, 2.35, -3.95, -2.55],
  [-4.5, -0.6, 1.4, 3.3, -7.94, -7.86],
  [-14.2, 0.2, 5.01, 5.29, -8.05, -7.71],
];

// what must stay visible: the bench, the workpiece spot and his head
const TARGETS = {
  'bench centre': [-2.55, 1.21, -6.55],
  workpiece: [-2.2, 1.3, -6.3],
  'his head': [-2.2, 1.55, -5.38],
  'bench west end': [-4.2, 1.21, -6.55],
  'bench east end': [-0.9, 1.21, -6.55],
};

function segBox(a, b, box) {
  let t0 = 0;
  let t1 = 1;
  for (let i = 0; i < 3; i += 1) {
    const d = b[i] - a[i];
    const lo = box[i * 2];
    const hi = box[i * 2 + 1];
    if (Math.abs(d) < 1e-9) {
      if (a[i] < lo || a[i] > hi) return false;
    } else {
      let ta = (lo - a[i]) / d;
      let tb = (hi - a[i]) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) return false;
    }
  }
  return t1 > 0.001 && t0 < 0.999;
}

function assertClear(cam, label) {
  for (const [bi, b] of BOXES.entries()) {
    assert.ok(!(cam[0] > b[0] && cam[0] < b[1] && cam[1] > b[2] && cam[1] < b[3] && cam[2] > b[4] && cam[2] < b[5]),
      `${label}: camera inside occluder ${bi}`);
  }
  for (const [name, target] of Object.entries(TARGETS)) {
    for (const [bi, b] of BOXES.entries()) {
      assert.ok(!segBox(cam, target, b), `${label}: ${name} hidden by occluder ${bi} from [${cam.map((v) => v.toFixed(2))}]`);
    }
  }
}

function pulledEye(aspect) {
  const need = Math.max(VIEW.fit[0] / (tanV * aspect), VIEW.fit[1] / tanV);
  const dist = Math.hypot(VIEW.eye[0] - VIEW.look[0], VIEW.eye[1] - VIEW.look[1], VIEW.eye[2] - VIEW.look[2]);
  const narrow = Math.max(1, Math.min(4.5, need / dist));
  return VIEW.look.map((v, i) => v + (VIEW.eye[i] - v) * narrow);
}

test('the workbench eye and its portrait pullback see the bench unoccluded', () => {
  assertClear(VIEW.eye, 'default eye');
  for (const [label, aspect] of [['desktop', 1920 / 959], ['tablet', 4 / 3], ['phone', 390 / 844]]) {
    const eye = pulledEye(aspect);
    assertClear(eye, `${label} pulled eye`);
    const dist = Math.hypot(eye[0] - VIEW.look[0], eye[1] - VIEW.look[1], eye[2] - VIEW.look[2]);
    assert.ok(dist <= VIEW.orbit.maxDist + 0.01, `${label}: pulled distance ${dist.toFixed(2)} within the orbit fence`);
  }
});

test('the whole fenced orbit keeps the bench in clear view', () => {
  const { minAz, maxAz, minPolar, maxPolar, minDist, maxDist } = VIEW.orbit;
  for (let ia = 0; ia <= 20; ia += 1) {
    const az = minAz + ((maxAz - minAz) * ia) / 20;
    for (let ip = 0; ip <= 10; ip += 1) {
      const polar = minPolar + ((maxPolar - minPolar) * ip) / 10;
      for (let id = 0; id <= 8; id += 1) {
        const dist = minDist + ((maxDist - minDist) * id) / 8;
        const cam = [
          VIEW.look[0] + dist * Math.sin(polar) * Math.sin(az),
          VIEW.look[1] + dist * Math.cos(polar),
          VIEW.look[2] + dist * Math.sin(polar) * Math.cos(az),
        ];
        assertClear(cam, `orbit az ${az.toFixed(2)} polar ${polar.toFixed(2)} dist ${dist.toFixed(1)}`);
      }
    }
  }
});

test('the default eye sits inside the fenced orbit', () => {
  const off = VIEW.eye.map((v, i) => v - VIEW.look[i]);
  const dist = Math.hypot(...off);
  const az = Math.atan2(off[0], off[2]);
  const polar = Math.acos(off[1] / dist);
  const { minAz, maxAz, minPolar, maxPolar, minDist, maxDist } = VIEW.orbit;
  assert.ok(az > minAz && az < maxAz, `azimuth ${az.toFixed(2)} inside the fence`);
  assert.ok(polar > minPolar && polar < maxPolar, `polar ${polar.toFixed(2)} inside the fence`);
  assert.ok(dist > minDist && dist < maxDist, `distance ${dist.toFixed(2)} inside the fence`);
});
