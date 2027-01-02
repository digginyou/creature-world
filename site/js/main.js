// Puts the world on screen and keeps it in step with the brain's latest save.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildHouse } from './house.js?v=20270101b';
import { buildGrandLibrary, buildLibraryCourtyard, buildReadingGarden } from './grandLibrary.js?v=20270101b';
import { libraryGround, grandLibraryBlockers } from './grandLibraryData.js?v=20270101b';
import { makeRenovation } from './renovation.js?v=20270101b';
import { makeGrove } from './grove.js?v=20270101b';
import { buildOutdoors, TREE_BLOCKERS } from './outdoors.js?v=20270101b';
import { deckHeight, bridgeBlockers } from './crossings.js?v=20270101b';
import { lookoutGround } from './townLayout.js?v=20270101b';
import { shopFloorY } from './shopData.js?v=20270101b';
import { buildShops } from './shops.js?v=20270101b';
import { buildCardShop } from './structures.js?v=20270102a';
import { buildTown } from './town.js?v=20270101b';
import { buildCafeBakery, buildKeepers } from './cafe.js?v=20270101b';
import { keeperBlockers } from './townLifeData.js?v=20270101b';
import { giftBlockers } from './giftSpots.js?v=20270101b';
import { venueFloorY } from './townLifeData.js?v=20270101b';
import { buildChristmas } from './christmas.js?v=20270101b';
import { buildSeasonal, seasonalBlockers } from './seasonal.js?v=20270101b';
import { isChristmas, christmasBlockers, bulbEmissive, haloOpacity } from './christmasData.js?v=20270101b';
import { makeSky, winnipegNow } from './sky.js?v=20270101b';
import { expressionFor, WONDER_LINES } from './expression.js?v=20270101b';
import { makeCreature } from './creature.js?v=20270101b';
import { makeBelongings } from './belongings.js?v=20270101b';
import { makeWalker, SPOTS } from './nav.js?v=20270101b';
import { activityPose, baseForHome, mainSpotFor, framePose, potterDecision, workGate } from './poseLogic.js?v=20270101b';
import { dangerOutside, INDOORS } from './rules.js?v=20270101b';
import { makeUI } from './ui.js?v=20270101b';
import { placeFor } from './retention.js?v=20270101b';
import { resolveTier, rememberTier, useComposer, detailVerdict, severeFrameCounts, hardwareCap, savedTier, gpuName, classifyGpu, lightBudget, selectLights, diagDue, validateWorld, isStateRegression, fetchJsonWithTimeout } from './quality.js?v=20270101b';
import { makeOverview, overviewPose } from './overview.js?v=20270101b';
import { makeControls } from './controls.js?v=20270101b';
import { createVisitor, stepVisitor, teleport, zoneAt, resolveCollisions, EYE, bobOffset, TELEPORTS, CAMERA_FOV } from './firstPerson.js?v=20270101b';
import { createFollow, stepFollow, framingFor } from './followCam.js?v=20270101b';
import { BUILDINGS } from './interiors.js?v=20270101b';
import { groundHeight } from './terrain.js?v=20270101b';
import { setLowDetail, mergeStatic } from './kit.js?v=20270101b';
import { createCoralStyle, resolveCoralStyle, storedCoralStyle, persistCoralStyle, coralBlockers } from './coralStyle.js?v=20270101b';
import { createMiniatureStyle, resolveMiniatureStyle, persistMiniatureStyle, miniatureBlockers } from './miniatureStyle.js?v=20270101b';
import { updateSwingDoors } from './doors.js?v=20270101b';

let debugcamOverlay = null;
const canvas = document.getElementById('scene');
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  // Context loss on a phone usually means GPU memory ran out: reload
  // once straight into Low instead of leaving a black canvas. The
  // session flag stops a reload loop if Low loses context too.
  try {
    if (!sessionStorage.getItem('cw-context-low-retry') && !new URLSearchParams(location.search).get('quality')) {
      sessionStorage.setItem('cw-context-low-retry', '1');
      const u = new URL(location.href);
      u.searchParams.set('quality', 'low');
      location.replace(u.toString());
      return;
    }
  } catch { /* private mode: fall through to the notice */ }
  const el = document.getElementById('renderNotice');
  if (el) {
    el.innerHTML = 'The 3D view lost its graphics context. <button onclick="location.reload()">Reload</button>';
    el.hidden = false;
  }
});
const params = new URLSearchParams(location.search);
const tier = resolveTier(params.get('quality'));
// Low builds cheaper geometry from the first mesh (kit segment cuts,
// fewer grass/leaves/bulbs/spines) — Dec 24 triangle cuts.
setLowDetail(tier === 'low');
// how much of the world gets built at all: phones and the Low setting get less
const quality = tier === 'max' ? 'high' : tier === 'low' ? 'low' : matchMedia('(pointer: coarse)').matches ? 'low' : 'high';

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
// the sharpness each setting starts from, before the tuner moves it
const BASE_RATIO = tier === 'max' ? Math.min(devicePixelRatio, 2) : tier === 'low' ? Math.min(devicePixelRatio, 1) * 0.75 : Math.min(devicePixelRatio, 1.5);
let pixelRatio = BASE_RATIO;
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = tier !== 'low';
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

// Dec 23, at the user's direction: no orbiting, no zooming out.
// Two ways to be in the world — Follow Noodle (a cinematic camera
// locked to him, framing by what he is doing) and Explore (first
// person, eye-level, walking). Follow is where visitors land.
const camera = new THREE.PerspectiveCamera(CAMERA_FOV, innerWidth / innerHeight, 0.08, tier === 'low' ? 340 : 1200);
camera.rotation.order = 'YXZ';
const visitor = createVisitor();
const follow = createFollow();
// the collision world: every building box plus the tree trunks,
// built once the world stands (trees fill TREE_BLOCKERS as they plant)
let blockers = [];
const MOOD = {
  world: { exposure: 0.86, sun: 0.9, env: 0.14, fill: 0.9 },
  home: { exposure: 0.95, sun: 0.16, env: 0.1, fill: 0.37 },
  library: { exposure: 0.95, sun: 0.45, env: 0.2, fill: 0.6 },
  garden: { exposure: 0.88, sun: 0.95, env: 0.18, fill: 0.9 },
  park: { exposure: 0.82, sun: 1.0, env: 0.06, fill: 0.45 },
  shops: { exposure: 0.95, sun: 1.15, env: 0.15, fill: 0.7 },
  town: { exposure: 0.86, sun: 0.95, env: 0.13, fill: 0.75 },
};

const anim = { flames: [], lamps: [], night: [], panes: [], bulbs: [], bulbHalos: [], updates: [], doors: [] };
const snowables = { seasonal: [], ground: [], paths: [], canopy: [], foliage: [], pines: [], hide: [], mounds: [], roofs: [], caps: [] };
const uniforms = { uTime: { value: 0 }, uWind: { value: 0.1 } };

buildHouse(scene, anim, snowables);
buildReadingGarden(scene, anim, snowables);
buildOutdoors(scene, { quality, uniforms, snowables, anim });
buildShops(scene, snowables, anim);
buildCardShop(scene, anim);
buildTown(scene, anim);
buildCafeBakery(scene, anim); // Phase 1: café/bakery interiors
// Christmas in Winterpeg (Dec 24): decorations stand Dec 1-Jan 2
// Winnipeg time; ?season=christmas forces them for verification,
// ?season=off hides them. The tree trunk joins the collision
// world only while the tree stands.
const seasonParam = params.get('season');
const christmasOn = seasonParam === 'christmas' ? true
  : seasonParam === 'off' ? false : isChristmas(winnipegNow());
