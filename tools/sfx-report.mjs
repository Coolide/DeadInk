// Prints the peak, average level, length and brightness (spectral centroid) of every Blood sound effect, so a harsh one stands out without listening.
import { readFile } from 'node:fs/promises';
import { loadBlood } from '../web/src/sim.js';
import { SFX } from '../web/src/layout.js';
const wasm = await readFile(new URL('../web/wasm/deadink.wasm', import.meta.url));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
const b = await loadBlood('x'), sc = b.scratch(48000 * 3), SR = 48000;
for (const [name, id] of Object.entries(SFX)) {
  const d = b.sfx(id, sc); let peak = 0, sq = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sq += v * v; }
  const N = 1024; let cen = 0, cw = 0; for (let s = 0; s + N <= Math.min(d.length, 12000); s += 512) for (let k = 1; k < N / 2; k += 2) { let re = 0, im = 0; const w = 2 * Math.PI * k / N; for (let i = 0; i < N; i++) { const v = d[s + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / N)); re += v * Math.cos(w * i); im -= v * Math.sin(w * i); } const p = re * re + im * im; cen += p * k * SR / N; cw += p; }
  console.log(name.padEnd(8), (d.length / 48).toFixed(0).padStart(5), 'ms  peak', peak.toFixed(2), ' rms', Math.sqrt(sq / d.length).toFixed(3), ' centroid', (cen / cw).toFixed(0).padStart(5), 'Hz');
}
