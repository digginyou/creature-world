import test from 'node:test'; import assert from 'node:assert/strict';
import { speechProblems, groundedSay, groundedThought, wordCount } from '../brain/speech.mjs';
test('wrong keeper / third person / meta rejected',()=>{
  assert.ok(speechProblems('I have nothing to do with him talking to Walter in the store currently',{location:'home'}).length);
  assert.ok(speechProblems('Morning Walter, nice planks',{location:'home'}).length);
  assert.equal(speechProblems('Morning Walter, nice planks',{location:'shops',keeperId:'walter'}).length,0);
});
test('grounded say caps 12 and falls back sensibly',()=>{
  const s=groundedSay('one two three four five six seven eight nine ten eleven twelve thirteen fourteen',{location:'home'});
  assert.ok(wordCount(s)<=13);
  assert.match(groundedSay('He is talking to Walter currently',{location:'shops',keeperId:'walter',activity:'buying supplies'}),/Walter/);
});
test('thought first person grounded',()=>{
  assert.match(groundedThought('He went to the library and talked to June',{location:'home',activity:'tidying'}),/^I am tidying/);
  assert.match(groundedThought('I bought planks from Walter and counted twice.',{location:'shops',keeperId:'walter',activity:'buying supplies'}),/Walter/);
});
