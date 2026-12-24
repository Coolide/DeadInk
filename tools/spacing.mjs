// How much room is there? Measures the layout of zones 2 to 6 from the map data (web/src/zonemap.js; the same colliders the sim uses) and prints, per zone:
//   free        share of the zone's floor a hero (radius .4 m) can stand on; roomy = share with a clear 1.75 m in every direction (the middle of a 3.5 m lane)
//   lanes       gaps between two facing masses (a prop, a wall) with a clear line between them, up to 9 m: the narrowest, the median and how many are under the target
//   nearest     for every prop, the edge-to-edge distance to the nearest other prop that is not touching it (touching props, within .3 m, count as one mass)
//   clusters    groups of 3 or more masses that each have a neighbour within 4 m
//   circle      the widest circle (diameter) with nothing in it, inside the zone: the room to kite a crowd
//   loop        the widest lane that runs all the way round a block (a block with 3 m or more of lane on every side lets you circle it)
//   gates       the free width in front of the zone's gates (a door is 7.2 m wide; props must not narrow it), measured 0.6 to 4 m out on both sides
// Zones 2 to 4 are printed for reference. Zones 5 and 6 are checked against the targets below (PASS/FAIL, exit 1 on any FAIL).
// Usage: node tools/spacing.mjs [--map] [--json] [--zone 5]
//   --map   prints a clearance map of zones 5 and 6 (one char per metre: # = inside a prop, digits = clear metres to the nearest prop or wall, capped at 9)
import { OLD, ZONE_PROPS, GATE_X, ARENA } from '../web/src/zonemap.js';

export const TARGET = { lane: 3.5, nearest: 2.5, circle: 12, loop: 3, gate: 7.0 };
const END_X = 101.9;                                   // the hero stops here in zone 6 (the arena's end wall at 101.5 plus the clamp margin)
const ZONES = [{ n: 2, x0: GATE_X[0], x1: GATE_X[1] }, { n: 3, x0: GATE_X[1], x1: GATE_X[2] }, { n: 4, x0: GATE_X[2], x1: GATE_X[3] }, { n: 5, x0: GATE_X[3], x1: GATE_X[4] }, { n: 6, x0: GATE_X[4], x1: END_X }];
const ZW = ARENA.z, CELL = .25, HERO = .4;

// ---- every collider the sim has: [x, z, hx, hz, rot] plus a flag for gate walls (structure, not a prop)
const rows = [
  ...OLD.map(([x, z, hx, hz, r]) => ({ x, z, hx, hz, r, wall: false })),
  ...ZONE_PROPS.filter((p) => p.solid).map((p) => ({ x: p.x, z: p.z, hx: p.hx, hz: p.hz, r: p.rot, wall: p.type === 'gatewall', type: p.type })),
  ...[-1, 1].map((s) => ({ x: 20.6, z: s * 6.9, hx: .7, hz: 3.3, r: 0, wall: true, type: 'gatewall' })),    // the wall either side of gate 2's door (wall_at in sim.blood)
];
for (const o of rows) { o.c = Math.cos(o.r); o.s = Math.sin(o.r); }
const poly = (o) => { if (o.hz < 0) { const P = []; for (let k = 0; k < 20; k++) P.push([o.x + o.hx * Math.cos(k / 20 * 6.2832), o.z + o.hx * Math.sin(k / 20 * 6.2832)]); return P; } return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const lx = a * o.hx, lz = b * o.hz; return [o.x + lx * o.c + lz * o.s, o.z - lx * o.s + lz * o.c]; }); };
for (const o of rows) o.P = poly(o);
// signed distance from a point to a collider (negative inside)
function sdf(o, x, z) {
  const dx = x - o.x, dz = z - o.z; if (o.hz < 0) return Math.hypot(dx, dz) - o.hx;
  const lx = Math.abs(dx * o.c - dz * o.s), lz = Math.abs(dx * o.s + dz * o.c), ax = lx - o.hx, az = lz - o.hz;
  return ax > 0 || az > 0 ? Math.hypot(Math.max(ax, 0), Math.max(az, 0)) : Math.max(ax, az);
}
// ---- polygon helpers (convex polygons, closest points between two of them)
const segPt = (p, a, b) => { const abx = b[0] - a[0], abz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * abz) / (abx * abx + abz * abz || 1))); const q = [a[0] + abx * t, a[1] + abz * t]; return { d: Math.hypot(p[0] - q[0], p[1] - q[1]), q }; };
function closest(A, B) {
  let best = { d: 1e9, p: null, q: null };
  for (const [PA, PB, flip] of [[A, B, false], [B, A, true]]) for (const v of PA) for (let i = 0; i < PB.length; i++) { const r = segPt(v, PB[i], PB[(i + 1) % PB.length]); if (r.d < best.d) best = { d: r.d, p: flip ? r.q : v, q: flip ? v : r.q }; }
  return best;
}
const segSeg = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); const d1 = o(a, b, c), d2 = o(a, b, d), d3 = o(c, d, a), d4 = o(c, d, b); return d1 * d2 < 0 && d3 * d4 < 0; };
const inPoly = (p, P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; const cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (cr < 0) s--; else s++; } return Math.abs(s) === P.length; };
const hits = (p, q, P) => { if (inPoly([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], P)) return true; for (let i = 0; i < P.length; i++) if (segSeg(p, q, P[i], P[(i + 1) % P.length])) return true; return false; };

