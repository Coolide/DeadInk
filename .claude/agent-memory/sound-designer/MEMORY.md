# sound-designer memory
Measured on this repo (Blood v0.0.20). Numbers come from `tools/music-wav.mjs` and `tools/sfx-report.mjs`. Nothing here was heard by a person.

## Music (8 tracks, ids in `web/src/audio.js`)
| id | name | kind | BPM | key | length |
|---|---|---|---|---|---|
| 0 | Dead Ink | guitar, hard rock | 150 | E min | 38.4 s |
| 1 | Hollow Hours | score | 96 | A min | 40.0 s |
| 2 | Wet Ink | guitar, half-time drop-C chug | 112.5 | C min | 34.1 s |
| 3 | The Press Room | score with heavy guitars | 144 | C min | 40.0 s |
| 4 | Night Shift | guitar, gallops | 171.4 | D min | 33.6 s |
| 5 | Printworks | guitar, clean arpeggio into power chords | 100 | G min | 38.4 s |
| 6 | The Pressman | boss, loops | 180 | F# min | 32.0 s |
| 7 | Still Water | calm menu track, loops, no drums | 64 | C major | 45.0 s |

- Game tracks peak 0.85 with 32 to 51% of the energy below 150 Hz. The calm track peaks 0.45, about -18 LUFS, 0.5% below 150 Hz.
- `ROTATION` is 0,5,1,2,4,3. `BOSS_TRACK` is 6. `CALM_TRACK` is 7 and only plays through `calm(on)`. The worker renders 7 first.
- The loop seam of track 7 is checked by a test in `sound.blood`. The raw buffers are freed after the AudioBuffers are built.

## Effects
- Ids 0 to 59 (see `SFX` in `web/src/layout.js`). Variants: hit 29 to 31, splat2 32, ping2 33, chip2 34, turret2/3 55 and 56, scrap2/3 57 and 58, part2 59. `play()` never repeats the last variant.
- Effects peak above 0.3 and at most 0.81 (`finish2` sets 0.80 for all of them). Guns and impacts reach half their peak within 5 ms. Ids 0 to 34 render in about 55 ms, ids 35 to 59 in about 50 ms.
## Round 4 effects (ids 35 to 59), measured 2026-12-24, nobody listened
- Combat: ignite 35, freeze 36, arc 37, blast 38, scrap 39, upgrade2 40, discard 41, special 42. Base: turret 43, turret_empty 44, place 45, wire 46, bench 47, part 48, gen_start 49, gen_hit 50, gen_break 51, gen_fix 52, saboteur 53, turret_break 54.
- Level after the in-game gain (`rms * VOL`, printed by `tools/sfx-report.mjs`): old effects 0.031 to 0.234, new 0.028 to 0.127. The turret shot (VOL .45, out peak 0.36) is quieter than the pistol (out peak 0.76).
- `gen_start` (attack 690 ms) and `saboteur` (16 ms) build up on purpose; every other new effect reaches half its peak in under 1.5 ms.
- Soft means: little above 4 kHz (all new effects at most 10% of their energy, arc is the highest), the `finish2` low-pass cut at 3.5 to 6.5 kHz (engines and thumps low, metal and pickups high), and the `sfade` tail so long effects end near silence (the last 10 ms are at least 40 dB under the peak).
- Blocks added: `sbuzz` (soft saw, hum and starter whine), `sengine` (firing pulses at a gliding rate), `sfade` (end fade). The rest reuse `nburst`, `sbody`, `sping`, `sband`, `scrackle`, `sclick`, `slap`, `srasp`.
- `tools/sfx-snapshot.mjs write|compare <dir>` renders every effect and music track to raw files and compares byte for byte: use it before and after any sound change to prove old sounds did not move. Rendering is deterministic (two renders were identical).

## Lessons
- `sound.blood` has no integer `.min()`; use `umin`. `emit` is taken in `sim.blood`, so the sound file uses `emit_frame`.
- A test that renders all eight tracks times out at 30 s. Test lengths with the bar and tempo formula instead.
- `calm(false)` fades the track and leaves the music bus alone. Test `sound.cur`, not the bus gain.
- `blood lint` flags a test whose asserts all sit inside an `if` (`conditional_assert`). Write `assert id == 49 || cond` instead.
- In headless Chromium the audio clock does not advance, so `sound.live` never drops and `play()` stops at 36 sources: reset `sound.live = 0` between calls in a browser test.
- A test that the new ids do not fall into the default branch of `sfx()`: render an unknown id (200) and compare the first 3000 samples.

## Round 6 effects (ids 142 to 248, `blood/sfx3.blood`), measured 2026-12-25, nobody listened
- 107 effects, 77 s of audio, 14.9 MB as float32 mono AudioBuffers, 201 ms to render all of them at start-up in headless Chromium (warm; `tools/lego.mjs` checks it stays under 450 ms). Names are in `SFX6` of `web/src/sfxmap.js` (merged into `SFX2`, `VOL2`, `GAP2`, `VARIANTS2`), events are wired in `web/src/lego.js`.
- Reserved: 142 typesetter, 143 longshot, 144 thumper (E_SHOT plays them through `GUN_NAMES`). Out peak after VOL: typesetter 0.44, longshot 0.72, thumper 0.68 (old: smg 0.48, rifle 0.72, shotgun 0.68).
- New blocks: `s3_whoosh` (bell-shaped swept noise), `s3_wood`, `s3_nail`, `s3_bleep`, `s3_static` (radio band, random crackle gate), `s3_vox` (saw through two gliding resonators: hounds, the Warden), `s3_whistle`, `s3_wood_tumble`, `s3_dc` (mean removal for the long voiced ones, after `finish2`).
- Pitch tests: the Goertzel filter `s3_at(buf, from, to, hz)` is the reliable pitch check. Zero crossings are not (formants and noise add crossings; SOLACE's tuning tone read 560 Hz for 659 Hz).
- The hammer phrase (ids 173 to 176) is set, three taps at tonic+2, +4, +7, then the nail on the tonic; tonic C5 E5 G5 C6 for boards 1 to 4. The tuning sweeps (205 to 208) end on the note of the voice that speaks next (A4, C5, G4, E5) and the carriers (209 to 212) open on the same note.
- `tools/sfx-lego-view.mjs` drew 0 to 16 kHz under 0 to 8 kHz labels until round 6 (171 bins of 93.75 Hz); it is 86 bins now.
- `tools/sfx-events.mjs` (node, a fake audio context) and `tools/lego.mjs` (the real game) share one table of events and expected sounds in `tools/sfx-events-table.mjs`.
- A machine shared with other agents makes render timings noisy (one run 1 ms, the next 130 ms): `tools/sfx-lego.mjs` takes the fastest of three.
