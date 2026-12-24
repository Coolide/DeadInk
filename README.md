# Dead Ink

A top-down zombie arcade game with a PS2-era look. Night shift at the printworks: hold the plaza, open the gates, buy perks and guns, survive the bosses.

The rules and every sound and song are written in [Blood](https://github.com/anomalyco/blood), compiled to WebAssembly (200 KB). A small three.js shell draws it. There are no audio files and no game engine.

![Title](docs/title.png)
![In game](docs/hud.png)

## Play

You need Node.js 18 or newer and a recent Chromium-based browser. The Blood toolchain is only needed to change the rules or the sound.

```sh
npm install
npm run build:wasm    # needs Blood: see "Build the wasm"
npm start             # then open http://localhost:5173/web/game.html
```

### Controls

| Key | Does |
| --- | --- |
| `W` `A` `S` `D` | move |
| mouse or touchpad | aim |
| click or `Space` | fire |
| `E` | buy (perks, wall guns, Pack-a-Punch, ammo) and open gates |
| `R` | reload |
| `1` `2` `3`, `Q`, mouse wheel | pick or cycle guns (three slots) |
| `F` | auto-fire |
| `Tab` (hold) | kills, time, wave and score |
| `Esc` or `P` | pause |
| `-` `=` | master volume (title and pause screens have sliders for volume, music and effects) |
| `M` | mute music |
| `L` (title screen) | "How it's built" pages, with calm music |

### How a run goes

- Waves of the dead break in through shop windows and manholes. Every fifth wave brings a boss.
- Kills drop coins, cash, ammo, health and a rage core. Walk over them.
- Walk up to a perk machine, a wall gun or the Pack-a-Punch and press `E`. Gates open the next zone for coins. The ray gun is sold in the last zone.
- The skull row shows the threat level and grows with the wave. When you die, the screen shows your zombies killed and how long you lasted.

![How it's built](docs/about.png)

## How it is built

```mermaid
flowchart LR
  subgraph Blood
    S[sim.blood<br/>rules, zombies, guns]
    A[sound.blood<br/>every sound and song]
  end
  S --> W[deadink.wasm<br/>200 KB]
  A --> W
  W -- "state array + events" --> J[three.js shell<br/>web/src]
  J -- "mouse and keys" --> W
  J --> B[browser<br/>WebGL + Web Audio]
```

- **Thin shell.** Blood makes every rule. JavaScript draws, plays and listens.
- **One state array.** A flat `f32` list is the whole game. Its layout is written twice: the constants at the top of `blood/sim.blood` and `web/src/layout.js`. Change both together.
- **Fixed 60 Hz step.** Same seed and same inputs give the same game, so Blood tests the rules with no browser.
- **Flow field.** The dead follow a distance map to the player, not a path each.
- **Event queue.** The sim reports what happened; the shell turns it into particles and sound.
- **Synthesised sound.** Effects and music are rendered once from maths (Karplus-Strong, FM, filtered noise) in Blood, in a worker.

The same story, with the Blood pros and cons, is in the game: press `L` on the title screen.

## Build the wasm

Install Blood from <https://github.com/anomalyco/blood>, then:

```sh
export PATH="$HOME/.blood/bin:$PATH"
npm run build:wasm      # writes web/wasm/deadink.wasm (gitignored)
npm run test:blood      # the Blood tests (rules and sound)
```

WebAssembly builds need `wasm-ld` (on macOS with Homebrew: `brew install lld`; set `BLOOD_WASM_LD` to its path if Blood cannot find it). Blood is pre-alpha: this repo is pinned to v0.0.20.

## Put it on the web

The game is static files. No server code, no database.

```sh
npm run pack          # builds dist/ (about 1.9 MB, about 30 files)
npm run check:dist    # loads dist/ from a plain file server and checks that it plays
```

Upload `dist/` to any static host. `check:dist` serves it from a plain `python3 -m http.server` under a sub-path (`/DeadInk/`), the way GitHub Pages does. Tested in Chromium only.

**Play online:** https://coolide.github.io/DeadInk/

To publish a new build: commit your changes, then `npm run deploy:pages`. It builds `dist/`, pushes it to the `gh-pages` branch and leaves your working copy alone. One-time setup on GitHub: Settings, Pages, Deploy from a branch, `gh-pages`, `/ (root)`.

## Checks

| Command | What it does |
| --- | --- |
| `npm run test:blood` | Blood tests |
| `npm run smoke` | boots the game, plays 8 s, reports fps and console errors |
| `npm run flow` | gates, perks, wall guns, slots, boss, death and retry |
| `npm run learn` | the "How it's built" pages and the calm music |
| `node tools/music-flow.mjs` | music rotation, boss track, mute, calm track |
| `node tools/fx.mjs` | spawn animations, aim outline, drops, ray gun |

The browser tools write screenshots to `shots/` (gitignored). They use Playwright's Chromium and currently look for it in the macOS Apple Silicon cache path, so they run on that platform only. Nobody can listen to audio in a test: the sound tools measure level and balance, not how it sounds.

## Project layout

```
blood/     sim.blood (rules) and sound.blood (effects and music), compiled to wasm
web/       the shell: game.html, src/ (game, world, props, items, actors, hud, learn, sketch, audio), kit/ps2.js, fonts/
tools/     checks, the static server, pack
docs/      images for this README
.claude/   Claude Code setup: rules, skills, agents, commands, a workflow (see .claude/README.md)
```

## Credits and licence

Made by [@khalidontech](https://x.com/khalidontech).

MIT licensed: see [LICENSE](LICENSE). Third-party code, fonts and skills keep their own licences: see [NOTICE](NOTICE).

- The PS2 look is built on the `/ps2` kit from [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) (MIT).
- [Blood](https://github.com/anomalyco/blood) (MIT) and its agent skill; [three.js](https://threejs.org) (MIT).
- Fonts (SIL Open Font License): Jersey 10, Newsreader, Archivo Black, Inter, Butcherman.
