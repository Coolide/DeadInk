// Ragdoll for the dead (visual only: Blood already decided the kill, the score and the drops).
// When a zombie is killed by a hit, corpses.js has already chosen where the baked body will lie (a free spot, along a free path) and in which pose. The ragdoll plays the way there:
// the zombie's own rig (drawn by the crowd, so it looks exactly like the zombie that died) is thrown along the hit direction, tumbles, bounces and slides, its limbs flail on springs, and
// at the end of the flight it IS the baked corpse: the same pose, on the same spot, so the hand over cannot pop.
//   body    : the centre of mass flies on a ballistic hop (gravity, a bounce or two) over a straight ground path to the resting spot (it is free of props and walls: corpses.js checked it).
//             The orientation is three springs (pitch, yaw and a twist about the long axis) that start with a spin proportional to the hit and end exactly in the resting orientation;
//             a hard hit adds a whole flip. The body's height comes from how upright it is, so a tumbling body never digs into the ground and a lying body lies at the baked height.
//   limbs   : 14 joint angles (torso, head, shoulders, elbows, hips, knees) on damped springs around the corpse pose, kicked at the start and at every bounce, and dragged by the body's turn.
//   handover: over the last BLEND seconds everything is eased to the exact final values.
// Cost: about 25 spring updates per body and sub-step, no allocation (every slot and every temporary is made once). RAG_MAX bodies at a time; the rest use the old cheap fall.
import { THREE } from '../kit/ps2.js';
import { poseZombie } from './actors.js';
import { bigKind, ZK_FLY, ZK_SIZE } from './zkinds.js';
export const RAG_MAX = 10;
const G = 22, REST = .36, BLEND = .22, STEP = 1 / 90, HALF_PI = Math.PI / 2, TAU = Math.PI * 2;
const KIND_W = ZK_FLY;   // how far a hit throws each kind: a runner is light, a brute heavy, the boss only slumps
// the joints that flail: [node, component]; nodes are torso, head, left shoulder, left elbow, right shoulder, right elbow, left hip, left knee, right hip, right knee
const JN = [0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 6, 7, 8, 9], JC = [0, 2, 0, 2, 0, 2, 0, 0, 2, 0, 0, 0, 0, 0], NJ = JN.length, NN = 10;
const LO = [-.4, -.6, -.7, -.5, -3.1, -1.3, -2.4, -3.1, -1.3, -2.4, -1.7, 0, -1.7, 0], HI = [1.3, .6, .9, .5, .9, 1.3, .1, .9, 1.3, .1, .9, 2.3, .9, 2.3];
const KICK = [3, 3.5, 6, 4, 13, 8, 9, 13, 8, 9, 8, 8, 8, 8], LAG = [.15, .1, .32, .1, .22, .1, .12, .22, .1, .12, .14, .06, .14, .06];   // how hard each is kicked, and how much the body's turn drags it
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _v = new THREE.Vector3();
const smooth01 = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }, angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const nodesOf = (z) => [z.torso, z.head, z.arm.L.sh, z.arm.L.el, z.arm.R.sh, z.arm.R.el, z.leg.L.hp, z.leg.L.kn, z.leg.R.hp, z.leg.R.kn];
const rnd = () => Math.random(), sgn = () => (Math.random() < .5 ? -1 : 1);
function newSlot() {
  return { on: false, c: null, rig: null, nodes: null, t: 0, T: 1, slow: 1, kind: 0, ff: 0, hc: .9, lift: .16, y0: 0, impacts: 0, big: false,
    cx0: 0, cz0: 0, cx1: 0, cz1: 0, cx: 0, cz: 0, shRot: 0, shLen: 1, hopNow: 0, floor: 0, hop: 0, hv: 0, P: 0, Pv: 0, Pf: 0, wP: 1, zP: .6, Y: 0, Yv: 0, Yf: 0, wY: 1, zY: .9, S: 0, Sv: 0, Sf: 0, wS: 1, zS: .8, Pacc: 0,
    ang: new Float32Array(NJ), vel: new Float32Array(NJ), rest: new Float32Array(NJ), restAll: new Float32Array(NN * 3), qf: new THREE.Quaternion(), q: new THREE.Quaternion(), ox: 0, oz: 0, oy: 0 };
}
export function createRagdolls({ crowd, max = RAG_MAX, land, shadow }) {
  const slots = []; for (let i = 0; i < max; i++) slots.push(newSlot()); let used = 0;
  // the tumble spring of an angle: critically soft, with a start speed; returns the acceleration
  const spring = (x, v, xf, w, z) => w * w * (xf - x) - 2 * z * w * v;
  function pose(s, t) {   // write the body and the limbs of the slot into the rig, for a time t of the flight (the blend to the exact end pose is applied here)
    const u = t / s.T, w = smooth01((t - (s.T - BLEND)) / BLEND), rig = s.rig;
    _qa.setFromAxisAngle(AY, s.Y); _qb.setFromAxisAngle(AX, -s.P); _qc.setFromAxisAngle(AY, s.S); s.q.copy(_qa).multiply(_qb).multiply(_qc);
    if (w > 0) s.q.slerp(s.qf, w);
    const q = s.q, tilt = Math.abs(1 - 2 * (q.x * q.x + q.z * q.z)), k = smooth01(u * 1.6);   // |cos| of the angle from upright
    const sx = 1 - Math.pow(1 - Math.min(1, u), 2.4), hop = s.hop * (1 - w);
    let cx = s.cx0 + (s.cx1 - s.cx0) * sx, cz = s.cz0 + (s.cz1 - s.cz0) * sx, cy = s.y0 * k + s.lift + (s.hc - s.lift) * tilt + hop;
    _v.set(0, s.hc, 0).applyQuaternion(q); const ox = cx - _v.x, oy = cy - _v.y, oz = cz - _v.z;
    s.shRot = Math.atan2(_v.x, _v.z); s.shLen = Math.max(.3, Math.sqrt(Math.max(0, 1 - tilt * tilt))); s.hopNow = hop;   // _v is the body's axis: where its shadow points and how long it is
    rig.g.position.set(ox, oy, oz); rig.g.quaternion.copy(q); s.ox = ox; s.oz = oz; s.oy = oy; s.cx = cx; s.cz = cz;
    const A = s.ang, R = s.restAll, N = s.nodes;
    for (let n = 0; n < NN; n++) N[n].rotation.set(R[n * 3], R[n * 3 + 1], R[n * 3 + 2]);
    for (let j = 0; j < NJ; j++) { const a = A[j] + (s.rest[j] - A[j]) * w, nd = N[JN[j]]; if (JC[j] === 0) nd.rotation.x = a; else nd.rotation.z = a; }
  }
  function advance(s, h) {   // one sub-step of the physics
    const t = s.t;
    s.Pacc = spring(s.P, s.Pv, s.Pf, s.wP, s.zP); s.Pv += s.Pacc * h; s.P += s.Pv * h;
    s.Yv += spring(s.Y, s.Yv, s.Yf, s.wY, s.zY) * h; s.Y += s.Yv * h;
    s.Sv += spring(s.S, s.Sv, s.Sf, s.wS, s.zS) * h; s.S += s.Sv * h;
    s.hv -= G * h; s.hop += s.hv * h;
    if (s.hop < 0) {
      s.hop = 0; const sp = -s.hv;
      if (sp > 1.4) {   // a bounce: the limbs slap, the body rocks, dust and a stain
        s.hv = sp * REST; s.impacts++; const kk = Math.min(1.6, sp / 5), v = s.vel;
        for (let j = 0; j < NJ; j++) v[j] += sgn() * KICK[j] * .5 * kk * (.4 + rnd()); s.Pv += sgn() * sp * .12 * (bigKind(s.kind) ? .3 : 1); s.Sv += sgn() * sp * .25 * (bigKind(s.kind) ? .3 : 1);
        if (land) land(s.c, s.cx0 + (s.cx1 - s.cx0) * (1 - Math.pow(1 - Math.min(1, t / s.T), 2.4)), s.cz0 + (s.cz1 - s.cz0) * (1 - Math.pow(1 - Math.min(1, t / s.T), 2.4)), sp);
      } else s.hv = 0;
    }
    const A = s.ang, V = s.vel, R = s.rest, drag = s.Pacc;
    for (let j = 0; j < NJ; j++) {
      const k = 50, c = 2.9; let a = A[j], v = V[j]; v += (k * (R[j] - a) - c * v - LAG[j] * drag * (JC[j] === 0 ? 1 : .3)) * h; a += v * h;
      if (a < LO[j]) { a = LO[j]; if (v < 0) v *= -.3; } else if (a > HI[j]) { a = HI[j]; if (v > 0) v *= -.3; } A[j] = a; V[j] = v;
    }
  }
  return {
    free: () => max - used, active: () => used,
    positions() { const o = []; for (let i = 0; i < max; i++) if (slots[i].on) { o.push([slots[i].cx, slots[i].cz], [slots[i].ox, slots[i].oz]); } return o; },   // for tools/ragdoll.mjs: where the flying bodies are (centre and feet)
    // how far a hit of force f throws a body of this kind, in metres
    distance(f, kind) { const ff = f * KIND_W[kind]; return .5 + 5.2 * ff * ff; },
    // start the flight of body `c` (rig `rig`) towards the resting place chosen by corpses.js; false when it cannot be done (no free slot, a rig the crowd cannot draw)
    start(c, rig, o) {
      if (used >= max) return false; if (rig.crowd === undefined) crowd.adopt(rig); if (!rig.crowd) return false;
      let s = null, si = 0; for (let i = 0; i < max; i++) if (!slots[i].on) { s = slots[i]; si = i; break; } if (!s) return false;
      const ff = Math.min(1.5, o.f * KIND_W[o.kind]), nodes = s.nodes = nodesOf(rig), cr = rig.crowd;
      for (let i = 0; i < cr.mats.length; i++) { const u = cr.mats[i].uniforms; u.uTint.value.copy(cr.t0[i]); u.uGlow.value = cr.g0[i]; }   // a burnt or frozen one flies in the colours of the baked body
      for (let j = 0; j < NJ; j++) s.ang[j] = JC[j] === 0 ? nodes[JN[j]].rotation.x : nodes[JN[j]].rotation.z;
      poseZombie(rig, 1.3, 2, .35);   // the corpse pose: the rest of every joint, and what the baked body is made in
      for (let n = 0; n < NN; n++) { const r = nodes[n].rotation; s.restAll[n * 3] = r.x; s.restAll[n * 3 + 1] = r.y; s.restAll[n * 3 + 2] = r.z; }
      for (let j = 0; j < NJ; j++) { s.rest[j] = JC[j] === 0 ? nodes[JN[j]].rotation.x : nodes[JN[j]].rotation.z; s.vel[j] = sgn() * rnd() * KICK[j] * (.5 + 1.2 * ff); }
      const size = ZK_SIZE[o.kind] || 1, hc = .5 * 1.8 * size;
      s.c = c; s.rig = rig; s.kind = o.kind; s.ff = ff; s.slow = o.slow || 1; s.hc = hc; s.lift = o.lift; s.y0 = o.y0; s.t = 0; s.impacts = 0;
      // the hop: how long the body is in the air, with its bounces, decides how long the flight lasts
      s.hv = (1.6 + 5.4 * ff) * (o.kind === 3 ? .6 : 1); s.hop = 0; let tair = 2 * s.hv / G, v2 = s.hv * REST; while (v2 > 1.4) { tair += 2 * v2 / G; v2 *= REST; }
      s.T = Math.max(.78, tair + .32); const tt = Math.max(.34, tair * .8);
      const flips = ff > .85 ? 1 : ff > .6 && rnd() < .4 ? 1 : 0, dirS = sgn();
      s.P = 0; s.Pf = HALF_PI + flips * TAU; s.Pv = 1.2 + 3 * ff; s.zP = flips ? .85 : .6; s.wP = (flips ? 6 : 3.93) / (flips ? Math.max(.5, tair * .95) : tt);
      s.Y = o.yaw0; s.Yf = o.yaw0 + angDiff(o.yaw0, o.phi + Math.PI) + (ff > .7 && rnd() < .6 ? dirS * TAU : 0);   // a hard hit spins the body about the vertical too: that is the turn the top-down camera can read s.Yv = sgn() * rnd() * 3 * ff; s.zY = .9; s.wY = 7.5 / Math.max(.5, tair);
      s.S = 0; s.Sf = ff > .75 && rnd() < .5 ? dirS * TAU : 0; s.Sv = sgn() * rnd() * 1.6 * ff; s.zS = .8; s.wS = 4.2 / Math.max(.45, tair);
      // where the centre of mass starts (over the feet) and ends (over the middle of the lying body)
      s.cx0 = o.x0; s.cz0 = o.z0; s.cx1 = o.fx + Math.sin(o.phi) * hc; s.cz1 = o.fz + Math.cos(o.phi) * hc;
      _qa.setFromAxisAngle(AY, o.phi + Math.PI); _qb.setFromAxisAngle(AX, -HALF_PI); s.qf.copy(_qa).multiply(_qb);
      s.on = true; used++; c.rag = si; c.flew = true; pose(s, 0); return true;
    },
    // advance every flight by dt; `done(c, rig)` is called for each body that has landed (its pose is the baked one by then)
    step(dt, done) {
      if (used === 0) return;
      for (let i = 0; i < max; i++) {
        const s = slots[i]; if (!s.on) continue; let rem = dt * s.slow;
        while (rem > 1e-6 && s.t < s.T) { const h = Math.min(STEP, rem, s.T - s.t); advance(s, h); s.t += h; rem -= h; }
        if (s.t >= s.T - 1e-6) { pose(s, s.T); poseZombie(s.rig, 1.3, 2, .35); const c = s.c, rig = s.rig; s.on = false; used--; s.c = null; s.rig = null; done(c, rig); continue; }
        pose(s, s.t); crowd.add(s.rig); if (shadow) shadow(s.cx, s.cz, s.shRot, s.shLen, s.hopNow);
      }
    },
    clear(freeRig) { for (let i = 0; i < max; i++) { const s = slots[i]; if (!s.on) continue; s.on = false; s.c.rag = -1; if (freeRig) freeRig(s.rig); s.c = null; s.rig = null; } used = 0; },
  };
}
