// Static check of the zone 5 and 6 map (web/src/zonemap.js), with the same rules the sim's flow field uses.
// Prints the map and reports: free cells the dead cannot reach (pockets), spawn sites that are not walkable, and whether the boss (prop radius 1.3) can pass the whole way.
// It also keeps blood/sim.blood in step: `--write` regenerates the test copy of the zone props (load_zone_props) from zonemap.js, and every run fails if the file is out of date
// (or if win_x / hole_x / the gate list in sim.blood differ from layout.js).
// Usage: node tools/zonecheck.mjs [--map] [--write]
import { readFileSync, writeFileSync } from 'node:fs';
import { ZONE_PROPS, GATE_X, GATE_PRICE, ARENA, WIN_X5, WIN_X6, HOLE_X5, HOLE_X6, zoneColliders, OLD } from '../web/src/zonemap.js';
import { CB, CS, CN, WIN_X, HOLE_X } from '../web/src/layout.js';
const show = process.argv.includes('--map');
const GX0 = -20, GZ0 = -11.5, GW = 130, GH = 23;
const cols = [...OLD, ...zoneColliders()].map(([x, z, hx, hz, r]) => ({ x, z, hx, hz, c: Math.cos(r), s: Math.sin(r) }));
const inside = (o, x, z, r) => { const dx = x - o.x, dz = z - o.z; if (o.hx <= 0) return false; if (o.hz < 0) return dx * dx + dz * dz < (o.hx + r) ** 2; const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; return Math.abs(lx) < o.hx + r && Math.abs(lz) < o.hz + r; };
const gate2wall = (cx, cz) => cx > 19.35 && cx < 21.85 && Math.abs(cz) > 3.5;
const blocked = (cx, cz, r, big, mx) => { if (Math.abs(cz) > 10.1 || cx < ARENA.x0 + .3 || cx > mx || gate2wall(cx, cz)) return true; if (big && Math.abs(cz) > 8.6) return true; return cols.some((o) => inside(o, cx, cz, r)); };
const mx = ARENA.x1;
const fails = [];
const NCX = GW, NCZ = GH, cell = (x, z) => [Math.min(GW - 1, Math.max(0, Math.floor(x - GX0))), Math.min(GH - 1, Math.max(0, Math.floor(z - GZ0)))];
const cxOf = (i) => GX0 + i + .5, czOf = (j) => GZ0 + j + .5;
function field(big) {
  const blk = []; for (let j = 0; j < NCZ; j++) for (let i = 0; i < NCX; i++) blk[j * NCX + i] = blocked(cxOf(i), czOf(j), big ? 1.15 : .55, big, mx);
  const d = new Array(NCX * NCZ).fill(Infinity); const [si, sj] = cell(46, 0); d[sj * NCX + si] = 0; const q = [sj * NCX + si];
  for (let h = 0; h < q.length; h++) { const c = q[h], ci = c % NCX, cj = (c / NCX) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const ni = ci + a, nj = cj + b; if (ni < 0 || nj < 0 || ni >= NCX || nj >= NCZ) continue; const n = nj * NCX + ni; if (blk[n] || d[n] <= d[c] + 1) continue; if (a && b && (blk[nj * NCX + ci] || blk[cj * NCX + ni])) continue; d[n] = d[c] + 1; q.push(n); } }
  return { blk, d };
}
const small = field(false), big = field(true);
// boss: it bumps into props with a circle of radius 1.3 (see update_zombies), 0.25 m grid
const BR = 1.35, ST = .25, BX0 = 46, BX1 = ARENA.x1 - 1.3 + .4, BZ = 10.2 - 1.3, bw = Math.round((BX1 - BX0) / ST) + 1, bh = Math.round(2 * BZ / ST) + 1;
const bfree = (i, j) => { const x = BX0 + i * ST, z = -BZ + j * ST; return !cols.some((o) => inside(o, x, z, BR)); };
const bd = new Uint8Array(bw * bh); { const q = []; const si = Math.round((47.8 - BX0) / ST), sj = Math.round(BZ / ST); if (bfree(si, sj)) { bd[sj * bw + si] = 1; q.push(sj * bw + si); } for (let h = 0; h < q.length; h++) { const c = q[h], ci = c % bw, cj = (c / bw) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = ci + a, nj = cj + b; if (ni < 0 || nj < 0 || ni >= bw || nj >= bh || bd[nj * bw + ni] || !bfree(ni, nj)) continue; bd[nj * bw + ni] = 1; q.push(nj * bw + ni); } } }
const bossAt = (x, z) => { const i = Math.round((x - BX0) / ST), j = Math.round((z + BZ) / ST); return i >= 0 && j >= 0 && i < bw && j < bh && bd[j * bw + i] === 1; };
// 1. pockets: free small cells in the new zones with no way to the hero
const pockets = [], trap = [];
for (let j = 0; j < NCZ; j++) for (let i = 0; i < NCX; i++) { const x = cxOf(i); if (x < 48.4 || x > mx) continue; if (!small.blk[j * NCX + i] && !isFinite(small.d[j * NCX + i])) pockets.push([x, czOf(j)]); if (!big.blk[j * NCX + i] && !isFinite(big.d[j * NCX + i])) pockets.push(['big', x, czOf(j)]); }
if (pockets.length) fails.push('unreachable free cells: ' + JSON.stringify(pockets.slice(0, 12)));
// 2. big-free cells the boss cannot stand in (the flow field would lead it there and it would jam)
const jam = []; for (let j = 0; j < NCZ; j++) for (let i = 0; i < NCX; i++) { const x = cxOf(i), z = czOf(j); if (x < 48.4 || x > mx - 1) continue; if (!big.blk[j * NCX + i] && isFinite(big.d[j * NCX + i]) && !bossAt(x, z)) jam.push([x, z]); }
// 3. spawn sites: a walkable cell for the small ones at the wall, and for the big ones a row inside
const bad = [];
for (const x of [...WIN_X5, ...WIN_X6]) { const [i, j] = cell(x, -9.9); const [i2, j2] = cell(x, -7.8); if (small.blk[j * NCX + i] || !isFinite(small.d[j * NCX + i])) bad.push('window ' + x + ' small'); if (big.blk[j2 * NCX + i2] || !isFinite(big.d[j2 * NCX + i2])) bad.push('window ' + x + ' big'); }
for (const x of [...HOLE_X5, ...HOLE_X6]) { const [i, j] = cell(x, 7.4); if (small.blk[j * NCX + i] || !isFinite(small.d[j * NCX + i])) bad.push('manhole ' + x); if (cols.some((o) => inside(o, x, 7.4, .9))) bad.push('manhole ' + x + ' under a prop'); }
if (bad.length) fails.push('spawn sites: ' + bad.join(', '));
// 4. the boss can walk from the gate plaza to the east end
const east = bossAt(BX1 - .5, 0) || bossAt(BX1 - .5, 2) || bossAt(BX1 - .5, -2);
if (!east) fails.push('the boss cannot reach the east end');
if (cols.length > CN) fails.push('too many colliders: ' + cols.length);
const mine = zoneColliders().length;
if (mine > 70) fails.push('zones 5 and 6 use ' + mine + ' colliders (limit 70)');
if (show) {
  const x0 = 47, x1 = 103; console.log('x from ' + x0 + ' to ' + x1 + ', one char per metre. # blocked  + blocked for the big ones  . free  ? free but unreachable  b big-free but the boss jams  W window  o manhole');
  const wins = new Set([...WIN_X5, ...WIN_X6].map((x) => cell(x, -9.9)[0])), holes = new Set([...HOLE_X5, ...HOLE_X6].map((x) => cell(x, 7.4)[0]));
  let hdr = '      '; for (let x = x0; x < x1; x++) hdr += x % 10 === 0 ? String(x / 10 % 10 | 0) : ' '; console.log(hdr);
  for (let j = 0; j < NCZ; j++) { let row = String(czOf(j)).padStart(5) + ' '; for (let x = x0; x < x1; x++) { const [i] = cell(x + .5, czOf(j)); const k = j * NCX + i; let c = small.blk[k] ? '#' : big.blk[k] ? '+' : '.'; if (!small.blk[k] && !isFinite(small.d[k])) c = '?'; else if (c === '.' && !bossAt(cxOf(i), czOf(j))) c = 'b'; if (j === 1 && wins.has(i)) c = 'W'; if (j === 18 && holes.has(i)) c = 'o'; row += c; } console.log(row); }
}
const sm = small.d.filter((v, k) => !small.blk[k] && isFinite(v)).length;
console.log(`colliders in zones 5 and 6: ${mine} (cap 70), all: ${cols.length}/${CN}; small walkers reach ${sm} cells; boss jam cells: ${jam.length}`);
if (jam.length && show) console.log('boss jam cells:', JSON.stringify(jam.slice(0, 40)));
if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('ok');

