// Hands on the visitor (Dec 23): first-person exploring and the
// Follow camera share one input language. Drag looks (around the
// world in Explore, around Noodle in Follow), WASD/arrows walk,
// Shift hurries, and on touch screens a left-thumb joystick walks
// while the right thumb drags to look. On desktop the mouse alone
// suffices too: press and hold still a beat in Explore and the
// visitor walks toward where they face, dragging to steer; a quick
// click still pokes, a drag still just looks. There is no zoom:
// wheel and pinch do nothing, on purpose — the world is walked,
// not orbited.
import { look, yawToward } from './firstPerson.js?v=20270101b';
import { overviewZoom, overviewPan, overviewOrbit, overviewPinch } from './overview.js?v=20270101b';
import { followLook, followZoom } from './followCam.js?v=20270101b';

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
export const HOLD_WALK_MAX_MOVE = 12; // px, same stillness as a tap

// One-handed mouse: click the ground to walk there, scroll to step
// forward/back. Both hand control back the instant any other input
// (key, drag, hold) arrives.
export const ARRIVE_DIST = 0.7;
export const AUTO_TURN_RATE = 4.5; // rad/s
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// steer the visitor toward a ground point: turn smoothly, then walk.
// Pure: returns { forward, arrived }; mutates only visitor.yaw.
export function autoWalkStep(visitor, target, dt) {
  const d = Math.hypot(target.x - visitor.x, target.z - visitor.z);
  if (d < ARRIVE_DIST) return { forward: 0, arrived: true };
  const diff = wrapAngle(yawToward(visitor.x, visitor.z, target.x, target.z) - visitor.yaw);
  const maxTurn = AUTO_TURN_RATE * Math.max(0, dt);
  visitor.yaw += Math.max(-maxTurn, Math.min(maxTurn, diff));
  // slow while still turning, so he does not arc wide past the point
  const facing = Math.abs(diff);
  return { forward: facing < 0.5 ? 1 : facing < 1.3 ? 0.4 : 0, arrived: false };
}

export function makeControls({ canvas, visitor, follow, overview = null, getMode, onTap, onInput, joystick = null, now = () => performance.now() }) {
  const pointers = new Map();
  const keys = new Set();
  let joyPointer = null;
  let joyVec = { x: 0, y: 0 };
  let downInfo = null;
  // mouse hold-walk candidate: { id, t, engaged } — mouse only, so
  // touch keeps joystick + drag-look exactly as before
  let holdWalk = null;
  // click-to-walk target { x, z } and scroll-step momentum
  let autoTarget = null;
  let autoStuck = { d: Infinity, t: 0 };
  let wheelPush = 0;
  let pinchDist = 0;
  let lastInputT = now();
  const cancelAuto = () => { autoTarget = null; };

  const setCursor = (c) => { canvas.style.cursor = c; };
  setCursor('grab');
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // no zooming out, ever: swallow wheel and pinch gestures
  // wheel steps him forward/back (one hand on the mouse: scroll to walk)
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (getMode() === 'follow') { followZoom(follow, e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1)); onInput?.('look'); return; }
    if (getMode() === 'overview' && overview) { overviewZoom(overview, e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1)); onInput?.('look'); return; }
    if (getMode() !== 'explore') return;
    const lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    wheelPush = Math.max(-1, Math.min(1, wheelPush - (e.deltaY * lines) / 220));
    cancelAuto();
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
    if (joystick && getMode() === 'explore' && e.pointerType === 'touch' && joyPointer === null) {
      const c = joyCenter();
      if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < c.radius * 1.9) {
        joyPointer = e.pointerId;
        joyFromEvent(e);
        onInput?.('move');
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
        cancelAuto();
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
    if (downInfo && downInfo.moved > 8) cancelAuto(); // steering by hand wins
    if (getMode() === 'overview' && overview) {
      onInput?.('look');
      if (pointers.size > 1) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0) overviewPinch(overview, d / pinchDist);
        pinchDist = d;
      } else if (downInfo?.button === 2 || e.shiftKey) overviewOrbit(overview, dx, dy);
      else overviewPan(overview, dx, dy);
      return;
    }
    // a second finger is a pinch attempt: no zoom, so it just rests
    if (pointers.size > 1) return;
    onInput?.('look');
    if (getMode() === 'follow') followLook(follow, dx, dy);
    else look(visitor, dx, dy);
  });

  function release(e) {
    if (e.pointerId === joyPointer) {
      joyPointer = null;
      joyVec = { x: 0, y: 0 };
      setKnob();
      return;
    }
    if (!pointers.delete(e.pointerId)) return;
    pinchDist = 0;
    const wasHoldWalk = holdWalk?.engaged && holdWalk.id === e.pointerId;
    if (holdWalk?.id === e.pointerId) holdWalk = null; // release stops the walk
    if (pointers.size > 0) return;
    setCursor('grab');
    const wasTap = downInfo && downInfo.button === 0 && !wasHoldWalk
      && now() - downInfo.t < 400
      && downInfo.moved < 12
      && Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) < 12;
    if (wasTap) onTap?.(e.clientX, e.clientY, e.pointerType);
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
      cancelAuto();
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
  addEventListener('blur', () => { keys.clear(); joyVec = { x: 0, y: 0 }; joyPointer = null; holdWalk = null; setKnob(); });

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
    const t = now();
    const dt = Math.min(0.1, Math.max(0, (t - lastInputT) / 1000));
    lastInputT = t;
    let forward = 0;
    let strafe = 0;
    // scroll steps decay smoothly
    forward += wheelPush;
    wheelPush *= Math.exp(-dt * 3.2);
    if (Math.abs(wheelPush) < 0.02) wheelPush = 0;
    // click-to-walk
    if (autoTarget && getMode() === 'explore') {
      const step = autoWalkStep(visitor, autoTarget, dt);
      const dist = Math.hypot(autoTarget.x - visitor.x, autoTarget.z - visitor.z);
      // blocked by a wall or a hedge: give up after a second of no progress
      if (dist < autoStuck.d - 0.15) autoStuck = { d: dist, t };
      if (step.arrived || t - autoStuck.t > 1000) autoTarget = null;
      else forward += step.forward;
    } else if (autoTarget) {
      autoTarget = null;
    }
    if (holdWalking()) forward += 1;
    for (const k of keys) {
      if (moveOf(k) === 'forward') forward += 1;
      else if (moveOf(k) === 'back') forward -= 1;
      else if (moveOf(k) === 'right') strafe += 1;
      else if (moveOf(k) === 'left') strafe -= 1;
    }
    forward += -joyVec.y;
    strafe += joyVec.x;
    const m = Math.hypot(forward, strafe);
    if (m > 1) { forward /= m; strafe /= m; }
    const joyPush = Math.hypot(joyVec.x, joyVec.y);
    return { forward, strafe, fast: keys.has('shift') || joyPush > 0.92 };
  }

  return {
    input,
    // walk to a ground point (called by the page after a click lands on bare ground)
    walkTo(x, z) { autoTarget = { x, z }; autoStuck = { d: Infinity, t: now() }; onInput?.('move'); },
    target: () => autoTarget,
  };
}
