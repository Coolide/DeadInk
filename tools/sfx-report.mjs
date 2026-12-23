// Prints the length, peak, average level, attack time and brightness (spectral centroid) of every Blood sound effect, so a harsh or weak one stands out without listening.
// attack = time to 50% of the peak (a gun should be under 1 ms); head = share of energy above 1.5 kHz in the first 12 ms (the crack); the last line is the time to render them all.
import { readFile } from 'node:fs/promises';
import { loadBlood } from '../web/src/sim.js';
import { SFX } from '../web/src/layout.js';
const wasm = await readFile(new URL('../web/wasm/deadink.wasm', import.meta.url));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
const b = await loadBlood('x'), sc = b.scratch(48000 * 3), SR = 48000;
function spec(d, from, to, N = 1024) { let cen = 0, cw = 0, hi = 0; for (let s = from; s + N <= Math.min(d.length, to); s += N / 2) for (let k = 1; k < N / 2; k += 2) { let re = 0, im = 0; const w = 2 * Math.PI * k / N; for (let i = 0; i < N; i++) { const v = d[s + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / N)); re += v * Math.cos(w * i); im -= v * Math.sin(w * i); } const p = re * re + im * im, f = k * SR / N; cen += p * f; cw += p; if (f >= 1500) hi += p; } return { cen: cen / (cw || 1), hi: hi / (cw || 1) }; }
let ms = 0;
for (const [name, id] of Object.entries(SFX)) {
  const t0 = performance.now(), d = b.sfx(id, sc); ms += performance.now() - t0; let peak = 0, sq = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sq += v * v; }
  let a50 = 0; while (a50 < d.length && Math.abs(d[a50]) < peak * .5) a50++;
  const all = spec(d, 0, 12000), head = spec(d, 0, 600, 256);
  console.log(name.padEnd(8), (d.length / 48).toFixed(0).padStart(5), 'ms  peak', peak.toFixed(2), ' rms', Math.sqrt(sq / d.length).toFixed(3), ' attack', (a50 / 48).toFixed(2).padStart(5), 'ms  centroid', all.cen.toFixed(0).padStart(5), 'Hz  head>1.5k', (head.hi * 100).toFixed(0).padStart(3) + '%');
}
console.log(`${Object.keys(SFX).length} effects rendered in ${ms.toFixed(0)} ms`);
