# Claude Code setup for Dead Ink

This folder is the project configuration for [Claude Code](https://code.claude.com/docs). `CLAUDE.md` in the repo root imports `AGENTS.md` (the project description) and points here.

## What is where

| Path | What it is for |
| --- | --- |
| `settings.json` | Shared settings: permissions (safe commands allowed, `git commit` and `git push` ask, `rm -rf`, `git reset --hard` and force pushes denied) and `skillOverrides`. No machine-specific paths. |
| `settings.local.json` | **Personal. Git ignores it.** Holds `BLOOD_WASM_LD`, the path of `wasm-ld` on the author's Mac. Copy the idea, not the file: set your own path if `npm run build:wasm` cannot find `wasm-ld`. |
| `rules/` | Short rules. `blood.md`, `shell.md` and `look.md` load when Claude touches matching files. `testing.md` and `open-source.md` always load. |
| `skills/` | `blood` (Blood language reference), `add-gun` (checklist for a new gun, run `/add-gun`), `ps2` and `low-poly` (reference copies, see below). |
| `commands/` | `/check` runs the full verification. `/play` starts the server and opens the game. |
| `agents/` | `sound-designer`, `blood-engineer`, `playtester`. |
| `agent-memory/` | Notes that `sound-designer` keeps between sessions (`memory: project`). The agent writes `MEMORY.md` itself. |
| `workflows/` | `release-check.js`, run as `/release-check`. |
| `output-styles/` | `playtest-report.md`: plain reports that end with "Checked" and "Not checked". |

## Setup on your machine
- `blood` must be on your PATH: `export PATH="$HOME/.blood/bin:$PATH"` in your shell profile.
- `npm install` once. `npm run build:wasm` builds `web/wasm/deadink.wasm`, which git ignores.
- The browser tools (`smoke`, `flow` and the rest) look for Playwright's Chromium under `~/Library/Caches/ms-playwright/`. They run on Apple Silicon macOS.

## Using it
- `/check`: runs `blood check`, `blood test`, `npm run build:wasm`, `npm run smoke`, `npm run flow` and `node tools/music-flow.mjs` in order. It reports pass or fail per step and a "Not checked" list. It takes about two minutes.
- `/play`: starts `npm start` if nothing answers on port 5173, then opens http://localhost:5173/web/game.html.
- Agents: ask for one by name ("use the playtester agent to run the flow test"), or write `@agent-sound-designer ...`. `blood-engineer` preloads the `blood` skill. `playtester` has no Edit or Write tool.
- `/release-check`: a saved workflow. One agent builds and tests, four run `smoke`, `flow`, `music-flow` and `fx` in parallel, one writes the report. It needs dynamic workflows turned on (`/config`) and asks for approval before it runs.
- Output style: pick "Playtest report" under Output style in `/config`. Restart Claude Code after the file is added.

## Third-party skills
Copied unchanged into `skills/`. Each folder has its own `LICENSE` and an `UPSTREAM.md` with the source, version and date.

| Skill | Source | Licence |
| --- | --- | --- |
| `blood` | https://github.com/anomalyco/blood, folder `skills/blood` (toolchain v0.0.20) | MIT, Copyright (c) 2026 Anomaly |
| `ps2` | https://github.com/artemnovitckii/claude-animation-skills, `skills/ps2/SKILL.md` (commit `e225238a715e5533c0c8f1579eb159a2b849760a`) | MIT, Copyright (c) 2026 Artem Novitckii |
| `low-poly` | https://github.com/artemnovitckii/claude-animation-skills, `skills/low-poly/SKILL.md` (same commit) | MIT, Copyright (c) 2026 Artem Novitckii |

`ps2` and `low-poly` are reference copies of a reel builder skill from github.com/artemnovitckii/claude-animation-skills. Their build scripts (`build.py`, `template.html`, `kit/`) are not included, so the skills cannot build anything here. `settings.json` sets both to `user-invocable-only`, which hides them from Claude. Dead Ink only uses the look: `web/kit/ps2.js` and `rules/look.md`.
