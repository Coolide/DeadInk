// Extra hardware for the solid props of zone 5. Each function is called by zones.js right after the base model of the same prop and works in the prop's own frame
// (S.at(p.x, 0, p.z, p.rot)), inside the footprint of its collider, so the sim's colliders still match what the player sees.
import { THREE, Build, mat } from '../kit/ps2.js';
import * as A from './zoneart.js';
const { bmat, cbox, pipe, lathe, yardAtlas, atlasSign } = A;
const PLAIN = () => bmat(null), GLOW = (k) => bmat(null, { glow: k }), TAU = Math.PI * 2;

export function forkliftGear(S, p) {
  S.at(p.x, 0, p.z, p.rot); const pl = S.b(PLAIN()), st = S.b(PLAIN(), 50), gl = S.b(GLOW(1.8)), hd = S.b(GLOW(1.6));
  hd.ink('#fff2c8'); for (const sx of [-1, 1]) cbox(hd, .16, .1, .05, sx * .46, .8, .76, { c: .02 });            // headlamps
  gl.ink('#ff2a20'); for (const sx of [-1, 1]) cbox(gl, .14, .1, .05, sx * .5, .9, -1.29, { c: .02 });             // tail lamps
  st.ink('#8a8e9a'); for (const sx of [-1, 1]) pipe(st, [sx * .16, .7, 1.0], [sx * .16, 2.2, 1.0], .016, 4);        // lift chains
  st.ink('#5a5864'); for (const sx of [-1, 1]) { pipe(st, [sx * .32, 1.0, .4], [sx * .32, 1.15, .93], .04, 6); pipe(st, [sx * .42, .8, .2], [sx * .42, 1.9, .93], .035, 6); }   // tilt and lift rams
  pl.ink('#2a2830'); cbox(pl, .26, .03, .26, 0, 1.46, .22, { c: .01 }); pipe(st.ink('#2a2830'), [0, 1.2, .3], [0, 1.45, .22], .02, 4);         // steering wheel
  pl.ink('#c8c4b4'); pl.box(.3, .09, .02, 0, .92, -1.285); pl.ink('#3a3844'); pl.box(.05, .5, .05, -.5, 1.15, -.9); pipe(st.ink('#3a3844'), [-.5, 1.2, -.9], [-.5, 1.9, -.9], .045, 6);   // number plate, exhaust
  pl.ink('#d8d4c4'); for (const sx of [-1, 1]) pl.box(.04, .04, .22, sx * .34, .14, 2.2);                           // fork tips
  S.at();
}
export function palletsGear(S, p) {
  const Y = yardAtlas(), R = Y.R; S.at(p.x, 0, p.z, p.rot); const pl = S.b(PLAIN());
  pl.ink('#3a5a8a'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) pl.box(.05, 1.28, .05, sx * .595, .8, sz * .595);                                // blue edge protectors
  pl.ink('#17151c'); for (const y of [.35, .75, 1.05]) { pl.box(1.2, .03, .03, 0, y, .59); pl.box(1.2, .03, .03, 0, y, -.59); pl.box(.03, .03, 1.2, .59, y, 0); pl.box(.03, .03, 1.2, -.59, y, 0); }   // the straps
  pl.ink('#f2f0e8'); pl.box(.3, .2, .02, -.2, .55, .6); pl.box(.3, .2, .02, .25, .95, -.6); pl.ink('#1c1a24'); pl.box(.2, .02, .022, -.2, .58, .6); pl.box(.2, .02, .022, .25, .98, -.6);   // labels
  const w = S.b(bmat(null, { env: .35 })); w.ink('#a8b4c4'); cbox(w, 1.19, .04, 1.19, 0, 1.45, 0, { c: .01 }); S.at();                                    // the sheet on top that catches the light
}
export function boothGear(S, p) {
  const Y = yardAtlas(), R = Y.R; S.at(p.x, 0, p.z, p.rot); const pl = S.b(PLAIN()), st = S.b(PLAIN(), 50);
  cbox(pl.ink('#8a8e9a'), .8, .4, .6, .5, 2.9, -.4, { c: .04 }); pl.ink('#3a3844'); for (let k = 0; k < 4; k++) pl.box(.7, .03, .02, .5, 2.8 + k * .08, -.1);   // an air-conditioner on the roof, with louvres
  pipe(st.ink('#7a7e8c'), [-.7, 2.7, .6], [-.7, 3.9, .6], .025, 5); pl.ink('#7a7e8c'); pl.box(.6, .03, .03, -.7, 3.6, .6); pl.box(.4, .03, .03, -.7, 3.3, .6);
  pl.ink('#46444e'); cbox(pl, 2.0, .06, .5, 0, .28, 1.2, { c: .01 });                                                                                           // a step plate
  atlasSign(S, 'visitors', .96, 1.55, .4, .7, .26, 'px'); atlasSign(S, 'gate4', -.96, 1.7, -.2, .8, .26, 'nx');
  pl.ink('#c8c4b4'); pl.box(.05, .4, .3, .93, 1.0, -.5); pl.ink('#2a2830'); pl.box(.06, .04, .3, .94, 1.2, -.5);                                                  // a post box on the wall
  pl.ink('#7a7e8c'); pl.box(.06, 1.7, .06, -.88, 1.4, .88); pl.ink('#3a3844'); for (let k = 0; k < 3; k++) pl.box(.1, .06, .1, -.88, .5 + k * .6, .88);        // a downpipe
  S.at();
}
export function craneGear(S, p) {
  const Y = yardAtlas(), R = Y.R; S.at(p.x, 0, p.z, p.rot); const pl = S.b(PLAIN()), st = S.b(PLAIN(), 50), gl = S.b(GLOW(1.6));
  pl.ink('#d8d2c0'); for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + .39; pl.box(.14, .1, .14, Math.cos(a) * .95, .55, Math.sin(a) * .95); }          // the anchor bolts round the tower foot
  pl.ink('#3a3844'); cbox(pl, 1.0, .5, .6, .65, .75, .75, { c: .05 }); pl.ink('#d8a020'); pl.box(.96, .05, .56, .65, 1.02, .75);                                   // the winch house with its lid
  lathe(st.ink('#4a4854'), [[.0, 0], [.3, 0], [.3, .1], [.2, .1], [.2, .5], [.3, .5], [.3, .6], [.0, .6]], 12, -.65, .75);                                         // a cable reel on the slab
  st.ink('#17151c'); lathe(st, [[.2, .12], [.27, .12], [.27, .48], [.2, .48]], 12, -.65, .75);
  gl.ink('#fff2c8'); cbox(gl, .16, .1, .1, -.95, 1.4, 1.05, { c: .02 }); pl.ink('#2a2830'); pl.box(.04, .5, .04, -.95, 1.15, 1.05);                                // a work lamp on a stand
  atlasSign(S, 'crane', 0, 1.5, p.hz + .03, 1.2, .36, 'pz'); S.at();
}
export function warehouseGear(S, p) {
  const Y = yardAtlas(), R = Y.R, hx = p.hx, hz = p.hz; S.at(p.x, 0, p.z, p.rot); const pl = S.b(PLAIN()), st = S.b(PLAIN(), 50), pt = S.b(Y.mat).ink('#ffffff');
  const z = hz + .1;
  // downpipes at the corners and between the doors, with a bracket at every metre
  for (const x of [-hx + .15, -1.2, 1.2, hx - .15]) { pipe(st.ink('#7a7e8c'), [x, .35, z + .1], [x, 2.95, z + .1], .05, 6); pl.ink('#46444e'); for (let y = .6; y < 2.9; y += 1.1) pl.box(.12, .04, .1, x, y, z + .06); }
  // electrical on the west end (a meter box and a conduit run) and a fire point on the east end (an extinguisher, a hose reel and the sign): the south face is all doors since the spacing pass
  pl.ink('#8a8e9a'); cbox(pl, .16, .7, .5, -hx - .12, 1.3, -2.1, { c: .03 }); pl.ink('#17151c'); pl.box(.02, .24, .3, -hx - .22, 1.4, -2.1); pl.ink('#46444e'); pl.box(.04, 1.2, .04, -hx - .1, 2.25, -2.1);
  pl.ink('#c8302a'); cbox(pl, .12, .5, .5, hx + .1, 1.25, -2.3, { c: .03 }); pipe(S.b(PLAIN(), 50).ink('#c8302a'), [hx + .2, .85, -2.7], [hx + .2, 1.35, -2.7], .09, 8); lathe(S.b(PLAIN(), 50).ink('#e8e2d2'), [[.0, 0], [.12, 0], [.12, .26], [.0, .26]], 8, hx + .24, -1.9);
  atlasSign(S, 'fire', hx + .12, 1.75, -2.3, .5, .2, 'px');
  // dock numbers over each door and the dock levellers on the ground in front: steel plates with a hazard lip
  A.WH_DOORS.forEach((x, i) => { atlasSign(S, 'dock' + (i + 1), x, 2.65, z + .06, .9, .26, 'pz'); cbox(pl.ink('#6a6e7c'), 2.0, .035, .6, x, .02, z + .5, { c: .01 }); pt.region(...R.hazard); pt.quad([x - 1.0, .06, z + .82], [x + 1.0, .06, z + .82], [x + 1.0, .06, z + .72], [x - 1.0, .06, z + .72]); pt.region(0, 0, 1, 1); });
  S.at();
}
/** extra on the gate walls: rows of bolts, a conduit run along each face and a downpipe at the end of each wall */
export function gateGear(S, gx) {
  S.at(gx, 0, 0, 0); const pl = S.b(PLAIN());
  for (const s of [-1, 1]) for (const f of [-1, 1]) {
    pl.ink('#4a4854'); for (let z = -3.0; z <= 3.0; z += .75) for (const y of [.45, 2.6]) pl.box(.05, .07, .07, f * .82, y, s * 6.9 + z);
    pl.ink('#2a2830'); pl.box(.06, .08, 6.0, f * .84, 1.6, s * 6.9); pl.ink('#d8a020'); for (let z = -2.8; z <= 2.8; z += 1.4) pl.box(.08, .12, .12, f * .84, 1.6, s * 6.9 + z);
  }
  S.at();
}

