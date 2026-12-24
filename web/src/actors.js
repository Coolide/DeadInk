// Hero, zombies and guns for Dead Ink, built from the ps2 kit's person() and Build.
import { THREE, V3, Build, mat, tex, rect, speckle, shade, blot, css, rnd, rr, group, person, CLOTH, POSE, lerp, clamp } from '../kit/ps2.js';
import { buildPreset, inkOutline } from './heroes.js';
import { GUN2, sheet as gunSheet } from './gunart.js';   // the round 6 guns (ids 8 to 10) and their painted sheet
import { BUILDERS as NEW_BUILDERS, POSES as NEW_POSES } from './zmodels.js';   // round 6: the crawler, the hound and the burner
import { BOSS_ART } from './bossart.js';

// ---------------------------------------------------------------- cloth with blood on it
function stainedCloth(base, stains = 7) {
  return tex(64, 64, (g) => {
    rect(g, 0, 0, 64, 64, base); speckle(g, 0, 0, 64, 64, 260, .2, .12, 1);
    for (let i = 0; i < stains; i++) blot(g, rnd() * 64, rnd() * 64, 7 + rnd() * 12, 0x6a0810, .55 + rnd() * .4);
    g.strokeStyle = 'rgba(20,8,12,.55)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); const x = rnd() * 64; g.moveTo(x, 0); g.lineTo(x + rr(-8, 8), 64); g.stroke(); }   // rips
  });
}
const ZT = [stainedCloth('#e6e6e6', 8), stainedCloth('#f0d8d0', 11), stainedCloth('#d8e0e6', 6)];

