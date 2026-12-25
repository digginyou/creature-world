import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXPRESSIONS, EXPRESSION_NAMES, WONDER_LINES, expressionFor } from '../site/js/expression.js';
import { SLEEP_LINES, pickFresh } from '../brain/lines.mjs';
import { instinct } from '../brain/instinct.mjs';
import { pickGift, recordGiftUse, favouriteGift, giftReflection, giftUseMoment } from '../brain/giftUse.mjs';
import { greetingFor } from '../site/js/townLifeData.js';

test('expression variety: 15+ distinct funny faces, readable ranges', () => {
  assert.ok(EXPRESSION_NAMES.length >= 15);
  const sigs = new Set(Object.values(EXPRESSIONS).map((e) => JSON.stringify(e)));
  assert.equal(sigs.size, EXPRESSION_NAMES.length);
  for (const e of Object.values(EXPRESSIONS)) {
    assert.ok(e.mouth[0] >= 0.6 && e.eye >= 0.85 && e.lid >= 0 && e.lid <= 1);
  }
});
test('expression mapping: pose/mood/needs/weather/gift', () => {
  assert.equal(expressionFor({ pose: 'think' }).name, 'deepThought');
  assert.equal(expressionFor({ pose: 'sleep', mood: 'cheerful' }).name, 'asleep');
  assert.equal(expressionFor({ pose: 'idle', mood: 'proud' }).name, 'proud');
  assert.equal(expressionFor({ pose: 'idle', needs: { hunger: 90, happiness: 80, curiosity: 0 } }).name, 'hungry');
  assert.equal(expressionFor({ pose: 'look', weather: { temp: -25 } }).name, 'chilly');
  assert.equal(expressionFor({ pose: 'idle', gift: true }).name, 'delighted');
  assert.equal(expressionFor({ activity: 'wondering about consciousness' }).name, 'deepThought');
});
test('thinking pose: boney fingers on chin in creature source', () => {
  const src = readFileSync(new URL('../site/js/creature.js', import.meta.url), 'utf8');
  assert.match(src, /fingers on his chin/);
  assert.match(src, /arm\(1, \[0\.09, 0\.5 \+ tap, 0\.44\]/);
  assert.match(src, /brows|cheeks|mouthArc/);
});
test('bubble dedupe: no sleep line repeat within window simulation', () => {
  let seed = 42; const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const seen = [];
  for (let i = 0; i < 200; i += 1) {
    const line = pickFresh(SLEEP_LINES, seen.slice(-12), rand);
    assert.ok(!seen.slice(-12).includes(line), `repeat within 12: ${line}`);
    seen.push(line);
  }
  assert.ok(SLEEP_LINES.length >= 16);
});
test('instinct sleep uses fresh pool, wonder lines exist', () => {
  const state = { journal: SLEEP_LINES.slice(0, 10).map((text) => ({ text, location: 'home' })), now: { location: 'home' }, needs: {}, personality: null, gifts: [], ticks: 1 };
  const out = instinct({ state, allowed: ['home'], reason: 'bedtime', weather: {}, rand: () => 0 });
  assert.ok(SLEEP_LINES.includes(out.thought));
  assert.ok(!SLEEP_LINES.slice(0, 10).includes(out.thought));
  assert.ok(WONDER_LINES.length >= 20);
  assert.ok(WONDER_LINES.every((l) => l.length < 110));
});
test('gift impact: sentiment, favourite, reflection, cooldown rotation', () => {
  const state = { ticks: 1000, gifts: [
    { id: 'top', name: 'spinning porcelain top', kind: 'gift', from: 'Ryf', uses: 5, lastUsedTick: 990, sentiment: 30 },
    { id: 'teddy', name: 'a small teddy bear', kind: 'teddy', from: 'Maya', uses: 1, lastUsedTick: 100, sentiment: 20 },
  ] };
  // top used 10 ticks ago: rested teddy goes first despite LRU already favouring it;
  // even if top were least-recent by count, per-gift cooldown rests it
  assert.equal(pickGift(state).id, 'teddy');
  recordGiftUse(state, 'teddy', '2026-12-25T00:00:00Z');
  const teddy = state.gifts[1];
  assert.ok(teddy.sentiment > 20 && teddy.uses === 2);
  assert.ok(state.favouriteGift);
  assert.match(giftReflection({ ...teddy, uses: 8 }), /shape of my days/);
  // repeat-use lines vary
  const s2 = { ticks: 5000, gifts: [{ id: 't', name: 'spinning porcelain top', kind: 'gift', from: 'Ryf', uses: 3, lastUsedTick: 1 }], personality: null };
  const m = giftUseMoment(s2, { rand: () => 0 });
  assert.ok(m && !/tiny planet/.test(m.thought));
});
test('keeper greeting mentions favourite gift when familiar', () => {
  const g = greetingFor('mabel', { familiarity: 20 }, { name: 'a small teddy bear' });
  assert.match(g, /teddy bear/);
  assert.doesNotMatch(greetingFor('mabel', { familiarity: 0 }, { name: 'x' }), /treating you/);
});

import { shortBubble, wordCount, THOUGHT_MAX_WORDS } from '../site/js/bubbleText.js';
import { humourLevel, humourStyle, callbackMoment, evolveHumour } from '../brain/humour.mjs';
test('bubble word cap: <=12 words, clause/word boundary, pools fit', () => {
  const long = 'I keep wondering whether the library books dream about being read or dread it entirely, especially the ones with very dramatic covers and suspicious bookmarks.';
  const out = shortBubble(long);
  assert.ok(wordCount(out) <= THOUGHT_MAX_WORDS, out);
  assert.ok(!/\w…$/.test(out.replace(/…$/, 'x')) || out.endsWith('…'));
  for (const l of WONDER_LINES) assert.ok(wordCount(l) <= 12, l);
  assert.equal(shortBubble('Short and sweet.'), 'Short and sweet.');
});
test('bubble geometry: rounded, padded, no scale clipping in CSS', () => {
  const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
  const thought = css.match(/#thoughtBubble \{[^}]*\}/)[0];
  assert.match(thought, /border-radius: 20px/);
  assert.match(thought, /padding: 12px 16px/);
  assert.match(thought, /box-sizing: border-box/);
  assert.match(thought, /max-width: min\(230px, calc\(100vw - 32px\)\)/);
  assert.doesNotMatch(thought, /scale\(/);
  assert.doesNotMatch(thought, /46% 54%/);
});
test('humour progression: level/styles grow, callbacks cooldown, no regress', () => {
  const young = { ticks: 100, keepers: {}, gifts: [], personality: { traits: { mischief: 50 } }, journal: [] };
  const old = { ticks: 288 * 40, keepers: { mabel: { familiarity: 80 }, petra: { familiarity: 60 } },
    gifts: [{ sentiment: 80 }], personality: { traits: { mischief: 75 } },
    journal: Array.from({ length: 60 }, (_, i) => ({ location: 'library', text: `entry ${i}` })),
    favouriteGift: { name: 'a small teddy bear', from: 'Maya' } };
  assert.ok(humourLevel(old) > humourLevel(young));
  assert.ok(humourStyle(old).styles.includes('callbacks to past events'));
  assert.equal(callbackMoment(young), null);
  const cb = callbackMoment(old, { rand: () => 0 });
  assert.ok(cb && /Callback|still think|Gerald|Soup|ears|squirrel|kettle/.test(cb));
  const next = { ...old, humour: { level: 4.9, lastCallbackTick: old.ticks } };
  assert.equal(callbackMoment(next), null, 'cooldown');
  evolveHumour(next, {});
  assert.ok(next.humour.level >= 4.9, 'never regresses');
});
