// Hands on the visitor (Dec 23): first-person exploring and the
// Follow camera share one input language. Drag looks (around the
// world in Explore, around Noodle in Follow), WASD/arrows walk,
// Shift hurries, and on touch screens a left-thumb joystick walks
// while the right thumb drags to look. There is no zoom: wheel and
// pinch do nothing, on purpose — the world is walked, not orbited.
import { look } from './firstPerson.js?v=20261223e';
import { followLook } from './followCam.js?v=20261223e';

const MOVE_KEYS = {
  w: 'forward', arrowup: 'forward',
  s: 'back', arrowdown: 'back',
  a: 'left', arrowleft: 'left',
  d: 'right', arrowright: 'right',
};

export function makeControls({ canvas, visitor, follow, getMode, onTap, onInput, joystick = null }) {
  const pointers = new Map();
  const keys = new Set();
  let joyPointer = null;
  let joyVec = { x: 0, y: 0 };
  let downInfo = null;

  const setCursor = (c) => { canvas.style.cursor = c; };
  setCursor('grab');
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // no zooming out, ever: swallow wheel and pinch gestures
  canvas.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });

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
      downInfo = { x: e.clientX, y: e.clientY, t: performance.now(), button: e.button, moved: 0 };
      setCursor('grabbing');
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
    if (pointers.size > 0) return;
    setCursor('grab');
    const wasTap = downInfo && downInfo.button === 0
      && performance.now() - downInfo.t < 400
      && downInfo.moved < 12
      && Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) < 12;
    if (wasTap) onTap?.(e.clientX, e.clientY);
    downInfo = null;
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  addEventListener('keydown', (e) => {
    if (e.target?.closest?.('input, textarea, select')) return;
    const k = e.key.toLowerCase();
    if (MOVE_KEYS[k]) {
      if (k.startsWith('arrow')) e.preventDefault();
      if (!keys.has(k)) onInput?.('move');
      keys.add(k);
    } else if (k === 'shift') keys.add(k);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => { keys.clear(); joyVec = { x: 0, y: 0 }; joyPointer = null; setKnob(); });

  // the walk vector for this frame: keys and joystick together,
  // clamped to a circle so diagonals are not faster
  function input() {
    let forward = 0;
    let strafe = 0;
    for (const k of keys) {
      if (MOVE_KEYS[k] === 'forward') forward += 1;
      else if (MOVE_KEYS[k] === 'back') forward -= 1;
      else if (MOVE_KEYS[k] === 'right') strafe += 1;
      else if (MOVE_KEYS[k] === 'left') strafe -= 1;
    }
    forward += -joyVec.y;
    strafe += joyVec.x;
    const m = Math.hypot(forward, strafe);
    if (m > 1) { forward /= m; strafe /= m; }
    const joyPush = Math.hypot(joyVec.x, joyVec.y);
    return { forward, strafe, fast: keys.has('shift') || joyPush > 0.92 };
  }

  return { input };
}
