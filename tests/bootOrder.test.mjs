import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
const christmas = readFileSync(new URL('../site/js/christmas.js', import.meta.url), 'utf8');
const town = readFileSync(new URL('../site/js/town.js', import.meta.url), 'utf8');

test('boot order: debugcamOverlay declared before frame loop uses it', () => {
  const decl = main.indexOf('let debugcamOverlay');
  const use = main.indexOf('if (debugcamOverlay)');
  assert.ok(decl >= 0 && use > decl, `decl ${decl} use ${use}`);
  assert.equal(main.match(/let debugcamOverlay/g).length, 1);
});

test('glow shader: vColor is vec4, emissive multiply uses .rgb', () => {
  for (const src of [christmas, town]) {
    assert.ok(!src.includes('totalEmissiveRadiance *= vColor;'));
    assert.ok(src.includes('totalEmissiveRadiance *= vColor.rgb;'));
  }
});
