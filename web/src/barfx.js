// Round 6, the barricade work package's shell side. Blood owns every rule (blood/barricade.blood); this file draws what Blood writes and turns its events into wood, dust and splinters.
//
// A window with boards stands behind a PLANK SCREEN: up to four planks on two posts, 0.7 m in front of the shopfront (north wall z -10.30, west wall x -19.40), in the strip between the wall and the line the hero
// can reach (his centre stops at z -9.75 / x -18.85), so it has no collider. Blood pins the dead behind the screen (z -10.56 / x -19.66); they stand against the planks and their arms come through the gaps.
// ONE draw call for all planks, ONE for all posts and braces, ONE for the warm light that leaks out of the boarded windows, however many windows there are (instanced; per-instance atlas cell and tint).
// A board that is torn off breaks in two halves that fly into the street and lie there (a pool of 24 pieces, they sink after 10 s); splinters and dust are the game's own particles.
// Everything animated reads the game clock (gameClock), so it pauses with the game. Sounds are the sfx package's (lego.js plays them from events 88 to 92); this file makes none.
import { THREE, Build, mat, tex, group, clamp, lerp, words } from '../kit/ps2.js';
import { H, ZB, ZN, ZS, WIN_X, WEST_Z, BARX } from './layout.js';
import { gameClock } from './clock.js';

const TAU = Math.PI * 2, NW = BARX.WN, NP = 4;
const SCREEN_Z = -10.30, SCREEN_X = -19.40;           // where the planks stand (the dead stand 0.26 m behind: BAR_PIN in barricade.blood)
const BASE_Y = .70, PITCH = .50, PH = .26, PT = .07, BEAM = .09, POST_H = 2.55;
const DEB_N = 24, BOARD_CAP = NW * NP + DEB_N;
const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };   // my own random numbers: the kit's rnd() is shared, and using it here would change how every later texture comes out
const rr = (a, b) => a + Math.random() * (b - a), ease = (u) => u * u * (3 - 2 * u), clamp01 = (u) => Math.max(0, Math.min(1, u));
const markOf = (f, j) => { const v = f[BARX.MARK + (j / 3 | 0)] | 0, d = j % 3; return d === 0 ? v & 31 : d === 1 ? v >> 5 & 31 : v >> 10 & 31; };

