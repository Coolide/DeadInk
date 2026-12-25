// The dead on the ground. A corpse is one instance of a baked mesh (bake.js), not a rig of 18 meshes.
// Round 4 made them cheap to draw; round 5 makes them go away and makes them fly:
//  - LIFETIME: a body lies for BODY_LIFE seconds (a boss for BOSS_LIFE), then dissolves and sinks (FADE_TIME). A body that is farther than FAR_DIST from the hero, or off screen, goes in about
//    FAR_WAIT + FAR_FADE seconds. At most BODY_MAX live bodies: the oldest fade first. (Measured with tools/soak.mjs and tools/stress.mjs --hide corpses: 160 baked bodies cost 250 draw
//    calls and 300 000 triangles a frame, a fifth of the CPU time of the render section, and nothing was ever taken away.)
//  - DRAWING: bodies that are off screen are not drawn (the instance buffer is packed every frame with the visible ones, so a look with nothing to show has no draw call at all, where it had
//    an empty one in each of the two passes), and the fade is a dithered dissolve in the fragment shader (a 4x4 ordered pattern, like the console's own dither): the bodies stay opaque,
//    so there is no sorting and no popping.
//  - RAGDOLL: a body killed by a hit flies: ragdoll.js drives the rig (drawn by the crowd) along a ballistic path to the very spot and pose this file has chosen for the baked body, so the hand over is exact.
//    Over RAG_MAX at once (a crowd explosion) the rest use the old cheap fall.
// Where a body lands is still chosen here: it looks for a free spot (angle and slide, along a path that is free of props, walls and the closed gate) before it moves.
import { THREE } from '../kit/ps2.js';
import { protoOf } from './bake.js';
import { CB, CN, CS, H, XG } from './layout.js';
import { createRagdolls, RAG_MAX } from './ragdoll.js';
import { bigKind, canFly, ZK_LIFT } from './zkinds.js';
export const BODY_MAX = 40, BODY_LIFE = 10, BOSS_LIFE = 20, FAR_DIST = 16, FAR_WAIT = .35, FAR_FADE = .9, FADE_TIME = 1.5, BODY = 1.8;   // BODY: feet to head, metres
export const CORPSE_MAX = BODY_MAX;   // the name of round 4
const CAP = 160, HALF_PI = Math.PI / 2, TAU = Math.PI * 2, ARENA = { x0: -19.6, z: 10.6 };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _fr = new THREE.Frustum(), _pm = new THREE.Matrix4();
const smooth01 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// The kit's material, with a per-instance fade (`iFade`, 1 = solid, 0 = gone) turned into a dissolve: the pixel is dropped when the fade is under that pixel's value in a 4x4 Bayer pattern.
const FADE_FS = 'if (vFade < .999) { ivec2 qq = ivec2(mod(gl_FragCoord.xy, 4.)); float th = (BAYER[qq.x + qq.y * 4] + .5) / 16.; if (vFade <= th) discard; }';
function patchFade(m) {
  let v = m.vertexShader, f = m.fragmentShader;
  v = v.replace('varying float vD;', 'varying float vD; varying float vFade; attribute float iFade;').replace('vD = -v.z;', 'vD = -v.z; vFade = iFade;');
  f = f.replace('varying float vD;', 'varying float vD; varying float vFade; const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);').replace(/void main\(\)\s*\{/, 'void main(){ ' + FADE_FS + ' ');   // at the very start of main, so it still matches when the kit changes the first lines (round 5: the snap compensation of the uv)
  if (v.indexOf('iFade') < 0 || f.indexOf('BAYER') < 0 || f.indexOf('vFade <= th') < 0) throw new Error('the kit shader changed: corpses.js cannot patch it');
  m.vertexShader = v; m.fragmentShader = f; m.needsUpdate = true; return m;
}
// closest distance between two segments in the ground plane
function segDist(ax, az, bx, bz, cx, cz, dx, dz) {
  const ux = bx - ax, uz = bz - az, vx = dx - cx, vz = dz - cz, wx = ax - cx, wz = az - cz, a = ux * ux + uz * uz, b = ux * vx + uz * vz, c = vx * vx + vz * vz, d = ux * wx + uz * wz, e = vx * wx + vz * wz, D = a * c - b * b;
  let s = D < 1e-9 ? 0 : (b * e - c * d) / D, t; s = s < 0 ? 0 : s > 1 ? 1 : s; t = c < 1e-9 ? 0 : (b * s + e) / c; if (t < 0) { t = 0; s = a < 1e-9 ? 0 : Math.min(1, Math.max(0, -d / a)); } else if (t > 1) { t = 1; s = a < 1e-9 ? 0 : Math.min(1, Math.max(0, (b - d) / a)); }
  return Math.hypot(wx + s * ux - t * vx, wz + s * uz - t * vz);
}
export function createCorpseLayer({ scene, stage, shadows, state, decals, freeRig, rr, crowd, land }) {
  let warm = 0; const shared = new Map(), sets = new Map(), setList = [], list = [], stats = { made: 0, faded: 0, stacked: 0, moved: 0, far: 0, capped: 0, ragdolls: 0, ragSkipped: 0, drawn: 0, culled: 0, removed: 0, handErr: 0, handN: 0 }; let serial = 0, live = 0;
  if (stage && stage.cam) stage.cam.layers.enable(1);
  const rag = createRagdolls({ crowd, max: RAG_MAX, land: (c, x, z, sp) => { if (land) land(x, z, sp, c.kind); },
    shadow: (x, z, rot, len, hop) => { const k = 1 / (1 + hop * 1.3); shadows.body(x, z, rot, BODY * 1.1 * len * k, .85 * k); } });   // a flying body keeps its shadow on the ground, smaller and fainter the higher it is
  function setOf(rig) {
    const key = rig.kind + ':' + ((rig.variant | 0) % 6); let s = sets.get(key); if (s !== undefined) return s;
    const proto = protoOf(rig); if (!proto) { sets.set(key, null); return null; }
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 16), 16), fade = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1); attr.setUsage(THREE.DynamicDrawUsage); fade.setUsage(THREE.DynamicDrawUsage);
    const meshes = proto.groups.map((g) => { let mt = shared.get(g.key); if (!mt) shared.set(g.key, mt = patchFade(g.material())); g.corpse.setAttribute('iFade', fade); const m = new THREE.InstancedMesh(g.corpse, mt, CAP); m.instanceMatrix = attr; m.count = 0; m.visible = false; m.frustumCulled = false; m.layers.set(1); scene.add(m); return m; });   // layer 1: the main camera draws it, the mirror camera does not (a body lies a hand high: its reflection is a few pixels, and it was half of the corpse draw calls)
    s = { key, attr, fade, meshes, owners: [] }; sets.set(key, s); setList.push(s); return s;
  }
  // can a point of a body lie here? props come from the sim's own table, so every package's props count; so does the arena edge and the next closed gate
  function blocked(f, x, z) {
    if (x < ARENA.x0 || Math.abs(z) > ARENA.z || (Math.abs(z) > 3.8 && x > 19.7 && x < 21.5)) return true;
    const zn = f[H.ZONES] | 0; if (zn >= 1 && zn <= 5 && x > f[XG + zn - 1] - .9) return true;
    for (let i = 0; i < CN; i++) { const o = CB + i * CS, hx = f[o + 2], hz = f[o + 3]; if (hx <= 0) continue; const dx = x - f[o], dz = z - f[o + 1], R = (hz < 0 ? hx : Math.max(hx, hz) * 1.42) + .3; if (dx > R || dx < -R || dz > R || dz < -R) continue;   // far from it: skip (R bounds the turned box)
      if (hz < 0) { if (dx * dx + dz * dz < (hx + .2) * (hx + .2)) return true; } else { const lx = dx * f[o + 5] - dz * f[o + 6], lz = dx * f[o + 6] + dz * f[o + 5]; if (Math.abs(lx) < hx + .2 && Math.abs(lz) < hz + .2) return true; } }
    return false;
  }
  const pathFree = (f, x, z, fx, fz) => { const d = Math.hypot(fx - x, fz - z), n = Math.ceil(d / .4); for (let k = 1; k <= n; k++) if (blocked(f, x + (fx - x) * k / n, z + (fz - z) * k / n)) return false; return true; };
  const SLIDES = [1, .45, 0], FLY = [1, .78, .56, .36, .18, 0], ANGLES = [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];
  // choose where and how the body lands: the way it was knocked if that is free, otherwise the nearest free angle, a shorter slide, or on top of what is there. A thrown body (`fly`) also needs a free path.
  function place(x, z, dx, dz, slide0, fly) {
    const f = state(), l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, phi0 = Math.atan2(ux, uz) + rr(-.5, .5); let best = null; const slides = fly ? FLY : SLIDES;
    for (const so of slides) for (const ao of ANGLES) {
      const slide = slide0 * so, fx = x + ux * slide, fz = z + uz * slide, phi = phi0 + ao, bx = Math.sin(phi), bz = Math.cos(phi), hx = fx + bx * BODY, hz = fz + bz * BODY;
      let pen = Math.abs(ao) * .25 + (1 - so) * (fly ? .12 : .3), layer = 0, over = 0;
      for (let k = 0; k <= 6; k++) if (blocked(f, fx + bx * BODY * k / 6, fz + bz * BODY * k / 6)) pen += 4;
      if (pen < 4 && fly && slide > .5 && !pathFree(f, x, z, fx, fz)) pen += 4;
      if (pen < 4) for (const c of list) { if (c.fade >= 0 || Math.abs(c.fx - fx) > 3.2 || Math.abs(c.fz - fz) > 3.2) continue; const d = segDist(fx, fz, hx, hz, c.fx, c.fz, c.hx, c.hz); if (d < .42) { pen += (.42 - d) * 6; if (d < .3) { over++; layer = Math.max(layer, c.layer + .14); } } }
      if (!best || pen < best.pen) best = { pen, fx, fz, phi, slide, layer: Math.min(.5, layer), over, hx, hz }; if (pen < .3) break;
    }
    return best;
  }
  function put(c) {   // the instance matrix and fade of the body's current state, into the body's own buffer
    const u = c.fade < 0 ? 0 : c.fade, k = c.flew ? 1 : smooth01(c.t / .28), rem = c.flew ? 0 : c.slide * Math.exp(-5 * c.t), lift = ZK_LIFT[c.kind] * k, sink = u * u * (3 - 2 * u);
    _e.set(-HALF_PI * k, c.phi + Math.PI, 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(c.fx - c.ux * rem, c.y0 + lift - sink * (bigKind(c.kind) ? .5 : .3), c.fz - c.uz * rem), _q, _one);
    _m.toArray(c.m); c.fv = 1 - sink;
  }
  function attach(c) { const s = c.set; if (c.idx >= 0) return; c.idx = s.owners.length; s.owners.push(c); }
  function detach(c) { const s = c.set; if (!s || c.idx < 0) return; const last = s.owners.pop(); if (last !== c) { s.owners[c.idx] = last; last.idx = c.idx; } c.idx = -1; }
  function startFade(c, time) { if (c.fade >= 0 || c.rag >= 0) return; c.fade = 0; c.fadeTime = time; live--; stats.faded++; }
  function remove(c) { detach(c); const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); stats.removed++; }
  // a body has come to rest: the rig goes back to its pool and the baked mesh takes over, in the same pose, on the same spot
  function handover(c, rig) {
    c.rag = -1; attach(c); put(c); rig.g.updateMatrix(); const e = rig.g.matrix.elements; let err = 0; for (let i = 0; i < 16; i++) err = Math.max(err, Math.abs(e[i] - c.m[i]));   // how far the last ragdoll pose is from the baked one (it should be 0)
    stats.handErr = Math.max(stats.handErr, err); stats.handN++; freeRig(rig);
  }
  function view() {   // the camera's view of the ground, for the culling of what is not on screen (one frame old: it is set during the render)
    const cam = stage && stage.cam; if (!cam) return false; _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm); return true;
  }
  // the signed distance of the point (x, .3, z) to the nearest plane of the view: more than -r means a sphere of radius r around it can be seen
  function sight(x, z) { let d = 1e9; const P = _fr.planes; for (let i = 0; i < 6; i++) { const n = P[i].normal, v = n.x * x + n.y * .3 + n.z * z + P[i].constant; if (v < d) d = v; } return d; }
  return {
    list, stats, count: () => list.length, live: () => live, ragdolls: () => rag.active(), ragPositions: () => rag.positions(), meshes: () => { const o = []; for (const s of sets.values()) if (s) o.push(...s.meshes); return o; },
    // build every set now and draw each once (empty rows), so the shader compiles and the buffers upload before the first kill
    prewarm(rigs) { for (const z of rigs) setOf(z); warm = 2; },
    // the rig `rig` died at (x, z), knocked along (dx, dz) at speed sp; `hit` ({ f: force, slow: time scale, last }) asks for a ragdoll. Without a ragdoll the rig goes back to its pool at once.
    add(rig, x, z, kind, dx, dz, sp, hit) {
      const set = setOf(rig); if (!set) return false;
      const fly = !!hit && hit.f > 0 && rag.free() > 0 && canFly(kind), F = fly ? hit.f : 0, dist = fly ? rag.distance(F, kind) : sp / 5;
      const p = place(x, z, dx, dz, dist, fly), l = Math.hypot(dx, dz) || 1;
      const c = { set, idx: -1, kind, fx: p.fx, fz: p.fz, phi: p.phi, hx: p.hx, hz: p.hz, slide: p.slide, ux: dx / l, uz: dz / l, layer: p.layer, y0: p.layer + (serial++ % 7) * .004, t: 0, fade: -1, fadeTime: FADE_TIME, drag: 0, rag: -1, flew: false, far: 0, vis: 0, life: kind === 3 ? BOSS_LIFE : BODY_LIFE, fv: 1, m: new Float32Array(16), x0: x, z0: z };
      if (p.over) stats.stacked++; if (p.slide < dist - 1e-6) stats.moved++; stats.made++; live++;
      list.push(c);
      if (fly && rag.start(c, rig, { x0: x, z0: z, yaw0: rig.g.rotation.y, fx: p.fx, fz: p.fz, y0: c.y0, phi: p.phi, lift: ZK_LIFT[kind], f: F, kind, slow: hit.slow || 1, dx, dz })) { stats.ragdolls++; return true; }
      if (fly) stats.ragSkipped++;
      attach(c); put(c); freeRig(rig); return true;
    },
    // lifetimes, the cap, the fade; sliding and falling bodies move; ragdolls fly; then the visible bodies are packed into the instance buffers
    update(dt) {
      if (warm > 0) { warm--; for (let i = 0; i < setList.length; i++) for (const m of setList[i].meshes) { m.visible = true; m.count = 1; } return; }
      const seen = view(), f = state(), hx = f[H.PX], hz = f[H.PZ];
      rag.step(dt, handover);
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i]; c.t += dt;
        if (c.fade >= 0) { c.fade += dt / c.fadeTime; if (c.fade >= 1) { remove(c); continue; } put(c); continue; }
        if (c.rag >= 0) continue;
        if (!c.flew && c.t < 1.3) {   // the old fall: slides and tips over, and drags blood
          put(c); c.drag += dt; if (c.t < .6 && c.drag > .07) { c.drag = 0; const rem = c.slide * Math.exp(-5 * c.t); decals(c.fx - c.ux * rem, c.fz - c.uz * rem, rr(.5, 1), rr(0, TAU), .8); }
        }
        if (c.t > c.life) { startFade(c, FADE_TIME); put(c); continue; }
        // far from the hero, or off screen: it goes soon
        const cx = c.fx + Math.sin(c.phi) * BODY * .5, cz = c.fz + Math.cos(c.phi) * BODY * .5, d = Math.hypot(cx - hx, cz - hz), vis = seen ? sight(cx, cz) : 1; c.vis = vis;
        if (d > FAR_DIST || vis < -3.5) { c.far += dt; if (c.far > FAR_WAIT) { startFade(c, FAR_FADE); stats.far++; put(c); } } else c.far = 0;
      }
      for (let i = 0; live > BODY_MAX && i < list.length; i++) { const c = list[i]; if (c.fade >= 0 || c.rag >= 0) continue; startFade(c, FADE_TIME * .8); stats.capped++; put(c); decals(c.fx + Math.sin(c.phi) * BODY * .5, c.fz + Math.cos(c.phi) * BODY * .5, rr(1.0, 1.5), rr(0, TAU), .85, .55); }
      // pack: only what can be seen goes into the buffers, so a look with nothing on screen is not drawn at all
      let drawn = 0, culled = 0;
      for (let k = 0; k < setList.length; k++) {
        const s = setList[k]; let n = 0; const A = s.attr.array, Fv = s.fade.array, O = s.owners;
        for (let i = 0; i < O.length && n < CAP; i++) { const c = O[i]; if (seen && c.vis < -1.6) { culled++; continue; } A.set(c.m, n * 16); Fv[n] = c.fv; n++; }
        for (let j = 0; j < s.meshes.length; j++) { const m = s.meshes[j]; m.count = n; m.visible = n > 0; }
        if (n) { s.attr.clearUpdateRanges(); s.attr.addUpdateRange(0, n * 16); s.attr.needsUpdate = true; s.fade.clearUpdateRanges(); s.fade.addUpdateRange(0, n); s.fade.needsUpdate = true; } drawn += n;
      }
      stats.drawn = drawn; stats.culled = culled;
      for (let i = 0; i < list.length; i++) { const c = list[i]; if (c.rag >= 0 || (seen && c.vis < -1.6)) continue; const u = c.fade < 0 ? 1 : 1 - c.fade; shadows.body(c.fx + Math.sin(c.phi) * BODY * .5, c.fz + Math.cos(c.phi) * BODY * .5, c.phi, BODY * 1.1 * u, .85 * u); }
    },
    clear() { rag.clear(freeRig); for (const c of list) detach(c); list.length = 0; live = 0; for (const s of setList) { s.owners.length = 0; for (const m of s.meshes) { m.count = 0; m.visible = false; } } },
  };
}
