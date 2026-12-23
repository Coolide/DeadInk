# Dead Ink
Blood owns the game: `blood/` is the simulation and all sound synthesis, compiled to wasm.
`web/` is a thin three.js shell that draws the state Blood writes and plays the audio buffers Blood renders.
Build: `npm run build:wasm`. Play: `npm start` then open http://localhost:5173/web/game.html

Look: /ps2 (kit in `web/kit/ps2.js`, HUD pieces: radar, wanted stars, gold title, round buttons) with /low-poly on top
(small nearest-neighbour render scaled by a whole number, vertex snapping, 15-bit dither, tiny nearest textures, yellow outlined captions).
Props the hero and the dead cannot walk through are listed in `web/src/world.js` (`colliders`) and written into the Blood state after every `init`.
The dead find their way round props with a flow field (1 m grid, rebuilt every 0.12 s, one map for small walkers and one for big ones). A zombie that has not moved 0.22 m in 3 s is shoved, then put back at a spawn point (`H_TELE` counts those).
Shopping uses the E key. Things to buy are listed in `world.js` (`interactables`) and written into the state with the colliders: four perk machines (four levels each, no Quick Revive), wall guns (SMG, shotgun, rifle) and Pack-a-Punch (two levels).
The hero carries three gun slots (keys 1/2/3, Q or the wheel to cycle). A boss comes every 5th wave (Pressman, Foreman, Binder, then bigger tiers).
Music: `music(out, track)` in `blood/sound.blood` renders four 24-bar stereo tracks; `web/src/musicWorker.js` renders them off the main thread, `audio.js` rotates tracks 0-2 and plays track 3 while a boss is alive.
State layout is written twice, in `blood/sim.blood` and `web/src/layout.js`; change both together.

Checks: `npm run test:blood`, `npm run smoke`, `npm run flow`, `node tools/props.mjs` (collisions), `node tools/pops.mjs` (kill score pops),
`node tools/hires.mjs` (retina size), `node tools/music-wav.mjs [track]` (renders a track to /tmp/deadink-musicN.wav and prints its balance), `node tools/music-flow.mjs` (rotation, boss switch, mute),
`node tools/stuck.mjs` (zombies placed behind props must reach the hero; also shoots health bars),
`node tools/sfx-report.mjs` (level and brightness of every effect).
