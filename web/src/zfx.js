// Round 6, the zombies work package's shell side: what the crawler, the hound, the burner and the dog rounds look like beyond their models (zmodels.js).
// Blood owns every rule (blood/zombies2.blood); this file reads Blood's events (E_ZSPECIAL 104, E_DOGROUND 105) and the state block XR6.Z2, and only draws.
//   E_ZSPECIAL x z a b c: a zombie kind; b 0 spawn (c 0 plain, 1 torn out of a body, 2 up out of a manhole), 1 howl, 2 explosion (c radius), 3 fire pool (c seconds), 4 a crawler is about to appear (c seconds),
//                         5 max ammo dropped (c wave), 6 a pool singed the hero (c health lost), 7 max ammo taken (c guns refilled)
//   state: Z2 + 0 dog round on, Z2 + 28 + 4 i: fire pool i (seconds left, x, z, -), six of them
// The look of it: fire pools are tongues of additive glow with smoke and embers, a burner's flames and embers rise from its head, shoulders and fuel can, a dog round washes the screen and the fog red like a siren
// (all of it on the game clock, so a pause stops it), crawlers rattle a manhole lid before they come up, hounds that run through fire shake sparks and blood off.
import { flashLight, G } from '../kit/ps2.js';
import { XR6 } from './layout.js';
const Z2 = XR6.Z2, P0 = Z2 + 28, POOLS = 6, POOL_R = 1.7, POOL_T = 4, BLAST_T = .6;
const TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
// Sprites.put without its options object (see fput in game.js): same slots, no garbage
function fp(S, kind, x, y, z, size, r, g, b, a, add, sy, vx, vy, vz) { const i = S.k; if (i >= S.n || a <= .003) return; S.p.setXYZ(i, x, y, z); S.s.setXYZW(i, size, sy || size, 0, kind + (add ? 10 : 0)); S.c.setXYZW(i, r, g, b, a); S.vel.setXYZ(i, vx || 0, vy || 0, vz || 0); S.k++; }
const EYES = { hound: [[.056, .04, .11, 1, .2, .12, .2]], burner: [[.075, .15, .2, 1, .7, .25, .12]] };   // (the crawler has none: its face is drawn, and it is meant to be hard to see)   // head-local x y z (mirrored), colour, size
const _v = { x: 0, y: 0, z: 0 };
function at(m, x, y, z) { const e = m.elements; _v.x = e[0] * x + e[4] * y + e[8] * z + e[12]; _v.y = e[1] * x + e[5] * y + e[9] * z + e[13]; _v.z = e[2] * x + e[6] * y + e[10] * z + e[14]; return _v; }
export function createZombiesFx(ctx) {
  const rigs = new Map(), blasts = [], howls = [], rustles = [], drip = new Float32Array(100); let dog = 0, baseFog = null, wash = null, lastDogT = -9, doomT = 0;
  const RED = [.62, .06, .1];
  function ensureWash() {
    if (wash || !ctx.hud) return;
    wash = document.createElement('div'); wash.id = 'zdogwash'; wash.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;z-index:2;background:radial-gradient(ellipse at 50% 46%,rgba(255,24,36,0) 42%,rgba(255,24,36,.24) 78%,rgba(130,0,14,.5) 100%)';
    ctx.hud.appendChild(wash);
  }
  function setFog(k) {   // the fog and the sky blend toward a siren red, and back
    const u = G.uFogC.value; if (!baseFog) { if (k <= 0) return; baseFog = u.clone(); }
    u.set(baseFog.x + (RED[0] - baseFog.x) * k, baseFog.y + (RED[1] - baseFog.y) * k, baseFog.z + (RED[2] - baseFog.z) * k); if (k <= 0) { u.copy(baseFog); baseFog = null; }
  }
  const nearestHole = (x, z) => { let b = null, bd = 1e9; for (const h of ctx.world.holes || []) { const d = Math.hypot(h.x - x, h.z - z); if (d < bd) { bd = d; b = h; } } return bd < 1.2 ? b : null; };
  function fireball(x, z, R) {   // a burner went up: fire, sparks, smoke, a thump of light, a ring of heat
    ctx.shake && ctx.shake(.85); ctx.boom && ctx.boom(x, z, [2.4, 1.1, .3], .5);
    for (let k = 0; k < 26; k++) { const a = rr(0, TAU), v = rr(1, 5.5); ctx.emit(1, x + Math.sin(a) * .25, rr(.2, 1.2), z + Math.cos(a) * .25, Math.sin(a) * v, rr(1.2, 4.2), Math.cos(a) * v, rr(.4, .75), rr(.5, 1.1), 1, rr(.35, .8), .1, 1, -1.5); }
    for (let k = 0; k < 22; k++) { const a = rr(0, TAU), v = rr(3, 11); ctx.emit(3, x, rr(.4, 1.4), z, Math.sin(a) * v, rr(1, 7), Math.cos(a) * v, rr(.4, .85), rr(.07, .13), 1, .78, .28, 1, 10); }
    for (let k = 0; k < 9; k++) ctx.emit(0, x + rr(-.5, .5), rr(.3, 1.2), z + rr(-.5, .5), rr(-1.4, 1.4), rr(1.4, 3.2), rr(-1.4, 1.4), rr(.9, 1.5), rr(.9, 1.6), .16, .13, .13, 0, -1.2);
    blasts.push({ x, z, t: 0, R });
  }
  return {
    colliders: [], interactables: [],
    key() { return false; },
    reset() { rigs.clear(); blasts.length = rustles.length = howls.length = 0; dog = 0; setFog(0); if (wash) wash.style.opacity = '0'; drip.fill(0); },
    event(t, x, z, a, b, c) {
      if (t === 105) {   // the dog round: a banner, the siren
        ctx.banner('DOG ROUND', (b | 0) + ' hellhounds', 'red'); lastDogT = ctx.clock(); ctx.shake && ctx.shake(.5); return true;
      }
      if (t !== 104) return false;
      const kind = a | 0;
      if (b === 0) { if (kind === 5 && c === 1) { ctx.spray(x, z, 0, 0, 14, 4, .35); ctx.mist(x, z, 4, .7); for (let k = 0; k < 8; k++) ctx.emit(3, x + rr(-.3, .3), .2, z + rr(-.3, .3), rr(-1.5, 1.5), rr(1, 3), rr(-1.5, 1.5), rr(.5, .9), rr(.05, .1), .7, .03, .05, 0, 14, rr(.4, .8)); } else if (kind === 6) { for (let k = 0; k < 6; k++) ctx.emit(1, x + rr(-.4, .4), rr(.1, .8), z + rr(-.4, .4), rr(-1, 1), rr(.6, 2), rr(-1, 1), rr(.3, .5), rr(.3, .5), 1, .3, .12, 1, -.5); } }
      else if (b === 1) { howls.push({ x, z, t: 0 }); ctx.shake && ctx.shake(.12); }
      else if (b === 2) fireball(x, z, c || 2.2);
      else if (b === 3) { for (let k = 0; k < 10; k++) { const a2 = rr(0, TAU), r = rr(0, POOL_R); ctx.emit(1, x + Math.sin(a2) * r, .1, z + Math.cos(a2) * r, 0, rr(.6, 2), 0, rr(.3, .6), rr(.4, .8), 1, .5, .1, 1, -1); } }
      else if (b === 4) {
        const h = nearestHole(x, z);
        if (h) rustles.push({ h, x: h.x, z: h.z, t: 0, d: c || .9 }); else { ctx.spray(x, z, 0, 0, 10, 3, .3); ctx.mist(x, z, 3, .6); }   // a lid that shakes, or a body that tears
      }
      else if (b === 5) { for (let k = 0; k < 14; k++) ctx.emit(1, x + rr(-.5, .5), rr(.4, 1.6), z + rr(-.5, .5), rr(-1.2, 1.2), rr(1.5, 4), rr(-1.2, 1.2), rr(.6, 1), rr(.2, .4), 1, .8, .25, 1, 3); }
      else if (b === 6) { for (let k = 0; k < 8; k++) ctx.emit(1, x + rr(-.3, .3), rr(.2, 1.4), z + rr(-.3, .3), rr(-1, 1), rr(1, 3), rr(-1, 1), rr(.4, .7), rr(.25, .5), 1, .5, .1, 1, -1.5); }
      else if (b === 7) { ctx.banner('MAX AMMO', 'every gun refilled', 'gold'); ctx.boom && ctx.boom(x, z, [1.6, 1.4, .5], .5); for (let k = 0; k < 40; k++) { const a2 = rr(0, TAU), v = rr(2, 7); ctx.emit(1, x, rr(.4, 1.6), z, Math.sin(a2) * v, rr(1, 6), Math.cos(a2) * v, rr(.6, 1.1), rr(.16, .34), 1, .82, .28, 1, 8); } }
      return true;
    },
    // every live rig of the new kinds, once a frame (after the crowd has taken it): the burner's glow, embers and the crawler's trail
    zombie(i, z, f) {
      const k = z.kind; if (k !== 'crawler' && k !== 'hound' && k !== 'burner') return;
      rigs.set(i, z); const t = ctx.clock(), o = 128 + i * 20, x = f[o + 2], zz = f[o + 3], cm = z.crowd;
      if (k === 'burner') {   // the glow breathes (the crowd reads uGlow of the rig's own materials, relative to what they were)
        if (cm) { const d = .2 * Math.sin(t * 8 + i * 1.3) + .1 * Math.sin(t * 21 + i) + .08; for (let j = 0; j < cm.mats.length; j++) cm.mats[j].uniforms.uGlow.value = cm.g0[j] + d; }
        if (Math.random() < .55) ctx.emit(1, x + rr(-.4, .4), rr(.9, 2.2), zz + rr(-.4, .4), rr(-.4, .4), rr(1.4, 3), rr(-.4, .4), rr(.5, 1.1), rr(.1, .2), 1, rr(.35, .7), .1, 1, -1.4);   // embers
        if (Math.random() < .12) ctx.emit(0, x + rr(-.3, .3), 2.1, zz + rr(-.3, .3), rr(-.3, .3), rr(.8, 1.4), rr(-.3, .3), rr(.8, 1.3), rr(.5, .8), .14, .12, .12, 0, -.6);   // a wisp of smoke
      } else if (k === 'crawler') {   // it leaves a trail of blood behind its torn end
        drip[i] -= 1 / 60; if (drip[i] <= 0) { drip[i] = rr(.35, .6); const yw = z.g.rotation.y; ctx.emit(3, x - Math.sin(yw) * .6, .22, zz - Math.cos(yw) * .6, 0, .3, 0, .5, .06, .7, .03, .05, 0, 14, rr(.5, .9)); }
      } else {   // a hound that runs through fire shakes sparks and blood off
        for (let p = 0; p < POOLS; p++) { const q = P0 + p * 4; if (f[q] > 0 && Math.hypot(f[q + 1] - x, f[q + 2] - zz) < POOL_R + .3 && Math.random() < .5) { ctx.emit(1, x + rr(-.3, .3), rr(.2, .8), zz + rr(-.3, .3), rr(-3, 3), rr(1, 4), rr(-3, 3), rr(.3, .6), rr(.1, .2), 1, .55, .15, 1, 12); ctx.emit(3, x, rr(.3, .8), zz, rr(-3, 3), rr(.5, 3), rr(-3, 3), rr(.4, .8), rr(.05, .09), .7, .03, .05, 0, 17, rr(.3, .6)); break; } }
      }
    },
    nearLabel() { return null; },
    frame(dt, f) {
      const t = ctx.clock(); ensureWash();
      // the siren: red at the edges of the screen and in the fog while the pack is out, easing in and out
      const on = f[Z2] > .5 && window.DEADINK && window.DEADINK.mode === 'play' ? 1 : 0; dog += (on - dog) * Math.min(1, dt * (on ? 1.6 : .9)); if (dog < .003 && !on) dog = 0;   // (not on the title screen, where the demo game may reach a dog round)
      const pulse = .55 + .45 * Math.sin(t * 3.8); if (wash) wash.style.opacity = (dog * (.55 + .45 * pulse)).toFixed(3); setFog(dog > 0 ? dog * (.1 + .16 * pulse) : 0);
      for (let i = blasts.length - 1; i >= 0; i--) { const b = blasts[i]; b.t += dt; if (b.t > BLAST_T) blasts.splice(i, 1); }
      for (let i = howls.length - 1; i >= 0; i--) { const h = howls[i]; h.t += dt; if (h.t > .9) howls.splice(i, 1); }
      // a manhole lid that rattles, harder as the crawler gets close to coming up
      for (let i = rustles.length - 1; i >= 0; i--) {
        const r = rustles[i]; r.t += dt; const u = clamp(r.t / r.d), c = r.h.cover;
        if (u >= 1 || !c.visible) { c.position.set(r.x, c.position.y > .1 ? .035 : c.position.y, r.z); if (c.visible) c.position.y = .035; rustles.splice(i, 1); continue; }
        const A = .02 + .09 * u, hop = Math.max(0, Math.sin(t * 41 + i)) * .1 * u * u; c.position.set(r.x + Math.sin(t * 57) * A, .035 + hop, r.z + Math.cos(t * 63) * A);
        if (Math.random() < .5) ctx.emit(0, r.x + rr(-.7, .7), .1, r.z + rr(-.7, .7), rr(-.7, .7), rr(.5, 1.6) * (.4 + u), rr(-.7, .7), rr(.4, .7), rr(.25, .5), .45, .42, .4, 0, -.4);
      }
    },
    hud() { },
    // called inside the render pass (game.js `sprites`): the fire pools, the burners' flames, the eyes, the blasts and the howls, drawn as additive glow
    sprites(air, t, f) {
      let best = -1, bestD = 1e9; const hx = f[1], hz = f[2];
      for (let p = 0; p < POOLS; p++) {
        const q = P0 + p * 4, life = f[q]; if (!(life > 0)) continue;
        const x = f[q + 1], z = f[q + 2], age = POOL_T - life, k = Math.min(1, age / .22, life / .9), R = POOL_R * (.55 + .45 * smooth(age / .3)), fl = .85 + .15 * Math.sin(t * 17 + p * 2.1);
        fp(air, 1, x, .06, z, R * 2.7, 1, .3, .06, .5 * k * fl, 1); fp(air, 1, x, .09, z, R * 1.7, 1, .55, .12, .42 * k, 1);
        for (let i = 0; i < 11; i++) {   // tongues: three glows stacked, yellow at the root, red at the tip, each swaying on its own beat
          const a = i * 2.3999 + p, r = R * (.12 + .88 * Math.sqrt((i + .5) / 11)) * .92, ph = t * (8 + (i % 4) * 1.7) + i * 1.9, h = (.55 + .4 * Math.sin(ph)) * (.6 + .4 * ((i * 7) % 5) / 4) * k, tx = x + Math.sin(a) * r, tz = z + Math.cos(a) * r, sw = Math.sin(ph * .7) * .08;
          fp(air, 1, tx, .16, tz, .62, 1, .78, .24, .85 * k, 1); fp(air, 1, tx + sw, .16 + h * .5, tz, .5, 1, .5, .1, .8 * k, 1); fp(air, 1, tx + sw * 2, .16 + h, tz, .3, 1, .2, .05, .7 * k, 1);
        }
        for (let i = 0; i < 3; i++) { const ph = (t * .5 + i / 3 + p * .17) % 1; fp(air, 0, x + Math.sin(i * 2.1 + p) * R * .4 + ph * .3, .5 + ph * 1.9, z + Math.cos(i * 2.1 + p) * R * .4, .5 + ph * .9, .13, .1, .1, .38 * (1 - ph) * k); }   // smoke
        for (let i = 0; i < 4; i++) { const ph = (t * .9 + i * .27 + p * .13) % 1, a = i * 1.7 + p * 3; fp(air, 1, x + Math.sin(a) * R * .8, .3 + ph * 1.8, z + Math.cos(a) * R * .8, .09, 1, .7, .25, .9 * (1 - ph) * k, 1); }   // embers
        const d = Math.hypot(x - hx, z - hz); if (d < bestD) { bestD = d; best = p; }
      }
      if (best >= 0) { const q = P0 + best * 4, k = Math.min(1, (POOL_T - f[q]) / .22, f[q] / .9); flashLight(5, f[q + 1], 1.1, f[q + 2], 8, 1.5 * k * (.88 + .12 * Math.sin(t * 19)), .55 * k, .12 * k); }
      for (const b of blasts) {   // the fireball: a white-hot core that swells and fades, a shock ring on the ground
        const u = b.t / BLAST_T, e = 1 - (1 - u) * (1 - u); flashLight(4, b.x, 1.4, b.z, 10, 3 * (1 - u), 1.3 * (1 - u), .3 * (1 - u));
        fp(air, 1, b.x, .9, b.z, 2.2 + 3.4 * e, 1, .65, .18, .9 * (1 - u), 1); fp(air, 1, b.x, .9, b.z, 1.1 + 1.6 * e, 1, .95, .6, 1 * (1 - u * u), 1);
        for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; fp(air, 1, b.x + Math.sin(a) * b.R * e, .25, b.z + Math.cos(a) * b.R * e, .55 * (1 - u * .6), 1, .5, .15, .85 * (1 - u), 1); }
      }
      for (const h of howls) {   // a howl travels outward as a thin red ring
        const u = h.t / .9, r = 1 + 7 * u; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; fp(air, 1, h.x + Math.sin(a) * r, .3, h.z + Math.cos(a) * r, .3, 1, .12, .1, .6 * (1 - u), 1); }
      }
      // the eyes and the burners' fire: from the rigs of this frame (their joints were placed by crowd.end just before)
      for (const [i, z] of rigs) {
        const o = 128 + i * 20; if (!(f[o] > 0) || f[o + 1] < 5 || !z.head) { rigs.delete(i); continue; } const k = z.kind, E = EYES[k] || [], M = z.head.matrixWorld;
        for (const e of E) for (const s of [-1, 1]) { const p = at(M, s * e[0], e[1], e[2]); fp(air, 1, p.x, p.y, p.z, e[6], e[3], e[4], e[5], .95, 1); if (k !== 'crawler') fp(air, 1, p.x, p.y, p.z, e[6] * 2.6, e[3], e[4] * .6, e[5] * .5, .22, 1); }
        if (k === 'burner') {
          const fl = (n) => .8 + .2 * Math.sin(t * (10 + n * 3.7) + i * 1.9), head = z.head.matrixWorld, tor = z.torso.matrixWorld;
          for (let n = 0; n < 3; n++) { const p = at(head, (n - 1) * .1, .34 + .12 * n, -.04 - (n === 1 ? .05 : 0)), a = fl(n); fp(air, 1, p.x, p.y, p.z, .42, 1, .5, .12, .34 * a, 1); fp(air, 1, p.x, p.y + .3 * a, p.z, .3, 1, .3, .06, .3 * a, 1); fp(air, 1, p.x, p.y + .55 * a, p.z, .18, 1, .14, .04, .26 * a, 1); }
          for (const s of [-1, 1]) { const p = at(tor, s * .26, .55, -.04), a = fl(s + 2); fp(air, 1, p.x, p.y, p.z, .34, 1, .45, .1, .4 * a, 1); fp(air, 1, p.x, p.y + .26 * a, p.z, .22, 1, .22, .05, .34 * a, 1); }
          const p = at(tor, 0, .62, -.22), a = fl(5); fp(air, 1, p.x, p.y, p.z, .4, 1, .45, .1, .38 * a, 1); fp(air, 1, p.x, p.y + .36 * a, p.z, .26, 1, .22, .05, .32 * a, 1); fp(air, 1, p.x, p.y, p.z, 1.9, 1, .3, .06, .1 * a, 1);
        }
      }
    },
  };
}
