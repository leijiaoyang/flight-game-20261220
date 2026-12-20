// Northlight Rescue — entry point. Owns game state, the frame loop,
// screen flow (title -> flight -> debrief), particles and shot staging.
import { clamp, rad } from './util.js';
import { initInput, readControls, mouse } from './input.js';
import { stepPhysics } from './physics.js';
import { MISSIONS, startMission, updateMission, dropCrate } from './missions.js';
import { render } from './render.js';
import { initAudio, updateAudio, chime, thud, horn, fanfare, toggleMute } from './audio.js';
import { PARTY, partyY } from './world.js';
import { terrainHeight } from './terrain.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 800;

const S = {
  screen: 'title', sel: 0, view: 'chase', paused: false, help: false,
  t: 0, particles: [], cards: [], camRoll: 0, hornT: 0, wasGround: true,
  ...startMission('free'),
};
// Title backdrop: parked on the ice looking north-east over the village.
Object.assign(S.plane, { x: -30, z: 330, y: 1.6, heading: rad(24), speed: 0, throttle: 0, rpm: 0, onGround: true });
S.titlePlane = { ...S.plane };

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.6);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

function launch(i) {
  const def = MISSIONS[i];
  Object.assign(S, startMission(def.id));
  S.screen = 'fly'; S.paused = false; S.help = false; S.particles = [];
  S.camRoll = S.plane.roll; S.wasGround = S.plane.onGround;
  statusEl.textContent = `${def.name}. ${def.brief}`;
}
function toTitle() {
  S.screen = 'title'; S.paused = false; S.help = false;
  Object.assign(S, startMission('free'));
  Object.assign(S.plane, S.titlePlane);
}

function onAction(code, ev) {
  initAudio();
  if (S.screen === 'title') {
    if (code.startsWith('Digit')) { const i = +code.slice(5) - 1; if (MISSIONS[i]) launch(i); }
    else if (code === 'Enter' || code === 'Space') launch(S.sel);
    else if (code === 'ArrowDown' || code === 'KeyS') S.sel = (S.sel + 1) % MISSIONS.length;
    else if (code === 'ArrowUp' || code === 'KeyW') S.sel = (S.sel + MISSIONS.length - 1) % MISSIONS.length;
    else if (code === 'PointerDown' && ev) {
      const r = canvas.getBoundingClientRect();
      const mx = ev.clientX - r.left, my = ev.clientY - r.top;
      const card = S.cards.find(c => mx >= c.x && mx <= c.x + c.w && my >= c.y && my <= c.y + c.h);
      if (card) launch(card.i);
    }
    return;
  }
  if (S.screen === 'debrief') {
    if (code === 'Enter' || code === 'KeyR') launch(MISSIONS.findIndex(d => d.id === S.mission.id));
    else if (code === 'Escape') toTitle();
    return;
  }
  switch (code) {
    case 'KeyC': S.view = S.view === 'chase' ? 'cockpit' : 'chase'; break;
    case 'KeyM': mouse.steer = !mouse.steer; S.mission.msg = mouse.steer ? 'Mouse steering on — move to bank and climb.' : 'Mouse steering off.';
      S.mission.msgT = 3; break;
    case 'KeyF': S.plane.flaps = S.plane.flaps ? 0 : 1; chime(); break;
    case 'KeyX': if (dropCrate(S.mission, S.plane)) chime(); break;
    case 'KeyP': S.paused = !S.paused; break;
    case 'KeyH': S.help = !S.help; break;
    case 'KeyR': launch(MISSIONS.findIndex(d => d.id === S.mission.id)); break;
    case 'Escape': if (S.help) S.help = false; else toTitle(); break;
    case 'KeyN': toggleMute(); break;
    case 'WheelUp': S.plane.throttle = clamp(S.plane.throttle + 0.06, 0, 1); break;
    case 'WheelDown': S.plane.throttle = clamp(S.plane.throttle - 0.06, 0, 1); break;
    case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4':
      launch(+code.slice(5) - 1); break;
  }
}
initInput(canvas, onAction);
canvas.addEventListener('pointermove', e => {
  if (S.screen !== 'title') return;
  const r = canvas.getBoundingClientRect();
  const mx = e.clientX - r.left, my = e.clientY - r.top;
  const card = S.cards.find(c => mx >= c.x && mx <= c.x + c.w && my >= c.y && my <= c.y + c.h);
  if (card) S.sel = card.i;
});

