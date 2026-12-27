import test from 'node:test';
import assert from 'node:assert/strict';

// Dec 23: drag-look, WASD/arrows, Shift, left-thumb joystick, tap to
// poke — and no zoom, ever. controls.js is DOM code, so this test
// stands up the smallest fake DOM that lets it run.
class FakeEl {
  constructor() {
    this.listeners = {};
    this.style = {};
    this.classList = { toggle() {}, add() {}, remove() {}, contains: () => false };
  }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  emit(type, event) { for (const fn of this.listeners[type] ?? []) fn(event); }
  setPointerCapture() {}
  getBoundingClientRect() { return { left: 18, top: 600, width: 116, height: 116 }; }
}

const windowListeners = {};
globalThis.addEventListener = (type, fn) => { (windowListeners[type] ??= []).push(fn); };
const emitWindow = (type, event) => { for (const fn of windowListeners[type] ?? []) fn(event); };

const { makeControls } = await import('../site/js/controls.js');
const { createVisitor } = await import('../site/js/firstPerson.js');
const { createFollow } = await import('../site/js/followCam.js');

function rig(mode = 'explore') {
  const canvas = new FakeEl();
  const visitor = createVisitor(0, 0, 0);
  const follow = createFollow();
  const taps = [];
  const joystick = { base: new FakeEl(), knob: new FakeEl() };
  let clock = 0;
  const controls = makeControls({
    canvas, visitor, follow, joystick,
    getMode: () => mode,
    onTap: (x, y) => taps.push([x, y]),
    onInput: () => {},
    now: () => clock,
  });
  return { canvas, visitor, follow, taps, controls, joystick, tick: (ms) => { clock += ms; }, pump: () => {} };
}
const pointer = (id, x, y, extra = {}) => ({
  pointerId: id, clientX: x, clientY: y, button: 0, pointerType: 'mouse',
  preventDefault() {}, ...extra,
});

test('dragging looks around in Explore; a still tap pokes', () => {
  const { canvas, visitor, taps, pump } = rig('explore');
  canvas.emit('pointerdown', pointer(1, 400, 300));
  canvas.emit('pointermove', pointer(1, 500, 280)); pump();
  canvas.emit('pointerup', pointer(1, 500, 280));
  assert.ok(visitor.yaw < -0.2, `drag right turns right: yaw ${visitor.yaw.toFixed(2)}`);
  assert.ok(visitor.pitch > 0.03, 'drag up looks up');
  assert.equal(taps.length, 0, 'a drag is not a tap');
  canvas.emit('pointerdown', pointer(2, 400, 300));
  canvas.emit('pointerup', pointer(2, 402, 301));
  assert.deepEqual(taps, [[402, 301]], 'a still tap lands');
});

test('dragging in Follow offsets around Noodle, not the visitor', () => {
  const { canvas, visitor, follow, pump } = rig('follow');
  canvas.emit('pointerdown', pointer(1, 400, 300));
  canvas.emit('pointermove', pointer(1, 300, 300)); pump();
  canvas.emit('pointerup', pointer(1, 300, 300));
  assert.ok(follow.userAz > 0.2, `follow offset moved: ${follow.userAz.toFixed(2)}`);
  assert.equal(visitor.yaw, 0, 'visitor untouched in Follow');
});

test('wheel zooms the Follow shot and holds it', () => {
  const { canvas, follow } = rig('follow');
  canvas.emit('wheel', { deltaY: -200, deltaMode: 0, preventDefault() {} });
  assert.ok(follow.zoom < 1 && follow.holdT > 0, `zoomed in: ${follow.zoom}`);
});

test('WASD and arrows walk; Shift hurries; form fields keep their keys', () => {
  const { controls } = rig('explore');
  emitWindow('keydown', { key: 'w', target: {}, preventDefault() {} });
  assert.equal(controls.input().forward, 1);
  emitWindow('keydown', { key: 'Shift', target: {}, preventDefault() {} });
  assert.equal(controls.input().fast, true);
  emitWindow('keyup', { key: 'w' });
  emitWindow('keydown', { key: 'ArrowLeft', target: {}, preventDefault() {} });
  assert.equal(controls.input().strafe, -1);
  emitWindow('keyup', { key: 'ArrowLeft' });
  emitWindow('keyup', { key: 'Shift' });
  emitWindow('keydown', { key: 'w', target: { closest: () => true }, preventDefault() {} });
  assert.equal(controls.input().forward, 0, 'typing in the gift form does not walk');
});

