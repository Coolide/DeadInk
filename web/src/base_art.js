// Base defense art: the turret, the diesel generator, the workbench, the generator pad, cables, the four generator parts, the two kiosks and the saboteur.
// Same recipe as the police car and the machines (props.js, items.js): chamfered hulls (`bevel`), painted textures squeezed to a few dozen pixels, small hardware on top.
// Everything faces +z and stands on y = 0 at its own origin. The shell (basefx.js) places and animates them.
import { THREE, Build, mat, tex, rect, speckle, grime, shade, blot, words, css, rnd, rr, group, person, CLOTH, hex } from '../kit/ps2.js';
import { bevel, disc, darker, woodT } from './props.js';
import { noPowerTag } from './items.js';

const M = {}; const memo = (k, f) => (M[k] ||= f());
const TAU = Math.PI * 2;
const steelM = () => memo('steel', () => mat({ env: .55 }));
const plainM = () => memo('plain', () => mat({}));

// ---------------------------------------------------------------- painted textures
const hazard = (g, x, y, w, h, a = '#e8b82a', b = '#1c1a24', step = 10) => {   // diagonal hazard stripes inside a box
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); rect(g, x, y, w, h, b); g.fillStyle = a;
  for (let k = -h; k < w + h; k += step * 2) { g.beginPath(); g.moveTo(x + k, y + h); g.lineTo(x + k + step, y + h); g.lineTo(x + k + step + h, y); g.lineTo(x + k + h, y); g.fill(); } g.restore();
};
const rivets = (g, pts, c = '#23261a') => { for (const [x, y] of pts) { rect(g, x, y, 2, 2, c); rect(g, x, y, 1, 1, 'rgba(255,255,255,.35)'); } };
const paintT = (key, base, label, o = {}) => memo('paint' + key, () => tex(64, 64, (g) => {
  rect(g, 0, 0, 64, 64, base); shade(g, 0, 0, 64, 64, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.30)');
  rect(g, 0, 0, 64, 2, 'rgba(0,0,0,.45)'); rect(g, 0, 31, 64, 1, 'rgba(0,0,0,.4)'); rect(g, 31, 0, 1, 64, 'rgba(0,0,0,.35)');
  rivets(g, [[3, 3], [58, 3], [3, 58], [58, 58], [29, 3], [29, 58]]);
  if (o.band) hazard(g, 0, 52, 64, 8, o.band[0], o.band[1], 7);
  if (label) words(g, label, 32, 22, o.size || 18, o.labelColor || 'rgba(20,18,12,.85)', { max: 54 });
  speckle(g, 0, 0, 64, 64, 90, .3, .08, 1); grime(g, 0, 0, 64, 64, 8, .25);
}, { cap: 64 }));
/** The glowing power lamp: its colour is changed by the shell (red, amber, green). */
const lampMat = () => mat({ glow: 1.7, unlit: true, tint: '#ff3a2a' });
const flashT = () => memo('flashT', () => tex(64, 64, (g) => {
  g.clearRect(0, 0, 64, 64); const q = g.createRadialGradient(32, 32, 1, 32, 32, 30); q.addColorStop(0, 'rgba(255,250,220,1)'); q.addColorStop(.3, 'rgba(255,200,90,.85)'); q.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,240,180,.95)'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 2 ? 9 : 30; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.closePath(); g.fill();
}, { cap: 64, soft: true }));
/** A quad (or two crossed quads) that is a muzzle flash. */
const flashMesh = (parent, size) => {
  const b = new Build().ink('#ffffff'); const h = size / 2;
  b.quad([-h, -h, 0], [h, -h, 0], [h, h, 0], [-h, h, 0]).quad([0, -h, -h], [0, -h, h], [0, h, h], [0, h, -h]).quad([-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h]);
  const m = b.mesh(mat({ map: flashT(), alpha: 'add', glow: 1.8, unlit: true, nofog: true }), parent); m.visible = false; m.renderOrder = 8; return m;
};

// ---------------------------------------------------------------- the turret: tripod, turning head with twin barrels, ammo drums, a power lamp
/** Returns { g, head, barrels, flash: [mesh, mesh], lamp (material), recoil(k) }. Yaw 0 shoots towards +z. */
export function makeTurret(parent) {
  const g = group(parent), hullM = mat({ map: paintT('tur', '#5f6d40', 'T-1', { band: ['#e8b82a', '#1c1a24'] }), env: .2 });   // one per turret: it flashes when it is hit
  // tripod
  const legs = new Build().ink('#3a3e4c');
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .52, x = Math.sin(a) * .66, z = Math.cos(a) * .66; legs.beam([Math.sin(a) * .1, .62, Math.cos(a) * .1], [x, .06, z], .085, .085); bevel(legs.ink('#252835'), .26, .06, .26, x, .03, z, .02); legs.ink('#3a3e4c'); }
  bevel(legs.ink('#2a2d3a'), .46, .22, .46, 0, .66, 0, .06); legs.ink('#e8b82a').box(.3, .035, .5, 0, .78, 0).ink('#4a4e5e').box(.2, .08, .2, 0, .5, 0);
  legs.mesh(steelM(), g, { crease: 40 });
  // the head turns on the hub
  const head = group(g, 0, .94, 0), body = new Build().ink('#ffffff');
  bevel(body, .6, .36, .64, 0, 0, -.02, .08);
  body.ink('#ffffff'); bevel(body, .36, .12, .3, 0, .22, -.12, .05);
  body.mesh(hullM, head, { crease: 50 });
  const hw = new Build().ink('#3a3e4c');
  for (const s of [-1, 1]) { hw.at(s * .36, -.02, -.06, 0, 0, Math.PI / 2).tube(.14, .14, .2, 12, -.1).at(); hw.ink('#e8b82a').at(s * .36, -.02, -.06, 0, 0, Math.PI / 2).tube(.145, .145, .03, 12, -.015).at().ink('#3a3e4c'); }   // ammo drums with a hoop
  hw.ink('#2a2d3a').box(.5, .05, .12, 0, -.04, .3);                                                                                // breech block
  hw.ink('#c8c0d4').box(.3, .02, .02, 0, .3, .02).box(.02, .08, .02, -.15, .26, .02).box(.02, .08, .02, .15, .26, .02);          // top sight
  hw.mesh(steelM(), head, { crease: 40 });
  const barrels = group(head, 0, 0, 0), bb = new Build().ink('#20232e');   // the twin barrels slide back on recoil
  for (const s of [-1, 1]) { bb.box(.07, .1, .5, s * .1, -.04, .56).at(s * .1, -.04, .7, Math.PI / 2, 0, 0).tube(.05, .05, .52, 10, -.26).at(); }   // jackets + barrels
  bb.ink('#5a5e6c'); for (const s of [-1, 1]) bb.at(s * .1, -.04, .98, Math.PI / 2, 0, 0).tube(.065, .065, .1, 10, -.05).at();   // muzzle brakes
  bb.mesh(steelM(), barrels, { crease: 40 });
  // the sensor dome and the power lamp on a stalk
  new Build().ink('#14161e').ball(.1, .08, .1, 10, 6).mesh(steelM(), head).position.set(0, .3, -.12);
  const lamp = lampMat(); const stalk = new Build().ink('#2a2d3a').tube(.012, .012, .3, 6, 0); stalk.mesh(steelM(), head).position.set(-.22, .2, -.28);
  new Build().ink('#ffffff').ball(.055, .055, .055, 8, 5).mesh(lamp, head).position.set(-.22, .52, -.28);
  const lens = new Build().ink('#7fd8ff').box(.07, .05, .02, 0, .3, -.03); lens.mesh(mat({ glow: 1.2, unlit: true }), head);
  const flash = [-1, 1].map((s) => { const f = flashMesh(head, .7); f.position.set(s * .1, -.04, 1.14); return f; });
  return { g, head, barrels, flash, lamp, hull: hullM };
}

