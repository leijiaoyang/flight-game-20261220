// Small math helpers, seeded randomness and the pinhole camera projection
// shared by every renderer in Northlight Rescue.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapPi = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const deg = r => r * 180 / Math.PI;
export const rad = d => d * Math.PI / 180;
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

// Deterministic RNG so the fjord, forest and village are the same every visit.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export const hash2 = (x, z) => {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

// Heading convention: 0 = north (-z), increasing clockwise (east = +x).
export const headingVec = h => ({ x: Math.sin(h), z: -Math.cos(h) });
export const bearingTo = (ax, az, bx, bz) => Math.atan2(bx - ax, -(bz - az));
export const compass = h => ((Math.round(deg(h)) % 360) + 360) % 360;
export const pad3 = n => String(n).padStart(3, '0');

// Build camera basis vectors from yaw/pitch/roll (radians).
export function makeCamera(x, y, z, yaw, pitch, roll, w, h) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const f = { x: Math.sin(yaw) * cp, y: sp, z: -Math.cos(yaw) * cp };
  // right = f x worldUp, then roll both right and up around f
  let r = { x: -f.z, y: 0, z: f.x };
  const rl = Math.hypot(r.x, r.z) || 1; r.x /= rl; r.z /= rl;
  let u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const r2 = { x: r.x * cr + u.x * sr, y: r.y * cr + u.y * sr, z: r.z * cr + u.z * sr };
  const u2 = { x: u.x * cr - r.x * sr, y: u.y * cr - r.y * sr, z: u.z * cr - r.z * sr };
  return { x, y, z, yaw, pitch, roll, f, r: r2, u: u2, cx: w / 2, cy: h / 2, focal: h * 0.92, w, h };
}

// Project a world point; returns null when behind the camera.
export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const depth = dx * cam.f.x + dy * cam.f.y + dz * cam.f.z;
  if (depth < 2) return null;
  const sx = cam.cx + (dx * cam.r.x + dy * cam.r.y + dz * cam.r.z) / depth * cam.focal;
  const sy = cam.cy - (dx * cam.u.x + dy * cam.u.y + dz * cam.u.z) / depth * cam.focal;
  return { x: sx, y: sy, depth, scale: cam.focal / depth };
}
export function projectDir(cam, dx, dy, dz) {
  const depth = dx * cam.f.x + dy * cam.f.y + dz * cam.f.z;
  if (depth < 0.05) return null;
  return {
    x: cam.cx + (dx * cam.r.x + dy * cam.r.y + dz * cam.r.z) / depth * cam.focal,
    y: cam.cy - (dx * cam.u.x + dy * cam.u.y + dz * cam.u.z) / depth * cam.focal,
  };
}
export const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