// ---------------------------------------------------------------- guns: barrel along +z, grip at the origin
let _metal, _plastic, _wood, _glowM;
function mats() { return _metal ||= freshMats(); }
function freshMats() { return { metal: mat({ env: .75 }), plastic: mat({ env: .15 }), wood: mat({}), glow: mat({ glow: 1.2, unlit: true }), paint: mat({ env: .3, map: gunSheet() }) }; }
export const GUNS = {
  pistol: { name: 'PISTOL', dmg: 1, mag: 12 }, revolver: { name: 'REVOLVER', dmg: 6, mag: 6 }, raygun: { name: 'RAY GUN', dmg: 8, mag: 20 }, smg: { name: 'SMG', dmg: 1, mag: 30 }, shotgun: { name: 'SHOTGUN', dmg: 6, mag: 8 },
  rifle: { name: 'RIFLE', dmg: 2, mag: 30 }, flamer: { name: 'FLAMETHROWER', dmg: 1, mag: 200 }, minigun: { name: 'MINIGUN', dmg: 1, mag: 400 },
  typesetter: { name: 'TYPESETTER', dmg: 1.5, mag: 40 }, longshot: { name: 'LONGSHOT', dmg: 14, mag: 5 }, thumper: { name: 'THUMPER', dmg: 10, mag: 6 },
};
export function makeGun(kind, parent, own = false) {
  const M = own ? freshMats() : mats(), g = group(parent), hullMetal = new Build(), hullPlastic = new Build(), hullWood = new Build(), hullGlow = new Build(), hullPaint = new Build();
  const barrel = (b, r, len, z, y = .06, x = 0) => b.at(x, y, z, Math.PI / 2, 0, 0).tube(r, r, len, 10, -len / 2).at();
  const ring = (b, r, z, y, w = .02) => b.at(0, y, z, Math.PI / 2, 0, 0).tube(r, r, w, 10, -w / 2).at();
  const guard = (b, y, z0, z1, w = .014, t = .008) => { b.box(w, t, z1 - z0, 0, y - .034, (z0 + z1) / 2).box(w, .036, t, 0, y - .017, z0).box(w, .036, t, 0, y - .017, z1); };   // trigger guard loop
  const dark = '#14141c', steel = '#3a3e4a', steelHi = '#5a5e6c', blued = '#262a36';
  if (kind === 'pistol') {
    hullMetal.ink(steel).box(.046, .056, .27, 0, .082, .12).ink(steelHi).box(.034, .014, .27, 0, .114, .12).ink(dark);                    // slide, top flat
    for (let i = 0; i < 4; i++) hullMetal.box(.05, .05, .006, 0, .084, -.005 + i * .014);                                                  // rear serrations
    hullMetal.box(.048, .02, .07, 0, .092, .15).ink('#0a0a10').box(.048, .024, .05, 0, .098, .11);                                         // ejection port
    hullMetal.ink(blued).box(.036, .03, .2, 0, .042, .1).ink(steelHi).box(.012, .018, .012, 0, .124, .245).box(.03, .016, .012, 0, .124, .0);  // frame, front + rear sights
    hullMetal.ink('#0a0a10').box(.01, .008, .008, 0, .125, .0).box(.012, .02, .04, 0, .082, .268); barrel(hullMetal, .013, .04, .278, .082); // muzzle
    guard(hullPlastic.ink(dark), .03, .06, .15); hullPlastic.box(.01, .03, .01, 0, .018, .1).ink('#2a2a36').at(0, -.04, -.015, -.2, 0, 0).box(.042, .14, .066).at().ink('#4a4a58').box(.044, .012, .068, 0, -.112, -.045);  // guard, trigger, grip, magwell plate
    hullPlastic.ink('#0a0a10'); for (let i = 0; i < 4; i++) hullPlastic.box(.045, .006, .05, 0, -.06 - i * .016, -.03 - i * .006);        // grip texture
    hullMetal.ink(steelHi).box(.012, .02, .02, 0, .094, -.012);                                                                          // hammer
  } else if (kind === 'smg') {
    hullMetal.ink(blued).box(.07, .095, .4, 0, .075, .12).ink(steel).box(.058, .02, .38, 0, .13, .12);                                  // receiver, top cover
    for (let i = 0; i < 6; i++) hullMetal.ink(i % 2 ? steel : blued).box(.074, .012, .02, 0, .125, -.04 + i * .06);                       // cover ribs
    hullMetal.ink('#0a0a10').box(.072, .03, .07, 0, .095, .08);                                                                         // ejection port
    hullMetal.ink(steel).at(0, .075, .42, Math.PI / 2, 0, 0).tube(.034, .034, .2, 12, -0.1).at();                                              // barrel shroud
    for (let i = 0; i < 5; i++) hullMetal.ink('#0a0a10').box(.07, .01, .014, 0, .075, .34 + i * .035).box(.01, .07, .014, 0, .075, .34 + i * .035);  // cooling slots
    barrel(hullMetal.ink(steelHi), .014, .1, .56, .075); ring(hullMetal.ink(blued), .026, .56, .075, .03);                              // muzzle + nut
    hullMetal.ink(steelHi).box(.012, .04, .012, 0, .16, .52).box(.04, .008, .012, 0, .158, .52).box(.026, .03, .012, 0, .15, -.06).box(.006, .014, .014, 0, .17, -.06);   // front hood, rear sight
    hullMetal.ink(steelHi).box(.04, .014, .04, .045, .1, .0);                                                                            // cocking handle
    hullPlastic.ink(dark).at(0, -.08, .13, .06, 0, 0).box(.036, .24, .062).at().ink('#2a2a36').box(.04, .014, .068, .0, -.2, .15);       // magazine + floor plate
    hullPlastic.ink('#0a0a10'); for (let i = 0; i < 5; i++) hullPlastic.box(.038, .008, .06, 0, -.03 - i * .04, .12 + i * .004);            // mag ribs
    hullPlastic.ink('#2a2a36').at(0, -.05, -.02, -.22, 0, 0).box(.04, .15, .06).at(); guard(hullPlastic.ink(dark), .03, .05, .13);        // grip, trigger guard
    hullPlastic.box(.008, .028, .008, 0, .014, .095);
    hullPlastic.ink(dark).box(.036, .034, .17, 0, .06, .5 - .2 + .02);                                                                   // handguard under shroud
    hullMetal.ink(steel).box(.012, .012, .36, .03, .06, -.25).box(.012, .012, .36, -.03, .06, -.25).box(.07, .01, .01, 0, .06, -.43).ink(blued).box(.05, .1, .02, 0, .035, -.44);  // wire stock + butt plate
  } else if (kind === 'shotgun') {
    barrel(hullMetal.ink(blued), .026, .78, .3, .09); barrel(hullMetal.ink(steel), .022, .56, .22, .045);                              // barrel + magazine tube
    ring(hullMetal.ink(steelHi), .03, .62, .09, .016); ring(hullMetal.ink(steelHi), .026, .5, .045, .02); hullMetal.ink(steelHi).box(.014, .016, .014, 0, .122, .68);  // barrel bands, bead sight
    hullMetal.ink(blued).box(.064, .085, .26, 0, .082, -.02).ink(steel).box(.05, .016, .24, 0, .13, -.02).ink('#0a0a10').box(.066, .03, .08, 0, .088, -.04);  // receiver, rib, ejection port
    hullMetal.ink(steelHi).box(.07, .03, .022, 0, .06, .1);                                                                              // loading gate
    hullWood.ink('#9a6a3c').box(.07, .056, .3, 0, .05, .34).ink('#7a4a28'); for (let i = 0; i < 5; i++) hullWood.box(.073, .058, .008, 0, .05, .24 + i * .05);   // pump slide + grooves
    hullWood.ink('#9a6a3c').at(0, .0, -.28, .0, 0, 0).box(.062, .12, .4, 0, .02, 0).at(0, .02, -.52, .12, 0, 0).box(.06, .16, .1).at().ink('#7a4a28').box(.064, .02, .4, 0, -.02, -.28);  // stock, butt
    hullPlastic.ink(dark).box(.064, .17, .03, 0, -.02, -.5).ink('#2a2a36').box(.064, .15, .012, 0, 0, -.56); guard(hullPlastic.ink(dark), .02, -.08, .02); hullPlastic.box(.01, .03, .008, 0, .004, -.04);   // recoil pad, guard, trigger
    hullPlastic.ink('#c8281e'); for (let i = 0; i < 4; i++) hullPlastic.box(.01, .02, .05, .035, .05, -.12 - i * .02).box(.012, .006, .05, .035, .06, -.12 - i * .02);   // shells on a side saddle
    hullMetal.ink(steelHi); for (let i = 0; i < 4; i++) hullMetal.box(.012, .006, .014, .037, .043, -.12 - i * .02);                      // brass bases
  } else if (kind === 'rifle') {
    hullMetal.ink(blued).box(.062, .1, .4, 0, .08, .08).ink(steel).box(.056, .03, .4, 0, .145, .08).ink('#0a0a10').box(.064, .03, .06, 0, .1, .09);   // receiver, dust cover, port
    hullMetal.ink(steel).at(0, .12, .52, Math.PI / 2, 0, 0).tube(.02, .02, .3, 10, -0.15).at().ink(blued);                                          // gas tube
    barrel(hullMetal.ink(steelHi), .016, .7, .55, .082); ring(hullMetal.ink(blued), .024, .45, .082, .016); ring(hullMetal, .024, .72, .082, .016);
    hullMetal.ink(steelHi).box(.02, .07, .014, 0, .13, .7).box(.04, .008, .016, 0, .168, .7).box(.012, .014, .04, 0, .2, .7).box(.04, .018, .03, 0, .185, -.02).box(.024, .03, .014, 0, .2, -.02);   // front post + hood, rear leaf
    hullMetal.ink(steel).at(0, .082, .9, Math.PI / 2, 0, 0).tube(.022, .022, .07, 10, -0.035).at().ink('#0a0a10').box(.004, .03, .04, .0, .082, .9).box(.03, .004, .04, .0, .082, .9);   // muzzle brake
    hullMetal.ink(steelHi).box(.014, .016, .04, .04, .13, .12);                                                                              // charging handle
    hullWood.ink('#8a5a30').box(.058, .052, .3, 0, .054, .42).box(.056, .04, .28, 0, .108, .46).ink('#6a3e20').box(.06, .01, .3, 0, .08, .42).box(.06, .01, .005, 0, .08, .56);   // handguard upper + lower
    hullWood.ink('#8a5a30').at(0, .01, -.3, .08, 0, 0).box(.056, .14, .36).at(0, -.02, -.48, .1, 0, 0).box(.058, .17, .06).at().ink('#6a3e20').box(.06, .018, .36, 0, .075, -.3);  // stock + butt plate
    hullWood.ink('#8a5a30').at(0, -.06, .0, -.3, 0, 0).box(.04, .13, .054).at();                                                              // pistol grip
    hullPlastic.ink(dark).at(0, -.1, .17, .0, 0, 0); for (let i = 0; i < 5; i++) hullPlastic.at(0, -.06 - i * .045, .17 + i * i * .0045, .22 + i * .08, 0, 0).box(.04, .06, .06).at();   // curved banana mag
    hullPlastic.at().ink('#2a2a36').box(.042, .01, .062, 0, -.28, .23); guard(hullPlastic.ink(dark), .035, .0, .11); hullPlastic.box(.008, .026, .008, 0, .018, .05);
    hullGlow.ink('#ffcf4a').box(.004, .004, .004, 0, .205, .7);
  } else if (kind === 'flamer') {
    barrel(hullMetal.ink(steelHi), .03, .7, .38, .08); ring(hullMetal.ink(blued), .04, .12, .08, .05); ring(hullMetal, .04, .3, .08, .03);   // long pipe + collars
    hullMetal.ink('#c8c0d4').box(.09, .1, .26, 0, .08, -.0).ink(blued).box(.1, .02, .1, 0, .15, -.02);                                         // pump body + valve block
    hullMetal.ink('#d8c47a').at(0, .17, -.02, 0, 0, 0).tube(.018, .018, .05, 8, -0.025).at().ink(blued).box(.06, .012, .06, 0, .2, -.02);               // gauge stem + dial
    hullGlow.ink('#ffd070').box(.04, .04, .04, 0, .08, .78).ink('#ff6a2a').box(.026, .026, .026, 0, .08, .81);                                    // pilot light flame + nozzle glow
    hullMetal.ink(steel).at(0, .08, .74, Math.PI / 2, 0, 0).tube(.042, .026, .08, 10, -0.04).at();                                                     // nozzle cone
    hullPlastic.ink('#c83a2e').at(0, .03, -.5, Math.PI / 2, 0, 0).tube(.11, .11, .6, 12, -0.3).ink('#8a1c14').at(0, .03, -.24, Math.PI / 2, 0, 0).tube(.116, .116, .05, 12, -0.025).at(0, .03, -.5, Math.PI / 2, 0, 0).tube(.116, .116, .05, 12, -0.025).at(0, .03, -.76, Math.PI / 2, 0, 0).tube(.116, .116, .05, 12, -0.025).at();   // tank + bands
    hullPlastic.ink('#e8e0d0').box(.1, .01, .22, 0, .145, -.5).ink('#2a2a32').box(.035, .05, .035, 0, .165, -.28);                                // tank label, valve
    hullMetal.ink('#d8c47a').box(.04, .04, .04, 0, .03, -.82);                                                                                  // tank cap
    hullPlastic.ink(dark); for (let i = 0; i < 6; i++) hullPlastic.at(0, .05 + Math.sin(i / 5 * 3.14) * .06, -.3 + i * .03, 0, 0, 0).box(.03, .03, .035).at();    // hose arc from tank to pump
    hullPlastic.ink('#2a2a36').at(0, -.06, .0, -.2, 0, 0).box(.04, .13, .06).at(); guard(hullPlastic.ink(dark), .02, -.04, .06); hullPlastic.box(.008, .028, .008, 0, .006, .0);   // grip, guard, trigger
  } else if (kind === 'minigun') {
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; hullMetal.ink(i % 2 ? steelHi : steel).at(Math.cos(a) * .06, .09 + Math.sin(a) * .06, .3, Math.PI / 2, 0, 0).tube(.016, .016, .74, 8, -0.37).at(); }   // six barrels
    for (const z of [.14, .34, .56]) { hullMetal.ink(blued).at(0, .09, z, Math.PI / 2, 0, 0).tube(.1, .1, .03, 14, -0.015).at(); }                      // barrel clamps
    hullMetal.ink('#0a0a10').at(0, .09, .68, Math.PI / 2, 0, 0).tube(.11, .11, .012, 14, -0.006).at();
    hullMetal.ink(steel).at(0, .09, -.02, Math.PI / 2, 0, 0).tube(.115, .115, .22, 14, -0.11).at().ink(blued).at(0, .09, -.16, Math.PI / 2, 0, 0).tube(.1, .1, .1, 14, -0.05).at();   // rotor + motor housing
    hullMetal.ink(steelHi); for (let i = 0; i < 5; i++) hullMetal.box(.2, .014, .016, 0, .09, -.14 - i * .02).box(.012, .2, .016, 0, .09, -.14 - i * .02);   // motor cooling fins
    hullMetal.ink(blued).box(.12, .16, .3, 0, .08, -.28).ink(steel).box(.14, .03, .26, 0, .17, -.28).ink(steelHi).box(.02, .06, .16, 0, .22, -.28).box(.02, .02, .2, 0, .26, -.28);    // gearbox + carry handle
    hullPlastic.ink(dark).box(.22, .22, .2, 0, -.02, -.34).ink('#2a2a36').box(.24, .02, .22, 0, .09, -.34);                                       // ammo box
        hullMetal.ink('#d8a82a'); for (let i = 0; i < 8; i++) hullMetal.box(.02, .02, .03, .12, .0 + i * .008, -.24 - i * .028);                    // feed belt to the box
    hullPlastic.ink(dark).at(0, -.07, -.1, -.1, 0, 0).box(.04, .14, .06).at().box(.14, .03, .03, 0, -.14, -.1).box(.14, .03, .03, 0, .0, .2); guard(hullPlastic.ink(dark), .0, -.14, -.06);   // grip bar, front handle
    hullPlastic.ink('#2a2a36').box(.04, .14, .05, -.07, -.07, .2).box(.04, .14, .05, .07, -.07, .2);                                              // front handle posts
    hullGlow.ink('#ff6a2a').box(.02, .02, .02, 0, .09, .7);
  } else if (kind === 'revolver') {
    hullMetal.ink(blued).box(.04, .07, .17, 0, .082, .05).ink(steelHi).box(.03, .012, .16, 0, .12, .05);                                // frame, top strap
    hullMetal.ink(steel).at(0, .078, .15, Math.PI / 2, 0, 0).tube(.043, .043, .1, 12, -0.05).at();                                         // cylinder
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; hullMetal.ink('#0a0a10').at(Math.cos(a) * .032, .078 + Math.sin(a) * .032, .15, Math.PI / 2, 0, 0).tube(.009, .009, .102, 6, -0.051).at(); }   // chambers
    barrel(hullMetal.ink(steel), .02, .26, .31, .098); hullMetal.ink(steelHi).box(.016, .014, .26, 0, .126, .31);                          // barrel and its rib
    barrel(hullMetal.ink(blued), .011, .2, .27, .056); hullMetal.ink(steelHi).box(.03, .034, .05, 0, .09, .185);                           // ejector rod, lug
    hullMetal.ink('#0a0a10').box(.012, .016, .01, 0, .13, .435).ink(steelHi).box(.014, .02, .014, 0, .136, .43).box(.02, .012, .02, 0, .126, -.03);   // front + rear sight
    hullMetal.ink(steelHi).at(0, .12, -.045, .5, 0, 0).box(.014, .04, .016).at();                                                           // hammer
    hullWood.ink('#6a3f24').at(0, -.01, -.045, -.32, 0, 0).box(.048, .14, .075).at().ink('#4a2a18').at(0, -.01, -.045, -.32, 0, 0).box(.052, .13, .02).at();   // wooden grip with a dark panel
    hullMetal.ink(steelHi).at(0, -.082, -.075, -.32, 0, 0).box(.05, .016, .08).at(); guard(hullPlastic.ink(dark), .035, .0, .1); hullPlastic.box(.008, .028, .008, 0, .014, .06);   // butt cap, guard, trigger
  } else if (kind === 'raygun') {
    hullMetal.ink('#c9ccd8').at(0, .09, .09, 0, 0, 0).ball(.058, .065, .2, 12, 6).at().ink('#e8742a').at(0, .09, .09, 0, 0, 0).ball(.06, .03, .1, 12, 4).at();   // silver body with an orange belt
    for (const z of [.24, .31, .38]) hullMetal.ink(z > .3 ? '#e8742a' : '#9aa0b4').at(0, .09, z, Math.PI / 2, 0, 0).tube(.07 - (z - .24) * .1, .07 - (z - .24) * .1, .03, 14, -0.015).at();   // finned coils
    hullMetal.ink('#6a6e80').at(0, .09, .47, Math.PI / 2, 0, 0).tube(.05, .028, .12, 12, -0.06).at().ink('#e8742a').at(0, .09, .56, Math.PI / 2, 0, 0).tube(.03, .03, .03, 12, -0.015).at();   // emitter horn
    hullMetal.ink('#9aa0b4').box(.012, .08, .26, 0, .17, .1).ink('#e8742a').box(.014, .02, .1, 0, .2, .12).box(.012, .05, .01, 0, .14, .5);   // top fin, rear fin, antenna
    hullMetal.ink('#6a6e80').at(0, .13, -.08, -.3, 0, 0).box(.03, .05, .08).at();                                                           // rear housing
    hullGlow.ink('#7dff9c').at(0, .09, .6, 0, 0, 0).ball(.034, .034, .034, 10, 6).at().ink('#d6ffe0').at(0, .09, .6, 0, 0, 0).ball(.016, .016, .016, 8, 4).at();   // the charged tip
    hullGlow.ink('#6ae8ff').box(.052, .05, .12, 0, .152, .02).ink('#b8f6ff').box(.04, .02, .1, 0, .176, .02);                            // energy cell window
    hullGlow.ink('#7dff9c'); for (const z of [.27, .34, .41]) hullGlow.box(.14, .006, .006, 0, .09, z).box(.006, .14, .006, 0, .09, z);   // glowing coil seams
    hullPlastic.ink('#3a2a46').at(0, .0, .0, -.22, 0, 0).box(.046, .15, .07).at().ink('#6a4a7a').at(0, .0, .0, -.22, 0, 0).box(.05, .02, .072).at(); guard(hullPlastic.ink(dark), .026, -.04, .06); hullPlastic.box(.008, .028, .008, 0, .006, .0);   // grip, guard
  } else if (GUN2[kind]) {
    GUN2[kind]({ metal: hullMetal, plastic: hullPlastic, wood: hullWood, glow: hullGlow, paint: hullPaint });   // typesetter, longshot, thumper (gunart.js)
  }
  for (const [b, m] of [[hullMetal, M.metal], [hullPlastic, M.plastic], [hullWood, M.wood], [hullGlow, M.glow], [hullPaint, M.paint]]) if (b.P.length) b.mesh(m, g, { crease: 50 });
  g.userData.mats = M; return g;
}
// Pack-a-Punch colour of the gun in the hero's hands: level 1 violet, 2 cyan, 3 gold with a pulsing glow. Only a gun made with `own` materials can be tinted (the shared ones belong to the wall boards and pickups too).
export const PAP_COL = [null, { tint: [1.8, .9, 3.2], glow: .2, hud: '#c79bff' }, { tint: [.6, 1.9, 3.0], glow: .24, hud: '#7fe6ff' }, { tint: [3.4, 2.3, .4], glow: .34, hud: '#ffd23a' }];
export function tintGun(g, level, t = 0) {
  const M = g && g.userData.mats; if (!M || M === _metal) return; const c = PAP_COL[level] || null;
  for (const k of ['metal', 'plastic', 'wood', 'paint']) { if (!M[k]) continue; const u = M[k].uniforms; if (c) { u.uTint.value.set(...c.tint); u.uGlow.value = c.glow + (level === 3 ? .3 + .3 * Math.sin(t * 6.5) : 0); } else { u.uTint.value.set(1, 1, 1); u.uGlow.value = 0; } }
}
// ---------------------------------------------------------------- the hero
// preset 0 is the original hero (red cap, yellow jacket, shades); 1 to 5 are the other survivors. The look is data in chars.js and the meshes are built in heroes.js; the rig, poses and guns are the same for all.
export function makeHero(parent, preset = 0, ink = .03) {   // ink: thickness (m) of the dark outline, 0 for none
  const h = buildPreset(preset, parent); if (ink) inkOutline(h, ink); h.gun = null; return h;
}
export function equip(h, kind) {
  if (h.gun) h.torso.remove(h.gun);
  h.gun = makeGun(kind, h.torso, true); h.gun.position.set(.02, .28, .26); h.gunKind = kind;
}
export function poseShoot(h, t, k = 0) {
  POSE.idle(h, t, k); h.hips.rotation.y = 0; /* the body always faces the aim (hero.g.rotation.y): nothing a pose left on the hips may stay */ const L = h.gunKind === 'pistol' || h.gunKind === 'revolver' ? 0 : 1;
  h.hips.position.y = .92; h.torso.rotation.set(.04, 0, 0); h.head.rotation.set(.05, 0, 0);
  h.reach('R', .09, .30, .40, [1, -.6, 0]); h.reach('L', L ? -.02 : .04, .30, L ? .66 : .50, [-1, -.6, 0]);
  h.leg.L.hp.rotation.set(-.18, 0, .06); h.leg.R.hp.rotation.set(.22, 0, -.06); h.leg.L.kn.rotation.set(.1, 0, 0); h.leg.R.kn.rotation.set(.0, 0, 0);
}
export function poseRun(h, t, k = 0) { POSE.walk(h, t, k, 1.5); h.hips.rotation.y = 0; h.reach('R', .09, .30, .40, [1, -.6, 0]); h.reach('L', -.02, .30, .66, [-1, -.6, 0]); }

