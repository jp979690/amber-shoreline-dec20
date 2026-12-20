// Instruments and screens: altitude, speed and heading readouts with a
// compass tape, artificial horizon, fuel and hull bars, throttle, a
// next-ring guide, a small coast map, plus the menu and results cards.

import { KEYS_HELP, MISSIONS, WORLD } from './config.js';
import { coastXAt } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(12,18,34,0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,130,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function gauge(ctx, x, y, label, value, unit, warn) {
  panel(ctx, x, y, 132, 64);
  ctx.fillStyle = 'rgba(255,220,170,0.85)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 12, y + 20);
  ctx.fillStyle = warn ? '#ff7a5c' : '#ffffff';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(value, x + 12, y + 52);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  const vw = ctx.measureText(value).width;
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(unit, x + 18 + ctx.measureText(value).width, y + 52);
  void vw;
}

function bar(ctx, x, y, w, label, frac, colour, warnAt) {
  ctx.fillStyle = 'rgba(255,220,170,0.9)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 10, 5); ctx.fill();
  ctx.fillStyle = frac < warnAt ? '#ff6a4d' : colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, w * clamp(frac, 0, 1)), 10, 5); ctx.fill();
}

function compass(ctx, w, headingDeg) {
  const cw = 340, x = w / 2 - cw / 2, y = 16;
  panel(ctx, x, y, cw, 44);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, cw - 8, 36, 8); ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(headingDeg / 15) * 15 + d) % 360 + 360) % 360;
    const px = w / 2 + (d - (headingDeg % 15)) * 2.6;
    ctx.fillStyle = names[deg] ? '#ffd24a' : 'rgba(255,255,255,0.75)';
    ctx.font = names[deg] ? '700 16px system-ui, sans-serif' : '600 11px system-ui, sans-serif';
    ctx.fillText(names[deg] || String(deg).padStart(3, '0'), px, y + 29);
    ctx.fillRect(px - 0.5, y + 34, 1, 6);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, y + 44); ctx.lineTo(w / 2 + 7, y + 44); ctx.lineTo(w / 2, y + 54);
  ctx.closePath(); ctx.fill();
}

function horizonBall(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.bank);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#6fa8d8';
  ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.5;
  for (const a of [-0.3, -0.15, 0.15, 0.3]) {
    const yy = pitchPx + a * r * 1.5;
    ctx.beginPath(); ctx.moveTo(-r * 0.34, yy); ctx.lineTo(r * 0.34, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,205,130,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = '#ffd24a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x, y + r * 0.14);
  ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.62, y);
  ctx.stroke();
}

