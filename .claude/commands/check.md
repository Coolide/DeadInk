---
description: Run the full Dead Ink verification (blood check and test, wasm build, smoke, flow, music-flow) and report what passed and what was not checked
allowed-tools: Bash(blood check *) Bash(blood test *) Bash(npm run *) Bash(node tools/music-flow.mjs) Bash(git status *) Read
---
Run the full verification for Dead Ink from the repo root, in this order. Do not fix anything. Report.

1. `cd blood && blood check`. Pass: prints `ok: check`.
2. Start `cd blood && blood test > /tmp/deadink-blood-test.log 2>&1` as a background command. It takes about 10 s. Carry on with step 3 while it runs.
3. `npm run build:wasm`. Pass: prints a line starting `ok: built deadink.init`. This rewrites the gitignored `web/wasm/deadink.wasm`.
4. Read `/tmp/deadink-blood-test.log`. Pass: the last result line has `failed=0` and `passed=` equal to `picked=`. If a test failed, quote its name and the first assertion message.
5. `npm run smoke` (about 15 s). Pass: prints `no console errors`. Record `loaded in ... ms` and the `fps` value.
6. `npm run flow` (about 1 minute). Pass: exits 0 and prints `no console errors`. It has no other pass line. Quote `slotG` after the ray gun purchase, the `perks` line and the final `retry` state.
7. `node tools/music-flow.mjs` (about 25 s). Pass: prints `ALL CHECKS PASSED`.

If `blood` is not found, tell the user to add `export PATH="$HOME/.blood/bin:$PATH"` to their shell profile and stop. If a browser tool cannot find Chromium, say so (see `.claude/rules/testing.md`) and mark the step as not run.

Steps 5 and 6 write PNGs to `shots/`, which git ignores.

Finish with this report:
- A table: step, command, pass or fail, one key number.
- **Checked**: what the passing steps cover, in one line each.
- **Not checked**: at least the sound (nobody can listen in a test), real play feel, any browser other than headless Chromium on this Mac, and `node tools/fx.mjs`, `props.mjs`, `stuck.mjs`, `pops.mjs`, `hires.mjs`, `sfx-report.mjs`. Add any step that failed to run.