// ---------------------------------------------------------------- the generator: a diesel genset on skids, a roof fan, an exhaust stack, a control panel, a beacon; plus its wreck
const panelT = () => memo('genPanel', () => tex(128, 80, (g) => {
  rect(g, 0, 0, 128, 80, '#232733'); rect(g, 3, 3, 122, 74, '#343a4c'); shade(g, 3, 3, 122, 30, 'rgba(255,255,255,.12)', 'rgba(255,255,255,0)');
  for (const x of [30, 64, 98]) { g.fillStyle = '#e8e4d0'; g.beginPath(); g.arc(x, 28, 15, 0, TAU); g.fill(); g.strokeStyle = '#15131c'; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#c8282c'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, 28); g.lineTo(x + 8 - (x - 30) / 14, 28 - 9); g.stroke(); for (let k = 0; k < 7; k++) { const a = Math.PI * (1.05 + k / 6 * .9); rect(g, x + Math.cos(a) * 11, 28 + Math.sin(a) * 11, 2, 2, '#15131c'); } }
  [['#3ad06a', 24], ['#e8b82a', 54], ['#d82a30', 84]].forEach(([c, x]) => { g.fillStyle = c; g.beginPath(); g.arc(x + 6, 58, 7, 0, TAU); g.fill(); g.strokeStyle = '#15131c'; g.lineWidth = 2; g.stroke(); rect(g, x + 3, 55, 3, 3, 'rgba(255,255,255,.6)'); });
  rect(g, 100, 52, 22, 14, '#0c2a16'); words(g, '300', 111, 59, 10, '#6dff9a', { glow: '#3ad06a' }); words(g, 'GEN-300', 64, 74, 7, '#c8c0d4', { max: 100 });
  speckle(g, 0, 0, 128, 80, 100, .3, .1, 1);
}, { cap: 128 }));
const sootT = () => memo('soot', () => tex(128, 96, (g) => {
  g.clearRect(0, 0, 128, 96); for (let i = 0; i < 6; i++) blot(g, 20 + rnd() * 88, 14 + rnd() * 68, 20 + rnd() * 24, 0x050408, .75);
  g.strokeStyle = 'rgba(255,170,60,.65)'; g.lineWidth = 1.5; for (let i = 0; i < 7; i++) { g.beginPath(); let x = 20 + rnd() * 88, y = 14 + rnd() * 68; g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += rr(-12, 12), y += rr(-10, 10)); g.stroke(); }
}, { cap: 96 }));
/** Returns { g, ok (the working parts), wreck, fan, beacon (material), lampGlow, mats (tinted when broken), outlet: [x, y, z] where the cables plug in }. About 1.7 x 0.9 m, which is its collider. */
export function makeGenerator(parent) {
  const g = group(parent), ok = group(g), wreck = group(g), mats = [];
  const body = (o) => { const m = mat(o); mats.push(m); return m; };
  const yellowM = body({ map: paintT('gen', '#d29a28', 'GEN', { band: ['#1c1a24', '#e8b82a'], size: 16 }), env: .15 }), steel = body({ env: .5 }), plain = body({});
  const frame = new Build().ink('#262a36');
  bevel(frame, 1.8, .12, .96, 0, .1, 0, .03);                                                   // skids
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bevel(frame, .09, 1.0, .09, sx * .82, .62, sz * .42, .02);   // corner posts
  for (const y of [.18, 1.1]) { frame.box(1.72, .07, .07, 0, y, .42).box(1.72, .07, .07, 0, y, -.42).box(.07, .07, .86, -.82, y, 0).box(.07, .07, .86, .82, y, 0); }
  frame.mesh(steel, ok, { crease: 40 });
  const hull = new Build().ink('#ffffff');
  bevel(hull, 1.0, .74, .8, -.36, .6, 0, .08);                                                  // the engine housing, painted
  bevel(hull, .66, .56, .74, .5, .52, 0, .07);                                                  // the alternator housing
  hull.mesh(yellowM, ok, { crease: 50 });
  const eng = new Build().ink('#2f3750');
  for (let i = 0; i < 4; i++) bevel(eng, .16, .2, .5, -.62 + i * .24, 1.05, 0, .03);              // cylinder head covers
  eng.ink('#e0742a'); bevel(eng, 1.0, .06, .5, -.36, 1.17, 0, .02);                              // orange valve cover
  eng.ink('#2f6f78').at(.5, .52, 0, 0, 0, Math.PI / 2).tube(.27, .27, .5, 14, -.25).at();         // the alternator drum
  for (let i = 0; i < 5; i++) eng.ink('#245560').at(.5 + (i - 2) * .1, .52, 0, 0, 0, Math.PI / 2).tube(.285, .285, .03, 14, -.015).at();
  eng.ink('#8a2a2a'); bevel(eng, .5, .22, .44, -.2, .22, .0, .05);                               // the fuel tank under the engine
  eng.ink('#1a1c26').at(-.86, .64, 0, 0, 0, Math.PI / 2).tube(.2, .2, .08, 12, -.04).at();       // a flywheel guard at the end
  eng.mesh(steelM(), ok, { crease: 45 });
  const stack = new Build().ink('#3a3e4a').tube(.055, .055, .6, 8, 0).ink('#2a2d38').tube(.11, .11, .28, 10, .1); stack.mesh(steelM(), ok).position.set(-.7, 1.1, -.3);   // pipe and muffler
  new Build().ink('#14141c').tube(.09, .07, .05, 8, 0).mesh(plain, ok).position.set(-.7, 1.7, -.3);   // the rain cap
  // the roof fan in its guard
  const fan = group(ok, .5, 1.1, 0), fb = new Build().ink('#3a3e4a');
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; fb.at(Math.cos(a) * .12, 0, Math.sin(a) * .12, 0, -a, .25).box(.22, .012, .09).at(); }
  fb.ink('#14141c').tube(.04, .04, .05, 8, -.02); fb.mesh(steelM(), fan);
  const guard = new Build().ink('#262a36').loft([Build.ring(.3, .3, -.02, 14), Build.ring(.3, .3, .02, 14)], { cap: false }); guard.mesh(steel, ok).position.set(.5, 1.1, 0);
  const gb = new Build().ink('#262a36'); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; gb.beam([.5 + Math.cos(a) * .3, 1.1, Math.sin(a) * .3], [.5 - Math.cos(a) * .3, 1.1, -Math.sin(a) * .3], .02, .02); } gb.mesh(steel, ok);
  // the control panel faces the camera (+z); a beacon on a post; sockets for the cables on the right end
  new Build().ink('#ffffff').quad([.2, .3, .375], [.8, .3, .375], [.8, .74, .375], [.2, .74, .375]).mesh(body({ map: panelT(), glow: .35 }), ok);
  new Build().ink('#ffffff').quad([-.8, .3, .405], [-.2, .3, .405], [-.2, .74, .405], [-.8, .74, .405]).mesh(body({ map: paintT('genDanger', '#c9902a', '', { band: ['#1c1a24', '#e8b82a'] }), glow: .1 }), ok);
  const post = new Build().ink('#2a2d38').tube(.025, .025, .42, 6, 1.12).mesh(steel, ok); post.position.set(.78, 0, .36);
  const beaconM = mat({ glow: 1.5, unlit: true, tint: '#ffb23a' }); new Build().ink('#ffffff').ball(.08, .08, .08, 8, 5).mesh(beaconM, ok).position.set(.78, 1.58, .36);
  const sock = new Build().ink('#14141c'); for (const z of [-.2, 0, .2]) sock.at(.86, .5, z, 0, 0, Math.PI / 2).tube(.07, .07, .06, 10, 0).at(); sock.mesh(plain, ok);
  const plug = new Build().ink('#e8b82a'); for (const z of [-.2, 0, .2]) plug.at(.9, .5, z, 0, 0, Math.PI / 2).tube(.04, .04, .06, 8, 0).at(); plug.mesh(mat({ glow: .5 }), ok);
  // the wreck: soot on top, a blown-off cover, a bent post, no fan
  const sp = new Build().ink('#ffffff').quad([-.85, 1.19, .42], [.85, 1.19, .42], [.85, 1.19, -.42], [-.85, 1.19, -.42]); const sm = sp.mesh(mat({ map: sootT(), alpha: 'blend', glow: .1 }), wreck); sm.renderOrder = 4;
  const cover = new Build().ink('#7a6020'); bevel(cover, .7, .05, .5, 0, 0, 0, .02); const cm = cover.mesh(steel, wreck); cm.position.set(.9, .08, .78); cm.rotation.set(.1, .6, .3);
  new Build().ink('#10121a').box(.5, .5, .06, 0, 0, 0).mesh(plain, wreck).position.set(-.3, .6, .44);
  wreck.visible = false;
  return { g, ok, wreck, fan, beacon: beaconM, mats, outlet: [.92, .5, 0], stackTop: [-.7, 1.7, -.3], panelY: .74 };
}

