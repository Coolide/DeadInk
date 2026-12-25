// Building blocks for the art of zones 5 and 6 (web/src/zones.js): painted textures, a collector that merges everything static into a few lit meshes,
// and chamfered boxes with a texture region on each face. PS2 rules (see .claude/rules/look.md): chamfered boxes, painted textures squeezed small,
// light worked out per vertex and baked into the static meshes, no bare rectangles.
import { THREE, Build, mat, tex, rect, speckle, grime, shade, blot, words, css, rnd, rr, hex, BAKED_PLAIN } from '../kit/ps2.js';

export const lerp = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;
export const pickOf = (a) => a[Math.min(a.length - 1, rnd() * a.length | 0)];

/** A small seeded random generator of my own, so the dressing of zones 5 and 6 does not depend on (or disturb) the kit's shared sequence. */
export function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/**
 * A solid of revolution about the y axis: profile = [[radius, y], ...] going up the outside and coming back down the inside (a closed loop, anticlockwise seen with the axis on the left).
 * Build it on a Stat.b(material, 50) so the normals are smooth. (cx, cz) moves it, n = sides, sx / sz squash it (an oval pot, a squashed tyre).
 */
export function lathe(b, profile, n = 12, cx = 0, cz = 0, sx = 1, sz = 1) {
  const R = profile.map(([r, y]) => Build.ring(Math.max(.002, r * sx), Math.max(.002, r * sz), y, n, cx, cz)); return b.loft(R, { cap: false });
}

// ---------------------------------------------------------------- the collector
// Every static piece of zones 5 and 6 goes into a Build per (material, 14 m chunk of the map), lit once with the zone's lamps when flush() is called.
// A chunk is one mesh, so the camera culls the parts of the map it cannot see.
const MATS = new Map();
/** One baked material per texture and option set. A baked material takes its light from the vertices (the `bake` attribute written by flush). */
export function bmat(map, o = {}) {
  const k = (map ? map.uuid : 'none') + JSON.stringify(o);
  if (!MATS.has(k)) MATS.set(k, mat({ map: map || undefined, baked: true, ...o }));
  return MATS.get(k);
}
export class Stat {
  constructor(parent, lamps) { this.parent = parent; this.lamps = lamps; this.sets = new Map(); this.cur = [0, 0, 0, 0, 0, 0, 1]; this.meshes = []; this.chunk = 0; }
  /** Everything added after this is placed at (x, y, z) turned by ry about y. */
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { this.cur = [x, y, z, rx, ry, rz, 1]; this.chunk = Math.max(0, Math.floor((x - 48) / 14)); return this; }
  /** The Build for a material (and a crease angle: 0 = flat faces, 50 = round things smooth). */
  b(material, crease = 0) {
    const k = material.uuid + ':' + this.chunk + ':' + crease; let s = this.sets.get(k);
    if (!s) this.sets.set(k, s = { b: new Build(), material, crease });
    return s.b.at(...this.cur).region(0, 0, 1, 1);
  }
  flush() {
    for (const s of this.sets.values()) {
      s.b.at(); const P = s.b.P; if (!P.length) continue;
      // only the lamps that can reach this mesh matter to its baked light (a lamp contributes nothing beyond its range), so test each lamp against the mesh's bounding box once
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let i = 0; i < P.length; i += 3) { if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i]; if (P[i + 1] < y0) y0 = P[i + 1]; if (P[i + 1] > y1) y1 = P[i + 1]; if (P[i + 2] < z0) z0 = P[i + 2]; if (P[i + 2] > z1) z1 = P[i + 2]; }
      const near = this.lamps.filter((l) => { const dx = Math.max(x0 - l.p[0], 0, l.p[0] - x1), dy = Math.max(y0 - l.p[1], 0, l.p[1] - y1), dz = Math.max(z0 - l.p[2], 0, l.p[2] - z1); return dx * dx + dy * dy + dz * dz <= l.r * l.r; });
      const m = s.b.mesh(s.material, this.parent, { lamps: near, amb: .95, ...(s.crease ? { crease: s.crease } : {}) }); m.frustumCulled = true; this.meshes.push(m);
    }
    this.sets.clear(); return this.meshes;
  }
}

// ---------------------------------------------------------------- texture regions (pixel rectangles of an atlas, inset by a pixel so nearest filtering does not bleed)
export const region = (W, H, x, y, w, h) => [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];

// ---------------------------------------------------------------- a box with chamfered edges and a texture region on every face
const V = (a, k) => a.map((v) => v * k), add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// each face: its normal, its key, and its corners as the Build.box order (anticlockwise seen from outside, u along the face's right, v up)
const FACES = [[[0, 0, 1], 'pz', [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], 'nz', [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]], [[1, 0, 0], 'px', [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
  [[-1, 0, 0], 'nx', [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]], [[0, 1, 0], 'py', [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [[0, -1, 0], 'ny', [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]];
/**
 * o.c: the chamfer. o.reg: { px, nx, py, ny, pz, nz } texture regions, o.all: one region for every face. o.edge: the region of the chamfer strips, o.edgeInk their ink.
 * o.faces: which faces to build (keys of FACES in a string, default all). o.nu / o.nv: subdivisions of the faces so the baked light has patches to land on.
 */
export function cbox(b, w, h, d, x, y, z, o = {}) {
  const half = [w / 2, h / 2, d / 2], c = Math.min(o.c ?? .06, half[0] * .9, half[1] * .9, half[2] * .9), C = [x, y, z], reg = o.reg || {}, only = o.faces || 'pz nz px nx py ny';
  const ink0 = b.c.slice(), faceReg = (k) => reg[k] || o.all || [0, 0, 1, 1];
  for (const [n, key, cs] of FACES) {
    if (!only.includes(key)) continue;
    const ax = n.findIndex((v) => v !== 0), q = cs.map((s3) => [0, 1, 2].map((i) => C[i] + s3[i] * (i === ax ? half[i] : half[i] - c)));
    if (o.inks && o.inks[key]) b.ink(o.inks[key]); else b.c = ink0.slice();
    b.region(...faceReg(key)); b.quad(q[0], q[1], q[2], q[3], o.nu || 1, o.nv || 1);
  }
  b.c = ink0.slice();
  if (c > 0 && !o.noEdge) {
    b.region(...(o.edge || [0, 0, 1, 1])); if (o.edgeInk) b.ink(o.edgeInk);
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      const n1 = FACES[i][0], n2 = FACES[j][0]; if (dot(n1, n2) !== 0 || !only.includes(FACES[i][1]) || !only.includes(FACES[j][1])) continue;
      const e = crs(n1, n2).map(Math.abs), ea = e.findIndex((v) => v !== 0), L = half[ea] - c, a1 = n1.findIndex((v) => v !== 0), a2 = n2.findIndex((v) => v !== 0);
      const P1 = (t) => add(add(add(C, V(n1, half[a1])), V(n2, half[a2] - c)), V(e, t)), P2 = (t) => add(add(add(C, V(n2, half[a2])), V(n1, half[a1] - c)), V(e, t));
      let quad = [P1(-L), P2(-L), P2(L), P1(L)];
      if (dot(crs(sub(quad[1], quad[0]), sub(quad[3], quad[0])), add(n1, n2)) < 0) quad = [quad[1], quad[0], quad[3], quad[2]];
      b.quad(quad[0], quad[1], quad[2], quad[3]);
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const s3 = [sx, sy, sz]; if (!(only.includes(sx > 0 ? 'px' : 'nx') && only.includes(sy > 0 ? 'py' : 'ny') && only.includes(sz > 0 ? 'pz' : 'nz'))) continue;
      const pt = (ax) => add(C, [sx * (ax === 0 ? half[0] : half[0] - c), sy * (ax === 1 ? half[1] : half[1] - c), sz * (ax === 2 ? half[2] : half[2] - c)]);
      let tri = [pt(0), pt(1), pt(2)]; if (dot(crs(sub(tri[1], tri[0]), sub(tri[2], tri[0])), s3) < 0) tri = [tri[1], tri[0], tri[2]];
      b.tri(tri[0], tri[1], tri[2], [0, 0], [1, 0], [.5, 1]);
    }
  }
  b.c = ink0; b.region(0, 0, 1, 1); return b;
}

/** A flat panel from four points, with the region and a subdivision. */
export function panel(b, a, bb, c, d, reg = [0, 0, 1, 1], nu = 1, nv = 1) { b.region(...reg); b.quad(a, bb, c, d, nu, nv); b.region(0, 0, 1, 1); return b; }

/** A tube along any axis from point a to point b (round things: pipes, tanks, chimneys). Smooth normals: build it on a Stat.b(material, 50). */
export function pipe(b, a, c, r, n = 8, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...c), d = B.clone().sub(A), L = d.length(); if (L < 1e-4) return b;
  d.normalize(); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), e = new THREE.Euler().setFromQuaternion(q, 'XYZ'), keep = b.m.clone();
  const m = new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1)); b.m.multiply(m); b.tube(r, r2, L, n, 0); b.m.copy(keep); return b;
}

