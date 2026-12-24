// Dead Ink props, built the way the /ps2 police car is: chamfered lofted hulls, painted panels with stencils and grime, small hardware, hazard stripes.
// Nothing here is a bare rectangle. Each builder takes a parent group and returns the group it made.
// Round 5 (props-a): every model got real parts (slatted lids, straps, hoops with dents, fork pockets, ink units on the press, a hinged lid on the dumpster...) and its own painted sheet.
// The sheets are painted with a SEEDED generator (paint.js), so building them never moves the kit's global `rnd`. Parts that share a sheet are merged by batchStatic into one draw call,
// so one sheet per family (crate, barrel, barrier, press, roll, dumpster) costs one call however many props are on screen. Footprints are the colliders in world.js and did not change.
import { THREE, Build, mat, tex, rect, shade, words, group, hex } from '../kit/ps2.js';
import { lcg, chips, grain, spatter, radial, blob } from './paint.js';
import { batchStatic } from './batch.js';

const M = {}; const memo = (k, f) => (M[k] ||= f());
export const darker = (h, k) => '#' + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
/** uv rectangle [u0, v0, u1, v1] of the canvas rectangle (x, y, w, h) of a W x H sheet (v counts up from the bottom), inset by `i` texels so nearest sampling never reads the neighbour cell */
const cellUV = (W, H, x, y, w, h, i = .6) => [(x + i) / W, 1 - (y + h - i) / H, (x + w - i) / W, 1 - (y + i) / H];
/** a sheet: tex() with a seeded random generator and no squeezing */
const sheet = (key, W, H, seed, draw, o = {}) => memo(key, () => tex(W, H, (g) => draw(g, W, H, lcg(seed)), { cap: Math.max(W, H), ...o }));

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
const hazardT = () => sheet('hazard', 64, 16, 5, (g, w, h, R) => { rect(g, 0, 0, 64, 16, '#1c1a24'); g.fillStyle = '#e8b82a'; for (let k = -2; k < 8; k++) { g.beginPath(); g.moveTo(k * 11, 16); g.lineTo(k * 11 + 6, 16); g.lineTo(k * 11 + 14, 0); g.lineTo(k * 11 + 8, 0); g.fill(); } chips(g, 0, 0, 64, 16, R, .5, 3); grain(g, 0, 0, 64, 16, 50, R, .3, .1, 1); rect(g, 0, 0, 64, 1, 'rgba(255,255,255,.18)'); });
const steel = () => memo('steelM', () => mat({ env: .55 }));
const plain = () => memo('plainM', () => mat({}));
const RUST = 'rgba(112,52,18,', INKB = 'rgba(8,6,18,';

// ---------------------------------------------------------------- planks: shared by the crate sheet and the bench in base_art.js (same 64 x 64 layout as before: four planks across)
function planks(g, x, y, w, h, n, vert, R, tones, o = {}) {
  const len = vert ? h : w, K = (vert ? w : h) / n;
  const rc = (a, c, aw, cw, col) => { g.fillStyle = col; vert ? g.fillRect(x + c, y + a, cw, aw) : g.fillRect(x + a, y + c, aw, cw); };
  for (let i = 0; i < n; i++) {
    const p0 = i * K, t = tones[i % tones.length]; rc(0, p0, len, K, t);
    for (let k = 0; k < 7; k++) rc(R() * len, p0 + 1 + R() * (K - 2), 4 + R() * len * .45, 1, `rgba(70,40,18,${.16 + R() * .2})`);
    for (let k = 0; k < 3; k++) rc(R() * len, p0 + 1 + R() * (K - 2), 3 + R() * 9, 1, 'rgba(255,226,180,.16)');
    if (R() < .55) { const kx = 6 + R() * (len - 12), ky = p0 + K * (.3 + R() * .4); rc(kx - 2, ky - 1, 5, 3, 'rgba(60,32,14,.55)'); rc(kx - 1, ky, 3, 1, 'rgba(30,14,6,.7)'); }
    rc(0, p0, len, 1, 'rgba(255,232,196,.30)'); rc(0, p0 + K - 1, len, 1, 'rgba(20,10,6,.78)');
    if (!o.noNails) for (const a of [2, len - 4]) { rc(a, p0 + K / 2 - 1, 2, 2, '#241e2c'); rc(a, p0 + K / 2 - 1, 1, 1, '#c8c0b2'); if (R() < .5) rc(a, p0 + K / 2 + 1, 1, 3 + R() * 4, `${RUST}.5)`); }
    if (R() < .4) rc(0, p0 + 1, 2 + R() * 3, K - 2, 'rgba(24,12,6,.35)');                   // a worn, split end
    rc(len - 1 - R() * 2, p0, 3, K, 'rgba(24,12,6,.25)');
  }
  const gr = vert ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,240,220,.06)'); gr.addColorStop(.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, `${INKB}${o.dirt ?? .34})`); g.fillStyle = gr; g.fillRect(x, y, w, h);
  for (let i = 0; i < 9; i++) { const sx = x + R() * w; shade(g, sx, y + R() * h * .5, 1 + R() * 2, 12 + R() * 22, `${INKB}${.14 + R() * .12})`, `${INKB}0)`); }
}
export const woodT = () => sheet('wood', 64, 64, 3, (g, W, H, R) => { planks(g, 0, 0, 64, 64, 4, false, R, ['#b58a58', '#a47a4c', '#b98f5e', '#a97f50']); });