// ---------------------------------------------------------------- the workbench: a wooden top on steel legs, a vice, tools, a work lamp, a lit sign that counts the parts
const signT = (mask, mode, n, pw = 1) => {   // mode: 0 collecting, 1 all four found, 2 the generator is built, 3 no power yet (pw: the power so far, 0 to 1; eight bars)
  const draw = (g, w, h) => {
    if (mode === 3) {
      const lit = Math.floor(pw * 8 + 1e-6), part = pw * 8 - lit;
      rect(g, 0, 0, w, h, '#161320'); rect(g, 2, 2, w - 4, h - 4, '#1e1a2a'); shade(g, 2, 2, w - 4, 22, 'rgba(255,255,255,.1)', 'rgba(255,255,255,0)');
      words(g, pw > 0.001 ? 'POWERING' : 'NO POWER', w / 2, 13, 17, pw > 0.001 ? '#ffd23a' : '#ff6a4a', { max: w - 14, glow: pw > 0.001 ? '#ff9a30' : '#ff2a1a' });
      for (let i = 0; i < 8; i++) { const x = 9 + i * 14, on = i < lit, half = i === lit && part > .05; rect(g, x, 27, 11, 18, '#05040c'); rect(g, x + 1, 28, 9, 16, on ? '#ffd23a' : '#2a2638'); if (half) rect(g, x + 1, 44 - Math.round(16 * part), 9, Math.round(16 * part), '#a8861c'); if (on) rect(g, x + 1, 28, 9, 4, 'rgba(255,255,255,.45)'); }
      words(g, 'HOLD E', w / 2, 51, 8, '#c8c0d4', { max: 60 });
      return;
    }
    const ready = mode === 1, built = mode === 2;
    rect(g, 0, 0, w, h, '#161320'); rect(g, 2, 2, w - 4, h - 4, ready ? '#3a2a10' : built ? '#10301c' : '#242036'); shade(g, 2, 2, w - 4, 22, 'rgba(255,255,255,.14)', 'rgba(255,255,255,0)');
    words(g, ready ? 'BUILD GENERATOR' : built ? 'GENERATOR BUILT' : 'WORKBENCH ' + n + '/4', w / 2, 13, ready || built ? 15 : 17, ready ? '#ffd23a' : built ? '#9fffb0' : '#fff6dc', { max: w - 14, glow: ready ? '#ff9a30' : undefined });
    for (let i = 0; i < 4; i++) { const x = 16 + i * 32, on = ready || built || (mask >> i) & 1; rect(g, x - 11, 26, 24, 22, on ? '#3a3a20' : '#1a1826'); g.strokeStyle = on ? '#ffd23a' : '#4a4660'; g.lineWidth = 2; g.strokeRect(x - 10, 27, 22, 20); partGlyph(g, i, x + 1, 37, on ? 1 : 0); }
  };
  return { draw, key: mask + ':' + mode + ':' + n + ':' + (mode === 3 ? Math.floor(pw * 32) : 0) };
};
/** A tiny icon of part i (0 engine, 1 coil, 2 pistons, 3 fuel tank) for signs; lit = coloured, else grey. */
export function partGlyph(g, i, cx, cy, lit) {
  g.save(); g.translate(cx, cy); const c = (a) => lit ? a : '#5a5670'; g.lineJoin = 'round';
  if (i === 0) { g.fillStyle = c('#d8c8a0'); g.fillRect(-8, -3, 16, 9); for (let k = 0; k < 3; k++) { g.fillStyle = c('#e0742a'); g.fillRect(-7 + k * 5, -8, 4, 6); } }
  else if (i === 1) { g.fillStyle = c('#c8803a'); g.fillRect(-6, -6, 12, 12); g.fillStyle = c('#6a3a1a'); for (let k = 0; k < 3; k++) g.fillRect(-6, -3 + k * 4, 12, 1.5); g.fillStyle = c('#7fd8ff'); g.fillRect(-5, -9, 3, 3); g.fillRect(2, -9, 3, 3); }
  else if (i === 2) { g.fillStyle = c('#c8ccd8'); g.fillRect(-8, -7, 6, 10); g.fillRect(2, -7, 6, 10); g.fillStyle = c('#e8b82a'); g.fillRect(-9, 4, 18, 3); }
  else { g.fillStyle = c('#c8382e'); g.beginPath(); g.moveTo(-8, -4); g.lineTo(-5, -8); g.lineTo(5, -8); g.lineTo(8, -4); g.lineTo(8, 7); g.lineTo(-8, 7); g.closePath(); g.fill(); g.fillStyle = c('#1c1a24'); g.fillRect(-2, -10, 4, 3); g.fillStyle = c('#ffd23a'); g.fillRect(-3, -2, 6, 5); }
  g.restore();
}
/** Returns { g, sign (update(mask, ready, n)), lamp, rack: [4 groups, shown when that part is in the bag] }. 2.3 x 0.95 m. */
export function makeWorkbench(parent) {
  const g = group(parent), wood = memo('benchWood', () => mat({ map: woodT() }));
  const legs = new Build().ink('#2c303c');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bevel(legs, .13, .92, .13, sx * 1.05, .46, sz * .38, .02);
  legs.box(2.0, .07, .08, 0, .26, .4).box(2.0, .07, .08, 0, .26, -.4).box(.08, .07, .8, -1.05, .26, 0).box(.08, .07, .8, 1.05, .26, 0).ink('#e8b82a').box(2.1, .03, .05, 0, .5, .42);
  legs.mesh(steelM(), g, { crease: 40 });
  const shelf = new Build().ink('#3c4054'); bevel(shelf, 2.0, .05, .76, 0, .3, 0, .02); shelf.mesh(plainM(), g);
  const bins = new Build().ink('#4a5a7a'); for (const x of [-.6, .1, .7]) { bevel(bins, .5, .18, .4, x, .4, 0, .03); bins.ink('#8a9ab0').box(.46, .02, .36, x, .5, 0).ink('#4a5a7a'); } bins.mesh(plainM(), g);   // bins under the bench
  const top = new Build().ink('#ffffff'); bevel(top, 2.34, .12, .98, 0, .96, 0, .035); top.mesh(wood, g, { crease: 40 });
  const edge = new Build().ink('#5a5e6c'); bevel(edge, 2.38, .04, .1, 0, 1.02, .46, .015); bevel(edge, 2.38, .04, .1, 0, 1.02, -.46, .015); edge.mesh(steelM(), g);
  // vice, hammer, wrench, a coil of wire, an anvil block
  const t = new Build().ink('#3a3e4c'); bevel(t, .26, .16, .22, -.95, 1.1, .2, .03); bevel(t.ink('#262a36'), .06, .12, .24, -.95, 1.12, .34, .01).ink('#8a8e9c').beam([-1.05, 1.1, .36], [-.85, 1.1, .36], .03, .03); t.mesh(steelM(), g, { crease: 40 });
  const tools = new Build().ink('#7a4a28').beam([.4, 1.04, .3], [.8, 1.04, .22], .035, .035).ink('#8a8e9c').box(.14, .08, .07, .84, 1.06, .21).ink('#8a8e9c').beam([.2, 1.03, -.12], [.58, 1.03, -.2], .03, .018).box(.07, .05, .04, .6, 1.03, -.2).box(.07, .05, .04, .18, 1.03, -.12);
  tools.ink('#2a2d38'); bevel(tools, .3, .12, .2, -.5, 1.08, -.2, .03); tools.ink('#c8782a').at(.1, 1.04, .0, 0, 0, 0).tube(.12, .12, .05, 10, 0).at().ink('#14141c').tube(.07, .07, .06, 10, 0); tools.mesh(steelM(), g, { crease: 40 });
  // work lamp on an arm
  const arm = new Build().ink('#3a3e4c').tube(.025, .025, .5, 6, 1.02).beam([0, 1.52, 0], [.3, 1.62, .1], .03, .03); arm.mesh(steelM(), g).position.set(-.15, 0, -.34);
  const lampG = group(g, .15, 1.58, -.24); new Build().ink('#2a2d38').tube(.06, .14, .14, 10, -.08).mesh(steelM(), lampG); const lampB = mat({ glow: 1.6, unlit: true, tint: '#fff0b0' }); new Build().ink('#ffffff').ball(.07, .05, .07, 8, 4).mesh(lampB, lampG).position.set(0, -.09, 0);
  // the sign leans out towards the camera like the machines' marquees
  const sg = group(g, .05, 1.34, -.46); sg.rotation.x = -.5; const canvasT = tex(128, 56, signT(0, 0, 0).draw, { cap: 128 });
  bevel(new Build().ink('#2a2632'), 1.36, .66, .08, 0, 0, 0, .03).mesh(plainM(), sg);
  const signM = [mat({ map: canvasT, glow: 1.0 }), mat({ map: canvasT, glow: .5 })];   // the shell dims them while the bench has no power
  new Build().ink('#ffffff').quad([-.62, -.28, .045], [.62, -.28, .045], [.62, .28, .045], [-.62, .28, .045]).mesh(signM[0], sg);
  new Build().ink('#ffffff').quad([.62, -.28, -.045], [-.62, -.28, -.045], [-.62, .28, -.045], [.62, .28, -.045]).mesh(signM[1], sg);
  const legs2 = new Build().ink('#3a3448'); legs2.beam([-.55, -.3, 0], [-.55, -.6, -.2], .04, .04).beam([.55, -.3, 0], [.55, -.6, -.2], .04, .04); legs2.mesh(steelM(), sg);
  let last = '';
  const sign = { update(mask, mode, n, pw = 1) { const s = signT(mask, mode, n, pw); if (s.key === last) return; last = s.key; const cv = canvasT.image, c = cv.getContext('2d'); s.draw(c, cv.width, cv.height); canvasT.needsUpdate = true; } };
  const rack = [0, 1, 2, 3].map((i) => { const pg = partModel(i, g); pg.scale.setScalar(.55); pg.position.set(-.55 + i * .42, 1.2, .1); pg.visible = false; return pg; });
  const tag = noPowerTag(g, 1.15); tag.position.set(.62, 1.62, .56);   // hangs on the front of the bench until it has power (stationsfx.js drops it)
  return { g, sign, lamp: lampB, rack, signM, tag };
}

