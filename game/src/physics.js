// Flight model: throttle spool, drag polar, energy trade between speed and
// altitude, coordinated banked turns, stall buffet, ground roll on skis,
// bounce/crash judgement and wind gusts. Units are metres and seconds.
import { clamp, lerp, wrapPi, headingVec } from './util.js';
import { terrainHeight, onRunway, onLake, isWater } from './terrain.js';

export const STALL = 23;            // m/s clean (~45 kt)
export function newPlane(x, z, alt, heading, speed) {
  return {
    x, z, y: alt, heading, pitch: 0, roll: 0, speed, vspeed: 0,
    throttle: 0, rpm: 0, flaps: 0, brake: false, onGround: speed < 1,
    fuel: 100, damage: 0, crashed: false, crashWhy: '', bounce: 0,
    stallWarn: false, buffet: 0, touchdown: null, gear: 'skis',
    windX: 0, windZ: 0, gust: 0, propAngle: 0, spray: 0,
  };
}
export const stallSpeed = p => STALL - p.flaps * 4.5;
export const agl = p => p.y - terrainHeight(p.x, p.z);

export function stepPhysics(p, input, dt, t) {
  if (p.crashed) { p.speed = Math.max(0, p.speed - 14 * dt); p.rpm *= 0.98; return; }
  // Wind: steady northerly plus slow gusts and turbulence near the ground.
  p.gust = Math.sin(t * 0.23) * 1.6 + Math.sin(t * 0.71 + 2) * 1.1;
  p.windX = 2.2 + p.gust * 0.6;
  p.windZ = 3.4 + p.gust;                       // blowing toward south-east
  const turb = clamp(1 - agl(p) / 260, 0, 1) * (1.5 + Math.abs(p.gust));

  // Throttle lever moves, engine spools behind it, fuel burns with RPM.
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.7, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;
  p.rpm += (p.throttle - p.rpm) * Math.min(1, dt * 1.7);
  p.fuel = Math.max(0, p.fuel - dt * (0.05 + p.rpm * 0.34));
  p.propAngle += dt * (4 + p.rpm * 95);
  p.brake = !!input.brake;

  const ground = terrainHeight(p.x, p.z);
  const height = p.y - ground;
  const v = p.speed;

  if (p.onGround) {
    // Ski roll: thrust vs snow friction, steering fades in with speed.
    const thrust = p.rpm * 6.4 * clamp(1 - v / 85, 0.25, 1);
    const friction = (onRunway(p.x, p.z) || onLake(p.x, p.z) ? 0.55 : 1.7) + v * 0.012;
    p.speed = Math.max(0, v + (thrust - friction - (p.brake ? 4.2 : 0)) * dt);
    p.heading += input.roll * dt * clamp(v / 26, 0, 1) * 0.34;
    p.roll = lerp(p.roll, input.roll * 0.05, dt * 4);
    p.pitch = lerp(p.pitch, input.pitch > 0 && v > stallSpeed(p) * 0.92 ? 0.16 : 0.015, dt * 3);
    p.y = ground + 1.6; p.vspeed = 0; p.spray = clamp(v / 30, 0, 1) * (p.rpm > 0.4 ? 1 : 0.4);
    if (input.pitch > 0.25 && v > stallSpeed(p) * 1.02) {
      p.onGround = false; p.vspeed = 2.4; p.touchdown = null; p.y += 1.4; // clear the contact check
    }
    if (isWater(p.x, p.z) && v > 6) return crash(p, 'You ditched in the fjord. The rescue boat is on its way.');
  } else {
    p.spray = 0;
    // Controls: authority grows with airspeed, softens near the stall.
    const auth = clamp(v / 42, 0.35, 1.15);
    const targetRoll = input.roll * 1.05;
    p.roll += clamp(targetRoll - p.roll, -dt * 2.6 * auth, dt * 2.6 * auth);
    if (Math.abs(input.roll) < 0.05) p.roll = lerp(p.roll, 0, dt * 0.55); // gentle self-level
    const pitchRate = input.pitch * 0.62 * auth;
    p.pitch = clamp(p.pitch + pitchRate * dt, -0.62, 0.58);
    if (Math.abs(input.pitch) < 0.05) p.pitch = lerp(p.pitch, clamp((v - 46) * 0.0016, -0.06, 0.05), dt * 0.5);
    // Coordinated turn from bank; rudder adds a little at low speed.
    const turn = 9.81 * Math.tan(clamp(p.roll, -1.15, 1.15)) / Math.max(v, 18);
    p.heading = wrapPi(p.heading + (turn + (input.yaw || 0) * 0.14 * auth) * dt);
    // Energy: thrust - drag - gravity along the flight path.
    const drag = 0.00042 * v * v * (1 + p.flaps * 0.9) + 1.15 / Math.max(v, 14) * (1 + Math.abs(p.roll));
    const thrust = p.rpm * 7.6 * clamp(1 - v / 105, 0.12, 1);
    p.speed = clamp(v + (thrust - drag - 9.81 * Math.sin(p.pitch)) * dt, 0, 92);
    // Lift: flight path follows pitch when flying, mushes when stalled.
    const ss = stallSpeed(p);
    p.stallWarn = v < ss * 1.18;
    const liftFrac = clamp((v - ss * 0.72) / (ss * 0.5), 0, 1);
    p.buffet = p.stallWarn ? clamp((ss * 1.18 - v) / ss, 0, 1) : 0;
    const sink = (1 - liftFrac) * 7.5;
    p.vspeed = Math.sin(p.pitch) * p.speed * liftFrac - sink + Math.sin(t * 2.7) * turb * 0.35;
    if (v < ss * 0.8) p.pitch = lerp(p.pitch, -0.34, dt * 1.4); // nose drops in the stall
    p.y += p.vspeed * dt;
    if (p.speed > 84) p.damage = Math.min(100, p.damage + dt * 6); // overspeed shake
  }

  // Move over the ground with wind drift.
  const dir = headingVec(p.heading);
  const drift = p.onGround ? 0.12 : 1;
  p.x += (dir.x * p.speed * Math.cos(p.pitch) + p.windX * drift) * dt;
  p.z += (dir.z * p.speed * Math.cos(p.pitch) + p.windZ * drift) * dt;
  p.x = clamp(p.x, -5200, 5200); p.z = clamp(p.z, -5200, 5200);
  if (p.y > 1500) { p.y = 1500; p.vspeed = Math.min(p.vspeed, 0); }

  // Ground contact judgement.
  const g2 = terrainHeight(p.x, p.z);
  if (!p.onGround && p.y <= g2 + 1.6 && p.vspeed <= 0.6) {
    const sinkRate = -p.vspeed, bank = Math.abs(p.roll);
    p.touchdown = {
      sink: sinkRate, speed: p.speed, x: p.x, z: p.z, heading: p.heading,
      onStrip: onRunway(p.x, p.z), onLake: onLake(p.x, p.z), bank,
      centre: Math.abs(p.x), t,
    };
    if (isWater(p.x, p.z)) return crash(p, 'You ditched in the fjord. The rescue boat is on its way.');
    if (sinkRate > 6.2 || bank > 0.62 || p.pitch < -0.24)
      return crash(p, sinkRate > 6.2 ? 'You arrived far too fast vertically — the skis dug in and she nosed over.'
        : 'A wingtip caught the snow and spun her around.');
    if (sinkRate > 3.4 && p.speed > stallSpeed(p) * 1.25 && p.bounce < 2) {
      p.bounce++; p.y = g2 + 2.2; p.vspeed = sinkRate * 0.42; p.damage += 7; // porpoise bounce
      return;
    }
    p.onGround = true; p.y = g2 + 1.6; p.bounce = 0;
    if (sinkRate > 3.2) p.damage = Math.min(100, p.damage + (sinkRate - 3.2) * 9);
    if (!p.touchdown.onStrip && !p.touchdown.onLake && p.speed > 34) p.damage += 10;
  }
  if (p.damage >= 100 && !p.crashed) crash(p, 'The airframe gave up. She settles into the snow, bent but whole.');
}
function crash(p, why) { p.crashed = true; p.crashWhy = why; p.throttle = 0; p.onGround = true; }
