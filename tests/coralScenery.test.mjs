import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const coral = readFileSync(new URL('../site/js/coralStyle.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
test('coral default off, explicit opt-in only, no palette remap', () => {
  assert.match(coral, /params\.get\('style'\) === 'coral'/);
  assert.match(coral, /group\.visible = false/);
  assert.doesNotMatch(coral, /scene\.fog|renderer\.toneMapping|grade\.|bloom\./);
});
test('substantial scenery from layout tables', () => {
  for (const name of ['CORAL_TREES', 'CORAL_ARCHES', 'CORAL_LAMPS', 'PATHS', 'mergeGeometries'])
    assert.ok(coral.includes(name), name);
});
test('blockers follow visibility in main', () => {
  assert.match(main, /coralOn \? coralBlockers\(\) : \[\]/);
  assert.match(main, /coralOn = coral\.enabled;\s*\n\s*rebuildBlockers\(\)/);
});
