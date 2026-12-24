export const meta = {
  name: 'release-check',
  description: 'Build the Dead Ink wasm and run the Blood tests, run smoke, flow, music-flow and fx in parallel, then write a release report that lists what was not checked',
  phases: ['Build', 'Play', 'Report'],
}

const result = {
  type: 'object',
  required: ['name', 'passed', 'notes'],
  properties: {
    name: { type: 'string' },
    passed: { type: 'boolean' },
    notes: { type: 'string' },
    notChecked: { type: 'string' },
  },
}

const common = `You are one step of the Dead Ink release check. Work from the repo root. Do not edit, create or delete any file, and run no git command that changes state. Report only what the commands print. If a command fails or cannot run, set passed to false and say why in notes. In notChecked, say what this step does not cover.`

phase('Build')
const build = await agent(
  `${common}

Run these in order and stop at the first failure:
1. cd blood && blood check  (pass: prints "ok: check")
2. cd blood && blood test  (takes about 10 s; pass: failed=0 and passed equals picked)
3. npm run build:wasm  (rewrites the gitignored web/wasm/deadink.wasm; pass: a line starting "ok: built deadink.init")
If "blood" is not found, report that $HOME/.blood/bin must be on PATH.
Return name "build". In notes give the test counts and the build line.`,
  { label: 'Build wasm, check and test', schema: result },
)

phase('Play')
const built = !!(build && build.passed)
if (!built) log('The build did not pass, so the browser checks were skipped.')
const play = built
  ? await parallel([
      () => agent(
        `${common}

Run: npm run smoke  (about 15 s). Pass: it prints "no console errors".
Return name "smoke". In notes give the load time in ms, the fps value, and wave, kills and hp from the state line. Other browser checks run at the same time, so say that fps is not a benchmark.`,
        { label: 'smoke', schema: result },
      ),
      () => agent(
        `${common}

Run: npm run flow  (about 1 minute). Pass: it exits 0 and prints "no console errors". It prints no other pass line.
Return name "flow". In notes quote: slotG after the ray gun purchase, the perks line, the final retry state. It writes PNGs to shots/, which git ignores.`,
        { label: 'flow', schema: result },
      ),
      () => agent(
        `${common}

Run: node tools/music-flow.mjs  (about 25 s). Pass: it prints "ALL CHECKS PASSED".
Return name "music-flow". In notes list the order of tracks heard, and any line that did not start with "ok". It does not play audio through speakers: put that in notChecked.`,
        { label: 'music-flow', schema: result },
      ),
      () => agent(
        `${common}

Run: node tools/fx.mjs  (about 20 s). Pass: it exits 0 and prints "no console errors". That only proves it ran. Then open shots/x1-window-a.png, shots/x3-outline.png and shots/x6-ray-a.png with the Read tool and say in one sentence each what is visible.
Return name "fx". It writes PNGs to shots/, which git ignores. Put the other shots/x*.png files you did not open in notChecked.`,
        { label: 'fx', schema: result },
      ),
    ])
  : []

phase('Report')
const report = await agent(
  `You are writing the final release-check report for Dead Ink. Do not run any command.

Build step (JSON): ${JSON.stringify(build)}
Browser steps (JSON array, a null entry means that agent was stopped or failed, so report it as not run): ${JSON.stringify(play)}

Write plain, short text with numbers and file names, and no hype:
1. One line: ready or not ready, and why.
2. A table: step, pass or fail, one key number.
3. "Checked": what the passing steps cover, one line each.
4. "Not checked": every notChecked entry above, plus always these: how any sound or music sounds to a person (nobody can listen in a test); motion and feel (screenshots are single frames); browsers and machines other than headless Chromium on this Mac; frame rates measured while four checks shared the machine; and the tools this workflow does not run: blood lint, node tools/props.mjs, stuck.mjs, pops.mjs, hires.mjs, sfx-report.mjs, node tools/music-wav.mjs.
5. Say that the screenshots in shots/ are git-ignored and are not part of the change.`,
  { label: 'Final report' },
)

return report