// ---------------------------------------------------------------- blood/sim.blood stays in step with the map
const simPath = new URL('../blood/sim.blood', import.meta.url);
const f = (v) => { const t = String(+v.toFixed(4)); return /[.e]/.test(t) ? t : t + '.0'; };
function bloodBlock() {
  const rows = zoneColliders(), n = rows.length, col = (k) => rows.map((r) => f(r[k])).join(', ');
  return `// zonemap:begin (generated from web/src/zonemap.js by \`node tools/zonecheck.mjs --write\`: do not edit by hand)
const ZPN: u64 = ${n}
/// The props of zones 5 and 6 as the sim keeps them, written into colliders first..first + ZPN.
fn load_zone_props(mut s: [f32], first: u64) {
    let px: [f32; ${n}] = [${col(0)}]
    let pz: [f32; ${n}] = [${col(1)}]
    let hx: [f32; ${n}] = [${col(2)}]
    let hz: [f32; ${n}] = [${col(3)}]
    let rt: [f32; ${n}] = [${col(4)}]
    for i in 0..ZPN {
        let o: u64 = CB + (first + i) * CS
        s[o] = px[i]
        s[o + 1] = pz[i]
        s[o + 2] = hx[i]
        s[o + 3] = hz[i]
        s[o + 4] = rt[i]
    }
}
// zonemap:end
`;
}
let sim = readFileSync(simPath, 'utf8');
const A = sim.indexOf('// zonemap:begin'), B = sim.indexOf('// zonemap:end\n');
if (process.argv.includes('--write')) {
  if (A < 0 || B < 0) { console.log('no zonemap block in sim.blood'); process.exit(1); }
  sim = sim.slice(0, A) + bloodBlock() + sim.slice(B + '// zonemap:end\n'.length); writeFileSync(simPath, sim); console.log('rewrote the zonemap block in blood/sim.blood');
} else {
  const sync = [];
  if (A < 0 || B < 0 || sim.slice(A, B + '// zonemap:end\n'.length) !== bloodBlock()) sync.push('load_zone_props is out of date: run node tools/zonecheck.mjs --write');
  const nums = (re) => { const m = sim.match(re); return m ? [...m[1].matchAll(/=> (-?[\d.]+)|_ => (-?[\d.]+)/g)].map((x) => +(x[1] ?? x[2])) : null; };
  const win = nums(/fn win_x\(i: u64\) -> f32 \{\s*match i \{([^}]*)\}/), hole = nums(/fn hole_x\(i: u64\) -> f32 \{\s*match i \{([^}]*)\}/);
  if (JSON.stringify(win) !== JSON.stringify(WIN_X)) sync.push('win_x in sim.blood differs from WIN_X: ' + JSON.stringify(win));
  if (JSON.stringify(hole) !== JSON.stringify(HOLE_X)) sync.push('hole_x in sim.blood differs from HOLE_X: ' + JSON.stringify(hole));
  const gates = [...sim.matchAll(/s\[XG(?: \+ (\d))?\] = (-?[\d.]+)/g)].map((m) => +m[2]);
  if (JSON.stringify(gates) !== JSON.stringify(GATE_X)) sync.push('gate x list in sim.blood init differs from GATE_X: ' + JSON.stringify(gates));
  const prices = [...sim.matchAll(/s\[H_PRICE0(?: \+ (\d))?\] = ([\d.]+)/g)].map((m) => +m[2]);
  if (JSON.stringify(prices) !== JSON.stringify(GATE_PRICE)) sync.push('gate prices in sim.blood init differ from GATE_PRICE: ' + JSON.stringify(prices));
  // the dead and the hero the tests put down must not start inside a prop
  const rad = (k) => [.45, .4, .78, 1.3][k] ?? .5;
  for (const m of sim.matchAll(/spawn_at\(mut \w+, (\d), (-?[\d.]+), (-?[\d.]+)\)/g)) { const [k, x, z] = [+m[1], +m[2], +m[3]]; if (x > 48 && cols.some((o) => inside(o, x, z, rad(k) - .1))) sync.push(`a test puts a ${['shambler', 'runner', 'brute', 'boss'][k]} inside a prop at (${x}, ${z})`); }
  for (const m of sim.matchAll(/lone\(mut \w+, (\d), (-?[\d.]+), (-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\)/g)) { const [k, x, z, hx, hz] = [+m[1], +m[2], +m[3], +m[4], +m[5]]; if (cols.some((o) => inside(o, x, z, rad(k) - .1))) sync.push(`a lone walker starts inside a prop at (${x}, ${z})`); if (cols.some((o) => inside(o, hx, hz, .35))) sync.push(`a test hero stands inside a prop at (${hx}, ${hz})`); }
  for (const m of sim.matchAll(/s\[H_PX\] = (-?[\d.]+)\n\s+s\[H_PZ\] = (-?[\d.]+)/g)) { const [x, z] = [+m[1], +m[2]]; if (x > 48 && cols.some((o) => inside(o, x, z, .35))) sync.push(`a test hero stands inside a prop at (${x}, ${z})`); }
  if (sync.length) { console.log('OUT OF STEP\n  ' + sync.join('\n  ')); process.exit(1); }
  console.log('blood/sim.blood matches zonemap.js (props, windows, manholes, gates, prices)');
}
