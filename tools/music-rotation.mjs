// The order the music director picks tracks in, played out over a long game without a browser or any audio (nobody listens here: this is the pick logic).
//   node tools/music-rotation.mjs
// A wave is taken as 75 s and a track as 40 s, so a game of 25 waves is about 47 picks. Checks: the same track never plays twice in a row, the boss track (6) and the calm track (7) are never
// picked, the angry track (12) is never picked before wave 6, is picked about every 3rd time from wave 6 and every 2nd time from wave 12, every track of ROTATION comes up, and the
// angry track never follows a fast track (FAST) and no more than two fast tracks (144 BPM or more: 0, 3, 4, 12) play in a row.
import { Sound, ROTATION, ANGRY, FAST, TRACK_NAMES } from '../web/src/audio.js';
const QUICK = new Set([0, 3, 4, 12]);   // 150, 144, 171 and 160 BPM; the others are 60 to 125
const fails = [], check = (ok, what) => { console.log(ok ? '  PASS' : '  FAIL', what); if (!ok) fails.push(what); };
let wave = 1; const s = new Sound({ view: () => [] }); s._wave = () => wave;
const WAVE_S = 75, TRACK_S = 40, seqs = [];
for (let start = 0; start < ROTATION.length; start += 3) {
  // three games, each one starting on a different track of the rotation (the game picks the first one at random)
  s.since = 0; s.oi = start; s.cur = { track: ROTATION[start] }; wave = 1; const picks = [{ w: 1, t: ROTATION[start] }];
  for (let i = 1, tm = 0; i < 48; i++) { tm += TRACK_S; wave = 1 + Math.floor(tm / WAVE_S); const t = s._pickNext(); picks.push({ w: wave, t }); s.cur = { track: t }; }
  seqs.push(picks);
  console.log(`\ngame starting on ${ROTATION[start]} "${TRACK_NAMES[ROTATION[start]]}": ` + picks.slice(0, 16).map((p) => `w${p.w}:${p.t}`).join(' ') + ' ...');
}
const all = seqs.flat();
check(seqs.every((p) => p.every((x, i) => i === 0 || x.t !== p[i - 1].t)), 'the same track never plays twice in a row (3 games, 48 picks each)');
check(all.every((p) => p.t !== 6 && p.t !== 7), 'the boss track (6) and the calm track (7) are never picked by the rotation');
check(all.filter((p) => p.w < ANGRY.from).every((p) => p.t !== ANGRY.track), `the angry track (${ANGRY.track}) never comes before wave ${ANGRY.from}`);
const share = (lo, hi) => { const a = all.filter((p) => p.w >= lo && p.w < hi); return a.filter((p) => p.t === ANGRY.track).length / a.length; };
check(share(ANGRY.from, 12) > 0.22 && share(ANGRY.from, 12) < 0.4, `waves ${ANGRY.from} to 11: the angry track is ${(share(ANGRY.from, 12) * 100).toFixed(0)} % of the picks (about every 3rd)`);
check(share(12, 99) > 0.4 && share(12, 99) < 0.6, `from wave 12: the angry track is ${(share(12, 99) * 100).toFixed(0)} % of the picks (about every 2nd)`);
for (const p of seqs) { const seen = new Set(p.map((x) => x.t)); check(ROTATION.every((t) => seen.has(t)), `every one of the ${ROTATION.length} tracks of the rotation comes up in a game of ${p.length} picks (${[...seen].length} different tracks heard)`); }
const runs = seqs.map((p) => { let best = 0, run = 0; for (const x of p) { run = QUICK.has(x.t) ? run + 1 : 0; best = Math.max(best, run); } return best; });
check(runs.every((n) => n <= 2), `no more than two fast tracks (144 BPM or more) in a row (longest runs: ${runs.join(', ')})`);
check(seqs.every((p) => p.every((x, i) => i === 0 || x.t !== ANGRY.track || !FAST.has(p[i - 1].t))), 'the angry track never comes straight after one of the fast tracks 0, 3, 4');
console.log(fails.length ? `\nFAILED: ${fails.length} check(s)` : '\nALL CHECKS PASSED');
process.exit(fails.length ? 1 : 0);
