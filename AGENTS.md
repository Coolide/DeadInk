# Dead Ink
Blood owns the game: `blood/` is the simulation and all sound synthesis, compiled to wasm.
`web/` is a thin three.js shell that draws the state Blood writes and plays the audio buffers Blood renders.
Build: `npm run build:wasm`. Play: `npm start` then open http://localhost:5173/web/game.html. Checks: `npm run test:blood`, `npm run smoke`, `npm run flow`, `node tools/hires.mjs`, `node tools/music-wav.mjs`.
