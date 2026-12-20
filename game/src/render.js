// Chase-view renderer: a hand-rolled perspective projection over the
// coast. Everything is drawn with canvas paths — sunset sky, sea glitter,
// patchwork fields, lighthouse, turbines, harbour boats, glowing rings,
// the runway with its approach lights, and the aircraft itself banking
// in frame with a blurred propeller and wingtip trails.

import { WORLD } from './config.js';
import { coastXAt, groundHeightAt } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

function mix(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}

export function makeCamera(plane, w, h) {
  const focal = h * 0.92;
  const horizon = h * 0.46 + plane.pitch * h * 0.55;
  const sin = Math.sin(plane.heading), cos = Math.cos(plane.heading);
  return {
    horizon, focal,
    project(x, y, z) {
      const dx = x - plane.x, dz = z - plane.z;
      const fwd = dx * sin + dz * cos;
      const right = dx * cos - dz * sin;
      if (fwd < 40) return null;
      return {
        x: w / 2 + (right / fwd) * focal,
        y: horizon - ((y - plane.y) / fwd) * focal,
        fwd, scale: focal / fwd,
      };
    },
  };
}

function poly(ctx, pts, fill) {
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, w, h, dusk, horizon, time, heading) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  g.addColorStop(0, mix('#2e4a7a', '#101a38', dusk));
  g.addColorStop(0.45, mix('#7a6aa8', '#3a3560', dusk));
  g.addColorStop(0.78, mix('#e88a5a', '#b3543e', dusk));
  g.addColorStop(1, mix('#ffc978', '#e07a4a', dusk));
  ctx.fillStyle = g;
  ctx.fillRect(-w * 0.3, -h * 0.3, w * 1.6, horizon + h * 0.32);

  // Sun low over the sea, west being to the left of a northbound pilot.
  const sunBearing = -Math.PI / 2 - heading;
  const sunX = w / 2 + Math.sin(sunBearing) * w * 0.85;
  const sunY = horizon - h * (0.16 - dusk * 0.09);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.55);
  glow.addColorStop(0, 'rgba(255,214,140,0.95)');
  glow.addColorStop(0.18, 'rgba(255,160,90,0.45)');
  glow.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - h * 0.6, sunY - h * 0.6, h * 1.2, h * 1.2);
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.045, 0, 6.29);
  ctx.fillStyle = '#ffe9b8';
  ctx.fill();

  if (dusk > 0.45) {
    ctx.fillStyle = `rgba(255,255,255,${(dusk - 0.45) * 1.1})`;
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3) % w), sy = ((i * 97.7) % (horizon * 0.62));
      const tw = 0.6 + 0.4 * Math.sin(time * 2 + i);
      ctx.globalAlpha = tw;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }
}

