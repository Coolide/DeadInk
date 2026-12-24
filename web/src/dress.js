// Ground dressing of zones 5 and 6: tyres, cable coils, wheel chocks, sandbags, cones, kerb blocks, rubble, drums, cable drums, ingots, coal, chains.
// Every piece is a few chamfered boxes or lathed shapes that go into the same merged, baked meshes as the rest of the map (zoneart.Stat), so it costs triangles and no draw calls.
// The rows come from zonemap.js (DRESS5, DRESS6): [type, x, z, rot, a, b]. Nothing here has a collider: pieces that stand taller than a step sit where nobody walks.
import * as A from './zoneart.js';
const { bmat, cbox, pipe, lathe, rng, yardAtlas } = A;

const PLAIN = () => bmat(null), GLOW = (k) => bmat(null, { glow: k }), TAU = Math.PI * 2;
/** Extrude a convex-ish polygon [[x, y], ...] (anticlockwise seen from +z) to a prism w deep along z, centred. Wedges, kerbs, barriers. */
export function prism(b, pts, w, dx = 0, dy = 0, dz = 0) {
  const hw = w / 2, n = pts.length, P = (i, z) => [pts[i % n][0] + dx, pts[i % n][1] + dy, z + dz];
  for (let i = 0; i < n; i++) b.quad(P(i, -hw), P(i + 1, -hw), P(i + 1, hw), P(i, hw));
  for (let i = 1; i + 1 < n; i++) { b.tri(P(0, hw), P(i, hw), P(i + 1, hw)); b.tri(P(0, -hw), P(i + 1, -hw), P(i, -hw)); }
  return b;
}
/** a torus lying flat: a ring of radius R with a round section r, centre height y (cable coils, chain heaps, tyre beads) */
function torus(b, R, r, y, n = 12, m = 6, cx = 0, cz = 0) { return lathe(b, [...Array(m + 1)].map((_, j) => { const a = TAU * j / m; return [R + r * Math.cos(a), y + r * Math.sin(a)]; }), n, cx, cz); }
const jit = (g, a) => (g() - .5) * 2 * a;