// ---------------------------------------------------------------- painted textures. `cap` squeezes them small (the PS2 rule); the ground ones get more because they cover 25 m.
/**
 * A texture painted in metres. The ground shader reads map(world x / uM, world z / uM), so the pixel of world point (x, z) is ((x mod uM) / uM, (z mod uM) / uM).
 * `ox`, `oz`: the world point drawn at pixel (0, 0) (a multiple of uM). pre/post run in pixels, world in metres (it is drawn nine times so shapes crossing the seam wrap;
 * o.dxs / o.dzs list the shifts that are really needed when the content only crosses the seam on one axis, which makes the page load faster).
 */
export function worldTex(W, Hh, uM, ox, oz, { pre, world, post }, o = {}) {
  return tex(W, Hh, (g) => {
    if (pre) pre(g, W, Hh);
    // canvas row = Hh - z * k: the texture is read upside down (flipY), so draw with y mirrored and text comes out the right way up from the camera
    for (const dx of o.dxs || [0, uM, -uM]) for (const dz of o.dzs || [0, uM, -uM]) { g.save(); g.translate(0, Hh); g.scale(W / uM, -Hh / uM); g.translate(-ox + dx, -oz + dz); world(g); g.restore(); }
    if (post) post(g, W, Hh);
  }, { cap: Math.max(W, Hh), aniso: 8, ...o });
}
export const poly = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
/** Text laid on the ground in metres (the font size is in metres). */
export function ground(g, s, x, z, size, color, rot = 0) { g.save(); g.translate(x, z); g.rotate(rot); g.font = `400 ${size}px "Archivo Black"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, 0, 0); g.restore(); }
/** Hatched hazard stripes in a rectangle of the world (metres). */
export function hazardRect(g, x0, z0, x1, z1, w = .35, a = .9, c1 = 'rgba(232,184,46,', c2 = 'rgba(24,20,32,') {
  g.save(); g.beginPath(); g.rect(x0, z0, x1 - x0, z1 - z0); g.clip(); const L = (x1 - x0) + (z1 - z0);
  for (let k = -2; k < L / w + 2; k++) { g.fillStyle = (k % 2 ? c1 : c2) + a + ')'; g.beginPath(); g.moveTo(x0 + k * w, z0); g.lineTo(x0 + (k + 1) * w, z0); g.lineTo(x0 + (k + 1) * w - (z1 - z0), z1); g.lineTo(x0 + k * w - (z1 - z0), z1); g.fill(); } g.restore();
}

// ================================================================ ZONE 5: the freight yard
// One atlas for the containers, wagons, warehouse and crates (512 x 640 painted, squeezed to 320).
const DESIGNS = [
  { base: '#b04a36', ink: '#f2e8d6', name: 'HOLLOWAY', code: 'HLWY', band: '#7a2a20' }, { base: '#34649c', ink: '#f0f0f4', name: 'STYX LINE', code: 'STYX', band: '#1e3c66' },
  { base: '#3e8a5a', ink: '#f4f0dc', name: 'PALE HORSE', code: 'PHRS', band: '#245a38' }, { base: '#d08a2c', ink: '#2a1c14', name: 'DEADWEIGHT', code: 'DWGT', band: '#9a5e18' },
  { base: '#c8b648', ink: '#2a2418', name: 'INK EXPRESS', code: 'INKX', band: '#8a7c22' }, { base: '#8c929e', ink: '#c82a2e', name: 'CRYPT CARGO', code: 'CRYP', band: '#5a606c' },
  { base: '#5a3c6a', ink: '#f0e6f4', name: 'MORTIS', code: 'MRTS', band: '#38224a' }, { base: '#2c7c84', ink: '#f6f2e0', name: 'REAPER SHIP', code: 'RPSH', band: '#1a5258' },
];
export const NDESIGN = DESIGNS.length;
function paintSide(g, x, y, w, h, D, seed) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, D.base);
  for (let k = 0; k < w / 8; k++) { rect(g, k * 8, 0, 3, h, 'rgba(255,255,255,.11)'); rect(g, k * 8 + 5, 0, 3, h, 'rgba(0,0,0,.20)'); }
  shade(g, 0, 0, w, h, 'rgba(255,255,255,.10)', 'rgba(0,0,0,.12)');
  rect(g, 0, 0, w, 8, 'rgba(0,0,0,.34)'); rect(g, 0, 8, w, 2, 'rgba(255,255,255,.16)'); rect(g, 0, h - 10, w, 10, 'rgba(0,0,0,.4)'); rect(g, 0, h - 11, w, 1, 'rgba(255,255,255,.14)');
  rect(g, 0, h * .66, w, 5, D.band); rect(g, 0, h * .66 + 8, w, 2, D.band);                                      // a painted band
  words(g, D.name, w * .46, h * .38, 40, D.ink, { max: w * .78 });
  g.fillStyle = D.ink; g.beginPath(); g.moveTo(w * .09, h * .5); g.lineTo(w * .15, h * .27); g.lineTo(w * .21, h * .5); g.closePath(); g.fill();   // a little house flag
  words(g, `${D.code} ${(400000 + seed * 91357) % 999999} 4`, w * .2, h - 22, 11, 'rgba(240,236,224,.85)', { max: w * .34 }); words(g, '22G1', w * .88, h - 22, 11, 'rgba(240,236,224,.8)', { max: 40 });
  for (let i = 0; i < 9; i++) { const sx = rnd() * w, L = 12 + rnd() * 50; shade(g, sx, 10, 2 + rnd() * 3, L, 'rgba(110,52,20,.55)', 'rgba(110,52,20,0)'); }   // rust runs from the top rail
  for (let i = 0; i < 6; i++) { const sx = rnd() * w, sy = 14 + rnd() * (h - 30); rect(g, sx, sy, 8 + rnd() * 26, 4 + rnd() * 10, `rgba(0,0,0,${.06 + rnd() * .1})`); }   // dents and scuffs
  for (let i = 0; i < 3; i++) { const px = 14 + rnd() * (w - 70), pw = 26 + rnd() * 44, ph = h * (.26 + rnd() * .3), py = 12 + rnd() * (h - ph - 26); rect(g, px, py, pw, ph, `rgba(${rnd() < .5 ? '255,255,255' : '0,0,0'},.10)`); rect(g, px, py, pw, 1, 'rgba(0,0,0,.28)'); rect(g, px, py + ph, pw, 1, 'rgba(255,255,255,.14)'); }   // repainted panels
  for (let i = 0; i < 5; i++) { const dx = 10 + rnd() * (w - 30), dy = 16 + rnd() * (h - 44), r = 6 + rnd() * 10; shade(g, dx - r, dy - r * .6, r * 2, r * 1.2, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.26)'); rect(g, dx - r, dy - r * .6, r * 2, 1, 'rgba(0,0,0,.32)'); rect(g, dx - r * .8, dy + r * .6, r * 1.6, 1, 'rgba(255,255,255,.22)'); }   // dents with a dark top lip and a lit lower lip
  for (let i = 0; i < 16; i++) blot(g, rnd() * w, h - 14 + rnd() * 8, 4 + rnd() * 9, 0x7a3a18, .5); blot(g, 4, 10, 11, 0x7a3a18, .55); blot(g, w - 4, 10, 11, 0x7a3a18, .55); blot(g, w * .5, 6, 14, 0x7a3a18, .3);   // rust at the foot, at the corners and along the top rail
  rect(g, w * .62, h * .52, 20, 9, 'rgba(30,28,36,.55)'); words(g, 'CSC', w * .62 + 10, h * .52 + 4.5, 8, 'rgba(235,232,220,.85)', { max: 18 });                 // the safety approval plate
  speckle(g, 0, 0, w, h, 260, .22, .12, 2); grime(g, 0, 0, w, h, 30, .2); g.restore();
}
function paintEnd(g, x, y, w, h, door) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#d6d4dc');
  for (let k = 0; k < w / 8; k++) { rect(g, k * 8, 0, 3, h, 'rgba(255,255,255,.2)'); rect(g, k * 8 + 5, 0, 3, h, 'rgba(0,0,0,.2)'); }
  rect(g, 0, 0, w, 8, 'rgba(0,0,0,.4)'); rect(g, 0, h - 10, w, 10, 'rgba(0,0,0,.45)');
  if (door) { rect(g, w / 2 - 2, 8, 4, h - 18, 'rgba(0,0,0,.45)'); for (const q of [.2, .8]) { rect(g, w * q - 2, 8, 4, h - 18, 'rgba(30,26,34,.5)'); } rect(g, 8, h * .5, w - 16, 3, 'rgba(0,0,0,.28)'); words(g, '22G1', w * .72, h - 22, 10, 'rgba(30,26,34,.7)', { max: 36 }); }
  speckle(g, 0, 0, w, h, 140, .25, .1, 2); grime(g, 0, 0, w, h, 20, .25); g.restore();
}
function paintRoof(g, x, y, w, h) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#d6d4dc');
  for (let k = 0; k < h / 8; k++) { rect(g, 0, k * 8, w, 3, 'rgba(255,255,255,.22)'); rect(g, 0, k * 8 + 5, w, 3, 'rgba(0,0,0,.22)'); }
  for (let i = 0; i < 6; i++) blot(g, rnd() * w, rnd() * h, 8 + rnd() * 14, 0x8a4a22, .45); speckle(g, 0, 0, w, h, 160, .3, .14, 2); g.restore();
}
function paintClad(g, x, y, w, h) {                 // corrugated wall sheeting, light, to be tinted
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#d4d6de');
  for (let k = 0; k < w / 6; k++) { rect(g, k * 6, 0, 2, h, 'rgba(255,255,255,.28)'); rect(g, k * 6 + 3, 0, 3, h, 'rgba(0,0,0,.2)'); }
  rect(g, 0, h * .5, w, 3, 'rgba(0,0,0,.18)'); for (let i = 0; i < 14; i++) shade(g, rnd() * w, 0, 2 + rnd() * 4, h * (.2 + rnd() * .7), 'rgba(60,40,30,.38)', 'rgba(60,40,30,0)');
  speckle(g, 0, 0, w, h, 140, .25, .1, 2); grime(g, 0, 0, w, h, 24, .26); g.restore();
}
function paintRoller(g, x, y, w, h) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#9a9eaa');
  for (let k = 0; k < h / 5; k++) { rect(g, 0, k * 5, w, 2, 'rgba(255,255,255,.2)'); rect(g, 0, k * 5 + 2, w, 3, 'rgba(0,0,0,.28)'); }
  rect(g, 0, h - 12, w, 12, '#1c1a24'); hazardRect(g, 0, h - 12, w, h, 7, 1); rect(g, 0, 0, 4, h, 'rgba(0,0,0,.4)'); rect(g, w - 4, 0, 4, h, 'rgba(0,0,0,.4)');
  for (let i = 0; i < 8; i++) shade(g, rnd() * w, 4, 3, 10 + rnd() * 40, 'rgba(120,70,30,.4)', 'rgba(120,70,30,0)'); speckle(g, 0, 0, w, h, 90, .3, .1, 2); g.restore();
}
function paintTar(g, x, y, w, h) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#4c4a56');
  for (let k = 0; k < w / 16; k++) rect(g, k * 16, 0, 2, h, 'rgba(0,0,0,.35)'); for (let k = 0; k < 4; k++) rect(g, 0, k * h / 4, w, 2, 'rgba(0,0,0,.28)');
  for (let i = 0; i < 7; i++) rect(g, rnd() * w, rnd() * h, 14 + rnd() * 34, 8 + rnd() * 20, `rgba(${rnd() < .5 ? '70,66,82' : '30,28,38'},.55)`);
  for (let i = 0; i < 9; i++) blot(g, rnd() * w, rnd() * h, 6 + rnd() * 10, 0x8ab0c0, .2);        // wet patches
  words(g, 'W5', w * .5, h * .5, 54, 'rgba(236,232,220,.8)', { max: w * .5 }); rect(g, w * .2, h * .5 + 26, w * .6, 3, 'rgba(236,232,220,.7)'); speckle(g, 0, 0, w, h, 240, .3, .14, 2); grime(g, 0, 0, w, h, 24, .2); g.restore();
}
function paintPlanks(g, x, y, w, h, tone = '#a47a4c') {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, tone);
  for (let k = 0; k < h / 7; k++) { rect(g, 0, k * 7, w, 1, 'rgba(30,16,8,.7)'); rect(g, rnd() * w, k * 7 + 2, 8 + rnd() * 20, 1, 'rgba(70,40,18,.35)'); if (k % 2) rect(g, rnd() * w, k * 7, 1, 7, 'rgba(30,16,8,.6)'); }
  speckle(g, 0, 0, w, h, 100, .25, .1, 1); grime(g, 0, 0, w, h, 14, .25); g.restore();
}
function paintTank(g, x, y, w, h) {                  // a tank wagon: dark steel, a white band, a placard, stencils
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#2e3040'); shade(g, 0, 0, w, h, 'rgba(255,255,255,.10)', 'rgba(0,0,0,.16)');
  for (let k = 0; k < 6; k++) rect(g, k * w / 6 + 2, 0, 2, h, 'rgba(0,0,0,.35)');
  rect(g, 0, h * .5 - 5, w, 10, '#e8e2d2'); g.fillStyle = '#e8b82a'; g.beginPath(); g.moveTo(w * .5, h * .12); g.lineTo(w * .62, h * .3); g.lineTo(w * .5, h * .48); g.lineTo(w * .38, h * .3); g.closePath(); g.fill();
  words(g, '1202', w * .5, h * .3, 10, '#1c1a24', { max: 24 }); words(g, 'INK  NOT FOR DRINKING', w * .5, h * .78, 11, '#e8e2d2', { max: w * .8 }); for (let i = 0; i < 12; i++) shade(g, rnd() * w, 0, 2 + rnd() * 3, h * (.2 + rnd() * .5), 'rgba(120,70,30,.35)', 'rgba(120,70,30,0)');
  speckle(g, 0, 0, w, h, 160, .3, .12, 1); grime(g, 0, 0, w, h, 24, .26); g.restore();
}
function paintBox(g, x, y, w, h) {                    // cardboard boxes, strapped, light, to be tinted
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#d6b88c');
  for (let i = 0; i < 4; i++) { rect(g, i * w / 4, 0, 2, h, 'rgba(60,36,18,.45)'); } rect(g, 0, h * .45, w, 5, 'rgba(240,230,200,.55)'); rect(g, 0, 0, w, 2, 'rgba(255,255,255,.2)');
  words(g, 'FRAGILE', w * .25, h * .75, 9, 'rgba(60,30,20,.7)', { max: w * .4 }); speckle(g, 0, 0, w, h, 70, .25, .1, 1); g.restore();
}
function paintSteel(g, x, y, w, h) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#a4a8b6'); shade(g, 0, 0, w, h, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.2)');
  for (let i = 0; i < 12; i++) shade(g, rnd() * w, 0, 3, h * (.3 + rnd() * .6), 'rgba(110,56,26,.45)', 'rgba(110,56,26,0)'); speckle(g, 0, 0, w, h, 140, .3, .12, 1); grime(g, 0, 0, w, h, 14, .24); g.restore();
}
function paintPlate(g, x, y, w, h) {                  // the data panel on a wagon's solebar: tare, load, number
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#26242c'); rect(g, 1, 1, w - 2, 1, 'rgba(255,255,255,.2)');
  words(g, 'TARE 24.6 T', w * .2, 8, 9, '#e8e2d2', { max: 46 }); words(g, 'LOAD 62 T', w * .2, 18, 9, '#e8e2d2', { max: 46 }); words(g, '31 70 4821 903-6', w * .66, 9, 10, '#f2e6c0', { max: 72 }); rect(g, w * .45, 15, w * .5, 2, '#c8302a'); words(g, 'HLWY RAIL', w * .7, 20, 6, '#c8c4b4', { max: 50 });
  speckle(g, 0, 0, w, h, 40, .3, .1, 1); g.restore();
}
function paintHazard(g, x, y, w, h) { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#1c1a24'); hazardRect(g, 0, 0, w, h, 9, 1); speckle(g, 0, 0, w, h, 60, .3, .1, 1); g.restore(); }

/** Shelf-packs cells {id, w, h, paint(g, x, y, w, h)} into an atlas W wide. Returns { map, R } with R[id] = the uv region. */
export function packAtlas(W, cells, o = {}) {
  let x = 0, y = 0, rowH = 0; for (const c of cells) { if (x + c.w > W) { x = 0; y += rowH + 2; rowH = 0; } c.x = x; c.y = y; x += c.w + 2; rowH = Math.max(rowH, c.h); }
  const H = y + rowH, R = {}; for (const c of cells) R[c.id] = region(W, H, c.x, c.y, c.w, c.h);
  const map = tex(W, H, (g) => { rect(g, 0, 0, W, H, '#8a8a96'); for (const c of cells) c.paint(g, c.x, c.y, c.w, c.h); }, { cap: Math.round(Math.max(W, H) * (o.squeeze ?? .55)), ...(o.tex || {}) });
  return { map, R, W, H };
}
/** Small signs that live in the yard atlas (so they cost no draw call of their own): key -> [label, background, ink, second line] */
export const ATLAS_SIGNS = { visitors: ['ALL VISITORS', '#c8282c', '#f4efe0', 'REPORT HERE'], gate4: ['GATE 4', '#1c1a24', '#ffd23a', ''], crane: ['CRANE', '#1c1a24', '#ffd23a', 'KEEP CLEAR'], fire: ['FIRE', '#c8302a', '#f4efe0', ''],
  dock1: ['DOCK 1', '#1c1a24', '#ffd23a', ''], dock2: ['DOCK 2', '#1c1a24', '#ffd23a', ''], dock3: ['DOCK 3', '#1c1a24', '#ffd23a', ''], danger: ['DANGER', '#c8282c', '#f4efe0', 'OVERHEAD LOAD'], track: ['TRACK', '#e0a41e', '#1c1a24', 'KEEP CLEAR'] };
function paintSignCell(g, x, y, w, h, label, bg, fg, sub) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, bg); g.strokeStyle = fg; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6);
  words(g, label, w / 2, sub ? 14 : h / 2, sub ? 16 : 20, fg, { max: w - 14 }); if (sub) words(g, sub, w / 2, 27, 8, fg, { max: w - 16 }); speckle(g, 0, 0, w, h, 30, .3, .1, 1); grime(g, 0, 0, w, h, 4, .3); g.restore();
}
/** A sign from the atlas, facing 'pz', 'nz', 'px' or 'nx' (the same facings as signPanel). */
export function atlasSign(S, key, x, y, z, w, h, facing) {
  const Y = yardAtlas(), b = S.b(Y.mat).ink('#ffffff'), hw = w / 2, hh = h / 2; b.region(...Y.R['sg_' + key]);
  if (facing === 'pz') b.quad([x - hw, y - hh, z], [x + hw, y - hh, z], [x + hw, y + hh, z], [x - hw, y + hh, z]);
  else if (facing === 'nz') b.quad([x + hw, y - hh, z], [x - hw, y - hh, z], [x - hw, y + hh, z], [x + hw, y + hh, z]);
  else if (facing === 'px') b.quad([x, y - hh, z + hw], [x, y - hh, z - hw], [x, y + hh, z - hw], [x, y + hh, z + hw]);
  else b.quad([x, y - hh, z - hw], [x, y - hh, z + hw], [x, y + hh, z + hw], [x, y + hh, z - hw]);
  b.region(0, 0, 1, 1); return b;
}
let yardAtlasMemo = null;
/** The yard atlas and the regions in it. */
export function yardAtlas() {
  if (yardAtlasMemo) return yardAtlasMemo;
  const cells = DESIGNS.map((D, i) => ({ id: 'side' + i, w: 256, h: 110, paint: (g, x, y, w, h) => paintSide(g, x, y, w, h, D, i + 1) }));
  cells.push({ id: 'door', w: 112, h: 120, paint: (g, x, y, w, h) => paintEnd(g, x, y, w, h, true) }, { id: 'blank', w: 112, h: 120, paint: (g, x, y, w, h) => paintEnd(g, x, y, w, h, false) },
    { id: 'croof', w: 224, h: 90, paint: paintRoof }, { id: 'tar', w: 230, h: 180, paint: paintTar }, { id: 'clad', w: 128, h: 64, paint: paintClad }, { id: 'roller', w: 80, h: 90, paint: paintRoller },
    { id: 'planks', w: 70, h: 60, paint: paintPlanks }, { id: 'tank', w: 70, h: 60, paint: paintTank }, { id: 'box', w: 70, h: 36, paint: paintBox }, { id: 'steel', w: 70, h: 36, paint: paintSteel },
    { id: 'hazard', w: 64, h: 30, paint: paintHazard }, { id: 'white', w: 40, h: 30, paint: (g, x, y, w, h) => rect(g, x, y, w, h, '#ffffff') },
    { id: 'plate', w: 128, h: 24, paint: paintPlate });
  for (const [k, [label, bg, fg, sub]] of Object.entries(ATLAS_SIGNS)) cells.push({ id: 'sg_' + k, w: 96, h: 36, paint: (g, x, y, w, h) => paintSignCell(g, x, y, w, h, label, bg, fg, sub) });
  const A = packAtlas(640, cells, { squeeze: .5 });
  return yardAtlasMemo = { map: A.map, R: A.R, mat: bmat(A.map), matEnv: bmat(A.map, { env: .25 }) };
}

// ---------------------------------------------------------------- helpers shared by the models
const PLAIN = () => bmat(null), GLOWY = (k = 1.5) => bmat(null, { glow: k }), STEELM = () => bmat(null, { env: .35 });
/** local (lx, lz) of a prop turned by rot at (x, z) -> world, the same turn the sim uses. */
export const rotPt = (x, z, rot, lx, lz) => [x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot)];
/** a wheel set seen from the side: discs on the z axis */
function wheel(S, x, y, z, r, w = .12, ink = '#1c1a22') { const b = S.b(PLAIN(), 40); b.ink(ink); pipe(b, [x, y, z - w / 2], [x, y, z + w / 2], r, 12); b.ink('#6a6674'); pipe(b, [x, y, z - w / 2 - .01], [x, y, z + w / 2 + .01], r * .38, 8); }
const box = (b, w, h, d, x, y, z, ink) => { if (ink) b.ink(ink); return b.box(w, h, d, x, y, z); };

export function container(S, x, y0, z, rot, design, o = {}) {
  const Y = yardAtlas(), R = Y.R, W = 6.1, Hh = 2.6, Dp = 2.44, i = design % NDESIGN, D = DESIGNS[i], side = R['side' + i];
  S.at(x, y0, z, rot); const b = S.b(Y.mat).ink('#ffffff');
  cbox(b, W, Hh, Dp, 0, Hh / 2, 0, { c: .06, reg: { pz: side, nz: side, px: R.door, nx: R.blank, py: R.croof, ny: R.steel }, inks: { px: D.base, nx: D.base, py: D.base, ny: '#55525f' }, edge: R.steel, edgeInk: '#4a4856', nu: 3, nv: 1 });
  const p = S.b(PLAIN()); p.ink('#34323e');
  for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) cbox(p, .24, .22, .24, sx * (W / 2 - .1), sy ? Hh - .1 : .1, sz * (Dp / 2 - .1), { c: .04 });    // corner castings
  p.ink('#4a4854'); for (const zz of [-.9, -.3, .3, .9]) { p.box(.06, 2.3, .07, W / 2 + .035, 1.3, zz); p.box(.1, .12, .1, W / 2 + .06, 1.0, zz); }   // locking rods and cams on the door end
  p.box(.08, .1, Dp - .2, W / 2 + .03, .2, 0); p.box(.08, .1, Dp - .2, W / 2 + .03, 2.4, 0);
  containerGear(S, W, Hh, Dp, D, R, o);
  S.at(); return D;
}
/** raised ribs on a flat face: n vertical ridges (a crest of width w and depth d) from y0 to y1, spread over x0..x1 at z0. dir = +1 faces +z, -1 faces -z */
export function ribs(b, x0, x1, y0, y1, z0, dir, n, d = .035, w = .09) {
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + .5) * (x1 - x0) / n, xs = [cx - w * .8, cx - w * .4, cx + w * .4, cx + w * .8], zs = [z0, z0 + dir * d, z0 + dir * d, z0], o = dir > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
    for (let k = 0; k < 3; k++) { const a = o[k], c = o[k + 1]; b.quad([xs[a], y0, zs[a]], [xs[c], y0, zs[c]], [xs[c], y1, zs[c]], [xs[a], y1, zs[a]]); }
  }
  return b;
}
function containerGear(S, W, Hh, Dp, D, R, o) {
  const Y = yardAtlas(), rb = S.b(Y.mat).region(...R.white).ink(D.base);
  for (const dz of [-1, 1]) { rb.ink(dz > 0 ? D.base : D.band); ribs(rb, -W / 2 + .3, W / 2 - .3, .3, Hh - .3, dz * (Dp / 2 + .004), dz, 28, .035, .1); }
  rb.region(0, 0, 1, 1);
  const p = S.b(PLAIN()); p.ink('#3a3844');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(.13, Hh - .3, .1, sx * (W / 2 - .09), Hh / 2, sz * (Dp / 2 + .01));        // the corner posts
  p.ink('#2a2830'); for (const sz of [-1, 1]) for (const x of [-1.15, 1.15]) p.box(.5, .12, .05, x, .27, sz * (Dp / 2 + .03));     // forklift pockets
  p.ink('#4a4854'); for (const sz of [-1, 1]) { p.box(W - .5, .1, .08, 0, Hh - .09, sz * (Dp / 2 + .02)); p.box(W - .5, .1, .08, 0, .12, sz * (Dp / 2 + .02)); }   // top and bottom side rails
  p.ink('#c8c4b4'); p.box(.04, .22, .16, W / 2 + .06, 1.2, .74); p.ink('#e8e2d2'); p.box(.04, .16, .3, W / 2 + .06, 1.9, -.3);          // a seal and the data plate on the door end
  p.ink('#3a3844'); for (const sz of [-.9, .9]) for (const y of [.5, 1.2, 2.0]) p.box(.08, .1, .1, W / 2 + .05, y, sz);                     // door hinges
}


/** what hangs under and round a wagon: brake gear, axleboxes and springs, round buffer heads, coupling hooks and chain links, air hoses, hand brake, number plates */
function wagonGear(S, p) {
  const Y = yardAtlas(), R = Y.R, tank = p.kind === 'tank'; S.at(p.x, 0, p.z, p.rot);
  const pl = S.b(PLAIN()), rd = S.b(PLAIN(), 50), pt = S.b(Y.mat).ink('#ffffff');
  // under the floor: the brake reservoir and cylinder between the bogies, and the rods that run to each bogie
  pipe(rd.ink('#5a5864'), [-.9, .36, .38], [.5, .36, .38], .2, 10); pipe(rd.ink('#4a4854'), [-.5, .38, -.4], [.3, .38, -.4], .16, 8);
  pl.ink('#3a3844'); cbox(pl, .5, .2, .3, 1.0, .38, -.38, { c: .03 }); pl.box(3.2, .04, .05, 0, .5, .12); pl.box(.04, .04, .6, 1.4, .5, 0); pl.box(.04, .04, .6, -1.4, .5, 0);
  // each wheelset: axleboxes outside the wheels with a leaf spring over them
  for (const sx of [-2.05, 2.05]) for (const sz of [-1, 1]) { for (const ax of [-.65, .65]) cbox(pl.ink('#26242c'), .26, .22, .16, sx + ax, .43, sz * 1.0, { c: .03 }); pl.ink('#4a4854'); pl.box(1.5, .04, .1, sx, .62, sz * .98); pl.box(1.1, .04, .1, sx, .66, sz * .98); pl.box(.06, .2, .06, sx - .72, .52, sz * .98); pl.box(.06, .2, .06, sx + .72, .52, sz * .98); }
  // the buffer heads are round discs on the rods, and the coupling is a hook with chain links between the wagons
  const e = S.b(PLAIN(), 50);
  for (const sx of [-1, 1]) {
    const coupled = tank ? sx > 0 : sx < 0, hx = sx * (coupled ? 3.27 : 3.45);
    for (const sz of [-.8, .8]) pipe(e.ink('#7a7884'), [hx - sx * .04, .76, sz], [hx + sx * .03, .76, sz], .2, 10);
    pl.ink('#2a2830'); cbox(pl, .5, .1, .16, sx * 3.35, .5, 0, { c: .02 }); pl.ink('#4a4854'); cbox(pl, .12, .12, .3, sx * 3.5, .5, 0, { c: .02 });
    if (coupled) { e.ink('#3a3844'); for (let k = 0; k < 3; k++) pipe(e, [sx * (3.2 + k * .06), .56, -.07], [sx * (3.2 + k * .06), .56, .07], .08, 8); }
    e.ink('#6a2824'); pipe(e, [sx * 3.3, .62, -.5], [sx * 3.4, .5, -.58], .035, 6); pipe(e.ink('#e0a41e'), [sx * 3.4, .5, -.58], [sx * 3.42, .38, -.58], .045, 6);    // the air hose
  }
  // the hand brake: a staff with a wheel at one end, and the data plates on the solebars
  const hb = S.b(PLAIN(), 50); hb.ink('#5a5864'); pipe(hb, [-2.95, .9, -1.1], [-2.95, 1.7, -1.1], .03, 6);
  for (let k = 0; k < 4; k++) { const a = k * .785; pipe(hb, [-2.95 - Math.cos(a) * .17, 1.72, -1.1 - Math.sin(a) * .17], [-2.95 + Math.cos(a) * .17, 1.72, -1.1 + Math.sin(a) * .17], .02, 4); }
  pt.region(...R.plate); pt.quad([-1.0, .56, 1.02], [1.0, .56, 1.02], [1.0, .76, 1.02], [-1.0, .76, 1.02]); pt.quad([1.0, .56, -1.02], [-1.0, .56, -1.02], [-1.0, .76, -1.02], [1.0, .76, -1.02]); pt.region(0, 0, 1, 1);
  S.at();
}

export function tankWagon(S, p) {
  const Y = yardAtlas(), R = Y.R; S.at(p.x, 0, p.z, p.rot); const f = S.b(PLAIN());
  cbox(f.ink('#2c2a34'), 6.2, .3, 2.0, 0, .66, 0, { c: .04 }); cbox(f, 6.1, .14, .5, 0, .5, 0, { c: .03 }); f.ink('#6a2a2a'); for (const sx of [-1, 1]) cbox(f, .24, .42, 2.4, sx * 3.0, .76, 0, { c: .04 });
  f.ink('#4a4854'); for (const sx of [-1, 1]) for (const sz of [-.8, .8]) { pipe(S.b(PLAIN(), 40).ink('#3a3844'), [sx * 3.1, .76, sz], [sx * (sx > 0 ? 3.2 : 3.38), .76, sz], .15, 8); cbox(f, .08, .3, .3, sx * (sx > 0 ? 3.24 : 3.42), .76, sz, { c: .02 }); }
  for (const sx of [-2.05, 2.05]) { cbox(f.ink('#22202a'), 1.9, .26, 1.8, sx, .4, 0, { c: .04 }); for (const ax of [-.65, .65]) for (const sz of [-.88, .88]) wheel(S, sx + ax, .43, sz, .43); }
  const t = S.b(Y.mat, 50).ink('#ffffff'); t.region(...R.tank); pipe(t, [-2.7, 1.6, 0], [2.7, 1.6, 0], .85, 16); t.region(0, 0, 1, 1);
  const r = S.b(PLAIN(), 50).ink('#24222c'); for (const x of [-2.2, -.75, .75, 2.2]) pipe(r, [x - .06, 1.6, 0], [x + .06, 1.6, 0], .89, 16);
  pipe(r.ink('#3a3844'), [0, 2.4, 0], [0, 2.62, 0], .4, 10); pipe(r.ink('#4a4854'), [0, 2.62, 0], [0, 2.68, 0], .32, 10);
  const g = S.b(Y.mat); g.region(...R.steel); cbox(g.ink('#7a7e8c'), 4.6, .05, .5, 0, 2.5, 0, { c: .01, all: R.steel, noEdge: true }); g.ink('#3a3844'); for (const x of [-2.2, 0, 2.2]) for (const z of [-.25, .25]) g.box(.05, .45, .05, x, 2.75, z);
  g.ink('#8a8e9a'); g.box(4.6, .04, .04, 0, 2.98, -.25); g.box(4.6, .04, .04, 0, 2.98, .25);
  for (const z of [-.18, .18]) g.box(.05, 1.8, .05, 3.15, 1.6, z); for (let k = 0; k < 6; k++) g.box(.05, .05, .4, 3.15, .8 + k * .3, 0);   // a ladder on the end
  wagonGear(S, p); S.at();
}
export function flatWagon(S, p) {
  const Y = yardAtlas(), R = Y.R; S.at(p.x, 0, p.z, p.rot); const f = S.b(PLAIN());
  cbox(f.ink('#2c2a34'), 6.2, .3, 2.0, 0, .66, 0, { c: .04 }); f.ink('#6a2a2a'); for (const sx of [-1, 1]) cbox(f, .24, .42, 2.4, sx * 3.0, .76, 0, { c: .04 });
  for (const sx of [-1, 1]) for (const sz of [-.8, .8]) { pipe(S.b(PLAIN(), 40).ink('#3a3844'), [sx * 3.1, .76, sz], [sx * (sx < 0 ? 3.2 : 3.38), .76, sz], .15, 8); cbox(f.ink('#4a4854'), .08, .3, .3, sx * (sx < 0 ? 3.24 : 3.42), .76, sz, { c: .02 }); }
  for (const sx of [-2.05, 2.05]) { cbox(f.ink('#22202a'), 1.9, .26, 1.8, sx, .4, 0, { c: .04 }); for (const ax of [-.65, .65]) for (const sz of [-.88, .88]) wheel(S, sx + ax, .43, sz, .43); }
  const d = S.b(Y.mat).ink('#ffffff'); cbox(d, 6.4, .2, 2.5, 0, .9, 0, { c: .04, reg: { py: R.planks, pz: R.steel, nz: R.steel, px: R.steel, nx: R.steel }, edge: R.steel, edgeInk: '#4a4854', nu: 3 });
  f.ink('#4a4854'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { f.box(.1, .9, .1, sx * 3.05, 1.45, sz * 1.2); }
  f.ink('#5a5864'); f.box(.08, .08, 1.6, 3.1, 1.2, 0); f.box(.05, 1.3, .05, -3.0, 1.55, 1.1); pipe(S.b(PLAIN(), 40).ink('#6a2a2a'), [-3.0, 2.2, 1.1 - .2], [-3.0, 2.2, 1.1 + .2], .32, 10);
  const [cx, cz] = rotPt(p.x, p.z, p.rot, 0, 0); container(S, cx, 1.0, cz, p.rot, p.design ?? 3); wagonGear(S, p); S.at();
}

const SIGNS = new Map();
/** A painted sign (baked material). bg and fg are css colours; sub is a smaller second line. */
export function signMat(label, bg = '#1c1a24', fg = '#ffe23e', sub = '', o = {}) {
  const k = label + bg + fg + sub; if (SIGNS.has(k)) return SIGNS.get(k);
  const t = tex(128, 48, (g) => { rect(g, 0, 0, 128, 48, bg); rect(g, 2, 2, 124, 44, 'rgba(0,0,0,0)'); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(5, 5, 118, 38); words(g, label, 64, sub ? 20 : 25, sub ? 22 : 28, fg, { max: 108 }); if (sub) words(g, sub, 64, 37, 11, fg, { max: 104 }); speckle(g, 0, 0, 128, 48, 60, .3, .1, 1); grime(g, 0, 0, 128, 48, 8, .3); }, { cap: 128 });
  const m = bmat(t, o); SIGNS.set(k, m); return m;
}
export function signPanel(S, label, x, y, z, w, h, facing, bg, fg, sub, o) {   // facing: 'pz' (looks +z), 'nz', 'px', 'nx'
  const b = S.b(signMat(label, bg, fg, sub, o)); b.ink('#ffffff'); const hw = w / 2, hh = h / 2;
  if (facing === 'pz') b.quad([x - hw, y - hh, z], [x + hw, y - hh, z], [x + hw, y + hh, z], [x - hw, y + hh, z]);
  else if (facing === 'nz') b.quad([x + hw, y - hh, z], [x - hw, y - hh, z], [x - hw, y + hh, z], [x + hw, y + hh, z]);
  else if (facing === 'px') b.quad([x, y - hh, z + hw], [x, y - hh, z - hw], [x, y + hh, z - hw], [x, y + hh, z + hw]);
  else b.quad([x, y - hh, z - hw], [x, y - hh, z + hw], [x, y + hh, z + hw], [x, y + hh, z - hw]);
}

// The camera looks from the south and high, so a tall block hides the ground north of it (about two thirds of its height). Everything the hero runs round stays low:
// the warehouse is 3 m, the furnaces 2.7 m, and the tall things (chimneys, the crane, pipes) are thin.
/** x of the three roller doors on the warehouse's south face, from its middle (the spacing pass made the building 7.2 m wide, so the doors moved 0.4 m closer) */
export const WH_DOORS = [-2.4, 0, 2.4];
export function warehouse(S, p) {
  const Y = yardAtlas(), R = Y.R, hx = p.hx, hz = p.hz, Hw = 2.55, Y0 = .35, Yr = Y0 + Hw, DH = 1.95; S.at(p.x, 0, p.z, p.rot);
  const b = S.b(Y.mat).ink('#ffffff');
  cbox(b, hx * 2 + .12, Y0, hz * 2 + .12, 0, Y0 / 2, 0, { c: .05, all: R.steel, inks: { pz: '#7e7c8a', nz: '#7e7c8a', px: '#7e7c8a', nx: '#7e7c8a', py: '#7e7c8a' } });
  cbox(b, hx * 2, Hw, hz * 2, 0, Y0 + Hw / 2, 0, { c: .05, faces: 'pz nz px nx', all: R.clad, inks: { pz: '#8a98b8', nz: '#7e8cac', px: '#8290b0', nx: '#8290b0' }, edge: R.steel, edgeInk: '#5a5e72', nu: 4, nv: 2 });
  cbox(b, hx * 2 + .36, .3, hz * 2 + .36, 0, Yr + .15, 0, { c: .05, reg: { py: R.tar, pz: R.steel, nz: R.steel, px: R.steel, nx: R.steel, ny: R.steel }, inks: { py: '#ffffff', pz: '#9a9eac', nz: '#9a9eac', px: '#9a9eac', nx: '#9a9eac' }, edge: R.steel, edgeInk: '#6a6e7c', nu: 4, nv: 3 });
  const top = Yr + .3, pl = S.b(PLAIN());
  pl.ink('#868a98'); for (const sz of [-1, 1]) cbox(pl, hx * 2 + .36, .26, .14, 0, top + .11, sz * (hz + .1), { c: .03 }); for (const sx of [-1, 1]) cbox(pl, .14, .26, hz * 2 + .36, sx * (hx + .1), top + .11, 0, { c: .03 });   // the parapet
  pl.ink('#8a8e9c'); for (const [x, z, w, d] of [[-2.7, -.9, 1.5, 1.1], [2.5, 1.7, 1.3, 1.0]]) { cbox(pl, w, .6, d, x, top + .3, z, { c: .04 }); pipe(S.b(PLAIN(), 40).ink('#22202a'), [x, top + .61, z], [x, top + .66, z], Math.min(w, d) * .38, 12); pl.ink('#8a8e9c'); }   // fan units
  for (const [x, z] of [[-3.4, 2.2], [-.4, 2.6], [3.4, -2.2]]) { const q = S.b(PLAIN(), 50); pipe(q.ink('#9a9eac'), [x, top, z], [x, top + .8, z], .12, 8); pipe(q.ink('#5a5e6c'), [x, top + .8, z], [x, top + .9, z], .18, 8); }   // vent stacks
  const gl = S.b(GLOWY(.8)); cbox(gl.ink('#b8dcff'), 2.6, .26, 1.2, -1.2, top + .2, -1.7, { c: .05 }); cbox(gl.ink('#b8dcff'), 2.6, .26, 1.2, 1.9, top + .2, -1.7, { c: .05 });  // skylights
  pl.ink('#6a6e7c'); cbox(pl, .9, .3, .9, 0, top + .15, 1.4, { c: .03 }); pl.ink('#3a3844'); pl.box(.8, .05, .8, 0, top + .32, 1.4);                    // roof hatch
  pl.ink('#7a7e8c'); pl.box(.06, 1.8, .06, -3.2, top + .9, -2.5); pl.box(.9, .05, .05, -3.2, top + 1.7, -2.5);                                             // aerial
  // the south front: three roller doors with frames, dock bumpers, a lamp over each, a lit strip, a sign
  const z = hz + .03;
  for (const x of WH_DOORS) {
    panel(S.b(Y.mat).ink('#ffffff'), [x - 1.0, Y0, z + .02], [x + 1.0, Y0, z + .02], [x + 1.0, Y0 + DH, z + .02], [x - 1.0, Y0 + DH, z + .02], R.roller, 2, 2);
    pl.ink('#46444e'); pl.box(.16, DH + .2, .1, x - 1.08, Y0 + DH / 2 + .05, z + .04); pl.box(.16, DH + .2, .1, x + 1.08, Y0 + DH / 2 + .05, z + .04); pl.box(2.3, .14, .12, x, Y0 + DH + .08, z + .05);
    pl.ink('#1c1a22'); pl.box(.26, .4, .26, x - 1.2, .45, z + .2); pl.box(.26, .4, .26, x + 1.2, .45, z + .2);                           // dock bumpers
    pl.ink('#2a2830'); pl.box(.36, .1, .26, x, Y0 + DH + .3, z + .16); const l = S.b(GLOWY(1.6)); l.ink('#fff0c0'); l.box(.28, .04, .2, x, Y0 + DH + .24, z + .16);
    const h = S.b(Y.mat); h.ink('#ffffff'); panel(h, [x - 1.0, .06, z + .24], [x + 1.0, .06, z + .24], [x + 1.0, .3, z + .24], [x - 1.0, .3, z + .24], R.hazard, 3, 1);
  }
  const wg = S.b(GLOWY(1.1)); wg.ink('#ffc882'); for (const x of [-2.5, 2.5]) wg.box(1.4, .22, .06, x, Yr - .2, z + .02);                                // the lit strips
  signPanel(S, 'W 5', 0, Yr - .22, z + .05, 1.5, .36, 'pz', '#1c1a24', '#ffd23a');
  // the north face: two doors and louvres
  for (const x of [-2.2, 2.2]) { panel(S.b(Y.mat).ink('#ffffff'), [x + 1.0, Y0, -z - .02], [x - 1.0, Y0, -z - .02], [x - 1.0, Y0 + DH, -z - .02], [x + 1.0, Y0 + DH, -z - .02], R.roller, 2, 2); pl.ink('#46444e'); pl.box(2.3, .14, .12, x, Y0 + DH + .08, -z - .05); pl.box(.16, DH + .2, .1, x - 1.08, Y0 + DH / 2 + .05, -z - .04); pl.box(.16, DH + .2, .1, x + 1.08, Y0 + DH / 2 + .05, -z - .04); }
  pl.ink('#3a3844'); for (let k = 0; k < 5; k++) pl.box(1.2, .05, .06, 0, Y0 + 1.0 + k * .14, -z - .04);
  // west end: a hoist door; east end: a steel door and the roof ladder
  panel(S.b(Y.mat).ink('#ffffff'), [-hx - .03, Y0, hz * .3 + 1.4], [-hx - .03, Y0, hz * .3 - 1.4], [-hx - .03, Y0 + DH, hz * .3 - 1.4], [-hx - .03, Y0 + DH, hz * .3 + 1.4], R.roller, 2, 2);
  pl.ink('#46444e'); pl.box(.12, .16, 3.0, -hx - .05, Y0 + DH + .08, hz * .3); pl.box(.1, DH + .2, .14, -hx - .05, Y0 + DH / 2 + .05, hz * .3 - 1.5); pl.box(.1, DH + .2, .14, -hx - .05, Y0 + DH / 2 + .05, hz * .3 + 1.5);
  pl.ink('#7a6a4a'); pl.box(.08, 1.7, 1.0, hx + .04, Y0 + .85, -.8); pl.ink('#3a3844'); pl.box(.1, 1.8, .12, hx + .05, Y0 + .9, -1.35); pl.box(.1, 1.8, .12, hx + .05, Y0 + .9, -.25);
  pl.ink('#8a8e9a'); for (const zz of [1.7, 2.1]) pl.box(.06, Hw + .5, .06, hx + .12, Y0 + (Hw + .5) / 2, zz); for (let k = 0; k < 8; k++) pl.box(.05, .05, .5, hx + .12, Y0 + .3 + k * .33, 1.9);
  signPanel(S, 'KEEP CLEAR', hx + .05, 1.7, 1.9, 1.1, .3, 'px', '#c8282c', '#f4efe0');
  S.at();
}

export function booth(S, p) {
  const Y = yardAtlas(), R = Y.R; S.at(p.x, 0, p.z, p.rot); const b = S.b(Y.mat).ink('#ffffff'), pl = S.b(PLAIN());
  cbox(b, 1.9, .25, 1.9, 0, .125, 0, { c: .04, all: R.steel, inks: { pz: '#6a6a78', nz: '#6a6a78', px: '#6a6a78', nx: '#6a6a78', py: '#6a6a78' } });
  cbox(b, 1.8, 2.25, 1.8, 0, 1.37, 0, { c: .05, faces: 'pz nz px nx', all: R.clad, inks: { pz: '#d6d0b8', nz: '#c4bea6', px: '#cfc9b0', nx: '#cfc9b0' }, edge: R.steel, edgeInk: '#8a8670', nu: 2, nv: 2 });
  cbox(pl.ink('#34323e'), 2.4, .16, 2.4, 0, 2.62, 0, { c: .04 }); cbox(pl.ink('#4a4854'), 2.0, .12, 2.0, 0, 2.5, 0, { c: .03 });
  const g = S.b(GLOWY(1.3)); g.ink('#ffcf90'); for (const [x, z, w, d] of [[0, .91, 1.3, .06], [0, -.91, 1.3, .06], [.91, 0, .06, 1.3], [-.91, 0, .06, 1.3]]) g.box(w, .75, d, x, 1.55, z);
  pl.ink('#34323e'); for (const [x, z, w, d] of [[0, .93, 1.4, .1], [0, -.93, 1.4, .1], [.93, 0, .1, 1.4], [-.93, 0, .1, 1.4]]) { pl.box(w, .06, d, x, 1.96, z); pl.box(w, .06, d, x, 1.14, z); }
  pl.ink('#8a3a30'); pl.box(.5, 1.7, .08, -.6, 1.1, .94);                                                                                       // the door
  const bk = S.b(GLOWY(1.8)); bk.ink('#ff3a30'); cbox(bk, .26, .22, .26, .7, 2.78, .7, { c: .04 });
  signPanel(S, 'SECURITY', 0, 2.3, 1.1, 1.3, .3, 'pz', '#1c1a24', '#ffd23a'); S.at();
}

export function forklift(S, p) {
  const Y = yardAtlas(), R = Y.R; S.at(p.x, 0, p.z, p.rot); const b = S.b(PLAIN()), Y1 = '#e0a41e';
  cbox(b.ink(Y1), 1.3, .55, 1.7, 0, .62, -.1, { c: .06 }); cbox(b.ink('#2a2830'), 1.3, .8, .75, 0, .78, -.88, { c: .06 }); cbox(b.ink(Y1), 1.1, .3, 1.0, 0, 1.04, -.2, { c: .05 });
  panel(S.b(Y.mat).ink('#ffffff'), [-.6, .5, -1.27], [.6, .5, -1.27], [.6, .8, -1.27], [-.6, .8, -1.27], R.hazard, 2, 1);
  cbox(b.ink('#22202a'), .5, .08, .55, 0, 1.12, -.1, { c: .02 }); cbox(b.ink('#2a2830'), .46, .55, .1, 0, 1.4, -.34, { c: .03 });          // seat and back
  b.ink('#3a3844'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(.06, 1.2, .06, sx * .58, 1.62, sz * .5 - .1); cbox(b.ink('#2a2830'), 1.3, .07, 1.2, 0, 2.24, -.1, { c: .02 });
  pipe(S.b(PLAIN(), 40).ink('#22202a'), [0, 1.45, .3], [0, 1.2, .45], .02, 6); pipe(S.b(PLAIN(), 40).ink('#22202a'), [0, 1.3, .38 - .02], [0, 1.3, .38 + .02], .16, 10);
  for (const sx of [-.7, .7]) { wheel(S, 0, .3, 0, .3); } const w = S.b(PLAIN(), 40).ink('#1c1a22'); for (const sx of [-1, 1]) { pipe(w, [sx * .7 - .1, .32, .5], [sx * .7 + .1, .32, .5], .32, 12); pipe(w, [sx * .66 - .08, .22, -.9], [sx * .66 + .08, .22, -.9], .22, 10); }
  b.ink('#46444e'); for (const sx of [-1, 1]) cbox(b, .1, 2.3, .12, sx * .34, 1.2, .95, { c: .02 }); b.box(.84, .1, .1, 0, 2.3, .95); cbox(b.ink('#5a5864'), .9, .35, .1, 0, .5, 1.05, { c: .02 });
  for (const sx of [-1, 1]) cbox(b.ink('#6a6874'), .12, .06, 1.25, sx * .34, .14, 1.62, { c: .02 });
  const bk = S.b(GLOWY(1.8)); bk.ink('#ffb020'); cbox(bk, .16, .16, .16, .5, 2.4, -.6, { c: .03 }); S.at();
}

export function pallets(S, p) {
  const Y = yardAtlas(), R = Y.R; S.at(p.x, 0, p.z, p.rot); const pl = S.b(PLAIN()), w = S.b(Y.mat).ink('#ffffff');
  pl.ink('#8a6a42'); for (const x of [-.52, 0, .52]) pl.box(.14, .12, 1.2, x, .06, 0); w.ink('#a47a4c'); w.region(...R.planks); w.box(1.2, .04, 1.2, 0, .14, 0); w.region(0, 0, 1, 1);
  const k = ['#e0c8a0', '#d4b88c', '#e6d4b0'];
  for (let i = 0; i < 3; i++) cbox(w.ink(k[i]), 1.16 - i * .04, .42, 1.16 - i * .04, 0, .16 + .21 + i * .42, 0, { c: .04, all: R.box, edge: R.box, edgeInk: '#8a6a40' });
  pl.ink('#d8dce4'); pl.box(1.2, .02, .04, 0, .66, .6); pl.box(.04, 1.2, .02, .3, .75, .6); S.at();
}

export function crane(S, p) {
  const Y = yardAtlas(), R = Y.R; S.at(p.x, 0, p.z, p.rot); const b = S.b(Y.mat).ink('#ffffff'), pl = S.b(PLAIN()), W = '#dcd6c8', RD = '#c4302a';
  cbox(b, p.hx * 2, .5, p.hz * 2, 0, .25, 0, { c: .05, all: R.steel, inks: { pz: '#8a8e9c', nz: '#8a8e9c', px: '#8a8e9c', nx: '#8a8e9c', py: '#8a8e9c' } });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { cbox(pl.ink('#6a6874'), .7, .42, .7, x * (p.hx - .25), .7, z * (p.hz - .25), { c: .04 }); }
  panel(S.b(Y.mat).ink('#ffffff'), [-p.hx, .02, p.hz + .02], [p.hx, .02, p.hz + .02], [p.hx, .45, p.hz + .02], [-p.hx, .45, p.hz + .02], R.hazard, 4, 1);
  pipe(S.b(PLAIN(), 40).ink('#3a3844'), [0, .5, 0], [0, 1.0, 0], .82, 14);
  const m = .55, H0 = 1.0, H1 = 11.4, steps = 7, dy = (H1 - H0) / steps;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pl.ink(W).beam([sx * m, H0, sz * m], [sx * m * .85, H1, sz * m * .85], .14, .14);
  for (let i = 0; i <= steps; i++) { const y = H0 + i * dy, k = 1 - .15 * i / steps, c = i % 2 ? W : RD; pl.ink(c); pl.beam([-m * k, y, -m * k], [m * k, y, -m * k], .08, .08).beam([-m * k, y, m * k], [m * k, y, m * k], .08, .08).beam([-m * k, y, -m * k], [-m * k, y, m * k], .08, .08).beam([m * k, y, -m * k], [m * k, y, m * k], .08, .08);
    if (i < steps) { const k2 = 1 - .15 * (i + 1) / steps, s = i % 2 ? 1 : -1; pl.ink('#aaa6a0'); pl.beam([-m * k, y, m * k], [m * k2 * s, y + dy, m * k2], .06, .06).beam([m * k, y, -m * k], [-m * k2 * s, y + dy, -m * k2], .06, .06).beam([m * k, y, m * k], [m * k2, y + dy, -m * k2 * s], .06, .06).beam([-m * k, y, -m * k], [-m * k2, y + dy, m * k2 * s], .06, .06); } }
  cbox(pl.ink('#3a3844'), 1.7, .3, 1.7, 0, H1 + .15, 0, { c: .04 }); cbox(pl.ink(RD), 1.0, 1.0, .9, .75, H1 + .8, .95, { c: .05 }); const gl = S.b(GLOWY(1.2)); gl.ink('#ffd9a0'); gl.box(.7, .5, .06, .75, H1 + .95, 1.42);
  // the jib reaches out over the north lane (+x), the counter-jib the other way with its weights
  const JT = H1 + 1.1, JB = H1 + .45, L = 14, n = 10; pl.ink(W);
  pl.beam([0, JT, 0], [L, JB + .35, 0], .12, .12).beam([0, JB, -.5], [L, JB, -.5], .1, .1).beam([0, JB, .5], [L, JB, .5], .1, .1);
  for (let i = 0; i < n; i++) { const x0 = i * L / n, x1 = (i + 1) * L / n; pl.ink(i % 2 ? W : RD); pl.beam([x0, JB, -.5], [x1, JB + .3 * (1 - x1 / L) + .35 * x1 / L, 0], .06, .06).beam([x0, JB, .5], [x1, JB + .3 * (1 - x1 / L) + .35 * x1 / L, 0], .06, .06).beam([x0, JB, -.5], [x0, JB, .5], .06, .06); }
  pl.ink(W); pl.beam([0, JB, -.5], [-4.6, JB, -.5], .1, .1).beam([0, JB, .5], [-4.6, JB, .5], .1, .1).beam([0, JT, 0], [-4.6, JB + .35, 0], .1, .1);
  for (let i = 0; i < 3; i++) cbox(pl.ink('#5a5864'), .7, .8, 1.0, -3.0 - i * .75, JB - .3, 0, { c: .04 });
  pl.ink('#8a8e9a'); pl.beam([0, H1 + 2.5, 0], [L * .45, JB + .3, 0], .04, .04).beam([0, H1 + 2.5, 0], [-4.4, JB + .2, 0], .04, .04).beam([0, H1 + .3, 0], [0, H1 + 2.5, 0], .12, .12);
  cbox(pl.ink('#2a2830'), .8, .35, .7, 9.0, JB - .1, 0, { c: .04 });   // the trolley; its hook hangs from yardextras.craneHook, which swings
  const bk = S.b(GLOWY(2)); bk.ink('#ff2a20'); cbox(bk, .22, .22, .22, 0, H1 + 2.7, 0, { c: .04 }); cbox(bk, .18, .18, .18, L, JB + .5, 0, { c: .04 }); S.at();
}
