import test from 'node:test';
import assert from 'node:assert/strict';
import { objectForFind, objectForFindName, frostForFind, FIND_OBJECTS, ICY_OBJECTS } from '../site/js/findObject.js';
import { FIND_KINDS } from '../brain/state.mjs';
import { giftKind } from '../brain/mail.mjs';

// Every find in the live world on 2026-12-14, with the object its name names.
// Several of these were filed under the wrong kind (pinecones as acorns, a
// mitten as a leaf); the renderer must follow the name, not the filing.
const LIVE_FINDS = [
  ['frozen twig', 'stick'],
  ['pebble', 'stone'],
  ['cracked pinecone', 'pinecone'],
  ['frozen maple leaf', 'leaf'],
  ['frost-bitten twig', 'stick'],
  ['crunchy twig', 'stick'],
  ['frozen acorn', 'acorn'],
  ['frost-glazed feather', 'feather'],
  ['blue pebble', 'stone'],
  ['ice shard', 'iceshard'],
  ['a smooth grey stone', 'stone'],
  ['pinecone', 'pinecone'],
  ['a very serious acorn', 'acorn'],
  ['bent copper wire', 'wire'],
  ['a leaf shaped like a shrug', 'leaf'],
  ['rusty washer', 'washer'],
  ['pebble of questionable moral fiber', 'stone'],
  ['a pebble with a nap', 'stone'],
  ['a pine needle of low moral standing', 'needle'],
  ['a completely untrustworthy piece of lint', 'lint'],
  ['a pebble that refuses to pay municipal transit fare', 'stone'],
  ['Icy blue quartz', 'quartz'],
  ['frost-bitten acorn', 'acorn'],
  ['stubborn frozen leaf', 'leaf'],
  ['arrogant sand grain', 'sand'],
  ['a pinecone with opinions', 'pinecone'],
  ['defiant icicle', 'icicle'],
  ['a grumpy frozen twig', 'stick'],
  ['calcified raindrop', 'raindrop'],
  ['hollow seed pod', 'seedpod'],
  ['a fossilized shadow', 'shadow'],
  ['sunken pebble', 'stone'],
  ['suspicious puddle fragment', 'puddle'],
  ['defiant pine needle', 'needle'],
  ['orphan mitten', 'mitten'],
  ['stubborn ice shard', 'iceshard'],
  ['ice-crusted seed pod', 'seedpod'],
  ['stubborn icicle', 'icicle'],
  ['smooth grey pebble', 'stone'],
  ['frozen pinecone', 'pinecone'],
  ['frosty birch bark', 'bark'],
  ['rusted bolt', 'bolt'],
  ['wind-scoured twig', 'stick'],
  ['fractured quartz shard', 'quartz'],
  ['frosted weed stem', 'stick'],
  ['ice-locked acorn', 'acorn'],
  ['ice-sheathed twig', 'stick'],
  ['frosty pebble', 'stone'],
  ['blue-tinted ice chip', 'iceshard'],
];

test('every live find renders as the object its name names', () => {
  for (const [name, expected] of LIVE_FINDS) {
    assert.equal(objectForFindName(name), expected, `"${name}" should be a ${expected}`);
  }
});

test('the name beats a wrong kind from the model', () => {
  assert.equal(objectForFind('cracked pinecone', 'acorn'), 'pinecone');
  assert.equal(objectForFind('pinecone', 'mushroom'), 'pinecone');
  assert.equal(objectForFind('orphan mitten', 'leaf'), 'mitten');
  assert.equal(objectForFind('rusty washer', 'button'), 'washer');
  assert.equal(objectForFind('rusted bolt', 'crystal'), 'bolt');
  assert.equal(objectForFind('bent copper wire', 'stick'), 'wire');
  assert.equal(objectForFind('defiant icicle', 'crystal'), 'icicle');
  assert.equal(objectForFind('frosty birch bark', 'leaf'), 'bark');
});

test('kind is the fallback when the name names nothing known', () => {
  assert.equal(objectForFind('a mysterious thing', 'crystal'), 'crystal');
  assert.equal(objectForFind('a mysterious thing', 'bogus'), 'stone');
  assert.equal(objectForFind('', undefined), 'stone');
  assert.equal(objectForFindName('a mysterious thing'), null);
});

test('winter in the name means frost on the thing', () => {
  assert.equal(frostForFind('frozen acorn'), 1);
  assert.equal(frostForFind('frost-glazed feather'), 1);
  assert.equal(frostForFind('ice-locked acorn'), 1);
  assert.equal(frostForFind('ice-crusted seed pod'), 1);
  assert.equal(frostForFind('frosted weed stem'), 1);
  assert.equal(frostForFind('frosty birch bark'), 1);
  assert.equal(frostForFind('Icy blue quartz'), 0.6);
  assert.equal(frostForFind('pebble'), 0);
  assert.equal(frostForFind('a very serious acorn'), 0);
});

test('icy objects skip frost dressing (they are the frost)', () => {
  for (const o of ['icicle', 'iceshard', 'quartz', 'raindrop', 'puddle', 'crystal']) assert.ok(ICY_OBJECTS.has(o));
  assert.ok(!ICY_OBJECTS.has('acorn'));
});

test('the brain stores kinds from the same vocabulary the site renders', () => {
  assert.deepEqual([...FIND_KINDS].sort(), [...FIND_OBJECTS].sort());
});

test('gifts classify by what they are: crane, ottoman, question', () => {
  assert.equal(giftKind('a tiny paper crane'), 'crane');
  assert.equal(giftKind('an origami swan'), 'crane');
  assert.equal(giftKind("Tiny ottoman for Button's left heel"), 'ottoman');
  assert.equal(giftKind('a little footstool'), 'ottoman');
  assert.equal(giftKind('a simple question'), 'scroll');
  assert.equal(giftKind('a small teddy bear'), 'teddy');
  assert.equal(giftKind('a small brass key'), 'key');
});
