# Testing and verification

## What to run after what
| You changed | Run |
| --- | --- |
| any `blood/*.blood` | `cd blood && blood check`, then `blood test` |
| `blood/sim.blood` or `blood/sound.blood` | the two above, then `npm run build:wasm`, then `npm run smoke` |
| JS in `web/` only | `npm run smoke` |
| buying, slots, gates, bosses, game over | `npm run flow` |
| a prop, a collider or the map | `node tools/props.mjs`, then `node tools/stuck.mjs` |
| an effect, a drop, spawn animations | `node tools/fx.mjs`, then look at `shots/x*.png` |
| kill score pops | `node tools/pops.mjs` |
| render size or quality | `node tools/hires.mjs` |
| a sound effect | `node tools/sfx-report.mjs` (level, attack, brightness of every effect) |
| music | `node tools/music-wav.mjs [track]` (writes `/tmp/deadink-music<N>.wav`, prints the balance), then `node tools/music-flow.mjs` |
| the About pages | `npm run learn`, then look at `shots/l*.png` |
| the static build | `npm run pack`, then `npm run check:dist` (serves it under `/DeadInk/`, like GitHub Pages) |
| the live site | `npm run check:live` after `npm run deploy:pages` |

`/check` runs the full set in order. `/release-check` runs it as a workflow.

## How the tools behave
- The browser tools start their own static server and Chromium. You do not need `npm start`.
- They look for Playwright's Chromium in `~/Library/Caches/ms-playwright/chromium-*/chrome-mac-arm64/` and use `--use-angle=metal`. They run on Apple Silicon macOS only.
- They need `node_modules` (`npm install`) and a built `web/wasm/deadink.wasm` (`npm run build:wasm`).
- The tools write PNGs to `shots/`, which git ignores: `smoke` writes `g1-title`, `g2-play`, `g3-play2`; `flow` writes `f*`; `fx` writes `x*`; `learn` writes `l*`; `hires` writes `h1`, `h2`; `pops` writes `pop*`; `stuck` writes `s1-healthbars`. The README images live in `docs/`.
- Do not weaken or delete a test to make it pass. Report the failure.

## Report what was NOT checked
End every verification with two lists, "Checked" and "Not checked".
- Nobody can listen to audio in a test. The tools measure peak, level, attack and brightness. They do not show that a sound is pleasant. Never write that a sound or a track "sounds good". Write the numbers.
- A screenshot shows one frame. It does not show motion, feel or frame pacing.
- `smoke` is 8 seconds of scripted play. `flow` pokes the state directly. Neither is a human playthrough.
- Frame rates come from headless Chromium on one Mac. They do not describe other machines or browsers.
- If you skipped a command, say which one and why.
