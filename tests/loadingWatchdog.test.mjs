// Dec 24 desktop report: stuck on "Lighting the candles…" forever.
// Two guards: an inline watchdog in index.html that runs even if the
// module graph fails, and main.js taking the loading sign down before
// awaiting the world.json fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const index = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');

test('index.html carries an inline loading watchdog before the module', () => {
  const watchdog = index.indexOf('loadingRetry');
  const module = index.indexOf('type="module"');
  assert.ok(watchdog > 0, 'watchdog present');
  assert.ok(watchdog < module, 'watchdog runs before the module graph');
  assert.match(index, /setTimeout\(\(\) => show\(''\), 12000\)/);
  assert.match(index, /addEventListener\('error'/);
});

test('main.js clears loading and starts frames before awaiting load()', () => {
  const ready = main.indexOf("document.body.classList.add('ready')");
  const remove = main.indexOf("getElementById('loading')?.remove()");
  const raf = main.indexOf('requestAnimationFrame(frame);', main.indexOf("walker.teleport('library')"));
  const awaitLoad = main.indexOf('await load();');
  assert.ok(ready > 0 && ready < awaitLoad, 'ready class before await load');
  assert.ok(remove > 0 && remove < awaitLoad, 'loading removal scheduled before await load');
  assert.ok(raf > 0 && raf < awaitLoad, 'frame loop starts before await load');
});
