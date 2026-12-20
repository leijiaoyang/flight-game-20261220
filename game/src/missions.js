// Mission definitions and scoring: beacon-gate circuit, supply-drop rescue,
// graded ice landing, and free flight over the fjord.
import { clamp, dist2d, rad } from './util.js';
import { GATES, PARTY, partyY, FINAL } from './world.js';
import { terrainHeight, RUNWAY } from './terrain.js';
import { newPlane } from './physics.js';

export const MISSIONS = [
  { id: 'gates', name: 'Beacon Gates', tag: 'Ring circuit · timed',
    brief: 'Thread eight beacon rings around the fjord. Centre passes score double; full throttle drinks fuel.' },
  { id: 'rescue', name: 'Northlight Rescue', tag: 'Supply drop · then land',
    brief: 'Drop the supply crate (X) onto the stranded party’s camp, then land back on the ice strip.' },
  { id: 'landing', name: 'Ice Landing', tag: 'Graded approach',
    brief: 'On final for the lake strip in gusting wind: touch down gently in the zone, on centreline, and stop.' },
  { id: 'free', name: 'Free Flight', tag: 'No clock, no score',
    brief: 'Dawn over Nordvik. Buzz the lighthouse, skim the fjord, practise ski landings where the snow looks kind.' },
];

export function startMission(id) {
  const m = { id, t: 0, score: 0, done: false, failed: false, msg: '', msgT: 0,
    gate: 0, gateHits: [], crate: null, dropScore: null, landed: false, grade: null, events: [] };
  let plane;
  if (id === 'landing') {
    plane = newPlane(FINAL.x, FINAL.z, FINAL.alt, FINAL.heading, 47);
    plane.throttle = plane.rpm = 0.42; plane.flaps = 1; plane.onGround = false; plane.pitch = -0.045;
    m.msg = 'Final approach — ice strip ahead. Flaps set, mind the gusts.';
  } else if (id === 'gates') {
    plane = newPlane(0, 1250, 240, 0, 52);
    plane.throttle = plane.rpm = 0.78; plane.onGround = false;
    m.msg = 'Gate 1 ahead over the lake — fly through the ring.';
  } else if (id === 'rescue') {
    plane = newPlane(0, RUNWAY.halfLen - 90, terrainHeight(0, RUNWAY.halfLen - 90) + 1.6, 0, 0);
    m.msg = 'Take off north, then follow the marker to the stranded party. X drops the crate.';
  } else {
    plane = newPlane(-420, 980, 300, rad(38), 50);
    plane.throttle = plane.rpm = 0.72; plane.onGround = false;
    m.msg = 'Free flight. C changes view, M steers with the mouse.';
  }
  m.msgT = 7;
  return { plane, mission: m };
}

export function targetOf(m, p) {
  if (m.id === 'gates' && m.gate < GATES.length) { const g = GATES[m.gate]; return { x: g.x, z: g.z, y: g.alt, label: `GATE ${m.gate + 1}/${GATES.length}` }; }
  if (m.id === 'rescue' && (!m.crate || !m.crate.landed)) return { x: PARTY.x, z: PARTY.z, y: partyY + 6, label: 'STRANDED PARTY' };
  if (m.id === 'rescue' || m.id === 'landing') return { x: 0, z: -120, y: 8, label: 'ICE STRIP' };
  return null;
}

export function dropCrate(m, p) {
  if (m.id !== 'rescue' || m.crate || p.onGround) return false;
  m.crate = { x: p.x, z: p.z, y: p.y - 3, vx: Math.sin(p.heading) * p.speed * 0.85,
    vz: -Math.cos(p.heading) * p.speed * 0.85, vy: -1, landed: false, sway: 0 };
  m.msg = 'Crate away — watch the parachute drift.'; m.msgT = 4;
  return true;
}

