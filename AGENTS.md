# Dead Ink
Blood owns the game: `blood/` is the simulation and all sound synthesis, compiled to wasm.
`web/` is a thin three.js shell that draws the state Blood writes and plays the audio buffers Blood renders.
Build: `npm run build:wasm`. Play: `npm start` then open http://localhost:5173/web/game.html

Look: /ps2 (kit in `web/kit/ps2.js`, HUD pieces: radar, wanted stars, gold title, round buttons) with /low-poly on top
(small nearest-neighbour render scaled by a whole number, vertex snapping, 15-bit dither, tiny nearest textures, yellow outlined captions).
Props the hero and the dead cannot walk through are listed in `web/src/world.js` (`colliders`) and written into the Blood state after every `init`.

Checks: `npm run test:blood`, `npm run smoke`, `npm run flow`, `node tools/props.mjs` (collisions), `node tools/pops.mjs` (kill score pops),
`node tools/hires.mjs` (retina size), `node tools/music-wav.mjs` (renders the music to /tmp/deadink-music.wav and prints its balance),
`node tools/sfx-report.mjs` (level and brightness of every effect).
