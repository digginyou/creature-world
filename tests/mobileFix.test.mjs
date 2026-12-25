import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { severeFrameCounts, detailVerdict, useComposer } from '../site/js/quality.js';

const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');

test('mobile startup shader-compile frames do not trigger severe cascade', () => {
  // first seconds / first frames: severe times are warmup, not counted
  assert.equal(severeFrameCounts(0.5, 1), false);
  assert.equal(severeFrameCounts(3, 10), false);
  assert.equal(severeFrameCounts(10, 5), false);
  // genuinely struggling after warmup still counts (desktop rescue)
  assert.equal(severeFrameCounts(10, 60), true);
  assert.equal(detailVerdict(2.5), 'severe');
  assert.match(main, /severeFrameCounts\(\(performance\.now\(\) - firstFrameAt\) \/ 1000, frameNo\)/);
});

test('render notice never blocks touch controls', () => {
  const rule = css.match(/#renderNotice \{[^}]+\}/)[0];
  assert.match(rule, /pointer-events: none/);
  assert.match(rule, /top:/);
  assert.doesNotMatch(rule, /bottom: 76px/); // was exactly over the joystick
  assert.match(css, /#renderNotice button \{ pointer-events: auto; \}/);
  assert.match(main, /renderDismiss/);
});

test('desktop Low fallback preserved; stats safe without composer', () => {
  assert.equal(useComposer('low'), false);
  assert.match(main, /plainRender = !useComposer\(tier\)/);
  assert.match(main, /passes: composer \?/);
  assert.match(main, /bloom: bloom \?/);
});
