// The bench scene, end to end through the real decision path: the brain's
// words -> activityPose -> mainSpotFor -> benchWorkFor -> framePose ->
// contactToHips/workGrip with the real seat transform from nav.js. This is
// the path main.js and creature.js run; if it breaks here, it breaks live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { activityPose, mainSpotFor, framePose, potterDecision } from '../site/js/poseLogic.js';
import { benchWorkFor, contactForCreation, contactToHips, hipsToWorld, workGrip, workCycle, BENCH_Y } from '../site/js/buildStages.js';
import { SPOTS } from '../site/js/nav.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const worldWith = (activity, projects, inventions = []) => ({
  now: { location: 'workbench', activity },
  projects,
  inventions,
});
const SIGNPOST_96 = { name: 'signpost', builds: 'signpost', progress: 96 };
const BIRDHOUSE_38 = { name: 'birdhouse', builds: 'birdhouse', progress: 38 };
const STOOL_55 = { name: 'A three-legged stool', kind: 'stool', progress: 55 };

test('bench activities read as tinkering, whatever the wording', () => {
  assert.equal(activityPose('building birdhouse'), 'tinker');
  assert.equal(activityPose('building a birdhouse'), 'tinker');
  assert.equal(activityPose('building a signpost'), 'tinker');
  assert.equal(activityPose('calibrating draft trap'), 'tinker');
  assert.equal(activityPose('making a stool'), null); // wording alone need not say it; the bench override covers it
  assert.equal(activityPose('drafting plans'), 'write');
  assert.equal(activityPose('pottering'), null);
  assert.equal(mainSpotFor('workbench', 'building birdhouse'), 'workbench');
  assert.equal(mainSpotFor('workbench', 'thinking it over'), 'benchPace');
});

test('the bench holds the project the activity names, not the furthest along', () => {
  const bird = benchWorkFor(worldWith('building birdhouse', [SIGNPOST_96, BIRDHOUSE_38]));
  assert.equal(bird.source, 'project');
  assert.equal(bird.item.name, 'birdhouse');
  assert.equal(bird.tool, 'hammer'); // 38%: framing
  assert.ok(bird.contact, 'project work needs a bench contact point');

  const sign = benchWorkFor(worldWith('building a signpost', [SIGNPOST_96, BIRDHOUSE_38]));
  assert.equal(sign.item.name, 'signpost');
  assert.equal(sign.tool, 'brush'); // 96%: finishing

  const generic = benchWorkFor(worldWith('pottering', [SIGNPOST_96, BIRDHOUSE_38]));
  assert.equal(generic.item.name, 'signpost', 'unnamed work falls back to furthest along');

  const making = benchWorkFor(worldWith('making a stool', [BIRDHOUSE_38], [STOOL_55]));
  assert.equal(making.source, 'creation');
  assert.equal(making.tool, 'hammer');

  assert.equal(benchWorkFor(worldWith('building birdhouse', [], [])), null);
  assert.equal(benchWorkFor(worldWith('building birdhouse', [{ ...BIRDHOUSE_38, doneAt: 'x' }])), null, 'finished projects leave the bench');
});

test('seated at the bench with work waiting, the pose is tinker', () => {
  const seat = SPOTS.workbench;
  for (const activity of ['building birdhouse', 'building a signpost', 'calibrating draft trap', 'pottering', 'drafting plans', 'making a stool']) {
    const pose = framePose({
      walking: false, target: 'workbench', main: mainSpotFor('workbench', activity),
      spotPose: seat.pose, actPose: activityPose(activity), benchActive: true,
    });
    assert.equal(pose, 'tinker', `"${activity}" at the bench should tinker, got ${pose}`);
  }
  // walking and timer poses still win
  assert.equal(framePose({ walking: true, target: 'workbench', main: 'workbench', spotPose: 'tinker', actPose: 'tinker', benchActive: true }), 'walk');
  assert.equal(framePose({ walking: false, target: 'workbench', main: 'workbench', spotPose: 'tinker', actPose: 'tinker', benchActive: true, timerPose: 'hop' }), 'hop');
  // away from the bench, the corner's own pose rules
  assert.equal(framePose({ walking: false, target: 'benchPace', main: 'workbench', spotPose: 'think', actPose: 'tinker', benchActive: true }), 'think');
});