if (christmasOn) buildChristmas(scene, anim);
buildGrandLibrary(scene, anim, snowables, { christmas: christmasOn });
buildLibraryCourtyard(scene, anim, snowables, { christmas: christmasOn });
// Dec 25: this is also NOODLE's collision world (nav.js walker):
// buildings, trees, bridge, gifts and keepers — he slides around
// all of it, head included, instead of walking through objects
const baseBlockers = [...BUILDINGS.flatMap((b) => b.blockers), ...TREE_BLOCKERS, ...bridgeBlockers(),
  ...giftBlockers(), ...keeperBlockers(),
  ...(christmasOn ? [...christmasBlockers(), ...grandLibraryBlockers({ christmas: true }).slice(-1)] : [])];
// Low draw-call cut: merge static meshes by material before the
// dynamic cast (creature/belongings/renovation/grove/sky) is added.
// Flames, lamp glows and snow caps stay unmerged (toggled/animated).
if (tier === 'low') {
  const exclude = new Set();
  for (const f of anim.flames) { if (f.flame) exclude.add(f.flame); if (f.halo) exclude.add(f.halo); }
  for (const l of anim.lamps) if (l.mesh) exclude.add(l.mesh);
  for (const c of snowables.caps ?? []) exclude.add(c);
  // swinging door panels stay unmerged or Low would freeze them shut
  for (const d of anim.doors) d.hinge?.traverse((o) => exclude.add(o));
  for (const h of snowables.hide ?? []) if (h.mesh) exclude.add(h.mesh);
  mergeStatic(scene, exclude);
}
const keepers = buildKeepers(scene, anim); // after Low merge: animated, step away when closed
keepers.setHour(winnipegNow().hour);
// Phase 3: full-year seasonal dressing + staged story-arc props,
// merged groups toggled in refresh() from the one season state and
// the world arc state; Christmas is untouched. Built after the Low
// mergeStatic pass so visibility toggles survive it (like keepers).
// ?season=spring|summer|autumn|winter previews that dressing.
const seasonal = buildSeasonal(scene, anim, { clock: winnipegNow() });
// H8: seasonal/arc props collide too. seasonal.set() returns what is
// shown; when that changes, rebuild blockers as a NEW array (the
// collision grid is identity-cached) = base + seasonal prop boxes.
let seasonalKey = null;
let seasonalState = null;
let coralOn = false; // coral scenery collides only while shown
let miniatureOn = false; // miniature detail props likewise
const rebuildBlockers = () => {
  blockers = [...baseBlockers, ...seasonalBlockers(seasonalState ?? {}),
    ...(coralOn ? coralBlockers() : []),
    ...(miniatureOn ? miniatureBlockers() : [])];
};
const applySeasonal = (args) => {
  const state = seasonal.set(args);
  seasonalState = state;
  const key = `${state.shown}|${state.arcProp}`;
  if (key !== seasonalKey) {
    seasonalKey = key;
    rebuildBlockers();
  }
};
applySeasonal({ clock: winnipegNow() });
const SEASON_PREVIEW = { spring: { month: 4, day: 20 }, summer: { month: 7, day: 15 }, autumn: { month: 10, day: 6 }, winter: { month: 1, day: 20 } };
const sky = makeSky(scene, renderer, snowables, quality);
const creature = makeCreature();
scene.add(creature.root);
const walker = makeWalker(creature, { blockers: () => blockers });
const belongings = makeBelongings(scene);
const renovation = makeRenovation(scene);
const grove = makeGrove(scene);
// every point light the builders planted (~37): Low/Optimal cull to the
// nearest lit few per lightBudget, applied before first render below
const pointLights = [];
scene.traverse((o) => { if (o.isPointLight) pointLights.push(o); });
const lightPos = new THREE.Vector3();
function cullLights() {
  const budget = lightBudget(tier, detail.step);
  if (!Number.isFinite(budget)) return;
  const info = pointLights.map((l) => {
    l.getWorldPosition(lightPos);
    return { x: lightPos.x, y: lightPos.y, z: lightPos.z, intensity: l.intensity };
  });
  const keep = new Set(selectLights(info, camera.position, budget));
  pointLights.forEach((l, i) => { l.visible = keep.has(i); });
}

