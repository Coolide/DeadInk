// Static batching: props and cars that never move are built from hundreds of small meshes with a material each (a police car is a hundred of them). Once the world is built, the meshes under
// the roots you name are merged into one mesh per look (same texture, self-light, chrome), in world space with their tints baked into the vertex colours. Nothing moves in the picture; the draw calls
// and material changes of the static scene drop by an order of magnitude. Only call it for things that stay where they are.
import { THREE, mat } from '../kit/ps2.js';
import { merge, keyOf } from './bake.js';

// The underside of a box that stands on the floor lies exactly in the floor's plane (y = 0) and z-fights with it. Nobody sees it from above, but the wet ground's mirror pass looks up at it, so it is not
// dropped: every downward-facing triangle that lies flat on the floor (all corners between -1 and 3 cm) moves 2 cm into the ground instead, where the floor hides it.
const _sd = new THREE.Vector3(), _sa = new THREE.Vector3(), _sb = new THREE.Vector3(), _sc = new THREE.Vector3();
function sinkBottoms(g, M) {
  if (g.index || !g.attributes.position || g.attributes.position.count % 3) return g;
  const P = g.attributes.position, n = P.count / 3; let mark = null;
  for (let t = 0; t < n; t++) {
    _sa.fromBufferAttribute(P, t * 3).applyMatrix4(M); _sb.fromBufferAttribute(P, t * 3 + 1).applyMatrix4(M); _sc.fromBufferAttribute(P, t * 3 + 2).applyMatrix4(M);
    if (Math.max(_sa.y, _sb.y, _sc.y) > .03 || Math.min(_sa.y, _sb.y, _sc.y) < -.01) continue;
    const ny = (_sb.z - _sa.z) * (_sc.x - _sa.x) - (_sb.x - _sa.x) * (_sc.z - _sa.z), l = _sd.subVectors(_sb, _sa).cross(_sc.sub(_sa)).length() || 1;   // y of (b - a) x (c - a), normalised
    if (ny / l < -.9) (mark || (mark = [])).push(t);
  }
  if (!mark) return g;
  const out = g.clone(), Q = out.attributes.position, d = new THREE.Vector3(0, -.02, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(M.clone().invert()));
  for (const t of mark) for (let k = 0; k < 3; k++) Q.setXYZ(t * 3 + k, Q.getX(t * 3 + k) + d.x, Q.getY(t * 3 + k) + d.y, Q.getZ(t * 3 + k) + d.z);
  return out;
}
// The same for everything that is not batched (the yard and the foundry are big meshes of their own): box bottoms on the floor tied with the floor's top along the base line of every prop. Call it once, after the
// world is built and before anything moves. Meshes that batchStatic already made are skipped (they are sunk), so are skinned and instanced ones.
export function sinkFloorBottoms(scene) {
  scene.updateMatrixWorld(true); let n = 0;
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.userData.batched || !o.material || !o.material.uniforms || !o.material.uniforms.map || o.material.transparent || o.geometry.index) return;
    const g = sinkBottoms(o.geometry, o.matrixWorld); if (g !== o.geometry) { o.geometry = g; n++; }
  });
  return n;
}
export function batchStatic(roots, scene) {
  const groups = new Map(); let before = 0, removed = [];
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.uniforms || !o.material.uniforms.map || o.material.transparent || (o.material.defines.BAKED && !o.geometry.attributes.bake)) return;
      let hidden = false; for (let p = o; p; p = p.parent) if (!p.visible) hidden = true; if (hidden) return;
      const m = o.material, k = keyOf(m) + '|' + (m.uniforms.uOp.value) + '|' + (m.uniforms.uNoFog.value) + '|' + m.side + '|' + m.vertexShader.length + '|' + (m.defines.BAKED ? 1 : 0); let G = groups.get(k); if (!G) groups.set(k, G = { ref: m, parts: [] });
      G.parts.push({ geo: sinkBottoms(o.geometry, o.matrixWorld), matrix: o.matrixWorld.clone(), tint: m.uniforms.uTint.value.clone(), bone: 0 }); before++; removed.push(o);
    });
  }
  for (const G of groups.values()) {
    const u = G.ref.uniforms, m = mat({ map: u.map.value, glow: u.uGlow.value, env: u.uEnvK.value, glowMap: u.uGlowM.value || undefined, opacity: u.uOp.value, nofog: u.uNoFog.value > .5, baked: !!G.ref.defines.BAKED });
    m.side = G.ref.side; const mesh = new THREE.Mesh(merge(G.parts, false), m); mesh.matrixAutoUpdate = false; mesh.userData.batched = true; scene.add(mesh);
  }
  for (const o of removed) { o.removeFromParent(); }
  return { meshesBefore: before, meshesAfter: groups.size };
}
