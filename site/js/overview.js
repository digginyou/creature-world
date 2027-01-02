// Overview camera (Jan 1): see the whole world from above, zoomable.
// Drag pans, wheel / pinch zooms, right-drag or Shift-drag (or two
// fingers twisting apart vertically is not needed) orbits. Pure maths
// here; main.js owns the camera and controls.js feeds the gestures.
export const OVERVIEW = { minDist: 30, maxDist: 560, minPitch: 0.3, maxPitch: 1.45 };
// the island's middle, so the whole of Winterpeg and the cottage fit
export const WORLD_CENTRE = { x: 95, z: 35 };

export function makeOverview() {
  return { x: WORLD_CENTRE.x, z: WORLD_CENTRE.z, dist: 230, yaw: 0, pitch: 1.12 };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function overviewZoom(ov, deltaY) {
  ov.dist = clamp(ov.dist * Math.exp(deltaY * 0.0012), OVERVIEW.minDist, OVERVIEW.maxDist);
}
export function overviewPinch(ov, ratio) { // ratio > 1 = fingers apart = zoom in
  if (ratio > 0 && Number.isFinite(ratio)) ov.dist = clamp(ov.dist / ratio, OVERVIEW.minDist, OVERVIEW.maxDist);
}
export function overviewPan(ov, dx, dy) {
  const s = ov.dist * 0.0017;
  const rx = Math.cos(ov.yaw); const rz = -Math.sin(ov.yaw); // screen right on the ground
  const fx = -Math.sin(ov.yaw); const fz = -Math.cos(ov.yaw); // screen up on the ground
  ov.x = clamp(ov.x - rx * dx * s + fx * dy * s, -120, 360);
  ov.z = clamp(ov.z - rz * dx * s + fz * dy * s, -140, 240);
}
export function overviewOrbit(ov, dx, dy) {
  ov.yaw -= dx * 0.005;
  ov.pitch = clamp(ov.pitch + dy * 0.004, OVERVIEW.minPitch, OVERVIEW.maxPitch);
}
// camera position + look target for the current state
export function overviewPose(ov) {
  const cp = Math.cos(ov.pitch);
  return {
    pos: { x: ov.x + Math.sin(ov.yaw) * cp * ov.dist, y: Math.sin(ov.pitch) * ov.dist + 1, z: ov.z + Math.cos(ov.yaw) * cp * ov.dist },
    look: { x: ov.x, y: 0, z: ov.z },
  };
}
