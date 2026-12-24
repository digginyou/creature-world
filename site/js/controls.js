// Hands on the visitor (Dec 23): first-person exploring and the
// Follow camera share one input language. Drag looks (around the
// world in Explore, around Noodle in Follow), WASD/arrows walk,
// Shift hurries, and on touch screens a left-thumb joystick walks
// while the right thumb drags to look. On desktop the mouse alone
// suffices too: press and hold still a beat in Explore and the
// visitor walks toward where they face, dragging to steer; a quick
// click still pokes, a drag still just looks. Dec 24 (user): on
// desktop the same joystick circle shows and dragging it LOOKS
// (pan/tilt, proportional, springs back); the scroll wheel WALKS
// forward/back in Explore. Still no zoom/overview: wheel walking
// is eye-level feet, Follow ignores the wheel, pinch does nothing.
import { look } from './firstPerson.js?v=20261224h';
import { followLook, followLookRate } from './followCam.js?v=20261224h';

// Physical key codes first (KeyW is the W position on any layout,
// dead-key/IME-proof), e.key as fallback. Dec 23: arrows walked on
// desktop but WASD did not — e.key letter values are the fragile
// path (layout, IME composition, dead keys), e.code is not.
const MOVE_CODES = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};
const MOVE_KEYS = {
  w: 'forward', arrowup: 'forward',
  s: 'back', arrowdown: 'back',
  a: 'left', arrowleft: 'left',
  d: 'right', arrowright: 'right',
};
// canonical held-key id for an event, or null. Shift included.
function keyId(e) {
  if (e.code && MOVE_CODES[e.code]) return e.code;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') return 'shift';
  const k = (e.key ?? '').toLowerCase();
  if (MOVE_KEYS[k]) return k;
  if (k === 'shift') return 'shift';
  return null;
}
const moveOf = (id) => MOVE_CODES[id] ?? MOVE_KEYS[id];

// hold-mouse-to-walk: press and hold still this long in Explore and
// the walk engages; movement before the threshold means the press
// was a drag-look, and never engages
export const HOLD_WALK_MS = 250;
export const JOY_LOOK_YAW_RATE = 2.1; // rad/s at full deflection
export const JOY_LOOK_PITCH_RATE = 1.45;
export const WHEEL_DECAY = 3.2; // /s exponential decay of wheel walk
export const wheelImpulse = (deltaY, deltaMode = 0) => {
  const px = deltaMode === 1 ? deltaY * 33 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return Math.max(-1, Math.min(1, -px / 220)) * 0.95;
};
export const HOLD_WALK_MAX_MOVE = 12; // px, same stillness as a tap

