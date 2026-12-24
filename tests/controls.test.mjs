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
  return { canvas, visitor, follow, taps, controls, joystick, tick: (ms) => { clock += ms; } };
}
const pointer = (id, x, y, extra = {}) => ({
  pointerId: id, clientX: x, clientY: y, button: 0, pointerType: 'mouse',
  preventDefault() {}, ...extra,
});

test('dragging looks around in Explore; a still tap pokes', () => {
  const { canvas, visitor, taps } = rig('explore');
  canvas.emit('pointerdown', pointer(1, 400, 300));
  canvas.emit('pointermove', pointer(1, 500, 280));
  canvas.emit('pointerup', pointer(1, 500, 280));
  assert.ok(visitor.yaw < -0.2, `drag right turns right: yaw ${visitor.yaw.toFixed(2)}`);
  assert.ok(visitor.pitch > 0.03, 'drag up looks up');
  assert.equal(taps.length, 0, 'a drag is not a tap');
  canvas.emit('pointerdown', pointer(2, 400, 300));
  canvas.emit('pointerup', pointer(2, 402, 301));
  assert.deepEqual(taps, [[402, 301]], 'a still tap lands');
});

test('dragging in Follow offsets around Noodle, not the visitor', () => {
  const { canvas, visitor, follow } = rig('follow');
  canvas.emit('pointerdown', pointer(1, 400, 300));
  canvas.emit('pointermove', pointer(1, 300, 300));
  canvas.emit('pointerup', pointer(1, 300, 300));
  assert.ok(follow.userAz > 0.2, `follow offset moved: ${follow.userAz.toFixed(2)}`);
  assert.equal(visitor.yaw, 0, 'visitor untouched in Follow');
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

test('wheel is swallowed: no zooming out', () => {
  const { canvas, visitor } = rig('explore');
  let prevented = false;
  canvas.emit('wheel', { preventDefault: () => { prevented = true; } });
  assert.ok(prevented, 'wheel default prevented');
  assert.equal(visitor.yaw, 0);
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
  const { canvas, visitor, taps, controls, tick } = rig('explore');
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
  canvas.emit('pointermove', pointer(1, 500, 300));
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
  const { canvas, visitor, taps, controls, tick } = rig('explore');
  canvas.emit('pointerdown', pointer(1, 400, 300));
  tick(120);
  canvas.emit('pointerup', pointer(1, 401, 300));
  assert.deepEqual(taps, [[401, 300]], 'quick still click pokes');
  // press and drag at once: a look, however long it lasts
  canvas.emit('pointerdown', pointer(2, 400, 300));
  canvas.emit('pointermove', pointer(2, 460, 300));
  tick(1000);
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