// ---------------------------------------------------------------- crate: slatted lid with battens, skids, corner posts, brackets, a strap, a latch, stencils and shipping labels. Four looks (v): INK, PRESS (pried lid), FRAGILE (a slat gone), THIS WAY UP
const CS = { W: 128, H: 128 };
const crateSheet = () => sheet('crateSheet', 128, 128, 11, (g, W, H, R) => {
  planks(g, 0, 0, 64, 64, 4, false, R, ['#b58a58', '#a47a4c', '#b98f5e', '#a97f50']);                                                                 // A: sides
  planks(g, 64, 0, 64, 64, 4, false, R, ['#a98052', '#bb9060', '#a47a4c', '#b08656'], { dirt: .42 });                                                  // B: sides, older
  planks(g, 0, 64, 64, 64, 5, true, R, ['#b98f5e', '#a97f50', '#bd9462', '#a47a4c', '#b58a58'], { dirt: .12 });                                         // C: lid
  rect(g, 64, 64, 64, 64, '#0c0a12'); for (let i = 0; i < 40; i++) rect(g, 64 + R() * 64, 64 + R() * 64, 2 + R() * 8, 1, 'rgba(120,90,60,.25)');          // D: the dark inside
  rect(g, 96, 64, 32, 32, '#6a4a2c'); planks(g, 96, 64, 32, 32, 2, true, R, ['#8a6638', '#7a5632'], { noNails: true });                                // posts (region E)
}, {});
const crateUV = { sideA: cellUV(CS.W, CS.H, 0, 0, 64, 64), sideB: cellUV(CS.W, CS.H, 64, 0, 64, 64), lid: cellUV(CS.W, CS.H, 0, 64, 64, 64), dark: cellUV(CS.W, CS.H, 70, 70, 20, 20), post: cellUV(CS.W, CS.H, 96, 64, 32, 32) };
// stencils are painted on a whitewashed patch over boards, fully opaque: batchStatic merges meshes into plain materials, so an alpha-cut label would come out as a black rectangle
const stenc = (g, label, x, y, R) => {
  planks(g, x, y, 128, 64, 4, false, R, ['#b58a58', '#a47a4c', '#b98f5e', '#a97f50'], { noNails: true }); g.fillStyle = 'rgba(228,218,192,.86)'; g.fillRect(x + 5, y + 5, 118, 54); g.fillStyle = 'rgba(40,30,20,.5)'; g.fillRect(x + 5, y + 58, 118, 1); g.fillRect(x + 122, y + 5, 1, 54);
  words(g, label, x + 64, y + 22, 28, 'rgba(26,18,14,.92)', { max: 108 }); g.fillStyle = 'rgba(26,18,14,.92)'; g.beginPath(); g.moveTo(x + 64, y + 36); g.lineTo(x + 78, y + 52); g.lineTo(x + 69, y + 52); g.lineTo(x + 69, y + 58); g.lineTo(x + 59, y + 58); g.lineTo(x + 59, y + 52); g.lineTo(x + 50, y + 52); g.fill();
  g.fillStyle = 'rgba(228,218,192,.9)'; for (let i = 0; i < 90; i++) g.fillRect(x + 6 + R() * 114, y + 6 + R() * 50, 1 + R() * 3, 1 + R());   // worn paint
};
const labelSheet = () => sheet('labelSheet', 256, 192, 17, (g, W, H, R) => {
  ['INK', 'PRESS'].forEach((l, i) => stenc(g, l, i * 128, 0, R)); ['FRAGILE', 'THIS WAY UP'].forEach((l, i) => stenc(g, l, i * 128, 64, R));
  rect(g, 4, 132, 56, 56, '#e8e2d2'); rect(g, 4, 132, 56, 10, '#c8282c'); words(g, 'SHIP TO', 32, 137, 7, '#f4efe0', { max: 48 }); for (let i = 0; i < 12; i++) rect(g, 8 + i * 4 + (i % 3), 150, 1 + (i % 2), 18, '#16121c'); for (let y = 174; y < 184; y += 3) rect(g, 8, y, 30 + R() * 16, 1, 'rgba(40,36,46,.7)'); chips(g, 4, 132, 56, 56, R, .5, 2);   // a shipping label with a barcode
  g.fillStyle = '#e8b82a'; g.beginPath(); g.moveTo(96, 134); g.lineTo(122, 160); g.lineTo(96, 186); g.lineTo(70, 160); g.closePath(); g.fill(); g.strokeStyle = '#16121c'; g.lineWidth = 3; g.stroke(); words(g, '!', 96, 160, 24, '#16121c');   // a hazard diamond
  rect(g, 132, 136, 56, 48, '#cfc6b4'); rect(g, 132, 136, 56, 4, '#2a2230'); for (let i = 0; i < 4; i++) rect(g, 136, 146 + i * 8, 30 + R() * 18, 2, 'rgba(60,40,30,.6)'); g.fillStyle = '#c8282c'; g.fillRect(172, 168, 12, 12); chips(g, 132, 136, 56, 48, R, .7, 2);   // a paper tag
  g.strokeStyle = '#16121c'; g.lineWidth = 3; g.beginPath(); g.moveTo(200, 140); g.lineTo(204, 150); g.lineTo(212, 150); g.lineTo(212, 142); g.lineTo(220, 142); g.lineTo(226, 170); g.lineTo(206, 170); g.stroke(); g.fillStyle = 'rgba(200,40,44,.9)'; g.fillRect(196, 176, 36, 6);   // a glass on its stem
}, {});
const LAB = { ink: cellUV(256, 192, 0, 0, 128, 64), press: cellUV(256, 192, 128, 0, 128, 64), fragile: cellUV(256, 192, 0, 64, 128, 64), up: cellUV(256, 192, 128, 64, 128, 64), ship: cellUV(256, 192, 4, 132, 56, 56), hazmat: cellUV(256, 192, 66, 130, 62, 62), tag: cellUV(256, 192, 132, 136, 56, 48), glass: cellUV(256, 192, 192, 134, 56, 52) };
export function crate(parent, s = 1, v = 0) {
  const g = group(parent), h = 1.1 * s, e = .5 * s, wood = memo('crateM', () => mat({ map: crateSheet() })), B = new Build().ink('#ffffff');
  const sk = .09 * s, bodyH = h - sk - .1 * s, by = sk + bodyH / 2, face = (uv, f, tint) => { B.ink(tint || '#ffffff').region(...uv).box(1.0 * s, bodyH, 1.0 * s, 0, by, 0, { faces: f }); };
  face(crateUV.sideA, 'f'); face(crateUV.sideB, 'b'); face(crateUV.sideA, 'l', '#e6dccf'); face(crateUV.sideB, 'r', '#e6dccf');                                           // the four walls, two different boards
  B.region(...crateUV.dark).ink('#ffffff').box(.96 * s, .02 * s, .96 * s, 0, h - .06 * s, 0, { faces: 'u' });                                                    // the dark inside seen through the lid gaps
  for (const sx of [-.3, .3]) B.region(...crateUV.post).ink('#d8c8b4').box(.12 * s, sk, 1.04 * s, sx * s, sk / 2, 0);                                           // two skids under it
  const slat = (i, n, lift = 0, tilt = 0) => { const w = 1.14 * s / n, x = -.57 * s + w * (i + .5); B.at(x, h - .02 * s + lift, 0, 0, 0, tilt).region(...crateUV.lid).ink(i % 2 ? '#f0e4d2' : '#ffffff').box(w - .02 * s, .05 * s, 1.14 * s, 0, 0, 0, { faces: 'udlrfb' }).at(); };
  const gone = v === 2 ? 3 : -1; for (let i = 0; i < 5; i++) if (i !== gone && !(v === 1 && i === 0)) slat(i, 5);                                                 // the lid: five slats with gaps (FRAGILE has lost one, PRESS has been pried open at one side)
  if (v === 1) { B.at(-.5 * s, h + .02 * s, 0, 0, 0, -.5).region(...crateUV.lid).ink('#f0e4d2').box(.22 * s, .05 * s, 1.14 * s, 0, .04 * s, 0).at(); }
  if (v === 2) { B.at(.2 * s, h - .02 * s, .1 * s, .3, .5, -.12).region(...crateUV.lid).ink('#d8c4a8').box(.22 * s, .05 * s, .8 * s, 0, 0, 0).at(); }               // the lost slat lies across the gap
  for (const z of [-.37, .37]) B.region(...crateUV.post).ink('#b89870').box(1.14 * s, .06 * s, .1 * s, 0, h + .02 * s, z * s);                                     // two battens across the slats
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { B.region(...crateUV.post).ink('#a88860'); bevel(B, .12 * s, h - .06 * s, .12 * s, sx * (e - .01 * s), (h - .06 * s) / 2 + .06 * s, sz * (e - .01 * s), .02 * s); }   // corner posts
  B.region(...crateUV.post).ink('#c8a878'); bevel(B, 1.2 * s, .07 * s, 1.2 * s, 0, h - .12 * s, 0, .02 * s);                                                       // the frame the lid sits on (1.2 x 1.2: the collider)
  B.ink('#7a5a38').region(...crateUV.post).beam([e + .02 * s, .22 * s, -.4 * s], [e + .02 * s, h - .2 * s, .4 * s], .03 * s, .06 * s).beam([-e - .02 * s, .22 * s, .4 * s], [-e - .02 * s, h - .2 * s, -.4 * s], .03 * s, .06 * s);   // side braces
  B.mesh(wood, g, { crease: 45 });
  const m = new Build().ink('#3c3f4c'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { m.box(.17 * s, .17 * s, .17 * s, sx * e, h - .1 * s, sz * e); m.box(.15 * s, .15 * s, .15 * s, sx * e, .17 * s, sz * e); }
  m.ink('#8a8ea0'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(.045 * s, .045 * s, .045 * s, sx * (e + .07 * s), h - .1 * s, sz * (e + .07 * s));   // bolt heads
  if (v % 2 === 0) { m.ink('#2c2f3a'); for (const y of [.4, .75]) { m.box(1.03 * s, .035 * s, .018 * s, 0, y * s + .04 * s, e + .009 * s, { faces: 'udlrf' }); m.box(.018 * s, .035 * s, 1.03 * s, e + .009 * s, y * s + .04 * s, 0, { faces: 'udbfr' }); m.box(1.03 * s, .035 * s, .018 * s, 0, y * s + .04 * s, -e - .009 * s, { faces: 'udlrb' }); m.box(.018 * s, .035 * s, 1.03 * s, -e - .009 * s, y * s + .04 * s, 0, { faces: 'udbfl' }); } m.ink('#9aa0b4').box(.1 * s, .09 * s, .02 * s, .1 * s, .575 * s, e + .02 * s); }   // steel strap bands round the sides, with a buckle
  else { m.ink('#4a4e5c').box(.2 * s, .24 * s, .03 * s, -.28 * s, .62 * s, e + .02 * s).ink('#c8a838').box(.07 * s, .09 * s, .04 * s, -.28 * s, .55 * s, e + .04 * s); }   // a latch plate with a brass padlock
  m.mesh(steel(), g, { crease: 40 });
  const lm = memo('labelM', () => mat({ map: labelSheet() })), L = new Build().ink('#ffffff'), z0 = e + .03 * s, st = [LAB.ink, LAB.press, LAB.fragile, LAB.up][v % 4];
  L.region(...st).quad([-.34 * s, .3 * s, z0], [.34 * s, .3 * s, z0], [.34 * s, .8 * s, z0], [-.34 * s, .8 * s, z0]);
  L.region(...[LAB.ship, LAB.hazmat, LAB.tag, LAB.glass][v % 4]).quad([.18 * s, .08 * s, z0 + .008 * s], [.4 * s, .08 * s, z0 + .008 * s], [.4 * s, .3 * s, z0 + .008 * s], [.18 * s, .3 * s, z0 + .008 * s]);
  L.region(...LAB.ink).quad([e + .03 * s, .3 * s, .34 * s], [e + .03 * s, .3 * s, -.34 * s], [e + .03 * s, .8 * s, -.34 * s], [e + .03 * s, .8 * s, .34 * s]);   // the side stencil, on the east wall
  L.mesh(lm, g);
  return g;
}

// ---------------------------------------------------------------- oil drum: ribs and hoops, dents, drips, rust, a ringed lid with two bungs, a hazard label. One sheet holds all four colours.
const BARREL_C = { blue: '#2e4a8a', red: '#8a3a2e', green: '#3a7a4a', yellow: '#c8a02a' }, BK = Object.keys(BARREL_C);
const barrelSheet = () => sheet('barrelSheet', 256, 192, 21, (g, W, H, R) => {
  BK.forEach((k, i) => {
    const ox = i * 64, c = BARREL_C[k]; rect(g, ox, 0, 64, 128, c); shade(g, ox, 0, 64, 128, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.30)');
    const sd = g.createLinearGradient(ox, 0, ox + 64, 0); sd.addColorStop(0, 'rgba(0,0,0,.45)'); sd.addColorStop(.28, 'rgba(0,0,0,0)'); sd.addColorStop(.5, 'rgba(255,255,255,.14)'); sd.addColorStop(.72, 'rgba(0,0,0,0)'); sd.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = sd; g.fillRect(ox, 0, 64, 128);
    for (const [y0, y1] of [[80, 87], [43, 50]]) { rect(g, ox, y0, 64, y1 - y0, 'rgba(0,0,0,.34)'); rect(g, ox, y0, 64, 1, 'rgba(255,255,255,.34)'); rect(g, ox, y1 - 1, 64, 1, 'rgba(0,0,0,.5)'); }       // the two hoops (rows measured from the profile)
    rect(g, ox, 0, 64, 8, '#24222c'); rect(g, ox, 8, 64, 1, 'rgba(255,255,255,.28)'); rect(g, ox, 118, 64, 10, '#24222c');                                      // lid rim and the foot
    rect(g, ox + 18, 52, 28, 26, '#efe8d4'); rect(g, ox + 18, 52, 28, 3, '#1c1a24'); rect(g, ox + 18, 75, 28, 3, '#1c1a24'); g.fillStyle = '#e8b82a'; g.beginPath(); g.moveTo(ox + 32, 57); g.lineTo(ox + 41, 71); g.lineTo(ox + 23, 71); g.fill(); words(g, '!', ox + 32, 66, 11, '#1c1a24');    // label
    words(g, 'INK ' + 'KCMY'[i], ox + 32, 111, 9, 'rgba(10,8,16,.8)', { max: 26 }); rect(g, ox + 12, 98, 40, 2, 'rgba(10,8,16,.5)');                                      // batch stencil
    for (let k2 = 0; k2 < 9; k2++) { const x = ox + R() * 64, w = 1 + R() * 3; shade(g, x, 9, w, 12 + R() * 56, k === 'yellow' ? 'rgba(40,30,8,.55)' : 'rgba(6,4,14,.5)', 'rgba(6,4,14,0)'); }   // ink that ran down from the lid
    for (let k2 = 0; k2 < 18; k2++) shade(g, ox + R() * 64, 90 + R() * 30, 1 + R() * 3, 8 + R() * 24, `${RUST}.6)`, `${RUST}0)`);                                      // rust creeping up from the foot
    chips(g, ox, 0, 64, 128, R, .5, 3); grain(g, ox, 8, 64, 112, 140, R, .3, .12, 1);
    const lx = i * 64; g.save(); g.translate(lx, 128); rect(g, 0, 0, 64, 64, '#2a2832'); g.fillStyle = '#3c3a48'; g.beginPath(); g.arc(32, 32, 30, 0, 6.3); g.fill(); g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 24, 0, 6.3); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 14, 0, 6.3); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); g.arc(32, 32, 28, 3.2, 4.6); g.stroke();
    for (let k2 = 0; k2 < 5; k2++) blob(g, 8 + R() * 48, 8 + R() * 48, 3 + R() * 6, 2 + R() * 4, R, 'rgba(112,52,18,.25)', .5, 8); spatter(g, 32, 32, 28, 40, R, 'rgba(10,8,16,.5)', 1.4); g.restore();
  });
}, {});
const barrelUV = (i) => cellUV(256, 192, i * 64, 0, 64, 128), lidUV = (i) => cellUV(256, 192, i * 64, 128, 64, 64);
const drumRing = (r, y, n, d) => [...Array(n)].map((_, j) => { const a = 6.28319 * j / n + 1.5708; let k = 1; if (d) { const da = Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a)); k -= d.depth * Math.exp(-da * da / .22) * Math.exp(-((y - d.y) ** 2) / .025); } return [r * k * Math.cos(a), y, -r * k * Math.sin(a)]; });
export function barrel(parent, color = 'blue', v = 0) {
  const g = group(parent), ci = Math.max(0, BK.indexOf(color)), prof = [[.38, 0], [.42, .04], [.42, .17], [.40, .2], [.40, .3], [.44, .34], [.44, .39], [.42, .44], [.42, .6], [.44, .64], [.44, .69], [.40, .73], [.40, .85], [.42, .89], [.42, 1.0], [.37, 1.04]];
  const dent = v % 3 === 1 ? { a: 1.2 + v, y: .5, depth: .09 } : v % 3 === 2 ? { a: 4 + v, y: .78, depth: .07 } : null, bm = memo('barrelM', () => mat({ map: barrelSheet(), env: .3 }));
  new Build().ink('#ffffff').region(...barrelUV(ci)).loft(prof.map(([r, y]) => drumRing(r, y, 16, dent)), { cap: false, v: (ring) => ring[0][1] / 1.04 }).mesh(bm, g, { crease: 50 });
  const lid = new Build().ink('#ffffff').region(...lidUV(ci)); disc(lid, .365, 1.045, 16, true); lid.mesh(bm, g);
  const b = new Build().ink('#2a2832'); b.at(.2, 1.045, -.12).tube(.055, .05, .035, 8, 0).ink('#c8a838').tube(.03, .03, .012, 8, .035).at(-.18, 1.045, .16).tube(.05, .045, .03, 8, 0).ink('#6a6a7a').tube(.028, .028, .012, 8, .03).at();   // two bungs, one with a brass cap
  b.ink('#3a3a46'); for (const a of [.3, 3.4]) b.at(Math.cos(a) * .36, 1.0, -Math.sin(a) * .36, 0, a, 0).box(.07, .05, .04, 0, 0, 0).at();                                    // clamp-ring lugs
  b.ink('#4a4854'); b.at(0, 1.05, 0).tube(.38, .375, .02, 16, -.01, { cap: false }).at();                                                                                                     // the lid ring
  b.mesh(steel(), g, { crease: 40 }); return g;
}

