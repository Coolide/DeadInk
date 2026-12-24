# Dead Ink
Blood owns the game: `blood/` is the simulation and all sound synthesis, compiled to wasm.
`web/` is a thin three.js shell that draws the state Blood writes and plays the audio buffers Blood renders.
Setup: `npm install`, then `npm run build:wasm` (needs Blood on PATH, see README). Play: `npm start`, then open http://localhost:5173/web/game.html. Host: `npm run pack` makes a static `dist/`; `npm run deploy:pages` publishes it to the `gh-pages` branch (live at https://coolide.github.io/DeadInk/, checked by `npm run check:live`). The title demo is silent and frozen under the About pages.

Look: PS2-era kit in `web/kit/ps2.js` (from artemnovitckii/claude-animation-skills, MIT) with low-poly rules on top (small nearest-neighbour render scaled by a whole number, vertex snapping, 15-bit dither, tiny nearest textures, yellow outlined captions).
HUD art is in `web/src/hud.js`: perk shields (one per perk, level as a roman-numeral tag), gun silhouettes in the slots, a skull threat row (it replaced the wanted stars; it follows the wave), a sewn heart and a rusty health gauge with a heartbeat line. The wave counter uses Butcherman. There is no radar. `Tab` (hold) shows kills, time, wave and score; the pause and game-over screens show the same strip.
Props the hero and the dead cannot walk through are listed in `web/src/world.js` (`colliders`) and written into the Blood state after every `init`.
Prop models (crate, barrel, barrier, press, roll, dumpster, cone, roadblock) are in `web/src/props.js`; vending machines, wall boards, coins/cash and pickup items are in `web/src/items.js`. Both follow the police-car recipe from the PS2 kit: chamfered boxes (`bevel`), painted textures, small hardware.
The dead find their way round props with a flow field (1 m grid, rebuilt every 0.12 s, one map for small walkers and one for big ones). A zombie that has not moved 0.22 m in 3 s is shoved, then put back at a spawn point (`H_TELE` counts those).
Zombies spawn by climbing out of shopfront windows (north wall, west building) or manholes (`pick_spawn` in `sim.blood`; the same lists are `WIN_X`, `WEST_Z`, `HOLE_X` in `layout.js`). The shell plays the break-out in `spawnFx`. Bullets that hit a wall or shutter emit `E_IMPACT`; the ray gun emits `E_SPLASH`. The zombie nearest the aim point gets a red outline (`OUTM` in `game.js`).
Shopping uses the E key. Things to buy are listed in `world.js` (`interactables`) and written into the state with the colliders: four perk machines (four levels each, no Quick Revive), wall guns (SMG, shotgun, revolver, rifle, and the ray gun in zone 4) and Pack-a-Punch (two levels).
The hero carries three gun slots (keys 1/2/3, Q or the wheel to cycle). A boss comes every 5th wave (Pressman, Foreman, Binder, then bigger tiers).
Music: `music(out, track)` in `blood/sound.blood` renders eight stereo tracks (electric guitar rock, Zimmer-style score, a boss track, and the calm "Still Water"); `web/src/musicWorker.js` renders them off the main thread (calm first), `audio.js` plays `ROTATION` (0,5,1,2,4,3), switches to `BOSS_TRACK` (6) while a boss is alive, and plays `CALM_TRACK` (7) only through `calm(on)`. Volume (master, music, effects) is `setVol` in `audio.js`, saved in localStorage `deadink.vol`. Sound effect ids are the `SFX` map in `layout.js` (0-34, with `hit2..4`, `splat2`, `ping2`, `chip2` as random variants).
The title menu has "How it's built" (key `L`): five short pages in `web/src/learn.js`, drawn like an Excalidraw board by `web/src/sketch.js` (wobbly seeded strokes, no library) in the Jersey 10 font, with the calm track playing.
State layout is written twice, in `blood/sim.blood` and `web/src/layout.js`; change both together.

Checks: `npm run test:blood`, `npm run smoke`, `npm run flow`, `npm run learn` (the About pages and calm music), `npm run pack` then `npm run check:dist` (the static build plays from a plain file server), `node tools/props.mjs` (collisions), `node tools/pops.mjs` (kill score pops),
`node tools/hires.mjs` (retina size), `node tools/music-wav.mjs [track]` (renders a track to /tmp/deadink-musicN.wav and prints its balance), `node tools/music-flow.mjs` (rotation, boss switch, mute, calm track),
`node tools/stuck.mjs` (zombies placed behind props must reach the hero; also shoots health bars),
`node tools/sfx-report.mjs` (level and brightness of every effect),
`node tools/fx.mjs` (window and manhole spawns, red outline, stamina, drops and the ray gun; writes `shots/x*.png`).
The browser tools write screenshots to `shots/` (gitignored) and use Playwright's Chromium from the macOS Apple Silicon cache path, so they run on that platform only.

Licence: MIT (`LICENSE`); third-party material is listed in `NOTICE`. Fonts live in `web/fonts/` with their OFL texts.
Claude Code setup is in `.claude/` (see `.claude/README.md`). `ps2` and `low-poly` there are reference copies of upstream skills; their build scripts are not included.
