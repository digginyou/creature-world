import test from 'node:test';
import assert from 'node:assert/strict';
import { makeOverview, overviewZoom, overviewPan, overviewOrbit, overviewPose, OVERVIEW } from '../site/js/overview.js';
import { readFileSync } from 'node:fs';

test('overview zoom is clamped and smooth', () => {
  const ov = makeOverview();
  for (let i = 0; i < 200; i += 1) overviewZoom(ov, -500);
  assert.equal(ov.dist, OVERVIEW.minDist);
  for (let i = 0; i < 200; i += 1) overviewZoom(ov, 500);
  assert.equal(ov.dist, OVERVIEW.maxDist);
});
test('overview pan moves the look point, orbit clamps pitch, pose looks at the ground', () => {
  const ov = makeOverview();
  const x0 = ov.x;
  overviewPan(ov, 100, 0);
  assert.ok(ov.x < x0, 'dragging right slides the world right');
  overviewOrbit(ov, 0, 10000);
  assert.equal(ov.pitch, OVERVIEW.maxPitch);
  const { pos, look } = overviewPose(ov);
  assert.equal(look.y, 0);
  assert.ok(pos.y > 20);
});
test('overview mode is wired: button, mode, camera branch', () => {
  assert.match(readFileSync(new URL('../site/index.html', import.meta.url), 'utf8'), /data-mode="overview"/);
  const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /name !== 'overview'/);
  assert.match(main, /mode === 'overview'/);
});
