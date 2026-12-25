import test from 'node:test';
import assert from 'node:assert/strict';
import { potterDecision } from '../site/js/poseLogic.js';
import { SPOTS, NODES, EDGES, route } from '../site/js/nav.js';
import { townBlockers } from '../site/js/townLayout.js';
import { grandLibraryBlockers, GRAND, stairHalfWidthAt, inStair } from '../site/js/grandLibraryData.js';
import { shopBlockers } from '../site/js/shopData.js';
import { christmasBlockers } from '../site/js/christmasData.js';
import { BUILDINGS } from '../site/js/interiors.js';
import { venueBlockers } from '../site/js/townLifeData.js';
import { MAX_STAY, currentStay } from '../brain/mind.mjs';
import { decideEveryMinutes } from '../brain/tick.mjs';
import { instinct } from '../brain/instinct.mjs';
import { newWorld } from '../brain/state.mjs';

test('movement: pottering mostly stays, drifts only nearby, minutes not seconds', () => {
  const group = Object.keys(SPOTS).filter((s) => SPOTS[s].group === 'town');
  let moves = 0; let totalUntil = 0;
  let seed = 3;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 200; i += 1) {
    const d = potterDecision({ target: 'townPlaza', main: 'townPlaza', group, benchActive: false, rand, positions: SPOTS });
    if (d.go) {
      moves += 1;
      const a = SPOTS.townPlaza.pos; const b = SPOTS[d.go].pos;
      assert.ok(Math.hypot(b[0] - a[0], b[2] - a[2]) <= 18, `potter to ${d.go} is local`);
    }
    assert.ok(d.until >= 90, `until ${d.until} is minutes-scale`);
    totalUntil += d.until;
  }
  assert.ok(moves / 200 < 0.3, `only ${moves}/200 potters move`);
  assert.ok(totalUntil / 200 >= 90);
});

test('movement: longer stays, hourly decisions, instinct often stays', () => {
  assert.ok(MAX_STAY.library >= 6 && MAX_STAY.town >= 7 && MAX_STAY.home >= 5);
  assert.equal(decideEveryMinutes({}), 60);
  const state = { ...newWorld(), name: 'Noodle', needs: { hunger: 20, happiness: 60, curiosity: 40 } };
  state.now = { ...state.now, location: 'library' };
  const stay = instinct({ state, allowed: ['home', 'library', 'town'], reason: null, weather: null, rand: () => 0.1 });
  assert.equal(stay.location, 'library', 'free choice can stay put');
  // sleep entries do not make home stuck by morning
  const journal = [{ location: 'home', activity: 'sleeping' }, { location: 'home', activity: 'sleeping' }, { location: 'home', activity: 'tidying' }];
  assert.equal(currentStay(journal).halfHours, 1);
});

test('paths: every nav edge and spot leg clears known blockers', () => {
  const blockers = [
    ...townBlockers(), ...grandLibraryBlockers({ christmas: true }),
    ...['hardware', 'garden', 'books'].flatMap((id) => shopBlockers(id)),
    ...christmasBlockers(),
    // Dec 25: cottage furniture + café/bakery join the sweep
    ...BUILDINGS.find((b) => b.id === 'cottage').blockers,
    ...venueBlockers('cafe'), ...venueBlockers('bakery'),
  ];
  const hit = (a, b) => {
    const steps = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.2));
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      for (const bl of blockers) {
        if (x > bl.x0 - 0.22 && x < bl.x1 + 0.22 && z > bl.z0 - 0.22 && z < bl.z1 + 0.22
          && y + 0.2 > bl.y0 && bl.y1 > y + 0.35) return [x, y, z, bl];
      }
    }
    return null;
  };
  for (const [a, b] of EDGES) {
    const A = [NODES[a][0], NODES[a][2] ?? 0, NODES[a][1]];
    const B = [NODES[b][0], NODES[b][2] ?? 0, NODES[b][1]];
    assert.equal(hit(A, B), null, `edge ${a}->${b} clear`);
  }
  for (const [name, s] of Object.entries(SPOTS)) {
    if (name === 'sleep') continue; // intended climb onto the bed
    const n = NODES[s.node];
    assert.ok(n, `${name} node exists`);
    assert.equal(hit(s.pos, [n[0], n[2] ?? s.pos[1] ?? 0, n[1]]), null, `spot ${name} leg clear`);
  }
});

test('staircase: one flight, widening toward the foot', () => {
  const st = GRAND.stair;
  assert.ok(st.widthBottom > st.widthTop);
  assert.ok(stairHalfWidthAt(st.zBottom) > stairHalfWidthAt(st.zTop) + 1);
  assert.ok(inStair(st.cx + 3.5, st.zBottom - 0.2), 'flare foot is walkable wide');
  assert.ok(!inStair(st.cx + 3.5, st.zTop + 0.2), 'top is narrower');
});

test('library tree: east side, door-to-stair axis and routes clear', () => {
  const t = GRAND.tree;
  // door axis (x = hall centre) to stair foot passes nowhere near canopy
  assert.ok(Math.abs(t.x - GRAND.cx) > t.canopyR + 6, 'tree off the door/stair axis');
  const r = route('porch', SPOTS.libTree.node);
  assert.ok(r.includes('libDeskSouth') && r.at(-1) === 'libTreeN', `tree route ${r.join(' → ')}`);
  // spot stands outside the seasonal blocker ring, facing the tree
  const [sx, , sz] = SPOTS.libTree.pos;
  assert.ok(Math.hypot(sx - t.x, sz - t.z) > 2.6, 'libTree spot clear of parcel ring');
});