function drawGround(ctx, w, h, cam, state) {
  const { plane, mission } = state;
  const g = ctx.createLinearGradient(0, cam.horizon, 0, h);
  g.addColorStop(0, mix('#8a9455', '#4a4a3a', mission.dusk));
  g.addColorStop(1, mix('#5d7038', '#2e3626', mission.dusk));
  ctx.fillStyle = g;
  ctx.fillRect(-w * 0.3, cam.horizon, w * 1.6, h - cam.horizon + h * 0.3);

  // Sea: everything west of the shoreline polyline.
  const shore = [], far = [];
  for (let dz = 350; dz <= 17000; dz += 650) {
    const z = plane.z + dz;
    const p = cam.project(coastXAt(z), 0, z);
    const f = cam.project(coastXAt(z) - 9000, 0, z);
    if (p && f) { shore.push(p); far.push(f); }
  }
  if (shore.length > 1 && far.every(Boolean)) {
    poly(ctx, [...shore, ...far.reverse()],
      mix('#2e6d8f', '#1c3350', mission.dusk));
    // Sun glitter path on the water.
    ctx.strokeStyle = `rgba(255,190,110,${0.5 - mission.dusk * 0.25})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 46; i++) {
      const z = plane.z + 500 + ((i * 613) % 12000);
      const x = coastXAt(z) - 900 - ((i * 389) % 4200);
      const p = cam.project(x, 2, z);
      if (!p) continue;
      const len = clamp(90 * p.scale, 3, 70);
      ctx.beginPath(); ctx.moveTo(p.x - len / 2, p.y); ctx.lineTo(p.x + len / 2, p.y); ctx.stroke();
    }
    // Foam edge along the sand.
    ctx.strokeStyle = 'rgba(255,240,210,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    shore.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }

  // Patchwork fields, far to near so nearer paint over farther.
  const fields = [...state.world.fields]
    .map((f) => ({ f, p: cam.project(f.x, groundHeightAt(f.x, f.z), f.z) }))
    .filter((o) => o.p && o.p.fwd < 15000)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { f } of fields) {
    const y = groundHeightAt(f.x, f.z);
    const corners = [
      cam.project(f.x - f.w / 2, y, f.z - f.d / 2), cam.project(f.x + f.w / 2, y, f.z - f.d / 2),
      cam.project(f.x + f.w / 2, y, f.z + f.d / 2), cam.project(f.x - f.w / 2, y, f.z + f.d / 2),
    ];
    poly(ctx, corners, f.hue);
    if (corners.every(Boolean) && corners[2].y - corners[1].y > 26) {
      ctx.strokeStyle = 'rgba(60,70,30,0.35)';
      ctx.lineWidth = 1;
      for (let r = 1; r < f.rows; r++) {
        const t = r / f.rows;
        ctx.beginPath();
        ctx.moveTo(lerp(corners[0].x, corners[3].x, t), lerp(corners[0].y, corners[3].y, t));
        ctx.lineTo(lerp(corners[1].x, corners[2].x, t), lerp(corners[1].y, corners[2].y, t));
        ctx.stroke();
      }
    }
  }
}

function drawLandmarks(ctx, cam, state, time) {
  const { world, mission } = state;
  const items = [];
  const add = (x, y, z, draw) => {
    const p = cam.project(x, y, z);
    if (p && p.fwd < 14000) items.push({ p, draw });
  };

  for (const b of world.boats) add(b.x, 0, b.z, (p) => {
    const s = clamp(120 * p.scale, 2, 46);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - s * b.wake, p.y + s * 0.22);
    ctx.lineTo(p.x + s * b.wake, p.y + s * 0.22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath(); ctx.moveTo(p.x - s * 0.5, p.y); ctx.lineTo(p.x + s * 0.5, p.y);
    ctx.lineTo(p.x + s * 0.28, p.y - s * 0.3); ctx.lineTo(p.x - s * 0.28, p.y - s * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c84f3d';
    ctx.fillRect(p.x - s * 0.08, p.y - s * 0.85, s * 0.16, s * 0.55);
  });

  for (const hs of world.houses) add(hs.x, groundHeightAt(hs.x, hs.z), hs.z, (p) => {
    const s = clamp(hs.s * p.scale, 1.5, 60);
    ctx.fillStyle = mix('#e8dcc4', '#8a7a66', mission.dusk);
    ctx.fillRect(p.x - s / 2, p.y - s * 0.62, s, s * 0.62);
    ctx.fillStyle = '#9a4a38';
    ctx.beginPath(); ctx.moveTo(p.x - s * 0.62, p.y - s * 0.62); ctx.lineTo(p.x, p.y - s * 1.05);
    ctx.lineTo(p.x + s * 0.62, p.y - s * 0.62); ctx.closePath(); ctx.fill();
    if (hs.lit && s > 7) {
      ctx.fillStyle = '#ffd977';
      ctx.fillRect(p.x - s * 0.28, p.y - s * 0.42, s * 0.18, s * 0.2);
      ctx.fillRect(p.x + s * 0.12, p.y - s * 0.42, s * 0.18, s * 0.2);
    }
  });

  for (const t of world.turbines) {
    const gy = groundHeightAt(t.x, t.z);
    add(t.x, gy, t.z, (p) => {
      const top = cam.project(t.x, gy + 330, t.z);
      if (!top) return;
      ctx.strokeStyle = '#e9edf2'; ctx.lineWidth = clamp(9 * p.scale, 1, 6);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      const blade = clamp(150 * p.scale, 3, 90);
      ctx.lineWidth = clamp(5 * p.scale, 1, 4);
      for (let i = 0; i < 3; i++) {
        const a = time * 1.7 + t.phase + (i * 6.28) / 3;
        ctx.beginPath(); ctx.moveTo(top.x, top.y);
        ctx.lineTo(top.x + Math.cos(a) * blade, top.y + Math.sin(a) * blade); ctx.stroke();
      }
    });
  }

  const lh = world.lighthouse;
  add(lh.x, 0, lh.z, (p) => {
    const top = cam.project(lh.x, 300, lh.z);
    if (!top) return;
    const bw = clamp(64 * p.scale, 2, 44), tw = bw * 0.55;
    for (let i = 0; i < 4; i++) {
      const y0 = lerp(p.y, top.y, i / 4), y1 = lerp(p.y, top.y, (i + 1) / 4);
      const w0 = lerp(bw, tw, i / 4) / 2, w1 = lerp(bw, tw, (i + 1) / 4) / 2;
      poly(ctx, [{ x: p.x - w0, y: y0 }, { x: p.x + w0, y: y0 },
        { x: top.x + w1, y: y1 }, { x: top.x - w1, y: y1 }],
        i % 2 ? '#f4efe2' : '#c8402f');
    }
    ctx.fillStyle = '#2c3440';
    ctx.fillRect(top.x - tw / 2, top.y - bw * 0.34, tw, bw * 0.34);
    const beamA = time * 0.55;
    const beam = ctx.createRadialGradient(top.x, top.y - bw * 0.17, 2, top.x, top.y - bw * 0.17, bw * 9);
    beam.addColorStop(0, `rgba(255,240,180,${0.35 + mission.dusk * 0.4})`);
    beam.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - bw * 0.17);
    ctx.lineTo(top.x + Math.cos(beamA) * bw * 9, top.y - bw * 0.17 + Math.sin(beamA) * bw * 1.6);
    ctx.lineTo(top.x + Math.cos(beamA) * bw * 9, top.y - bw * 0.17 + Math.sin(beamA) * bw * 1.6 + bw * 1.1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(top.x, top.y - bw * 0.17, Math.max(2, bw * 0.16), 0, 6.29); ctx.fill();
  });

  items.sort((a, b) => b.p.fwd - a.p.fwd).forEach((o) => o.draw(o.p));
}

function drawRunway(ctx, cam, state, time) {
  const r = WORLD.runway;
  const c = [
    cam.project(r.x - r.width / 2, 4, r.z - r.length / 2),
    cam.project(r.x + r.width / 2, 4, r.z - r.length / 2),
    cam.project(r.x + r.width / 2, 4, r.z + r.length / 2),
    cam.project(r.x - r.width / 2, 4, r.z + r.length / 2),
  ];
  poly(ctx, c, '#3c4148');
  if (!c.every(Boolean)) return;
  // Threshold piano keys and centreline dashes.
  ctx.fillStyle = '#f4f6f8';
  for (let i = 0; i < 6; i++) {
    const t0 = 0.08 + i * 0.15;
    const a = { x: lerp(c[0].x, c[1].x, t0), y: lerp(c[0].y, c[1].y, t0) };
    const b = { x: lerp(c[0].x, c[1].x, t0 + 0.07), y: lerp(c[0].y, c[1].y, t0 + 0.07) };
    const depth = clamp(150 * cam.focal / Math.max(200, (r.z - state.plane.z)), 2, 60);
    poly(ctx, [a, b, { x: b.x, y: b.y - depth }, { x: a.x, y: a.y - depth }], '#f4f6f8');
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.setLineDash([14, 18]);
  ctx.lineWidth = clamp(6 * cam.focal / Math.max(300, Math.abs(r.z - state.plane.z)), 1, 7);
  ctx.beginPath();
  ctx.moveTo((c[0].x + c[1].x) / 2, (c[0].y + c[1].y) / 2);
  ctx.lineTo((c[2].x + c[3].x) / 2, (c[2].y + c[3].y) / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Edge and approach lights, brighter as dusk deepens.
  const lit = 0.45 + state.mission.dusk * 0.55;
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, z = r.z - r.length / 2 + t * r.length;
    for (const side of [-1, 1]) {
      const p = cam.project(r.x + side * (r.width / 2 + 26), 10, z);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,214,120,${lit})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(7 * p.scale, 1, 5), 0, 6.29); ctx.fill();
    }
  }
  for (let i = 1; i <= 5; i++) {
    const p = cam.project(r.x, 12, r.z - r.length / 2 - i * 260);
    if (!p) continue;
    const chase = (Math.floor(time * 3) + i) % 5 === 0;
    ctx.fillStyle = chase ? '#ffffff' : `rgba(255,230,160,${lit})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(9 * p.scale, 1.2, 6), 0, 6.29); ctx.fill();
  }
  const num = cam.project(r.x, 6, r.z - r.length / 2 + 420);
  if (num && num.fwd < 6000) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `700 ${clamp(150 * num.scale, 8, 74)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('36', num.x, num.y);
  }
}

function drawRings(ctx, cam, state, time) {
  const rings = state.rings
    .map((ring, i) => ({ ring, i, p: cam.project(ring.x, ring.y, ring.z) }))
    .filter((o) => o.p)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { ring, i, p } of rings) {
    if (ring.passed) continue; // threaded rings retire from the sky
    const radius = ring.r * p.scale;
    if (radius < 3) continue;
    const isNext = i === state.nextRing;
    const colour = ring.passed ? 'rgba(110,230,160,0.35)'
      : isNext ? '#ffd24a' : 'rgba(90,220,230,0.75)';
    ctx.save();
    ctx.shadowColor = colour;
    ctx.shadowBlur = isNext ? 26 : 10;
    ctx.strokeStyle = colour;
    ctx.lineWidth = clamp(radius * 0.055, 2, 13);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius, radius * 0.96, 0, 0, 6.29);
    ctx.stroke();
    if (isNext) {
      const pulse = radius * (1.08 + 0.05 * Math.sin(time * 4));
      ctx.globalAlpha = 0.4;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, pulse, pulse * 0.96, 0, 0, 6.29); ctx.stroke();
      ctx.globalAlpha = 1;
      // Chevrons pointing through the hoop.
      ctx.fillStyle = '#ffd24a';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(p.x + s * radius * 1.22, p.y - radius * 0.16);
        ctx.lineTo(p.x + s * radius * 1.38, p.y);
        ctx.lineTo(p.x + s * radius * 1.22, p.y + radius * 0.16);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawClouds(ctx, cam, state, time) {
  for (const c of state.world.clouds) {
    const x = c.x + ((time * c.drift) % 900);
    const p = cam.project(x, c.y, c.z);
    if (!p || p.fwd > 16000) continue;
    const s = clamp(c.s * p.scale, 8, 210);
    ctx.fillStyle = `rgba(255,${Math.round(lerp(226, 170, state.mission.dusk))},200,0.34)`;
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.45, 0.08, 0.36], [0.45, 0.06, 0.4], [0.1, -0.14, 0.34]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * s * 0.42, 0, 0, 6.29);
      ctx.fill();
    }
  }
}

function drawTrail(ctx, cam, state) {
  if (state.trail.length < 2) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2.5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    let started = false;
    for (const t of state.trail) {
      const p = cam.project(t.x + side * 95 * Math.cos(state.plane.heading),
        t.y, t.z - side * 95 * Math.sin(state.plane.heading));
      if (!p) continue;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
}

export function drawPlane(ctx, w, h, state, time) {
  const p = state.plane;
  const cx = w / 2, cy = h * 0.63 - p.pitch * h * 0.1;
  const s = Math.min(w, h) / 900;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.82);
  ctx.scale(s, s);

  // Propeller disc, blurred by speed.
  ctx.save();
  ctx.translate(0, -6);
  ctx.fillStyle = `rgba(30,34,44,${0.1 + p.throttle * 0.13})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 118, 118, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(240,244,250,0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = p.prop + (i * 6.28) / 3;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 112, Math.sin(a) * 112); ctx.stroke();
  }
  ctx.restore();

  // Wings with amber tips, slight dihedral.
  const wing = (side) => {
    const g = ctx.createLinearGradient(0, 0, side * 330, 0);
    g.addColorStop(0, '#e8ecf2'); g.addColorStop(0.78, '#cfd8e4'); g.addColorStop(1, '#f59a3c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(side * 26, -16);
    ctx.lineTo(side * 332, 26);
    ctx.lineTo(side * 338, 48);
    ctx.lineTo(side * 40, 34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,52,72,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    // Aileron hinge line.
    ctx.beginPath(); ctx.moveTo(side * 180, 12); ctx.lineTo(side * 322, 40); ctx.stroke();
  };
  wing(-1); wing(1);

  // Tailplane and fin.
  ctx.fillStyle = '#d7dfea';
  ctx.beginPath();
  ctx.moveTo(-118, 118); ctx.lineTo(118, 118); ctx.lineTo(96, 138); ctx.lineTo(-96, 138);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f59a3c';
  ctx.beginPath();
  ctx.moveTo(-7, 96); ctx.lineTo(7, 96); ctx.lineTo(5, 34); ctx.lineTo(-5, 34);
  ctx.closePath(); ctx.fill();

  // Fuselage, tapered toward the tail, warm white over amber cheatline.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#b9c4d4'); body.addColorStop(0.5, '#f6f1e6'); body.addColorStop(1, '#aebacd');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.bezierCurveTo(40, -66, 48, -18, 40, 42);
  ctx.bezierCurveTo(34, 92, 18, 128, 0, 140);
  ctx.bezierCurveTo(-18, 128, -34, 92, -40, 42);
  ctx.bezierCurveTo(-48, -18, -40, -66, 0, -72);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,52,72,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f59a3c';
  ctx.beginPath();
  ctx.moveTo(-41, 26); ctx.quadraticCurveTo(0, 40, 41, 26);
  ctx.lineTo(38, 44); ctx.quadraticCurveTo(0, 58, -38, 44);
  ctx.closePath(); ctx.fill();

  // Canopy glass with a sunset glint.
  const glass = ctx.createLinearGradient(0, -58, 0, 6);
  glass.addColorStop(0, '#ffe0ae'); glass.addColorStop(0.45, '#7fb2d9'); glass.addColorStop(1, '#2e4a6e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.bezierCurveTo(27, -54, 31, -16, 24, 8);
  ctx.quadraticCurveTo(0, 18, -24, 8);
  ctx.bezierCurveTo(-31, -16, -27, -54, 0, -58);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-11, -34, 6, 17, 0.35, 0, 6.29); ctx.fill();

  // Spinner and exhausts.
  ctx.fillStyle = '#39445a';
  ctx.beginPath(); ctx.ellipse(0, -68, 13, 17, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath(); ctx.arc(0, -74, 5, 0, 6.29); ctx.fill();

  // Gear shows when slow or low; nav lights blink red/green, strobe white.
  if (p.speed < 120 || p.y < 420) {
    ctx.strokeStyle = '#39445a'; ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 30, 58); ctx.lineTo(side * 52, 104); ctx.stroke();
      ctx.fillStyle = '#22262e';
      ctx.beginPath(); ctx.ellipse(side * 54, 112, 11, 15, 0, 0, 6.29); ctx.fill();
    }
  }
  const blink = Math.sin(time * 5.2) > 0.55;
  ctx.fillStyle = '#ff4a3d';
  ctx.beginPath(); ctx.arc(-336, 40, blink ? 7 : 4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#3dff7a';
  ctx.beginPath(); ctx.arc(336, 40, blink ? 7 : 4, 0, 6.29); ctx.fill();
  if (blink) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(0, 140, 6, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

export function drawScene(ctx, w, h, state, time) {
  const { plane, mission } = state;
  const cam = makeCamera(plane, w, h);
  ctx.save();
  // The world rolls gently against the bank; the HUD stays level.
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-plane.bank * 0.42);
  ctx.translate(-w / 2, -h / 2);
  if (plane.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 14 * plane.shake,
      (Math.random() - 0.5) * 10 * plane.shake);
  }
  drawSky(ctx, w, h, mission.dusk, cam.horizon, time, plane.heading);
  drawGround(ctx, w, h, cam, state);
  drawRunway(ctx, cam, state, time);
  drawLandmarks(ctx, cam, state, time);
  drawRings(ctx, cam, state, time);
  drawTrail(ctx, cam, state);
  drawClouds(ctx, cam, state, time);
  ctx.restore();
  drawPlane(ctx, w, h, state, time);
  // Dusk vignette to seat the instruments.
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  v.addColorStop(0, 'rgba(10,14,30,0)');
  v.addColorStop(1, `rgba(10,14,30,${0.22 + mission.dusk * 0.2})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  return cam;
}
