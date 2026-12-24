// Radio art: the three radio parts, the belt radio, the AM tower (a red and white lattice mast, a dish, a cabin with its console), the relay boxes with their wire poles, cables and the ground pad.
// Same recipe as the police car and the base art (base_art.js): chamfered hulls (`bevel`), painted textures squeezed to a few dozen pixels, small hardware on top, vertex colour for the paint of the mast.
// Everything faces +z (towards the camera) and stands on y = 0 at its own origin. The shell (radiofx.js) places and animates them. Nothing here touches the sim.
import { THREE, Build, mat, tex, rect, speckle, grime, shade, blot, words, css, rnd, rr, group } from '../kit/ps2.js';
import { bevel, darker, woodT } from './props.js';
const M = {}; const memo = (k, f) => (M[k] ||= f());
const TAU = Math.PI * 2;
const steelM = () => memo('steel', () => mat({ env: .55 }));
const plainM = () => memo('plain', () => mat({}));
const lampMat = (tint = '#ff3a2a', glow = 1.7) => mat({ glow, unlit: true, tint });
export const PART_NAMES = ['ANTENNA', 'TUNER', 'SPEAKER'];
export const PART_COLORS = ['#7fe8ff', '#ffd23a', '#ff7ad0'];
export const SPEAKERS = {   // who talks on the radio: the caption colour of each
  DISPATCH: { name: 'DISPATCH', color: '#5dffa0' }, OKOYE: { name: 'DR OKOYE', color: '#6ab4ff' }, BRANNIGAN: { name: 'SGT BRANNIGAN', color: '#ffb23a' }, SOLACE: { name: 'SOLACE', color: '#e6dcff' },
};
// ---------------------------------------------------------------- painted textures
/** uv rectangle [u0, v0, u1, v1] of the canvas rectangle (x, y, w, h) of a W x H sheet (v counts up from the bottom) */
const cell = (W, H, x, y, w, h) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
const rivets = (g, pts, c = '#1c1f26') => { for (const [x, y] of pts) { rect(g, x, y, 2, 2, c); rect(g, x, y, 1, 1, 'rgba(255,255,255,.4)'); } };
const hazard = (g, x, y, w, h, a = '#e8b82a', b = '#1c1a24', step = 8) => {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); rect(g, x, y, w, h, b); g.fillStyle = a;
  for (let k = -h; k < w + h; k += step * 2) { g.beginPath(); g.moveTo(x + k, y + h); g.lineTo(x + k + step, y + h); g.lineTo(x + k + step + h, y); g.lineTo(x + k + h, y); g.fill(); } g.restore();
};
/** A green circuit board: dark green, gold traces, solder pads, black chips with a white corner dot, silkscreen dashes. */
const pcbT = () => memo('pcb', () => tex(64, 64, (g) => {
  rect(g, 0, 0, 64, 64, '#1c5a3c'); shade(g, 0, 0, 64, 64, 'rgba(120,255,170,.18)', 'rgba(0,0,0,.28)');
  g.strokeStyle = '#d6a83a'; g.lineWidth = 1.6; let s = 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 16; i++) { let x = R() * 60, y = R() * 60; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { if (R() < .5) x += (R() - .5) * 40; else y += (R() - .5) * 40; g.lineTo(Math.max(2, Math.min(62, x)), Math.max(2, Math.min(62, y))); } g.stroke(); }
  for (let i = 0; i < 22; i++) { const x = 3 + R() * 58, y = 3 + R() * 58; rect(g, x, y, 3, 3, '#f0d070'); rect(g, x + 1, y + 1, 1, 1, '#1c5a3c'); }
  for (const [x, y, w, h] of [[8, 10, 14, 10], [36, 8, 12, 12], [14, 38, 18, 9], [42, 42, 14, 14]]) { rect(g, x, y, w, h, '#14161c'); rect(g, x, y, w, 1, '#3a3e4a'); rect(g, x + 1, y + 1, 2, 2, '#e8e4d0'); for (let k = 2; k < w - 1; k += 3) { rect(g, x + k, y - 2, 1, 2, '#c8c8d0'); rect(g, x + k, y + h, 1, 2, '#c8c8d0'); } }
  for (let i = 0; i < 6; i++) rect(g, 6 + i * 9, 56, 5, 1, 'rgba(240,240,220,.7)');
  speckle(g, 0, 0, 64, 64, 60, .25, .08, 1);
}, { cap: 64 }));
const tagT = (letter, color) => memo('tag' + letter, () => tex(32, 32, (g) => { rect(g, 0, 0, 32, 32, '#14101c'); rect(g, 2, 2, 28, 28, color); shade(g, 2, 2, 28, 12, 'rgba(255,255,255,.4)', 'rgba(255,255,255,0)'); words(g, letter, 16, 17, 22, '#14101c', { max: 24 }); }, { cap: 32 }));
const cabinT = () => memo('cabin', () => tex(256, 128, (g) => {
  // front (0..120 wide, 0..110 tall): painted steel with a door, a sign, a service console recess and a hazard foot
  rect(g, 0, 0, 120, 110, '#6a7388'); shade(g, 0, 0, 120, 110, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.30)');
  for (let x = 0; x < 120; x += 20) rect(g, x, 0, 1, 110, 'rgba(0,0,0,.22)'); rect(g, 0, 0, 120, 3, 'rgba(0,0,0,.4)'); rect(g, 0, 107, 120, 3, 'rgba(0,0,0,.45)');
  hazard(g, 0, 96, 120, 11, '#e8b82a', '#1c1a24', 7);
  // the door: left, with a small window and a handle
  rect(g, 8, 24, 36, 70, '#2c3242'); rect(g, 10, 26, 32, 66, '#4a5268'); shade(g, 10, 26, 32, 66, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.2)'); rect(g, 17, 32, 18, 14, '#05040c'); rect(g, 18, 33, 16, 12, '#26364a'); rect(g, 18, 33, 16, 3, 'rgba(255,255,255,.25)'); rect(g, 36, 62, 3, 8, '#c8c0a0');
  words(g, 'KEEP CLEAR', 26, 78, 6, 'rgba(240,230,200,.8)', { max: 30 });
  // the lit sign over the console (right)
  rect(g, 52, 8, 62, 28, '#05040c'); rect(g, 54, 10, 58, 24, '#10161e'); words(g, 'DEAD INK AM', 83, 19, 11, '#7a6a58', { max: 54 }); words(g, '1180 · ON AIR', 83, 29, 6, '#4a6a78', { max: 52 });
  // the console recess (right): a dark panel the console box sits in front of
  rect(g, 54, 44, 58, 48, '#1a1e28'); rect(g, 56, 46, 54, 44, '#2a3040'); for (let i = 0; i < 4; i++) rect(g, 58, 50 + i * 9, 50, 2, 'rgba(0,0,0,.35)');
  rivets(g, [[3, 3], [114, 3], [3, 92], [114, 92], [50, 3], [50, 92]]);
  speckle(g, 0, 0, 120, 96, 220, .3, .1, 2); grime(g, 0, 0, 120, 96, 14, .3);
  // side (122..200): plain panel with a vent grille and a stencil
  rect(g, 122, 0, 78, 110, '#626b80'); shade(g, 122, 0, 78, 110, 'rgba(255,255,255,.12)', 'rgba(0,0,0,.34)');
  for (let x = 140; x < 200; x += 20) rect(g, x, 0, 1, 110, 'rgba(0,0,0,.22)');
  rect(g, 138, 28, 44, 36, '#14161c'); for (let i = 0; i < 7; i++) rect(g, 140, 30 + i * 5, 40, 3, '#3a4050'); words(g, 'AM RADIO', 160, 80, 8, 'rgba(230,224,200,.75)', { max: 60 }); hazard(g, 122, 96, 78, 11, '#e8b82a', '#1c1a24', 7);
  rivets(g, [[125, 3], [194, 3], [125, 92], [194, 92]]); speckle(g, 122, 0, 78, 96, 140, .3, .1, 2); grime(g, 122, 0, 78, 96, 10, .3);
  // roof (202..256 wide, 0..110): tar paper with seams
  rect(g, 202, 0, 54, 110, '#3a3d48'); for (let y = 8; y < 110; y += 18) rect(g, 202, y, 54, 1, 'rgba(0,0,0,.45)'); speckle(g, 202, 0, 54, 110, 200, .3, .14, 2); grime(g, 202, 0, 54, 110, 8, .3);
}, { cap: 256 }));
/** The sign lit: bright letters on black, drawn over the dim painted sign with additive blending when the tower is on. */
const signLitT = () => memo('signLit', () => tex(64, 32, (g) => { rect(g, 0, 0, 64, 32, '#000'); rect(g, 1, 1, 62, 30, '#1c1208'); words(g, 'DEAD INK AM', 32, 12, 11, '#ffd9a0', { max: 56, glow: '#ff9a30' }); words(g, '1180 · ON AIR', 32, 25, 6, '#9fe8ff', { max: 54 }); }, { cap: 64 }));
const consoleT = () => memo('console', () => tex(64, 48, (g) => {
  rect(g, 0, 0, 64, 48, '#1c202c'); rect(g, 2, 2, 60, 44, '#323a50'); shade(g, 2, 2, 60, 44, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.25)');
  rect(g, 6, 6, 28, 18, '#05040c'); rect(g, 7, 7, 26, 16, '#0c2a1e'); words(g, 'INSERT', 20, 12, 6, '#6dff9a', { max: 24 }); words(g, 'RADIO', 20, 19, 6, '#6dff9a', { max: 24 });   // the slot
  g.fillStyle = '#e8e4d0'; g.beginPath(); g.arc(46, 15, 9, 0, TAU); g.fill(); g.strokeStyle = '#05040c'; g.lineWidth = 2; g.stroke(); g.strokeStyle = '#c8282c'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(46, 15); g.lineTo(51, 9); g.stroke();   // a dial
  for (let i = 0; i < 3; i++) { rect(g, 8 + i * 12, 32, 8, 8, '#05040c'); rect(g, 9 + i * 12, 33, 6, 6, ['#3ad06a', '#e8b82a', '#d82a30'][i]); }
  rect(g, 46, 30, 12, 12, '#05040c'); words(g, 'PWR', 52, 36, 6, '#c8c0d4', { max: 12 });
  speckle(g, 0, 0, 64, 48, 60, .25, .1, 1);
}, { cap: 64 }));
const relayT = (n) => memo('relay' + n, () => tex(64, 96, (g) => {
  rect(g, 0, 0, 64, 96, '#5a6c7a'); shade(g, 0, 0, 64, 96, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.32)'); rect(g, 0, 0, 64, 3, 'rgba(0,0,0,.4)'); rect(g, 31, 3, 1, 70, 'rgba(0,0,0,.35)');
  rect(g, 6, 8, 52, 44, '#222a34'); rect(g, 8, 10, 48, 40, '#3a4654'); shade(g, 8, 10, 48, 40, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.18)');
  g.fillStyle = '#05040c'; g.beginPath(); g.arc(32, 26, 13, 0, TAU); g.fill(); g.fillStyle = '#e8b82a'; g.beginPath(); g.arc(32, 26, 11, 0, TAU); g.fill(); words(g, String(n), 32, 27, 17, '#1c1a24', { max: 14 });
  words(g, 'RELAY', 32, 44, 8, '#e8e4d0', { max: 40 });
  for (let i = 0; i < 4; i++) { rect(g, 8 + i * 6, 56, 4, 10 + i * 4, '#05040c'); rect(g, 9 + i * 6, 57, 2, 8 + i * 4, '#2c4658'); }   // signal bars
  for (let i = 0; i < 7; i++) rect(g, 36, 56 + i * 3, 20, 2, '#14161c');   // louvres
  hazard(g, 0, 76, 64, 10, '#e8b82a', '#1c1a24', 6); rivets(g, [[3, 3], [58, 3], [3, 70], [58, 70], [3, 90], [58, 90]]);
  speckle(g, 0, 0, 64, 96, 120, .3, .1, 1); grime(g, 0, 0, 64, 90, 10, .3);
}, { cap: 96 }));
const poleT = () => memo('pole', () => tex(32, 64, (g) => { rect(g, 0, 0, 32, 64, '#5a4630'); for (let x = 0; x < 32; x += 4) rect(g, x, 0, 2, 64, `rgba(0,0,0,${.1 + rnd() * .2})`); for (let i = 0; i < 12; i++) rect(g, rnd() * 28, rnd() * 60, 2 + rnd() * 3, 1, 'rgba(255,230,190,.2)'); speckle(g, 0, 0, 32, 64, 60, .3, .1, 1); }, { cap: 64 }));
const padT = () => memo('pad', () => tex(128, 128, (g) => {
  g.clearRect(0, 0, 128, 128); rect(g, 6, 6, 116, 116, 'rgba(20,22,30,.55)');
  g.strokeStyle = 'rgba(232,184,60,.92)'; g.lineWidth = 5; g.strokeRect(10, 10, 108, 108); g.lineWidth = 2; g.strokeRect(18, 18, 92, 92);
  g.save(); g.beginPath(); g.rect(10, 10, 108, 108); g.rect(18, 18, 92, 92); g.clip('evenodd'); hazard(g, 0, 0, 128, 128, 'rgba(232,184,60,.85)', 'rgba(20,18,28,.85)', 7); g.restore();
  g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(0,0,0,${rnd() * .8})`; g.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 4, 1 + rnd() * 3); }
}, { cap: 128 }));
export const padTexture = padT;
/** The rings of a broadcast on the ground: soft white circles the shell tints and breathes. */
export const ringTexture = () => memo('ring', () => tex(128, 128, (g) => {
  g.clearRect(0, 0, 128, 128); for (const [r, w, a] of [[56, 5, .9], [40, 4, .7], [24, 3, .55]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); g.arc(64, 64, r, 0, TAU); g.stroke(); }
  const q = g.createRadialGradient(64, 64, 0, 64, 64, 20); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
}, { cap: 128, soft: true, mip: false }));
// ---------------------------------------------------------------- the three radio parts: a green circuit board with a coloured tag, and the thing that makes it what it is
/** Returns the model (about .5 m). The shell hovers and spins `userData.inner`. id: 0 antenna, 1 tuner, 2 speaker. */
export function radioPartModel(id, parent) {
  const g = group(parent), inner = group(g); g.userData.inner = inner;
  const col = PART_COLORS[id], board = mat({ map: pcbT(), glow: .25 });
  const b = new Build().ink('#1c5a3c'); bevel(b, .46, .045, .32, 0, .05, 0, .03); b.mesh(mat({ glow: .2 }), inner, { crease: 40 });
  new Build().ink('#ffffff').quad([-.215, .0735, .145], [.215, .0735, .145], [.215, .0735, -.145], [-.215, .0735, -.145]).mesh(board, inner);   // the printed side, 1.5 cm proud
  const h = new Build().ink('#262a36');
  for (const [x, z] of [[-.19, -.12], [.19, -.12], [-.19, .12], [.19, .12]]) h.box(.03, .05, .03, x, .0, z);   // little feet
  if (id === 0) {                                                           // an antenna: a coil base, a telescoping rod in three sections, a glowing tip
    h.ink('#a8602a').tube(.07, .07, .09, 10, .07); for (let i = 0; i < 4; i++) h.ink(i % 2 ? '#d88a3a' : '#a8602a').tube(.078, .078, .02, 10, .08 + i * .022);
    h.ink('#c8d0dc').tube(.032, .032, .2, 8, .16).ink('#9aa4b4').tube(.024, .024, .2, 8, .34).ink('#c8d0dc').tube(.017, .017, .16, 8, .52);
    h.ink('#2a2d38').box(.14, .05, .1, -.14, .09, .06).ink('#e8b82a').box(.12, .012, .02, -.14, .12, .06);
    h.mesh(steelM(), inner, { crease: 40 });
    new Build().ink('#ffffff').ball(.034, .034, .034, 8, 5).mesh(lampMat(col, 1.8), inner).position.set(0, .7, 0);
  } else if (id === 1) {                                                    // a tuner: a ribbed knob, a lit dial window, tuning capacitors
    h.ink('#2a2d38').tube(.1, .1, .05, 14, .07).ink('#c8c0b0').tube(.085, .085, .06, 14, .12);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; h.ink('#8a8478').box(.018, .06, .018, Math.cos(a) * .088, .15, Math.sin(a) * .088); }
    h.ink('#d82a30').box(.018, .012, .08, 0, .184, -.03);
    h.ink('#2a2d38'); bevel(h, .22, .06, .08, -.0, .09, .12, .02); h.ink('#a8602a').tube(.04, .04, .14, 8, .07).ink('#7a7e8a').box(.07, .1, .07, .17, .1, -.1);
    h.mesh(steelM(), inner, { crease: 40 });
    const dial = new Build().ink('#ffffff').quad([-.1, .125, .162], [.1, .125, .162], [.1, .165, .162], [-.1, .165, .162]);
    dial.mesh(mat({ map: tex(32, 8, (c) => { rect(c, 0, 0, 32, 8, '#0c2a1e'); for (let k = 0; k < 16; k++) rect(c, 2 + k * 1.8, 5 - (k % 4 === 0 ? 3 : 1), 1, k % 4 === 0 ? 3 : 1, '#6dff9a'); rect(c, 16, 0, 1, 8, '#ffd23a'); }, { cap: 32 }), glow: 1.4, unlit: true }), inner);
  } else {                                                                  // a speaker: a round frame with a paper cone, two terminals
    h.ink('#1c1a24').tube(.15, .15, .05, 18, .07).ink('#2a2d38').tube(.155, .155, .02, 18, .1);
    const cone = []; for (let i = 0; i <= 4; i++) cone.push(Build.ring(.13 * (1 - i / 5) + .01, .13 * (1 - i / 5) + .01, .1 - i * .018, 14));
    h.ink('#e8dcc0').loft(cone, { cap: false });
    h.ink('#2a2d38').ball(.03, .02, .03, 8, 4); h.ink('#e8b82a').box(.04, .03, .04, .2, .07, -.1).ink('#d82a30').box(.04, .03, .04, .2, .07, -.04);
    h.mesh(plainM(), inner, { crease: 40 });
    new Build().ink('#ffffff').ball(.026, .018, .026, 8, 4).mesh(lampMat(col, 1.5), inner).position.set(0, .101, 0);
  }
  // the coloured tag on a short stick
  const stick = new Build().ink('#c8c0b0').box(.016, .12, .016, 0, .07, 0); stick.mesh(plainM(), inner).position.set(.19, .0, .13);
  const tag = new Build().ink('#ffffff').box(.13, .1, .02, 0, 0, 0); tag.mesh(mat({ map: tagT('ATS'[id], col), glow: .7 }), inner).position.set(.19, .17, .13);
  return g;
}
// ---------------------------------------------------------------- the radio the hero carries (on the belt), and the one that sits in the tower's console
/** A field radio: an olive box with a speaker grille, a dial, two knobs and a whip. Returns { g, led (material), whip }. About .2 m. Faces +z. */
export function makeRadio(parent) {
  const g = group(parent);
  const body = new Build().ink('#5a6a3c'); bevel(body, .15, .21, .07, 0, .105, 0, .02); body.mesh(plainM(), g, { crease: 50 });
  new Build().ink('#ffffff').quad([-.07, .01, .0365], [.07, .01, .0365], [.07, .2, .0365], [-.07, .2, .0365]).mesh(mat({ map: memo('radioBody', () => tex(48, 64, (c) => {
    rect(c, 0, 0, 48, 64, '#5a6a3c'); shade(c, 0, 0, 48, 64, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.3)');
    rect(c, 5, 6, 38, 20, '#1c2014'); for (let i = 0; i < 6; i++) rect(c, 7, 8 + i * 3, 34, 1, '#4a5438');   // grille
    rect(c, 5, 30, 24, 8, '#05040c'); rect(c, 6, 31, 22, 6, '#6dff9a'); rect(c, 15, 31, 1, 6, '#c8282c');   // dial
    c.fillStyle = '#14160c'; c.beginPath(); c.arc(38, 36, 5, 0, TAU); c.fill(); c.fillStyle = '#c8c0a0'; c.beginPath(); c.arc(38, 36, 3, 0, TAU); c.fill();
    c.fillStyle = '#14160c'; c.beginPath(); c.arc(12, 50, 5, 0, TAU); c.fill(); c.fillStyle = '#c8c0a0'; c.beginPath(); c.arc(12, 50, 3, 0, TAU); c.fill(); rect(c, 22, 46, 20, 3, '#e8b82a'); rect(c, 22, 52, 20, 3, '#e8b82a');
    speckle(c, 0, 0, 48, 64, 50, .3, .1, 1);
  }, { cap: 64 })), glow: .12 }), g);
  const whip = new Build().ink('#c8d0dc').tube(.008, .005, .26, 5, 0); const wm = whip.mesh(steelM(), g); wm.position.set(.05, .21, 0);
  const led = lampMat('#3aff7a', 1.8); new Build().ink('#ffffff').ball(.014, .014, .014, 6, 4).mesh(led, g).position.set(-.05, .2, .036);
  const strap = new Build().ink('#2a2418').box(.17, .02, .09, 0, .17, 0); strap.mesh(plainM(), g);
  return { g, led, whip: wm };
}
// ---------------------------------------------------------------- the tower: a red and white lattice mast, a platform, a dish that turns, aircraft lights, and a cabin with a console at its foot
export const TOWER = { H: 8.6, MAST_DZ: -2.1, PLATFORM: 4.4, CABIN: [2.4, 2.25, 1.8] };
/**
 * Origin: the middle of the cabin floor; the front (door, console) faces +z, the mast stands at z = -2.1 behind it.
 * Returns { g, dish (yaw group: rotation.y turns it), dishBowl, beacon, beacon2 (materials), lamps: [3 console lamps], screen (material), radioSet (the radio in the console slot), sign (material),
 *           win (material of the lit window), tops: world heights of the lights, base: ground pad mesh holder }.
 */
export function makeTower(parent) {
  const g = group(parent), st = group(g), [CW, CH, CD] = TOWER.CABIN, mz = TOWER.MAST_DZ;   // st: everything that never moves (the shell merges it into a few meshes with batchStatic)
  // ---- the cabin
  const plinth = new Build().ink('#8a8898'); bevel(plinth, CW + .3, .16, CD + .3, 0, .08, 0, .04); plinth.mesh(plainM(), st, { crease: 40 });
  const cm = mat({ map: cabinT(), glow: .06 });
  const cb = new Build().ink('#ffffff'), y0 = .16, hw = CW / 2, hd = CD / 2;
  // faces with their own part of the atlas: front, the two sides, the back (the side again) and the roof
  cb.region(...cell(256, 128, 0, 0, 120, 110)).quad([-hw, y0, hd], [hw, y0, hd], [hw, y0 + CH, hd], [-hw, y0 + CH, hd], 4, 3);
  cb.region(...cell(256, 128, 122, 0, 78, 110)).quad([hw, y0, hd], [hw, y0, -hd], [hw, y0 + CH, -hd], [hw, y0 + CH, hd], 2, 3).quad([-hw, y0, -hd], [-hw, y0, hd], [-hw, y0 + CH, hd], [-hw, y0 + CH, -hd], 2, 3);
  cb.region(...cell(256, 128, 122, 0, 78, 110)).quad([hw, y0, -hd], [-hw, y0, -hd], [-hw, y0 + CH, -hd], [hw, y0 + CH, -hd], 4, 3);
  cb.region(...cell(256, 128, 202, 0, 54, 110)).quad([-hw - .08, y0 + CH, hd + .08], [hw + .08, y0 + CH, hd + .08], [hw + .08, y0 + CH, -hd - .08], [-hw - .08, y0 + CH, -hd - .08], 3, 2);
  cb.mesh(cm, st, { crease: 40 });
  const trim = new Build().ink('#3a3e4c'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) trim.box(.1, CH + .06, .1, sx * (hw + .02), y0 + CH / 2, sz * (hd + .02));
  trim.box(CW + .22, .1, CD + .22, 0, y0 + CH + .03, 0); trim.ink('#e8b82a').box(CW + .24, .035, CD + .24, 0, y0 + CH - .12, 0);
  trim.ink('#4a4e5e').at(-.8, 0, -.5).tube(.08, .08, .45, 8, y0 + CH).ink('#262a36').tube(.12, .05, .08, 8, y0 + CH + .45).at();   // a roof vent with its cap
  trim.ink('#262a36').at(-.9, y0 + CH + .14, .2, 0, .4, 0).box(.5, .28, .36).at();            // an air conditioner box on the roof
  trim.mesh(steelM(), st, { crease: 40 });
  // a cable duct down the west corner and into the plinth
  const duct = new Build().ink('#14141c').beam([-hw - .12, y0 + CH - .15, hd - .1], [-hw - .12, .2, hd - .1], .09, .09).beam([-hw - .12, .2, hd - .1], [-hw - .5, .08, hd + .3], .09, .09); duct.mesh(plainM(), st);
  // the lit window of the door (it glows warm only while the tower is on)
  const win = mat({ glow: .0, tint: '#ffcf80' }); new Build().ink('#ffffff').quad([-hw + .2, y0 + 1.46, hd + .012], [-hw + .37, y0 + 1.46, hd + .012], [-hw + .37, y0 + 1.7, hd + .012], [-hw + .2, y0 + 1.7, hd + .012]).mesh(win, g);
  // the sign: its own lit panel over the console, so it can glow (the painted one under it is the unlit frame)
  const sign = mat({ map: signLitT(), glow: 1.0, unlit: true, alpha: 'add', opacity: 0 });
  new Build().ink('#ffffff').quad([.0, y0 + 1.76, hd + .016], [.76, y0 + 1.76, hd + .016], [.76, y0 + 2.07, hd + .016], [.0, y0 + 2.07, hd + .016]).mesh(sign, g).renderOrder = 3;
  // ---- the console: a slanted box in front of the recess, with the radio slot, a dial, lamps and a screen
  const con = group(g, .6, y0, hd + .02), conSt = group(st, .6, y0, hd + .02);
  const cfront = new Build().ink('#ffffff'); cfront.quad([-.46, .64, .3], [.46, .64, .3], [.46, 1.0, .06], [-.46, 1.0, .06]);
  cfront.mesh(mat({ map: consoleT(), glow: .12 }), conSt);
  const csides = new Build().ink('#3a4054'); bevel(csides, .96, .62, .34, 0, .31, .16, .04); csides.ink('#262a36').box(1.0, .05, .38, 0, .64, .16).box(.05, .3, .3, -.5, .8, .12).box(.05, .3, .3, .5, .8, .12);
  csides.mesh(steelM(), conSt, { crease: 40 });
  // the lamps (green, amber, red) and the screen are separate materials the shell tints
  const lamps = [0, 1, 2].map((i) => { const m = lampMat(['#3ad06a', '#ffb23a', '#ff3a2a'][i], .15); new Build().ink('#ffffff').box(.065, .02, .02, -.285 + i * .1, .0, 0).mesh(m, con).position.set(0, .74, .27 - .004); return m; });
  const screen = mat({ map: tex(64, 24, (c) => { rect(c, 0, 0, 64, 24, '#04140c'); c.strokeStyle = '#4dff9a'; c.lineWidth = 1.2; c.beginPath(); for (let x = 0; x < 64; x++) { const y = 12 + Math.sin(x * .5) * 5 * Math.sin(x * .09) + Math.sin(x * 1.7) * 2; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); for (let y = 0; y < 24; y += 3) rect(c, 0, y, 64, 1, 'rgba(0,0,0,.35)'); }, { cap: 64 }), glow: .0, unlit: false, tint: '#7fffb0' });
  new Build().ink('#ffffff').quad([-.14, .0, 0], [.14, .0, 0], [.14, .1, -.0], [-.14, .1, 0]).mesh(screen, con).position.set(.1, .78, .275);
  // the radio set that sits in the slot once installed: the same field radio, upright
  const radioSet = makeRadio(con); radioSet.g.position.set(-.17, .76, .21); radioSet.g.rotation.x = -.58; radioSet.g.scale.setScalar(1.25);   // lying in the slot of the slanted panel radioSet.g.visible = false;
  // ---- the mast: a tapering four-legged lattice, painted in red and white bands, with a platform, a dish and lights
  const mast = group(g, 0, 0, mz), mastSt = group(st, 0, 0, mz), H = TOWER.H, W0 = .66, W1 = .2, N = 7, SEC = H / N, wAt = (y) => W0 + (W1 - W0) * Math.min(1, y / H);
  const lat = [new Build(), new Build()];   // [white bands, red bands]
  const base = new Build().ink('#8a8898'); bevel(base, W0 * 2 + .5, .22, W0 * 2 + .5, 0, .11, 0, .05); base.mesh(plainM(), mastSt, { crease: 40 });
  for (let s = 0; s < N; s++) {
    const y0s = .22 + s * (H - .22) / N, y1s = y0s + (H - .22) / N, wa = wAt(y0s), wb = wAt(y1s), b = lat[s % 2], c = s % 2 ? '#c8382e' : '#e4e0dc';
    b.ink(c);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.beam([sx * wa, y0s, sz * wa], [sx * wb, y1s, sz * wb], .085, .085);                       // the legs
    for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) {
      b.beam([ax * wa, y0s, az * wa], [bx * wa, y0s, bz * wa], .05, .05);                                                                      // the ring at the foot of the section
      s % 2 ? b.beam([ax * wa, y0s, az * wa], [bx * wb, y1s, bz * wb], .042, .042) : b.beam([bx * wa, y0s, bz * wa], [ax * wb, y1s, az * wb], .042, .042);   // the diagonal
    }
  }
  lat[0].mesh(mat({ glow: .11 }), mastSt, { crease: 40 }); lat[1].mesh(mat({ glow: .11 }), mastSt, { crease: 40 });
  // a ladder up the front-left leg, a platform with a rail, a lamp bracket, and the top whip
  const hw2 = new Build().ink('#2a2d38'); const wl = wAt(1) + .02;
  hw2.box(.04, H * .55, .04, -wl + .12, H * .55 / 2 + .2, wl + .04).box(.04, H * .55, .04, -wl + .32, H * .55 / 2 + .2, wl + .04); for (let k = 0; k < 14; k++) hw2.box(.2, .025, .025, -wl + .22, .5 + k * .3, wl + .04);
  const PY = TOWER.PLATFORM, pw = wAt(PY) + .32;
  hw2.ink('#4a4e5e'); bevel(hw2, pw * 2, .07, pw * 2, 0, PY, 0, .02);
  hw2.ink('#e8b82a'); for (const [x, z, w, d] of [[0, pw, pw * 2, .04], [0, -pw, pw * 2, .04], [pw, 0, .04, pw * 2], [-pw, 0, .04, pw * 2]]) hw2.box(w, .04, d, x, PY + .5, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) hw2.box(.04, .5, .04, sx * pw, PY + .27, sz * pw);
  hw2.ink('#c8d0dc').tube(.018, .01, 1.4, 6, H).ink('#2a2d38').tube(.05, .05, .2, 8, H - .1);                                                   // the whip antenna and its collar
  // a yagi on the west face of the platform: a boom with four elements
  hw2.ink('#9aa4b4').box(.04, .04, 1.1, -pw - .18, PY + .55, 0); for (let k = 0; k < 4; k++) hw2.box(.04, .04, .7 - k * .1, -pw - .18, PY + .55, -.45 + k * .3).at().box(.7 - k * .1, .03, .03, -pw - .18, PY + .55, -.45 + k * .3);
  hw2.mesh(steelM(), mastSt, { crease: 40 });
  // the dish: a bowl on a yoke, turning about the mast (yaw), looking out horizontally (+z) with a little lift
  const dish = group(mast, 0, PY + .62, pw + .02), pivot = group(dish, 0, 0, .16); pivot.rotation.x = Math.PI / 2 - .1;   // the bowl's axis (+y) points out along +z
  const rings = []; const R = .8, DEP = .3; for (let i = 0; i <= 7; i++) { const r = R * i / 7; rings.push(Build.ring(Math.max(.01, r), Math.max(.01, r), DEP * (i / 7) ** 2, 18)); }
  const bowl = new Build().ink('#d8d4d0').loft(rings, { cap: false }); bowl.ink('#b8b4b0').tube(R, R, .04, 18, DEP - .02);
  const bm = bowl.mesh(mat({ env: .4, glow: .1 }), pivot, { crease: 55 });
  const feed = new Build().ink('#2a2d38'); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .5; feed.beam([Math.cos(a) * R * .95, DEP, Math.sin(a) * R * .95], [0, DEP + .62, 0], .028, .028); }
  feed.ink('#c8c0a0').tube(.07, .05, .12, 8, DEP + .5).ink('#14141c').tube(.04, .04, .06, 8, DEP + .62); feed.mesh(steelM(), pivot);
  const yoke = new Build().ink('#2a2d38'); yoke.box(.18, .5, .18, 0, -.12, -.05).box(.5, .06, .12, 0, .1, .12).at(); yoke.mesh(steelM(), dish);
  // aircraft lights: one at the top, one on the platform rail (the shell makes them breathe)
  const beacon = lampMat('#ff3030', 1.6), beacon2 = lampMat('#ff3030', 1.3);
  new Build().ink('#ffffff').ball(.1, .1, .1, 8, 5).mesh(beacon, mast).position.set(0, H + .02, 0);
  new Build().ink('#ffffff').ball(.085, .085, .085, 8, 5).mesh(beacon2, mast).position.set(pw, PY + .62, pw);
  const bracket = new Build().ink('#2a2d38').box(.06, .12, .06, 0, H - .06, 0); bracket.mesh(plainM(), mastSt);
  return { g, st, mast, dish, pivot, bowl: bm, beacon, beacon2, lamps, screen, radioSet, sign, win, con, tops: { top: [0, H + .02, mz], mid: [pw, PY + .62, mz + pw], dish: [0, PY + .62, mz + pw] }, H, PY };
}
// ---------------------------------------------------------------- a relay box: a steel cabinet on a plinth with a numbered door, a signal-bar panel, a lamp and an antenna stub
/** Returns { g, lamp (material, tinted by the shell), tip (material of the antenna tip), cable (loose end: a dark cable that lies on the ground, hidden when wired) }. The front faces +z. About .8 x 1.5 m. */
export function makeRelay(parent, n) {
  const g = group(parent), st = group(g);   // st: the parts that never move (merged by the shell)
  const pl = new Build().ink('#8a8898'); bevel(pl, 1.0, .12, .66, 0, .06, 0, .03); pl.mesh(plainM(), st, { crease: 40 });
  const body = new Build().ink('#5a6c7a'); bevel(body, .8, 1.2, .46, 0, .72, 0, .045);
  body.mesh(plainM(), st, { crease: 50 });
  // the painted door: its own quad on the front face (the loft of a bevel would squeeze a texture into one eighth), 1.5 cm proud
  const front = new Build().ink('#ffffff').quad([-.36, .16, .245], [.36, .16, .245], [.36, 1.28, .245], [-.36, 1.28, .245]); front.mesh(mat({ map: relayT(n), glow: .06 }), st);
  const top = new Build().ink('#3a3e4c'); bevel(top, .86, .06, .52, 0, 1.35, 0, .02); top.ink('#262a36').tube(.04, .04, .1, 8, 1.38).ink('#c8d0dc').tube(.016, .01, .9, 6, 1.48);   // roof, antenna foot, the whip
  top.ink('#4a4e5e').box(.08, .5, .04, -.43, .72, .0).box(.08, .5, .04, .43, .72, .0);   // side straps
  top.mesh(steelM(), st, { crease: 40 });
  const lamp = lampMat('#ffb23a', .6); new Build().ink('#ffffff').ball(.06, .05, .06, 8, 5).mesh(lamp, g).position.set(.28, 1.42, .14);
  new Build().ink('#bfeaff').ball(.026, .026, .026, 6, 4).mesh(plainM(), st).position.set(0, 2.4, 0);   // the tip of the antenna (its glow is a sprite)
  // a loose cable end that lies on the ground beside it until the relay is wired
  const loose = new Build().ink('#14141c'); let px = .4, pz = .0; for (let i = 0; i < 6; i++) { const nx = px + .14, nz = pz + .09 + Math.sin(i * 1.3) * .06; loose.beam([px, .05, pz], [nx, .05, nz], .06, .05); px = nx; pz = nz; }
  loose.ink('#e8b82a').box(.1, .08, .1, px + .04, .06, pz); loose.mesh(plainM(), st);   // a spare length of cable with a plug lies beside the box
  return { g, st, lamp };
}
/** A wooden wire pole with a cross-arm and two glass insulators. Returns { g, ins: [world-local positions of the insulators], top }. Not solid. */
export function makePole(parent, h = 4.6) {
  const g = group(parent);
  const b = new Build().ink('#ffffff').tube(.1, .085, h, 8, 0); b.mesh(mat({ map: poleT(), glow: .04 }), g, { crease: 60 });
  const h2 = new Build().ink('#4a3a26').box(1.1, .1, .1, 0, h - .35, 0).beam([-.4, h - .9, .06], [-.1, h - .4, .06], .04, .04).beam([.4, h - .9, .06], [.1, h - .4, .06], .04, .04); h2.mesh(plainM(), g);
  const glass = new Build().ink('#7fd8c8'); for (const x of [-.42, .42]) glass.at(x, h - .3, 0).tube(.045, .03, .12, 8, 0).at(); glass.mesh(plainM(), g);
  const ins = [[-.42, h - .18, 0], [.42, h - .18, 0]];
  return { g, ins, top: h };
}
/** A cable that droops between two points (world or parent space): beams in a catenary-ish curve. Returns the mesh; `pts` are on userData. */
export function wireBetween(parent, spans, color = '#14141c') {   // spans: [[a, b, sag, width], ...] in one mesh; `pts` of the first span are on userData (for the light that runs along it)
  const N = 12, c = new Build().ink(color); let first = null;
  for (const [a, b, sag = .5, width = .045] of spans) { const pts = []; for (let i = 0; i <= N; i++) { const u = i / N; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u]); } if (!first) first = pts; for (let i = 0; i < N; i++) c.beam(pts[i], pts[i + 1], width, width); }
  const m = c.mesh(plainM(), parent); m.userData.pts = first; return m;
}
