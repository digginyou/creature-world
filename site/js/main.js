// Puts the world on screen and keeps it in step with the brain's latest save.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildHouse } from './house.js';
import { buildPublicLibrary } from './publicLibrary.js';
import { makeRenovation } from './renovation.js';
import { makeGrove } from './grove.js';
import { buildOutdoors } from './outdoors.js';
import { buildShops } from './shops.js';
import { buildTown } from './town.js';
import { makeSky, winnipegNow } from './sky.js';
import { makeCreature } from './creature.js';
import { makeBelongings } from './belongings.js';
import { makeWalker, SPOTS } from './nav.js';
import { activityPose, baseForHome, mainSpotFor, framePose, potterDecision, workGate } from './poseLogic.js';
import { dangerOutside, INDOORS } from './rules.js';
import { makeUI } from './ui.js';
import { resolveTier, rememberTier } from './quality.js';
import * as orbit from './orbit.js';
import { makeControls } from './controls.js';

const canvas = document.getElementById('scene');
const params = new URLSearchParams(location.search);
const tier = resolveTier(params.get('quality'));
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

const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 1200);
// the damped orbit brain (orbit.js); flyTo('world', true) below puts
// it somewhere real before the first frame
const cam = orbit.createOrbit({ target: { x: 8, y: 1.2, z: -4 }, azimuth: 0, polar: 1, radius: 30 });

const VIEWS = {
  world: { eye: [34, 30, 88], look: [28, 0, 10], fit: [95, 42] },
  home: { eye: [-4.6, 3.1, 2.4], look: [-6.7, 1.25, -5.6] },
  examine: { eye: [-7.6, 3.75, -5.9], look: [-7.5, 3.6, -7.6] },
  examineLow: { eye: [-6.2, 3.0, -6.1], look: [-6.4, 2.6, -7.6] },
  grove: { eye: [11, 5.5, -24], look: [-3, 1.5, -12.5] },
  library: { eye: [-29.6, 3.3, 8.6], look: [-30.9, 1.6, -4.2] },
  build: { eye: [-16.4, 3.6, 8.2], look: [-17.0, 1.7, -4.0] },
  woods: { eye: [-25.5, 4.2, 15], look: [-36.5, 2.2, -3.5] },
  overview: { eye: [30, 54, 112], look: [30, 0, 12], fit: [125, 58] },
  town: { eye: [26, 15, 58], look: [66, 2, 32], fit: [46, 14] },
  // inside the bench room, south-east of him: the old eye sat west of the
  // partition and watched the bench through its wall. The orbit limits
  // keep the camera in the clear cone whatever the visitor drags.
  workbench: { eye: [-1.4, 2.3, -0.6], look: [-2.55, 1.18, -6.3], fit: [1.4, 1.05], orbit: { minAz: -0.2, maxAz: 0.3, minPolar: 1.12, maxPolar: 1.48, minDist: 2.5, maxDist: 9.5 } },
  shelves: { eye: [-6.7, 3.55, -2.3], look: [-6.7, 3.65, -7.5], fit: [2.45, 1.5] },
  garden: { eye: [7.4, 2.7, 6.2], look: [5.6, 0.95, -3.4] },
  park: { eye: [22.2, 3.4, 4.8], look: [16.0, 0.8, -4.6] },
  // framed a touch lower and closer than first built, so all three signs
  // clear the status card in the screen's top-left corner
  shops: { eye: [-3.7, 5.6, 10], look: [-3.7, 2.0, 25], fit: [7.4, 2.4] },
};
const MOOD = {
  world: { exposure: 0.95, sun: 1, env: 0.18, fill: 1 },
  home: { exposure: 0.95, sun: 0.16, env: 0.1, fill: 0.37 },
  examine: { exposure: 0.98, sun: 0.2, env: 0.25, fill: 0.7 },
  examineLow: { exposure: 0.98, sun: 0.2, env: 0.25, fill: 0.7 },
  grove: { exposure: 0.98, sun: 1.05, env: 0.24, fill: 1 },
  library: { exposure: 0.95, sun: 0.45, env: 0.2, fill: 0.6 },
  build: { exposure: 0.98, sun: 1.05, env: 0.24, fill: 1 },
  woods: { exposure: 0.98, sun: 1.05, env: 0.24, fill: 1 },
  overview: { exposure: 0.95, sun: 1, env: 0.18, fill: 1 },
  workbench: { exposure: 0.95, sun: 0.12, env: 0.08, fill: 0.34 },
  shelves: { exposure: 0.95, sun: 0.12, env: 0.09, fill: 0.36 },
  garden: { exposure: 0.98, sun: 1.05, env: 0.24, fill: 1 },
  park: { exposure: 0.92, sun: 1.35, env: 0.07, fill: 0.45 },
  shops: { exposure: 0.95, sun: 1.15, env: 0.15, fill: 0.7 },
  town: { exposure: 0.96, sun: 1.1, env: 0.16, fill: 0.8 },
};

