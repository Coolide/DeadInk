// Painting helpers for the ground and prop textures of zones 1 to 4 (round 5, props-a).
// Everything here draws with its OWN seeded random numbers, so building these textures never moves the kit's global `rnd` sequence (the other zones' art does not change).
// `Atlas` packs many small painted cells into one canvas texture, so a whole family of props or decals is one material and, after batching, one draw call.
import { THREE, tex } from '../kit/ps2.js';

/** Small seeded random generator (mulberry32). R() is 0..1. */
export const lcg = (seed) => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const rng = (R, a, b) => a + R() * (b - a);

/** An irregular blob (a polygon with a wobbly radius), filled with `fill` (a colour or gradient). */
export function blob(g, x, y, rx, ry, R, fill, rough = .22, n = 16, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = fill; g.beginPath();
  const ph = [R() * 6, R() * 6, R() * 6];
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, w = 1 - rough * .5 + rough * (.5 + .5 * Math.sin(a * 2 + ph[0])) * .6 + rough * .4 * Math.sin(a * 3 + ph[1]) * .5 + rough * .25 * (R() - .5), px = Math.cos(a) * rx * w, py = Math.sin(a) * ry * w; i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.closePath(); g.fill(); g.restore();
}
/** The outline points of a blob (so the same wobbly shape can be filled, clipped and stroked at several scales). */
export function blobPts(x, y, rx, ry, R, rough = .22, n = 16, rot = 0) {
  const ph = [R() * 6, R() * 6], out = [], c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, w = 1 - rough * .5 + rough * (.5 + .5 * Math.sin(a * 2 + ph[0])) * .6 + rough * .4 * Math.sin(a * 3 + ph[1]) * .5 + rough * .25 * (R() - .5), px = Math.cos(a) * rx * w, py = Math.sin(a) * ry * w; out.push([x + px * c - py * s, y + px * s + py * c]); }
  return out;
}
export const ptsPath = (g, pts, k = 1, cx = 0, cy = 0) => { g.beginPath(); pts.forEach(([px, py], i) => { const X = cx + (px - cx) * k, Y = cy + (py - cy) * k; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
/** A radial gradient fill from an inner rgba to an outer rgba, for soft stains. */
export const radial = (g, x, y, r, stops) => { const q = g.createRadialGradient(x, y, 0, x, y, r); for (const [k, c] of stops) q.addColorStop(k, c); return q; };

/** A crack: a random walk that forks. Drawn as a dark line with a thin lighter lip on one side. */
export function crack(g, x, y, ang, len, R, w = 1.2, col = 'rgba(10,6,20,.8)', depth = 0) {
  let px = x, py = y, a = ang; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(px, py);
  const step = 3 + R() * 3, n = Math.max(2, Math.round(len / step)); const forks = [];
  for (let i = 0; i < n; i++) { a += (R() - .5) * .9; px += Math.cos(a) * step; py += Math.sin(a) * step; g.lineTo(px, py); if (depth < 2 && R() < .16) forks.push([px, py, a + (R() < .5 ? -1 : 1) * (.5 + R() * .7), len * (.25 + R() * .3)]); }
  g.stroke(); for (const [fx, fy, fa, fl] of forks) crack(g, fx, fy, fa, fl, R, Math.max(.7, w * .7), col, depth + 1);
}
/** Knock chips out of whatever is already painted inside a rectangle (worn paint, flaking). Uses destination-out, so call it right after painting the thing. */
export function chips(g, x, y, w, h, R, amount = .25, size = 3) {
  g.save(); g.globalCompositeOperation = 'destination-out';
  const n = Math.round(w * h / 28 * amount);
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${.45 + R() * .55})`; const sw = 1 + R() * size, sh = 1 + R() * size * .8; g.fillRect(Math.floor(x + R() * w), Math.floor(y + R() * h), sw, sh); }
  g.restore();
}
/** A spatter of small dots inside a circle. */
export function spatter(g, x, y, r, n, R, col, rmax = 1.8) { g.fillStyle = col; for (let i = 0; i < n; i++) { const a = R() * 6.2832, d = Math.sqrt(R()) * r, s = .6 + R() * rmax; g.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), s, s); } }
/** Speckled grain over a rectangle (dark and light flecks), own random numbers. */
export function grain(g, x, y, w, h, n, R, dark = .25, light = .12, s = 2) { for (let i = 0; i < n; i++) { g.fillStyle = R() < .6 ? `rgba(0,0,10,${R() * dark})` : `rgba(255,245,230,${R() * light})`; g.fillRect(Math.floor(x + R() * w), Math.floor(y + R() * h), 1 + R() * s, 1 + R() * s); } }

/**
 * A texture atlas. Add cells with `add(name, wTexels, hTexels, paint)`, then `build()` once. `paint(g, w, h, R)` draws into a w x h cell (origin top left; R is a seeded random function).
 * Each cell is padded by `pad` texels of its own edge colour so mip levels never bleed into the next cell. `uv(name)` gives [u0, v0, u1, v1] inset by half a texel, ready for `Build.region` / `Build.quad(.., uv)`.
 */
export class Atlas {
  constructor(W, H, seed = 1, pad = 4) { this.W = W; this.H = H; this.pad = pad; this.seed = seed; this.cells = new Map(); this.order = []; this.tex = null; }
  add(name, w, h, paint) { if (this.cells.has(name)) throw new Error('atlas: duplicate cell ' + name); this.cells.set(name, { name, w: Math.max(2, Math.round(w)), h: Math.max(2, Math.round(h)), paint, x: 0, y: 0 }); this.order.push(name); return this; }
  build(o = {}) {
    const P = this.pad, list = [...this.cells.values()].sort((a, b) => b.h - a.h || b.w - a.w); let x = 0, y = 0, rowH = 0;
    for (const c of list) { if (x + c.w + 2 * P > this.W) { x = 0; y += rowH; rowH = 0; } c.x = x + P; c.y = y + P; x += c.w + 2 * P; rowH = Math.max(rowH, c.h + 2 * P); }
    if (y + rowH > this.H) throw new Error(`atlas overflow: needs ${y + rowH} rows of ${this.H}`);
    this.used = y + rowH;
    const t = tex(this.W, this.H, (g) => {
      g.clearRect(0, 0, this.W, this.H);
      let k = 0; for (const c of list) {
        const R = lcg(this.seed * 7919 + (k++) * 104729 + c.w * 31 + c.h);
        g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip(); g.translate(c.x, c.y); c.paint(g, c.w, c.h, R); g.restore();
        // pad: stretch the outermost row/column of the cell outwards
        g.imageSmoothingEnabled = false; const cv = g.canvas;
        g.drawImage(cv, c.x, c.y, c.w, 1, c.x, c.y - P, c.w, P); g.drawImage(cv, c.x, c.y + c.h - 1, c.w, 1, c.x, c.y + c.h, c.w, P);
        g.drawImage(cv, c.x, c.y - P, 1, c.h + 2 * P, c.x - P, c.y - P, P, c.h + 2 * P); g.drawImage(cv, c.x + c.w - 1, c.y - P, 1, c.h + 2 * P, c.x + c.w, c.y - P, P, c.h + 2 * P);
      }
    }, { cap: Math.max(this.W, this.H), mip: o.mip, soft: o.soft });
    this.tex = t; return t;
  }
  /** [u0, v0, u1, v1] for Build.region: v counts up from the bottom of the canvas, like three's flipY textures. */
  uv(name, inset = .5) { const c = this.cells.get(name); if (!c) throw new Error('atlas: no cell ' + name); return [(c.x + inset) / this.W, 1 - (c.y + c.h - inset) / this.H, (c.x + c.w - inset) / this.W, 1 - (c.y + inset) / this.H]; }
}
export { THREE };
