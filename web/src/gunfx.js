// Shell-side effects of the round 6 guns (TYPESETTER 8, LONGSHOT 9, THUMPER 10). Owner: the guns work package. The rules are in blood/guns2.blood; this file only draws.
// Called from game.js: `shot` (E_SHOT of a gun >= 8), `draw` (bullets, once a frame inside the sprites pass), `muzzle`, `blast` (an E_BLAST with a big radius), `aim`, `lead` and `fov` (the sniper's longer look),
// `reset`. Every timer reads the game clock (ctx.clock), so a paused game freezes the tracers, the fuses and the scorch marks.
//  * TYPESETTER staples: a cold white streak with a grey lead slug in it; it spits tiny lead type pieces out of the side of the gun.
//  * LONGSHOT: a golden tracer line from the muzzle to wherever the round is (and where it stopped), fading over 0.4 s; a brass case jumps out half a second after the shot (the bolt); a laser-sight line
//    that runs 26 m, and the camera looks further ahead while it is held.
//  * THUMPER: a tumbling olive grenade (a real mesh) flying a lob, a spark at its fuse, a shadow on the ground; the blast leaves smoke and a scorch mark that fades over 14 s.
import { THREE, Build, mat, tex, group } from '../kit/ps2.js';
import { H, BB, BN, BS } from './layout.js';
import { decal } from './world.js';

const TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a), TAGSTEP = 2097152, lerp = (a, b, t) => a + (b - a) * t;
/** the gun that fired a bullet: the owner field of guns2.blood is 2 + tag * 2^21 + a memory of the zombies it hit (0 for an old bullet) */
export const tagOf = (v) => v < 2 ? 0 : Math.floor((v - 2) / TAGSTEP);
// light colour of each gun's round, by Pack-a-Punch level (0 none, 1 violet, 2 cyan, 3 gold)
const ROUND = { 1: [[.78, .92, 1], [.5, .8, 1]] };   // the TYPESETTER's staple: core and glow
const PAPC = [null, [.8, .5, 1], [.55, .9, 1], [1, .9, .5]];
const MUZ = { 8: [.95, [.75, .9, 1]], 9: [2.7, [1, .82, .35]], 10: [2.5, [1, .55, .18]] };   // flash size and colour (game.js scales them by the flash timer)
const GRENADE = { speed: 16, from: 1.35, to: .22 };

