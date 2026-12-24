// Dead Ink props, built the way the /ps2 police car is: chamfered lofted hulls, painted panels with stencils and grime, small hardware, hazard stripes.
// Nothing here is a bare rectangle. Each builder takes a parent group and returns the group it made.
import { THREE, Build, mat, tex, rect, speckle, grime, shade, blot, words, css, rnd, rr, group } from '../kit/ps2.js';

const M = {}; const memo = (k, f) => (M[k] ||= f());
export const darker = (h, k) => '#' + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');

// ---------------------------------------------------------------- helpers
/** A box with chamfered edges (the hull of the police car in miniature). Adds to Build `b`; `c` is the chamfer. */
export function bevel(b, w, h, d, x = 0, y = 0, z = 0, c = .05) {
  const hx = w / 2, hz = d / 2, k = Math.min(c, hx * .8, hz * .8, h * .4), y0 = y - h / 2, y1 = y + h / 2;
  const ring = (ax, az, cut, yy) => [[x + ax - cut, yy, z - az], [x - ax + cut, yy, z - az], [x - ax, yy, z - az + cut], [x - ax, yy, z + az - cut], [x - ax + cut, yy, z + az], [x + ax - cut, yy, z + az], [x + ax, yy, z + az - cut], [x + ax, yy, z - az + cut]];
  return b.loft([ring(hx - k, hz - k, k * .6, y0), ring(hx, hz, k, y0 + k), ring(hx, hz, k, y1 - k), ring(hx - k, hz - k, k * .6, y1)]);
}
/** A flat disc (fan) with its texture mapped as a circle. Faces up (+y) when `up`. */
export function disc(b, r, y, n = 16, up = true) {
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.2832, c = (i + 1) / n * 6.2832, P = (q) => [Math.cos(q) * r, y, -Math.sin(q) * r], T = (q) => [.5 + Math.cos(q) * .5, .5 + Math.sin(q) * .5];
    up ? b.tri([0, y, 0], P(a), P(c), [.5, .5], T(a), T(c)) : b.tri([0, y, 0], P(c), P(a), [.5, .5], T(c), T(a));
  }
  return b;
}
const hazardT = () => memo('hazard', () => tex(64, 16, (g) => { rect(g, 0, 0, 64, 16, '#1c1a24'); g.fillStyle = '#e8b82a'; for (let k = -2; k < 8; k++) { g.beginPath(); g.moveTo(k * 11, 16); g.lineTo(k * 11 + 6, 16); g.lineTo(k * 11 + 14, 0); g.lineTo(k * 11 + 8, 0); g.fill(); } speckle(g, 0, 0, 64, 16, 40, .3, .1, 1); }, { cap: 64 }));
const steel = () => memo('steelM', () => mat({ env: .55 }));
const plain = () => memo('plainM', () => mat({}));

