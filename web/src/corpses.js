// The dead on the ground. A corpse is one instance of a baked mesh (bake.js), not a rig of 18 meshes: a hundred and sixty of them cost a handful of draw calls.
// What this fixes (measured in tools/artefacts.mjs and tools/stress.mjs):
//  - bodies lay with their feet where the zombie died and their head up to 2.6 m further on, through crates, cars, barriers and walls: now a body looks for a free spot (angle and slide) before it lands;
//  - every small body lay at exactly the same height (two heights in total), so overlapping ones z-fought: now each has its own height, and a body that cannot find a free spot lies on top of the ones it overlaps;
//  - the 45th body popped out of the world: now the oldest sinks into the ground over a second and leaves a stain;
//  - the cap was 44: now 160.
import { THREE } from '../kit/ps2.js';
import { protoOf } from './bake.js';
import { CB, CN, CS } from './layout.js';

export const CORPSE_MAX = 160, FADE_TIME = 1.2, BODY = 1.8;   // BODY: feet to head, metres
const CAP = CORPSE_MAX + 48, HALF_PI = Math.PI / 2, TAU = Math.PI * 2, ARENA = { x0: -19.6, z: 10.6 };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const smooth01 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// closest distance between two segments in the ground plane
function segDist(ax, az, bx, bz, cx, cz, dx, dz) {
  const ux = bx - ax, uz = bz - az, vx = dx - cx, vz = dz - cz, wx = ax - cx, wz = az - cz, a = ux * ux + uz * uz, b = ux * vx + uz * vz, c = vx * vx + vz * vz, d = ux * wx + uz * wz, e = vx * wx + vz * wz, D = a * c - b * b;
  let s = D < 1e-9 ? 0 : (b * e - c * d) / D, t; s = s < 0 ? 0 : s > 1 ? 1 : s; t = c < 1e-9 ? 0 : (b * s + e) / c; if (t < 0) { t = 0; s = a < 1e-9 ? 0 : Math.min(1, Math.max(0, -d / a)); } else if (t > 1) { t = 1; s = a < 1e-9 ? 0 : Math.min(1, Math.max(0, (b - d) / a)); }
  return Math.hypot(wx + s * ux - t * vx, wz + s * uz - t * vz);
}
export function createCorpseLayer({ scene, shadows, state, decals, freeRig, rr }) {
  let warm = 0; const shared = new Map(), sets = new Map(), list = [], active = [], stats = { made: 0, faded: 0, stacked: 0, moved: 0 }; let serial = 0;
  function setOf(rig) {
    const key = rig.kind + ':' + ((rig.variant | 0) % 6); let s = sets.get(key); if (s !== undefined) return s;
    const proto = protoOf(rig); if (!proto) { sets.set(key, null); return null; }
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 16), 16); attr.setUsage(THREE.DynamicDrawUsage);
    const meshes = proto.groups.map((g) => { let mt = shared.get(g.key); if (!mt) shared.set(g.key, mt = g.material()); const m = new THREE.InstancedMesh(g.corpse, mt, CAP); m.instanceMatrix = attr; m.count = 0; m.frustumCulled = false; scene.add(m); return m; });
    s = { key, attr, meshes, owners: [] }; sets.set(key, s); return s;
  }
  // can a point of a body lie here? props come from the sim's own table, so every package's props count
  function blocked(f, x, z) {
    if (x < ARENA.x0 || Math.abs(z) > ARENA.z || (Math.abs(z) > 3.8 && x > 19.7 && x < 21.5)) return true;
    for (let i = 0; i < CN; i++) { const o = CB + i * CS, hx = f[o + 2], hz = f[o + 3]; if (hx <= 0) continue; const dx = x - f[o], dz = z - f[o + 1];
      if (hz < 0) { if (dx * dx + dz * dz < (hx + .2) * (hx + .2)) return true; } else { const lx = dx * f[o + 5] - dz * f[o + 6], lz = dx * f[o + 6] + dz * f[o + 5]; if (Math.abs(lx) < hx + .2 && Math.abs(lz) < hz + .2) return true; } }
    return false;
  }
  // choose where and how the body lands: the way it was knocked if that is free, otherwise the nearest free angle, a shorter slide, or on top of what is there
  function place(x, z, dx, dz, sp) {
    const f = state(), l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, phi0 = Math.atan2(ux, uz) + rr(-.5, .5), slide0 = sp / 5; let best = null;
    for (const so of [1, .45, 0]) for (const ao of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const slide = slide0 * so, fx = x + ux * slide, fz = z + uz * slide, phi = phi0 + ao, bx = Math.sin(phi), bz = Math.cos(phi), hx = fx + bx * BODY, hz = fz + bz * BODY;
      let pen = Math.abs(ao) * .25 + (1 - so) * .3, layer = 0, over = 0;
      for (let k = 0; k <= 6; k++) if (blocked(f, fx + bx * BODY * k / 6, fz + bz * BODY * k / 6)) pen += 4;
      if (pen < 4) for (const c of list) { if (c.fade >= 0 || Math.abs(c.fx - fx) > 3.2 || Math.abs(c.fz - fz) > 3.2) continue; const d = segDist(fx, fz, hx, hz, c.fx, c.fz, c.hx, c.hz); if (d < .42) { pen += (.42 - d) * 6; if (d < .3) { over++; layer = Math.max(layer, c.layer + .14); } } }
      if (!best || pen < best.pen) best = { pen, fx, fz, phi, slide, layer: Math.min(.5, layer), over, hx, hz }; if (pen < .3) break;
    }
    return best;
  }
  function put(c) {   // write the instance matrix for the corpse's current state
    const s = c.set, u = c.fade < 0 ? 0 : c.fade, k = smooth01(c.t / .28), rem = c.slide * Math.exp(-5 * c.t), lift = (c.kind >= 2 ? .3 : .16) * k, sink = u * u * (3 - 2 * u);
    _e.set(-HALF_PI * k, c.phi + Math.PI, 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(c.fx - c.ux * rem, c.y0 + lift - sink * .08, c.fz - c.uz * rem), _q, _one);
    if (u > 0) { const e = _m.elements, sy = 1 - sink * .97; e[1] *= sy; e[5] *= sy; e[9] *= sy; }   // squashed flat, and sunk, by the end
    _m.toArray(s.attr.array, c.idx * 16); s.attr.needsUpdate = true;
  }
  function attach(c) { const s = c.set; c.idx = s.owners.length; s.owners.push(c); for (const m of s.meshes) m.count = s.owners.length; }
  function detach(c) { const s = c.set, last = s.owners.pop(); if (last !== c) { s.owners[c.idx] = last; last.idx = c.idx; put(last); } for (const m of s.meshes) m.count = s.owners.length; s.attr.needsUpdate = true; }
  return {
    list, stats, count: () => list.length, meshes: () => { const o = []; for (const s of sets.values()) if (s) o.push(...s.meshes); return o; },
    // build every set now and draw each once (empty rows), so the shader compiles and the buffers upload before the first kill
    prewarm(rigs) { for (const z of rigs) setOf(z); warm = 2; },
    // the rig `rig` died at (x, z), knocked along (dx, dz) at speed sp; the rig goes back to its pool at once
    add(rig, x, z, kind, dx, dz, sp) {
      const set = setOf(rig); if (!set) return false;
      const p = place(x, z, dx, dz, sp), l = Math.hypot(dx, dz) || 1;
      const c = { set, idx: 0, kind, fx: p.fx, fz: p.fz, phi: p.phi, hx: p.hx, hz: p.hz, slide: p.slide, ux: dx / l, uz: dz / l, layer: p.layer, y0: p.layer + (serial++ % 7) * .004, t: 0, fade: -1, drag: 0 };
      if (p.over) stats.stacked++; if (p.slide < sp / 5 - 1e-6) stats.moved++; stats.made++;
      attach(c); list.push(c); active.push(c); put(c); freeRig(rig); return true;
    },
    // oldest bodies sink and leave a stain; sliding and falling ones move
    update(dt) {
      if (warm > 0) { warm--; for (const s of sets.values()) if (s) for (const m of s.meshes) m.count = Math.max(1, s.owners.length); } else if (warm === 0) { warm = -1; for (const s of sets.values()) if (s) for (const m of s.meshes) m.count = s.owners.length; }
      let live = 0; for (const c of list) if (c.fade < 0) live++;
      for (let i = 0; live > CORPSE_MAX && i < list.length; i++) { const c = list[i]; if (c.fade >= 0) continue; c.fade = 0; live--; stats.faded++; if (!active.includes(c)) active.push(c); decals(c.fx + Math.sin(c.phi) * BODY * .5, c.fz + Math.cos(c.phi) * BODY * .5, rr(1.3, 1.9), rr(0, TAU), .85); }
      for (let i = active.length - 1; i >= 0; i--) {
        const c = active[i]; c.t += dt; c.drag += dt;
        if (c.t < .6 && c.drag > .07) { c.drag = 0; const rem = c.slide * Math.exp(-5 * c.t); decals(c.fx - c.ux * rem, c.fz - c.uz * rem, rr(.5, 1), rr(0, TAU), .8); }
        if (c.fade >= 0) { c.fade += dt / FADE_TIME; if (c.fade >= 1) { detach(c); list.splice(list.indexOf(c), 1); active.splice(i, 1); continue; } }
        else if (c.t > 1.2) { active.splice(i, 1); put(c); continue; }
        put(c);
      }
      for (const c of list) { const s = c.fade < 0 ? 1 : 1 - c.fade; shadows.body(c.fx + Math.sin(c.phi) * BODY * .5, c.fz + Math.cos(c.phi) * BODY * .5, c.phi, BODY * 1.1 * s, .85 * s); }
    },
    clear() { for (const c of list) detach(c); list.length = 0; active.length = 0; for (const s of sets.values()) if (s) { s.owners.length = 0; for (const m of s.meshes) m.count = 0; } },
  };
}
