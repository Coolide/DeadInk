// Arsenal art: the trunk of the police car (a lid that takes dents, shakes, pops and flips up), the gun that flies out of it, the hero's fists and the bandolier across his chest.
// Everything here only draws what blood/arsenal.blood says (the state in XAR, events 80 to 85); it decides nothing.
// The car itself is static and batched with the other props (batch.js), so the lid is a separate little group that sits on the car's rear deck: same position, turn and lean as the car.
import { THREE, V3, Build, mat, tex, rect, speckle, grime, shade, words, group, clamp, lerp, POSE } from '../kit/ps2.js';
import { bevel } from './props.js';
import { makeGun, tintGun } from './actors.js';
import { lcg } from './paint.js';

const TAU = Math.PI * 2, ease = (u) => u * u * (3 - 2 * u), easeOut = (u) => 1 - (1 - u) * (1 - u), easeBack = (k) => 1 + 2.1 * Math.pow(k - 1, 3) + 1.1 * Math.pow(k - 1, 2);
const rr = (a, b) => a + Math.random() * (b - a);
// ---------------------------------------------------------------- the lid
// Car-local numbers (the kit's car faces +z, 4.6 m long, the trunk deck runs from z -2.24 to -1.44 and rises .055 m towards the cabin).
const HINGE_Z = -1.5, HINGE_Y = 1.015, LID_L = .72, LID_W = 1.6, LID_T = .045, DECK_PITCH = -.069;
const LW = 128, LH = 56;
// the dents, in lid texture pixels (x across, y from the cabin end to the tail): the first is where the hero stands, the rest wander
const DENT = [[64, 36, 13], [44, 28, 10], [84, 30, 11], [58, 18, 10], [76, 44, 9], [34, 42, 9], [94, 40, 8], [62, 26, 14]];
function paintLid(g, hits, seed = 7) {
  const R = lcg(seed);
  rect(g, 0, 0, LW, LH, '#151722');
  shade(g, 0, 0, LW, 22, 'rgba(255,255,255,.14)', 'rgba(255,255,255,0)'); shade(g, 0, 30, LW, 26, 'rgba(0,0,0,0)', 'rgba(0,0,0,.28)');
  g.strokeStyle = 'rgba(150,160,205,.38)'; g.lineWidth = 1; g.strokeRect(2.5, 2.5, LW - 5, LH - 5);                                            // the panel edge
  rect(g, 6, 6, LW - 12, 1, 'rgba(255,255,255,.07)'); rect(g, 6, LH - 7, LW - 12, 1, 'rgba(0,0,0,.35)');
  // the lock plate at the tail edge, the maker's badge, the unit number in stencil
  rect(g, 52, LH - 13, 24, 8, '#9aa0b4'); rect(g, 52, LH - 13, 24, 2, 'rgba(255,255,255,.55)'); rect(g, 52, LH - 6, 24, 1, 'rgba(0,0,0,.5)'); rect(g, 62, LH - 11, 4, 4, '#1a1a24'); rect(g, 63, LH - 10, 2, 3, '#05040c');
  words(g, 'UNIT 07', 64, 16, 15, '#d8dcec', { max: 70 }); rect(g, 14, 30, 100, 1, 'rgba(150,160,205,.3)');
  speckle(g, 0, 0, LW, LH, 160, .3, .18, 1); grime(g, 0, 0, LW, LH, 22, .28);
  // the dents: a dark bowl, a bright lip on the side the light comes from, chipped paint showing bare metal, and a crack when it is deep
  for (let i = 0; i < hits; i++) {
    const [x, y, r] = DENT[i % DENT.length], k = 1 + Math.floor(i / DENT.length) * .3;
    const q = g.createRadialGradient(x + r * .15, y + r * .2, 1, x, y, r * k); q.addColorStop(0, 'rgba(2,2,8,.82)'); q.addColorStop(.62, 'rgba(6,6,14,.5)'); q.addColorStop(1, 'rgba(6,6,14,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r * k, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(235,240,255,.55)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r * k * .72, Math.PI * 1.08, Math.PI * 1.72); g.stroke();                      // the lip, upper left
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r * k * .72, Math.PI * .05, Math.PI * .6); g.stroke();                                // and its shade, lower right
    for (let c = 0; c < 4; c++) { const a = R() * TAU, d = r * k * (.2 + R() * .55); rect(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 2 + R() * 2, 1 + R() * 2, c % 2 ? '#a9aec0' : '#6a6e7e'); }
    if (i >= 3) { g.strokeStyle = 'rgba(6,6,12,.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - r * .6, y - r * .1); g.lineTo(x - r * .1, y + r * .15); g.lineTo(x + r * .2, y - r * .1); g.lineTo(x + r * .7, y + r * .25); g.stroke(); }
  }
}
/** The trunk lid and what is under it. `cop` is the car from the kit (its group is where the car stands), `at` the trunk spot [x, z]. */
export function makeTrunk(scene, cop) {
  const root = group(scene); root.position.copy(cop.g.position); root.rotation.y = cop.g.rotation.y;
  const lean = group(root); lean.rotation.copy(cop.body.rotation); lean.position.y = cop.body.position.y;
  // under the lid: a dark well with a rim, a spare wheel, a hard case with a brass latch (the gun's case)
  const well = group(lean, 0, 0, 0);
  const deckY = (z) => .93 + (z + 2.24) / .80 * .055 + .012;
  const wellM = tex(64, 32, (g) => { rect(g, 0, 0, 64, 32, '#07070c'); shade(g, 0, 0, 64, 32, 'rgba(60,60,80,.35)', 'rgba(0,0,0,0)'); speckle(g, 0, 0, 64, 32, 90, .3, .1, 1); for (let i = 0; i < 6; i++) rect(g, 4 + i * 10, 2, 1, 28, 'rgba(255,255,255,.04)'); }, { cap: 64 });
  const wy = deckY(-1.85) + .022;
  new Build().ink('#ffffff').quad([-.74, wy, -1.52], [.74, wy, -1.52], [.74, wy, -2.19], [-.74, wy, -2.19]).mesh(mat({ map: wellM, env: .1 }), well);
  const rim = new Build().ink('#2a2d3a'); rim.box(1.6, .05, .06, 0, wy + .02, -1.52).box(1.6, .05, .06, 0, wy + .02, -2.2).box(.06, .05, .7, -.78, wy + .02, -1.86).box(.06, .05, .7, .78, wy + .02, -1.86); rim.mesh(mat({ env: .35 }), well, { crease: 40 });
  const tire = new Build().ink('#17161c'); tire.at(-.36, wy + .06, -1.86, 0, 0, 0).tube(.27, .27, .1, 14, 0).at(-.36, wy + .1, -1.86).ink('#8c91a4').tube(.15, .15, .03, 12, .0); tire.mesh(mat({ env: .25 }), well, { crease: 40 });
  const cas = new Build(); bevel(cas.ink('#3a3d28'), .56, .17, .32, .34, wy + .09, -1.88, .03); cas.ink('#d8b24a').box(.07, .045, .02, .34, wy + .12, -1.715).box(.05, .12, .018, .17, wy + .1, -1.718).box(.05, .12, .018, .51, wy + .1, -1.718);
  cas.mesh(mat({ env: .55, glow: .1 }), well, { crease: 40 });
  // the lid: a chamfered slab, a painted top plate that takes the dents, a felt liner underneath; it turns about the hinge at the cabin end
  const hinge = group(lean, 0, HINGE_Y, HINGE_Z); hinge.rotation.x = DECK_PITCH;
  const topT = tex(LW, LH, (g) => paintLid(g, 0), { cap: 128, mip: false }), topM = mat({ map: topT, env: .55, glow: .03 });
  const slab = new Build(); bevel(slab.ink('#0e1018'), LID_W, LID_T, LID_L, 0, LID_T / 2, -LID_L / 2, .03); slab.mesh(mat({ env: .45 }), hinge, { crease: 40 });
  const hw = LID_W / 2 - .04, hl = LID_L / 2 - .035, cz = -LID_L / 2, ty = LID_T + .014;
  new Build().ink('#ffffff').quad([-hw, ty, cz + hl], [hw, ty, cz + hl], [hw, ty, cz - hl], [-hw, ty, cz - hl], 1, 1, [1, 1, 0, 0]).mesh(topM, hinge);
  const liner = tex(32, 32, (g) => { rect(g, 0, 0, 32, 32, '#4a4a54'); speckle(g, 0, 0, 32, 32, 120, .25, .2, 1); for (let i = 0; i < 4; i++) rect(g, 0, 4 + i * 8, 32, 1, 'rgba(0,0,0,.28)'); rect(g, 13, 13, 6, 6, '#c8b070'); }, { cap: 32 });
  new Build().ink('#ffffff').quad([-hw, -.014, cz - hl], [hw, -.014, cz - hl], [hw, -.014, cz + hl], [-hw, -.014, cz + hl]).mesh(mat({ map: liner }), hinge);
  const S = { hits: 0, open: false, t: 0, shake: 0, rattle: 0, bounce: 0, ang: 0, painted: -1 };
  const T = {
    root, lean, hinge, state: S,
    /** where in the world the lid's tail edge is (for sparks): the point on the lid x metres across, y above the deck */
    world(x = 0, y = .15, z = -1.9) { const v = new V3(x, y, z); lean.updateWorldMatrix(true, false); return v.applyMatrix4(lean.matrixWorld); },
    setHits(n) { n = Math.max(0, Math.min(8, n | 0)); if (n === S.painted) return; S.painted = n; paintLid(topT.image.getContext('2d'), n); topT.needsUpdate = true; },
    hit() { S.shake = 1; },
    open() { if (S.open) return; S.open = true; S.t = 0; },
    reset() { S.open = false; S.t = 0; S.shake = 0; S.ang = 0; this.setHits(0); hinge.rotation.set(DECK_PITCH, 0, 0); hinge.position.y = HINGE_Y; hinge.position.x = 0; },
    /** every frame: `hp` punches left of `max` (the lock gives a little as the last ones land), dt in game seconds, clock for the wobble */
    frame(dt, hp, max, clock, forceOpen) {
      if (forceOpen && !S.open) { S.open = true; S.t = 1.5; }
      this.setHits(Math.round(max - hp));
      let ang = 0, jx = 0, jy = 0;
      if (S.open) {
        S.t += dt; const u = clamp(S.t / .52, 0, 1.5); ang = 1.26 * (u >= 1 ? 1 : easeBack(u * .999)) ; if (u >= 1) ang += .035 * Math.sin((S.t - .52) * 11) * Math.exp(-(S.t - .52) * 3.2);
        if (u < 1) jy = .02 * Math.sin(u * Math.PI);
      } else {
        const give = clamp((max - hp - 4) / 4, 0, 1);                                      // from the fifth punch on the latch gives: the lid lifts a crack and rattles
        ang = give * .05 + (hp <= 1 && max - hp > 6 ? .018 * Math.sin(clock * 21) : 0);
        S.shake = Math.max(0, S.shake - dt * 3.4); const k = S.shake; jx = Math.sin(clock * 83) * .014 * k; jy = -.012 * k * Math.abs(Math.sin(clock * 52)); ang -= .035 * k;
      }
      hinge.rotation.x = DECK_PITCH + ang; hinge.position.set(jx, HINGE_Y + jy, HINGE_Z); well.visible = S.open || ang > .03;   // what is under the lid is only drawn once the lid is up (the deck is solid)
    },
  };
  T.setHits(0);
  return T;
}

// ---------------------------------------------------------------- the gun out of the trunk
/** A pistol that gleams gold (the Pack-a-Punch tint) and a halo, that tumbles out of the trunk on an arc and then lies where Blood put the pickup. */
export function makeGift(scene) {
  const g = group(scene), inner = group(g); const gun = makeGun('pistol', inner, true); gun.scale.setScalar(2.9); gun.position.set(0, -.06, -.28); g.visible = false;
  const S = { t: -1, from: new V3(), to: new V3(), landed: false };
  return {
    g, gun,
    /** start the flight: from the trunk to the spot on the ground */
    fly(from, to) { S.t = 0; S.from.copy(from); S.to.copy(to); S.landed = false; g.visible = true; },
    reset() { S.t = -1; g.visible = false; S.landed = false; },
    get flying() { return S.t >= 0 && S.t < 1; },
    get landed() { return S.landed; },
    /** returns the world position to put glints at, or null when hidden. `rest` is where the pickup lies (Blood's x, z). */
    frame(dt, clock, rest, arcTime = .75) {
      if (S.t < 0 && !rest) { g.visible = false; return null; }
      let x, y, z;
      if (S.t >= 0 && S.t < 1) {
        S.t = Math.min(1, S.t + dt / arcTime); const u = S.t; x = lerp(S.from.x, S.to.x, u); z = lerp(S.from.z, S.to.z, u); y = lerp(S.from.y, .55, u) + 2.6 * Math.sin(u * Math.PI);
        inner.rotation.set(u * 9.5, u * 7, u * 3.1); if (u >= 1) S.landed = true;
      } else if (rest) {
        x = rest.x; z = rest.z; const b = Math.sin(clock * 3.2) * .08; y = .62 + b; inner.rotation.set(0, clock * 1.1, .12 * Math.sin(clock * 2));
        if (!S.landed) { S.landed = true; S.t = 1; }
      } else { g.visible = false; return null; }
      g.visible = true; g.position.set(x, y, z); tintGun(gun, 3, clock); return g.position;
    },
  };
}

// ---------------------------------------------------------------- the hero's fists
// Torso-space targets of the hands (the rig's reach() works in the torso's space: x to the hero's left, y up the back, z forward). The shoulders stand at x = +-.195, y = .425.
const GUARD_L = [.13, .52, .30], GUARD_R = [-.10, .50, .26], POLE_L = [.7, -.8, .1], POLE_R = [-.7, -.8, .1];
const PUNCH_T = [.26, .30, .42];   // seconds a jab, a hook and an uppercut take to throw and come back
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const cubic = (a, b, c, k) => { const u = 1 - k; return [u * u * a[0] + 2 * u * k * b[0] + k * k * c[0], u * u * a[1] + 2 * u * k * b[1] + k * k * c[1], u * u * a[2] + 2 * u * k * b[2] + k * k * c[2]]; };
/** The punch envelope: 0 at the start, 1 at the moment of impact (35 % of the way), back to 0 at the end. */
const env = (u) => u < .35 ? easeOut(u / .35) : u < .5 ? 1 : 1 - ease((u - .5) / .5);
/** How far into a swing, 0 to 1 (>= 1 when it is over): `swt` seconds since it left, `swk` which punch. */
export const swing = (swt, swk) => swt / PUNCH_T[swk | 0];
/** Fists up: the guard of a boxer, legs walking or planted, and the combo thrown on top of it. `S`: { swt, swk, moving, run }. Returns the hand positions in torso space (for trails). */
export function poseFists(h, t, S) {
  const k = S.swk | 0, u = swing(S.swt, k), p = u < 1 ? env(u) : 0, hands = { L: GUARD_L, R: GUARD_R };
  if (S.moving) POSE.walk(h, t, 0, 1.3); else { POSE.idle(h, t, 0); h.hips.position.y = .9; h.leg.L.hp.rotation.set(-.24, 0, .06); h.leg.R.hp.rotation.set(.3, 0, -.06); h.leg.L.kn.rotation.set(.16, 0, 0); h.leg.R.kn.rotation.set(.04, 0, 0); }
  let yaw = -.12, pitch = .08, rise = 0;
  const bob = Math.sin(t * 5.1) * (S.moving ? .01 : .006);
  let lead = GUARD_L, cross = GUARD_R;
  if (u < 1) {
    if (k === 0) { lead = mix3(GUARD_L, [.14, .50, .57], p); yaw = -.12 + .22 * p; pitch = .08 + .1 * p; }                                       // the jab: the lead hand shoots straight out
    else if (k === 1) {                                                                                                                             // the hook: the rear hand swings in from the side, the body turns with it
      const a = cubic([-.10, .50, .26], [-.50, .46, .20], [.02, .46, .44], clamp((u - .12) / .55, 0, 1));
      cross = u < .12 ? mix3(GUARD_R, [-.30, .48, .16], ease(u / .12)) : u < .67 ? a : mix3(a, GUARD_R, ease((u - .67) / .33));
      yaw = lerp(-.32, .42, ease(clamp(u / .45, 0, 1))) * (u < .75 ? 1 : 1 - ease((u - .75) / .25)) - .12 * (u >= .75 ? ease((u - .75) / .25) : 0);
      pitch = .1 + .08 * p;
    } else {                                                                                                                                        // the uppercut: dip, then drive up with the legs and the shoulder
      const dip = u < .22 ? ease(u / .22) : 0, up = u < .22 ? 0 : clamp((u - .22) / .22, 0, 1), back = u < .5 ? 0 : ease((u - .5) / .5);
      const lo = [-.12, .14, .22], hi = [-.04, .68, .42];
      cross = back > 0 ? mix3(hi, GUARD_R, back) : up > 0 ? mix3(lo, hi, easeOut(up)) : mix3(GUARD_R, lo, dip);
      rise = (up > 0 ? .07 * easeOut(up) : -.11 * dip) * (1 - back); yaw = -.12 + .26 * up * (1 - back); pitch = .08 - .22 * up * (1 - back) + .12 * dip;
    }
  }
  h.hips.position.y += rise; h.hips.rotation.y = yaw * .35;   /* SET, not add: the shared poses never reset the hips' yaw, so `+=` turned the whole body a little more every frame (the hero drifted away from the aim) */ h.torso.rotation.set(pitch + h.torso.rotation.x * .2, yaw + h.torso.rotation.y * .2, 0); h.head.rotation.set(.08 - pitch * .5, -yaw * .6, 0);
  h.reach('L', lead[0], lead[1] + bob, lead[2], POLE_L); h.reach('R', cross[0], cross[1] + bob, cross[2], POLE_R);
  return { L: lead, R: cross, p, k, u };
}

// ---------------------------------------------------------------- wraps on the fists, and the bandolier
const WRAP = () => tex(32, 16, (g) => { rect(g, 0, 0, 32, 16, '#e4dcc6'); for (let i = 0; i < 5; i++) rect(g, 0, 1 + i * 3, 32, 1, 'rgba(110,90,60,.45)'); for (let i = 0; i < 8; i++) rect(g, 2 + i * 4, 0, 1, 16, 'rgba(110,90,60,.2)'); speckle(g, 0, 0, 32, 16, 40, .3, .1, 1); rect(g, 0, 15, 32, 1, 'rgba(60,40,20,.5)'); }, { cap: 32 });
/** Tape on both hands and wrists: white bands that make a fist readable at the size of the game. Added once per hero rig; `visible` toggles with the empty hands. */
export function addWraps(h) {
  if (h.wraps) return h.wraps; const m = mat({ map: WRAP(), glow: .14 }), parts = [];
  for (const s of ['L', 'R']) {
    const hand = h.arm[s].hand, el = h.arm[s].el, sg = h.arm[s].s;
    const knuckles = new Build().ink('#ffffff'); bevel(knuckles, .086, .07, .068, 0, -.05, .004, .014); parts.push(knuckles.mesh(m, hand, { crease: 50 }));                     // the fist
    const wrist = new Build().ink('#ffffff'); wrist.at(0, -.2, 0).tube(.056, .052, .07, 8, 0); parts.push(wrist.mesh(m, el, { crease: 50 }));                                  // the wrist band
    const bits = new Build().ink('#c9bf9c'); bits.box(.09, .012, .012, 0, -.02, .03).box(.012, .05, .012, sg * -.043, -.06, .02); parts.push(bits.mesh(mat({ glow: .1 }), hand));      // loose ends
  }
  h.wraps = { parts, set(on) { for (const p of parts) p.visible = on; } }; return h.wraps;
}
/** An ammunition sling across the chest: a leather strap and brass cartridges; `set(n)` (the Bandolier level, 0 to 4) shows 3 + 2n rounds. Three meshes whatever the level (the rounds are rebuilt when the level changes). Added once per rig. */
export function addBandolier(h) {
  if (h.sling) return h.sling; const strap = mat({ tint: '#5a3a24', env: .15, glow: .06 }), brass = mat({ tint: '#e0b64a', env: .9, glow: .2 }), tip = mat({ tint: '#a05a3a', env: .5 });
  const g = group(h.torso), A = new V3(-.17, .47, .075), B = new V3(.00, .27, .14), C = new V3(.165, .07, .105);
  const sb = new Build().ink('#ffffff'); sb.beam(A.toArray(), B.toArray(), .045, .03).beam(B.toArray(), C.toArray(), .045, .03); sb.mesh(strap, g, { crease: 50 });
  const m1 = new THREE.Mesh(new THREE.BufferGeometry(), brass), m2 = new THREE.Mesh(new THREE.BufferGeometry(), tip); g.add(m1); g.add(m2); let level = -1;
  const rounds = (n) => {
    const N = 3 + n * 2, b1 = new Build().ink('#ffffff'), b2 = new Build().ink('#ffffff');
    for (let i = 0; i < N; i++) { const u = (i + .5) / N, P = u < .5 ? A.clone().lerp(B, u * 2) : B.clone().lerp(C, (u - .5) * 2), ang = (u < .5 ? Math.atan2(B.y - A.y, B.x - A.x) : Math.atan2(C.y - B.y, C.x - B.x)) - Math.PI / 2;
      b1.at(P.x, P.y, P.z + .02, 0, 0, ang).tube(.016, .015, .06, 6, -.03); b2.at(P.x, P.y, P.z + .02, 0, 0, ang).tube(.012, .004, .026, 6, .03); }
    m1.geometry.dispose(); m2.geometry.dispose(); m1.geometry = b1.geo({ crease: 50 }); m2.geometry = b2.geo({ crease: 50 });
  };
  h.sling = { g, set(n) { g.visible = n > 0; if (n > 0 && n !== level) { level = n; rounds(n); } } }; g.visible = false; return h.sling;
}
