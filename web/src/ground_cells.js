// The painted decal cells for the ground dressing of zones 1 to 4 (see ground.js). Each cell is [width m, height m, painter(g, w, h, R, variant), texels per metre multiplier].
// Painters draw in texels with the cell's top edge pointing north (-z). They only use their own seeded random numbers (paint.js). Colours are kept in the street's purple night palette.
import { words, rect } from '../kit/ps2.js';
import { blobPts, ptsPath, blob, radial, crack, chips, spatter, grain } from './paint.js';

export const CELLS = {};
export const ADD_CELLS = new Set(['streak', 'pool', 'glint', 'bulbs', 'sparkle']);
const cell = (name, wm, hm, paint, k = 1) => { CELLS[name] = [wm, hm, paint, k]; };
const seq = (name, n, wm, hm, paint, k = 1) => { for (let i = 0; i < n; i++) cell(name + (i + 1), wm, hm, (g, w, h, R) => paint(g, w, h, R, i), k); };
const WHITE = (a = .86) => `rgba(224,218,234,${a})`, YEL = (a = .92) => `rgba(238,190,54,${a})`, DARK = (a) => `rgba(14,10,26,${a})`;
const shadow = (g, pts, dx = 1.5, dy = 1.5, a = .3) => { g.save(); g.translate(dx, dy); g.fillStyle = `rgba(0,0,0,${a})`; ptsPath(g, pts); g.fill(); g.restore(); };

// ================================================================ road and floor paint
cell('dash', .22, 1.8, (g, w, h, R) => { g.fillStyle = YEL(); g.fillRect(0, 0, w, h); chips(g, 0, 0, w, h, R, .5, 2); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, w, 2); });
cell('bay', .17, 4.2, (g, w, h, R) => { g.fillStyle = WHITE(); g.fillRect(0, 0, w, h); chips(g, 0, 0, w, h, R, .55, 3); for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, Math.floor(R() * h), w, 2 + R() * 6); } });
cell('zebra', .5, 3.2, (g, w, h, R) => { g.fillStyle = WHITE(.9); g.fillRect(0, 0, w, h); chips(g, 0, 0, w, h, R, .6, 3); for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(20,16,30,.35)'; g.fillRect(0, Math.floor(R() * h), w, 1 + R() * 5); } });
cell('arrow', 1.2, 3.1, (g, w, h, R) => {
  g.fillStyle = WHITE(.88); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w, h * .34); g.lineTo(w * .68, h * .34); g.lineTo(w * .68, h); g.lineTo(w * .32, h); g.lineTo(w * .32, h * .34); g.lineTo(0, h * .34); g.closePath(); g.fill();
  chips(g, 0, 0, w, h, R, .7, 4); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(20,16,30,.3)'; g.fillRect(0, Math.floor(R() * h), w, 1 + R() * 6); }
});
cell('hatch', 2.2, 3.4, (g, w, h, R) => { g.strokeStyle = YEL(.9); g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); g.lineWidth = 3; g.beginPath(); for (let k = -h; k < w + h; k += 11) { g.moveTo(k, h); g.lineTo(k + h * .7, 0); } g.stroke(); chips(g, 0, 0, w, h, R, .65, 3); });
cell('stopbar', 3.4, .4, (g, w, h, R) => { g.fillStyle = WHITE(.9); g.fillRect(0, 0, w, h); chips(g, 0, 0, w, h, R, .6, 4); });
cell('yline', .2, 4, (g, w, h, R) => { g.fillStyle = YEL(.92); g.fillRect(0, 0, w, h); chips(g, 0, 0, w, h, R, .45, 3); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, Math.floor(R() * h), w, 1 + R() * 4); } });
cell('corner', 1.1, 1.1, (g, w, h, R) => { g.fillStyle = YEL(.95); g.fillRect(0, 0, w, 6); g.fillRect(0, 0, 6, h); chips(g, 0, 0, w, h, R, .55, 3); });
const hazardFill = (g, w, h, R, a = .92) => { for (let k = -6; k < 18; k++) { g.fillStyle = k % 2 ? 'rgba(20,16,30,.92)' : `rgba(236,190,40,${a})`; g.beginPath(); g.moveTo(k * 11, 0); g.lineTo(k * 11 + 11, 0); g.lineTo(k * 11 - 28 + 11, h); g.lineTo(k * 11 - 28, h); g.fill(); } chips(g, 0, 0, w, h, R, .35, 3); };
cell('thresh', 1.6, 8.4, (g, w, h, R) => hazardFill(g, w, h, R), 1);          // the hazard bands at the gate lines (they used to be two loose decals)
cell('thresh3', 2.2, 9, (g, w, h, R) => hazardFill(g, w, h, R, .85), 1);
const stencil = (txt, wm, hm, col, size) => cell('t_' + txt.toLowerCase().replace(/\W+/g, ''), wm, hm, (g, w, h, R) => { words(g, txt, w / 2, h / 2, size * h, col, { max: w - 4 }); chips(g, 0, 0, w, h, R, .8, 3); });
stencil('PRESS HALL', 4.2, .8, WHITE(.8), .95);
stencil('INK STORE', 3.6, .8, YEL(.8), .95);
stencil('PAPER BAY', 3.4, .8, WHITE(.8), .95);
stencil('FORKLIFT LANE', 5.2, .7, YEL(.8), .9);
stencil('KEEP CLEAR', 3.6, .6, WHITE(.75), .9);
stencil('LOAD ONLY', 3.2, .7, WHITE(.8), .95);
stencil('NO PARKING', 3.4, .7, WHITE(.75), .95);
stencil('DOCK 2', 2.6, 1.0, WHITE(.82), 1);
stencil('DOCK 3', 2.6, 1.0, WHITE(.82), 1);
stencil('SLOW', 2.4, 1.0, WHITE(.8), 1);
stencil('EXIT', 1.8, .7, WHITE(.8), .95);
cell('walkway', .5, 4, (g, w, h, R) => { g.fillStyle = 'rgba(58,176,96,.85)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(224,218,234,.85)'; g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h); chips(g, 0, 0, w, h, R, .5, 3); });

