// Amber Shoreline Run — game loop and sortie state.
// Menu -> takeoff roll -> rings -> landing -> results, with pause,
// restart, three missions, persistent best scores, and deterministic
// ?shot= scenes the maker uses for screenshots.

import { MISSIONS, SCORE, WORLD } from './config.js';
import { buildRings, buildWorld } from './world.js';
import { landingGrade, newPlane, ringCheck, stepFlight } from './flight.js';
import { drawScene } from './render.js';
import { drawHud, drawMenu, drawPaused, drawResults, formatTime } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();
const world = buildWorld();

let W = 0, H = 0;
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

const best = (() => {
  try { return JSON.parse(localStorage.getItem('amber-shoreline-best') || '{}'); }
  catch { return {}; }
})();

const state = {
  phase: 'menu', selected: 0,
  mission: MISSIONS[0], plane: newPlane(MISSIONS[0]),
  rings: buildRings(MISSIONS[0]), nextRing: 0,
  world, score: 0, elapsed: 0, trail: [],
  message: '', messageUntil: 0, muted: false,
  resultTitle: '', resultLine: '', resultRows: [],
  ringScore: 0, finished: false,
};

function say(text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + seconds;
  status.textContent = text;
}

function startSortie(index) {
  state.selected = index;
  state.mission = MISSIONS[index];
  state.plane = newPlane(state.mission);
  state.rings = buildRings(state.mission);
  state.nextRing = 0;
  state.score = 0;
  state.ringScore = 0;
  state.elapsed = 0;
  state.trail = [];
  state.finished = false;
  state.phase = 'fly';
  say(`${state.mission.name} — full throttle with W`, 3.4);
}

function finishSortie(crashed) {
  if (state.finished) return;
  state.finished = true;
  const p = state.plane;
  const done = state.rings.filter((r) => r.passed).length;
  const grade = landingGrade(p);
  let landingPoints = 0, bonusPoints = 0;
  if (!crashed) {
    landingPoints = SCORE.landing + (grade.greased ? SCORE.greased : 0);
    bonusPoints = Math.round(p.fuel) * SCORE.fuelLeft
      + Math.round(p.hull) * SCORE.hullLeft
      + Math.max(0, Math.round(state.mission.par - state.elapsed)) * SCORE.timeBonus;
    state.score += landingPoints + bonusPoints;
  }
  state.resultTitle = crashed ? 'Down on the coast'
    : done === state.rings.length ? 'Sortie complete' : 'Home again';
  state.resultLine = crashed
    ? 'The club tractor is already on its way. Walk away, fly again.'
    : `${grade.label} on runway 36 — ${done} of ${state.rings.length} rings threaded.`;
  state.resultRows = [
    ['Rings', `${done} / ${state.rings.length}`],
    ['Ring points', state.ringScore.toLocaleString('en-US')],
    ['Landing', crashed ? '—' : landingPoints.toLocaleString('en-US')],
    ['Fuel, hull and time bonus', crashed ? '—' : bonusPoints.toLocaleString('en-US')],
    ['Flight time', `${formatTime(state.elapsed)} (par ${formatTime(state.mission.par)})`],
    ['Fuel / hull left', `${Math.round(p.fuel)}% / ${Math.round(p.hull)}%`],
  ];
  if (!best[state.mission.id] || state.score > best[state.mission.id]) {
    best[state.mission.id] = state.score;
    try { localStorage.setItem('amber-shoreline-best', JSON.stringify(best)); } catch { /* private mode */ }
  }
  state.phase = 'results';
  if (crashed) audio.crash(); else audio.fanfare();
  status.textContent = `${state.resultTitle}. Score ${state.score}.`;
}

const input = createInput(canvas, {
  onKey(code) {
    audio.unlock();
    if (code === 'KeyM') { state.muted = audio.toggleMute(); say(state.muted ? 'Sound off' : 'Sound on', 1.4); }
    if (state.phase === 'menu') {
      if (code === 'Digit1') state.selected = 0;
      if (code === 'Digit2') state.selected = 1;
      if (code === 'Digit3') state.selected = 2;
      if (code === 'ArrowLeft') state.selected = (state.selected + 2) % 3;
      if (code === 'ArrowRight') state.selected = (state.selected + 1) % 3;
      if (code === 'Enter' || code === 'Space') startSortie(state.selected);
      // Keep the menu backdrop flying the selected mission's dusk.
      state.mission = MISSIONS[state.selected];
      state.rings = buildRings(state.mission);
    } else if (state.phase === 'fly') {
      if (code === 'KeyP' || code === 'Escape') state.phase = 'paused';
      if (code === 'KeyR') startSortie(state.selected);
    } else if (state.phase === 'paused') {
      if (code === 'KeyP' || code === 'Enter') state.phase = 'fly';
      if (code === 'KeyR') startSortie(state.selected);
      if (code === 'Escape') state.phase = 'menu';
    } else if (state.phase === 'results') {
      if (code === 'Enter' || code === 'KeyR') startSortie(state.selected);
      if (code === 'Escape') state.phase = 'menu';
    }
  },
  onPointer() {
    audio.unlock();
    if (state.phase === 'menu') startSortie(state.selected);
  },
  onWheel(dir) {
    if (state.phase === 'fly') {
      state.plane.throttle = Math.max(0, Math.min(1, state.plane.throttle - dir * 0.06));
    }
  },
});

