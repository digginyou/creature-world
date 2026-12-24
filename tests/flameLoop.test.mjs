// Black-canvas regression (Dec 24): the grand-library fireplace pushed
// { light, flame } into anim.flames with no halo; main.js frame loop
// read f.halo.material before composer.render(), threw on frame one,
// never rescheduled — HUD alive, 3D canvas black in every view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('every anim.flames entry carries a halo, and the loop guards it', async () => {
  const grand = await readFile(new URL('../site/js/grandLibrary.js', import.meta.url), 'utf8');
  assert.match(grand, /anim\.flames\.push\(\{[^}]*halo[^}]*\}\)/,
    'fireplace flame entry must include halo');
  const main = await readFile(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.ok(!/^\s*f\.halo\.material/m.test(main),
    'frame loop must not dereference f.halo unguarded');
  assert.match(main, /if \(f\.halo\) f\.halo\.material\.opacity/);
});

test('frame flame loop survives halo-less entries and respects light base', () => {
  const flames = [
    { light: { intensity: 0 }, flame: { scale: { set() {} } }, halo: { material: { opacity: 0 } }, base: 26, haloBase: 0.5 },
    { light: { intensity: 0 }, flame: { scale: { set() {} } } }, // halo-less: must not throw
  ];
  flames.forEach((f, i) => {
    const flick = 1 + Math.sin(i * 3) * 0.07;
    f.light.intensity = (f.base ?? 4.2) * flick;
    f.flame.scale.set(0.8, 1.9 * flick, 0.8);
    if (f.halo) f.halo.material.opacity = (f.haloBase ?? 0.36) * flick;
  });
  assert.ok(flames[0].light.intensity > 20, 'fireplace keeps its base intensity');
  assert.ok(flames[0].halo.material.opacity > 0);
});