function analyse(Z) {
  const { x0, x1 } = Z, xl = x0 - 1.5, xr = x1 + 1.5;
  const near = rows.filter((o) => o.P.some(([px]) => px > xl && px < xr));
  const wallRect = (a, b, c, d) => ({ x: 0, z: 0, hx: 0, hz: 0, P: [[a, b], [c, b], [c, d], [a, d]], wall: true, edge: true });
  const edges = [wallRect(xl - 4, ZW, xr + 4, ZW + 4), wallRect(xl - 4, -ZW - 4, xr + 4, -ZW)];
  if (Z.n === 6) edges.push(wallRect(END_X, -ZW - 4, END_X + 4, ZW + 4));
  const props = near.filter((o) => !o.wall);
  // -- the grid: d = distance to the nearest prop, gate wall or arena wall
  const W = Math.round((x1 - x0) / CELL), H = Math.round(2 * ZW / CELL), d = new Float32Array(W * H), cx = (i) => x0 + (i + .5) * CELL, cz = (j) => -ZW + (j + .5) * CELL;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = cx(i), z = cz(j); let m = ZW - Math.abs(z); if (Z.n === 6) m = Math.min(m, END_X - x); for (const o of near) { const v = sdf(o, x, z); if (v < m) m = v; } d[j * W + i] = m; }
  const out = { zone: Z.n, x0, x1, area: +((x1 - x0) * 2 * ZW).toFixed(0) };
  const share = (t) => d.reduce((a, v) => a + (v >= t ? 1 : 0), 0) / d.length;
  out.free = +share(HERO).toFixed(3); out.roomy = +share(1.75).toFixed(3);
  // -- masses of props: props touching (within .3 m) are one deliberate wall
  const N = props.length, uf = props.map((_, i) => i), find = (i) => (uf[i] === i ? i : (uf[i] = find(uf[i])));
  const gap = (a, b) => closest(a.P, b.P).d;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (gap(props[i], props[j]) < .3) uf[find(i)] = find(j);
  const groups = new Map(); props.forEach((o, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); });
  const masses = [...groups.values()]; out.colliders = N; out.masses = masses.length;
  const mgap = (A, B) => { let m = 1e9; for (const i of A) for (const j of B) m = Math.min(m, gap(props[i], props[j])); return m; };
  // nearest neighbour of every mass
  const nn = masses.map((A, a) => { let m = 1e9, who = -1; masses.forEach((B, b) => { if (a !== b) { const g = mgap(A, B); if (g < m) { m = g; who = b; } } }); return { m, a, who }; });
  const lbl = (A) => props[A[0]].type || (props[A[0]].hz < 0 ? 'round' : 'box') + '@' + props[A[0]].x.toFixed(1) + ',' + props[A[0]].z.toFixed(1);
  out.nearest = +Math.min(...nn.map((v) => v.m)).toFixed(2); out.tight = nn.filter((v) => v.m < TARGET.nearest).map((v) => [lbl(masses[v.a]), lbl(masses[v.who])].sort().join('~') + ` ${v.m.toFixed(1)}`).filter((s, i, a) => a.indexOf(s) === i);
  nn.sort((a, b) => a.m - b.m); out.nearestMedian = +nn[nn.length >> 1].m.toFixed(2);
  // clusters: masses linked when within 4 m; a group of 3 or more is a cluster
  const cu = masses.map((_, i) => i), cf = (i) => (cu[i] === i ? i : (cu[i] = cf(cu[i])));
  for (let a = 0; a < masses.length; a++) for (let b = a + 1; b < masses.length; b++) if (mgap(masses[a], masses[b]) < 4) cu[cf(a)] = cf(b);
  const cl = new Map(); masses.forEach((_, i) => { const r = cf(i); cl.set(r, (cl.get(r) || 0) + 1); }); out.clusters = [...cl.values()].filter((n) => n >= 3).length; out.clusterSizes = [...cl.values()].filter((n) => n >= 3);
  // -- lanes: the gap between two facing polygons (props, gate walls, arena walls) that do not touch and have a clear line between them
  const all = [...near, ...edges], mass = new Map(); props.forEach((o, i) => mass.set(o, find(i)));
  const lanes = [];
  for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
    const A = all[a], B = all[b]; if (A.edge && B.edge) continue; if (mass.has(A) && mass.has(B) && mass.get(A) === mass.get(B)) continue;
    const r = closest(A.P, B.P); if (r.d < .3 || r.d > 9) continue;                          // touching (under .3 m) is one wall, not a lane
    const mid = [(r.p[0] + r.q[0]) / 2, (r.p[1] + r.q[1]) / 2]; if (mid[0] < x0 || mid[0] > x1) continue;
    const ux = (r.q[0] - r.p[0]) / r.d, uz = (r.q[1] - r.p[1]) / r.d, p = [r.p[0] + ux * .01, r.p[1] + uz * .01], q = [r.q[0] - ux * .01, r.q[1] - uz * .01];
    if (all.some((C) => C !== A && C !== B && hits(p, q, C.P))) continue;
    lanes.push({ w: r.d, at: mid, a: A.type || (A.edge ? 'wall' : 'prop'), b: B.type || (B.edge ? 'wall' : 'prop') });
  }
  // a gap between a prop and the arena wall of exactly the arena's edge is the lane beside it; the gate walls are structure, so lanes to them count too
  lanes.sort((p, q) => p.w - q.w); out.lanes = lanes.length; out.laneMin = +(lanes[0]?.w ?? 99).toFixed(2); out.laneMedian = +(lanes[lanes.length >> 1]?.w ?? 99).toFixed(2); out.laneNarrow = lanes.filter((l) => l.w < TARGET.lane).map((l) => `${l.a}~${l.b} ${l.w.toFixed(1)} m at (${l.at[0].toFixed(0)}, ${l.at[1].toFixed(0)})`);
  // -- the widest free circle inside the zone (the zone's end lines count as walls)
  let best = -1, bi = 0, bj = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = Math.min(d[j * W + i], cx(i) - x0, x1 - cx(i)); if (v > best) { best = v; bi = i; bj = j; } }
  out.circle = +(2 * best).toFixed(1); out.circleAt = [+cx(bi).toFixed(1), +cz(bj).toFixed(1)];
  // -- the loop: the widest w for which the cells with clearance >= w/2 enclose a block (a piece of the non-lane that does not reach the zone's edge)
  const loopAt = (w) => {
    const seen = new Uint8Array(W * H), lane = (i, j) => d[j * W + i] >= w / 2; let islands = 0, at = null;
    for (let j0 = 0; j0 < H; j0++) for (let i0 = 0; i0 < W; i0++) { if (lane(i0, j0) || seen[j0 * W + i0]) continue; let edge = false, n = 0, sx = 0, sz = 0; const q = [[i0, j0]]; seen[j0 * W + i0] = 1; for (let h = 0; h < q.length; h++) { const [i, j] = q[h]; n++; sx += cx(i); sz += cz(j); if (i === 0 || j === 0 || i === W - 1 || j === H - 1) edge = true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + a, nj = j + b; if (ni < 0 || nj < 0 || ni >= W || nj >= H || seen[nj * W + ni] || lane(ni, nj)) continue; seen[nj * W + ni] = 1; q.push([ni, nj]); } } if (!edge && n > 8) { islands++; at = [+(sx / n).toFixed(1), +(sz / n).toFixed(1)]; } }
    return { islands, at };
  };
  out.loop = 0; out.loopAt = null; for (let w = 1; w <= 12; w += .5) { const r = loopAt(w); if (r.islands) { out.loop = w; out.loopAt = r.at; } }
  // -- the gates: free width in z around the door's middle line, 0.6 to 4 m out from the wall on each side
  const span = (x) => { const i = Math.min(W - 1, Math.max(0, Math.floor((x - x0) / CELL))), free = (j) => (d[j * W + i] >= 0); let j = Math.round(H / 2); if (!free(j)) return 0; let a = j, b = j; while (a > 0 && free(a - 1)) a--; while (b < H - 1 && free(b + 1)) b++; return (b - a + 1) * CELL; };
  out.gates = {};
  for (const [k, gx] of GATE_X.entries()) { if (gx < x0 - .1 || gx > x1 + .1 || k < 3) continue; for (const side of [-1, 1]) { const xs = [.6, 1.2, 2, 3, 4].map((o) => gx + side * (.8 + o)).filter((x) => x > x0 + .2 && x < x1 - .2); if (xs.length) out.gates[`gate ${k + 1} ${side < 0 ? 'west' : 'east'} side`] = +Math.min(...xs.map(span)).toFixed(1); } }
  out.d = d; out.W = W; out.H = H; out.lanesList = lanes;
  return out;
}

