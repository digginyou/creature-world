import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mini = readFileSync(new URL('../site/js/miniatureStyle.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
const idx = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
test('miniature default off, explicit opt-in only, reversible', () => {
  assert.match(mini, /params\.get\('style'\) === 'miniature'/);
  assert.match(mini, /group\.visible = false/);
  assert.doesNotMatch(mini, /scene\.fog|toneMapping|localStorage\.setItem/);
});
test('buildings reshape from shared layout, merged geometry', () => {
  for (const name of ['townLayout()', 'townTrees()', 'mergeGeometries',
    'miniatureBuilding', 'lumpyTree', 'island', 'clearcoat'])
    assert.ok(mini.includes(name), name);
});
test('toggle wired in menu and main, Noodle untouched', () => {
  assert.match(idx, /id="miniatureStyle"/);
  assert.match(main, /createMiniatureStyle\(\{ scene \}\)/);
  assert.doesNotMatch(mini, /creature/);
});
