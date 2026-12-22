// Hands on the camera: pointer, wheel, pinch and keyboard input,
// translated into the orbit brain's language (orbit.js). One finger
// or left-drag orbits, wheel and pinch zoom toward the cursor,
// right-drag, middle-drag, two fingers and WASD pan, double-tap
// glides the target to the tapped ground.
import * as orbit from './orbit.js';

const TRACKED_KEYS = new Set([
  'w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright',
  'q', 'e', '+', '=', '-', '_', 'pageup', 'pagedown', 'shift',
]);

export function makeControls({ canvas, state, fov, rayAt, onInput, onTap, onDoubleTap }) {
  const pointers = new Map();
  const keys = new Set();
  let mode = null; // 'rotate' | 'pan' | 'pinch'
  let last = { x: 0, y: 0, t: 0 };
  let pinch = null; // { dist, mid: {x,y}, startMid: {x,y}, panned }
  let downInfo = null;
  let lastTap = null;
  let maxPointers = 0;
  let panReported = false; // a pan counts once it actually moves
  let keyPanReported = false;
  const anchorPoint = { x: 0, y: 0, z: 0 };
  const keyDelta = { x: 0, y: 0, z: 0 };

  // a full-width drag sweeps about 107 degrees, whatever the screen
  // (140 was twitchy: a short drag swung the view a quarter turn)
  const radPerPx = () => 1.87 / Math.min(2560, Math.max(300, canvas.clientWidth || innerWidth));
  const setCursor = (c) => { canvas.style.cursor = c; };
  setCursor('grab');

  // any fresh gesture cancels a flight and tells the page what kind
  // of input it was (panning breaks follow; orbiting does not)
  function beginInput(kind) {
    orbit.cancelFlight(state);
    onInput?.(kind);
  }

  function anchorAt(x, y) {
    const r = rayAt(x, y);
    // anchor on the scene point under the cursor (a wall, the
    // ground): the target-plane anchor floats below the terrain
    // for a low cursor, and zooming out then marches the target
    // up and away tick after tick (round 4)
    return r ? orbit.sceneAnchor(state, r.origin, r.dir, anchorPoint) : null;
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 1) e.preventDefault(); // no middle-click autoscroll
    try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    maxPointers = Math.max(maxPointers, pointers.size);
    if (pointers.size === 1) {
      mode = e.button === 2 || e.button === 1 || e.ctrlKey || e.metaKey ? 'pan' : 'rotate';
      downInfo = { x: e.clientX, y: e.clientY, t: performance.now(), button: e.button };
      last.x = e.clientX; last.y = e.clientY; last.t = e.timeStamp;
      state.dragging = true;
      panReported = false;
      // grabbing the camera stops a flight; a pan is only reported
      // (and only breaks follow) once the pointer actually moves
      if (mode === 'pan') orbit.cancelFlight(state);
      else beginInput(mode);
      setCursor(mode === 'pan' ? 'move' : 'grabbing');
    } else if (pointers.size === 2) {
      mode = 'pinch';
      const [a, b] = [...pointers.values()];
      pinch = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        startMid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        panned: false,
      };
      state.dragging = true;
      setCursor('grabbing');
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    const dt = Math.min(0.1, Math.max(0.001, (e.timeStamp - last.t) / 1000));
    if (mode === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      if (dist > 0 && pinch.dist > 0) {
        orbit.zoomAt(state, pinch.dist / dist, anchorAt(midX, midY));
      }
      const mdx = midX - pinch.mid.x;
      const mdy = midY - pinch.mid.y;
      if (mdx || mdy) orbit.panByPixels(state, mdx, mdy, canvas.clientHeight, fov, dt);
      // a real two-finger drag is a pan, and panning breaks follow;
      // a pinch-zoom should not. Fingers report one at a time, so
      // judge by net midpoint displacement, not the path taken
      if (!pinch.panned && Math.hypot(midX - pinch.startMid.x, midY - pinch.startMid.y) > 28) {
        pinch.panned = true;
        beginInput('pan');
      }
      pinch.dist = dist;
      pinch.mid.x = midX;
      pinch.mid.y = midY;
      last.t = e.timeStamp;
      return;
    }
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    last.x = e.clientX; last.y = e.clientY; last.t = e.timeStamp;
    if (!dx && !dy) return;
    if (mode === 'rotate') {
      const rpp = radPerPx();
      orbit.rotateBy(state, -dx * rpp, -dy * rpp, dt);
    } else if (mode === 'pan') {
      if (!panReported) { panReported = true; beginInput('pan'); }
      orbit.panByPixels(state, dx, dy, canvas.clientHeight, fov, dt);
    }
  });

  function release(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size === 1 && mode === 'pinch') {
      // one finger lifted mid-pinch: carry on orbiting with the
      // other, from where it is — no jump
      const [p] = [...pointers.values()];
      mode = 'rotate';
      last.x = p.x; last.y = p.y; last.t = e.timeStamp;
      pinch = null;
      return;
    }
    if (pointers.size > 0) return;
    state.dragging = false;
    orbit.endDrag(state, e.timeStamp - last.t);
    setCursor('grab');
    const wasTap = downInfo && maxPointers === 1 && downInfo.button === 0
      && performance.now() - downInfo.t < 350
      && Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) < 10;
    if (wasTap) {
      const now = performance.now();
      if (lastTap && now - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 32) {
        lastTap = null;
        onDoubleTap?.(e.clientX, e.clientY);
      } else {
        lastTap = { x: e.clientX, y: e.clientY, t: now };
        onTap?.(e.clientX, e.clientY);
      }
    }
    downInfo = null;
    maxPointers = 0;
    mode = null;
    pinch = null;
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault(); // the page must not zoom; the world does
    beginInput('zoom');
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1;
    // ctrl+wheel is a trackpad pinch: small deltas, same gesture
    // Dec 22: a notch of wheel now moves ~17% (was ~12%) and the
    // per-event clamp tightened 1.7→1.45, so zoom answers the hand
    // without one big scroll lurching across the town
    const scale = Math.exp(e.deltaY * unit * (e.ctrlKey ? 0.011 : 0.0016));
    orbit.zoomAt(state, Math.min(1.45, Math.max(0.69, scale)), anchorAt(e.clientX, e.clientY));
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (e.target?.closest?.('input, textarea, select')) return;
    const k = e.key.toLowerCase();
    if (!TRACKED_KEYS.has(k)) return;
    if (k.startsWith('arrow')) e.preventDefault();
    if (!keys.has(k)) {
      keys.add(k);
      // pan keys report on their first actual move in updateKeys,
      // so a tap too quick to move anything breaks nothing
      if (['q', 'e'].includes(k)) beginInput('rotate');
      else if (['+', '=', '-', '_', 'pageup', 'pagedown'].includes(k)) beginInput('zoom');
    }
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    if (![...keys].some((k) => ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k))) keyPanReported = false;
  });
  addEventListener('blur', () => { keys.clear(); keyPanReported = false; });

  // held keys move the goal a little each frame; called by the frame loop
  function updateKeys(dt) {
    if (!keys.size || !(dt > 0)) return;
    const az = state.goal.azimuth;
    const fwdX = -Math.sin(az), fwdZ = -Math.cos(az);
    const rightX = Math.cos(az), rightZ = -Math.sin(az);
    const along = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    const across = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    if (along || across) {
      if (!keyPanReported) { keyPanReported = true; beginInput('pan'); }
      // about a screen-height a second at the target's depth
      const speed = state.goal.radius * 0.85 * (keys.has('shift') ? 2.4 : 1); // Dec 22: 0.6→0.85, keys keep up
      const norm = Math.hypot(along, across) || 1;
      keyDelta.x = ((fwdX * along + rightX * across) / norm) * speed * dt;
      keyDelta.y = 0;
      keyDelta.z = ((fwdZ * along + rightZ * across) / norm) * speed * dt;
      orbit.panWorld(state, keyDelta);
    }
    const turn = (keys.has('q') ? 1 : 0) - (keys.has('e') ? 1 : 0);
    if (turn) orbit.rotateBy(state, turn * 2.4 * dt, 0, 0); // Dec 22: 1.9→2.4 rad/s
    const zoom = (keys.has('+') || keys.has('=') || keys.has('pageup') ? 1 : 0)
      - (keys.has('-') || keys.has('_') || keys.has('pagedown') ? 1 : 0);
    if (zoom) orbit.zoomAt(state, Math.exp(-zoom * 2.6 * dt), null); // Dec 22: 1.9→2.6/s
  }

  return { updateKeys };
}