// ---------------------------------------------------------------- zombies
export const ZOMBIES = {
  shambler: { name: 'SHAMBLER', hp: 3, speed: 'SLOW', pts: 100, o: { skin: '#8fa27a', hair: '#2a2a1a', style: 'short', top: '#8a7a68', pants: '#3a3a4a', head: 1.3, build: 1.0 } },
  runner:   { name: 'RUNNER', hp: 1, speed: 'FAST', pts: 150, o: { skin: '#a2b48c', hair: '#1a1410', style: 'short', top: '#a82a30', pants: '#2a2c3a', head: 1.25, build: .82 } },
  brute:    { name: 'BRUTE', hp: 14, speed: 'SLOW', pts: 600, o: { skin: '#7a8a6a', hair: '#2a2a1a', style: 'bald', top: '#4a3a52', pants: '#2a2630', head: 1.0, build: 1.5, size: 1.5 } },
  crawler:  { name: 'CRAWLER', hp: 2, speed: 'LOW', pts: 130, o: {} },
  hound:    { name: 'HELLHOUND', hp: 2, speed: 'FAST', pts: 160, o: {} },
  burner:   { name: 'BURNER', hp: 8, speed: 'MEDIUM', pts: 450, o: {} },
  pressman: { name: 'THE PRESSMAN', hp: 120, speed: 'BOSS', pts: 5000, o: { skin: '#8a9a78', hair: '#2a2a1a', style: 'bald', top: '#2a2a32', pants: '#1c1c24', head: 1.05, build: 1.7, size: 2.1, shades: false } },
  // round 6 bosses (parts are added by bossart.js; `wardenbare` is the Warden once his helmet has broken)
  warden: { name: 'THE WARDEN', hp: 160, speed: 'BOSS', pts: 5000, o: { skin: '#a4958a', hair: '#14141a', style: 'bald', top: '#222c44', pants: '#171a24', head: 1.0, build: 1.95, size: 2.1, shades: false, stubble: true } },
  wardenbare: { name: 'THE WARDEN', hp: 160, speed: 'BOSS', pts: 5000, o: { skin: '#a4958a', hair: '#14141a', style: 'bald', top: '#222c44', pants: '#171a24', head: 1.0, build: 1.95, size: 2.1, shades: false, stubble: true } },
  houndmaster: { name: 'THE HOUNDMASTER', hp: 140, speed: 'BOSS', pts: 5000, o: { skin: '#aab29c', old: true, hair: '#c9c8c0', style: 'short', top: '#4a3626', pants: '#1c1816', head: 1.0, build: .86, size: 2.3, shades: false, stubble: true } },
};
function buildZombie(kind, parent, v = 0) {
  if (NEW_BUILDERS[kind]) return NEW_BUILDERS[kind](parent, v);
  const Z = ZOMBIES[kind], z = person({ ...Z.o, topTex: ZT[v % 3], moods: ['grit', 'shock'], lift: .06 }, parent);
  z.setMood(v % 2 ? 'shock' : 'grit'); z.kind = kind; z.variant = v; if (BOSS_ART[kind]) BOSS_ART[kind](z); return z;
}
// A zombie is a clone of one template per kind and look (v % 6: three shirts, two faces). Geometry is shared. Each clone gets its own joint groups and its own materials, so a hook can tint one zombie
// (change `uTint` or `uGlow` of the materials under `z.g`) without touching the others. Making one costs a fraction of a millisecond; building a person from scratch costs about ten.
// The meshes of a clone start hidden: crowd.js draws the whole crowd in a few instanced calls and only shows them for a zombie it cannot batch.
const JOINTS = ['hips', 'torso', 'neck', 'head', 'arm.L.sh', 'arm.L.el', 'arm.L.hand', 'arm.R.sh', 'arm.R.el', 'arm.R.hand', 'leg.L.hp', 'leg.L.kn', 'leg.L.ft', 'leg.R.hp', 'leg.R.kn', 'leg.R.ft'], TEMPLATES = new Map();
const joint = (o, path) => path.split('.').reduce((a, k) => a[k], o), pathTo = (root, node) => { const p = []; for (let o = node; o !== root; o = o.parent) p.push(o.parent.children.indexOf(o)); return p.reverse(); };
function ownMaterial(src) {   // the kit's lights, fog and chrome map are shared uniform objects; the per-zombie ones (tint, self-light, ...) get their own
  const u = { ...src.uniforms }; u.uTint = { value: src.uniforms.uTint.value.clone() }; u.uUvO = { value: src.uniforms.uUvO.value.clone() };
  for (const k of ['uGlow', 'uEnvK', 'uEnvO', 'uOp', 'uNoFog']) u[k] = { value: src.uniforms[k].value }; u.map = { value: src.uniforms.map.value }; u.uGlowM = { value: src.uniforms.uGlowM.value };
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: src.vertexShader, fragmentShader: src.fragmentShader, vertexColors: true, side: src.side, transparent: src.transparent, depthWrite: src.depthWrite, blending: src.blending, defines: { ...src.defines } });
}
const NEW_LOOKS = { crawler: 3, hound: 3, burner: 3 };   // the new kinds have three looks each (a look costs a draw call per material group): fewer looks, fewer draw calls
export function makeZombie(kind, parent, v = 0) {
  v = v % (NEW_LOOKS[kind] || 6);
  if (BOSS_ART[kind]) v = 0;   // the round 6 bosses have one look each
  const key = kind + ':' + (v % 6); let T = TEMPLATES.get(key); if (!T) { const t = buildZombie(kind, null, v % 6), names = [...JOINTS, ...(t.extra || [])]; TEMPLATES.set(key, T = { t, names, paths: names.map((n) => pathTo(t.g, joint(t, n))) }); }   // `extra`: joints a model adds to the 16 (the hound's jaw and tail)
  const g = T.t.g.clone(true), J = Object.fromEntries(T.names.map((n, i) => [n, T.paths[i].reduce((o, k) => o.children[k], g)])), own = new Map();
  g.traverse((o) => { if (!o.isMesh) return; let m = own.get(o.material); if (!m) own.set(o.material, m = ownMaterial(o.material)); o.material = m; o.visible = false; });
  const z = { g, hips: J.hips, torso: J.torso, neck: J.neck, head: J.head, arm: { L: { sh: J["arm.L.sh"], el: J["arm.L.el"], hand: J["arm.L.hand"], s: T.t.arm.L.s }, R: { sh: J['arm.R.sh'], el: J['arm.R.el'], hand: J['arm.R.hand'], s: T.t.arm.R.s } },
    leg: { L: { hp: J['leg.L.hp'], kn: J['leg.L.kn'], ft: J['leg.L.ft'], s: T.t.leg.L.s }, R: { hp: J['leg.R.hp'], kn: J['leg.R.kn'], ft: J['leg.R.ft'], s: T.t.leg.R.s } }, H: T.t.H, setMood() { }, reach() { }, kind, variant: v };
  for (const n of T.t.extra || []) z[n] = J[n];
  z.home = parent; return z;   // not in the scene yet: crowd.js draws it, and puts it into `home` only when it has to be a plain rig
}
// arms out in front, a lurching walk
export function poseZombie(z, t, k = 0, amp = 1) {
  const w = t * (z.kind === 'runner' ? 7.4 : 3.6) + k, a = amp;
  const np = NEW_POSES[z.kind]; if (np && np(z, w, amp) !== false) return;   // crawler, hound, burner (zmodels.js); amp below .5 is the corpse pose
  z.hips.position.y = .92 - .03 * Math.abs(Math.cos(w)) * a; z.torso.rotation.set(.28 + .06 * Math.sin(w * 2), .22 * Math.sin(w), .05 * Math.sin(w + 1)); z.head.rotation.set(.22, .3 * Math.sin(w * .5 + k), .18 * Math.sin(w * .7));
  for (const s of ['L', 'R']) {
    const q = z.leg[s].s * Math.sin(w), u = z.leg[s].s * Math.cos(w);
    z.leg[s].hp.rotation.set(-.5 * q * a, 0, 0); z.leg[s].kn.rotation.set(Math.max(0, .8 * u) * a, 0, 0);
    z.arm[s].sh.rotation.set(-1.35 + .18 * Math.sin(w * 2 + z.arm[s].s), z.arm[s].s * -.12, z.arm[s].s * .08); z.arm[s].el.rotation.set(-.22 + .1 * Math.sin(w * 2 + k), 0, 0);
  }
}
export function lieDead(z, yaw = 0) { z.g.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ'); }
