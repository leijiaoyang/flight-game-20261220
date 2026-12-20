// The arctic fjord itself: one analytic height field shared by physics and
// rendering, so what you see is exactly what you can hit.
// Layout (metres, x east, z south): a frozen lake with the ice runway at the
// origin, a curving open-water fjord to the east, the lit village of
// Nordvik on its shore, pine slopes, and snow peaks all around.
import { clamp, smooth, hash2 } from './util.js';

export const RUNWAY = { x: 0, z: 0, halfLen: 520, halfWid: 17, heading: 0 };
export const VILLAGE = { x: 1420, z: -760 };
export const PARTY = { x: -1650, z: -1980 };       // stranded ski party, NW snowfield
export const LIGHTHOUSES = [{ x: 1010, z: 620 }, { x: 1560, z: -2380 }];

const fjordCenter = z => 1080 + 380 * Math.sin(z * 0.00042) + 160 * Math.sin(z * 0.0011 + 2);

export function terrainHeight(x, z) {
  // Rolling snowfield base with broad swells.
  let h = 26 + 18 * Math.sin(x * 0.0009 + 1.3) * Math.cos(z * 0.0007)
        + 12 * Math.sin(x * 0.0021) * Math.sin(z * 0.0017 + 4)
        + 6 * Math.sin(x * 0.006 + z * 0.004);
  // Mountain ring: rises with distance from the lake basin, ridged by noise.
  const dLake = Math.hypot(x * 0.82, z * 0.55);
  const ridge = 0.65 + 0.35 * Math.sin(Math.atan2(z, x) * 7 + 1.7) * Math.sin(x * 0.0006 - z * 0.0004);
  h += Math.pow(smooth(1500, 4600, dLake), 1.6) * 620 * ridge;
  h += smooth(900, 2600, Math.abs(x + 300)) * 120;              // western wall behind the party
  // Fjord channel carved through the east side.
  const dFjord = Math.abs(x - fjordCenter(z));
  const water = smooth(430, 210, dFjord);
  h = h * (1 - water) + (-3) * water;
  // Frozen lake basin (flat ice) around the runway.
  const lake = smooth(1.15, 0.72, Math.hypot(x / 760, z / 1250));
  h = h * (1 - lake);
  // Village plateau on the fjord shore.
  const vil = smooth(520, 240, Math.hypot(x - VILLAGE.x, z - VILLAGE.z));
  h = h * (1 - vil) + 14 * vil;
  // Gentle shelf for the stranded party so a ski landing there is possible.
  const party = smooth(420, 180, Math.hypot(x - PARTY.x, z - PARTY.z));
  h = h * (1 - party) + 58 * party;
  // Lighthouse points.
  for (const L of LIGHTHOUSES) {
    const t = smooth(260, 90, Math.hypot(x - L.x, z - L.z));
    h = h * (1 - t) + 22 * t;
  }
  return h;
}

export const isWater = (x, z) => terrainHeight(x, z) < -0.5;
export const onRunway = (x, z) =>
  Math.abs(x - RUNWAY.x) < RUNWAY.halfWid + 6 && Math.abs(z - RUNWAY.z) < RUNWAY.halfLen + 30;
export const onLake = (x, z) => Math.hypot(x / 760, z / 1250) < 0.95;

// Smooth value noise so forest patches blend across quads instead of
// checkerboarding at the mesh resolution.
function vnoise(x, z, scale) {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

// Colour a terrain quad by height, slope and dawn light from the east.
export function terrainColor(x, z, h, slopeEast) {
  const n = (vnoise(x, z, 260) - 0.5) * 0.09;
  if (h < -0.5) { // fjord water, deep teal with a dawn sheen streak
    const sheen = Math.max(0, 1 - Math.abs(x - fjordCenter(z) - 60) / 260) * 0.35;
    return `rgb(${18 + sheen * 90 | 0},${52 + sheen * 70 | 0},${78 + sheen * 60 | 0})`;
  }
  if (h < 1.2 && onLake(x, z)) { // lake ice: pale blue-white, pressure cracks
    const crack = hash2(Math.round(x / 47), Math.round(z / 47)) > 0.93 ? -14 : 0;
    return `rgb(${196 + crack},${218 + crack},${233 + crack})`;
  }
  const light = clamp(0.80 + slopeEast * 1.7, 0.52, 1.14) + n;
  // Snow base, blended toward pine green where the forest noise is dense
  // and the altitude suits trees; rock shows through on high shoulders.
  let r = 226, g = 232, b = 246;
  const forest = smooth(0.42, 0.72, vnoise(x + 900, z - 400, 520)) * smooth(120, 70, h) * smooth(2, 10, h);
  r = r + (84 - r) * forest; g = g + (122 - g) * forest; b = b + (102 - b) * forest;
  const rock = smooth(280, 460, h) * (1 - smooth(520, 720, h));
  r = r + (128 - r) * rock; g = g + (124 - g) * rock; b = b + (138 - b) * rock;
  return `rgb(${r * light | 0},${g * light | 0},${b * light | 0})`;
}