// ---------------------------------------------------------------- low pieces (they stay under 0.36 m: the dead and the hero step over them)
function tyre(S, x, z, rot, g, ink = '#1f1d24', y0 = 0, rim = false) {
  S.at(x, y0, z, rot); const r = S.b(PLAIN(), 50);
  lathe(r.ink('#2c2a32'), [[.27, 0], [.42, 0], [.5, .05]], 12); lathe(r.ink(ink), [[.5, .05], [.52, .12], [.5, .19]], 12); lathe(r.ink('#34323c'), [[.5, .19], [.42, .24], [.27, .24]], 12);
  lathe(r.ink('#16141a'), [[.27, .24], [.25, .18], [.25, .06], [.27, 0]], 12); lathe(r.ink('#3e3c46'), [[.3, .245], [.38, .245]], 12);                                                          // a pale ring of lettering on the wall
  if (rim) lathe(S.b(PLAIN(), 50).ink('#8a8e9c'), [[.26, .08], [.12, .06], [.0, .07], [.0, .09], [.12, .09], [.26, .12]], 10);
  S.at();
}
function coil(S, x, z, rot, g, ink = '#d9741c') {
  S.at(x, 0, z, rot); const r = S.b(PLAIN(), 50).ink(ink); for (const [R, y] of [[.3, .055], [.2, .055], [.3, .15], [.22, .15]]) torus(r, R, .052, y, 12, 6);
  r.ink('#2a2830'); pipe(r, [.3, .06, 0], [.62, .05, .22], .04, 6); S.at();
}
function chock(S, x, z, rot) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()); prism(b.ink('#e0a41e'), [[-.17, 0], [.17, 0], [.17, .05], [-.17, .15]], .24); b.ink('#1c1a24'); prism(b, [[-.04, .095], [.0, .08], [.17, .05], [.17, .0], [-.04, .0]], .245); S.at();
}
function planks(S, x, z, rot, g) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()); let y = .04;
  for (let i = 0; i < 4; i++) { b.ink(['#5e4630', '#6e5438', '#54402c', '#7a5c3c'][i]); const L = .9 + g() * .9; cbox(b, L, .045, .13 + g() * .06, jit(g, .12), y, jit(g, .2) + i * .05, { c: .01 }); y += .048; }
  S.at(x, 0, z, rot + .6); const c = S.b(PLAIN()); c.ink('#5e4630'); cbox(c, 1.0, .045, .14, .3, .04, .5, { c: .01 }); S.at();
}
function sandbags(S, x, z, rot, g, n = 5) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN());
  for (let c = 0; c < 2; c++) for (let i = 0; i < n - c; i++) { b.ink(['#b8a47a', '#a89468', '#c4b088', '#9a8a62'][(i + c * 2) % 4]); cbox(b, .62, .15, .34, (i - (n - 1) / 2 + c * .5) * .64 + jit(g, .03), .075 + c * .15, jit(g, .03), { c: .06 }); }
  b.ink('#8a7a54'); for (let i = 0; i < n; i++) b.box(.05, .03, .26, (i - (n - 1) / 2) * .64 + .26, .165, 0); S.at();
}
function pail(S, x, z, rot, g, ink = '#c8302a') {
  S.at(x, 0, z, rot); const r = S.b(PLAIN(), 50); lathe(r.ink(ink), [[.13, 0], [.17, .3], [.185, .3], [.0, .27]], 10); lathe(r.ink('#2a2830'), [[.19, .3], [.19, .26]], 10); S.at();
}
function cone(S, x, z, rot, g, tilt = 0) {
  S.at(x, 0, z, rot, 0, tilt); const f = S.b(PLAIN()), r = S.b(PLAIN(), 50); f.ink('#2a2830'); cbox(f, .36, .03, .36, 0, .015, 0, { c: .008 });
  pipe(r.ink('#ff6a1c'), [0, .03, 0], [0, .2, 0], .15, 8, .105); pipe(r.ink('#ece6da'), [0, .2, 0], [0, .31, 0], .105, 8, .082); pipe(r.ink('#ff6a1c'), [0, .31, 0], [0, .5, 0], .082, 8, .04); S.at();
}
function kerb(S, x, z, rot, g, L = 1.6) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()); prism(b.ink('#8e8c9a'), [[-.2, 0], [.2, 0], [.2, .1], [.14, .2], [-.14, .2], [-.2, .1]], L);
  for (const s of [-1, 1]) { b.ink('#e0a41e'); b.box(.3, .012, .3, 0, .206, s * (L / 2 - .17)); b.ink('#1c1a24'); b.box(.3, .013, .06, 0, .207, s * (L / 2 - .17)); b.box(.3, .013, .06, 0, .207, s * (L / 2 - .29)); } S.at();
}
function rubble(S, x, z, rot, g, n = 7) {
  for (let i = 0; i < n; i++) { const s = .1 + g() * .16; S.at(x + jit(g, .3), 0, z + jit(g, .3), g() * 6, jit(g, .3), jit(g, .3)); cbox(S.b(PLAIN()).ink(['#7c7a88', '#6a6876', '#8c8a98', '#5a5864'][i % 4]), s * 1.3, s * .7, s, 0, s * .3, 0, { c: .03 }); } S.at();
}
function carton(S, x, z, rot, g) {
  S.at(x, 0, z, rot); const Y = yardAtlas(), b = S.b(Y.mat).ink('#ffffff'); cbox(b, .5, .12, .38, 0, .06, 0, { c: .02, all: Y.R.box, edge: Y.R.box, edgeInk: '#8a6a40' }); cbox(b, .42, .07, .3, .5, .035, .1, { c: .02, all: Y.R.box }); S.at();
}
function brokenPallet(S, x, z, rot, g) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()); b.ink('#54402c'); for (const dx of [-.5, 0, .5]) cbox(b, .12, .08, 1.0, dx, .04, 0, { c: .01 });
  for (let i = 0; i < 4; i++) { b.ink(i % 2 ? '#6a5036' : '#5e4630'); cbox(b, 1.2, .025, .12, 0, .095, -.42 + i * .28, { c: .006 }); }
  S.at(x + .5, 0, z + .8, rot + .5); cbox(S.b(PLAIN()).ink('#6a5036'), 1.0, .025, .12, 0, .03, 0, { c: .006 }); S.at(x - .6, 0, z + .75, rot - .3); cbox(S.b(PLAIN()).ink('#54402c'), .7, .025, .12, 0, .03, 0, { c: .006 }); S.at();
}
function sleepers(S, x, z, rot, g, n = 6) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN());
  for (let c = 0; c < 2; c++) for (let i = 0; i < n - c; i++) { b.ink(['#4a4038', '#3e362e', '#54483c'][(i + c) % 3]); cbox(b, .26, .14, 2.3, (i - (n - 1) / 2 + c * .5) * .27, .07 + c * .145, jit(g, .04), { c: .02 }); }
  b.ink('#6a6674'); b.box(.04, .02, .3, 0, .31, .7); S.at();
}
/** a cable laid across a lane, with a yellow ramp where people cross it */
function cablerun(S, x, z, rot, g, L = 4) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()), r = S.b(PLAIN(), 50); r.ink('#17151c'); let px = -L / 2, pz = 0;
  for (let i = 1; i <= 8; i++) { const nx = -L / 2 + L * i / 8, nz = Math.sin(i * .9 + g()) * .25; pipe(r, [px, .05, pz], [nx, .05, nz], .045, 6); px = nx; pz = nz; }
  for (const u of [-.2, .55]) { const cx = L * u * .5; prism(b.ink('#e0a41e'), [[-.3, 0], [.3, 0], [.18, .09], [-.18, .09]], .5, cx, 0, 0); }
  S.at();
}
function hoseline(S, x, z, rot, g) {
  S.at(x, 0, z, rot); const r = S.b(PLAIN(), 50).ink('#6a2824'); let px = 0, pz = 0;
  for (let i = 1; i <= 6; i++) { const a = i * .5, nx = px + .3, nz = Math.sin(a) * .5; pipe(r, [px, .06, pz], [nx, .06, nz], .06, 6); px = nx; pz = nz; }
  lathe(r.ink('#8a8e9c'), [[.07, .0], [.07, .14], [.03, .14]], 8, px, pz); S.at();
}

