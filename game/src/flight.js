// Flight model: deliberately arcade, but throttle, bank, stall and fuel
// all bite. Speed trades against climb, bank bleeds speed in the turn,
// a slow wing drops the nose, and the tank empties faster at full power.

import { WORLD } from './config.js';
import { groundHeightAt } from './world.js';

export function newPlane(mission) {
  return {
    x: WORLD.runway.x, z: WORLD.runway.z - WORLD.runway.length / 2 + 260,
    y: 26, heading: 0, pitch: 0, bank: 0,
    speed: 0, throttle: 0, vspeed: 0,
    fuel: mission.fuel, hull: 100,
    airborne: false, landed: false, crashed: false,
    stall: 0, shake: 0, prop: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function stepFlight(plane, input, mission, dt, events) {
  const p = plane;
  if (p.crashed) return;
  p.prop += dt * (4 + p.throttle * 46);

  // Throttle: W/S nudge it, digits of travel stay where the pilot left them.
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.7, 0, 1);
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 1.4);

  // Pitch and bank answer the keys (or the mouse) with a little inertia.
  const pitchTarget = input.pitch * 0.42;
  const bankTarget = input.bank * 0.95;
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 3.2);
  p.bank += (bankTarget - p.bank) * Math.min(1, dt * 2.6);

  const ground = groundHeightAt(p.x, p.z) + 24;
  const onRunway = Math.abs(p.x - WORLD.runway.x) < WORLD.runway.width / 2 + 60
    && Math.abs(p.z - WORLD.runway.z) < WORLD.runway.length / 2 + 300;

  // Energy: thrust accelerates, drag and climb bleed, descent gives back.
  const thrust = p.throttle * 34;
  const drag = 0.0016 * p.speed * p.speed + Math.abs(p.bank) * 6;
  const gravityTrade = -Math.sin(p.pitch) * 30;
  p.speed = clamp(p.speed + (thrust - drag + gravityTrade) * dt, 0, WORLD.maxSpeed);
  if (!p.airborne && input.brake) p.speed = Math.max(0, p.speed - 46 * dt);

  // Lift and the stall: below stall speed the wing lets go progressively.
  const lift = clamp((p.speed - WORLD.stallSpeed) / 55, 0, 1);
  p.stall = p.airborne ? clamp(1 - lift, 0, 1) : 0;
  if (p.stall > 0.55 && !p.warnedStall) { events.push('stall'); p.warnedStall = true; }
  if (p.stall < 0.2) p.warnedStall = false;

  const climb = Math.sin(p.pitch) * p.speed * 1.55 * lift
    - p.stall * 260 - (p.fuel <= 0 ? 34 : 0);
  p.vspeed += (climb - p.vspeed) * Math.min(1, dt * 1.8);
  if (p.y > WORLD.ceiling) p.vspeed = Math.min(p.vspeed, 0);

  // Heading follows bank, faster when slow and steep, sluggish on the ground.
  const turnRate = Math.sin(p.bank) * clamp(120 / Math.max(40, p.speed), 0.45, 1.5) * 0.62;
  if (p.airborne) p.heading += turnRate * dt;
  else if (p.speed > 8) p.heading += input.bank * dt * 0.22;

  // Crosswind pushes the airframe sideways, strongest near the cliffs.
  const windPush = mission.wind * (0.6 + 0.4 * Math.sin(p.z * 0.0011));
  const vx = Math.sin(p.heading) * p.speed * 1.72 + windPush * (p.airborne ? 1 : 0.15);
  const vz = Math.cos(p.heading) * p.speed * 1.72;
  p.x += vx * dt;
  p.z += vz * dt;
  p.y += p.vspeed * dt;

  // Fuel burn grows with the square of the throttle setting.
  if (p.fuel > 0) {
    p.fuel = Math.max(0, p.fuel - dt * (0.14 + p.throttle * p.throttle * 0.95));
    if (p.fuel < 15 && !p.warnedFuel) { events.push('lowfuel'); p.warnedFuel = true; }
    if (p.fuel === 0) events.push('flameout');
  }

  // Ground contact: rotate, touch down, or arrive badly.
  if (p.y <= ground) {
    const sink = -p.vspeed;
    if (!p.airborne) {
      p.y = ground; p.vspeed = 0;
      if (p.speed > 88 && p.pitch > 0.1) {
        p.airborne = true; p.y = ground + 6; events.push('liftoff');
      }
    } else if (sink > 330 || Math.abs(p.bank) > 0.62) {
      p.crashed = true; p.hull = Math.max(0, p.hull - 85); p.shake = 1;
      events.push('crash');
    } else {
      p.y = ground;
      const rough = onRunway ? 0 : 14;
      const damage = Math.max(0, sink - 130) * 0.09 + rough;
      if (damage > 2) { p.hull = Math.max(0, p.hull - damage); p.shake = 0.7; events.push('hard'); }
      else events.push('touchdown');
      p.airborne = false;
      p.touchdown = { sink, centre: Math.abs(p.x - WORLD.runway.x), onRunway, speed: p.speed };
      p.vspeed = 0; p.pitch = Math.min(p.pitch, 0.02);
    }
  } else if (p.y > ground + 30) {
    p.airborne = true;
  }
  if (p.hull <= 0 && !p.crashed) { p.crashed = true; events.push('crash'); }
  p.shake = Math.max(0, p.shake - dt * 1.6);
}

export function ringCheck(plane, ring) {
  // A ring counts when the plane crosses its plane inside the hoop.
  const dz = plane.z - ring.z;
  if (Math.abs(dz) > 90) return null;
  const dx = plane.x - ring.x, dy = plane.y - ring.y;
  const dist = Math.hypot(dx, dy);
  if (dist < ring.r) return 1 - dist / ring.r; // 1 = dead centre
  return null;
}

export function landingGrade(plane) {
  const t = plane.touchdown;
  if (!t || !t.onRunway) return { label: 'Off-field arrival', greased: false };
  if (t.sink < 90 && t.centre < 55) return { label: 'Greased it on', greased: true };
  if (t.sink < 170) return { label: 'Firm but fair', greased: false };
  return { label: 'An arrival, technically', greased: false };
}
