// Hand-drawn shapes in the spirit of Excalidraw: strokes that bow a little, corners that overshoot, two passes per line,
// hachure fills and open arrowheads. Everything is seeded, so a page looks the same every time it opens. No library.
const f1 = (v) => v.toFixed(1);
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const J = (R, m) => (R() - .5) * 2 * m;

// one pen stroke from (x1,y1) to (x2,y2): ends are a pixel or two off, the middle bows
export function stroke(R, x1, y1, x2, y2, k = 1) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, e = 1.3 * k, bow = Math.min(3.4, len * .02 + .7) * k;
  const b1 = J(R, bow), b2 = J(R, bow), p1 = [x1 + J(R, e), y1 + J(R, e)], p2 = [x2 + J(R, e), y2 + J(R, e)];
  const c1 = [x1 + dx * .33 + nx * b1, y1 + dy * .33 + ny * b1], c2 = [x1 + dx * .66 + nx * b2, y1 + dy * .66 + ny * b2];
  return `M${f1(p1[0])} ${f1(p1[1])}C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(p2[0])} ${f1(p2[1])}`;
}
// a plain line, drawn twice
export const line = (R, x1, y1, x2, y2) => stroke(R, x1, y1, x2, y2) + stroke(R, x1, y1, x2, y2, 1.5);
// a rectangle drawn with four strokes whose ends cross past the corners, twice over
export function rect(R, x, y, w, h) {
  let d = '';
  for (let pass = 0; pass < 2; pass++) { const o = () => 1.5 + R() * 4.5, k = pass ? 1.5 : 1;
    d += stroke(R, x - o(), y + J(R, 1.2), x + w + o(), y + J(R, 1.2), k) + stroke(R, x + w + J(R, 1.2), y - o(), x + w + J(R, 1.2), y + h + o(), k)
      + stroke(R, x + w + o(), y + h + J(R, 1.2), x - o(), y + h + J(R, 1.2), k) + stroke(R, x + J(R, 1.2), y + h + o(), x + J(R, 1.2), y - o(), k); }
  return d;
}
// the dark body behind a rectangle: corners a little off, so it does not look cut by a machine
export function body(R, x, y, w, h) { const j = () => J(R, 2.2); return `M${f1(x + j())} ${f1(y + j())}L${f1(x + w + j())} ${f1(y + j())}L${f1(x + w + j())} ${f1(y + h + j())}L${f1(x + j())} ${f1(y + h + j())}Z`; }
// diagonal pen lines inside a box (hachure)
export function hatch(R, x, y, w, h, gap = 13) {
  let d = '';
  for (let k = -h; k < w; k += gap) { let sx = x + k, sy = y + h, ex = x + k + h, ey = y;
    if (sx < x) { sy -= x - sx; sx = x; } if (ex > x + w) { ey += ex - (x + w); ex = x + w; } if (sy <= ey || sx >= ex) continue; d += stroke(R, sx, sy, ex, ey, .55); }
  return d;
}
// an ellipse that does not quite close, drawn twice
export function ellipse(R, cx, cy, rx, ry) {
  let d = '';
  for (let pass = 0; pass < 2; pass++) { const n = 30, a0 = R() * 6.28, over = .5 + R() * .4; d += 'M';
    for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (6.28 + over), q = 1 + J(R, .035); d += `${f1(cx + Math.cos(a) * rx * q)} ${f1(cy + Math.sin(a) * ry * q)}${i < n ? 'L' : ''}`; } }
  return d;
}
// a wavy line (for sound waves), two passes a little out of step
export function wave(R, x, y, w, amp, cycles) {
  let d = '';
  for (let pass = 0; pass < 2; pass++) { d += 'M'; for (let i = 0; i <= 48; i++) { const t = i / 48; d += `${f1(x + t * w + J(R, .8))} ${f1(y + Math.sin(t * cycles * 6.283 + pass * .5) * amp + J(R, .8))}${i < 48 ? 'L' : ''}`; } }
  return d;
}
// an arrow: a bowed shaft and an open two-stroke head
export function arrow(R, x1, y1, x2, y2, head = 18) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, bow = J(R, Math.min(8, len * .035) + 1);
  let d = '';
  for (let pass = 0; pass < 2; pass++) { const j = () => J(R, 1.4), b = bow + J(R, 1.6);
    d += `M${f1(x1 + j())} ${f1(y1 + j())}Q${f1((x1 + x2) / 2 + nx * b)} ${f1((y1 + y2) / 2 + ny * b)} ${f1(x2 + j())} ${f1(y2 + j())}`; }
  const a = Math.atan2(dy, dx);
  for (const s of [-1, 1]) { const ang = a + Math.PI + s * (.45 + J(R, .08)), l = head + J(R, 2); d += stroke(R, x2, y2, x2 + Math.cos(ang) * l, y2 + Math.sin(ang) * l, .6); }
  return d;
}
export const P = (d, c, sw = 3, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

// the background of an HTML box (a card, a pill, a tag): dark body, hachure in the accent colour, a sketched outline. `solid` fills it with the colour.
export function boxSvg(w, h, color, seed, solid = false) {
  const R = rng(seed);
  const fill = solid ? `<path d="${body(R, 0, 0, w, h)}" fill="${color}"/>` : `<path d="${body(R, 0, 0, w, h)}" fill="#160e12" fill-opacity=".94"/>${P(hatch(R, 5, 5, w - 10, h - 10, 15), color, 1.5, 'opacity=".2"')}`;
  return `<svg class="skbg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${fill}${P(rect(R, 1, 1, w - 2, h - 2), solid ? '#05040c' : color, 3.2)}</svg>`;
}
