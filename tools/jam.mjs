// Runs the real sim (the wasm, no browser) with brutes and a boss placed all over zones 5 and 6 and a hero standing at several spots,
// and reports every start that did not arrive or was teleported by the stuck check. Build the wasm first (npm run build:wasm).
// Usage: node tools/jam.mjs [kind 2|3] [--seconds 60] [--quiet]
import { readFileSync } from 'node:fs';
import { STATE_LEN, H, ZB, ZS, CB, CS } from '../web/src/layout.js';
import { zoneColliders, OLD } from '../web/src/zonemap.js';
const kind = +(process.argv[2] && /^\d$/.test(process.argv[2]) ? process.argv[2] : 3), secs = +(process.argv.includes('--seconds') ? process.argv[process.argv.indexOf('--seconds') + 1] : 60), quiet = process.argv.includes('--quiet');
const { instance } = await WebAssembly.instantiate(readFileSync(new URL('../web/wasm/deadink.wasm', import.meta.url)), {});
const e = instance.exports; e.__wasm_call_ctors?.();
const ptr = e.blood_alloc(STATE_LEN * 4, 4), view = () => new Float32Array(e.memory.buffer, ptr, STATE_LEN);
const starts = [[53.4, 6.4], [71.5, -7], [81.5, 3.9], [70, -6], [51.5, -8], [51, 0], [52, 8], [57, -8], [57, 4.5], [64, -8.3], [64, 5], [72, -8], [72, 0], [71, 5], [77, -8], [77, 0], [77, 8], [85.5, -8], [85.5, 0], [85.5, 8], [95, -8], [95, 8], [99, 0]];
const heroes = [[55.7, -0.3], [81.5, 3.9], [47.5, 0], [64, -8.3], [64, 5], [72, 0], [85.5, 0], [85.5, -8], [85.5, 8], [99, 0], [99, -8], [95, 8]];
let bad = 0, runs = 0;
const R = kind === 3 ? 1.3 : .78, rows = [...OLD, ...zoneColliders()].map(([x, z, hx, hz, r]) => ({ x, z, hx, hz, c: Math.cos(r), s: Math.sin(r) }));
const inside = (o, x, z, r) => { const dx = x - o.x, dz = z - o.z; if (o.hz < 0) return dx * dx + dz * dz < (o.hx + r) ** 2; const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; return Math.abs(lx) < o.hx + r && Math.abs(lz) < o.hz + r; };
const valid = (x, z) => !rows.some((o) => inside(o, x, z, R)) && Math.abs(z) < 10.2 - R + .05;
for (const [hx, hz] of heroes) for (const [sx, sz] of starts) {
  if (Math.hypot(sx - hx, sz - hz) < 10 || !valid(sx, sz) || !valid(hx, hz)) continue;
  e.init(ptr, STATE_LEN, 43); let f = view(); [...OLD, ...zoneColliders()].forEach((c, i) => f.set(c, CB + i * CS));
  f[H.BREAK] = 9999; f[H.WAVE] = 1; f[H.ZONES] = 6; f[H.HP] = 1e6; f[H.MAXHP] = 1e6; f[H.PX] = hx; f[H.PZ] = hz;
  f.set([1, kind, sx, sz, 0, 0, kind === 3 ? 1000 : 100, 0, 0, kind === 3 ? 2.3 : 1.5, .4, 0, 100, 0, 0, 1, 0, 0, 0, 0], ZB); f[H.ALIVE] = 1;
  let arrived = -1, last = [sx, sz]; const n = Math.round(secs * 60), lim = kind === 3 ? 8.5 : 3.5;
  for (let i = 0; i < n; i++) { e.step(ptr, STATE_LEN, 1 / 60); f = view(); const d = Math.hypot(f[ZB + 2] - f[H.PX], f[ZB + 3] - f[H.PZ]); if (d < lim && arrived < 0) arrived = i / 60; if (f[H.TELE] > 0) break; last = [f[ZB + 2], f[ZB + 3]]; }
  runs++; f = view(); const tele = f[H.TELE];
  if (tele > 0 || arrived < 0) { bad++; if (!quiet) console.log(`hero (${hx}, ${hz}) <- start (${sx}, ${sz}): ${arrived < 0 ? 'did not arrive' : 'arrived at ' + arrived.toFixed(0) + ' s'}${tele > 0 ? ', teleported (stuck)' : ''}; last seen at (${last[0].toFixed(1)}, ${last[1].toFixed(1)})`); }
}
console.log(`${kind === 3 ? 'boss' : 'brute'}: ${runs} runs, ${bad} jammed or late`);
process.exit(bad ? 1 : 0);
