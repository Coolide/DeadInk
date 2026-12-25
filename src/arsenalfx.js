// Round 6, the arsenal work package's shell side: the fists, the trunk of the police car, the gun that flies out of it, the slots and the two new perks.
// Blood owns every rule (blood/arsenal.blood); this file only draws what Blood says (the state in XAR, events 80 to 85) and puts a caption or two on the screen.
// ctx is the same context createCombatFx and createBaseFx get ({ THREE, scene, stage, world, hero, el, hud, blood, sound, f, emit, spray, mist, burst, toast, banner, say, pop, shake, freeze, ... }).
import { Sprites, carGlow, clamp } from '../kit/ps2.js';
import { H, XAR, COP, PB, PN, PS, GUN_LABEL } from './layout.js';
import { gunIcon } from './hud.js';
import { makeGift, swing } from './arsenal_art.js';
const TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a);
const CSS = `
.prompt.fist{gap:12px;padding-left:14px}
.prompt.fist .pips{display:inline-flex;gap:5px;align-items:center}
.prompt.fist .pips i{display:block;width:13px;height:20px;border:3px solid #05040c;border-radius:3px;background:#ffd23a;box-shadow:0 0 0 1px rgba(255,255,255,.25) inset}
.prompt.fist .pips i.off{background:#2a2430;box-shadow:none}
.slot.locked{opacity:.62;background:linear-gradient(rgba(18,12,14,.9),rgba(8,5,6,.88));border-color:#05040c;box-shadow:0 0 0 2px #3a3030 inset,0 5px 0 rgba(0,0,0,.4)}
.slot.locked svg{margin-top:2px}
.slot.fresh{animation:slotfresh 1s ease-out}
.slot.fists svg{color:#fff}
@keyframes slotfresh{0%{transform:scale(1.35);box-shadow:0 0 0 3px #d8479f inset,0 0 36px #d8479f}60%{transform:scale(1.05)}100%{transform:scale(1)}}
`;
let cssDone = false;
export function createArsenalFx(ctx) {
  const { scene } = ctx, world = ctx.world;
  const S = new Sprites(900, scene); S.g.instanceCount = 0;
  const gift = makeGift(scene);
  const P = { startT: -1, opened: false, fireNode: null, trail: [], ring: [], pow: [], glint: 0, lastUnarmed: -1, lastK: 0, beam: 0, bx: 0, bz: 0 };
  const car = world.cop, trunk = world.trunk;
  car.rack.visible = true;   // the light bar was held out of the batch (world.js): it flashes
  const spot = [COP.x - Math.sin(COP.yaw) * COP.trunkAt, COP.z - Math.cos(COP.yaw) * COP.trunkAt];   // the trunk spot (Blood writes the same into XAR.TX, XAR.TZ)
  const pickup10 = (f) => { for (let i = 0; i < PN; i++) { const o = PB + i * PS; if (f[o] && f[o + 1] === 10) return { x: f[o + 2], z: f[o + 3], o }; } return null; };
  function sparks(x, y, z, n, c, spd, up) { for (let i = 0; i < n; i++) { const a = rr(0, TAU), v = rr(.4, 1) * spd; ctx.emit(3, x, y + rr(-.1, .2), z, Math.sin(a) * v, rr(.3, 1) * up, Math.cos(a) * v, rr(.2, .5), rr(.05, .1), c[0], c[1], c[2], 1, 14); } }
  function dust(x, y, z, n, s = .6) { for (let i = 0; i < n; i++) ctx.emit(0, x + rr(-.3, .3), y + rr(0, .3), z + rr(-.3, .3), rr(-1.2, 1.2), rr(.3, 1.4), rr(-.6, 1.8), rr(.4, .8), s * rr(.6, 1.1), .56, .52, .5, 0, -.6); }
  function handPos(side, out) { const h = ctx.hero; if (!h) return null; h.arm[side].hand.getWorldPosition(out); return out; }
  const tmp = new (ctx.THREE.Vector3)();
  return {
    colliders: [], interactables: [],                 // the car's collider is in world.js (the last one of its list)
    key(e, f) { return false; },
    reset() { trunk.reset(); gift.reset(); P.startT = -1; P.opened = false; P.beam = 0; P.ring.length = 0; P.pow.length = 0; P.trail.length = 0; P.lastUnarmed = -1; },
    event(t, x, z, a, b, c) {
      if (t < 80 || t > 85) return false;
      const f = ctx.f, px = f[H.PX], pz = f[H.PZ];
      if (t === 80) {                                                    // a punch: a = 0 miss, 1 a zombie, 2 the trunk; b = jab, hook, uppercut; c = how many it hit
        const k = b | 0, hit = a | 0;
        P.pow.push({ x, z, t: 0, k, hit, y: hit === 2 ? 1.25 : 1.35 });
        if (hit === 1) { ctx.shake(k === 2 ? .55 : .12); if (k === 2) { ctx.freeze(.06); P.ring.push({ x, z, t: 0, r: 3.2 }); sparks(x, 1.2, z, 12, [1, .9, .55], 5, 3); dust(x, .3, z, 6, .8); } else ctx.freeze(.016); }
        else if (hit === 2) { ctx.shake(k === 2 ? .4 : .16); trunk.hit(); const w = trunk.world(rr(-.4, .4), .25, -1.95); sparks(w.x, w.y, w.z, 14, [1, .85, .45], 5, 3); dust(w.x, w.y, w.z, 4, .45); }
      } else if (t === 81) {                                             // a dent: a = punches left, b = in all
        ctx.pop(a > 0 ? String(a | 0) : '!', x, 2.5, z, a <= 2 ? '#ffd23a' : '#fff6dc', a <= 2 ? 40 : 30);
      } else if (t === 82) {                                             // the lid pops: ta-da
        trunk.open(); P.opened = true;
        const w = trunk.world(0, .3, -1.85), rest = pickup10(f), to = rest ? { x: rest.x, z: rest.z } : { x: px, z: pz };
        gift.fly(w, tmp.set(to.x, .55, to.z));
        ctx.shake(1.0); ctx.freeze(.12);
        P.beam = 1; P.bx = w.x; P.bz = w.z; P.ring.push({ x: w.x, z: w.z, t: 0, r: 6, gold: 1 }); P.ring.push({ x: w.x, z: w.z, t: -.12, r: 9, gold: 1 }); sparks(w.x, w.y + .3, w.z, 46, [1, .85, .35], 7, 6); dust(w.x, .3, w.z, 12, 1);
        ctx.pop('GRAB IT!', w.x, 3.8, w.z, '#ffd23a', 40);
      } else if (t === 83) {                                             // Mule Kick: a = slots now
        ctx.toast('GUN SLOTS', (a | 0) + ' OF 3');
      } else if (t === 84) {                                             // the hero got a gun: a = gun id, b = slot
        const g = a | 0; ctx.banner(GUN_LABEL[g] || 'GUN', 'slot ' + ((b | 0) + 1), 'gold');
        ctx.burst(px, pz, [1, .85, .3]); P.glint = 1; ctx.shake(.2);
      } else if (t === 85) {                                             // no free slot (a = gun id), or a locked slot's key (a = -1, b = the slot 1 to 3)
        if (a >= 0) ctx.pop('SLOTS FULL', px, 3, pz, '#ff7a6a', 30); else ctx.toast('SLOT ' + (b | 0) + ' LOCKED', 'buy MULE KICK');
      }
      return true;
    },
    zombie(i, z, f) { },
    // the prompt for the trunk: a fist, the words and a pip for each punch it still takes
    nearLabel(near, id, f, fl) {
      if (near !== 40) return null; const left = f[H.NEARPRICE] | 0, max = f[XAR.TRUNKMAX] | 0;
      return { name: 'PUNCH THE TRUNK', html: `<div class="prompt fist">${gunIcon('fist', 70, '#fff')}<span class="pn">PUNCH THE TRUNK</span><span class="pips">${Array.from({ length: max }, (_, k) => `<i class="${k < max - left ? 'off' : ''}"></i>`).join('')}</span></div>` };
    },
    frame(dt, f) {
      const ck = ctx.clock(); if (P.startT < 0) { P.startT = ck; }
      S.begin();
      const fists = f[XAR.UNARMED] > .5, left = f[XAR.TRUNKHP], max = f[XAR.TRUNKMAX] || 8, tstate = f[XAR.TRUNK];
      // the run starts: say what to do (the title plays the attract mode behind it, so only when the run really started)
      if (ctx.mode && ctx.mode() === 'play' && P.lastUnarmed !== 1 && fists && f[H.T] < 3 && ck - P.startT > .1) { P.lastUnarmed = 1; ctx.banner('No gun', 'break into the police car', 'red'); }
      // the car: lights breathe red and blue (the batteries are not dead), the lid follows Blood
      const r = .5 + .5 * Math.sin(ck * 3.4), b = .5 + .5 * Math.sin(ck * 3.4 + Math.PI);
      carGlow(car, S, { flash: [r * r, b * b], facing: .35 });
      trunk.frame(dt, left, max, ck, tstate === 1);
      // a shut trunk with the hero's hands empty calls to him: a ring on the ground and a column of light, the same language as every pickup
      if (tstate < .5 && fists) {
        const pu = .7 + .3 * Math.sin(ck * 4);
        for (let k = 0; k < 14; k++) { const a = k / 14 * TAU + ck * 1.1; S.put(1, spot[0] + Math.cos(a) * 1.15, .09, spot[1] + Math.sin(a) * 1.15, .24, 1, .82, .3, .75 * pu, { add: 1 }); }
        S.put(1, spot[0], 1.2, spot[1] - .3, 1.8 + .4 * Math.sin(ck * 5), 1, .8, .25, .24 * pu, { add: 1 }); S.put(3, spot[0], 2.6, spot[1] - .3, .3, 1, .85, .35, .17 * pu, { add: 1, sy: 5 });
      }
      // the gun out of the trunk: gold, spinning, with a ring and sparkles
      const rest = pickup10(f), gp = gift.frame(dt, ck, rest, .75);
      if (gp) {
        const pu = .7 + .3 * Math.sin(ck * 4.2);
        S.put(1, gp.x, gp.y, gp.z, 2.8, 1, .8, .3, .5 * pu, { add: 1 }); S.put(1, gp.x, gp.y, gp.z, 1.2, 1, .95, .7, .85, { add: 1 });
        if (!gift.flying) { for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + ck * 1.4; S.put(1, gp.x + Math.cos(a) * 1.0, .08, gp.z + Math.sin(a) * 1.0, .22, 1, .8, .3, .8 * pu, { add: 1 }); } S.put(3, gp.x, 2.5, gp.z, .26, 1, .85, .35, .2 * pu, { add: 1, sy: 4.4 }); if (Math.sin(ck * 9) > .8) S.put(1, gp.x + Math.sin(ck * 5) * .3, gp.y + .25, gp.z + Math.cos(ck * 5) * .3, .3, 1, 1, .85, .95, { add: 1 }); }
        else if (Math.random() < .8) ctx.emit(3, gp.x, gp.y, gp.z, rr(-.5, .5), rr(-.5, .5), rr(-.5, .5), .35, .06, 1, .85, .35, 1, 3);
      }
      // the beam out of the open trunk: a column of gold light that fades in a second
      if (P.beam > 0) { P.beam = Math.max(0, P.beam - dt * 1.1); const a = P.beam * P.beam; S.put(3, P.bx, 3.2, P.bz, 1.5 * a + .3, 1, .85, .35, .55 * a, { add: 1, sy: 7 }); S.put(1, P.bx, 1.3, P.bz, 4.5 * a + 1, 1, .8, .3, .35 * a, { add: 1 }); }
      // the shock rings and the impact stars
      for (let i = P.ring.length - 1; i >= 0; i--) { const q = P.ring[i]; q.t += dt; const u = q.t / .5; if (u >= 1) { P.ring.splice(i, 1); continue; } if (u < 0) continue; const R = q.r * (.25 + .75 * easeOut(u)), a = (1 - u) * (1 - u), n = 26; for (let k = 0; k < n; k++) { const an = k / n * TAU; S.put(1, q.x + Math.sin(an) * R, .14, q.z + Math.cos(an) * R, .5 * (1 - u * .5), 1, q.gold ? .8 : .95, q.gold ? .3 : .7, .8 * a, { add: 1 }); } }
      for (let i = P.pow.length - 1; i >= 0; i--) {
        const q = P.pow[i]; q.t += dt; const u = q.t / (q.k === 2 ? .3 : .2); if (u >= 1) { P.pow.splice(i, 1); continue; }
        const sz = (q.k === 2 ? 2.8 : 1.7) * (.5 + .5 * Math.sin(u * 1.57)), a = 1 - u; const hot = q.hit === 2 ? [1, .85, .45] : [1, .95, .8];
        if (q.hit) { S.put(1, q.x, q.y, q.z, sz, hot[0], hot[1], hot[2], .8 * a, { add: 1 }); S.put(1, q.x, q.y, q.z, sz * .45, 1, 1, .95, a, { add: 1 });
          for (let k = 0; k < 8; k++) { const an = k / 8 * TAU + q.t * 2 + (q.k * .4); S.put(2, q.x + Math.sin(an) * sz * .55, q.y, q.z + Math.cos(an) * sz * .55, .12, 1, .95, .7, .9 * a, { add: 1, vel: [Math.sin(an) * sz * 1.3, 0, Math.cos(an) * sz * 1.3] }); } }
      }
      // the trail of the fist while a punch is in the air: the glow of the hand, remembered for a few frames
      const swt = f[XAR.SWT], swk = f[XAR.SWK] | 0, flying = fists && swing(swt, swk) < 1.05;
      if (flying) { const side = swk === 0 ? 'L' : 'R', hp = handPos(side, tmp); if (hp) { P.trail.push({ x: hp.x, y: hp.y, z: hp.z, t: 0 }); if (P.trail.length > 12) P.trail.shift(); } }
      for (let i = P.trail.length - 1; i >= 0; i--) { const q = P.trail[i]; q.t += dt; const u = q.t / .16; if (u >= 1) { P.trail.splice(i, 1); continue; } S.put(1, q.x, q.y, q.z, .34 * (1 - u * .5), 1, .95, .8, .55 * (1 - u), { add: 1 }); }
      if (!flying && P.trail.length && swt > .4) P.trail.length = 0;
      if (S.k > 0 || P.lastK > 0) S.end(); P.lastK = S.k;
    },
    hud(f) {
      if (!cssDone) { cssDone = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
      const el = ctx.el; if (!el || !el.keys) return;
      // "Fire" on the hint line is "Punch" while the hands are empty
      if (!P.fireNode) for (const n of el.keys.childNodes) if (n.nodeType === 3 && /Fire|Punch/.test(n.nodeValue)) { P.fireNode = n; break; }
      if (P.fireNode) { const v = P.fireNode.nodeValue.replace(/Fire|Punch/, f[XAR.UNARMED] > .5 ? 'Punch' : 'Fire'); if (v !== P.fireNode.nodeValue) P.fireNode.nodeValue = v; }
    },
  };
}
const easeOut = (u) => 1 - (1 - u) * (1 - u);
