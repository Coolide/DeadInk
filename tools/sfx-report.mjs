// Prints the length, peak, average level, attack time and brightness (spectral centroid) of every Blood sound effect, so a harsh or weak one stands out without listening.
// attack = time to 50% of the peak (a gun should be under 1 ms); head = share of energy above 1.5 kHz in the first 12 ms (the crack); >4k = share of the whole effect's energy above 4 kHz (harshness);
// tail = loudest sample in the last 10 ms against the peak, in dB (the end should be quiet); vol = the playback gain in `web/src/audio.js`; out peak and out rms = peak and rms after that gain, so effects can be compared as the player gets them.
// After the table: checks that must hold (ids are unbroken, every effect has a VOL, variants exist, peaks 0.3 to 0.81, hits start fast, the turret is quieter than the pistol, levels after VOL are in range). Exit code 1 if one fails. The last line is the time to render them all.
import { readFile } from 'node:fs/promises';
import { loadBlood } from '../web/src/sim.js';
import { SFX } from '../web/src/layout.js';
import { SFX2 } from '../web/src/sfxmap.js';   // round 5: audio.js merges these names into VOL, GAP and VARIANTS; node tools/sfx-lego.mjs measures them
import { VOL, GAP, VARIANTS } from '../web/src/audio.js';
const wasm = await readFile(new URL('../web/wasm/deadink.wasm', import.meta.url));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
const b = await loadBlood('x'), sc = b.scratch(48000 * 3), SR = 48000;
function spec(d, from, to, N = 1024) { let cen = 0, cw = 0, hi = 0, top = 0; for (let s = from; s + N <= Math.min(d.length, to); s += N / 2) for (let k = 1; k < N / 2; k += 2) { let re = 0, im = 0; const w = 2 * Math.PI * k / N; for (let i = 0; i < N; i++) { const v = d[s + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / N)); re += v * Math.cos(w * i); im -= v * Math.sin(w * i); } const p = re * re + im * im, f = k * SR / N; cen += p * f; cw += p; if (f >= 1500) hi += p; if (f >= 4000) top += p; } return { cen: cen / (cw || 1), hi: hi / (cw || 1), top: top / (cw || 1) }; }
const variantOf = {}; for (const [base, list] of Object.entries(VARIANTS)) for (const v of list) variantOf[v] = base;   // hit2 -> hit
const stat = {}; let ms = 0;
for (const [name, id] of Object.entries(SFX)) {
  const t0 = performance.now(), d = b.sfx(id, sc); ms += performance.now() - t0; let peak = 0, sq = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sq += v * v; }
  let a50 = 0; while (a50 < d.length && Math.abs(d[a50]) < peak * .5) a50++;
  let tailPeak = 0; for (let i = Math.max(0, d.length - 480); i < d.length; i++) tailPeak = Math.max(tailPeak, Math.abs(d[i]));
  const all = spec(d, 0, 12000), head = spec(d, 0, 600, 256), whole = spec(d, 0, d.length), rms = Math.sqrt(sq / d.length), vol = VOL[variantOf[name] ?? name] ?? .5, tail = 20 * Math.log10(Math.max(tailPeak, 1e-6) / peak);
  stat[name] = { id, peak, rms, attack: a50 / 48, vol, tail, top: whole.top, outPeak: peak * vol, outRms: rms * vol, len: d.length / 48 };
  console.log(name.padEnd(13), (d.length / 48).toFixed(0).padStart(5), 'ms  peak', peak.toFixed(2), ' rms', rms.toFixed(3), ' attack', (a50 / 48).toFixed(2).padStart(5), 'ms  centroid', all.cen.toFixed(0).padStart(5), 'Hz  head>1.5k', (head.hi * 100).toFixed(0).padStart(3) + '%', ' >4k', (whole.top * 100).toFixed(0).padStart(3) + '%', ' tail', tail.toFixed(0).padStart(4), 'dB  vol', vol.toFixed(2), ' out peak', (peak * vol).toFixed(2), ' out rms', (rms * vol).toFixed(3));
}
console.log(`${Object.keys(SFX).length} effects rendered in ${ms.toFixed(0)} ms`);

// ---- checks
const fails = [], names = Object.keys(SFX), ids = Object.values(SFX).sort((x, y) => x - y);
ids.forEach((id, i) => { if (id !== i) fails.push(`SFX ids are not 0..${ids.length - 1} without gaps or repeats (found ${id} at position ${i})`); });
for (const n of names) if (VOL[variantOf[n] ?? n] === undefined) fails.push(`${n}: no VOL entry (play() would use .5)`);
for (const [base, list] of Object.entries(VARIANTS)) for (const v of list) if (!(v in SFX) && !(v in SFX2)) fails.push(`VARIANTS ${base}: ${v} is not in SFX`);
for (const [tbl, nm] of [[VOL, 'VOL'], [GAP, 'GAP'], [VARIANTS, 'VARIANTS']]) for (const k of Object.keys(tbl)) if (!(k in SFX) && !(k in SFX2)) fails.push(`${nm} has "${k}", which is not an effect`);
for (const n of names) { const s = stat[n]; if (!(s.peak > .3 && s.peak <= .81)) fails.push(`${n}: peak ${s.peak.toFixed(2)} is outside 0.3 to 0.81`); }
const SWELL = new Set(['gate', 'wave', 'boss', 'over', 'rage', 'groan', 'heart', 'gen_start', 'saboteur']);   // these build up on purpose
for (const n of names) if (!SWELL.has(n) && stat[n].attack >= 5) fails.push(`${n}: reaches half its peak after ${stat[n].attack.toFixed(1)} ms, not within 5 ms`);
for (const n of names) if (stat[n].id >= 35 && stat[n].tail > -20) fails.push(`${n}: the last 10 ms are only ${(-stat[n].tail).toFixed(0)} dB under the peak (the tail is cut off)`);
for (const n of names) if (stat[n].id >= 35 && (stat[n].outRms < .02 || stat[n].outRms > .25)) fails.push(`${n}: level after VOL ${stat[n].outRms.toFixed(3)} is outside 0.02 to 0.25 (the old effects span ${Math.min(...names.filter((m) => stat[m].id < 35).map((m) => stat[m].outRms)).toFixed(3)} to ${Math.max(...names.filter((m) => stat[m].id < 35).map((m) => stat[m].outRms)).toFixed(3)})`);
for (const n of names) if (stat[n].id >= 35 && stat[n].top > .25) fails.push(`${n}: ${(stat[n].top * 100).toFixed(0)}% of the energy is above 4 kHz (harsh)`);
if (stat.turret.outPeak >= stat.pistol.outPeak || stat.turret.outRms >= stat.pistol.outRms) fails.push('the turret shot is not quieter than the pistol after VOL');
if (stat.part.outRms > stat.pickup.outRms * 1.3) fails.push('part is much louder than the old pickup sound');
const newOnes = names.filter((n) => stat[n].id >= 35), oldOnes = names.filter((n) => stat[n].id < 35);
console.log(`checks: ${newOnes.length} new effects (ids 35-${ids[ids.length - 1]}), ${oldOnes.length} old; level after VOL: old ${Math.min(...oldOnes.map((m) => stat[m].outRms)).toFixed(3)} to ${Math.max(...oldOnes.map((m) => stat[m].outRms)).toFixed(3)}, new ${Math.min(...newOnes.map((m) => stat[m].outRms)).toFixed(3)} to ${Math.max(...newOnes.map((m) => stat[m].outRms)).toFixed(3)}`);
if (fails.length) { for (const f of fails) console.log('FAIL', f); process.exit(1); } else console.log('all checks passed');
