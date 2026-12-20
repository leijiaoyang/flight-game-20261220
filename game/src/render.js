// Scene renderer: dawn sky with fading aurora, projected terrain mesh,
// runway, village, lighthouses, forest, beacon rings and particles.
import { clamp, lerp, project, projectDir, makeCamera, headingVec, hash2 } from './util.js';
import { terrainHeight, terrainColor, RUNWAY, VILLAGE, PARTY } from './terrain.js';
import { TREES, HOUSES, CHURCH, BOATS, GATES, LIGHTHOUSES, STAR_FIELD, gateHeading, partyY } from './world.js';
import { drawChasePlane, drawCockpit } from './aircraft.js';
import { drawHud, drawTitle, drawDebrief, drawHelp } from './hud.js';
import { targetOf } from './missions.js';

export function cameraFor(S, w, h) {
  const p = S.plane;
  const shake = (p.buffet || 0) * 0.012;
  const sx = Math.sin(S.t * 47) * shake, sy = Math.cos(S.t * 53) * shake;
  if (S.view === 'cockpit')
    return makeCamera(p.x, p.y + 2.2, p.z, p.heading + sx, p.pitch * 0.92 + sy, p.roll * 0.96, w, h);
  const back = 34, up = 10.5;
  const d = headingVec(p.heading);
  // Camera lags the bank a little so the horizon stays readable.
  S.camRoll = lerp(S.camRoll ?? p.roll, p.roll, 0.08);
  return makeCamera(p.x - d.x * back, p.y + up + Math.max(0, -p.pitch) * 8, p.z - d.z * back,
    p.heading + sx, -0.115 + p.pitch * 0.55 + sy, S.camRoll * 0.42, w, h);
}

