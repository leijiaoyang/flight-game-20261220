# flight-game-20261220

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/leijiaoyang/flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/leijiaoyang/flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Northlight Rescue** — a dawn arctic flight game: pilot a ski-equipped rescue plane over a frozen lake, pine slopes and a lit fjord village under fading aurora, threading beacon rings, dropping supplies to a stranded ski party, and grading your ice-strip landings. Canvas 2D pseudo-3D with chase and cockpit views, a full HUD (speed/altitude/heading tapes, minimap, target marker), stall/fuel/damage modelling, wind gusts and procedural WebAudio — no libraries, no external assets.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Controls: arrow keys / WASD bank, climb and descend; Shift/Ctrl throttle (or mouse wheel); F flaps; B brake; X drop crate; C cockpit/chase; M mouse steering; P pause; H help; R restart.

## Source layout

- `game/src/util.js` — math helpers and camera projection
- `game/src/terrain.js` — the fjord height field shared by physics and rendering
- `game/src/world.js` — forest, village, lighthouses, gates, stranded party
- `game/src/physics.js` — flight model: spool, drag, energy, stall, ground roll, crashes
- `game/src/missions.js` — mission definitions, objectives and scoring
- `game/src/aircraft.js` — chase-view aeroplane and cockpit instrument panel
- `game/src/render.js` — sky/aurora, terrain mesh, scenery, gates, particles
- `game/src/hud.js` — tapes, minimap, warnings, title/help/debrief screens
- `game/src/input.js`, `game/src/audio.js`, `game/src/main.js` — controls, procedural sound, game loop

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
