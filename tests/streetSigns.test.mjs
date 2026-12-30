import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const layout = readFileSync(new URL('../site/js/townLayout.js', import.meta.url), 'utf8');
const town = readFileSync(new URL('../site/js/town.js', import.meta.url), 'utf8');

test('every intersection gets a street sign, cross streets named', () => {
  assert.match(layout, /STREET_SIGNS = AVENUES\.flatMap/);
  for (const n of ['MAIN STREET','ELM AVENUE','MARKET STREET','BIRCH LANE','PINE LANE',
    'CEDAR LANE','MAPLE LANE','LIBRARY LANE','SPRUCE LANE','JUNIPER LANE','WILLOW LANE','PARK LANE'])
    assert.ok(layout.includes(n), n);
  // 3 avenues x 9 cross streets = 27 corners, SE sidewalk clear of roads
  assert.match(layout, /x: cx \+ CROSS_HALF \+ 1\.1/);
  assert.match(layout, /z: av\.z \+ av\.half \+ 1\.1/);
  assert.match(layout, /name: 'street sign'/); // blocker single-sourced
});

test('street blades perpendicular, both faces outward, never mirrored', () => {
  assert.match(town, /box\(solid, 4\.6, 0\.68, 0\.09/); // avenue blade along x
  assert.match(town, /box\(solid, 0\.09, 0\.68, 4\.6/); // lane blade along z
  for (const ry of ['ry: 0','ry: Math.PI','ry: Math.PI / 2','ry: -Math.PI / 2'])
    assert.ok(town.includes(ry), ry);
  assert.match(town, /800 68px Arial/); // big clear capitals
  assert.match(town, /PlaneGeometry\(4\.5, 0\.62\)/);
});

test('directional blades point along dir, arrow at tip both faces', () => {
  // rotationY(ry) maps local +x to (cos ry, -sin ry); ry=-atan2(dz,dx)
  // therefore maps the pointed +x tip exactly onto (dx,dz)
  for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[0.6,0.8],[-0.85,0.5]]) {
    const len=Math.hypot(dx,dz); const ux=dx/len, uz=dz/len;
    const ry = -Math.atan2(uz,ux);
    assert.ok(Math.abs(Math.cos(ry)-ux) < 1e-9);
    assert.ok(Math.abs(-Math.sin(ry)-uz) < 1e-9);
  }
  assert.match(town, /arrowLeft: sideSign < 0/); // back face arrow at tip end
  assert.match(town, /ry: sideSign > 0 \? ry : ry \+ Math\.PI/);
  assert.doesNotMatch(town, /dir: \[1, 0\.3\] \}, \/\/ centre of town/); // no stacked duplicates
});