// ---------------------------------------------------------------- crate: planks, corner posts, a lid with a brace, steel brackets and a stencil
export const woodT = () => memo('wood', () => tex(64, 64, (g) => {
  const tones = ['#b58a58', '#a47a4c', '#b98f5e', '#a97f50']; for (let i = 0; i < 4; i++) { const y = i * 16; rect(g, 0, y, 64, 16, tones[i]); rect(g, 0, y, 64, 1, 'rgba(30,16,8,.75)'); rect(g, 0, y + 15, 64, 1, 'rgba(30,16,8,.5)'); for (let k = 0; k < 7; k++) rect(g, rnd() * 60, y + 2 + rnd() * 12, 5 + rnd() * 20, 1, 'rgba(70,40,18,.28)'); rect(g, 3, y + 7, 2, 2, '#2a2230'); rect(g, 59, y + 7, 2, 2, '#2a2230'); }
  speckle(g, 0, 0, 64, 64, 90, .22, .1, 1); grime(g, 0, 0, 64, 64, 10, .25);
}, { cap: 64 }));
const stencilT = (label) => memo('stencil' + label, () => tex(128, 64, (g) => {
  g.clearRect(0, 0, 128, 64); words(g, label, 64, 24, 30, 'rgba(26,18,14,.88)', { max: 112 });
  g.fillStyle = 'rgba(26,18,14,.88)'; g.beginPath(); g.moveTo(64, 36); g.lineTo(78, 52); g.lineTo(69, 52); g.lineTo(69, 62); g.lineTo(59, 62); g.lineTo(59, 52); g.lineTo(50, 52); g.fill();
  for (let i = 0; i < 70; i++) { g.clearRect(rnd() * 128, rnd() * 64, 1 + rnd() * 3, 1 + rnd()); }
}, { cap: 128 }));
export function crate(parent, s = 1, v = 0) {
  const g = group(parent), h = 1.1 * s, e = .5 * s;
  new Build().ink('#ffffff').box(1.0 * s, h - .1 * s, 1.0 * s, 0, h / 2, 0).mesh(memo('woodM', () => mat({ map: woodT() })), g);
  const f = new Build().ink('#6a4a2c'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bevel(f, .13 * s, h, .13 * s, sx * e, h / 2, sz * e, .025 * s);
  bevel(f.ink('#8a6638'), 1.2 * s, .08 * s, 1.2 * s, 0, h - .02 * s, 0, .025 * s); bevel(f.ink('#4a3220'), 1.14 * s, .08 * s, 1.14 * s, 0, .04 * s, 0, .02 * s);
  f.ink('#7a5632').beam([e + .02 * s, .2 * s, -.42 * s], [e + .02 * s, h - .2 * s, .42 * s], .03 * s, .1 * s).beam([-e - .02 * s, .2 * s, .42 * s], [-e - .02 * s, h - .2 * s, -.42 * s], .03 * s, .1 * s);   // diagonal braces on the sides
  f.mesh(plain(), g, { crease: 45 });
  const m = new Build().ink('#3c3f4c'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { m.box(.17 * s, .17 * s, .17 * s, sx * e, h - .09 * s, sz * e).box(.17 * s, .17 * s, .17 * s, sx * e, .09 * s, sz * e); } m.mesh(steel(), g, { crease: 40 });
  const lab = ['INK', 'PRESS', 'FRAGILE', 'THIS WAY UP'][v % 4]; const sm = memo('stencilM' + lab, () => mat({ map: stencilT(lab), alpha: 'cut' }));
  new Build().quad([-.34 * s, .3 * s, e + .006 * s], [.34 * s, .3 * s, e + .006 * s], [.34 * s, .8 * s, e + .006 * s], [-.34 * s, .8 * s, e + .006 * s]).mesh(sm, g);
  return g;
}

// ---------------------------------------------------------------- oil drum: ribs and hoops, a painted warning label, rust, a lid with bungs
const BARREL_C = { blue: '#2e4a8a', red: '#8a3a2e', green: '#3a7a4a', yellow: '#c8a02a' };
const barrelT = (color) => memo('barrelT' + color, () => tex(64, 128, (g) => {
  const c = BARREL_C[color] || color; rect(g, 0, 0, 64, 128, c); shade(g, 0, 0, 64, 128, 'rgba(255,255,255,.18)', 'rgba(0,0,0,.32)');
  const sd = g.createLinearGradient(0, 0, 64, 0); sd.addColorStop(0, 'rgba(0,0,0,.45)'); sd.addColorStop(.28, 'rgba(0,0,0,0)'); sd.addColorStop(.5, 'rgba(255,255,255,.12)'); sd.addColorStop(.72, 'rgba(0,0,0,0)'); sd.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = sd; g.fillRect(0, 0, 64, 128);
  for (const y of [18, 54, 74, 108]) { rect(g, 0, y, 64, 5, 'rgba(0,0,0,.42)'); rect(g, 0, y, 64, 1, 'rgba(255,255,255,.3)'); }
  rect(g, 0, 0, 64, 7, '#25232e'); rect(g, 0, 7, 64, 1, 'rgba(255,255,255,.25)'); rect(g, 0, 121, 64, 7, '#25232e');                                   // lid rim and base ring
  rect(g, 18, 62, 28, 40, '#efe8d4'); rect(g, 18, 62, 28, 3, '#1c1a24'); rect(g, 18, 99, 28, 3, '#1c1a24'); g.fillStyle = '#e8b82a'; g.beginPath(); g.moveTo(32, 68); g.lineTo(42, 86); g.lineTo(22, 86); g.fill(); words(g, '!', 32, 80, 14, '#1c1a24'); words(g, 'INK', 32, 94, 11, '#1c1a24', { max: 24 });   // hazard label
  for (let i = 0; i < 22; i++) { const x = rnd() * 64; shade(g, x, 8 + rnd() * 60, 1 + rnd() * 2, 20 + rnd() * 40, 'rgba(110,50,16,.5)', 'rgba(110,50,16,0)'); } speckle(g, 0, 8, 64, 112, 260, .3, .12, 1);
}, { cap: 128 }));
export function barrel(parent, color = 'blue') {
  const g = group(parent), prof = [[.38, 0], [.42, .04], [.42, .17], [.40, .2], [.40, .3], [.44, .34], [.44, .39], [.42, .44], [.42, .6], [.44, .64], [.44, .69], [.40, .73], [.40, .85], [.42, .89], [.42, 1.0], [.37, 1.04]];
  new Build().ink('#ffffff').loft(prof.map(([r, y]) => Build.ring(r, r, y, 14)), { v: (ring) => ring[0][1] / 1.04 }).mesh(mat({ map: barrelT(color), env: .3 }), g, { crease: 50 });
  const b = new Build().ink('#2a2832'); b.tube(.1, .1, .05, 8, 1.03).tube(.07, .07, .05, 8, 1.03); b.at(.2, 1.03, -.12).tube(.05, .05, .045, 8, 0).at(-.18, 1.03, .16).tube(.05, .05, .04, 8, 0).at();   // bungs
  b.mesh(steel(), g, { crease: 40 }); return g;
}

// ---------------------------------------------------------------- concrete jersey barrier: the real sloped profile, hazard bands, reflectors
export function barrier(parent, len = 2.6, tone = '#a09cb0') {
  const g = group(parent), half = [[.42, 0], [.42, .2], [.19, .56], [.14, .88], [.10, .93]], pts = [...half, ...half.slice().reverse().map(([zs, y]) => [-zs, y])];
  const ring = (x) => pts.map(([zs, y]) => [x, y, -zs]);
  new Build().ink(tone).loft([ring(-len / 2), ring(len / 2)]).mesh(memo('barrierM', () => mat({})), g, { crease: 30 });
  const hz = memo('hazardM', () => mat({ map: hazardT(), glow: .15 })), n = len, off = .012;
  for (const s of [-1, 1]) new Build().quad([-len / 2 + .12, .56, s * (.19 + off)], [len / 2 - .12, .56, s * (.19 + off)], [len / 2 - .12, .86, s * (.145 + off)], [-len / 2 + .12, .86, s * (.145 + off)]).mesh(hz, g);
  const r = new Build().ink('#d82a30'); for (const sx of [-1, 1]) r.box(.1, .06, .16, sx * (len / 2 - .22), .94, 0); r.mesh(memo('reflM', () => mat({ glow: .6 })), g);
  return g;
}

// ---------------------------------------------------------------- printing press: base, red top beam, three rollers, a paper web, a control cabinet with a lamp
const panelT = () => memo('panelT', () => tex(128, 96, (g) => {
  rect(g, 0, 0, 128, 96, '#2a2e3c'); rect(g, 4, 4, 120, 88, '#3a4054'); shade(g, 4, 4, 120, 30, 'rgba(255,255,255,.12)', 'rgba(255,255,255,0)');
  for (const [x, y] of [[26, 28], [64, 28], [102, 28]]) { g.fillStyle = '#e8e4d0'; g.beginPath(); g.arc(x, y, 14, 0, 6.3); g.fill(); g.strokeStyle = '#15131c'; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#c8282c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y - 8); g.stroke(); }
  [['#d82a30', 20], ['#3ad06a', 48], ['#e8b82a', 76]].forEach(([c, x]) => { g.fillStyle = c; g.beginPath(); g.arc(x + 8, 62, 7, 0, 6.3); g.fill(); g.strokeStyle = '#15131c'; g.lineWidth = 2; g.stroke(); });
  rect(g, 90, 54, 30, 18, '#0c2a16'); words(g, '07', 105, 63, 13, '#6dff9a', { glow: '#3ad06a' }); rect(g, 12, 78, 104, 10, '#c8c0d4'); words(g, 'PRESS NO.7', 64, 83, 8, '#1c1a24', { max: 96 }); speckle(g, 0, 0, 128, 96, 120, .3, .1, 1);
}, { cap: 128 }));
export function press(parent) {
  const g = group(parent), b = new Build();
  bevel(b.ink('#33394e'), 4.4, .6, 2.2, 0, .3, 0, .06); bevel(b.ink('#4c5c7e'), 4.0, 1.0, 1.9, 0, 1.1, 0, .07);
  for (const sx of [-1, 1]) bevel(b.ink('#3e4966'), .34, 1.7, 1.8, sx * 1.75, 2.45, 0, .05);                                          // the two side frames
  bevel(b.ink('#8a2a2e'), 4.2, .28, 2.0, 0, 3.4, 0, .06);                                                                          // red top beam
  b.ink('#c8c0d4'); for (const x of [-.95, 0, .95]) { b.at(x, 2.15 + (x === 0 ? .55 : 0), 0, Math.PI / 2, 0, 0).tube(.34, .34, 1.7, 14, -.85).at(); b.ink(x === 0 ? '#e8b82a' : '#8c90a4'); b.at(x, 2.15 + (x === 0 ? .55 : 0), 0, Math.PI / 2, 0, 0).tube(.36, .36, .12, 14, -.75).tube(.36, .36, .12, 14, .63).at(); b.ink('#c8c0d4'); }   // rollers with brass-coloured collars
  b.ink('#2a2e3c'); for (const sx of [-1, 1]) for (const z of [-.75, .75]) bevel(b, .2, .9, .2, sx * 1.4, 1.75, z, .03);                       // posts
  b.mesh(memo('pressM', () => mat({ env: .22 })), g, { crease: 40 });
  const pw = new Build().ink('#ece6d8'); pw.at(-1.55, 3.98, 0, Math.PI / 2, 0, 0).tube(.5, .5, 1.5, 18, -.75).at(); pw.ink('#e8e0d0').quad([-1.5, 3.55, .7], [-1.1, 3.55, .7], [-.7, 2.55, .7], [-1.1, 2.55, .7]).quad([-1.1, 2.55, -.7], [-.7, 2.55, -.7], [-1.1, 3.55, -.7], [-1.5, 3.55, -.7]);
  pw.mesh(memo('paperM', () => mat({ glow: .12 })), g);                                                                              // the paper roll on top
  new Build().ink('#ffffff').quad([1.0, .62, 1.115], [2.0, .62, 1.115], [2.0, 1.64, 1.115], [1.0, 1.64, 1.115]).mesh(mat({ map: panelT(), glow: .25 }), g);   // control panel
  bevel(new Build().ink('#2e3446'), 1.1, 1.3, .3, 1.5, 1.05, 1.04, .05).mesh(plain(), g);
  new Build().ink('#ff3a30').ball(.12, .12, .12, 8, 5).mesh(mat({ glow: 1.2 }), g).position.set(-1.9, 3.7, 0.8);                    // warning lamp
  new Build().ink('#ffffff').quad([-2.1, .12, 1.106], [2.1, .12, 1.106], [2.1, .46, 1.106], [-2.1, .46, 1.106]).mesh(memo('hazardM', () => mat({ map: hazardT(), glow: .15 })), g);   // hazard band on the foot
  return g;
}

// ---------------------------------------------------------------- paper roll on its side: wrapped sides, strapped, spiral end faces
const rollSide = () => memo('rollSide', () => tex(64, 64, (g) => { rect(g, 0, 0, 64, 64, '#d8d0c0'); for (let k = 0; k < 16; k++) rect(g, 0, k * 4, 64, 1, `rgba(70,50,36,${.18 + rnd() * .2})`); rect(g, 0, 20, 64, 5, '#c8282c'); rect(g, 0, 40, 64, 5, '#c8282c'); shade(g, 0, 0, 64, 64, 'rgba(255,255,255,.15)', 'rgba(0,0,0,.18)'); speckle(g, 0, 0, 64, 64, 100, .2, .12, 1); }, { cap: 64 }));
const rollEnd = () => memo('rollEnd', () => tex(64, 64, (g) => { rect(g, 0, 0, 64, 64, '#d8d0c0'); for (let r = 31; r > 6; r -= 2) { g.strokeStyle = r % 4 ? 'rgba(120,96,70,.55)' : 'rgba(240,232,214,.7)'; g.lineWidth = 1; g.beginPath(); g.arc(32, 32, r, 0, 6.3); g.stroke(); } g.fillStyle = '#6a5038'; g.beginPath(); g.arc(32, 32, 7, 0, 6.3); g.fill(); g.fillStyle = '#2a2018'; g.beginPath(); g.arc(32, 32, 3, 0, 6.3); g.fill(); }, { cap: 64 }));
export function roll(parent, r = .9, len = 1.6) {
  const g = group(parent), b = new Build(); b.at(0, r, 0, 0, 0, Math.PI / 2).ink('#ffffff').tube(r, r, len, 18, -len / 2).at();
  b.mesh(memo('rollSideM', () => mat({ map: rollSide(), glow: .1 })), g, { crease: 60 });
  for (const s of [-1, 1]) { const e = new Build(); e.at(s * (len / 2 + .004), r, 0, 0, 0, Math.PI / 2 * -s); disc(e.ink('#ffffff'), r, 0, 18, true); e.at(); e.mesh(memo('rollEndM', () => mat({ map: rollEnd(), glow: .1 })), g); }
  return g;
}

// ---------------------------------------------------------------- dumpster
export function dumpster(parent) {
  const g = group(parent), b = new Build(), c = '#2f6a4a';
  bevel(b.ink(c), 2.3, 1.15, 1.15, 0, .85, 0, .08); bevel(b.ink(darker(c, .6)), 2.4, .1, 1.25, 0, 1.46, 0, .04); bevel(b.ink('#26252e'), 2.3, .18, 1.1, 0, .22, 0, .05);
  for (const sx of [-1, 1]) { b.ink('#1a1820'); b.at(sx * .95, .17, .45, 0, 0, Math.PI / 2).tube(.15, .15, .1, 10, -.05).at(); b.at(sx * .95, .17, -.45, 0, 0, Math.PI / 2).tube(.15, .15, .1, 10, -.05).at(); }
  for (const z of [-.3, .3]) bevel(b.ink(darker(c, .75)), 2.3, .06, .55, 0, 1.56 + (z > 0 ? .02 : 0), z * 1.0, .02);   // lids
  b.ink('#17151f'); for (let i = -2; i <= 2; i++) b.box(.04, .9, .05, i * .42, .85, .59);                                    // ribs
  b.mesh(memo('dumpM', () => mat({ env: .2 })), g, { crease: 40 });
  const bags = new Build().ink('#14141c'); for (const [x, y, z, k] of [[-.5, 1.62, -.1, .42], [.2, 1.6, .1, .36], [.7, 1.58, -.15, .32]]) bags.at(x, y, z).ball(k, k * .8, k, 8, 5).at(); bags.mesh(mat({ env: .5 }), g);
  const lab = tex(128, 48, (c2) => { rect(c2, 0, 0, 128, 48, 'rgba(0,0,0,0)'); c2.clearRect(0, 0, 128, 48); words(c2, 'INK & CO', 64, 18, 22, '#f4efe0', { max: 112 }); rect(c2, 14, 34, 100, 4, '#e8b82a'); }, { cap: 128 });
  new Build().quad([-.6, .78, .586], [.6, .78, .586], [.6, 1.16, .586], [-.6, 1.16, .586]).mesh(mat({ map: lab, alpha: 'cut', glow: .2 }), g);
  return g;
}

// ---------------------------------------------------------------- traffic cone
export function cone(parent) {
  const g = group(parent), b = new Build();
  bevel(b.ink('#1c1a24'), .5, .05, .5, 0, .025, 0, .04); b.ink('#ff7a1a').tube(.2, .05, .66, 12, .05).ink('#f4efe0').tube(.15, .115, .13, 12, .27).tube(.115, .09, .1, 12, .43).ink('#ff7a1a').tube(.05, .04, .04, 8, .71);
  b.mesh(memo('coneM', () => mat({ glow: .12 })), g, { crease: 60 }); return g;
}

// ---------------------------------------------------------------- the roadblocks across the street: two staggered rows of jersey barriers, signs, flashing beacons
export function roadblock(parent, x, lamps) {
  const g = group(parent, x, 0, 0), beacons = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 11; i++) { const z = -10.6 + i * 2.1 + r * .8, bar = barrier(g, 2.1, r ? '#8f8ba2' : '#a8a4b8'); bar.position.set(r ? .45 : -.45, 0, z); bar.rotation.y = Math.PI / 2; }
  const sign = memo('closedT', () => tex(128, 64, (c) => { rect(c, 0, 0, 128, 64, '#f4efe0'); for (let k = -2; k < 9; k++) { c.fillStyle = '#c8282c'; c.beginPath(); c.moveTo(k * 18, 64); c.lineTo(k * 18 + 9, 64); c.lineTo(k * 18 + 25, 0); c.lineTo(k * 18 + 16, 0); c.fill(); } rect(c, 14, 14, 100, 36, '#1c1a24'); words(c, 'ROAD CLOSED', 64, 32, 14, '#ffe23e', { max: 92 }); }, { cap: 128 }));
  for (let i = 0; i < 4; i++) {
    const z = -9 + i * 6, p = new Build().ink('#3a3a4a').tube(.1, .08, 3.4, 8, 0).ink('#2a2a34').box(.34, .1, .34, 0, 0, 0); p.mesh(steel(), g).position.set(0, 0, z);
    new Build().ink('#ffffff').quad([0, 2.1, -.7], [0, 2.1, .7], [0, 2.9, .7], [0, 2.9, -.7]).quad([.01, 2.1, .7], [.01, 2.1, -.7], [.01, 2.9, -.7], [.01, 2.9, .7]).mesh(mat({ map: sign, glow: .25 }), g).position.set(-.02, 0, z);
    const bm = mat({ tint: '#ff3a3a', glow: 1.3 }); new Build().ink('#ffffff').ball(.2, .2, .2, 8, 5).mesh(bm, g).position.set(0, 3.55, z); beacons.push(bm);
  }
  g.userData.beacons = beacons; return g;
}