function spawnParticles(dt) {
  const p = S.plane;
  if (S.screen !== 'fly') return;
  if (p.onGround && p.spray > 0.25 && Math.random() < 0.85) {
    for (let i = 0; i < 3; i++) S.particles.push({
      x: p.x + (Math.random() - 0.5) * 9, y: p.y - 0.8, z: p.z + (Math.random() - 0.5) * 9,
      vx: (Math.random() - 0.5) * 7 - Math.sin(p.heading) * p.speed * 0.32,
      vy: 1.6 + Math.random() * 3.2, vz: (Math.random() - 0.5) * 7 + Math.cos(p.heading) * p.speed * 0.32,
      life: 0.9, size: 1.5 + Math.random() * 2.2, alpha: 0.5, color: 'rgba(245,250,255,A)',
    });
  }
  if (!p.onGround && p.rpm > 0.55 && Math.random() < 0.4) // exhaust haze in the cold
    S.particles.push({ x: p.x, y: p.y - 0.6, z: p.z, vx: -Math.sin(p.heading) * 6, vy: 0.4,
      vz: Math.cos(p.heading) * 6, life: 0.55, size: 1.1, alpha: 0.22, color: 'rgba(220,228,238,A)' });
  for (const pt of S.particles) {
    pt.life -= dt * 1.15; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
    pt.vy -= dt * 2.4; pt.size += dt * 2.6;
  }
  S.particles = S.particles.filter(pt => pt.life > 0).slice(-260);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  S.t += dt;
  const input = readControls();
  if (S.screen === 'fly' && !S.paused && !S.help && !S.frozen) {
    const events = [];
    const sub = 2;
    for (let i = 0; i < sub; i++) stepPhysics(S.plane, input, dt / sub, S.t);
    updateMission(S.mission, S.plane, dt, events);
    for (const e of events) {
      if (e === 'gate' || e === 'crate') {
        chime();
        for (let i = 0; i < 26; i++) S.particles.push({
          x: S.plane.x + (Math.random() - 0.5) * 30, y: S.plane.y + (Math.random() - 0.5) * 22,
          z: S.plane.z + (Math.random() - 0.5) * 30, vx: 0, vy: -2, vz: 0,
          life: 1, size: 0.8, alpha: 0.9, color: 'rgba(255,205,110,A)' });
      }
      if (e === 'finish') { fanfare(); S.screen = 'debrief'; }
      if (e === 'crash') { thud(); S.screen = 'debrief'; }
    }
    if (!S.wasGround && S.plane.onGround && !S.plane.crashed) thud();
    S.wasGround = S.plane.onGround;
    if (S.plane.stallWarn && !S.plane.onGround && S.t - S.hornT > 0.85) { horn(); S.hornT = S.t; }
    spawnParticles(dt);
  }
  if (S.screen === 'title') { // slow dawn drift behind the menu
    S.plane.heading = rad(24) + Math.sin(S.t * 0.045) * 0.16;
    S.plane.propAngle += dt * 0.6;
  }
  updateAudio(S.plane.rpm, S.plane.speed * 1.944, S.screen === 'fly' && !S.paused);
  render(ctx, W, H, S, input);
}
requestAnimationFrame(frame);

// ---- Screenshot staging: ?shot=cover|cockpit|title|rescue freezes a scene.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  S.t = 14.2;
  if (shot === 'title') { S.sel = 1; }
  else if (shot === 'cover') {
    // Aligned with the gate-2 approach so the ring faces the camera,
    // village and fjord beyond, banking into the turn.
    launch(0);
    Object.assign(S.plane, { x: 246, z: -1628, y: 262, heading: rad(57), pitch: 0.04, roll: 0.44,
      speed: 56, throttle: 0.8, rpm: 0.8, onGround: false, fuel: 86, vspeed: 2.4,
      windX: 3.1, windZ: 4.6, gust: 1.2 });
    S.mission.gate = 1; S.mission.score = 1450; S.mission.t = 52; S.mission.msgT = 0;
    S.camRoll = S.plane.roll;
  } else if (shot === 'cockpit') {
    launch(2);
    Object.assign(S.plane, { x: 12, z: 800, y: 84, heading: rad(-1.5), pitch: -0.055, roll: 0.06,
      speed: 33, throttle: 0.38, rpm: 0.38, flaps: 1, onGround: false, fuel: 74, vspeed: -2.1,
      windX: 2.6, windZ: 4.1, gust: 0.8 });
    S.view = 'cockpit'; S.mission.t = 41; S.mission.msgT = 0; S.camRoll = S.plane.roll;
  } else if (shot === 'rescue') {
    launch(1);
    Object.assign(S.plane, { x: PARTY.x + 260, z: PARTY.z + 350, y: partyY + 108, heading: rad(-17),
      pitch: -0.02, roll: 0.3, speed: 41, throttle: 0.55, rpm: 0.55, flaps: 1, onGround: false,
      fuel: 68, vspeed: -0.8, windX: 3.4, windZ: 4.9, gust: 1.5 });
    S.mission.t = 212; S.mission.msg = 'Crate away — watch the parachute drift.'; S.mission.msgT = 5;
    S.mission.crate = { x: PARTY.x + 148, z: PARTY.z + 198, y: partyY + 72, vx: 2, vz: 2, vy: -5, landed: false, sway: 2.4 };
    S.camRoll = S.plane.roll;
  }
  S.frozen = true; // frozen tableau for the camera (no PAUSED overlay)
  render(ctx, W, H, S, { roll: S.plane.roll, pitch: 0 });
}
window.__northlight = S; // handy for playtests