export function createGunFx(ctx) {
  const { scene } = ctx, clock = () => ctx.clock();
  const debug = { grenades: 0, tracers: 0, scorches: 0, shots: 0, casings: 0, lastTag: 0, lastBlast: null };
  // ---------------------------------------------------------------- grenade meshes (a pool; one per grenade in the air)
  const mk = () => {
    const g = group(scene), body = group(g), olive = new Build().ink('#4c5636'), band = new Build().ink('#b4281e'), brass = new Build().ink('#c9a04a'), steel = new Build().ink('#7a7f90'), dark = new Build().ink('#1a1820'), glow = new Build().ink('#ff9a30');
    const tube = (b, r0, r1, len, z, n = 10) => b.at(0, 0, z, Math.PI / 2, 0, 0).tube(r0, r1, len, n, -len / 2).at();
    tube(olive, .056, .056, .15, 0); tube(band, .059, .059, .028, -.035); tube(brass, .056, .022, .07, .108); tube(dark, .02, .02, .016, .15, 6);   // body, red band, brass nose, fuze tip
    tube(steel, .03, .03, .04, -.095, 8); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; steel.at(Math.cos(a) * .04, Math.sin(a) * .04, -.1, 0, 0, a).box(.012, .05, .05).at(); }   // a tail boom with three small fins
    glow.at(0, 0, -.125).ball(.022, .022, .022, 6, 4).at();
    const M = mat({ env: .45 }), MG = mat({ glow: 1.4, unlit: true });
    for (const b of [olive, band, brass, steel, dark]) b.mesh(M, body, { crease: 50 }); glow.mesh(MG, body);
    g.rotation.order = 'YXZ'; g.scale.setScalar(2.2); g.visible = false; return { g, body, M, MG };
  };
  const NG = 5, pool = []; for (let i = 0; i < NG; i++) pool.push(mk());
  // ---------------------------------------------------------------- scorch marks of the blasts (a ring of decals that fade with the game clock)
  const scorchT = tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); let q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(6,4,8,.92)'); q.addColorStop(.55, 'rgba(14,10,12,.62)'); q.addColorStop(.85, 'rgba(30,18,12,.26)'); q.addColorStop(1, 'rgba(30,18,12,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + (i % 3) * .1, r0 = 14 + (i * 7 % 9), L = 8 + (i * 5 % 9); g.strokeStyle = `rgba(8,6,8,${.35 + (i % 4) * .08})`; g.lineWidth = 2; g.beginPath(); g.moveTo(32 + Math.cos(a) * r0, 32 + Math.sin(a) * r0); g.lineTo(32 + Math.cos(a) * (r0 + L), 32 + Math.sin(a) * (r0 + L)); g.stroke(); } }, { cap: 64, soft: true });
  const NS = 6, scorch = []; let sHead = 0;
  const scorchAt = (x, z, size, rot) => {
    let s = scorch[sHead]; if (!s) { const m = decal(ctx.stage, scorchT, 0, 0, 1, 1, 0, { glow: .02, opacity: 0, y: .05 }); m.renderOrder = 2.2; scorch[sHead] = s = { m, born: -99 }; }
    sHead = (sHead + 1) % NS; s.born = clock(); s.size = size; s.m.position.set(x, .05 + (sHead % 3) * .004, z); s.m.rotation.y = rot; s.m.scale.set(size, 1, size); s.m.visible = true;
  };
  // ---------------------------------------------------------------- bookkeeping per bullet slot
  const life0 = new Float32Array(BN), was = new Uint8Array(BN), tag0 = new Uint8Array(BN), tr = new Array(BN).fill(null), live = []; // live: tracers (a slot's tracer stays after its round is gone, fading)
  const pending = [];   // things that happen later on the game clock: a brass case jumping out of the bolt
  // ---------------------------------------------------------------- the events
  function shot(g, mx, mz, face, f) {
    debug.shots++; debug.lastTag = g - 7; const fx = Math.sin(face), fz = Math.cos(face), px = f[H.PX], pz = f[H.PZ], E = ctx.emit;
    if (g === 8) {   // tiny lead type pieces and a puff of compressed air
      if (Math.random() < .6) E(3, px + fx * .45, 1.3, pz + fz * .45, fz * rr(1.2, 2.8) + fx * -.3, rr(2.5, 4.6), -fx * rr(1.2, 2.8) - fz * .3, rr(.55, .85), rr(.03, .05), rr(.62, .78), rr(.66, .8), rr(.78, .92), 0, 22);
      if (Math.random() < .25) E(3, px + fx * .45, 1.3, pz + fz * .45, fz * rr(1, 2), rr(3, 5), -fx * rr(1, 2), rr(.5, .7), .04, 1, 1, 1, 1, 22);   // a bright face of type catching the light
      if (Math.random() < .35) E(0, mx, 1.33, mz, fx * rr(.5, 1.5), rr(.2, .6), fz * rr(.5, 1.5), rr(.2, .35), rr(.12, .2), .7, .78, .85, 0, -1);
    } else if (g === 9) {   // the bolt is worked half a second later: a brass case, a curl of smoke now
      for (let k = 0; k < 4; k++) E(0, mx + fx * rr(.1, .5), rr(1.25, 1.45), mz + fz * rr(.1, .5), fx * rr(1, 3) + rr(-.5, .5), rr(.1, .6), fz * rr(1, 3) + rr(-.5, .5), rr(.7, 1.2), rr(.35, .7), .5, .47, .44, 0, -.9);
      for (let k = 0; k < 5; k++) E(3, mx, 1.3, mz, fx * rr(4, 12) + rr(-1, 1), rr(.2, 1.4), fz * rr(4, 12) + rr(-1, 1), rr(.15, .3), rr(.05, .1), 1, .85, .4, 1, 2);
      pending.push({ t: clock() + .5, fn: () => { debug.casings++; const f2 = ctx.f, a = f2[H.FACE], sx = Math.sin(a), sz = Math.cos(a); E(3, f2[H.PX] + sx * .3, 1.3, f2[H.PZ] + sz * .3, sz * rr(2.4, 3.6) - sx * .4, rr(3.6, 5.4), -sx * rr(2.4, 3.6) - sz * .4, .9, .07, 1, .82, .32, 0, 24); E(0, f2[H.PX] + sx * .35, 1.35, f2[H.PZ] + sz * .35, 0, .4, 0, .5, .2, .8, .8, .8, 0, -1.2); } });
    } else if (g === 10) {   // thump: a ring of smoke, sparks
      for (let k = 0; k < 6; k++) { const a = rr(-.6, .6), c = Math.cos(a), s = Math.sin(a); E(0, mx, rr(1.2, 1.4), mz, (fx * c - fz * s) * rr(1.5, 4), rr(.1, .8), (fx * s + fz * c) * rr(1.5, 4), rr(.6, 1), rr(.4, .8), .56, .53, .5, 0, -.8); }
      for (let k = 0; k < 7; k++) E(3, mx, 1.3, mz, fx * rr(2, 7) + rr(-1.5, 1.5), rr(.2, 2.4), fz * rr(2, 7) + rr(-1.5, 1.5), rr(.2, .4), rr(.06, .12), 1, rr(.5, .8), .2, 1, 8);
    }
  }
  /** flash size and colour of the muzzle of gun g, or null for an old gun */
  const muzzle = (g) => MUZ[g] || null;
  /** a grenade went off (E_BLAST): radius a >= 2.9 is a THUMPER's (a blast round is 1.8); el is the element the round carried (0 none, 1 fire, 2 cryo, 3 arc, 4 blast). Returns screen shake to add. */
  function blast(x, z, r, el) {
    if (r < 2.9) return 0; const E = ctx.emit, k = r / 3; debug.lastBlast = { x, z, r, el };
    scorchAt(x, z, r * 1.5 * rr(.9, 1.1), rr(0, TAU));
    for (let i = 0; i < 12; i++) E(0, x + rr(-.8, .8) * k, rr(.3, 1.2), z + rr(-.8, .8) * k, rr(-1.2, 1.2), rr(1.6, 4), rr(-1.2, 1.2), rr(.9, 1.7), rr(1, 1.8) * k, .26, .23, .22, 0, -1.6, 1.2);   // a column of dark smoke
    for (let i = 0; i < 26; i++) { const a = rr(0, TAU), v = rr(3, 11) * k; E(3, x, rr(.3, 1), z, Math.sin(a) * v, rr(2, 8), Math.cos(a) * v, rr(.4, .9), rr(.06, .14), 1, rr(.45, .85), .2, 1, 14, rr(0, .5)); }   // sparks and dirt
    const col = el === 1 ? [1, .5, .1] : el === 2 ? [.5, .85, 1] : el === 3 ? [.7, .6, 1] : el === 4 ? [1, .85, .3] : [1, .7, .3];
    for (let i = 0; i < 10; i++) { const a = rr(0, TAU), v = rr(1, 4) * k; E(1, x + Math.sin(a) * .6, rr(.3, 1.2), z + Math.cos(a) * .6, Math.sin(a) * v, rr(.5, 2.5), Math.cos(a) * v, rr(.4, .8), rr(.35, .6), col[0], col[1], col[2], 1, -1); }
    return .55 + (el === 4 ? .15 : 0);
  }
  // ---------------------------------------------------------------- drawing: every bullet of these guns, the grenades' meshes, the tracers
  function draw(f, air, dt) {
    const t = clock(), pt = f[H.TLEFT] > 0 ? 0 : f[H.LEVEL] | 0; let gi = 0;
    for (let i = 0; i < BN; i++) {
      const o = BB + i * BS, tag = f[o] ? tagOf(f[o + 9]) : 0;
      if (!tag) { if (was[i]) { was[i] = 0; const T = tr[i]; if (T && T.live) { T.live = false; T.dead = t; } } continue; }
      const x = f[o + 1], z = f[o + 2], vx = f[o + 3], vz = f[o + 4], sp = Math.hypot(vx, vz) || 1, ux = vx / sp, uz = vz / sp;
      if (!was[i] || tag0[i] !== tag) { was[i] = 1; tag0[i] = tag; life0[i] = f[o + 5] + dt; if (tag === 2) { const T = tr[i] = { x0: x - ux * 1.2, z0: z - uz * 1.2, x1: x, z1: z, live: true, dead: 0, t0: t }; live.push(T); } }
      const pc = PAPC[pt];
      if (tag === 1) {
        const c = ROUND[1][0], g = ROUND[1][1], m = pc ? .55 : 0;
        air.put(2, x - ux * .35, 1.25, z - uz * .35, .05, lerp(c[0], pc ? pc[0] : 0, m), lerp(c[1], pc ? pc[1] : 0, m), lerp(c[2], pc ? pc[2] : 0, m), .95, { add: 1, vel: [ux * 1.1, 0, uz * 1.1] });
        air.put(1, x, 1.25, z, .22, lerp(g[0], pc ? pc[0] : 0, m), lerp(g[1], pc ? pc[1] : 0, m), lerp(g[2], pc ? pc[2] : 0, m), .65, { add: 1 });
        air.put(3, x, 1.25, z, .07, .62, .66, .74, 1, {});   // the lead slug itself
      } else if (tag === 2) {
        const T = tr[i]; if (T) { T.x1 = x; T.z1 = z; }
        air.put(1, x, 1.25, z, .6, 1, .82, .35, .85, { add: 1 }); air.put(1, x, 1.25, z, .26, 1, .97, .8, 1, { add: 1 });
        air.put(2, x - ux * 1.4, 1.25, z - uz * 1.4, .07, 1, .9, .55, 1, { add: 1, vel: [ux * 2.8, 0, uz * 2.8] });
      } else if (tag === 3 && gi < NG) {
        const G = pool[gi++], T = Math.max(.05, life0[i]), u = Math.min(1, Math.max(0, 1 - f[o + 5] / T)), apex = Math.min(4.8, .9 + 5.6 * T), y = lerp(GRENADE.from, GRENADE.to, u) + apex * 4 * u * (1 - u);
        G.g.visible = true; G.g.position.set(x, y, z); G.g.rotation.set(0, Math.atan2(vx, vz), 0); G.body.rotation.z = t * 15 + i;   // flies nose first and tumbles about its own axis
        const dy = apex * 4 * (1 - 2 * u) / T - (GRENADE.from - GRENADE.to) / T;   // vertical speed: the nose follows the lob
        G.g.rotation.x = -Math.atan2(dy, sp) * .8;
        const tx = x - ux * .22, tz = z - uz * .22, sparkOn = .7 + .3 * Math.sin(t * 40 + i * 2);
        air.put(1, tx, y + .05, tz, .42 * sparkOn, 1, .62, .2, .9, { add: 1 }); air.put(1, tx, y + .05, tz, .16, 1, .95, .7, 1, { add: 1 });
        air.put(1, x, .06, z, .55 - .12 * (y / 5), 0, 0, 0, .7, {});   // its shadow on the street
        if (Math.random() < .8) ctx.emit(3, tx, y + .05, tz, rr(-.5, .5) - vx * .05, rr(.3, 1.5), rr(-.5, .5) - vz * .05, rr(.18, .4), rr(.04, .08), 1, rr(.6, .9), .25, 1, 9);
        if (Math.random() < .35) ctx.emit(0, tx, y + .05, tz, rr(-.2, .2), rr(.1, .4), rr(-.2, .2), rr(.4, .8), rr(.2, .34), .5, .48, .46, 0, -.6);
      }
    }
    for (let k = gi; k < NG; k++) pool[k].g.visible = false;
    debug.grenades = gi;
    // tracers: golden segments, bright at the head, fading 0.4 s after the round is gone
    let n = 0;
    for (let q = live.length - 1; q >= 0; q--) {
      const T = live[q], age = T.live ? 0 : t - T.dead, fade = T.live ? 1 : 1 - age / .4;
      if (fade <= 0) { live.splice(q, 1); continue; }
      n++; const dx = T.x1 - T.x0, dz = T.z1 - T.z0, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, segs = Math.max(1, Math.min(24, Math.ceil(L / 2.2))), sl = L / segs;
      for (let s = 0; s < segs; s++) {
        const mid = (s + .5) * sl, a = (.22 + .78 * (s + 1) / segs) * fade * .9;
        air.put(2, T.x0 + ux * mid, 1.25, T.z0 + uz * mid, .075 + .045 * fade, 1, .88, .45, a, { add: 1, vel: [ux * sl * .96, 0, uz * sl * .96] });
        air.put(2, T.x0 + ux * mid, 1.25, T.z0 + uz * mid, .3, 1, .6, .15, a * .3, { add: 1, vel: [ux * sl * .96, 0, uz * sl * .96] });
      }
    }
    debug.tracers = n;
    // scorch marks fade out over 14 s
    let sc = 0; for (const s of scorch) { if (!s) continue; const age = t - s.born, o = age < 0 ? 0 : age > 14 ? 0 : Math.min(1, age * 6) * (age > 9 ? 1 - (age - 9) / 5 : 1); s.m.material.uniforms.uOp.value = o * .85; s.m.visible = o > .01; if (o > .01) sc++; }
    debug.scorches = sc;
    for (let q = pending.length - 1; q >= 0; q--) if (t >= pending[q].t) { const p = pending.splice(q, 1)[0]; p.fn(); }
  }
  // ---------------------------------------------------------------- the sniper's laser line and look
  const heldLongshot = (f) => f[H.TLEFT] > 0 ? false : (f[H.GUN] | 0) === 9;
  let zoom = 0;
  /** the camera leads the aim by `base` metres; the LONGSHOT looks 3 m further */
  const lead = (f, base) => base + zoom * 3;
  /** extra field of view in degrees (a hair wider while the LONGSHOT is held), eased on the game clock */
  const fov = (f, dt) => { zoom += ((heldLongshot(f) ? 1 : 0) - zoom) * Math.min(1, dt * 3); return zoom * 1.6; };
  /** the aim line while a LONGSHOT is held: a red sight line that runs 26 m along the barrel instead of ending at the cursor. Returns true when it drew the line (the caller then skips its own). */
  function aim(f, el, project, mouse, fx, fz) {
    const on = heldLongshot(f); if (!on) { if (el._gf) { el._gf = false; el.aimline.setAttribute('stroke-opacity', '.5'); el.aimline.setAttribute('stroke-width', '4'); el.aimline2.setAttribute('stroke', '#fff21a'); el.aimline2.setAttribute('stroke-width', '2'); } return false; }
    el._gf = true; const [ax, ay] = project(f[H.PX] + fx * 1.3, 1.3, f[H.PZ] + fz * 1.3), [bx, by] = project(f[H.PX] + fx * 26, 1.3, f[H.PZ] + fz * 26);
    for (const L of [el.aimline, el.aimline2]) { L.setAttribute('x1', ax.toFixed(1)); L.setAttribute('y1', ay.toFixed(1)); L.setAttribute('x2', bx.toFixed(1)); L.setAttribute('y2', by.toFixed(1)); }
    el.aimline.setAttribute('stroke-opacity', '.35'); el.aimline2.setAttribute('stroke', '#ff4a30'); el.aimline2.setAttribute('stroke-width', '2.6'); return true;
  }
  function reset() { for (const G of pool) G.g.visible = false; for (const s of scorch) if (s) { s.m.visible = false; s.born = -99; } live.length = 0; pending.length = 0; was.fill(0); tr.fill(null); zoom = 0; }
  return { shot, muzzle, blast, draw, aim, lead, fov, reset, debug, pool };
}
