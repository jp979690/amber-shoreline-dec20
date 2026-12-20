// Amber Shoreline Run — mission table and tuning constants.
// Three sorties over the same sunset coast, each asking for a different
// kind of flying: a gentle patrol, a low ring slalom, and a dusk mail run
// where fuel discipline decides whether the landing is a formality or a glide.

export const WORLD = {
  coastX: -900,          // shoreline runs roughly north-south at this x
  runway: { x: 1500, z: 9200, heading: 0, length: 2600, width: 190 },
  ceiling: 2600,         // feet, soft ceiling where lift fades
  stallSpeed: 62,        // knots
  maxSpeed: 238,
};

export const MISSIONS = [
  {
    id: 'patrol',
    name: 'First Light Patrol',
    brief: 'Thread 6 harbour rings, then land on runway 36 at Amber Field.',
    rings: 6, ringRadius: 210, fuel: 100, wind: 4, dusk: 0.25,
    par: 150, ringAlt: [520, 980], spread: 1500,
  },
  {
    id: 'slalom',
    name: 'Amber Slalom',
    brief: '8 low rings along the cliffs. Crosswind off the sea, hull on the line.',
    rings: 8, ringRadius: 165, fuel: 88, wind: 11, dusk: 0.55,
    par: 175, ringAlt: [300, 720], spread: 2100,
  },
  {
    id: 'mail',
    name: 'Last Mail to the Lighthouse',
    brief: '10 rings into the dusk on a tight tank. Glide home if you must.',
    rings: 10, ringRadius: 150, fuel: 64, wind: 8, dusk: 0.9,
    par: 205, ringAlt: [380, 1150], spread: 2600,
  },
];

export const SCORE = {
  ring: 1000,
  centreBonus: 500,      // scaled by how close to the ring centre you pass
  landing: 1500,
  greased: 900,          // extra for a soft touchdown on the centreline
  fuelLeft: 12,          // per percent of fuel remaining at touchdown
  hullLeft: 9,           // per percent of hull remaining
  timeBonus: 6,          // per second under par
};

export const KEYS_HELP = [
  ['↑ / ↓ or mouse', 'pitch'],
  ['← / → or A / D', 'bank and turn'],
  ['W / S', 'throttle up / down'],
  ['Space', 'wheel brakes (on the ground)'],
  ['P', 'pause'],
  ['M', 'mute engine and chimes'],
  ['R', 'restart the sortie'],
  ['1 / 2 / 3', 'choose a mission on the menu'],
];
