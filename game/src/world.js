// Placed scenery: pine forest, the village of Nordvik with lit windows,
// lighthouses, beacon rings and the stranded party. All positions are
// generated once from a fixed seed; render.js draws them each frame.
import { rng, rad } from './util.js';
import { terrainHeight, VILLAGE, PARTY, LIGHTHOUSES } from './terrain.js';

const rand = rng(20261220);

// Pine trees on the lower slopes (kept off the lake, fjord and village).
export const TREES = [];
for (let i = 0; i < 5200 && TREES.length < 1500; i++) {
  const x = (rand() - 0.5) * 7600, z = (rand() - 0.5) * 7600;
  const h = terrainHeight(x, z);
  if (h < 4 || h > 130) continue;
  if (Math.hypot(x / 820, z / 1320) < 1.05) continue;              // lake ice
  if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 330) continue;    // village
  if (Math.hypot(x - PARTY.x, z - PARTY.z) < 200) continue;        // party shelf
  TREES.push({ x, z, y: h, s: 0.75 + rand() * 0.8, tone: rand() });
}

// Nordvik: harbour houses along the shore road, church with a spire.
export const HOUSES = [];
const HOUSE_COLORS = ['#b84a3a', '#d9a441', '#e8e2d4', '#7a9bb5', '#a83e32', '#e3d7bd', '#5d7f6a'];
for (let i = 0; i < 34; i++) {
  const row = i % 3, along = (i / 34 - 0.5) * 640 + (rand() - 0.5) * 40;
  const x = VILLAGE.x - 90 + row * 85 + (rand() - 0.5) * 26;
  const z = VILLAGE.z + along;
  HOUSES.push({
    x, z, y: terrainHeight(x, z), w: 15 + rand() * 9, d: 13 + rand() * 7,
    h: 8 + rand() * 6, rot: (rand() - 0.5) * 0.24,
    color: HOUSE_COLORS[i % HOUSE_COLORS.length], lit: 0.55 + rand() * 0.45, seed: rand() * 10,
  });
}
export const CHURCH = { x: VILLAGE.x + 40, z: VILLAGE.z - 60, y: terrainHeight(VILLAGE.x + 40, VILLAGE.z - 60) };
// Moored fishing boats bobbing in the harbour.
export const BOATS = [];
for (let i = 0; i < 7; i++) {
  const x = VILLAGE.x - 235 + (rand() - 0.5) * 60, z = VILLAGE.z + (rand() - 0.5) * 520;
  BOATS.push({ x, z, rot: rand() * Math.PI, color: HOUSE_COLORS[i % HOUSE_COLORS.length], phase: rand() * 6 });
}

// Beacon-gate course: a sweeping circuit lake -> village -> fjord -> home.
export const GATES = [
  { x: 0, z: -1500, alt: 210 }, { x: 780, z: -1900, alt: 260 },
  { x: 1520, z: -1250, alt: 230 }, { x: 1620, z: -250, alt: 200 },
  { x: 1150, z: 780, alt: 240 }, { x: 250, z: 1350, alt: 270 },
  { x: -750, z: 900, alt: 230 }, { x: -620, z: -420, alt: 190 },
].map(g => ({ ...g, r: 46 }));

export { PARTY, LIGHTHOUSES };
export const partyY = terrainHeight(PARTY.x, PARTY.z);
export const STAR_FIELD = Array.from({ length: 170 }, () => ({
  az: rand() * Math.PI * 2, el: 0.12 + rand() * 1.2, s: 0.5 + rand() * 1.4, tw: rand() * 6,
}));
export const gateHeading = i => {
  const a = GATES[(i + GATES.length - 1) % GATES.length], b = GATES[i];
  return Math.atan2(b.x - a.x, -(b.z - a.z));
};
export const FINAL = { x: 0, z: 2900, alt: 330, heading: rad(0) }; // ice-landing start, south of strip