const anim = { flames: [], lamps: [], night: [], panes: [], updates: [] };
const snowables = { seasonal: [], ground: [], paths: [], canopy: [], foliage: [], pines: [], hide: [], mounds: [], roofs: [], caps: [] };
const uniforms = { uTime: { value: 0 }, uWind: { value: 0.1 } };

buildHouse(scene, anim, snowables);
buildPublicLibrary(scene, anim, snowables);
buildOutdoors(scene, { quality, uniforms, snowables, anim });
buildShops(scene, snowables, anim);
buildTown(scene, anim);
const sky = makeSky(scene, renderer, snowables, quality);
const creature = makeCreature();
scene.add(creature.root);
const walker = makeWalker(creature);
const belongings = makeBelongings(scene);
const renovation = makeRenovation(scene);
const grove = makeGrove(scene);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * pixelRatio, innerHeight * pixelRatio, { type: THREE.HalfFloatType, samples: 0 }));
composer.setPixelRatio(pixelRatio);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.5, 0.95);
const bloomSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
bloom.enabled = tier !== 'low';
composer.addPass(bloom);
composer.addPass(new OutputPass());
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
composer.addPass(grade);

let world = null;
let preview = null;
let view = 'world';
let following = true;
let sky_state = { night: 0, weather: null };
const mood = { ...MOOD.world };
let waveUntil = 0;
let hopUntil = 0;
let stretchUntil = 0;
let currentPose = 'idle';
let currentGate = { work: null, reason: 'pose:idle' };
let currentWorkDiag = null;
let prevPose = 'idle';
let potterUntil = 14;
let thoughtAt = 6;
let thoughtIndex = 0;
let thoughtLines = [];

const ui = makeUI({
  onView: (name) => {
    following = name === 'follow';
    flyTo(following ? spotView() : name);
  },
  onPreview: (name) => {
    preview = name;
    refresh();
  },
  onPoke: () => poke(),
  onQuality: (chosen) => {
    rememberTier(chosen);
    // the amount of world built depends on the setting, so start the page again
    const next = new URL(location.href);
    next.searchParams.set('quality', chosen);
    location.replace(next.toString());
  },
});
document.getElementById('quality').value = tier;

function spotView() {
  const spot = SPOTS[walker.target];
  if (!spot) return 'world';
  return spot.view ?? spot.group ?? 'world';
}

// some views fence the orbit in (the workbench, so the camera can never
// swing behind the partition wall); the fence goes up when the flight
// lands, so it never fights the flight itself
let pendingFence = null;

function flyTo(name, instant = false) {
  view = name;
  ui.setView(following ? 'follow' : name);
  const { eye, look, fit, orbit: fence } = VIEWS[name];
  const to = new THREE.Vector3(...look);
  const from = new THREE.Vector3(...eye);
  let narrow = Math.max(1, Math.min(2.1, 1.35 / camera.aspect));
  if (fit) {
    // pull back far enough that the whole subject fits, even in portrait:
    // the cabinet is wider than a phone's horizontal field of view up close
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const need = Math.max(fit[0] / (tanV * camera.aspect), fit[1] / tanV);
    narrow = Math.max(1, Math.min(4.5, need / from.distanceTo(to)));
  }
  from.sub(to).multiplyScalar(narrow).add(to);
  const dest = {
    target: { x: to.x, y: to.y, z: to.z },
    ...orbit.sphericalFromOffset({ x: from.x - to.x, y: from.y - to.y, z: from.z - to.z }),
  };
  if (instant) {
    pendingFence = null;
    orbit.setFence(cam, fence ?? null);
    orbit.setInstant(cam, dest);
    return;
  }
  orbit.setFence(cam, null);
  pendingFence = fence ?? null;
  const travel = Math.hypot(dest.target.x - cam.cur.target.x, dest.target.y - cam.cur.target.y, dest.target.z - cam.cur.target.z)
    + Math.abs(dest.radius - cam.cur.radius);
  orbit.flyTo(cam, dest, Math.min(1.6, Math.max(0.8, 0.7 + travel * 0.015)));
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
  library: ['library', 'libTable', 'libShelf', 'libFire', 'libWindow'],
  home: ['home', 'homeTable', 'homeShelf', 'homeWindow', 'renoStand'],
  workbench: ['workbench', 'benchPace'],
  garden: ['garden', 'gardenMid', 'gardenFront'],
  park: ['park', 'parkGate', 'parkPath'],
  shops: ['plaza', 'hardwareWindow', 'hardwareCounter', 'gardenWindow', 'gardenCounter', 'bookWindow', 'bookCounter'],
  town: ['townGate', 'mainStroll', 'cafeWindow', 'bakeryWindow', 'cinemaFront', 'townFountain', 'townBench', 'clockTower', 'postOffice', 'mainStroll2', 'townPlaza'],
};

