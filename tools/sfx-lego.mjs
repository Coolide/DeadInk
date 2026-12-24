// Measures the round 5 "lego" effects (ids 60 and up, web/src/sfxmap.js SFX2) so a harsh, weak, clipped or cut-off one stands out without listening.
//   node tools/sfx-lego.mjs            prints one line per effect and runs the checks (exit 1 when one fails)
//   node tools/sfx-lego.mjs --wav      also writes every effect as /tmp/deadink-lego/<name>.wav (16-bit mono, gain applied) and tour.wav (all of them in a row), for a person to listen to
// Columns: len (ms), peak, rms, crest (peak / rms), att = time to 50% of the peak (ms), top = the loudest sample in the last 10 ms in dB under the peak, peak Hz = the strongest spectral line,
// cen = spectral centroid (Hz), >4k and >8k = share of the energy above 4 and 8 kHz (harshness), <200 = share under 200 Hz (mud), dc = mean sample, out rms = rms after the playback gain VOL2.
// Nothing here says how an effect sounds to a person. It only says how loud, how sharp, how bright and how clean it is.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { loadBlood } from '../web/src/sim.js';
import { SFX2, VOL2, GAP2, VARIANTS2, SFX6 } from '../web/src/sfxmap.js';
const wav = process.argv.includes('--wav');
const only6 = process.argv.includes('--r6');   // print only the round 6 lines (ids 142 and up); every check still runs on all of them
const wasm = await readFile(new URL('../web/wasm/deadink.wasm', import.meta.url));
globalThis.fetch = async () => ({ arrayBuffer: async () => wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
const b = await loadBlood('x'), sc = b.scratch(48000 * 3), SR = 48000;
function fft(re, im) {   // in place radix-2
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}
export function analyse(d) {
  let peak = 0, sq = 0, sum = 0, clip = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sq += v * v; sum += v; if (Math.abs(v) >= .99) clip++; }
  let a50 = 0; while (a50 < d.length && Math.abs(d[a50]) < peak * .5) a50++;
  let tail = 0; for (let i = Math.max(0, d.length - 480); i < d.length; i++) tail = Math.max(tail, Math.abs(d[i]));
  const N = 1 << Math.ceil(Math.log2(Math.max(d.length, 1024))), re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < d.length; i++) re[i] = d[i];
  fft(re, im);
  let tot = 0, cen = 0, hi4 = 0, hi8 = 0, lo = 0, best = 0, bestK = 1;
  for (let k = 1; k < N / 2; k++) { const e = re[k] * re[k] + im[k] * im[k], f = k * SR / N; tot += e; cen += e * f; if (f > 4000) hi4 += e; if (f > 8000) hi8 += e; if (f < 200) lo += e; if (e > best) { best = e; bestK = k; } }
  // refine the strongest line with a parabola through its neighbours
  const m = (k) => Math.log(re[k] * re[k] + im[k] * im[k] + 1e-30), y0 = m(bestK - 1), y1 = m(bestK), y2 = m(bestK + 1), off = .5 * (y0 - y2) / (y0 - 2 * y1 + y2 || 1);
  // brightness of the attack: share of the energy above 1.5 kHz in the first 10 ms (a click has a lot, a tone has none)
  let hr = 0, hh = 0; { const M = 512, r2 = new Float64Array(M), i2 = new Float64Array(M); for (let i = 0; i < Math.min(480, d.length); i++) r2[i] = d[i] * (.5 - .5 * Math.cos(2 * Math.PI * i / 479)); fft(r2, i2); for (let k = 1; k < M / 2; k++) { const e = r2[k] * r2[k] + i2[k] * i2[k]; hr += e; if (k * SR / M > 1500) hh += e; } }
  // click prominence: the loudest sample of the signal above about 1.5 kHz in the first 4 ms, against the peak of the whole effect (a crisp click is 0.3 or more)
  let lp = 0, clk = 0; const kf = 1 - Math.exp(-2 * Math.PI * 1500 / SR); for (let i = 0; i < Math.min(192, d.length); i++) { lp += kf * (d[i] - lp); clk = Math.max(clk, Math.abs(d[i] - lp)); }
  return { clk: clk / (peak || 1), head: hh / (hr || 1), len: d.length / 48, peak, rms: Math.sqrt(sq / d.length), att: a50 / 48, tail: 20 * Math.log10(Math.max(tail, 1e-6) / peak), hz: (bestK + (isFinite(off) ? off : 0)) * SR / N, cen: cen / tot, hi4: hi4 / tot, hi8: hi8 / tot, lo: lo / tot, dc: sum / d.length, clip, first: Math.abs(d[0]), last: Math.abs(d[d.length - 1]) };
}
const variantOf = {}; for (const [base, list] of Object.entries(VARIANTS2)) for (const v of list) variantOf[v] = base;
const stat = {}, pcm = {}; let ms = 0;
for (const [name, id] of Object.entries(SFX2)) {
  let rt = 1e9, d; for (let rep = 0; rep < 3; rep++) { const t0 = performance.now(); d = b.sfx(id, sc).slice(); rt = Math.min(rt, performance.now() - t0); } ms += rt; pcm[name] = d;   // the fastest of three runs: the machine is shared
  const s = analyse(d); s.id = id; s.rt = rt; s.vol = VOL2[variantOf[name] ?? name] ?? .5; s.outRms = s.rms * s.vol; s.outPeak = s.peak * s.vol; stat[name] = s;
  if (!only6 || id >= 142) console.log(name.padEnd(20), String(id).padStart(3), s.len.toFixed(0).padStart(5), 'ms peak', s.peak.toFixed(2), 'rms', s.rms.toFixed(3), 'crest', (s.peak / s.rms).toFixed(1).padStart(4), 'att', s.att.toFixed(2).padStart(5), 'tail', s.tail.toFixed(0).padStart(5), 'dB  clk', s.clk.toFixed(2), 'peak', s.hz.toFixed(0).padStart(5), 'Hz cen', s.cen.toFixed(0).padStart(5), ' >4k', (s.hi4 * 100).toFixed(1).padStart(4) + '%', '>8k', (s.hi8 * 100).toFixed(1).padStart(4) + '%', '<200', (s.lo * 100).toFixed(0).padStart(3) + '%', 'dc', s.dc.toExponential(0), 'vol', s.vol.toFixed(2), 'out rms', s.outRms.toFixed(3), 'render', s.rt.toFixed(1) + ' ms');
}
console.log(`${Object.keys(SFX2).length} effects rendered in ${ms.toFixed(0)} ms (${(ms / Math.max(1, Object.keys(SFX2).length)).toFixed(1)} ms each); ${(Object.values(pcm).reduce((t, d) => t + d.length, 0) / SR).toFixed(1)} s of audio`);
// ---- checks
const fails = [], names = Object.keys(SFX2), ids = Object.values(SFX2).sort((x, y) => x - y);
ids.forEach((id, i) => { if (id !== 60 + i) fails.push(`SFX2 ids are not 60..${59 + ids.length} without gaps or repeats (found ${id} at position ${i})`); });
for (const n of names) if (VOL2[variantOf[n] ?? n] === undefined) fails.push(`${n}: no VOL2 entry (play() would use .5)`);
for (const [base, list] of Object.entries(VARIANTS2)) for (const v of list) if (!(v in SFX2)) fails.push(`VARIANTS2 ${base}: ${v} is not in SFX2`);
for (const [tbl, nm] of [[VOL2, 'VOL2'], [GAP2, 'GAP2'], [VARIANTS2, 'VARIANTS2']]) for (const k of Object.keys(tbl)) if (!(k in SFX2)) fails.push(`${nm} has "${k}", which is not an effect`);
const SLOW = new Set(['lg_pap1', 'lg_pap2', 'lg_pap3', 'lg_rageup', 'lg_reload_in', 'lg_reload_in2', 'lg_tload', 'lg_tload2', 'lg_special', 'lg_powered_ta',
  'punch_miss0', 'punch_miss1', 'punch_miss2', 'gun_get', 'hammer1', 'hammer2', 'hammer3', 'hammer4', 'craft_kit', 'window_climb', 'radio_part0', 'radio_part1', 'radio_build', 'radio_on', 'radio_relay_all', 'radio_tune', 'radio_tune_okoye', 'radio_tune_brannigan', 'radio_tune_solace', 'radio_open', 'radio_open_okoye', 'radio_open_brannigan', 'radio_open_solace', 'radio_cut',
  'crawler_scrape', 'crawler_scrape2', 'crawler_scrape3', 'crawler_rustle', 'hound_howl', 'dog_round', 'maxammo_take', 'burner_hiss', 'fire_pool', 'warden_windup', 'whistle', 'whistle2', 'chain_rattle', 'warden_intro', 'houndmaster_intro', 'craft_kit2', 'window_climb2', 'burner_hiss2', 'chain_rattle2']);   // round 6: a whoosh swells in, the gun slides before it lands, a hammer phrase builds to its fourth tap, radio bleeps climb to their last note, the radio builds and powers up over a second, the tuning sweep swells in and the carrier note rises over 5 ms, the saw comes before the knocks, the climb drags before it drops   // these lead into the peak on purpose: a quiet ratchet, a slide or a rattle comes first and the snap or punch is the peak