// ---------------------------------------------------------------- the generator pad: a hazard-striped plate set into the street, with a pulsing outline
export const padTexture = () => memo('padT', () => tex(256, 208, (g) => {
  g.clearRect(0, 0, 256, 208); rect(g, 0, 0, 256, 208, 'rgba(26,28,38,.94)'); shade(g, 0, 0, 256, 208, 'rgba(255,255,255,.06)', 'rgba(0,0,0,.22)');
  hazard(g, 0, 0, 256, 22, '#e8b82a', '#1c1a24', 14); hazard(g, 0, 186, 256, 22, '#e8b82a', '#1c1a24', 14); hazard(g, 0, 22, 18, 164, '#e8b82a', '#1c1a24', 14); hazard(g, 238, 22, 18, 164, '#e8b82a', '#1c1a24', 14);
  g.strokeStyle = 'rgba(255,240,180,.85)'; g.lineWidth = 3; g.setLineDash([12, 8]); g.strokeRect(34, 38, 188, 132); g.setLineDash([]);
  for (const [x, y, sx, sy] of [[34, 38, 1, 1], [222, 38, -1, 1], [34, 170, 1, -1], [222, 170, -1, -1]]) { g.strokeStyle = '#ffd23a'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y + sy * 26); g.lineTo(x, y); g.lineTo(x + sx * 26, y); g.stroke(); }
  g.fillStyle = 'rgba(255,214,60,.9)'; for (const x of [76, 128, 180]) { g.beginPath(); g.moveTo(x - 12, 62); g.lineTo(x + 12, 62); g.lineTo(x, 80); g.closePath(); g.fill(); }   // arrows: put it here
  words(g, 'GENERATOR', 128, 108, 26, '#fff6dc', { glow: '#ff9a30', max: 170 }); words(g, 'DESIGNATED AREA', 128, 140, 12, '#c8c0d4', { max: 160 });
  rivets(g, [[26, 30], [226, 30], [26, 176], [226, 176]], '#8a8e9c'); speckle(g, 0, 0, 256, 208, 600, .35, .1, 2);
}, { cap: 192 }));
export const ringTexture = () => memo('ringT', () => tex(256, 208, (g) => {
  g.clearRect(0, 0, 256, 208); const q = g.createLinearGradient(0, 0, 0, 208); g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(6, 6, 244, 196); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.5)'; g.strokeRect(14, 14, 228, 180);
}, { cap: 192, soft: true }));
/** A big dotted circle on the ground (a turret's reach). */
export const reachTexture = () => memo('reachT', () => tex(256, 256, (g) => {
  g.clearRect(0, 0, 256, 256); g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.setLineDash([16, 12]); g.beginPath(); g.arc(128, 128, 122, 0, TAU); g.stroke(); g.setLineDash([]);
  const q = g.createRadialGradient(128, 128, 0, 128, 128, 124); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.85, 'rgba(255,255,255,.07)'); q.addColorStop(1, 'rgba(255,255,255,.2)'); g.fillStyle = q; g.beginPath(); g.arc(128, 128, 124, 0, TAU); g.fill();
}, { cap: 192, soft: true }));

