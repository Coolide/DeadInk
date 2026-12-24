// The painted floor of zone 6 (the foundry), drawn in metres by foundry.js (worldTex). Paint only: no draw call, no triangle.
// Steel plates with tread, bevels and welds; plates worn bright where boots walk and rusty in the corners; heat stains and scorch; the slag trough and its splashes; trench drains;
// the casting pit with its rings; safety lines, walking-lane paint and stencilled numbers.
import { rect, blot } from '../kit/ps2.js';
import * as A from './zoneart.js';
import { ZONE6 } from './zonemap.js';
const FURN = ZONE6.filter((p) => p.type === 'furnace'), under = (x, z, w = 0, h = 0) => FURN.some((f) => x >= f.x - f.hx - .15 && x + w <= f.x + f.hx + .15 && z >= f.z - f.hz - .15 && z + h <= f.z + f.hz + .15);   // a rectangle that lies wholly under a furnace's plinth
const { hazardRect } = A;

const line = (g, pts, color, w, dash = null, cap = 'butt') => { g.save(); g.lineCap = cap; g.lineJoin = 'round'; g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); g.restore(); };

export function paintFoundry(g, { CH, MOUTHS, VENTS }) {
  const R = A.rng(6061);
  // ---- steel plates in the lanes: 2 x 1.2 m each, every one a different tone, with bevels, tread, bolts and welds
  const plate = (x, z, w, h) => {
    const k = R(), rust = R() < .12, tone = rust ? [92, 70, 66] : [70 + (R() * 16 | 0), 66 + (R() * 14 | 0), 78 + (R() * 16 | 0)];
    rect(g, x, z, w, h, `rgb(${tone[0]},${tone[1]},${tone[2]})`);
    g.strokeStyle = `rgba(190,186,206,${.06 + k * .06})`; g.lineWidth = .025; for (let d = -h; d < w; d += .16) { g.beginPath(); g.moveTo(Math.max(x, x + d), z + Math.max(0, -d)); g.lineTo(Math.min(x + w, x + d + h), z + Math.min(h, w - d)); g.stroke(); }   // tread: a lattice of diagonals
    rect(g, x, z, w, .035, 'rgba(210,206,226,.22)'); rect(g, x, z, .035, h, 'rgba(210,206,226,.14)'); rect(g, x, z + h - .04, w, .04, 'rgba(6,4,12,.5)'); rect(g, x + w - .04, z, .04, h, 'rgba(6,4,12,.4)');                     // lit top and left edge, dark bottom and right
    g.strokeStyle = 'rgba(8,6,14,.75)'; g.lineWidth = .045; g.strokeRect(x, z, w, h);
    g.fillStyle = 'rgba(190,186,206,.55)'; for (const [a, b] of [[.13, .13], [w - .13, .13], [.13, h - .13], [w - .13, h - .13], [w / 2, .13], [w / 2, h - .13]]) g.fillRect(x + a - .035, z + b - .035, .075, .075);
    if (R() < .35) { g.fillStyle = 'rgba(230,226,240,.12)'; g.fillRect(x + .3 + R() * (w - 1), z + .2 + R() * (h - .6), .5 + R() * .8, .12); }                                                                                   // a bright scuff
    if (rust) blot(g, x + R() * w, z + R() * h, .5, 0x6a3a1a, .4);
  };
  for (const [x0, z0, x1, z1] of [[75, -10.4, 101.6, 10.4]]) for (let x = x0; x < x1; x += 2) for (let z = z0; z < z1; z += 1.2) if (!under(x, z, Math.min(2, x1 - x), Math.min(1.2, z1 - z))) plate(x, z, Math.min(2, x1 - x), Math.min(1.2, z1 - z));   // the whole floor but what lies under a furnace (the south furnace is short since the spacing pass, so its old lane is plated now)
  // welded patch plates: a bright rectangle with a fat seam, where the floor was repaired
  for (let i = 0; i < 7; i++) { const x = 76 + R() * 24, z = -9 + R() * 18, w = .8 + R() * .9, h = .6 + R() * .7; if (Math.abs(z) < 2.6 || under(x, z, w, h)) continue; rect(g, x, z, w, h, 'rgba(120,116,140,.55)'); g.strokeStyle = 'rgba(214,210,226,.4)'; g.lineWidth = .05; g.setLineDash([.1, .06]); g.strokeRect(x, z, w, h); g.setLineDash([]); }
  // ---- heat stains in front of the furnace mouths and round the pit, scorch on the plates, soot
  for (const [x, sd] of MOUTHS) { blot(g, x, sd * 1.2, 2.0, 0xff7a1a, .2); blot(g, x, sd * 2.3, 1.2, 0x050208, .5); }
  blot(g, 96.5, 0, 6, 0xff6a10, .18); blot(g, 96.5, 0, 8, 0x040208, .3);
  // ---- yellow safety lines round the furnace bases and the walking lanes
  hazardRect(g, 79.0, -6.45, 92.0, -6.0, .3, .9); hazardRect(g, 79.0, -2.5, 92.0, -2.05, .3, .9); hazardRect(g, 87.4, 2.05, 92.6, 2.5, .3, .9); hazardRect(g, 87.4, 6.0, 92.6, 6.45, .3, .9);
  g.strokeStyle = 'rgba(232,184,46,.75)'; g.lineWidth = .14; g.setLineDash([]); for (const z of [-9.4, 9.4]) { g.beginPath(); g.moveTo(75.4, z); g.lineTo(101.2, z); g.stroke(); }
  g.beginPath(); g.moveTo(75.6, -9.4); g.lineTo(75.6, 9.4); g.stroke();
  // the walking lane of the north and south sides: a green line either edge, arrows pointing toward the pit, worn
  for (const z of [-7.6, 7.6]) { line(g, [[77, z - .55], [99, z - .55]], 'rgba(70,170,110,.45)', .08, [1.4, .5]); line(g, [[77, z + .55], [99, z + .55]], 'rgba(70,170,110,.45)', .08, [1.4, .5]); for (let x = 79; x < 99; x += 4.2) { g.save(); g.translate(x, z); A.poly(g, [[-.5, -.14], [.1, -.14], [.1, -.3], [.6, 0], [.1, .3], [.1, .14], [-.5, .14]], 'rgba(70,170,110,.4)'); g.restore(); } }
  // ---- trench drains with grating along the lanes, and square drain covers
  const trench = (x0, z0, x1, z1, w = .34) => { line(g, [[x0, z0], [x1, z1]], 'rgba(8,6,14,.7)', w + .1); line(g, [[x0, z0], [x1, z1]], 'rgba(20,24,40,.9)', w); line(g, [[x0, z0], [x1, z1]], 'rgba(150,150,170,.6)', w * .9, [.05, .1]); line(g, [[x0, z0], [x1, z1]], 'rgba(120,150,190,.18)', .05); };
  trench(76.0, -8.5, 100.0, -8.5); trench(76.0, 8.5, 100.0, 8.5);
  // the open floor south-west of the channel (the room to run a crowd round, 12 m across): a worn yellow ring and its name, like the turning circle of the freight yard
  { const cx = 81.5, cz = 3.9; g.save(); g.setLineDash([.9, .7]); g.strokeStyle = 'rgba(232,184,46,.42)'; g.lineWidth = .14; g.beginPath(); g.arc(cx, cz, 5.8, 0, 6.2832); g.stroke(); g.restore(); A.ground(g, 'MOULD FLOOR', cx + .6, cz + 1.2, .5, 'rgba(232,184,46,.4)'); }
  // ---- the slag channel: a dark trough with a stone rim, running east along the middle lane, and short branches from each furnace mouth
  const trough = (x0, z0, x1, z1, w) => { g.lineCap = 'butt'; g.strokeStyle = '#17121a'; g.lineWidth = w + .46; g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); g.strokeStyle = '#7a6a60'; g.lineWidth = w + .22; g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); g.strokeStyle = '#0c0810'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); };
  trough(CH.x0, CH.z, CH.x1, CH.z, .7); for (const [x, sd] of MOUTHS) trough(x, sd * 2.2, x, sd * .3, .4);
  // splashes of cooled slag along the channel: dark crusts with a few orange glints, and drips that ran off the rim
  for (let i = 0; i < 70; i++) { const x = CH.x0 + R() * (CH.x1 - CH.x0), s = R() < .5 ? -1 : 1, z = s * (.5 + R() * .9), r = .05 + R() * .16; blot(g, x, z, r * 2.4, 0x040208, .55); g.fillStyle = 'rgba(32,24,28,.85)'; g.beginPath(); g.ellipse(x, z, r * 1.4, r, R() * 3, 0, 6.28); g.fill(); if (R() < .3) { g.fillStyle = 'rgba(255,120,30,.75)'; g.fillRect(x - .02, z - .02, .05, .04); } }
  // ---- the casting pit: rings, the target of paint round the ladle, a chequered apron
  g.fillStyle = '#17121a'; g.beginPath(); g.arc(96.5, 0, 2.5, 0, 6.3); g.fill(); g.strokeStyle = '#7a6a60'; g.lineWidth = .25; g.beginPath(); g.arc(96.5, 0, 2.6, 0, 6.3); g.stroke();
  g.strokeStyle = 'rgba(232,184,46,.8)'; g.lineWidth = .16; for (const r of [3.8, 5.0]) { g.beginPath(); g.arc(96.5, 0, r, 0, 6.3); g.stroke(); }
  g.save(); g.beginPath(); g.arc(96.5, 0, 4.4, 0, 6.3); g.arc(96.5, 0, 3.9, 0, 6.3, true); g.clip(); hazardRect(g, 91, -5, 102, 5, .35, .9); g.restore();
  for (let a = 0; a < 6.3; a += Math.PI / 4) { g.strokeStyle = 'rgba(232,228,238,.35)'; g.lineWidth = .08; g.beginPath(); g.moveTo(96.5 + Math.cos(a) * 5.0, Math.sin(a) * 5.0); g.lineTo(96.5 + Math.cos(a) * 6.8, Math.sin(a) * 6.8); g.stroke(); }
  A.ground(g, 'DANGER  MOLTEN METAL', 85.5, 0, .55, 'rgba(232,184,46,.55)'); A.ground(g, '6', 77.6, 0, 3.4, 'rgba(232,184,46,.28)', Math.PI / 2);
  A.ground(g, 'LAST STAND', 99.5, -8.4, .6, 'rgba(232,228,238,.35)');
  A.ground(g, 'F1', 78.3, -4.25, .6, 'rgba(232,228,238,.4)', -Math.PI / 2); A.ground(g, 'F2', 86.6, 4.25, .6, 'rgba(232,228,238,.4)', -Math.PI / 2); A.ground(g, 'POUR', 92.6, -1.5, .4, 'rgba(232,184,46,.4)'); A.ground(g, 'POUR', 92.6, 1.5, .4, 'rgba(232,184,46,.4)');
  // ---- soot, scorch marks, cracks, cable runs, vents
  for (let i = 0; i < 44; i++) blot(g, 75 + R() * 27, -10 + R() * 20, .5 + R() * 1.4, 0x040208, .28 + R() * .3);
  for (let i = 0; i < 20; i++) { let x = 75 + R() * 27, z = -10 + R() * 20; const pts = [[x, z]]; for (let k = 0; k < 6; k++) pts.push([x += (R() - .5) * 1.4, z += (R() - .5) * 1.4]); line(g, pts, 'rgba(4,2,8,.55)', .05); }
  g.strokeStyle = 'rgba(8,6,12,.8)'; g.lineWidth = .16; for (const [x0, z0, x1, z1] of [[76, -7.4, 88, -7.4], [88, -7.4, 88, -9.4], [78, 7.6, 94, 7.6], [94, 7.6, 94, 3]]) { g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); }
  for (const [x, z] of VENTS) { rect(g, x - .6, z - .6, 1.2, 1.2, '#14101a'); g.strokeStyle = '#6a6470'; g.lineWidth = .06; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x - .5 + k * .2, z - .55); g.lineTo(x - .5 + k * .2, z + .55); g.stroke(); } rect(g, x - .65, z - .65, 1.3, .05, 'rgba(210,206,224,.2)'); }
  // boot wear: pale scuffs along the walking lines
  for (let i = 0; i < 120; i++) { const x = 76 + R() * 25, z = [-7.6, 7.6, 0][R() * 3 | 0] + (R() - .5) * .8; rect(g, x, z, .1 + R() * .3, .05, 'rgba(210,206,226,.1)'); }
}