// Deterministic scenes for screenshots: ?shot=flight|menu|landing
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  const mission = shot === 'menu' ? MISSIONS[1] : MISSIONS[0];
  startSortie(MISSIONS.indexOf(mission));
  const p = state.plane;
  if (shot === 'menu') {
    state.phase = 'menu'; state.selected = 1; state.mission = MISSIONS[1];
    Object.assign(p, { x: 300, z: 2600, y: 760, heading: 0.12, pitch: 0.04, bank: -0.28,
      speed: 148, throttle: 0.72, airborne: true, fuel: 71 });
    state.rings = buildRings(MISSIONS[1]);
    state.rings[0].passed = true; state.nextRing = 1; state.score = 2430; state.elapsed = 64;
  } else if (shot === 'landing') {
    Object.assign(p, { x: WORLD.runway.x - 850, z: WORLD.runway.z - 3300, y: 620,
      heading: 0.14, pitch: -0.05, bank: 0.06, speed: 96, throttle: 0.3,
      airborne: true, fuel: 38, hull: 94 });
    state.rings.forEach((r) => { r.passed = true; });
    state.nextRing = state.rings.length;
    state.score = 8120; state.elapsed = 141;
    say('Runway 36 in sight — flare gently', 999);
  } else {
    const ring = state.rings[1];
    Object.assign(p, { x: ring.x - 260, z: ring.z - 1500, y: ring.y + 40,
      heading: 0.1, pitch: 0.05, bank: -0.34, speed: 152, throttle: 0.78,
      airborne: true, fuel: 76, hull: 100 });
    state.rings[0].passed = true; state.nextRing = 1;
    state.score = 1480; state.elapsed = 47;
    say('Ring 2 ahead — centre it for the bonus', 999);
  }
  for (let i = 0; i < 26; i++) {
    state.trail.push({ x: p.x - Math.sin(p.heading) * i * 46, y: p.y - i * 2,
      z: p.z - Math.cos(p.heading) * i * 46 });
  }
} else {
  // Menu backdrop: already airborne over the harbour at golden hour.
  Object.assign(state.plane, { x: 200, z: 2400, y: 820, heading: 0.08, pitch: 0.03,
    bank: -0.22, speed: 146, throttle: 0.7, airborne: true, fuel: 82 });
  state.rings[0].passed = true;
  state.nextRing = 1;
  state.score = 1250;
  state.elapsed = 38;
}

let last = performance.now();
let warnClock = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  const p = state.plane;

  if (state.phase === 'fly' && !shot) {
    state.elapsed += dt;
    const events = [];
    stepFlight(p, input.sample(), state.mission, dt, events);
    for (const e of events) {
      if (e === 'liftoff') say('Airborne — climb to the first ring');
      if (e === 'stall') { say('Stall! Nose down'); audio.warn(); }
      if (e === 'lowfuel') { say('Low fuel — plan the glide home'); audio.warn(); }
      if (e === 'flameout') say('Engine out — glide to Amber Field');
      if (e === 'hard') { say('Hard arrival — hull took it'); audio.thump(true); }
      if (e === 'touchdown') audio.thump(false);
      if (e === 'crash') finishSortie(true);
    }
    // Ring threading.
    if (state.nextRing < state.rings.length && p.airborne) {
      const ring = state.rings[state.nextRing];
      const centre = ringCheck(p, ring);
      if (centre !== null) {
        ring.passed = true;
        ring.centre = centre;
        const points = SCORE.ring + Math.round(centre * SCORE.centreBonus);
        state.score += points;
        state.ringScore += points;
        state.nextRing += 1;
        audio.ring(centre);
        say(centre > 0.72 ? `Dead centre! +${points}`
          : state.nextRing >= state.rings.length ? `Last ring +${points} — land on runway 36`
            : `Ring ${state.nextRing} threaded +${points}`);
      } else if (p.z > ring.z + 700 && Math.abs(p.x - ring.x) > ring.r) {
        say('Missed that ring — it stays lit behind you', 2);
        // Nudge the missed ring ahead so a sortie can always be finished.
        ring.z = p.z + 2600;
        ring.x = p.x + Math.sin(p.heading) * 900;
      }
    }
    // Sortie ends once rolling slowly after a touchdown that followed flight.
    if (!p.airborne && p.touchdown && p.speed < 14 && state.elapsed > 12) {
      finishSortie(false);
    }
    if (p.airborne && p.speed > 90) {
      state.trail.unshift({ x: p.x, y: p.y, z: p.z });
      if (state.trail.length > 30) state.trail.pop();
    } else if (state.trail.length) state.trail.pop();
    warnClock -= dt;
    if (p.stall > 0.55 && warnClock <= 0) { audio.warn(); warnClock = 0.7; }
  }

  if (state.phase === 'menu') {
    // Slow scenic bank behind the menu cards.
    p.heading = 0.08 + Math.sin(time * 0.07) * 0.16;
    p.bank = -0.22 + Math.sin(time * 0.07 + 1) * 0.1;
    p.prop += dt * 30;
  }

  audio.engine(p.throttle, p.speed, state.phase === 'fly');
  drawScene(ctx, W, H, state, time);
  if (state.phase === 'menu') drawMenu(ctx, W, H, state.selected, best);
  else {
    drawHud(ctx, W, H, state, time);
    if (state.phase === 'paused') drawPaused(ctx, W, H);
    if (state.phase === 'results') drawResults(ctx, W, H, state);
  }
}
requestAnimationFrame(frame);
