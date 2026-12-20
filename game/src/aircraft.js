// The aeroplane herself: a red-and-white high-wing bush plane on skis,
// drawn in chase view, plus the lit instrument panel for cockpit view.
import { clamp } from './util.js';

const RED = '#c23b2e', RED_D = '#8e2a20', CREAM = '#f3ead8', INK = '#22303e';

// Chase view: seen from behind-above, banking with the roll, prop blurred,
// nav lights blinking, snow spray streaming off the skis on the roll.
export function drawChasePlane(ctx, cx, cy, s, p, t) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 2.1) * 2);
  ctx.rotate(p.roll * 0.92);
  ctx.scale(s, s);
  // Propeller blur disc peeking past the cowling
  ctx.fillStyle = 'rgba(30,38,48,0.20)';
  ctx.beginPath(); ctx.ellipse(0, -34, 74, 62, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,235,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -34, 74, 62, 0, p.propAngle, p.propAngle + 2.2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -34, 74, 62, 0, p.propAngle + 3.1, p.propAngle + 5.3); ctx.stroke();
  // Skis and their struts
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#5a6a76'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(side * 16, 26); ctx.lineTo(side * 44, 66); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 8, 8); ctx.lineTo(side * 44, 62); ctx.stroke();
    ctx.fillStyle = '#33424f';
    ctx.beginPath();
    ctx.moveTo(side * 44 - 7, 84); ctx.lineTo(side * 44 - 7, 52);
    ctx.quadraticCurveTo(side * 44, 38, side * 44 + 8, 50);
    ctx.lineTo(side * 44 + 7, 84); ctx.quadraticCurveTo(side * 44, 90, side * 44 - 7, 84);
    ctx.fill();
    ctx.fillStyle = RED; ctx.fillRect(side * 44 - 7, 58, 14, 6);
  }
  // Horizontal stabiliser (behind, below wing line)
  ctx.fillStyle = RED_D;
  ctx.beginPath();
  ctx.moveTo(-86, 58); ctx.lineTo(-30, 44); ctx.lineTo(30, 44); ctx.lineTo(86, 58);
  ctx.lineTo(80, 70); ctx.lineTo(-80, 70); ctx.closePath(); ctx.fill();
  ctx.fillStyle = CREAM; ctx.fillRect(-84, 60, 168, 4);
  // Fuselage: tapered body from cowling (top) to tail (bottom of frame)
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#cbbfa8'); body.addColorStop(0.32, CREAM);
  body.addColorStop(0.55, '#fffaf0'); body.addColorStop(1, '#b7a98f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.bezierCurveTo(30, -72, 36, -34, 33, 4);
  ctx.bezierCurveTo(30, 40, 17, 66, 7, 84);
  ctx.lineTo(-7, 84);
  ctx.bezierCurveTo(-17, 66, -30, 40, -33, 4);
  ctx.bezierCurveTo(-36, -34, -30, -72, 0, -78);
  ctx.fill();
  // Rescue cheatline and registration
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(-34, -6); ctx.quadraticCurveTo(0, 6, 34, -6);
  ctx.lineTo(32, 10); ctx.quadraticCurveTo(0, 20, -32, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = INK; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('LN-NLR', 0, 40);
  // Cabin glazing with dawn reflection
  const glass = ctx.createLinearGradient(0, -66, 0, -18);
  glass.addColorStop(0, '#bfe0ee'); glass.addColorStop(0.5, '#5d87a3'); glass.addColorStop(1, '#2c4a63');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-24, -20); ctx.quadraticCurveTo(-26, -58, 0, -64);
  ctx.quadraticCurveTo(26, -58, 24, -20); ctx.quadraticCurveTo(0, -12, -24, -20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(34,48,62,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -63); ctx.lineTo(0, -16); ctx.stroke();
  ctx.fillStyle = 'rgba(255,190,130,0.5)';
  ctx.beginPath(); ctx.moveTo(4, -60); ctx.lineTo(20, -52); ctx.lineTo(12, -24); ctx.lineTo(3, -30); ctx.closePath(); ctx.fill();
  // Cowling top and exhaust stacks
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.moveTo(-22, -70); ctx.quadraticCurveTo(0, -84, 22, -70);
  ctx.quadraticCurveTo(14, -60, 0, -60); ctx.quadraticCurveTo(-14, -60, -22, -70); ctx.fill();
  ctx.fillStyle = '#4a4238';
  ctx.fillRect(-30, -52, 7, 16); ctx.fillRect(23, -52, 7, 16);
  // High wing with flap/aileron split, red tips, struts
  for (const side of [-1, 1]) {
    const wing = ctx.createLinearGradient(0, -46, 0, -8);
    wing.addColorStop(0, '#fffaf0'); wing.addColorStop(1, '#cfc2a9');
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(side * 14, -44);
    ctx.lineTo(side * 196, -30 + (p.flaps ? 0 : 0));
    ctx.quadraticCurveTo(side * 212, -26, side * 208, -14);
    ctx.lineTo(side * 150, -6 + p.flaps * 7);
    ctx.lineTo(side * 16, -12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = RED; // tip cap
    ctx.beginPath();
    ctx.moveTo(side * 172, -32); ctx.lineTo(side * 196, -30);
    ctx.quadraticCurveTo(side * 212, -26, side * 208, -14); ctx.lineTo(side * 176, -9);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,100,110,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * 70, -40); ctx.lineTo(side * 72, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 150, -35); ctx.lineTo(side * 150, -6 + p.flaps * 7); ctx.stroke();
    ctx.strokeStyle = '#7c8a94'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(side * 24, 30); ctx.lineTo(side * 104, -16); ctx.stroke();
    // Nav light: red left, green right, blinking strobe
    const blink = (t * 1.4 + (side > 0 ? 0.5 : 0)) % 1 < 0.12;
    ctx.fillStyle = side < 0 ? '#ff4444' : '#33dd77';
    ctx.beginPath(); ctx.arc(side * 206, -20, blink ? 6 : 4, 0, 7); ctx.fill();
    if (blink) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(side * 206, -20, 3, 0, 7); ctx.fill(); }
  }
  // Vertical fin and rudder, deflected a touch in turns
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(-4, 30); ctx.quadraticCurveTo(-6, 74, -16, 92);
  ctx.lineTo(14, 92); ctx.quadraticCurveTo(10, 58, 6, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath(); ctx.moveTo(-5, 52); ctx.lineTo(8, 52); ctx.lineTo(11, 78); ctx.lineTo(-11, 78); ctx.closePath(); ctx.fill();
  ctx.fillStyle = RED; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('✚', 0, 71);
  ctx.restore();
}

// Snow spray / exhaust handled by render particles; cockpit below.
function gauge(ctx, x, y, r, label, draw) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#10161e'; ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3d4c5c'; ctx.lineWidth = 2; ctx.stroke();
  const face = ctx.createRadialGradient(0, -r * 0.3, r * 0.2, 0, 0, r);
  face.addColorStop(0, '#2b3947'); face.addColorStop(1, '#141d27');
  ctx.fillStyle = face; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  draw(r);
  ctx.fillStyle = '#ffd9a0'; ctx.font = `600 ${Math.max(9, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText(label, 0, r * 0.62);
  ctx.restore();
}
function needle(ctx, r, frac, color = '#ffb347') {
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); ctx.stroke();
  ctx.fillStyle = '#e8e2d4'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
}
function ticks(ctx, r, n, color = '#cfd8e2') {
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * 0.75 + i / n * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
    ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); ctx.stroke();
  }
}

export function drawCockpit(ctx, w, h, p, t, input) {
  const panelY = h * 0.70;
  // Nose and prop blur ahead of the windscreen
  ctx.fillStyle = 'rgba(28,36,46,0.07)';
  ctx.beginPath(); ctx.ellipse(w / 2, panelY - h * 0.15, w * 0.155, h * 0.24, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(245,245,240,0.22)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(w / 2, panelY - h * 0.15, w * 0.155, h * 0.24, 0, p.propAngle, p.propAngle + 1.9); ctx.stroke();
  const nose = ctx.createLinearGradient(w / 2 - 96, 0, w / 2 + 96, 0);
  nose.addColorStop(0, '#9c2f24'); nose.addColorStop(0.5, '#d0503e'); nose.addColorStop(1, '#8e2a20');
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 98, panelY + 6); ctx.quadraticCurveTo(w / 2 - 50, panelY - h * 0.095, w / 2, panelY - h * 0.105);
  ctx.quadraticCurveTo(w / 2 + 50, panelY - h * 0.095, w / 2 + 98, panelY + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,180,0.35)'; ctx.fillRect(w / 2 - 3, panelY - h * 0.10, 6, h * 0.09);
  ctx.fillStyle = '#f3ead8';
  ctx.beginPath(); ctx.moveTo(w / 2 - 98, panelY + 6); ctx.quadraticCurveTo(w / 2, panelY - h * 0.03, w / 2 + 98, panelY + 6);
  ctx.lineTo(w / 2 + 98, panelY + 12); ctx.lineTo(w / 2 - 98, panelY + 12); ctx.closePath(); ctx.fill();
  // Windscreen pillars and roof
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.055, 0); ctx.lineTo(w * 0.16, panelY); ctx.lineTo(0, panelY); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w * 0.945, 0); ctx.lineTo(w * 0.84, panelY); ctx.lineTo(w, panelY); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.035);
  ctx.fillRect(w / 2 - 5, 0, 10, h * 0.10);
  // Panel
  const panel = ctx.createLinearGradient(0, panelY, 0, h);
  panel.addColorStop(0, '#2c3a49'); panel.addColorStop(0.12, '#1e2a37'); panel.addColorStop(1, '#121b25');
  ctx.fillStyle = panel; ctx.fillRect(0, panelY, w, h - panelY);
  ctx.fillStyle = '#0d141d'; ctx.fillRect(0, panelY, w, 10); // glareshield
  ctx.fillStyle = 'rgba(255,190,120,0.16)'; ctx.fillRect(0, panelY + 10, w, 3);
  const gy = panelY + (h - panelY) * 0.46, R = Math.min(62, (h - panelY) * 0.34);
  const kt = p.speed * 1.944, ft = Math.max(0, p.y * 3.281);
  gauge(ctx, w * 0.30, gy, R, 'KNOTS', r => { ticks(ctx, r, 10); needle(ctx, r, kt / 180);
    ctx.fillStyle = '#ff6655'; ctx.font = `bold ${r * 0.3}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(Math.round(kt), 0, -r * 0.28); });
  gauge(ctx, w * 0.415, gy, R, 'HORIZON', r => {
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, 7); ctx.clip();
    ctx.rotate(-p.roll); ctx.translate(0, p.pitch * r * 1.5);
    ctx.fillStyle = '#4d7fa8'; ctx.fillRect(-r, -r * 1.6, r * 2, r * 1.6);
    ctx.fillStyle = '#7a5c3e'; ctx.fillRect(-r, 0, r * 2, r * 1.6);
    ctx.fillStyle = '#fff'; ctx.fillRect(-r, -1.5, r * 2, 3);
    ctx.restore();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.55, 0); ctx.lineTo(-r * 0.16, 0); ctx.lineTo(0, r * 0.14); ctx.lineTo(r * 0.16, 0); ctx.lineTo(r * 0.55, 0); ctx.stroke();
  });
  gauge(ctx, w * 0.53, gy, R, 'ALT FT', r => { ticks(ctx, r, 10); needle(ctx, r, (ft % 1000) / 1000);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${r * 0.27}px system-ui`; ctx.textAlign = 'center';
    ctx.fillText(Math.round(ft).toLocaleString('en-US'), 0, -r * 0.26); });
  gauge(ctx, w * 0.645, gy, R, 'HEADING', r => {
    ctx.save(); ctx.rotate(-p.heading);
    ctx.fillStyle = '#e8e2d4'; ctx.font = `bold ${r * 0.34}px system-ui`; ctx.textAlign = 'center';
    for (const [lab, a] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) {
      const t2 = a * Math.PI / 180;
      ctx.fillText(lab, Math.sin(t2) * r * 0.66, -Math.cos(t2) * r * 0.66 + r * 0.12);
    }
    ticks(ctx, r, 12); ctx.restore();
    ctx.fillStyle = '#ffb347'; ctx.beginPath();
    ctx.moveTo(0, -r * 0.98); ctx.lineTo(-6, -r * 0.8); ctx.lineTo(6, -r * 0.8); ctx.closePath(); ctx.fill();
  });
  gauge(ctx, w * 0.755, gy, R * 0.82, 'VSI', r => { ticks(ctx, r, 8);
    needle(ctx, r, 0.5 + clamp(p.vspeed * 3.281 * 60, -1500, 1500) / 3000, '#8fd0ff'); });
  gauge(ctx, w * 0.845, gy, R * 0.82, 'RPM', r => { ticks(ctx, r, 8); needle(ctx, r, p.rpm); });
  // Fuel + warning lamps, left of panel
  ctx.fillStyle = '#ffd9a0'; ctx.font = '600 13px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('FUEL', w * 0.055, gy - 26);
  ctx.fillStyle = '#0d141d'; ctx.fillRect(w * 0.055, gy - 16, 150, 14);
  ctx.fillStyle = p.fuel < 18 ? '#ff5544' : '#7fd08a'; ctx.fillRect(w * 0.055 + 2, gy - 14, 146 * p.fuel / 100, 10);
  const lamp = (x, label, on, color) => {
    ctx.fillStyle = on ? color : '#26313e';
    ctx.beginPath(); ctx.arc(x, gy + 26, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#aebac6'; ctx.font = '600 11px system-ui'; ctx.fillText(label, x + 13, gy + 30);
  };
  lamp(w * 0.06, 'STALL', p.stallWarn && !p.onGround, '#ff4444');
  lamp(w * 0.14, 'FLAPS', p.flaps > 0, '#ffb347');
  lamp(w * 0.06 + 0, '', false, '#000');
  ctx.fillStyle = p.damage > 45 ? '#ff7755' : '#aebac6'; ctx.font = '600 12px system-ui';
  ctx.fillText(`AIRFRAME ${Math.max(0, Math.round(100 - p.damage))}%`, w * 0.055, gy + 62);
  // Yoke, moving with the controls
  const yx = w * 0.415 + (input?.roll || 0) * 26, yy = h - 34 - (input?.pitch || 0) * 16;
  ctx.strokeStyle = '#0d141d'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(w * 0.415, h + 8); ctx.lineTo(yx, yy); ctx.stroke();
  ctx.save(); ctx.translate(yx, yy); ctx.rotate((input?.roll || 0) * 0.6);
  ctx.strokeStyle = '#33424f'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(-58, -6); ctx.quadraticCurveTo(0, 18, 58, -6); ctx.stroke();
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(0, 8, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✚', 0, 13);
  ctx.restore();
  // Throttle quadrant right
  ctx.fillStyle = '#0d141d'; ctx.fillRect(w * 0.925, gy - 52, 34, 118);
  ctx.fillStyle = '#5a6a76'; ctx.fillRect(w * 0.925 + 15, gy - 44, 4, 102);
  ctx.fillStyle = '#222'; ctx.beginPath();
  ctx.arc(w * 0.925 + 17, gy + 52 - p.throttle * 96, 15, 0, 7); ctx.fill();
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(w * 0.925 + 17, gy + 52 - p.throttle * 96, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd9a0'; ctx.font = '600 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('THR', w * 0.925 + 17, gy + 84);
}
