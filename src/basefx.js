// Base defense visuals and HUD: turrets, the generator and its workbench, cables, placement, saboteurs, the part and power readouts.
// Owner: the base-defense work package. game.js calls these hooks; the rules live in blood/base.blood and this file only draws what that writes.
// ctx: same as combatfx.js
import { THREE, V3, Sprites, group, clamp, mat } from '../kit/ps2.js';
import { decal } from './world.js';
import { H, HB, HC, HR5, TB, TN, TS, PB, PN, PS, ZB, ZN, ZS } from './layout.js';
import { makeTurret, makeGenerator, makeWorkbench, makeDispenser, makeAmmoKiosk, partModel, makeCable, padTexture, ringTexture, reachTexture, partGlyph, PART_NAMES, PART_COLORS } from './base_art.js';
import { createStationsFx } from './stationsfx.js';

// where things stand: the ammo kiosk on the south wall of zone 2 (its back faces the camera), the workbench as a free-standing bench in the street of zone 2 and the turret dispenser as a free-standing kiosk in the street of zone 3
// (the hero stands on their camera side, so the camera sees both of them and the hero, and the prompt does not hide them; not at the east end of zone 3:
// gate 3 opens for anyone within 2.6 m of it who can pay, so a hero buying a kit there would pay for the gate too), the generator pad in zone 2
// the same numbers are in the interactable list below, which is what the sim reads
export const SPOT = { bench: [17.5, -1.6], dispenser: [26.0, 1.0], crate: [2.0, 9.35], pad: [7.2, 6.3] };
const TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a), angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const hideD = (d) => { d.position.y = -60; };   // decals are in stage.dry, which the mirror pass forces visible: sink them instead, as game.js does for its pads
const REASON = { 1: 'NO TURRET KIT', 2: 'TOO FAR', 3: 'SOMETHING IS IN THE WAY', 4: 'OUTSIDE THE OPEN ZONES', 5: 'TOO CLOSE TO ANOTHER TURRET', 6: 'TOO CLOSE TO YOU', 7: 'KEEP THE PAD CLEAR' };
const GEN_STATE = ['OFF', 'BUILT', 'RUNNING', 'BROKEN'];
const CSS = `
#bhud{display:flex;flex-direction:column;gap:7px;padding:9px 16px 11px;min-width:268px;background:linear-gradient(rgba(22,16,44,.82),rgba(8,6,20,.74));border:3px solid #05040c;box-shadow:0 0 0 2px #6d7290 inset,0 6px 0 rgba(0,0,0,.35);border-radius:8px}
#bhud .bk{font:700 15px/1 'Inter',sans-serif;letter-spacing:.22em;color:#9fa4c8;display:flex;justify-content:space-between;align-items:center}
#bhud .bk b{font:400 15px/1 'Archivo Black',sans-serif;letter-spacing:.08em;padding:3px 9px;border-radius:4px;color:#f4f1ff;background:#3a3550;text-shadow:0 2px 0 #000}
#bhud .bk b.on{background:#1f6a36;color:#b8ffcc}#bhud .bk b.built{background:#7a5a10;color:#ffe9a0}#bhud .bk b.broken{background:#8a1c1c;color:#ffd0c8;animation:bblink .7s steps(2) infinite}
#bhud .pips{display:flex;gap:7px}#bhud .pips canvas{width:46px;height:40px;background:#161320;border:3px solid #05040c;box-shadow:0 0 0 2px #4a4660 inset;border-radius:5px;image-rendering:pixelated}
#bhud .pips canvas.on{box-shadow:0 0 0 2px #ffd23a inset,0 0 10px rgba(255,210,58,.45);background:#2a2410}
#bhud .hpbar{height:16px;background:#150f24;border:3px solid #05040c;box-shadow:0 0 0 2px #7d82a0 inset;position:relative;overflow:hidden}
#bhud .hpbar i{position:absolute;left:0;top:0;bottom:0;display:block;background:linear-gradient(#9fffb0,#2aa850 60%,#14602c);transition:width .12s}
#bhud .hpbar.low i{background:linear-gradient(#ffb09f,#d83a2a 60%,#7a1410)}
#bhud .cnt{display:flex;gap:14px;align-items:center;font:400 24px/1 'Archivo Black',sans-serif;color:#f4f1ff;text-shadow:0 3px 0 #000}
#bhud .cnt span{display:flex;align-items:center;gap:6px}#bhud .cnt canvas{width:34px;height:30px}#bhud .cnt small{font:700 14px/1 'Inter',sans-serif;color:#9fa4c8;letter-spacing:.12em}
#bhud .alert{font:400 20px/1 'Archivo Black',sans-serif;color:#fff;background:#b01428;border:3px solid #05040c;border-radius:5px;padding:5px 10px;text-align:center;letter-spacing:.06em;text-shadow:0 2px 0 #000;animation:bblink .5s steps(2) infinite}
@keyframes bblink{50%{filter:brightness(1.8)}}
#barrow{position:absolute;left:0;top:0;pointer-events:none;display:none;will-change:transform}
#barrow svg{display:block;filter:drop-shadow(0 4px 0 rgba(0,0,0,.6))}
#barrow .bl{position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:2px;white-space:nowrap}
#bplace{position:absolute;left:0;width:1600px;bottom:150px;text-align:center;pointer-events:none;display:none}
`;
const iconCanvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const drawKit = (g) => { g.strokeStyle = '#05040c'; g.lineWidth = 3; g.fillStyle = '#7a9a4a'; g.beginPath(); g.moveTo(6, 6); g.lineTo(24, 6); g.lineTo(27, 14); g.lineTo(3, 14); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#c8ccd8'; g.fillRect(24, 8, 8, 3); g.strokeStyle = '#c8ccd8'; g.lineWidth = 3; g.beginPath(); g.moveTo(15, 14); g.lineTo(6, 28); g.moveTo(15, 14); g.lineTo(24, 28); g.moveTo(15, 14); g.lineTo(15, 29); g.stroke(); };
const drawCrate = (g) => { g.fillStyle = '#05040c'; g.fillRect(2, 8, 30, 20); g.fillStyle = '#5a7040'; g.fillRect(4, 10, 26, 16); g.fillStyle = '#e8b82a'; g.fillRect(8, 15, 18, 7); g.fillStyle = '#c8ccd8'; g.fillRect(14, 6, 6, 4); };
const drawTower = (g) => { g.fillStyle = '#05040c'; g.fillRect(8, 12, 18, 12); g.fillStyle = '#7a9a4a'; g.fillRect(10, 14, 14, 8); g.fillStyle = '#c8ccd8'; g.fillRect(24, 15, 9, 2); g.fillRect(24, 19, 9, 2); g.fillStyle = '#05040c'; g.fillRect(14, 22, 6, 6); };

export function createBaseFx(ctx) {
  let air2 = null, root = null, t = 0, lastBegin = -1, HUD = null;
  const S = () => air2 ||= new Sprites(1600, ctx.scene);
  const begin = () => { const c = ctx.clock(); if (c !== lastBegin) { lastBegin = c; S().begin(); } return air2; };
  const snd = (name, o) => { try { const s = ctx.sound; if (s && s.ready && s.bufs && s.bufs[name]) s.play(name, o); } catch (e) { } };   // a name the sound package has not added yet is silent
  // ---- the world models, built the first time they are needed
  const R = () => root ||= group(ctx.scene);
  const bench = { m: null }, gen = { m: null, drop: 0, hurt: 0, wasBroken: false, smokeT: 0 }, disp = {}, ammoK = {}, pad = {}, turrets = new Array(TN).fill(null), cables = new Array(TN).fill(null), parts = [null, null, null, null], ghost = {};
  const ensureStatic = () => {
    if (bench.m) return;
    bench.m = makeWorkbench(R()); bench.m.g.position.set(SPOT.bench[0], 0, SPOT.bench[1]);
    disp.m = makeDispenser(R()); disp.m.g.position.set(SPOT.dispenser[0], 0, SPOT.dispenser[1]);
    ammoK.m = makeAmmoKiosk(R()); ammoK.m.g.position.set(SPOT.crate[0], 0, SPOT.crate[1]);
    const [px, pz] = SPOT.pad; pad.base = decal(ctx.stage, padTexture(), px, pz, 3.8, 3.1, 0, { glow: .22, opacity: 1, y: .034 }); pad.base.renderOrder = 2.4;
    pad.ring = decal(ctx.stage, ringTexture(), px, pz, 4.0, 3.3, 0, { glow: 1.2, opacity: .3, tint: '#ffffff', y: .037 }); pad.ring.renderOrder = 2.5;
    gen.m = makeGenerator(R()); gen.m.g.position.set(px, 0, pz); gen.m.g.visible = false;
    for (let i = 0; i < 4; i++) parts[i] = null;
  };
  const ensureTurret = (i) => { if (!turrets[i]) { const m = makeTurret(R()); m.g.scale.setScalar(1.25); turrets[i] = { m, yaw: 0, recoil: 0, hurt: 0, flash: 0, sweep: Math.random() * 6, lastAmmo: -1 }; } return turrets[i]; };
  const ensureGhost = () => {
    if (ghost.m) return; ghost.m = makeTurret(R()); ghost.m.g.scale.setScalar(1.25); ghost.mat = mat({ alpha: 'blend', opacity: .8, glow: 1.2, tint: '#73ff8c' });
    ghost.m.g.traverse((o) => { if (o.isMesh && !ghost.m.flash.includes(o)) o.material = ghost.mat; }); ghost.m.g.visible = false;
    const reach = decal(ctx.stage, reachTexture(), 0, 0, 22, 22, 0, { glow: 1.0, opacity: .5, tint: '#8dff9a', y: .04 }); hideD(reach); ghost.reach = reach;
    const keep = decal(ctx.stage, reachTexture(), 0, 0, 6, 6, 0, { glow: 1.0, opacity: .35, tint: '#8dff9a', y: .041 }); hideD(keep); ghost.keep = keep;
  };
  const setGhostLook = (ok) => {
    const c = ok ? [.45, 1, .55] : [1, .3, .26];
    ghost.mat.uniforms.uTint.value.set(...c);
    for (const d of [ghost.reach, ghost.keep]) d.material.uniforms.uTint.value.set(...c);
  };
  let ghostOk = null;
  const snapHero = () => { const f = ctx.f; return [f[H.PX], f[H.PZ]]; };
  // the spot on the ground under the cursor: the sim's gun aim point is at chest height, which would put the turret half a metre off
  const _ray = new THREE.Raycaster(), _pl = new THREE.Plane(new V3(0, 1, 0), 0), _hit = new V3(), _m = new THREE.Vector2();
  const groundAim = (f) => {
    const D = window.DEADINK, m = D && D.mouse; if (!m || !m.moved) { f[HB.PLACEX] = f[H.IN_AX]; f[HB.PLACEZ] = f[H.IN_AZ]; return; }
    _m.set(m.x / 800 - 1, 1 - m.y / 450); _ray.setFromCamera(_m, ctx.stage.cam); if (_ray.ray.intersectPlane(_pl, _hit)) { f[HB.PLACEX] = _hit.x; f[HB.PLACEZ] = _hit.z; }
  };
  // ---- little helpers for the effects
  const sparks = (x, y, z, n, c = [1, .8, .3], spd = 4, up = 3) => { for (let k = 0; k < n; k++) ctx.emit(3, x, y, z, rr(-spd, spd), rr(1, up + 3), rr(-spd, spd), rr(.25, .6), rr(.05, .1), c[0], c[1], c[2], 1, 14); };
  const smoke = (x, y, z, n, size = .7, dark = .5) => { for (let k = 0; k < n; k++) ctx.emit(0, x + rr(-.2, .2), y, z + rr(-.2, .2), rr(-.4, .4), rr(.8, 1.8), rr(-.4, .4), rr(.7, 1.3), size * rr(.7, 1.1), dark, dark * .96, dark * 1.02, 0, -.6); };
  const dust = (x, z, n = 14) => { for (let k = 0; k < n; k++) { const a = rr(0, TAU), v = rr(1, 3); ctx.emit(0, x + Math.sin(a) * .5, .15, z + Math.cos(a) * .5, Math.sin(a) * v, rr(.2, 1), Math.cos(a) * v, rr(.4, .8), rr(.5, .9), .62, .58, .56, 0, 1); } };
  let shakeT = 0, canvasEl = null;
  const shake = (k) => { shakeT = Math.max(shakeT, k); };
  const genPos = () => SPOT.pad;
  const toScreen = (x, y, z) => { const v = new V3(x, y, z).project(ctx.stage.cam); return [(v.x * .5 + .5) * 1600, (-v.y * .5 + .5) * 900]; };
  // the hold-to-power look of the workbench and the five machines (stationsfx.js); the rules are in blood/stations.blood
  const stn = createStationsFx(ctx, { bench: () => (ensureStatic(), bench.m), benchSpot: SPOT.bench, benchStand: [SPOT.bench[0], SPOT.bench[1] + 1.5], shake: (k) => shake(k), sparks: (...a) => sparks(...a) });

  return {
    // Walls and kiosks the hero bumps into: [x, z, half width, half depth (-1 = circle), turn]. The generator and the turrets get their colliders from the sim when they appear.
    colliders: [[SPOT.dispenser[0], SPOT.dispenser[1], .88, .52, 0], [SPOT.crate[0], SPOT.crate[1], .82, .52, 0], [SPOT.bench[0], SPOT.bench[1], 1.2, .52, 0]],
    // [kind, x, z, id, price, 0]: 6 turret dispenser, 7 turret ammo, 8 workbench, 9 generator pad. Prices are in the sim.
    interactables: [[6, SPOT.dispenser[0], SPOT.dispenser[1] + 1.5, 0, 0, 0], [7, SPOT.crate[0], 7.85, 0, 0, 0], [8, SPOT.bench[0], SPOT.bench[1] + 1.5, 0, 0, 0], [9, SPOT.pad[0], SPOT.pad[1], 0, 0, 0]],

    event(tt, x, z, a, b, c) {
      if (tt >= 60 && tt <= 64) return stn.event(tt, x, z, a, b, c);
      if (tt < 40 || tt > 59) return false;
      ensureStatic(); const f = ctx.f, px = f[H.PX], pz = f[H.PZ], pn = clamp((x - px - 3) / 16, -1, 1);
      if (tt === 40) { ensureTurret(a | 0); snd('place', { pan: pn }); dust(x, z, 18); shake(.35); turrets[a | 0].m.g.position.y = 1.4; turrets[a | 0].drop = 1; ctx.pop('TURRET', x, 2.4, z, '#9fffb0', 28); }
      else if (tt === 41) { const q = turrets[a | 0]; if (q) { q.recoil = 1; q.flash = .08; } snd('turret', { pan: pn }); }
      else if (tt === 42) { snd('turret_break', { pan: pn }); sparks(x, 1, z, 30, [1, .7, .3], 6, 4); smoke(x, .8, z, 12, 1.1, .3); dust(x, z, 12); shake(.5); ctx.pop('TURRET LOST', x, 2.4, z, '#ff7a6a', 30); ctx.burst(x, z, [1, .6, .2]); }
      else if (tt === 43) { snd('wire', { pan: pn }); sparks(x, .8, z, 12, [.5, .85, 1], 3, 2); ctx.pop('WIRED', x, 2.2, z, '#7fe8ff', 26); }
      else if (tt === 44) { snd('reload', { pan: pn, gain: .8, rate: .8 }); ctx.pop('+60 ROUNDS', x, 2.3, z, '#ffe58a', 26); }
      else if (tt === 45) { snd('turret_empty', { pan: pn }); ctx.pop('OUT OF AMMO', x, 2.4, z, '#ffb23a', 26); }
      else if (tt === 46) { gen.hurt = .35; snd('gen_hit', { pan: pn }); sparks(x + rr(-.6, .6), 1.1, z + rr(-.3, .3), 9, [1, .85, .4], 4, 3); }
      else if (tt === 47) { snd('gen_break', { pan: pn }); sparks(x, 1.1, z, 50, [1, .75, .3], 7, 5); smoke(x, 1.2, z, 16, 1.4, .18); shake(.9); ctx.banner('Generator down', 'the turrets are offline: rebuild it at the pad', 'red'); ctx.burst(x, z, [1, .6, .2]); }
      else if (tt === 48) { snd('bench', { pan: pn }); sparks(SPOT.bench[0], 1.4, SPOT.bench[1], 40, [1, .8, .3], 5, 4); ctx.banner('Generator built', 'carry it to the marked pad in zone 2'); }
      else if (tt === 49) { snd('part', { pan: pn }); const id = a | 0; ctx.pop(PART_NAMES[id] || 'PART', px, 3, pz, PART_COLORS[id] || '#fff', 32); ctx.burst(px, pz, [1, .85, .3]); ctx.toast('PARTS', Math.min(4, popcount(b | 0)) + ' / 4'); }
      else if (tt === 50) { snd('saboteur', { pan: 0 }); ctx.banner('Saboteur', (a | 0) > 1 ? (a | 0) + ' of them are heading for the generator' : 'it is heading for the generator', 'red'); }
      else if (tt === 51) { snd('gen_start', { pan: pn }); gen.drop = 1; ctx.banner('Generator online', 'now wire your turrets: stand at one and press E'); dust(x, z, 22); }
      else if (tt === 52) { snd('gen_fix', { pan: pn }); sparks(x, 1.1, z, 26, [.6, .9, 1], 5, 4); ctx.pop(a ? '-' + ctx.fmt(b) : '-' + (b | 0) + ' SCRAP', px, 3, pz, '#ffe58a', 28); ctx.toast('GENERATOR', 'REBUILT'); }
      else if (tt === 53) { snd('pickup', { pan: pn }); ctx.pop('TURRET KIT  press T to place', px, 3, pz, '#9fffb0', 26); ctx.toast('TURRET KIT', (a | 0) + ' carried'); }
      else if (tt === 54) { snd('pickup', { pan: pn, rate: .85 }); ctx.pop('AMMO CRATE', px, 3, pz, '#ffe58a', 26); }
      else if (tt === 55) { snd('part', { pan: pn, gain: .7 }); ctx.pop(PART_NAMES[a | 0] || 'PART', x, 3, z, PART_COLORS[a | 0] || '#fff', 30); ctx.burst(x, z, [1, .9, .4]); }
      else if (tt === 56) { snd('kill', { pan: pn, gain: 1.2 }); sparks(x, 1.2, z, 40, [.3, .8, 1], 7, 4); ctx.pop('SABOTEUR DOWN', x, 3, z, '#7fe8ff', 30); }
      else if (tt === 57) { const q = turrets[a | 0]; if (q) q.hurt = .25; sparks(x, 1, z, 5, [1, .8, .4], 3, 2); }
      else if (tt === 58) { ctx.toast('CANNOT PLACE', REASON[a | 0] || ''); }
      else if (tt === 59) { const w = a | 0; ctx.toast(w === 1 ? 'TURRET LIMIT' : w === 2 ? 'NEED ALL 4 PARTS' : w === 3 ? 'AMMO CRATES FULL' : 'NO GENERATOR YET', w === 1 ? '4 kits and turrets at most' : w === 2 ? (b | 0) + ' OF 4 FOUND' : w === 3 ? '6 at most' : 'build one at the workbench'); }
      return true;
    },

    frame(dt, f) {
      ensureStatic(); t += dt; const air = begin(), ck = ctx.clock();
      const gstate = f[HB.GEN] | 0, mask = f[HB.PARTS] | 0, nparts = popcount(mask), [gx, gz] = genPos();
      // ---- the workbench: the sign counts the parts, the rack on the bench shows the ones you carry, and it glows when the set is whole
      const benchOn = f[HR5.POW0 + 5] >= 1, ready = nparts === 4 && gstate === 0 && benchOn;
      if (benchOn) bench.m.sign.update(gstate > 0 ? 15 : mask, gstate > 0 ? 2 : ready ? 1 : 0, nparts); else bench.m.sign.update(0, 3, 0, stn.benchProgress());   // no power yet: the sign shows the power bars
      for (let i = 0; i < 4; i++) { bench.m.rack[i].visible = gstate === 0 && ((mask >> i) & 1) === 1; bench.m.rack[i].userData.inner.rotation.y = ck * 1.2 + i; }
      bench.m.lamp.uniforms.uGlow.value = (ready ? 1.5 + .5 * Math.sin(ck * 9) : 1.1) * stn.benchLamp();
      if (ready) { air.put(1, SPOT.bench[0], 1.5, SPOT.bench[1] - .3, 2.6 + .4 * Math.sin(ck * 6), 1, .7, .25, .35, { add: 1 }); if (Math.random() < .3) ctx.emit(3, SPOT.bench[0] + rr(-.6, .6), 1.2, SPOT.bench[1] - .3, rr(-2, 2), rr(1, 3), rr(-2, 2), rr(.3, .5), .07, 1, .8, .3, 1, 12); }
      // ---- the pad: a plain plate before there is a generator, a pulsing yellow call while you carry it, green when it runs, red when it is down
      const pu = .5 + .5 * Math.sin(ck * 5), pm = pad.ring.material.uniforms;
      if (gstate === 0) { pm.uTint.value.set(.7, .72, .85); pm.uOp.value = .22; }
      else if (gstate === 1) { pm.uTint.value.set(1, .85, .2); pm.uOp.value = .5 + .5 * pu; air.put(3, gx, 3.2, gz, .9, 1, .85, .25, .2 + .15 * pu, { add: 1, sy: 7 }); air.put(1, gx, .2, gz, 4.4, 1, .8, .2, .22 + .15 * pu, { add: 1 }); }
      else if (gstate === 2) { pm.uTint.value.set(.3, 1, .5); pm.uOp.value = .3 + (f[HB.SABN] > 0 ? .6 * pu : 0); }
      else { pm.uTint.value.set(1, .25, .2); pm.uOp.value = .4 + .5 * pu; }
      // ---- the generator
      const G = gen.m; G.g.visible = gstate >= 2;
      if (gstate >= 2) {
        const broken = gstate === 3, run = gstate === 2, hp = clamp(f[HB.GENHP] / Math.max(1, f[HB.GENMAX]), 0, 1);
        if (gen.drop > 0) { gen.drop = Math.max(0, gen.drop - dt * 2.4); const k = gen.drop; G.g.position.y = k * k * 7; if (gen.drop === 0) { dust(gx, gz, 26); shake(.5); sparks(gx, .4, gz, 20, [1, .85, .4], 4, 2); } }
        else G.g.position.y = 0;
        G.wreck.visible = broken; G.fan.rotation.y += dt * (run ? 16 : 0);
        for (const m of G.mats) m.uniforms.uTint.value.setScalar(broken ? .38 : 1);
        G.ok.position.x = run && gen.drop === 0 ? Math.sin(ck * 61) * .006 : 0;
        // the beacon: amber hum light; it flashes red and white while a saboteur is about
        const alarm = f[HB.SABN] > 0 && run;
        if (alarm) { const fl = Math.floor(ck * 7) % 2; G.beacon.uniforms.uTint.value.set(1, fl ? .2 : 1, fl ? .15 : 1); G.beacon.uniforms.uGlow.value = 1.9; air.put(1, gx + .78, 1.58, gz + .36, 3.2, 1, .2, .15, fl ? .55 : .15, { add: 1 }); }
        else if (run) { const bl = .6 + .4 * Math.sin(ck * 3); G.beacon.uniforms.uTint.value.set(1, .7, .22); G.beacon.uniforms.uGlow.value = 1.0 + bl; air.put(1, gx + .78, 1.58, gz + .36, 1.4, 1, .7, .25, .3 * bl, { add: 1 }); }
        else { G.beacon.uniforms.uTint.value.set(.15, .1, .1); G.beacon.uniforms.uGlow.value = 0; }
        if (run) { air.put(1, gx, .1, gz, 3.6, .4, .75, 1, .12 + .05 * Math.sin(ck * 4), { add: 1 }); gen.smokeT -= dt; if (gen.smokeT <= 0) { gen.smokeT = .16; ctx.emit(0, gx - .7 + rr(-.04, .04), 1.8, gz - .3, rr(-.1, .2), rr(1, 1.8), rr(-.1, .2), rr(.8, 1.2), rr(.35, .55), .5, .5, .54, 0, -.8); } }
        if (broken) { gen.smokeT -= dt; if (gen.smokeT <= 0) { gen.smokeT = .1; ctx.emit(0, gx + rr(-.5, .5), 1.2, gz + rr(-.3, .3), rr(-.2, .2), rr(1.2, 2.2), rr(-.2, .2), rr(1, 1.6), rr(.6, .9), .1, .1, .12, 0, -.5); if (Math.random() < .25) sparks(gx + rr(-.5, .5), 1.1, gz + rr(-.3, .3), 3, [1, .7, .3], 2, 2); } }
        gen.hurt = Math.max(0, gen.hurt - dt); if (gen.hurt > 0) air.put(1, gx, 1.1, gz, 3.4, 1, .5, .2, .5 * (gen.hurt / .35), { add: 1 });
        // its health bar
        if (hp < 1 || alarm) bar(air, gx, 2.55, gz + .2, .9, .1, hp, hp > .35 ? [.35, 1, .5] : [1, .25, .2]);
        gen.wasBroken = broken;
      }
      // ---- turrets and their cables
      for (let i = 0; i < TN; i++) {
        const o = TB + i * TS, alive = f[o] > .5; let q = turrets[i];
        if (!alive) { if (q) { q.m.g.visible = false; if (cables[i]) { cables[i].parent.remove(cables[i]); cables[i] = null; } } continue; }
        if (!q) q = ensureTurret(i); q.m.g.visible = true;
        const x = f[o + 1], z = f[o + 2], powered = f[o + 8] > .5, wired = f[o + 7] > .5, ammo = f[o + 5], hp = f[o + 3] / Math.max(1, f[o + 4]);
        q.m.g.position.x = x; q.m.g.position.z = z; if (q.drop) { q.m.g.position.y = Math.max(0, q.m.g.position.y - dt * 7); if (q.m.g.position.y <= 0) { q.drop = 0; } } else q.m.g.position.y = 0;
        // aim: the sim says where; idle turrets sweep a little, unpowered ones droop
        let want = f[o + 10];
        if (powered && !(f[o + 11] > 0)) want += Math.sin(ck * .9 + q.sweep) * .6;
        q.yaw += angDiff(q.yaw, want) * Math.min(1, dt * (powered ? 11 : 3)); q.m.head.rotation.y = q.yaw;
        q.m.head.rotation.x = powered ? 0 : .22 * (1 - .5 * Math.sin(ck * 2 + i));
        q.recoil = Math.max(0, q.recoil - dt * 9); q.m.barrels.position.z = -q.recoil * .14; q.m.head.position.y = .94 - q.recoil * .02;
        q.flash = Math.max(0, f[o + 12]); const fl = q.flash > 0;
        for (const m of q.m.flash) { m.visible = fl; if (fl) { m.scale.setScalar(.7 + Math.random() * .6); m.rotation.z = Math.random() * 6; } }
        if (fl) { const sy = Math.sin(q.yaw), cy = Math.cos(q.yaw); air.put(1, x + sy * 1.4, 1.2, z + cy * 1.4, 2.4, 1, .75, .3, .95, { add: 1 }); air.put(1, x + sy * 1.4, 1.2, z + cy * 1.4, 1.0, 1, .95, .7, 1, { add: 1 }); if (Math.random() < .5) ctx.emit(3, x + sy * 1.1, 1, z + cy * 1.1, sy * 6 + rr(-1, 1), rr(.5, 2), cy * 6 + rr(-1, 1), .25, .05, 1, .85, .4, 1, 10); }
        // the power lamp: red and blinking when unwired, amber when the generator is down, green when it works, amber blink when empty
        const L = q.m.lamp.uniforms, blink = Math.floor(ck * 3 + i) % 2;
        if (!wired) L.uTint.value.set(1, .15, .1), L.uGlow.value = blink ? 1.8 : .25;
        else if (!powered) L.uTint.value.set(.9, .5, .1), L.uGlow.value = .9;
        else if (ammo < 1) L.uTint.value.set(1, .6, .1), L.uGlow.value = blink ? 1.8 : .3;
        else L.uTint.value.set(.2, 1, .35), L.uGlow.value = 1.7;
        { const lc = L.uTint.value; air.put(1, x - .27 * Math.cos(q.yaw), 1.85, z + .27 * Math.sin(q.yaw), .36, lc.x, lc.y, lc.z, .55 * (L.uGlow.value / 1.8), { add: 1 }); }
        q.hurt = Math.max(0, q.hurt - dt); const hk = q.hurt > 0 ? 1 : 0; q.m.hull.uniforms.uTint.value.set(1, 1 - .6 * hk, 1 - .6 * hk);
        // bars: ammo above, health under it when hurt
        bar(air, x, 2.15, z + .05, .55, .06, clamp(ammo / Math.max(1, f[o + 6]), 0, 1), ammo < 12 ? [1, .6, .15] : [.5, .8, 1]);
        if (hp < .999) bar(air, x, 2.0, z + .05, .55, .05, hp, hp > .4 ? [.35, 1, .5] : [1, .25, .2]);
        // the cable: built once the turret is wired, drawn from the generator's plug to the turret
        if (wired && gstate >= 2) {
          if (!cables[i] || cables[i].userData.key !== x + ',' + z) {
            if (cables[i]) cables[i].parent.remove(cables[i]);
            const d = Math.hypot(x - gx, z - gz) || 1, ux = (gx - x) / d, uz = (gz - z) / d;
            cables[i] = makeCable(R(), [gx + .92, .5, gz], [x + ux * .4, .45, z + uz * .4]); cables[i].userData.key = x + ',' + z;
          }
          const pts = cables[i].userData.pts;
          if (powered) for (let k = 0; k < 3; k++) { const u = (ck * .9 + k / 3 + i * .13) % 1, p = pts[Math.min(pts.length - 1, Math.floor(u * (pts.length - 1)))]; air.put(1, p[0], p[1] + .05, p[2], .3, .35, .8, 1, .9, { add: 1 }); }
          else if (Math.random() < dt * .8) { const p = pts[Math.floor(Math.random() * pts.length)]; sparks(p[0], p[1], p[2], 2, [1, .6, .2], 1.5, 1); }
        } else if (cables[i] && gstate < 2) { cables[i].parent.remove(cables[i]); cables[i] = null; }
      }
      // ---- generator parts lying on the ground: models that hover and spin, a ring on the ground and a column of light in the part's colour
      const seen = [false, false, false, false];
      for (let i = 0; i < PN; i++) {
        const o = PB + i * PS; if (f[o] < .5 || (f[o + 1] | 0) !== 8) continue; const id = clamp(f[o + 4] | 0, 0, 3), life = f[o + 5], x = f[o + 2], z = f[o + 3]; seen[id] = true;
        if (!parts[id]) { parts[id] = partModel(id, R()); } const g = parts[id], blinkOff = life < 4 && Math.floor(ck * 9) % 2 === 0; g.visible = !blinkOff;
        g.position.set(x, .95 + Math.sin(ck * 2.2 + id) * .12, z); g.userData.inner.rotation.y = ck * 1.4 + id; g.scale.setScalar(1.7);
        const c = hexRGB(PART_COLORS[id]), p = .7 + .3 * Math.sin(ck * 4 + id);
        for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + ck * 1.3; air.put(1, x + Math.cos(a) * .95, .08, z + Math.sin(a) * .95, .22, c[0], c[1], c[2], .75 * p, { add: 1 }); }
        air.put(1, x, 1.1, z, 1.8, c[0], c[1], c[2], .4, { add: 1 }); air.put(3, x, 2.5, z, .5, c[0], c[1], c[2], .2 * p, { add: 1, sy: 5.2 });
        if (Math.random() < .25) air.put(1, x + rr(-.5, .5), .3, z + rr(-.5, .5), .2, c[0], c[1], c[2], .9, { add: 1, vel: [0, 2.6, 0] });
      }
      for (let i = 0; i < 4; i++) if (!seen[i] && parts[i]) parts[i].visible = false;
      // ---- placing a turret: a ghost at the aim point, green when the sim says it can stand there, red when it cannot, with its reach drawn on the ground
      const placing = f[HB.PLACE] > .5 && window.DEADINK && window.DEADINK.mode === 'play';
      if (placing) {
        ensureGhost(); groundAim(f); const ok = f[HB.PLACEOK] > .5, ax = f[HB.PLACEX], az = f[HB.PLACEZ], [hx, hz] = snapHero();
        if (ghostOk !== ok) { ghostOk = ok; setGhostLook(ok); }
        ghost.m.g.visible = true; ghost.m.g.position.set(ax, 0, az); ghost.m.head.rotation.y = Math.atan2(ax - hx, az - hz) + Math.sin(ck * 1.6) * .5;
        for (const m of ghost.m.flash) m.visible = false;
        ghost.reach.position.set(ax, .04, az); ghost.keep.position.set(ax, .041, az);
        ghost.reach.material.uniforms.uOp.value = ok ? .4 : .22; ghost.keep.material.uniforms.uOp.value = .3 + .1 * Math.sin(ck * 6);
        // other turrets' keep-out rings are shown too, so you can see why a spot is refused
        for (let i = 0; i < TN; i++) { const o = TB + i * TS; if (f[o] > .5) for (let k = 0; k < 14; k++) { const a = k / 14 * TAU + ck * .3; air.put(1, f[o + 1] + Math.sin(a) * 3, .1, f[o + 2] + Math.cos(a) * 3, .22, 1, .4, .3, .5, { add: 1 }); } }
        air.put(1, ax, .15, az, 2.4, ok ? .4 : 1, ok ? 1 : .3, ok ? .5 : .25, .6, { add: 1 }); air.put(1, ax, 1.2, az, 1.6, ok ? .4 : 1, ok ? 1 : .3, ok ? .5 : .25, .35, { add: 1 });
      } else if (ghost.m) { ghost.m.g.visible = false; hideD(ghost.reach); hideD(ghost.keep); ghostOk = null; }
      // ---- shake: the canvas moves a few device pixels, whole ones, so the game pixels stay square
      stn.frame(dt, f, air);
      shakeT = Math.max(0, shakeT - dt * 3.2); canvasEl ||= document.getElementById('c');
      if (canvasEl) { if (shakeT > .02) { const k = shakeT * shakeT * 14; canvasEl.style.transform = `translate(${Math.round((Math.random() - .5) * k)}px,${Math.round((Math.random() - .5) * k)}px)`; canvasEl._s = 1; } else if (canvasEl._s) { canvasEl.style.transform = ''; canvasEl._s = 0; } }
      air.end();
    },

    // Called for each live zombie after it was posed: the saboteur crackles with electricity.
    zombie(i, zomb, f) {
      const o = ZB + i * ZS; if ((f[o + 1] | 0) !== 4) return;
      const air = begin(), ck = ctx.clock(), x = f[o + 2], z = f[o + 3], fl = .6 + .4 * Math.sin(ck * 30 + i * 2);
      air.put(1, x, 1.0, z, 1.7 * (.85 + .15 * fl), .25, .65, 1, .3 * fl, { add: 1 }); air.put(1, x, .06, z, 1.4, .3, .7, 1, .3, { add: 1 });
      const yw = zomb.g.rotation.y, hy = 1.75; for (const s of [-1, 1]) air.put(1, x + Math.cos(yw) * s * .1 + Math.sin(yw) * .22, hy, z - Math.sin(yw) * s * .1 + Math.cos(yw) * .22, .26, .5, .9, 1, .95, { add: 1 });   // eyes
      if (Math.random() < .5) ctx.emit(3, x + rr(-.4, .4), rr(.2, 1.8), z + rr(-.4, .4), rr(-2, 2), rr(-.5, 2), rr(-2, 2), rr(.12, .3), rr(.04, .09), .35, .8, 1, 1, 6);
      if (Math.random() < .08) { const a = rr(0, TAU), L = rr(.6, 1.2); for (let k = 0; k < 6; k++) air.put(2, x + Math.sin(a) * L * k / 6, 1 + rr(-.4, .4), z + Math.cos(a) * L * k / 6, .07, .6, .9, 1, .9, { add: 1, rot: a }); }   // a short arc
    },

    // The buy prompt for kinds 6 to 9 (and 10, a turret you stand at).
    nearLabel(kind, id, f, flags) {
      if (kind === 6) return { name: 'TURRET KIT' };
      if (kind === 7) return { name: 'TURRET AMMO' };
      if (kind === 8) return { name: id >= 4 ? 'BUILD GENERATOR' : 'WORKBENCH ' + id + '/4 PARTS' };
      if (kind === 9) return { name: ['NEEDS A GENERATOR', 'INSTALL GENERATOR', 'REBUILD GENERATOR'][id] || 'GENERATOR' };
      if (kind === 10) return { name: id === 0 ? 'WIRE TURRET' : 'RELOAD TURRET' };
      if (kind === 11) return { name: 'HOLD E TO POWER' };   // an unpowered machine or workbench (blood/stations.blood); the ring and the percentage are put in by prompt()
      return null;
    },

    // T: pick up the placing mode (needs a kit), T again: put it down. Esc, or another gun, leaves the mode.
    key(e, f) {
      if (e.code === 'KeyT') {
        if (e.repeat) return true;
        if (f[HB.PLACE] > .5) { groundAim(f); f[H.IN_PLACE] = 1; }
        else if (f[HB.KITS] >= 1) { f[HB.PLACE] = 1; groundAim(f); ctx.toast('PLACE TURRET', 'aim, then T'); }
        else ctx.toast('NO TURRET KIT', 'buy one at the dispenser');
        return true;
      }
      if (f[HB.PLACE] > .5) {
        if (e.code === 'Escape') { f[HB.PLACE] = 0; return true; }
        if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'KeyQ') f[HB.PLACE] = 0;
      }
      return false;
    },

    hud(f) { hudUpdate(f); },
    reset() {
      for (const q of turrets) if (q) q.m.g.visible = false; for (let i = 0; i < TN; i++) if (cables[i]) { cables[i].parent.remove(cables[i]); cables[i] = null; }
      for (const p of parts) if (p) p.visible = false; if (gen.m) { gen.m.g.visible = false; gen.drop = 0; } if (ghost.m) { ghost.m.g.visible = false; hideD(ghost.reach); hideD(ghost.keep); }
      shakeT = 0; stn.reset(); hudReset();
    },
  };

  // ---------------------------------------------------------------- HUD
  function hudInit() {
    const host = ctx.hud && ctx.hud.querySelector('#tl'); if (!host) return null;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const p = document.createElement('div'); p.id = 'bhud';
    p.innerHTML = `<div class="bk"><span>GENERATOR</span><b id="bgs">OFF</b></div><div class="pips" id="bpips"></div><div class="hpbar" id="bhp"><i></i></div><div class="cnt" id="bcnt"></div><div class="alert" id="balert" style="display:none">SABOTEUR</div>`;
    host.appendChild(p);
    const arrow = document.createElement('div'); arrow.id = 'barrow'; arrow.innerHTML = `<svg width="84" height="84" viewBox="-42 -42 84 84"><g id="bar-g"><path d="M0-34L26 6H10V30H-10V6H-26z" fill="#ff3a2e" stroke="#05040c" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/></g></svg><div class="bl cap sm">SABOTEUR</div>`;
    const gh = ctx.hud.querySelector('#gh') || ctx.hud; gh.appendChild(arrow);
    const pl = document.createElement('div'); pl.id = 'bplace'; pl.innerHTML = `<div class="cap" id="bplace-t"></div><div class="cap sm w" style="margin-top:6px">AIM  ·  T PLACE  ·  ESC CANCEL</div>`; gh.appendChild(pl);
    const pips = p.querySelector('#bpips'), pipC = [0, 1, 2, 3].map((i) => { const c = iconCanvas(46, 40, (g) => { g.imageSmoothingEnabled = false; }); c._i = i; pips.appendChild(c); return c; });
    return { p, host, gs: p.querySelector('#bgs'), pips, pipC, hp: p.querySelector('#bhp'), cnt: p.querySelector('#bcnt'), alert: p.querySelector('#balert'), arrow, arrowG: arrow.querySelector('#bar-g'), arrowL: arrow.querySelector('.bl'), place: pl, placeT: pl.querySelector('#bplace-t'), sig: '', pipSig: '' };
  }
  function hudReset() { if (HUD) { HUD.sig = ''; HUD.pipSig = ''; HUD.arrow.style.display = 'none'; HUD.place.style.display = 'none'; } }
  function hudUpdate(f) {
    HUD ||= hudInit(); if (!HUD) return; const h = HUD, gs = f[HB.GEN] | 0, mask = f[HB.PARTS] | 0, kits = f[HB.KITS] | 0, crates = f[HB.TAMMO] | 0, tn = f[HB.TNUM] | 0, sab = f[HB.SABN] | 0;
    // part pips: only before the generator exists
    // the generator panel: parts only while Tab is held; once a generator exists its status, health and counts stay up (they matter during a fight)
    const tab = ctx.hud.classList.contains('tabon'), showPanel = tab || gs >= 1; if (h.p.style.display !== (showPanel ? '' : 'none')) h.p.style.display = showPanel ? '' : 'none';
    const showParts = gs === 0 && tab; if (h.pips.style.display !== (showParts ? 'flex' : 'none')) h.pips.style.display = showParts ? 'flex' : 'none';
    const ps = mask + ':' + showParts; if (ps !== h.pipSig) { h.pipSig = ps; h.pipC.forEach((c, i) => { const on = (mask >> i) & 1, g = c.getContext('2d'); g.clearRect(0, 0, 46, 40); g.save(); g.translate(23, 21); g.scale(1.7, 1.7); partGlyph(g, i, 0, 0, on); g.restore(); c.classList.toggle('on', !!on); c.title = PART_NAMES[i]; }); }
    // status and its health bar
    const sig = [gs, sab > 0, kits, crates, tn, Math.ceil(f[HB.GENHP])].join(',');
    if (sig !== h.sig) {
      h.sig = sig; h.gs.textContent = GEN_STATE[gs]; h.gs.className = gs === 2 ? 'on' : gs === 1 ? 'built' : gs === 3 ? 'broken' : '';
      h.hp.style.display = gs >= 2 ? 'block' : 'none'; const fr = clamp(f[HB.GENHP] / Math.max(1, f[HB.GENMAX]), 0, 1); h.hp.firstChild.style.width = (fr * 100).toFixed(1) + '%'; h.hp.classList.toggle('low', fr < .35 || gs === 3);
      h.alert.style.display = sab > 0 && gs === 2 ? 'block' : 'none'; h.alert.textContent = sab > 1 ? 'SABOTEURS x' + sab : 'SABOTEUR';
      h.cnt.innerHTML = ''; h.cnt.style.display = kits || crates || tn ? 'flex' : 'none';
      for (const [draw, n, label] of [[drawKit, kits, 'KITS'], [drawTower, tn, 'TURRETS'], [drawCrate, crates, 'AMMO']]) { if (!n) continue; const s = document.createElement('span'); s.appendChild(iconCanvas(34, 30, draw)); s.insertAdjacentHTML('beforeend', `${n}<small>${label}</small>`); h.cnt.appendChild(s); }
    }
    // an arrow to the generator: red while saboteurs are about, yellow while you carry it
    const warn = sab > 0 && gs === 2, carry = gs === 1;
    if (warn || carry) {
      const [gx, gz] = genPos(), [sx, sy] = toScreen(gx, 2.2, gz), L = 120, R = 1480, T = 150, B = 780, inside = sx > L && sx < R && sy > T && sy < B;
      let x = sx, y = sy, ang = 180;   // 180: the arrow points down at the generator
      if (inside) { y = sy - 60 + Math.sin(performance.now() / 160) * 8; } else { const cx = 800, cy = 450, dx = sx - cx, dy = sy - cy, k = Math.min((dx > 0 ? R - cx : cx - L) / Math.abs(dx || 1e-3), (dy > 0 ? B - cy : cy - T) / Math.abs(dy || 1e-3)); x = cx + dx * k; y = cy + dy * k; ang = Math.atan2(dy, dx) * 180 / Math.PI + 90; }
      h.arrow.style.display = 'block'; h.arrow.style.transform = `translate(${(x - 42).toFixed(1)}px,${(y - 42).toFixed(1)}px)`; h.arrowG.setAttribute('transform', `rotate(${ang.toFixed(1)})`);
      const col = warn ? '#ff3a2e' : '#ffd23a'; if (h.arrowG.firstChild.getAttribute('fill') !== col) h.arrowG.firstChild.setAttribute('fill', col); const lab = warn ? 'SABOTEUR' : 'INSTALL HERE'; if (h.arrowL.textContent !== lab) { h.arrowL.textContent = lab; h.arrowL.style.color = col; }
      h.arrow.style.opacity = warn ? (Math.floor(performance.now() / 250) % 2 ? 1 : .6) : 1;
    } else if (h.arrow.style.display !== 'none') h.arrow.style.display = 'none';
    // placing: what the ghost says
    const placing = f[HB.PLACE] > .5; if (h.place.style.display !== (placing ? 'block' : 'none')) h.place.style.display = placing ? 'block' : 'none';
    if (placing) { const ok = f[HB.PLACEOK] > .5, why = f[HB.PLACEWHY] | 0, txt = ok ? 'PLACE TURRET HERE' : REASON[why] || 'CANNOT PLACE HERE'; if (h.placeT.textContent !== txt) { h.placeT.textContent = txt; h.placeT.style.color = ok ? '#9fffb0' : '#ff7a6a'; } }
    patchPrompt(f);
  }
  // the buy prompt shows coins by default; for parts, scrap and crates it says what the thing really costs
  function patchPrompt(f) {
    const near = f[H.NEAR] | 0, msg = ctx.el && ctx.el.msg; if (!msg || near < 6 || near > 11) return;
    if (near === 11) { stn.prompt(msg, f); return; }
    const pp = msg.querySelector('.pp'), id = f[H.NEARID] | 0, fl = f[H.NEARFLAG] | 0;
    if (pp) {
      let html = null;
      if (near === 8) html = '';
      else if (near === 9) html = id < 2 ? '' : f[HC.SCRAP] >= 15 ? '15 SCRAP' : null;
      else if (near === 10) html = id === 0 ? '' : `1 CRATE <span style="font-size:20px;opacity:.8">${f[HB.TAMMO] | 0} LEFT</span>`;
      if (html !== null) { if (pp.dataset.b !== html) { pp.dataset.b = html; pp.innerHTML = html; } } else if (pp.dataset.b) { delete pp.dataset.b; }
    }
    if (fl & 4) { const cap = msg.querySelector('.cap'); const txt = near === 6 ? 'TURRET LIMIT: 4 KITS AND TURRETS' : near === 7 ? 'AMMO CRATES FULL' : null; if (cap && txt && cap.textContent !== txt) cap.textContent = txt; }
  }
}

const popcount = (m) => ((m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1));
const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
/** A flat bar over something, drawn with the speck sprite (visible width is w, height h, in metres), the way the zombies' health bars are. */
function bar(air, x, y, z, w, h, fr, c) {
  air.put(3, x, y, z, w * 2 + .16, 0, 0, 0, .85, { sy: h * 2 + .09 }); air.put(3, x, y, z + .02, w * 2, .16, .05, .06, 1, { sy: h * 2 });
  if (fr > .01) air.put(3, x - w / 2 * (1 - fr), y, z + .04, w * 2 * fr, c[0], c[1], c[2], 1, { sy: h * 2 });
}
