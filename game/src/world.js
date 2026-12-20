// The coast itself: a seeded, deterministic shoreline so every sortie
// flies over the same recognisable place — harbour, lighthouse point,
// cliff fields, wind turbines on the ridge, and Amber Field inland.

import { WORLD } from './config.js';

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function coastXAt(z) {
  // The shoreline meanders: bays and headlands from layered sines.
  return WORLD.coastX + Math.sin(z * 0.00042) * 620 + Math.sin(z * 0.00131 + 1.7) * 260;
}

export function groundHeightAt(x, z) {
  const inland = Math.max(0, x - coastXAt(z));
  const ridge = Math.min(1, inland / 5200);
  const hills = Math.sin(z * 0.0009 + x * 0.0004) * 90 + Math.sin(x * 0.0016) * 60;
  const field = Math.exp(-(((x - WORLD.runway.x) / 1500) ** 2 + ((z - WORLD.runway.z) / 2400) ** 2));
  return Math.max(0, (ridge * ridge * 640 + hills * ridge) * (1 - field));
}

export function buildWorld() {
  const rnd = mulberry(20261220);
  const fields = [];
  for (let i = 0; i < 90; i++) {
    const z = -2000 + rnd() * 17000;
    const x = coastXAt(z) + 500 + rnd() * 6500;
    fields.push({
      x, z, w: 700 + rnd() * 1300, d: 600 + rnd() * 1100,
      hue: ['#7d8f3f', '#98a34a', '#b39a4e', '#6d8448', '#a8ad55', '#8a7a45'][i % 6],
      rows: 3 + Math.floor(rnd() * 5),
    });
  }
  const turbines = [];
  for (let i = 0; i < 9; i++) {
    const z = 800 + i * 1500 + rnd() * 500;
    turbines.push({ x: coastXAt(z) + 4300 + rnd() * 900, z, phase: rnd() * 6.28 });
  }
  const houses = [];
  for (let i = 0; i < 46; i++) {
    const z = 500 + rnd() * 7000;
    houses.push({ x: coastXAt(z) + 420 + rnd() * 1100, z, s: 46 + rnd() * 50, lit: rnd() > 0.35 });
  }
  const boats = [];
  for (let i = 0; i < 14; i++) {
    const z = rnd() * 14000 - 1000;
    boats.push({ x: coastXAt(z) - 700 - rnd() * 2600, z, heading: rnd() * 6.28, wake: 0.4 + rnd() });
  }
  const clouds = [];
  for (let i = 0; i < 42; i++) {
    clouds.push({
      x: -7000 + rnd() * 15000, z: -3000 + rnd() * 19000,
      y: 1750 + rnd() * 1050, s: 340 + rnd() * 620, drift: 2 + rnd() * 5,
    });
  }
  return {
    fields, turbines, houses, boats, clouds,
    lighthouse: { x: coastXAt(3600) - 240, z: 3600 },
    harbour: { x: coastXAt(1400) + 260, z: 1400 },
  };
}

export function buildRings(mission) {
  const rnd = mulberry(977 + mission.rings * 131);
  const rings = [];
  let x = 200, z = 600;
  for (let i = 0; i < mission.rings; i++) {
    z += 1150 + rnd() * 650;
    const targetX = coastXAt(z) + 900 + (rnd() - 0.5) * mission.spread * 2;
    x += Math.max(-1700, Math.min(1700, targetX - x));
    const alt = mission.ringAlt[0] + rnd() * (mission.ringAlt[1] - mission.ringAlt[0]);
    rings.push({ x, y: alt, z, r: mission.ringRadius, passed: false, centre: 0 });
  }
  return rings;
}