const LONG = new Set(['fire_pool', 'warden_intro', 'houndmaster_intro', 'craft_kit2', 'window_climb2', 'burner_hiss2', 'chain_rattle2']);   // an ambient crackle and two boss stings: allowed to be longer than 1.8 s
for (const n of names) {
  const s = stat[n];
  if (!(s.peak > .3 && s.peak <= .81)) fails.push(`${n}: peak ${s.peak.toFixed(2)} is outside 0.3 to 0.81`);
  if (s.clip) fails.push(`${n}: ${s.clip} samples at or above 0.99`);
  if (!SLOW.has(n) && s.att >= 5) fails.push(`${n}: reaches half its peak after ${s.att.toFixed(1)} ms, not within 5 ms`);
  if (s.tail > -40) fails.push(`${n}: the last 10 ms are only ${(-s.tail).toFixed(0)} dB under the peak (the tail is cut off)`);
  if (s.first > .05 || s.last > .02) fails.push(`${n}: starts at ${s.first.toFixed(3)} or ends at ${s.last.toFixed(3)} (a click)`);
  if (Math.abs(s.dc) > .002) fails.push(`${n}: dc offset ${s.dc.toExponential(1)}`);
  if (s.hi4 > .12) fails.push(`${n}: ${(s.hi4 * 100).toFixed(0)}% of the energy is above 4 kHz (harsh)`);
  if (s.hi8 > .01) fails.push(`${n}: ${(s.hi8 * 100).toFixed(1)}% of the energy is above 8 kHz`);
  if (s.outRms < .008 || s.outRms > .2) fails.push(`${n}: level after VOL2 ${s.outRms.toFixed(3)} is outside 0.008 to 0.2`);
  if (s.len > 1800 && !LONG.has(n)) fails.push(`${n}: ${s.len.toFixed(0)} ms is long for a small sound`);
}
// the hold ticks climb a C major scale: C5 D5 E5 F5 G5 A5 B5 C6 within 3 percent, both variants
const C5 = 523.2511, SC = [0, 2, 4, 5, 7, 9, 11, 12];
for (let k = 0; k < 8; k++) for (const suffix of ['', 'b']) { const n = `lg_tick${k}${suffix}`; if (!stat[n]) { fails.push(`${n} is missing`); continue; } const want = C5 * 2 ** (SC[k] / 12); if (Math.abs(stat[n].hz / want - 1) > .03) fails.push(`${n}: strongest line ${stat[n].hz.toFixed(0)} Hz, wanted ${want.toFixed(0)} Hz`); }
// the old effects still have their ids and the new ones do not reuse any name
for (const n of names) if (!n.startsWith('lg_') && !(n in SFX6)) fails.push(`${n}: names must start with lg_ (round 5) or be in SFX6 (round 6)`);
const lv = (n) => stat[n]?.outRms ?? 0;
console.log(`level after VOL2: rms ${Math.min(...names.map(lv)).toFixed(3)} to ${Math.max(...names.map(lv)).toFixed(3)} (old effects: 0.031 to 0.234); brightest effect: ${names.reduce((a, n) => stat[n].cen > stat[a].cen ? n : a, names[0])} (${Math.max(...names.map((n) => stat[n].cen)).toFixed(0)} Hz centroid); largest share above 4 kHz ${(Math.max(...names.map((n) => stat[n].hi4)) * 100).toFixed(1)}%`);
if (wav) {
  await mkdir('/tmp/deadink-lego', { recursive: true });
  const w16 = (arrs, gain) => { const n = arrs.reduce((t, a) => t + a.length, 0), buf = Buffer.alloc(44 + n * 2); buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40); let o = 44; for (const a of arrs) for (let i = 0; i < a.length; i++) { buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(a[i] * gain(a) * 32767))), o); o += 2; } return buf; };
  for (const n of names) await writeFile(`/tmp/deadink-lego/${n}.wav`, w16([pcm[n]], () => stat[n].vol));
  const gap = new Float32Array(SR * .35), seq = []; for (const n of names) { seq.push(pcm[n]); seq.push(gap); }
  await writeFile('/tmp/deadink-lego/tour.wav', w16(seq, (a) => { const n = names.find((m) => pcm[m] === a); return n ? stat[n].vol : 0; }));
  console.log(`wrote ${names.length} wav files and tour.wav to /tmp/deadink-lego`);
}
if (fails.length) { for (const f of fails) console.log('FAIL', f); process.exit(1); } else console.log('all checks passed');
