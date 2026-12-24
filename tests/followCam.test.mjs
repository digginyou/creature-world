import test from 'node:test';
import assert from 'node:assert/strict';
import { framingFor, createFollow, stepFollow, followLook, desiredPos, segmentBlockerT, aspectDist, clearShot } from '../site/js/followCam.js';
import { SPOTS } from '../site/js/nav.js';
import { BUILDINGS } from '../site/js/interiors.js';

const blockers = BUILDINGS.flatMap((b) => b.blockers);

test('framing follows what he is doing', () => {
  assert.equal(framingFor({ spot: 'workbench', group: 'workbench', pose: 'tinker' }).name, 'bench-close');
  assert.equal(framingFor({ spot: 'sleep', group: 'home', pose: 'sleep' }).name, 'sleep-wide');
  assert.equal(framingFor({ spot: 'library', group: 'library', pose: 'read' }).name, 'over-shoulder');
  assert.equal(framingFor({ spot: 'mainStroll', group: 'town', walking: true }).name, 'town-track');
  assert.equal(framingFor({ spot: 'plaza', group: 'park', walking: true }).name, 'trailing');
  assert.equal(framingFor({ spot: 'hardwareCounter', group: 'town' }).name, 'shop-inside');
  assert.equal(framingFor({ spot: 'bookBrowse', group: 'town' }).name, 'shop-inside');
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

test('sleeping follow swings to the open side instead of cropping (live flaw 2026-12-23)', () => {
  // portrait phone, he is asleep in bed; the director angle wants
  // 5.4 m behind him but the bedroom back wall allows ~1.7 m, which
  // framed only his arm/blanket. The shot must swing to the open
  // (south) side and keep a wide distance, in portrait and landscape.
  const spot = SPOTS.sleep;
  const target = { x: spot.pos[0], y: spot.pos[1], z: spot.pos[2] };
  const framing = framingFor({ spot: 'sleep', group: 'home', pose: 'sleep' });
  for (const aspect of [0.5, 1.6]) {
    const f = createFollow(target.x, 2, target.z + 3);
    for (let i = 0; i < 600; i += 1) {
      stepFollow(f, { target, face: spot.face, framing, dt: 1 / 60, blockers, aspect });
    }
    const dist = Math.hypot(f.pos.x - target.x, f.pos.z - target.z);
    assert.ok(dist >= 4.5, `aspect ${aspect}: wide sleep shot, not cropped (${dist.toFixed(2)} m)`);
    assert.ok(dist <= 5.4 + 0.01, `aspect ${aspect}: never past max framing (${dist.toFixed(2)} m)`);
    assert.ok(f.pos.z > target.z, `aspect ${aspect}: camera on the open side of the bed`);
    for (const b of blockers) {
      const inside = f.pos.x > b.x0 && f.pos.x < b.x1 && f.pos.y > b.y0 && f.pos.y < b.y1 && f.pos.z > b.z0 && f.pos.z < b.z1;
      assert.ok(!inside, `aspect ${aspect}: sleep camera inside a blocker`);
    }
  }
  const shot = clearShot(target, spot.face, framing, 0, 0, blockers, 0.5);
  assert.ok(Math.abs(shot.swing) > 1.5, `director angle abandoned for open side (swing ${shot.swing.toFixed(2)})`);
  assert.equal(shot.keep, 1, 'open-side shot is fully clear, no pull-in');
});

test('portrait aspect stands the camera back, bounded', () => {
  assert.equal(aspectDist(2.7, 1.6), 2.7, 'landscape unchanged');
  assert.ok(aspectDist(2.7, 0.5) > 3.3 && aspectDist(2.7, 0.5) <= 3.52, 'portrait bench shot steps back');
  assert.equal(aspectDist(5.4, 0.5), 5.4, 'widest framing never exceeds 5.4 m');
  // bench in portrait: further than landscape, still close, not inside geometry
  const spot = SPOTS.workbench;
  const target = { x: spot.pos[0], y: spot.pos[1], z: spot.pos[2] };
  const framing = framingFor({ spot: 'workbench', group: 'workbench', pose: 'tinker' });
  const settle = (aspect) => {
    const f = createFollow(target.x, 2, target.z + 3);
    for (let i = 0; i < 600; i += 1) stepFollow(f, { target, face: spot.face, framing, dt: 1 / 60, blockers, aspect });
    return f;
  };
  const land = settle(1.6); const port = settle(0.5);
  const dLand = Math.hypot(land.pos.x - target.x, land.pos.z - target.z);
  const dPort = Math.hypot(port.pos.x - target.x, port.pos.z - target.z);
  assert.ok(dPort > dLand + 0.5, `portrait bench ${dPort.toFixed(2)} > landscape ${dLand.toFixed(2)}`);
  assert.ok(dPort < 4.5, 'still a close bench shot, not an overview');
});

test('page-load sequence lands wide on sleeping Noodle (live check 2026-12-23)', () => {
  // Exactly what main.js does on load: createFollow() default, one
  // dt=5 snap with the idle-pose framing, then per-frame steps.
  // The 02:31 live check showed pos (-5.34, 2.07, -7.40) — that is
  // the pre-fix pull-in arithmetic to the centimetre, i.e. the
  // checker browser ran a cached followCam.js; with current code
  // and the real BUILDINGS blocker set the shot settles wide.
  const spot = SPOTS.sleep;
  const target = { x: spot.pos[0], y: spot.pos[1], z: spot.pos[2] };
  const f = createFollow();
  const idle = framingFor({ spot: 'sleep', group: 'home', pose: 'idle', walking: false, location: 'home' });
  stepFollow(f, { target, face: spot.face, framing: idle, dt: 5, blockers, aspect: 0.46 });
  const framing = framingFor({ spot: 'sleep', group: 'home', pose: 'sleep' });
  for (let i = 0; i < 600; i += 1) stepFollow(f, { target, face: spot.face, framing, dt: 1 / 60, blockers, aspect: 0.46 });
  const dist = Math.hypot(f.pos.x - target.x, f.pos.z - target.z);
  assert.ok(dist >= 4.5 && dist <= 5.4 + 0.01, `wide sleep shot on load (${dist.toFixed(2)} m)`);
  assert.ok(f.pos.z > target.z, 'camera on the open side of the bed');
});
