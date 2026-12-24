// Renders a Blood music loop to a stereo WAV and prints level, stereo and tone numbers, so the mix can be checked without listening.
// node tools/music-wav.mjs [track|all]   (tracks 0-12, names in web/src/audio.js; writes /tmp/deadink-music<N>.wav)
// Also prints the loop seam: the loudness of the last and the first 50 ms, and the step between the last and the first sample against the steps inside the track.
import { readFile, writeFile } from 'node:fs/promises';
import { loadBlood } from '../web/src/sim.js';
import { TRACK_NAMES } from '../web/src/audio.js';
const wasm = await readFile(new URL('../web/wasm/deadink.wasm', import.meta.url));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
const SR = 48000, BARS = [24, 16, 16, 24, 24, 16, 24, 12, 22, 14, 11, 22, 28], b = await loadBlood('x'), sc = b.scratch(4400000);
const arg = process.argv[2] ?? '0', list = arg === 'all' ? Object.keys(TRACK_NAMES).map(Number) : [+arg || 0];
const bands = [[20, 80], [80, 150], [150, 400], [400, 1200], [1200, 2500], [2500, 5000], [5000, 24000]];
let total = 0;
for (const TRACK of list) {
  const t0 = performance.now(), m = b.music(sc, TRACK), ms = performance.now() - t0, N = m.length / 2; total += ms;
  let peak = 0, sq = 0, dif = 0; for (let i = 0; i < N; i++) { const l = m[i * 2], r = m[i * 2 + 1]; peak = Math.max(peak, Math.abs(l), Math.abs(r)); sq += l * l + r * r; dif += (l - r) * (l - r); }
  const mono = new Float32Array(N); for (let i = 0; i < N; i++) mono[i] = (m[i * 2] + m[i * 2 + 1]) * .5;
  const NN = 4096, E = bands.map(() => 0); let cen = 0, cw = 0, E40 = 0;
  for (let s = 0; s + NN < N; s += NN * 10) { for (let k = 1; k < NN / 2; k += 2) { let re = 0, im = 0; const w = 2 * Math.PI * k / NN; for (let i = 0; i < NN; i++) { const h = .5 - .5 * Math.cos(2 * Math.PI * i / NN), v = mono[s + i] * h; re += v * Math.cos(w * i); im -= v * Math.sin(w * i); } const p = re * re + im * im, f = k * SR / NN; cen += p * f; cw += p; if (f >= 40 && f < 120) E40 += p; bands.forEach(([a, z], j) => { if (f >= a && f < z) E[j] += p; }); } }
  const tot = E.reduce((a, c) => a + c, 0);
  // loudness per bar, to see the sections (the score tracks should climb)
  const nb = BARS[TRACK], bar = N / nb | 0, perBar = []; for (let k = 0; k < nb; k++) { let s2 = 0; for (let i = k * bar; i < (k + 1) * bar; i++) s2 += mono[i] * mono[i]; perBar.push(Math.sqrt(s2 / bar).toFixed(2)); }
  console.log(`track ${TRACK} "${TRACK_NAMES[TRACK]}": ${N} frames (${(N / SR).toFixed(1)} s, ${nb} bars) rendered in ${ms.toFixed(0)} ms, peak ${peak.toFixed(3)}, rms ${Math.sqrt(sq / (2 * N)).toFixed(3)}, side/mid ${(Math.sqrt(dif / N) / Math.sqrt(sq / N)).toFixed(2)}`);
  console.log('band share %:', bands.map(([a, z], j) => `${a}-${z}:${(E[j] / tot * 100).toFixed(1)}`).join('  '), ' below 150 Hz:', ((E[0] + E[1]) / tot * 100).toFixed(1), ' 40-120 Hz:', (E40 / tot * 100).toFixed(1), ' centroid Hz', (cen / cw).toFixed(0));
  console.log('rms per bar:', perBar.join(' '));
  // the loop seam: how loud the last and the first 50 ms are, and the step from the last frame to the first against the steps inside the track
  { const W = 2400, win = (a) => { let q = 0; for (let i = a; i < a + W; i++) q += m[i * 2] * m[i * 2] + m[i * 2 + 1] * m[i * 2 + 1]; return Math.sqrt(q / (2 * W)); };
    let sum = 0, big = 0; for (let i = 1; i < N; i++) for (let c = 0; c < 2; c++) { const d = Math.abs(m[i * 2 + c] - m[(i - 1) * 2 + c]); sum += d; if (d > big) big = d; }
    const wrap = Math.max(Math.abs(m[0] - m[(N - 1) * 2]), Math.abs(m[1] - m[(N - 1) * 2 + 1])), mean = sum / (2 * (N - 1)), rl = win(N - W), rf = win(0);
    console.log(`loop seam: rms last 50 ms ${rl.toFixed(4)}, first 50 ms ${rf.toFixed(4)} (ratio ${(rl / rf).toFixed(2)}); step across the wrap ${wrap.toFixed(5)}, mean step ${mean.toFixed(5)} (x${(wrap / mean).toFixed(1)}), biggest step inside ${big.toFixed(5)} (wrap is ${(wrap / big * 100).toFixed(0)}% of it)`); }
  const wav = Buffer.alloc(44 + N * 4); wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N * 2; i++) wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, m[i])) * 32767), 44 + i * 2);
  await writeFile(`/tmp/deadink-music${TRACK}.wav`, wav); console.log(`wrote /tmp/deadink-music${TRACK}.wav`);
}
if (list.length > 1) console.log(`all ${list.length} tracks rendered in ${total.toFixed(0)} ms`);
