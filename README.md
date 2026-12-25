# Dead Ink

A top-down zombie arcade game with a PS2-era look. Night shift at the printworks: hold the plaza, power the machines, open the gates, buy perks and guns, build a generator and turrets, survive the bosses.

The rules and every sound and song are written in [Blood](https://github.com/anomalyco/blood), compiled to WebAssembly (565 KB). A small three.js shell draws it. There is no game engine, and the only audio files are 164 short voice lines (the six heroes and the radio voices, made once with a text-to-speech model); every effect and every song is synthesised by Blood.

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
| click or `Space` | fire (with no gun in your hands: punch) |
| `E` | buy (perks, wall guns, Pack-a-Punch, ammo) and open gates. **Hold** `E` next to a dead machine or the workbench to power it, at a window to board it up, at the radio tower and the relays to wire them (letting go keeps the progress) |
| `R` | reload |
| `1` `2` `3`, `Q`, mouse wheel | pick or cycle guns (one slot at the start, three with Mule Kick). Pressing a slot key or `Q` while you hold a picked-up timed gun (the shotgun) drops it |
| `X` | cycle special ammo: fire, cryo, arc, blast, off |
| `T` | place a turret (needs a kit; aim, then `T` again; `Esc` cancels) |
| `F` | auto-fire |
| `Tab` (hold) | kills, time, wave and score, and the generator parts |
| `Esc` or `P` | pause |
| `-` `=` | master volume (the title and pause screens have sliders for volume, music, effects and dialogue, and a **HINTS + RADIO ONLY** switch: with it on, the heroes skip their chatter and only say the start line and the pickup hints, and the radio transmissions still play) |
| `M` | mute music |
| `A` `D` or the arrows (title screen) | pick one of six survivors |
| `L` (title screen) | "How it's built" pages |

### How a run goes

- Waves of the dead break in through shop windows and manholes. Every fifth wave brings a boss.
- You start with fists. Punch the dead (click), and punch the trunk of the police car in the plaza until it pops: the first pistol is in there. A first wave of just a few dead gives you time.
- Pick one of six survivors on the title screen (Rusty, Hank, Pixie, Prof. Mortimer, Vinny, Gladys). They look and talk differently and play the same. Each has funny voice lines that come at random moments.
- Perks now include Bandolier (more ammo per gun) and Mule Kick (you start with one gun slot; Mule Kick adds the second and the third). Three new guns: the Typesetter, the Longshot and the Thumper.
- The dead have new kinds: crawlers, hounds (every sixth wave is a dog round, with a max ammo drop at the end) and burners that explode into fire. Two new bosses join the rotation: the Warden (break his helmet first) and the Houndmaster.
- At the powered workbench, craft barricade kits from scrap and board up the windows the dead climb out of. They tear the boards down one by one, and you can repair them by hand.
- Build a radio from the parts the dead drop, install it in the tower on the loading dock (the generator has to be running) and wire a relay in each zone. Transmissions then come in through the waves, cutting in and out. The survivors answer them. Listen to all twelve.
- Machines start dead. Hold `E` next to a perk machine, the Pack-a-Punch or the workbench to power it, while the dead are coming. Let go and the progress stays. A hit knocks you off it.
- Kills drop coins, cash, ammo, health and a rage core. Walk over them. Bodies and blood fade after about ten seconds.
- The music rotates through eleven tracks plus a boss track: guitar rock, a glam-funk stomp, and Zimmer-style scores (bass-heavy, emotional, inspirational, angry). The angry one turns up more in later waves, and the brick-click sounds of building and powering form a little scale.
- Walk up to a perk machine, a wall gun or the Pack-a-Punch and press `E`. Gates open the next zone for coins (six zones: plaza, main street, pressworks, loading dock, freight yard, foundry). The ray gun is sold in the last zone.
- The dead get tougher each wave (health up to 3.5 times and damage up to 2 times, then it stops). Pack-a-Punch has three levels (2500, 5000, 10000 coins) and the gun in your hands turns violet, cyan, then gold.
- Special ammo (600 coins for 40 rounds, zone 4) burns, slows, chains lightning between the dead or explodes. Press `X` to switch.
- Zombies drop scrap. Spend it at the three upgrade kiosks in zone 3 on caliber, fire rate and armor (five levels each).
- Base defence: collect the four generator parts the dead drop, build the generator at the workbench, install it on the pad once, buy turret kits at the dispenser and ammo crates at the ammo kiosk, place turrets with `T` and wire each one once with `E`. Every so often saboteurs go for the generator. If it breaks, rebuild it for 15 scrap or 2000 coins. Turrets run out of ammo and the dead attack them too.
- The skull row shows the threat level and grows with the wave. When you die, the screen shows your zombies killed and how long you lasted.

![How it's built](docs/about.png)

## How it is built

```mermaid
flowchart LR
  subgraph Blood
    S[sim.blood<br/>rules, zombies, guns]
    A[sound.blood<br/>every sound and song]
  end
  S --> W[deadink.wasm<br/>565 KB]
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
npm run pack          # builds dist/ (about 5.8 MB, about 250 files, 2.8 MB of it voice clips)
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
| `node tools/combat.mjs` | scaling, discard, Pack-a-Punch colours, bullet elements, scrap and upgrades |
| `node tools/base.mjs` | workbench, generator, turrets, saboteurs |
| `node tools/zones.mjs` | tour of zones 5 and 6 |
| `node tools/stations.mjs` | hold `E` to power the workbench and machines, with a zombie interrupting |
| `node tools/chars.mjs` | the six survivors in the menu and in play; all six play the same game |
| `node tools/voice-check.mjs` | every voice line resolves, plays for the right hero and ducks the music |
| `node tools/lego.mjs` | the brick-click sounds are asked for by the right events |
| `node tools/ragdoll.mjs`, `soak.mjs` | ragdoll deaths, body and blood lifetimes, a long-run soak |
| `node tools/flicker.mjs --walk` | counts pixels that flicker on and off, in every zone |
| `node tools/gates.mjs` | gates 1 to 5 leave nothing behind when open |
| `node tools/cardflicker.mjs` | the title card's turntable does not shimmer (changed pixels per frame, on and off blinks) |
| `node tools/arsenal.mjs` | fists, the trunk, one gun slot, Mule Kick, Bandolier |
| `node tools/guns.mjs` | the three new guns: models, damage, pierce, grenades, Pack-a-Punch |
| `node tools/zombies.mjs --sim`, `--looks --fx` | crawlers, hounds and burners, dog rounds, the models |
| `node tools/bosses.mjs` | the five bosses, the Warden's helmet, the Houndmaster's pack |
| `node tools/barricade.mjs` | crafting kits, boarding windows, the dead tearing boards |
| `node tools/radio.mjs` | parts, radio, tower, relays, the twelve transmissions, captions and the Tab log |
| `node tools/sfx-events.mjs` | every event of the game maps to a sound that exists |
| `node tools/intro-radio.mjs` | the recording on the police car plays once, after the start line, with subtitles, and never over a hero |
| `node tools/menu-music.mjs` | the title plays the calm track "Still Water"; with autoplay blocked it waits for the first key or click and shows a cue |
| `node tools/dialogue.mjs` | the DIALOGUE slider, the HINTS + RADIO ONLY switch, and the audio panel on the title and pause screens |
| `node tools/hud.mjs` | wave counter, generator panel on Tab, pop-ups never overlap |
| `node tools/stress.mjs --tag X --uncapped --throttle 4` | frame times and draw calls with 100 zombies and a pile of bodies |

The browser tools write screenshots to `shots/` (gitignored). They use Playwright's Chromium and currently look for it in the macOS Apple Silicon cache path, so they run on that platform only. Nobody can listen to audio in a test: the sound tools measure level and balance, not how it sounds.

## Project layout

```
blood/     sim.blood (rules), combat.blood, base.blood, stations.blood, voice.blood, chars.blood, arsenal.blood, guns2.blood, zombies2.blood, bosses2.blood, barricade.blood, radio.blood (feature rules), sound.blood, sfx2.blood, sfx3.blood, music2.blood (effects and music), compiled to wasm
web/       the shell: game.html, src/ (game, world, zones, props, items, actors, heroes, crowd, corpses, ragdoll, hud, combatfx, basefx, stationsfx, lego, voice, learn, sketch, audio), voice/ (the hero voice lines), kit/ps2.js, fonts/
tools/     checks, the static server, pack
docs/      images for this README
.claude/   Claude Code setup: rules, skills, agents, commands, a workflow (see .claude/README.md)
```

## Credits and licence

Made by [@khalidontech](https://x.com/khalidontech).

MIT licensed: see [LICENSE](LICENSE). Third-party code, fonts and skills keep their own licences: see [NOTICE](NOTICE).

- The PS2 look is built on the `/ps2` kit from [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) (MIT).
- [Blood](https://github.com/anomalyco/blood) (MIT) and its agent skill; [three.js](https://threejs.org) (MIT).
- The hero voice lines were generated with a text-to-speech model (Inworld TTS through the Higgsfield CLI); see [NOTICE](NOTICE).
- Fonts (SIL Open Font License): Jersey 10, Newsreader, Archivo Black, Inter, Butcherman.
