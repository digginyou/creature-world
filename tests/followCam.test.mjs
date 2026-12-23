import test from 'node:test';
import assert from 'node:assert/strict';
import { framingFor, createFollow, stepFollow, followLook, desiredPos, segmentBlockerT } from '../site/js/followCam.js';
import { SPOTS } from '../site/js/nav.js';
import { BUILDINGS } from '../site/js/interiors.js';

const blockers = BUILDINGS.flatMap((b) => b.blockers);

test('framing follows what he is doing', () => {
  assert.equal(framingFor({ spot: 'workbench', group: 'workbench', pose: 'tinker' }).name, 'bench-close');
  assert.equal(framingFor({ spot: 'sleep', group: 'home', pose: 'sleep' }).name, 'sleep-wide');
  assert.equal(framingFor({ spot: 'library', group: 'library', pose: 'read' }).name, 'over-shoulder');
  assert.equal(framingFor({ spot: 'mainStroll', group: 'town', walking: true }).name, 'town-track');
  assert.equal(framingFor({ spot: 'plaza', group: 'shops', walking: true }).name, 'trailing');
  assert.equal(framingFor({ spot: 'hardwareCounter', group: 'shops' }).name, 'counter');
  assert.ok(framingFor({ spot: 'workbench', pose: 'tinker' }).dist < framingFor({ spot: 'sleep', pose: 'sleep' }).dist,
    'bench work is closer than sleeping');
  for (const spot of Object.keys(SPOTS)) {
    const f = framingFor({ spot, group: SPOTS[spot].group, pose: SPOTS[spot].pose, walking: false });
    assert.ok(f.dist <= 5.5, `${spot} framing never zooms out (${f.dist})`);
  }
});

test('the follow camera settles on him and stays locked while he walks', () => {
  const f = createFollow(0, 2, 10);
  const framing = framingFor({ walking: true, group: 'town' });
  let target = { x: 20, y: 0, z: 30 };
  for (let i = 0; i < 240; i += 1) {
    target = { x: 20 + i * 0.03, y: 0, z: 30 };
    stepFollow(f, { target, face: Math.PI / 2, framing, dt: 1 / 60, blockers: [] });
  }
  const dist = Math.hypot(f.pos.x - target.x, f.pos.z - target.z);
  assert.ok(Math.abs(dist - framing.dist) < 0.6, `trailing at framing distance: ${dist.toFixed(2)}`);
  assert.ok(Math.abs(f.look.x - target.x) < 0.3, 'look point rides with him');
});

test('dragging offsets the angle around him, bounded', () => {
  const f = createFollow();
  followLook(f, 400, 0);
  assert.ok(f.userAz < -1 && f.userAz >= -2.4, `offset bounded: ${f.userAz}`);
  followLook(f, -10000, -10000);
  assert.ok(f.userAz <= 2.4 && f.userPitch <= 0.85, 'clamps both ways');
  const base = desiredPos({ x: 0, y: 0, z: 0 }, 0, framingFor({ group: 'home' }), 0, 0);
  const off = desiredPos({ x: 0, y: 0, z: 0 }, 0, framingFor({ group: 'home' }), 1.2, 0);
  assert.ok(Math.hypot(base.x - off.x, base.z - off.z) > 1, 'offset really moves the camera around him');
});

test('walls pull the shot in instead of swallowing the camera', () => {
  // he is at the bench; the partition is west. A framing that would
  // put the camera through the partition must stop short of it.
  const spot = SPOTS.workbench;
  const target = { x: spot.pos[0], y: spot.pos[1], z: spot.pos[2] };
  const framing = framingFor({ spot: 'workbench', group: 'workbench', pose: 'tinker' });
  const f = createFollow(target.x, 2, target.z + 3);
  for (let i = 0; i < 300; i += 1) {
    stepFollow(f, { target, face: spot.face, framing, dt: 1 / 60, blockers });
  }
  for (const b of blockers) {
    const inside = f.pos.x > b.x0 && f.pos.x < b.x1 && f.pos.y > b.y0 && f.pos.y < b.y1 && f.pos.z > b.z0 && f.pos.z < b.z1;
    assert.ok(!inside, `bench camera inside a blocker at ${f.pos.x.toFixed(2)}, ${f.pos.y.toFixed(2)}, ${f.pos.z.toFixed(2)}`);
  }
  const dist = Math.hypot(f.pos.x - target.x, f.pos.z - target.z);
  assert.ok(dist > 1 && dist < 4.5, `close side angle on the bench: ${dist.toFixed(2)}`);
});

test('segmentBlockerT finds the first wall crossing', () => {
  const wall = [{ x0: -1, x1: 1, y0: 0, y1: 3, z0: 2, z1: 2.4 }];
  const t = segmentBlockerT({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 1.5, z: 5 }, wall, 0);
  assert.ok(Math.abs(t - 0.4) < 0.01, `hits at t=${t}`);
  assert.equal(segmentBlockerT({ x: 3, y: 1.5, z: 0 }, { x: 3, y: 1.5, z: 5 }, wall, 0), null);
});
