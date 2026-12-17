import test from 'node:test';
import assert from 'node:assert/strict';
import * as orbit from '../site/js/orbit.js';
import { makeControls } from '../site/js/controls.js';

// The DOM wiring (controls.js) against a stub canvas: drags, pinch,
// wheel, taps and keys must move the orbit goal the way the page
// promises. The math itself is covered in orbit.test.mjs.

function fakeCanvas() {
  const handlers = new Map();
  return {
    clientWidth: 1200,
    clientHeight: 800,
    style: {},
    setPointerCapture() {},
    addEventListener(type, fn) { handlers.set(type, fn); },
    fire(type, event) { handlers.get(type)?.({ preventDefault() {}, timeStamp: 1000, ...event }); },
  };
}

function rig() {
  const canvas = fakeCanvas();
  const state = orbit.createOrbit({ target: { x: 8, y: 1.2, z: -4 }, azimuth: 0.1, polar: 1.19, radius: 35 });
  const calls = { input: [], tap: [], doubleTap: [] };
  const keyHandlers = {};
  const prevAdd = globalThis.addEventListener;
  globalThis.addEventListener = (type, fn) => { keyHandlers[type] = fn; };
  const controls = makeControls({
    canvas,
    state,
    fov: 36,
    rayAt: (x, y) => {
      // a true perspective ray through the pixel, as main.js builds
      // it: forward from the rendered camera to the target, offset
      // by the pixel's NDC through the camera basis
      const cam = orbit.cameraPosition(state);
      const t = state.goal.target;
      const fwd = { x: t.x - cam.x, y: t.y - cam.y, z: t.z - cam.z };
      const fl = Math.hypot(fwd.x, fwd.y, fwd.z) || 1;
      fwd.x /= fl; fwd.y /= fl; fwd.z /= fl;
      let right = { x: -fwd.z, y: 0, z: fwd.x };
      const rl = Math.hypot(right.x, right.z) || 1;
      right = { x: right.x / rl, y: 0, z: right.z / rl };
      const up = {
        x: right.y * fwd.z - right.z * fwd.y,
        y: right.z * fwd.x - right.x * fwd.z,
        z: right.x * fwd.y - right.y * fwd.x,
      };
      const tanV = Math.tan((36 * Math.PI) / 360);
      const aspect = 1200 / 800;
      const nx = (x / 1200) * 2 - 1, ny = -(y / 800) * 2 + 1;
      const dir = {
        x: fwd.x + right.x * nx * tanV * aspect + up.x * ny * tanV,
        y: fwd.y + right.y * nx * tanV * aspect + up.y * ny * tanV,
        z: fwd.z + right.z * nx * tanV * aspect + up.z * ny * tanV,
      };
      const len = Math.hypot(dir.x, dir.y, dir.z);
      return { origin: cam, dir: { x: dir.x / len, y: dir.y / len, z: dir.z / len } };
    },
    onInput: (kind) => calls.input.push(kind),
    onTap: (x, y) => calls.tap.push([x, y]),
    onDoubleTap: (x, y) => calls.doubleTap.push([x, y]),
  });
  globalThis.addEventListener = prevAdd;
  return { canvas, state, calls, controls, keyHandlers };
}

const down = (canvas, over = {}) => canvas.fire('pointerdown', { pointerId: 1, clientX: 600, clientY: 400, button: 0, timeStamp: 1000, ...over });
const move = (canvas, over = {}) => canvas.fire('pointermove', { pointerId: 1, clientX: 600, clientY: 400, timeStamp: 1016, ...over });
const up = (canvas, over = {}) => canvas.fire('pointerup', { pointerId: 1, clientX: 600, clientY: 400, button: 0, timeStamp: 1100, ...over });

test('left-drag orbits with inertia on release', () => {
  const { canvas, state, calls } = rig();
  down(canvas);
  move(canvas, { clientX: 700, timeStamp: 1016 });
  move(canvas, { clientX: 800, timeStamp: 1032 });
  assert.ok(state.goal.azimuth < 0.1 - 0.2, 'dragging right orbits');
  assert.deepEqual(calls.input, ['rotate']);
  const atRelease = state.goal.azimuth;
  up(canvas, { clientX: 800, timeStamp: 1040 });
  for (let i = 0; i < 360; i++) orbit.step(state, 1 / 60);
  assert.ok(state.goal.azimuth < atRelease - 0.05, 'fling carries on');
  assert.ok(orbit.settled(state));
});

test('a full-width drag sweeps about 107 degrees, not a quarter turn per short drag', () => {
  const { canvas, state } = rig();
  down(canvas, { clientX: 0 });
  // drag the stub canvas's full 1200px width in steps
  for (let x = 100; x <= 1200; x += 100) move(canvas, { clientX: x, timeStamp: 1000 + x });
  const swept = Math.abs(state.goal.azimuth - 0.1) * (180 / Math.PI);
  assert.ok(swept >= 100 && swept <= 112, `full-width drag swept ${swept.toFixed(1)} degrees`);
  // and a short 150px drag is a nudge, not a swing
  const r2 = rig();
  down(r2.canvas, { clientX: 600 });
  move(r2.canvas, { clientX: 750, timeStamp: 1016 });
  const short = Math.abs(r2.state.goal.azimuth - 0.1) * (180 / Math.PI);
  assert.ok(short < 20, `short drag turned ${short.toFixed(1)} degrees`);
});

