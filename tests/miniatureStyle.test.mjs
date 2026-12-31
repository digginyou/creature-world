import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mini = readFileSync(new URL('../site/js/miniatureStyle.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
const idx = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
test('miniature default on, ?style=classic escape hatch', () => {
  assert.match(mini, /params\.get\('style'\) !== 'classic'/);
  assert.match(mini, /group\.visible = false/);
  assert.doesNotMatch(mini, /scene\.fog|toneMapping|localStorage\.setItem/);
});
test('buildings reshape from shared layout, merged geometry', () => {
  for (const name of ['townLayout()', 'townTrees()', 'mergeGeometries',
    'miniatureBuilding', 'lumpyTree', 'island', 'clearcoat'])
    assert.ok(mini.includes(name), name);
});
test('on by default, no menu toggle, Noodle untouched', () => {
  assert.doesNotMatch(idx, /id="miniatureStyle"/);
  assert.match(mini, /!== 'classic'/);
  assert.match(main, /createMiniatureStyle\(\{ scene \}\)/);
  assert.doesNotMatch(mini, /creature/);
});
test('detail layer: facade dressing, town props, water, blockers follow toggle', () => {
  for (const name of ['detailBuilding', 'detailTown', 'miniatureBlockers',
    'flowerRow', 'lamppost', 'stoneWall', 'boat', 'yardFence',
    'MARKET_STALLS', 'STREET_SIGNS', 'shutterGreen', 'awningRed',
    'weathervane', 'hanging sign', 'bay window', 'porch', 'ivy',
    'bunting', 'lily', 'dock'])
    assert.ok(mini.includes(name), name);
  // solid props collide only while shown, like coral
  assert.match(main, /miniatureOn \? miniatureBlockers\(\) : \[\]/);
  assert.match(main, /miniatureOn = miniature\.enabled/);
  // detail selection is index-based so blockers recompute exactly;
  // the shared rnd stream must not decide solid props
  const detail = mini.slice(mini.indexOf('function detailBuilding'), mini.indexOf('function lumpyTree'));
  assert.doesNotMatch(detail, /rnd\(\)/);
});
