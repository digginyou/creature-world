import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { newWorld, wipeOddInventions, inventionMatcher, creationKindFor, plainCreationName, BANNED_CREATION_WORDS } from '../brain/state.mjs';
import { applyDecision } from '../brain/mind.mjs';
import { tick } from '../brain/tick.mjs';

// A small world in the odd-invention era: two finished oddities, one
// half-built, memories that name them, and innocent winter entries that
// must survive the wipe untouched.
function oddWorld() {
  const state = newWorld();
  state.inventions = [
    { id: 'invention-1', name: 'The Pinecone Spite Indicator', description: 'It measures spite.', progress: 100, parts: [], inspiredBy: ['a frozen pinecone'] },
    { id: 'invention-2', name: 'The Moral-Rectitude Magistrate', description: 'It judges.', progress: 100, parts: [], inspiredBy: ['a rusted bolt'] },
    { id: 'invention-3', name: 'The Ice-Locked Chronometer', description: 'It ticks in the cold.', progress: 25, parts: [], inspiredBy: ['a frosty pebble'] },
  ];
  state.finds = [
    { id: 'find-1', name: 'a frozen pinecone', kind: 'pinecone', used: true },
    { id: 'find-2', name: 'a rusted bolt', kind: 'bolt', used: true },
    { id: 'find-3', name: 'a frosty pebble', kind: 'stone' },
  ];
  state.journal = [
    { at: '2026-12-10T10:00:00Z', location: 'workbench', text: 'The Pinecone Spite Indicator is finished. The needle points at the pinecone. Justice.' },
    { at: '2026-12-10T11:00:00Z', location: 'workbench', text: 'I bolted the magistrate firmly into a bureaucratic tribunal of my own making.' },
    { at: '2026-12-10T12:00:00Z', location: 'park', text: 'Despite the cold I walked to the pond and the ice held my weight.' },
    { at: '2026-12-10T13:00:00Z', location: 'park', text: 'Found an ice-locked acorn under the bench. It is a treasure now.' },
    { at: '2026-12-10T14:00:00Z', location: 'garden', text: 'Frost on every twig this morning. The garden looks dusted with sugar.' },
    { at: '2026-12-10T15:00:00Z', location: 'workbench', text: 'The chronometer ticks slower when I glare at it. Suspicious.' },
  ];
  state.milestones = [
    { at: '2026-12-10T10:00:00Z', text: 'Finished The Pinecone Spite Indicator at the workbench.' },
    { at: '2026-12-09T10:00:00Z', text: 'A tree came down in the garden and I kept the good wood.' },
  ];
  state.self = 'I am a round white-glazed biped. I am becoming someone who builds fine instruments out of spite for condescending pinecones. I love frozen puddles.';
  state.story = 'My life began in my tiny Winnipeg home. My treasures include an ice-locked acorn and a frozen pinecone. I have completed grand inventions at the workbench, including The Pinecone Spite Indicator and The Moral-Rectitude Magistrate. I have spent my recent hours building signposts.';
  state.now = { location: 'workbench', activity: 'building a new invention', thought: 'The chronometer needs one more gear.', say: 'Tick!', mood: 'proud', source: 'gemini' };
  return state;
}

test('the wipe removes the odd inventions and every memory of them', () => {
  const before = oddWorld();
  const { state, changed, report } = wipeOddInventions(before, new Date('2026-12-15T22:00:00Z'));
  assert.equal(changed, true);
  assert.equal(state.oddInventionsWipedAt, '2026-12-15T22:00:00.000Z');
  assert.deepEqual(state.inventions, []);
  assert.equal(report.inventions, 3);
  // the three naming entries go; the innocent winter ones stay word for word
  assert.deepEqual(state.journal.map((j) => j.text), [
    'Despite the cold I walked to the pond and the ice held my weight.',
    'Found an ice-locked acorn under the bench. It is a treasure now.',
    'Frost on every twig this morning. The garden looks dusted with sugar.',
  ]);
  assert.equal(report.journalRemoved, 3);
  assert.deepEqual(state.milestones.map((m) => m.text), ['A tree came down in the garden and I kept the good wood.']);
  assert.equal(report.milestonesRemoved, 1);
  // treasures glued into the wiped things are back on the shelf
  assert.ok(state.finds.every((f) => !f.used));
  assert.equal(report.findsReset, 2);
  // self and story lose only the sentences that name the wiped things
  assert.equal(state.self, 'I am a round white-glazed biped. I love frozen puddles.');
  assert.equal(state.story, 'My life began in my tiny Winnipeg home. My treasures include an ice-locked acorn and a frozen pinecone. I have spent my recent hours building signposts.');
  // he cannot still be mid-build on a thing that no longer exists
  assert.equal(report.nowReset, true);
  assert.equal(state.now.activity, 'pottering');
  assert.equal(state.now.location, 'workbench');
  assert.equal(state.now.mood, 'proud');
});

test('the wipe is idempotent and leaves everything else byte-identical', () => {
  const first = wipeOddInventions(oddWorld(), new Date('2026-12-15T22:00:00Z'));
  const second = wipeOddInventions(first.state, new Date('2026-12-16T10:00:00Z'));
  assert.equal(second.changed, false);
  assert.deepEqual(second.state, first.state);
  // a world with no odd inventions still gets the guard flag, nothing else moves
  const clean = newWorld();
  const wiped = wipeOddInventions(clean, new Date('2026-12-15T22:00:00Z'));
  assert.equal(wiped.changed, true);
  assert.equal(wiped.report.inventions, 0);
  assert.equal(wiped.report.journalRemoved, 0);
  const { oddInventionsWipedAt, ...rest } = wiped.state;
  const { oddInventionsWipedAt: _flag, ...cleanRest } = clean;
  assert.deepEqual(rest, cleanRest);
});

