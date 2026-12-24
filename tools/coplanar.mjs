// Static z-fight finder: no camera, no frames. It takes every triangle of every visible static mesh in world space, groups the ones that lie in (nearly) the same plane, and reports the pairs that overlap
// there: two surfaces closer than SEP metres with the same or the opposite normal fight for the depth buffer however the camera moves. The temporal detector (tools/flicker.mjs) shows what a pan does;
// this one names the pieces by position and size, so each can be fixed where it is built.
//  fight  : both write depth (opaque or alpha-cut) and are less than --sep apart (default 1.5 cm): a z-fight by construction.
//  near   : both write depth and are less than --near apart (default 4 cm): safe only while the snap keeps the planes true; listed with --near.
//  layer  : a blended layer (no depth write) less than 0.6 cm above an opaque surface and without a polygon offset: it can lose the depth test.
// A downward face lying on the floor (a box bottom, y = 0 under a floor at y = 0) is reported as `floor` (the floor's top and the box's bottom tie at the base line of every prop).
// Usage: node tools/coplanar.mjs [--sep 0.015] [--near 0.04] [--area 0.002] [--top 40] [--zone x0,x1] [--same] [--near] [--json]
import { boot } from './render-lib.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] ?? true); };
const SEP = +arg('sep', .015), NEAR = +arg('near', .04), AREA = +arg('area', .002), TOP = +arg('top', 40), ZR = String(arg('zone', '')).split(',').filter(Boolean).map(Number);
const B = await boot({ query: 'q=1&px=2' }); await B.calm(6); await B.page.waitForTimeout(800);
const res = await B.page.evaluate(({ SEP, NEAR, AREA }) => {
  const D = window.DEADINK, S = D.scene; S.updateMatrixWorld(true);
  const T = [], meshes = new Map();
  S.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return; for (let q = o; q; q = q.parent) if (!q.visible) return;
    const m = o.material; if (!m || !m.isShaderMaterial || m.depthTest === false) return; const g = o.geometry, P = g.attributes.position, I = g.index; if (!P) return;
    if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld); if (bb.max.distanceTo(bb.min) > 400) return;   // the sky
    const layer = m.depthWrite === false, e = o.matrixWorld.elements, n = (I ? I.count : P.count) / 3;
    meshes.set(o.id, { id: o.id, layer, off: !!m.polygonOffset, tris: n, batched: !!o.userData.batched, box: [bb.min, bb.max].map((v) => v.toArray().map((x) => +x.toFixed(1)).join(',')).join(' to '), ro: o.renderOrder });
    const w = (i) => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
    for (let t = 0; t < n; t++) {
      const a = w(I ? I.getX(t * 3) : t * 3), b = w(I ? I.getX(t * 3 + 1) : t * 3 + 1), c = w(I ? I.getX(t * 3 + 2) : t * 3 + 2);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(nx, ny, nz); if (l < 2e-6) continue;
      nx /= l; ny /= l; nz /= l; let f = 1; if (nx < -1e-4 || (Math.abs(nx) <= 1e-4 && (ny < -1e-4 || (Math.abs(ny) <= 1e-4 && nz < 0)))) { nx = -nx; ny = -ny; nz = -nz; f = -1; }
      T.push({ o: o.id, t, f, nx, ny, nz, d: nx * a[0] + ny * a[1] + nz * a[2], a, b, c, area: l / 2, layer, off: !!m.polygonOffset, cut: !!(m.defines && m.defines.CUT) });
    }
  });
  const key = (q) => Math.round(q.nx * 30) + ',' + Math.round(q.ny * 30) + ',' + Math.round(q.nz * 30), buckets = new Map(); for (const q of T) { const k = key(q); let b = buckets.get(k); if (!b) buckets.set(k, b = []); b.push(q); }
  // overlap area of two coplanar triangles: project along the dominant axis, clip one by the other (Sutherland-Hodgman)
  const proj = (q, ax) => [q.a, q.b, q.c].map((p) => ax === 0 ? [p[1], p[2]] : ax === 1 ? [p[0], p[2]] : [p[0], p[1]]);
  const area2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s) / 2; };
  const clip = (S0, C) => { const cw = area2(C) && ((C[1][0] - C[0][0]) * (C[2][1] - C[0][1]) - (C[1][1] - C[0][1]) * (C[2][0] - C[0][0])) < 0; let out = S0;
    for (let i = 0; i < 3 && out.length; i++) { const a = C[i], b = C[(i + 1) % 3], inside = (p) => { const x = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); return cw ? x <= 0 : x >= 0; }, inp = out; out = [];
      for (let j = 0; j < inp.length; j++) { const p = inp[j], q = inp[(j + 1) % inp.length], ip = inside(p), iq = inside(q); const cut = () => { const d1 = [q[0] - p[0], q[1] - p[1]], d2 = [b[0] - a[0], b[1] - a[1]], den = d1[0] * d2[1] - d1[1] * d2[0]; const tt = den ? ((a[0] - p[0]) * d2[1] - (a[1] - p[1]) * d2[0]) / den : 0; return [p[0] + d1[0] * tt, p[1] + d1[1] * tt]; };
        if (ip) { out.push(p); if (!iq) out.push(cut()); } else if (iq) out.push(cut()); } } return out.length >= 3 ? area2(out) : 0; };
  const groups = new Map(); let pairs = 0;
  for (const b of buckets.values()) {
    b.sort((p, q) => p.d - q.d);
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length && b[j].d - b[i].d < NEAR; j++) {
      const p = b[i], q = b[j]; if (p.o === q.o && p.t === q.t) continue; const sep = q.d - p.d;
      if (p.layer && q.layer) continue;
      const lo = [Math.min(p.a[0], p.b[0], p.c[0]), Math.min(p.a[1], p.b[1], p.c[1]), Math.min(p.a[2], p.b[2], p.c[2])], hi = [Math.max(p.a[0], p.b[0], p.c[0]), Math.max(p.a[1], p.b[1], p.c[1]), Math.max(p.a[2], p.b[2], p.c[2])];
      const lo2 = [Math.min(q.a[0], q.b[0], q.c[0]), Math.min(q.a[1], q.b[1], q.c[1]), Math.min(q.a[2], q.b[2], q.c[2])], hi2 = [Math.max(q.a[0], q.b[0], q.c[0]), Math.max(q.a[1], q.b[1], q.c[1]), Math.max(q.a[2], q.b[2], q.c[2])];
      if ([0, 1, 2].some((k) => lo[k] > hi2[k] + NEAR || lo2[k] > hi[k] + NEAR)) continue;
      const ax = Math.abs(p.nx) > Math.abs(p.ny) ? (Math.abs(p.nx) > Math.abs(p.nz) ? 0 : 2) : (Math.abs(p.ny) > Math.abs(p.nz) ? 1 : 2), ar = clip(proj(p, ax), proj(q, ax)); if (ar < AREA) continue;
      // which kind: a blended layer over an opaque surface (needs a polygon offset or a gap); two depth writers; or a bottom face lying on the floor
      let kind; const lay = p.layer ? p : q.layer ? q : null, solid = p.layer ? q : p;
      if (lay) { const above = (lay === q) ? sep : -sep; if (lay.off || (above > .006 && ((lay.ny > 0 ? 1 : -1) * lay.f > 0))) continue; if (sep >= .006) continue; kind = 'layer'; }
      else if (sep < SEP) kind = (Math.abs(p.ny) > .99 && Math.abs(p.d) < .03 && p.f !== q.f) ? 'floor' : 'fight'; else kind = 'near';
      pairs++; const A = p.o < q.o ? p : q, Bq = A === p ? q : p, cx = (A.a[0] + A.b[0] + A.c[0]) / 3, cz = (A.a[2] + A.b[2] + A.c[2]) / 3, cy = (A.a[1] + A.b[1] + A.c[1]) / 3;
      const gk = kind + '|' + A.o + '|' + Bq.o + '|' + Math.floor(cx / 3) + '|' + Math.floor(cz / 3) + '|' + (cy > 1.5 ? 'hi' : 'lo'); let g = groups.get(gk);
      if (!g) groups.set(gk, g = { kind, a: A.o, b: Bq.o, area: 0, n: 0, sepMin: 9, sepMax: 0, x: [9e9, -9e9], y: [9e9, -9e9], z: [9e9, -9e9], nrm: [A.nx, A.ny, A.nz].map((v) => +v.toFixed(2)), same: A.f === Bq.f });
      g.area += ar; g.n++; g.sepMin = Math.min(g.sepMin, sep); g.sepMax = Math.max(g.sepMax, sep); for (const [k, ix] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const vs = [A.a[k], A.b[k], A.c[k], Bq.a[k], Bq.b[k], Bq.c[k]]; g[ix][0] = Math.min(g[ix][0], ...vs); g[ix][1] = Math.max(g[ix][1], ...vs); }
    }
  }
  const list = [...groups.values()].sort((p, q) => (p.kind === 'near') - (q.kind === 'near') || q.area - p.area);
  return { tris: T.length, meshes: meshes.size, pairs, desc: Object.fromEntries([...meshes]), groups: list };
}, { SEP, NEAR, AREA });
const inZone = (g) => !ZR.length || (g.x[1] >= ZR[0] && g.x[0] <= ZR[1]);
const show = res.groups.filter(inZone).filter((g) => g.kind !== 'near' || process.argv.includes('--near')).filter((g) => !process.argv.includes('--same') || g.same);   // --same: only surfaces that face the same way (two visible faces on one plane); opposite ones are a box bottom on a box top, hidden between the two
if (process.argv.includes('--json')) console.log(JSON.stringify(show.slice(0, TOP)));
else {
  console.log(`${res.tris} triangles in ${res.meshes} static meshes; ${res.pairs} overlapping pairs under ${NEAR * 100} cm in ${res.groups.length} groups`);
  const sum = {}; for (const g of res.groups.filter(inZone)) sum[g.kind] = (sum[g.kind] || 0) + g.area; console.log('overlap area by kind (m2):', Object.entries(sum).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
  const d = (id) => { const m = res.desc[id]; return m ? `#${id}${m.batched ? ' batched' : ''}${m.layer ? ' layer' : ''} ${m.tris}t` : '#' + id; };
  for (const g of show.slice(0, TOP)) console.log(`${g.kind.padEnd(6)} ${g.area.toFixed(3).padStart(7)} m2 x${String(g.n).padStart(3)}  sep ${(g.sepMin * 100).toFixed(1)}..${(g.sepMax * 100).toFixed(1)} cm  n ${g.nrm.join(',')}${g.same ? '' : ' opposite'}  x ${g.x.map((v) => v.toFixed(1)).join('..')} y ${g.y.map((v) => v.toFixed(2)).join('..')} z ${g.z.map((v) => v.toFixed(1)).join('..')}   ${d(g.a)} / ${d(g.b)}`);
}
console.log(B.log.length ? 'LOG:\n  ' + B.log.join('\n  ') : 'no console errors');
await B.done(0);
