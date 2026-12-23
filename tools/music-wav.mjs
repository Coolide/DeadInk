// Renders the Blood music loop to a WAV and prints a few level and tone numbers, so the mix can be checked without listening.
import { readFile, writeFile } from 'node:fs/promises';
import { loadBlood } from '../web/src/sim.js';
const wasm = await readFile(new URL('../web/wasm/deadink.wasm', import.meta.url));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
const b = await loadBlood('x'); const t0 = performance.now(); const m = b.music(b.scratch(1280000)); const ms = performance.now() - t0;
let peak = 0, sq = 0; for (const v of m) { peak = Math.max(peak, Math.abs(v)); sq += v * v; }
// energy per band with a plain DFT over 8192-sample windows
const SR = 48000, N = 4096, bands = [[20, 120], [120, 400], [400, 1200], [1200, 2500], [2500, 5000], [5000, 24000]], E = bands.map(() => 0); let cen = 0, cw = 0;
for (let s = 0; s + N < m.length; s += N * 24) { for (let k = 1; k < N / 2; k += 2) { let re = 0, im = 0; const w = 2 * Math.PI * k / N; for (let i = 0; i < N; i++) { const h = .5 - .5 * Math.cos(2 * Math.PI * i / N), v = m[s + i] * h; re += v * Math.cos(w * i); im -= v * Math.sin(w * i); } const p = re * re + im * im, f = k * SR / N; cen += p * f; cw += p; bands.forEach(([a, z], j) => { if (f >= a && f < z) E[j] += p; }); } }
const tot = E.reduce((a, c) => a + c, 0);
console.log(`frames ${m.length} (${(m.length / SR).toFixed(1)} s) rendered in ${ms.toFixed(0)} ms, peak ${peak.toFixed(3)}, rms ${Math.sqrt(sq / m.length).toFixed(3)}`);
console.log('band share %:', bands.map(([a, z], j) => `${a}-${z}:${(E[j] / tot * 100).toFixed(1)}`).join('  '), ' centroid Hz', (cen / cw).toFixed(0));
const wav = Buffer.alloc(44 + m.length * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + m.length * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(m.length * 2, 40);
for (let i = 0; i < m.length; i++) wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, m[i])) * 32767), 44 + i * 2);
await writeFile('/tmp/deadink-music.wav', wav); console.log('wrote /tmp/deadink-music.wav');
