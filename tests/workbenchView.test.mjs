import test from 'node:test';
import assert from 'node:assert/strict';

// Bench work must be visible unoccluded. The old Workbench camera's
// first eye sat west of the room's partition wall, so the bench was
// seen through the wall and its doorway; these tests hold its
// replacements (Follow bench-close, Explore teleport) to the same
// standard against the cottage geometry in house.js.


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

// Dec 23: the Workbench view is gone. Bench work is watched through
// the Follow camera's bench-close framing (drag offsets around him),
// or on foot in Explore from the workbench teleport. Both must keep
// the bench, the workpiece and his head unoccluded — the old failure
// was an eye west of the partition watching through its wall.
import { framingFor, createFollow, stepFollow, followLook } from '../site/js/followCam.js';
import { createVisitor, teleport } from '../site/js/firstPerson.js';
import { SPOTS } from '../site/js/nav.js';
import { BUILDINGS } from '../site/js/interiors.js';

const blockers = BUILDINGS.flatMap((b) => b.blockers);

test('the Follow bench-close framing sees the bench unoccluded, offsets included', () => {
  const spot = SPOTS.workbench;
  const target = { x: spot.pos[0], y: spot.pos[1], z: spot.pos[2] };
  const framing = framingFor({ spot: 'workbench', group: 'workbench', pose: 'tinker' });
  for (const drag of [0, -250, 250, -500, 500]) {
    const f = createFollow(target.x + 2, 2, target.z + 3);
    followLook(f, drag, 0);
    for (let i = 0; i < 300; i += 1) {
      stepFollow(f, { target, face: spot.face, framing, dt: 1 / 60, blockers });
    }
    assertClear([f.pos.x, f.pos.y, f.pos.z], `bench-close drag ${drag}`);
  }
});

test('the Explore workbench teleport stands in the bench room with a clear view', () => {
  const v = createVisitor();
  teleport(v, 'workbench', blockers);
  assert.ok(v.x > -4.58, `visitor east of the partition: x=${v.x.toFixed(2)}`);
  assertClear([v.x, 1.7, v.z], 'explore teleport eye');
});