test('the left-thumb joystick walks; other touches look; pinch does nothing', () => {
  const { canvas, visitor, controls } = rig('explore');
  // joystick base centre is (76, 658) in the fake layout
  canvas.emit('pointerdown', pointer(1, 76, 620, { pointerType: 'touch' }));
  const input = controls.input();
  assert.ok(input.forward > 0.5, `thumb up walks forward: ${input.forward.toFixed(2)}`);
  // a second finger drags to look while the thumb walks
  canvas.emit('pointerdown', pointer(2, 600, 300, { pointerType: 'touch' }));
  canvas.emit('pointermove', pointer(2, 700, 300, { pointerType: 'touch' }));
  assert.ok(visitor.yaw < -0.2, 'right thumb looks while left thumb walks');
  canvas.emit('pointerup', pointer(1, 76, 620, { pointerType: 'touch' }));
  assert.equal(controls.input().forward, 0, 'releasing the joystick stops the walk');
  canvas.emit('pointerup', pointer(2, 700, 300, { pointerType: 'touch' }));
  // pinch: two fingers spreading changes nothing — no zoom exists
  const yawBefore = visitor.yaw;
  canvas.emit('pointerdown', pointer(3, 300, 300, { pointerType: 'touch' }));
  canvas.emit('pointerdown', pointer(4, 500, 300, { pointerType: 'touch' }));
  canvas.emit('pointermove', pointer(3, 200, 300, { pointerType: 'touch' }));
  canvas.emit('pointermove', pointer(4, 600, 300, { pointerType: 'touch' }));
  assert.equal(visitor.yaw, yawBefore, 'pinch does not zoom or turn');
});

test('wheel never scrolls the page; in Explore it steps him forward/back, in Follow it does nothing', () => {
  for (const mode of ['explore', 'follow']) {
    const { canvas, controls, pump } = rig(mode);
    let prevented = false;
    canvas.emit('wheel', { deltaY: -240, deltaMode: 0, preventDefault: () => { prevented = true; } });
    pump();
    assert.ok(prevented, 'wheel default prevented, page never scrolls');
    const f = controls.input().forward;
    if (mode === 'explore') assert.ok(f > 0.5, `scroll up steps forward (${f})`);
    else assert.equal(f, 0, 'follow: wheel does not walk');
  }
  const { canvas, controls } = rig('explore');
  canvas.emit('wheel', { deltaY: 240, deltaMode: 0, preventDefault: () => {} });
  assert.ok(controls.input().forward < -0.5, 'scroll down steps back');
});

test('desktop mouse on joystick circle does not look/walk; touch joystick still walks (reverted Dec 24)', () => {
  const { canvas, visitor, controls, pump } = rig('explore');
  // mouse press/drag where the circle sits: old behaviour — drag-look
  // only via canvas drag, no proportional circle-look, no walk
  canvas.emit('pointerdown', pointer(1, 76, 658));
  canvas.emit('pointermove', pointer(1, 120, 620));
  pump(0.5);
  assert.equal(controls.input().forward, 0, 'desktop circle does not walk');
  canvas.emit('pointerup', pointer(1, 120, 620));
  const yaw = visitor.yaw; pump(1);
  assert.ok(Math.abs(visitor.yaw - yaw) < 0.01, 'no continuous circle-look after release');
  // touch joystick unchanged: left thumb walks
  const tr = rig('explore');
  const touch = (id, x, y) => ({ pointerId: id, clientX: x, clientY: y, button: 0, pointerType: 'touch', preventDefault() {} });
  tr.canvas.emit('pointerdown', touch(2, 76, 658));
  tr.canvas.emit('pointermove', touch(2, 76, 610));
  assert.ok(tr.controls.input().forward > 0.5, `touch joystick walks forward: ${tr.controls.input().forward}`);
  tr.canvas.emit('pointerup', touch(2, 76, 610));
  assert.equal(tr.controls.input().forward, 0, 'touch release stops walk');
});

