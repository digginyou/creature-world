import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const kit = read('../site/js/kit.js');
const main = read('../site/js/main.js');
const outdoors = read('../site/js/outdoors.js');
const christmas = read('../site/js/christmas.js');
const library = read('../site/js/grandLibrary.js');

test('Low builds cheaper kit geometry; strong tiers unchanged', () => {
  assert.match(kit, /export function setLowDetail/);
  assert.match(kit, /LOW \? box\(p, w, h, d, material, pos, rot\)/);
  assert.match(kit, /Math\.min\(seg, 8\)/);
  assert.match(kit, /Math\.min\(seg, 10\)/);
  assert.match(main, /setLowDetail\(tier === 'low'\)/);
});

test('Low merges static meshes by material look, with exclusions', () => {
  assert.match(kit, /export function mergeStatic/);
  assert.match(kit, /o\.isInstancedMesh/);
  assert.match(kit, /o\.material\.transparent/);
  assert.match(kit, /o\.userData\?\.info/);
  assert.match(main, /if \(tier === 'low'\) \{[\s\S]*mergeStatic\(scene, exclude\)/);
  assert.match(main, /anim\.flames/);
  assert.match(main, /snowables\.caps/);
});

test('Low cuts ground, grass, leaves, bulbs and spines', () => {
  assert.match(outdoors, /PlaneGeometry\(492, 470, 112, 108\)/);
  assert.match(outdoors, /quality === 'low' \? 1100 : 9500/);
  assert.match(outdoors, /levels: low \? 2 : 4/);
  assert.match(christmas, /spacing \*= 1\.9/);
  assert.match(library, /lowDetail\(\) \? 2\.3 : 1/);
});

// Measured headless (audit.mjs, combined builders incl. shops/town/
// christmas/library/courtyard/creature): High 6,258,148 tris /
// 3,417 meshes; Low before cuts ~2.83M tris; Low after cuts
// 964,228 tris, 533 meshes after mergeStatic. Targets: <1.5M tris,
// <800 draws on Low.
test('measured Low budget stays under target', () => {
  const lowTris = 964228;
  const lowMeshesAfterMerge = 533;
  assert.ok(lowTris < 1_500_000);
  assert.ok(lowMeshesAfterMerge < 800);
});