// ================================================================ stains and wear
seq('oil', 3, 2.4, 1.9, (g, w, h, R, v) => {
  for (let i = 0; i < 4 + v; i++) { const p = blobPts(w * (.3 + R() * .4), h * (.3 + R() * .4), w * (.14 + R() * .2), h * (.12 + R() * .18), R, .5, 12); g.fillStyle = DARK(.2 + R() * .14); ptsPath(g, p); g.fill(); }
  g.fillStyle = radial(g, w / 2, h / 2, w * .3, [[0, DARK(.3)], [1, DARK(0)]]); g.fillRect(0, 0, w, h);
  g.globalAlpha = .2; for (let i = 0; i < 5; i++) { g.strokeStyle = ['#d03a9a', '#3ad0c8', '#e8c83a'][i % 3]; g.lineWidth = 1.5; g.beginPath(); g.arc(w / 2 + (R() - .5) * 8, h / 2 + (R() - .5) * 8, 5 + i * 3, R() * 6, R() * 6 + 1.6); g.stroke(); } g.globalAlpha = 1; spatter(g, w / 2, h / 2, w * .45, 24, R, DARK(.35));
});
cell('burn', 3, 3, (g, w, h, R) => { g.fillStyle = radial(g, w / 2, h / 2, w / 2, [[0, 'rgba(6,4,10,.66)'], [.45, 'rgba(10,6,16,.44)'], [1, 'rgba(10,6,16,0)']]); g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const a = R() * 6.28, d = 8 + R() * w * .4; g.fillStyle = `rgba(8,6,14,${.2 + R() * .35})`; g.fillRect(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 1 + R() * 3, 1 + R() * 3); } });
// a puddle: dark water with the lit city in it. The top (north) is lighter, a bright reflected strip or two, a wet rim.
seq('puddle', 3, 3.4, 2.4, (g, w, h, R, v) => {
  const pts = blobPts(w / 2, h / 2, w * .44, h * .41, R, .5, 20, (R() - .5) * .6), cx = w / 2, cy = h / 2;
  g.fillStyle = 'rgba(12,10,28,.2)'; ptsPath(g, pts, 1.1, cx, cy); g.fill();                                           // the dark skirt of wet asphalt round it
  g.save(); ptsPath(g, pts); g.clip();
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(120,108,200,.46)'); q.addColorStop(.45, 'rgba(46,44,110,.52)'); q.addColorStop(1, 'rgba(12,12,40,.62)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,226,190,.40)'; g.fillRect(w * (.22 + v * .1), h * .30, w * .3, 2); g.fillStyle = 'rgba(190,210,255,.30)'; g.fillRect(w * .5, h * .44, w * .22, 2); g.fillRect(w * .3, h * .62, w * .16, 1.5);
  g.restore(); g.strokeStyle = 'rgba(190,180,230,.26)'; g.lineWidth = 1.5; ptsPath(g, pts, .98, cx, cy); g.stroke();
});
seq('skid', 2, 6.5, 2.6, (g, w, h, R, v) => {
  const L = (off, a) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(10,6,16,0)'); q.addColorStop(.25, `rgba(10,6,16,${a})`); q.addColorStop(.85, `rgba(10,6,16,${a})`); q.addColorStop(1, 'rgba(10,6,16,0)'); g.strokeStyle = q; g.lineWidth = 4.5; g.lineCap = 'butt'; g.beginPath(); g.moveTo(0, h * (v ? .12 : .8) + off); g.quadraticCurveTo(w * .55, h * (v ? .2 : .75) + off, w, h * (v ? .85 : .25) + off); g.stroke(); };
  L(0, .42); L(h * .17, .38); chips(g, 0, 0, w, h, R, .35, 3);
});
cell('tread', 7, .95, (g, w, h, R) => { for (const y of [0, h * .62]) { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(10,6,16,0)'); q.addColorStop(.2, 'rgba(10,6,16,.4)'); q.addColorStop(.8, 'rgba(10,6,16,.4)'); q.addColorStop(1, 'rgba(10,6,16,0)'); g.fillStyle = q; g.fillRect(0, y, w, h * .32); g.fillStyle = 'rgba(0,0,0,.22)'; for (let x = 0; x < w; x += 6) g.fillRect(x, y, 2, h * .32); } chips(g, 0, 0, w, h, R, .25, 2); });
const inkSpill = (col, hi) => (g, w, h, R) => {
  const main = blobPts(w / 2, h / 2, w * .34, h * .32, R, .55, 18);
  g.fillStyle = col; ptsPath(g, main); g.fill();
  for (let i = 0; i < 5; i++) { const a = R() * 6.28; blob(g, w / 2 + Math.cos(a) * w * .3, h / 2 + Math.sin(a) * h * .28, w * (.05 + R() * .08), h * (.05 + R() * .07), R, col, .4, 10); }
  g.fillStyle = hi; g.fillRect(w * .38, h * .34, w * .16, 2); g.fillRect(w * .44, h * .6, w * .08, 2); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(w * .33, h * .42, 2, h * .1); spatter(g, w / 2, h / 2, w * .46, 20, R, col);
};
cell('inkK', 1.7, 1.4, inkSpill('rgba(10,8,22,.92)', 'rgba(120,130,200,.5)'));
cell('inkC', 1.7, 1.4, inkSpill('rgba(24,150,205,.9)', 'rgba(210,245,255,.6)'));
cell('inkM', 1.7, 1.4, inkSpill('rgba(206,36,110,.9)', 'rgba(255,200,230,.6)'));
cell('inkY', 1.7, 1.4, inkSpill('rgba(238,200,36,.9)', 'rgba(255,250,200,.65)'));
// a trickle of ink that runs from a spill to a drain: a curved ribbon, a bright wet streak down its middle, white so a vertex tint can colour it
cell('trail', 5.6, 1.5, (g, w, h, R) => {
  const path = (off) => { g.beginPath(); g.moveTo(1, h * .78 + off); g.bezierCurveTo(w * .3, h * .78 + off, w * .34, h * .2 + off, w * .58, h * .3 + off); g.bezierCurveTo(w * .78, h * .38 + off, w * .8, h * .62 + off, w - 2, h * .5 + off); };
  g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.72)'; g.lineWidth = 6; path(0); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; path(0); g.stroke(); g.strokeStyle = 'rgba(40,40,60,.35)'; g.lineWidth = 1; path(1); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; path(-1.6); g.setLineDash([5, 9]); g.stroke(); g.setLineDash([]);
});
seq('crack', 4, 3.6, 3.6, (g, w, h, R, v) => { const n = 2 + (v & 1); for (let i = 0; i < n; i++) { const x = w * (.15 + R() * .7), y = h * (.15 + R() * .7), a = R() * 6.28; crack(g, x + 1, y + 1, a, w * (.5 + R() * .25), R, 1.2, 'rgba(255,240,255,.07)'); crack(g, x, y, a, w * (.5 + R() * .25), R, 1.4, 'rgba(8,4,18,.62)'); crack(g, x, y, R() * 6.28, w * .3, R, 1.1, 'rgba(8,4,18,.55)'); } });
seq('patch', 2, 2.8, 1.7, (g, w, h, R, v) => { g.fillStyle = v ? 'rgba(54,50,70,.36)' : 'rgba(20,16,32,.26)'; g.fillRect(1, 1, w - 2, h - 2); g.strokeStyle = 'rgba(8,4,16,.62)'; g.lineWidth = 1.6; g.strokeRect(1.5, 1.5, w - 3, h - 3); grain(g, 0, 0, w, h, 140, R, .3, .12, 2); chips(g, 0, 0, w, h, R, .1, 2); });
cell('soot', 8, .9, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(6,4,14,.62)'); q.addColorStop(.5, 'rgba(8,6,16,.28)'); q.addColorStop(1, 'rgba(8,6,16,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
cell('drain', .75, .5, (g, w, h) => { rect(g, 0, 0, w, h, '#26223a'); rect(g, 1, 1, w - 2, h - 2, '#0a0814'); for (let x = 3; x < w - 3; x += 3) rect(g, x, 3, 1, h - 6, '#4a4660'); rect(g, 0, 0, w, 1, '#8a869c'); rect(g, 0, h - 1, w, 1, '#14101e'); rect(g, 0, 0, 1, h, '#6a667c'); rect(g, w - 1, 0, 1, h, '#14101e'); }, 2);
cell('gutter', 1.7, .32, (g, w, h, R) => { rect(g, 0, 0, w, h, '#1c1830'); for (let x = 2; x < w - 2; x += 4) rect(g, x, 2, 2, h - 4, '#05040c'); rect(g, 0, 0, w, 1, '#7a768e'); rect(g, 0, h - 1, w, 1, '#0c0a16'); grain(g, 0, 0, w, h, 30, R, .3, .2, 1); }, 2);
cell('manhole', 1.5, 1.5, (g, w, h, R) => {
  const c = w / 2; g.fillStyle = '#2a2838'; g.beginPath(); g.arc(c, c, c - 1, 0, 6.3); g.fill(); g.fillStyle = '#74728a'; g.beginPath(); g.arc(c, c, c * .9, 0, 6.3); g.fill(); g.strokeStyle = '#4a485e'; g.lineWidth = 2; for (const r of [.74, .5]) { g.beginPath(); g.arc(c, c, c * r, 0, 6.3); g.stroke(); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; g.beginPath(); g.moveTo(c + Math.cos(a) * c * .2, c + Math.sin(a) * c * .2); g.lineTo(c + Math.cos(a) * c * .88, c + Math.sin(a) * c * .88); g.stroke(); } g.fillStyle = '#9896ac'; g.beginPath(); g.arc(c, c, c * .17, 0, 6.3); g.fill();
  words(g, 'INK', c, c, 8, '#2c2a3c'); g.strokeStyle = '#17141f'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, c - 1.5, 0, 6.3); g.stroke(); grain(g, 0, 0, w, h, 110, R, .3, .12, 1.4);
});

// ================================================================ litter and the little things on the ground (painted at twice the density, they are small)
const sheet = (g, w, h, R, tilt = 0, ink = '#2a2430') => {
  g.save(); g.translate(w / 2, h / 2); g.rotate(tilt); g.translate(-w / 2, -h / 2); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(2, 2, w - 3, h - 3); g.fillStyle = '#cfc6b4'; g.fillRect(1, 1, w - 4, h - 4);
  g.fillStyle = ink; g.fillRect(3, 3, w - 8, Math.max(2, h * .14)); g.fillStyle = 'rgba(70,64,76,.55)'; g.fillRect(w * .52, h * .3, w * .34, h * .26); for (let y = h * .62; y < h - 5; y += 3) g.fillRect(3, y, w * (.3 + R() * .5), 1);
  g.fillStyle = 'rgba(70,64,76,.5)'; for (let y = h * .3; y < h * .56; y += 3) g.fillRect(3, y, w * .42, 1); g.restore();
};
seq('news', 3, .56, .42, (g, w, h, R, v) => sheet(g, w, h, R, (v - 1) * .1), 2);
cell('page', .34, .26, (g, w, h, R) => sheet(g, w, h, R, .05, '#7a1c24'), 2);
cell('cup', .2, .2, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(w / 2 + 1, h / 2 + 1, w * .42, 0, 6.3); g.fill(); g.fillStyle = '#d0c8dc'; g.beginPath(); g.arc(w / 2, h / 2, w * .4, 0, 6.3); g.fill(); g.fillStyle = '#c8282c'; g.fillRect(w * .1, h * .44, w * .8, 2); g.fillStyle = '#5a3a30'; g.beginPath(); g.arc(w / 2, h / 2, w * .24, 0, 6.3); g.fill(); }, 3);
cell('box', .42, .3, (g, w, h, R) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(2, 2, w - 2, h - 2); g.fillStyle = '#d6cdb8'; g.fillRect(0, 0, w - 2, h - 2); g.fillStyle = '#c8282c'; g.fillRect(2, 2, w - 6, 3); g.fillStyle = 'rgba(60,40,30,.5)'; g.fillRect(3, 8, w * .6, 1); g.fillRect(3, 11, w * .4, 1); }, 2);
cell('bag', .56, .42, (g, w, h, R) => { const p = blobPts(w / 2, h / 2, w * .44, h * .4, R, .5, 12); shadow(g, p, 2, 2, .3); g.fillStyle = 'rgba(30,28,46,.96)'; ptsPath(g, p); g.fill(); g.fillStyle = 'rgba(190,200,255,.4)'; g.fillRect(w * .3, h * .3, w * .2, 2); g.fillRect(w * .5, h * .55, w * .14, 2); }, 2);
cell('flyer', .32, .24, (g, w, h, R) => { g.save(); g.translate(w / 2, h / 2); g.rotate(.2); g.translate(-w / 2, -h / 2); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(2, 2, w - 3, h - 3); g.fillStyle = '#e8cc3a'; g.fillRect(0, 0, w - 3, h - 3); g.fillStyle = '#b02228'; g.fillRect(2, 2, w - 7, 4); g.fillStyle = 'rgba(30,20,20,.7)'; g.fillRect(3, 9, w * .6, 1); g.fillRect(3, 12, w * .45, 1); g.restore(); }, 2);
cell('notice', .42, .3, (g, w, h, R) => { g.save(); g.translate(w / 2, h / 2); g.rotate(-.12); g.translate(-w / 2, -h / 2); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(2, 2, w - 3, h - 3); g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, w - 3, h - 3); g.fillStyle = '#b02228'; g.fillRect(2, 2, w - 7, h * .28); words(g, 'EVACUATE', w / 2 - 1, h * .17, 7, '#f4efe0', { max: w - 10 }); g.fillStyle = 'rgba(40,36,46,.6)'; for (let y = h * .45; y < h - 5; y += 3) g.fillRect(3, y, w * (.5 + R() * .3), 1); g.restore(); }, 3);
cell('orange', .15, .15, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(w / 2 + 1, h / 2 + 1, w * .42, 0, 6.3); g.fill(); g.fillStyle = '#e8801c'; g.beginPath(); g.arc(w / 2, h / 2, w * .4, 0, 6.3); g.fill(); g.fillStyle = '#ffc060'; g.fillRect(w * .3, h * .28, 2, 2); g.fillStyle = '#5a7a2a'; g.fillRect(w / 2 - 1, h / 2 - 1, 2, 2); }, 4);
cell('apple', .15, .15, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(w / 2 + 1, h / 2 + 1, w * .42, 0, 6.3); g.fill(); g.fillStyle = '#b8242c'; g.beginPath(); g.arc(w / 2, h / 2, w * .4, 0, 6.3); g.fill(); g.fillStyle = '#ff7a70'; g.fillRect(w * .3, h * .28, 2, 2); g.fillStyle = '#3a2a18'; g.fillRect(w / 2 - 1, h * .3, 1, 3); }, 4);
cell('leaf', .42, .32, (g, w, h, R) => { const p = blobPts(w / 2, h / 2, w * .44, h * .4, R, .5, 14); shadow(g, p, 1.5, 1.5, .3); g.fillStyle = '#5a9a3a'; ptsPath(g, p); g.fill(); g.fillStyle = '#86c05a'; ptsPath(g, p, .6, w / 2, h / 2); g.fill(); g.strokeStyle = '#d8e8a0'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(w * .1, h / 2); g.lineTo(w * .9, h / 2); for (const s of [-1, 1]) { g.moveTo(w * .3, h / 2); g.lineTo(w * .45, h / 2 + s * h * .3); g.moveTo(w * .55, h / 2); g.lineTo(w * .7, h / 2 + s * h * .3); } g.stroke(); }, 3);
cell('lantern', .5, .5, (g, w, h, R) => {
  const c = w / 2, p = blobPts(c, c, w * .4, h * .37, R, .3, 14); shadow(g, p, 2, 2, .3); g.fillStyle = '#d02a30'; ptsPath(g, p); g.fill(); g.strokeStyle = '#7a1018'; g.lineWidth = 1.2;
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * w * .38, c + Math.sin(a) * h * .35); g.stroke(); } g.fillStyle = '#e8c040'; g.beginPath(); g.arc(c, c, w * .08, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,170,120,.5)'; g.fillRect(c - w * .26, c - h * .22, w * .12, 2);
}, 2);
cell('tarp', 2.5, 1.8, (g, w, h, R) => {
  const pts = [[0, h * .1], [w * .22, 0], [w * .5, h * .06], [w * .8, 0], [w, h * .15], [w * .95, h * .5], [w, h * .88], [w * .7, h], [w * .4, h * .93], [w * .12, h], [0, h * .7], [w * .05, h * .4]];
  shadow(g, pts, 2.5, 2.5, .3); g.save(); ptsPath(g, pts); g.clip(); const n = 9; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#e8e0d0' : '#c4262e'; g.fillRect(w * i / n, 0, w / n + 1, h); }
  for (let i = 0; i < 7; i++) { const x = R() * w, y = R() * h; const q = g.createLinearGradient(x, y, x + 10, y + 6); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(.5, 'rgba(0,0,20,.32)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - 12, y - 10, 28, 24); }
  grain(g, 0, 0, w, h, 260, R, .3, .14, 2); g.restore();
});
cell('chalk', .9, .62, (g, w, h, R) => { g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(3, 3, w - 3, h - 3); g.fillStyle = '#6a4a2c'; g.fillRect(0, 0, w - 3, h - 3); g.fillStyle = '#26382e'; g.fillRect(3, 3, w - 9, h - 9); words(g, 'FRESH', w * .46, h * .3, 11, '#e8e4d0', { max: w - 20 }); words(g, 'NOODLES 2', w * .46, h * .55, 7, '#e8e4d0', { max: w - 24 }); g.fillStyle = 'rgba(232,228,208,.5)'; for (let i = 0; i < 3; i++) g.fillRect(6, h * .72 + i * 3, w * (.3 + R() * .3), 1); grain(g, 0, 0, w, h, 60, R, .3, .2, 1); }, 2);
cell('wire', 4.6, .7, (g, w, h) => { g.strokeStyle = 'rgba(14,10,24,.9)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(1, h * .6); g.bezierCurveTo(w * .25, h * .1, w * .4, h * .95, w * .6, h * .45); g.bezierCurveTo(w * .78, h * .1, w * .9, h * .8, w - 1, h * .4); g.stroke(); });
cell('bulbs', 4.6, .7, (g, w, h) => { const P = [[.03, .6], [.15, .3], [.28, .42], [.42, .85], [.56, .6], [.68, .24], [.8, .4], [.9, .74], [.99, .4]]; P.forEach(([u, v], i) => { const x = u * w, y = v * h; g.fillStyle = radial(g, x, y, 7, [[0, 'rgba(255,255,255,.95)'], [.3, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(x - 8, y - 8, 16, 16); }); });
cell('plank', .16, 1.3, (g, w, h, R) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(2, 2, w - 2, h - 2); g.fillStyle = '#a8794a'; g.fillRect(0, 0, w - 2, h - 2); g.fillStyle = 'rgba(60,34,16,.5)'; for (let i = 0; i < 4; i++) g.fillRect(R() * (w - 4), R() * h, 1, 4 + R() * 10); g.fillStyle = '#2a2230'; g.fillRect(w / 2 - 1, 3, 2, 2); }, 2);

// a soft contact shadow under small things: concentric rounded rectangles, darkest at the middle (the dressing in dress.js puts one under every piece)
cell('soft', 1, 1, (g, w, h) => { for (let i = 0; i < 9; i++) { const k = i / 9, r = (1 - k) * Math.min(w, h) * .5, x0 = w * .5 - r, y0 = h * .5 - r; g.fillStyle = 'rgba(4,2,12,.075)'; g.beginPath(); g.roundRect(x0, y0, r * 2, r * 2, Math.min(r, 3 + (1 - k) * 4)); g.fill(); } }, .5);
// ---- story pieces: the street after the evacuation
cell('case1', .62, .42, (g, w, h, R) => { g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(3, 3, w - 3, h - 3); g.fillStyle = '#7a2a30'; g.fillRect(0, 0, w - 3, h - 3); g.fillStyle = '#9a3a40'; g.fillRect(2, 2, w - 7, h - 7); g.fillStyle = '#d8b050'; g.fillRect(w * .3, 0, 2, h - 3); g.fillRect(w * .62, 0, 2, h - 3); g.fillStyle = '#3a2a20'; g.fillRect(w * .4, h * .42, w * .12, 2); g.fillStyle = '#e8d8a0'; g.fillRect(w * .46, h * .46, 4, 3); }, 2);
cell('case2', .6, .4, (g, w, h, R) => { g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(3, 3, w - 3, h - 3); g.fillStyle = '#2a4a6a'; g.fillRect(0, 0, w - 3, h - 3); g.fillStyle = '#3a6088'; g.fillRect(2, 2, w - 7, h - 7); g.fillStyle = '#16202c'; g.fillRect(w * .1, h * .16, w * .8, 2); g.fillRect(w * .1, h * .7, w * .8, 2); g.fillStyle = '#d8d0b0'; g.fillRect(w * .78, h * .4, 3, 6); }, 2);
cell('umbrella', 1.0, 1.0, (g, w, h, R) => { const c = w / 2; g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.arc(c + 3, c + 3, c * .92, 0, 6.3); g.fill(); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#24366a' : '#a8242c'; g.beginPath(); g.moveTo(c, c); g.arc(c, c, c * .92, i / 8 * 6.2832, (i + 1) / 8 * 6.2832); g.closePath(); g.fill(); } g.strokeStyle = 'rgba(10,8,20,.7)'; g.lineWidth = 1; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * c * .92, c + Math.sin(a) * c * .92); g.stroke(); } g.fillStyle = '#c8b050'; g.beginPath(); g.arc(c, c, 3, 0, 6.3); g.fill(); g.strokeStyle = '#1c1624'; g.lineWidth = 3; g.beginPath(); g.moveTo(c, c); g.lineTo(c + c * .5, c + c * 1.0); g.stroke(); }, 1.5);
cell('shoe', .32, .15, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(w / 2 + 1.5, h / 2 + 1.5, w * .45, h * .42, 0, 0, 6.3); g.fill(); g.fillStyle = '#e8e0d0'; g.beginPath(); g.ellipse(w / 2, h / 2, w * .45, h * .4, 0, 0, 6.3); g.fill(); g.fillStyle = '#c8282c'; g.fillRect(w * .5, h * .25, w * .3, h * .5); g.fillStyle = '#2a2430'; g.fillRect(w * .1, h * .35, 4, h * .3); }, 4);
cell('scarf', .8, .26, (g, w, h, R) => { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(2, 2, w - 2, h - 2); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#c8282c' : '#e8e0d0'; g.fillRect(i * w / 8, 0, w / 8 + 1, h - 2); } g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(w * .3, 0, 2, h); g.fillStyle = '#e8e0d0'; for (let i = 0; i < 5; i++) g.fillRect(w - 2, i * (h / 5), 2, 2); }, 3);
cell('tape', 3.2, .16, (g, w, h, R) => { for (let x = -12; x < w + 12; x += 8) { g.fillStyle = 'rgba(236,190,40,.95)'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 4, h); g.lineTo(x + 10, 0); g.lineTo(x + 6, 0); g.fill(); } g.fillStyle = 'rgba(20,16,30,.55)'; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1); chips(g, 0, 0, w, h, R, .3, 2); }, 2);
cell('shards', 2.6, 1.5, (g, w, h, R) => { for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, L = 1.5 + R() * 3.5; g.fillStyle = R() < .4 ? 'rgba(236,246,255,.85)' : 'rgba(150,200,232,.7)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + R() * 2); g.lineTo(x + R() * 2, y + L); g.closePath(); g.fill(); } });
cell('sparkle', 2.6, 1.5, (g, w, h, R) => { for (let i = 0; i < 12; i++) { const x = R() * w, y = R() * h; g.fillStyle = radial(g, x, y, 4, [[0, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(x - 4, y - 4, 8, 8); } });

// ---- story pieces: the pressworks yard and the dock
seq('sheetP', 3, .6, .44, (g, w, h, R, v) => { g.save(); g.translate(w / 2, h / 2); g.rotate((v - 1) * .12); g.translate(-w / 2, -h / 2); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(2, 2, w - 3, h - 3); g.fillStyle = '#ddd6c6'; g.fillRect(1, 1, w - 4, h - 4); const cols = ['#1ea0d8', '#d0307a', '#e8c82a', '#16141e']; for (let i = 0; i < 4; i++) { g.fillStyle = cols[(i + v) % 4]; g.fillRect(3 + i * (w - 8) / 4, h - 6, (w - 8) / 4 - 1, 3); } g.fillStyle = 'rgba(40,36,50,.5)'; for (let y = 5; y < h - 9; y += 3) g.fillRect(3, y, w * (.3 + R() * .5), 1); if (v === 1) { g.fillStyle = cols[2]; g.fillRect(w * .55, 5, w * .3, h * .3); } g.restore(); }, 2);
cell('plate', .64, .46, (g, w, h, R) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(2, 2, w - 3, h - 3); const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#c4c6d4'); q.addColorStop(.5, '#8c90a4'); q.addColorStop(1, '#b0b2c4'); g.fillStyle = q; g.fillRect(0, 0, w - 3, h - 3); g.fillStyle = 'rgba(40,40,60,.55)'; for (const [x, y] of [[3, 3], [w - 8, 3], [3, h - 8], [w - 8, h - 8]]) { g.fillRect(x, y + 2, 5, 1); g.fillRect(x + 2, y, 1, 5); } g.fillStyle = 'rgba(30,30,50,.45)'; g.fillRect(w * .2, h * .4, w * .45, h * .18); }, 2);
cell('core', .62, .62, (g, w, h, R) => { const c = w / 2; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(c + 2, c + 2, c * .92, 0, 6.3); g.fill(); g.fillStyle = '#9a7a52'; g.beginPath(); g.arc(c, c, c * .92, 0, 6.3); g.fill(); g.fillStyle = '#c0a074'; g.beginPath(); g.arc(c, c, c * .74, 0, 6.3); g.fill(); g.fillStyle = '#16121c'; g.beginPath(); g.arc(c, c, c * .6, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,240,210,.3)'; g.fillRect(c - c * .5, c - c * .8, c * .5, 1.5); }, 2);
cell('hose', 1.4, 1.4, (g, w, h) => { const c = w / 2; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowOffsetX = 2; g.shadowOffsetY = 2; for (let i = 0; i < 3; i++) { g.strokeStyle = '#e07a1c'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * (.86 - i * .24), 0, 6.3); g.stroke(); g.strokeStyle = 'rgba(255,220,150,.55)'; g.lineWidth = 1.5; g.beginPath(); g.arc(c - 1, c - 1, c * (.86 - i * .24), 3.5, 5); g.stroke(); } g.shadowColor = 'transparent'; g.fillStyle = '#b0a888'; g.fillRect(c - 3, c - 5, 6, 10); }, 1.5);
cell('wrap', .9, .6, (g, w, h, R) => { const p = blobPts(w / 2, h / 2, w * .43, h * .4, R, .6, 14); g.fillStyle = 'rgba(210,225,255,.28)'; ptsPath(g, p); g.fill(); g.strokeStyle = 'rgba(235,242,255,.55)'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(R() * w, R() * h); g.lineTo(R() * w, R() * h); g.stroke(); } }, 2);
cell('strap', .1, 1.4, (g, w, h, R) => { g.fillStyle = '#3a6ac8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, 0, 1, h); chips(g, 0, 0, w, h, R, .15, 1); }, 3);
cell('pallet', 1.2, 1.0, (g, w, h, R) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(3, 3, w - 3, h - 3); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#a07048' : '#b0804e'; g.fillRect(0, i * h / 5, w - 3, h / 5 - 1.5); } g.fillStyle = 'rgba(60,34,16,.5)'; for (let i = 0; i < 12; i++) g.fillRect(R() * w, R() * h, 4 + R() * 8, 1); chips(g, 0, 0, w, h, R, .1, 2); }, 1.5);
cell('chock', .34, .22, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(2, 2, w - 2, h - 2); g.fillStyle = '#e8b82a'; g.fillRect(0, 0, w - 2, h - 2); g.fillStyle = '#1c1a24'; for (let i = 0; i < 4; i++) g.fillRect(i * (w / 4), 0, w / 8, h - 2); }, 3);
// a pool of light on the ground (additive): a soft round glow, tinted by the vertex colour
cell('streak', 1.0, 4.2, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.12, 'rgba(255,255,255,.7)'); q.addColorStop(.5, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); const k = g.createLinearGradient(0, 0, w, 0); k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(.5, 'rgba(0,0,0,1)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.fillStyle = k; g.fillRect(0, 0, w, h); }, .5);
cell('pool', 6, 6, (g, w, h) => { g.fillStyle = radial(g, w / 2, h / 2, w / 2, [[0, 'rgba(255,255,255,.9)'], [.25, 'rgba(255,255,255,.45)'], [.6, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(0, 0, w, h); }, .45);
cell('glint', .5, .5, (g, w, h) => { g.fillStyle = radial(g, w / 2, h / 2, w / 2, [[0, 'rgba(255,255,255,1)'], [.4, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(0, h / 2 - 1, w, 1.5); g.fillRect(w / 2 - 1, 0, 1.5, h); }, 2);
