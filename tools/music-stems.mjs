// Mix balance of a new track, one group of instruments at a time (nobody listens here: this is level and spectrum per group).
//   node tools/music-stems.mjs [track|new]
// Blood renders track 8 to 12 with only some groups through ids 1000 + 100 * (track - 8) + mask (mask bit g = group g, 0 = everything), through the hall but not the
// master, so the groups add up to the mix. Prints each group's rms in dB under the whole mix, its spectrum split in three (low under 150 Hz, mid to 2.5 kHz, high), and how
// close the sum of the groups is to the whole mix (it must be about 0 dB: the render is linear before the master).
import { readFile } from 'node:fs/promises';
import { loadBlood } from '../web/src/sim.js';
import { TRACK_NAMES } from '../web/src/audio.js';
const wasm = await readFile(new URL('../web/wasm/deadink.wasm', import.meta.url));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
import { fft, lufs } from './music-lib.mjs';
const SR = 48000, b = await loadBlood('x'), sc = b.scratch(4400000);
const GROUPS = {
  8: ['drums', 'bass (fuzz)', 'guitars', 'stabs', 'lead voice', 'backing voices', 'risers and crashes'],
  9: ['drums and timpani', '808 and sub', 'low brass', 'low strings', 'high strings', 'choir', 'effects'],
  10: ['piano', 'cello', 'string bed', 'high strings', 'choir', 'low pulse and timpani'],
  11: ['drums and timpani', 'ostinato strings', 'brass', 'low brass and bass', 'choir', 'melody strings', 'effects'],
  12: ['drums and drums', 'ostinato', 'low brass', 'strings', 'choir and shouts', 'metal', 'effects'],
};
const arg = process.argv[2] ?? 'new', list = arg === 'new' ? [8, 9, 10, 11, 12] : [+arg];
const bands = [[20, 150], [150, 2500], [2500, 24000]];
function stats(m, N) {
  let sq = 0; for (let i = 0; i < N * 2; i++) sq += m[i] * m[i];
  const NN = 4096, E = bands.map(() => 0), mono = new Float32Array(N); for (let i = 0; i < N; i++) mono[i] = (m[i * 2] + m[i * 2 + 1]) * 0.5;
  for (let s = 0; s + NN < N; s += NN * 24) { const re = new Float64Array(NN), im = new Float64Array(NN); for (let i = 0; i < NN; i++) re[i] = mono[s + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / NN)); fft(re, im); for (let k = 1; k < NN / 2; k++) { const f = k * SR / NN, p = re[k] * re[k] + im[k] * im[k]; bands.forEach(([a, z], j) => { if (f >= a && f < z) E[j] += p; }); } }
  const tot = E.reduce((a, c) => a + c, 0) || 1; let lr = 0, ll = 0, rr = 0; for (let i = 0; i < N; i++) { lr += m[i * 2] * m[i * 2 + 1]; ll += m[i * 2] ** 2; rr += m[i * 2 + 1] ** 2; }
  return { rms: Math.sqrt(sq / (2 * N)), lufs: lufs(m, N), corr: lr / Math.sqrt(ll * rr + 1e-30), sh: E.map((e) => e / tot * 100) };
}
let bad = 0;
for (const t of list) {
  const base = 1000 + 100 * (t - 8), names = GROUPS[t], full = b.music(sc, base).slice(), N = full.length / 2, sf = stats(full, N), sum = new Float32Array(full.length);
  console.log(`\n== track ${t} "${TRACK_NAMES[t]}": whole mix before the master, rms ${sf.rms.toFixed(4)}`);
  for (let g = 0; g < names.length; g++) {
    const m = b.music(sc, base + (1 << g)).slice(), st = stats(m, m.length / 2); for (let i = 0; i < m.length; i++) sum[i] += m[i];
    console.log(`  ${String(g).padStart(2)} ${names[g].padEnd(22)} rms ${st.rms.toFixed(4)}  ${(20 * Math.log10((st.rms + 1e-9) / sf.rms)).toFixed(1).padStart(6)} dB (K-weighted ${(st.lufs - sf.lufs).toFixed(1).padStart(6)} dB) under the mix   spectrum below 150 Hz ${st.sh[0].toFixed(0).padStart(3)} %  150-2500 ${st.sh[1].toFixed(0).padStart(3)} %  above ${st.sh[2].toFixed(0).padStart(3)} %  L/R ${st.corr.toFixed(2)}`);
  }
  let d = 0; for (let i = 0; i < sum.length; i++) d += (sum[i] - full[i]) ** 2; const dr = Math.sqrt(d / sum.length);
  const ok = dr < sf.rms * 0.02; if (!ok) bad++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'} the groups add up to the mix: the difference has rms ${dr.toExponential(1)} (${(20 * Math.log10((dr + 1e-12) / sf.rms)).toFixed(0)} dB under the mix)`);
}
process.exit(bad ? 1 : 0);
