// Round 6, the bosses package's shell side: the poses, warnings, rings, sparks and bars of THE WARDEN and THE HOUNDMASTER. Blood owns every rule (blood/bosses2.blood); this file only draws.
// ctx is the same context createCombatFx and createBaseFx get ({ THREE, scene, stage, world, hero, el, hud, blood, sound, f, emit, spray, mist, burst, toast, banner, say, pop, clock, ... }), plus the helpers
// game.js adds next to its boss code: shake(v), boom(x, z, col, d), freeze(d), yaw(i), cross().
// What is drawn here, by the state Blood writes (H.BKIND 3 Warden, 4 Houndmaster; H.BSTATE and H.BTIME say what he is doing; B2 slots in layout.js):
//   WARDEN   state 1 baton slam wind-up: a red disc the size of the shockwave fills up; the baton goes up and comes down; the shockwave ring, dust and a camera kick land with the hit.
//            state 2 charge wind-up: his visor and baton glow white-hot, a lane to the hero locks in the last quarter second; state 3 the charge: dust trail. State 8 the roar.
//            The helmet takes hits as sparks (E_HIT with the helmet on), has its own bar under the boss bar, and when it breaks (E_HELMET) it flies off, bounces and rings on the street.
//   HOUNDMASTER  keeps away (walks backwards with the legs going the right way), his lantern light pools on the ground and flares when he whistles; state 6 the whistle: rings leave his mouth;
//            then the pack comes up out of smoke round him; state 7 the chain: an amber ring, then a lash.
import { makeHelmetProp } from './bossart.js';
import { B2, H, ZB, ZS } from './layout.js';
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, rr = (a, b) => a + Math.random() * (b - a);
const RIGS = new Set(['warden', 'wardenbare', 'houndmaster']);
const SLAM_R = 7.5;   // the radius of the baton slam in Blood (b2_brain); the barricades are told 8.5
export function createBossesFx(ctx) {
  const S = { rig: null, dt: 1 / 60, slamT: -9, lashT: -9, whistleT: -9, howlT: -9, rollT: -9, helmetT: -9, lockX: 0, lockZ: 1, locked: false, last: null, P: null, sparkT: 0, helmets: [], rings: [], smoke: [], hud: null, hudHelm: 1, hudBroke: -9, pose: null, backing: 0, lastBoss: -1, prevHelm: 0 };
  const f0 = () => ctx.f, now = () => ctx.clock();
  const boss = (f) => { if (!(f[H.BOSSHP] > 0)) return null; const o = ZB + (f[H.BIDX] | 0) * ZS; return f[o] && f[o + 1] === 3 ? o : null; };
  // ---------------------------------------------------------------- a loose helmet
  function flyHelmet(x, y, z, scale, awayX, awayZ) {
    const g = makeHelmetProp(); g.userData.role = 'bossHelmet'; g.scale.setScalar(scale); g.position.set(x, y, z); ctx.scene.add(g);
    S.helmets.push({ g, x, y, z, vx: awayX * 2.4 + rr(-1, 1), vy: 9.5, vz: awayZ * 2.4 + rr(-1, 1), wx: rr(-9, 9), wy: rr(-6, 6), wz: rr(-9, 9), bounces: 0, rest: 0, age: 0, r: .22 * scale });
  }
  function stepHelmets(dt) {
    for (let i = S.helmets.length - 1; i >= 0; i--) {
      const h = S.helmets[i]; h.age += dt;
      if (h.rest <= 0) {
        h.vy -= 24 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.g.rotation.x += h.wx * dt; h.g.rotation.y += h.wy * dt; h.g.rotation.z += h.wz * dt;
        if (h.y < h.r) {
          h.y = h.r; h.bounces++;
          if (Math.abs(h.vy) > 2.2) { h.vy = -h.vy * .42; h.vx *= .62; h.vz *= .62; h.wx *= .6; h.wy *= .6; h.wz *= .6; ctx.sound.play('ping', { gain: .5, rate: .55 + .1 * h.bounces, pan: 0 }); for (let k = 0; k < 6; k++) ctx.emit(1, h.x, .15, h.z, rr(-3, 3), rr(1, 4), rr(-3, 3), rr(.15, .3), rr(.07, .13), 1, .85, .45, 1, 14); ctx.shake(.25); }
          else { h.vy = 0; h.rest = 1; h.settle = 0; }
        }
      } else {   // it rolls to a stop, then lies on its side
        h.vx *= 1 - dt * 3; h.vz *= 1 - dt * 3; h.x += h.vx * dt; h.z += h.vz * dt; h.settle += dt; h.g.rotation.x = lerp(h.g.rotation.x, 1.45, 1 - Math.exp(-dt * 5)); h.g.rotation.z = lerp(h.g.rotation.z, 0, 1 - Math.exp(-dt * 5)); h.wx = h.wy = h.wz = 0;
      }
      const sink = h.age > 9 ? (h.age - 9) / 1.2 : 0; h.g.position.set(h.x, h.y - sink * 1.2, h.z);
      if (sink >= 1) { ctx.scene.remove(h.g); h.g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); S.helmets.splice(i, 1); }
    }
  }
  // ---------------------------------------------------------------- the rig: parts, glow, poses
  const parts = (z) => {
    if (z.bp) return z.bp; const bp = z.bp = { shield: null, baton: null, lantern: null, chain: null, glow: null, px: 0, pz: 0, ready: false, swing: 0 };
    z.g.traverse((o) => { const r = o.userData && o.userData.role; if (r) bp[r] = o; if (o.isMesh && o.material && o.material.defines && o.material.defines.UNLIT && !bp.glow) bp.glow = o.material; });
    return bp;
  };
  function poseWarden(z, f, o, dt) {
    const bp = parts(z), P = S.PW || (S.PW = { lean: .1, hip: .92, R: -2.45, Lsh: -.7, Lel: -1.9, head: 0, glow: .55, spread: 0 }), st = f[H.BSTATE] | 0, bt = Math.max(0, f[H.BTIME]), tl = Math.max(.05, f[B2.TELT]), u = (st === 1 || st === 2) ? clamp(1 - bt / tl) : 0, since = now() - S.slamT;
    let lean = .1, hip = .92, R = -2.45, Lsh = -.7, Lel = -1.9, head = .04, glow = .55, spread = 0, k = 1 - Math.exp(-dt * 11);
    if (st === 1) { const e = ease(u); R = lerp(-2.45, -3.45, e); lean = lerp(.1, -.34, e); head = lerp(.04, -.25, e); hip = .92 + .03 * e; Lsh = -.55; Lel = -2.1; glow = .55 + 1.1 * e; }
    else if (st === 2) { const e = ease(u); hip = .92 - .15 * e; lean = lerp(.1, .5, e); R = lerp(-2.45, -3.0, e); Lsh = lerp(-.7, -1.15, e); Lel = lerp(-1.9, -2.3, e); head = .1 * e; glow = .55 + 2.4 * e; }
    else if (st === 3) { hip = .76; lean = .78; R = -3.2; Lsh = -1.0; Lel = -2.2; head = .2; glow = 3; k = 1 - Math.exp(-dt * 18); }
    else if (st === 8) { const e = ease(clamp((1.5 - bt) / .35)); lean = lerp(.1, -.42, e); head = lerp(.04, -.6, e); R = lerp(-2.45, -3.3, e); Lsh = lerp(-.7, -.2, e); Lel = lerp(-1.9, -.9, e); spread = e; glow = .55 + 1.2 * e; hip = .92 + .02 * e; }
    else if (st === 4) { glow = .75; lean = .22; }
    if (since >= 0 && since < 1.1) { // the baton comes down: a fast strike, then it comes back up slowly
      const a = ease(since / .13), b = ease((since - .25) / .85); R = lerp(R, -.85, a * (1 - b)); lean = lerp(lean, .62, a * (1 - b)); head = lerp(head, .25, a * (1 - b)); k = 1 - Math.exp(-dt * (since < .2 ? 40 : 8)); hip = lerp(hip, .84, a * (1 - b)); glow = Math.max(glow, 2.2 * (1 - clamp(since / .9)));
    }
    P.lean += (lean - P.lean) * k; P.hip += (hip - P.hip) * k; P.R += (R - P.R) * k; P.Lsh += (Lsh - P.Lsh) * k; P.Lel += (Lel - P.Lel) * k; P.head += (head - P.head) * k; P.glow += (glow - P.glow) * (1 - Math.exp(-dt * 9)); P.spread += (spread - P.spread) * k;
    z.hips.position.y += P.hip - .92; z.torso.rotation.x = P.lean; z.torso.rotation.y *= .35; z.torso.rotation.z *= .4; z.head.rotation.x = P.head; z.head.rotation.y *= .3;
    z.arm.R.sh.rotation.set(P.R * .58, -.08 - .25 * P.spread, -.12 - .5 * P.spread); z.arm.R.el.rotation.set(Math.min(0, P.R * .42), 0, 0);
    z.arm.L.sh.rotation.set(P.Lsh, 0, .0 + .25 * P.spread); z.arm.L.el.rotation.set(P.Lel, 0, 0);
    if (bp.shield) bp.shield.rotation.set(-.05 + .22 * P.spread, -.12, 0);
    if (bp.glow) bp.glow.uniforms.uGlow.value = P.glow;
  }
  function poseHound(z, f, o, dt, slot) {
    const bp = parts(z), P = S.PH || (S.PH = { lean: .08, Rs: -.25, Re: -.35, Ls: -.3, Le: -.55, head: 0, glow: .75 }), st = f[H.BSTATE] | 0, bt = Math.max(0, f[H.BTIME]), tl = Math.max(.05, f[B2.TELT]), u = (st === 6 || st === 7) ? clamp(1 - bt / tl) : 0, since = now() - S.lashT, sw = now() - S.whistleT;
    const x = f[o + 2], zz = f[o + 3], yaw = z.g.rotation.y, mvx = (x - bp.px) / Math.max(dt, .001), mvz = (zz - bp.pz) / Math.max(dt, .001), back = bp.ready ? mvx * Math.sin(yaw) + mvz * Math.cos(yaw) : 0; bp.px = x; bp.pz = zz; bp.ready = true;
    S.backing += ((back < -.6 ? 1 : 0) - S.backing) * (1 - Math.exp(-dt * 8));
    let lean = .08, hip = .92, Rs = -.25, Re = -.35, Rz = .0, Ls = -.3, Le = -.55, Lz = .12, head = .0, glow = .75, k = 1 - Math.exp(-dt * 11);
    if (st === 6) { const e = ease(u * 1.3); Rs = lerp(-.25, -1.3, e); Re = lerp(-.35, -2.5, e); Rz = .5 * e; Ls = lerp(-.3, -2.8, e); Le = lerp(-.55, -.25, e); head = lerp(0, -.28, e); lean = lerp(.08, -.12, e); glow = .75 + 1.7 * e; }
    else if (st === 7) { const e = ease(u); Rs = lerp(-.25, .7, e); Re = lerp(-.35, -.1, e); lean = lerp(.08, -.2, e); head = -.1 * e; glow = .9; }
    else if (st === 4) glow = .95;
    if (since >= 0 && since < .9) { const a = ease(since / .1), b = ease((since - .2) / .7); Rs = lerp(Rs, -1.75, a * (1 - b)); Re = lerp(Re, -.25, a * (1 - b)); lean = lerp(lean, .4, a * (1 - b)); }
    if (sw >= 0 && sw < 1.4) glow = Math.max(glow, 2.6 * (1 - sw / 1.4));
    glow += .12 * Math.sin(now() * 9) * Math.sin(now() * 3.7);   // a candle flame wavers
    const Q = (n, v) => { P[n] += (v - P[n]) * k; };
    Q('lean', lean); Q('Rs', Rs); Q('Re', Re); Q('Ls', Ls); Q('Le', Le); Q('head', head); P.glow += (glow - P.glow) * (1 - Math.exp(-dt * 12));
    z.torso.rotation.x = P.lean; z.torso.rotation.y *= .5; z.head.rotation.x = P.head;
    z.arm.R.sh.rotation.set(P.Rs, 0, -.1 + Rz * 1); z.arm.R.el.rotation.set(Math.min(0, P.Re), 0, 0); z.arm.L.sh.rotation.set(P.Ls, 0, .14); z.arm.L.el.rotation.set(Math.min(0, P.Le), 0, 0);
    // the legs: backing away, they must go the other way round
    const w = f[o + 8] + slot, dirn = 1 - 2 * S.backing;
    for (const s of ['L', 'R']) { const q = z.leg[s].s * Math.sin(w), uu = z.leg[s].s * Math.cos(w); z.leg[s].hp.rotation.set(-.62 * q * dirn, 0, 0); z.leg[s].kn.rotation.set(Math.max(0, .9 * uu) * (1 + .1 * dirn), 0, 0); }
    // the lantern and the chain hang straight down whatever the arm does
    const sway = .12 * Math.sin(now() * 3.1);
    if (bp.lantern) bp.lantern.rotation.set(-(z.arm.L.sh.rotation.x + z.arm.L.el.rotation.x + z.torso.rotation.x) + sway, 0, -z.arm.L.sh.rotation.z * .6);
    if (bp.chain) bp.chain.rotation.set(-(z.arm.R.sh.rotation.x + z.arm.R.el.rotation.x + z.torso.rotation.x) + .1 * Math.sin(now() * 2.3 + 1), 0, 0);
    if (bp.glow) bp.glow.uniforms.uGlow.value = P.glow;
  }
  // ---------------------------------------------------------------- the events
  function onHit(x, z, dx, dz) {   // a bullet on the helmet: sparks and a ring, no blood
    const n = now(); if (n - S.sparkT < .035) return; S.sparkT = n;
    for (let k = 0; k < 6; k++) ctx.emit(1, x, rr(1.3, 2.2), z, -dx * rr(1, 5) + rr(-3, 3), rr(.5, 4), -dz * rr(1, 5) + rr(-3, 3), rr(.12, .3), rr(.05, .1), 1, rr(.7, .95), .4, 1, 14);
    ctx.emit(1, x, 1.6, z, 0, 0, 0, .09, .5, 1, .9, .6, 1, 0); ctx.sound.play('ping', { gain: .55, rate: 1.1 + Math.random() * .6 }); ctx.cross && ctx.cross();
  }
  function slamFx(x, z) {
    S.slamT = now(); ctx.shake(1.5); ctx.boom(x, z, [1.5, .8, .45], .45); ctx.freeze(.05);
    S.rings.push({ x, z, t: 0, d: .6, r: SLAM_R, col: [1, .55, .3] }); S.rings.push({ x, z, t: -.08, d: .75, r: SLAM_R * .7, col: [1, .85, .5] });
    for (let k = 0; k < 46; k++) { const a = rr(0, TAU), v = rr(4, 10); ctx.emit(0, x + Math.sin(a) * 1.4, rr(.1, .6), z + Math.cos(a) * 1.4, Math.sin(a) * v, rr(.4, 2), Math.cos(a) * v, rr(.5, 1), rr(.8, 1.6), .55, .5, .5, 0, -1); }
    for (let k = 0; k < 14; k++) { const a = rr(0, TAU), v = rr(2, 7); ctx.emit(1, x + Math.sin(a) * 1.6, .2, z + Math.cos(a) * 1.6, Math.sin(a) * v, rr(3, 8), Math.cos(a) * v, rr(.3, .6), rr(.06, .12), 1, .8, .4, 1, 16); }
    ctx.sound.play('gate', { gain: .9, rate: .8 }); ctx.sound.play('boss', { gain: .6, rate: 1.7 });
  }
  function helmetBreak(x, z) {
    const f = f0(), o = boss(f), rig = S.rig, sc = rig && rig.g ? rig.g.scale.y : 3, hp = new ctx.THREE.Vector3(x, 3.2, z);
    if (rig && rig.head) { rig.g.updateMatrixWorld(true); rig.head.getWorldPosition(hp); }
    const px = f[H.PX], pz = f[H.PZ]; let ax = x - px, az = z - pz; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    flyHelmet(hp.x, hp.y + .3, hp.z, sc, ax, az);
    S.helmetT = now(); ctx.shake(1.6); ctx.freeze(.14); ctx.boom(x, z, [1.6, 1.2, .8], .5);
    for (let k = 0; k < 40; k++) { const a = rr(0, TAU), v = rr(2, 9); ctx.emit(1, hp.x, hp.y, hp.z, Math.sin(a) * v, rr(0, 7), Math.cos(a) * v, rr(.3, .8), rr(.06, .14), 1, rr(.75, 1), .4, 1, 14); }
    for (let k = 0; k < 14; k++) ctx.emit(0, hp.x + rr(-.4, .4), hp.y + rr(-.3, .3), hp.z + rr(-.4, .4), rr(-1.5, 1.5), rr(.5, 2), rr(-1.5, 1.5), rr(.4, .7), rr(.5, 1), .6, .6, .62, 0, -1);
    S.rings.push({ x, z, t: 0, d: .55, r: 6.5, col: [1, .75, .4] });
    ctx.pop && ctx.pop('HELMET BROKEN', x, 4.6, z, '#ffe23e', 40);
    ctx.sound.play('rage', { gain: .9, rate: .5 }); ctx.sound.play('glass', { gain: .6, rate: .6 }); ctx.sound.play('ping', { gain: .7, rate: .45 });
    S.hudBroke = now();
  }
  function packFx(x, z, n) {   // the pack comes up out of smoke round the Houndmaster
    S.whistleT = now(); ctx.shake(.5); ctx.boom(x, z, [1, .6, .3], .3);
    for (let k = 0; k < 18; k++) { const a = k / 18 * TAU + rr(-.2, .2), r = 3.2 + rr(-.5, .5); ctx.emit(0, x + Math.sin(a) * r, rr(.1, .8), z + Math.cos(a) * r, Math.sin(a) * rr(.3, 1.2), rr(.5, 1.8), Math.cos(a) * rr(.3, 1.2), rr(.7, 1.2), rr(.9, 1.6), .22, .2, .24, 0, -1); }
    for (let k = 0; k < 16; k++) { const a = rr(0, TAU), r = 3.2; ctx.emit(1, x + Math.sin(a) * r, rr(.2, 1.2), z + Math.cos(a) * r, 0, rr(.5, 2), 0, rr(.3, .6), rr(.1, .2), 1, .25, .12, 1, -1); }   // red eyes in the smoke
    S.rings.push({ x, z, t: 0, d: .7, r: 3.8, col: [1, .5, .22] });
    ctx.sound.play('wave', { gain: .7, rate: .55 }); ctx.sound.play('spawn', { gain: .8, rate: .7 });
  }
  return {
    colliders: [], interactables: [],
    key(e, f) { return false; },
    reset() { for (const h of S.helmets) { ctx.scene.remove(h.g); } S.helmets.length = 0; S.rings.length = 0; S.slamT = S.lashT = S.whistleT = S.helmetT = -9; S.hudBroke = -9; S.PW = S.PH = null; S.rig = null; S.locked = false; S.lastBoss = -1; },
    event(t, x, z, a, b, c) {
      const f = f0();
      if (t === 2) {   // E_HIT: a = zombie kind. A hit on the Warden's helmet is sparks, not blood.
        if ((a | 0) === 3 && f[H.BKIND] === 3 && f[B2.HSTATE] === 1) { onHit(x, z, b, c); return true; }
        return false;
      }
      if (t === 109) { helmetBreak(x, z); return true; }
      if (t !== 108) return false;
      const k = a | 0, code = b | 0;
      if (k === 3) {
        if (code === 1) { ctx.sound.play('rage', { gain: .6, rate: .6 }); }                                              // baton up
        else if (code === 2) slamFx(x, z);                                                                                // baton down
        else if (code === 3) { S.locked = false; ctx.sound.play('rage', { gain: .7, rate: .75 }); }                       // charge wind-up
        else if (code === 4) { ctx.sound.play('boss', { gain: .8, rate: 1.1 }); ctx.shake(.5); }                         // charging
        else if (code === 6) { ctx.shake(.9); ctx.freeze(.04); ctx.sound.play('glass', { gain: .5, rate: .8 }); for (let q = 0; q < 12; q++) ctx.emit(1, x, rr(.3, 1.6), z, rr(-5, 5), rr(1, 6), rr(-5, 5), rr(.2, .5), rr(.06, .12), 1, .8, .4, 1, 16); }   // a turret ripped
        else if (code === 7) { ctx.shake(1.1); ctx.freeze(.06); ctx.boom(x, z, [1.4, 1, .6], .3); ctx.sound.play('gate', { gain: .7, rate: 1.3 }); ctx.burst(x, z, [1, .8, .4]); }   // the shield bash lands
        else if (code === 8) { ctx.sound.play('glass', { gain: .35, rate: .7 }); ctx.emit(1, x + rr(-.8, .8), rr(.5, 1.5), z + rr(-.8, .8), rr(-2, 2), rr(1, 4), rr(-2, 2), .3, .08, 1, .8, .4, 1, 14); }   // at the generator
      } else if (k === 4) {
        if (code === 1) { S.whistleT = now(); ctx.sound.play('rage', { gain: .45, rate: 1.9 }); }                          // the whistle
        else if (code === 2) packFx(x, z, c);                                                                             // the pack
        else if (code === 3) { packFx(x, z, c); S.howlT = now(); ctx.shake(.7); ctx.sound.play('rage', { gain: .8, rate: .8 }); }   // a double pack
        else if (code === 4) { ctx.sound.play('rage', { gain: .4, rate: 1.4 }); }                                          // chain up
        else if (code === 5) {                                                                                            // chain lands
          S.lashT = now(); ctx.shake(.8); ctx.boom(x, z, [1.3, .9, .5], .25); S.rings.push({ x, z, t: 0, d: .4, r: 4.6, col: [1, .75, .35] });
          for (let q = 0; q < 16; q++) { const an = rr(0, TAU), v = rr(3, 8); ctx.emit(1, x + Math.sin(an) * 2, .25, z + Math.cos(an) * 2, Math.sin(an) * v, rr(1, 4), Math.cos(an) * v, rr(.2, .4), rr(.06, .11), 1, .8, .4, 1, 14); }
          ctx.sound.play('gate', { gain: .5, rate: 1.7 });
        }
      }
      return true;
    },
    zombie(i, z, f) {
      if (!RIGS.has(z.kind)) return;
      const o = ZB + i * ZS; if (i !== (f[H.BIDX] | 0)) return;
      S.rig = z; const dt = S.dt;
      if (z.kind === 'houndmaster') poseHound(z, f, o, dt, i); else poseWarden(z, f, o, dt);
    },
    nearLabel(near, id, f, fl) { return null; },
    frame(dt, f) {
      S.dt = Math.min(.05, dt || 1 / 60); stepHelmets(S.dt);
      const o = boss(f), k = f[H.BKIND] | 0;
      if (!o || k < 3) { S.PW = S.PH = null; S.locked = false; return; }
      // the lock of the charge lane: in the last quarter second he has chosen
      const st = f[H.BSTATE] | 0;
      if (k === 3 && st === 2) { const u = 1 - f[H.BTIME] / Math.max(.05, f[B2.TELT]); if (u > .75 && !S.locked) { S.locked = true; const dx = f[H.PX] - f[o + 2], dz = f[H.PZ] - f[o + 3], l = Math.hypot(dx, dz) || 1; S.lockX = dx / l; S.lockZ = dz / l; } }
      if (k === 3 && st === 3) { S.lockX = f[H.BDX]; S.lockZ = f[H.BDZ]; if (Math.random() < .9) ctx.emit(0, f[o + 2] - S.lockX * 1.2 + rr(-.8, .8), rr(.1, .5), f[o + 3] - S.lockZ * 1.2 + rr(-.8, .8), -S.lockX * rr(1, 4) + rr(-1, 1), rr(.3, 1.4), -S.lockZ * rr(1, 4) + rr(-1, 1), rr(.4, .8), rr(.8, 1.6), .55, .5, .5, 0, -1); }
      if (k === 3 && st !== 2) S.locked = false;
      // dust off the Warden's feet while he walks; embers off the lantern
      if (k === 4 && Math.random() < dt * 14) { const r = S.rig; if (r && r.bp && r.bp.lantern) { r.g.updateMatrixWorld(true); const p = r.bp.lantern.getWorldPosition(new ctx.THREE.Vector3()); ctx.emit(1, p.x + rr(-.1, .1), p.y - .5, p.z + rr(-.1, .1), rr(-.3, .3), rr(.4, 1), rr(-.3, .3), rr(.5, 1), rr(.04, .08), 1, .6, .2, 1, -.4); } }
    },
    // warnings and bars, drawn into the game's sprite batch (game.js: drawBossFx)
    sprites(air, f, dt) {
      const o = boss(f), t = now(); for (let i = S.rings.length - 1; i >= 0; i--) { const q = S.rings[i]; q.t += dt; if (q.t >= q.d) { S.rings.splice(i, 1); continue; } if (q.t < 0) continue; const u = q.t / q.d, r = q.r * Math.min(1, u * 1.5); for (let k = 0; k < 44; k++) { const a = k / 44 * TAU; air.put(1, q.x + Math.sin(a) * r, .3, q.z + Math.cos(a) * r, 1.0 * (1 - u * .5), q.col[0], q.col[1], q.col[2], .85 * (1 - u), { add: 1 }); } }
      if (!o) return; const k = f[H.BKIND] | 0; if (k < 3) return;
      const bx = f[o + 2], bz = f[o + 3], st = f[H.BSTATE] | 0, bt = Math.max(0, f[H.BTIME]), tl = Math.max(.05, f[B2.TELT]), u = clamp(1 - bt / tl), pul = .7 + .3 * Math.sin(t * 24);
      const A = (kind, x, y, z, s, r, g, b, a) => air.put(kind, x, y, z, s, r, g, b, a, { add: 1 });
      const ring = (cx, cz, r, n, size, col, a, y = .15) => { for (let q = 0; q < n; q++) { const an = q / n * TAU; A(1, cx + Math.sin(an) * r, y, cz + Math.cos(an) * r, size, col[0], col[1], col[2], a); } };
      if (k === 3) {
        if (st === 1) {   // the baton slam: a red disc the size of the shockwave fills up as the baton rises
          const e = ease(u); ring(bx, bz, SLAM_R, 80, .62, [1, .22 + .2 * e, .1], (.35 + .6 * e) * pul); ring(bx, bz, SLAM_R - .5, 80, .5, [1, .3, .12], (.15 + .3 * e) * pul); for (const rf of [.3, .5, .7, .85]) ring(bx, bz, SLAM_R * rf * (.55 + .45 * e), Math.round(60 * rf), .75, [1, .25, .12], .06 + .2 * e);
          A(1, bx, .2, bz, 3 + 5 * e, 1, .25, .1, .3 * e); if (u > .8) ring(bx, bz, SLAM_R, 48, 1.1, [1, .9, .7], (u - .8) * 4 * .8);
        } else if (st === 2 || st === 3) {   // the charge: a lane to where the hero was, locked white-hot at the end
          const dx = st === 3 || S.locked ? S.lockX : f[H.PX] - bx, dz = st === 3 || S.locked ? S.lockZ : f[H.PZ] - bz, l = st === 3 || S.locked ? 1 : (Math.hypot(dx, dz) || 1), ux = dx / l, uz = dz / l, px = -uz, pz = ux, len = 17, hot = S.locked || st === 3, fade = st === 3 ? clamp(bt / 1.25) : 1;
          for (let q = 1; q < 39; q++) { const d = q * len / 38, a = (.3 + .5 * (st === 2 ? ease(u) : 1)) * fade * (hot ? 1.3 : 1); for (const s of [-1, 1]) A(1, bx + ux * d + px * s * 1.9, .12, bz + uz * d + pz * s * 1.9, .34, 1, hot ? .5 : .16, hot ? .22 : .08, a * .9); }
          for (let q = 1; q < 17; q++) { const d = q * len / 16; for (const s of [-1.2, 0, 1.2]) A(1, bx + ux * d + px * s, .1, bz + uz * d + pz * s, 1.0, 1, hot ? .3 : .12, hot ? .12 : .05, (.05 + .12 * (st === 2 ? ease(u) : 1)) * fade); }
          for (let q = 0; q < 6; q++) { const d = ((q + (t * 2.2) % 1) * len / 6), a = .5 * fade * (hot ? 1 : .6 * ease(u)); for (const s of [-.7, 0, .7]) A(1, bx + ux * d + px * s, .13, bz + uz * d + pz * s, .5, 1, hot ? .6 : .2, hot ? .3 : .08, a * .55); }
        }
        if (f[B2.HSTATE] === 1) {   // the helmet's own bar, under the boss bar
          const fr = clamp(f[B2.HELM] / Math.max(1, f[B2.HMAX])), w = 3.4, y = 5.7, hit = f[B2.HELMT] > 0 ? 1 : 0;   // a left-anchored bar: sprite sizes are half widths
          air.put(3, bx, y, bz + .05, w + .14, 0, 0, 0, .9, { sy: .3 }); air.put(3, bx, y, bz + .07, w, .12, .14, .2, 1, { sy: .19 }); if (fr > .01) air.put(3, bx - w * (1 - fr), y, bz + .09, w * fr, .78 + .22 * hit, .84 + .1 * hit, 1, 1, { sy: .19 });
        }
      } else {
        // the lantern: a pool of warm light round his feet that wavers, flares with the whistle
        const flare = f[B2.FLARE], fl = .8 + .2 * Math.sin(t * 7.3) * Math.sin(t * 3.1), rig = S.rig; let lx = bx, ly = 2.2, lz = bz;
        if (rig && rig.bp && rig.bp.lantern) { const p = rig.bp.lantern.getWorldPosition(new ctx.THREE.Vector3()); lx = p.x; ly = p.y - .45; lz = p.z; }
        A(1, lx, .08, lz, 7 + 3 * flare, 1, .6, .25, (.2 + .2 * flare) * fl); A(1, lx, ly, lz, 1.9 + 1.4 * flare, 1, .7, .3, (.5 + .4 * flare) * fl); A(1, lx, ly, lz, .8 + .6 * flare, 1, .95, .7, .8);
        if (st === 6) {   // the whistle: rings leave his mouth, one after another
          for (let q = 0; q < 3; q++) { const ph = ((u * 1.6 - q * .33) % 1 + 1) % 1, r = 1 + ph * 7.5; ring(bx, bz, r, 36, .5, [1, .88, .55], .6 * (1 - ph) * ease(u * 3 + .2)); }
        } else if (st === 7) {   // the chain: an amber ring the size of the lash
          const e = ease(u); ring(bx, bz, 4.4, 30, .6, [1, .6, .2], (.25 + .55 * e) * pul); A(1, bx, .15, bz, 2.4 + 2 * e, 1, .5, .15, .2 * e);
        }
        if (S.howlT > 0 && t - S.howlT < .9) { const p = (t - S.howlT) / .9; ring(bx, bz, 2 + p * 12, 56, .7, [1, .45, .2], .6 * (1 - p)); }
      }
    },
    hud(f) {
      const bar = ctx.el && ctx.el.bossbar; if (!bar) return;
      if (!S.hud) {   // the helmet row, made once, inside the boss bar: an icon in the margin to the left, and a thin steel bar under the red one
        const d = document.createElement('div'); d.id = 'bosshelm'; d.style.cssText = 'position:absolute;left:-70px;top:34px;width:56px;height:50px;display:none;transform-origin:50% 60%';
        d.innerHTML = '<svg viewBox="0 0 56 50" width="56" height="50" style="filter:drop-shadow(0 3px 0 rgba(0,0,0,.8))"><path d="M6 38 C4 18 14 5 28 5 C42 5 52 18 50 38 L46 44 L10 44 Z" fill="#6d7894" stroke="#05040c" stroke-width="3" stroke-linejoin="round"/><path d="M9 33 C8 20 16 9 28 8 C40 9 48 20 47 33 Z" fill="#9aa6c4"/><path d="M26 5 L30 5 L31 22 L25 22 Z" fill="#e8b81e" stroke="#05040c" stroke-width="1.5"/><rect x="11" y="27" width="34" height="8" rx="2" fill="#10131c"/><rect x="14" y="30" width="28" height="2.6" fill="#ff3a22"/><path d="M12 38 H44 L41 44 H15 Z" fill="#2b3040"/>'
          + '<path id="hc1" d="M31 6 L27 15 L33 20 L28 27" fill="none" stroke="#05040c" stroke-width="2.4" stroke-linejoin="round" opacity="0"/><path id="hc2" d="M17 14 L22 20 L15 26 L20 31" fill="none" stroke="#05040c" stroke-width="2.4" stroke-linejoin="round" opacity="0"/><path id="hc3" d="M42 12 L38 20 L44 25 L39 33 L45 36" fill="none" stroke="#05040c" stroke-width="2.4" stroke-linejoin="round" opacity="0"/></svg>';
        const b = document.createElement('div'); b.id = 'bosshbar'; b.className = 'bar'; b.style.cssText = 'height:14px;margin-top:6px;width:84%;margin-left:16%;display:none'; b.innerHTML = '<i style="width:100%;background:linear-gradient(#e2e8fa,#8c9abe 55%,#4a5576)"></i>';
        bar.appendChild(d); bar.appendChild(b); S.hud = { d, b, fill: b.firstChild, cr: [d.querySelector('#hc1'), d.querySelector('#hc2'), d.querySelector('#hc3')] };
      }
      const h = S.hud, o = boss(f), on = !!o && (f[H.BKIND] | 0) === 3, st = f[B2.HSTATE], fr = clamp(f[B2.HELM] / Math.max(1, f[B2.HMAX])), t = now(), since = t - S.hudBroke;
      if (on && st === 1) { h.d.style.display = 'block'; h.b.style.display = 'block'; h.d.style.opacity = 1; h.d.style.transform = 'none'; h.fill.style.width = (fr * 100).toFixed(1) + '%'; const hit = f[B2.HELMT] > 0; if (hit) h.d.style.transform = `translate(${(Math.random() - .5) * 4}px,${(Math.random() - .5) * 3}px)`; h.cr[0].setAttribute('opacity', fr < .75 ? 1 : 0); h.cr[1].setAttribute('opacity', fr < .5 ? 1 : 0); h.cr[2].setAttribute('opacity', fr < .25 ? 1 : 0); }
      else if (on && st === 2 && since >= 0 && since < 1) { h.b.style.display = 'none'; h.d.style.display = 'block'; for (const c of h.cr) c.setAttribute('opacity', 1); h.d.style.opacity = 1 - since; h.d.style.transform = `translate(${(Math.random() - .5) * 10 * (1 - since)}px,${since * 26}px) rotate(${since * 40}deg) scale(${1 + .3 * since})`; }
      else { h.d.style.display = 'none'; h.b.style.display = 'none'; }
    },
  };
}
