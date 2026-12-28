// Audit H6/H7 regression tests.
//
// H6: builders were never executed by tests/CI — harness.mjs and
// audit.mjs imported `three`, which package.json never declared, and
// neither ran in CI. H7: audit.mjs imported kit.js with a stale ?v=
// suffix, a different module instance from the builders' kit, so its
// --low numbers measured full-detail geometry; it also omitted the
// café/seasonal/belongings/etc. builders and part of main's merge
// exclude-set.
//
// These tests are structural and need no three.js install (CI runs
// npm test before installing it), except the last one, which executes
// the harness and the Low audit for real when three is installed and
// skips otherwise — in CI the dedicated harness/audit steps after the
// install step provide that execution.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, root), 'utf8');
const pkg = JSON.parse(read('package.json'));
const indexHtml = read('site/index.html');
const main = read('site/js/main.js');
const harness = read('harness.mjs');
const audit = read('audit.mjs');
const workflow = read('.github/workflows/live.yml');

// main.js builder function -> harness/audit step name
const BUILDERS = {
  buildHouse: 'house',
  buildReadingGarden: 'readingGarden',
  buildOutdoors: 'outdoors',
  buildShops: 'shops',
  buildTown: 'town',
  buildCafeBakery: 'cafeBakery',
  buildChristmas: 'christmas',
  buildGrandLibrary: 'grandLibrary',
  buildLibraryCourtyard: 'courtyard',
  buildKeepers: 'keepers',
  buildSeasonal: 'seasonal',
  makeSky: 'sky',
  makeCreature: 'creature',
  makeBelongings: 'belongings',
  makeRenovation: 'renovation',
  makeGrove: 'grove',
};

function mainBuilderOrder() {
  return Object.entries(BUILDERS)
    .map(([fn, name]) => {
      const at = main.search(new RegExp(`\\b${fn}\\s*\\(`));
      assert.ok(at >= 0, `main.js no longer calls ${fn} — update BUILDERS and harness/audit together`);
      return { name, at };
    })
    .sort((a, b) => a.at - b.at)
    .map(({ name }) => name);
}

