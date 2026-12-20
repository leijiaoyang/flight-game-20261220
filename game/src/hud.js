// Heads-up display: speed/altitude tapes, heading ribbon, target marker,
// minimap, mission card, warnings — plus title, help and debrief screens.
import { clamp, compass, pad3, bearingTo, wrapPi, deg, fmtTime } from './util.js';
import { GATES, PARTY } from './world.js';
import { VILLAGE } from './terrain.js';
import { MISSIONS, targetOf } from './missions.js';
import { agl, stallSpeed } from './physics.js';

const PANEL = 'rgba(10,20,32,0.62)', LINE = 'rgba(160,210,240,0.5)', TXT = '#eaf4fb', AMBER = '#ffb347';
function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = PANEL; ctx.strokeStyle = LINE; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
const font = (ctx, s, wgt = 600) => { ctx.font = `${wgt} ${s}px system-ui, sans-serif`; };

function tape(ctx, x, y, h, value, step, label, fmt, dangerBelow = null) {
  panel(ctx, x, y, 74, h);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, 74, h, 10); ctx.clip();
  const cy = y + h / 2, pxPer = h / (step * 6);
  font(ctx, 13); ctx.textAlign = 'right';
  const base = Math.round(value / step) * step;
  for (let v = base - step * 4; v <= base + step * 4; v += step) {
    if (v < 0) continue;
    const yy = cy - (v - value) * pxPer;
    ctx.strokeStyle = dangerBelow !== null && v < dangerBelow ? '#ff6655' : LINE;
    ctx.beginPath(); ctx.moveTo(x + 52, yy); ctx.lineTo(x + 68, yy); ctx.stroke();
    ctx.fillStyle = dangerBelow !== null && v < dangerBelow ? '#ff9988' : TXT;
    ctx.fillText(v, x + 48, yy + 4);
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.moveTo(x + 74, cy - 9); ctx.lineTo(x + 60, cy); ctx.lineTo(x + 74, cy + 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0a1420'; ctx.fillRect(x + 6, cy - 15, 56, 30);
  ctx.strokeStyle = AMBER; ctx.strokeRect(x + 6, cy - 15, 56, 30);
  font(ctx, 19, 800); ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(fmt(value), x + 34, cy + 7);
  font(ctx, 11, 800); ctx.fillStyle = AMBER; ctx.fillText(label, x + 37, y - 7);
}

export function drawHud(ctx, w, h, S, cam, projectFn) {
  const p = S.plane, m = S.mission;
  const kt = p.speed * 1.944, ft = Math.max(0, p.y * 3.281), aglFt = Math.max(0, agl(p) * 3.281);
  const tapeH = S.view === 'cockpit' ? Math.min(215, h * 0.30) : Math.min(300, h * 0.42), tapeY = h * 0.30;
  tape(ctx, 18, tapeY, tapeH, kt, 10, 'KT', v => Math.round(v), stallSpeed(p) * 1.944);
  tape(ctx, w - 92, tapeY, tapeH, ft, 200, 'ALT FT', v => Math.round(v).toLocaleString('en-US'));
  // AGL readout under altitude tape
  panel(ctx, w - 92, tapeY + tapeH + 8, 74, 34);
  font(ctx, 11, 700); ctx.textAlign = 'center'; ctx.fillStyle = aglFt < 220 && !p.onGround ? '#ff9988' : AMBER;
  ctx.fillText('AGL', w - 55, tapeY + tapeH + 21);
  font(ctx, 15, 800); ctx.fillStyle = '#fff'; ctx.fillText(`${Math.round(aglFt)}`, w - 55, tapeY + tapeH + 38);
  // Vertical speed chip under speed tape
  panel(ctx, 18, tapeY + tapeH + 8, 74, 34);
  font(ctx, 11, 700); ctx.fillStyle = AMBER; ctx.fillText('VS FPM', 55, tapeY + tapeH + 21);
  font(ctx, 15, 800); ctx.fillStyle = '#fff';
  const fpm = Math.round(p.vspeed * 197 / 50) * 50;
  ctx.fillText(`${fpm > 0 ? '+' : ''}${fpm}`, 55, tapeY + tapeH + 38);

  // Heading ribbon, top centre
  const hw = 380, hx = w / 2 - hw / 2;
  panel(ctx, hx, 14, hw, 44);
  ctx.save(); ctx.beginPath(); ctx.roundRect(hx, 14, hw, 44, 10); ctx.clip();
  const hdg = compass(p.heading), exact = ((deg(p.heading) % 360) + 360) % 360;
  font(ctx, 14, 700); ctx.textAlign = 'center';
  const base = Math.round(exact / 10) * 10;
  for (let k = -7; k <= 7; k++) {
    const val = base + k * 10, shown = ((val % 360) + 360) % 360;
    const x = w / 2 + (val - exact) * 3.1;
    ctx.strokeStyle = LINE; ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, 54); ctx.stroke();
    const lab = shown === 0 ? 'N' : shown === 90 ? 'E' : shown === 180 ? 'S' : shown === 270 ? 'W' : String(shown / 10);
    ctx.fillStyle = shown % 90 === 0 ? AMBER : TXT; ctx.fillText(lab, x, 36);
  }
  ctx.restore();
  ctx.fillStyle = AMBER; ctx.beginPath();
  ctx.moveTo(w / 2 - 8, 14); ctx.lineTo(w / 2 + 8, 14); ctx.lineTo(w / 2, 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0a1420'; ctx.fillRect(w / 2 - 30, 56, 60, 24);
  ctx.strokeStyle = AMBER; ctx.strokeRect(w / 2 - 30, 56, 60, 24);
  font(ctx, 16, 800); ctx.fillStyle = '#fff'; ctx.fillText(`${pad3(hdg)}°`, w / 2, 74);

  // Mission card, top left
  const def = MISSIONS.find(x => x.id === m.id);
  panel(ctx, 18, 14, 252, 86);
  font(ctx, 16, 800); ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
  ctx.fillText(def.name.toUpperCase(), 32, 40);
  font(ctx, 13); ctx.fillStyle = '#bcd6e8';
  const tgt = targetOf(m, p);
  ctx.fillText(m.id === 'free' ? 'Free flight' : `Score ${m.score.toLocaleString('en-US')}`, 32, 62);
  ctx.fillText(`Time ${fmtTime(m.t)}`, 32, 82);
  if (tgt) {
    const d = Math.hypot(p.x - tgt.x, p.z - tgt.z);
    ctx.textAlign = 'right'; ctx.fillStyle = AMBER; font(ctx, 13, 800);
    ctx.fillText(tgt.label, 256, 62);
    ctx.fillStyle = TXT; font(ctx, 13);
    ctx.fillText(d > 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`, 256, 82);
  }
  // Target diamond in the world + edge arrow when off-screen
  if (tgt) {
    const pr = projectFn(cam, tgt.x, tgt.y, tgt.z);
    const rel = wrapPi(bearingTo(p.x, p.z, tgt.x, tgt.z) - p.heading);
    let mx, my, on = false;
    if (pr && pr.x > 60 && pr.x < w - 60 && pr.y > 90 && pr.y < h - 90) { mx = pr.x; my = pr.y; on = true; }
    else { mx = w / 2 + clamp(Math.sin(rel) * 1.6, -1, 1) * (w / 2 - 120); my = 118; }
    ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = AMBER; ctx.lineWidth = 3; ctx.strokeRect(-11, -11, 22, 22);
    ctx.fillStyle = 'rgba(255,179,71,0.25)'; ctx.fillRect(-11, -11, 22, 22); ctx.restore();
    if (!on) { // bearing chevron
      ctx.save(); ctx.translate(mx, my + 26); ctx.rotate(clamp(rel, -1.4, 1.4));
      ctx.fillStyle = AMBER; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 7); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    font(ctx, 12, 800); ctx.textAlign = 'center'; ctx.fillStyle = AMBER;
    const d = Math.hypot(p.x - tgt.x, p.z - tgt.z);
    ctx.fillText(`${tgt.label} ${d > 1000 ? (d / 1000).toFixed(1) + 'km' : Math.round(d) + 'm'}`, mx, my - 24);
  }
  drawMinimap(ctx, w, h, S);
  // Throttle / flaps / fuel cluster, bottom left (the cockpit panel has its own)
  const by = h - 104;
  if (S.view !== 'cockpit') {
  panel(ctx, 18, by, 196, 86);
  const bar = (y, label, frac, color, val) => {
    font(ctx, 11, 700); ctx.textAlign = 'left'; ctx.fillStyle = AMBER; ctx.fillText(label, 30, y + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(74, y - 6, 92, 11);
    ctx.fillStyle = color; ctx.fillRect(74, y - 6, 92 * clamp(frac, 0, 1), 11);
    ctx.fillStyle = TXT; font(ctx, 11, 700); ctx.fillText(val, 172, y + 4);
  };
  bar(by + 22, 'THR', p.throttle, '#7fd08a', `${Math.round(p.throttle * 100)}%`);
  bar(by + 44, 'FUEL', p.fuel / 100, p.fuel < 18 ? '#ff5544' : '#6db3e8', `${Math.round(p.fuel)}%`);
  bar(by + 66, 'FLAP', p.flaps, '#ffb347', p.flaps ? 'DOWN' : 'UP');
  if (p.damage > 4) { font(ctx, 12, 800); ctx.fillStyle = '#ff9988'; ctx.textAlign = 'left';
    ctx.fillText(`DAMAGE ${Math.round(p.damage)}%`, 30, by - 8); }
  }
  // Wind chip bottom right
  const wy = S.view === 'cockpit' ? h * 0.70 - 52 : h - 60;
  if (S.view !== 'cockpit') {
  panel(ctx, w - 196, wy, 178, 42);
  font(ctx, 12, 700); ctx.textAlign = 'left'; ctx.fillStyle = AMBER; ctx.fillText('WIND', w - 182, wy + 26);
  ctx.fillStyle = TXT;
  ctx.fillText(`${pad3(compass(Math.atan2(-p.windX, p.windZ)))}° ${Math.round(Math.hypot(p.windX, p.windZ) * 1.944)}kt${Math.abs(p.gust) > 1.8 ? ' GUST' : ''}`, w - 128, wy + 26);
  }
  // Centre warnings
  ctx.textAlign = 'center';
  if (p.stallWarn && !p.onGround) {
    const flash = Math.sin(S.t * 9) > -0.2;
    if (flash) { font(ctx, 30, 900); ctx.fillStyle = '#ff5544';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 5;
      ctx.strokeText('STALL', w / 2, h * 0.30); ctx.fillText('STALL', w / 2, h * 0.30); }
  }
  if (p.fuel < 15 && !p.onGround) { font(ctx, 17, 800); ctx.fillStyle = AMBER; ctx.fillText('LOW FUEL', w / 2, h * 0.36); }
  if (m.msg && m.msgT > 0) {
    font(ctx, 17, 700);
    const tw = Math.min(w - 320, ctx.measureText(m.msg).width + 44);
    panel(ctx, w / 2 - tw / 2, h - (S.view === 'cockpit' ? h * 0.335 : 66), tw, 40, 20);
    ctx.fillStyle = '#fff'; ctx.fillText(m.msg, w / 2, h - (S.view === 'cockpit' ? h * 0.335 : 66) + 27);
  }
  // Controls hint, bottom centre, fades after the first half minute
  if (m.t < 26 && S.view !== 'cockpit') {
    font(ctx, 13); ctx.fillStyle = 'rgba(234,244,251,0.85)';
    ctx.fillText('←→ bank · ↑ climb ↓ descend · Shift/Ctrl throttle · F flaps · C view · P pause · H help', w / 2, h - 16);
  }
}

function drawMinimap(ctx, w, h, S) {
  const p = S.plane, m = S.mission, size = 148, x0 = w - size - 18, y0 = 14;
  panel(ctx, x0, y0, size, size);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x0, y0, size, size, 10); ctx.clip();
  ctx.fillStyle = '#17324a'; ctx.fillRect(x0, y0, size, size);
  const sc = size / 5600, cx = x0 + size / 2, cy = y0 + size / 2;
  const X = wx => cx + wx * sc, Y = wz => cy + wz * sc;
  ctx.fillStyle = '#2b5a78'; // fjord
  ctx.beginPath();
  for (let z = -2800; z <= 2800; z += 200) {
    const fx = 1080 + 380 * Math.sin(z * 0.00042) + 160 * Math.sin(z * 0.0011 + 2);
    z === -2800 ? ctx.moveTo(X(fx - 300), Y(z)) : ctx.lineTo(X(fx - 300), Y(z));
  }
  for (let z = 2800; z >= -2800; z -= 200) {
    const fx = 1080 + 380 * Math.sin(z * 0.00042) + 160 * Math.sin(z * 0.0011 + 2);
    ctx.lineTo(X(fx + 300), Y(z));
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#cfe4f2'; // frozen lake + strip
  ctx.beginPath(); ctx.ellipse(cx, cy, 760 * sc, 1250 * sc, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#33506a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(X(0), Y(-520)); ctx.lineTo(X(0), Y(520)); ctx.stroke();
  ctx.fillStyle = '#ffd9a0'; ctx.beginPath(); ctx.arc(X(VILLAGE.x), Y(VILLAGE.z), 4, 0, 7); ctx.fill();
  font(ctx, 9, 700); ctx.textAlign = 'right'; ctx.fillStyle = '#ffe9c4'; ctx.fillText('NORDVIK', X(VILLAGE.x) - 7, Y(VILLAGE.z) + 3);
  if (m.id === 'gates') GATES.forEach((g, i) => {
    ctx.strokeStyle = i < m.gate ? '#7fd08a' : i === m.gate ? AMBER : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(g.x), Y(g.z), 5, 0, 7); ctx.stroke();
  });
  if (m.id === 'rescue') { ctx.fillStyle = '#ff7755'; ctx.beginPath(); ctx.arc(X(PARTY.x), Y(PARTY.z), 5, 0, 7); ctx.fill(); }
  // own ship
  ctx.save(); ctx.translate(X(p.x), Y(p.z)); ctx.rotate(p.heading);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#c23b2e'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = TXT; font(ctx, 11, 800); ctx.textAlign = 'left'; ctx.fillText('N ↑', x0 + 8, y0 + 16);
  ctx.restore();
}

// ---------- full screens ----------
export function drawTitle(ctx, w, h, S) {
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(6,14,26,0.82)'); grad.addColorStop(0.55, 'rgba(6,14,26,0.45)');
  grad.addColorStop(1, 'rgba(6,14,26,0.08)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'left';
  font(ctx, 17, 800); ctx.fillStyle = AMBER;
  ctx.fillText('N O R D V I K   R E S C U E   S E R V I C E', 64, 92);
  font(ctx, 74, 900); ctx.fillStyle = '#fff';
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
  ctx.fillText('NORTHLIGHT', 60, 162);
  ctx.fillStyle = '#ffd9a0'; ctx.fillText('RESCUE', 60, 238);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  font(ctx, 18, 500); ctx.fillStyle = '#d7e8f4';
  ctx.fillText('Dawn patrol in a ski-equipped bush plane: beacon rings over the fjord,', 64, 280);
  ctx.fillText('a stranded party under the aurora, and one strip of lake ice to come home to.', 64, 306);
  // mission cards
  S.cards = [];
  MISSIONS.forEach((def, i) => {
    const x = 64, y = 338 + i * 96, cw = 560, ch = 84;
    const sel = S.sel === i;
    ctx.fillStyle = sel ? 'rgba(24,52,80,0.92)' : 'rgba(10,24,40,0.78)';
    ctx.strokeStyle = sel ? AMBER : 'rgba(160,210,240,0.35)'; ctx.lineWidth = sel ? 2.5 : 1.2;
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = sel ? AMBER : '#7fa8c4'; ctx.beginPath(); ctx.arc(x + 34, y + ch / 2, 19, 0, 7); ctx.fill();
    font(ctx, 19, 900); ctx.textAlign = 'center'; ctx.fillStyle = '#0a1420'; ctx.fillText(String(i + 1), x + 34, y + ch / 2 + 7);
    ctx.textAlign = 'left'; font(ctx, 23, 800); ctx.fillStyle = '#fff'; ctx.fillText(def.name, x + 68, y + 34);
    const nameW = ctx.measureText(def.name).width;
    font(ctx, 13, 700); ctx.fillStyle = AMBER; ctx.fillText(def.tag.toUpperCase(), x + 68 + nameW + 18, y + 34);
    font(ctx, 14.5, 500); ctx.fillStyle = '#c4dcee';
    wrapText(ctx, def.brief, x + 68, y + 56, cw - 92, 19, 2);
    S.cards.push({ x, y, w: cw, h: ch, i });
  });
  font(ctx, 15, 600); ctx.fillStyle = '#eaf4fb';
  ctx.fillText('Click a mission or press 1–4 · Enter flies the highlighted one', 64, 338 + 4 * 96 + 26);
  font(ctx, 13.5, 500); ctx.fillStyle = '#a9c6da';
  ctx.fillText('←→ / A D bank · ↑ climb · ↓ descend · Shift/Ctrl throttle · F flaps · B brake · X drop crate', 64, 338 + 4 * 96 + 52);
  ctx.fillText('C cockpit/chase · M mouse steering · wheel throttle · P pause · H help · R restart', 64, 338 + 4 * 96 + 76);
}
function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
  const words = text.split(' '); let line = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillText(line.trim(), x, y + lines * lh); lines++; line = '';
      if (lines >= maxLines) return;
    }
    line += word + ' ';
  }
  if (line && lines < maxLines) ctx.fillText(line.trim(), x, y + lines * lh);
}

export function drawDebrief(ctx, w, h, S) {
  const m = S.mission, p = S.plane;
  ctx.fillStyle = 'rgba(6,14,26,0.55)'; ctx.fillRect(0, 0, w, h);
  const bw = 560, bh = 430, x = w / 2 - bw / 2, y = h / 2 - bh / 2;
  panel(ctx, x, y, bw, bh, 16);
  ctx.textAlign = 'center';
  font(ctx, 15, 800); ctx.fillStyle = AMBER;
  ctx.fillText(MISSIONS.find(d => d.id === m.id).name.toUpperCase(), w / 2, y + 46);
  font(ctx, 40, 900); ctx.fillStyle = '#fff';
  ctx.fillText(m.failed ? 'MISSION LOST' : 'MISSION COMPLETE', w / 2, y + 92);
  if (m.failed) {
    font(ctx, 17, 500); ctx.fillStyle = '#d7e8f4';
    wrapTextC(ctx, p.crashWhy || m.msg, w / 2, y + 136, bw - 90, 24);
  } else {
    font(ctx, 44); ctx.fillStyle = AMBER;
    ctx.fillText('★★★'.slice(0, m.stars || 0) + '☆☆☆'.slice(0, 3 - (m.stars || 0)), w / 2, y + 148);
    font(ctx, 30, 900); ctx.fillStyle = '#fff';
    ctx.fillText(`${m.score.toLocaleString('en-US')} pts`, w / 2, y + 192);
    font(ctx, 16, 500); ctx.fillStyle = '#c4dcee';
    let ly = y + 232;
    const row = (a, b) => { ctx.textAlign = 'left'; ctx.fillText(a, x + 70, ly);
      ctx.textAlign = 'right'; ctx.fillText(b, x + bw - 70, ly); ctx.textAlign = 'center'; ly += 28; };
    row('Time', fmtTime(m.t));
    if (m.grade) { row('Touchdown sink', `${(m.grade.sink * 197).toFixed(0)} fpm`);
      row('Off centreline', `${m.grade.centre.toFixed(0)} m`);
      row('Touchdown speed', `${m.grade.speedKt.toFixed(0)} kt`); }
    if (m.dropScore !== null && m.dropScore !== undefined) row('Supply drop', `${m.dropScore} pts`);
    if (m.breakdown) { row('Fuel remaining bonus', `+${m.breakdown.fuelBonus}`);
      if (m.breakdown.timeBonus) row('Time bonus', `+${m.breakdown.timeBonus}`);
      if (m.breakdown.damagePenalty) row('Damage penalty', `−${m.breakdown.damagePenalty}`); }
    if (m.grade) { font(ctx, 16, 600); ctx.fillStyle = '#ffd9a0'; ctx.fillText(m.grade.word, w / 2, ly + 8); }
  }
  font(ctx, 16, 700); ctx.fillStyle = '#fff';
  ctx.fillText('Enter — fly it again      Esc — mission select', w / 2, y + bh - 34);
}
function wrapTextC(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' '); let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line.trim(), cx, ly); ly += lh; line = ''; }
    line += word + ' ';
  }
  if (line) ctx.fillText(line.trim(), cx, ly);
}

export function drawHelp(ctx, w, h) {
  ctx.fillStyle = 'rgba(6,14,26,0.62)'; ctx.fillRect(0, 0, w, h);
  const bw = 620, bh = 500, x = w / 2 - bw / 2, y = h / 2 - bh / 2;
  panel(ctx, x, y, bw, bh, 16);
  ctx.textAlign = 'left'; font(ctx, 28, 900); ctx.fillStyle = '#fff';
  ctx.fillText('Flying the Northlight', x + 40, y + 54);
  const rows = [
    ['← →  or  A D', 'Bank left / right (turns follow the bank)'],
    ['↑  or  W', 'Climb — pull the nose up; watch airspeed bleed'],
    ['↓  or  S', 'Descend — trade altitude for speed'],
    ['Shift / Ctrl', 'Throttle up / down (mouse wheel works too)'],
    ['F', 'Flaps: slower stall, more drag — for landing'],
    ['B  or  Space', 'Ski brake on the ground'],
    ['X', 'Drop the supply crate (rescue mission)'],
    ['Q / E', 'Rudder — tidy the nose in crosswinds'],
    ['C', 'Cockpit ⇄ chase view'],
    ['M', 'Mouse steering on/off'],
    ['P · R · Esc', 'Pause · restart mission · mission select'],
  ];
  font(ctx, 16, 500);
  rows.forEach(([k, v], i) => {
    const yy = y + 98 + i * 32;
    ctx.fillStyle = AMBER; font(ctx, 16, 800); ctx.fillText(k, x + 40, yy);
    ctx.fillStyle = '#d7e8f4'; font(ctx, 16, 500); ctx.fillText(v, x + 230, yy);
  });
  font(ctx, 15, 600); ctx.fillStyle = '#a9c6da';
  ctx.fillText('Stall warning means nose down and throttle up. Land slow, flat and', x + 40, y + bh - 58);
  ctx.fillText('into wind; a heavy arrival bounces, a crooked one bends the plane.', x + 40, y + bh - 34);
}
