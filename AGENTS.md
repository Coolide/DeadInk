# Dead Ink
Blood owns the game: `blood/` is the simulation and all sound synthesis, compiled to wasm.
`web/` is a thin three.js shell that draws the state Blood writes and plays the audio buffers Blood renders.
Build: `npm run build:wasm`. Play: `npm start` then open http://localhost:5173/web/game.html

Look: /ps2 (kit in `web/kit/ps2.js`, HUD pieces: zone card, wanted stars, gold title, round buttons; there is no radar) with /low-poly on top
(small nearest-neighbour render scaled by a whole number, vertex snapping, 15-bit dither, tiny nearest textures, yellow outlined captions).
Props the hero and the dead cannot walk through are listed in `web/src/world.js` (`colliders`) and written into the Blood state after every `init`.
Prop models (crate, barrel, barrier, press, roll, dumpster, cone, roadblock) are in `web/src/props.js`; vending machines, wall boards, coins/cash and pickup items are in `web/src/items.js`. Both follow the police-car recipe from the /ps2 kit: chamfered boxes (`bevel`), painted textures, small hardware.
The dead find their way round props with a flow field (1 m grid, rebuilt every 0.12 s, one map for small walkers and one for big ones). A zombie that has not moved 0.22 m in 3 s is shoved, then put back at a spawn point (`H_TELE` counts those).
Shopping uses the E key. Things to buy are listed in `world.js` (`interactables`) and written into the state with the colliders: four perk machines (four levels each, no Quick Revive), wall guns (SMG, shotgun, revolver, rifle, and the ray gun in zone 4) and Pack-a-Punch (two levels).
The hero carries three gun slots (keys 1/2/3, Q or the wheel to cycle). A boss comes every 5th wave (Pressman, Foreman, Binder, then bigger tiers).
Zombies spawn by climbing out of shopfront windows (north wall, west building) or manholes (`pick_spawn` in `sim.blood`; the same lists are `WIN_X`, `WEST_Z`, `HOLE_X` in `layout.js`). The shell plays the break-out in `spawnFx`. Bullets that hit a wall or shutter emit `E_IMPACT`; the ray gun emits `E_SPLASH`. The zombie nearest the aim point gets a red outline (`OUTM` in `game.js`).
Music: `music(out, track)` in `blood/sound.blood` renders seven stereo tracks (electric guitar rock and Zimmer-style score, 32-40 s each); `web/src/musicWorker.js` renders them off the main thread, `audio.js` plays `ROTATION` (0,5,1,2,4,3) and switches to `BOSS_TRACK` (6) while a boss is alive. Volume (master, music, effects) is `setVol` in `audio.js`, saved in localStorage `deadink.vol`, set from the title/pause sliders or the `-` and `=` keys. Sound effect ids are the `SFX` map in `layout.js` (0-34, with `hit2..4`, `splat2`, `ping2`, `chip2` as random variants).
State layout is written twice, in `blood/sim.blood` and `web/src/layout.js`; change both together.

Checks: `npm run test:blood`, `npm run smoke`, `npm run flow`, `node tools/props.mjs` (collisions), `node tools/pops.mjs` (kill score pops),
`node tools/hires.mjs` (retina size), `node tools/music-wav.mjs [track]` (renders a track to /tmp/deadink-musicN.wav and prints its balance), `node tools/music-flow.mjs` (rotation, boss switch, mute),
`node tools/stuck.mjs` (zombies placed behind props must reach the hero; also shoots health bars),
`node tools/sfx-report.mjs` (level and brightness of every effect),
`node tools/fx.mjs` (window and manhole spawns, red outline, stamina, drops and the ray gun; writes `shots/x*.png`).