test('bench work keeps him at the bench; pacing breaks are short', () => {
  // seeded rand for determinism
  let seed = 7;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let atBench = 0;
  let total = 0;
  let target = 'workbench';
  let until = 0;
  for (let t = 0; t < 3600; t += 1) {
    if (target === 'workbench') atBench += 1;
    total += 1;
    until -= 1;
    if (until <= 0) {
      const d = potterDecision({ target, main: 'workbench', group: ['workbench', 'benchPace'], benchActive: true, rand });
      if (d.go) target = d.go;
      until = d.until;
      if (target === 'benchPace') assert.ok(d.until <= 8, `pace break too long: ${d.until}`);
    }
  }
  assert.ok(atBench / total > 0.8, `bench work should keep him at the bench, was ${(100 * atBench / total).toFixed(0)}%`);
  // without bench work, pottering still drifts
  const drift = potterDecision({ target: 'workbench', main: 'workbench', group: ['workbench', 'benchPace'], benchActive: false, rand: () => 0.5 });
  assert.equal(drift.go, 'benchPace');
});

test('hands stay above the benchtop in world space and the tip lands on the work', () => {
  const seat = SPOTS.workbench;
  const cases = [
    { label: 'birdhouse (hammer)', contact: benchWorkFor(worldWith('building birdhouse', [BIRDHOUSE_38])).contact, tool: 'hammer' },
    { label: 'signpost (brush)', contact: benchWorkFor(worldWith('building a signpost', [SIGNPOST_96])).contact, tool: 'brush' },
    { label: 'creation (hammer)', contact: contactForCreation(0.35), tool: 'hammer' },
    { label: 'creation (saw)', contact: contactForCreation(0.2), tool: 'saw' },
    { label: 'clock (driver)', contact: contactForCreation(0.3), tool: 'driver' },
  ];
  for (const { label, contact, tool } of cases) {
    const c = contactToHips(contact, seat.pos, seat.face);
    const benchLocalY = contactToHips([contact[0], BENCH_Y, contact[2]], seat.pos, seat.face)[1];
    let closest = Infinity;
    let strikeClosest = Infinity;
    for (let t = 0; t < 20; t += 0.01) {
      const g = workGrip(c, tool, t, benchLocalY);
      const wristWorld = hipsToWorld(g.wrist, seat.pos, seat.face);
      const holdWorld = hipsToWorld(g.hold, seat.pos, seat.face);
      assert.ok(wristWorld[1] >= BENCH_Y + 0.02, `${label}: working wrist below benchtop at t=${t.toFixed(2)} (${wristWorld[1].toFixed(3)})`);
      assert.ok(holdWorld[1] >= BENCH_Y + 0.005, `${label}: holding hand below benchtop at t=${t.toFixed(2)} (${holdWorld[1].toFixed(3)})`);
      const tipWorld = hipsToWorld(g.tipPoint, seat.pos, seat.face);
      closest = Math.min(closest, dist(tipWorld, contact));
      if (g.cycle.strike > 0.9) strikeClosest = Math.min(strikeClosest, dist(tipWorld, contact));
    }
    assert.ok(closest <= 0.02, `${label}: tip never reaches the contact (closest ${closest.toFixed(3)})`);
    if (tool === 'hammer') assert.ok(strikeClosest <= 0.02, `${label}: tip off contact at strike (${strikeClosest.toFixed(3)})`);
  }
});

test('the work cycle reads at a glance: short bursts, clear strikes', () => {
  let taps = 0;
  let wasStruck = false;
  let active = 0;
  let samples = 0;
  let sawStroke = 0;
  for (let t = 0; t < 30; t += 0.01) {
    const h = workCycle(t, 'hammer');
    const struck = h.strike > 0.5;
    if (struck && !wasStruck) taps += 1;
    wasStruck = struck;
    if (h.active) active += 1;
    samples += 1;
    sawStroke = Math.max(sawStroke, Math.abs(workCycle(t, 'saw').stroke));
  }
  assert.ok(taps >= 15, `hammer should land regularly in 30s (got ${taps} taps)`);
  const frac = active / samples;
  assert.ok(frac > 0.5 && frac < 0.8, `active fraction ${frac.toFixed(2)} should dominate but leave pauses`);
  assert.ok(sawStroke > 0.07, `saw stroke too timid to read (${sawStroke.toFixed(3)})`);
});