// ---------------------------------------------------------------- tall pieces: only where nobody walks (behind the fences, against the north wall)
function drum(S, x, z, rot, g, ink = '#2e5a9a', y0 = 0, lid = false) {
  S.at(x, y0, z, rot); const r = S.b(PLAIN(), 50), prof = [[.27, 0], [.29, .03], [.29, .19], [.305, .2], [.305, .23], [.29, .24], [.29, .43], [.305, .44], [.305, .47], [.29, .48], [.29, .66], [.305, .67], [.305, .7], [.29, .71], [.29, .85], [.27, .88], [.0, .88]];
  lathe(r.ink(ink), prof, 12); lathe(r.ink('#22202a'), [[.27, .88], [.0, .885]], 12); if (lid) lathe(r.ink('#8a8e9c'), [[.29, .88], [.0, .94]], 12);
  const b = S.b(PLAIN()); b.ink('#c8c4b4'); b.box(.07, .05, .07, .13, .89, .08); b.box(.06, .05, .06, -.1, .89, -.1);                                                                             // the two bungs
  b.ink('#e8e2d2'); b.box(.2, .12, .02, 0, .56, .295); S.at();                                                                                                                                        // a label
}
function drums(S, x, z, rot, g) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()); b.ink('#8c6a42'); for (const dx of [-.5, 0, .5]) cbox(b, .12, .1, 1.0, dx, .05, 0, { c: .01 }); cbox(b.ink('#a47a4c'), 1.2, .03, 1.0, 0, .115, 0, { c: .008 }); S.at();
  const cols = ['#2e5a9a', '#c8302a', '#3a7a4a', '#d8a020', '#7a5a38'];
  [[-.26, -.24], [.26, -.24], [-.26, .24], [.26, .24]].forEach(([dx, dz], i) => drum(S, x + dx * Math.cos(rot) + dz * Math.sin(rot), z - dx * Math.sin(rot) + dz * Math.cos(rot), g() * 6, g, cols[(i + (g() * 5 | 0)) % 5], .13));
}
function cabledrum(S, x, z, rot, g, ink = '#c8742a') {
  S.at(x, .55, z, rot, 0, Math.PI / 2); const r = S.b(PLAIN(), 50);
  lathe(r.ink('#a47a4c'), [[.12, -.32], [.55, -.32], [.55, -.26], [.12, -.26]], 14); lathe(r.ink('#a47a4c'), [[.12, .26], [.55, .26], [.55, .32], [.12, .32]], 14);
  lathe(r.ink('#6a5030'), [[.24, -.26], [.24, .26]], 12); lathe(r.ink(ink), [[.28, -.26], [.46, -.26], [.46, .26], [.28, .26]], 14); lathe(r.ink('#17151c'), [[.46, -.1], [.46, .1]], 14);
  r.ink('#17151c'); pipe(r, [.46, .05, 0], [.8, .0, .3], .045, 6); S.at();
}
function tyrestack(S, x, z, rot, g, n = 4) { for (let i = 0; i < n; i++) tyre(S, x + jit(g, .04), z + jit(g, .04), g() * 6, g, '#1f1d24', i * .24); }
function barrier(S, x, z, rot, g, L = 2.2, ink = '#a8a6b0') {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()); prism(b.ink(ink), [[-.33, 0], [.33, 0], [.33, .13], [.21, .42], [.12, .8], [-.12, .8], [-.21, .42], [-.33, .13]], L);
  b.ink('#c8302a'); prism(b, [[-.1999, .43], [.1999, .43], [.15, .63], [-.15, .63]], L - .5); b.ink('#2a2830'); for (const s of [-1, 1]) b.box(.3, .1, .06, 0, .9 - .05, s * (L / 2 - .2)); S.at();
}
function crates(S, x, z, rot, g, n = 3) {
  const Y = yardAtlas(), R = Y.R; S.at(x, 0, z, rot); const b = S.b(Y.mat).ink('#ffffff'), p = S.b(PLAIN()); let y = 0;
  for (let i = 0; i < n; i++) { const s = 1.0 - i * .06; cbox(b.ink(['#c8a070', '#b8905c', '#d0aa7c'][i % 3]), s, .86, s, jit(g, .03), y + .43, jit(g, .03), { c: .04, all: R.planks, edge: R.planks, edgeInk: '#5a4028' }); p.ink('#6a4a2c'); for (const sz of [-1, 1]) { p.box(s * 1.02, .08, .05, 0, y + .15, sz * s * .51); p.box(s * 1.02, .08, .05, 0, y + .7, sz * s * .51); } y += .86; }
  S.at();
}
function skip(S, x, z, rot, g, ink = '#d8a020') {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()); prism(b.ink(ink), [[-.62, .1], [.62, .1], [.78, 1.0], [-.78, 1.0]], 2.2); prism(b.ink('#3a3844'), [[-.7, .0], [.7, .0], [.7, .1], [-.7, .1]], 2.0);
  b.ink('#1c1a24'); for (const s of [-1, 1]) { b.box(.1, .8, .06, s * .55, .55, 1.11); b.box(.1, .8, .06, s * .55, .55, -1.11); } b.ink('#e8e2d2'); b.box(.7, .16, .02, 0, .6, 1.105); S.at();
}