export function makeControls({ canvas, visitor, follow, getMode, onTap, onInput, joystick = null, now = () => performance.now() }) {
  const pointers = new Map();
  const keys = new Set();
  let joyPointer = null;
  let joyKind = null; // 'walk' (touch) | 'look' (desktop mouse)
  let joyVec = { x: 0, y: 0 };
  let wheelVel = 0; // -1..1 forward walk from scroll wheel
  let pendingLook = { x: 0, y: 0 }; // smoothed drag-look remainder
  let lookVel = { x: 0, y: 0 }; // smoothed joystick-look velocity
  let downInfo = null;
  // mouse hold-walk candidate: { id, t, engaged } — mouse only, so
  // touch keeps joystick + drag-look exactly as before
  let holdWalk = null;

  const setCursor = (c) => { canvas.style.cursor = c; };
  setCursor('grab');
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // scroll wheel walks in Explore (up = forward, down = back),
  // velocity proportional to delta and decaying; Follow ignores
  // it (no zoom, standing rule). Never scrolls the page.
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (getMode() !== 'explore') return;
    wheelVel = Math.max(-1, Math.min(1, wheelVel + wheelImpulse(e.deltaY ?? 0, e.deltaMode ?? 0)));
    onInput?.('move');
  }, { passive: false });

  const joyCenter = () => {
    const r = joystick.base.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, radius: r.width / 2 };
  };
  const setKnob = () => {
    if (!joystick) return;
    joystick.knob.style.transform = `translate(calc(-50% + ${joyVec.x * 34}px), calc(-50% + ${joyVec.y * 34}px))`;
    joystick.base.classList.toggle('active', joyPointer !== null);
  };
  const joyFromEvent = (e) => {
    const c = joyCenter();
    let dx = (e.clientX - c.x) / c.radius;
    let dy = (e.clientY - c.y) / c.radius;
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    if (Math.hypot(dx, dy) < 0.14) { dx = 0; dy = 0; } // dead zone
    joyVec = { x: dx, y: dy };
    setKnob();
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 1) e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    // the left thumb walks: a touch starting on/near the joystick in
    // Explore mode drives it; every other drag looks
    if (joystick && joyPointer === null
      && ((e.pointerType === 'touch' && getMode() === 'explore')
        || (e.pointerType === 'mouse' && e.button === 0))) {
      const c = joyCenter();
      if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < c.radius * 1.9) {
        joyPointer = e.pointerId;
        joyKind = e.pointerType === 'mouse' ? 'look' : 'walk';
        joyFromEvent(e);
        onInput?.(joyKind === 'look' ? 'look' : 'move');
        return;
      }
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      downInfo = { x: e.clientX, y: e.clientY, t: now(), button: e.button, moved: 0 };
      setCursor('grabbing');
      // a still mouse press in Explore may become a walk; in Follow
      // the camera stays locked to Noodle and hold never walks
      if (e.pointerType === 'mouse' && e.button === 0 && getMode() === 'explore') {
        holdWalk = { id: e.pointerId, t: now(), engaged: false };
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === joyPointer) { joyFromEvent(e); return; }
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (!dx && !dy) return;
    if (downInfo) downInfo.moved += Math.hypot(dx, dy);
    // a second finger is a pinch attempt: no zoom, so it just rests
    if (pointers.size > 1) return;
    onInput?.('look');
    pendingLook.x += dx; pendingLook.y += dy;
  });

  function release(e) {
    if (e.pointerId === joyPointer) {
      joyPointer = null; joyKind = null;
      joyVec = { x: 0, y: 0 }; lookVel = { x: 0, y: 0 };
      setKnob();
      return;
    }
    if (!pointers.delete(e.pointerId)) return;
    const wasHoldWalk = holdWalk?.engaged && holdWalk.id === e.pointerId;
    if (holdWalk?.id === e.pointerId) holdWalk = null; // release stops the walk
    if (pointers.size > 0) return;
    setCursor('grab');
    const wasTap = downInfo && downInfo.button === 0 && !wasHoldWalk
      && now() - downInfo.t < 400
      && downInfo.moved < 12
      && Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) < 12;
    if (wasTap) onTap?.(e.clientX, e.clientY);
    downInfo = null;
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  addEventListener('keydown', (e) => {
    // typing in the gift form keeps its keys; a focused button or
    // menu select must not swallow walking (desktop focus trap)
    if (e.target?.closest?.('input, textarea, [contenteditable]')) return;
    const id = keyId(e);
    if (!id) return;
    if (moveOf(id)) {
      if (id.startsWith('Arrow') || id.startsWith('arrow')) e.preventDefault();
      if (!keys.has(id)) onInput?.('move');
    }
    keys.add(id);
  });
  addEventListener('keyup', (e) => {
    const id = keyId(e);
    if (id) keys.delete(id);
    // stuck-key safety: also drop any alias of the same direction
    const dir = id && moveOf(id);
    if (dir) for (const k of [...keys]) if (moveOf(k) === dir) keys.delete(k);
  });
  addEventListener('blur', () => { keys.clear(); joyVec = { x: 0, y: 0 }; joyPointer = null; joyKind = null; holdWalk = null; wheelVel = 0; pendingLook = { x: 0, y: 0 }; lookVel = { x: 0, y: 0 }; setKnob(); });

  // is the mouse hold walking this frame? Engages once the press
  // has been held still past the threshold; after that, dragging
  // steers (drag-look keeps running) and only release/blur stops.
  function holdWalking() {
    if (!holdWalk || getMode() !== 'explore') return false;
    if (!holdWalk.engaged) {
      const still = (downInfo?.moved ?? 0) < HOLD_WALK_MAX_MOVE;
      if (!still) { holdWalk = null; return false; } // it was a drag-look
      if (now() - holdWalk.t < HOLD_WALK_MS) return false;
      holdWalk.engaged = true;
      onInput?.('move');
    }
    return true;
  }

  // the walk vector for this frame: keys, joystick and mouse-hold
  // together, clamped to a circle so diagonals are not faster.
  // Shift hurries whichever of them is walking.
  function input() {
    let forward = 0;
    let strafe = 0;
    if (holdWalking()) forward += 1;
    for (const k of keys) {
      if (moveOf(k) === 'forward') forward += 1;
      else if (moveOf(k) === 'back') forward -= 1;
      else if (moveOf(k) === 'right') strafe += 1;
      else if (moveOf(k) === 'left') strafe -= 1;
    }
    if (joyKind === 'walk') { forward += -joyVec.y; strafe += joyVec.x; }
    forward += wheelVel;
    const m = Math.hypot(forward, strafe);
    if (m > 1) { forward /= m; strafe /= m; }
    const joyPush = joyKind === 'walk' ? Math.hypot(joyVec.x, joyVec.y) : 0;
    return { forward, strafe, fast: keys.has('shift') || joyPush > 0.92 };
  }

  // per-frame: smoothed drag-look, desktop joystick-look, wheel decay.
  // Main calls this every frame in both modes before the camera.
  function update(dt) {
    if (!(dt > 0)) return;
    wheelVel *= Math.exp(-WHEEL_DECAY * dt);
    if (Math.abs(wheelVel) < 0.005) wheelVel = 0;
    // drag-look: apply most of the pending pixels, damped, so
    // turns glide instead of stepping (anti-clunk, Dec 24)
    const k = 1 - Math.exp(-20 * dt);
    const dx = pendingLook.x * k; const dy = pendingLook.y * k;
    pendingLook.x -= dx; pendingLook.y -= dy;
    if (Math.abs(pendingLook.x) < 0.01) pendingLook.x = 0;
    if (Math.abs(pendingLook.y) < 0.01) pendingLook.y = 0;
    if (dx || dy) {
      if (getMode() === 'follow') followLook(follow, dx, dy);
      else look(visitor, dx, dy);
    }
    // desktop joystick-look: velocity damped toward deflection
    const want = joyKind === 'look' ? joyVec : { x: 0, y: 0 };
    const lk = 1 - Math.exp(-(joyKind === 'look' ? 12 : 24) * dt);
    lookVel.x += (want.x - lookVel.x) * lk;
    lookVel.y += (want.y - lookVel.y) * lk;
    if (Math.abs(lookVel.x) > 0.001 || Math.abs(lookVel.y) > 0.001) {
      onInput?.('look');
      if (getMode() === 'follow') followLookRate(follow, lookVel.x, lookVel.y, dt);
      else {
        visitor.yaw -= lookVel.x * JOY_LOOK_YAW_RATE * dt;
        visitor.pitch = Math.max(-1.35, Math.min(1.35,
          visitor.pitch - lookVel.y * JOY_LOOK_PITCH_RATE * dt));
      }
    }
  }

  return { input, update };
}