export function updateMission(m, p, dt, events) {
  m.t += dt;
  if (m.msgT > 0) m.msgT -= dt;
  if (p.crashed && !m.done) { m.done = true; m.failed = true; events.push('crash'); return; }
  if (m.id === 'gates' && m.gate < GATES.length) {
    const g = GATES[m.gate];
    const d = Math.hypot(p.x - g.x, p.z - g.z, (p.y - g.alt) * 0.9);
    if (d < g.r) {
      const centre = 1 - d / g.r;
      const pts = Math.round(400 + centre * 600);
      m.score += pts; m.gateHits.push(centre); m.gate++;
      events.push('gate');
      m.msg = m.gate >= GATES.length ? 'All gates clear!' : `Gate ${m.gate} clear +${pts} — next ring marked.`;
      m.msgT = 3.5;
      if (m.gate >= GATES.length) finish(m, p, events);
    }
  }
  if (m.id === 'rescue' && m.crate && !m.crate.landed) {
    const c = m.crate;
    c.sway += dt;
    c.vy = Math.max(c.vy - 9.8 * dt, -5.2);                    // parachute terminal sink
    c.vx += (p.windX * 1.5 - c.vx) * dt * 0.55;                // drifts with the wind
    c.vz += (p.windZ * 1.5 - c.vz) * dt * 0.55;
    c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
    const g = terrainHeight(c.x, c.z);
    if (c.y <= g + 1) {
      c.y = g + 1; c.landed = true;
      const d = dist2d(c.x, c.z, PARTY.x, PARTY.z);
      m.dropScore = Math.round(clamp(3000 - d * 11, 0, 3000));
      m.score += m.dropScore;
      events.push('crate');
      m.msg = d < 45 ? `Crate down ${Math.round(d)} m from the tent — superb drop! Now land on the ice strip.`
        : d < 160 ? `Crate down ${Math.round(d)} m away — they can ski to it. Land on the ice strip.`
        : `Crate down ${Math.round(d)} m away — a long cold walk for them. Land on the ice strip.`;
      m.msgT = 6;
    }
  }
  // Landing completion: stopped (or nearly) on the strip after the task.
  const taskDone = m.id === 'landing' || (m.id === 'rescue' && m.crate?.landed);
  if (taskDone && p.onGround && p.touchdown?.onStrip && p.speed < 2.5 && !m.done) {
    m.grade = gradeLanding(p);
    m.score += m.grade.points;
    finish(m, p, events);
  }
  if (m.id === 'rescue' && p.fuel <= 0 && p.onGround && p.speed < 1 && !m.done) {
    m.done = true; m.failed = true; m.msg = 'Out of fuel on the snow.'; events.push('crash');
  }
}

export function gradeLanding(p) {
  const td = p.touchdown;
  const sinkPts = clamp(1200 - td.sink * 260, 0, 1200);
  const centrePts = clamp(700 - td.centre * 42, 0, 700);
  const zoneDist = Math.abs(td.z + 180);                        // ideal touchdown z=-180
  const zonePts = clamp(700 - zoneDist * 2.6, 0, 700);
  const speedPts = clamp(500 - Math.abs(td.speed * 1.944 - 52) * 16, 0, 500);
  const points = Math.round(sinkPts + centrePts + zonePts + speedPts);
  const word = td.sink < 0.7 ? 'Greased it on — barely a whisper of snow.'
    : td.sink < 1.6 ? 'A firm, honest arrival.' : td.sink < 3 ? 'Heavy thump. The skis forgive you.'
    : 'That one rattled the rivets.';
  return { points, sink: td.sink, centre: td.centre, zoneDist, speedKt: td.speed * 1.944, word };
}

function finish(m, p, events) {
  m.done = true;
  const timeBonus = m.id === 'gates' ? Math.max(0, Math.round(2400 - m.t * 9)) : 0;
  const fuelBonus = Math.round(p.fuel * 9);
  const damagePenalty = Math.round(p.damage * 14);
  m.score = Math.max(0, m.score + timeBonus + fuelBonus - damagePenalty);
  m.breakdown = { timeBonus, fuelBonus, damagePenalty };
  const max = m.id === 'gates' ? 11000 : m.id === 'rescue' ? 6800 : 3900;
  m.stars = m.score > max * 0.72 ? 3 : m.score > max * 0.45 ? 2 : m.score > max * 0.18 ? 1 : 0;
  events.push('finish');
}
