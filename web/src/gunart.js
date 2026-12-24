// The models of the three round 6 guns (ids 8 to 10) and the small painted sheet they share. Owner: the guns work package.
// actors.js `makeGun` hands each builder five Builds (metal, plastic, wood, glow, paint); barrel along +z, the grip at the origin, y up. The hero's left hand takes the gun at z about .4,
// so every gun has something to hold there (a vertical grip or the forend). Chamfered boxes (`bevel`), lofted tubes and a few painted decals, like the police car recipe of the PS2 kit.
import { tex, rect, speckle, shade, rnd, words } from '../kit/ps2.js';
import { bevel } from './props.js';

// ---------------------------------------------------------------- the sheet: 128 x 176 painted texels, nearest filtered, cells of 64 x 32 and label strips of 64 x 16
const SW = 128, SH = 176;
const cell = (x, y, w, h, i = .6) => [(x + i) / SW, 1 - (y + h - i) / SH, (x + w - i) / SW, 1 - (y + i) / SH];   // uv rectangle of a canvas rectangle (v counts up), inset so nearest sampling never reads a neighbour
export const CELL = {
  teal: cell(0, 0, 64, 32), steel: cell(64, 0, 64, 32), brass: cell(0, 32, 64, 32), hazard: cell(64, 32, 64, 32), olive: cell(0, 64, 64, 32), wood: cell(64, 64, 64, 32),
  red: cell(0, 96, 64, 32), black: cell(64, 96, 64, 32), white: cell(0, 128, 16, 16, 2), lbTS: cell(0, 144, 64, 16, .3), lbLS: cell(64, 144, 64, 16, .3), lbTH: cell(0, 160, 64, 16, .3), lbPica: cell(64, 160, 64, 16, .3),
};
let _sheet = null;
export function sheet() {
  return _sheet ||= tex(SW, SH, (g) => {
    const rivets = (x, y, w, xs, ys) => { for (const a of xs) for (const b of ys) { rect(g, x + a, y + b, 2, 2, 'rgba(255,255,255,.35)'); rect(g, x + a + 1, y + b + 1, 1, 1, 'rgba(0,0,0,.45)'); } };
    const chips = (x, y, w, h, n, c) => { for (let k = 0; k < n; k++) rect(g, x + rnd() * (w - 3), y + rnd() * (h - 2), 1 + rnd() * 3, 1, c); };
    // teal enamel: the Typesetter's housing, a panel seam, rivets, chipped edges showing steel
    rect(g, 0, 0, 64, 32, '#1f6e7e'); shade(g, 0, 0, 64, 32, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.3)'); rect(g, 0, 15, 64, 1, 'rgba(0,0,0,.4)'); rect(g, 0, 16, 64, 1, 'rgba(255,255,255,.14)');
    rivets(0, 0, 64, [4, 20, 36, 56], [3, 26]); speckle(g, 0, 0, 64, 32, 130, .32, .1, 1); chips(0, 0, 64, 32, 14, '#b4bfca'); rect(g, 0, 0, 64, 1, 'rgba(255,255,255,.25)');
    // brushed steel
    rect(g, 64, 0, 64, 32, '#6a7082'); for (let y = 0; y < 32; y += 2) rect(g, 64, y, 64, 1, y % 4 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.14)'); speckle(g, 64, 0, 64, 32, 90, .3, .16, 1); chips(64, 0, 64, 32, 8, '#c8d0dc');
    // brass with a green patina in the corners
    rect(g, 0, 32, 64, 32, '#c9a04a'); shade(g, 0, 32, 64, 32, 'rgba(255,240,170,.35)', 'rgba(70,40,0,.4)'); speckle(g, 0, 32, 64, 32, 110, .3, .2, 1); for (let k = 0; k < 8; k++) rect(g, rnd() * 60, 32 + rnd() * 30, 2 + rnd() * 3, 1, 'rgba(70,120,90,.4)');
    // hazard stripes
    rect(g, 64, 32, 64, 32, '#17141c'); g.fillStyle = '#e8b82a'; for (let k = -3; k < 9; k++) { g.beginPath(); g.moveTo(64 + k * 11, 64); g.lineTo(64 + k * 11 + 6, 64); g.lineTo(64 + k * 11 + 6 + 32, 32); g.lineTo(64 + k * 11 + 32, 32); g.fill(); } speckle(g, 64, 32, 64, 32, 70, .35, .1, 1);
    // olive drab, with the weave of painted canvas and worn corners
    rect(g, 0, 64, 64, 32, '#4c5636'); for (let y = 0; y < 32; y += 2) for (let x = (y / 2) % 2 * 2; x < 64; x += 4) rect(g, x, 64 + y, 2, 2, 'rgba(255,255,255,.06)'); shade(g, 0, 64, 64, 32, 'rgba(255,255,255,.12)', 'rgba(0,0,0,.26)'); speckle(g, 0, 64, 64, 32, 130, .3, .12, 1); chips(0, 64, 64, 32, 14, '#9aa27c');
    // walnut with grain
    rect(g, 64, 64, 64, 32, '#6e4628'); for (let k = 0; k < 14; k++) { const y = 64 + rnd() * 32; g.strokeStyle = `rgba(30,14,6,${.2 + rnd() * .25})`; g.lineWidth = 1; g.beginPath(); g.moveTo(64, y); g.bezierCurveTo(88, y + rnd() * 5 - 2, 104, y + rnd() * 5 - 2, 128, y + rnd() * 4 - 2); g.stroke(); } shade(g, 64, 64, 64, 32, 'rgba(255,220,170,.18)', 'rgba(0,0,0,.25)');
    // red enamel and black rubber
    rect(g, 0, 96, 64, 32, '#a4281e'); shade(g, 0, 96, 64, 32, 'rgba(255,255,255,.18)', 'rgba(0,0,0,.3)'); speckle(g, 0, 96, 64, 32, 120, .3, .1, 1); chips(0, 96, 64, 32, 12, '#d8d0c0');
    rect(g, 64, 96, 64, 32, '#1a1820'); speckle(g, 64, 96, 64, 32, 200, .3, .22, 1); rect(g, 64, 96, 64, 1, 'rgba(255,255,255,.12)');
    rect(g, 0, 128, 16, 16, '#ffffff');
    // label strips: stencilled names on dark plates with a bright edge
    const strip = (x, y, bg, fg, text, edge) => { rect(g, x, y, 64, 16, bg); rect(g, x, y, 64, 1, edge); rect(g, x, y + 15, 64, 1, edge); words(g, text, x + 32, y + 8.5, 11, fg, { max: 58 }); speckle(g, x, y, 64, 16, 40, .3, .1, 1); };
    strip(0, 144, '#10242a', '#e8c35a', 'TYPESETTER', '#6a5a2a'); strip(64, 144, '#20261a', '#f0d070', 'LONGSHOT', '#8a7a3a'); strip(0, 160, '#141418', '#ff9a30', 'THUMPER', '#7a4a18'); strip(64, 160, '#10242a', '#cfd6e2', '12 PT LEAD', '#50606a');
  }, { cap: SH });
}
// ---------------------------------------------------------------- shared small helpers
const tubeZ = (b, rBack, rFront, len, z, y = 0, x = 0, n = 12) => b.at(x, y, z, Math.PI / 2, 0, 0).tube(rBack, rFront, len, n, -len / 2).at();   // a tube along z centred at z
const tubeX = (b, r, len, x, y, z, n = 10) => b.at(x, y, z, 0, 0, Math.PI / 2).tube(r, r, len, n, -len / 2).at();                              // a tube along x
const label = (b, name, hw, y, z, w, h) => { b.region(...CELL[name]).ink('#ffffff'); for (const s of [1, -1]) b.box(.002, h, w, s * (hw + .003), y, z, { faces: s > 0 ? 'r' : 'l' }); };   // a stencilled plate on both sides
const fit = (b, name, ink = '#ffffff') => b.region(...CELL[name]).ink(ink);
const guardZ = (b, y, z0, z1, w = .014, t = .008) => { b.box(w, t, z1 - z0, 0, y - .034, (z0 + z1) / 2).box(w, .036, t, 0, y - .017, z0).box(w, .036, t, 0, y - .017, z1); };   // trigger guard loop

