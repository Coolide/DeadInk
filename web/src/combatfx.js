// Combat visuals and HUD: bullet elements (burn, cryo, arc, blast), scrap, the upgrade and special-ammo kiosks, Pack-a-Punch colour in the hand.
// Owner: the combat work package. game.js calls these hooks; the rules live in blood/combat.blood and this file only draws what Blood says.
// ctx: { THREE, scene, stage, world, hero, el, hud, blood, sound, emit, spray, mist, burst, pan, toast, banner, say, pop, fmt, clock }
// (anything not created yet is a getter, so read it when you need it, not at import time)
import { Sprites, tex, words, group, hash as hash1 } from '../kit/ps2.js';
import { H, ZB, ZN, ZS, BB, BN, BS, HC, GUN_LABEL, GUN_NAMES } from './layout.js';
import { kiosk } from './items.js';
import { decal } from './world.js';
import { makeGun, tintGun } from './actors.js';
import { ELEM, PAP_HUD, PAP_ROMAN, papStars, elemIcon, scrapIcon } from './hud.js';

const TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a);
// ---------------------------------------------------------------- what is where
// South wall kiosks (z 9.6, their collider 0.84 deep so the flow field keeps its row of free cells next to the wall; the camera sees the painted lectern and sign). Zone 3 is x 20.6 to 36, zone 4 36 to 48.4.
// The four special ammo kiosks all stand in zone 4 (x 37 to 44), with a 1.1 m gap at x 41 that the stuck.mjs yard scene starts a zombie in: east of the zone 3 press a kiosk would shut the gap between the press and the wall into a dead end the dead get stuck in (tools/stuck.mjs, yard).
const WALL_Z = 9.6, STAND = 1.55;   // the hero stands STAND metres in front of a kiosk
const SPECIAL_X = [37.0, 39.7, 42.3, 43.9];          // fire, cryo, arc, blast (ids 1 to 4)
const SCRAP_KIOSK = [                                // the scrap bench in zone 3: caliber, fire rate, armor (ids 0 to 2)
  { name: 'CALIBER', sub: '+10% DAMAGE', ic: 'caliber', color: '#ffb020', x: 22.7 },
  { name: 'FIRE RATE', sub: '-7% DELAY', ic: 'rate', color: '#ff5a3a', x: 24.3 },
  { name: 'ARMOR', sub: '+20 HEALTH', ic: 'armor', color: '#3a9aff', x: 25.9 },
];
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
// colour of each element as [r, g, b] for the sprites
const COL = [null, [1, .5, .12], [.45, .85, 1], [.7, .6, 1], [1, .78, .25]];
const BODY = ['', '#4a2a1c', '#1c3646', '#322452', '#4a3a1a'];