// ---------------------------------------------------------------- the four generator parts: 0 engine, 1 coil, 2 pistons, 3 fuel tank. Each about half a metre; they hover and spin.
export const PART_NAMES = ['ENGINE', 'COIL', 'PISTONS', 'FUEL TANK'];
export const PART_COLORS = ['#ff9a40', '#5fe0ff', '#c8d4ff', '#ff5a4a'];
export function partModel(id, parent) {
  const g = group(parent), inner = group(g); g.userData.inner = inner;
  if (id === 0) {                                                  // an engine block with four cylinder heads and an exhaust
    const b = new Build().ink('#4a4e5e'); bevel(b, .6, .3, .4, 0, .16, 0, .05); b.ink('#e0742a'); bevel(b, .56, .06, .3, 0, .34, 0, .02);
    for (let i = 0; i < 4; i++) { b.ink('#8a8e9c'); bevel(b, .1, .2, .3, -.21 + i * .14, .42, 0, .02); } b.ink('#3a3e4a').at(-.32, .2, 0, 0, 0, Math.PI / 2).tube(.07, .07, .1, 8, -.05).at().ink('#2a2d38').beam([.28, .3, .1], [.4, .6, .1], .05, .05);
    b.mesh(steelM(), inner, { crease: 40 });
  } else if (id === 1) {                                           // a copper coil on a core, two glowing terminals
    const b = new Build().ink('#262a36'); bevel(b, .5, .06, .4, 0, .05, 0, .02); b.ink('#4a4e5e').tube(.07, .07, .5, 8, .06);
    for (let i = 0; i < 6; i++) { b.ink(i % 2 ? '#a8602a' : '#d88a3a').tube(.19, .19, .07, 12, .1 + i * .065); }
    b.mesh(steelM(), inner, { crease: 40 }); new Build().ink('#7fe8ff').ball(.045, .045, .045, 6, 4).mesh(mat({ glow: 1.6, unlit: true }), inner).position.set(-.1, .58, 0); new Build().ink('#7fe8ff').ball(.045, .045, .045, 6, 4).mesh(mat({ glow: 1.6, unlit: true }), inner).position.set(.1, .58, 0);
  } else if (id === 2) {                                           // two pistons on a crank bar
    const b = new Build().ink('#e8b82a'); bevel(b, .6, .08, .14, 0, .06, 0, .02); b.ink('#8a8e9c');
    for (const s of [-1, 1]) { b.beam([s * .16, .08, 0], [s * .16, .26, 0], .05, .05); b.ink('#d8dce8').tube(.1, .1, .3, 12, .24); b.ink('#8a8e9c').tube(.105, .105, .03, 12, .3).tube(.105, .105, .03, 12, .4); }
    b.mesh(steelM(), inner, { crease: 40 });
  } else {                                                         // a red fuel tank with a cap and a flame label
    const b = new Build().ink('#c8382e'); bevel(b, .5, .36, .3, 0, .2, 0, .08); b.ink('#8a1c14'); bevel(b, .52, .05, .32, 0, .2, 0, .02); b.ink('#1c1a24').tube(.05, .05, .06, 8, .38).ink('#e8b82a').tube(.07, .07, .03, 8, .44);
    b.beam([-.2, .02, .1], [-.2, .06, .1], .06, .04); b.mesh(plainM(), inner, { crease: 40 });
    new Build().ink('#ffffff').quad([-.14, .08, .152], [.14, .08, .152], [.14, .32, .152], [-.14, .32, .152]).mesh(mat({ map: memo('flameT', () => tex(32, 32, (c) => { rect(c, 0, 0, 32, 32, '#e8e0d0'); c.fillStyle = '#d8381e'; c.beginPath(); c.moveTo(16, 3); c.bezierCurveTo(30, 14, 26, 28, 16, 29); c.bezierCurveTo(6, 28, 3, 16, 12, 10); c.bezierCurveTo(12, 16, 16, 14, 16, 3); c.fill(); c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(16, 22, 5, 0, TAU); c.fill(); }, { cap: 32 })), glow: .3 }), inner);
  }
  inner.position.y = -.1; return g;
}

