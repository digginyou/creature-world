import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SEASONS, SEASON_IDS, seasonForDate, christmasWindow, ARCS, ARC_IDS,
  chooseArc, startArc, advanceArc, arcView, GOALS, GOAL_IDS, chooseGoal,
  goalProgress, goalView, ensurePhase3, advancePhase3, phase3Suggestion,
  phase3Lines, aboutPhase3, GOAL_REFLECTIONS,
} from '../site/js/phase3Data.js';
import { isChristmas } from '../site/js/christmasData.js';
import { KEEPER_IDS } from '../site/js/townLifeData.js';
import { aboutNoodle } from '../site/js/ui.js';
import { newWorld } from '../brain/state.mjs';
import { localTime } from '../brain/weather.mjs';

const words = (s) => s.trim().split(/\s+/).length;
const at = (month, day, year = 2026) => ({ year, month, day, hour: 12, date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` });
const base = () => ({
  ...newWorld(), name: 'Noodle', ticks: 10,
  needs: { hunger: 20, happiness: 60, curiosity: 50 }, energy: 80,
});

test('season boundaries cover the full Winnipeg year', () => {
  assert.equal(seasonForDate(at(1, 15)).id, 'winter');
  assert.equal(seasonForDate(at(3, 20)).id, 'winter');
  assert.equal(seasonForDate(at(3, 21)).id, 'spring');
  assert.equal(seasonForDate(at(5, 31)).id, 'spring');
  assert.equal(seasonForDate(at(6, 1)).id, 'summer');
  assert.equal(seasonForDate(at(8, 31)).id, 'summer');
  assert.equal(seasonForDate(at(9, 1)).id, 'autumn');
  assert.equal(seasonForDate(at(11, 15)).id, 'autumn');
  assert.equal(seasonForDate(at(11, 16)).id, 'winter');
  assert.equal(seasonForDate(at(12, 25)).id, 'winter');
  // every day of the year lands in exactly one known season
  for (let month = 1; month <= 12; month += 1) {
    for (let day = 1; day <= 28; day += 1) {
      assert.ok(SEASON_IDS.includes(seasonForDate(at(month, day)).id));
    }
  }
  // brain localTime reads the same one season state
  assert.equal(localTime(new Date('2026-12-25T18:00:00Z')).season, 'winter');
  assert.equal(localTime(new Date('2026-07-15T17:00:00Z')).season, 'summer');
});

test('Christmas window preserved exactly, inside winter', () => {
  for (let month = 1; month <= 12; month += 1) {
    for (let day = 1; day <= 31; day += 1) {
      assert.equal(christmasWindow({ month, day }), isChristmas({ month, day }), `${month}/${day}`);
      assert.equal(seasonForDate(at(month, day)).christmas, isChristmas({ month, day }), `${month}/${day}`);
    }
  }
  assert.equal(seasonForDate(at(11, 30)).christmas, false);
  assert.equal(seasonForDate(at(12, 1)).christmas, true);
  assert.equal(seasonForDate(at(1, 2, 2027)).christmas, true);
  assert.equal(seasonForDate(at(1, 3, 2027)).christmas, false);
  const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /if \(christmasOn\) buildChristmas\(scene, anim\)/);
});

test('transitions are gradual and weather nudges the factors', () => {
  const early = seasonForDate(at(3, 10)); // winter, shoulder toward spring
  const boundary = seasonForDate(at(3, 21));
  const late = seasonForDate(at(4, 5));
  assert.equal(early.shoulder, true);
  assert.equal(early.from, 'winter'); assert.equal(early.to, 'spring');
  assert.ok(early.blend < boundary.blend && boundary.blend < late.blend,
    `${early.blend} < ${boundary.blend} < ${late.blend}`);
  assert.equal(seasonForDate(at(7, 15)).shoulder, false);
  assert.equal(seasonForDate(at(7, 15)).blend, 1);
  // melt/puddles/buds rise through spring; green peaks in summer
  assert.ok(seasonForDate(at(4, 10)).factors.melt > seasonForDate(at(2, 10)).factors.melt);
  assert.ok(seasonForDate(at(4, 28)).factors.buds > 0.3);
  assert.ok(seasonForDate(at(7, 15)).factors.green > 0.9);
  assert.ok(seasonForDate(at(7, 15)).factors.pondOpen > 0.8);
  assert.ok(seasonForDate(at(10, 6)).factors.leaves > 0.5);
  assert.ok(seasonForDate(at(10, 6)).factors.harvest > 0.5);
  assert.ok(seasonForDate(at(1, 15)).factors.ice > 0.8);
  // real weather: a deep pack and cold reads snowier than a warm thaw
  const cold = seasonForDate(at(1, 15), { temp: -18, snowDepth: 0.2, sky: 'clear' });
  const thaw = seasonForDate(at(4, 5), { temp: 14, snowDepth: 0.01, sky: 'rain' });
  assert.ok(cold.factors.snow > thaw.factors.snow);
  assert.ok(thaw.factors.puddles > cold.factors.puddles);
  for (const s of [early, boundary, late, cold, thaw]) {
    for (const v of Object.values(s.factors)) assert.ok(v >= 0 && v <= 1);
  }
});

test('seasonal tables are complete for every keeper', () => {
  for (const id of SEASON_IDS) {
    const s = SEASONS[id];
    assert.deepEqual(Object.keys(s.keeperSpecials).sort(), [...KEEPER_IDS].sort(), id);
    assert.ok(s.foods.length >= 3 && s.jobs.length >= 2 && s.projects.length >= 2, id);
    assert.ok(s.props.length >= 3 && s.notice && s.descriptor, id);
    assert.ok(words(s.say) <= 12, `${id} say`);
  }
  const lines = phase3Lines(base(), at(12, 25), { temp: -12, snowDepth: 0.05, sky: 'clear' });
  assert.match(lines, /SEASON: it is winter/);
  assert.match(lines, /Christmas season/);
  assert.match(lines, /mabel:/);
});

test('story arcs: catalog, one at a time, chapter advance, completion', () => {
  assert.ok(ARC_IDS.length >= 4);
  for (const id of ARC_IDS) {
    const arc = ARCS[id];
    assert.ok(arc.chapters.length >= 4, id);
    assert.ok(KEEPER_IDS.includes(arc.keeper), id);
    for (const ch of arc.chapters) {
      assert.ok(ch.title && ch.activity && ch.thought && ch.prop, `${id} chapter`);
      assert.ok(words(ch.say) <= 12, `${id} say: ${ch.say}`);
    }
    assert.ok(words(arc.completion.say) <= 12, id);
  }
  const state = base();
  const t0 = new Date('2026-12-25T18:00:00Z');
  const started = startArc(state, { time: at(12, 25), now: t0 });
  assert.equal(started.arc, 'garden-for-spring'); // winter-fitting first
  assert.equal(chooseArc(state, { time: at(12, 25), now: t0 }), null); // one at a time
  assert.equal(startArc(state, { time: at(12, 25), now: t0 }), null);
  // same-day relevant activity does not advance: chapters span days
  assert.equal(advanceArc(state, { location: 'shops', activity: 'dreaming over seed catalogues', now: t0 }), null);
  // irrelevant activity a day later does not advance either
  const t1 = new Date(t0.getTime() + 86400e3);
  assert.equal(advanceArc(state, { location: 'park', activity: 'sitting on the bench', now: t1 }), null);
  const ev = advanceArc(state, { location: 'shops', activity: 'dreaming over seed catalogues with June', now: t1 });
  assert.equal(ev.kind, 'arc-chapter');
  assert.equal(arcView(state).chapter, 1);
  // walk the rest, a day apart, to completion + cooldown
  let now = t1;
  let last = null;
  for (let i = 0; i < 3; i += 1) {
    now = new Date(now.getTime() + 86400e3);
    const ch = ARCS[state.storyArc.id].chapters[state.storyArc.chapter];
    last = advanceArc(state, { location: ch.location, activity: ch.activity, now });
  }
  assert.equal(last.kind, 'arc-complete');
  assert.equal(state.storyArc, null);
  assert.equal(state.arcHistory.at(-1).id, 'garden-for-spring');
  assert.equal(chooseArc(state, { time: at(12, 29), now }), null); // cooldown week
  const after = new Date(now.getTime() + 8 * 86400e3);
  assert.notEqual(chooseArc(state, { time: at(1, 6, 2027), now: after }), 'garden-for-spring');
});

test('year goal is picked deterministically from personality', () => {
  const sociable = base();
  sociable.personality.traits = { bravery: 20, tidiness: 20, pride: 20, sentimentality: 20, mischief: 20, sociability: 100 };
  assert.equal(chooseGoal(sociable, { year: 2026 }), 'befriend-keepers');
  const proud = base();
  proud.personality.traits = { bravery: 20, tidiness: 20, pride: 100, sentimentality: 20, mischief: 20, sociability: 20 };
  assert.equal(chooseGoal(proud, { year: 2026 }), 'make-twelve');
  // same traits, same pick, every time; last year's goal excluded
  assert.equal(chooseGoal(sociable, { year: 2027 }), chooseGoal(sociable, { year: 2027 }));
  sociable.goalHistory = [{ id: 'befriend-keepers', year: 2026, completedAt: null, finished: true }];
  assert.notEqual(chooseGoal(sociable, { year: 2027 }), 'befriend-keepers');
  for (const id of GOAL_IDS) assert.ok(words(GOALS[id].say) <= 12, id);
});

test('goal milestones celebrate once, completion picks the next goal', () => {
  const state = base();
  state.personality.traits = { bravery: 20, tidiness: 20, pride: 100, sentimentality: 20, mischief: 20, sociability: 20 };
  const t = at(1, 10, 2027);
  const ensured = ensurePhase3(state, { now: new Date('2027-01-10T18:00:00Z'), time: t });
  Object.assign(state, ensured.state);
  assert.equal(state.yearGoal.id, 'make-twelve');
  assert.equal(goalProgress(state), 0);
  state.structures = [{ kind: 'stool' }, { kind: 'shelf' }, { kind: 'lamp' }];
  let events = advancePhase3(state, { location: 'workbench', activity: 'making a lamp', time: t, now: new Date('2027-02-01T18:00:00Z') });
  const milestone = events.find((e) => e.kind === 'goal-milestone');
  assert.ok(milestone, JSON.stringify(events));
  assert.ok(words(milestone.say) <= 12 && words(milestone.thought) <= 12);
  assert.ok(milestone.journal.length > milestone.say.length);
  // same progress again: no repeat celebration
  events = advancePhase3(state, { location: 'workbench', activity: 'making a lamp', time: t, now: new Date('2027-02-02T18:00:00Z') });
  assert.equal(events.find((e) => e.kind === 'goal-milestone'), undefined);
  state.structures = Array.from({ length: 12 }, (_, i) => ({ kind: `thing-${i}` }));
  events = advancePhase3(state, { location: 'workbench', activity: 'finishing the last thing', time: t, now: new Date('2027-06-01T18:00:00Z') });
  assert.ok(events.find((e) => e.kind === 'goal-complete'));
  assert.equal(state.goalHistory.at(-1).id, 'make-twelve');
  assert.ok(state.yearGoal && state.yearGoal.id !== 'make-twelve'); // next goal chosen
});

test('yearly rollover archives the old goal and picks a new one', () => {
  const state = base();
  const ensured = ensurePhase3(state, { now: new Date('2026-12-25T18:00:00Z'), time: at(12, 25) });
  Object.assign(state, ensured.state);
  const first = state.yearGoal.id;
  assert.equal(state.season.id, 'winter');
  assert.equal(state.season.christmas, true);
  const rolled = ensurePhase3(state, { now: new Date('2027-01-01T18:00:00Z'), time: at(1, 1, 2027) });
  assert.equal(rolled.state.yearGoal.year, 2027);
  assert.notEqual(rolled.state.yearGoal.id, first);
  assert.equal(rolled.state.goalHistory.at(-1).id, first);
  assert.ok(rolled.events.find((e) => e.kind === 'goal-chosen'));
});

test('old and corrupt worlds migrate cleanly', () => {
  const old = { name: 'Noodle', books: [], journal: [], personality: undefined };
  const { state, changed } = ensurePhase3(old, { now: new Date('2026-12-25T18:00:00Z'), time: at(12, 25) });
  assert.equal(changed, true);
  assert.ok(state.storyArc && state.yearGoal && state.season.id === 'winter');
  const corrupt = { storyArc: { id: 'nope', chapter: 99 }, yearGoal: 'junk', arcHistory: [null], goalHistory: 'x', season: 7 };
  const cleaned = ensurePhase3(corrupt, { now: new Date('2026-07-15T17:00:00Z'), time: at(7, 15) });
  assert.ok(ARC_IDS.includes(cleaned.state.storyArc.id));
  assert.ok(GOAL_IDS.includes(cleaned.state.yearGoal.id));
  assert.equal(cleaned.state.season.id, 'summer');
  // a clean state is left alone (no save churn every wake)
  const again = ensurePhase3(cleaned.state, { now: new Date('2026-07-15T18:00:00Z'), time: at(7, 15) });
  assert.equal(again.changed, false);
  assert.deepEqual(again.events, []);
});

test('About shows season, arc and goal with no raw numbers', () => {
  const state = base();
  Object.assign(state, ensurePhase3(state, { now: new Date('2026-12-25T18:00:00Z'), time: at(12, 25) }).state);
  const about = aboutNoodle(state);
  assert.ok(about.phase3.goal && about.phase3.arc && about.phase3.season);
  const strings = JSON.stringify(about.phase3, (k, v) => (k === 'fill' ? undefined : v));
  assert.doesNotMatch(strings, /\d/, strings);
  assert.ok(about.phase3.goal.fill >= 0 && about.phase3.goal.fill <= 1);
  const direct = aboutPhase3(state, at(12, 25));
  assert.doesNotMatch(JSON.stringify(direct, (k, v) => (k === 'fill' ? undefined : v)), /\d/);
  // diary view may use gentle progress wording
  assert.ok(goalView(state).progressWords);
});

test('suggestions are soft and every bubble line is short', () => {
  const state = base();
  Object.assign(state, ensurePhase3(state, { now: new Date('2026-12-25T18:00:00Z'), time: at(12, 25) }).state);
  const hungry = { ...state, needs: { hunger: 90, happiness: 50, curiosity: 50 } };
  assert.equal(phase3Suggestion(hungry, { allowed: ['shops', 'park', 'garden'], time: at(12, 25), rand: () => 0 }), null);
  const tired = { ...state, energy: 10 };
  assert.equal(phase3Suggestion(tired, { allowed: ['shops'], time: at(12, 25), rand: () => 0 }), null);
  const suggestion = phase3Suggestion(state, { allowed: ['shops', 'park', 'garden'], time: at(12, 25), rand: () => 0 });
  assert.ok(suggestion && words(suggestion.say) <= 12);
  for (const line of GOAL_REFLECTIONS) assert.ok(words(line.say) <= 12, line.say);
  for (const id of SEASON_IDS) assert.ok(words(SEASONS[id].say) <= 12);
});

test('seasonal builder is merged, gated and after the Low merge', () => {
  const seasonal = readFileSync(new URL('../site/js/seasonal.js', import.meta.url), 'utf8');
  assert.match(seasonal, /mergeGeometries/);
  assert.match(seasonal, /lowDetail\(\)/);
  assert.match(seasonal, /seasonForDate/);
  assert.match(seasonal, /arcView/);
  const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.ok(main.indexOf('buildSeasonal(scene') > main.indexOf('mergeStatic(scene'),
    'seasonal groups must survive the Low mergeStatic pass');
  assert.match(main, /seasonal\.set\(/);
  assert.match(main, /let debugcamOverlay = null;/);
});
