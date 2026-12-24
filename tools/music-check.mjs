// Measures a Blood music track without listening to it: level, clipping, DC, low-end share, loop seam, tempo and grid, the key, the bass note of every bar; for track 8 the rhythm of the
// fuzz-bass riff, the backbeat and the vibrato of the falsetto; for several tracks a mood fingerprint (tempo, notes a second, loudness arc, centroid, bass share) that must tell the new tracks apart.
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

/** mono mix of a stem render (id 1000 + 100 * (track - 8) + mask, mask bit g = group g): one group of instruments alone */
function stemMono(t, mask) { const st = b.music(sc, 1000 + 100 * (t - 8) + mask), mm = new Float32Array(st.length / 2); for (let i = 0; i < mm.length; i++) mm[i] = (st[i * 2] + st[i * 2 + 1]) * 0.5; return mm; }
const rmsOf = (x, s, n) => { let q = 0; for (let i = s; i < s + n; i++) q += x[i] * x[i]; return Math.sqrt(q / n); };
/** the sixteenths of one bar where the bass starts a note: the first 10 ms of the slot is at least 1.5x as loud as the 10 ms before it and not tiny next to the loudest slot */
function bassOnsets(x, bar, six) {
  const e = [], pre = []; let mx = 0;
  for (let s = 0; s < 16; s++) { const at = (bar * 16 + s) * six; e.push(rmsOf(x, at + 100, 480)); pre.push(rmsOf(x, Math.max(0, at - 580), 480)); mx = Math.max(mx, e[s]); }
  return e.map((v, s) => (v > 0.12 * mx && v > 1.5 * pre[s] ? s : -1)).filter((s) => s >= 0);
}
/** energy of x between lo and hi Hz in the span [s, s + n) (1024 point frames) */
function bandEnergy(x, s, n, lo, hi) { const NN = 1024; let e = 0; for (let st = s; st + NN <= s + n; st += NN / 2) { const re = new Float64Array(NN), im = new Float64Array(NN); for (let i = 0; i < NN; i++) re[i] = (x[st + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / NN)); fft(re, im); for (let k = 1; k < NN / 2; k++) { const f = k * SR / NN; if (f >= lo && f < hi) e += re[k] * re[k] + im[k] * im[k]; } } return e; }
/** pitch track of a held note by autocorrelation (2400 samples, every 10 ms, parabolic peak): cents from f0 for each frame */
function pitchTrack(x, t0, t1, f0) {
  const W = 2400, lagMin = Math.floor(SR / (f0 * 1.2)), lagMax = Math.ceil(SR / (f0 * 0.83)), out = [];
  for (let t = t0; t < t1; t += 0.01) {
    const s = Math.floor(t * SR), r = []; let e1 = 0; for (let i = 0; i < W; i++) e1 += x[s + i] ** 2;
    for (let lag = lagMin - 1; lag <= lagMax + 1; lag++) { let c = 0, e2 = 0; for (let i = 0; i < W; i++) { c += x[s + i] * x[s + i + lag]; e2 += x[s + i + lag] ** 2; } r.push(c / Math.sqrt(e1 * e2 + 1e-12)); }
    let bi = 1; for (let i = 1; i < r.length - 1; i++) if (r[i] > r[bi]) bi = i;
    const d = r[bi - 1] - 2 * r[bi] + r[bi + 1], lag = lagMin - 1 + bi + (d ? 0.5 * (r[bi - 1] - r[bi + 1]) / d : 0);
    out.push(1200 * Math.log2(SR / lag / f0));
  }
  return out;
}
/** how a track moves, in five numbers: notes a second (rises of the 10 ms rms, one per 60 ms at most), loudness arc (90th minus 10th percentile of the 1 s levels, dB), spectral centroid, share of 40-120 Hz */
function moodOf(mono, sh40, centroid, bpm) {
  const W = 480, env = []; for (let s = 0; s + W <= mono.length; s += W) env.push(rmsOf(mono, s, W));
  let on = 0, last = -99; for (let i = 3; i < env.length; i++) if (env[i] > env[i - 2] * 1.25 + 0.01 && env[i] >= env[i - 1] && i - last >= 6) { on++; last = i; }
  const sec = []; for (let s = 0; s + SR <= mono.length; s += SR) sec.push(20 * Math.log10(rmsOf(mono, s, SR) + 1e-9));
  const srt = sec.sort((a, c) => a - c);
  return { bpm, onsets: on / (mono.length / SR), arc: srt[Math.floor(srt.length * 0.9)] - srt[Math.floor(srt.length * 0.1)], centroid, bass: sh40 };
}
/** the two ears below `fc` Hz (an FFT low-pass over the whole track): their correlation, and how much the mono sum loses against the stereo rms (dB; 0 = nothing, a wide low end loses some on a phone or one earbud) */
function lowStereo(m, N, fc) {
  let NF = 1; while (NF < N) NF *= 2; const lp = (c) => { const re = new Float64Array(NF), im = new Float64Array(NF); for (let i = 0; i < N; i++) re[i] = m[i * 2 + c]; fft(re, im); const k0 = Math.floor(fc * NF / SR); for (let k = k0; k <= NF - k0; k++) { re[k] = 0; im[k] = 0; } for (let k = 0; k < NF; k++) im[k] = -im[k]; fft(re, im); const o = new Float64Array(N); for (let i = 0; i < N; i++) o[i] = re[i] / NF; return o; };
  const l = lp(0), r = lp(1); let lr = 0, ll = 0, rr = 0, mm = 0; for (let i = 0; i < N; i++) { lr += l[i] * r[i]; ll += l[i] ** 2; rr += r[i] ** 2; mm += ((l[i] + r[i]) / 2) ** 2; }
  return { corr: lr / Math.sqrt(ll * rr + 1e-30), monoLoss: 10 * Math.log10(((ll + rr) / 2) / (mm + 1e-30)) };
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
  table.push({ t, s40, b150, rms: r.rms, peak: r.peak, lufs: r.lufs, mood: moodOf(r.mono, s40, r.centroid, meta ? meta.bpm : OLD[t][0]) });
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
  const ls = lowStereo(r.m, r.N, 150);
  check(ls.corr > 0.9, `low end is mono-safe: the two ears under 150 Hz have correlation ${ls.corr.toFixed(2)} (want over 0.9), the mono sum loses ${ls.monoLoss.toFixed(1)} dB against the stereo rms there (the old Zimmer tracks 1, 3, 6: correlation 0.37 to 0.49)`);
  const pm = (() => { const st = b.music(sc, 1000 + 100 * (t - 8) + meta.pitched), mm = new Float32Array(st.length / 2); for (let i = 0; i < mm.length; i++) mm[i] = (st[i * 2] + st[i * 2 + 1]) * 0.5; return mm; })(), kf = keyFit(pm, KEYS[t].pcs), top = kf.pc.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([v, i]) => `${NOTE[i]} ${v.toFixed(0)}%`).join(', ');
  check(kf.share > KEYS[t].min, `key fit (the pitched groups alone, no drums or risers): ${kf.share.toFixed(1)} % of the pitched energy is on the notes of ${KEYS[t].name}, bar ${KEYS[t].min} % (strongest: ${top})`);
  if (meta.roots) { const bs = b.music(sc, 1000 + 100 * (t - 8) + (meta.bassStem ?? 2)), bm = new Float32Array(bs.length / 2); for (let i = 0; i < bm.length; i++) bm[i] = (bs[i * 2] + bs[i * 2 + 1]) * 0.5; const got = barRoots(bm, six, meta.bars), want = meta.roots.map((m) => m % 12), bad = got.map((g, i) => (g === want[i] ? null : i)).filter((i) => i !== null); check(bad.length <= 2, `bass pitch class per bar (bass stem alone): ${got.length - bad.length} of ${got.length} bars have the intended root (${bad.length ? 'off: bars ' + bad.map((i) => `${i} wanted ${NOTE[want[i]]} got ${NOTE[got[i]]}`).join(', ') : 'all'})`); }
  if (t === 8) {
    // the hook: the bass starts a note on these sixteenths of a bar, the same in the verse and the chorus (written in m2_g_riff 0 and 1); at least three of them are the odd sixteenths, which is the syncopation
    const bm = stemMono(8, 2), want = [0, 2, 3, 5, 7, 10, 12, 14, 15], bad = [];
    for (const bar of [1, 2, 3, 10, 11, 18]) { const got = bassOnsets(bm, bar, six); if (got.join() !== want.join()) bad.push(`bar ${bar}: ${got.join(',')}`); }
    check(bad.length === 0, `fuzz-bass riff rhythm: the bass starts notes on sixteenths ${want.join(',')} in bars 1, 2, 3, 10, 11, 18 (${bad.length ? 'differs: ' + bad.join('; ') : 'all six match'}), ${want.filter((s) => s % 2).length} of ${want.length} on odd sixteenths`);
    // the backbeat: in the drums, the 1-3 kHz band (snare and clap) at beats 2 and 4 against beats 1 and 3, over verse bars 2-4 and chorus bars 10-12
    const dm = stemMono(8, 1); let back = 0, down = 0, hats = 0, hatsOff = 0;
    for (const bar of [2, 3, 4, 10, 11, 12]) { for (const s of [4, 12]) back += bandEnergy(dm, (bar * 16 + s) * six, six * 2, 1000, 3000); for (const s of [0, 8]) down += bandEnergy(dm, (bar * 16 + s) * six, six * 2, 1000, 3000); for (const s of [1, 3, 5, 7, 9, 11, 13, 15]) hats += bandEnergy(dm, (bar * 16 + s) * six, six, 6000, 16000); for (const s of [2, 6, 10, 14]) hatsOff += bandEnergy(dm, (bar * 16 + s) * six, six, 6000, 16000); }
    check(back > 8 * down, `backbeat: the 1-3 kHz energy (snare and handclap) on beats 2 and 4 is ${(back / down).toFixed(0)}x the energy on beats 1 and 3 (bar: 8x)`);
    console.log(`  hats: 6-16 kHz energy on the odd sixteenths is ${(10 * Math.log10(hats / 8 / (hatsOff / 4))).toFixed(1)} dB against the eighth-note offbeats (the hats play every sixteenth; the odd ones are the ghost notes)`);
    // the falsetto: a held F5 in bar 14 (28 s): the pitch moves with a vibrato of 4.5 to 7 Hz, and the fundamental is the strongest of the first four harmonics (a flute-like, breathy spectrum, not a saw)
    const lead = stemMono(8, 16), pt = pitchTrack(lead, 28.3, 29.7, 698.46), mean = pt.reduce((a, c) => a + c, 0) / pt.length, dev = pt.map((c) => c - mean), sm = dev.map((v, i) => (dev[Math.max(0, i - 1)] + v + dev[Math.min(dev.length - 1, i + 1)]) / 3);
    let zc = 0; for (let i = 1; i < sm.length; i++) if ((sm[i - 1] < 0) !== (sm[i] < 0)) zc++;
    const rate = zc / 2 / (pt.length * 0.01), depth = Math.max(...sm) - Math.min(...sm), NN = 16384, re = new Float64Array(NN), im = new Float64Array(NN), s0 = Math.floor(28.5 * SR); for (let i = 0; i < NN; i++) re[i] = lead[s0 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / NN)); fft(re, im);
    const hp = [1, 2, 3, 4].map((h) => { let mx = 0; for (let k = Math.floor(698.46 * h * 0.97 * NN / SR); k <= Math.ceil(698.46 * h * 1.03 * NN / SR); k++) mx = Math.max(mx, Math.hypot(re[k], im[k])); return mx; });
    check(rate >= 4.5 && rate <= 7 && depth >= 30 && depth <= 150 && hp[0] > Math.max(hp[1], hp[2], hp[3]), `falsetto on a held F5 (bar 14): vibrato ${rate.toFixed(1)} Hz (want 4.5-7), ${depth.toFixed(0)} cents peak to peak (want 30-150), harmonics 2-4 are ${hp.slice(1).map((h) => (20 * Math.log10(h / hp[0])).toFixed(0)).join(', ')} dB under the fundamental`);
  }
  if (showBars) { const nb = meta.bars, bar = Math.floor(r.N / nb), per = []; for (let k = 0; k < nb; k++) { let q = 0; for (let i = k * bar; i < (k + 1) * bar; i++) q += r.mono[i] * r.mono[i]; per.push(Math.sqrt(q / bar).toFixed(2)); } console.log('  rms per bar: ' + per.join(' ')); }
}
if (list.length > 1) {
  console.log('\n== 40-120 Hz share of the spectrum, new tracks against the old ones');
  const old = []; for (const t of [0, 1, 2, 3, 4, 5, 6]) { const r = measure(t); old.push({ t, s40: r.sh[1], b150: r.sh[0] + r.sh[1] + r.sh[2], rms: r.rms, peak: r.peak, lufs: r.lufs, mood: moodOf(r.mono, r.sh[1], r.centroid, OLD[t][0]) }); }
  for (const o of [...old, ...table]) console.log(`  track ${NAME(o.t).padEnd(22)} 40-120 Hz ${o.s40.toFixed(1).padStart(5)} %   20-150 Hz ${o.b150.toFixed(1).padStart(5)} %   rms ${o.rms.toFixed(3)}  peak ${o.peak.toFixed(3)}  ${o.lufs.toFixed(1)} LUFS`);

  // the mood fingerprint: five numbers per track. Two new tracks count as different when at least three of the five differ by a quarter or more (the loudness arc: 2.5 dB)
  console.log('\n== mood fingerprint (tempo, notes a second, loudness arc, spectral centroid, 40-120 Hz share)');
  const all = [...old, ...table];
  for (const o of all) { const m = o.mood; console.log(`  track ${NAME(o.t).padEnd(22)} ${m.bpm.toFixed(0).padStart(3)} BPM  ${m.onsets.toFixed(1).padStart(4)} notes/s  arc ${m.arc.toFixed(1).padStart(4)} dB  centroid ${m.centroid.toFixed(0).padStart(3)} Hz  bass ${m.bass.toFixed(0).padStart(2)} %`); }
  const nw = table.filter((o) => o.t >= 8), rel = (a, c) => Math.abs(a - c) / Math.max(a, c), diff = (x, y) => [rel(x.bpm, y.bpm) >= 0.25, rel(x.onsets, y.onsets) >= 0.25, Math.abs(x.arc - y.arc) >= 2.5, rel(x.centroid, y.centroid) >= 0.25, rel(x.bass, y.bass) >= 0.25].filter(Boolean).length;
  const pairs = []; for (let i = 0; i < nw.length; i++) for (let j = i + 1; j < nw.length; j++) pairs.push([nw[i].t, nw[j].t, diff(nw[i].mood, nw[j].mood)]);
  if (nw.length > 1) check(pairs.every((p) => p[2] >= 3), `every pair of new tracks differs in at least 3 of the 5 numbers (fewest: ${Math.min(...pairs.map((p) => p[2]))} of 5, pair ${pairs.sort((a, c) => a[2] - c[2])[0].slice(0, 2).join(' and ')})`);
  const mo = (t) => all.find((o) => o.t === t)?.mood, oldMax = (k) => Math.max(...old.map((o) => o.mood[k])), oldMin = (k) => Math.min(...old.map((o) => o.mood[k]));
  if (mo(12)) check(mo(12).onsets > oldMax('onsets') && mo(12).arc < 3, `angry (12): the busiest of all tracks, ${mo(12).onsets.toFixed(1)} notes a second against ${oldMax('onsets').toFixed(1)} for the busiest old track, and the level hardly moves (arc ${mo(12).arc.toFixed(1)} dB, want under 3)`);
  if (mo(10)) check(mo(10).onsets < oldMin('onsets') && mo(10).bass < oldMin('bass') && mo(10).bpm <= 60, `emotional (10): the sparsest and the lightest in the bass, ${mo(10).onsets.toFixed(1)} notes a second against ${oldMin('onsets').toFixed(1)} for the sparsest old track, ${mo(10).bass.toFixed(0)} % bass against ${oldMin('bass').toFixed(0)} %, ${mo(10).bpm} BPM`);
  if (mo(9)) check(mo(9).centroid < oldMin('centroid') * 0.7 && mo(9).bass > oldMax('bass') + 5, `bass-boosted (9): the darkest centroid (${mo(9).centroid.toFixed(0)} Hz against ${oldMin('centroid').toFixed(0)} for the darkest old track) and ${mo(9).bass.toFixed(0)} % bass against ${oldMax('bass').toFixed(0)} %`);
  if (mo(11)) check(mo(11).arc >= 6, `inspirational (11): it builds, the loudness arc is ${mo(11).arc.toFixed(1)} dB from the quiet start to the tutti (want 6 or more)`);
  const maxOld = Math.max(...old.map((o) => o.s40)), n9 = table.find((o) => o.t === 9);
  if (n9) check(n9.s40 > maxOld + 5, `track 9 has the most 40-120 Hz energy: ${n9.s40.toFixed(1)} % against ${maxOld.toFixed(1)} % for the loudest-bass old track`);
}
console.log(fails.length ? `\nFAILED: ${fails.length} check(s)` : '\nALL CHECKS PASSED');
process.exit(fails.length ? 1 : 0);