test('right-drag pans and reports a pan input', () => {
  const { canvas, state, calls } = rig();
  down(canvas, { button: 2 });
  assert.deepEqual(calls.input, [], 'a right-click that never moves is not a pan yet');
  move(canvas, { clientX: 500, clientY: 460, timeStamp: 1016 });
  assert.deepEqual(calls.input, ['pan']);
  assert.ok(Math.hypot(state.goal.target.x - 8, state.goal.target.z + 4) > 0.5, 'target moved');
  up(canvas, { clientX: 500, clientY: 460, button: 2 });
});

test('wheel zooms toward the cursor, ctrl+wheel too', () => {
  const { canvas, state, calls } = rig();
  canvas.fire('wheel', { clientX: 700, clientY: 300, deltaY: -240, deltaMode: 0, ctrlKey: false });
  assert.ok(state.goal.radius < 35, 'wheel up zooms in');
  assert.ok(state.goal.target.x > 8, 'target slid toward the cursor side');
  canvas.fire('wheel', { clientX: 600, clientY: 400, deltaY: 30, deltaMode: 0, ctrlKey: true });
  assert.ok(state.goal.radius > 35 * Math.exp(-240 * 0.0011), 'trackpad pinch zooms back out');
  assert.deepEqual(calls.input, ['zoom', 'zoom']);
});

test('pinch zooms about the midpoint; a two-finger drag pans', () => {
  const { canvas, state, calls } = rig();
  down(canvas, { pointerId: 1, clientX: 550, clientY: 400 });
  down(canvas, { pointerId: 2, clientX: 650, clientY: 400, timeStamp: 1010 });
  // a symmetric spread: midpoint stays put, distance doubles
  move(canvas, { pointerId: 1, clientX: 500, clientY: 400, timeStamp: 1026 });
  move(canvas, { pointerId: 2, clientX: 700, clientY: 400, timeStamp: 1042 });
  assert.ok(state.goal.radius < 30, `spread fingers zoom in: ${state.goal.radius}`);
  assert.deepEqual(calls.input, ['rotate'], 'pure pinch does not break follow');
  // both fingers travel together: a two-finger pan
  move(canvas, { pointerId: 1, clientX: 420, clientY: 400, timeStamp: 1058 });
  move(canvas, { pointerId: 2, clientX: 620, clientY: 400, timeStamp: 1074 });
  assert.ok(calls.input.includes('pan'), 'midpoint travel becomes a pan');
  up(canvas, { pointerId: 2, clientX: 620, clientY: 400, timeStamp: 1090 });
  // one finger remains: orbiting continues without a jump
  const az = state.goal.azimuth;
  move(canvas, { pointerId: 1, clientX: 430, clientY: 400, timeStamp: 1106 });
  assert.ok(Math.abs(state.goal.azimuth - az) < 0.1, 'no jump after pinch ends');
  up(canvas, { pointerId: 1, clientX: 430, clientY: 400, timeStamp: 1120 });
  assert.deepEqual(calls.tap, [], 'pinch never counts as a tap');
});

test('tap pokes, double-tap focuses, drags do neither', () => {
  const { canvas, calls } = rig();
  down(canvas, { timeStamp: 1000 });
  up(canvas, { timeStamp: 1080 });
  assert.deepEqual(calls.tap, [[600, 400]]);
  down(canvas, { timeStamp: 1150 });
  up(canvas, { timeStamp: 1220 });
  assert.deepEqual(calls.doubleTap, [[600, 400]]);
  assert.equal(calls.tap.length, 1, 'second tap is the double, not another poke');
  down(canvas, { timeStamp: 2000 });
  move(canvas, { clientX: 700, timeStamp: 2050 });
  up(canvas, { clientX: 700, timeStamp: 2100 });
  assert.equal(calls.tap.length, 1, 'a drag is not a tap');
  assert.equal(calls.doubleTap.length, 1);
});

test('keys pan, turn and zoom; typing in a form is ignored', () => {
  const { state, controls, keyHandlers, calls } = rig();
  keyHandlers.keydown({ key: 'w', target: { closest: () => null }, preventDefault() {} });
  assert.deepEqual(calls.input, [], 'the pan key reports on its first move, not the press');
  const z0 = state.goal.target.z;
  controls.updateKeys(0.5);
  assert.deepEqual(calls.input, ['pan']);
  assert.ok(state.goal.target.z < z0, 'W moves toward where the camera faces');
  keyHandlers.keyup({ key: 'w' });
  keyHandlers.keydown({ key: 'q', target: { closest: () => null }, preventDefault() {} });
  controls.updateKeys(0.5);
  assert.ok(state.goal.azimuth > 0.1, 'Q turns');
  keyHandlers.keyup({ key: 'q' });
  keyHandlers.keydown({ key: '+', target: { closest: () => null }, preventDefault() {} });
  controls.updateKeys(0.5);
  assert.ok(state.goal.radius < 35, '+ zooms in');
  keyHandlers.keyup({ key: '+' });
  const before = structuredClone(state.goal);
  keyHandlers.keydown({ key: 'w', target: { closest: () => ({}) }, preventDefault() {} });
  controls.updateKeys(0.5);
  assert.deepEqual(state.goal, before, 'keys are ignored while typing');
});
