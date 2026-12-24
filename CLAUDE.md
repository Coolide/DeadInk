@AGENTS.md

## Claude Code setup
All Claude config is in `.claude/`. `.claude/README.md` has the full table.
- Rules: `.claude/rules/`. `blood.md` (Blood code), `shell.md` (web JS) and `look.md` (PS2 and low-poly look) load for matching files. `testing.md` and `open-source.md` always load.
- Skills: `.claude/skills/`. `blood` (language reference), `add-gun` (run `/add-gun`), and the reference copies `ps2` and `low-poly` (hidden from Claude by `skillOverrides`).
- Commands: `/check` (full verification), `/play` (start the server and open the game).
- Agents: `sound-designer`, `blood-engineer`, `playtester` in `.claude/agents/`.
- Workflow: `/release-check` (`.claude/workflows/release-check.js`).
- Output style: `.claude/output-styles/playtest-report.md`.
- `.claude/settings.json` is shared. `.claude/settings.local.json` is personal (Mac paths) and git ignores it.

## Verification
- A change to `blood/*.blood` is not done until `cd blood && blood check`, `blood test`, `npm run build:wasm` and `npm run smoke` have run.
- Say what you ran, with the line that shows the result.
- End every verification with "Checked" and "Not checked". Nobody can listen to audio in a test, so never write that a sound "sounds good". Report numbers from `node tools/sfx-report.mjs` or `node tools/music-wav.mjs`.
- Screenshots written by the tools go to `shots/`, which git ignores.
