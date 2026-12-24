// Temporal flicker detector: pixels that switch on and off between frames.
// Method. For every zone the hero is parked, the sim and the clock are frozen (the page's requestAnimationFrame hands the game one timestamp, so dt = 0), the render size is pinned at 800 x 450 (?px=2),
// the picture settles (the game keeps 10 percent of the last frame), then consecutive frames of the canvas are captured while only the camera moves, 0.1 pixel per frame, from 4 start points.
//  still : the camera does not move. Any pixel that changes is a time-varying artefact.
//  pan   : a pixel that jumps by more than T grey levels and jumps back within one frame (a spike A, B, A) is flicker. One-way steps (an edge or a texel boundary passing) are not counted.
// Every frame is also drawn again as an identity buffer (object id + vertex index of the triangle on top, through the kit's own snapping vertex shader), so each toggling pixel is told apart:
//  flips  : the surface on top changes and changes back. Named by kind: coincident (parallel and within 1.2 cm: nothing separates them), coplanar (within 12 cm, a z-fight), seam (two triangles of one
//           surface share an edge and trade pixels), silhouette (an outline hops), thin (a triangle under 0.01 m2 or 6 cm wide: sub-pixel geometry). The top mesh pairs are printed with their triangles.
//  swim   : the same surface changes colour (a texel boundary crossing, light, a half-transparent decal edge).
//  walk (--walk): the clock runs and the hero runs 3 m; only coincident pairs are counted (decals, thin things and outlines move honestly).
// It writes shots/fl-<zone>-<name>-heat.png (the frame dimmed; magenta = flip with a colour change, cyan = same-surface colour toggle, yellow = flips that look the same) and fl-<zone>-<name>.png.
// PASS/FAIL per zone: toggling <= --limit (default 2600, 0.72 percent of the pixels; the base kit gives 2800 to 4700, the fixed one 1700 to 2300), z-fights (coincident + coplanar) <= --fights (default 300;
// base 330 to 1020, fixed 100 to 210), nothing changes while still, no console errors.
// Usage: node tools/flicker.mjs [--zone 1,2,..] [--quick] [--offsets N] [--frames N] [--speed px] [--T grey] [--walk] [--json] [--crowd] [--swim] [--why] [--kit file]
//   --kit file : draw with another web/kit/ps2.js (git show r5/base:web/kit/ps2.js > /tmp/ps2.base.js gives the picture before the render fixes)
//   --ablate a,b : switch a mechanism off to see what it costs: snap, dither, mip, linear, wet, blood, near, nodecal, onlyground, gtex, gflat, gnoref, gnopud (ground shader variants)
//   --kind K --top N : list the top N mesh pairs of one kind    --probe id:vertex : describe a mesh and its triangle    --series : luminance of a few swim pixels frame by frame
// ?flicker in the game's URL paints the same flips on screen (web/src/flickerdbg.js).
// Round 5, render2 (second pass, merged tree):
//  identity pass : each layer is drawn the way the picture draws it (same depth write, same opaque / blended list and order). A blended layer's identity is its triangle and its depth test, not its alpha.
//                  So two blended layers (decals) never z-fight (when the one on top changes, a layer's edge moved: `silhouette`), and a blended layer over a surface 1.2 cm or more below it passes the depth
//                  test every time (its flip is an edge or alpha move, not depth). --idold draws everything opaque with depth writes (the first version), --idalpha cuts blended layers at alpha .12 again.
//  limits        : unchanged (2600 toggling, 300 z-fighting, 0 changing while still). --walk also prints the coincident count of the walk (not part of PASS).
//  --by [--bytop N]         the triangles the toggling pixels belong to, grouped by mesh and 1.5 m cell (swim = the same triangle changes colour, flip = the triangle on top changes)
//  --uv [--noids no]        for toggling pixels that keep their triangle: grey level, texel (x y) and mip level frame by frame around the spike (it showed that most swim is one-frame texel sparkle)
//  --crop x,y[,w,h,from,count,zoom]  contact sheet of consecutive frames around a pixel (shots/fl-crop-<zone>.png), 8 columns
//  --ablate notex,lodbias,nocomp,...  more ablations (see the code). `--kit file` draws with another web/kit/ps2.js (git show <rev>:web/kit/ps2.js > /tmp/x.js)
// tools/coplanar.mjs is the static twin: it finds surfaces lying in one plane without any camera.
import { boot } from './render-lib.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] ?? true); };
const only = String(arg('zone', '')).split(',').filter(Boolean).map(Number), NF = +arg('frames', 40), SPEED = +arg('speed', .1), QUICK = process.argv.includes('--quick'), CROWD = process.argv.includes('--crowd'), JSON_OUT = process.argv.includes('--json');
const T = +arg('T', 22);   // grey levels (of 255) a pixel must jump to count; the 15-bit dither alone moves a pixel by about 8
// the timestamp the game sees is frozen on demand (window.__fts)
const INIT = () => { const raf = window.requestAnimationFrame.bind(window); window.__fts = null; window.__lastTs = 0; window.requestAnimationFrame = (cb) => raf((ts) => { window.__lastTs = ts; cb(window.__fts == null ? ts : window.__fts); }); };
const KIT = arg('kit', null);   // --kit <file>: draw with another copy of web/kit/ps2.js (git show r5/base:web/kit/ps2.js > /tmp/ps2.base.js gives the picture before the fixes)
const B = await boot({ init: INIT, kit: KIT, query: 'q=1&px=2' });   // px=2 pins the render size at 800 x 450 (the game steps to bigger pixels on its own when frames are slow, which made later zones look 3 times worse)
const { page, set, kill, calm, goto, log } = B;
await page.evaluate(() => {
  const cv = document.getElementById('c'), c2 = document.createElement('canvas'), x2 = c2.getContext('2d', { willReadFrequently: true }), raf = window.requestAnimationFrame.bind(window), fl = window.__fl = { frames: [], rgb: null, W: cv.width, H: cv.height };
  const grab = () => { const W = cv.width, H = cv.height; if (c2.width !== W || c2.height !== H) { c2.width = W; c2.height = H; } x2.drawImage(cv, 0, 0); const d = x2.getImageData(0, 0, W, H).data, L = new Uint8Array(W * H); for (let i = 0, j = 0; i < L.length; i++, j += 4) L[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8; fl.W = W; fl.H = H; fl.rgb = d; if (fl.crop) { const [cx, cy, cw, ch] = fl.crop, o = new Uint8ClampedArray(cw * ch * 4); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const a = ((cy + y) * W + cx + x) * 4, b = (y * cw + x) * 4; o[b] = d[a]; o[b + 1] = d[a + 1]; o[b + 2] = d[a + 2]; o[b + 3] = 255; } fl.crops.push(o); } return L; };

  // ---- identity buffer: the same scene drawn again with every mesh painted with (object id, vertex index of the triangle) through the same snapping vertex shader, the same side, depth test and polygon offset.
  // A pixel whose identity goes A, B, A is a surface that wins the depth test on one frame and loses it on the next: a z-fight, however similar the two colours are.
  // the vertex shader is the kit's own snapPos (LIGHT starts with it), so the identity pass snaps exactly like the picture
  let IDV = '';
  const mkIDV = (LIGHT) => LIGHT + `uniform vec2 uUvO; uniform float uGround; varying vec2 vUv, vSD; flat varying float vVid;
    void main(){ vec4 p = vec4(position, 1.); vec3 n = normal;
    #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    vec4 w = modelMatrix * p; n = normalize(mat3(viewMatrix) * normalize(mat3(modelMatrix) * n)); if (uGround > 0.) n = normalize(mat3(viewMatrix) * vec3(0., 1., 0.)); vec4 v = viewMatrix * w; vUv = uv + uUvO; vSD = snapD(projectionMatrix * v); vVid = float(gl_VertexID); 
    #ifdef NONIDX
    vVid = floor(float(gl_VertexID) / 3.);
    #endif
    gl_Position = SNAPCALL; }`.replace('SNAPCALL', LIGHT.includes('vec3 v, vec3 n') ? 'snapPos(projectionMatrix * v, v.xyz, n)' : 'snapPos(projectionMatrix * v)');
    const IDF = `uniform sampler2D map; uniform float uId, uOp, uCut; varying vec2 vUv, vSD; flat varying float vVid;
    void main(){ if (uCut > 0. && texture2D(map, vUv).a * uOp < uCut) discard; float v = mod(vVid, 65536.); gl_FragColor = vec4(floor(uId / 256.), mod(uId, 256.), floor(v / 256.), mod(v, 256.)) / 255.; }`;
  // the texel a pixel samples: the same compensated uv as the kit's fragment shader, times the texture size, and the mip level the hardware would pick
  const IDU = `uniform sampler2D map; uniform float uCut, uOp; uniform vec2 uTS; varying vec2 vUv, vSD; flat varying float vVid;
    void main(){ vec2 uv = vUv + dFdx(vUv) * vSD.x + dFdy(vUv) * vSD.y; if (uCut > 0. && texture2D(map, vUv).a * uOp < uCut) discard; vec2 g = dFdx(vUv * uTS), h = dFdy(vUv * uTS); gl_FragColor = vec4(uv * uTS, log2(max(length(g), length(h))), vSD.x * 1000. + vSD.y); }`;
  const uvMats = new WeakMap(); const uvMat = (o) => { let m = uvMats.get(o); if (m) return m; const b = idMat(o); if (!b) { uvMats.set(o, null); return null; } const u = b.uniforms, img = u.map.value && u.map.value.image;
    m = new THREE.ShaderMaterial({ vertexShader: b.vertexShader, fragmentShader: IDU, uniforms: { uSnap: u.uSnap, uGround: u.uGround, uUvO: u.uUvO, map: u.map, uOp: u.uOp, uCut: u.uCut, uTS: { value: new THREE.Vector2(img ? img.width : 1, img ? img.height : 1) } }, side: b.side, depthTest: true, depthWrite: b.depthWrite, transparent: b.transparent, blending: THREE.NoBlending, defines: b.defines, polygonOffset: b.polygonOffset, polygonOffsetFactor: b.polygonOffsetFactor, polygonOffsetUnits: b.polygonOffsetUnits, depthFunc: b.depthFunc });
    uvMats.set(o, m); return m; };
  let uvRT = null, uvBuf = null;
  fl.uvGrab = (pts) => {   // pts: [[x, y]...] -> [[texel x, texel y, lod, hop]...] of the pixels (window pixels, y down)
    const D = window.DEADINK, st = D.stage, R = st.r, S = D.scene, W = fl.W, H = fl.H;
    if (!uvRT || uvRT.width !== W || uvRT.height !== H) { uvRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false }); uvBuf = new Float32Array(W * H * 4); }
    const swap = [], hide = [];
    S.traverse((o) => { if (!o.isMesh || !o.visible) return; if (o.isSkinnedMesh || o.isSprite) { hide.push(o); return; } const m = uvMat(o); if (!m) { hide.push(o); return; } swap.push([o, o.material]); o.material = m; });
    for (const o of hide) o.visible = false;
    const bg = S.background, fog = S.fog, cc = new THREE.Color(), ca = R.getClearAlpha(), keep = R.getRenderTarget(); R.getClearColor(cc); S.background = null; S.fog = null; R.setClearColor(0, 0);
    R.setRenderTarget(uvRT); R.render(S, st.cam); R.readRenderTargetPixels(uvRT, 0, 0, W, H, uvBuf); R.setRenderTarget(keep); R.setClearColor(cc, ca); S.background = bg; S.fog = fog;
    for (const [o, m] of swap) o.material = m; for (const o of hide) o.visible = true;
    return pts.map(([x, y]) => { const j = ((H - 1 - y) * W + x) * 4; return [uvBuf[j], uvBuf[j + 1], uvBuf[j + 2], uvBuf[j + 3]]; });
  };
  const idMats = new WeakMap(); let idRT = null, idBuf = null;
  // The identity pass draws each layer the way the picture does (same depth write, same opaque/blended list and order): blended decals (no depth write) are drawn in a fixed order, so the last one drawn is the one on top and two of them
  // on one plane do not fight. --idold draws everything opaque with depth writes (the first version of this pass, which reported those pairs as z-fights although the picture is steady).
  const idMat = (o) => {   // one per object (its own id), program shared by three.js
    let m = idMats.get(o); if (m) return m; const q = o.material, u = q.uniforms || {};
    if (!q.isShaderMaterial || !q.vertexShader || !/snapPos\(projectionMatrix \* v/.test(q.vertexShader) || q.depthTest === false) { idMats.set(o, null); return null; }
    const cut = q.defines && q.defines.CUT ? .5 : q.transparent && fl.idAlpha ? .12 : 0;   // a blended layer's identity is its triangle and its depth test, not its alpha: where the alpha edge of a decal moves is texture swim (colour), not a z-fight (--idalpha: the old alpha cut at .12)
    m = new THREE.ShaderMaterial({ vertexShader: IDV, fragmentShader: IDF, uniforms: { uSnap: u.uSnap, uGround: { value: /mat3\(viewMatrix\) \* vec3\(0\., 1\., 0\.\)/.test(q.vertexShader) ? 1 : 0 }, uUvO: u.uUvO || { value: new THREE.Vector2() }, map: u.map || { value: null }, uOp: u.uOp || { value: 1 }, uId: { value: o.id }, uCut: { value: u.map && u.map.value ? cut : 0 } },
      side: q.side, depthTest: true, depthWrite: fl.idOld ? true : q.depthWrite, transparent: fl.idOld ? false : q.transparent, blending: THREE.NoBlending, defines: o.geometry.index ? {} : { NONIDX: 1 }, polygonOffset: q.polygonOffset, polygonOffsetFactor: q.polygonOffsetFactor, polygonOffsetUnits: q.polygonOffsetUnits, depthFunc: q.depthFunc });
    idMats.set(o, m); return m;
  };
  let THREE = null; fl.idInit = async () => { THREE = await import('three'); const K = await import('/web/kit/ps2.js'); IDV = mkIDV(K.LIGHT); };
  fl.idGrab = () => {
    const D = window.DEADINK, st = D.stage, R = st.r, S = D.scene, W = fl.W, H = fl.H;
    if (!idRT || idRT.width !== W || idRT.height !== H) { idRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false }); idBuf = new Uint8Array(W * H * 4); }
    const swap = [], hide = [];
    S.traverse((o) => { if (!o.isMesh || !o.visible) return; if (o.isSkinnedMesh || o.isSprite) { hide.push(o); return; } const m = idMat(o); if (!m) { hide.push(o); return; } swap.push([o, o.material]); o.material = m; });
    for (const o of hide) o.visible = false;
    const bg = S.background, fog = S.fog, cc = new THREE.Color(), ca = R.getClearAlpha(), keep = R.getRenderTarget(); R.getClearColor(cc); S.background = null; S.fog = null; S.overrideMaterial = null; R.setClearColor(0, 0);
    R.setRenderTarget(idRT); R.render(S, st.cam); R.readRenderTargetPixels(idRT, 0, 0, W, H, idBuf); R.setRenderTarget(keep); R.setClearColor(cc, ca); S.background = bg; S.fog = fog;
    for (const [o, m] of swap) o.material = m; for (const o of hide) o.visible = true;
    const out = new Uint32Array(W * H); for (let y = 0; y < H; y++) { const sy = H - 1 - y; for (let x = 0; x < W; x++) { const j = (sy * W + x) * 4; out[y * W + x] = ((idBuf[j] << 24) | (idBuf[j + 1] << 16) | (idBuf[j + 2] << 8) | idBuf[j + 3]) >>> 0; } }
    return out;
  };
  fl.freeze = (on) => { window.__fts = on ? window.__lastTs : null; };
  // capture n frames; the camera (if given) starts at cam and moves by (dx, dz) metres per frame
  fl.run = (n, cam, dx, dz, dtMs = 0) => new Promise((res) => {
    fl.frames = []; fl.ids = []; fl.cams = []; fl.uvs = []; fl.crops = []; let i = 0; const D = window.DEADINK, put = (k) => { if (cam) D.camera({ pos: [cam.pos[0] + dx * k, cam.pos[1], cam.pos[2] + dz * k], look: [cam.look[0] + dx * k, cam.look[1], cam.look[2] + dz * k], fov: cam.fov }); };
    put(0); const cb = () => { if (dtMs && window.__fts != null) window.__fts += dtMs; fl.cams.push(window.DEADINK.stage.cam.position.x); fl.frames.push(grab()); if (fl.useIds) fl.ids.push(fl.idGrab()); if (fl.probe) fl.uvs.push(fl.uvGrab(fl.probe)); i++; if (i < n) { put(i); raf(cb); } else res(n); }; raf(cb);
  });
  fl.analyse = (T, tile = 16) => {
    const F = fl.frames, n = F.length, W = fl.W, H = fl.H, N = W * H, spikes = new Uint16Array(N), diffs = new Uint16Array(N);
    for (let t = 1; t < n; t++) { const a = F[t - 1], b = F[t]; for (let i = 0; i < N; i++) if (a[i] !== b[i]) diffs[i]++; }
    for (let t = 1; t < n - 1; t++) { const a = F[t - 1], b = F[t], c = F[t + 1]; for (let i = 0; i < N; i++) { const d1 = Math.abs(b[i] - a[i]), d2 = Math.abs(c[i] - b[i]); if (d1 > T && d2 > T && Math.abs(c[i] - a[i]) <= T / 2) spikes[i]++; } }
    // identity flips (A, B, A in the identity buffer): the surface on top changed and changed back
    const idf = new Uint16Array(N), pairs = new Map(); let flips = 0, vis = 0, swim = 0;
    if (fl.ids.length === n) for (let t = 1; t < n - 1; t++) { const a = fl.ids[t - 1], b = fl.ids[t], c = fl.ids[t + 1]; for (let i = 0; i < N; i++) if (a[i] === c[i] && b[i] !== a[i]) { idf[i]++; const k = (a[i] >>> 16) + '|' + (b[i] >>> 16) + (a[i] >>> 16 === b[i] >>> 16 ? '|self' : ''); let e = pairs.get(k); if (!e) pairs.set(k, e = { a: a[i] >>> 16, b: b[i] >>> 16, n: 0, vis: 0, px: i, va: a[i] & 65535, vb: b[i] & 65535 }); e.n++; if (spikes[i]) { e.vis++; e.px = i; e.va = a[i] & 65535; e.vb = b[i] & 65535; } } }
    const swimBy = new Map();
    for (let i = 0; i < N; i++) { if (idf[i]) flips++; if (spikes[i] && idf[i]) vis++; else if (spikes[i]) { swim++; if (fl.ids.length === n) { const o = fl.ids[(n / 2) | 0][i] >>> 16; swimBy.set(o, (swimBy.get(o) || 0) + 1); } } }
    fl.idf = idf; fl.diffs = diffs;
    let toggling = 0, events = 0, changing = 0; for (let i = 0; i < N; i++) { if (spikes[i]) { toggling++; events += spikes[i]; } if (diffs[i]) changing++; }
    const tw = Math.ceil(W / tile), th = Math.ceil(H / tile), tiles = new Uint32Array(tw * th), hot = new Int32Array(tw * th).fill(-1);
    for (let i = 0; i < N; i++) if (spikes[i]) { const x = i % W, y = (i / W) | 0, k = ((y / tile) | 0) * tw + ((x / tile) | 0); tiles[k] += spikes[i]; if (hot[k] < 0 || spikes[i] > spikes[hot[k]]) hot[k] = i; }
    const top = []; for (let k = 0; k < tiles.length; k++) if (tiles[k]) top.push({ tx: k % tw, ty: (k / tw) | 0, events: tiles[k], px: hot[k] % W, py: (hot[k] / W) | 0 });
    top.sort((p, q) => q.events - p.events);
    // heat map: the last frame dimmed, spikes magenta (2x, nearest)
    const hm = document.createElement('canvas'); hm.width = W * 2; hm.height = H * 2; const hx = hm.getContext('2d'), src = new ImageData(new Uint8ClampedArray(fl.rgb), W, H); const base = document.createElement('canvas'); base.width = W; base.height = H; const bx = base.getContext('2d'); bx.putImageData(src, 0, 0);
    hx.imageSmoothingEnabled = false; hx.drawImage(base, 0, 0, W * 2, H * 2); hx.fillStyle = 'rgba(0,0,0,.55)'; hx.fillRect(0, 0, W * 2, H * 2);
    for (let i = 0; i < N; i++) if (spikes[i] || idf[i]) { const a = Math.min(1, .45 + (spikes[i] + idf[i]) * .2); hx.fillStyle = spikes[i] && idf[i] ? `rgba(255,0,200,${a})` : spikes[i] ? `rgba(0,230,255,${a})` : `rgba(255,220,0,${a * .6})`; hx.fillRect((i % W) * 2, ((i / W) | 0) * 2, 2, 2); }   // magenta: the surface on top flips and the colour toggles; cyan: same surface, colour toggles (texture swim); yellow: flips but looks the same
    // --by: which triangles the toggling pixels belong to (the identity on top in the middle frame), grouped by mesh and 1.5 m cell of the triangle's centre
    fl.byData = null; if (fl.by && fl.ids.length === n) { const mid = fl.ids[(n / 2) | 0], m = new Map(); for (let i = 0; i < N; i++) if (spikes[i]) { const e = m.get(mid[i]) || [0, 0]; if (idf[i]) e[1]++; else e[0]++; m.set(mid[i], e); } fl.byData = [...m.entries()].sort((p, q) => q[1][0] + q[1][1] - p[1][0] - p[1][1]).slice(0, 500).map(([id, e]) => ({ obj: id >>> 16, vid: id & 65535, swim: e[0], flip: e[1] })); }
    fl.spikes = spikes; const swimTop = [...swimBy.entries()].sort((p, q) => q[1] - p[1]).slice(0, 6).map(([id, n]) => ({ id, n })); const pl = [...pairs.values()].sort((p, q) => q.vis - p.vis || q.n - p.n).slice(0, 60); return { W, H, frames: n, toggling, events, changing, flips, vis, swim, swimTop, pairs: pl, top: top.slice(0, 12), heat: hm.toDataURL('image/png') };
  };
  // what the ray through a pixel hits, nearest first (visible meshes only): two hits a few centimetres apart are a z-fight
  fl.rayAt = async (px, py, max = 4) => {
    const T3 = await import('three'), D = window.DEADINK, cam = D.stage.cam, rc = new T3.Raycaster(), W = fl.W, H = fl.H; cam.updateMatrixWorld(true);
    rc.setFromCamera(new T3.Vector2((px + .5) / W * 2 - 1, -((py + .5) / H * 2 - 1)), cam); const seen = [];
    const vis = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    const hits = rc.intersectObjects(D.scene.children, true).filter((h) => h.object.isMesh && h.object.geometry && vis(h.object)), out = [];
    for (const h of hits) { const o = h.object, m = o.material, g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
      out.push({ id: o.id, d: +h.distance.toFixed(3), at: h.point.toArray().map((v) => +v.toFixed(2)), mat: (m.type || '') + (m.transparent ? ' transparent' : '') + (m.depthWrite === false ? ' nodepthwrite' : '') + (m.polygonOffset ? ' offset' : ''), ro: o.renderOrder, inst: !!o.isInstancedMesh, batched: !!o.userData.batched, box: [bb.min, bb.max].map((v) => v.toArray().map((q) => +q.toFixed(1))).join(' to '), tris: ((g.index ? g.index.count : g.attributes.position.count) / 3) | 0 }); if (out.length >= max) break; }
    return out;
  };
  // attribute a sample of the toggling pixels to the mesh the ray hits first (and whether it is at ground level)
  fl.why = async (count = 300) => {
    const idx = []; for (let i = 0; i < fl.spikes.length; i++) if (fl.spikes[i]) idx.push(i); const pick = []; const stepi = Math.max(1, Math.floor(idx.length / count)); for (let k = 0; k < idx.length; k += stepi) pick.push(idx[k]);
    const groups = new Map(); for (const i of pick) { const h = await fl.rayAt(i % fl.W, (i / fl.W) | 0, 2); if (!h.length) { groups.set('none', (groups.get('none') || { n: 0 })); groups.get('none').n++; continue; }
      const a = h[0], y = a.at[1], lvl = y < .005 ? 'y0' : y < .08 ? 'decal' : y < 3 ? 'low' : 'high', key = `#${a.id} ${lvl}`; let g = groups.get(key); if (!g) groups.set(key, g = { n: 0, id: a.id, lvl, mat: a.mat, tris: a.tris, box: a.box, batched: a.batched, inst: a.inst, second: h[1] ? `#${h[1].id} d+${(h[1].d - a.d).toFixed(3)} y=${h[1].at[1]}` : '' }); g.n++; }
    return { sampled: pick.length, of: idx.length, groups: [...groups.values()].sort((p, q) => q.n - p.n).slice(0, 10) };
  };
  fl.byReport = (top = 14) => { const g = new Map(); let all = 0; for (const e of fl.byData || []) { const t = fl.tri(e.obj, e.vid); all += e.swim + e.flip; const cx = t ? (t.x[0] + t.x[1]) / 2 : 0, cz = t ? (t.z[0] + t.z[1]) / 2 : 0, cy = t ? Math.max(...t.y) : 0, key = e.obj + '|' + Math.floor(cx / 1.5) + '|' + Math.floor(cz / 1.5) + '|' + (cy > .3 ? 'hi' : 'lo');
      let r = g.get(key); if (!r) g.set(key, r = { obj: e.obj, x: +cx.toFixed(1), z: +cz.toFixed(1), y: +cy.toFixed(2), swim: 0, flip: 0, n: 0, area: 0, minArea: 9 }); r.swim += e.swim; r.flip += e.flip; r.n++; if (t) { r.area += t.area; r.minArea = Math.min(r.minArea, t.area); } }
    return { shown: all, groups: [...g.values()].sort((p, q) => q.swim + q.flip - p.swim - p.flip).slice(0, top).map((r) => ({ ...r, desc: fl.describe(r.obj) })) }; };
  fl.sheet = (from, count, zoom) => { const [cx, cy, cw, ch] = fl.crop, cv = document.createElement('canvas'), cols = Math.min(count, 8), rows = Math.ceil(count / cols); cv.width = cols * (cw * zoom + 4); cv.height = rows * (ch * zoom + 4); const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#f0f'; g.fillRect(0, 0, cv.width, cv.height);
    for (let k = 0; k < count && from + k < fl.crops.length; k++) { const t = document.createElement('canvas'); t.width = cw; t.height = ch; t.getContext('2d').putImageData(new ImageData(fl.crops[from + k], cw, ch), 0, 0); g.drawImage(t, (k % cols) * (cw * zoom + 4), ((k / cols) | 0) * (ch * zoom + 4), cw * zoom, ch * zoom); } return cv.toDataURL('image/png'); };
  fl.describe = (id) => { const D = window.DEADINK, o = D.scene.getObjectById(id); if (!o) return '#' + id + ' (gone)'; const g = o.geometry, m = o.material || {}; if (g && !g.boundingBox) g.computeBoundingBox(); const bb = g && g.boundingBox ? g.boundingBox.clone().applyMatrix4(o.matrixWorld) : null;
    return `#${id}${o.name ? ' ' + o.name : ''} ${o.isInstancedMesh ? 'instanced ' : ''}${o.userData.batched ? 'batched ' : ''}${m.transparent ? 'blend ' : ''}${m.depthWrite === false ? 'nodepthwrite ' : ''}${m.polygonOffset ? 'offset(' + m.polygonOffsetFactor + ',' + m.polygonOffsetUnits + ') ' : ''}ro=${o.renderOrder} ${g ? ((g.index ? g.index.count : g.attributes.position.count) / 3) | 0 : 0}tris ${bb ? [bb.min, bb.max].map((v) => v.toArray().map((q) => +q.toFixed(1)).join(',')).join(' to ') : ''}`; };
  // the triangle a vertex index (the last vertex of the triangle, GL's provoking vertex) belongs to, in world space: corners, normal, extent
  fl.tri = (id, vid) => { const o = window.DEADINK.scene.getObjectById(id); if (!o || !o.geometry) return null; const g = o.geometry, P = g.attributes.position, I = g.index, n = (I ? I.count : P.count) / 3, e = o.matrixWorld.elements;
    for (let t = 0; t < n; t++) { const ix = [0, 1, 2].map((k) => I ? I.getX(t * 3 + k) : t * 3 + k); if (((I ? ix[2] : t) & 65535) !== vid) continue; const c = ix.map((i) => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; });
      const u = [0, 1, 2].map((k) => c[1][k] - c[0][k]), v = [0, 1, 2].map((k) => c[2][k] - c[0][k]), nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...nn) || 1;
      return { c, y: c.map((q) => +q[1].toFixed(3)), x: [Math.min(...c.map((q) => q[0])), Math.max(...c.map((q) => q[0]))].map((q) => +q.toFixed(2)), z: [Math.min(...c.map((q) => q[2])), Math.max(...c.map((q) => q[2]))].map((q) => +q.toFixed(2)), ny: +(nn[1] / l).toFixed(2), area: +(l / 2).toFixed(3) }; } return null; };
  // luminance and identity of one pixel over the captured frames (what a toggling pixel does, frame by frame)
  fl.series = (px, py) => { const i = py * fl.W + px; return { lum: fl.frames.map((f) => f[i]).join(' '), id: fl.ids.length ? fl.ids.map((f) => (f[i] >>> 16) + ':' + (f[i] & 65535)).join(' ') : '' }; };
  // what kind of pair is this? seam: the two triangles share an edge (one surface, pixel ownership of the seam hops); coplanar: parallel, less than 0.12 m apart, not sharing an edge (a z-fight);
  // coincident: parallel and within 1.2 cm (nothing separates them, a z-fight by construction); silhouette: different planes (an outline hops by a pixel); thin: one of them is under 0.01 m2 or 6 cm wide (sub-pixel geometry)
  fl.classify = (id1, v1, id2, v2) => { const A = fl.tri(id1, v1), B = fl.tri(id2, v2); if (!A || !B) return 'unknown';
    // two blended layers (no depth write) are drawn in a fixed order, so they cannot z-fight: when the one on top changes, a layer's EDGE moved by a pixel (an outline hop), whatever their heights are
    { const S = window.DEADINK.scene, a = S.getObjectById(id1), b = S.getObjectById(id2); fl.layer = false; if (a && b && a.material && b.material) { const la = a.material.depthWrite === false, lb = b.material.depthWrite === false; if (la && lb) return 'silhouette'; fl.layer = la || lb; } }
    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); let shared = 0; for (const p of A.c) for (const q of B.c) if (d(p, q) < 2e-3) shared++;
    const nrm = (t) => { const [a, b, c] = t.c, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map((x) => x / l); };
    const na = nrm(A), nb = nrm(B), dot = Math.abs(na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2]), sep = Math.abs(na[0] * (B.c[0][0] - A.c[0][0]) + na[1] * (B.c[0][1] - A.c[0][1]) + na[2] * (B.c[0][2] - A.c[0][2]));
    const thin = (t) => { if (t.area < .01) return true; const e = [d(t.c[0], t.c[1]), d(t.c[1], t.c[2]), d(t.c[2], t.c[0])]; return 2 * t.area / Math.max(...e) < .06; };
    if (thin(A) || thin(B)) return 'thin'; if (shared >= 2) return 'seam'; if (dot > .99 && sep < .012) return 'coincident'; if (dot > .99 && sep < (fl.layer ? .012 : .12)) return 'coplanar'; return 'silhouette'; };   // a blended layer over a surface 1.2 cm or more below it passes the depth test every time (it is polygon-offset): when it flips, its edge or its alpha moved, not the depth
  fl.groundAt = (px, py, raw) => { const D = window.DEADINK, cam = D.stage.cam; const e = cam.matrixWorld.elements, p = cam.projectionMatrixInverse.elements; const nx = (px + .5) / fl.W * 2 - 1, ny = -((py + .5) / fl.H * 2 - 1); const v = [nx, ny, 1, 1]; const w = [0, 0, 0, 0]; for (let r = 0; r < 4; r++) w[r] = p[r] * v[0] + p[r + 4] * v[1] + p[r + 8] * v[2] + p[r + 12] * v[3]; const dir = [w[0] / w[3], w[1] / w[3], w[2] / w[3]]; const wd = [e[0] * dir[0] + e[4] * dir[1] + e[8] * dir[2], e[1] * dir[0] + e[5] * dir[1] + e[9] * dir[2], e[2] * dir[0] + e[6] * dir[1] + e[10] * dir[2]]; const o = [e[12], e[13], e[14]]; const t = -o[1] / wd[1]; return [o[0] + wd[0] * t, o[2] + wd[2] * t].map((v) => raw ? v : +v.toFixed(1)); };
});
await page.evaluate(async ([ids, old, by, alpha]) => { await window.__fl.idInit(); window.__fl.useIds = ids; window.__fl.idOld = old; window.__fl.by = by; window.__fl.idAlpha = old || alpha; }, [!process.argv.includes('--noids'), process.argv.includes('--idold'), process.argv.includes('--by'), process.argv.includes('--idalpha')]);
// ablations (--ablate snap,dither,ghost,blood,mip,linear,fog): switch one mechanism off and see how many pixels still toggle; this is how the causes were told apart
const ABL = String(arg('ablate', process.argv.includes('--nosnap') ? 'snap' : '')).split(',').filter(Boolean);
if (ABL.length) await page.evaluate((ABL) => {
  const D = window.DEADINK, S = D.scene, st = D.stage; const mats = new Set(), texs = new Set();
  S.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) { mats.add(m); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture) texs.add(u.value); } });
  if (ABL.includes('snap')) { for (const m of mats) if (m.uniforms && m.uniforms.uSnap) { m.uniforms.uSnap.value.set(1e5, 1e5); break; } }
  if (ABL.includes('dither')) st.post.uniforms.uQ.value = 0;
  if (ABL.includes('ghost')) st.look.ghost = 0;
  if (ABL.includes('mip')) for (const t of texs) { if (t.minFilter === 1004) { t.minFilter = 1003; t.needsUpdate = true; } }   // NearestMipmapNearest (1004) -> Nearest (1003)
  if (ABL.includes('linear')) for (const t of texs) if (t.magFilter === 1003) { t.magFilter = 1006; t.needsUpdate = true; }
  if (ABL.includes('near')) { st.cam.near = 4; st.cam.updateProjectionMatrix(); const f = st.cam.updateProjectionMatrix.bind(st.cam); }
  if (ABL.includes('cutbias')) for (const m of mats) if (m.defines && m.defines.CUT) { m.fragmentShader = m.fragmentShader.replace('texture2D(map, uv)', 'texture2D(map, uv, -1.5)'); m.needsUpdate = true; }
  if (ABL.includes('cutblend')) for (const m of mats) if (m.defines && m.defines.CUT && m.uniforms.map.value && m.uniforms.map.value.minFilter === 1004) { delete m.defines.CUT; m.transparent = true; m.depthWrite = false; m.needsUpdate = true; }
  if (ABL.includes('nocomp')) for (const m of mats) if (m.fragmentShader && m.fragmentShader.includes('dFdx(vUv) * vSD.x')) { m.fragmentShader = m.fragmentShader.replace('vec2 uv = vUv + dFdx(vUv) * vSD.x + dFdy(vUv) * vSD.y;', 'vec2 uv = vUv;'); m.needsUpdate = true; }   // texture lookups without the snap compensation
  if (ABL.includes('notex')) { const w = [...texs].find((t) => t.image && t.image.width === 4 && t.image.height === 4); if (w) for (const m of mats) if (m.uniforms && m.uniforms.map && !(m.uniforms.uWet)) m.uniforms.map.value = w; }   // every prop and decal without its painted texture (the 4 x 4 white one)
  if (ABL.includes('lodbias')) for (const m of mats) if (m.fragmentShader && m.fragmentShader.includes('texture2D(map, uv)')) { m.fragmentShader = m.fragmentShader.replace('texture2D(map, uv)', 'texture2D(map, uv, 1.)'); m.needsUpdate = true; }   // one mip level blurrier
  if (ABL.includes('wet')) for (const m of mats) if (m.uniforms && m.uniforms.uWet) m.uniforms.uWet.value = 0;
  if (ABL.includes('onlyground')) S.traverse((o) => { if (o.isMesh && !(o.material && o.material.uniforms && o.material.uniforms.uWet)) o.visible = false; });
  if (ABL.includes('nodecal')) S.traverse((o) => { if (o.isMesh && o.material && o.material.transparent) o.visible = false; });
  const FR = { gtex: ['c = c * (1. - .45 * k) * mix(1., .72, pud) + q / 7. * k;', 'c = texture2D(map, vW.xz / uM).rgb;'], gflat: ['c = c * (1. - .45 * k) * mix(1., .72, pud) + q / 7. * k;', 'c = vec3(.4);'], gnoref: ['+ q / 7. * k;', ';'], gnopud: ['* mix(1., .72, pud)', ''], gtex0: ['c = c * (1. - .45 * k) * mix(1., .72, pud) + q / 7. * k;', 'c = texture2D(map, vW.xz / uM, -16.).rgb;'], gtex1: ['c = c * (1. - .45 * k) * mix(1., .72, pud) + q / 7. * k;', 'c = texture2D(map, vW.xz / uM, 1.).rgb;'], gramp: ['c = c * (1. - .45 * k) * mix(1., .72, pud) + q / 7. * k;', 'c = vec3(fract(vW.x * 5.));'] };
  for (const a of ABL) if (FR[a]) for (const m of mats) if (m.uniforms && m.uniforms.uWet) { m.fragmentShader = m.fragmentShader.replace(FR[a][0], FR[a][1]); m.needsUpdate = true; }
  if (ABL.includes('blood')) for (const o of D.bloodMeshes || []) o.visible = false;
}, ABL);
await calm(6); await kill();
const ZONES = [[1, 'plaza', -8], [2, 'main', 8], [3, 'press', 28], [4, 'dock', 42], [5, 'yard', 62], [6, 'foundry', 88]].filter(([k]) => !only.length || only.includes(k)).filter(([k]) => !QUICK || [1, 2, 5].includes(k));
const results = [];
// the pan starts at several places (metres from where the player's camera is): how much toggles depends on how the vertices happen to sit on the pixel grid, so the mean over the starts is what is reported
const SHIFTS = [[0, 0], [.91, .47], [-1.73, .82], [2.37, -.61], [-.84, 1.29], [1.52, -1.13], [-2.6, -.4], [.33, 1.9]].slice(0, Math.max(1, +arg('offsets', 4)));
const sum = (a) => a.reduce((p, q) => p + q, 0), mean = (a) => Math.round(sum(a) / a.length);
for (const [k, name, x] of ZONES.flatMap((z) => Array(+arg('repeat', 1)).fill(z))) {
  await page.evaluate(() => window.DEADINK.camera(null)); await B.page.evaluate(() => window.__fl.freeze(false)); await calm(6); await kill();
  if (CROWD) await page.evaluate((x) => { const f = window.DEADINK.state(); for (let i = 0; i < 40; i++) f.set([1, i % 7 === 0 ? 2 : i % 5 === 0 ? 1 : 0, x - 4 - (i % 10) * .9, -2 + Math.floor(i / 10) * 1.3, 0, 0, [10, 10, 40, 400][i % 7 === 0 ? 2 : 0], 0, i, 1.5, .4, 0, 40, 0, 0, 1, 0, 0, 0, 0], 128 + i * 20); f[11] = 40; f[24] = 99999; f[9] = 1; }, x);
  await goto(x, +arg('hz', 0), 1500);
  // wait until the follow camera has arrived (it eases toward the hero), then read it: it becomes the fixed camera of the pans
  let last = null; for (let i = 0; i < 40; i++) { const p = await page.evaluate(() => window.DEADINK.stage.cam.position.toArray().join(',')); if (p === last) break; last = p; await page.waitForTimeout(250); }
  const cam = await page.evaluate(() => { const c = window.DEADINK.stage.cam, p = c.position, d = c.getWorldDirection(new (c.position.constructor)()); return { pos: [p.x, p.y, p.z], look: [p.x + d.x * (p.y / -d.y), 0, p.z + d.z * (p.y / -d.y)], fov: c.fov }; });
  if (process.argv.includes('--cams')) console.log('   snap/size', await page.evaluate(() => { let u = null; window.DEADINK.scene.traverse((o) => { if (!u && o.material && o.material.uniforms && o.material.uniforms.uSnap) u = o.material.uniforms.uSnap.value.toArray(); }); const st = window.DEADINK.stage; return JSON.stringify({ near: st.cam.near, far: st.cam.far, aspect: st.cam.aspect, zoom: st.cam.zoom, snap: u, w: st.w, h: st.h, canvas: [st.r.domElement.width, st.r.domElement.height], dpr: devicePixelRatio, autoClear: st.r.autoClear }); }));
  if (process.argv.includes('--cams')) console.log('   camera', JSON.stringify(cam.pos.map((v) => +v.toFixed(3))), 'look', JSON.stringify(cam.look.map((v) => +v.toFixed(3))), 'fov', cam.fov);
  await page.evaluate(() => window.__fl.freeze(true)); await page.waitForTimeout(100);
  // metres per frame that make SPEED pixels on the ground at the screen centre (about 0.043 m per pixel at 800 x 450)
  const mpp = await page.evaluate(() => { const a = window.__fl.groundAt(380, 225, true), b = window.__fl.groundAt(420, 225, true); return Math.hypot(a[0] - b[0], a[1] - b[1]) / 40; }), step = mpp * SPEED;
  if (process.argv.includes('--cams')) console.log('   groundAt', JSON.stringify(await page.evaluate(() => { const c = window.DEADINK.stage.cam; return { a: window.__fl.groundAt(380, 225, true), b: window.__fl.groundAt(420, 225, true), W: window.__fl.W, H: window.__fl.H, me: c.matrixWorld.elements.slice(0, 16).map((v) => +v.toFixed(2)), pi: c.projectionMatrixInverse.elements.map((v) => +v.toFixed(3)) }; })));
  if (process.argv.includes('--cams')) console.log('   metres per pixel at the centre', mpp.toFixed(5), 'step per frame', step.toFixed(5));
  await page.evaluate(([n, cam]) => window.__fl.run(n, cam, 0, 0), [60, cam]);   // the game keeps 10 percent of the last frame (ghost): let the picture settle first, or the decay is counted
  await page.evaluate(([n, cam]) => window.__fl.run(n, cam, 0, 0), [+arg('stillframes', 12), cam]); const still = await page.evaluate((T) => window.__fl.analyse(T), T);
  if (process.argv.includes('--firstdiff')) { const d = await page.evaluate(() => { const f = window.__fl, L = f.frames[0], prev = f.prevFirst; f.prevFirst = L.slice(); if (!prev) return null; const W = f.W, T = 40, tiles = new Map(); let n = 0, hist = [0, 0, 0, 0]; for (let i = 0; i < L.length; i++) { const e = Math.abs(prev[i] - L[i]); if (e) { n++; hist[e < 4 ? 0 : e < 12 ? 1 : e < 30 ? 2 : 3]++; const k = ((i / W / T) | 0) + ',' + (((i % W) / T) | 0); tiles.set(k, (tiles.get(k) || 0) + 1); } } return { n, hist, top: [...tiles.entries()].sort((p, q) => q[1] - p[1]).slice(0, 8) }; }); console.log('   first frame vs the previous pass:', JSON.stringify(d)); }
  if (still.changing > 0) { const w = await page.evaluate(() => { const f = window.__fl, W = f.W, T = 24, tiles = new Map(); for (let i = 0; i < f.diffs.length; i++) if (f.diffs[i]) { const k = ((i / W / T) | 0) + ',' + (((i % W) / T) | 0); let e = tiles.get(k); if (!e) tiles.set(k, e = { n: 0, i }); e.n++; } return [...tiles.entries()].sort((p, q) => q[1].n - p[1].n).slice(0, 4).map(([k, e]) => ({ k, n: e.n, x: e.i % W, y: (e.i / W) | 0 })); }); for (const t of w) { const hits = await page.evaluate(([x, y]) => window.__fl.rayAt(x, y, 2), [t.x, t.y]); console.log(`   still-changing tile ${t.k}: ${t.n} px, e.g. ${t.x},${t.y}: ` + hits.map((q) => `[#${q.id} ${q.mat} ${q.tris} tris ${q.box}]`).join(' ')); } }
  const per = [], classes = { seam: 0, coincident: 0, coplanar: 0, silhouette: 0, thin: 0, unknown: 0, rest: 0 }, pairMap = new Map(), swimMap = new Map(); let heat = null, hot = [];
  for (let o = 0; o < SHIFTS.length; o++) {
    const c2 = { pos: [cam.pos[0] + SHIFTS[o][0], cam.pos[1], cam.pos[2] + SHIFTS[o][1]], look: [cam.look[0] + SHIFTS[o][0], cam.look[1], cam.look[2] + SHIFTS[o][1]], fov: cam.fov };
    await page.evaluate(([n, cam, dx, dz]) => window.__fl.run(n, cam, dx, dz), [NF, c2, step * .8, step * .6]); const pan = await page.evaluate((T) => window.__fl.analyse(T), T);
    per.push({ tog: pan.toggling, flips: pan.flips, vis: pan.vis, swim: pan.swim, events: pan.events, W: pan.W, H: pan.H });
    let seen = 0; for (const q of pan.pairs) { const c = await page.evaluate(([a, va, b, vb]) => window.__fl.classify(a, va, b, vb), [q.a, q.va, q.b, q.vb]); classes[c] += q.vis; seen += q.vis; const key = q.a + '|' + q.b, e = pairMap.get(key); if (e) { e.vis += q.vis; e.n += q.n; } else pairMap.set(key, { ...q, cls: c }); } classes.rest += Math.max(0, pan.vis - seen);
    for (const q of pan.swimTop) swimMap.set(q.id, (swimMap.get(q.id) || 0) + q.n);
    if (o === 0) { heat = pan.heat; hot = []; for (const t of pan.top.slice(0, 6)) { const hits = await page.evaluate(([x, y]) => window.__fl.rayAt(x, y, 3), [t.px, t.py]); const ground = await page.evaluate(([x, y]) => window.__fl.groundAt(x, y), [t.px, t.py]); hot.push({ ...t, ground, hits }); }
      if (process.argv.includes('--why')) { const w = await page.evaluate(() => window.__fl.why(300)); console.log(`   why: ${w.sampled} of ${w.of} toggling pixels attributed:`); for (const g of w.groups) console.log(`     ${String(g.n).padStart(4)}  #${g.id} ${g.lvl}  ${g.mat}${g.batched ? ' batched' : ''}${g.inst ? ' instanced' : ''} ${g.tris} tris  ${g.box}  next: ${g.second}`); }
      if (arg('probe', '')) for (const t of String(arg('probe', '')).split(',')) { const [i, v] = t.split(':').map(Number); console.log('   probe ' + t + ': ' + await page.evaluate((i) => window.__fl.describe(i), i) + '  ' + JSON.stringify(await page.evaluate(([i, v]) => window.__fl.tri(i, v), [i, v]))); }
      if (process.argv.includes('--by')) { const w = await page.evaluate((n) => window.__fl.byReport(n), +arg('bytop', 14)); console.log(`   by mesh and place (start 0; ${w.shown} px of the ${per[0].tog} toggling listed; swim = same triangle changes colour, flip = the triangle on top changes):`); for (const r of w.groups) console.log(`     ${String(r.swim + r.flip).padStart(4)} (swim ${r.swim}, flip ${r.flip}) near ${r.x},${r.z} y ${r.y} ${r.n} tris, mean area ${(r.area / r.n).toFixed(3)}  ${r.desc}`); }
      if (arg('crop', '')) {   // --crop x,y[,w,h[,from,count,zoom]]: the same pan again, a strip of consecutive frames around a pixel (shots/fl-crop-<zone>.png): look at what a toggling place really does
        const q = String(arg('crop', '')).split(',').map(Number), cr = [Math.max(0, q[0] - ((q[2] || 24) >> 1)), Math.max(0, q[1] - ((q[3] || 16) >> 1)), q[2] || 24, q[3] || 16];
        await page.evaluate(([c]) => { window.__fl.crop = c; }, [cr]); await page.evaluate(([n, cam, dx, dz]) => window.__fl.run(n, cam, dx, dz), [NF, c2, step * .8, step * .6]);
        const png = await page.evaluate(([a, b, z]) => window.__fl.sheet(a, b, z), [q[4] || 0, q[5] || 16, q[6] || 6]); await page.evaluate(() => { window.__fl.crop = null; });
        writeFileSync(join(B.root, 'shots', `fl-crop-${k}.png`), Buffer.from(png.split(',')[1], 'base64'));
      }
      if (process.argv.includes('--uv')) {   // run the same pan again and, for toggling pixels whose triangle stays the same, log the frames around the spike: grey level, triangle, texel (x y), mip level
        const pick = await page.evaluate(() => { const f = window.__fl, sp = f.spikes, F = f.frames, W = f.W, out = [], n = F.length, T = 22; for (let i = 0; i < sp.length && out.length < +(window.__fl.uvN || 10); i += 53) if (sp[i] && !f.idf[i]) { for (let t = 1; t < n - 1; t++) { const a = F[t - 1][i], b = F[t][i], c = F[t + 1][i]; if (Math.abs(b - a) > T && Math.abs(c - b) > T && Math.abs(c - a) <= T / 2 && f.ids[t - 1][i] === f.ids[t + 1][i] && f.ids[t][i] === f.ids[t - 1][i]) { out.push([i % W, (i / W) | 0, t]); break; } } } return out; });
        await page.evaluate(([pts]) => { window.__fl.probe = pts.map((q) => [q[0], q[1]]); }, [pick]); await page.evaluate(([n, cam, dx, dz]) => window.__fl.run(n, cam, dx, dz), [NF, c2, step * .8, step * .6]);
        const log = await page.evaluate(([pts]) => { const f = window.__fl; return pts.map((p, k) => { const t = p[2], r = []; for (let u = Math.max(0, t - 3); u <= Math.min(f.frames.length - 1, t + 3); u++) r.push({ u, lum: f.frames[u][p[1] * f.W + p[0]], id: f.ids[u][p[1] * f.W + p[0]] >>> 16, tri: f.ids[u][p[1] * f.W + p[0]] & 65535, uv: f.uvs[u][k] }); return { p, r }; }); }, [pick]); await page.evaluate(() => { window.__fl.probe = null; });
        for (const q of log) { const o = q.r[0].id; console.log(`   uv probe px ${q.p[0]},${q.p[1]} spike at frame ${q.p[2]}: ${await page.evaluate((i) => window.__fl.describe(i), o)}\n     lum ${q.r.map((r) => r.lum).join(' ')}   tri ${q.r.map((r) => r.tri).join(' ')}\n     texel ${q.r.map((r) => r.uv[0].toFixed(2) + ',' + r.uv[1].toFixed(2)).join('  ')}   lod ${q.r.map((r) => r.uv[2].toFixed(2)).join(' ')}   hop ${q.r.map((r) => (r.uv[3] / 1000).toFixed(2)).join(' ')}`); }
      }
      if (process.argv.includes('--series')) { const pick = await page.evaluate(() => { const sp = window.__fl.spikes, out = []; for (let i = 0; i < sp.length && out.length < 8; i += 331) if (sp[i] && !window.__fl.idf[i]) out.push([i % window.__fl.W, (i / window.__fl.W) | 0]); return out; }); for (const [x, y] of pick) { const q = await page.evaluate(([x, y]) => window.__fl.series(x, y), [x, y]); console.log(`   series px ${x},${y}\n     lum ${q.lum}\n     id  ${q.id}`); } }
      writeFileSync(join(B.root, 'shots', `fl-${k}-${name}-heat.png`), Buffer.from(pan.heat.split(',')[1], 'base64')); if (+arg('repeat', 1) > 1) writeFileSync(join(B.root, 'shots', `fl-${k}-${name}-heat-r${results.length}.png`), Buffer.from(pan.heat.split(',')[1], 'base64'));
      await page.screenshot({ path: join(B.root, 'shots', `fl-${k}-${name}.png`) });
    }
  }
  // walking: the clock runs, the hero runs east for about 3 m, the camera follows. Only surfaces that fight (coplanar pairs that are not sharing an edge, and seams) are counted: thin things and outlines move honestly in this test
  let walk = null;
  if (process.argv.includes('--walk')) {
    await page.evaluate(() => { window.__fl.freeze(false); window.DEADINK.camera(null); }); await goto(x, 0, 1200); await page.keyboard.down('KeyD');
    await page.evaluate(([n]) => window.__fl.run(n, null, 0, 0), [Math.min(NF, 30)]); await page.keyboard.up('KeyD');
    const wp = await page.evaluate((T) => window.__fl.analyse(T), T); let co = 0, se = 0;
    for (const q of wp.pairs) { const c = await page.evaluate(([a, va, b, vb]) => window.__fl.classify(a, va, b, vb), [q.a, q.va, q.b, q.vb]); if (c === 'coincident') co += q.vis; if (c === 'seam') se += q.vis; }
    walk = { frames: wp.frames, coplanar: co, seam: se, toggling: wp.toggling, vis: wp.vis };
  }
  const N = per.length, top = [...pairMap.values()].filter((q) => !arg('kind', '') || q.cls === arg('kind', '')).sort((p, q) => q.vis - p.vis).slice(0, +arg('top', 6)), pairs = [];
  for (const q of top) pairs.push({ ...q, A: await page.evaluate((i) => window.__fl.describe(i), q.a), B: q.a === q.b ? 'same mesh' : await page.evaluate((i) => window.__fl.describe(i), q.b), ground: await page.evaluate(([x, y]) => window.__fl.groundAt(x, y), [q.px % per[0].W, (q.px / per[0].W) | 0]), tA: await page.evaluate(([i, v]) => window.__fl.tri(i, v), [q.a, q.va]), tB: await page.evaluate(([i, v]) => window.__fl.tri(i, v), [q.b, q.vb]) });
  for (const q of pairs) { delete q.tA?.c; delete q.tB?.c; }
  const cls = Object.fromEntries(Object.entries(classes).map(([a, v]) => [a, Math.round(v / N)]));
  const r = { walk, zone: k, name, size: per[0].W + 'x' + per[0].H, stillChanging: still.changing, panToggling: mean(per.map((p) => p.tog)), panToggleList: per.map((p) => p.tog), panEvents: mean(per.map((p) => p.events)), flips: mean(per.map((p) => p.flips)), flipping: mean(per.map((p) => p.vis)), swim: mean(per.map((p) => p.swim)), classes: cls, ppm: Math.round(mean(per.map((p) => p.tog)) / (per[0].W * per[0].H) * 1e6), pairs: pairs.map((q) => ({ cls: q.cls, vis: Math.round(q.vis / N), A: q.A, B: q.B, ground: q.ground })), hot }; results.push(r);
  results[results.length - 1].worst = Math.max(...per.map((p) => p.tog));
  console.log(`zone ${k} ${name.padEnd(8)} ${r.size} still: ${still.changing} px change  |  pan ${NF} frames at ${SPEED} px/frame from ${N} starts: mean ${r.panToggling} px toggle (${r.ppm} per million; per start ${r.panToggleList.join(' ')}), ${r.panEvents} spikes`);
  if (walk) console.log(`   walking (real time, the hero runs east about 3 m, ${walk.frames} frames): ${walk.coplanar} px of coincident surfaces fighting (within 1.2 cm of each other; decals, thin things and outlines move honestly here and are not counted)`);
  console.log(`   flips by kind (visible pixels, mean): seam ${cls.seam}, coincident ${cls.coincident}, coplanar ${cls.coplanar}, silhouette ${cls.silhouette}, thin ${cls.thin}, other ${cls.rest + cls.unknown}`);
  console.log(`   of those: ${r.flipping} are the surface on top flipping (z-fight or depth mismatch), ${r.swim} are the same surface changing colour (texture or shading swim); ${r.flips} pixels flip identity in all`);
  if (!JSON_OUT && process.argv.includes('--swim')) for (const [id, n] of [...swimMap.entries()].sort((p, q) => q[1] - p[1]).slice(0, 6)) console.log(`   swim ${String(Math.round(n / N)).padStart(5)}: ` + await page.evaluate((i) => window.__fl.describe(i), id));
  if (!JSON_OUT) for (const q of pairs) { console.log(`   flip [${q.cls}] ${String(Math.round(q.vis / N)).padStart(4)} visible, at ground ${q.ground.join(',')}: ${q.A}   <->   ${q.B}`); const tt = (t) => t ? `y ${t.y.join('/')} x ${t.x.join('..')} z ${t.z.join('..')} ny ${t.ny} area ${t.area}` : '?'; console.log(`         tri A: ${tt(q.tA)}   |   tri B: ${tt(q.tB)}`); }
  if (!JSON_OUT) for (const h of hot.slice(0, 3)) console.log(`   tile ${h.tx},${h.ty} ${h.events} spikes at px ${h.px},${h.py} ground ${h.ground.join(',')}: ` + h.hits.map((q) => `[#${q.id} d=${q.d} y=${q.at[1]} ${q.mat}${q.batched ? ' batched' : ''}${q.inst ? ' instanced' : ''} ${q.tris} tris, ${q.box}]`).join(' '));
}
await page.evaluate(() => { window.__fl.freeze(false); window.DEADINK.camera(null); });
const total = results.reduce((s, r) => s + r.panToggling, 0), stills = results.reduce((s, r) => s + r.stillChanging, 0);
if (JSON_OUT) console.log(JSON.stringify(results));
console.log(`TOTAL toggling pixels over ${results.length} zones: ${total}; pixels changing with no motion at all: ${stills}`);
const LIM = +arg('limit', 2600), FIGHT = +arg('fights', 300);   // see the header for where the limits come from
let fail = 0; for (const r of results) { const f = r.classes.coincident + r.classes.coplanar, ok = r.panToggling <= LIM && f <= FIGHT && r.stillChanging === 0; console.log((ok ? 'PASS' : 'FAIL') + ` zone ${r.zone}: ${r.panToggling} toggling (limit ${LIM}), ${f} z-fighting pixels (limit ${FIGHT}), ${r.stillChanging} changing while still` + (r.walk ? `, walking: ${r.walk.coplanar} coincident` : '')); if (!ok) fail++; }
console.log(log.length ? 'LOG:\n  ' + log.join('\n  ') : 'no console errors'); if (log.length) fail++;
await B.done(fail ? 1 : 0);