// ---------------------------------------------------------------- the foundry's own: ingots, moulds, coal, chain, floor conduits
function ingots(S, x, z, rot, g, glow = 0) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()), h = S.b(GLOW(1.3)); cbox(b.ink('#2a2832'), 1.5, .06, .9, 0, .03, 0, { c: .02 });
  for (let c = 0; c < 3; c++) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const hot = glow && c === 2 && (i + j) % 2 === 0, bb = hot ? h.ink('#ff9a38') : b.ink(['#9a98a6', '#8a8896', '#a8a6b4'][(i + j + c) % 3]);
    prism(bb, [[-.17, 0], [.17, 0], [.145, .085], [-.145, .085]], .3, (i - 1.5) * .36, .06 + c * .085, (j - .5) * .36);
  } S.at();
}
function mould(S, x, z, rot, g, hot = 3) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()), h = S.b(GLOW(1.4)); cbox(b.ink('#2a2832'), 1.7, .16, .8, 0, .08, 0, { c: .025 });
  for (let i = 0; i < 6; i++) { const mx = (i - 2.5) * .27; cbox(b.ink('#17151c'), .22, .02, .62, mx, .165, 0, { c: .004 }); if (i < hot) h.ink(['#ffb040', '#ff8a28', '#ffd060'][i % 3]).box(.18, .02, .56, mx, .176, 0); else b.ink('#6a6876').box(.18, .02, .56, mx, .176, 0); }
  b.ink('#46444e'); for (const s of [-1, 1]) cbox(b, .1, .12, .5, s * .88, .1, 0, { c: .02 }); S.at();
}
function coal(S, x, z, rot, g, r = .8) {
  const n = 22 + (r * 16 | 0);
  for (let i = 0; i < n; i++) { const a = g() * TAU, d = Math.sqrt(g()) * r, hgt = Math.max(0, .3 * (1 - d / r)), s = .1 + g() * .13;
    S.at(x + Math.cos(a) * d, hgt * .75, z + Math.sin(a) * d, g() * 6, g() * 3, g() * 3); cbox(S.b(PLAIN()).ink(['#16141a', '#1f1c24', '#2a2730', '#100e14', '#3a3640'][(g() * 5) | 0]), s * 1.2, s, s * 1.1, 0, 0, 0, { c: .035 }); }
  S.at();
}
function chain(S, x, z, rot, g) {
  S.at(x, 0, z, rot); const r = S.b(PLAIN(), 50); for (let k = 0; k < 4; k++) { r.ink(['#3a3844', '#4a4854', '#33313c', '#4a4854'][k]); torus(r, .34 - k * .05, .035, .04 + k * .05, 10, 5, jit(g, .05), jit(g, .05)); }
  r.ink('#4a4854'); let px = .34, pz = 0; for (let i = 1; i <= 8; i++) { const nx = .34 + i * .12, nz = Math.sin(i) * .1; pipe(r, [px, .05, pz], [nx, .05, nz], .04, 6); px = nx; pz = nz; }
  const b = S.b(PLAIN()); b.ink('#6a2a2a'); cbox(b, .16, .1, .1, px + .1, .05, pz, { c: .02 }); S.at();
}
/** a pipe or cable that crosses a lane at floor level, with a ramp of yellow rubber either side so boots do not trip */
function bridge(S, x, z, rot, g, L = 3.4) {
  S.at(x, 0, z, rot); const b = S.b(PLAIN()), r = S.b(PLAIN(), 50); pipe(r.ink('#4a4854'), [0, .15, -L / 2], [0, .15, L / 2], .11, 8);
  pipe(r.ink('#c8302a'), [0, .15, -.3], [0, .15, .3], .13, 8);
  for (const s of [-1, 1]) prism(b.ink('#e0a41e'), [[-.32, 0], [.32, 0], [.32, .06], [.2, .17], [-.2, .17], [-.32, .06]], .6, 0, 0, s * (L * .5 - .3) * .62);
  S.at();
}
function slag(S, x, z, rot, g, n = 6) {
  for (let i = 0; i < n; i++) { const s = .08 + g() * .16, px = x + jit(g, .6), pz = z + jit(g, .5), ry = g() * 6; S.at(px, s * .3, pz, ry);
    cbox(S.b(PLAIN()).ink(['#2a2428', '#1c181c', '#3a3034'][i % 3]), s * 1.5, s * .6, s, 0, 0, 0, { c: .03 }); if (i % 3 === 0) { S.at(px, s * .62 + .006, pz, ry); S.b(GLOW(1.2)).ink('#ff7a28').box(s * .8, .012, s * .35, 0, 0, 0); } }
  S.at();
}

const BUILD = { tyre: (S, x, z, r, g, a) => tyre(S, x, z, r, g, undefined, 0, !!a), coil, chock, planks, sandbags, pail, cone, kerb, rubble, carton, bpallet: brokenPallet, sleepers, cablerun, hoseline, drum: (S, x, z, r, g, a) => drum(S, x, z, r, g, a || '#2e5a9a'), drums, cabledrum, tyrestack, barrier, crates, skip, ingots, mould, coal, chain, bridge, slag };
/** Place every row of a dressing list. Unknown types are skipped (and reported once) so a typo cannot break the map. */
export function dress(S, rows, seed = 7) {
  const g = rng(seed), bad = new Set();
  rows.forEach((row, i) => { const [type, x, z, rot = 0, a, b] = row, f = BUILD[type]; if (!f) { bad.add(type); return; } const gi = rng(seed * 131 + i * 17 + 3); f(S, x, z, rot, gi, a, b); });
  void g; if (bad.size) console.warn('dress: unknown types', [...bad].join(','));
}
