// Gifts render as the real object (Dec 25): shared inference, a
// non-box builder for every kind, existing state gifts resolved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inferGiftKind, giftRenderKind, GIFT_KINDS } from '../site/js/giftKinds.js';
import { giftKind } from '../brain/mail.mjs';
import { GIFT_USES, usableGifts } from '../brain/giftUse.mjs';

test('keyword inference: free-text names resolve to real objects', () => {
  const cases = {
    'a small teddy bear': 'teddy', 'Radio': 'radio', 'a tiny paper crane': 'crane',
    'a simple question': 'scroll', 'Tiny ottoman for Button’s left heel': 'ottoman',
    '50 coins': 'coins', 'Condom': 'parcel', 'Comdom': 'parcel',
    'a wooden spinning top': 'top', 'a jar of fireflies': 'fireflies',
    'a brass weathervane': 'weathervane', 'hot cocoa': 'mug', 'a teapot': 'teapot',
    'a wool scarf': 'scarf', 'a winter hat': 'hat', 'mittens': 'mittens',
    'a red sweater': 'sweater', 'snow boots': 'boots', 'a potted plant': 'plant',
    'a story book': 'book', 'a bedside lamp': 'lamp', 'a candle': 'candle',
    'a warm blanket': 'blanket', 'a pillow': 'pillow', 'a guitar': 'instrument',
    'a music box': 'instrument', 'a brass bell': 'bell', 'a bouncy ball': 'ball',
    'wooden blocks': 'blocks', 'a jigsaw puzzle': 'puzzle', 'a kite': 'kite',
    'an umbrella': 'umbrella', 'a chocolate cookie': 'treat', 'an apple': 'fruit',
    'a loaf of bread': 'bread', 'a honey jar': 'honey', 'a bowl of soup': 'soup',
    'a toy train': 'train', 'a sailboat': 'boat', 'a toy plane': 'plane',
    'a crown': 'crown', 'a snow globe': 'snowglobe', 'a necklace': 'necklace',
    'a camera': 'camera', 'a backpack': 'backpack', 'a hammer': 'tool',
    'a chair': 'chair', 'an alarm clock': 'clock', 'a vase': 'vase',
    'a picnic basket': 'basket', 'a yo-yo': 'yoyo', 'marbles': 'marble',
    'a bouquet of roses': 'flower', 'a plush bunny': 'critter', 'a shiny crystal': 'stone',
    'a framed photo': 'photo', 'a letter': 'letter', 'a brass key': 'key',
    'a bar of soap': 'soap', 'a balloon': 'ribbon', 'a mystery box': 'parcel',
    'something indescribable': 'parcel', '': 'parcel',
  };
  for (const [name, kind] of Object.entries(cases)) {
    assert.equal(inferGiftKind(name), kind, name);
    assert.equal(giftKind(name), kind, `mailbox files ${name} as rendered`);
  }
});

test('name beats a generic filing; filed kind survives an opaque name', () => {
  assert.equal(giftRenderKind({ name: 'Radio', kind: 'gift' }), 'radio');
  assert.equal(giftRenderKind({ name: 'a tiny paper crane', kind: 'gift' }), 'crane');
  assert.equal(giftRenderKind({ name: 'grandma’s special', kind: 'teddy' }), 'teddy');
  assert.equal(giftRenderKind({ name: 'grandma’s special', kind: 'gift' }), 'parcel');
  assert.equal(giftRenderKind({ name: 'grandma’s special', kind: 'nonsense' }), 'parcel');
});

test('every kind has a builder, and no builder is just a box', () => {
  const src = readFileSync(new URL('../site/js/gifts.js', import.meta.url), 'utf8');
  for (const kind of GIFT_KINDS) {
    assert.match(src, new RegExp(`(function ${kind}\\(parent|\\n  ${kind}\\(parent|\\n  ${kind},)`), `builder for ${kind}`);
  }
  // geometry signature per builder: count primitive calls in its body;
  // a generic box would be 1-2 rbox calls and nothing else
  const bodies = src.split(/\n  (?=[a-z]+\(parent)/);
  for (const body of bodies.slice(1)) {
    const kind = body.match(/^([a-z]+)\(/)?.[1];
    if (!kind || kind === 'parcel' || kind === 'gift') continue;
    const prims = (body.match(/\b(ball|cyl|torus|tube|lathe|add|rbox|box)\(/g) ?? []).length;
    assert.ok(prims >= 3 || /(for \(|forEach)/.test(body), `${kind} has a real-object signature (${prims} formed parts)`);
  }
  assert.match(src, /builders\[kind\] \?\? builders\.parcel/, 'fallback is the parcel, only when unknown');
  assert.doesNotMatch(src, /byName/, 'old 4-name override list is gone');
});

test('existing gifts in state all resolve to real objects', () => {
  // a fixed shelf, not the live world.json: that file changes every few minutes and gifts
  // rotate off it, which used to turn this test red for no reason of its own (Dec 26)
  const world = { gifts: [
    { name: 'a small teddy bear', kind: 'teddy' }, { name: 'a small brass key', kind: 'key' },
    { name: 'a tiny paper crane', kind: 'gift' }, { name: 'Radio', kind: 'gift' },
    { name: '50 coins', kind: 'coins' }, { name: 'Condom', kind: 'gift' },
    { name: 'spinning porcelain top', kind: 'gift' }, { name: 'a simple question', kind: 'gift' },
  ] };
  const resolved = world.gifts.map((g) => [g.name, giftRenderKind(g)]);
  assert.ok(resolved.length >= 8);
  for (const [name, kind] of resolved) assert.notEqual(kind, 'gift', name);
  const byName = Object.fromEntries(resolved);
  assert.equal(byName['Radio'], 'radio');
  assert.equal(byName['50 coins'], 'coins');
  assert.equal(byName['a tiny paper crane'], 'crane');
  assert.equal(byName['Condom'], 'parcel');
});

test('every renderable kind has a use moment; filed-generic gifts are usable', () => {
  for (const kind of GIFT_KINDS) assert.ok(GIFT_USES[kind], `use moment for ${kind}`);
  const state = { gifts: [{ id: 'g1', name: 'Radio', kind: 'gift', from: 'a visitor' }] };
  assert.equal(usableGifts(state).length, 1, 'radio filed as gift is usable as a radio');
});