export function createCombatFx(ctx) {
  const { scene } = ctx;
  const play = (name, o) => { const s = ctx.sound; if (s && s.bufs && s.bufs[name]) s.play(name, o); };   // a sound that does not exist (yet) is silent
  const lastAt = {}, due = (k, gap) => { const t = performance.now() / 1000; if (t - (lastAt[k] || -9) < gap) return false; lastAt[k] = t; return true; };
  const colliders = [], interactables = [], kiosks = [];
  // ---------------------------------------------------------------- kiosks: four special ammo kiosks in zones 3 and 4, the scrap bench in zone 3
  const props = group(scene);
  const addKiosk = (x, o, kind, id, price) => {
    const k = kiosk(props, o); k.position.set(x, 0, WALL_Z); kiosks.push(k);
    colliders.push([x, WALL_Z, .76, .42, 0]);
    interactables.push([kind, x, WALL_Z - STAND, id, price, 0]);
    ctx.world.shop.push({ x, z: WALL_Z - STAND, mx: x, mz: WALL_Z, color: o.color, y: 1.9, kind });   // game.js draws a glow over everything in world.shop
  };
  SPECIAL_X.forEach((x, i) => addKiosk(x, { name: ELEM[i + 1].name, sub: '40 ROUNDS', color: ELEM[i + 1].color, ic: ['flame', 'snow', 'arc', 'blast'][i], unit: 'COINS', body: BODY[i + 1] }, 4, i + 1, 600));
  SCRAP_KIOSK.forEach((k, i) => addKiosk(k.x, { name: k.name, sub: k.sub, color: k.color, ic: k.ic, unit: 'SCRAP', body: '#30343e' }, 5, i, 0));
  // a painted mat on the ground under the scrap bench
  decal(ctx.stage, tex(128, 32, (g) => {
    g.clearRect(0, 0, 128, 32); g.fillStyle = 'rgba(14,12,22,.9)'; g.fillRect(0, 0, 128, 32);
    for (let k = -2; k < 14; k++) { g.fillStyle = k % 2 ? 'rgba(20,16,30,.95)' : 'rgba(236,190,40,.95)'; g.beginPath(); g.moveTo(k * 10, 0); g.lineTo(k * 10 + 5, 0); g.lineTo(k * 10 - 3, 5); g.lineTo(k * 10 - 8, 5); g.fill(); g.beginPath(); g.moveTo(k * 10, 32); g.lineTo(k * 10 + 5, 32); g.lineTo(k * 10 - 3, 27); g.lineTo(k * 10 - 8, 27); g.fill(); }
    words(g, 'SCRAP BENCH', 64, 16, 12, '#ffd9a0', { max: 100, glow: 'rgba(255,170,60,.9)' });
  }, { cap: 128 }), 24.3, WALL_Z - STAND + .1, 5.4, 1.35, 0, { glow: .25, opacity: .95 });

  // ---------------------------------------------------------------- sprites and a little particle system of our own (so burning crowds cannot starve the game's pool)
  const S = new Sprites(1500, scene); S.g.instanceCount = 0;   // an InstancedBufferGeometry draws every instance until it is told how many there are
  const NP = 640, P = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), life: new Float32Array(NP), max: new Float32Array(NP), size: new Float32Array(NP), grow: new Float32Array(NP),
    r: new Float32Array(NP), g: new Float32Array(NP), b: new Float32Array(NP), grav: new Float32Array(NP), kind: new Uint8Array(NP), add: new Uint8Array(NP), i: 0 };
  function pe(kind, x, y, z, vx, vy, vz, life, size, r, g, b, add = 1, grav = 0, grow = 0) {
    const i = P.i = (P.i + 1) % NP; P.kind[i] = kind; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.life[i] = P.max[i] = life; P.size[i] = size; P.grow[i] = grow; P.r[i] = r; P.g[i] = g; P.b[i] = b; P.add[i] = add; P.grav[i] = grav;
  }
  let lastK = 0, zms = 0, sweepF = null; const sweep = (z, i) => { if (sweepF[ZB + i * ZS]) return; const c = z._cfx; if (!c || c.slot !== i) { /* the body belongs to another slot now */ } else if (c.state === 1) { paint(z, .22, .2, .2, 0, 1); c.state = 9; } else if (c.state === 2) { c.state = 8; } else restore(z); tinted.delete(i); };
  let budget = 0; const cnt = [0, 0, 0];   // particles the zombies may still make this frame; zombies on fire, chilled and shocked this frame
  const bolts = [], blasts = [], tosses = [], glows = [];   // chain lightning, blast fireballs, dropped guns, ground glows under burning zombies (filled by zombie(), drawn by frame())
  // ---------------------------------------------------------------- status looks on zombies (fire, ice, shock): the zombie's own materials are tinted, so a recycled body must be put back
  const tinted = new Map();   // slot -> zombie object that carries a tint
  function mats(z) {
    if (z._cfx) return z._cfx;
    const set = new Set(); z.g.traverse((o) => { if (o.isMesh && !o.userData.hull && o.material && o.material.uniforms && o.material.uniforms.uTint) set.add(o.material); });
    return z._cfx = { list: [...set].map((m) => ({ u: m.uniforms, t0: m.uniforms.uTint.value.clone(), g0: m.uniforms.uGlow.value })), state: 0 };
  }
  function paint(z, tr, tg, tb, glow, k) {   // tint every part toward (tr, tg, tb) by k, and add glow
    const c = mats(z); for (const m of c.list) { m.u.uTint.value.set(m.t0.x + (m.t0.x * tr - m.t0.x) * k, m.t0.y + (m.t0.y * tg - m.t0.y) * k, m.t0.z + (m.t0.z * tb - m.t0.z) * k); m.u.uGlow.value = m.g0 + glow * k; }
  }
  function restore(z) { const c = z._cfx; if (!c) return; for (const m of c.list) { m.u.uTint.value.copy(m.t0); m.u.uGlow.value = m.g0; } c.state = 0; }
  // ---------------------------------------------------------------- the HUD: scrap counter (right column), special ammo pill (by the ammo counter), Pack-a-Punch colours on the slots
  let scrapEl = null, specEl = null, hudSig = -1, scrapShown = -1, scrapBump = 0;
  const style = document.createElement('style');
  style.textContent = `
#cfxScrap{display:none;align-items:center;gap:8px;padding:3px 16px 3px 8px;background:linear-gradient(rgba(24,16,48,.9),rgba(8,6,20,.9));border:3px solid #05040c;box-shadow:0 0 0 2px #8d90b4 inset,0 5px 0 rgba(0,0,0,.4);border-radius:40px}
#cfxScrap b{font:400 30px/1 'Archivo Black',sans-serif;color:#dbe6f6;text-shadow:0 3px 0 #000;min-width:54px;text-align:right}
#cfxScrap.bump{animation:cfxbump .32s ease-out}
@keyframes cfxbump{0%{transform:scale(1)}35%{transform:scale(1.22)}100%{transform:scale(1)}}
#cfxSpec{display:none;align-items:center;gap:10px;margin:0 0 8px auto;padding:3px 16px 3px 10px;width:max-content;background:linear-gradient(rgba(24,16,48,.92),rgba(8,6,20,.92));border:3px solid #05040c;box-shadow:0 0 0 2px var(--c,#8d90b4) inset,0 5px 0 rgba(0,0,0,.4),0 0 22px var(--g,transparent);border-radius:40px}
#cfxSpec .kx{font:400 18px/1 'Archivo Black',sans-serif;color:#05040c;background:#f1eddf;border-radius:7px;padding:5px 9px;box-shadow:0 3px 0 #6d7290}
#cfxSpec .nm{font:400 26px/1 'Archivo Black',sans-serif;color:var(--c,#fff);text-shadow:0 3px 0 #000;letter-spacing:.04em}
#cfxSpec .n{font:400 34px/1 'Archivo Black',sans-serif;color:#fff;text-shadow:0 3px 0 #000;min-width:44px;text-align:right}
#cfxSpec.off .nm{color:#8d90a8}
#cfxSpec .chip{display:inline-flex;align-items:center;gap:2px;opacity:.75;font:700 17px/1 'Inter',sans-serif;color:#dfe2f2;text-shadow:0 2px 0 #000;font-style:normal}
.slot .pap svg{display:block}
.slot .pap{right:4px;bottom:3px}
.slot.cfxl3{box-shadow:0 0 0 2px #ffd23a inset,0 0 14px rgba(255,210,58,.6),0 5px 0 rgba(0,0,0,.4);animation:cfxgold 1.2s ease-in-out infinite}
.slot.cfxl1{box-shadow:0 0 0 2px #c79bff inset,0 0 10px rgba(199,155,255,.35),0 5px 0 rgba(0,0,0,.4)}
.slot.cfxl2{box-shadow:0 0 0 2px #7fe6ff inset,0 0 10px rgba(127,230,255,.35),0 5px 0 rgba(0,0,0,.4)}
@keyframes cfxgold{50%{filter:brightness(1.35)}}
#gunName.cfxl3{animation:cfxgold 1.2s ease-in-out infinite}`;
  document.head.appendChild(style);
  function ensureHud() {
    if (scrapEl) return true; const tr = ctx.hud.querySelector('#tr'), gb = ctx.hud.querySelector('#gunbox'); if (!tr || !gb) return false;
    scrapEl = document.createElement('div'); scrapEl.id = 'cfxScrap'; scrapEl.innerHTML = `${scrapIcon(36)}<b>0</b>`; tr.appendChild(scrapEl);
    specEl = document.createElement('div'); specEl.id = 'cfxSpec'; gb.insertBefore(specEl, gb.children[1] || null); return true;
  }
  // ---------------------------------------------------------------- hand gun tint
  const hot = (x, y, z, n, c, spd = 4, life = .5, size = .2) => { for (let i = 0; i < n; i++) { const a = rr(0, TAU), v = rr(.4, 1) * spd; pe(3, x, y, z, Math.sin(a) * v, rr(1, 4), Math.cos(a) * v, rr(.6, 1) * life, size * rr(.7, 1.3), c[0], c[1], c[2], 1, 9); } };
  let shakeV = 0, scrapAcc = 0, scrapPopT = 0;
  const canvas = document.getElementById('c');
  const debug = { gun: { level: 0, tint: [1, 1, 1], glow: 0, kind: '' }, burning: 0, frozen: 0, stunned: 0, arcs: 0, blasts: 0, tintedN: 0, ms: 0, ev: {} };   // numbers the browser tool reads
  // ---------------------------------------------------------------- events from Blood
  function event(t, x, z, a, b, c) {
    debug.ev[t] = (debug.ev[t] || 0) + 1;
    const f = ctx.f, px = f[H.PX], pz = f[H.PZ], pan = (v) => Math.max(-1, Math.min(1, (v - px) / 16));
    if (t === 24) {                                     // E_DISCARD: a timed gun is dropped
      const g = a | 0; ctx.toast('dropped ', GUN_LABEL[g] || 'GUN'); play('discard', { gain: .9 });
      if (tosses.length < 4) { const kind = GUN_NAMES[g] || 'pistol', gun = tossGuns[kind] || (tossGuns[kind] = makeGun(kind, scene)); gun.visible = true; gun.scale.setScalar(1.7); const d = rr(0, TAU); tosses.push({ g: gun, x: px, y: 1.1, z: pz, vx: Math.sin(d) * rr(1.5, 3), vy: rr(4, 6), vz: Math.cos(d) * rr(1.5, 3), t: 0, sp: rr(4, 9) }); }
      return true;
    }
    if (t === 25) {                                     // E_ARC: from (x, z) to (a, b)
      if (bolts.length >= 18) bolts.shift(); bolts.push({ x0: x, z0: z, x1: a, z1: b, t: 0, seed: Math.random() * 90 }); hot(a, 1.1, b, 3, [.7, .8, 1], 5, .25, .09); if (due('arc', .06)) play('arc', { pan: pan(x), rate: 1 + rr(-.08, .1) }); return true;
    }
    if (t === 26) {                                     // E_IGNITE
      for (let i = 0; i < 7; i++) pe(1, x + rr(-.25, .25), rr(.3, 1.4), z + rr(-.25, .25), rr(-.6, .6), rr(1, 2.6), rr(-.6, .6), rr(.3, .55), rr(.3, .5), 1, rr(.4, .7), .1, 1, -1.5);
      if (due('ignite', .1)) play('ignite', { pan: pan(x) }); return true;
    }
    if (t === 27) {                                     // E_FREEZE
      hot(x, 1, z, 7, [.6, .9, 1], 2.6, .55, .13); for (let i = 0; i < 3; i++) pe(0, x + rr(-.3, .3), rr(.2, 1.2), z + rr(-.3, .3), rr(-.5, .5), rr(.2, .7), rr(-.5, .5), .6, rr(.6, .9), .55, .8, 1, 1, 0, .6);
      if (due('freeze', .1)) play('freeze', { pan: pan(x) }); return true;
    }
    if (t === 28) {                                     // E_SCRAP: a = pieces, b = carried now
      scrapAcc += a | 0; scrapBump = .32; if (due('scrap', .035)) play('scrap', { jitter: .1 }); hot(px, 1.2, pz, 4, [.8, .86, .96], 3, .35, .1); return true;
    }
    if (t === 29) {                                     // E_UPGRADE: a = id, b = new level, c = scrap paid
      const k = SCRAP_KIOSK[a | 0] || SCRAP_KIOSK[0]; ctx.banner(k.name + ' ' + (ROMAN[b | 0] || b), 'upgraded for ' + (c | 0) + ' scrap'); play('upgrade2'); scrapBump = .32;
      ctx.burst(px, pz, [1, .8, .35]); hot(px, 1.2, pz, 14, [.9, .9, 1], 5, .7, .14); return true;
    }
    if (t === 30) {                                     // E_SPECIAL: a = type, b = rounds now
      const e = ELEM[a | 0]; if (e) ctx.toast(e.name + ' ROUNDS ', '+40  (' + (b | 0) + ')'); play('special'); const col = COL[a | 0] || [1, 1, 1]; hot(px, 1.2, pz, 16, col, 4.5, .7, .14); return true;
    }
    if (t === 31) {                                     // E_SPEC_CYCLE: a = type now active (0 off), b = its rounds
      const e = ELEM[a | 0]; ctx.toast(e ? 'SPECIAL  ' : 'SPECIAL ', e ? e.name + '  ' + (b | 0) : 'OFF'); play('special', { gain: .5, rate: e ? 1.1 : .85 }); if (e) hot(px, 1.2, pz, 6, COL[a | 0], 3, .4, .1); return true;
    }
    if (t === 32) {                                     // E_BLAST: a = radius
      blasts.push({ x, z, t: 0, r: a || 1.8 }); shakeV = Math.min(1, shakeV + .55); play('blast', { pan: pan(x) });
      for (let i = 0; i < 18; i++) { const d = rr(0, TAU), v = rr(3, 9); pe(3, x, rr(.3, 1.2), z, Math.sin(d) * v, rr(1, 5), Math.cos(d) * v, rr(.3, .7), rr(.12, .24), 1, rr(.55, .9), .2, 1, 14); }
      for (let i = 0; i < 8; i++) pe(0, x + rr(-.5, .5), rr(.2, .9), z + rr(-.5, .5), rr(-1.2, 1.2), rr(.8, 2.4), rr(-1.2, 1.2), rr(.7, 1.2), rr(.7, 1.1), .16, .13, .12, 0, -.6, 1.4);
      return true;
    }
    if (t === 33) { const e = ELEM[a | 0]; if (e) ctx.toast(e.name + ' ROUNDS ', 'EMPTY'); play('empty'); return true; }                       // E_SPEC_OUT
    if (t === 34) { ctx.toast('NEED SCRAP ', (b | 0) + '   (have ' + (c | 0) + ')'); play('empty'); return true; }                              // E_NOSCRAP
    return false;
  }
  const tossGuns = {};
  // ---------------------------------------------------------------- per frame
  function frame(dt, f) {
    const t0 = performance.now(); budget = 34; debug.burning = cnt[0]; debug.frozen = cnt[1]; debug.stunned = cnt[2]; cnt[0] = cnt[1] = cnt[2] = 0; debug.tintedN = tinted.size;   // zombie() ran just before this and counted who is on fire, chilled, shocked
    // the gun in the hero's hands takes the colour of its Pack-a-Punch level (the level of the slot it sits in; a timed gun is never upgraded)
    const hero = ctx.hero, lvl = f[H.TLEFT] > 0 ? 0 : f[H.LEVEL] | 0;
    if (hero && hero.gun) { tintGun(hero.gun, lvl, ctx.clock()); const M = hero.gun.userData.mats; if (M && M.metal) { const u = M.metal.uniforms, d = debug.gun; d.level = lvl; d.tint[0] = u.uTint.value.x; d.tint[1] = u.uTint.value.y; d.tint[2] = u.uTint.value.z; d.glow = u.uGlow.value; d.kind = hero.gunKind; } }
    S.begin();
    // bullets with an element: a coloured core and a trail
    for (let i = 0; i < BN; i++) {
      const o = BB + i * BS; if (!f[o]) continue; const el = f[o + 8] | 0; if (!el) continue; const x = f[o + 1], z = f[o + 2], c = COL[el], w = 1 + .2 * Math.sin(ctx.clock() * 40 + i);
      S.put(1, x, 1.25, z, .62 * w, c[0], c[1], c[2], .85, { add: 1 }); S.put(1, x, 1.25, z, .26, 1, 1, .9, .9, { add: 1 });
      if (el === 1) { pe(1, x, 1.25, z, rr(-.4, .4), rr(.4, 1.4), rr(-.4, .4), .32, rr(.28, .45), 1, rr(.35, .6), .08, 1, -1.5); if (Math.random() < .4) pe(0, x, 1.3, z, rr(-.3, .3), rr(.6, 1.2), rr(-.3, .3), .6, .4, .16, .12, .1, 0, -.4, 1.2); }
      else if (el === 2) { pe(3, x, 1.25, z, rr(-.8, .8), rr(-.5, .8), rr(-.8, .8), .45, rr(.08, .15), .8, .95, 1, 1, 3); if (Math.random() < .5) pe(1, x, 1.25, z, 0, 0, 0, .25, .3, .35, .75, 1, 1); }
      else if (el === 3) { const j = rr(-.35, .35); pe(2, x + j, 1.25 + rr(-.3, .3), z + rr(-.35, .35), rr(-2, 2), rr(-2, 2), rr(-2, 2), .12, .08, .85, .9, 1, 1); }
      else { pe(1, x, 1.25, z, 0, .3, 0, .25, .45, 1, .6, .15, 1); if (Math.random() < .5) pe(0, x, 1.25, z, rr(-.3, .3), rr(.3, .8), rr(-.3, .3), .5, .35, .22, .18, .15, 0, -.2, 1); }
    }
    // chain lightning: jagged, bright, gone in 0.22 s
    debug.arcs = bolts.length;
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i]; b.t += dt; if (b.t > .22) { bolts.splice(i, 1); continue; }
      const k = Math.min(1, (1 - b.t / .22) * 1.5), len = Math.hypot(b.x1 - b.x0, b.z1 - b.z0), n = Math.max(4, Math.ceil(len / .38)), seed = Math.floor(b.t * 24) + b.seed; let ax = b.x0, ay = 1.3, az = b.z0;
      for (let j = 1; j <= n; j++) {
        const u = j / n, end = j === n, x = b.x0 + (b.x1 - b.x0) * u + (end ? 0 : (hash1(seed + j * 3.1) - .5) * .9), z = b.z0 + (b.z1 - b.z0) * u + (end ? 0 : (hash1(seed + j * 7.7) - .5) * .9), y = 1.3 + (end ? -.15 : (hash1(seed + j * 5.3) - .5) * .7);
        const dx = x - ax, dy = y - ay, dz = z - az, mx = (x + ax) / 2, my = (y + ay) / 2, mz = (z + az) / 2;
        S.put(2, mx, my, mz, .55, .4, .55, 1, .7 * k, { add: 1, vel: [dx, dy, dz] }); S.put(2, mx, my, mz, .2, 1, 1, 1, k, { add: 1, vel: [dx, dy, dz] }); S.put(1, x, y, z, .55, .55, .65, 1, .6 * k, { add: 1 });
        ax = x; ay = y; az = z;
      }
      S.put(1, b.x1, 1.15, b.z1, 1.4 * k + .4, .5, .6, 1, .7 * k, { add: 1 }); S.put(1, b.x0, 1.3, b.z0, .8 * k + .2, .8, .85, 1, .6 * k, { add: 1 });
    }
    // blasts: a fireball, a hot core and a ring running out over the ground
    debug.blasts = blasts.length;
    for (let i = blasts.length - 1; i >= 0; i--) {
      const q = blasts[i]; q.t += dt; const u = q.t / .5; if (u >= 1) { blasts.splice(i, 1); continue; }
      S.put(1, q.x, .9, q.z, q.r * (.8 + 1.8 * u), 1, .6 - .3 * u, .12, (1 - u) * .9, { add: 1 }); S.put(1, q.x, .9, q.z, q.r * (.45 + .9 * u), 1, .95, .6, (1 - u) * .85, { add: 1 });
      for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, rad = q.r * (.45 + 1.1 * u); S.put(1, q.x + Math.sin(a) * rad, .3, q.z + Math.cos(a) * rad, .45 * (1 - u * .5), 1, .7, .25, (1 - u) * .8, { add: 1 }); }
    }
    // guns thrown away
    for (let i = tosses.length - 1; i >= 0; i--) {
      const q = tosses[i]; q.t += dt; q.vy -= 16 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < .12) { q.y = .12; q.vy = -q.vy * .3; q.vx *= .6; q.vz *= .6; q.sp *= .6; }
      q.g.position.set(q.x, q.y, q.z); q.g.rotation.set(q.t * q.sp, q.t * q.sp * .6, 0); const fade = Math.min(1, (1.5 - q.t) / .4); q.g.scale.setScalar(1.7 * Math.max(.01, fade));
      if (q.t > 1.5) { q.g.visible = false; tosses.splice(i, 1); }
    }
    // ground glow under every burning zombie, gathered by zombie()
    for (let i = 0; i < glows.length; i += 5) S.put(1, glows[i], .1, glows[i + 1], glows[i + 2], glows[i + 3], glows[i + 4], .1, .38, { add: 1 });
    glows.length = 0;
    // our particles
    for (let i = 0; i < NP; i++) if (P.life[i] > 0) {
      P.life[i] -= dt; P.vy[i] -= P.grav[i] * dt; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt; if (P.y[i] < .05 && P.grav[i] > 0) { P.y[i] = .05; P.vy[i] = 0; P.vx[i] *= .5; P.vz[i] *= .5; }
      const k = Math.max(0, P.life[i] / P.max[i]); S.put(P.kind[i], P.x[i], P.y[i], P.z[i], P.size[i] * (1 + P.grow[i] * (1 - k)), P.r[i], P.g[i], P.b[i], Math.min(1, k * 1.6) * (P.kind[i] === 0 && !P.add[i] ? .8 : 1), { add: P.add[i] });
    }
    if (S.k > 0 || lastK > 0) S.end(); lastK = S.k; debug.ms += (performance.now() - t0 + zms - debug.ms) * .05; zms = 0;   // debug.ms: milliseconds a frame spends in this file (smoothed)   // nothing drawn for two frames running: leave the GPU buffers alone
    // a zombie that died while tinted: fire leaves a charred body, ice a frozen one, shock nothing
    if (tinted.size) { sweepF = f; tinted.forEach(sweep); }
    // the scrap pops: pieces picked up in a short time are added together, like coins
    scrapPopT -= dt; if (scrapAcc > 0 && scrapPopT <= 0) { ctx.pop('+' + scrapAcc + ' SCRAP', px(f), 3.2, f[H.PZ] + .4, '#cfe0f4', 22); scrapAcc = 0; scrapPopT = .35; }
    // a blast shakes the picture a little (the canvas, since the camera belongs to game.js)
    if (canvas) { if (shakeV > .02) { canvas.style.translate = (rr(-1, 1) * shakeV * 10).toFixed(1) + 'px ' + (rr(-1, 1) * shakeV * 7).toFixed(1) + 'px'; shakeV *= Math.max(0, 1 - dt * 6.5); } else if (shakeV !== 0) { shakeV = 0; canvas.style.translate = ''; } }
  }
  const px = (f) => f[H.PX];
  // ---------------------------------------------------------------- zombies on fire, in ice, or shocked (called after the zombie is posed)
  function zombie(i, z, f) {
    const o = ZB + i * ZS, burn = f[o + 16] > 0, slow = f[o + 17] > 0, stun = f[o + 19] > 0, c = z._cfx;
    if (!burn && !slow && !stun) { if (c && c.state) restore(z); if (c) tinted.delete(i); return; }
    const tz = performance.now(), m = mats(z), t = ctx.clock(), sy = z.g.scale.y, x = z.g.position.x, zz = z.g.position.z, fl = .75 + .25 * Math.sin(t * 17 + i * 1.7) + .1 * Math.sin(t * 31 + i);
    tinted.set(i, z); m.slot = i;
    if (stun) {                                                                     // shocked: white-blue flicker and sparks
      cnt[2]++; m.state = 3; paint(z, 1.5, 1.7, 2.8, .9 + .5 * Math.sin(t * 60), 1);
      if (budget > 0 && Math.random() < .6) { budget--; pe(2, x + rr(-.3, .3), rr(.3, 1.7) * sy, zz + rr(-.3, .3), rr(-3, 3), rr(-1, 3), rr(-3, 3), .12, .1, .85, .9, 1, 1); }
    } else if (burn) {                                                              // burning: orange glow, flames and smoke
      cnt[0]++; m.state = 1; paint(z, 1.7, .6, .3, .55 * fl, 1); glows.push(x, zz, 1.9 * sy, 1, .45 + .15 * fl);
      if (budget > 1 && Math.random() < .8) { budget -= 2; pe(1, x + rr(-.25, .25), rr(.2, 1.3) * sy, zz + rr(-.25, .25), rr(-.2, .2), rr(1.2, 2.4), rr(-.2, .2), rr(.35, .55), rr(.35, .55) * sy, 1, rr(.45, .75), .1, 1, -1.5); }
      if (budget > 0 && Math.random() < .25) { budget--; pe(0, x + rr(-.2, .2), rr(1, 1.8) * sy, zz + rr(-.2, .2), rr(-.2, .2), rr(.7, 1.3), rr(-.2, .2), rr(.7, 1.1), .5 * sy, .17, .14, .12, 0, -.3, 1.3); }
    } else {                                                                        // chilled: ice blue with a glitter
      cnt[1]++; m.state = 2; paint(z, .55, .9, 1.7, .4 + .1 * Math.sin(t * 6 + i), 1);
      if (budget > 0 && Math.random() < .35) { budget--; pe(1, x + rr(-.3, .3), rr(.2, 1.8) * sy, zz + rr(-.3, .3), rr(-.2, .2), rr(.1, .5), rr(-.2, .2), rr(.4, .7), rr(.1, .2), .8, .95, 1, 1, 0); }
    }
    zms += performance.now() - tz;
  }
  // ---------------------------------------------------------------- HUD
  function hud(f) {
    if (!ensureHud()) return;
    // scrap counter: shown once there is scrap or an upgrade, or while you stand at the bench
    const scrap = f[HC.SCRAP] | 0, upgraded = (f[HC.UPG_DMG] + f[HC.UPG_RATE] + f[HC.UPG_HP]) > 0, near = f[H.NEAR] | 0, show = scrap > 0 || upgraded || near === 5;
    const want = show ? 'flex' : 'none'; if (scrapEl._d !== want) { scrapEl._d = want; scrapEl.style.display = want; }
    if (scrapShown !== scrap) { scrapShown = scrap; scrapEl.lastChild.textContent = scrap; }
    if (scrapBump > 0) { scrapBump = 0; scrapEl.classList.remove('bump'); void scrapEl.offsetWidth; scrapEl.classList.add('bump'); }
    // special ammo pill: the active type with its rounds, and the other types you carry
    const act = f[HC.SPEC] | 0, r1 = f[HC.SPEC_N] | 0, r2 = f[HC.SPEC_N + 1] | 0, r3 = f[HC.SPEC_N + 2] | 0, r4 = f[HC.SPEC_N + 3] | 0, sig = act + 8 * (r1 + 128 * (r2 + 128 * (r3 + 128 * r4)));
    if (sig !== hudSig) {
      hudSig = sig; const rounds = [0, r1, r2, r3, r4], any = r1 + r2 + r3 + r4 > 0; specEl.style.display = any ? 'flex' : 'none';
      if (any) {
        const e = ELEM[act], chips = [1, 2, 3, 4].filter((tt) => tt !== act && rounds[tt] > 0).map((tt) => `<i class="chip">${elemIcon(tt, 22)}${rounds[tt]}</i>`).join('');
        specEl.classList.toggle('off', !e); specEl.style.setProperty('--c', e ? e.color : '#8d90b4'); specEl.style.setProperty('--g', e ? e.color + '66' : 'transparent');
        specEl.innerHTML = `<span class="kx">X</span>${e ? elemIcon(act, 34) : ''}<b class="nm">${e ? e.name : 'SPECIAL OFF'}</b>${e ? `<b class="n">${rounds[act]}</b>` : ''}${chips}`;
      }
    }
    // Pack-a-Punch on the slots (colour of the icon, stars lit up to the level) and in the gun's name ("SMG PAP III")
    const timed = f[H.TLEFT] > 0, cur = f[H.SLOT] | 0, slots = ctx.el.slots.children;
    for (let i = 0; i < slots.length; i++) {
      const sl = slots[i], pl = i === cur ? (timed ? 0 : f[H.LEVEL] | 0) : f[H.SLOTP + i] | 0, key = 'p' + pl; if (sl.dataset.cfx === key) continue; sl.dataset.cfx = key;
      sl.style.color = PAP_HUD[pl] || ''; sl.classList.remove('cfxl1', 'cfxl2', 'cfxl3'); if (pl) sl.classList.add('cfxl' + pl);
      const star = sl.querySelector('.pap'); if (star && pl) star.innerHTML = papStars(pl);
    }
    const nm = ctx.el.gunName, g = timed ? f[H.TGUN] | 0 : f[H.GUN] | 0, gl = timed ? 0 : f[H.LEVEL] | 0;
    if (gl) { const w = GUN_LABEL[g] + ' PAP ' + PAP_ROMAN[gl]; if (nm.textContent !== w) nm.textContent = w; if (nm._cfx !== gl) { nm._cfx = gl; nm.style.color = PAP_HUD[gl]; nm.className = 'serif cfxl' + gl; } }
    else if (nm._cfx) { nm._cfx = 0; nm.style.color = ''; nm.className = 'serif'; }
    // the buy prompt: scrap prices wear the scrap icon, and a finished upgrade says MAXED
    if (near === 4 || near === 5) {
      const msg = ctx.hud.querySelector('#msg'), fl = f[H.NEARFLAG] | 0, nl = label(near, f[H.NEARID] | 0, f, fl), prompt = msg && msg.querySelector('.prompt');
      if (prompt) { const pp = prompt.querySelector('.pp'); if (pp && !pp.dataset.cfx) { pp.dataset.cfx = 1; if (near === 5) { const sv = pp.querySelector('svg'); if (sv) sv.outerHTML = scrapIcon(28); } } }
      else if (msg && (fl & 4)) { const cap = msg.querySelector('.cap'); const w = nl.name + '  MAXED'; if (cap && cap.textContent !== w) cap.textContent = w; }
    }
  }
  // ---------------------------------------------------------------- the buy prompt
  function label(kind, id, f, flags) {
    if (kind !== 4 && kind !== 5) return null;   // kinds 6 and up are the base package's
    if (kind === 4) { const e = ELEM[id]; return { name: e ? e.name + ' ROUNDS +40' : 'SPECIAL ROUNDS' }; }
    const k = SCRAP_KIOSK[id] || SCRAP_KIOSK[0], lvl = [f[HC.UPG_DMG], f[HC.UPG_RATE], f[HC.UPG_HP]][id] | 0;
    return { name: k.name + ' ' + (flags & 4 ? ROMAN[5] : ROMAN[Math.min(5, lvl + 1)]) };
  }
  return {
    colliders,            // [x, z, half width, half depth (-1 = circle), turn]: added to the sim's props after world.colliders
    interactables,        // [kind, x, z, id, price, 0]: kinds 4 and 5 are yours
    event,                // true when you handled event id t (24 to 39 are yours)
    frame,                // once per frame, after the sim step and the events
    zombie,               // for every live zombie, after it was posed (burning, frozen, shocked tints and particles)
    nearLabel: label,     // { name } for the buy prompt of kinds 4 and 5, or null
    key(e, f) { if (e.code !== 'KeyX') return false; if (!e.repeat) f[H.IN_SPEC] = 1; return true; },   // the special-ammo key: Blood cycles fire, cryo, arc, blast, off
    hud,                  // keep your HUD elements up to date
    reset() {             // a new run starts
      P.life.fill(0); bolts.length = blasts.length = glows.length = 0; for (const q of tosses) q.g.visible = false; tosses.length = 0; for (const [, z] of tinted) restore(z); tinted.clear(); scrapAcc = 0; hudSig = -1; scrapShown = -1;
      if (ctx.hero && ctx.hero.gun) tintGun(ctx.hero.gun, 0); if (canvas) canvas.style.translate = ''; shakeV = 0;
    },
    debug,
  };
}