// Postprocessing is a luxury: Low tier (integrated/software GPUs) and
// any composer construction failure fall back to the plain renderer,
// which draws the same scene without the HalfFloat/bloom chain that
// left a dark gradient on the user's desktop (Dec 24).
let composer = null;
let bloom = null;
let plainRender = !useComposer(tier);
try {
  if (!plainRender) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * pixelRatio, innerHeight * pixelRatio, { type: THREE.HalfFloatType, samples: 0 })); // no MSAA: MSAA4 at photo size in SwiftShader helped sink the 2880px shots (2026-12-29)
    composer.setPixelRatio(pixelRatio);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.5, 0.95);
    const bloomSize = bloom.setSize.bind(bloom);
    bloom.setSize = (w, h) => bloomSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
} catch (err) {
  console.warn('postprocessing unavailable, plain renderer', err);
  composer = null; bloom = null; plainRender = true;
}
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.5 }, warmth: { value: 0.3 }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vignette; uniform float warmth; uniform float time; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, vec3(l) * vec3(1.14, 0.98, 0.76), warmth * 0.35);
      c *= 1.0 - vignette * smoothstep(0.32, 0.92, distance(vUv, vec2(0.5)));
      c += (fract(sin(dot(vUv * (time + 1.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
if (composer) composer.addPass(grade);

// Coral-porcelain prototype (2026-12-29): OFF by default. On only
// via ?style=coral or the Menu toggle (localStorage); photo mode
// honours it only when ?style=coral is explicit in the photo URL,
// so default photos are unchanged. World materials only — Noodle
// (creature.root) is excluded. Toggle off / remove the param and
// the exact current look returns; no world state is touched.
const coral = createCoralStyle({ scene, sky, grade, bloom, exclude: [creature.root] });
coral.setEnabled(resolveCoralStyle(params, storedCoralStyle()));
// Miniature-island style: ON by default (?style=classic turns it off);
// buildings reshape, layout/nav stay.
const miniature = createMiniatureStyle({ scene });
miniature.setEnabled(resolveMiniatureStyle(params));
coralOn = coral.enabled;
miniatureOn = miniature.enabled;
rebuildBlockers();

let world = null;
let preview = null;
let mode = 'follow'; // 'follow' | 'explore'
let zone = 'world';
let sky_state = { night: 0, weather: null };
const mood = { ...MOOD.world };
let waveUntil = 0;
let hopUntil = 0;
let stretchUntil = 0;
let currentPose = 'idle';
let currentGate = { work: null, reason: 'pose:idle' };
let currentWorkDiag = null;
let prevPose = 'idle';
let potterUntil = 75;
let thoughtAt = 6;
let thoughtIndex = 0;
let thoughtLines = [];

const ui = makeUI({
  onMode: (name) => setMode(name),
  onGoPlace: (id) => goPlace(id),
  onPreview: (name) => {
    preview = name;
    refresh();
  },
  onPoke: () => poke(),
  onStyle: (on) => {
    persistCoralStyle(on);
    coral.setEnabled(on);
    coralOn = coral.enabled;
    rebuildBlockers(); // scenery blockers follow visibility exactly
    refresh(); // re-apply sky/snow tint exactly, on or off
  },
  styleOn: coral.enabled,
  onMiniature: (on) => {
    persistMiniatureStyle(on);
    miniature.setEnabled(on);
    miniatureOn = miniature.enabled;
    rebuildBlockers(); // detail-prop blockers follow visibility exactly
    refresh();
  },
  miniatureOn: miniature.enabled,
  onQuality: (chosen) => {
    // above the hardware cap a pick lasts this visit only (URL param),
    // so it cannot re-poison storage and bypass auto-Low next load
    if (!hardwareCap() || chosen === 'low') rememberTier(chosen);
    // the amount of world built depends on the setting, so start the page again
    const next = new URL(location.href);
    next.searchParams.set('quality', chosen);
    location.replace(next.toString());
  },
});
document.getElementById('quality').value = tier;

// Follow <-> Explore. Explore starts on foot where the Follow
// camera was hovering; Follow glides back to him from wherever the
// visitor stands (the follow damping does the travelling).
function setMode(name) {
  if (name !== 'follow' && name !== 'explore' && name !== 'overview') return;
  if (name === 'overview' && mode !== 'overview') {
    // start above where he is looking now, zoomed out over the whole island
    Object.assign(overview, makeOverview());
    overviewFog();
  }
  if (name === 'explore' && mode === 'overview') {
    // land on foot under the overview's centre, not up in the sky
    visitor.x = overview.x; visitor.z = overview.z; visitor.yaw = overview.yaw + Math.PI; visitor.pitch = 0;
    visitor.vx = 0; visitor.vz = 0;
    resolveCollisions(visitor, blockers, visitorGround(visitor.x, visitor.z));
  } else if (name === 'explore' && mode !== 'explore') {
    visitor.x = camera.position.x;
    visitor.z = camera.position.z;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    visitor.yaw = Math.atan2(-dir.x, -dir.z);
    visitor.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    visitor.vx = 0;
    visitor.vz = 0;
    resolveCollisions(visitor, blockers, visitorGround(visitor.x, visitor.z));
  }
  const wasOverview = mode === 'overview';
  mode = name;
  if (wasOverview && name !== 'overview') overviewFog(false);
  ui.setMode(mode);
  document.body.classList.toggle('exploring', mode === 'explore');
  document.body.classList.toggle('overviewing', mode === 'overview');
}
// the whole island is far away: thin the fog and lengthen the view while overhead
let fogWas = null; let farWas = null;
function overviewFog(on = true) {
  if (on) {
    farWas = camera.far; camera.far = Math.max(camera.far, 1400);
    if (scene.fog && scene.fog.density !== undefined) { fogWas = scene.fog.density; scene.fog.density = fogWas * 0.12; }
  } else {
    if (farWas !== null) camera.far = farWas;
    if (scene.fog && fogWas !== null) scene.fog.density = fogWas;
    fogWas = null; farWas = null;
  }
  camera.updateProjectionMatrix();
}

// ?view= links still land somewhere sensible (testing, old links):
// they drop the visitor on foot at that place in Explore mode.
// No location buttons exist in the UI any more.
function goView(name, instant = false) {
  if (name === 'follow') { setMode('follow'); return; }
  if (!TELEPORTS[name]) return;
  visitorGroundY = TELEPORTS[name].y ?? visitorGroundY;
  // elevated photo preset: pin its height, or visitorGround() resets
  // it to terrain every frame and the shot lands against a wall (v2 wide)
  visitorPinnedY = (TELEPORTS[name].y ?? 0) > 3 ? TELEPORTS[name].y : null;
  teleport(visitor, name, blockers, visitorGround(TELEPORTS[name].x, TELEPORTS[name].z));
  if (mode !== 'explore') { mode = 'explore'; ui.setMode(mode); document.body.classList.add('exploring'); }
  if (instant) placeExploreCamera(0);
}

// Map teleport (Dec 29): an unlocked place drops the visitor on
// foot OUTSIDE its door, facing it, in Explore — never inside, and
// never a camera overview. Same collision resolve as ?view= links.
function goPlace(id) {
  const place = placeFor(id);
  if (!place) return false;
  const door = place.door();
  visitorPinnedY = null;
  visitorGroundY = visitorGround(door.x, door.z);
  visitor.x = door.x;
  visitor.z = door.z;
  visitor.yaw = Math.atan2(-(door.face[0] - door.x), -(door.face[1] - door.z));
  visitor.pitch = 0;
  visitor.vx = 0;
  visitor.vz = 0;
  resolveCollisions(visitor, blockers, visitorGround(visitor.x, visitor.z));
  if (mode !== 'explore') { mode = 'explore'; ui.setMode(mode); document.body.classList.add('exploring'); }
  placeExploreCamera(0);
  return true;
}

const PREVIEWS = {
  blizzard: { weather: { sky: 'blizzard', temp: -22, wind: 62, cloud: 100, snowDepth: 0.4, alerts: ['blizzard'] }, clock: { month: 1, day: 15, hour: 13, minute: 0 } },
  winter: { weather: { sky: 'clear', temp: -12, wind: 10, cloud: 10, snowDepth: 0.25, alerts: [] }, clock: { month: 1, day: 15, hour: 14, minute: 0 } },
  summer: { weather: { sky: 'clear', temp: 24, wind: 9, cloud: 15, snowDepth: 0, alerts: [] }, clock: { month: 7, day: 15, hour: 14, minute: 0 } },
  storm: { weather: { sky: 'storm', temp: 19, wind: 38, cloud: 100, snowDepth: 0, alerts: ['thunderstorm'] }, clock: { month: 7, day: 15, hour: 17, minute: 0 } },
  buds: { weather: { sky: 'clear', temp: 9, wind: 12, cloud: 25, snowDepth: 0, alerts: [] }, clock: { month: 4, day: 28, hour: 14, minute: 0 } },
  spring: { weather: { sky: 'clear', temp: 17, wind: 12, cloud: 25, snowDepth: 0, alerts: [] }, clock: { month: 5, day: 28, hour: 14, minute: 0 } },
  autumn: { weather: { sky: 'clear', temp: 10, wind: 14, cloud: 25, snowDepth: 0, alerts: [] }, clock: { month: 10, day: 6, hour: 14, minute: 0 } },
  night: { weather: { sky: 'clear', temp: 14, wind: 6, cloud: 5, snowDepth: 0, alerts: [] }, clock: { month: 7, day: 15, hour: 1, minute: 0 } },
};

function wantedSpot() {
  if (!world) return 'library';
  const danger = dangerOutside(preview ? PREVIEWS[preview].weather : world.weather);
  let location = world.now.location;
  if (preview === 'night') return 'sleep';
  if (danger.length && !INDOORS.includes(location)) location = 'home';
  if (location === 'home' && world.now.activity === 'sleeping' && !preview) return 'sleep';
  if (location === 'home') return baseForHome(world.now.activity);
  return location;
}

// the spot his activity belongs at; pottering takes him to the neighbours between tasks
function mainSpot() {
  return mainSpotFor(wantedSpot(), world?.now.activity, world?.now.shop, world?.reno);
}

const GROUPS = {
  library: ['library', 'libTable', 'libShelf', 'libFire', 'libTree', 'libNook', 'libNookW', 'libWindow'],
  home: ['home', 'homeTable', 'homeShelf', 'homeWindow', 'renoStand'],
  workbench: ['workbench', 'benchPace'],
  garden: ['garden', 'gardenMid', 'gardenFront'],
  park: ['park', 'parkGate', 'parkPath', 'plaza'],
  town: ['townGate', 'mainStroll', 'cafeWindow', 'bakeryWindow', 'cinemaFront', 'townFountain', 'townBench', 'clockTower', 'postOffice', 'mainStroll2', 'townPlaza',
    'dinerWindow', 'groceryWindow', 'hardwareBrowse', 'hardwareCounter', 'gardenBrowse', 'gardenCounter', 'bookBrowse', 'bookCounter', 'apartmentsFront', 'chapelFront', 'mainStrollEast', 'elmStroll',
    'schoolFront', 'communityHall', 'arenaFront', 'marketStroll', 'parkSquare', 'parkPond', 'lookoutSpot',
    'cafeOrder', 'cafeComputer', 'cafeSit', 'cafeWindowSeat', 'cafeSweep', 'bakeryOrder', 'bakeryBrowse'],
};

function buildThoughts() {
  if (!world) return [];
  const sentences = (world.now.thought ?? '').split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 3);
  const book = world.books?.at(-1);
  if (currentPose === 'sleep') return ['z z z'];
  if (currentPose === 'read' && book) {
    return [`${book.topic}...`, book.learned, book.joke, ...sentences, `one more page of ${book.topic}...`].filter(Boolean);
  }
  // keeper greeting is the keeper's voice — never Noodle's thought bubble
  if (world.now.job) sentences.push(`${world.now.job.pay} coins earned. Into the jar, where money belongs.`);
  // gifts rotate through the whole shelf (not just the newest), and
  // funny existential wonder drifts in — deduped so no line repeats
  // inside one bubble cycle (Dec 25: bubbles were repetitive)
  const gifts = world.gifts ?? [];
  if (gifts.length) {
    const gift = gifts[(world.ticks ?? 0) % gifts.length];
    if (world.now.giftUse?.id === gift.id) sentences.push(`${gift.name}... ${gift.from} has excellent taste.`);
    const fav = gifts.reduce((a, g) => ((g.sentiment ?? 0) > (a?.sentiment ?? -1) ? g : a), null);
    if (fav && (fav.sentiment ?? 0) >= 40) sentences.push(`${fav.name} is basically family now. ${fav.from} started that.`);
  }
  // no unrelated wonder line: bubbles stay about this moment
  return [...new Set(sentences.filter(Boolean))];
}

// H5: refresh runs on a timer, on preview picks and inside load();
// one throw (sky/seasonal/UI) must not kill the caller or the boot
// sequence. Keep the last good view, warn, and surface a notice only
// if it keeps failing — a single transient is not visitor news.
let refreshErrors = 0;
function refresh() {
  // coral suspends so sky/season tinting runs on classic colours,
  // then re-derives from the fresh base (no-op while coral is off)
  try {
    coral.suspend();
    refreshBody();
    refreshErrors = 0;
  } catch (error) {
    refreshErrors += 1;
    console.warn('refresh failed; keeping the last good view', error);
    if (refreshErrors >= 2) showRenderNotice('The world hit a snag updating itself; it will keep trying.');
  } finally {
    coral.resume();
  }
}

function refreshBody() {
  const scenario = preview ? PREVIEWS[preview] : null;
  sky_state = sky.apply(scenario?.weather ?? world?.weather, scenario?.clock ?? winnipegNow());
  keepers.setHour((scenario?.clock ?? winnipegNow()).hour);
  applySeasonal({
    clock: SEASON_PREVIEW[seasonParam] ? { year: winnipegNow().year, hour: 12, ...SEASON_PREVIEW[seasonParam] } : (scenario?.clock ?? winnipegNow()),
    weather: scenario?.weather ?? world?.weather,
    world,
  });
  uniforms.uWind.value = Math.min(1, (sky_state.weather.wind ?? 8) / 55);
  const main = mainSpot();
  // a new room means a walk; a new corner of the same room is the potter's business
  if (!walker.target || SPOTS[walker.target]?.group !== SPOTS[main]?.group) {
    walker.go(main);
  }
  ui.render(world, { preview, weather: sky_state.weather });
}

// H5: polls overlap (20s timer + visibilitychange + boot), a fetch
// can hang, and a bad/stale payload must never replace the last good
// world. In-flight guard, hard timeout, shape validation, and a
// monotonic ticks/updatedAt regression guard, in that order.
let loadInFlight = false;
async function load() {
  if (loadInFlight) return;
  loadInFlight = true;
  try {
    const raw = await fetchJsonWithTimeout((url, opts) => fetch(url, opts), `state/world.json?t=${Date.now()}`, 10_000);
    const checked = validateWorld(raw);
    if (!checked.ok) throw new Error(`bad world data: ${checked.reason}`);
    const next = checked.world;
    const prev = world;
    if (isStateRegression(prev, next)) {
      console.warn('ignoring stale world state', { prevTicks: prev.ticks, nextTicks: next.ticks, prevUpdatedAt: prev.updatedAt, nextUpdatedAt: next.updatedAt });
      return;
    }
    // a weather drift between decisions is still news: new sky, new snow, same tick count
    const fresh = !prev || next.ticks !== prev.ticks || next.updatedAt !== prev.updatedAt
      || next.weather?.fetchedAt !== prev.weather?.fetchedAt
      || Math.round((next.weather?.snowDepth ?? 0) * 50) !== Math.round((prev.weather?.snowDepth ?? 0) * 50)
      || next.now?.activity !== prev.now?.activity || next.now?.location !== prev.now?.location;
    world = next;
    if (fresh) {
      thoughtLines = [];
      thoughtIndex = 0;
      thoughtAt = Math.min(thoughtAt, 3);
      potterUntil = Math.min(potterUntil, 45);
      const finished = (w) => (w?.inventions ?? []).filter((i) => i.progress >= 100).length;
      const grew = prev && (next.books.length > prev.books.length || next.structures.length > prev.structures.length || finished(next) > finished(prev));
      if (grew) hopUntil = clock + 2.6;
      const newGuest = prev && (next.guestbook?.length ?? 0) > (prev.guestbook?.length ?? 0) ? next.guestbook.at(-1) : null;
      if (newGuest && !newGuest.declined) hopUntil = clock + 2.6;
      // ?finds=demo shows one of every kind of treasure (for looking only)
      if (params.get('finds') === 'demo') {
        const kinds = ['leaf', 'stone', 'feather', 'acorn', 'mushroom', 'button', 'crystal', 'stick', 'pinecone', 'bolt', 'shell', 'coin'];
        const colors = ['#c76a2b', '#8c8a82', '#d8d2c0', '#6b4a2a', '#c23a2e', '#c9a455', '#7ac7e8', '#5c4033', '#6a4a2c', '#8b4513', '#e8c8b0', '#c9a455'];
        world = { ...world, finds: kinds.map((kind, i) => ({ id: `d${i}`, at: new Date().toISOString(), name: `${kind} (demo)`, kind, color: colors[i], note: 'demo' })) };
      }
      try { belongings.set(world); } catch (error) { console.warn('belongings update failed', error); }
      // ?grove=demo shows trees felled 0, 3, 12 and 40 days ago (for looking only)
      if (params.get('grove') === 'demo') {
        const ago = (d) => new Date(Date.now() - d * 86400000).toISOString();
        const slots = { 0: { felledAt: ago(0), plantedAt: ago(0) }, 1: { felledAt: ago(3), plantedAt: ago(3) }, 2: { felledAt: ago(12), plantedAt: ago(12) }, 3: { felledAt: ago(40), plantedAt: ago(40) }, 4: { felledAt: ago(20), plantedAt: ago(20) } };
        world = { ...world, forest: { slots, felled: 5 }, wood: 42 };
      }
      try { grove.set(world); } catch (error) { console.warn('grove update failed', error); }
      // ?reno=3:60 shows stage 3 at 60%, ?reno=done the finished extension (for looking only)
      const peek = params.get('reno');
      const [pStage, pProgress] = peek ? peek.split(':') : [];
      try { renovation.set(peek === 'done' ? { stage: 8, progress: 100, doneAt: 'preview' } : peek ? { stage: Number(pStage), progress: Number(pProgress ?? 50) } : world.reno); } catch (error) { console.warn('renovation update failed', error); }
      refresh();
      ui.say(newGuest ? newGuest.reply : world.now.say, 9);
    }
  } catch (error) {
    ui.problem(`Can't reach his world right now (${error.message}). Trying again shortly.`);
  } finally {
    loadInFlight = false;
  }
}

function poke() {
  if (!world) return;
  const asleep = walker.target === 'sleep';
  const line = asleep ? 'mmf... I am a closed book...' : world.quips[Math.floor(Math.random() * world.quips.length)] ?? 'Hm!';
  ui.say(line, 6);
  if (!asleep && !walker.walking) { hopUntil = clock + 1.3; waveUntil = clock + 2.4; }
}

const overview = makeOverview();
const ray = new THREE.Raycaster();
const rayNdc = new THREE.Vector2();
const controls = makeControls({
  canvas,
  visitor,
  follow,
  overview,
  getMode: () => mode,
  joystick: {
    base: document.getElementById('joystick'),
    knob: document.getElementById('joystickKnob'),
  },
  onInput: () => { lastInput = performance.now(); },
  onTap: (x, y, type) => {
    rayNdc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(rayNdc, camera);
    if (ray.intersectObject(creature.root, true).length) { poke(); return; }
    let hit = ray.intersectObjects([...belongings.clickable, ...Object.values(keepers.figures).filter((f) => f.visible)], true)[0]?.object;
    while (hit && !hit.userData.info) hit = hit.parent;
    if (hit) { ui.card(hit.userData.info); return; }
    // bare ground: walk there (mouse only; touch keeps its joystick)
    if (mode !== 'explore' || type === 'touch') return;
    const gy = visitorGround(visitor.x, visitor.z);
    walkPlane.constant = -gy;
    if (!ray.ray.intersectPlane(walkPlane, walkHit)) return;
    if (ray.ray.direction.y > -0.02) return; // pointing at the sky
    const dist = Math.hypot(walkHit.x - visitor.x, walkHit.z - visitor.z);
    if (dist < 0.8 || dist > 90) return;
    controls.walkTo(walkHit.x, walkHit.z);
  },
});
// a ring on the ground where a click sent him
const walkPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const walkHit = new THREE.Vector3();
const walkMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.28, 0.4, 28).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0.8, depthTest: false, fog: false }),
);
walkMarker.renderOrder = 20;
walkMarker.visible = false;
scene.add(walkMarker);
function updateWalkMarker(t) {
  const target = mode === 'explore' ? controls.target() : null;
  walkMarker.visible = !!target;
  if (!target) return;
  walkMarker.position.set(target.x, groundHeight(target.x, target.z) + 0.06, target.z);
  walkMarker.scale.setScalar(1 + Math.sin(t * 6) * 0.12);
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer?.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

let clock = 0;
let last = performance.now();
const head = new THREE.Vector3();

let lastInput = performance.now();
for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart']) addEventListener(type, () => { lastInput = performance.now(); }, { passive: true });
let frameNo = 0;

// No single setting suits every machine, so the page measures itself and sheds
// detail until it keeps up. Steps are one way only, so it never oscillates.
const STEPS = [
  { scale: 1, bloom: true },
  { scale: 0.82, bloom: true },
  { scale: 0.7, bloom: false },
  { scale: 0.58, bloom: false },
  { scale: 0.5, bloom: false, shadows: false },
];
const detail = { step: 0, samples: [], checks: 0 };
function applyDetail() {
  const step = STEPS[detail.step];
  pixelRatio = Math.max(0.5, BASE_RATIO * step.scale);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  composer?.setPixelRatio(pixelRatio);
  composer?.setSize(innerWidth, innerHeight);
  if (bloom) bloom.enabled = step.bloom;
  // past the second step the whole composer goes, not just bloom
  if (detail.step >= 2) plainRender = true;
  // shadows are the last thing to go, since losing them changes the look most
  renderer.shadowMap.enabled = tier !== 'low' && step.shadows !== false;
  cullLights();
}
let severeFrames = 0;
let firstFrameAt = 0;
function showRenderNotice(text) {
  const el = document.getElementById('renderNotice');
  if (!el || el.dataset.shown) return;
  el.dataset.shown = '1';
  el.innerHTML = text + ' <button id="renderLow">Use Low quality</button> <button id="renderDismiss" aria-label="Dismiss">✕</button>';
  el.hidden = false;
  document.getElementById('renderDismiss').addEventListener('click', () => { el.hidden = true; });
  document.getElementById('renderLow').addEventListener('click', () => {
    rememberTier('low');
    const u = new URL(location.href);
    u.searchParams.set('quality', 'low');
    location.replace(u.toString());
  });
}
function watchFrame(seconds) {
  if (!firstFrameAt) firstFrameAt = performance.now();
  // only the middle setting tunes itself; Max and Low stay where they were put
  if (tier === 'max' || detail.checks >= 9) return; // Low tunes too: it can still shed pixels
  if (document.hidden) return;
  // Dec 24: frames over 0.5s were ignored as 'hidden tab', so a GPU
  // drawing one frame every few seconds never shed detail and the
  // canvas sat dark. Severe frames step down at once; three of them
  // drop postprocessing entirely and offer Low.
  if (detailVerdict(seconds) === 'severe' && severeFrameCounts((performance.now() - firstFrameAt) / 1000, frameNo)) {
    severeFrames += 1;
    if (detail.step < STEPS.length - 1) { detail.step += 1; applyDetail(); }
    if (severeFrames >= 3) {
      plainRender = true;
      showRenderNotice('This device is struggling to draw the world.');
    }
    return;
  }
  detail.samples.push(seconds);
  if (detail.samples.length < 45) return;
  const sorted = [...detail.samples].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  detail.samples.length = 0;
  detail.checks += 1;
  const verdict = detailVerdict(median);
  if (verdict === 'step-down' && detail.step < STEPS.length - 1) {
    detail.step += 1;
    applyDetail();
  } else if (verdict === 'settled') {
    detail.checks = 9;
  }
}

// Menu diagnostic line, so a screenshot says what the machine actually
// got: tier, GPU class, fps, pixel ratio, lights on, plain/composer.
// H10: it lives inside the menu, so it only updates while the menu is
// open and at most twice a second; the GPU/hardware/saved-tier facts
// are probed once (gpuName/hardwareCap cache in quality.js) and the
// static text is built once. Closed menu = one class check per call.
let fpsEma = 0;
let diagEl = null;
let toolsEl = null;
let diagLastAt = 0;
let diagStatic = null;
function updateDiag(dt, force = false) {
  if (dt > 0) fpsEma = fpsEma ? fpsEma * 0.7 + (1 / dt) * 0.3 : 1 / dt;
  toolsEl ??= document.getElementById('tools');
  const now = performance.now();
  if (!diagDue({ menuOpen: Boolean(toolsEl?.classList.contains('open')), now, lastAt: diagLastAt, force })) return;
  diagEl ??= document.getElementById('diag');
  if (!diagEl) return;
  diagLastAt = now;
  if (!diagStatic) {
    const gpu = gpuName();
    const saved = savedTier();
    const capped = hardwareCap() && saved && saved !== 'low' && !params.get('quality');
    diagStatic = `${tier} · ${classifyGpu(gpu)} GPU${gpu ? ` (${gpu.slice(0, 42)})` : ''}`;
    if (capped) diagStatic += ` · saved ${saved} ignored`;
  }
  const on = pointLights.filter((l) => l.visible).length;
  diagEl.textContent = `${diagStatic} · ${fpsEma ? Math.round(fpsEma) : '–'} fps · ratio ${pixelRatio.toFixed(2)} · lights ${on}/${pointLights.length} · ${plainRender ? 'plain' : 'composer'}`;
}
// Populate the line the moment the menu opens, not up to a second
// later; ui.js toggles the menu first (its listener registered first).
document.getElementById('menuBtn')?.addEventListener('click', () => updateDiag(0, true));

// the ground under the visitor's feet: terrain, or a bridge deck
// where the park path crosses the creek
// the grand library has two floors over the same xz (loft galleries
// over the ground floor), so the visitor's current height decides
// which surface is theirs; the stair ramp carries them between.
let visitorGroundY = 0;
let visitorPinnedY = null; // elevated photo preset height, cleared on walk input
const visitorGround = (x, z) => {
  const lib = libraryGround(x, z, visitorGroundY);
  const ground = Math.max(groundHeight(x, z), deckHeight(x, z) ?? -Infinity,
    lookoutGround(x, z) ?? -Infinity, shopFloorY(x, z) ?? -Infinity, venueFloorY(x, z) ?? -Infinity, lib ?? -Infinity,
    visitorPinnedY ?? -Infinity);
  visitorGroundY = ground;
  return ground;
};

function placeExploreCamera(dt) {
  const ground = visitorGround(visitor.x, visitor.z);
  camera.position.set(visitor.x, Math.max(ground, visitorGroundY) + EYE + bobOffset(visitor), visitor.z);
  camera.rotation.set(visitor.pitch, visitor.yaw, 0);
}

// H5: schedule the next frame FIRST and guard the whole body. One
// exception anywhere in a frame (walker, pose, sky, bubbles — only
// render was caught before, and rAF was scheduled last) used to
// freeze the world silently with the watchdog already stood down.
// Recovery: drop the composer (the most fragile part, same as the
// render catch), keep drawing plain, and tell the visitor only if
// frames keep failing — a one-off transient recovers invisibly.
let frameErrors = 0;
let frameErrorStreak = 0;
function noteFrameError(error) {
  frameErrors += 1;
  frameErrorStreak += 1;
  if (frameErrors === 1 || frameErrors % 120 === 0) {
    console.warn('frame failed; world keeps going', error);
  }
  if (composer && !plainRender) plainRender = true;
  if (frameErrorStreak >= 3) {
    showRenderNotice('Something in the world hit a snag and recovered.');
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  try {
    frameBody(now);
    frameErrorStreak = 0;
  } catch (error) {
    noteFrameError(error);
  }
}

function frameBody(now) {
  const busy = now - lastInput < 2500 || walker.walking || visitor.speed > 0.05;
  if (now - last < (busy ? 12 : 20)) return;
  frameNo += 1;
  const rawDt = (now - last) / 1000;
  // cap only against tab-switch gaps; walking substeps internally
  const dt = Math.min(0.25, rawDt);
  last = now;
  clock += dt;
  uniforms.uTime.value = clock;

  const walking = walker.update(dt);
  const spot = SPOTS[walker.target] ?? SPOTS.library;
  const cold = !walking && ['garden', 'park', 'shops'].includes(spot.group) && (sky_state.weather?.temp ?? 10) < -18;
  const main = mainSpot();
  const actPose = activityPose(world?.now.activity);
  // a workpiece on the bench means bench work is active, wherever he stands;
  // timber on the reno sawhorse means stand work is active the same way
  const benchInfo = !walking && walker.target === 'workbench' ? belongings.workInfo() : null;
  const renoInfo = !walking && walker.target === 'renoStand' ? belongings.renoWorkInfo() : null;
  const benchActive = Boolean(belongings.workInfo()) && wantedSpot() === 'workbench';
  const workSpot = benchActive ? 'workbench'
    : Boolean(belongings.renoWorkInfo()) && main === 'renoStand' ? 'renoStand' : null;
  const timerPose = clock < hopUntil ? 'hop' : clock < stretchUntil ? 'stretch' : clock < waveUntil ? 'wave' : walker.target === 'sleep' ? 'sleep' : cold ? 'shiver' : null;
  const pose = framePose({ walking, target: walker.target, main, spotPose: spot.pose, actPose, benchActive: Boolean(benchInfo), renoActive: Boolean(renoInfo), timerPose });
  if (prevPose === 'sleep' && pose !== 'sleep') stretchUntil = clock + 2.2;
  prevPose = pose;
  currentPose = pose;
  // tinkering means working on the workpiece in front of him, bench or stand;
  // the gate names its refusal so the debug overlay can show it
  const gate = workGate({ walking, target: walker.target, pose, benchInfo, renoInfo, benchState: belongings.workState() });
  const work = gate.work;
  currentGate = gate;
  creature.update(dt, clock, pose, { expression: expressionFor({ pose, mood: world?.now.mood, activity: world?.now.activity, needs: world?.needs, weather: sky_state.weather, gift: Boolean(world?.now.giftUse) }), seated: !walking && spot.seated && pose !== 'hop' && pose !== 'stretch', work, carrying: Boolean(world?.parcel?.items?.length) });
  currentWorkDiag = work ? creature.workDiag() : null;

  // pottering: nobody sits in one chair for three quarters of an hour, not
  // even him — but bench work keeps him at the bench (see poseLogic)
  potterUntil -= dt;
  if (world && !preview && walker.target !== 'sleep' && !walking && potterUntil <= 0) {
    const decision = potterDecision({ target: walker.target, main, group: GROUPS[spot.group] ?? [], benchActive, workSpot, rand: Math.random, positions: SPOTS });
    if (decision.go) walker.go(decision.go);
    if (decision.stretch) stretchUntil = clock + 1.8;
    potterUntil = decision.until;
  }

  // his thoughts drift up where visitors can read them, quieter than speech
  thoughtAt -= dt;
  if (thoughtAt <= 0) {
    thoughtAt = currentPose === 'read' ? 8 : 13;
    if (world && !preview && !ui.speaking()) {
      if (thoughtIndex >= thoughtLines.length) { thoughtLines = buildThoughts(); thoughtIndex = 0; }
      const line = thoughtLines[thoughtIndex];
      thoughtIndex += 1;
      if (line) ui.think(line, currentPose === 'read' ? 7 : 6);
    }
  }

  // the camera. Follow: locked to him, framing by activity, drag
  // offsets the angle. Explore: the visitor walks at eye level,
  // collision-sliding along the same boxes the tests assert.
  if (mode === 'follow') {
    creature.root.getWorldPosition(head);
    const framing = framingFor({
      spot: walker.target, group: spot.group, pose,
      walking, location: world?.now.location,
    });
    stepFollow(follow, {
      target: { x: head.x, y: head.y, z: head.z },
      face: creature.root.rotation.y,
      framing, dt, blockers, aspect: camera.aspect,
    });
    camera.position.set(follow.pos.x, follow.pos.y, follow.pos.z);
    camera.lookAt(follow.look.x, follow.look.y, follow.look.z);
    zone = spot.group === 'workbench' ? 'home' : (MOOD[spot.group] ? spot.group : 'world');
  } else if (mode === 'overview') {
    const o = overviewPose(overview);
    camera.position.set(o.pos.x, o.pos.y, o.pos.z);
    camera.lookAt(o.look.x, o.look.y, o.look.z);
    zone = 'world';
  } else {
    const walkInput = controls.input();
    if (visitorPinnedY !== null && (walkInput.forward || walkInput.strafe)) visitorPinnedY = null;
    stepVisitor(visitor, walkInput, dt, blockers, visitorGround(visitor.x, visitor.z));
    // map unlocks: feet inside an enterable, checked twice a second
    if (frameNo % 30 === 0) ui.noteVisitorPlace(visitor.x, visitor.z);
    // fade into the card shop page when the visitor steps inside the building
    if (mode === 'explore' && !window.__fadingToShop) {
      const dx = visitor.x - 3.8, dz = visitor.z - 1.6;
      if (dx * dx + dz * dz < 2.4 * 2.4) {
        window.__fadingToShop = true;
        document.body.style.transition = 'opacity 0.6s ease';
        document.body.style.opacity = '0';
        setTimeout(() => { window.location.href = './shop.html'; }, 600);
      }
    }
    // card shop enter: if visitor is inside the building, fade to shop page
    if (mode === 'explore' && Math.abs(visitor.x - 3.8) < 2.2 && Math.abs(visitor.z - 1.6) < 1.8) {
      if (!window.__shopFading) {
        window.__shopFading = true;
        document.body.style.transition = 'opacity 0.8s';
        document.body.style.opacity = '0';
        setTimeout(() => { window.location.href = './shop.html'; }, 800);
      }
    }
    updateWalkMarker(performance.now() / 1000);
    placeExploreCamera(dt);
    zone = zoneAt(visitor.x, visitor.z);
  }
  if (debugcamOverlay) updateDebugcam(dt);

  const goal = MOOD[zone] ?? MOOD.world;
  const k = 1 - Math.exp(-dt * 2.5);
  for (const key of Object.keys(mood)) mood[key] += (goal[key] - mood[key]) * k;
  renderer.toneMappingExposure = (mood.exposure + (renderer.flash ?? 0) * 0.6) * (window.__photoExposure ?? 1);
  scene.environmentIntensity = mood.env * (1 - sky_state.night * 0.75);

  sky.update(clock, dt);
  if (window.__photoFog && scene.fog) scene.fog.density = (scene.userData.fogBase ?? scene.fog.density) * window.__photoFog; // base in scene.userData (FogExp2 has no userData; reading it threw every photo frame, freezing canvas on stale night frame)
  sky.sun.userData.base ??= sky.sun.intensity;
  sky.hemi.userData.base ??= sky.hemi.intensity;
  sky.sun.intensity = sky.sun.userData.base * mood.sun;
  sky.hemi.intensity = sky.hemi.userData.base * mood.fill;

  anim.flames.forEach((f, i) => {
    const flick = 1 + Math.sin(clock * 11 + i * 3) * 0.07 + Math.sin(clock * 23 + i) * 0.05;
    f.light.intensity = (f.base ?? 4.2) * flick;
    f.flame.scale.set(0.8, 1.9 * flick, 0.8);
    if (f.halo) f.halo.material.opacity = (f.haloBase ?? 0.36) * flick;
  });
  for (const lamp of anim.night) {
    lamp.light.intensity = lamp.base * sky_state.night;
    lamp.mesh.visible = sky_state.night > 0.25;
  }
  for (const pane of anim.panes) pane.emissiveIntensity = 0.12 + sky_state.night * 1.2;
  for (const bulb of anim.bulbs) bulb.emissiveIntensity = bulbEmissive(sky_state.night);
  for (const halo of anim.bulbHalos) halo.opacity = haloOpacity(sky_state.night);
  for (const lamp of anim.lamps) lamp.light.intensity += (lamp.base * (walker.target === 'sleep' ? 0.35 : 1) - lamp.light.intensity) * k;
  for (const update of anim.updates) update(clock, dt, sky_state.weather);
  // swinging doors (Dec 29): Noodle always, the visitor in Explore;
  // panels are visual only, never blockers, so no door can trap anyone
  updateSwingDoors(anim.doors, [
    { x: creature.root.position.x, z: creature.root.position.z },
    ...(mode === 'explore' ? [{ x: visitor.x, z: visitor.z }] : []),
  ], dt);
  belongings.update(clock, dt, work, camera.position);

  grade.uniforms.time.value = clock % 10;
  grade.uniforms.warmth.value = zone === 'garden' || zone === 'world' ? 0.08 : zone === 'park' || zone === 'shops' ? 0.55 : 0.4;
  grade.uniforms.vignette.value = zone === 'garden' || zone === 'world' ? 0.3 : 0.62;
  coral.update(clock, sky_state.night, renderer); // after mood/sky/grade writes; no-op while off
  if (frameNo % 60 === 0) renderer.shadowMap.needsUpdate = true;
  try {
    if (plainRender || !composer) renderer.render(scene, camera);
    else composer.render();
  } catch (err) {
    // a composer that throws mid-frame must not take the world with it
    console.warn('composer failed, plain renderer from now on', err);
    plainRender = true;
    renderer.render(scene, camera);
  }
  watchFrame(rawDt);
  if (frameNo % 20 === 0) cullLights();
  if (frameNo % 30 === 0) updateDiag(rawDt);

  creature.head.getWorldPosition(head);
  head.y += 0.72;
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  const inFront = camDir.dot(head.clone().sub(camera.position)) > 0.5;
  head.project(camera);
  const bubbleX = ((head.x + 1) / 2) * innerWidth;
  const bubbleY = ((1 - head.y) / 2) * innerHeight;
  ui.placeBubble(bubbleX, bubbleY, inFront && head.z < 1);
  ui.placeThought(bubbleX, bubbleY - 86, inFront && head.z < 1);
}

const apply = sky.apply;
sky.apply = (...args) => {
  const result = apply(...args);
  delete sky.sun.userData.base;
  delete sky.hemi.userData.base;
  return result;
};

cullLights();
walker.teleport('library');
refresh();
// The world stands before his save arrives: start drawing and take the
// loading sign down now, so a slow/hung world.json fetch can never leave
// a visitor staring at "Lighting the candles…" (Dec 24 desktop report).
requestAnimationFrame(frame);
document.body.classList.add('ready');
setTimeout(() => document.getElementById('loading')?.remove(), 900); // the candles are lit; the sign can go
await load();
// preview first: a daytime photo must never inherit the real night sky,
// and __photoReady must mean preview+view actually rendered (6.jpg was a
// stale night Follow frame screenshotted after a frame-loop throw)
if (PREVIEWS[params.get('preview')]) { preview = params.get('preview'); refresh(); }
if (walker.target) {
  walker.teleport(mainSpot());
  // visitors land on Follow Noodle; ?view= drops them on foot instead
  const startView = params.get('view');
  if (startView && TELEPORTS[startView]) goView(startView, true);
  else {
    setMode('follow');
    creature.root.getWorldPosition(head);
    const framing = framingFor({ spot: walker.target, group: SPOTS[walker.target]?.group, pose: 'idle', walking: false, location: world?.now.location });
    // start already framed on him, no glide across the world
    stepFollow(follow, { target: { x: head.x, y: head.y, z: head.z }, face: creature.root.rotation.y, framing, dt: 5, blockers, aspect: camera.aspect });
    follow.pos = { ...follow.pos };
    camera.position.set(follow.pos.x, follow.pos.y, follow.pos.z);
    camera.lookAt(follow.look.x, follow.look.y, follow.look.z);
  }
}
// ?photo=1: the camera's view (scripts/photo.mjs): no interface, and a flag once the shot has settled
if (params.has('photo')) {
  const pe = Number(params.get('exposure')); if (pe > 0.25 && pe < 1.2) window.__photoExposure = pe;
  const pf = Number(params.get('fog')); if (pf > 0.1 && pf < 1) window.__photoFog = pf;
  document.body.classList.add('photo');
  // hi-res definition (2026-12-28, trimmed 2026-12-29): texture
  // anisotropy capped at 8 so ground/roofs/signs stay sharp at grazing
  // angles; shadow maps stay at their normal size (doubling to 4096
  // in software rendering helped sink the 2880px shots). Photo mode
  // only; visitor rendering untouched.
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  scene.traverse((o) => {
    for (const m of (Array.isArray(o.material) ? o.material : o.material ? [o.material] : [])) {
      for (const v of Object.values(m)) if (v?.isTexture && v.anisotropy < maxAniso) { v.anisotropy = maxAniso; v.needsUpdate = true; }
    }
  });
  renderer.shadowMap.needsUpdate = true;
  window.__photoState = () => {
    creature.root.getWorldPosition(head); head.y += 1.1;
    const ndc = head.clone().project(camera);
    return { view: params.get('view'), preview, mode, coral: coral.enabled, miniature: miniature.enabled, night: sky_state.night, x: visitor.x, z: visitor.z, camY: camera.position.y, frame: frameNo, activity: world?.now?.activity ?? null, location: world?.now?.location ?? null, spot: walker.target ?? null, pose: currentPose, headX: +ndc.x.toFixed(3), headY: +ndc.y.toFixed(3), buffer: [renderer.domElement.width, renderer.domElement.height] };
  };
  const startFrame = frameNo;
  const settle = () => { if (frameNo > startFrame + 5) window.__photoReady = true; else setTimeout(settle, 250); }; // 5 rendered frames prove preview+view; 20 at quality=max SwiftShader ate the 90s wait (v8/tree-v4 timeouts)
  setTimeout(settle, 1000);
}
setInterval(() => { if (!document.hidden) load(); }, 20_000); // M11: no 200KB poll for a hidden tab
addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(refresh, 5 * 60_000);
if (params.has('debug')) {
  window.__scene = scene;
  window.__camera = camera;
  window.__THREE = THREE;
}
// ?debugcam: the camera's live state, for verification — mode,
// framing, visitor and follow positions, zone, pose and work gate.
function workLines(f) {
  const atWorkSpot = walker.target === 'workbench' || walker.target === 'renoStand';
  if (!currentGate.work && !(currentPose === 'tinker' && atWorkSpot)) return [];
  if (!currentGate.work) return [`work null: ${currentGate.reason}`];
  const d = currentWorkDiag;
  if (!d) return [`work ${currentGate.work.kind}/${currentGate.work.source ?? currentGate.work.kind} tool ${currentGate.work.tool} (no diag yet)`];
  return [
    `work ${currentGate.work.kind}/${currentGate.work.source ?? currentGate.work.kind} tool ${d.tool} tipDist ${f(d.tipDist, 3)} strike ${f(d.strike)} env ${f(d.env)} phase ${f(d.phase)} amp ${d.strokeAmp === null ? '-' : f(d.strokeAmp, 3)}`,
    `contact (${d.contact.map((v) => f(v)).join(', ')}) tip (${d.tipWorld.map((v) => f(v)).join(', ')})`,
  ];
}
function updateDebugcam(dt) {
  const f = (v, n = 2) => (v === null || v === undefined ? '  -  ' : v.toFixed(n));
  debugcamOverlay.textContent = [
    `mode ${mode} zone ${zone} framing ${follow.framing}`,
    `camPos (${f(camera.position.x)}, ${f(camera.position.y)}, ${f(camera.position.z)})`,
    `visitor (${f(visitor.x)}, ${f(visitor.z)}) yaw ${f(visitor.yaw, 3)} pitch ${f(visitor.pitch, 3)} speed ${f(visitor.speed)}`,
    `follow pos (${f(follow.pos.x)}, ${f(follow.pos.y)}, ${f(follow.pos.z)}) look (${f(follow.look.x)}, ${f(follow.look.y)}, ${f(follow.look.z)}) userAz ${f(follow.userAz, 3)}`,
    `pose ${currentPose} target ${walker.target} main ${mainSpot()} walking ${walker.walking} frame ${frameNo} clock ${f(clock, 1)} dt ${f(dt, 3)}`,
    ...workLines(f),
  ].join('\n');
}
if (params.has('debugcam')) {
  debugcamOverlay = document.createElement('pre');
  debugcamOverlay.id = 'debugcam';
  debugcamOverlay.style.cssText = 'position:fixed;top:8px;right:8px;z-index:9999;margin:0;padding:8px 10px;'
    + 'background:rgba(8,10,14,.82);color:#cfe8c8;font:11px/1.5 ui-monospace,Menlo,Consolas,monospace;'
    + 'pointer-events:none;white-space:pre;border:1px solid rgba(207,232,200,.35);border-radius:6px;max-width:92vw;';
  document.body.append(debugcamOverlay);
  window.__camState = () => ({
    mode, zone, framing: follow.framing,
    camPos: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
    visitor: { x: visitor.x, z: visitor.z, yaw: visitor.yaw, pitch: visitor.pitch, speed: visitor.speed },
    follow: { pos: { ...follow.pos }, look: { ...follow.look }, userAz: follow.userAz, userPitch: follow.userPitch },
    work: currentGate.work
      ? { active: true, kind: currentGate.work.kind, source: currentGate.work.source ?? currentGate.work.kind, ...(currentWorkDiag ?? {}) }
      : { active: false, reason: currentGate.reason },
  });
}
window.__world = {
  flyTo: (v) => goView(v, true), // legacy name: teleports on foot
  goPlace,
  setMode,
  visitor,
  get mode() { return mode; },
  walker,
  snapshot: () => ({ ticks: world?.ticks, updatedAt: world?.updatedAt, fetchedAt: world?.weather?.fetchedAt, snowDepth: world?.weather?.snowDepth, target: walker.target, walking: walker.walking, pose: currentPose, activity: world?.now.activity }),
  // what the frame actually costs: draw calls, triangles, lights, programs
  stats: () => {
    const lights = {};
    let shadowing = 0;
    scene.traverse((o) => {
      if (!o.isLight) return;
      lights[o.type] = (lights[o.type] || 0) + 1;
      if (o.castShadow) shadowing += 1;
    });
    // renderer.info resets on every pass, so count a whole frame in one go
    renderer.info.autoReset = false;
    renderer.info.reset();
    const started = performance.now();
    try {
    if (plainRender || !composer) renderer.render(scene, camera);
    else composer.render();
  } catch (err) {
    // a composer that throws mid-frame must not take the world with it
    console.warn('composer failed, plain renderer from now on', err);
    plainRender = true;
    renderer.render(scene, camera);
  }
    const spent = performance.now() - started;
    const whole = { ...renderer.info.render };
    renderer.info.autoReset = true;
    const r = renderer.info;
    return {
      frame: whole,
      renderMs: Math.round(spent * 10) / 10,
      calls: r.render.calls,
      triangles: r.render.triangles,
      points: r.render.points,
      lines: r.render.lines,
      programs: r.programs ? r.programs.length : null,
      geometries: r.memory.geometries,
      textures: r.memory.textures,
      lights,
      shadowingLights: shadowing,
      quality,
      pixelRatio,
      drawingBuffer: [renderer.domElement.width, renderer.domElement.height],
      passes: composer ? composer.passes.map((p) => p.constructor.name) : [],
      bloom: bloom ? bloom.enabled : false,
      shadows: renderer.shadowMap.enabled,
      tier,
    };
  },
};