/**
 * The crane's hook (the delighter of zone 5): the rope hangs from the trolley at the end of the jib (x = crane x + 9, 11.5 m up), a yellow block with a hook and two slings carry a bundle of steel tubes.
 * It swings like a pendulum 7.5 m long (a period of about 5.5 s) and turns a little about its rope. One mesh in one group, so one draw call, built in world coordinates and lit once.
 */
export function craneHook(parent, lamps, cx, cz) {
  const px = cx + 9.0, py = 11.55, pz = cz, b = new Build(), st = new Build(), r = (y) => py - y;
  b.ink('#3a3844'); pipe(b, [px, py, pz], [px, r(5.75), pz], .03, 6);                                                            // the rope
  cbox(b.ink('#d8a020'), .36, .5, .34, px, r(6.0), pz, { c: .05 }); cbox(b.ink('#2a2830'), .4, .1, .38, px, r(5.72), pz, { c: .03 });   // the block and its sheave cap
  b.ink('#4a4854'); b.box(.1, .32, .1, px, r(6.4), pz); b.box(.22, .08, .1, px + .06, r(6.6), pz);                                  // the hook shank and bill
  b.ink('#6a6674'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) pipe(b, [px, r(6.25), pz], [px + sx * 1.1, r(7.2), pz + sz * .18], .025, 5);   // slings to the four corners
  cbox(b.ink('#46404a'), 2.5, .08, .5, px, r(7.2), pz, { c: .02 });                                                                  // the spreader beam
  [[-.26, 7.46], [0, 7.46], [.26, 7.46], [-.13, 7.7], [.13, 7.7]].forEach(([dz, y], i) => { b.ink(['#7a7e8c', '#6a6e7c', '#8a8e9a'][i % 3]); pipe(b, [px - 1.15, r(y), pz + dz], [px + 1.15, r(y), pz + dz], .12, 8); });   // the load: five steel tubes
  b.ink('#c8302a'); for (const [dz, y] of [[-.26, 7.46], [0, 7.46], [.26, 7.46]]) pipe(b, [px + 1.1, r(y), pz + dz], [px + 1.18, r(y), pz + dz], .115, 8);   // red paint on the tube ends
  const g = new THREE.Group(); g.position.set(px, py, pz); parent.add(g);
  const m = b.mesh(bmat(null), null, { lamps, amb: .95 }); m.matrixAutoUpdate = true; m.position.set(-px, -py, -pz); m.frustumCulled = true; g.add(m); void st; void mat;
  return { group: g, update(t) { g.rotation.z = .055 * Math.sin(t * 1.14) + .018 * Math.sin(t * 2.9 + 1); g.rotation.x = .04 * Math.sin(t * 1.0 + 1.3) + .012 * Math.sin(t * 3.3); g.rotation.y = .35 * Math.sin(t * .31); } };
}
