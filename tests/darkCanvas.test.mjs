import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { useComposer, detailVerdict } from '../site/js/quality.js';
import { SPOTS } from '../site/js/nav.js';
import { framingFor, createFollow, stepFollow } from '../site/js/followCam.js';
import { mainSpotFor } from '../site/js/poseLogic.js';

const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
const quality = readFileSync(new URL('../site/js/quality.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');

test('Low tier never builds the postprocessing composer', () => {
  assert.equal(useComposer('low'), false);
  assert.equal(useComposer('optimal'), true);
  assert.equal(useComposer('max'), true);
});

test('integrated/software GPUs auto-detect to Low', () => {
  assert.match(quality, /if \(software \|\| modest\) return 'low';/);
});

test('severe frame times step detail down instead of being ignored', () => {
  assert.equal(detailVerdict(2.5), 'severe');
  assert.equal(detailVerdict(0.6), 'severe');
  assert.equal(detailVerdict(0.05), 'step-down');
  assert.equal(detailVerdict(0.016), 'settled');
  assert.doesNotMatch(main, /document\.hidden \|\| seconds > 0\.5/);
});

test('composer failure falls back to plain renderer, context loss is visible', () => {
  assert.match(main, /plainRender = !useComposer\(tier\)/);
  assert.match(main, /composer failed, plain renderer/);
  assert.match(main, /webglcontextlost/);
  assert.match(index, /id="renderNotice"/);
});

test('Follow plaza night framing: camera clear, looking at Noodle', () => {
  assert.equal(mainSpotFor('town', 'inspecting plaza string lights', null, null), 'townFountain');
  for (const name of ['townFountain', 'christmasTree']) {
    const s = SPOTS[name];
    const f = createFollow();
    stepFollow(f, {
      target: { x: s.pos[0], y: s.pos[1], z: s.pos[2] }, face: s.face,
      framing: framingFor({ spot: name, group: s.group, pose: s.pose }),
      dt: 5, blockers: [], aspect: 1.78,
    });
    const dist = Math.hypot(f.pos.x - s.pos[0], f.pos.z - s.pos[2]);
    assert.ok(dist > 3.5 && dist < 5.4, `${name} dist ${dist}`);
    assert.ok(f.pos.y > 1.2 && f.pos.y < 2.6, `${name} cam height ${f.pos.y}`);
    assert.ok(Math.abs(f.look.x - s.pos[0]) < 0.01 && Math.abs(f.look.z - s.pos[2]) < 0.01);
    assert.ok(f.look.y > 0.7 && f.look.y < 1.2);
  }
});
