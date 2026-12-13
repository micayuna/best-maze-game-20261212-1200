# 🏆 Labirin Harta Karun — Treasure Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/micayuna/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/micayuna/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A bright, dense treasure-maze game: race the clock through **8 seeded procedural
mazes** that grow bigger and more braided (more loops, more guards) every level.
Your treasure map **fills in as you explore**, the golden exit door is always
marked, and from level 2 on it stays **locked until you find the gold key**.

## How to play

- **Move:** WASD / arrow keys, or **click any tile** to auto-walk there (BFS pathfinding).
- **Goal:** reach the glowing golden **EXIT** door — grab the 🗝️ gold key first when it's locked.
- **Treasure:** 🪙 coins +25, 💎 gems +150, 🧰 chests +400.
- **Danger:** 💂 red guards patrol and chase when you get close; 🌵 spike traps
  cost coins and time. Getting caught costs a life, coins and +10 seconds —
  wrong turns are never free.
- **Tools change your route:** 🌀 portal pairs, 👟 speed boots, 🔦 torch (wider
  map reveal), 🧭 compass (arrow to key/exit), 🛡️ shield (one free save).
- **Score:** finish bonus + map-filled bonus + under-par bonus + lives bonus,
  with a 1–3 star award per level. Timer, steps, run count and par are always
  on the HUD.
- **Lantern flare (F):** burst of light that reveals the map around you and
  **stuns nearby guards** — 3 charges per level, torch power-ups refill it.
- **Objective tracker:** live checklist for key, coins, gems, map % and flare.
- **Controls:** Pause (Space/P), Restart (R), Mute (M), Flare (F), level select.

## Features

- 8-level campaign, seeded mazes with loop braiding, named levels, saved stars/unlocks
- Fog-of-war minimap that fills as you walk + explored tiles glow brighter on the board
- Smooth animated movement with footprint trail, click-to-walk BFS path preview
- Guard AI: patrol + BFS chase with a "!" alert, respawn penalties, 3 lives
- Locked golden exit + key quest from level 2, spike traps, portal pairs, 4 power-ups
- Run timer, step counter, run counter, par steps/time, star ratings, win & campaign screens
- Procedural WebAudio sound effects + light background music (starts on first interaction, mutable)
- **Painted jungle-temple world, drawn entirely from code:** dusk sky with a
  cratered moon and stars, stepped-pyramid temple silhouettes with lit shrine
  doorways, palm canopy, hanging vines, drifting mist and fireflies behind the
  board; mossy brick walls with gold cap lines, burning wall torches with
  animated flames and sparks, carved stone-slab floors (bevels, cracks, moss,
  rune rings, pebbles), vine clusters with jungle flowers, treasure piles, and
  dense tree canopy hiding every unexplored corridor
- Lantern flare with stun, objective tracker, explorer carrying a lit lantern
- Fully offline static canvas game — no network, no external assets

## Run it

Open `game/index.html` in a browser (or serve the folder with any static server).
Deterministic screenshot staging: `game/index.html?shot=1` … `?shot=4`.

## Source layout

| File | Job |
| --- | --- |
| `game/src/levels-campaign.js` | the 8-level campaign table |
| `game/src/maze-generator.js` | seeded maze carving + loop braiding |
| `game/src/pathfinding.js` | BFS paths, distances, par routes |
| `game/src/player-controls.js` | keyboard + click-to-walk input |
| `game/src/guards-ai.js` | guard patrol/chase AI |
| `game/src/treasure-items.js` | coins, gems, chests, key, traps, portals, power-ups |
| `game/src/minimap-fog.js` | fog of war + treasure minimap |
| `game/src/hud-timer.js` | clock, par, stars, HUD updates |
| `game/src/audio-synth.js` | procedural WebAudio SFX + music |
| `game/src/render-treasure-maze.js` | board rendering (floors, walls, sprites, exit) |
| `game/src/main-game.js` | game state, movement, penalties, overlays, shot modes |

MIT licensed — see `LICENSE`.
