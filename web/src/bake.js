// Bakes a zombie built by `person()` (many small meshes, one material each) into a few merged geometries, one per material group.
// A group is a set of parts that look the same to the shader: same texture, same self-light, same chrome. Their vertex colours get the part's tint multiplied in.
// Two bakes come out of one rig:
//  - corpse: the rig in its corpse pose, all vertices in the zombie's root space (standing, feet at the origin). `corpses.js` lays instances of it on the ground.
//  - skin:   every vertex in the space of the joint (group) that moves it, with a `bone` attribute: the live crowd (`crowd.js`) turns joints into matrices.
import { THREE, mat } from '../kit/ps2.js';
import { poseZombie } from './actors.js';

const protos = new Map(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();
export const VARIANTS = 6;   // actors.js picks the shirt from v % 3 and the face from v % 2, so v % 6 covers every look
const SKIP = new Set(['hull']);
// parts that share a key are drawn by one mesh; the key is everything the shader treats differently
export const keyOf = (m) => { const u = m.uniforms; return [u.map.value ? u.map.value.uuid : 0, Math.round(u.uGlow.value * 50), Math.round(u.uEnvK.value * 20), u.uGlowM.value ? u.uGlowM.value.uuid : 0].join('|'); };
export function merge(parts, withBone) {
  let n = 0; for (const p of parts) n += p.geo.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), bone = withBone ? new Float32Array(n) : null, baked = parts[0].geo.attributes.bake ? new Float32Array(n * 3) : null; let o = 0;   // `bake`: light baked into the vertices (cars, buildings); it travels with the vertex
  for (const p of parts) {
    const g = p.geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, c = P.count; _n.getNormalMatrix(p.matrix); const t = p.tint;
    for (let i = 0; i < c; i++, o++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(p.matrix); pos[o * 3] = _v.x; pos[o * 3 + 1] = _v.y; pos[o * 3 + 2] = _v.z;
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); nor[o * 3] = _v.x; nor[o * 3 + 1] = _v.y; nor[o * 3 + 2] = _v.z;
      if (baked) { const B = g.attributes.bake; baked[o * 3] = B.getX(i); baked[o * 3 + 1] = B.getY(i); baked[o * 3 + 2] = B.getZ(i); } uv[o * 2] = U.getX(i); uv[o * 2 + 1] = U.getY(i); col[o * 3] = C.getX(i) * t.x; col[o * 3 + 1] = C.getY(i) * t.y; col[o * 3 + 2] = C.getZ(i) * t.z; if (bone) bone[o] = p.bone;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (bone) g.setAttribute('bone', new THREE.BufferAttribute(bone, 1)); if (baked) g.setAttribute('bake', new THREE.BufferAttribute(baked, 3)); return g;
}
// The prototype of a rig: material groups, each with its corpse geometry and the shader settings to draw it. Cached per kind and look. Returns null for a rig that is not built from plain kit meshes.
export function protoOf(rig) {
  if (rig.noCrowd) return null;   // a rig that asked to stay a plain rig (glowing additive parts): nothing to bake, and no warning
  const key = rig.kind + ':' + ((rig.variant | 0) % VARIANTS); let P = protos.get(key); if (P !== undefined) return P;
  P = null; try { P = bake(rig, key); } catch (e) { console.warn('bake failed for', key, e); } protos.set(key, P); return P;
}
function bake(rig, key) {
  if (!rig.hips || !rig.g) return null;
  const g = rig.g, sp = g.position.clone(), sr = g.rotation.clone(), ss = g.scale.clone(), parent = g.parent;
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1);
  poseZombie(rig, 1.3, 2, .35); g.updateMatrixWorld(true);
  const groups = new Map(), bones = [];
  g.traverse((o) => {
    if (!o.isMesh || o.userData.hull) return; const m = o.material; if (!m || !m.uniforms || !m.uniforms.map || m.transparent) throw new Error('unsupported part');
    const k = keyOf(m); let G = groups.get(k); if (!G) groups.set(k, G = { key: k, ref: m, parts: [], tint0: m.uniforms.uTint.value.clone() });
    if (!bones.includes(o.parent)) bones.push(o.parent);
    G.parts.push({ geo: o.geometry, matrix: o.matrixWorld.clone(), local: o.matrix.clone(), tint: m.uniforms.uTint.value.clone(), bone: o.parent });
  });
  const out = []; for (const G of [...groups.values()].sort((a, b) => (a.key < b.key ? -1 : 1))) {
    const u = G.ref.uniforms;
    out.push({ key: G.key, tint0: G.tint0, map: u.map.value, glow: u.uGlow.value, env: u.uEnvK.value, glowMap: u.uGlowM.value, corpse: merge(G.parts, false), skin: merge(G.parts.map((p) => ({ ...p, matrix: p.local, bone: bones.indexOf(p.bone) })), true),
      material() { return mat({ map: this.map, glow: this.glow, env: this.env, glowMap: this.glowMap || undefined }); } });
  }
  g.position.copy(sp); g.rotation.copy(sr); g.scale.copy(ss); g.updateMatrixWorld(true);
  return { key, groups: out, bones: bones.length };
}
// The joints of a rig that move meshes, in the order the baked `bone` attribute counts them (the same for every rig built from the same template), and for each material group of the prototype the rig's own material.
export function jointsOf(rig, proto) {
  const bones = [], mats = new Array(proto.groups.length).fill(null), keys = proto.groups.map((g) => g.key);
  rig.g.traverse((o) => { if (!o.isMesh || o.userData.hull) return; if (!bones.includes(o.parent)) bones.push(o.parent); const i = keys.indexOf(keyOf(o.material)); if (i >= 0 && !mats[i]) mats[i] = o.material; });
  return { bones, mats };
}