function buildThoughts() {
  if (!world) return [];
  const sentences = (world.now.thought ?? '').split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 3);
  const book = world.books?.at(-1);
  if (currentPose === 'sleep') return ['z z z'];
  if (currentPose === 'read' && book) {
    return [`${book.topic}...`, book.learned, book.joke, ...sentences, `one more page of ${book.topic}...`].filter(Boolean);
  }
  const gift = world.gifts?.at(-1);
  if (gift) sentences.push(gift.note, `${gift.name}... ${gift.from} has excellent taste.`);
  return sentences;
}

function refresh() {
  const scenario = preview ? PREVIEWS[preview] : null;
  sky_state = sky.apply(scenario?.weather ?? world?.weather, scenario?.clock ?? winnipegNow());
  uniforms.uWind.value = Math.min(1, (sky_state.weather.wind ?? 8) / 55);
  const main = mainSpot();
  // a new room means a walk; a new corner of the same room is the potter's business
  if (!walker.target || SPOTS[walker.target]?.group !== SPOTS[main]?.group) {
    walker.go(main);
    if (following) flyTo(spotView());
  }
  ui.render(world, { preview, weather: sky_state.weather });
}

async function load() {
  try {
    const res = await fetch(`state/world.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${res.status}`);
    const next = await res.json();
    const prev = world;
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
      potterUntil = Math.min(potterUntil, 6);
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
      belongings.set(world);
      // ?grove=demo shows trees felled 0, 3, 12 and 40 days ago (for looking only)
      if (params.get('grove') === 'demo') {
        const ago = (d) => new Date(Date.now() - d * 86400000).toISOString();
        const slots = { 0: { felledAt: ago(0), plantedAt: ago(0) }, 1: { felledAt: ago(3), plantedAt: ago(3) }, 2: { felledAt: ago(12), plantedAt: ago(12) }, 3: { felledAt: ago(40), plantedAt: ago(40) }, 4: { felledAt: ago(20), plantedAt: ago(20) } };
        world = { ...world, forest: { slots, felled: 5 }, wood: 42 };
      }
      grove.set(world);
      // ?reno=3:60 shows stage 3 at 60%, ?reno=done the finished extension (for looking only)
      const peek = params.get('reno');
      const [pStage, pProgress] = peek ? peek.split(':') : [];
      renovation.set(peek === 'done' ? { stage: 8, progress: 100, doneAt: 'preview' } : peek ? { stage: Number(pStage), progress: Number(pProgress ?? 50) } : world.reno);
      refresh();
      ui.say(newGuest ? newGuest.reply : world.now.say, 9);
    }
  } catch (error) {
    ui.problem(`Can't reach his world right now (${error.message}). Trying again shortly.`);
  }
}

function poke() {
  if (!world) return;
  const asleep = walker.target === 'sleep';
  const line = asleep ? 'mmf... I am a closed book...' : world.quips[Math.floor(Math.random() * world.quips.length)] ?? 'Hm!';
  ui.say(line, 6);
  if (!asleep && !walker.walking) { hopUntil = clock + 1.3; waveUntil = clock + 2.4; }
}

