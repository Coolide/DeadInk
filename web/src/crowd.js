// The live dead, drawn as a crowd. Every zombie still has its rig (groups that `poseZombie` turns, so the posing code and the hooks of the other packages do not change),
// but the meshes of a rig are not drawn one by one: each joint's matrix goes into a row of a float texture, and one instanced draw per material group (about six per look) draws
// every zombie of that look, the vertex shader skinning each vertex with its joint's matrix. 100 zombies went from ~1800 draw calls per pass to ~100.
// What a rig keeps for the others: `z.g` and the joint groups, and hidden meshes with the rig's own materials. Tint a zombie by changing `uTint` / `uGlow` of those materials, as before:
// every frame the crowd reads them back (relative to what they were) and passes them to the shader per instance. The zombie under the aim is drawn as a plain rig (the red outline needs real meshes).
import { THREE } from '../kit/ps2.js';
import { protoOf, jointsOf } from './bake.js';

const NB = 20, ROWS = 128, W = NB * 4;   // joints per rig, rows (zombies) in the matrix texture, texels per row
const SKIN_DECL = 'varying float vD; varying float vG; attribute float bone; attribute vec4 iTint; attribute float iRow; uniform highp sampler2D uBones;';
const SKIN = `{ int bi = int(bone + .5); ivec2 tc = ivec2(bi * 4, int(iRow + .5)); mat4 B = mat4(texelFetch(uBones, tc, 0), texelFetch(uBones, tc + ivec2(1, 0), 0), texelFetch(uBones, tc + ivec2(2, 0), 0), texelFetch(uBones, tc + ivec2(3, 0), 0)); p = B * p; n = mat3(B) * n; }`;
// the kit's material, with the instancing block swapped for skinning, a per-instance tint on the colour and a per-instance self-light
function patch(m) {
  const v0 = m.vertexShader, f0 = m.fragmentShader, blk = /#ifdef USE_INSTANCING\s+p = instanceMatrix \* p; n = mat3\(instanceMatrix\) \* n;\s+#endif/;
  let v = v0.replace('varying float vD;', SKIN_DECL).replace(blk, SKIN).replace('vC = color * uTint;', 'vC = color * uTint * iTint.rgb; vG = iTint.a;'), f = f0.replace('varying float vD;', 'varying float vD; varying float vG;').replace('(vL + uGlow)', '(vL + uGlow + vG)');
  if (v.indexOf('iRow') < 0 || v.indexOf('iTint.rgb') < 0 || f.indexOf('+ vG') < 0 || v.indexOf('attribute float bone') < 0) throw new Error('the kit shader changed: crowd.js cannot patch it');
  m.vertexShader = v; m.fragmentShader = f; m.needsUpdate = true; return m;
}
export function createCrowd({ scene, stage }) {
  const data = new Float32Array(ROWS * W * 4), tex = new THREE.DataTexture(data, W, ROWS, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const uBones = { value: tex }, looks = new Map(), shared = new Map(), order = [], frustum = new THREE.Frustum(), _pm = new THREE.Matrix4(), _s = new THREE.Sphere(); let framed = false, used = 0, off = 0;
  const stats = { drawn: 0, culled: 0, looks: 0 }; let all = false, warm = 0;
  const show = (z) => { const on = !!(z.outline || z.forced); if (on === !!z.classic) return; z.classic = on; z.g.traverse((o) => { if (o.isMesh && !o.userData.hull) o.visible = on; }); if (on) scene.add(z.g); else z.g.removeFromParent(); };
  function lookOf(z) {   // one per kind and look: the skinned geometries and their materials, the zombies of this look this frame
    const proto = protoOf(z); if (!proto || proto.bones > NB) return null; let L = looks.get(proto.key); if (L) return L;
    const cap = ROWS, rows = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); rows.setUsage(THREE.DynamicDrawUsage);   // which row of the bone texture each instance reads
    const groups = proto.groups.map((g) => {
      const geo = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(g.skin.attributes)) geo.setAttribute(k, g.skin.attributes[k]); const tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); tint.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iTint', tint); geo.setAttribute('iRow', rows); geo.instanceCount = 0;
      // looks that share a texture and a self-light share a material, so the GPU state is set once for all of them
      let m = shared.get(g.key); if (!m) { m = patch(g.material()); m.uniforms.uBones = uBones; shared.set(g.key, m); }
      const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); return { mesh, geo, tint };
    });
    L = { proto, groups, rigs: [], rows }; looks.set(proto.key, L); order.push(L); stats.looks++; return L;
  }
  return {
    stats, texture: tex,
    // call once for a rig the first time it is used: takes it out of the scene (the crowd draws it) and notes which of its materials feeds which group
    adopt(z) {
      if (z.crowd !== undefined) return; z.crowd = null; const L = z.g && z.hips && !z.noCrowd ? lookOf(z) : null, plain = () => { z.g.traverse((o) => { if (o.isMesh && !o.userData.hull) o.visible = true; }); if (z.home && !z.g.parent) z.home.add(z.g); };
      if (!L) return plain();   // not a rig we can bake, or its maker set `z.noCrowd = true` (it wants to add its own meshes under z.g): it stays a plain rig in the scene
      const { bones, mats } = jointsOf(z, L.proto); if (bones.length > NB || mats.some((m) => !m)) return plain();
      // the joint groups from the root down to the last joint, parents first: the only nodes whose matrices the crowd needs each frame
      const chain = [], want = new Set(bones); for (const b of bones) for (let o = b; o; o = o.parent) want.add(o); z.g.traverse((o) => { if (want.has(o)) chain.push(o); });
      z.crowd = { look: L, bones, mats, chain, t0: mats.map((m) => m.uniforms.uTint.value.clone()), g0: mats.map((m) => m.uniforms.uGlow.value) };
    },
    // the aimed zombie is a plain rig in the scene while it wears the outline (and every zombie, when `forceClassic(true)`: used by tools/crowd-check.mjs to compare the two ways of drawing)
    classic(z, on) { if (!z.crowd) return; z.outline = on; show(z); },
    forceClassic(on) { all = !!on; },
    // once per frame per live zombie, after it is posed and the hooks have run
    add(z) {
      const c = z.crowd; if (!c) return; if (!!z.forced !== all) { z.forced = all; show(z); } if (z.classic) return;
      if (!framed) { framed = true; const cam = stage.cam; _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(_pm); }
      const p = z.g.position, r = 3.2 * Math.max(z.g.scale.y, 1); _s.center.set(p.x, 1, p.z); _s.radius = r; if (!frustum.intersectsSphere(_s)) { stats.culled++; return; }
      c.look.rigs.push(z);
    },
    // lay the rows out and hand the data to the GPU: once per frame, before rendering
    end() {
      let row = 0; stats.drawn = 0; stats.culledLast = stats.culled;
      for (const L of order) {
        const n = Math.min(L.rigs.length, ROWS - row), ra = L.rows.array; for (let k = 0; k < n; k++) ra[k] = row + k; if (n) L.rows.needsUpdate = true;
        for (let k = 0; k < n; k++) {
          const z = L.rigs[k], c = z.crowd, base = (row + k) * W * 4, ch = c.chain; for (let j = 0; j < ch.length; j++) { const o = ch[j]; o.updateMatrix(); if (o === z.g) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); }
          for (let j = 0; j < c.bones.length; j++) data.set(c.bones[j].matrixWorld.elements, base + j * 16);
          for (let gi = 0; gi < L.groups.length; gi++) { const u = c.mats[gi].uniforms, t = u.uTint.value, t0 = c.t0[gi], a = L.groups[gi].tint.array, q = k * 4; a[q] = t0.x > 1e-3 ? t.x / t0.x : 1; a[q + 1] = t0.y > 1e-3 ? t.y / t0.y : 1; a[q + 2] = t0.z > 1e-3 ? t.z / t0.z : 1; a[q + 3] = u.uGlow.value - c.g0[gi]; }
        }
        const m = warm > 0 ? Math.max(n, 1) : n; for (const G of L.groups) { G.geo.instanceCount = m; G.mesh.visible = m > 0; if (n) G.tint.needsUpdate = true; }
        L.rigs.length = 0; row += n; stats.drawn += n;
      }
      if (warm > 0) warm--; used = row; tex.needsUpdate = true; framed = false; stats.culled = 0;
    },
    // build every look now (behind the title screen) and draw each once: shader compile, geometry upload
    prewarm(rigs) { for (const z of rigs) this.adopt(z); warm = 2; },
    reset() { for (const L of order) { L.rigs.length = 0; for (const G of L.groups) { G.geo.instanceCount = 0; G.mesh.visible = false; } } },
  };
}