test('exact pre-controls: FOV 62, no smoothing update, old hint/CSS (Dec 24)', async () => {
  const { CAMERA_FOV } = await import('../site/js/firstPerson.js');
  assert.equal(CAMERA_FOV, 62);
  const fs = await import('node:fs');
  const main = fs.readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
  const ui = fs.readFileSync(new URL('../site/js/ui.js', import.meta.url), 'utf8');
  assert.match(main, /PerspectiveCamera\(CAMERA_FOV/);
  assert.doesNotMatch(main, /controls\.update/, 'no smoothed drag-look');
  assert.doesNotMatch(css, /pointer: fine/, 'desktop joystick circle hidden again');
  assert.match(css, /pointer: coarse[\s\S]*body\.exploring #joystick \{ display: block/, 'mobile joystick unchanged');
  assert.match(ui, /Explore: click the ground to walk there/);
  assert.doesNotMatch(ui, /scroll wheel|joystick circle/);
  assert.match(ui, /left thumb walks, right thumb looks/, 'mobile hint unchanged');
});

test('WASD walks by physical code even when e.key is unusable (desktop report Dec 23)', async () => {
  const { controls, visitor } = rig('explore');
  const { stepVisitor } = await import('../site/js/firstPerson.js');
  // code-only events: e.key dead/IME/layout-mangled, arrows fine —
  // the exact desktop failure shape
  emitWindow('keydown', { code: 'KeyW', key: 'Dead', target: {}, preventDefault() {} });
  assert.equal(controls.input().forward, 1, 'KeyW walks');
  const z0 = visitor.z;
  for (let i = 0; i < 60; i += 1) stepVisitor(visitor, controls.input(), 1 / 60, [], 0);
  assert.ok(z0 - visitor.z > 2, `visitor displaced forward: ${(z0 - visitor.z).toFixed(2)} m`);
  emitWindow('keyup', { code: 'KeyW', key: 'Dead' });
  assert.equal(controls.input().forward, 0, 'keyup by code stops');
  for (const [code, axis, sign] of [['KeyA', 'strafe', -1], ['KeyD', 'strafe', 1], ['KeyS', 'forward', -1]]) {
    emitWindow('keydown', { code, target: {}, preventDefault() {} });
    assert.equal(controls.input()[axis], sign, `${code} walks`);
    emitWindow('keyup', { code });
    assert.equal(controls.input()[axis], 0, `${code} release stops`);
  }
  // alias safety: down by key, up by code (and vice versa) never sticks
  emitWindow('keydown', { key: 'w', target: {}, preventDefault() {} });
  emitWindow('keyup', { code: 'KeyW', key: 'w' });
  assert.equal(controls.input().forward, 0, 'no stuck forward');
  // a focused menu select/button does not swallow walking
  emitWindow('keydown', { code: 'KeyW', key: 'w', target: { closest: (sel) => (sel.includes('select') ? {} : null) }, preventDefault() {} });
  assert.equal(controls.input().forward, 1, 'select focus still walks');
  emitWindow('keyup', { code: 'KeyW', key: 'w' });
});

test('hold mouse still in Explore walks forward; drag steers; release stops', async () => {
  const { canvas, visitor, taps, controls, tick, pump } = rig('explore');
  const { stepVisitor } = await import('../site/js/firstPerson.js');
  canvas.emit('pointerdown', pointer(1, 400, 300));
  tick(200);
  assert.equal(controls.input().forward, 0, 'not yet: hold threshold not reached');
  tick(100); // 300 ms held still
  assert.equal(controls.input().forward, 1, 'hold engages the walk');
  const z0 = visitor.z;
  for (let i = 0; i < 60; i += 1) stepVisitor(visitor, controls.input(), 1 / 60, [], 0);
  assert.ok(z0 - visitor.z > 2, `mouse-hold displaced forward: ${(z0 - visitor.z).toFixed(2)} m`);
  // dragging while holding steers and keeps walking
  canvas.emit('pointermove', pointer(1, 500, 300)); pump();
  assert.ok(visitor.yaw < -0.2, 'drag steers while holding');
  assert.equal(controls.input().forward, 1, 'still walking after steering drag');
  // Shift hurries the mouse walk too
  emitWindow('keydown', { code: 'ShiftLeft', key: 'Shift', target: {}, preventDefault() {} });
  assert.equal(controls.input().fast, true, 'Shift hurries mouse-hold');
  emitWindow('keyup', { code: 'ShiftLeft', key: 'Shift' });
  canvas.emit('pointerup', pointer(1, 500, 300));
  assert.equal(controls.input().forward, 0, 'release stops the walk');
  assert.equal(taps.length, 0, 'a hold-walk release is not a tap/poke');
});

test('quick click still pokes; drag-look never becomes a walk', () => {
  const { canvas, visitor, taps, controls, tick, pump } = rig('explore');
  canvas.emit('pointerdown', pointer(1, 400, 300));
  tick(120);
  canvas.emit('pointerup', pointer(1, 401, 300));
  assert.deepEqual(taps, [[401, 300]], 'quick still click pokes');
  // press and drag at once: a look, however long it lasts
  canvas.emit('pointerdown', pointer(2, 400, 300));
  canvas.emit('pointermove', pointer(2, 460, 300));
  tick(1000); pump();
  assert.equal(controls.input().forward, 0, 'drag-look does not engage walk');
  assert.ok(visitor.yaw < -0.1, 'drag still looked');
  canvas.emit('pointerup', pointer(2, 460, 300));
  assert.equal(taps.length, 1, 'drag release is not a tap');
});

test('hold does not walk in Follow, on touch, or after blur', () => {
  const followRig = rig('follow');
  followRig.canvas.emit('pointerdown', pointer(1, 400, 300));
  followRig.tick(1000);
  assert.equal(followRig.controls.input().forward, 0, 'Follow hold never walks');
  followRig.canvas.emit('pointerup', pointer(1, 400, 300));

  const { canvas, controls, tick } = rig('explore');
  // touch press away from the joystick: drag-look only, no hold-walk
  canvas.emit('pointerdown', pointer(1, 600, 300, { pointerType: 'touch' }));
  tick(1000);
  assert.equal(controls.input().forward, 0, 'touch hold does not walk');
  canvas.emit('pointerup', pointer(1, 600, 300, { pointerType: 'touch' }));
  // mouse hold engaged, then window blur stops it
  canvas.emit('pointerdown', pointer(2, 400, 300));
  tick(300);
  assert.equal(controls.input().forward, 1, 'mouse hold walking');
  emitWindow('blur', {});
  assert.equal(controls.input().forward, 0, 'blur stops the walk');
  canvas.emit('pointerup', pointer(2, 400, 300));
  // right-button hold never walks
  canvas.emit('pointerdown', pointer(3, 400, 300, { button: 2 }));
  tick(1000);
  assert.equal(controls.input().forward, 0, 'right-button hold does not walk');
  canvas.emit('pointerup', pointer(3, 400, 300, { button: 2 }));
});

// ---- one-handed mouse: click-to-walk ------------------------------------------
import { autoWalkStep, ARRIVE_DIST } from '../site/js/controls.js';

test('click-to-walk turns toward the point, then walks, then stops on arrival', () => {
  const v = createVisitor(0, 0, 0); // facing north (-z)
  const target = { x: 10, z: 0 }; // due east, 90 degrees away
  const first = autoWalkStep(v, target, 0.016);
  assert.equal(first.forward, 0, 'does not stride off sideways while far from facing it');
  assert.ok(Math.abs(v.yaw) > 0, 'turned a little');
  for (let i = 0; i < 60; i += 1) autoWalkStep(v, target, 0.016);
  const facing = autoWalkStep(v, target, 0.016);
  assert.ok(facing.forward > 0, 'walks once it faces the point');
  const there = autoWalkStep(createVisitor(9.8, 0, 0), target, 0.016);
  assert.ok(there.arrived && there.forward === 0, `arrives within ${ARRIVE_DIST}`);
});
