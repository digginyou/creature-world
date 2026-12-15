import test from 'node:test';
import assert from 'node:assert/strict';
import { stageReveal, signpostStage, birdhouseStage, toolForProgress } from '../site/js/buildStages.js';

test('components reveal in build order as progress grows', () => {
  assert.equal(stageReveal(0, 10), 1);
  assert.equal(stageReveal(0.3, 10), 3);
  assert.equal(stageReveal(0.5, 10), 5);
  assert.equal(stageReveal(0.99, 10), 10);
  assert.equal(stageReveal(1, 10), 10);
  assert.equal(stageReveal(0.5, 0), 0);
  // monotonic: more progress never un-builds anything
  let last = 0;
  for (let f = 0; f <= 1.001; f += 0.05) {
    const n = stageReveal(f, 12);
    assert.ok(n >= last, `reveal went backwards at ${f}`);
    last = n;
  }
});

test('the signpost grows post, arms, then straightens the last one', () => {
  assert.equal(signpostStage(0), 0); // post lying down
  assert.equal(signpostStage(0.2), 1); // post up
  assert.equal(signpostStage(0.4), 2); // first arm
  assert.equal(signpostStage(0.6), 3); // second arm
  assert.equal(signpostStage(0.82), 4); // third arm askew (the live signpost)
  assert.equal(signpostStage(1), 5); // finished
});

test('the birdhouse grows floor, walls, door, roof, tenant', () => {
  assert.equal(birdhouseStage(0), 0);
  assert.equal(birdhouseStage(0.2), 1); // post + floor
  assert.equal(birdhouseStage(0.3), 2); // back + one side (the live birdhouse)
  assert.equal(birdhouseStage(0.5), 3); // front wall with the door hole
  assert.equal(birdhouseStage(0.7), 4); // one roof panel
  assert.equal(birdhouseStage(0.85), 5); // second panel askew
  assert.equal(birdhouseStage(1), 6); // finished
});

test('the tool matches the stage of work', () => {
  assert.equal(toolForProgress(10), 'hammer');
  assert.equal(toolForProgress(39), 'hammer');
  assert.equal(toolForProgress(40), 'saw');
  assert.equal(toolForProgress(77), 'saw');
  assert.equal(toolForProgress(78), 'brush');
  assert.equal(toolForProgress(100), 'brush');
  assert.equal(toolForProgress(30, 'invention'), 'driver');
  assert.equal(toolForProgress(70, 'invention'), 'brush');
});