test('the matcher needs word boundaries and distinctive fragments', () => {
  const matches = inventionMatcher([{ name: 'The Pinecone Spite Indicator' }, { name: 'The Ice-Locked Chronometer' }]);
  assert.equal(matches('despite everything, the pond froze'), false); // 'despite' is not 'spite'
  assert.equal(matches('my ice-locked acorn'), false); // a treasure, not the chronometer
  assert.equal(matches('the spite indicator hums'), true);
  assert.equal(matches('a chronometer of ice'), true);
  assert.equal(matches('frost on the pinecone'), false);
});

const benchTime = { weekday: 'Tue', date: '2026-12-15', clock: '10:00', season: 'winter' };
function benchWorld() {
  const state = newWorld();
  state.finds = [
    { id: 'find-1', name: 'a smooth grey pebble', kind: 'stone' },
    { id: 'find-2', name: 'a sturdy twig', kind: 'stick' },
    { id: 'find-3', name: 'a brass button', kind: 'button' },
  ];
  return state;
}
const stoolParts = [
  { shape: 'cylinder', size: [0.4, 0.04, 0.4], pos: [0, 0.42, 0], material: 'wood', color: '#8a6a45' },
  { shape: 'cylinder', size: [0.03, 0.42, 0.03], pos: [0.12, 0.21, 0.1], material: 'wood', color: '#7a5a38' },
  { shape: 'cylinder', size: [0.03, 0.42, 0.03], pos: [-0.12, 0.21, 0.1], material: 'wood', color: '#7a5a38' },
  { shape: 'cylinder', size: [0.03, 0.42, 0.03], pos: [0, 0.21, -0.13], material: 'wood', color: '#7a5a38' },
];
function decide(state, decision) {
  return applyDecision({ state, decision, weather: null, time: benchTime, allowed: ['workbench'], reason: null, source: 'gemini', now: new Date('2026-12-15T22:00:00Z') });
}

test('a realistic creation is accepted and records its kind', () => {
  const state = decide(benchWorld(), {
    location: 'workbench', activity: 'making a stool', thought: 'Three legs. Sturdy.', say: 'A stool!',
    creation: { name: 'A three-legged stool', kind: 'stool', description: 'A sturdy little stool for the workbench corner.', parts: stoolParts },
  });
  assert.equal(state.inventions.length, 1);
  assert.equal(state.inventions[0].name, 'A three-legged stool');
  assert.equal(state.inventions[0].kind, 'stool');
  assert.equal(state.inventions[0].progress, 25);
  assert.ok(state.finds.filter((f) => f.used).length >= 2);
});

test('an odd-era name is renamed for the real thing it describes', () => {
  const state = decide(benchWorld(), {
    location: 'workbench', activity: 'building', thought: 'It will judge the floor.', say: 'Behold!',
    creation: { name: 'The Pinecone Spite Stool of Moral Rectitude', kind: 'stool', description: 'A stool that measures spite.', parts: stoolParts },
  });
  assert.equal(state.inventions.length, 1);
  assert.equal(state.inventions[0].name, 'A wooden stool');
  assert.equal(state.inventions[0].kind, 'stool');
  assert.equal(BANNED_CREATION_WORDS.test(state.inventions[0].description), false);
});

test('an odd proposal with no real thing behind it is not started', () => {
  const state = decide(benchWorld(), {
    location: 'workbench', activity: 'building', thought: 'Entropy must be defied.', say: 'Behold!',
    creation: { name: 'The Entropy-Defying Sovereignty Engine', description: 'It defies entropy and parliament.', parts: stoolParts },
  });
  assert.equal(state.inventions.length, 0);
  assert.ok(state.finds.every((f) => !f.used));
});

test('the legacy invention field still works for a clean name', () => {
  const state = decide(benchWorld(), {
    location: 'workbench', activity: 'making', thought: 'Warm socks.', say: 'Cozy!',
    invention: { name: 'Sock Warmer', parts: [{ shape: 'box' }] },
  });
  assert.equal(state.inventions.length, 1);
  assert.equal(state.inventions[0].name, 'Sock Warmer');
});

test('creation kinds and plain names', () => {
  assert.equal(creationKindFor('A clay teapot'), 'teapot');
  assert.equal(creationKindFor('A small bird feeder'), 'bird feeder');
  assert.equal(creationKindFor('The Grand Contraption'), null);
  assert.equal(plainCreationName('stool', stoolParts), 'A wooden stool');
  assert.equal(plainCreationName('lamp', [{ material: 'brass' }]), 'A brass lamp');
});

test('a wake wipes the odd era even when the gap gate skips the decision', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'cw-'));
  try {
    const file = path.join(dir, 'world.json');
    const state = oddWorld();
    state.updatedAt = '2026-12-15T22:00:00.000Z'; // just lived: the next wake is inside the gap
    state.ticks = 7;
    await writeFile(file, JSON.stringify(state));
    const logs = [];
    await tick({ file, env: { MIN_GAP_MINUTES: '30' }, fetchImpl: async () => { throw new Error('no network in this test'); }, now: new Date('2026-12-15T22:02:00Z'), log: (m) => logs.push(m) });
    const saved = JSON.parse(await readFile(file, 'utf8'));
    assert.deepEqual(saved.inventions, []);
    assert.ok(saved.oddInventionsWipedAt);
    assert.equal(saved.ticks, 7); // the wipe is not a lived moment
    assert.equal(saved.updatedAt, '2026-12-15T22:00:00.000Z');
    assert.ok(logs.some((m) => m.includes('Odd inventions wiped')));
  } finally {
    await rm(dir, { recursive: true });
  }
});
