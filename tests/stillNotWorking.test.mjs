import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveTier, hardwareCap, lightBudget, selectLights, useComposer } from '../site/js/quality.js';

const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
const intel = { gpu: 'ANGLE (Intel, Intel(R) UHD Graphics 620)', coarse: false, small: false };
const phone = { gpu: 'Apple GPU', coarse: true, small: true };
const desktop = { gpu: 'NVIDIA GeForce RTX 4070', coarse: false, small: false, cores: 16, memory: 16 };

test('stored optimal/max cannot bypass modest-GPU auto-Low', () => {
  assert.equal(hardwareCap(intel), 'low');
  assert.equal(resolveTier('', { ...intel, saved: 'optimal' }), 'low');
  assert.equal(resolveTier('', { ...intel, saved: 'max' }), 'low');
  assert.equal(resolveTier(null, { ...intel, saved: '' }), 'low');
  // explicit URL pick still wins for that visit
  assert.equal(resolveTier('optimal', { ...intel, saved: 'optimal' }), 'optimal');
});

test('phones load at optimal by default, saved pick respected (Jan 2)', () => {
  assert.equal(hardwareCap(phone), null);
  assert.equal(resolveTier('', { ...phone, saved: '' }), 'optimal');
  assert.equal(resolveTier('', { ...phone, saved: 'optimal' }), 'optimal');
  assert.equal(resolveTier('', { ...phone, saved: 'low' }), 'low');
  assert.equal(resolveTier('', { ...phone, saved: 'max' }), 'max');
  assert.equal(useComposer(resolveTier('', { ...phone, saved: '' })), true);
});

test('strong desktop keeps stored/manual tiers', () => {
  assert.equal(hardwareCap(desktop), null);
  assert.equal(resolveTier('', { ...desktop, saved: 'optimal' }), 'optimal');
  assert.equal(resolveTier('', { ...desktop, saved: '' }), 'max');
});

test('above-cap menu pick is session-only, not remembered', () => {
  assert.match(main, /if \(!hardwareCap\(\) \|\| chosen === 'low'\) rememberTier\(chosen\)/);
});

test('Low is genuinely light: 8 lights, far plane, ratio cap, no composer/shadows', () => {
  assert.equal(lightBudget('low'), 8);
  assert.equal(lightBudget('optimal'), 14);
  assert.equal(lightBudget('optimal', 2), 8);
  assert.equal(lightBudget('max'), Infinity);
  assert.match(main, /tier === 'low' \? 340 : 1200/);
  assert.match(main, /tier === 'low' \? Math\.min\(devicePixelRatio, 1\) \* 0\.75/);
  assert.match(main, /renderer\.shadowMap\.enabled = tier !== 'low'/);
  assert.match(main, /cullLights\(\);\nwalker\.teleport/); // culled before first frame
});

test('selectLights keeps nearest lit, constant count', () => {
  const lights = Array.from({ length: 37 }, (_, i) => ({ x: i * 10, y: 2, z: 0, intensity: 10 }));
  const keep = selectLights(lights, { x: 0, y: 2, z: 0 }, 8);
  assert.equal(keep.length, 8);
  assert.deepEqual([...keep].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7]);
  // a bright far light can outrank a dim near one, unlit never crowd out lit
  const mixed = [{ x: 1, y: 0, z: 0, intensity: 0 }, { x: 30, y: 0, z: 0, intensity: 26 }];
  assert.deepEqual(selectLights(mixed, { x: 0, y: 0, z: 0 }, 1), [1]);
  assert.equal(selectLights(lights, { x: 0, y: 0, z: 0 }, Infinity).length, 37);
});

test('context loss auto-reloads into Low once; diagnostic line in Menu', () => {
  assert.match(main, /cw-context-low-retry/);
  assert.match(main, /searchParams\.set\('quality', 'low'\)/);
  assert.match(index, /id="diag"/);
  assert.match(main, /saved \$\{saved\} ignored/);
  assert.match(main, /lights \$\{on\}\/\$\{pointLights\.length\}/);
});