// ---------------------------------------------------------------- concrete jersey barrier: the real sloped profile, forklift pockets, lifting loops, a hazard band, cracks and a chipped end with rebar
const barrierSheet = () => sheet('barrierSheet', 128, 128, 31, (g, W, H, R) => {
  rect(g, 0, 0, 128, 128, '#a09cb0'); grain(g, 0, 0, 128, 128, 700, R, .3, .22, 2); for (let i = 0; i < 14; i++) blob(g, R() * 128, R() * 128, 6 + R() * 12, 4 + R() * 8, R, 'rgba(26,20,40,.16)', .5, 10);
  for (let k = 0; k < 5; k++) { g.strokeStyle = 'rgba(14,10,24,.55)'; g.lineWidth = 1; g.beginPath(); let x = R() * 128, y = R() * 128; g.moveTo(x, y); for (let q = 0; q < 6; q++) g.lineTo(x += (R() - .5) * 14, y += (R() - .5) * 14); g.stroke(); }
  for (const [x0] of [[24], [88]]) { rect(g, x0, 98, 16, 10, '#17141f'); rect(g, x0, 107, 16, 1, 'rgba(255,255,255,.3)'); rect(g, x0, 98, 16, 1, 'rgba(0,0,0,.6)'); }        // forklift pockets, low on the foot (v .17 to .2 of the cell)
  words(g, 'J-0412', 64, 90, 8, 'rgba(236,232,222,.75)', { max: 40 }); chips(g, 0, 0, 128, 128, R, .4, 3);
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,.1)'); gr.addColorStop(.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(8,6,16,.5)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 16; i++) shade(g, R() * 128, 70 + R() * 20, 1 + R() * 2, 10 + R() * 30, 'rgba(8,6,16,.0)', 'rgba(8,6,16,.35)');   // rain streaks and road dirt splashed on the foot
});
const BASE_TONE = hex('#a09cb0');
export function barrier(parent, len = 2.6, tone = '#a09cb0', v = 0) {
  const g = group(parent), half = [[.42, 0], [.42, .2], [.19, .56], [.14, .88], [.10, .93]], pts = [...half, ...half.slice().reverse().map(([zs, y]) => [-zs, y])];
  const tint = hex(tone).map((c, i) => c / BASE_TONE[i]), sm = memo('barrierM', () => mat({ map: barrierSheet() })), B = new Build().ink(tint), n = pts.length;
  const cell = cellUV(128, 128, 0, 0, 128, 128), vOf = (y) => cell[1] + (cell[3] - cell[1]) * Math.min(1, y / .93);
  for (let i = 0; i < n; i++) {                                                   // one quad strip along the length per profile segment, so the picture is not smeared round the loop
    const [z0, y0] = pts[i], [z1, y1] = pts[(i + 1) % n]; if (y0 === 0 && y1 === 0) continue;   // not the underside
    const nx = Math.ceil(len / 1.4);
    if (y0 === y1) { B.quad([-len / 2, y0, .1], [len / 2, y0, .1], [len / 2, y0, -.1], [-len / 2, y0, -.1], nx, 1, [cell[0], vOf(.9), cell[2], vOf(.93)]); continue; }   // the top
    const north = i < 4, lo = Math.min(y0, y1), hi = Math.max(y0, y1), zlo = -(y0 < y1 ? z0 : z1), zhi = -(y0 < y1 ? z1 : z0);
    const flip = (v + (north ? 0 : 1)) % 2, uL = flip ? cell[2] : cell[0], uR = flip ? cell[0] : cell[2];
    north ? B.quad([len / 2, lo, zlo], [-len / 2, lo, zlo], [-len / 2, hi, zhi], [len / 2, hi, zhi], nx, 2, [uR, vOf(lo), uL, vOf(hi)])
          : B.quad([-len / 2, lo, zlo], [len / 2, lo, zlo], [len / 2, hi, zhi], [-len / 2, hi, zhi], nx, 2, [uL, vOf(lo), uR, vOf(hi)]);
  }
  for (const s of [-1, 1]) {                                                       // the two ends: a fan over the profile
    const cap = pts.slice(0, 10), A = cap[0]; B.region(...cell);
    for (let i = 1; i + 1 < cap.length; i++) { const P = cap[i], Q = cap[i + 1], X = s * len / 2, pa = [X, A[1], -A[0]], pp = [X, P[1], -P[0]], pq = [X, Q[1], -Q[0]]; s > 0 ? B.tri(pa, pp, pq, [.5, .5], [.5, .5], [.5, .5]) : B.tri(pa, pq, pp, [.5, .5], [.5, .5], [.5, .5]); }
    B.region(0, 0, 1, 1);
  }
  B.mesh(sm, g, { crease: 30 });
  const st = new Build().ink('#ffffff'), hz = memo('hazardM', () => mat({ map: hazardT(), glow: .15 })), off = .014, hy = v % 2 ? .52 : .56;
  for (const s of [-1, 1]) st.quad([-len / 2 + .12, hy, s * (.19 + off)], [len / 2 - .12, hy, s * (.19 + off)], [len / 2 - .12, .86, s * (.145 + off)], [-len / 2 + .12, .86, s * (.145 + off)], 1, 1, [0, 0, 1, 1]);
  st.mesh(hz, g);
  const r = new Build().ink('#d82a30'); for (const sx of [-1, 1]) r.box(.1, .06, .16, sx * (len / 2 - .22), .94, 0);
  r.ink('#4a4e5c'); for (const sx of [-1, 1]) { r.box(.05, .05, .14, sx * (len / 2 - .42), .955, 0); r.box(.14, .045, .04, sx * (len / 2 - .42), .975, 0); }                      // a pair of steel lifting loops on top
  if (v % 3 === 2) { r.ink('#7a4a2c'); for (const [dz, dy, rz] of [[-.09, .5, .3], [0, .56, -.2], [.1, .52, .5]]) { r.at(len / 2 + .01, dy, dz, 0, 0, rz + 1.2).tube(.018, .018, .24, 6, 0).at(); } r.ink('#d8d4e0').box(.03, .22, .5, len / 2 - .005, .42, 0); }   // a broken end: rebar and a lighter chip
  r.mesh(memo('reflM', () => mat({ glow: .6, map: undefined })), g, { crease: 40 });
  return g;
}