test('H6: three is an exact devDependency pin matching the site importmap', () => {
  const cdn = indexHtml.match(/three@(\d+\.\d+\.\d+)\//)?.[1];
  assert.ok(cdn, 'site/index.html importmap no longer pins a three version');
  assert.equal(pkg.devDependencies?.three, cdn,
    'headless three must be the version the browser loads');
  assert.match(pkg.devDependencies.three, /^\d+\.\d+\.\d+$/,
    'three must be pinned exactly, no ^/~ range');
  assert.equal(pkg.dependencies?.three, undefined,
    'three is verification-only; the site loads it from the CDN');
});

test('H6: harness and audit scripts exist', () => {
  assert.equal(pkg.scripts?.harness, 'node harness.mjs');
  assert.equal(pkg.scripts?.audit, 'node audit.mjs');
  assert.equal(pkg.scripts?.['audit:low'], 'node audit.mjs --low');
});

test('H6: CI installs three and runs harness + Low audit on push, before the live tick', () => {
  const install = workflow.indexOf('npm install --ignore-scripts');
  const harnessStep = workflow.indexOf('npm run harness');
  const auditStep = workflow.indexOf('npm run audit:low');
  const liveStep = workflow.indexOf('node brain/tick.mjs');
  assert.ok(install >= 0, 'workflow never installs the pinned three');
  assert.ok(harnessStep > install, 'harness step must come after the install');
  assert.ok(auditStep > install, 'audit:low step must come after the install');
  assert.ok(liveStep > auditStep, 'verification steps must precede the live tick step');
  // Push-only, so scheduled wake ups do not pay for the install.
  for (const at of [install, harnessStep, auditStep]) {
    const stepStart = workflow.lastIndexOf('- name:', at);
    assert.match(workflow.slice(stepStart, at), /if: github\.event_name == 'push'/,
      'install/harness/audit steps must be push-gated');
  }
});

test('H7: harness and audit derive the kit ?v= suffix from main.js, never hardcode it', () => {
  for (const [label, src] of [['harness.mjs', harness], ['audit.mjs', audit]]) {
    assert.doesNotMatch(src, /\?v=\d/, `${label} hardcodes a cache version`);
    assert.match(src, /readFileSync\(new URL\('\.\/site\/js\/main\.js'/,
      `${label} must read the current version from main.js`);
    assert.match(src, /versions\.length !== 1/,
      `${label} must fail loud on a non-uniform site version`);
    assert.match(src, /const load = \(name\) => import\(`\.\/site\/js\/\$\{name\}\.js\$\{V\}`\)/,
      `${label} must import kit and builders with the derived suffix`);
    assert.match(src, /await load\('kit'\)/, `${label} must load kit through the same suffix`);
  }
});

test('H7: the site itself carries one uniform ?v= version', () => {
  const versions = new Set();
  const collect = (src) => {
    for (const m of src.matchAll(/\?v=([A-Za-z0-9]+)/g)) versions.add(m[1]);
  };
  collect(indexHtml);
  for (const file of readdirSync(new URL('site/js/', root))) {
    if (file.endsWith('.js')) collect(read(`site/js/${file}`));
  }
  assert.equal(versions.size, 1,
    `site ?v= versions are not uniform: ${[...versions].join(', ')}`);
  // And main.js, the file harness/audit read, carries that same one.
  const mainVersions = new Set([...main.matchAll(/\?v=([A-Za-z0-9]+)/g)].map((m) => m[1]));
  assert.deepEqual([...mainVersions], [...versions]);
});

test('H6/H7: harness and audit execute every builder main.js runs, in main.js order', () => {
  const expected = mainBuilderOrder();
  assert.ok(expected.includes('cafeBakery') && expected.includes('seasonal')
    && expected.includes('belongings'), 'expected list lost a Phase 1/3 builder');
  const harnessSteps = [...harness.matchAll(/\bstep\('(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(harnessSteps, expected, 'harness builder list/order drifted from main.js');
  const auditSteps = [...audit.matchAll(/\['(\w+)', \(s\)/g)].map((m) => m[1]);
  assert.deepEqual(auditSteps, expected, 'audit builder list/order drifted from main.js');
});

test('H7: audit merges where main merges, with main\'s exact exclude-set', () => {
  // Courtyard is the last pre-merge builder, keepers the first
  // post-merge one — in both main.js and audit.mjs.
  const pre = audit.indexOf('preMergeBuilders');
  const post = audit.indexOf('postMergeBuilders');
  assert.ok(audit.indexOf("'courtyard'") > pre && audit.indexOf("'courtyard'") < post);
  assert.ok(audit.indexOf("'keepers'") > post);
  const runPre = audit.indexOf('runBuilders(preMergeBuilders)');
  const merge = audit.indexOf('kit.mergeStatic(scene, exclude)');
  const runPost = audit.indexOf('runBuilders(postMergeBuilders)');
  assert.ok(runPre >= 0 && merge > runPre && runPost > merge,
    'audit must merge between the pre- and post-merge builder lists');
  assert.ok(main.indexOf('mergeStatic(scene, exclude)') > main.indexOf('buildLibraryCourtyard(')
    && main.indexOf('mergeStatic(scene, exclude)') < main.indexOf('buildKeepers('),
    'main.js merge position moved — re-mirror it in audit.mjs');

  const excludeLines = (src) => src.split('\n')
    .filter((line) => line.includes('exclude.add'))
    .map((line) => line.trim().replaceAll('snowables', 'snow'));
  assert.deepEqual(excludeLines(audit), excludeLines(main),
    'audit merge exclude-set drifted from main.js (flames/halos, lamps, caps, hide)');
});

test('H7: Low flag is set on the shared kit before any builder runs', () => {
  assert.ok(audit.indexOf('kit.setLowDetail(low)') < audit.indexOf('runBuilders(preMergeBuilders)'));
  assert.match(audit, /kit\.lowDetail\(\) !== low/, 'audit must verify the flag landed');
  assert.match(harness, /kit\.setLowDetail\(false\)/, 'harness builds full detail explicitly');
});

const threeInstalled = existsSync(new URL('node_modules/three/package.json', root));
test('H6/H7: builders execute headlessly (harness + Low audit) when three is installed',
  { skip: threeInstalled ? false : 'three not installed; CI runs harness/audit steps after npm install' },
  () => {
    const cwd = fileURLToPath(root);
    const harnessOut = execFileSync(process.execPath, ['harness.mjs'],
      { cwd, encoding: 'utf8', timeout: 180_000 });
    assert.match(harnessOut, /HARNESS CLEAN/);
    for (const name of mainBuilderOrder()) {
      assert.match(harnessOut, new RegExp(`"${name}":\\d+`), `harness did not report builder ${name}`);
    }
    const auditOut = execFileSync(process.execPath, ['audit.mjs', '--low'],
      { cwd, encoding: 'utf8', timeout: 180_000 });
    assert.match(auditOut, /lowDetail: true/);
    assert.match(auditOut, /MERGE\s+\{"removed":[1-9]\d*,"merged":[1-9]\d*,"excluded":[1-9]\d*\}/);
    const total = auditOut.match(/TOTAL LOW (\{.*\})/)?.[1];
    assert.ok(total, 'audit --low printed no TOTAL LOW line');
    const { meshes, tris } = JSON.parse(total);
    assert.ok(meshes > 0 && tris > 0, 'Low totals must be positive');
    // No builder may report negative tris (sky.apply mutating earlier
    // instanced counts once did exactly that).
    for (const m of auditOut.matchAll(/"tris":(-?\d+)/g)) {
      assert.ok(Number(m[1]) >= 0, `negative tris in audit output: ${m[0]}`);
    }
  });
