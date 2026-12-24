// Static batching: props and cars that never move are built from hundreds of small meshes with a material each (a police car is a hundred of them). Once the world is built, the meshes under
// the roots you name are merged into one mesh per look (same texture, self-light, chrome), in world space with their tints baked into the vertex colours. Nothing moves in the picture; the draw calls
// and material changes of the static scene drop by an order of magnitude. Only call it for things that stay where they are.
import { THREE, mat } from '../kit/ps2.js';
import { merge, keyOf } from './bake.js';

export function batchStatic(roots, scene) {
  const groups = new Map(); let before = 0, removed = [];
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.uniforms || !o.material.uniforms.map || o.material.transparent || (o.material.defines.BAKED && !o.geometry.attributes.bake)) return;
      let hidden = false; for (let p = o; p; p = p.parent) if (!p.visible) hidden = true; if (hidden) return;
      const m = o.material, k = keyOf(m) + '|' + (m.uniforms.uOp.value) + '|' + (m.uniforms.uNoFog.value) + '|' + m.side + '|' + m.vertexShader.length + '|' + (m.defines.BAKED ? 1 : 0); let G = groups.get(k); if (!G) groups.set(k, G = { ref: m, parts: [] });
      G.parts.push({ geo: o.geometry, matrix: o.matrixWorld.clone(), tint: m.uniforms.uTint.value.clone(), bone: 0 }); before++; removed.push(o);
    });
  }
  for (const G of groups.values()) {
    const u = G.ref.uniforms, m = mat({ map: u.map.value, glow: u.uGlow.value, env: u.uEnvK.value, glowMap: u.uGlowM.value || undefined, opacity: u.uOp.value, nofog: u.uNoFog.value > .5, baked: !!G.ref.defines.BAKED });
    m.side = G.ref.side; const mesh = new THREE.Mesh(merge(G.parts, false), m); mesh.matrixAutoUpdate = false; mesh.userData.batched = true; scene.add(mesh);
  }
  for (const o of removed) { o.removeFromParent(); }
  return { meshesBefore: before, meshesAfter: groups.size };
}