function miniMap(ctx, x, y, size, state) {
  panel(ctx, x, y, size, size);
  const sx = (wx) => x + ((wx + 6500) / 15000) * size;
  const sz = (wz) => y + size - ((wz + 2500) / 17500) * size;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 9); ctx.clip();
  ctx.fillStyle = 'rgba(46,109,143,0.85)';
  ctx.fillRect(x, y, size, size);
  ctx.beginPath();
  for (let z = -2500; z <= 15000; z += 700) {
    const px = sx(coastXAt(z)), py = sz(z);
    if (z === -2500) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.lineTo(x + size, y); ctx.lineTo(x + size, y + size); ctx.closePath();
  ctx.fillStyle = 'rgba(125,143,63,0.9)';
  ctx.fill();
  // Runway strip.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx(WORLD.runway.x), sz(WORLD.runway.z - WORLD.runway.length / 2));
  ctx.lineTo(sx(WORLD.runway.x), sz(WORLD.runway.z + WORLD.runway.length / 2));
  ctx.stroke();
  state.rings.forEach((ring, i) => {
    ctx.fillStyle = ring.passed ? '#6ee6a0' : i === state.nextRing ? '#ffd24a' : 'rgba(120,225,235,0.9)';
    ctx.beginPath(); ctx.arc(sx(ring.x), sz(ring.z), i === state.nextRing ? 5 : 3.5, 0, 6.29); ctx.fill();
  });
  const px = sx(state.plane.x), py = sz(state.plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,220,170,0.9)';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('AMBER COAST', x + 10, y + 16);
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawHud(ctx, w, h, state, time) {
  const p = state.plane;
  const headingDeg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
  compass(ctx, w, headingDeg);

  gauge(ctx, 18, 18, 'ALTITUDE', String(Math.max(0, Math.round(p.y))), 'ft', p.y < 160 && p.airborne);
  gauge(ctx, 18, 94, 'AIRSPEED', String(Math.round(p.speed)), 'kt', p.stall > 0.5);
  gauge(ctx, 18, 170, 'HEADING', String(Math.round(headingDeg)).padStart(3, '0') + '°', '', false);
  horizonBall(ctx, 84, 306, 52, p);

  // Right stack: mission, score, clock, then fuel / hull / throttle.
  panel(ctx, w - 238, 18, 220, 92);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(state.mission.name.toUpperCase(), w - 222, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(state.score.toLocaleString('en-US'), w - 222, 76);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  const done = state.rings.filter((r) => r.passed).length;
  ctx.fillText(`Rings ${done}/${state.rings.length}   ${formatTime(state.elapsed)} / par ${formatTime(state.mission.par)}`,
    w - 222, 98);
  panel(ctx, w - 238, 122, 220, 118);
  bar(ctx, w - 222, 152, 188, `FUEL ${Math.round(p.fuel)}%`, p.fuel / 100, '#ffb84d', 0.15);
  bar(ctx, w - 222, 188, 188, `HULL ${Math.round(p.hull)}%`, p.hull / 100, '#6ee6a0', 0.3);
  bar(ctx, w - 222, 224, 188, `THROTTLE ${Math.round(p.throttle * 100)}%`, p.throttle, '#7fc4e8', -1);

  miniMap(ctx, w - 188, h - 188, 170, state);

  // Vertical-speed ribbon beside the altimeter stack.
  const vs = Math.round(p.vspeed);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${vs >= 0 ? '▲' : '▼'} ${Math.abs(vs)} ft/min`, 18, h - 24);
  ctx.fillText(state.muted ? 'M — sound off' : 'W/S throttle · ←→ bank · ↑↓ pitch · P pause', 18, h - 44);

  // Next-ring guide: bearing arrow and distance under the compass.
  const target = state.nextRing < state.rings.length
    ? state.rings[state.nextRing]
    : { x: WORLD.runway.x, y: 300, z: WORLD.runway.z - WORLD.runway.length / 2 };
  const dx = target.x - p.x, dz = target.z - p.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, dz);
  let rel = bearing - p.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const label = state.nextRing < state.rings.length
    ? `RING ${state.nextRing + 1} · ${Math.round(dist)} m · ${Math.round(target.y)} ft`
    : `RUNWAY 36 · ${Math.round(dist)} m`;
  panel(ctx, w / 2 - 150, 76, 300, 40);
  ctx.save();
  ctx.translate(w / 2 - 122, 96);
  ctx.rotate(rel);
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 3); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, w / 2 + 14, 102);

  // Centre messages and warnings.
  if (state.message && time < state.messageUntil) {
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,14,28,0.45)';
    const tw = ctx.measureText(state.message).width;
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 22, h * 0.24, tw + 44, 52, 14); ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(state.message, w / 2, h * 0.24 + 36);
  }
  const warnings = [];
  if (p.stall > 0.55 && p.airborne) warnings.push('STALL — nose down, add power');
  if (p.fuel <= 0) warnings.push('ENGINE OUT — glide to the field');
  else if (p.fuel < 15) warnings.push('LOW FUEL');
  if (p.hull < 35) warnings.push('HULL CRITICAL');
  if (!p.airborne && state.phase === 'fly' && p.speed < 4 && state.elapsed > 2) {
    warnings.push('Full throttle with W, rotate at 90 kt with ↑');
  }
  warnings.forEach((text, i) => {
    if (Math.sin(time * 6) < -0.2 && i === 0) return;
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a66';
    ctx.fillText(text, w / 2, h * 0.36 + i * 28);
  });
}

export function drawMenu(ctx, w, h, selected, best) {
  ctx.fillStyle = 'rgba(8,12,26,0.42)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('A M B E R   F I E L D   F L Y I N G   C L U B', w / 2, h * 0.13);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('Amber Shoreline Run', w / 2, h * 0.13 + 66);
  ctx.font = '500 19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText('Thread the harbour rings over a sunset coast, mind the tank, and grease the landing home.',
    w / 2, h * 0.13 + 102);

  const cardW = Math.min(330, w / 3 - 36), cardH = 196;
  const startX = w / 2 - (cardW * 3 + 48) / 2, y = h * 0.42;
  MISSIONS.forEach((m, i) => {
    const x = startX + i * (cardW + 24);
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 16);
    ctx.fillStyle = i === selected ? 'rgba(255,170,70,0.24)' : 'rgba(12,18,34,0.66)';
    ctx.fill();
    ctx.strokeStyle = i === selected ? '#ffd24a' : 'rgba(255,205,130,0.35)';
    ctx.lineWidth = i === selected ? 3 : 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd24a';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(`MISSION ${i + 1} — PRESS ${i + 1}`, x + 20, y + 34);
    ctx.fillStyle = '#ffffff';
    let titleSize = 23;
    ctx.font = `700 ${titleSize}px system-ui, sans-serif`;
    while (ctx.measureText(m.name).width > cardW - 40 && titleSize > 15) {
      titleSize -= 1;
      ctx.font = `700 ${titleSize}px system-ui, sans-serif`;
    }
    ctx.fillText(m.name, x + 20, y + 66);
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    wrapText(ctx, m.brief, x + 20, y + 94, cardW - 40, 21);
    ctx.fillStyle = 'rgba(255,220,170,0.95)';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`${m.rings} rings · fuel ${m.fuel}% · wind ${m.wind} kt · par ${formatTime(m.par)}`,
      x + 20, y + cardH - 20);
    if (best[m.id]) {
      ctx.fillStyle = '#6ee6a0';
      ctx.fillText(`Best ${best[m.id].toLocaleString('en-US')}`, x + 20, y + cardH - 44);
    }
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to take off', w / 2, y + cardH + 52);
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  const help = KEYS_HELP.map(([k, v]) => `${k} ${v}`).join('   ·   ');
  wrapText(ctx, help, w / 2, y + cardH + 86, Math.min(980, w - 80), 22, true);
}

function wrapText(ctx, text, x, y, maxW, lineH, centred = false) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      ctx.fillText(line, centred ? x : x, yy);
      line = word; yy += lineH;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

export function drawResults(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(8,12,26,0.5)';
  ctx.fillRect(0, 0, w, h);
  const cardW = 520, cardH = 430, x = w / 2 - cardW / 2, y = h / 2 - cardH / 2;
  panel(ctx, x, y, cardW, cardH, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.plane.crashed ? '#ff8a66' : '#6ee6a0';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(state.resultTitle, w / 2, y + 66);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText(state.resultLine, w / 2, y + 98);
  ctx.textAlign = 'left';
  ctx.font = '600 17px system-ui, sans-serif';
  let yy = y + 148;
  for (const [label, value] of state.resultRows) {
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillText(label, x + 52, yy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(value, x + cardW - 52, yy);
    ctx.textAlign = 'left';
    yy += 34;
  }
  ctx.strokeStyle = 'rgba(255,205,130,0.4)';
  ctx.beginPath(); ctx.moveTo(x + 52, yy - 14); ctx.lineTo(x + cardW - 52, yy - 14); ctx.stroke();
  ctx.fillStyle = '#ffd24a';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('SCORE', x + 52, yy + 26);
  ctx.textAlign = 'right';
  ctx.fillText(state.score.toLocaleString('en-US'), x + cardW - 52, yy + 26);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('ENTER — fly again      ESC — mission menu', w / 2, y + cardH - 30);
}

export function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(8,12,26,0.45)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('Paused', w / 2, h / 2);
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('P or ENTER to resume · R to restart · ESC for the menu', w / 2, h / 2 + 40);
}
