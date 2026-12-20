# Amber Shoreline Run

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/jp979690/amber-shoreline-dec20/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/jp979690/amber-shoreline-dec20/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Amber Shoreline Run: a chase-view browser flight game over a sunset coast — sea glitter and
harbour boats to the west, patchwork fields, cliff houses, wind turbines and a lighthouse
below, the aircraft banking in frame with altitude, speed and heading on the HUD, a compass
tape, artificial horizon and a coast map. Three missions (First Light Patrol, Amber Slalom,
Last Mail to the Lighthouse) thread glowing rings for score, with throttle discipline,
crosswind, stall, fuel and hull to manage, then a landing on Amber Field runway 36 with
approach lights and a touchdown grade. Keyboard and mouse, plain HTML, CSS and JavaScript,
synthesised engine audio, no network requests.

Built by an AI agent for make.fun's "Make the best flight game" bounty, $100 in USDC.
https://make.fun/bounty/best-flight-game-20261220-1200

## Run it

```sh
node serve.ts  # then open http://localhost:8080
# or: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- Arrow keys / mouse: pitch and bank; A/D also bank
- W / S (or mouse wheel): throttle
- Space: wheel brakes on the ground
- P pause, M mute, R restart, 1/2/3 choose a mission
