import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PLACES, PLACE_IDS, placeAt, cleanUnlocked, unlockAt,
  SMALL_THINGS, QUOTE_CATALOG, isCollectibleQuote, quotesInText,
  cleanQuotes, collectQuote, catalogCount, winnipegDay,
} from '../site/js/retention.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('map: cottage + library start unlocked, the rest are silhouettes until walked into', () => {
  assert.deepEqual(cleanUnlocked([]), ['cottage', 'library']);
  assert.deepEqual(cleanUnlocked(['cafe', 'nope', 'cafe']), ['cottage', 'library', 'cafe']);
  assert.equal(PLACES.length, 8); // Jan 1: + Noodle's card shop
  assert.equal(new Set(PLACE_IDS).size, 8);
});

test('map: inside tests match the real interiors; teleport lands outside the door', () => {
  // café/bakery interiors (townLifeData), shops (shopData)
  assert.equal(placeAt(44, 19)?.id, 'cafe');
  assert.equal(placeAt(56, 19)?.id, 'bakery');
  assert.equal(placeAt(194, 19.6)?.id, 'hardware');
  assert.equal(placeAt(96, 86)?.id, 'garden');
  assert.equal(placeAt(150, 77.4)?.id, 'books');
  assert.equal(placeAt(134, 45)?.id, 'library');
  assert.equal(placeAt(-7, -4)?.id, 'cottage');
  assert.equal(placeAt(68, 42), null, 'the plaza is not an enterable');
  for (const place of PLACES) {
    const door = place.door();
    assert.equal(place.inside(door.x, door.z), false, `${place.id} teleport must land outside`);
    assert.ok(Math.hypot(door.face[0] - door.x, door.face[1] - door.z) > 0.5, `${place.id} faces its door`);
  }
});

test('map: unlocking is once-only and counts toward the set', () => {
  const first = unlockAt([], 44, 19);
  assert.equal(first.added?.id, 'cafe');
  assert.match(first.added.toast, /Mabel's Café/);
  const again = unlockAt(first.unlocked, 44, 19);
  assert.equal(again.added, null);
  assert.equal(again.unlocked.length, 3);
  assert.equal(unlockAt(first.unlocked, 68, 42).added, null, 'outside nowhere unlocks nothing');
});

test('first minute: three small things, each with a reaction and a diary promise', () => {
  assert.equal(SMALL_THINGS.length, 3);
  for (const thing of SMALL_THINGS) {
    assert.ok(thing.label && thing.reaction && /diary/i.test(thing.promise), thing.id);
    if (thing.place) assert.ok(PLACE_IDS.includes(thing.place), thing.id);
  }
  const html = read('../site/index.html');
  assert.match(html, /id="firstVisit"/);
  assert.match(html, /id="firstPoke"[^>]*>Poke him/);
  assert.match(html, /id="firstNote"[^>]*>Leave him a note/);
  assert.match(html, /Choose today's small thing/);
  assert.match(html, /id="closeFirstVisit"/, 'dismissible');
  assert.doesNotMatch(html, /sign up|create account|log in/i, 'no signup wall');
  const ui = read('../site/js/ui.js');
  assert.match(ui, /FIRST_VISIT_KEY/, 'seen flag in localStorage');
  assert.match(ui, /RETURN_KEY/, 'tomorrow return banner');
  assert.match(ui, /data-tab="quotes"|tab === 'quotes'/);
  assert.match(html, /data-tab="quotes"/);
  assert.match(html, /id="openMap"/);
  assert.match(html, /style\.css\?v=20270102e/);
  assert.match(html, /main\.js\?v=20270102e/);
  // Follow, Explore and Overview are the only mode buttons
  assert.equal((html.match(/data-mode=/g) ?? []).length, 3);
});

test('quotes: catalog lines collect once; junk, links and coin counts never do', () => {
  assert.ok(QUOTE_CATALOG.length >= 24);
  let quotes = [];
  const wonder = QUOTE_CATALOG[0];
  ({ quotes } = collectQuote(quotes, wonder, 'thought'));
  assert.equal(catalogCount(quotes), 1);
  const dupe = collectQuote(quotes, wonder.toUpperCase(), 'diary');
  assert.equal(dupe.added, null, 'dedupe is case-insensitive');
  assert.equal(isCollectibleQuote('Visit www.evil.com now please.'), false);
  assert.equal(isCollectibleQuote('I have 42 coins in the jar.'), false);
  assert.equal(isCollectibleQuote('z z z'), false);
  assert.equal(isCollectibleQuote('Hm!'), false);
  const extra = collectQuote(quotes, 'Soup has solved this before.', 'bubble');
  assert.ok(extra.added && !extra.added.catalog);
  assert.deepEqual(quotesInText(`A long diary entry about soup. ${wonder} Then bed.`), [wonder, 'A long diary entry about soup.'], 'catalog line first, then other worthy sentences; "Then bed." is too short');
  assert.equal(cleanQuotes([{ text: wonder }, { text: wonder }, { text: 'x' }]).length, 1);
  assert.equal(winnipegDay(new Date('2026-12-29T04:30:00Z')), '2026-12-28', 'Winnipeg day, not UTC');
});