const want = process.argv.includes('--zone') ? +process.argv[process.argv.indexOf('--zone') + 1] : 0;
const res = ZONES.filter((Z) => !want || Z.n === want).map(analyse);
if (process.argv.includes('--json')) { console.log(JSON.stringify(res.map(({ d, lanesList, W, H, ...r }) => r), null, 1)); process.exit(0); }
const f2 = (v) => String(v).padStart(5);
console.log('zone  floor m2   free roomy  props masses  lane min/median (n)   nearest(min/med)  clusters  circle  loop   gates (free width in front, m)');
for (const r of res) console.log(`${String(r.zone).padStart(3)}  ${String(r.area).padStart(8)}  ${f2((r.free * 100).toFixed(0) + '%')} ${f2((r.roomy * 100).toFixed(0) + '%')}  ${String(r.colliders).padStart(5)} ${String(r.masses).padStart(6)}  ${String(r.laneMin).padStart(6)} / ${String(r.laneMedian).padEnd(6)} (${String(r.lanes).padStart(2)})   ${String(r.nearest).padStart(5)} / ${String(r.nearestMedian).padEnd(5)}   ${String(r.clusters).padStart(3)} ${JSON.stringify(r.clusterSizes).padEnd(8)} ${String(r.circle).padStart(5)}  ${String(r.loop).padStart(4)}   ${Object.entries(r.gates).map(([k, v]) => k.replace(' side', '') + ' ' + v).join(', ')}`);
for (const r of res) {
  if (r.laneNarrow.length) console.log(`  zone ${r.zone} lanes under ${TARGET.lane} m: ${r.laneNarrow.slice(0, 12).join('; ')}${r.laneNarrow.length > 12 ? ` (+${r.laneNarrow.length - 12} more)` : ''}`);
  if (r.tight.length) console.log(`  zone ${r.zone} props closer than ${TARGET.nearest} m (not touching): ${r.tight.join('; ')}`);
  console.log(`  zone ${r.zone}: widest free circle ${r.circle} m across at (${r.circleAt}); widest lane round a block ${r.loop || 'none'}${r.loopAt ? ` (block near (${r.loopAt}))` : ''}`);
}
if (process.argv.includes('--map')) for (const r of res.filter((r) => r.zone >= 5)) {
  console.log(`\nzone ${r.zone} clearance, x from ${r.x0} to ${r.x1.toFixed(1)}, one char per metre (# in a prop; digit = clear metres, 9 = 9 or more); north at the top`);
  for (let j = 0; j < Math.round(2 * ZW); j++) { let row = (-ZW + j + .5).toFixed(1).padStart(6) + ' '; for (let i = 0; i < Math.round(r.x1 - r.x0); i++) { const jj = Math.round((j + .5) / CELL) , ii = Math.round((i + .5) / CELL); const v = r.d[Math.min(r.H - 1, jj) * r.W + Math.min(r.W - 1, ii)]; row += v < 0 ? '#' : v < .4 ? '+' : String(Math.min(9, Math.floor(v))); } console.log(row); }
}
// ---- the targets (zones 5 and 6)
let fail = 0; const chk = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fail++; };
for (const r of res.filter((r) => r.zone >= 5)) {
  chk(r.laneMin >= TARGET.lane, `zone ${r.zone}: narrowest lane ${r.laneMin} m (target ${TARGET.lane})`);
  chk(r.nearest >= TARGET.nearest, `zone ${r.zone}: nearest props ${r.nearest} m apart (target ${TARGET.nearest}, touching ones count as one wall)`);
  chk(r.circle >= TARGET.circle, `zone ${r.zone}: free circle ${r.circle} m across (target ${TARGET.circle})`);
  chk(r.loop >= TARGET.loop, `zone ${r.zone}: lane round a block ${r.loop || 'none'} m (target ${TARGET.loop})`);
  for (const [k, v] of Object.entries(r.gates)) chk(v >= TARGET.gate, `zone ${r.zone}: ${k} free width ${v} m (target ${TARGET.gate})`);
}
console.log(fail ? `FAIL spacing (${fail})` : 'PASS spacing');
process.exit(fail ? 1 : 0);
