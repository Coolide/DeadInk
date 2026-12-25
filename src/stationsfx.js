// Stations (the workbench and the five machines): how they look unpowered, while you hold E, and when the power comes on. Owner: the stations work package.
// Blood owns the rules (blood/stations.blood): H_POW0 + id is the progress, H_HOLD the station held now, events 60 to 64. This file only draws what Blood writes.
// Dead machine: dim front, sign dark with its letters unlit, no bulbs, a NO POWER tag hanging on it, a ring of eight ghost bricks above it when you are near.
// Holding E: lightning from the hero into the machine, sparks, the machine's lights sputter brighter, a brick snaps into the ring for every eighth (the same eight steps the sound package ticks on),
// the neon sign boots up letter by letter. Release E and the machine keeps the glow it has got (and sputters now and then, so you can see it remembers).
// At the end: a surge. The tag is blown off, the bricks fly, a ring of light runs over the ground, the bulbs chase, the sign flashes.
// ctx is the same context basefx.js gets. `views` gives each station's art (see below), `bench()` returns the workbench's art once basefx.js has built it.
import { THREE, V3, Build, mat, group, clamp } from '../kit/ps2.js';
import { bevel } from './props.js';
import { H, HR5, XAR } from './layout.js';

export const STATION_NAMES = ['FIRE RATE', 'JUGGERNOG', 'STAMINA UP', 'QUICK RELOAD', 'PACK-A-PUNCH', 'WORKBENCH', 'BANDOLIER', 'MULE KICK'];
const pw = (f, i) => i < 6 ? f[HR5.POW0 + i] : f[i === 6 ? XAR.POW6 : XAR.POW7];   // power progress of station i (the arsenal machines 6 and 7 keep theirs in the arsenal block, not the header)
const TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a), hs = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const toHex = (c) => '#' + c.map((v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
const ease = (u) => u * u * (3 - 2 * u);
const DEAD = [.17, .16, .2];   // the colour a dead machine's glow fades to
const CSS = `
.stn-ring{width:34px;height:34px;flex:none}
.prompt .pp.stn{color:#ffd23a;gap:10px}
.prompt .pp.stn.broke{color:#ff7a6a}
.prompt .pp.stn .stn-pct{min-width:62px;text-align:right}
`;
let cssDone = false;

export function createStationsFx(ctx, api) {
  // api: { bench(): the workbench's art { g, sign, lamp, signM, tag } or null, benchSpot: [x, z] (its centre), benchStand: [x, z] (where the hero stands), shake(k), sparks(x, y, z, n, c, spd, up) }
  const world = ctx.world, ST = world.stations;
  const views = [0, 1, 2, 3, 4, 5, 6, 7].map(() => null), S = [0, 1, 2, 3, 4, 5, 6, 7].map(() => newState());
  function newState() { return { dp: 0, powered: false, surge: 0, tagT: -1, sputT: rr(1.4, 3.2), sput: 0, snap: new Float32Array(8), shopK: -1, hold: false, paintedMode: '', wave: 0 }; }
  let ringG = null, ringBricks = null, ringTarget = -1, ringK = 0, spin = 0, ringBurst = -1, ringBurstId = -1, burstV = null;
  let arcT = -1, arcPts = [], lastHold = 0, hurtFlash = 0;
  // ---- what each station is: where it stands, where the hero stands for it, how high its brick ring floats, its colour
  const view = (i) => {
    if (views[i]) return views[i];
    if (i !== 5) { const m = ST[i]; if (!m) return null; const k = m.k, fz = Math.cos(m.rot); return views[i] = { i, name: STATION_NAMES[i], color: m.color, rgb: hexRGB(m.color), x: m.x, z: m.z, rot: m.rot, px: m.px, pz: m.pz, k, fz, ringY: i === 4 ? 6.5 : 4.15, ringR: i === 4 ? 1.45 : .95, top: i === 4 ? 5.6 : 3.4, arcY: 1.15 + .2 * k, arcZ: m.z + fz * .62 * k, m }; }   // fz: 1 for a machine on the north wall, -1 for one on the south wall (Mule Kick) that faces the other way
    const b = api.bench(); if (!b) return null;
    return views[i] = { i, name: STATION_NAMES[5], color: '#ffb23a', rgb: hexRGB('#ffb23a'), x: api.benchSpot[0], z: api.benchSpot[1], rot: 0, px: api.benchStand[0], pz: api.benchStand[1], k: 1, ringY: 3.0, ringR: .95, top: 2.3, arcY: 1.15, arcZ: api.benchSpot[1] + .6, b };
  };
  const wpos = (v, lx, ly, lz) => { const c = Math.cos(v.rot), s = Math.sin(v.rot); return [v.x + lx * c + lz * s, ly, v.z - lx * s + lz * c]; };

  // ---- the ring of eight bricks (one set, moved to the station you are at)
  function ringMake() {
    ringG = group(ctx.scene); ringBricks = [];
    const geo = (() => { const b = new Build().ink('#ffffff'); bevel(b, .5, .22, .3, 0, 0, 0, .04); for (const sx of [-.12, .12]) b.at(sx, .11, 0).tube(.065, .06, .06, 8, 0).at(); return b.geo({ crease: 40 }); })();
    for (let i = 0; i < 8; i++) { const solid = mat({ glow: .3 }), ghost = mat({ alpha: 'blend', glow: .2 }); const mesh = new THREE.Mesh(geo, solid); mesh.visible = false; ringG.add(mesh); ringBricks.push({ mesh, solid, ghost, m: solid }); }
    burstV = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0 }));
  }
  function brickPose(v, st, i, a, dp, ck, dt) {
    const B = ringBricks[i], f = clamp(dp * 8 - i, 0, 1), set = f >= 1, part = f > 0 && f < 1, sn = st.snap[i];
    const c = v.rgb; B.m = f > 0 ? B.solid : B.ghost; if (B.mesh.material !== B.m) B.mesh.material = B.m; const u = B.m.uniforms;
    const lg = 1 - .6 * (.3 * c[0] + .59 * c[1] + .11 * c[2]);   // a light colour (the workbench's amber) blooms into a flat blob at full glow: give it less so the studs still read
    const dm = 1 - .32 * (.3 * c[0] + .59 * c[1] + .11 * c[2]);
    let sc, glow, op, col;
    if (set) { sc = 1; glow = .3 + .12 * Math.sin(ck * 5 + i); op = 1; col = [c[0] * dm, c[1] * dm, c[2] * dm]; }
    else if (part) { sc = .5 + .5 * f; glow = .2 + .3 * f; op = 1; col = [c[0] * dm, c[1] * dm, c[2] * dm]; }
    else { sc = .85; glow = .12 + .1 * Math.sin(ck * 3 + i); op = .7; col = [.3 + c[0] * .2, .3 + c[1] * .2, .4 + c[2] * .2]; }
    const k = ringK; sc *= 1.3 * (.3 + .7 * ease(k)) * (1 + .3 * sn);
    const R = v.ringR * (.85 + .15 * ease(k)), x = v.x + Math.cos(a) * R, z = v.z + .15 + Math.sin(a) * R * .92, y = v.ringY + .08 * Math.sin(ck * 2.2 + i * .9) + sn * sn * .9 + (1 - ease(k)) * -.8;
    B.mesh.position.set(x, y, z); B.mesh.rotation.set(0, -a + Math.PI / 2, 0); B.mesh.scale.setScalar(Math.max(.001, sc)); B.mesh.visible = k > .03;
    u.uTint.value.set(col[0], col[1], col[2]); u.uGlow.value = (glow + sn * 1.2) * lg; u.uOp.value = op * clamp(k * 1.4, 0, 1);
    return [x, y, z, set, col];
  }

  // ---- lightning: a jagged line from A to B drawn with stretched sprites (a wide coloured one under a thin white one)
  function arc(air, A, B, rgb, a, seed, segs = 7, jit = .16) {
    let px = A[0], py = A[1], pz = A[2];
    for (let s = 1; s <= segs; s++) {
      const u = s / segs, e = s === segs ? 0 : jit * Math.sin(u * Math.PI) * 1.4;
      const nx = A[0] + (B[0] - A[0]) * u + (hs(seed + s * 3.1) - .5) * 2 * e, ny = A[1] + (B[1] - A[1]) * u + (hs(seed + s * 5.7) - .5) * 2 * e, nz = A[2] + (B[2] - A[2]) * u + (hs(seed + s * 7.3) - .5) * 2 * e;
      const mx = (px + nx) / 2, my = (py + ny) / 2, mz = (pz + nz) / 2, vel = [nx - px, ny - py, nz - pz];
      air.put(2, mx, my, mz, .4, rgb[0], rgb[1], rgb[2], .85 * a, { add: 1, vel });
      air.put(3, mx, my, mz, .12, 1, 1, .95, a, { add: 1, vel });
      px = nx; py = ny; pz = nz;
    }
  }

  // ---- one station's look this frame
  function look(i, st, v, f, dt, ck, air, holding) {
    const dp = st.dp, full = st.powered;
    // the brightness it shows: the stored power, a sputter now and then while it is partly powered, a lot of flutter while you hold E, an overshoot in the surge
    let b = full ? 1 : ease(dp) * .9;
    if (!full && dp > 0.005) {
      if (holding) b = clamp(b * (.55 + .6 * hs(Math.floor(ck * 16) + i * 7)) + .12 + .1 * dp, 0, 1);
      else { st.sputT -= dt; if (st.sputT <= 0) { st.sput = .3 + .2 * Math.random(); st.sputT = rr(1.6, 4.0); } if (st.sput > 0) { st.sput -= dt; if (Math.floor(st.sput * 26) % 2) b *= .15; } }
    }
    if (st.surge > 0) b = 1 + .4 * Math.pow(st.surge, 2);
    // the sign boots letter by letter: the letters of the name light as the power rises
    if (v.m) {
      const L = v.m.live, n = L.sign.letters, pos = full ? n : Math.min(n, dp * (n + 1)), lit = Math.floor(pos), fr = pos - lit;
      const flick = full ? 0 : lit >= n ? 0 : (fr > .25 ? (hs(Math.floor(ck * 14) + i) > .4 ? 1 : .35) : 0);
      L.sign.paint(lit, flick > .8 ? 1 : flick > .3 ? .5 : 0);
      L.front.uniforms.uGlow.value = .03 + .77 * Math.min(1, b) + Math.max(0, b - 1) * .5; L.front.uniforms.uTint.value.setScalar(.2 + .8 * Math.min(1, b) + Math.max(0, b - 1) * .25);
      L.mq.uniforms.uGlow.value = .1 + 1.05 * Math.min(1, b) + Math.max(0, b - 1) * .8;
      if (L.core) {
        const cb = full ? 1 : b * b; L.coreM.uniforms.uGlow.value = 1.6 * cb + (st.surge > 0 ? st.surge * 2 : 0); L.coreM.uniforms.uTint.value.setScalar(.2 + .8 * cb);
        L.ringM.uniforms.uGlow.value = 1.2 * cb; L.ringM.uniforms.uTint.value.setScalar(.2 + .8 * cb); L.ring.rotation.y += dt * (full ? 2.2 : 4 * dp) * (st.surge > 0 ? 3 : 1);
        L.core.scale.setScalar(full ? 1 + .06 * Math.sin(ck * 4) + st.surge * .5 : .75 + .25 * dp);
      }
      // the bulbs light one by one with the power (a sprite each), and chase in the surge
      const wb = L.bulbs;
      for (let j = 0; j < 6; j++) {
        let on = full || dp > (j + 1) / 7, a = on ? 1 : 0;
        if (!full && on && holding && hs(Math.floor(ck * 12) + j * 3 + i) < .3) a = .35;
        if (st.surge > 0) { const ph = (1 - st.surge) * 9 - j; a = ph > 0 && ph < 3 ? 1.6 : on ? .8 : 0; }
        if (a <= 0) continue; const [bx, by, bz] = wpos(v, wb[j][0], wb[j][1], wb[j][2]);
        air.put(1, bx, by, bz, .55 * v.k, 1, .84, .35, .5 * a, { add: 1 }); air.put(3, bx, by, bz, .08 * v.k, 1, .98, .8, .95 * Math.min(1, a), { add: 1 });
      }
      // the neon spills a little colour on the ground in front of the machine once it is lit
      if (b > .3) air.put(1, v.px, .06, v.pz - .2, 3.2 * v.k, v.rgb[0], v.rgb[1], v.rgb[2], .16 * Math.min(1.4, b), { add: 1 });
    } else if (v.b) {
      const B = v.b, lamp = B.lamp.uniforms;
      if (!full || st.surge > 0) { for (const m of B.signM) { m.uniforms.uTint.value.setScalar(.3 + .7 * Math.min(1, b)); m.uniforms.uGlow.value = (m === B.signM[0] ? 1.0 : .5) * (.15 + .85 * Math.min(1, b)) + Math.max(0, b - 1) * 1.2; } }
      st.benchLamp = full ? 1 : b * b;
      if (st.surge > 0) air.put(1, v.x, 1.7, v.z - .2, 2.2 * st.surge + 1, 1, .85, .45, .35 * st.surge, { add: 1 });
    }
    // the NO POWER tag: swings while dead, shakes while you hold, is blown off in the surge
    const tag = v.m ? v.m.live.tag : v.b.tag;
    if (!tag.userData.p0) tag.userData.p0 = tag.position.clone();
    const p0 = tag.userData.p0;
    if (st.tagT < 0) {
      tag.visible = !full; tag.position.copy(p0); tag.rotation.set(.12, 0, Math.sin(ck * 1.7 + i) * .07 + (holding ? Math.sin(ck * 40) * .05 : 0)); tag.scale.setScalar(tag.userData.k0 || (tag.userData.k0 = tag.scale.x));
    } else {
      st.tagT += dt; const t = st.tagT, k0 = tag.userData.k0 || 1; tag.visible = t < 1.1;
      tag.position.set(p0.x + t * 2.6 * (i % 2 ? 1 : -1) * (v.k > 1 ? 1.4 : 1), Math.max(.45, p0.y + 3.2 * t - 12 * t * t), p0.z + t * 3.2); tag.rotation.set(t * 2.5, 0, t * 7 * (i % 2 ? 1 : -1)); tag.scale.setScalar(k0 * clamp(1.5 - t, 0, 1));
    }
  }

  // ---- the surge when the last eighth lands
  function surgeStart(i, v) {
    const st = S[i]; st.powered = true; st.surge = 1; st.tagT = 0; st.dp = 1; st.snap[7] = 1; st.wave = 1;
    const c = v.rgb, cx = v.x, cz = v.z;
    for (let k = 0; k < 70; k++) { const a = rr(0, TAU), s = rr(1, 5.5); ctx.emit(3, cx + rr(-.7, .7) * v.k, v.top + rr(-.3, .3), cz + .3, Math.sin(a) * s, rr(2.5, 9), Math.cos(a) * s * .8 + rr(.5, 2.5), rr(.5, 1.1), rr(.06, .13), k % 3 ? c[0] : 1, k % 3 ? c[1] : .95, k % 3 ? c[2] : .8, 1, 13); }
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; ctx.emit(1, v.px + Math.sin(a) * .5, .3, v.pz + Math.cos(a) * .5, Math.sin(a) * 5.5, rr(.6, 2), Math.cos(a) * 5.5, .5, .32, c[0], c[1], c[2], 1, 4); }
    api.shake(.5); ctx.pop(v.name + ' ONLINE', v.x, v.top + .9, v.z + .3, toHex(v.rgb.map((q) => q * .55 + .45)), 32);   // the machine's colour lifted towards white: a dark red or purple does not read on the night street
    if (ringTarget === i || ringK > .05) { ringBurst = 0; ringBurstId = i; ringTarget = i; for (let b = 0; b < 8; b++) { const a = spin + b / 8 * TAU, R = v.ringR; burstV[b].x = v.x + Math.cos(a) * R; burstV[b].y = v.ringY; burstV[b].z = v.z + .15 + Math.sin(a) * R * .92; burstV[b].vx = Math.cos(a) * rr(2.5, 4.5); burstV[b].vy = rr(3, 6.5); burstV[b].vz = Math.sin(a) * rr(2.5, 4.5) + 1.2; burstV[b].r = rr(-9, 9); } }
  }

  return {
    // events 60 to 64: x, z = where the hero stands for the station, a = the station, b = progress
    event(t, x, z, a, b, c) {
      if (t < 60 || t > 64) return false;
      const i = a | 0, v = view(i); if (!v) return true; const st = S[i], f = ctx.f, px = f[H.PX], pz = f[H.PZ];
      if (t === 60) { arcT = 0; api.sparks(px, 1.2, pz, 8, v.rgb, 2.5, 2); }
      else if (t === 61) { const k = (c | 0) - 1; if (k >= 0 && k < 8) { st.snap[k] = 1; ringK = Math.max(ringK, .6); } api.sparks(v.x, v.top + .3, v.z + .3, 7, v.rgb, 3, 3); for (let q = 0; q < 4; q++) ctx.emit(3, px, 1.3, pz, rr(-2, 2), rr(1, 3.5), rr(-2, 2), rr(.2, .45), .06, v.rgb[0], v.rgb[1], v.rgb[2], 1, 14); }
      else if (t === 62) { api.sparks(px, 1.2, pz, 6, [.7, .75, 1], 2, 1.5); }
      else if (t === 63) surgeStart(i, v);
      else if (t === 64) { hurtFlash = .5; api.sparks(v.x, 1.4, v.z + .6, 26, [1, .35, .2], 5, 3); ctx.pop('HIT! PRESS E AGAIN', px, 3.0, pz, '#ff7a6a', 26); }
      return true;
    },

    frame(dt, f, air) {
      const ck = ctx.clock(), hold = (f[HR5.HOLD] | 0) - 1, px = f[H.PX], pz = f[H.PZ];
      if (!cssDone) { cssDone = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
      // the nearest unpowered station (within a few metres) gets the brick ring
      let near = -1, best = 49;
      for (let i = 0; i < 8; i++) { const v = view(i); if (!v) continue; const p = pw(f, i); if (p >= 1 && !S[i].surge) continue; const d = (px - v.px) ** 2 + (pz - v.pz) ** 2; if (d < best) { best = d; near = i; } }
      if (hold >= 0) near = hold;
      for (let i = 0; i < 8; i++) {
        const v = view(i); if (!v) continue; const st = S[i], p = pw(f, i), holding = hold === i;
        if (p < st.dp - .3) { Object.assign(st, newState()); st.dp = p; }                               // a new run
        if (p >= 1 && !st.powered) { st.powered = true; st.dp = 1; st.tagT = 99; }                         // powered without the event (a poked state, a reload): no show
        st.dp += (p - st.dp) * Math.min(1, dt * 14); if (Math.abs(p - st.dp) < .002) st.dp = p;
        if (st.surge > 0) st.surge = Math.max(0, st.surge - dt / 1.4);
        for (let b = 0; b < 8; b++) if (st.snap[b] > 0) st.snap[b] = Math.max(0, st.snap[b] - dt * 3.2);
        look(i, st, v, f, dt, ck, air, holding);
        // the shop glow game.js draws over each machine follows its power
        if (v.m) { const q = v.m.shop, k = Math.round(Math.min(1, st.dp) * 20) + (st.surge > 0 ? 50 : 0); if (k !== st.shopK) { st.shopK = k; const e = ease(Math.min(1, st.dp)), c = v.rgb.map((x, j) => DEAD[j] + (x - DEAD[j]) * e); q.color = toHex(c); } }
        // the shock ring on the ground
        if (st.surge > 0) {
          const u = 1 - st.surge, R = 1 + u * 7.5, a = Math.pow(st.surge, 1.5), n = 34;
          for (let k = 0; k < n; k++) { const an = k / n * TAU; air.put(1, v.x + Math.sin(an) * R, .12, v.z + .5 + Math.cos(an) * R * .8, .55 + .7 * u, v.rgb[0], v.rgb[1], v.rgb[2], .8 * a, { add: 1 }); }
          air.put(1, v.x, v.top * .55, v.z + .5, 4.5 * a + 1, 1, .95, .8, .32 * a, { add: 1 }); air.put(3, v.x, v.top + 1.5, v.z + .3, .9 * a, v.rgb[0], v.rgb[1], v.rgb[2], .55 * a, { add: 1, sy: 8 * a + 1 });
        }
      }
      // ---- the hold: lightning from the hero into the machine, sparks, a pulse on the brick ring
      hurtFlash = Math.max(0, hurtFlash - dt);
      if (hold >= 0) {
        const v = view(hold);
        if (v) {
          const fx = Math.sin(f[H.FACE]), fz = Math.cos(f[H.FACE]), A = [px + fx * .35, 1.25, pz + fz * .35], tx = clamp(px, v.x - .6 * v.k, v.x + .6 * v.k), B = [tx, v.arcY, v.arcZ], seed = Math.floor(ck * 22) * 13.7 + hold;
          // three bolts, so it reads from the game camera (the hero stands close to the panel): into the front, up over the hero's head to the sign, and one that crawls along the ground to the machine's feet
          const hi = [clamp(px + (hs(seed + 9) - .5) * 1.8, v.x - .8 * v.k, v.x + .8 * v.k), v.top - (v.m ? .35 : .2), v.arcZ + .35 * (v.fz || 1)];
          arc(air, A, B, v.rgb, .95, seed, 7, .22); arc(air, [A[0], A[1] + .45, A[2]], hi, v.rgb, hs(seed) > .25 ? .95 : .45, seed + 40, 8, .36);
          arc(air, [px, .14, pz + .1], [v.x + (hs(seed + 3) - .5) * 1.6 * v.k, .14, v.z + (v.fz || 1) * .95 * v.k], v.rgb, hs(seed + 1) > .35 ? .7 : .3, seed + 80, 6, .3);
          air.put(1, B[0], B[1], B[2], 1.1 + .4 * hs(seed + 2), v.rgb[0], v.rgb[1], v.rgb[2], .55, { add: 1 }); air.put(1, A[0], A[1], A[2], .6, v.rgb[0], v.rgb[1], v.rgb[2], .4, { add: 1 });
          if (Math.random() < dt * 40) ctx.emit(3, B[0], B[1], B[2], rr(-2.5, 2.5), rr(1, 4), rr(0, 3), rr(.2, .5), rr(.04, .08), v.rgb[0] * .6 + .4, v.rgb[1] * .6 + .4, v.rgb[2] * .6 + .4, 1, 14);
          if (Math.random() < dt * 12) ctx.emit(0, v.x + rr(-.6, .6) * v.k, v.top, v.z + .2, rr(-.2, .2), rr(.8, 1.5), rr(-.2, .2), rr(.6, 1), .45, .55, .55, .6, 0, -.5);
        }
      }
      // ---- the brick ring above the station you are at
      if (!ringG) ringMake();
      if (ringBurst >= 0) {
        ringBurst += dt; const v = view(ringBurstId), u = ringBurst; spin += dt * 6;
        for (let b = 0; b < 8; b++) { const o = burstV[b]; o.vy -= 15 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const B = ringBricks[b]; if (B.mesh.material !== B.solid) B.mesh.material = B.solid; B.m = B.solid; B.mesh.visible = u < 1.15; B.mesh.position.set(o.x, Math.max(.2, o.y), o.z); B.mesh.rotation.x += o.r * dt * .4; B.mesh.rotation.z += o.r * dt * .3; B.mesh.scale.setScalar(Math.max(.01, 1 - u / 1.2));
          const c = v.rgb; B.m.uniforms.uTint.value.set(c[0], c[1], c[2]); B.m.uniforms.uGlow.value = .7; B.m.uniforms.uOp.value = clamp(1.3 - u, 0, 1); if (u < .9) air.put(1, o.x, o.y, o.z, .6, c[0], c[1], c[2], .5 * (1 - u), { add: 1 }); }
        if (u > 1.2) { ringBurst = -1; ringK = 0; for (const B of ringBricks) B.mesh.visible = false; }
      } else {
        const want = hold >= 0 ? hold : best < 49 ? near : -1;
        if (want < 0) ringK = Math.max(0, ringK - dt * 4);
        else if (want !== ringTarget) { if (ringK > .05) ringK = Math.max(0, ringK - dt * 7); else ringTarget = want; }
        else ringK = Math.min(1, ringK + dt * 4.5);
        const v = ringTarget >= 0 ? view(ringTarget) : null;
        if (v && ringK > .02 && !(S[ringTarget].powered && S[ringTarget].surge <= 0)) {
          const st = S[ringTarget], holding = hold === ringTarget; spin += dt * (holding ? 1.6 : .35);
          for (let b = 0; b < 8; b++) { const a = spin + b / 8 * TAU, r = brickPose(v, st, b, a, st.dp, ck, dt); if (r[3]) air.put(1, r[0], r[1], r[2], .5, r[4][0], r[4][1], r[4][2], .22 + (holding ? .12 : 0), { add: 1 }); }
          // the partly filled brick sparkles while you hold
          if (holding) { const bi = Math.min(7, Math.floor(st.dp * 8)), a = spin + bi / 8 * TAU; if (Math.random() < dt * 14) ctx.emit(3, v.x + Math.cos(a) * v.ringR, v.ringY + .2, v.z + .15 + Math.sin(a) * v.ringR * .92, rr(-.6, .6), rr(.5, 1.6), rr(-.6, .6), rr(.3, .6), .06, v.rgb[0], v.rgb[1], v.rgb[2], 1, 6); }
        } else for (const B of ringBricks) B.mesh.visible = false;
      }
      lastHold = hold;
    },

    // the prompt pill for H_NEAR 11: a ring and a percentage in the price slot, filled in place (no new markup each frame, or the pill's pop-in would replay)
    prompt(msg, f) {
      const pp = msg.querySelector('.pp'); if (!pp) return;
      const id = f[H.NEARID] | 0, fl = f[H.NEARFLAG] | 0, p = pw(f, id), holding = (f[HR5.HOLD] | 0) === id + 1, broke = !!(fl & 16);
      if (pp.dataset.stn !== '1') { pp.dataset.stn = '1'; pp.className = 'pp stn'; pp.innerHTML = '<svg class="stn-ring" viewBox="0 0 34 34"><circle cx="17" cy="17" r="12.5" fill="none" stroke="#05040c" stroke-width="8"/><circle cx="17" cy="17" r="12.5" fill="none" stroke="#2a2638" stroke-width="5"/><circle class="stn-arc" cx="17" cy="17" r="12.5" fill="none" stroke="#ffd23a" stroke-width="5" stroke-dasharray="78.54" stroke-dashoffset="78.54" transform="rotate(-90 17 17)"/></svg><span class="stn-pct">0%</span>'; pp._arc = pp.querySelector('.stn-arc'); pp._pct = pp.querySelector('.stn-pct'); }
      const shown = broke ? 'E' : Math.floor(p * 100 + 1e-6) + '%', off = (78.54 * (1 - clamp(p, 0, 1))).toFixed(1), col = broke ? '#ff7a6a' : holding ? '#ffe58a' : '#ffd23a';
      if (pp._arc.getAttribute('stroke-dashoffset') !== off) pp._arc.setAttribute('stroke-dashoffset', off);
      if (pp._arc.getAttribute('stroke') !== col) pp._arc.setAttribute('stroke', col);
      const txt = broke ? 'HIT!' : shown; if (pp._pct.textContent !== txt) pp._pct.textContent = txt; pp.classList.toggle('broke', broke);
      const pn = msg.querySelector('.pn'), nm = broke ? 'LET GO, THEN HOLD E AGAIN' : 'HOLD E TO POWER'; if (pn && pn.textContent !== nm) pn.textContent = nm;
    },
    // what the workbench's lamp should glow (basefx.js applies it)
    benchLamp() { return S[5].benchLamp === undefined ? 1 : S[5].benchLamp; },
    benchProgress() { return S[5].powered ? 1 : S[5].dp; },
    benchPowered() { return S[5].powered; },
    state: (i) => S[i],
    reset() {
      for (let i = 0; i < 8; i++) { const v = views[i]; Object.assign(S[i], newState()); if (v && v.m) { v.m.shop.color = v.m.base; const t = v.m.live.tag; t.visible = true; } if (v && v.b) { v.b.tag.visible = true; } }
      ringK = 0; ringBurst = -1; ringTarget = -1; if (ringBricks) for (const B of ringBricks) B.mesh.visible = false; hurtFlash = 0;
    },
  };
}
