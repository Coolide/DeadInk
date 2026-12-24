// Round 6, the bosses package: the models of THE WARDEN (a riot-armoured guard) and THE HOUNDMASTER (a lean handler with a lantern and a whistle).
// They are `person()` bodies from the kit (so they go through the instanced, skinned crowd like every other zombie) with extra parts added to the joints: chamfered plates painted on one
// small atlas per boss, so each boss costs only a handful of draw calls. Nothing here is a bare rectangle: every plate is a chamfered hull (`bevel`), with rivets, hazard stripes, stencils.
// `dressWarden(z, helmet)` and `dressHoundmaster(z)` are called by `buildZombie` in actors.js. Parts that a pose has to move are groups with `userData.role` (found again by bossfx.js after the clone).
import { THREE, Build, mat, tex, rect, speckle, shade, blot, group, hex } from '../kit/ps2.js';
import { bevel } from './props.js';
// ---------------------------------------------------------------- paint: one 128 x 128 atlas per boss, 4 x 4 cells of 32 px
const CELL = 32, W = 128;
/** uv rectangle [u0, v0, u1, v1] of the cells (x, y, w, h) of the atlas (v counts up from the bottom), inset so nearest sampling never reads the neighbour */
const cell = (x, y, w = 1, h = 1, i = .8) => [(x * CELL + i) / W, 1 - ((y + h) * CELL - i) / W, ((x + w) * CELL - i) / W, 1 - (y * CELL + i) / W];
const line = (g, c, w, x0, y0, x1, y1) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const rivets = (g, x, y, w, h, c = 'rgba(20,24,34,.9)', hi = 'rgba(210,220,240,.7)') => { for (const [a, b] of [[x + 3, y + 3], [x + w - 3, y + 3], [x + 3, y + h - 3], [x + w - 3, y + h - 3]]) { rect(g, a - 1, b - 1, 3, 3, c); rect(g, a - 1, b - 1, 1.5, 1.5, hi); } };
let _warden, _hound, _wm, _hm;
function wardenAtlas() {
  return _warden ||= tex(W, W, (g) => {
    rect(g, 0, 0, W, W, '#20242e');
    // 0,0 steel: a blue-grey plate with a lit edge, scratches and rivets
    shade(g, 0, 0, 32, 32, '#7d879c', '#4a5266'); rect(g, 0, 0, 32, 2, 'rgba(235,242,255,.55)'); rect(g, 0, 30, 32, 2, 'rgba(10,12,20,.45)'); speckle(g, 0, 0, 32, 32, 90, .22, .1, 1.5);
    for (let i = 0; i < 6; i++) line(g, 'rgba(225,232,250,.35)', 1, 3 + i * 5, 4 + (i * 7) % 20, 10 + i * 5, 9 + (i * 7) % 20); rivets(g, 0, 0, 32, 32);
    // 1,0 dark armour: rubberised plate
    shade(g, 32, 0, 32, 32, '#343946', '#1c2028'); speckle(g, 32, 0, 32, 32, 70, .3, .08, 1.5); rect(g, 32, 0, 32, 1.5, 'rgba(150,165,200,.45)'); rivets(g, 32, 0, 32, 32, 'rgba(8,10,16,.9)', 'rgba(150,160,190,.5)');
    // 2,0 hazard stripes
    rect(g, 64, 0, 32, 32, '#17171b'); g.save(); g.beginPath(); g.rect(64, 0, 32, 32); g.clip(); for (let k = -40; k < 60; k += 12) { g.fillStyle = '#e8b81e'; g.beginPath(); g.moveTo(64 + k, 32); g.lineTo(64 + k + 6, 32); g.lineTo(64 + k + 38, 0); g.lineTo(64 + k + 32, 0); g.closePath(); g.fill(); } g.restore(); speckle(g, 64, 0, 32, 32, 60, .35, .08, 1.5);
    // 3,0 brass
    shade(g, 96, 0, 32, 32, '#d8a64a', '#7a5a22'); rect(g, 96, 0, 32, 2, 'rgba(255,240,190,.6)'); speckle(g, 96, 0, 32, 32, 40, .25, .15, 1);
    // 0,1 the badge: a gold star in a ring on navy
    rect(g, 0, 32, 32, 32, '#1a2038'); g.fillStyle = '#e2b640'; g.beginPath(); g.arc(16, 48, 13, 0, 6.3); g.fill(); g.fillStyle = '#1a2038'; g.beginPath(); g.arc(16, 48, 10.5, 0, 6.3); g.fill(); g.fillStyle = '#e2b640';
    g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4.2 : 9.5, a = -1.5708 + k * .6283; g.lineTo(16 + Math.cos(a) * r, 48 + Math.sin(a) * r); } g.closePath(); g.fill();
    // 1,1 leather strap
    shade(g, 32, 32, 32, 32, '#4a3426', '#2a1c14'); speckle(g, 32, 32, 32, 32, 60, .3, .1, 1.5); rect(g, 32, 47, 32, 2, 'rgba(0,0,0,.4)');
    // 2,1 to 3,2: the riot shield, 64 x 64
    shade(g, 64, 32, 64, 64, '#6b7894', '#3d4660'); rect(g, 64, 32, 64, 3, 'rgba(235,242,255,.5)'); rect(g, 64, 93, 64, 3, 'rgba(8,10,20,.5)'); rect(g, 64, 32, 3, 64, 'rgba(235,242,255,.3)'); rect(g, 125, 32, 3, 64, 'rgba(8,10,20,.4)');
    g.save(); g.beginPath(); g.rect(64, 32, 64, 64); g.clip(); for (const y0 of [36, 82]) { rect(g, 64, y0, 64, 8, '#17171b'); for (let k = -10; k < 70; k += 10) { g.fillStyle = '#e8b81e'; g.beginPath(); g.moveTo(64 + k, y0 + 8); g.lineTo(64 + k + 5, y0 + 8); g.lineTo(64 + k + 13, y0); g.lineTo(64 + k + 8, y0); g.closePath(); g.fill(); } } g.restore();
    // the view slit: dark glass with a lit streak
    g.fillStyle = '#0c1220'; g.beginPath(); g.moveTo(74, 48); g.lineTo(118, 48); g.lineTo(115, 58); g.lineTo(77, 58); g.closePath(); g.fill(); g.fillStyle = 'rgba(120,170,230,.35)'; g.beginPath(); g.moveTo(80, 48); g.lineTo(90, 48); g.lineTo(84, 58); g.lineTo(77, 58); g.closePath(); g.fill(); rect(g, 73, 47, 46, 1.5, 'rgba(235,242,255,.6)');
    g.font = '900 14px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#eef0f6'; g.fillText('WARDEN', 96, 70, 52); rect(g, 72, 62, 48, 1.5, 'rgba(240,244,255,.55)'); rect(g, 72, 77, 48, 1.5, 'rgba(240,244,255,.55)');
    for (let i = 0; i < 7; i++) blot(g, 66 + Math.random() * 60, 52 + Math.random() * 40, 3 + Math.random() * 6, Math.random() < .5 ? 0x10121c : 0xdde6ff, .35); for (let i = 0; i < 5; i++) { const x = 68 + Math.random() * 52, y = 50 + Math.random() * 40; line(g, 'rgba(235,242,255,.5)', 1, x, y, x + 6 + Math.random() * 8, y + (Math.random() - .5) * 8); }
    blot(g, 100, 86, 6, 0x6a0810, .5); blot(g, 82, 54, 5, 0x6a0810, .3); rivets(g, 64, 32, 64, 64); speckle(g, 64, 32, 64, 64, 160, .2, .08, 1.5);
    // 0,3 black rubber grip
    rect(g, 0, 96, 32, 32, '#14161c'); for (let y = 100; y < 128; y += 5) rect(g, 0, y, 32, 1.5, 'rgba(120,130,160,.28)'); speckle(g, 0, 96, 32, 32, 40, .3, .06, 1.5);
    // 1,3 baton steel: brushed
    shade(g, 32, 96, 32, 32, '#9aa4ba', '#566078'); for (let x = 2; x < 32; x += 4) rect(g, 32 + x, 96, 1, 32, 'rgba(255,255,255,.14)'); speckle(g, 32, 96, 32, 32, 40, .25, .1, 1.5);
  }, { cap: W, mip: false });
}
function houndAtlas() {
  return _hound ||= tex(W, W, (g) => {
    rect(g, 0, 0, W, W, '#2a2018');
    // 0,0 coat leather: dark brown, creased
    shade(g, 0, 0, 32, 32, '#5a4030', '#33241a'); for (let i = 0; i < 9; i++) line(g, 'rgba(15,8,4,.35)', 1.2, Math.random() * 32, Math.random() * 32, Math.random() * 32, Math.random() * 32); speckle(g, 0, 0, 32, 32, 90, .3, .1, 1.5); for (let i = 0; i < 4; i++) blot(g, Math.random() * 32, Math.random() * 32, 6, 0x120a06, .4);
    // 1,0 coat lining: dark red wool
    shade(g, 32, 0, 32, 32, '#6a2024', '#3a1014'); for (let x = 0; x < 32; x += 4) rect(g, 32 + x, 0, 1, 32, 'rgba(0,0,0,.22)'); speckle(g, 32, 0, 32, 32, 50, .25, .1, 1.5);
    // 2,0 brass
    shade(g, 64, 0, 32, 32, '#e0b050', '#80601e'); rect(g, 64, 0, 32, 2, 'rgba(255,244,200,.65)'); speckle(g, 64, 0, 32, 32, 40, .25, .15, 1);
    // 3,0 iron
    shade(g, 96, 0, 32, 32, '#6a6a72', '#2e2e36'); rect(g, 96, 0, 32, 2, 'rgba(220,225,240,.4)'); speckle(g, 96, 0, 32, 32, 70, .3, .1, 1.5);
    // 0,1 hat felt: dark, with a worn band
    shade(g, 0, 32, 32, 32, '#2e2a28', '#16120f'); speckle(g, 0, 32, 32, 32, 120, .3, .1, 1.5); rect(g, 0, 50, 32, 8, '#0c0a08'); rect(g, 0, 50, 32, 1, 'rgba(200,170,120,.4)');
    // 1,1 fur collar: grey and ragged
    rect(g, 32, 32, 32, 32, '#8a8680'); for (let i = 0; i < 160; i++) { const x = 32 + Math.random() * 32, y = 32 + Math.random() * 32; line(g, Math.random() < .5 ? 'rgba(30,26,22,.5)' : 'rgba(235,230,220,.45)', 1, x, y, x + (Math.random() - .5) * 3, y + 3 + Math.random() * 3); }
    // 2,1 boot leather
    shade(g, 64, 32, 32, 32, '#42301f', '#1e140c'); speckle(g, 64, 32, 32, 32, 80, .35, .1, 1.5); rect(g, 64, 46, 32, 2, 'rgba(0,0,0,.4)'); rect(g, 64, 32, 32, 1.5, 'rgba(210,170,120,.25)');
    // 3,1 canvas strap with studs
    shade(g, 96, 32, 32, 32, '#6c5a3c', '#3e3220'); for (let x = 4; x < 32; x += 8) { rect(g, 96 + x - 1.5, 46, 3, 3, '#d8b050'); rect(g, 96 + x - 1.5, 46, 1.5, 1.5, '#fff0b0'); } rect(g, 96, 32, 32, 1.5, 'rgba(0,0,0,.4)'); rect(g, 96, 62, 32, 1.5, 'rgba(0,0,0,.4)');
    // 0,2 lantern iron frame with soot
    rect(g, 0, 64, 32, 32, '#26262c'); speckle(g, 0, 64, 32, 32, 90, .4, .12, 1.5); rect(g, 0, 64, 32, 1.5, 'rgba(210,215,235,.3)');
    // 1,2 pale bone (knuckles, whistle bone, teeth of the collars)
    shade(g, 32, 64, 32, 32, '#e8e0cc', '#a89c80'); speckle(g, 32, 64, 32, 32, 40, .25, .1, 1);
  }, { cap: W, mip: false });
}
const wm = () => _wm ||= { steel: mat({ map: wardenAtlas(), env: .5 }), glow: mat({ glow: .55, unlit: true }) };
const hm = () => _hm ||= { leather: mat({ map: houndAtlas(), env: .12 }), glow: mat({ glow: .75, unlit: true }) };
// ---------------------------------------------------------------- the Warden
const R = (...c) => cell(...c);
const STEEL = R(0, 0), DARK = R(1, 0), HAZ = R(2, 0), BRASS = R(3, 0), BADGE = R(0, 1), STRAP = R(1, 1), SHIELD = R(2, 1, 2, 2), RUBBER = R(0, 3), BATON = R(1, 3);
/** a plate: a chamfered hull painted from one cell of the atlas, tinted by `ink` */
const plate = (b, reg, ink, w, h, d, x, y, z, c = .03) => { b.region(...reg).ink(ink); return bevel(b, w, h, d, x, y, z, c); };
function wardenArmour(z) {
  const M = wm(), s = z.H / .235, T = z.torso, W2 = 1.95;
  // ---- torso: chest plate with the badge, belly lames, back plate, gorget, belt, backpack with an aerial
  const t = new Build();
  plate(t, STEEL, '#e8ecf6', .74, .36, .1, 0, .28, .275, .04);
  plate(t, BADGE, '#ffffff', .15, .15, .02, 0, .32, .335, .01);
  plate(t, DARK, '#d8dce8', .54, .06, .07, 0, .08, .24, .02); plate(t, DARK, '#d8dce8', .50, .06, .07, 0, .015, .235, .02); plate(t, DARK, '#d8dce8', .44, .06, .07, 0, -.05, .23, .02);
  plate(t, STEEL, '#cfd6e6', .70, .40, .09, 0, .26, -.265, .04); plate(t, DARK, '#d8dce8', .46, .12, .07, 0, .02, -.24, .02);
  plate(t, HAZ, '#ffffff', .78, .045, .02, 0, .465, .292, .01);        // the stripe along the top of the chest plate
  t.region(...DARK).ink('#d8dce8').loft([Build.ring(.17, .14, .44, 10), Build.ring(.19, .16, .5, 10), Build.ring(.15, .12, .62, 10)]);   // gorget
  t.region(...STRAP).ink('#ffffff').loft([Build.ring(.335, .235, -.075, 12), Build.ring(.345, .245, -.01, 12), Build.ring(.335, .235, .04, 12)]);     // belt
  plate(t, BRASS, '#ffffff', .12, .08, .03, 0, -.02, .27, .012);        // buckle
  plate(t, DARK, '#d0d4e0', .38, .42, .2, 0, .2, -.4, .05); plate(t, STEEL, '#c8d0e0', .1, .34, .1, .15, .2, -.5, .02); plate(t, STEEL, '#c8d0e0', .1, .34, .1, -.15, .2, -.5, .02);
  t.region(...DARK).ink('#d0d4e0').beam([.14, .4, -.42], [.16, 1.0, -.44], .02, .02);
  t.mesh(M.steel, T, { crease: 55 });
  const g = new Build(); g.region(0, 0, 1, 1).ink('#ff3a20'); g.box(.06, .06, .03, .16, 1.0, -.44); g.mesh(M.glow, T);      // the aerial's red lamp
  // ---- pauldrons, vambraces, gauntlets, thighs, knees, shins, boots
  for (const [k, s2] of [['L', 1], ['R', -1]]) {
    const a = z.arm[k], p = new Build();
    p.at(s2 * .09, .05, 0).region(...STEEL).ink('#dfe4f2').ball(.22, .14, .21, 10, 5);
    p.at(0, 0, 0); plate(p, HAZ, '#ffffff', .30, .035, .3, s2 * .12, .18, 0, .015); plate(p, DARK, '#d0d4e0', .34, .04, .34, s2 * .12, .215, 0, .02);
    p.mesh(M.steel, a.sh, { crease: 60 });
    const v = new Build(); plate(v, STEEL, '#d8deee', .17, .22, .17, 0, -.13, 0, .035); plate(v, DARK, '#d0d4e0', .15, .09, .15, 0, .01, -.01, .025); plate(v, HAZ, '#ffffff', .175, .035, .175, 0, -.04, 0, .01); v.mesh(M.steel, a.el, { crease: 55 });
    const h = new Build(); plate(h, DARK, '#e0e4f0', .125, .12, .115, 0, -.04, 0, .025); h.mesh(M.steel, a.hand, { crease: 55 });
    const l = z.leg[k], q = new Build(); plate(q, STEEL, '#d4dae8', .2, .3, .2, 0, -.22, .01, .045); q.mesh(M.steel, l.hp, { crease: 55 });
    const n = new Build(); plate(n, STEEL, '#e0e4f0', .18, .13, .12, 0, .0, .085, .035); plate(n, HAZ, '#ffffff', .19, .03, .125, 0, -.07, .085, .01); plate(n, DARK, '#d0d4e0', .16, .3, .16, 0, -.24, .02, .035); n.mesh(M.steel, l.kn, { crease: 55 });
    const f = new Build(); plate(f, DARK, '#c8ccd8', .17, .11, .31, 0, -.0, .07, .035); f.mesh(M.steel, l.ft, { crease: 55 });
  }
  const gr = new Build(); plate(gr, DARK, '#d8dce8', .26, .17, .13, 0, -.13, .2, .035); plate(gr, DARK, '#d8dce8', .2, .16, .1, 0, -.13, -.17, .03); gr.mesh(M.steel, z.hips, { crease: 55 });   // groin and rear plate
}
/** the shield: a curved plate hung in front of the left side of the chest (a child of the torso, so the pose of the arm does not have to carry it) */
function wardenShield(z) {
  const M = wm(), G = group(z.torso, .37, .0, .5); G.userData.role = 'shield'; G.rotation.set(0, -.12, 0);
  const b = new Build(), Wd = .74, Ht = .86, n = 8, bulge = .1, P = (u, v) => [(u - .5) * Wd, (v - .5) * Ht, bulge * (1 - (2 * u - 1) ** 2)];
  b.region(...SHIELD).ink('#ffffff');
  for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n; b.quad(P(u0, 0), P(u1, 0), P(u1, 1), P(u0, 1), 1, 3, [u0, 0, u1, 1], .9); }   // (the region of the build maps these 0..1 slices onto the shield's cell)
  // the rim: a dark frame and the grip behind
  b.region(...DARK).ink('#c8ccd8'); for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n, a = P(u0, 1), c = P(u1, 1), d = P(u0, 0), e = P(u1, 0); b.beam([a[0], a[1] + .015, a[2] - .01], [c[0], c[1] + .015, c[2] - .01], .035, .05); b.beam([d[0], d[1] - .015, d[2] - .01], [e[0], e[1] - .015, e[2] - .01], .035, .05); }
  for (const u of [0, 1]) { const a = P(u, 0), c = P(u, 1); b.beam([a[0], a[1], a[2] - .01], [c[0], c[1], c[2] - .01], .04, .05); }
  b.region(...RUBBER).ink('#ffffff').beam([-.15, -.1, -.07], [.15, -.1, -.07], .035, .05).beam([0, -.35, -.05], [0, .12, -.05], .035, .045);   // the bars the hand holds
  b.mesh(M.steel, G, { crease: 70 });
  return G;
}
/** the baton: a heavy steel rod with a rubber grip, brass bands, a flanged head with studs, and a glowing strip that comes on when he powers up (a child of the right hand, along the forearm) */
function wardenBaton(z) {
  const M = wm(), G = group(z.arm.R.hand, 0, -.06, 0); G.userData.role = 'baton';
  // built along +y from the butt (y -.12) to the tip (y 1.36), then turned over so it runs from the fist along the forearm's line (-y of the hand)
  const b = new Build().at(0, 0, 0, 3.1416, 0, 0);
  b.region(...RUBBER).ink('#ffffff').tube(.036, .036, .32, 8, -.12);                                   // the grip in the fist
  b.region(...BATON).ink('#ffffff').tube(.04, .046, .52, 8, .2);                                        // the rod
  b.region(...BRASS).ink('#ffffff').tube(.056, .056, .035, 8, .24).tube(.056, .056, .035, 8, .62);     // bands
  b.region(...DARK).ink('#e0e4f0').tube(.07, .1, .07, 8, .72).tube(.1, .1, .26, 8, .79).tube(.1, .06, .07, 8, 1.05);   // the head, heavy and flanged
  b.region(...BRASS).ink('#ffffff').tube(.108, .108, .03, 8, .82).tube(.108, .108, .03, 8, 1.0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, c = Math.cos(a), s = Math.sin(a), c2 = Math.cos(a + .6), s2 = Math.sin(a + .6), cm = Math.cos(a + .3), sm = Math.sin(a + .3); b.region(...STEEL).ink('#ffffff').tri([c * .1, .89, s * .1], [c2 * .1, .89, s2 * .1], [cm * .19, .92, sm * .19]).tri([c * .1, .95, s * .1], [cm * .19, .92, sm * .19], [c2 * .1, .95, s2 * .1]); }
  b.mesh(M.steel, G, { crease: 50 });
  const gl = new Build().at(0, 0, 0, 3.1416, 0, 0); gl.region(0, 0, 1, 1).ink('#ff8a2a'); for (const [x, z2] of [[.05, 0], [-.05, 0], [0, .05], [0, -.05]]) gl.box(.014, .3, .014, x, .45, z2); gl.mesh(M.glow, G);   // the strip that comes on when he powers up
  return G;
}
/** the helmet: a big domed riot helm with a crest, a face guard with a red slit, cheek plates and a neck flare (a child of the head) */
function wardenHelmetParts(head, H) {
  const M = wm(), b = new Build(), r = (rx, rz, y, cz = 0) => Build.ring(rx * H, rz * H, y * H, 12, 0, cz * H);
  b.region(...DARK).ink('#e0e4f0').loft([r(.64, .68, .3, -.02), r(.84, .88, .55, -.04), r(.86, .9, .85, -.05), r(.74, .78, 1.12, -.05), r(.46, .5, 1.32, -.04), r(.12, .14, 1.4, -.04)], { cap: false });   // the dome
  b.region(...STEEL).ink('#ffffff').loft([r(.9, .94, .26, -.04), r(.93, .97, .34, -.05), r(.9, .94, .4, -.05)], { cap: false });                                                         // the rim round the brow
  b.region(...HAZ).ink('#ffffff').loft([r(.875, .915, .62, -.045), r(.885, .925, .7, -.05), r(.875, .915, .78, -.05)], { cap: false });                                                 // hazard band
  plate(b, STEEL, '#ffffff', .12 * H, .6 * H, 1.5 * H, 0, 1.3 * H, -.05 * H, .03 * H);                                                                                 // the crest, front to back
  plate(b, DARK, '#e8ecf6', 1.5 * H, .44 * H, .26 * H, 0, .5 * H, .9 * H, .06 * H);                                                                                                       // the face guard
  plate(b, DARK, '#d0d4e0', 1.1 * H, .34 * H, .34 * H, 0, .08 * H, .6 * H, .06 * H);                                                                                                      // chin guard
  for (const s2 of [-1, 1]) { plate(b, STEEL, '#ffffff', .26 * H, .62 * H, .68 * H, s2 * .86 * H, .5 * H, .22 * H, .05 * H); plate(b, DARK, '#d0d4e0', .1 * H, .5 * H, .16 * H, s2 * .72 * H, .46 * H, .66 * H, .03 * H); }
  plate(b, DARK, '#d8dce8', 1.5 * H, .45 * H, .3 * H, 0, .12 * H, -.78 * H, .06 * H); plate(b, STEEL, '#ffffff', 1.3 * H, .3 * H, .26 * H, 0, .04 * H, -.9 * H, .05 * H);                     // neck flare behind
  b.region(...RUBBER).ink('#ffffff'); for (let i = -2; i <= 2; i++) b.box(.06 * H, .3 * H, .03 * H, i * .26 * H, .08 * H, .78 * H);                                                           // vents on the chin guard
  b.mesh(M.steel, head, { crease: 55 });
  const g = new Build(); g.region(0, 0, 1, 1).ink('#ff2a18').box(1.25 * H, .13 * H, .1 * H, 0, .54 * H, 1.08 * H).box(.16 * H, .13 * H, .1 * H, 0, .67 * H, 1.08 * H); g.mesh(M.glow, head);     // the visor slit
}
const wardenHelmet = (z) => wardenHelmetParts(z.head, z.H);
/** the helmet as a loose prop (bossfx.js flies it off when it breaks): a group whose origin is the middle of the dome, in person units (the rig's scale goes on the group) */
export function makeHelmetProp() { const g = new THREE.Group(), pivot = new THREE.Group(); pivot.position.y = -.62 * .235; wardenHelmetParts(pivot, .235); g.add(pivot); return g; }
/** the face of a Warden whose helmet is gone: the straps still hang from the rim, the dents are on the skull */
function wardenBare(z) {
  const M = wm(), H = z.H, b = new Build();
  for (const s2 of [-1, 1]) { b.region(...STRAP).ink('#ffffff').beam([s2 * .5 * H, .9 * H, 0], [s2 * .62 * H, .2 * H, .3 * H], .05 * H, .03 * H).beam([s2 * .62 * H, .2 * H, .3 * H], [s2 * .2 * H, -.05 * H, .52 * H], .05 * H, .03 * H); }
  plate(b, DARK, '#e0e4f0', 1.5 * H, .45 * H, .3 * H, 0, .12 * H, -.78 * H, .06 * H);
  b.mesh(M.steel, z.head, { crease: 55 });
}
export function dressWarden(z, helmet = true) {
  wardenArmour(z); wardenShield(z); wardenBaton(z);
  if (helmet) wardenHelmet(z); else wardenBare(z);
}
// ---------------------------------------------------------------- the Houndmaster
const COAT = R(0, 0), LINING = R(1, 0), HBRASS = R(2, 0), IRON = R(3, 0), FELT = R(0, 1), FUR = R(1, 1), BOOT = R(2, 1), STUD = R(3, 1), FRAME = R(0, 2), BONE = R(1, 2);
function houndCoat(z) {
  const M = hm(), T = z.torso, b = new Build(), n = 12, r = (rx, rz, y) => Build.ring(rx, rz, y, n);
  // the long coat: from the hem up to the waist, open at the front over the legs, with a red lining
  b.region(...COAT).ink('#ffffff').loft([r(.4, .3, -.78), r(.37, .28, -.52), r(.31, .24, -.22), r(.2, .15, .06), r(.18, .14, .1)], { cap: false, skip: (i, j) => j === 5 || j === 6 });
  b.mesh(M.leather, z.hips, { crease: 45 });
  // the front panels of the coat fall on both sides of the legs, and the lining shows in the gap
  const f = new Build(); f.region(...LINING).ink('#ffffff').quad([-.06, -.74, .26], [.06, -.74, .26], [.07, .05, .17], [-.07, .05, .17], 1, 2);
  f.region(...COAT).ink('#ffffff').quad([-.38, -.76, .06], [-.1, -.76, .27], [-.1, .06, .19], [-.17, .06, .09], 1, 3).quad([.1, -.76, .27], [.38, -.76, .06], [.17, .06, .09], [.1, .06, .19], 1, 3);
  f.mesh(M.leather, z.hips, { crease: 45 });
  // collar, shoulder straps, the bandolier of hound collars, a satchel, a belt
  const t = new Build(); t.region(...FUR).ink('#ffffff').loft([Build.ring(.15, .12, .42, 10), Build.ring(.2, .17, .52, 10), Build.ring(.25, .2, .68, 10)], { cap: false });
  t.region(...STUD).ink('#ffffff').beam([.15, .44, .115], [-.16, -.02, .12], .06, .03).beam([-.15, .44, .115], [.16, -.02, .12], .06, .03);
  for (let i = 0; i < 5; i++) { const k = i / 4, x = .15 - .31 * k, y = .44 - .46 * k; t.region(...IRON).ink('#ffffff').at(x, y, .14, 0, 0, .8).tube(.05, .05, .03, 8); t.at(0, 0, 0).region(...HBRASS).ink('#ffffff').box(.02, .05, .02, x, y + .02, .15); }
  t.at(0, 0, 0).region(...STUD).ink('#ffffff').loft([Build.ring(.2, .15, -.08, 10), Build.ring(.205, .155, -.02, 10)]);
  t.region(...HBRASS).ink('#ffffff').box(.06, .05, .02, 0, -.05, .16);
  t.region(...BOOT).ink('#ffffff').box(.2, .18, .09, -.22, -.05, -.05).region(...HBRASS).box(.05, .04, .02, -.22, -.0, .0);
  t.mesh(M.leather, T, { crease: 50 });
  for (const [k, s2] of [['L', 1], ['R', -1]]) {
    const a = z.arm[k], p = new Build(); p.region(...COAT).ink('#ffffff').ball(.1, .06, .1, 8, 4); p.region(...HBRASS).ink('#ffffff').box(.14, .015, .09, s2 * .01, .075, 0); p.mesh(M.leather, a.sh, { crease: 60 });
    const c = new Build(); c.region(...COAT).ink('#ffffff').loft([Build.ring(.08, .08, -.26, 8), Build.ring(.075, .075, -.12, 8), Build.ring(.1, .1, .0, 8)], { cap: false }); c.region(...BOOT).loft([Build.ring(.07, .07, -.24, 8), Build.ring(.08, .08, -.18, 8)]); c.mesh(M.leather, a.el, { crease: 55 });
    const l = z.leg[k], q = new Build(); q.region(...BOOT).ink('#ffffff').loft([Build.ring(.075, .08, -.41, 8), Build.ring(.082, .088, -.2, 8), Build.ring(.1, .1, .0, 8)], { cap: false }); q.mesh(M.leather, l.kn, { crease: 50 });
    const f2 = new Build(); f2.region(...BOOT).ink('#ffffff').box(.1, .08, .27, 0, -.01, .06); f2.mesh(M.leather, l.ft, { crease: 50 });
  }
}
function houndHat(z) {
  const M = hm(), H = z.H, b = new Build(), r = (rx, rz, y, cz = 0) => Build.ring(rx * H, rz * H, y * H, 12, 0, cz * H);
  b.region(...FELT).ink('#ffffff').loft([r(.64, .68, .72, -.02), r(.56, .6, .86, -.03), r(.54, .58, 1.4, -.03), r(.46, .5, 1.5, -.03), r(.08, .08, 1.56, -.03)]);          // the crown, with a dent
  b.region(...FELT).ink('#ffffff').loft([r(1.45, 1.5, .74), r(1.5, 1.55, .78), r(1.46, 1.5, .9), r(.6, .64, .84)]);                                                   // the brim, turned up at the edge
  b.region(...STUD).ink('#ffffff').loft([r(.585, .625, .9, -.03), r(.595, .635, 1.0, -.03), r(.585, .625, 1.08, -.03)], { cap: false });
  b.region(...HBRASS).ink('#ffffff').box(.14 * H, .12 * H, .04 * H, 0, .98 * H, .66 * H);
  b.mesh(M.leather, z.head, { crease: 55 });
  // the whistle on its cord: brass, with a chain to the coat
  const w = new Build(); w.region(...HBRASS).ink('#ffffff').at(0, .17 * H, .5 * H, 1.5708, 0, 0).tube(.032, .036, .1, 8, 0).tube(.05, .05, .035, 8, .07); w.at(0, 0, 0).region(...IRON).beam([.02, .15 * H, .5 * H], [.12, -.3, .12], .012, .012); w.mesh(M.leather, z.head, { crease: 60 });
}
function houndLantern(z) {
  const M = hm(), G = group(z.arm.L.hand, 0, -.05, 0); G.userData.role = 'lantern';
  const b = new Build(); b.region(...IRON).ink('#ffffff').beam([0, 0, 0], [0, -.14, 0], .014, .014);                             // the chain
  const y0 = -.46, y1 = -.2, cx = .08; b.region(...FRAME).ink('#ffffff'); b.at(0, y0 - .02, 0).loft([Build.ring(cx * 1.05, cx * 1.05, 0, 8), Build.ring(cx * 1.1, cx * 1.1, .04, 8)]);
  for (const [x, z2] of [[cx, cx], [-cx, cx], [cx, -cx], [-cx, -cx]]) b.at(0, 0, 0).beam([x, y0, z2], [x * .86, y1, z2 * .86], .018, .018);
  b.at(0, 0, 0).region(...IRON).ink('#ffffff').loft([Build.ring(cx * .95, cx * .95, y1, 8), Build.ring(cx * .6, cx * .6, y1 + .06, 8), Build.ring(cx * .15, cx * .15, y1 + .1, 8)]);
  b.region(...HBRASS).ink('#ffffff').at(0, 0, 0).tube(.02, .02, .05, 6, y1 + .1);
  b.mesh(M.leather, G, { crease: 50 });
  const core = new Build(); core.ink('#ffb347').at(0, (y0 + y1) / 2 - .02, 0).ball(.08, .1, .08, 8, 5); core.ink('#fff0b8').at(0, (y0 + y1) / 2 - .02, 0).ball(.04, .06, .04, 6, 4);
  core.mesh(M.glow, G);
  return G;
}
function houndChain(z) {
  const M = hm(), G = group(z.arm.R.hand, 0, -.05, 0); G.userData.role = 'chain';
  const b = new Build(); b.region(...IRON).ink('#ffffff');
  for (let i = 0; i < 9; i++) { b.at(0, -.04 - i * .075, 0, 0, i % 2 ? 1.5708 : 0, 0); b.box(.05, .08, .018); b.box(.012, .08, .05, .02, 0, 0); b.box(.012, .08, .05, -.02, 0, 0); }
  b.at(0, -.74, 0).region(...STUD).tube(.07, .07, .05, 8, -.03); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; b.at(Math.cos(a) * .075, -.74, Math.sin(a) * .075, 0, -a, -1.5708).region(...BONE).tube(.02, .004, .05, 5, 0); }
  b.mesh(M.leather, G, { crease: 40 });
  return G;
}
export function dressHoundmaster(z) {
  houndCoat(z); houndHat(z); houndLantern(z); houndChain(z);
}
/** called by buildZombie for the boss looks (null for every other kind) */
export const BOSS_ART = { warden: (z) => dressWarden(z, true), wardenbare: (z) => dressWarden(z, false), houndmaster: dressHoundmaster };