// ---------------------------------------------------------------- printing press: four ink units (cyan, magenta, yellow, black) with windows onto the rollers, ink troughs and pipes on top, a paper reel and its web, a control console, a beacon
const INK4 = ['#18b6ee', '#e0287a', '#f0cc20', '#1a1822'];
const pressSheet = () => sheet('pressSheet', 256, 192, 41, (g, W, H, R) => {
  INK4.forEach((c, i) => {
    const x = i * 64; rect(g, x, 0, 64, 64, '#46547a'); shade(g, x, 0, 64, 64, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.28)'); rect(g, x, 0, 64, 2, 'rgba(255,255,255,.3)'); rect(g, x, 62, 64, 2, 'rgba(0,0,0,.5)');
    rect(g, x + 6, 10, 52, 40, '#2a3248'); rect(g, x + 8, 12, 48, 36, '#0c0c18');                                                                                  // the window
    for (const [ry, rh] of [[16, 8], [28, 10], [41, 5]]) { rect(g, x + 9, ry, 46, rh, '#6c7088'); rect(g, x + 9, ry, 46, 2, 'rgba(255,255,255,.4)'); rect(g, x + 9, ry + 2, 46, rh - 2, i === 3 ? '#3a384c' : c); rect(g, x + 9, ry + rh - 1, 46, 1, 'rgba(0,0,0,.5)'); }   // ink-wet rollers
    rect(g, x + 10, 14, 12, 3, 'rgba(255,255,255,.18)');
    for (const [rx, ry] of [[3, 3], [58, 3], [3, 57], [58, 57], [3, 30], [58, 30]]) { rect(g, x + rx, ry, 3, 3, '#262a38'); rect(g, x + rx, ry, 1, 1, '#a0a4b8'); }   // bolts
    rect(g, x + 14, 53, 36, 7, '#d8d2c0'); words(g, ['CYAN', 'MAGENTA', 'YELLOW', 'BLACK'][i], x + 32, 56.5, 6, '#1c1a24', { max: 32 }); rect(g, x + 14, 53, 4, 7, c);
    for (let k = 0; k < 6; k++) shade(g, x + 6 + R() * 52, 50 + R() * 6, 1 + R() * 2, 6 + R() * 8, i === 3 ? 'rgba(0,0,0,.0)' : c, 'rgba(0,0,0,0)');   // ink drips on the sill
    chips(g, x, 0, 64, 64, R, .35, 2); grain(g, x, 0, 64, 64, 90, R, .3, .1, 1);
  });
  rect(g, 0, 64, 128, 64, '#3a4258'); for (const x0 of [4, 68]) { rect(g, x0, 70, 56, 52, '#4a5470'); rect(g, x0, 70, 56, 1, 'rgba(255,255,255,.3)'); rect(g, x0 + 22, 90, 12, 4, '#c0c4d4'); for (let k = 0; k < 5; k++) rect(g, x0 + 8, 112 + k * 2 - 8, 40, 1, 'rgba(0,0,0,.55)'); rect(g, x0 + 2, 70, 3, 52, 'rgba(0,0,0,.3)'); }   // cabinet doors with handles and vents
  grain(g, 0, 64, 128, 64, 220, R, .35, .12, 2); chips(g, 0, 64, 128, 64, R, .3, 3);
  rect(g, 128, 64, 64, 64, '#566078'); grain(g, 128, 64, 64, 64, 320, R, .3, .14, 1); for (let k = 0; k < 8; k++) { rect(g, 130, 66 + k * 8, 60, 1, 'rgba(0,0,0,.35)'); } for (const [rx, ry] of [[132, 68], [182, 68], [132, 118], [182, 118]]) { rect(g, rx, ry, 3, 3, '#262a38'); rect(g, rx, ry, 1, 1, '#a0a4b8'); }   // plate steel
  g.fillStyle = '#3c4258'; g.beginPath(); g.arc(224, 96, 30, 0, 6.3); g.fill(); g.strokeStyle = '#8a8ea4'; g.lineWidth = 3; g.beginPath(); g.arc(224, 96, 26, 0, 6.3); g.stroke(); g.lineWidth = 2; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; g.beginPath(); g.moveTo(224, 96); g.lineTo(224 + Math.cos(a) * 24, 96 + Math.sin(a) * 24); g.stroke(); } g.fillStyle = '#c8cadc'; g.beginPath(); g.arc(224, 96, 6, 0, 6.3); g.fill();   // gear cover
  rect(g, 0, 128, 64, 64, '#ece6d8'); for (let k = 0; k < 4; k++) { rect(g, 6, 134 + k * 14, 52, 5, ['#18b6ee', '#e0287a', '#f0cc20', '#1a1822'][k]); } for (let y = 132; y < 190; y += 3) rect(g, 0, y, 64, 1, 'rgba(70,60,50,.12)'); grain(g, 0, 128, 64, 64, 80, R, .15, .08, 1);   // the paper web with colour bars
  INK4.forEach((c, i) => { const x = 64 + i * 32; rect(g, x, 128, 32, 64, c); shade(g, x, 128, 32, 64, 'rgba(255,255,255,.28)', 'rgba(0,0,0,.4)'); rect(g, x + 2, 134, 6, 40, 'rgba(255,255,255,.3)'); rect(g, x, 128, 32, 2, 'rgba(255,255,255,.4)'); });   // ink in the troughs
  rect(g, 192, 128, 64, 64, '#d8d0c0'); for (let k = 0; k < 15; k++) rect(g, 192, 128 + k * 4, 64, 1, `rgba(70,50,36,${.2 + R() * .2})`); rect(g, 192, 148, 64, 5, '#c8282c');   // reel wrap
}, {});
const PU = { unit: (i) => cellUV(256, 192, i * 64, 0, 64, 64), cab: cellUV(256, 192, 0, 64, 128, 64), plate: cellUV(256, 192, 132, 68, 56, 56), gear: cellUV(256, 192, 194, 66, 60, 60), paper: cellUV(256, 192, 2, 130, 60, 60), ink: (i) => cellUV(256, 192, 64 + i * 32, 128, 32, 64), reel: cellUV(256, 192, 194, 130, 60, 60) };
const panelT = () => sheet('panelT', 128, 96, 43, (g, W, H, R) => {
  rect(g, 0, 0, 128, 96, '#2a2e3c'); rect(g, 4, 4, 120, 88, '#3a4054'); shade(g, 4, 4, 120, 30, 'rgba(255,255,255,.12)', 'rgba(255,255,255,0)');
  for (const [x, y] of [[26, 28], [64, 28], [102, 28]]) { g.fillStyle = '#e8e4d0'; g.beginPath(); g.arc(x, y, 14, 0, 6.3); g.fill(); g.strokeStyle = '#15131c'; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#c8282c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y - 8); g.stroke(); }
  [['#d82a30', 20], ['#3ad06a', 48], ['#e8b82a', 76]].forEach(([c, x]) => { g.fillStyle = c; g.beginPath(); g.arc(x + 8, 62, 7, 0, 6.3); g.fill(); g.strokeStyle = '#15131c'; g.lineWidth = 2; g.stroke(); });
  rect(g, 90, 54, 30, 18, '#0c2a16'); words(g, '07', 105, 63, 13, '#6dff9a', { glow: '#3ad06a' }); rect(g, 12, 78, 104, 10, '#c8c0d4'); words(g, 'PRESS NO.7', 64, 83, 8, '#1c1a24', { max: 96 }); grain(g, 0, 0, 128, 96, 120, R, .3, .1, 1);
});
export function press(parent) {
  const g = group(parent), B = new Build().ink('#ffffff'), pm = memo('pressM', () => mat({ map: pressSheet(), env: .18 })), tintR = (uv, c) => B.region(...uv).ink(c);
  tintR(PU.plate, '#6a7088'); bevel(B, 4.4, .22, 2.2, 0, .11, 0, .05);                                                                                       // plinth
  tintR(PU.plate, '#8e96b0'); bevel(B, 4.2, .8, 1.9, 0, .62, 0, .05);                                                                                       // cabinet
  const FZ = .955; B.region(...PU.cab).ink('#ffffff').quad([-2.04, .26, FZ + .012], [.76, .26, FZ + .012], [.76, .9, FZ + .012], [-2.04, .9, FZ + .012]);      // its doors (the east end is the console's)
  B.quad([2.04, .26, -FZ - .012], [-2.04, .26, -FZ - .012], [-2.04, .9, -FZ - .012], [2.04, .9, -FZ - .012]);
  const X = [-1.62, -.54, .54, 1.62];
  X.forEach((x, i) => {
    tintR(PU.plate, '#9aa2c0'); bevel(B, 1.04, 1.42, 1.7, x, 1.7, 0, .05);                                                                                    // the unit
    B.region(...PU.unit(i)).ink('#ffffff').quad([x - .46, 1.12, .862], [x + .46, 1.12, .862], [x + .46, 2.3, .862], [x - .46, 2.3, .862]);                                    // its window
    B.quad([x + .46, 1.12, -.862], [x - .46, 1.12, -.862], [x - .46, 2.3, -.862], [x + .46, 2.3, -.862]);
    tintR(PU.ink(i), '#ffffff').box(.78, .15, .5, x, 2.5, -.05); B.region(...PU.ink(i)).box(.7, .02, .42, x, 2.585, -.05);                                       // the ink trough
    tintR(PU.plate, '#c0c4d8'); B.at(x, 2.67, .22, 0, 0, Math.PI / 2).tube(.09, .09, .86, 10, -.43).at();                                                       // a roller above it
    tintR(PU.plate, '#7a8098'); B.box(.07, .3, .07, x - .3, 2.8, -.3).box(.07, .3, .07, x + .3, 2.8, -.3);                                                       // pipe risers
  });
  tintR(PU.plate, '#c8ccdc'); B.box(4.0, .06, .06, 0, 2.97, -.3);                                                                                            // the ink manifold
  for (let i = 0; i < 4; i++) B.region(...PU.ink(i)).ink('#ffffff').box(.12, .08, .08, X[i], 2.97, -.3);
  B.region(...PU.paper).ink('#ffffff').quad([-1.7, 2.62, .62], [2.0, 2.62, .62], [2.0, 2.62, -.62], [-1.7, 2.62, -.62], 3, 1);                                      // the paper web running over the units
  B.quad([-1.7, 2.665, -.62], [2.0, 2.665, -.62], [2.0, 2.665, .62], [-1.7, 2.665, .62]);                                                                      // (the same web seen from below, so it has two faces)
  B.region(...PU.gear).ink('#ffffff'); for (const s of [-1, 1]) { B.at(s * 2.155, 1.55, .15, 0, 0, -s * Math.PI / 2); disc(B, .34, 0, 14, true); B.at(); }   // gear covers on the end faces
  B.region(0, 0, 1, 1);
  // the paper reel on its arms
  B.region(...PU.plate).ink('#7a8098'); for (const z of [-.78, .78]) bevel(B, .12, .72, .1, -1.62, 2.96, z, .02);
  B.region(...PU.reel).ink('#ffffff'); B.at(-1.62, 3.25, 0, Math.PI / 2, 0, 0).tube(.46, .46, 1.3, 18, -.65).at();
  B.region(...PU.paper).ink('#ffffff').quad([-1.15, 2.64, .62], [-1.15, 2.64, -.62], [-1.15, 3.25, -.62], [-1.15, 3.25, .62]).quad([-1.17, 2.64, -.62], [-1.17, 2.64, .62], [-1.17, 3.25, .62], [-1.17, 3.25, -.62]);   // the web leaving the reel
  B.at(-1.62, 3.25, .652, Math.PI / 2, 0, 0); disc(B.region(...PU.gear), .46, 0, 18, true); B.at(); B.at(-1.62, 3.25, -.652, -Math.PI / 2, 0, 0); disc(B, .46, 0, 18, true); B.at();
  tintR(PU.plate, '#aeb4cc'); B.at(-1.62, 3.25, 0, Math.PI / 2, 0, 0).tube(.07, .07, 1.5, 8, -.75).at();                                                    // the spindle
  B.mesh(pm, g, { crease: 40 });
  // control console on the front, east end
  const C = new Build().ink('#ffffff').region(...PU.plate); C.ink('#7a8298'); bevel(C, 1.0, 1.1, .17, 1.55, .55, 1.035, .03); C.ink('#2a2e3a'); bevel(C, 1.04, .1, .22, 1.55, 1.12, 1.03, .03); C.mesh(pm, g, { crease: 40 });
  new Build().ink('#ffffff').quad([1.05, .5, 1.136], [2.05, .5, 1.136], [2.05, 1.06, 1.136], [1.05, 1.06, 1.136]).mesh(memo('panelM', () => mat({ map: panelT(), glow: .25 })), g);
  const L = new Build().ink('#ff3a30'); L.at(-2.05, 2.62, .72).tube(.07, .07, .1, 10, 0).ink('#ffb020').tube(.07, .07, .1, 10, .1).ink('#3ad06a').tube(.07, .07, .1, 10, .2).ink('#ff3a30').ball(.07, .05, .07, 8, 4).at();   // beacon stack
  L.mesh(memo('beaconM', () => mat({ glow: 1.1 })), g);
  new Build().ink('#ffffff').quad([-2.1, .1, 1.112], [2.1, .1, 1.112], [2.1, .2, 1.112], [-2.1, .2, 1.112], 8, 1, [0, 0, 4, 1]).mesh(memo('hazardM', () => mat({ map: hazardT(), glow: .15 })), g);   // hazard band on the foot
  return g;
}

// ---------------------------------------------------------------- paper roll on its side: wrapped sides, straps, a cardboard core, spiral end faces. Looks (v): white with red bands, kraft wrap with a tear, half used with a trailing sheet
const rollSheet = () => sheet('rollSheet', 256, 128, 51, (g, W, H, R) => {
  const wrap = (x, base, band, label) => {
    rect(g, x, 0, 64, 64, base); for (let k = 0; k < 16; k++) rect(g, x, k * 4, 64, 1, `rgba(70,50,36,${.14 + R() * .2})`);
    if (band) { rect(g, x, 18, 64, 6, band); rect(g, x, 40, 64, 6, band); rect(g, x, 18, 64, 1, 'rgba(0,0,0,.25)'); rect(g, x, 40, 64, 1, 'rgba(0,0,0,.25)'); }
    if (label) { rect(g, x + 28, 28, 10, 7, '#f2ecdc'); rect(g, x + 28, 28, 10, 2, '#c8282c'); rect(g, x + 30, 32, 6, 1, '#16121c'); }
    shade(g, x, 0, 64, 64, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.2)'); grain(g, x, 0, 64, 64, 120, R, .2, .12, 1); const sd = g.createLinearGradient(x, 0, x + 64, 0); sd.addColorStop(0, 'rgba(0,0,0,.2)'); sd.addColorStop(.5, 'rgba(255,255,255,.1)'); sd.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = sd; g.fillRect(x, 0, 64, 64);
    for (let k = 0; k < 8; k++) shade(g, x + R() * 64, 0, 1 + R() * 2, 20 + R() * 30, 'rgba(8,4,16,.0)', 'rgba(8,4,16,.28)');
  };
  wrap(0, '#d8d0c0', '#c8282c', true); wrap(64, '#a8845a', null, true); rect(g, 64 + 8, 6, 30, 22, '#ddd6c6'); for (let k = 0; k < 5; k++) rect(g, 64 + 10, 9 + k * 4, 26, 1, 'rgba(70,60,50,.5)'); chips(g, 64, 0, 64, 64, R, .25, 3);   // kraft with a tear
  rect(g, 128, 0, 64, 64, '#d8d0c0'); for (let r = 31; r > 6; r -= 2) { g.strokeStyle = r % 4 ? 'rgba(120,96,70,.55)' : 'rgba(240,232,214,.7)'; g.lineWidth = 1; g.beginPath(); g.arc(160, 32, r, 0, 6.3); g.stroke(); } g.fillStyle = '#8a6a44'; g.beginPath(); g.arc(160, 32, 9, 0, 6.3); g.fill(); g.fillStyle = '#2a2018'; g.beginPath(); g.arc(160, 32, 5, 0, 6.3); g.fill();
  rect(g, 192, 0, 64, 64, '#c8b08a'); for (let k = 0; k < 14; k++) rect(g, 192, k * 5, 64, 1, 'rgba(90,60,30,.4)'); rect(g, 192, 0, 64, 2, 'rgba(255,255,255,.3)');                                  // the cardboard core
  rect(g, 0, 64, 64, 64, '#3a6ac8'); rect(g, 0, 64, 64, 2, 'rgba(255,255,255,.4)'); chips(g, 0, 64, 64, 64, R, .15, 1);                                                                           // strap
  rect(g, 64, 64, 64, 64, '#e6dfd0'); for (let k = 0; k < 10; k++) rect(g, 66 + R() * 20, 68 + k * 5.5, 20 + R() * 36, 1, 'rgba(60,54,70,.6)'); rect(g, 66, 70, 22, 8, '#1a1822'); chips(g, 64, 64, 64, 64, R, .3, 2); // trailing newsprint
}, {});
const RU = { white: cellUV(256, 128, 0, 0, 64, 64), kraft: cellUV(256, 128, 64, 0, 64, 64), end: cellUV(256, 128, 128, 0, 64, 64), core: cellUV(256, 128, 192, 0, 64, 64), strap: cellUV(256, 128, 2, 66, 60, 60), sheet: cellUV(256, 128, 66, 66, 60, 60) };
export function roll(parent, r = .9, len = 1.6, v = 0) {
  const g = group(parent), B = new Build().ink('#ffffff'), rm = memo('rollM', () => mat({ map: rollSheet(), glow: .1 }));
  B.region(...(v === 1 ? RU.kraft : RU.white)).at(0, r, 0, 0, 0, Math.PI / 2).tube(r, r, len, 22, -len / 2).at();
  B.region(...RU.core).at(0, r, 0, 0, 0, Math.PI / 2).tube(.2, .2, len + .16, 12, -len / 2 - .08).at();                                                      // the core sticks out of both ends
  B.region(...RU.end); for (const s of [-1, 1]) { B.at(s * (len / 2 + .006), r, 0, 0, 0, -s * Math.PI / 2); disc(B, r - .01, 0, 22, true); B.at(); }
  B.region(...RU.strap).ink('#ffffff'); for (const x of [-.45, .45]) B.at(x, r, 0, 0, 0, Math.PI / 2).tube(r + .014, r + .014, .045, 22, -.0225).at();   // two blue straps
  B.region(...RU.core).ink('#6a5a48'); for (const x of [-.45, .45]) B.box(.07, .07, .06, x, r * 2 + .01, 0);                                                    // with their buckles on top
  if (v === 2) { B.region(...RU.sheet).quad([-.28, .02, r - .08], [.28, .02, r - .08], [.34, .02, r + .5], [-.22, .02, r + .5], 1, 1); B.quad([-.28, .016, r - .08], [-.22, .016, r + .5], [.34, .016, r + .5], [.28, .016, r - .08]); }   // a sheet trails onto the floor
  B.mesh(rm, g, { crease: 60 });
  return g;
}

// ---------------------------------------------------------------- dumpster: tapered body with ribs, lift pockets, wheels, two lids (one propped open), rubbish heaped inside and spilling over
const dumpSheet = () => sheet('dumpSheet', 256, 128, 61, (g, W, H, R) => {
  rect(g, 0, 0, 128, 64, '#2f6a4a'); shade(g, 0, 0, 128, 64, 'rgba(255,255,255,.1)', 'rgba(0,0,0,.34)'); for (let i = 0; i < 6; i++) rect(g, i * 22, 0, 2, 64, 'rgba(0,0,0,.35)');
  words(g, 'INK & CO', 64, 24, 15, '#f4efe0', { max: 100 }); rect(g, 22, 36, 84, 3, '#e8b82a'); rect(g, 0, 50, 128, 2, 'rgba(244,239,224,.5)'); words(g, 'MAX LOAD 2T', 96, 46, 5, 'rgba(244,239,224,.7)', { max: 40 });
  g.strokeStyle = 'rgba(230,60,150,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(8, 18); g.bezierCurveTo(14, 4, 22, 28, 30, 10); g.stroke();                                     // a spray-paint tag
  for (let i = 0; i < 24; i++) shade(g, R() * 128, 40 + R() * 20, 1 + R() * 3, 8 + R() * 18, `${RUST}.55)`, `${RUST}0)`);
  for (let i = 0; i < 4; i++) { blob(g, R() * 128, R() * 56, 8 + R() * 10, 5 + R() * 6, R, 'rgba(0,0,0,.14)', .5, 10); } chips(g, 0, 0, 128, 64, R, .45, 3); grain(g, 0, 0, 128, 64, 260, R, .3, .12, 2);
  rect(g, 128, 0, 64, 64, '#245a3c'); for (let k = 0; k < 6; k++) rect(g, 128, 4 + k * 10, 64, 1, 'rgba(0,0,0,.35)'); rect(g, 128, 0, 64, 2, 'rgba(255,255,255,.25)'); rect(g, 150, 28, 20, 4, '#0c1a12'); grain(g, 128, 0, 64, 64, 200, R, .3, .12, 1);   // lid
  rect(g, 192, 0, 32, 32, '#14141c'); blob(g, 204, 10, 8, 5, R, 'rgba(190,200,255,.4)', .3, 8); grain(g, 192, 0, 32, 32, 40, R, .2, .15, 1);                                         // black bag
  rect(g, 224, 0, 32, 32, '#2a4a36'); blob(g, 236, 10, 8, 5, R, 'rgba(200,255,210,.35)', .3, 8);
  rect(g, 192, 32, 32, 32, '#b8946a'); for (let k = 0; k < 6; k++) rect(g, 192, 34 + k * 5, 32, 1, 'rgba(70,40,20,.5)'); rect(g, 196, 40, 12, 8, '#e8dcc0');                       // cardboard
  rect(g, 224, 32, 32, 32, '#d8d0c0'); for (let k = 0; k < 6; k++) rect(g, 226, 36 + k * 4, 24 + R() * 4, 1, 'rgba(60,54,70,.6)');                                                   // paper
  rect(g, 0, 64, 64, 64, '#1c1a24'); rect(g, 64, 64, 64, 64, '#6a6a7c'); grain(g, 0, 64, 128, 64, 200, R, .3, .1, 1);                                                                  // wheel rubber, wheel hub
}, {});
const DU = { body: cellUV(256, 128, 0, 0, 128, 64), lid: cellUV(256, 128, 130, 2, 60, 60), bag: cellUV(256, 128, 194, 2, 28, 28), bagG: cellUV(256, 128, 226, 2, 28, 28), card: cellUV(256, 128, 194, 34, 28, 28), paper: cellUV(256, 128, 226, 34, 28, 28), rubber: cellUV(256, 128, 4, 68, 56, 56), hub: cellUV(256, 128, 68, 68, 56, 56) };
export function dumpster(parent) {
  const g = group(parent), B = new Build().ink('#ffffff'), dm = memo('dumpM', () => mat({ map: dumpSheet(), env: .2 })), top = 1.42, bot = .24, wB = .98, wT = 1.15, dB = .45, dT = .575;
  const body = (uv, a, b, c, d, nu = 1) => B.region(...uv).quad(a, b, c, d, nu, 2);
  body(DU.body, [-wB, bot, dB], [wB, bot, dB], [wT, top, dT], [-wT, top, dT], 4);                                                                         // front
  body(DU.body, [wB, bot, -dB], [-wB, bot, -dB], [-wT, top, -dT], [wT, top, -dT], 4);                                                                     // back
  body(DU.body, [wB, bot, dB], [wB, bot, -dB], [wT, top, -dT], [wT, top, dT]); body(DU.body, [-wB, bot, -dB], [-wB, bot, dB], [-wT, top, dT], [-wT, top, -dT]);   // ends
  B.region(...DU.rubber).ink('#7a7a8a').box(1.96, .06, .9, 0, bot, 0);                                                                                      // the floor
  B.region(...DU.lid).ink('#cfe0d4'); for (let i = -2; i <= 2; i++) { const x = i * .42 + (i < 0 ? -.03 : .03) * 0; B.beam([x, bot + .04, dB + .035], [x * 1.1, top - .02, dT + .035], .07, .05); B.beam([x, bot + .04, -dB - .035], [x * 1.1, top - .02, -dT - .035], .07, .05); }   // ribs along the slope
  B.ink('#14301f').box(2.26, .06, .08, 0, top - .02, dT + .02).box(2.26, .06, .08, 0, top - .02, -dT - .02).box(.08, .06, 1.2, wT + .02, top - .02, 0).box(.08, .06, 1.2, -wT - .02, top - .02, 0);   // the top rim
  B.ink('#101810'); for (const s of [-.8, .8]) B.box(.34, .2, .05, s, .46, .495).box(.34, .2, .05, s, .46, -.495);              // fork pockets (dark slots)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { B.region(...DU.rubber).ink('#ffffff').at(sx * .8, .13, sz * .4, 0, 0, Math.PI / 2).tube(.13, .13, .08, 10, -.04).at(); B.region(...DU.hub).tube(.06, .06, .1, 8, -.05); B.at(); }   // casters
  // rubbish heaped inside, showing over the open half
  let bi = 0; const bag = (x, y, z, k, uv, sx = 1) => { bi++; B.region(...uv).ink('#ffffff').at(x, y, z, bi * .7 % 1, bi * 2.3 % 6, bi * .37 % .6).ball(k * sx, k * .8, k, 8, 5).at(); };
  bag(-.45, 1.5, -.05, .36, DU.bag); bag(-.1, 1.56, .15, .3, DU.bagG); bag(.25, 1.52, -.12, .34, DU.bag); bag(.62, 1.46, .1, .27, DU.card, 1.2); bag(-.78, 1.44, .12, .26, DU.paper);
  B.region(...DU.card).ink('#e0d0b0').at(.3, 1.62, .05, .3, .5, -.3).box(.5, .04, .36, 0, 0, 0).at().at(-.2, 1.66, -.2, -.2, .9, .4).box(.4, .03, .3, 0, 0, 0).at();      // flattened boxes sticking out
  // two lids: the east one shut, the west one propped open on its hinge
  B.region(...DU.lid).ink('#ffffff'); B.at(.6, top + .05, -.6, .05, 0, 0); bevel(B, 1.12, .06, 1.2, 0, 0, .6, .02); B.at();                                      // the east lid, shut
  B.at(-.6, top + .05, -.6, -.5, 0, 0); bevel(B, 1.1, .06, 1.2, 0, 0, .6, .02); B.at();                                                                   // the west lid, propped open on its back hinge
  B.mesh(dm, g, { crease: 40 });
  return g;
}

// ---------------------------------------------------------------- traffic cone: flared base, two reflective collars, a worn tip, scuffs. `down` lays it on its side.
const coneSheet = () => sheet('coneSheet', 64, 64, 71, (g, W, H, R) => {
  rect(g, 0, 0, 64, 64, '#ff7a1a'); shade(g, 0, 0, 64, 64, 'rgba(255,200,120,.18)', 'rgba(60,20,0,.34)');
  for (const [y0, y1] of [[10, 22], [32, 42]]) { rect(g, 0, y0, 64, y1 - y0, '#eee8dc'); rect(g, 0, y0, 64, 1, 'rgba(0,0,0,.18)'); rect(g, 0, y1 - 1, 64, 1, 'rgba(0,0,0,.22)'); for (let k = 0; k < 12; k++) rect(g, R() * 64, y0 + R() * (y1 - y0), 1 + R() * 3, 1, 'rgba(120,110,100,.5)'); }
  const sd = g.createLinearGradient(0, 0, 64, 0); sd.addColorStop(0, 'rgba(0,0,0,.4)'); sd.addColorStop(.35, 'rgba(255,255,255,.12)'); sd.addColorStop(.7, 'rgba(0,0,0,.05)'); sd.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = sd; g.fillRect(0, 0, 64, 64);
  for (let k = 0; k < 7; k++) rect(g, R() * 60, 46 + R() * 16, 2 + R() * 6, 1 + R() * 2, 'rgba(20,14,24,.5)'); grain(g, 0, 0, 64, 64, 120, R, .3, .12, 1); chips(g, 0, 0, 64, 64, R, .25, 2);
  rect(g, 0, 56, 64, 8, 'rgba(10,8,16,.3)');
}, {});
export function cone(parent, down = false) {
  const g = group(parent), inner = group(g), cm = memo('coneM', () => mat({ map: coneSheet(), glow: .14 })), rings = [[.2, .05], [.178, .16], [.15, .28], [.12, .42], [.09, .56], [.065, .66], [.05, .71]];
  const B = new Build().ink('#ffffff'); B.loft(rings.map(([r, y]) => Build.ring(r, r, y, 12)), { v: (ring) => 1 - (ring[0][1] - .05) / .66, cap: true }); B.mesh(cm, inner, { crease: 60 });
  const b = new Build().ink('#1c1a24'); bevel(b, .5, .05, .5, 0, .025, 0, .05); b.ink('#2a2832').tube(.05, .042, .04, 8, .71); b.mesh(plain(), inner, { crease: 60 });
  if (down) { inner.rotation.z = 1.5; inner.position.set(.3, .2, 0); }
  return g;
}

// ---------------------------------------------------------------- the roadblocks across the street: two staggered rows of jersey barriers, signs, flashing beacons. The barriers, posts and signs are merged into a few meshes (they were ~70 draw calls); the beacons stay one mesh with one material the game flashes.
export function roadblock(parent, x, lamps) {
  const g = group(parent, x, 0, 0), T = new THREE.Group();
  for (let r = 0; r < 2; r++) for (let i = 0; i < 11; i++) { const z = -10.6 + i * 2.1 + r * .8, bar = barrier(T, 2.1, r ? '#8f8ba2' : '#a8a4b8', i + r); bar.position.set(r ? .45 : -.45, 0, z); bar.rotation.y = Math.PI / 2; }
  const sign = sheet('closedT', 128, 64, 81, (c, W, H, R) => { rect(c, 0, 0, 128, 64, '#f4efe0'); for (let k = -2; k < 9; k++) { c.fillStyle = '#c8282c'; c.beginPath(); c.moveTo(k * 18, 64); c.lineTo(k * 18 + 9, 64); c.lineTo(k * 18 + 25, 0); c.lineTo(k * 18 + 16, 0); c.fill(); } rect(c, 14, 14, 100, 36, '#1c1a24'); words(c, 'ROAD CLOSED', 64, 32, 14, '#ffe23e', { max: 92 }); chips(c, 0, 0, 128, 64, R, .3, 3); grain(c, 0, 0, 128, 64, 80, R, .25, .1, 1); });
  const sm = memo('signM', () => mat({ map: sign, glow: .25 })), pm = memo('postM', () => mat({ env: .3 })), bm = mat({ tint: '#ff3a3a', glow: 1.3 }), bcn = new Build().ink('#ffffff');
  for (let i = 0; i < 4; i++) {
    const z = -9 + i * 6, p = new Build().ink('#3a3a4a').tube(.1, .08, 3.4, 8, 0).ink('#2a2a34').box(.34, .1, .34, 0, 0, 0).ink('#8a8ea0'); for (const [dx, dz] of [[.12, .12], [-.12, .12], [.12, -.12], [-.12, -.12]]) p.box(.04, .03, .04, dx, .06, dz);
    p.ink('#6a6e80').box(.05, .14, .3, 0, 2.0, 0).box(.05, .14, .3, 0, 3.0, 0);                                                                          // two clamps
    p.mesh(pm, T).position.set(0, 0, z);
    new Build().ink('#ffffff').quad([0, 2.1, -.7], [0, 2.1, .7], [0, 2.9, .7], [0, 2.9, -.7]).quad([.01, 2.1, .7], [.01, 2.1, -.7], [.01, 2.9, -.7], [.01, 2.9, .7]).mesh(sm, T).position.set(-.02, 0, z);
    bcn.at(0, 3.55, z).ball(.2, .2, .2, 8, 5).at();
  }
  batchStatic([T], g); g.userData.beacons = [bm]; bcn.mesh(bm, g);
  return g;
}