const ray = new THREE.Raycaster();
const rayNdc = new THREE.Vector2();
const rayResult = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 0 } };
const rayAt = (x, y) => {
  rayNdc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(rayNdc, camera);
  rayResult.origin.x = camera.position.x;
  rayResult.origin.y = camera.position.y;
  rayResult.origin.z = camera.position.z;
  rayResult.dir.x = ray.ray.direction.x;
  rayResult.dir.y = ray.ray.direction.y;
  rayResult.dir.z = ray.ray.direction.z;
  return rayResult;
};
const controls = makeControls({
  canvas,
  state: cam,
  fov: camera.fov,
  rayAt,
  onInput: (kind) => {
    lastInput = performance.now();
    if (pendingFence) { orbit.setFence(cam, pendingFence); pendingFence = null; }
    // panning away from him means not following him any more; the
    // Follow button lights again only when tapped
    if (kind === 'pan' && following) {
      following = false;
      view = spotView();
      ui.setView(view);
    }
  },
  onTap: (x, y) => {
    rayNdc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(rayNdc, camera);
    if (ray.intersectObject(creature.root, true).length) { poke(); return; }
    let hit = ray.intersectObjects(belongings.clickable, true)[0]?.object;
    while (hit && !hit.userData.info) hit = hit.parent;
    if (hit) ui.card(hit.userData.info);
  },
  onDoubleTap: (x, y) => {
    const r = rayAt(x, y);
    const point = orbit.planePoint(r.origin, r.dir, 0) ?? orbit.rayAnchor(cam, r.origin, r.dir);
    if (!point) return;
    // focusing somewhere else is a deliberate move away from him,
    // like a pan: follow lets go until Follow is tapped again
    if (following) {
      following = false;
      view = spotView();
      ui.setView(view);
    }
    if (cam.fence) {
      // inside a fenced view (the workbench) the clear cone was
      // verified for this target, so a focus glide stays on the
      // bench plane and moves only a little from it
      const t = cam.cur.target;
      const benchPoint = orbit.planePoint(r.origin, r.dir, t.y) ?? point;
      const d = Math.hypot(benchPoint.x - t.x, benchPoint.z - t.z);
      if (d > 0.5) {
        benchPoint.x = t.x + ((benchPoint.x - t.x) / d) * 0.5;
        benchPoint.z = t.z + ((benchPoint.z - t.z) / d) * 0.5;
      }
      benchPoint.y = t.y;
      orbit.focusFlight(cam, benchPoint, 0.8);
      return;
    }
    pendingFence = null;
    orbit.focusFlight(cam, point, 0.8);
  },
});

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

let clock = 0;
let last = performance.now();
const head = new THREE.Vector3();
const followPoint = { x: 0, y: 0, z: 0 };
const camOpts = { followTarget: null, idleRotate: false, subjectVisible: false };
const camPos = { x: 0, y: 0, z: 0 };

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
  composer.setPixelRatio(pixelRatio);
  composer.setSize(innerWidth, innerHeight);
  bloom.enabled = step.bloom;
  // shadows are the last thing to go, since losing them changes the look most
  renderer.shadowMap.enabled = step.shadows !== false;
}
function watchFrame(seconds) {
  // only the middle setting tunes itself; Max and Low stay where they were put
  if (tier !== 'optimal' || detail.checks >= 9) return;
  // a hidden tab throttles to about one frame a second; that is not slow hardware
  if (document.hidden || seconds > 0.5) return;
  detail.samples.push(seconds);
  if (detail.samples.length < 45) return;
  const sorted = [...detail.samples].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  detail.samples.length = 0;
  detail.checks += 1;
  if (median > 0.034 && detail.step < STEPS.length - 1) {
    detail.step += 1;
    applyDetail();
  } else if (median < 0.026) {
    detail.checks = 9;
  }
}