// ---------------------------------------------------------------- the wood: one atlas, 2 columns x 4 rows of 192 x 40 px cells. Cells 0 to 3 are plank looks, 4 is the post and brace wood.
const CW = 192, CH = 40;
const cellUV = (c) => [(c % 2) * .5, 1 - (Math.floor(c / 2) + 1) * .25], CELLS = [0, 1, 2, 3, 4].map(cellUV);
function paintCell(g, cx, cy, c, R) {
  const ox = cx * CW, oy = cy * CH, face = [['#7a5634', '#4a301c'], ['#86683f', '#523a20'], ['#6c4c30', '#42291a'], ['#765a3a', '#4a3320'], ['#5a4128', '#33200f']][c];
  g.fillStyle = '#a58660'; g.fillRect(ox, oy, CW, 4);                      // the top edge, worn pale
  g.fillStyle = face[0]; g.fillRect(ox, oy + 4, CW, 32);                   // the face
  g.fillStyle = '#2a1a0e'; g.fillRect(ox, oy + 36, CW, 4);                 // the underside
  // tone: long darker and lighter streaks along the grain, then thin grain lines
  for (let i = 0; i < 9; i++) { const y = oy + 4 + R() * 30, h = 1 + R() * 3; g.fillStyle = R() < .5 ? 'rgba(20,10,4,.16)' : 'rgba(255,225,170,.10)'; g.fillRect(ox + R() * 40, y, 80 + R() * 110, h); }
  g.lineWidth = 1;
  for (let i = 0; i < 13; i++) { const y = oy + 5 + R() * 30; g.strokeStyle = `rgba(30,16,6,${.14 + R() * .16})`; g.beginPath(); g.moveTo(ox + R() * 30, y); let x = ox + R() * 30; while (x < ox + CW) { x += 14 + R() * 22; g.lineTo(x, y + (R() - .5) * 2.4); } g.stroke(); }
  // a knot or two
  for (let k = 0; k < 1 + (R() < .5); k++) { const x = ox + 26 + R() * 140, y = oy + 12 + R() * 16; g.fillStyle = face[1]; g.beginPath(); g.ellipse(x, y, 5 + R() * 3, 3 + R() * 2, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(20,10,4,.6)'; g.beginPath(); g.ellipse(x, y, 8 + R() * 3, 5 + R() * 2, 0, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,220,160,.18)'; g.beginPath(); g.ellipse(x - 1, y - 1, 2, 1.4, 0, 0, TAU); g.fill(); }
  if (c === 1) { g.fillStyle = 'rgba(245,242,232,.92)'; words(g, 'DEAD INSIDE', ox + CW / 2, oy + 21, 21, '#f4f0e4', { max: 150 }); for (const dx of [-60, -18, 31, 63]) { const x = ox + CW / 2 + dx + R() * 6; g.fillRect(x, oy + 27, 2, 4 + R() * 6); } }   // spray paint and its drips
  if (c === 2) { words(g, 'KEEP OUT', ox + CW / 2 + 4, oy + 21, 22, '#c4281e', { max: 140 }); g.fillStyle = 'rgba(196,40,30,.9)'; g.fillRect(ox + 40, oy + 27, 2, 6); g.fillRect(ox + 150, oy + 27, 2, 8); }
  if (c === 3) { g.save(); g.beginPath(); g.rect(ox + 22, oy + 4, 58, 32); g.clip(); for (let x = -40; x < 90; x += 16) { g.fillStyle = '#e8b81c'; g.beginPath(); g.moveTo(ox + 22 + x, oy + 40); g.lineTo(ox + 22 + x + 8, oy + 40); g.lineTo(ox + 22 + x + 28, oy); g.lineTo(ox + 22 + x + 20, oy); g.fill(); } g.fillStyle = 'rgba(20,14,8,.35)'; for (let x = -40; x < 90; x += 16) { g.beginPath(); g.moveTo(ox + 22 + x + 8, oy + 40); g.lineTo(ox + 22 + x + 16, oy + 40); g.lineTo(ox + 22 + x + 36, oy); g.lineTo(ox + 22 + x + 28, oy); g.fill(); } g.restore(); g.strokeStyle = '#1a1208'; g.lineWidth = 1.5; g.strokeRect(ox + 22, oy + 4.5, 58, 31); }   // hazard tape wound round the board
  // the cut ends, and nails with a rust streak under each
  g.fillStyle = '#35220f'; g.fillRect(ox, oy + 4, 3, 32); g.fillRect(ox + CW - 3, oy + 4, 3, 32);
  for (const [nx, ny] of [[11, 12], [11, 27], [CW - 12, 12], [CW - 12, 27]]) { const x = ox + nx, y = oy + ny; g.fillStyle = 'rgba(120,52,20,.55)'; g.fillRect(x - 1, y + 2, 3, 6 + R() * 5); g.fillStyle = '#16141c'; g.beginPath(); g.arc(x, y, 3.8, 0, TAU); g.fill(); g.fillStyle = '#7c7e92'; g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); g.fillStyle = '#b4b8cc'; g.beginPath(); g.arc(x - .8, y - .8, 1.3, 0, TAU); g.fill(); }
}
function makeAtlas() {
  const R = mulberry(907);
  return tex(CW * 2, CH * 4, (g) => { for (let c = 0; c < 5; c++) paintCell(g, c % 2, Math.floor(c / 2), c, R); g.fillStyle = '#4a321c'; g.fillRect(CW, CH * 3, CW, CH); g.fillStyle = '#3a2814'; for (let i = 0; i < 40; i++) g.fillRect(CW + R() * CW, CH * 3 + R() * CH, 6 + R() * 18, 1); }, { cap: CW * 2, mip: false });
}
// a chamfered beam along x, length 1 (scale it): the cross-section is an octagon h x t with chamfer c. Faces get bands of the cell: the face v .1 to .9, the top edge strip above it, the underside below.
function prism(h, t, c) {
  const b = new Build().region(0, 0, .5, .25), hh = h / 2, ht = t / 2, P = [[-hh + c, ht], [hh - c, ht], [hh, ht - c], [hh, -ht + c], [hh - c, -ht], [-hh + c, -ht], [-hh, -ht + c], [-hh, ht - c]];
  const V = [[.1, .9], [.9, .94], [.94, .97], [.97, 1], [.1, .9], [0, .03], [.03, .06], [.06, .1]];
  for (let i = 0; i < 8; i++) { const a = P[i], d = P[(i + 1) % 8]; b.quad([-.5, a[0], a[1]], [.5, a[0], a[1]], [.5, d[0], d[1]], [-.5, d[0], d[1]], 1, 1, [0, V[i][0], 1, V[i][1]]); }
  for (const [x, rev] of [[-.5, false], [.5, true]]) for (let i = 0; i < 8; i++) { const a = P[i], d = P[(i + 1) % 8], p = (q) => [x, q[0], q[1]], u = [.005, .5]; rev ? b.tri([x, 0, 0], p(d), p(a), u, u, u) : b.tri([x, 0, 0], p(a), p(d), u, u, u); }
  return b.geo();
}
// the kit's material with a per-instance cell offset in the atlas (the same way crowd.js patches the kit's shader)
function woodMat(map) {
  const m = mat({ map }), v0 = m.vertexShader, v = v0.replace('varying vec2 vUv, vSD;', 'varying vec2 vUv, vSD; attribute vec2 iUv;').replace('vUv = uv + uUvO;', 'vUv = uv + uUvO + iUv;');
  if (v === v0 || v.indexOf('iUv;') < 0 || v.indexOf('+ iUv') < 0) throw new Error('the kit shader changed: barfx.js cannot patch it'); m.vertexShader = v; m.needsUpdate = true; return m;
}
function makeInst(geo, material, cap, scene) {
  const g = geo.clone(), iuv = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); iuv.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iUv', iuv);
  const im = new THREE.InstancedMesh(g, material, cap); im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const white = new THREE.Color(1, 1, 1); for (let i = 0; i < cap; i++) im.setColorAt(i, white); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
  scene.add(im); let n = 0; const col = new THREE.Color();
  return { im, begin() { n = 0; }, add(mx, cell, k = 1) { if (n >= cap) return; im.setMatrixAt(n, mx); const uv = CELLS[cell]; iuv.array[n * 2] = uv[0]; iuv.array[n * 2 + 1] = uv[1]; im.setColorAt(n, col.setRGB(k, k * .97, k * .93)); n++; }, end() { im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; iuv.needsUpdate = true; im.instanceColor.needsUpdate = true; }, get n() { return n; } };
}
const glowTex = () => tex(64, 64, (g) => { const q = g.createRadialGradient(32, 38, 2, 32, 34, 34); q.addColorStop(0, 'rgba(255,196,110,1)'); q.addColorStop(.45, 'rgba(255,128,48,.62)'); q.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, { soft: true, mip: false });

// ---------------------------------------------------------------- the windows
// glass width of a shop window: the first window of a 7 m bay is 2.6 m, the second 2.32 m (shopTex in the kit); the west building has 8 m bays, 2.97 m panes. Bays start at x = -20 + 7k in the north wall.
const glassOf = (x) => { const f = (((x + 20) % 7) + 7) % 7; return f < 3.6 ? 2.6 : 2.32; };
function buildTable(world) {
  const cols = world.colliders || [], T = [];
  const north = (x, id) => {
    const L = glassOf(x) + .36; let x0 = x - L / 2, x1 = x + L / 2;
    const boards = (world.shop || []).filter((q) => q.kind === 2 && q.mz < -10).map((q) => [q.mx, SCREEN_Z, 1.9, .5, 0]);   // the wall guns' boards stand 0.6 m out of the wall, in the plane of the screens
    for (const [cx, cz, hx, hz, rot] of [...cols, ...boards]) {
      const ez = hz < 0 ? hx : (Math.abs(rot) > .01 ? Math.max(hx, hz) : hz), ex = hz < 0 ? hx : (Math.abs(rot) > .01 ? Math.max(hx, hz) : hx);
      if (cz + ez < SCREEN_Z - .12 || cz - ez > SCREEN_Z + .12) continue;
      const o0 = cx - ex, o1 = cx + ex; if (o1 < x0 || o0 > x1) continue;
      if (o0 > x) x1 = Math.min(x1, o0 - .05); else if (o1 < x) x0 = Math.max(x0, o1 + .05);
    }
    T.push({ id, west: false, c: (x0 + x1) / 2, L: x1 - x0, win: x, gw: glassOf(x) });
  };
  WIN_X.forEach((x, i) => north(x, i));
  WEST_Z.forEach((z, j) => T.push({ id: WIN_X.length + j, west: true, c: z, L: 3.3, win: z, gw: 2.97 }));
  return T;
}
// a point u along the wall, y up, d towards the street from the screen
const at = (W, u, y, d, out) => W.west ? out.set(SCREEN_X + d, y, u) : out.set(u, y, SCREEN_Z + d);

export function createBarricadeFx(ctx) {
  const THREEv = THREE, V = new THREE.Vector3(), Q = new THREE.Quaternion(), Qy = new THREE.Quaternion(), Qz = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), E = new THREE.Euler();
  let built = false, T = null, planks = null, beams = null, glow = null, glowMat = null, debris = null, st = null, hudEl = null, hudSig = '', dustT = 0, lastHold = 0, lastFitp = 0, tapN = 0, ring = null;
  const climb = new Map(), reachT = new Map(), nowT = () => gameClock.t;
  function build() {
    if (built) return true; built = true;
    const scene = ctx.scene, atlas = makeAtlas(), wm = woodMat(atlas); T = buildTable(ctx.world);
    planks = makeInst(prism(PH, PT, .022), wm, BOARD_CAP, scene); beams = makeInst(prism(BEAM, BEAM, .016), wm, NW * 4, scene);
    const gm = mat({ map: glowTex(), alpha: 'add', unlit: true, glow: 1, nofog: false }); glowMat = gm;
    const gg = new THREE.PlaneGeometry(1, 1); gg.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3)); glow = new THREE.InstancedMesh(gg, gm, NW); glow.frustumCulled = false; glow.count = 0; glow.renderOrder = 3; for (let i = 0; i < NW; i++) glow.setColorAt(i, new THREE.Color(1, 1, 1)); glow.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(glow);
    st = T.map((W, i) => { const R = mulberry(31 + i * 17); return { b: 0, kick: 0, kickT: 0, shown: 0, jit: [...Array(NP)].map(() => { const r = R(); return { dy: (R() - .5) * .05, rot: (R() - .5) * .07, du: (R() - .5) * .14, dd: (R() - .5) * .02, len: .94 + R() * .06, cell: r < .46 ? 0 : r < .64 ? 1 : r < .82 ? 2 : 3, k: .86 + R() * .24 }; }), brace: R() < .5 ? 0 : 1 }; });
    debris = [...Array(DEB_N)].map(() => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), len: 1, cell: 0, k: 1, t: 0, rest: false, yaw: 0, y0: 0 }));
    // the door the zombie spawn code asks (game.js spawnFx): are these windows boarded?
    ctx.world.bar = { spawn: spawnAt, boards: (w) => (ctx.f[BARX.BOARDS + w] | 0), table: T };
    return true;
  }
  const windowAt = (x, z) => {
    if (!T) return -1; let best = -1, bd = 1.0;
    for (const W of T) { const d = W.west ? (x < -18 ? Math.abs(z - W.win) : 9) : (z < -9 ? Math.abs(x - W.win) : 9); if (d < bd) { bd = d; best = W.id; } }
    return best;
  };
  // ---- particles
  const wood = (x, y, z, n, spd, nx, nz) => { for (let k = 0; k < n; k++) ctx.emit(3, x + rr(-.4, .4) * (nz ? 1 : 0) + rr(-.1, .1), y + rr(-.15, .15), z + rr(-.4, .4) * (nx ? 1 : 0) + rr(-.1, .1), (nx * rr(.5, 1.3) + rr(-.7, .7)) * spd, rr(1, 4), (nz * rr(.5, 1.3) + rr(-.7, .7)) * spd, rr(.45, .9), rr(.04, .09), rr(.5, .72), rr(.32, .46), rr(.16, .26), 0, 15, Math.random() < .5 ? rr(.2, .5) : 0); };
  const dust = (x, y, z, n, size = .7) => { for (let k = 0; k < n; k++) ctx.emit(0, x + rr(-.45, .45), y + rr(-.15, .2), z + rr(-.15, .15), rr(-.6, .6), rr(.3, 1.1), rr(-.4, .8), rr(.5, 1), size * rr(.6, 1.2), .52, .47, .43, 0, -1); };
  const nails = (x, y, z, n) => { for (let k = 0; k < n; k++) ctx.emit(3, x + rr(-.5, .5), y + rr(-.1, .1), z + .05, rr(-1.6, 1.6), rr(.8, 3), rr(.3, 1.8), rr(.15, .3), rr(.04, .07), 1, .86, .4, 1, 11); };
  const plankPos = (W, k, out) => at(W, W.c, BASE_Y + k * PITCH, 0, out);
  const pen = (W) => W.west ? [-19.66, 0] : [0, -10.56];
  // ---- the glass behind the boards breaks (the game's spawnFx, when the window it breaks out of has boards): a muffled version of the shower, nothing flies through the planks
  function spawnAt(x, z) {
    if (!build()) return false; const w = windowAt(x, z); if (w < 0 || !((ctx.f[BARX.BOARDS + w] | 0) > 0)) return false;
    const W = T[w], s = st[w], u = W.c;
    for (let k = 0; k < 10; k++) { const p = at(W, u + rr(-1.1, 1.1), rr(.6, 2.3), -.12, V); ctx.emit(3, p.x, p.y, p.z, W.west ? rr(.1, .7) : rr(-.6, .6), rr(-.3, 1), W.west ? rr(-.6, .6) : rr(.1, .7), rr(.4, .8), rr(.05, .1), .75, .92, 1, 1, 16); }
    const top = Math.max(0, (ctx.f[BARX.BOARDS + w] | 0) - 1); const p = plankPos(W, top, V); dust(p.x + (W.west ? .2 : 0), p.y, p.z + (W.west ? 0 : .25), 4, .8); s.kick = 1; return true;
  }
  // ---- debris: a torn board breaks in two and the halves fly into the street
  function toss(W, k, cell, kk) {
    const p0 = plankPos(W, k, new THREE.Vector3()), s = st[W.id].jit[k], L = W.L * s.len;
    for (const side of [-1, 1]) {
      let d = debris.find((q) => !q.on); if (!d) { d = debris.reduce((a, b) => (a.t > b.t ? a : b)); }
      const frac = side < 0 ? .56 : .44, at0 = at(W, W.c + side * L * (.5 - frac / 2) + s.du, p0.y + s.dy, 0, new THREE.Vector3());
      d.on = true; d.rest = false; d.bounced = false; d.t = 0; d.cell = cell; d.k = kk; d.len = L * frac; d.p.copy(at0);
      const out = W.west ? [1, 0] : [0, 1], sp = rr(2.4, 4.4);
      d.v.set(out[0] * sp + (W.west ? 0 : side * rr(.3, 1.6)), rr(1.8, 3.6), out[1] * sp + (W.west ? side * rr(.3, 1.6) : 0));
      d.w.set(rr(-5, 5), rr(-4, 4), rr(-7, 7)); d.r.set(rr(-.2, .2), 0, s.rot + rr(-.3, .3)); d.yaw = W.west ? Math.PI / 2 : 0; d.y0 = 0;
    }
  }
  function stepDebris(dt) {
    for (const d of debris) {
      if (!d.on) continue; d.t += dt;
      if (!d.rest) {
        d.v.y -= 15 * dt; d.p.addScaledVector(d.v, dt); d.r.x += d.w.x * dt; d.r.y += d.w.y * dt; d.r.z += d.w.z * dt;
        if (d.p.y < .05) { d.p.y = .05; if (d.v.y < -2.2 && !d.bounced) { d.v.y *= -.28; d.v.x *= .5; d.v.z *= .5; d.w.multiplyScalar(.45); d.bounced = true; wood(d.p.x, .1, d.p.z, 3, 1, 0, 0); } else { d.rest = true; d.bounced = false; d.t = 0; } }
        if (d.p.z < -10.2 && !(d.yaw)) { d.p.z = -10.2; d.v.z = Math.abs(d.v.z) * .3; }
      } else {
        // lies flat, settles its tilt, then sinks into the floor and goes
        d.r.x += (0 - d.r.x) * Math.min(1, dt * 10); d.r.z += (Math.round(d.r.z / Math.PI) * Math.PI - d.r.z) * Math.min(1, dt * 10); d.r.y *= 1 - Math.min(1, dt * 6);
        if (d.t > 10) { d.p.y = .05 - (d.t - 10) * .06; if (d.t > 12.2) d.on = false; }
      }
    }
  }
  // ---- events
  function event(t, x, z, a, b, c) {
    if (t < 88 || t > 95) return false; if (!build()) return false;
    const w = a | 0, W = T[w];
    if (t === 88) {              // a hit on the boards: the top board jerks and spits splinters
      const s = st[w]; s.kick = 1; const top = Math.max(0, (b | 0) - 1), p = plankPos(W, top, V), o = W.west ? [1, 0] : [0, 1]; wood(p.x, p.y, p.z, 5, 1.8, o[0], o[1]); dust(p.x + o[0] * .3, p.y, p.z + o[1] * .3, 2, .55);
      return true;
    }
    if (t === 89) {              // a board is torn off (c boards when a boss smashes them all)
      const left = b | 0, n = Math.max(1, c | 0); for (let k = 0; k < n; k++) { const idx = left + k; if (idx >= NP) break; toss(W, idx, st[w].jit[idx].cell, st[w].jit[idx].k); const p = plankPos(W, idx, V), o = W.west ? [1, 0] : [0, 1]; wood(p.x, p.y, p.z, 14, 2.6, o[0], o[1]); dust(p.x + o[0] * .35, p.y, p.z + o[1] * .35, 4, .95); }
      if (left === 0) { const p = plankPos(W, 1, V); ctx.pop('BREACH!', p.x + (W.west ? 1.2 : 0), 3.1, p.z + (W.west ? 0 : 1.2), '#ff6a5a', 34); dust(p.x, 1.4, p.z + (W.west ? 0 : .5), 8, 1.3); }
      return true;
    }
    if (t === 90) {              // a board is nailed on: sparks from the nails, dust from the wall
      const k = Math.max(0, (b | 0) - 1), p = plankPos(W, k, V), o = W.west ? [1, 0] : [0, 1]; nails(p.x, p.y, p.z + (W.west ? 0 : .12), 8); dust(p.x + o[0] * .2, p.y, p.z + o[1] * .2, 3, .6); st[w].kick = .4; return true;
    }
    if (t === 91) { ctx.toast('BARRICADE KIT', '×' + (b | 0) + ' · ' + (c | 0) + ' scrap left'); const f = ctx.f; ctx.pop('+1 KIT', f[H.PX], 2.7, f[H.PZ], '#ffe58a', 30); return true; }
    if (t === 92) {              // the window is whole again
      const p = plankPos(W, 1, V); ctx.pop('BOARDED +' + (b | 0), p.x + (W.west ? 1.4 : 0), 3.1, p.z + (W.west ? 0 : 1.4), '#ffd23a', 32); ctx.burst(p.x + (W.west ? .8 : 0), p.z + (W.west ? 0 : .8), [1, .78, .3]); return true;
    }
    if (t === 93) { ctx.toast(a === 0 ? 'NEED SCRAP' : 'KIT BAG FULL', a === 0 ? (b | 0) + ' of ' + (c | 0) + ' scrap' : (b | 0) + ' kits carried'); return true; }
    if (t === 94) {              // a dead one climbs out of the empty frame: find its slot, ease it from the pen to the street
      const f = ctx.f; let best = -1, bd = .06; for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (!f[o]) continue; const d = (f[o + 2] - x) ** 2 + (f[o + 3] - z) ** 2; if (d < bd) { bd = d; best = i; } }
      if (best >= 0) climb.set(best, { x0: x, z0: z, t0: nowT(), w, west: W.west }); dust(x, .5, z, 3, .8); return true;
    }
    if (t === 95) { reachT.set(w, nowT()); return true; }
    return false;
  }
  // ---- per frame: the planks, the posts, the glow, the debris
  const mx = new THREE.Matrix4();
  function frame(dt, f) {
    if (!build()) return; const t = nowT(), hold = f[BARX.HOLD] | 0, fitp = f[BARX.FITP];
    planks.begin(); beams.begin(); let gn = 0;
    for (let w = 0; w < NW; w++) {
      const W = T[w], s = st[w], b = f[BARX.BOARDS + w] | 0; s.b = b;
      s.kick = Math.max(0, s.kick - dt * 3.2);
      const ghost = hold === w + 1 && b < NP;
      if (b <= 0 && !ghost) continue;
      const tear = b > 0 ? clamp01(f[BARX.TEAR + w] / 1.6) : 0, yaw = W.west ? Math.PI / 2 : 0;
      for (let k = 0; k < NP; k++) {
        const isGhost = k === b && ghost; if (k >= b && !isGhost) continue;
        const j = s.jit[k], top = k === b - 1;
        let y = BASE_Y + k * PITCH + j.dy, d = j.dd, roll = j.rot, du = j.du;
        if (top) { const trem = Math.sin(t * 38 + w * 1.7) * .012 * tear * tear; roll += trem + Math.sin(t * 61) * s.kick * .03; d += -.045 * tear - Math.abs(Math.sin(t * 17 + w)) * .012 * tear + s.kick * -.035; du += Math.sin(t * 43) * s.kick * .02; }
        let k2 = j.k, len = W.L * j.len;
        if (isGhost) { const e = ease(clamp01(fitp)), tap = Math.max(0, 1 - ((fitp * 3) % 1) * 7); y += (1 - e) * .38; d += (1 - e) * .75 + (W.west ? 0 : 0) - tap * .02; roll += (1 - e) * .55; k2 *= .9 + .1 * e; }
        const p = at(W, W.c + du, y, d, V); E.set(0, yaw, roll, 'YXZ'); Q.setFromEuler(E); S.set(len, 1, 1); mx.compose(p, Q, S); planks.add(mx, j.cell, k2);
      }
      if (b > 0 || (ghost && fitp > .04)) {
        // two posts and a brace behind each, leaning back against the wall; the first board raises them
        const lean = s.brace ? 1 : -1, rise = b > 0 ? 1 : ease(clamp01(fitp * 2.2)), ph = POST_H * rise;
        for (const sd of [-1, 1]) {
          const u = W.c + sd * (W.L / 2 - .09), p = at(W, u, ph / 2, -.07, V); E.set(0, yaw, Math.PI / 2, 'YXZ'); Q.setFromEuler(E); S.set(ph, 1, 1); mx.compose(p, Q, S); beams.add(mx, 4, .9);
          if (rise < .99) continue;
          const a0 = at(W, u, 2.2, -.07, V3a), a1 = at(W, u + lean * .06, 1.55, -.64, V3b), dv = V3c.copy(a1).sub(a0), L = dv.length(), mid = V3d.copy(a0).add(a1).multiplyScalar(.5);
          Q.setFromUnitVectors(AX, dv.normalize()); S.set(L, 1, 1); mx.compose(mid, Q, S); beams.add(mx, 4, .8);
        }
      }
      if (b > 0) {
        // the light of the room behind the boards, on the shopfront, breathing
        const live = Math.min(1, b / 4), br = (.5 + .13 * Math.sin(t * 1.3 + w * 2.1) + .08 * Math.sin(t * 3.1 + w)) * (.55 + .45 * live);
        E.set(0, yaw, 0); Q.setFromEuler(E); S.set(W.gw + .2, 2.2, 1); const gp = W.west ? V.set(-19.9, 1.5, W.win) : V.set(W.win, 1.5, -10.90);
        mx.compose(gp, Q, S); glow.setMatrixAt(gn, mx); glow.setColorAt(gn, ctxColor.setRGB(br, br * .8, br * .55)); gn++;
      }
    }
    // the debris
    stepDebris(dt); for (const d of debris) { if (!d.on) continue; E.set(d.r.x, d.yaw + d.r.y, d.r.z, 'YXZ'); Q.setFromEuler(E); S.set(d.len, 1, 1); mx.compose(d.p, Q, S); planks.add(mx, d.cell, d.k); }
    planks.end(); beams.end(); glow.count = gn; glow.visible = gn > 0; glow.instanceMatrix.needsUpdate = true; if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
    // hammer taps while E is held at a window: a spark and a puff at the ends of the board being fitted, three per board
    if (hold) {
      const W = T[hold - 1], b = f[BARX.BOARDS + hold - 1] | 0, n = Math.floor(fitp * 3 + 1e-3), n0 = lastHold === hold ? Math.floor(lastFitp * 3 + 1e-3) : n;
      if (b < NP && n > n0 && fitp < 1) { const p = plankPos(W, b, V), side = (n % 2 ? -1 : 1) * W.L * .42, q = at(W, W.c + side, p.y, .08, new THREE.Vector3()); nails(q.x, q.y, q.z, 5); dust(q.x, q.y, q.z, 1, .4); }
    }
    lastHold = hold; lastFitp = fitp;
    hammerFrame(dt, hold, fitp, f);
  }
  // ---- the hero hammers: a hammer in the right hand while E is held at a window, the arm winds up and strikes three times per board (the hits above are tied to the same beat)
  let hammer = null;
  function hammerFrame(dt, hold, fitp, f) {
    const h = ctx.hero; if (!h || !h.arm) return;
    if (!hammer) {
      hammer = group(null); new Build().ink('#6a4a2a').box(.032, .30, .032, 0, -.15, 0).mesh(mat({}), hammer); new Build().ink('#7a7e8e').box(.07, .06, .15, 0, -.31, .0).ink('#a6aabc').box(.075, .02, .16, 0, -.34, 0).mesh(mat({ env: .3 }), hammer);
      hammer.visible = false; h.arm.R.hand.add(hammer); hammer.position.set(0, -.06, .03); hammer.rotation.set(-1.25, 0, 0);
    }
    if (hammer.parent !== h.arm.R.hand) h.arm.R.hand.add(hammer);
    const on = hold > 0 && (f[H.STATE] | 0) === 1; hammer.visible = on; if (!on) return;
    const u = (fitp * 3) % 1, wind = u < .6 ? ease(u / .6) : 1 - clamp01((u - .6) / .12), hit = u > .6 && u < .8 ? Math.sin(clamp01((u - .6) / .2) * Math.PI) : 0;
    h.reach('R', .12, .34 + .36 * wind, .30 + .26 * (1 - wind) + .04 * hit, [1, -.6, 0]); h.torso.rotation.x += .1 * (1 - wind) + .04;
  }
  const ctxColor = new THREE.Color(), V3a = new THREE.Vector3(), V3b = new THREE.Vector3(), V3c = new THREE.Vector3(), V3d = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0);
  // ---- the dead at the planks: arms up and pounding while they tear, a hand through the gap when the hero is close, and an eased climb out of the empty frame
  const poseHeld = (i, z, f, W, w) => {
    const t = nowT(), ph = t * 5.4 + i * 1.9, tear = (f[BARX.TEAR + w] || 0) > 0 && (f[BARX.BOARDS + w] | 0) > 0, rt = reachT.get(w), reach = rt !== undefined && t - rt < .55 ? Math.sin(clamp01((t - rt) / .55) * Math.PI) : 0;
    z.g.rotation.y = W.west ? Math.PI / 2 : 0;
    z.torso.rotation.set(.46 + (tear ? .08 * Math.sin(ph * 2) : .03 * Math.sin(ph * .6)), (tear ? .12 : .05) * Math.sin(ph * .7), 0); z.head.rotation.set(.12, .2 * Math.sin(ph * .5), .1 * Math.sin(ph * .8));
    for (const sd of ['L', 'R']) {
      const sgn = z.arm[sd].s, pound = tear ? Math.max(0, Math.sin(ph * 2 + (sd === 'L' ? 0 : Math.PI))) : 0;
      z.arm[sd].sh.rotation.set(-1.52 - .5 * pound - reach * (sd === 'R' ? .25 : 0) + .06 * Math.sin(ph + sgn), sgn * -.12, sgn * .08); z.arm[sd].el.rotation.set(-.2 - .5 * pound * 0 + (reach && sd === 'R' ? .0 : .1 * Math.sin(ph)), 0, 0);
    }
    for (const sd of ['L', 'R']) { z.leg[sd].hp.rotation.set(-.12, 0, 0); z.leg[sd].kn.rotation.set(.08, 0, 0); }
    z.hips.position.y = .9 + .02 * Math.sin(ph * 2);
  };
  function zombie(i, z, f) {
    if (!built || !T) return; const m = markOf(f, i);
    if (m > 0 && m <= NW) { poseHeld(i, z, f, T[m - 1], m - 1); return; }
    const c = climb.get(i);
    if (c) {
      const u = (nowT() - c.t0) / .42, o = ZB + i * ZS;
      if (u >= 1 || !f[o]) { climb.delete(i); return; }
      const e = ease(clamp01(u)), p = z.g.position;
      if (c.west) { p.x = lerp(c.x0, p.x, e); p.y = Math.sin(e * Math.PI) * .32; } else { p.z = lerp(c.z0, p.z, e); p.y = Math.sin(e * Math.PI) * .32; }
      z.torso.rotation.x += .3 * (1 - e);
    }
  }
  // ---- the HUD: a small pill in the top-left column with the kits you carry; and the prompts of H_NEAR 50, 51 and 52
  const CSS = `#barhud{display:none;align-items:center;gap:9px;padding:7px 14px 8px 10px;margin-top:8px;width:max-content;background:linear-gradient(rgba(22,16,44,.82),rgba(8,6,20,.74));border:3px solid #05040c;box-shadow:0 0 0 2px #6d7290 inset,0 6px 0 rgba(0,0,0,.35);border-radius:8px;font:400 24px/1 'Archivo Black',sans-serif;color:#f4f1ff;text-shadow:0 3px 0 #000}
#barhud canvas{width:40px;height:30px;image-rendering:pixelated}#barhud small{font:700 14px/1 'Inter',sans-serif;color:#9fa4c8;letter-spacing:.12em}#barhud i{font:400 17px/1 'Archivo Black',sans-serif;color:#ffd98a;font-style:normal}
#barhud.pulse{animation:barpulse .5s ease-out}@keyframes barpulse{0%{filter:brightness(2.4);transform:scale(1.12)}100%{filter:none;transform:scale(1)}}
.prompt .pp.bar{color:#ffd98a;gap:9px;font-size:23px}.prompt .pp.bar small{font:700 15px/1 'Inter',sans-serif;color:#b8bcd8;letter-spacing:.1em}.bar-ring{width:34px;height:34px;flex:none}`;
  function drawKit(g) { g.clearRect(0, 0, 40, 30); const plank = (x, y, w, c, e) => { g.fillStyle = '#05040c'; g.fillRect(x - 1, y - 1, w + 2, 7); g.fillStyle = c; g.fillRect(x, y, w, 5); g.fillStyle = e; g.fillRect(x, y, w, 1); g.fillStyle = '#c8ccd8'; g.fillRect(x + 2, y + 2, 2, 2); g.fillRect(x + w - 4, y + 2, 2, 2); }; plank(4, 4, 30, '#8a6a44', '#b69a70'); plank(2, 11, 33, '#6c4c30', '#9a7a52'); plank(5, 18, 30, '#7a5634', '#a58660'); g.fillStyle = '#05040c'; g.fillRect(9, 2, 5, 25); g.fillStyle = '#e8b81c'; g.fillRect(10, 3, 3, 23); }
  function hudInit() {
    const host = ctx.hud && ctx.hud.querySelector('#tl'); if (!host) return null;
    const stl = document.createElement('style'); stl.textContent = CSS; document.head.appendChild(stl);
    const p = document.createElement('div'); p.id = 'barhud'; const cv = document.createElement('canvas'); cv.width = 40; cv.height = 30; drawKit(cv.getContext('2d')); p.appendChild(cv);
    p.insertAdjacentHTML('beforeend', '<b>0</b><i></i><small>KITS</small>'); host.appendChild(p); return { p, n: p.querySelector('b'), l: p.querySelector('i'), sig: '' };
  }
  const SCRAP = '<svg width="24" height="24" viewBox="0 0 46 46"><path d="M23 3l16 9v20l-16 11-16-11V12z" fill="#aab2c6" stroke="#05040c" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/><circle cx="23" cy="23" r="7" fill="#05040c"/><circle cx="23" cy="23" r="3.6" fill="#6a7088"/></svg>';
  function ringHtml() { return '<svg class="bar-ring" viewBox="0 0 34 34"><circle cx="17" cy="17" r="12.5" fill="none" stroke="#05040c" stroke-width="8"/><circle cx="17" cy="17" r="12.5" fill="none" stroke="#2a2638" stroke-width="5"/><circle class="bar-arc" cx="17" cy="17" r="12.5" fill="none" stroke="#ffd23a" stroke-width="5" stroke-dasharray="78.54" stroke-dashoffset="78.54" transform="rotate(-90 17 17)"/></svg><span class="bar-t">0/4</span>'; }
  function patchPrompt(f) {
    const near = f[H.NEAR] | 0, msg = ctx.el && ctx.el.msg; if (!msg || near < 50 || near > 52) return; const pp = msg.querySelector('.pp'), pn = msg.querySelector('.pn'); if (!pp) return;
    const id = f[H.NEARID] | 0, fl = f[H.NEARFLAG] | 0;
    if (near === 50) { const html = `${SCRAP}4 SCRAP <small>${id}/6 KITS</small>`; if (pp.dataset.b !== html) { pp.dataset.b = html; pp.className = 'pp bar'; pp.innerHTML = html; } return; }
    if (near === 52) { const html = '<small>FROM THE WORKBENCH</small>'; if (pp.dataset.b !== html) { pp.dataset.b = html; pp.className = 'pp bar'; pp.innerHTML = html; } return; }
    const boards = f[H.NEARPRICE] | 0, p = clamp01(f[BARX.FITW] === id + 1 ? f[BARX.FITP] : 0), broke = !!(fl & 16);
    if (pp.dataset.b !== 'ring') { pp.dataset.b = 'ring'; pp.className = 'pp bar'; pp.innerHTML = ringHtml(); pp._arc = pp.querySelector('.bar-arc'); pp._t = pp.querySelector('.bar-t'); }
    const off = (78.54 * (1 - p)).toFixed(1), txt = broke ? 'HIT!' : boards + '/4', col = broke ? '#ff7a6a' : (fl & 32) ? '#ffe58a' : '#ffd23a';
    if (pp._arc.getAttribute('stroke-dashoffset') !== off) pp._arc.setAttribute('stroke-dashoffset', off); if (pp._arc.getAttribute('stroke') !== col) pp._arc.setAttribute('stroke', col); if (pp._t.textContent !== txt) pp._t.textContent = txt;
    const nm = broke ? 'LET GO, THEN HOLD E AGAIN' : (fl & 32) ? 'BOARDING UP...' : 'HOLD E: BOARD UP'; if (pn && pn.textContent !== nm) pn.textContent = nm;
  }
  return {
    colliders: [], interactables: [],
    key() { return false; },
    reset() { if (!built) return; for (const d of debris) d.on = false; climb.clear(); reachT.clear(); for (const s of st) { s.kick = 0; } lastHold = 0; },
    event,
    zombie,
    nearLabel(near, id, f, fl) { return near === 50 ? { name: 'CRAFT BARRICADE KIT' } : near === 51 ? { name: 'HOLD E: BOARD UP' } : near === 52 ? { name: 'NEED A BARRICADE KIT' } : null; },
    frame,
    hud(f) {
      hudEl ||= hudInit(); if (!hudEl) return; const kits = f[BARX.KITS] | 0, loose = f[BARX.LOOSE] | 0, near = f[H.NEAR] | 0, show = kits + loose > 0 || near === 50, sig = kits + ':' + loose + ':' + show;
      if (sig !== hudSig) { const grew = hudSig && (kits * 4 + loose) > (+hudSig.split(':')[0] * 4 + +hudSig.split(':')[1]); hudSig = sig; hudEl.p.style.display = show ? 'flex' : 'none'; hudEl.n.textContent = '×' + kits; hudEl.l.textContent = loose ? '+' + loose : ''; if (grew) { hudEl.p.classList.remove('pulse'); void hudEl.p.offsetWidth; hudEl.p.classList.add('pulse'); } }
      patchPrompt(f);
    },
  };
}
