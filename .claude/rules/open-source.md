# Open source rules

Dead Ink is released under the MIT licence. The repo root must hold `LICENSE` (MIT) and `NOTICE`. Keep `NOTICE` in step with the list below in the same change that adds or removes third-party material.

## Third-party material in this repo
- three.js 0.169.0, MIT. Installed by npm and served from `node_modules`, so it is not committed. If it is ever copied into `web/vendor/`, copy its `LICENSE` with it.
- `web/kit/ps2.js`, from artemnovitckii/claude-animation-skills, MIT, Copyright (c) 2026 Artem Novitckii. The upstream notice text is in `.claude/skills/ps2/LICENSE`.
- The Blood package `audio` (`pkg/audio` of github.com/anomalyco/blood at tag v0.0.20, MIT, Copyright (c) 2026 Anomaly), locked in `blood/package.lock`. It is compiled into `web/wasm/deadink.wasm`.
- Fonts under the SIL Open Font License: Jersey 10, Butcherman, Newsreader, Archivo Black, Inter. The game loads `web/fonts/*.woff2` (Jersey 10, Butcherman, Newsreader, Archivo Black, Inter). Each has its licence text next to it in `web/fonts/OFL-*.txt`.
- Vendored Claude skills in `.claude/skills/blood`, `ps2` and `low-poly`. Each has its own `LICENSE` and `UPSTREAM.md`.
- Dev tools: playwright (Apache-2.0) and acorn (MIT). They are in `devDependencies`, not shipped.

## Rules
- Never delete, shorten or edit a `LICENSE`, an OFL text, a copyright line or an attribution header. Never relicense third-party files.
- Before adding a dependency, font, image, audio sample or pasted code, find its licence. Accept MIT, BSD, ISC, Apache-2.0, CC0, and OFL for fonts. Refuse GPL, "non-commercial" and unlicensed material. Add it to `NOTICE` in the same change.
- A font file added to `web/fonts/` needs its OFL text in the same folder. Do not rename or edit font files.
- Sound is synthesised in Blood. Do not add recorded audio or music files. The one exception is the voice lines in `web/voice/` (the heroes' lines and the radio transmissions in `web/voice/radio/`: 164 short mp3 clips made once with a text-to-speech model by `tools/voices.mjs`; see `NOTICE`). Do not add other audio files.
- When you copy a vendored skill again, keep `UPSTREAM.md` current: source URL, commit or tag, date, licence.

## No secrets and no machine paths in committed files
- No API keys, tokens, passwords or `.env` files.
- No absolute paths such as `/Users/<name>/` or `/opt/homebrew/`. Machine-specific settings (for example `BLOOD_WASM_LD`) belong in `.claude/settings.local.json`, which git ignores.
- Before a commit, run `git grep -n -I --untracked "/Users/\|/opt/homebrew" -- . ':!.claude/rules'`. It must print nothing. (This file is excluded because it names the patterns.)