function frame(now) {
  const busy = !orbit.settled(cam) || now - lastInput < 2500;
  if (now - last < (busy ? 12 : 20)) { requestAnimationFrame(frame); return; }
  frameNo += 1;
  const rawDt = (now - last) / 1000;
  // the orbit brain substeps internally, so hand it the real frame
  // time (capped only against tab-switch gaps): capping at 0.05
  // made the camera lag and flings over-travel on slow devices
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
  creature.update(dt, clock, pose, { seated: !walking && spot.seated && pose !== 'hop' && pose !== 'stretch', work, carrying: Boolean(world?.parcel?.items?.length) });
  currentWorkDiag = work ? creature.workDiag() : null;

  // pottering: nobody sits in one chair for three quarters of an hour, not
  // even him — but bench work keeps him at the bench (see poseLogic)
  potterUntil -= dt;
  if (world && !preview && walker.target !== 'sleep' && !walking && potterUntil <= 0) {
    const decision = potterDecision({ target: walker.target, main, group: GROUPS[spot.group] ?? [], benchActive, workSpot, rand: Math.random });
    if (decision.go) walker.go(decision.go);
    if (decision.stretch) stretchUntil = clock + 1.8;
    potterUntil = decision.until;
    if (following && spotView() !== view) flyTo(spotView());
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

  // the camera: held keys first, then one damped step. Following
  // means following — the goal target keeps up with him while he
  // walks, and the orbit rides along; a flight outranks following
  // until it lands. The Overview drifts slowly when left alone.
  controls.updateKeys(dt);
  camOpts.followTarget = null;
  if (following) {
    creature.root.getWorldPosition(head);
    followPoint.x = head.x;
    followPoint.y = head.y + 0.85;
    followPoint.z = head.z;
    camOpts.followTarget = followPoint;
  }
  camOpts.idleRotate = view === 'overview' && !following && now - lastInput > 20_000;
  // the subject must stay framed while following and in the Shops
  // view (round 5 I2/I5); indoor targets are subjects at any
  // radius inside orbit.js itself
  camOpts.subjectVisible = following || view === 'shops';
  const camEvents = orbit.step(cam, dt, camOpts);
  if (camEvents.flightEnded && pendingFence) { orbit.setFence(cam, pendingFence); pendingFence = null; }
  orbit.cameraPosition(cam, camPos);
  camera.position.set(camPos.x, camPos.y, camPos.z);
  camera.lookAt(cam.cur.target.x, cam.cur.target.y, cam.cur.target.z);
  if (debugcamOverlay) updateDebugcam(dt);

  const goal = MOOD[view];
  const k = 1 - Math.exp(-dt * 2.5);
  for (const key of Object.keys(mood)) mood[key] += (goal[key] - mood[key]) * k;
  renderer.toneMappingExposure = mood.exposure + (renderer.flash ?? 0) * 0.6;
  scene.environmentIntensity = mood.env * (1 - sky_state.night * 0.75);

  sky.update(clock, dt);
  sky.sun.userData.base ??= sky.sun.intensity;
  sky.hemi.userData.base ??= sky.hemi.intensity;
  sky.sun.intensity = sky.sun.userData.base * mood.sun;
  sky.hemi.intensity = sky.hemi.userData.base * mood.fill;

  anim.flames.forEach((f, i) => {
    const flick = 1 + Math.sin(clock * 11 + i * 3) * 0.07 + Math.sin(clock * 23 + i) * 0.05;
    f.light.intensity = 4.2 * flick;
    f.flame.scale.set(0.8, 1.9 * flick, 0.8);
    f.halo.material.opacity = 0.36 * flick;
  });
  for (const lamp of anim.night) {
    lamp.light.intensity = lamp.base * sky_state.night;
    lamp.mesh.visible = sky_state.night > 0.25;
  }
  for (const pane of anim.panes) pane.emissiveIntensity = 0.12 + sky_state.night * 1.2;
  for (const lamp of anim.lamps) lamp.light.intensity += (lamp.base * (walker.target === 'sleep' ? 0.35 : 1) - lamp.light.intensity) * k;
  for (const update of anim.updates) update(clock, dt, sky_state.weather);
  belongings.update(clock, dt, work);

  grade.uniforms.time.value = clock % 10;
  grade.uniforms.warmth.value = view === 'garden' || view === 'world' ? 0.08 : view === 'park' || view === 'shops' ? 0.55 : 0.4;
  grade.uniforms.vignette.value = view === 'garden' || view === 'world' ? 0.3 : 0.62;
  if (frameNo % 60 === 0) renderer.shadowMap.needsUpdate = true;
  composer.render();
  watchFrame(rawDt);

  creature.head.getWorldPosition(head);
  head.y += 0.72;
  head.project(camera);
  const bubbleX = ((head.x + 1) / 2) * innerWidth;
  const bubbleY = ((1 - head.y) / 2) * innerHeight;
  ui.placeBubble(bubbleX, bubbleY, head.z < 1);
  ui.placeThought(bubbleX, bubbleY - 86, head.z < 1);
  requestAnimationFrame(frame);
}

const apply = sky.apply;
sky.apply = (...args) => {
  const result = apply(...args);
  delete sky.sun.userData.base;
  delete sky.hemi.userData.base;
  return result;
};

walker.teleport('library');
flyTo('world', true);
refresh();
await load();
if (walker.target) {
  walker.teleport(mainSpot());
  flyTo(params.get('view') && VIEWS[params.get('view')] ? params.get('view') : spotView(), true);
  following = !params.get('view');
}
if (PREVIEWS[params.get('preview')]) { preview = params.get('preview'); refresh(); walker.teleport(mainSpot()); }
setInterval(load, 20_000);
addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(refresh, 5 * 60_000);
requestAnimationFrame(frame);
document.body.classList.add('ready');
setTimeout(() => document.getElementById('loading')?.remove(), 900); // the candles are lit; the sign can go
if (params.has('debug')) {
  window.__scene = scene;
  window.__camera = camera;
  window.__THREE = THREE;
}
// ?debugcam: the orbit brain's live state, for camera verification.
// Round 5 adds an on-screen overlay (top-right, monospace) so a
// screenshot during a gesture carries the numbers that explain it:
// view, following, target, camera, goal/current/render spherical,
// distance, deflection mode, terrain and sightline clearances,
// crest clearance, settled, dt.
let debugcamOverlay = null;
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
  const d = orbit.cameraDiagnostics(cam, dt);
  const f = (v, n = 2) => (v === null || v === undefined ? '  -  ' : v.toFixed(n));
  const vec = (v) => `(${f(v.x)}, ${f(v.y)}, ${f(v.z)})`;
  const sph = (s) => s ? `az ${f(s.azimuth, 3)} pol ${f(s.polar, 3)} r ${f(s.radius)}` : '-';
  debugcamOverlay.textContent = [
    `view ${view} following ${following} subject ${d.subjectVisible}`,
    `target ${vec(d.target)}`,
    `camPos ${vec(d.camPos)}`,
    `goal   ${sph(d.goal)}`,
    `cur    ${sph(d.cur)}`,
    `render az ${f(d.render?.az, 3)} pol ${f(d.render?.pol, 3)} r ${f(d.render?.r)}`,
    `dist ${f(d.dist)} userR ${f(d.userRadius)} deflect ${d.deflectMode} (${f(d.deflect.az, 3)}, ${f(d.deflect.pol, 3)})`,
    `terrainClear ${f(d.terrainClear)} sightMin ${f(d.sightMin)} crestClear ${f(d.crestClear)} crestGround ${f(d.crestGround)}`,
    `settled ${d.settled} flight ${Boolean(cam.flight)} dt ${f(d.dt, 3)}`,
    `pose ${currentPose} target ${walker.target} main ${mainSpot()} walking ${walker.walking} frame ${frameNo} clock ${f(clock, 1)}`,
    // the work line always renders at the bench/reno spots while he
    // tinkers: diagnostics when work is engaged, the gate's reason
    // when it is not — one screenshot settles which (bench round 5)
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
  window.__camState = () => {
    const d = orbit.cameraDiagnostics(cam, 0);
    return {
      view, following,
      cur: { target: { ...cam.cur.target }, azimuth: cam.cur.azimuth, polar: cam.cur.polar, radius: cam.cur.radius },
      goal: { target: { ...cam.goal.target }, azimuth: cam.goal.azimuth, polar: cam.goal.polar, radius: cam.goal.radius },
      render: d.render,
      vel: { azimuth: cam.vel.azimuth, polar: cam.vel.polar },
      deflect: { ...cam.deflect },
      deflectMode: d.deflectMode,
      camPos: d.camPos,
      dist: d.dist,
      userRadius: d.userRadius,
      terrainClear: d.terrainClear,
      sightMin: d.sightMin,
      crestClear: d.crestClear,
      crestGround: d.crestGround,
      subjectVisible: d.subjectVisible,
      work: currentGate.work
        ? { active: true, kind: currentGate.work.kind, source: currentGate.work.source ?? currentGate.work.kind, ...(currentWorkDiag ?? {}) }
        : { active: false, reason: currentGate.reason },
      settled: orbit.settled(cam),
      flight: Boolean(cam.flight),
      fence: cam.fence,
    };
  };
}
window.__world = {
  flyTo: (v) => { following = false; flyTo(v, true); },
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
    composer.render();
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
      passes: composer.passes.map((p) => p.constructor.name),
      bloom: bloom.enabled,
      shadows: renderer.shadowMap.enabled,
      tier,
    };
  },
};
