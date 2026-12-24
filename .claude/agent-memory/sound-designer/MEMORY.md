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
- Ids 0 to 34 (see `SFX` in `web/src/layout.js`). Variants: hit 29 to 31, splat2 32, ping2 33, chip2 34. `play()` never repeats the last variant.
- Effects peak above 0.3 and at most 0.81. Guns reach half their peak within 5 ms. All effects render in about 61 ms together.

## Lessons
- `sound.blood` has no integer `.min()`; use `umin`. `emit` is taken in `sim.blood`, so the sound file uses `emit_frame`.
- A test that renders all eight tracks times out at 30 s. Test lengths with the bar and tempo formula instead.
- `calm(false)` fades the track and leaves the music bus alone. Test `sound.cur`, not the bus gain.
