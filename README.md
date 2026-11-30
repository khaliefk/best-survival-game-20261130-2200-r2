[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/khaliefk/best-survival-game-20261130-2200-r2/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/khaliefk/best-survival-game-20261130-2200-r2/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberwild — Survive the Hollow Night

A 2D top-down survival game built for the make.fun best survival game bounty. You are a lone woodcutter in a hollow forest that turns hostile after dark. Gather by day, build by dusk, and live through three nights.

No libraries, no network, no image or audio files: every tree, creature, flame and sound is drawn on canvas and synthesized with WebAudio.

## How to play

Open `game/index.html` in desktop Chrome, or serve the folder with any static server (`node serve.ts` serves it at http://localhost:8080).

- **WASD / arrows** — move
- **Click / Space** — chop trees and rocks, pick berries and glowcaps, swing at foes
- **1–5** — craft: campfire, spike wall, torch, cooked meal, bandage
- **E** — eat a berry, **F** — eat a cooked meal, **Q** — eat a glowcap, **B** — use a bandage
- **P** — pause, **M** — mute, **R** — restart

## The loop

Days last 60 seconds, nights 40. By day you chop wood, crack stone, pick berries and glowcaps. A campfire costs 5 wood and 3 stone; its light pushes gloomfangs and murkbats back. Spike walls (3 wood) bleed anything that touches them. A torch (2 wood + 1 glowcap) lets you carry light. Meals cook by a fire from 2 berries; bandages from 1 berry and 1 glowcap. Each night more foes come. Survive all three nights and dawn is yours. Hunger drains the whole time, and starving hurts, so eat.

## Files

- `game/index.html` — the page, loads the scripts below
- `game/src/rng.js` — seeded random and math helpers
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/input.js` — keyboard and mouse input
- `game/src/world.js` — forest generation, enemies, particles
- `game/src/render.js` — all canvas drawing: world, creatures, firelight, HUD
- `game/src/game.js` — state, loop, combat, crafting, hunger, win and lose
- `game/src/shots.js` — screenshot presets (`?shot=start|day|night|craft|win|lost`)
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `serve.ts` — tiny static server for local play
- `shots.json` — the four screenshot presets

## License

MIT. See LICENSE.