// ---------------------------------------------------------------- cables: hanging rubber leads from the generator to a turret, with a plug at each end
export function makeCable(parent, a, b, powered = true) {
  const g = group(parent), dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz), sag = Math.min(.9, .1 + len * .09), N = 12, pts = [];
  for (let i = 0; i <= N; i++) { const u = i / N; pts.push([a[0] + dx * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + dz * u]); pts[i][1] = Math.max(.1, pts[i][1]); }
  const c = new Build().ink('#14141c'); for (let i = 0; i < N; i++) c.beam(pts[i], pts[i + 1], .07, .07); c.mesh(plainM(), g);
  const ends = new Build().ink('#e8b82a'); for (const p of [pts[0], pts[N]]) ends.box(.14, .14, .14, p[0], p[1], p[2]); ends.mesh(mat({ glow: .4 }), g);
  const stripe = new Build().ink('#d82a30'); for (let i = 1; i < N; i += 3) stripe.beam(pts[i], pts[i + 1], .075, .075); stripe.mesh(mat({ glow: .2 }), g);
  g.userData.pts = pts; return g;
}

// ---------------------------------------------------------------- the two kiosks on the south wall (their backs face the camera, so both sides are painted)
function kioskFace(title, sub, icon, color) {
  return tex(128, 192, (g) => {
    rect(g, 0, 0, 128, 192, '#14101c'); rect(g, 0, 0, 128, 192, css(color, .2)); shade(g, 4, 4, 120, 40, css(color, 1.15), css(color, .6));
    words(g, title, 64, 20, title.length > 9 ? 15 : 19, '#fff8e0', { max: 112, glow: css(color, 1.4) }); words(g, sub, 64, 36, 8, '#fff2c8', { max: 100 });
    for (let i = 0; i < 12; i++) { rect(g, 6 + i * 10, 4, 4, 4, i % 2 ? '#fff4b0' : '#ffb830'); rect(g, 6 + i * 10, 44, 4, 4, i % 2 ? '#ffb830' : '#fff4b0'); }
    rect(g, 8, 54, 112, 84, '#0a0712'); rect(g, 10, 56, 108, 80, '#171126'); icon(g);
    rect(g, 8, 144, 112, 36, '#252033'); rect(g, 8, 144, 112, 3, 'rgba(255,255,255,.28)'); rect(g, 14, 154, 56, 12, '#0a0712'); rect(g, 18, 158, 48, 4, '#4a4458');
    for (let i = 0; i < 3; i++) { rect(g, 78 + i * 14, 152, 10, 8, i === 1 ? '#6dff9a' : css(color, 1.2)); rect(g, 78 + i * 14, 152, 10, 2, 'rgba(255,255,255,.5)'); }
    speckle(g, 0, 0, 128, 192, 200, .25, .08, 1); grime(g, 0, 110, 128, 80, 18, .2);
  }, { cap: 192 });
}
const kitIcon = (g) => {   // a turret on its tripod
  g.save(); g.translate(64, 100); g.fillStyle = '#5f6d40'; g.strokeStyle = '#05040c'; g.lineWidth = 3; g.beginPath(); g.moveTo(-16, -22); g.lineTo(16, -22); g.lineTo(20, -6); g.lineTo(-20, -6); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#3a3e4c'; g.fillRect(-30, -18, 14, 5); g.fillRect(16, -18, 14, 5); g.fillRect(-4, -6, 8, 14); g.strokeStyle = '#8a8e9c'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 8); g.lineTo(-22, 30); g.moveTo(0, 8); g.lineTo(22, 30); g.moveTo(0, 8); g.lineTo(0, 32); g.stroke();
  g.fillStyle = '#3ad06a'; g.beginPath(); g.arc(-10, -29, 4, 0, TAU); g.fill(); g.restore();
};
const ammoIcon = (g) => {  // three ammo crates, stencilled
  g.save(); g.translate(64, 98); for (const [x, y] of [[-22, 10], [10, 10], [-6, -16]]) { rect(g, x - 2, y - 2, 36, 28, '#05040c'); rect(g, x, y, 32, 24, '#5a7040'); rect(g, x, y, 32, 4, '#7a9050'); rect(g, x + 4, y + 8, 24, 10, '#e8b82a'); words(g, '60', x + 16, y + 13, 9, '#1c1a24', { max: 20 }); rect(g, x + 13, y - 3, 6, 4, '#8a8e9c'); }
  g.restore();
};
const topT = (o) => memo('kioskTop' + o.title, () => tex(128, 64, (g) => {
  rect(g, 0, 0, 128, 64, '#0e0b16'); rect(g, 3, 3, 122, 58, css(o.color, .55)); hazard(g, 3, 3, 122, 8, '#e8b82a', '#1c1a24', 6); hazard(g, 3, 53, 122, 8, '#e8b82a', '#1c1a24', 6);
  g.save(); g.translate(30, 33); g.scale(.55, .55); g.translate(-64, -100); o.icon(g); g.restore();
  words(g, o.title.split(' ')[0], 88, 24, 20, '#fff8e0', { max: 70, glow: css(o.color, 1.5) }); words(g, o.title.split(' ').slice(1).join(' ') || o.sub, 88, 44, 16, '#ffe9a0', { max: 70 });
  speckle(g, 0, 0, 128, 64, 120, .3, .08, 1);
}, { cap: 128 }));
function kiosk(parent, o) {
  const g = group(parent), body = new Build(), c = darker(o.color, .42);
  bevel(body.ink(c), 1.6, 1.9, .96, 0, 1.05, 0, .1); bevel(body.ink('#14121a'), 1.74, .16, 1.08, 0, .09, 0, .04); bevel(body.ink(darker(o.color, .8)), 1.7, .14, 1.04, 0, 2.05, 0, .05);
  for (const sx of [-1, 1]) body.ink(darker(o.color, .9)).box(.07, 1.7, .06, sx * .8, 1.05, .49).box(.07, 1.7, .06, sx * .8, 1.05, -.49);
  body.mesh(memo('kioskBody', () => mat({ env: .35 })), g, { crease: 40 });
  const faceT = kioskFace(o.title, o.sub, o.icon, o.color);
  new Build().ink('#ffffff').quad([-.74, .22, .485], [.74, .22, .485], [.74, 1.92, .485], [-.74, 1.92, .485]).mesh(mat({ map: faceT, glow: .8 }), g);                     // front (north: the hero's side)
  new Build().ink('#ffffff').quad([.74, .22, -.485], [-.74, .22, -.485], [-.74, 1.92, -.485], [.74, 1.92, -.485]).mesh(mat({ map: faceT, glow: .7 }), g);           // back (the camera's side)
  new Build().ink('#ffffff').quad([-.74, 2.135, .46], [.74, 2.135, .46], [.74, 2.135, -.46], [-.74, 2.135, -.46]).mesh(mat({ map: topT(o), glow: .6 }), g);   // the lid, painted
  const mq = group(g, 0, 2.3, 0); mq.rotation.x = -.62;                                                                                                    // a lit marquee tilted up towards the camera
  bevel(new Build().ink(darker(o.color, .55)), 1.7, .5, .16, 0, 0, 0, .05).mesh(memo('kioskMq', () => mat({ env: .2 })), mq);
  new Build().ink('#ffffff').quad([-.8, -.21, .09], [.8, -.21, .09], [.8, .21, .09], [-.8, .21, .09]).mesh(mat({ map: tex(128, 40, (c2) => { shade(c2, 0, 0, 128, 40, css(o.color, 1.0), css(o.color, .6)); rect(c2, 0, 0, 128, 3, 'rgba(255,255,255,.5)'); c2.strokeStyle = '#fff4b0'; c2.lineWidth = 2; c2.setLineDash([3, 5]); c2.strokeRect(5, 5, 118, 30); c2.setLineDash([]); words(c2, o.title, 64, 21, o.title.length > 9 ? 17 : 22, '#fff8e0', { max: 106, glow: css(o.color, 1.5) }); }, { cap: 128 }), glow: .75 }), mq);
  const bb = new Build().ink('#fff0a0'); for (let i = 0; i < 6; i++) bb.box(.12, .1, .1, -.7 + i * .28, 2.14, .45); bb.mesh(mat({ glow: 1.6 }), g);
  return g;
}
/** The turret dispenser: a steel cabinet with the kit painted on it and a little turret turning on top. */
export function makeDispenser(parent) {
  const g = kiosk(parent, { title: 'TURRET KITS', sub: '$1500 EACH', icon: kitIcon, color: '#3a7ad8' });
  const mini = makeTurret(g); mini.g.scale.setScalar(.6); mini.g.position.set(0, 2.62, .12); return { g, mini };
}
/** The turret ammo kiosk: a locker with crates stacked on top. */
export function makeAmmoKiosk(parent) {
  const g = kiosk(parent, { title: 'TURRET AMMO', sub: '$350 A CRATE', icon: ammoIcon, color: '#c89a2a' });
  const cr = new Build().ink('#5a7040'); for (const [x, y, z, r] of [[-.4, 2.44, 0, .1], [.2, 2.44, .05, -.1], [-.1, 2.72, 0, .2]]) { cr.at(x, y, z, 0, r, 0); bevel(cr, .5, .28, .36, 0, 0, 0, .04); cr.at(); }
  cr.mesh(mat({ glow: .25, env: .2 }), g, { crease: 40 });
  const st = new Build().ink('#e8b82a'); for (const [x, y, z, r] of [[-.4, 2.44, 0, .1], [.2, 2.44, .05, -.1], [-.1, 2.72, 0, .2]]) { st.at(x, y + .01, z, 0, r, 0); st.box(.3, .1, .37); st.at(); } st.mesh(mat({ glow: .3 }), g);
  return { g };
}

