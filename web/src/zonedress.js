// Where the low 3D dressing of zones 1 to 4 goes (the pieces are in dress.js, the flat paint in ground.js). x runs west to east, z negative is north (the shop fronts), positive is south (the camera side).
// Inside the playfield (|z| < 10.2, x > -19.3) nothing here is taller than the shin and nothing has a collider; the tall street furniture stands in the margins the sim never lets a body into (the south strip z 10.45 to 11.4).
// Each zone tells one story: 1 the night market that the wreck ploughed into, 2 the street the town left in a hurry, 3 the pressworks yard mid-shift, 4 the loading dock with a truck that never came.
import { lcg } from './paint.js';

export function dressZones(Z, g, o = {}) {
  const { P } = Z, R = lcg(777), rr = (a, b) => a + R() * (b - a), TAU = 6.2832, pick = (a) => a[Math.min(a.length - 1, R() * a.length | 0)];
  const strew = (n, x0, x1, z0, z1, fn) => { for (let i = 0; i < n; i++) fn(rr(x0, x1), rr(z0, z1), rr(0, TAU), i); };                    // scatter n pieces over a box
  const litter = (x0, x1, z0, z1, n) => strew(n, x0, x1, z0, z1, (x, z, a, i) => { const k = i % 6; k === 0 ? P.bottle(x, z, a, i % 4 ? 'glassG' : 'glassB') : k === 1 ? P.can(x, z, a) : k === 2 ? P.tin(x, z, 'tin', 0, a, true, .1, .07) : k === 3 ? P.bag(x, z, a, .45, i % 2 ? 'bagK' : 'bagG') : k === 4 ? P.box(x, z, a, .3, .08, .22, 'card') : P.sheets(x, z, a, .34, .24, .05); });
  zone1(); zone2(); zone3(); zone4();

  // ================================================================ zone 1, the plaza: the night market the wreck ploughed into
  function zone1() {
    // the stall: its canopy came down over two poles, with the fruit crates, rice sacks and paper lanterns it carried
    P.cloth(-11.8, -4.5, .5, 2.3, 1.5, .24, 'clothR'); P.pole(-13.7, -3.5, .35, 2.3); P.pole(-10.0, -5.3, .2, 1.9, .03); P.pole(-12.6, -2.5, 1.35, 1.5, .03);
    P.crateOpen(-13.1, -2.9, .3, 0, 8); P.crateOpen(-9.9, -3.0, -.4, .5, 5); P.crateOpen(-14.6, -5.3, 1.1, 0, 6); P.crateOpen(-12.6, -1.5, .9, -.4, 4);
    P.sack(-14.7, -4.2, .4); P.sack(-15.0, -3.3, 1.1, .9); P.sack(-8.5, -4.6, -.5, .85); P.sack(-15.3, -1.8, 2.2, 1);
    for (const [x, z] of [[-10.6, -3.5], [-9.0, -5.3], [-13.4, -2.0], [-7.0, -2.3], [-15.6, -0.8], [-6.2, -4.1]]) P.lantern(x, z);
    // what fell off the wreck
    P.board(-7.1, -5.1, .9, .95, .15, 0, .08, 'chrome'); P.board(-6.8, -6.7, 2.2, .5, .3, 0, 0, 'redPl'); P.board(-8.9, -4.4, 1.7, .4, .12, 0, 0, 'plateD');
    // the dumpster corner (south-west): bags that missed the bin, pizza boxes, a broken pallet, tyres
    P.bag(-15.7, 8.1, .4); P.bag(-16.0, 9.0, 1.2, .8, 'bagG'); P.bag(-15.1, 8.7, 2.2, .7); P.bag(-14.4, 9.3, .5, .55); P.box(-19.0, 9.4, .6, .7, .2, .5, 'cardPrint'); P.box(-18.4, 9.6, 1.6, .42, .12, .3, 'card', 0);
    P.box(-18.6, 9.55, .2, .4, .1, .3, 'card', .12); P.pallet(-13.0, 9.0, .2, 1); P.tyre(-18.5, 5.3); P.tyre(-17.3, 4.8, 0, 1, .92); P.tyre(-17.9, 4.2, 0, .4, 1);
    // newspaper bundles, the night shift never collected them: the corners and the foot of the shop fronts
    P.bundle(-18.9, -9.3, .3, .6, .4, .2); P.sheets(-18.3, -8.7, .9, .5, .36, .08); P.bundle(-13.2, -9.7, -.1, .5, .34, .16); P.bundle(-5.3, -9.8, .15, .56, .36, .2, 'news'); P.sheets(-4.7, -9.3, .8, .46, .3, .06);
    P.sack(-3.3, 9.3, .6, .9); P.bag(-3.8, 9.0, 1.4, .8); P.tyre(-3.1, 8.2, 0, .2, .95);
    // bike, hose, tools: someone left in a hurry
    P.bike(-13.6, 5.7, .8); P.coil(-4.2, 4.5, 'hose', 2, .36, .035);
    litter(-19, -2.8, -9, 9, 26);
    // the south strip (never walked): a bench, dead planters, a hydrant, meters, bins and bollards in front of the low wall
    P.planter(-17.4, 10.8, 0, true); P.planter(-10.6, 10.85, .02, true); P.planter(-3.4, 10.8, 0, true); P.bench(-13.8, 10.9, 0); P.hydrant(-8.4, 10.6); P.meter(-11.9, 10.55); P.meter(-4.9, 10.55, .1);
    P.bin(-18.6, 10.8); P.bin(-2.8, 10.55, 'bagK'); for (const x of [-15.2, -9.3, -7.4, -1.9]) P.bollard(x, 10.5, x > -9 ? 'yellow' : 'inkM');
  }
  // ================================================================ zone 2, main street: left in a hurry
  function zone2() {
    // suitcases dropped by people running for the east gate, one burst open; a teddy bear nobody went back for
    P.suitcase(2.6, -1.5, .5, 'leather'); P.suitcase(3.4, -.9, -.4, 'denim', .56, .36, .18, .1); P.suitcase(12.2, 1.9, .3, 'redPl', .6, .4, .2); P.suitcase(15.9, -1.8, 1.9, 'bluePl', .54, .36, .18, -.08); P.suitcase(7.4, 4.1, -1.1, 'leather', .66, .42, .2);
    P.cloth(13.1, 2.9, .5, .55, .42, .05, 'clothB'); P.cloth(12.6, 3.3, 2, .4, .3, .06, 'clothR'); P.cloth(16.6, -1.2, 1, .45, .35, .05, 'clothR'); P.teddy(8.4, 2.6, .7);
    // a sandbag line that was never finished, and a few boxes of belongings
    for (let i = 0; i < 7; i++) P.sandbag(12.2 + i * .52, 0, -5.9 + Math.sin(i * .8) * .35, .15 + i * .1, 1); P.sandbag(13.1, .18, -5.7, .5, .9); P.sandbag(15.4, 0, -4.4, 1.3); P.sandbag(10.9, 0, -5.0, -.4);
    P.box(5.0, -6.3, .2, .55, .3, .4, 'cardPrint'); P.box(5.5, -5.7, -.5, .4, .22, .34, 'card'); P.box(17.0, 5.6, .9, .5, .26, .4, 'cardPrint'); P.box(1.4, 6.0, .1, .6, .2, .42, 'card'); P.box(1.6, 6.5, 0, .4, .12, .3, 'card', .2);
    // the police car's litter: a riot shield, a megaphone, a cap; and tipped-over plastic barriers
    P.board(8.2, 5.4, .5, .9, .55, 0, 0, 'galv'); P.pot(9.1, 5.5, 'inkC', .2, true); P.board(14.2, 7.0, 1.4, 1.1, .35, 0, 0, 'tape'); P.board(15.4, 7.5, 1.3, 1.1, .35, 0, 0, 'white');
    // spilled shopping
    for (let i = 0; i < 9; i++) { const a = i * 2.4; P.can(6.0 + Math.cos(a) * .5, -6.6 + Math.sin(a) * .35, a); } for (let i = 0; i < 5; i++) P.fruit(6.8 + i * .12, -6.9 + (i % 2) * .15, i % 2 ? 'orange' : 'apple'); P.bag(6.2, -6.2, .5, .7, 'bagG');
    // bikes, pushchair wheels, a coil of cable
    P.bike(5.4, 3.4, -.5); P.bike(18.0, 3.2, 1.2); P.coil(2.6, -8.9, 'cable', 2, .32, .03);
    // bundles in front of the shops: yesterday's paper
    P.bundle(2.5, -9.7, .1, .55, .36, .18); P.bundle(8.4, -9.8, -.1, .5, .34, .16); P.sheets(15.6, -9.5, .6, .46, .3, .06); P.bundle(15.0, -9.7, 0, .5, .34, .2);
    litter(-1.2, 20, -9.3, 9.3, 24);
    // south strip: parking meters, benches, dead planters, bins, a hydrant, bollards
    for (const x of [3.2, 9.0, 13.6, 19.0]) P.meter(x, 10.55, .05); P.bench(1.6, 10.9, 0); P.bench(12.4, 10.9, 0); for (const x of [-.2, 7.9, 14.8, 18.0]) P.planter(x, 10.8, 0, true); P.bin(5.2, 10.8); P.bin(17.0, 10.6, 'bagK'); P.hydrant(10.8, 10.6);
    for (const x of [1.0, 4.4, 8.5, 11.8, 15.4]) P.bollard(x, 10.5, x > 10 ? 'yellow' : 'inkM');
  }
  // ================================================================ zone 3, the pressworks yard
  function zone3() {
    // the ink store: a pallet of tins, a few knocked over, a bucket on its side (its spill and the trail down to the drain are painted in ground.js)
    P.pallet(23.2, -3.2, .1); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (!(i === 3 && j === 2)) P.tin(22.65 + i * .3, -3.7 + j * .3, ['inkC', 'inkM', 'inkY', 'inkK'][(i + j) % 4], .09);
    P.tin(24.5, -2.3, 'inkM', 0, .8, true, .13, .085); P.tin(24.9, -1.6, 'inkC', 0, 2.1, true, .13, .085); P.tin(23.9, -1.7, 'inkY', 0, 1.2, true, .13, .085); P.pot(25.7, 2.3, 'inkM', .5, true); P.tin(26.4, 2.9, 'inkM', 0, 0, true, .1, .06);
    // paper bay: loaded pallets, offcuts, a hand truck; reels' cores
    P.pallet(23.7, 6.2, -.1); P.sheets(23.5, 6.2, -.1, .95, .7, .2, .09); P.pallet(27.6, 2.6, .15); P.sheets(27.4, 2.5, .15, .9, .66, .2, .09); P.bundle(27.9, 2.9, .5, .4, .3, .1, 'paper', .29);
    P.handTruck(34.1, -3.4, .3); P.handTruck(21.9, 1.0, 2.6); P.roller(34.6, 3.7, .3, 1.0, .09); P.roller(22.6, -7.4, -.3, .9, .08);
    // by the first press: the delivery, strapped bundles of the last edition, a toolbox, a wrench, a thermos
    for (let i = 0; i < 4; i++) P.bundle(33.2, -5.8 + i * .42, .05 + i * .03, .52, .34, .19, 'news'); P.bundle(34.0, -5.4, 1.1, .5, .34, .19, 'news'); P.box(30.9, -3.1, .3, .5, .22, .26, 'redPl'); P.board(31.6, -3.2, .5, .38, .05, 0, 0, 'chrome'); P.tin(29.3, -3.2, 'can', 0, 0, false, .18, .04);
    // under the second press: spilled ink tins and a pile of rags
    P.tin(29.1, 5.3, 'inkK', 0, 1, true, .13, .085); P.cloth(32.8, 5.2, .8, .6, .5, .08, 'clothB'); P.cloth(33.3, 5.7, 2.2, .5, .4, .07, 'clothR'); P.box(27.6, 5.3, .5, .45, .2, .35, 'cardPrint');
    P.coil(33.9, .9, 'hose', 3, .4, .04); P.coil(25.2, -6.2, 'cable', 2, .3, .03); P.coil(34.8, 8.4, 'hose', 2, .34, .035);
    // the dumpster's side and the wall bases
    P.bag(27.4, 8.5, .6); P.bag(27.9, 9.2, 1.7, .8, 'bagG'); P.sheets(31.9, 8.4, .3, .5, .36, .12); P.sheets(32.3, 9.0, 1.1, .42, .3, .08); P.bag(32.6, 8.6, 2.1, .6); P.pallet(21.9, -6.8, .2, 1); P.pallet(35.0, 6.4, -.1, 0);
    P.bundle(21.8, -9.6, 0, .55, .36, .2); P.bundle(35.2, -9.6, .15, .5, .34, .18); P.sheets(35.0, -9.1, .8, .4, .3, .06); P.sheets(22.4, 9.4, .2, .5, .36, .1);
    litter(21.2, 35.6, -9.3, 9.3, 22);
    // the south strip: yellow bollards, bins, a stack of spare pallets
    for (const x of [21.5, 26.7, 31.0, 34.6]) P.bollard(x, 10.5, 'yellow'); P.bin(24.3, 10.8, 'bagK'); P.bin(33.0, 10.7); for (let i = 0; i < 5; i++) P.pallet(29.4, 10.95, .02 * i, 0, i * .1); P.hydrant(22.9, 10.6);
  }
  // ================================================================ zone 4, the loading dock
  function zone4() {
    // the dock: a truck that never came. Loaded pallets are waiting, plates are down, the straps are cut
    P.checkerPlate(47.0, -6.6, 0, 1.6, 1.0); P.checkerPlate(47.1, 3.3, 0, 1.6, 1.0); P.checkerPlate(37.7, 7.7, .1, 1.3, .9);
    for (const [x, z, r] of [[39.4, -5.4, .1], [42.9, -6.5, -.15], [37.9, 4.9, 0], [46.0, 6.0, .1], [41.2, 8.5, .05]]) { P.pallet(x, z, r); P.box(x + .25, z + .15, r, .55, .2, .42, 'cardPrint', .09); P.box(x - .28, z - .2, r + .2, .5, .18, .4, 'card', .09); }
    P.handTruck(40.4, -1.3, .5); P.handTruck(45.2, 4.0, -2.6); P.roller(38.6, -3.3, 1.2, 1.1, .09);
    // burst sacks and paper tails round the rolls
    P.sack(42.3, -3.3, .3); P.sack(42.7, -2.4, 1.2, .9); P.sack(46.4, .5, 2.0); P.sack(41.8, -.2, .4, .8); for (let i = 0; i < 6; i++) P.sheets(43.0 + (i % 3) * .5, -4.9 + (i / 3 | 0) * 4.8 + (i % 2) * .3, i * 1.3, .4, .3, .04 + (i % 2) * .03);
    P.coil(47.0, -1.0, 'bluePl', 2, .35, .03); P.coil(39.6, 3.4, 'rope', 3, .3, .03); P.coil(37.7, -8.6, 'cable', 2, .3, .03);
    P.tyre(46.8, 8.4); P.tyre(47.7, 7.7, 0, 1, .9); P.tyre(38.4, 9.0, 0, .4, .95);
    P.crateOpen(38.0, -7.7, .3, 0, 0); P.tin(37.9, -7.7, 'inkK', .05); P.tin(38.2, -7.6, 'inkC', .05); P.tin(38.0, -7.9, 'inkM', .05); P.crateOpen(44.2, 8.2, -.3, .5, 0);
    for (const [x, z, r, l] of [[40.6, -8.4, .3, 1.0], [43.6, 2.8, 1.2, .8], [37.4, 1.1, .1, .9], [47.4, -3.0, 1.5, .8], [45.0, -5.4, .6, .7], [41.9, 3.1, 2.0, .6]]) P.board(x, z, r, l, .1);
    P.bundle(37.6, -9.5, .1, .5, .34, .18); P.bundle(48.4, -9.2, .3, .5, .34, .16); P.sheets(47.8, -9.5, .9, .4, .3, .06); P.bag(48.2, 9.0, .3); P.bag(48.7, 8.5, 1.2, .7, 'bagG');
    litter(36.6, 48.6, -9.3, 9.3, 20);
    // the south strip
    for (const x of [37.2, 40.5, 43.6, 46.8]) P.bollard(x, 10.5, 'yellow'); P.bin(39.0, 10.8, 'bagK'); P.bin(45.0, 10.7); for (let i = 0; i < 4; i++) P.pallet(42.0, 10.95, .03 * i, 0, i * .1); P.hydrant(47.8, 10.6);
  }
}