// ---------------------------------------------------------------- TYPESETTER: a pneumatic type-metal staple gun. Black ram cylinder with brass caps and a hose at the back, a teal housing, a brass-railed
// composing stick of grey lead slugs on top (the bright strip you see from above), platen knobs on both sides like a typewriter, a hazard band and a foregrip for the left hand.
function typesetter(B) {
  const { metal: m, plastic: p, glow: gl, paint: t } = B;
  // ram cylinder at the back, black, with brass caps and bands
  fit(t, 'black'); tubeZ(t, .054, .054, .3, -.12, .105);
  fit(t, 'brass'); tubeZ(t, .058, .058, .03, -.275, .105); tubeZ(t, .058, .058, .022, -.19, .105); tubeZ(t, .058, .058, .022, -.045, .105);
  m.ink('#e8d8a0').box(.02, .02, .016, 0, .105, -.292);                                                                       // the air inlet
  // the teal housing, chamfered, with its seam
  fit(t, 'teal'); bevel(t, .092, .15, .43, 0, .098, .2, .014);
  fit(t, 'hazard'); bevel(t, .104, .154, .05, 0, .098, .33, .008);                                                            // hazard band round the front of the housing
  label(t, 'lbTS', .046, .115, .15, .21, .03);                                                                                 // TYPESETTER stencilled on both sides
  // the composing stick: two brass rails and a row of lead slugs
  fit(t, 'brass'); t.box(.012, .02, .46, .036, .184, .21).box(.012, .02, .46, -.036, .184, .21).box(.084, .016, .012, 0, .184, -.015).box(.084, .016, .012, 0, .184, .435);
  for (let i = 0; i < 14; i++) { m.ink(i % 2 ? '#8e95a3' : '#b6bcc8').box(.052, .026, .022, 0, .19, -.0 + i * .03); m.ink('#d6dae2').box(.04, .004, .016, 0, .205, .0 + i * .03); }   // slugs and their bright letter faces
  m.ink('#1a1a22').box(.06, .012, .006, 0, .196, .445);                                                                       // the slot the next slug is pushed from
  // platen knobs
  for (const s of [1, -1]) { fit(t, 'brass'); tubeX(t, .03, .016, s * .068, .12, .02, 10); m.ink('#2a2a32'); tubeX(m, .012, .02, s * .076, .12, .02, 8); }
  // nose: a squat steel block, a slot and the driver guide
  fit(t, 'steel'); bevel(t, .062, .105, .17, 0, .095, .485, .01); tubeZ(t, .016, .014, .1, .6, .062, 0, 8);
  m.ink('#0a0a10').box(.034, .022, .01, 0, .098, .572).box(.016, .016, .01, 0, .062, .652);
  m.ink('#e8d8a0').box(.07, .008, .02, 0, .15, .5);                                                                          // a bright sight line along the nose
  // foregrip, pistol grip and trigger, in black rubber with a yellow ring
  fit(t, 'black'); bevel(t, .048, .14, .056, 0, -.03, .36, .008);
  p.ink('#e8b82a').box(.052, .012, .06, 0, .03, .36);
  fit(t, 'black'); t.at(0, -.03, -.02, -.22, 0, 0); bevel(t, .048, .16, .066, 0, 0, 0, .008); t.at();
  p.ink('#e8b82a').at(0, .045, -.012, -.22, 0, 0).box(.052, .012, .07).at();
  guardZ(p.ink('#14141c'), .02, -.07, .04); p.box(.008, .028, .008, 0, .004, -.03);
  // the air hose from the inlet, hanging in a curve behind the hero's elbow
  for (let i = 0; i < 7; i++) { const a = i / 6, y = .105 - Math.sin(a * 1.9) * .15 - a * .02, z = -.3 - Math.sin(a * 1.2) * .12; p.ink(i % 3 === 2 ? '#e8b82a' : '#16161c').at(0, y, z, 0.5 * a, 0, 0).box(.03, .03, .06).at(); }
  gl.ink('#ffb030').box(.014, .014, .014, .0, .176, .46).ink('#6dff9a').box(.012, .012, .012, .047, .14, .0);                    // two small lamps: loaded, air ready
}
// ---------------------------------------------------------------- LONGSHOT: a bolt-action sniper, 1.5 m long. Olive stock and forend, a long fluted barrel with a brass muzzle brake, a big black scope with a gold lens, a brass-knobbed bolt.
function longshot(B) {
  const { metal: m, plastic: p, wood: w, glow: gl, paint: t } = B;
  // stock: olive painted, a cheek riser, a rubber butt pad, a stencil
  fit(t, 'olive'); t.at(0, .018, -.36, .06, 0, 0); bevel(t, .052, .12, .44, 0, 0, 0, .014); t.at(); bevel(t, .042, .05, .2, 0, .106, -.3, .01);
  label(t, 'lbLS', .026, .03, -.34, .2, .045);
  fit(t, 'black'); bevel(t, .056, .16, .03, 0, .0, -.585, .008);
  // receiver and top rail
  fit(t, 'steel'); bevel(t, .06, .098, .44, 0, .086, .06, .012); t.box(.032, .012, .44, 0, .142, .06);
  m.ink('#0a0a10').box(.062, .03, .07, 0, .1, .1);                                                                            // ejection port
  // barrel: a fluted sleeve, a thin barrel, brass bands and the muzzle brake
  tubeZ(m.ink('#2a2e3a'), .026, .026, .34, .46, .088, 0, 12); tubeZ(m.ink('#3a3e4c'), .017, .017, .52, .74, .088, 0, 10);
  fit(t, 'brass'); tubeZ(t, .029, .029, .024, .34, .088); tubeZ(t, .029, .029, .024, .62, .088); tubeZ(t, .034, .034, .1, 1.02, .088, 0, 12);
  m.ink('#0a0a10'); for (const z of [.995, 1.03, 1.065]) m.box(.07, .01, .012, 0, .088, z).box(.01, .07, .012, 0, .088, z);          // brake slots
  m.ink('#5a5e6c').box(.012, .034, .012, 0, .13, 1.06);                                                                       // front sight
  // forend: olive, with the bipod folded under it
  fit(t, 'olive'); bevel(t, .052, .066, .32, 0, .056, .44, .012);
  m.ink('#6a6e80').box(.01, .012, .26, .022, .016, .5).box(.01, .012, .26, -.022, .016, .5).box(.07, .02, .03, 0, .028, .4);
  // magazine and trigger group
  fit(t, 'black'); bevel(t, .042, .09, .12, 0, .002, .1, .008); guardZ(p.ink('#14141c'), .03, -.01, .1); p.box(.008, .028, .008, 0, .006, .04);
  fit(t, 'black'); t.at(0, -.04, -.1, -.28, 0, 0); bevel(t, .044, .14, .06, 0, 0, 0, .008); t.at();                              // pistol grip
  // bolt: shaft at the back, a long handle to the right with a brass ball
  m.ink('#9aa0b0'); tubeZ(m, .013, .013, .12, -.2, .1, 0, 8); m.ink('#3a3e4c').box(.05, .016, .016, .04, .1, -.14);
  fit(t, 'brass'); t.at(.078, .1, -.14).ball(.02, .02, .02, 8, 5).at();
  // the scope: black tube, an objective bell with a gold lens, an eyepiece, rings, turrets
  m.ink('#14141c'); tubeZ(m, .03, .03, .34, .08, .205, 0, 12); tubeZ(m, .034, .048, .12, .27, .205, 0, 12); tubeZ(m, .042, .034, .08, -.12, .205, 0, 12);
  m.ink('#2a2a34').box(.044, .06, .028, 0, .17, .2).box(.044, .06, .028, 0, .17, -.04);                                          // rings
  fit(t, 'brass'); t.box(.03, .03, .04, 0, .252, .08).box(.036, .028, .03, .045, .205, .08);                                   // turrets
  gl.ink('#ffc24a'); tubeZ(gl, .04, .04, .012, .335, .205, 0, 12); gl.ink('#c8ecff'); tubeZ(gl, .026, .026, .012, -.16, .205, 0, 10);   // lenses: gold at the front, pale at the eyepiece
}
// ---------------------------------------------------------------- THUMPER: a revolving grenade launcher. Olive receiver and a fat barrel with a hazard band, a big drum with six chambers and brass-nosed grenades,
// a ladder sight, a skeleton stock, a wooden foregrip and three spare grenades on the side.
function thumper(B) {
  const { metal: m, plastic: p, wood: w, glow: gl, paint: t } = B;
  // drum: a steel cylinder with a red band, six chambers on its front face with brass noses
  fit(t, 'steel', '#8a909e'); tubeZ(t, .1, .1, .16, .1, .092, 0, 16);
  fit(t, 'red'); tubeZ(t, .104, .104, .03, .1, .092, 0, 16);
  m.ink('#0a0a10'); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; m.box(.034, .034, .012, Math.cos(a) * .068, .092 + Math.sin(a) * .068, .184); }
  fit(t, 'brass'); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; t.box(.022, .022, .016, Math.cos(a) * .068, .092 + Math.sin(a) * .068, .188); }
  m.ink('#9aa0b0').box(.03, .03, .03, 0, .092, .19);                                                                          // the drum axle nut
  // receiver: olive, chamfered, with a stencil
  fit(t, 'olive'); bevel(t, .078, .14, .26, 0, .09, -.07, .016); label(t, 'lbTH', .039, .1, -.07, .2, .04);
  // barrel: fat, steel, with a hazard band, a collar and a flared muzzle
  fit(t, 'steel', '#6c717f'); tubeZ(t, .046, .046, .5, .44, .092, 0, 14); fit(t, 'hazard'); tubeZ(t, .05, .05, .08, .36, .092, 0, 14);
  m.ink('#2a2e3a'); tubeZ(m, .054, .054, .03, .56, .092, 0, 14); tubeZ(m, .046, .066, .07, .715, .092, 0, 14); m.ink('#05050a'); tubeZ(m, .05, .05, .01, .752, .092, 0, 12);
  // sights: a ladder at the back, a post at the front
  m.ink('#5a5e6c').box(.018, .07, .03, 0, .19, -.05).ink('#0a0a10').box(.008, .012, .032, 0, .214, -.05).box(.008, .012, .032, 0, .19, -.05).ink('#5a5e6c').box(.012, .046, .014, 0, .165, .68);
  // grip, guard, trigger
  fit(t, 'black'); t.at(0, -.025, -.1, -.24, 0, 0); bevel(t, .048, .15, .066, 0, 0, 0, .01); t.at(); guardZ(p.ink('#14141c'), .02, -.15, -.04); p.box(.008, .03, .008, 0, .004, -.09);
  // the foregrip hangs from the barrel where the left hand reaches: a wooden handle on a bracket
  m.ink('#6a6e80').box(.06, .03, .07, 0, .035, .4); fit(t, 'wood'); bevel(t, .048, .13, .052, 0, -.055, .4, .01);
  // the skeleton stock: two rods and a pad
  m.ink('#4a4e5c').at(0, .06, -.34, .1, 0, 0).box(.014, .016, .44).at().ink('#4a4e5c').at(0, -.01, -.3, .22, 0, 0).box(.014, .016, .4).at(); m.ink('#3a3e4c').box(.05, .09, .016, 0, .0, -.53);
  fit(t, 'black'); bevel(t, .07, .16, .03, 0, .02, -.555, .008);
  // spare grenades on the side: brass bodies, olive tips with a red band
  for (let i = 0; i < 3; i++) { const z = -.14 + i * .07; fit(t, 'brass'); tubeZ(t, .02, .02, .06, z, .06, -.054, 8); fit(t, 'olive'); tubeZ(t, .02, .014, .03, z + .045, .06, -.054, 8); fit(t, 'red'); tubeZ(t, .021, .021, .012, z + .02, .06, -.054, 8); }
  gl.ink('#ff5a2a').box(.012, .012, .012, .0, .166, .12).ink('#6dff9a').box(.012, .012, .012, .04, .13, -.19);
}
export const GUN2 = { typesetter, longshot, thumper };
