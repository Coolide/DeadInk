// Gate check: for each of the five gates, a shot from the player's camera with the gate shut and one with it open, and a scan of the scene for leftovers.
// A leftover is anything that stays above the walking lane after the gates are open and is not a part of a gate wall (the lane is |z| < 3.9, overhead is y > 2.4).
// Gates 1 and 3 are roadblocks (sunk and hidden), gate 2 is the shutter under the lintel, gates 4 and 5 are walls with doors (zones.js).
// Screenshots: shots/gt-<gate>-shut.png and gt-<gate>-open.png. Usage: node tools/gates.mjs
import { boot } from './render-lib.mjs';
import { GATE_X } from '../web/src/zonemap.js';
const T = await boot(); const { page, set, calm, kill, goto, shot, log } = T;
let fail = 0; const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fail++; };
// what the scene holds above the lane: buckets of 1 m along x with the triangle count and the lowest and highest y
const overhead = () => page.evaluate(() => {
  const D = window.DEADINK, S = D.scene; S.updateMatrixWorld(true); const buckets = new Map(), v = [0, 0, 0].map(() => ({ x: 0, y: 0, z: 0 }));
  // a solid prop with a collider (the printing press, a kiosk, a container) may stand taller than 2.4 m: it is not a leftover. A roof slab or a cap left behind has no collider.
  const f = D.state(), solids = []; for (let i = 0; i < 128; i++) { const o = 5712 + i * 7, hx = f[o + 2], hz = f[o + 3]; if (hx > 0) solids.push([f[o], f[o + 1], hx, hz < 0 ? hx : hz]); }
  const solid = (x, z) => solids.some(([cx, cz, hx, hz]) => Math.abs(x - cx) < hx + 1.6 && Math.abs(z - cz) < hz + 1.6);
  const hidden = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return true; return false; };
  S.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry || hidden(o) || !o.geometry.attributes.position) return;
    const g = o.geometry, P = g.attributes.position, I = g.index, n = (I ? I.count : P.count) / 3, e = o.matrixWorld.elements;
    for (let t = 0; t < n; t++) {
      let mn = 1e9, mx = -1e9, zs = 0, xs = 0, nz = 0;
      for (let k = 0; k < 3; k++) { const i = I ? I.getX(t * 3 + k) : t * 3 + k, px = P.getX(i), py = P.getY(i), pz = P.getZ(i); const y = e[1] * px + e[5] * py + e[9] * pz + e[13], z = e[2] * px + e[6] * py + e[10] * pz + e[14], x = e[0] * px + e[4] * py + e[8] * pz + e[12]; mn = Math.min(mn, y); mx = Math.max(mx, y); zs += z; xs += x; }
      zs /= 3; xs /= 3; if (solid(xs, zs)) continue; if (mn < 2.4 || mx > 12 || Math.abs(zs) > 3.9 || xs < -20 || xs > 102) continue;
      const key = Math.floor(xs); let b = buckets.get(key); if (!b) buckets.set(key, b = { x: key, n: 0, lo: 1e9, hi: -1e9 }); b.n++; b.lo = Math.min(b.lo, mn); b.hi = Math.max(b.hi, mx);
    }
  });
  return [...buckets.values()].sort((a, b) => a.x - b.x);
});
const closers = () => page.evaluate(() => {   // the roadblocks (groups with beacons) and the shutter (the quad at x 20.1)
  const out = { blocks: [], shut: null }; window.DEADINK.scene.traverse((o) => { if (o.userData && o.userData.beacons && o.isGroup) out.blocks.push({ x: +o.position.x.toFixed(1), y: +o.position.y.toFixed(2), visible: o.visible });
    if (o.isMesh && o.geometry && o.geometry.attributes.position && !o.userData.batched && o.geometry.attributes.position.count < 100) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (Math.abs(b.min.x - 20.1) < .01 && Math.abs(b.max.x - 20.1) < .01 && b.max.y > 3.8) out.shut = { y: +o.position.y.toFixed(2), visible: o.visible }; } });
  return out;
});
await calm(1); await kill();
const STOP = [-5.2, 17.4, 33.2, 46.0, 70.7], PAST = [1.2, 23.6, 39.2, 52.6, 77.2];
for (let k = 1; k <= 5; k++) {
  await calm(k); await kill(); await goto(STOP[k - 1], 0, 2600); await shot(`gt-${k}-shut.png`);
  await calm(k + 1); await goto(PAST[k - 1], 0, 2800); await shot(`gt-${k}-open.png`);
  const c = await closers();
  if (k === 1) { const b = c.blocks.find((q) => q.x === -2); check(b && !b.visible, 'gate 1 roadblock hidden after opening ' + JSON.stringify(b)); }
  if (k === 2) check(c.shut && !c.shut.visible, 'gate 2 shutter hidden after opening ' + JSON.stringify(c.shut));
  if (k === 3) { const b = c.blocks.find((q) => q.x === 36); check(b && !b.visible, 'gate 3 roadblock hidden after opening ' + JSON.stringify(b)); }
}
// everything open: what hangs over the lane? Only the gate walls may.
await calm(6); await goto(60, 0, 1200);
const hang = await overhead(), allowed = [[GATE_X[1] - 2.2, GATE_X[1] + 2.2]];   // zones 5 and 6 (x > 49) have their own roofs, gantries and warehouse; the walking street of zones 1 to 4 must be clear except for the gate 2 lintel
const stray = hang.filter((b) => b.x > -19 && b.x < GATE_X[3] - 2.2 && !allowed.some(([a, z]) => b.x + .5 >= a && b.x + .5 <= z));
console.log('overhead above the lane (x bucket, triangles, y range):', hang.map((b) => `${b.x}:${b.n}@${b.lo.toFixed(1)}-${b.hi.toFixed(1)}`).join('  '));
check(stray.length === 0, 'nothing but the gate 2 lintel hangs over the lane of zones 1 to 4 when every gate is open' + (stray.length ? ': ' + stray.map((b) => b.x).join(',') : ''));
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors'); if (log.length) fail++;
await T.done(fail ? 1 : 0);
