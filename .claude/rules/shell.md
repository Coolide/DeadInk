---
paths:
  - "web/src/**/*.js"
---
# The web shell (`web/`)

`web/` only draws the state Blood writes and plays the audio buffers Blood renders. It stays thin.

## What goes where
- Game rules live in `blood/sim.blood`: damage, prices, waves, spawns, collisions, drops, bosses. If JS needs a new number, add a slot to the state and read it.
- JS owns what the player sees and does: three.js scenes, particles, camera shake, HUD, input. Input goes into the `H.IN_*` slots.
- `web/src/world.js` lists the colliders and buy points (`colliders`, `interactables`). `reinit` in `web/src/game.js` copies them into the state after every `init`, at most `CN` (48) colliders and `IN` (16) buy points. Extra entries are dropped without an error. The sim decides what blocks movement and what a purchase does.
- Sound is never synthesised in JS. `web/src/audio.js` plays what `sfx()` and `music()` return. See `.claude/rules/blood.md`.

## Layout mirror
- `web/src/layout.js` mirrors the constants at the top of `blood/sim.blood`. Change both in the same edit. `STATE_LEN` must match.
- Names that are shown to the player (`GUN_LABEL`, `PERKS`, `BOSSES`) and `SFX` ids live in `layout.js`. Do not copy them into other files. (`GNAMES` in `game.js` is an existing duplicate of `GUN_LABEL`.)

## three.js and dependencies
- three is pinned to 0.169.0 in `package.json`. It loads through the import map in `web/game.html`. There is no bundler and no build step for JS: plain ES modules only.
- `web/vendor/` is empty on disk. `tools/serve.mjs` maps `/web/vendor/three/` to `node_modules/three/build/` and `/web/vendor/three/addons/` to `node_modules/three/examples/jsm/`. Use `npm start` while developing. `npm run pack` copies three into `dist/vendor/three/`, so `dist/` works on any static server.
- Do not add a dependency or copy third-party code in without checking its licence first (MIT, BSD, ISC and Apache-2.0 are fine; GPL is not). Then add it to `NOTICE`. See `.claude/rules/open-source.md`.

## After a change
- `npm run smoke` (boots the game in headless Chromium, plays 8 s, reports fps and console errors). It overwrites `shots/g1-title.png`, `g2-play.png` and `g3-play2.png`.
- Visual changes: `npm run flow` or `node tools/fx.mjs`, then look at the PNGs in `shots/`. See `.claude/rules/testing.md`.
