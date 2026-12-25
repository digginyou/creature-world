import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Regression: a restore once put `let debugcamOverlay` below the code that reads it in
// frame(). That is a temporal-dead-zone error on the first frame: the page showed its
// interface but never drew the 3D world.
test('main.js declares debugcamOverlay before any use', () => {
  const src = fs.readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
  const decl = src.indexOf('let debugcamOverlay');
  const use = src.indexOf('debugcamOverlay)');
  assert.ok(decl >= 0, 'declared');
  assert.ok(decl < use, 'declared before the first use in frame()');
});

test('emissive patches treat vColor as a vec3 swizzle (it can be a vec4)', () => {
  for (const f of ['town.js', 'christmas.js']) {
    const src = fs.readFileSync(new URL(`../site/js/${f}`, import.meta.url), 'utf8');
    assert.ok(!/totalEmissiveRadiance \*= vColor;/.test(src), `${f} must use vColor.rgb`);
  }
});