// ---------------------------------------------------------------- the saboteur: a hooded figure in dark blue, circuit seams that glow electric blue
const saboteurCloth = () => memo('sabCloth', () => tex(64, 64, (g) => {
  rect(g, 0, 0, 64, 64, '#2a3a66'); speckle(g, 0, 0, 64, 64, 200, .3, .1, 1);
  g.strokeStyle = '#8ae4ff'; g.lineWidth = 2.2; for (let i = 0; i < 8; i++) { g.beginPath(); let x = rnd() * 64, y = rnd() * 64; g.moveTo(x, y); for (let k = 0; k < 5; k++) { if (k % 2) x += rr(-14, 14); else y += rr(-14, 14); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 5; i++) blot(g, rnd() * 64, rnd() * 64, 8 + rnd() * 8, 0x2ab0ff, .5);
}, { cap: 64 }));
export function makeSaboteur(parent, v = 0) {
  const z = person({ skin: '#8fb2c8', hair: '#10142a', style: 'bald', top: '#ffffff', topTex: saboteurCloth(), pants: '#141a2c', shoes: '#0c0f1a', head: 1.2, build: 1.1, size: 1.22, lift: .34, moods: ['grit', 'shock'] }, parent);
  z.setMood(v % 2 ? 'shock' : 'grit'); z.kind = 'saboteur'; z.noCrowd = true;   // glowing additive parts: drawn as a plain rig, not by the crowd (there are never more than three)
  const H = z.H, hood = new Build().ink('#161c34');
  hood.at(0, .62 * H, -.16 * H).ball(.66 * H, .6 * H, .6 * H, 12, 8);                                          // the hood over the back and top of the head
  hood.at(0, .42 * H, -.45 * H, .55, 0, 0).tube(.3 * H, .02 * H, .8 * H, 8, 0);                                // its tail
  hood.mesh(mat({ map: saboteurCloth(), glow: .2, tint: '#9fb4ff' }), z.head, { crease: 60 });
  const mantle = new Build().ink('#161c34').loft([Build.ring(.2, .15, .5, 12, 0, -.01), Build.ring(.27, .2, .4, 12, 0, -.02), Build.ring(.3, .22, .3, 12, 0, -.02)], { cap: false });   // a mantle over the shoulders
  mantle.mesh(mat({ map: saboteurCloth(), glow: .2, tint: '#9fb4ff' }), z.torso, { crease: 60 });
  const rim = new Build().ink('#4ad0ff'); rim.at(0, .62 * H, .2 * H, .1).loft([Build.ring(.62 * H, .5 * H, 0, 14, 0, -.18 * H), Build.ring(.64 * H, .52 * H, .03 * H, 14, 0, -.18 * H)], { cap: false });
  rim.mesh(mat({ glow: 1.6, unlit: true, alpha: 'add' }), z.head);
  const pack = new Build().ink('#10142a'); bevel(pack, .24, .3, .12, 0, .26, -.17, .03); pack.ink('#4ad0ff').box(.2, .02, .02, 0, .3, -.235).box(.02, .2, .02, 0, .26, -.235); pack.mesh(mat({ glow: .8 }), z.torso);   // a battery pack on the back
  const gl = new Build().ink('#4ad0ff'); for (const s of [-1, 1]) gl.box(.05, .05, .05, s * .2, .5, .02); gl.mesh(mat({ glow: 1.5, unlit: true }), z.torso);   // shoulder studs
  return z;
}
