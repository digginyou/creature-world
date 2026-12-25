import test from 'node:test';
import assert from 'node:assert/strict';
import { WEEK, rhythmForDay, weekView, rhythmSuggestion, recordRhythm, friendshipTier, friendshipBeat, friendsView, HOME_PROJECTS, HOME_PROJECT_IDS, chooseHomeProject, activeHomeProject, projectStage } from '../site/js/phase2Data.js';
import { STRUCTURES } from '../site/js/growth.js';
import { STRUCTURE_NEEDS } from '../site/js/shopData.js';
import { cleanKeepers } from '../site/js/townLifeData.js';

const base = () => ({ needs: { hunger: 20, happiness: 60, curiosity: 50 }, energy: 80, personality: { traits: { sociability: 80, tidiness: 80 } }, rhythm: null, keepers: null, projects: [], structures: [] });

test('weekly rhythm covers all seven days with notices and short bubbles', () => {
  assert.equal(WEEK.length, 7);
  assert.equal(new Set(WEEK.map((e) => e.day)).size, 7);
  for (const e of WEEK) {
    assert.ok(e.notice && e.activity && e.thought, e.id);
    assert.ok(e.say.split(/\s+/).length <= 12, `${e.id} say too long`);
  }
  assert.equal(rhythmForDay(5).id, 'market-day');
  assert.equal(rhythmForDay(0).id, 'rest-sunday');
  assert.equal(weekView(5)[0].id, 'market-day');
  assert.equal(weekView(5)[0].today, true);
});

test('rhythm is soft: needs, window, done-this-week and chance override', () => {
  const fri = { weekday: 'Friday' };
  assert.equal(rhythmSuggestion(base(), { allowed: ['town'], hour: 10, time: fri, rand: () => 0 })?.id, 'market-day');
  const hungry = base(); hungry.needs.hunger = 90;
  assert.equal(rhythmSuggestion(hungry, { allowed: ['town'], hour: 10, time: fri, rand: () => 0 }), null);
  assert.equal(rhythmSuggestion(base(), { allowed: ['town'], hour: 20, time: fri, rand: () => 0 }), null);
  assert.equal(rhythmSuggestion(base(), { allowed: ['home'], hour: 10, time: fri, rand: () => 0 }), null);
  const done = base(); recordRhythm(done, 'market-day', new Date().toISOString());
  assert.equal(rhythmSuggestion(done, { allowed: ['town'], hour: 10, time: fri, rand: () => 0 }), null);
  assert.equal(rhythmSuggestion(base(), { allowed: ['town'], hour: 10, time: fri, rand: () => 0.99 }), null);
});

test('friendship tiers, favours, gifts, jokes and preference memory are bounded', () => {
  assert.equal(friendshipTier({ familiarity: 0 }), 'not met yet');
  assert.equal(friendshipTier({ familiarity: 30 }), 'friend');
  assert.equal(friendshipTier({ familiarity: 80 }), 'dear friend');
  const next = base();
  next.keepers = cleanKeepers({ mabel: { visits: 9, familiarity: 50, lastItem: 'a bowl of soup' } });
  const beat = friendshipBeat(next, 'mabel', { rand: () => 0 });
  assert.equal(beat.kind, 'favour');
  assert.equal(next.keepers.mabel.preference, 'a bowl of soup');
  assert.equal(next.keepers.mabel.favours, 1);
  // favour cooldown: next beat cannot be another favour today
  const beat2 = friendshipBeat(next, 'mabel', { rand: () => 0 });
  assert.notEqual(beat2?.kind, 'favour');
  const stranger = base(); stranger.keepers = cleanKeepers({ petra: { visits: 1, familiarity: 3 } });
  assert.equal(friendshipBeat(stranger, 'petra', { rand: () => 0 }), null);
  assert.equal(friendsView(next)[0].name, 'Mabel');
});

test('home projects: catalog, stages, materials, one at a time, no repeats', () => {
  for (const id of HOME_PROJECT_IDS) {
    assert.ok(STRUCTURES[id], `${id} structure spot`);
    assert.deepEqual(STRUCTURE_NEEDS[id], HOME_PROJECTS[id].needs, `${id} needs`);
    assert.equal(HOME_PROJECTS[id].stages.length, 5);
    assert.ok(HOME_PROJECTS[id].use);
  }
  assert.equal(projectStage('quilt', 0).index, 0);
  assert.equal(projectStage('quilt', 55).index, 2);
  assert.equal(projectStage('quilt', 100).label, 'finished');
  const state = base();
  const pick = chooseHomeProject(state, { rand: () => 0.5 });
  assert.ok(HOME_PROJECT_IDS.includes(pick));
  state.projects = [{ builds: pick, progress: 40 }];
  assert.equal(activeHomeProject(state).builds, pick);
  assert.equal(chooseHomeProject(state, { rand: () => 0.5 }), null); // one at a time
  state.projects = []; state.structures = HOME_PROJECT_IDS.map((kind) => ({ kind }));
  assert.equal(chooseHomeProject(state, { rand: () => 0.5 }), null); // all built
});
