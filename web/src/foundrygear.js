// Hardware of zone 6 on top of the base models in foundry.js: the channel's stone rim and grating, the steel ring round the casting pit, the slag pots' yokes and crusts,
// the ladle's lifting chains, chain hoists over the lanes. All of it goes into the merged baked meshes (zoneart.Stat) with the materials the zone already uses: no new draw call.
import * as A from './zoneart.js';
import { prism } from './dress.js';
const { bmat, cbox, pipe, lathe } = A;
const PLAIN = () => bmat(null), TAU = Math.PI * 2;   // things that glow use a bright vertex colour (ink x 2.6) on the plain material: a glow material of their own would cost a draw call per chunk

/** the channel from the west gate to the pit: a rim of stone on both sides, grating across it, and the same on the branches from each furnace mouth */
export function channel(S, CH, MOUTH_X) {
  S.at(CH.x0, 0, CH.z, 0); const pl = S.b(PLAIN());
  const L = CH.x1 - CH.x0, rim = (x0, z0, x1, z1) => { const L2 = Math.hypot(x1 - x0, z1 - z0); S.at((x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0)); cbox(S.b(PLAIN()).ink('#7a6a60'), L2, .09, .14, 0, .045, 0, { c: .025 }); cbox(S.b(PLAIN()).ink('#4a3a38'), L2 - .1, .02, .06, 0, .1, 0, { c: .004 }); };
  for (const s of [-1, 1]) rim(CH.x0, CH.z + s * .47, CH.x1, CH.z + s * .47);
  for (const x of MOUTH_X) for (const s of [-1, 1]) for (const o of [-.27, .27]) rim(x + o, s * 2.2, x + o, s * .35);
  // grating: bars across the glow, a thicker one every fifth, and a plate where the hero will most often cross
  for (let x = CH.x0 + .3; x < CH.x1 - .1; x += .45) { const k = Math.round((x - CH.x0) / .45) % 5 === 0; S.at(x, 0, CH.z, 0); cbox(S.b(PLAIN()).ink(k ? '#3a3640' : '#1c1820'), k ? .1 : .055, .05, .86, 0, .075, 0, { c: .008 }); }
  for (const x of MOUTH_X) for (const s of [-1, 1]) for (let z = .6; z < 2.1; z += .45) { S.at(x, 0, s * z, 0); cbox(S.b(PLAIN()).ink('#1c1820'), .5, .05, .055, 0, .075, 0, { c: .008 }); }
  S.at(); void pl; void L;
}
/** the steel ring round the casting pit: a low rim with bolts and a yellow lip, four stout stops, grating plates over the drain at each quarter */
export function pitRing(S, cx, cz = 0, r = 2.62) {
  S.at(cx, 0, cz, 0); const st = S.b(PLAIN(), 50), pl = S.b(PLAIN());
  lathe(st.ink('#4a4654'), [[r - .22, 0], [r + .22, 0], [r + .16, .1], [r - .22, .1], [r - .22, 0]], 28);
  lathe(S.b(PLAIN(), 50).ink('#e0a41e'), [[r - .22, .1], [r - .17, .1], [r - .17, .13], [r - .22, .13], [r - .22, .1]], 28);
  pl.ink('#8a8696'); for (let k = 0; k < 24; k++) { const a = k * TAU / 24; pl.box(.07, .04, .07, Math.cos(a) * (r + .04), .12, Math.sin(a) * (r + .04)); }
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + Math.PI / 4; S.at(cx + Math.cos(a) * (r + .5), 0, cz + Math.sin(a) * (r + .5), -a); cbox(S.b(PLAIN()).ink('#c8302a'), .4, .22, .34, 0, .11, 0, { c: .04 }); cbox(S.b(PLAIN()).ink('#e0a41e'), .42, .04, .36, 0, .24, 0, { c: .01 }); }
  S.at();
}
export function slagpotGear(S, p) {
  S.at(p.x, 0, p.z, 0); const pl = S.b(PLAIN()), st = S.b(PLAIN(), 50), gl = S.b(PLAIN());
  // the yoke: two uprights with trunnion pins through the pot, a bail over the top, a hook ring
  pl.ink('#46404a'); for (const sx of [-1, 1]) { cbox(pl, .1, .8, .14, sx * .82, .75, 0, { c: .02 }); pipe(st.ink('#6a6674'), [sx * .62, .78, 0], [sx * .88, .78, 0], .07, 8); }
  pipe(st.ink('#6a6674'), [-.82, 1.12, 0], [-.4, 1.38, 0], .04, 6); pipe(st, [-.4, 1.38, 0], [.4, 1.38, 0], .04, 6); pipe(st, [.4, 1.38, 0], [.82, 1.12, 0], .04, 6);
  lathe(st.ink('#8a8696'), [[.1, 1.38], [.14, 1.38], [.14, 1.45], [.1, 1.45], [.1, 1.38]], 8, 0, 0);
  // the crust: a glowing skin on the top of the pot with a dark scab round the rim, and three drips that ran down the side
  lathe(gl.ink('#ff6a1c', 1.5), [[.72, 1.012], [.0, 1.012]], 14); lathe(S.b(PLAIN(), 50).ink('#2a2428'), [[.88, 1.008], [.7, 1.008]], 14);
  for (const a of [.5, 2.4, 4.1]) { const x = Math.cos(a) * .86, z = Math.sin(a) * .86; gl.ink('#ff6a20', 1.5); cbox(gl, .06, .34, .06, x, .84, z, { c: .01 }); gl.ink('#ff8a28', 1.5); cbox(gl, .08, .06, .08, x, .65, z, { c: .01 }); }
  S.at();
}
export function ladleGear(S, p) {
  S.at(p.x, 0, p.z, 0); const pl = S.b(PLAIN()), st = S.b(PLAIN(), 50), gl = S.b(PLAIN());
  // a glowing skin in the mouth of the ladle, and a drip hanging from the spout
  lathe(gl.ink('#ff8a28', 1.5), [[.92, 2.43], [.0, 2.43]], 16); gl.ink('#ff6a20', 1.5); cbox(gl, .08, .5, .08, 1.5, 2.0, 0, { c: .01 }); cbox(gl, .1, .08, .1, 1.5, 1.72, 0, { c: .01 });
  // lifting chains from the two lugs up to the hook block: links as short bars set at right angles
  for (const s of [-1, 1]) { for (let k = 0; k < 8; k++) { const t = k / 8, x = 0, y = 1.82 + (4.12 - 1.82) * t, z = s * (1.35 - 1.15 * t); pl.ink('#4a4854'); pl.box(.05, .12, .05, x, y, z); pl.ink('#6a6674'); pl.box(.12, .05, .05, x, y + .06, z); } }
  for (let k = 0; k < 14; k++) { pl.ink(k % 2 ? '#4a4854' : '#6a6674'); k % 2 ? pl.box(.05, .14, .05, 0, 4.5 + k * .2, 0) : pl.box(.14, .05, .05, 0, 4.5 + k * .2, 0); }                   // the hoist rope up to the trolley, drawn as chain
  // stand: four braces from the base to the rim, bolts round the foot, a set of steps
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + .78; pipe(st.ink('#46404a'), [Math.cos(a) * 1.3, .42, Math.sin(a) * 1.3], [Math.cos(a) * 1.0, 1.05, Math.sin(a) * 1.0], .06, 6); }
  pl.ink('#8a8696'); for (let k = 0; k < 20; k++) { const a = k * TAU / 20; pl.box(.07, .05, .07, Math.cos(a) * 1.3, .47, Math.sin(a) * 1.3); }
  S.at();
}
/** chain hoists on the pipe racks over the north and south lanes: a trolley, a block and a hook hanging at head height of a tall man */
export function hoists(S, rows) {
  for (const [x, z] of rows) {
    S.at(x, 0, z, 0); const pl = S.b(PLAIN()), st = S.b(PLAIN(), 50);
    cbox(pl.ink('#d8a020'), .4, .34, .3, 0, 3.55, 0, { c: .04 }); pl.ink('#3a3844'); pl.box(.9, .1, .12, 0, 3.8, 0);
    for (let k = 0; k < 6; k++) { pl.ink(k % 2 ? '#4a4854' : '#6a6674'); k % 2 ? pl.box(.04, .12, .04, 0, 3.3 - k * .1, 0) : pl.box(.12, .04, .04, 0, 3.3 - k * .1, 0); }
    lathe(st.ink('#8a8696'), [[.0, 2.62], [.1, 2.64], [.1, 2.78], [.0, 2.8]], 8); pipe(st.ink('#c8302a'), [0, 2.62, 0], [0, 2.5, 0], .05, 6);
    S.at();
  }
}
void prism;
