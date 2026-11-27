# Gobble Dash — The Great Turkey Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Thanksgiving is coming. The farmer is coming faster. You are the turkey.
Run for the Freedom Forest — 1,500 metres of farm, fences, hay bales, a
glowing oven and falling carving knives between you and dinner… or freedom.

A complete original 2D runner, drawn entirely with canvas shapes and scored
with synthesized WebAudio: no image or audio files, no network requests, no
libraries. Keyboard and mouse, desktop Chrome, static files only.

## How to play

```sh
node serve.ts
# then open http://localhost:8080
```

- **Space / ↑ / W / click** — jump. Press again mid-air for a double jump.
- **↓ / S** — slide under trouble.
- **P / Esc** — pause. **M** — mute.
- Grab corn for points (combos up to x3), golden corn for 50, feathers for a
  life back. Every stumble lets the farmer lunge closer — three hits and he
  catches you. Reach 1,500 m and the turkey escapes.

## What is in here

- `game/` — the playable game: `index.html` plus ES modules under `game/src/`
  (config, seeded random, WebAudio synth, input, simulation, renderer,
  deterministic screenshot scenes).
- `screenshots/` — four real renders of the game's own code, taken in headless
  Chromium from the running game (`shoot.mjs`, scenes in `shots.json`).
- `main.ts` — the hand-in program (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## Screenshots

1. `1-start.jpg` — title screen over the farm at dawn.
2. `2-play.jpg` — mid-run: corn arc, fence ahead, farmer trailing, HUD lit.
3. `3-chase.jpg` — the farmer lunges close, oven glowing ahead.
4. `4-end.jpg` — escaped! The turkey reaches the Freedom Forest.

## Originality

All art, sounds, music and names are original, made for this entry. No
assets from any other game, no copied characters or levels.

---

<sub>Entered on [make.fun](https://make.fun/?ref=2459v11p&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