function drawSky(ctx, w, h, cam, t) {
  const horizon = clamp(cam.cy + Math.tan(-cam.pitch) * cam.focal, h * 0.18, h * 0.92);
  const sky = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  sky.addColorStop(0, '#16294f'); sky.addColorStop(0.38, '#38608c');
  sky.addColorStop(0.68, '#93aec6'); sky.addColorStop(0.88, '#eec39c'); sky.addColorStop(1, '#f9dcae');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  // Fading stars
  for (const s of STAR_FIELD) {
    const pr = projectDir(cam, Math.sin(s.az) * Math.cos(s.el), Math.sin(s.el), -Math.cos(s.az) * Math.cos(s.el));
    if (!pr || pr.y > horizon) continue;
    const a = clamp((horizon - pr.y) / horizon, 0, 1) * (0.35 + 0.3 * Math.sin(t * 2 + s.tw));
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.fillRect(pr.x, pr.y, s.s, s.s);
  }
  // Aurora ribbons: three translucent sine curtains in the northern sky
  for (let band = 0; band < 3; band++) {
    const baseY = h * (0.07 + band * 0.06);
    const grad = ctx.createLinearGradient(0, baseY - 24, 0, baseY + 84);
    const cols = [['rgba(90,255,190,0)', 'rgba(90,255,190,0.20)', 'rgba(70,190,255,0.03)'],
                  ['rgba(120,255,215,0)', 'rgba(120,255,215,0.13)', 'rgba(150,110,255,0.06)'],
                  ['rgba(90,230,200,0)', 'rgba(90,230,200,0.09)', 'rgba(90,140,255,0.02)']][band];
    grad.addColorStop(0, cols[0]); grad.addColorStop(0.35, cols[1]); grad.addColorStop(1, cols[2]);
    ctx.fillStyle = grad;
    ctx.beginPath();
    const northness = clamp(0.35 + Math.cos(cam.yaw) * 0.65, 0.1, 1);
    ctx.globalAlpha = northness;
    for (let x = -40; x <= w + 40; x += 26) {
      const u = (x / w) * 5.2 + band * 1.7 + cam.yaw * 2.4;
      const y = baseY + Math.sin(u + t * 0.11) * 26 + Math.sin(u * 2.3 - t * 0.07) * 13;
      x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = w + 40; x >= -40; x -= 26) {
      const u = (x / w) * 5.2 + band * 1.7 + cam.yaw * 2.4;
      const y = baseY + 62 + band * 18 + Math.sin(u + t * 0.11 + 0.7) * 24;
      ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  }
  // Dawn glow + sun disc low in the east-south-east
  const sun = projectDir(cam, Math.sin(1.85), 0.045, -Math.cos(1.85));
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, h * 0.30);
    glow.addColorStop(0, 'rgba(255,224,170,0.65)'); glow.addColorStop(0.12, 'rgba(255,190,120,0.26)');
    glow.addColorStop(1, 'rgba(255,170,110,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff3d8'; ctx.beginPath(); ctx.arc(sun.x, sun.y, 17, 0, 7); ctx.fill();
  }
  // Thin dawn cloud bands
  ctx.fillStyle = 'rgba(255,205,175,0.20)';
  for (let i = 0; i < 5; i++) {
    const y = horizon - 26 - i * 34 - hash2(i, 7) * 18;
    const off = ((hash2(i, 3) * 1400 - cam.yaw * 420) % (w + 500) + w + 500) % (w + 500) - 250;
    ctx.beginPath(); ctx.ellipse(off, y, 210 + i * 36, 7 + i * 1.6, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(off + 330, y + 12, 150, 6, 0, 0, 7); ctx.fill();
  }
  return horizon;
}

function drawTerrain(ctx, cam) {
  const step = 100, n = 30;
  const gx = Math.round(cam.x / step) * step, gz = Math.round(cam.z / step) * step;
  const heights = [];
  for (let j = -n; j <= n; j++) {
    heights[j + n] = [];
    for (let i = -n; i <= n; i++) heights[j + n][i + n] = terrainHeight(gx + i * step, gz + j * step);
  }
  const quads = [];
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
    const x = gx + i * step, z = gz + j * step;
    const h00 = heights[j + n][i + n], h10 = heights[j + n][i + n + 1];
    const h01 = heights[j + n + 1][i + n], h11 = heights[j + n + 1][i + n + 1];
    const cx = x + step / 2, cz = z + step / 2, ch = (h00 + h10 + h01 + h11) / 4;
    const depth = Math.hypot(cx - cam.x, cz - cam.z);
    if (depth > 3600) continue;
    const pts = [project(cam, x, h00, z), project(cam, x + step, h10, z),
                 project(cam, x + step, h11, z + step), project(cam, x, h01, z + step)];
    if (pts.some(q => !q)) continue;
    if (pts.every(q => q.x < -80) || pts.every(q => q.x > cam.w + 80) ||
        pts.every(q => q.y < -80) || pts.every(q => q.y > cam.h + 80)) continue;
    quads.push({ pts, depth, color: terrainColor(cx, cz, ch, (h10 - h00) / step), haze: depth });
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    ctx.fillStyle = q.color;
    ctx.beginPath();
    ctx.moveTo(q.pts[0].x, q.pts[0].y);
    for (let k = 1; k < 4; k++) ctx.lineTo(q.pts[k].x, q.pts[k].y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = q.color; ctx.lineWidth = 1; ctx.stroke(); // seal mesh seams
    if (q.haze > 1500) { // dawn haze melts the far field into the sky
      ctx.fillStyle = `rgba(214,196,196,${clamp((q.haze - 1500) / 2600, 0, 0.62).toFixed(3)})`;
      ctx.fill();
    }
  }
}

function poly(ctx, cam, pts, fill, stroke) {
  const pr = pts.map(p => project(cam, p[0], p[1], p[2]));
  if (pr.some(q => !q)) return null;
  ctx.beginPath(); ctx.moveTo(pr[0].x, pr[0].y);
  for (let i = 1; i < pr.length; i++) ctx.lineTo(pr[i].x, pr[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke(); }
  return pr;
}

function drawRunway(ctx, cam, t, missionId) {
  const { halfLen: L, halfWid: W } = RUNWAY, y = 0.35;
  poly(ctx, cam, [[-W, y, -L], [W, y, -L], [W, y, L], [-W, y, L]], '#a9c6d8');
  // ploughed centre strip + tyre-polished lines
  poly(ctx, cam, [[-W * 0.62, y + 0.05, -L], [W * 0.62, y + 0.05, -L], [W * 0.62, y + 0.05, L], [-W * 0.62, y + 0.05, L]], '#c3d9e8');
  for (const sx of [-6, 6])
    poly(ctx, cam, [[sx - 1.1, y + 0.08, -L + 20], [sx + 1.1, y + 0.08, -L + 20], [sx + 1.1, y + 0.08, L - 20], [sx - 1.1, y + 0.08, L - 20]], 'rgba(90,120,145,0.55)');
  // threshold bars both ends + touchdown zone markers (z=-180)
  for (const ez of [-L + 14, L - 14]) for (let i = -3; i <= 3; i++)
    poly(ctx, cam, [[i * 4.4 - 1.3, y + 0.1, ez - 9], [i * 4.4 + 1.3, y + 0.1, ez - 9], [i * 4.4 + 1.3, y + 0.1, ez + 9], [i * 4.4 - 1.3, y + 0.1, ez + 9]], '#f4f8fb');
  if (missionId === 'landing' || missionId === 'rescue') {
    const pulse = 0.5 + 0.3 * Math.sin(t * 4);
    poly(ctx, cam, [[-W, y + 0.12, -270], [W, y + 0.12, -270], [W, y + 0.12, -90], [-W, y + 0.12, -90]],
      `rgba(255,179,71,${pulse * 0.35})`, 'rgba(255,179,71,0.9)');
  }
  // edge lights: amber globes on posts, green threshold, red far end
  for (let z = -L; z <= L; z += 86) for (const sx of [-W - 3, W + 3]) {
    const pr = project(cam, sx, 1.6, z); if (!pr || pr.depth > 2600) continue;
    const r = clamp(pr.scale * 0.55, 1.2, 6);
    ctx.fillStyle = 'rgba(255,190,90,0.30)'; ctx.beginPath(); ctx.arc(pr.x, pr.y, r * 2.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf8a'; ctx.beginPath(); ctx.arc(pr.x, pr.y, r, 0, 7); ctx.fill();
  }
  for (const [ez, col] of [[-L, '#4dff88'], [L, '#ff5544']]) for (let i = -2; i <= 2; i++) {
    const pr = project(cam, i * 8, 1.4, ez); if (!pr) continue;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(pr.x, pr.y, clamp(pr.scale * 0.6, 1.4, 6), 0, 7); ctx.fill();
  }
  // windsock near threshold
  const wp = project(cam, 34, 0, -L + 60);
  if (wp && wp.depth < 1600) {
    const top = project(cam, 34, 9, -L + 60);
    ctx.strokeStyle = '#44525e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(wp.x, wp.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    const sway = Math.sin(t * 2.2) * 0.16, len = clamp(wp.scale * 7, 8, 64);
    ctx.fillStyle = '#e86a2e';
    ctx.beginPath(); ctx.moveTo(top.x, top.y - 3);
    ctx.lineTo(top.x + len, top.y + sway * len + 2); ctx.lineTo(top.x, top.y + 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f3ead8';
    ctx.beginPath(); ctx.moveTo(top.x + len * 0.42, top.y + sway * len * 0.42 - 1);
    ctx.lineTo(top.x + len * 0.68, top.y + sway * len * 0.68 + 1); ctx.lineTo(top.x + len * 0.42, top.y + 4); ctx.closePath(); ctx.fill();
  }
  // small hangar + fuel drums at the south end
  drawBox(ctx, cam, -64, 0, L - 40, 34, 11, 24, 0.2, '#8e4a3a', '#5d4038');
  drawBox(ctx, cam, -64, 0, L + 6, 20, 8, 16, 0.2, '#d9d2c2', '#6a5a4a');
}

function drawBox(ctx, cam, x, y, z, w, h, d, rot, wall, roof) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const corner = (lx, ly, lz) => [x + lx * c - lz * s, y + ly, z + lx * s + lz * c];
  const A = corner(-w / 2, 0, -d / 2), B = corner(w / 2, 0, -d / 2),
        C = corner(w / 2, 0, d / 2), D = corner(-w / 2, 0, d / 2);
  const A2 = corner(-w / 2, h, -d / 2), B2 = corner(w / 2, h, -d / 2),
        C2 = corner(w / 2, h, d / 2), D2 = corner(-w / 2, h, d / 2);
  const faces = [
    { pts: [D, C, C2, D2], shade: 0.82 }, { pts: [B, C, C2, B2], shade: 1.0 },
    { pts: [A, B, B2, A2], shade: 0.66 }, { pts: [A, D, D2, A2], shade: 0.9 },
  ];
  const centre = project(cam, x, y + h / 2, z);
  faces.sort((f1, f2) => {
    const dOf = f => Math.hypot(f.pts[0][0] - cam.x, f.pts[0][2] - cam.z);
    return dOf(f2) - dOf(f1);
  });
  for (const f of faces) poly(ctx, cam, f.pts, shade(wall, f.shade));
  // pitched snow roof
  const r1 = corner(-w / 2 - 1.4, h, -d / 2 - 1.4), r2 = corner(w / 2 + 1.4, h, -d / 2 - 1.4);
  const r3 = corner(w / 2 + 1.4, h, d / 2 + 1.4), r4 = corner(-w / 2 - 1.4, h, d / 2 + 1.4);
  const ridge1 = corner(0, h + h * 0.42, -d / 2 - 0.6), ridge2 = corner(0, h + h * 0.42, d / 2 + 0.6);
  poly(ctx, cam, [r1, r2, ridge1], shade(roof, 0.9));
  poly(ctx, cam, [r4, r3, ridge2], shade(roof, 0.75));
  poly(ctx, cam, [r2, r3, ridge2, ridge1], shade(roof, 1.06));
  poly(ctx, cam, [r1, r4, ridge2, ridge1], shade(roof, 0.8));
  return centre;
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) * f, 0, 255) | 0, g = clamp((n >> 8 & 255) * f, 0, 255) | 0, b = clamp((n & 255) * f, 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

function drawObjects(ctx, cam, S) {
  const t = S.t, items = [];
  const add = (x, z, fn) => {
    const d = Math.hypot(x - cam.x, z - cam.z);
    if (d < 3400) items.push({ d, fn });
  };
  for (const tr of TREES) {
    const d = Math.hypot(tr.x - cam.x, tr.z - cam.z);
    if (d > 2400) continue;
    items.push({ d, fn: () => {
      const base = project(cam, tr.x, tr.y, tr.z); if (!base) return;
      const hgt = clamp(base.scale * 15 * tr.s, 2, 150), wid = hgt * 0.34;
      ctx.fillStyle = tr.tone > 0.5 ? '#23483c' : '#1b3a34';
      ctx.beginPath();
      ctx.moveTo(base.x - wid, base.y); ctx.lineTo(base.x, base.y - hgt); ctx.lineTo(base.x + wid, base.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(240,248,255,0.75)'; // snow cap
      ctx.beginPath();
      ctx.moveTo(base.x - wid * 0.34, base.y - hgt * 0.66); ctx.lineTo(base.x, base.y - hgt);
      ctx.lineTo(base.x + wid * 0.34, base.y - hgt * 0.66); ctx.closePath(); ctx.fill();
      if (hgt > 26) { ctx.fillStyle = 'rgba(255,210,160,0.20)';
        ctx.beginPath(); ctx.moveTo(base.x, base.y - hgt); ctx.lineTo(base.x + wid, base.y); ctx.lineTo(base.x + wid * 0.3, base.y); ctx.closePath(); ctx.fill(); }
    }});
  }
  for (const hs of HOUSES) add(hs.x, hs.z, () => {
    drawBox(ctx, cam, hs.x, hs.y, hs.z, hs.w, hs.h, hs.d, hs.rot, hs.color, '#eef3f8');
    // lit windows facing roughly camera-ward
    const c = Math.cos(hs.rot), s = Math.sin(hs.rot);
    for (let i = 0; i < 4; i++) {
      if (hash2(hs.seed * 10 + i, i) > hs.lit) continue;
      const lx = -hs.w / 2 + (i % 2 + 0.5) * hs.w / 2, ly = hs.h * (i < 2 ? 0.62 : 0.3);
      const wx = hs.x + lx * c + (hs.d / 2 + 0.15) * s, wz = hs.z + lx * s - (hs.d / 2 + 0.15) * c;
      const pr = project(cam, wx, hs.y + ly, wz);
      if (!pr || pr.depth > 2200) continue;
      const r = clamp(pr.scale * 1.15, 1, 9);
      ctx.fillStyle = 'rgba(255,196,110,0.35)'; ctx.beginPath(); ctx.arc(pr.x, pr.y, r * 2.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd9a0'; ctx.fillRect(pr.x - r / 2, pr.y - r * 0.7, r, r * 1.4);
    }
  });
  add(CHURCH.x, CHURCH.z, () => {
    drawBox(ctx, cam, CHURCH.x, CHURCH.y, CHURCH.z, 17, 13, 30, 0.1, '#f0ead9', '#4a4a55');
    const top = project(cam, CHURCH.x, CHURCH.y + 13, CHURCH.z - 9);
    const tip = project(cam, CHURCH.x, CHURCH.y + 34, CHURCH.z - 9);
    if (top && tip) {
      ctx.fillStyle = '#3c4048';
      ctx.beginPath(); ctx.moveTo(top.x - clamp(top.scale * 5, 3, 40), top.y);
      ctx.lineTo(tip.x, tip.y); ctx.lineTo(top.x + clamp(top.scale * 5, 3, 40), top.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd9a0'; ctx.beginPath(); ctx.arc(tip.x, tip.y, 3, 0, 7); ctx.fill();
    }
  });
  for (const b of BOATS) add(b.x, b.z, () => {
    const bob = Math.sin(t * 1.3 + b.phase) * 0.35;
    drawBox(ctx, cam, b.x, -1 + bob, b.z, 5, 3.2, 15, b.rot, b.color, '#e8e2d4');
    const mast = project(cam, b.x, 12 + bob, b.z), base = project(cam, b.x, 1 + bob, b.z);
    if (mast && base) { ctx.strokeStyle = '#33424f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(mast.x, mast.y); ctx.stroke(); }
  });
  for (const L of LIGHTHOUSES) add(L.x, L.z, () => {
    const gy = terrainHeight(L.x, L.z);
    for (let i = 0; i < 4; i++)
      drawBox(ctx, cam, L.x, gy + i * 7, L.z, 8 - i * 0.7, 7, 8 - i * 0.7, 0, i % 2 ? '#f0ead9' : '#c23b2e', '#33424f');
    const lamp = project(cam, L.x, gy + 31, L.z);
    if (lamp) {
      // rotating beam sweeping the fjord
      const ang = t * 0.55 + L.x;
      for (const dir of [0, Math.PI]) {
        const ex = L.x + Math.sin(ang + dir) * 620, ez = L.z - Math.cos(ang + dir) * 620;
        const end = project(cam, ex, gy + 6, ez);
        if (end) {
          const grad = ctx.createLinearGradient(lamp.x, lamp.y, end.x, end.y);
          grad.addColorStop(0, 'rgba(255,240,190,0.5)'); grad.addColorStop(1, 'rgba(255,240,190,0)');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y);
          ctx.lineTo(end.x, end.y - clamp(end.scale * 26, 4, 60));
          ctx.lineTo(end.x, end.y + clamp(end.scale * 26, 4, 60));
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(255,240,190,0.4)'; ctx.beginPath(); ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 7, 4, 34), 0, 7); ctx.fill();
      ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 2.4, 2, 10), 0, 7); ctx.fill();
    }
  });
  // Stranded party: orange tent, flare, figures, sledge, smoke column
  add(PARTY.x, PARTY.z, () => {
    drawBox(ctx, cam, PARTY.x, partyY, PARTY.z, 9, 4.4, 12, 0.5, '#e86a2e', '#f3ead8');
    drawBox(ctx, cam, PARTY.x + 13, partyY, PARTY.z + 6, 7, 2, 3.4, 0.9, '#7a4a32', '#5d4038');
    for (let i = 0; i < 3; i++) {
      const fx = PARTY.x - 9 + i * 6, fz = PARTY.z - 10 + (i % 2) * 5;
      const base = project(cam, fx, partyY, fz), head = project(cam, fx, partyY + 3.4, fz);
      if (!base || !head) continue;
      ctx.strokeStyle = ['#c23b2e', '#2e6ac2', '#e8b13a'][i];
      ctx.lineWidth = clamp(base.scale * 0.9, 1.5, 7); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(head.x, head.y); ctx.stroke();
      const wave = Math.sin(t * 5 + i * 2) * clamp(base.scale * 1.6, 2, 12);
      ctx.beginPath(); ctx.moveTo(head.x, head.y + 3); ctx.lineTo(head.x + wave, head.y - clamp(base.scale * 2.4, 3, 16)); ctx.stroke();
    }
    const flare = project(cam, PARTY.x + 4, partyY + 1.5, PARTY.z - 7);
    if (flare) {
      const flick = 0.75 + 0.25 * Math.sin(t * 17);
      ctx.fillStyle = `rgba(255,90,50,${0.35 * flick})`;
      ctx.beginPath(); ctx.arc(flare.x, flare.y, clamp(flare.scale * 6, 4, 40) * flick, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffddaa'; ctx.beginPath(); ctx.arc(flare.x, flare.y, clamp(flare.scale * 1.4, 1.5, 7), 0, 7); ctx.fill();
      for (let i = 0; i < 7; i++) { // smoke drifting downwind
        const u = ((t * 0.14 + i / 7) % 1);
        const sp = project(cam, PARTY.x + 4 + u * 46, partyY + 3 + u * 52, PARTY.z - 7 + u * 30);
        if (!sp) continue;
        ctx.fillStyle = `rgba(235,230,228,${(0.34 * (1 - u)).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, clamp(sp.scale * (2 + u * 9), 2, 46), 0, 7); ctx.fill();
      }
    }
  });
  // Supply crate under parachute / landed with marker flag
  const crate = S.mission.crate;
  if (crate) add(crate.x, crate.z, () => {
    const pr = project(cam, crate.x, crate.y, crate.z);
    if (!pr) return;
    const s = clamp(pr.scale, 0.4, 26);
    if (!crate.landed) {
      const swayX = Math.sin(crate.sway * 1.7) * s * 1.6;
      ctx.fillStyle = '#e86a2e';
      ctx.beginPath(); ctx.arc(pr.x + swayX, pr.y - s * 5.2, s * 4.6, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f3ead8';
      ctx.beginPath(); ctx.arc(pr.x + swayX, pr.y - s * 5.2, s * 2.3, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,50,60,0.8)'; ctx.lineWidth = 1.4;
      for (const off of [-4.4, -1.6, 1.6, 4.4]) {
        ctx.beginPath(); ctx.moveTo(pr.x + swayX + off * s, pr.y - s * 5.2); ctx.lineTo(pr.x, pr.y - s * 0.8); ctx.stroke();
      }
    }
    ctx.fillStyle = '#8a6a42'; ctx.fillRect(pr.x - s * 1.5, pr.y - s * 1.5, s * 3, s * 3);
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 2; ctx.strokeRect(pr.x - s * 1.5, pr.y - s * 1.5, s * 3, s * 3);
    ctx.fillStyle = '#c23b2e'; ctx.fillRect(pr.x - s * 0.45, pr.y - s * 1.5, s * 0.9, s * 3);
    ctx.fillRect(pr.x - s * 1.5, pr.y - s * 0.45, s * 3, s * 0.9);
    if (crate.landed) { // marker flag so they can find it
      ctx.strokeStyle = '#33424f'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(pr.x, pr.y - s); ctx.lineTo(pr.x, pr.y - s * 6.4); ctx.stroke();
      ctx.fillStyle = '#ff5544';
      ctx.beginPath(); ctx.moveTo(pr.x, pr.y - s * 6.4); ctx.lineTo(pr.x + s * 3.6, pr.y - s * 5.5); ctx.lineTo(pr.x, pr.y - s * 4.6); ctx.closePath(); ctx.fill();
    }
  });
  items.sort((a, b) => b.d - a.d);
  for (const it of items) it.fn();
}

function drawGates(ctx, cam, S) {
  if (S.mission.id !== 'gates') return;
  const order = GATES.map((g, i) => ({ g, i, d: Math.hypot(g.x - cam.x, g.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { g, i } of order) {
    const active = i === S.mission.gate, done = i < S.mission.gate;
    const hd = gateHeading(i), px = Math.cos(hd), pz = Math.sin(hd);
    const pts = [];
    for (let k = 0; k <= 36; k++) {
      const a = k / 36 * Math.PI * 2;
      pts.push(project(cam, g.x + px * Math.cos(a) * g.r, g.alt + Math.sin(a) * g.r, g.z + pz * Math.cos(a) * g.r));
    }
    if (pts.some(q => !q)) continue;
    const pulse = active ? 0.75 + 0.25 * Math.sin(S.t * 5) : 1;
    ctx.strokeStyle = done ? 'rgba(127,208,138,0.55)' : active ? `rgba(255,179,71,${pulse})` : 'rgba(170,220,255,0.5)';
    ctx.lineWidth = active ? 7 : 4; ctx.lineJoin = 'round';
    ctx.beginPath(); pts.forEach((q, k) => k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
    ctx.strokeStyle = active ? 'rgba(255,240,210,0.95)' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.2; ctx.stroke();
    if (active) { // light pillars + chevrons so the ring reads from far off
      const top = project(cam, g.x, g.alt + g.r, g.z), bot = project(cam, g.x, terrainHeight(g.x, g.z), g.z);
      if (top && bot) {
        const grad = ctx.createLinearGradient(0, top.y, 0, bot.y);
        grad.addColorStop(0, 'rgba(255,179,71,0.4)'); grad.addColorStop(1, 'rgba(255,179,71,0.02)');
        ctx.fillStyle = grad;
        ctx.fillRect(top.x - 3, top.y, 6, bot.y - top.y);
      }
      const c = project(cam, g.x, g.alt, g.z);
      if (c) {
        ctx.fillStyle = '#ffb347'; ctx.font = '800 17px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(String(i + 1), c.x, c.y - g.r * c.scale - 12);
      }
    }
  }
}

export function render(ctx, w, h, S, input) {
  const cam = cameraFor(S, w, h);
  drawSky(ctx, w, h, cam, S.t);
  drawTerrain(ctx, cam);
  drawRunway(ctx, cam, S.t, S.mission.id);
  drawObjects(ctx, cam, S);
  drawGates(ctx, cam, S);
  // Particles (snow spray, exhaust, gate sparkles) in world space
  for (const pt of S.particles) {
    const pr = project(cam, pt.x, pt.y, pt.z);
    if (!pr) continue;
    ctx.fillStyle = pt.color.replace('A', String(clamp(pt.life, 0, 1) * pt.alpha));
    ctx.beginPath(); ctx.arc(pr.x, pr.y, clamp(pr.scale * pt.size, 1, 30), 0, 7); ctx.fill();
  }
  const p = S.plane;
  if (S.view === 'cockpit' && S.screen !== 'title') drawCockpit(ctx, w, h, p, S.t, input);
  else if (S.screen !== 'title') {
    const scale = clamp(h / 800, 0.6, 1.35);
    drawChasePlane(ctx, w / 2, h * 0.585 - p.pitch * 90, scale, p, S.t);
  } else {
    // Title backdrop: the plane parked on the ice, three-quarter view
    const pr = project(cam, p.x, p.y, p.z);
    if (pr) drawChasePlane(ctx, clamp(pr.x, w * 0.74, w * 0.92), clamp(pr.y, h * 0.55, h * 0.86),
      clamp(pr.scale * 2.6, 0.45, 1.08), { ...p, roll: 0.06 }, S.t);
  }
  // Soft vignette + dawn warmth
  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(8,14,28,0.34)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);

  if (S.screen === 'title') drawTitle(ctx, w, h, S);
  else {
    drawHud(ctx, w, h, S, cam, project);
    if (S.screen === 'debrief') drawDebrief(ctx, w, h, S);
    if (S.paused) {
      ctx.fillStyle = 'rgba(6,14,26,0.45)'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff'; ctx.font = '900 44px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', w / 2, h / 2);
      ctx.font = '600 17px system-ui'; ctx.fillText('P to resume · R restart · Esc mission select', w / 2, h / 2 + 40);
    }
    if (S.help) drawHelp(ctx, w, h);
  }
}
export { targetOf };
