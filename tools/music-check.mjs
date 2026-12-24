// Measures a Blood music track without listening to it: level, clipping, DC, low-end share, loop seam, tempo and grid, the bass note of every bar.
//   node tools/music-check.mjs [track|new|all] [--bars]     (new = 8..12, all = 0..12; default new)
// Prints one line per measurement and PASS/FAIL for the checks that have a threshold. Nobody listens here: these are numbers, not taste.
// Tempo: an onset curve (positive change of the 10 ms RMS of the whole mix) is folded over the beat length of the track's BPM; the beat must land at the bar line.
import { readFile } from 'node:fs/promises';
import { loadBlood } from '../web/src/sim.js';
import { TRACK_NAMES } from '../web/src/audio.js';
const wasm = await readFile(new URL('../web/wasm/deadink.wasm', import.meta.url));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
import { fft, lufs } from './music-lib.mjs';
const SR = 48000, b = await loadBlood('x'), sc = b.scratch(4400000);
// what each track should be: BPM, bars, the root of the bass in each bar (midi, null = no check), loudness window for the rms
const META = {
  8: { pitched: 62, bpm: 120, bars: 22, roots: [41, 41, 41, 41, 41, 36, 37, 39, 41, 36, 41, 37, 44, 36, 41, 41, 37, 39, 41, 37, 44, 36], rms: [0.17, 0.29] },
  9: { pitched: 60, bpm: 80, bars: 14, roots: null, rms: [0.17, 0.32] },
  10: { pitched: 0, bpm: 60, bars: 11, roots: null, rms: [0.07, 0.2] },
  11: { pitched: 62, bpm: 125, bars: 22, roots: null, rms: [0.13, 0.27] },
  12: { pitched: 30, bpm: 160, bars: 28, roots: null, rms: [0.19, 0.32] },
};
// the key of each track: the pitch classes that belong to it (the scale and the notes its chords and its written passing notes use); C=0
const KEYS = {
  8: { min: 85, name: 'F minor (+ E and B from the C major chord and the flat-five of the riff; a fuzz bass has harmonics on other notes, so the bar is lower)', pcs: [5, 7, 8, 10, 0, 1, 3, 4, 11] },
  9: { min: 90, name: 'C# minor', pcs: [1, 3, 4, 6, 8, 9, 11] },
  10: { min: 93, name: 'D minor (+ C# and G# from the A major chord)', pcs: [2, 4, 5, 7, 9, 10, 0, 1, 8] },
  11: { min: 93, name: 'D major', pcs: [2, 4, 6, 7, 9, 11, 1] },
  12: { min: 85, name: 'B phrygian (distorted growl: its harmonics fall on other notes, so the bar is lower)', pcs: [11, 0, 2, 4, 6, 7, 9, 1] },
};
const OLD = { 0: [150, 24], 1: [96, 16], 2: [112.5, 16], 3: [144, 24], 4: [171.4, 24], 5: [100, 16], 6: [180, 24], 7: [64, 12] };
const args = process.argv.slice(2), want = args.find((a) => !a.startsWith('--')) ?? 'new', showBars = args.includes('--bars');
const list = want === 'new' ? [8, 9, 10, 11, 12] : want === 'all' ? [...Array(13).keys()] : [+want];
/** power spectrum of a Hann-windowed mono slice, size N (power of two); returns Float64Array of N/2 bins, bin hz = SR/N */
function spec(x, start, N) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) { const v = x[start + i] ?? 0; re[i] = v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); } fft(re, im); const p = new Float64Array(N / 2); for (let k = 0; k < N / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k]; return p; }
const fails = [], check = (ok, what) => { console.log(ok ? '  PASS' : '  FAIL', what); if (!ok) fails.push(what); };
const NAME = (t) => `${t} "${TRACK_NAMES[t]}"`;
/** renders a track and returns the numbers every check needs */
function measure(t) {
  const m = b.music(sc, t).slice(), N = m.length / 2, mono = new Float32Array(N);
  let peak = 0, sq = 0, clip = 0, dcL = 0, dcR = 0, lr = 0, ll = 0, rr = 0;
  for (let i = 0; i < N; i++) { const l = m[i * 2], r = m[i * 2 + 1]; mono[i] = (l + r) * 0.5; const a = Math.max(Math.abs(l), Math.abs(r)); if (a > peak) peak = a; if (a >= 0.999) clip++; sq += l * l + r * r; dcL += l; dcR += r; lr += l * r; ll += l * l; rr += r * r; }
  const rms = Math.sqrt(sq / (2 * N));
  // spectrum averaged over the track (4096 point frames, every 8th)
  const NN = 8192, bands = [[20, 40], [40, 120], [120, 150], [150, 400], [400, 1200], [1200, 2500], [2500, 5000], [5000, 24000]], E = bands.map(() => 0); let cen = 0, cw = 0;
  for (let s = 0; s + NN < N; s += NN * 6) { const p = spec(mono, s, NN); for (let k = 1; k < NN / 2; k++) { const f = k * SR / NN; cen += p[k] * f; cw += p[k]; bands.forEach(([a, z], j) => { if (f >= a && f < z) E[j] += p[k]; }); } }
  const tot = E.reduce((a, c) => a + c, 0), sh = E.map((e) => e / tot * 100);
  return { m, mono, N, peak, rms, lufs: lufs(m, N), clip, dc: Math.max(Math.abs(dcL), Math.abs(dcR)) / N, corr: lr / Math.sqrt(ll * rr), crest: peak / rms, sh, bands, centroid: cen / cw };
}
/** how loud each 100 ms is (rms of the mono mix), to find holes and to show the arc */
function winRms(mono, w) { const out = []; for (let s = 0; s + w <= mono.length; s += w) { let q = 0; for (let i = s; i < s + w; i++) q += mono[i] * mono[i]; out.push(Math.sqrt(q / w)); } return out; }
/** tempo and grid: onset curve from 10 ms RMS, folded at the expected beat; returns the best BPM near the expected one and where the beat lands (ms after the bar line) */
function tempo(mono, bpm) {
  const W = 480, env = winRms(mono, W), on = env.map((v, i) => (i ? Math.max(0, v - env[i - 1]) : 0));
  const score = (bp) => { const period = 60 / bp * SR / W; let s = 0, n = 0; for (let k = 0; k * period < on.length - 2; k++) { const i = k * period, a = Math.floor(i), f = i - a; s += on[a] * (1 - f) + on[a + 1] * f; n++; } return s / n; };
  let best = 0, bb = bpm; for (let bp = bpm * 0.9; bp <= bpm * 1.1; bp += bpm * 0.0005) { const s = score(bp); if (s > best) { best = s; bb = bp; } }
  const period = 60 / bpm * SR / W, fold = new Float64Array(16); for (let i = 0; i < on.length; i++) fold[Math.floor(((i % period) / period) * 16) % 16] += on[i];
  let bi = 0; fold.forEach((v, i) => { if (v > fold[bi]) bi = i; });
  const off = bi > 8 ? bi - 16 : bi, flat = Math.max(...fold) / (fold.reduce((a, c) => a + c, 0) / 16);
  return { bestBpm: bb, atExpected: score(bpm), atBest: best, offsetMs: off * (60 / bpm * 1000 / 16), peakiness: flat };
}
/** the strongest note in 30-300 Hz over each bar: midi number of the strongest bin (parabolic), and its pitch class */
function barRoots(mono, six, bars) {
  const barF = 16 * six, N = 65536, out = [];
  for (let k = 0; k < bars; k++) {
    const p = spec(mono, Math.min(k * barF + Math.floor((barF - N) / 2), mono.length - N), N), lo = Math.floor(30 * N / SR), hi = Math.floor(300 * N / SR); let bi = lo;
    // weight a bin by its pitch class energy: sum the energy of the same pitch class across octaves, then take the best class
    const pc = new Float64Array(12); for (let i = lo; i < hi; i++) { const f = i * SR / N, midi = 69 + 12 * Math.log2(f / 440), r = Math.round(midi); if (Math.abs(midi - r) < 0.35) pc[((r % 12) + 12) % 12] += p[i]; }
    let best = 0; pc.forEach((v, i) => { if (v > pc[best]) best = i; }); out.push(best);
    void bi;
  }
  return out;
}
/** how much of the pitched energy (55 Hz to 2 kHz, bins within 35 cents of a note) sits on the pitch classes of the key */
function keyFit(mono, pcs) {
  const NN = 16384, pc = new Float64Array(12); let tot = 0;
  for (let s = 0; s + NN < mono.length; s += NN * 3) { const p = spec(mono, s, NN); for (let k = Math.floor(55 * NN / SR); k < Math.floor(2000 * NN / SR); k++) { const f = k * SR / NN, midi = 69 + 12 * Math.log2(f / 440), r = Math.round(midi); if (Math.abs(midi - r) > 0.35) continue; pc[((r % 12) + 12) % 12] += p[k]; tot += p[k]; } }
  let inKey = 0; for (const c of pcs) inKey += pc[c]; return { share: inKey / tot * 100, pc: Array.from(pc, (v) => v / tot * 100) };
}
const NOTE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const table = [];
for (const t of list) {
  const meta = META[t], six = Math.round(60 / (meta ? meta.bpm : OLD[t][0]) * SR / 4), t0 = performance.now(), r = measure(t), ms = performance.now() - t0;
  console.log(`\n== track ${NAME(t)}: ${r.N} frames (${(r.N / SR).toFixed(2)} s), measured and rendered in ${ms.toFixed(0)} ms`);
  console.log(`  peak ${r.peak.toFixed(3)}  rms ${r.rms.toFixed(3)}  loudness ${r.lufs.toFixed(1)} LUFS (K-weighted, ungated)  crest ${r.crest.toFixed(1)}  samples at or over 0.999: ${r.clip}  dc ${r.dc.toExponential(1)}  L/R correlation ${r.corr.toFixed(2)}  centroid ${r.centroid.toFixed(0)} Hz`);
  console.log('  band share % ' + r.bands.map(([a, z], j) => `${a}-${z}:${r.sh[j].toFixed(1)}`).join('  '));
  const low = r.sh[1] + r.sh[0], s40 = r.sh[1], b150 = r.sh[0] + r.sh[1] + r.sh[2];
  console.log(`  40-120 Hz share ${s40.toFixed(1)} %, 20-150 Hz share ${b150.toFixed(1)} %`);
  table.push({ t, s40, b150, rms: r.rms, peak: r.peak, lufs: r.lufs });
  if (!meta) continue;
  const wr = winRms(r.mono, 4800), quiet = Math.min(...wr.slice(20, -1)), fr = meta.bars * 16 * six;
  check(r.N === fr, `length is ${meta.bars} bars of ${meta.bpm} BPM = ${fr} frames (got ${r.N})`);
  check(r.peak > 0.8 && r.peak <= 0.86 && r.clip === 0, `peak ${r.peak.toFixed(3)} is in 0.80-0.86 and nothing reaches 0.999`);
  check(r.rms >= meta.rms[0] && r.rms <= meta.rms[1], `rms ${r.rms.toFixed(3)} is inside ${meta.rms[0]}-${meta.rms[1]} (the old tracks are 0.18-0.27, calm 0.09)`);
  check(r.dc < 0.003, `no DC offset (${r.dc.toExponential(1)})`);
  check(quiet > 0.012, `no hole: after the first two seconds the quietest 100 ms has rms ${quiet.toFixed(3)}`);
  // the seam: step across the wrap compared with the steps inside, and the loudness each side of it
  let big = 0, sum = 0; for (let i = 1; i < r.N; i++) for (let c = 0; c < 2; c++) { const d = Math.abs(r.m[i * 2 + c] - r.m[(i - 1) * 2 + c]); sum += d; if (d > big) big = d; }
  const wrap = Math.max(Math.abs(r.m[0] - r.m[(r.N - 1) * 2]), Math.abs(r.m[1] - r.m[(r.N - 1) * 2 + 1])), mean = sum / (2 * (r.N - 1)), rl = winRms(r.mono.subarray(r.N - 4800), 4800)[0], rf = winRms(r.mono, 4800)[0];
  check(wrap <= big * 0.6, `loop seam: step across the wrap ${wrap.toFixed(4)} is ${(wrap / big * 100).toFixed(0)} % of the biggest step inside (${big.toFixed(4)}), ${(wrap / mean).toFixed(1)}x the mean step`);
  console.log(`  seam loudness: last 100 ms ${rl.toFixed(3)}, first 100 ms ${rf.toFixed(3)}`);
  const tp = tempo(r.mono, meta.bpm);
  check(Math.abs(tp.bestBpm - meta.bpm) / meta.bpm < 0.01 && Math.abs(tp.offsetMs) <= 70 / 2, `tempo: strongest beat period ${tp.bestBpm.toFixed(1)} BPM (want ${meta.bpm}), beat lands ${tp.offsetMs.toFixed(0)} ms from the bar line, beat peak ${tp.peakiness.toFixed(2)}x the flat average`);
  const pm = (() => { const st = b.music(sc, 1000 + 100 * (t - 8) + meta.pitched), mm = new Float32Array(st.length / 2); for (let i = 0; i < mm.length; i++) mm[i] = (st[i * 2] + st[i * 2 + 1]) * 0.5; return mm; })(), kf = keyFit(pm, KEYS[t].pcs), top = kf.pc.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([v, i]) => `${NOTE[i]} ${v.toFixed(0)}%`).join(', ');
  check(kf.share > KEYS[t].min, `key fit (the pitched groups alone, no drums or risers): ${kf.share.toFixed(1)} % of the pitched energy is on the notes of ${KEYS[t].name}, bar ${KEYS[t].min} % (strongest: ${top})`);
  if (meta.roots) { const bs = b.music(sc, 1000 + 100 * (t - 8) + (meta.bassStem ?? 2)), bm = new Float32Array(bs.length / 2); for (let i = 0; i < bm.length; i++) bm[i] = (bs[i * 2] + bs[i * 2 + 1]) * 0.5; const got = barRoots(bm, six, meta.bars), want = meta.roots.map((m) => m % 12), bad = got.map((g, i) => (g === want[i] ? null : i)).filter((i) => i !== null); check(bad.length <= 2, `bass pitch class per bar (bass stem alone): ${got.length - bad.length} of ${got.length} bars have the intended root (${bad.length ? 'off: bars ' + bad.map((i) => `${i} wanted ${NOTE[want[i]]} got ${NOTE[got[i]]}`).join(', ') : 'all'})`); }
  if (showBars) { const nb = meta.bars, bar = Math.floor(r.N / nb), per = []; for (let k = 0; k < nb; k++) { let q = 0; for (let i = k * bar; i < (k + 1) * bar; i++) q += r.mono[i] * r.mono[i]; per.push(Math.sqrt(q / bar).toFixed(2)); } console.log('  rms per bar: ' + per.join(' ')); }
}
if (list.length > 1) {
  console.log('\n== 40-120 Hz share of the spectrum, new tracks against the old ones');
  const old = []; for (const t of [0, 1, 2, 3, 4, 5, 6]) { const r = measure(t); old.push({ t, s40: r.sh[1], b150: r.sh[0] + r.sh[1] + r.sh[2], rms: r.rms, peak: r.peak, lufs: r.lufs }); }
  for (const o of [...old, ...table]) console.log(`  track ${NAME(o.t).padEnd(22)} 40-120 Hz ${o.s40.toFixed(1).padStart(5)} %   20-150 Hz ${o.b150.toFixed(1).padStart(5)} %   rms ${o.rms.toFixed(3)}  peak ${o.peak.toFixed(3)}  ${o.lufs.toFixed(1)} LUFS`);
  const maxOld = Math.max(...old.map((o) => o.s40)), n9 = table.find((o) => o.t === 9);
  if (n9) check(n9.s40 > maxOld + 5, `track 9 has the most 40-120 Hz energy: ${n9.s40.toFixed(1)} % against ${maxOld.toFixed(1)} % for the loudest-bass old track`);
}
console.log(fails.length ? `\nFAILED: ${fails.length} check(s)` : '\nALL CHECKS PASSED');
process.exit(fails.length ? 1 : 0);
