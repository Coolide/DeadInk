---
paths:
  - "blood/**/*.blood"
---
# Blood code (`blood/sim.blood`, `blood/sound.blood`)

Blood owns the simulation and all sound synthesis. The `blood` skill is the language reference (`.claude/skills/blood/references/traps.md` explains most diagnostics).

## Quirks hit in this repo
- Integers have no `.min()`. Use `imin` (`sim.blood`) or `umin` (`sound.blood`). Floats do have `.min()` and `.max()`.
- An array literal needs a typed local: `let px: [f32; 28] = [...]`.
- Loop variables are `u64`. Convert with `.to_f32()` or `.to_u32()`.
- Several statements on one line need `;` between them.
- Square root is `.sqrt()`.
- Exports use `@export("name")` above `pub fn`. The exported symbols are `init`, `step`, `sfx`, `music` (`blood/package.blood`).
- `emit` is already the event writer in `sim.blood`. Do not reuse the name.

## Layout is written twice
- The state layout is the constants at the top of `blood/sim.blood` (`H_*`, `ZB`, `BB`, `PB`, `EB`, `CB`, `IB`, `E_*`, `STATE_LEN`) and `web/src/layout.js`. Change both in the same edit. `STATE_LEN` must be equal in both.
- Sound effect ids are the `SFX` map in `web/src/layout.js`. A new id also needs a branch in `sfx()` and an entry in `sfx_ms` in `sound.blood`.

## Sound stays in Blood
- Every effect and every music track is rendered by `sfx(id, out)` and `music(out, track)`. Do not add audio files or synthesis in JS. `web/src/audio.js` only plays the buffers.
- Keep effects soft and natural. Measure with `node tools/sfx-report.mjs`. You cannot hear the result, so do not claim it sounds good.

## Deterministic sim
- Same seed and same inputs give the same game. Use `rnd(mut s)`. No clocks, no host randomness.
- New sim behaviour gets a `test "..." { }` block at the end of `sim.blood`.

## After every edit
1. `cd blood && blood check`
2. `cd blood && blood test` (about 10 s; results of unchanged tests are cached)
3. A sim or sound change also needs `npm run build:wasm`, then `npm run smoke`. The browser loads `web/wasm/deadink.wasm`, which is gitignored.
- `blood lint` at the end. It already reports warnings and exits 1 on this repo, so compare against the earlier output instead of expecting zero.
- `blood lint --fix` edits files. Run it only when asked.
- On macOS `sed -i` needs a backup suffix argument. Use an editor tool or python instead.
