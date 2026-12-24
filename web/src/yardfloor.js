// The painted floor of zone 5 (the freight yard), drawn in metres by zones.js (worldTex). Everything here is paint: it costs no draw call and no triangle.
// Layers: the concrete plaza and apron, the ballast of the siding, the ring road and its markings, the loading bays, the container slots, then the story: tyre marks,
// oil with a sheen, puddles, patched asphalt, trench drains, weeds, litter and spilled ballast.
import { rect, blot } from '../kit/ps2.js';
import * as A from './zoneart.js';
import { ZONE5 } from './zonemap.js';
const { poly, hazardRect } = A;

const WHITE = 'rgba(226,222,234,.75)', YEL = 'rgba(232,184,46,.82)';
const line = (g, pts, color, w, dash = null, cap = 'butt') => { g.save(); g.lineCap = cap; g.lineJoin = 'round'; g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); g.restore(); };
const curve = (g, x0, z0, cx, cz, x1, z1, color, w, dash = null) => { g.save(); g.lineCap = 'round'; g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x0, z0); g.quadraticCurveTo(cx, cz, x1, z1); g.stroke(); g.restore(); };
const ellipse = (g, x, z, rx, rz, fill, a = 0) => { g.save(); g.translate(x, z); g.rotate(a); g.fillStyle = fill; g.beginPath(); g.ellipse(0, 0, rx, rz, 0, 0, 6.2832); g.fill(); g.restore(); };
const corner = (g, x, z, sx, sz, L = .55, w = .1, c = WHITE) => { line(g, [[x + sx * L, z], [x, z], [x, z + sz * L]], c, w); };

export function paintYard(g) {
  const R = A.rng(5051);
  // the layout comes from the map (spacing pass): the warehouse, the container, the forklift and the booth
  const WH = ZONE5.find((p) => p.type === 'warehouse'), CT = ZONE5.find((p) => p.type === 'container'), FK = ZONE5.find((p) => p.type === 'forklift'), BO = ZONE5.find((p) => p.type === 'booth');
  const wx0 = WH.x - WH.hx, wx1 = WH.x + WH.hx, wz0 = WH.z - WH.hz, wz1 = WH.z + WH.hz, PX1 = wx0 - .2;
  // ---- the plain surfaces
  rect(g, 50, -10.4, PX1 - 50, 20.8, '#7e7c8e');                                                    // the concrete plaza west of the warehouse
  for (let x = 50; x < PX1; x += 4) for (let z = -10.4; z < 10.4; z += 4) { const k = R(); rect(g, x, z, Math.min(4, PX1 - x), Math.min(4, 10.4 - z), `rgba(${k < .5 ? '255,255,255' : '10,8,24'},${.025 + R() * .045})`); }   // every slab a little different
  g.strokeStyle = 'rgba(18,14,30,.55)'; g.lineWidth = .06;
  for (let x = 50; x <= PX1 + 2; x += 4) { g.beginPath(); g.moveTo(x, -10.4); g.lineTo(x, 10.4); g.stroke(); } for (let z = -10; z <= 10; z += 4) { g.beginPath(); g.moveTo(50, z); g.lineTo(PX1, z); g.stroke(); }
  g.strokeStyle = 'rgba(210,206,224,.16)'; g.lineWidth = .03; for (let x = 50; x <= PX1 + 2; x += 4) { g.beginPath(); g.moveTo(x + .06, -10.4); g.lineTo(x + .06, 10.4); g.stroke(); }   // the lit lip of each joint
  rect(g, wx0 - 1.5, wz0 - 1.3, WH.hx * 2 + 3.5, 11.3, '#7a7889');                                                   // the apron round the warehouse
  g.strokeStyle = 'rgba(18,14,30,.5)'; g.lineWidth = .06; for (let x = wx0 - 1.5; x < wx1 + 2; x += 3.8) { g.beginPath(); g.moveTo(x, wz0 - 1.3); g.lineTo(x, wz0 + 10); g.stroke(); }
  // ---- the ballast bed of the siding along the south wall: stones in three greys, a darker bed under the sleepers, a clean line where the apron stops
  rect(g, 57, 7.2, 17.2, 3.4, '#6a645c');
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${['34,30,30', '176,168,156', '120,112,104', '84,76,70'][R() * 4 | 0]},${.25 + R() * .45})`; g.fillRect(57 + R() * 17.2, 7.2 + R() * 3.4, .04 + R() * .09, .04 + R() * .07); }
  rect(g, 57, 7.0, 17.2, .2, 'rgba(20,16,24,.5)');
  for (let i = 0; i < 160; i++) { const x = 57 + R() * 17, z = 6.35 + R() * .9; g.fillStyle = `rgba(${R() < .5 ? '40,36,34' : '168,160,148'},${.4 + R() * .4})`; g.fillRect(x, z, .05 + R() * .07, .04 + R() * .05); }   // ballast kicked onto the apron
  hazardRect(g, 51.8, 6.62, 74.2, 6.92, .3, .8); A.ground(g, 'MIND THE TRACK', 61.0, 6.28, .26, 'rgba(232,228,238,.55)');
  // ---- the ring road: dashed yellow centre line round the warehouse, white edge lines, arrows that show the way round (worn: the paint is patchy)
  g.setLineDash([.7, .55]); g.strokeStyle = 'rgba(232,184,46,.82)'; g.lineWidth = .16; g.beginPath(); g.moveTo(58.5, -7.9); g.lineTo(71.8, -7.9); g.lineTo(71.8, 5.5); g.lineTo(58.5, 5.5); g.stroke(); g.setLineDash([]);
  g.strokeStyle = 'rgba(224,220,232,.7)'; g.lineWidth = .14; g.beginPath(); g.moveTo(wx0 - 1.3, wz0 - 1.0); g.lineTo(wx1 + 1.0, wz0 - 1.0); g.lineTo(wx1 + 1.0, wz1 + 3.6); g.lineTo(wx0 - 1.3, wz1 + 3.6); g.stroke();
  const arrow = (x, z, a, c = 'rgba(232,228,238,.8)') => { g.save(); g.translate(x, z); g.rotate(a); poly(g, [[-.9, -.22], [.3, -.22], [.3, -.55], [1.1, 0], [.3, .55], [.3, .22], [-.9, .22]], c); g.restore(); };
  arrow(62, -8.7, 0); arrow(66.5, -8.7, 0); arrow(72.3, -2.0, Math.PI / 2); arrow(72.3, 2.0, Math.PI / 2); arrow(65.5, 6.25, Math.PI); arrow(61, 6.25, Math.PI); arrow(55.5, -8.6, 0);
  // ---- the turning circle in the plaza: the open floor in front of gate 4 where a forklift swings round, a worn dashed ring with four ticks and its name
  { const cx = 55.7, cz = -0.3; g.save(); g.setLineDash([.9, .7]); g.strokeStyle = 'rgba(226,222,234,.34)'; g.lineWidth = .12; g.beginPath(); g.arc(cx, cz, 5.7, 0, 6.2832); g.stroke(); g.restore();
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4; line(g, [[cx + Math.cos(a) * 5.35, cz + Math.sin(a) * 5.35], [cx + Math.cos(a) * 6.05, cz + Math.sin(a) * 6.05]], 'rgba(232,184,46,.6)', .16); }
    A.ground(g, 'TURNING CIRCLE', cx + 3.2, cz + 3.4, .5, 'rgba(226,222,234,.34)'); }
  // ---- loading bays in front of the warehouse doors: outlines, numbers, a chevron apron and a wheel-stop line
  const bz = wz1 + 1.1;   // the bays start 1.1 m out from the doors
  g.strokeStyle = WHITE; g.lineWidth = .12; for (const x of A.WH_DOORS) g.strokeRect(WH.x + x - 1.1, bz, 2.2, 2.2);
  A.WH_DOORS.forEach((x, i) => { A.ground(g, 'BAY ' + (i + 1), WH.x + x, bz + 1.35, .55, 'rgba(226,222,234,.7)'); A.ground(g, String(i + 1), WH.x + x, bz + .5, .42, 'rgba(232,184,46,.55)'); line(g, [[WH.x + x - 1.0, bz - .4], [WH.x + x + 1.0, bz - .4]], 'rgba(232,184,46,.7)', .09); });
  // ---- the container slot: corner brackets round the red box, the slot number, and the walking lane beside it
  for (const sx of [-1, 1]) corner(g, CT.x + sx * (CT.hx + .3), CT.z - CT.hz - .3, -sx, 1, .55, .1, 'rgba(232,228,238,.7)');   // the slot's two north corners (the south side is the wall)
  A.ground(g, 'A1', CT.x, CT.z - CT.hz - .75, .45, 'rgba(232,228,238,.55)'); A.ground(g, 'A2', CT.x + CT.hx + 1.5, CT.z + .3, .45, 'rgba(232,228,238,.35)');
  // ---- the gate thresholds: hazard blocks, stop lines, the word YARD
  hazardRect(g, 50.4, -3.6, 51.2, 3.6, .3, .85); rect(g, 52.3, -3.6, .45, 7.2, 'rgba(232,228,238,.8)'); A.ground(g, 'STOP', 53.3, 0, .8, 'rgba(232,228,238,.75)', -Math.PI / 2);
  hazardRect(g, 71.8, -3.6, 72.8, 3.6, .3, .85); rect(g, 70.9, -3.6, .45, 7.2, 'rgba(232,228,238,.8)'); A.ground(g, 'STOP', 70.2, 0, .8, 'rgba(232,228,238,.75)', Math.PI / 2);
  A.ground(g, 'YARD 5', 54.0, -4.4, 1.5, 'rgba(232,184,46,.5)', 0); hazardRect(g, wx0 - .2, wz0 - .55, wx1 + .2, wz0 - .2, .3, .8);
  // the red no-go box in front of the east gate, and a keep-clear grid in the crane's corner
  g.save(); g.beginPath(); g.rect(50.4, -10.4, 3.4, 2.6); g.clip(); hazardRect(g, 50.4, -10.4, 53.8, -7.8, .45, .35, 'rgba(232,184,46,', 'rgba(24,20,32,'); g.restore();
  // ---- the forklift park and the pallet square (the models stand on them)
  g.strokeStyle = YEL; g.lineWidth = .1; g.strokeRect(FK.x - FK.hx - .1, FK.z - FK.hz - .5, FK.hx * 2 + 1.2, FK.hz * 2 + .5); A.ground(g, 'F/L', FK.x + 1.6, FK.z, .5, 'rgba(232,184,46,.6)', -Math.PI / 2);
  g.strokeStyle = WHITE; g.lineWidth = .08; g.strokeRect(54.0, 4.6, 1.6, 1.6); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rect(g, 54.8 + sx * .8 - .06, 5.4 + sz * .8 - .06, .12, .12, 'rgba(232,184,46,.8)');   // the pallet square
  // ---- the pedestrian lane from the gatehouse to the warehouse's west door: green kerb paint and chevrons that point east
  rect(g, BO.x + 1.4, -6.95, wx0 - BO.x - 1.8, .1, 'rgba(70,170,110,.5)'); rect(g, BO.x + 1.4, -6.05, wx0 - BO.x - 1.8, .1, 'rgba(70,170,110,.5)');   // from the gatehouse to the warehouse's west door
  for (let x = BO.x + 2.0; x < wx0 - 1.2; x += 1.6) poly(g, [[x, -6.9], [x + .6, -6.5], [x, -6.1], [x + .25, -6.1], [x + .85, -6.5], [x + .25, -6.9]], 'rgba(70,170,110,.55)');
  // ---- the story: wear, oil, puddles, patches, tyre marks, drains, weeds, litter
  for (let i = 0; i < 30; i++) blot(g, 50 + R() * 24, -10 + R() * 20, .5 + R() * 1.4, 0x0a0812, .26 + R() * .26);
  for (let i = 0; i < 9; i++) { const x = 51 + R() * 22, z = -9 + R() * 14; curve(g, x, z, x + 4 + R() * 3, z + (R() - .5) * 2, x + 8 + R() * 4, z + (R() - .5) * 3, 'rgba(8,6,16,.4)', .2); }
  // repaired asphalt: a patch with a hard edge and a tar seam, in a slightly newer black
  for (let i = 0; i < 9; i++) { const w = 1.2 + R() * 2.6, h = .8 + R() * 1.5, x = 51 + R() * 20, z = -9 + R() * 16; if (x > 53 && x < 58 && z > -4.2 && z < 2.2) continue; rect(g, x, z, w, h, `rgba(18,16,28,${.22 + R() * .16})`); g.strokeStyle = 'rgba(6,4,12,.55)'; g.lineWidth = .05; g.strokeRect(x, z, w, h); line(g, [[x + .1, z + h + .06], [x + w - .1, z + h + .06]], 'rgba(214,208,226,.10)', .04); }
  // the double rubber tracks of the forklifts, from each bay out to the plaza, with a skid where they swerve
  for (const [x0, z0, cx, cz, x1, z1] of [[62.0, 5.2, 59.0, 6.2, 54.2, 5.4], [64.0, 5.2, 61, 7.0, 55.5, 6.7], [66.0, 5.2, 63.5, 6.5, 59.5, 4.6], [53.5, -1.2, 52.8, 2.0, 55.3, 5.6]]) for (const o of [-.17, .17]) curve(g, x0, z0 + o, cx, cz + o, x1, z1 + o, 'rgba(6,4,12,.34)', .09);
  for (const o of [-.18, .18]) { curve(g, 71.6, -6.0, 72.4, -1.5, 71.0, 3.6, 'rgba(4,2,10,.46)', .08, [.5, .12]); curve(g, 60.8, -7.4, 58.6, -6.2, 58.2, -4.4, 'rgba(4,2,10,.4)', .08, [.4, .1]); void o; }
  for (const [x, z, k] of [[65.0, 4.3, 1.1], [62.6, 3.9, .8], [66.4, 3.8, .7], [58.2, 5.4, .9], [57.4, -2.2, .6], [60.6, -7.0, .8]]) { blot(g, x, z, 1.1 * k, 0x07040c, .55); blot(g, x + .3, z + .1, .6 * k, 0x03020a, .5); for (const [c, dx] of [['rgba(110,70,200,.16)', 0], ['rgba(40,170,150,.14)', .12], ['rgba(190,70,120,.1)', .24]]) { g.strokeStyle = c; g.lineWidth = .05; g.beginPath(); g.ellipse(x + dx * .5, z, 1.0 * k - dx, .7 * k - dx * .6, .3, 0, 6.28); g.stroke(); } }   // oil, with the rainbow sheen on top
  for (const [x, z, w, h, a] of [[61.6, 6.1, 1.9, .5, .1], [70.0, 4.6, 1.2, .8, -.4], [55.2, -7.2, 1.5, .7, .2], [58.8, 1.6, 1.0, .5, 0], [72.6, -6.2, 1.4, .6, .5]]) { ellipse(g, x, z, w / 2 + .1, h / 2 + .1, 'rgba(196,204,236,.16)', a); ellipse(g, x, z, w / 2, h / 2, 'rgba(14,20,48,.52)', a); ellipse(g, x - w * .12, z - h * .12, w * .22, h * .18, 'rgba(120,150,210,.2)', a); }   // puddles
  // trench drains: a dark slot with ribs, and the round gullies
  const trench = (x0, z0, x1, z1, w = .26) => { line(g, [[x0, z0], [x1, z1]], 'rgba(10,8,16,.55)', w + .08); line(g, [[x0, z0], [x1, z1]], 'rgba(150,148,166,.55)', w * .7, [.05, .1]); };
  trench(wx0 - .6, 5.1, wx1 + 1.0, 5.1); trench(53.0, -10.0, 53.0, -7.9, .22); trench(71.3, -9.8, 71.3, -8.0, .22);
  for (const [x, z] of [[60.5, -8.8], [67.0, 6.3], [53.2, 1.5], [72.4, 0.4], [66.4, -8.8]]) { rect(g, x - .45, z - .3, .9, .6, '#2a2832'); g.strokeStyle = '#6a6876'; g.lineWidth = .04; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x - .4 + k * .2, z - .26); g.lineTo(x - .4 + k * .2, z + .26); g.stroke(); } rect(g, x - .5, z - .35, 1.0, .05, 'rgba(210,206,224,.2)'); }
  // cracks, with weeds growing out of the long ones
  g.strokeStyle = 'rgba(8,6,16,.55)'; g.lineWidth = .05; const cracks = [];
  for (let i = 0; i < 18; i++) { let x = 50 + R() * 24, z = -10 + R() * 20; const pts = [[x, z]]; for (let k = 0; k < 7; k++) pts.push([x += (R() - .5) * 1.4, z += (R() - .5) * 1.4]); line(g, pts, 'rgba(8,6,16,.55)', .05); cracks.push(pts); }
  for (const pts of cracks) { const [x, z] = pts[pts.length - 1]; for (let k = 0; k < 5; k++) { g.strokeStyle = `rgba(${70 + R() * 30 | 0},${110 + R() * 40 | 0},${50 + R() * 20 | 0},.8)`; g.lineWidth = .035; g.beginPath(); g.moveTo(x, z); g.lineTo(x + (R() - .5) * .36, z - .1 - R() * .22); g.stroke(); } }
  // litter: paper, cans, a glove, a hi-vis strip, most of it gathered against the kerbs of the plaza and the apron
  for (let i = 0; i < 70; i++) { const x = 50.5 + R() * 23, z = -10 + R() * 19.6; rect(g, x, z, .08 + R() * .14, .06 + R() * .1, ['rgba(230,226,214,.55)', 'rgba(200,60,50,.5)', 'rgba(70,120,200,.5)', 'rgba(232,184,46,.55)', 'rgba(150,150,160,.5)'][R() * 5 | 0]); }
  // soot and diesel dirt where the lorries stand, and grime in the corners
  blot(g, 71.2, -6.9, 2.4, 0x04020a, .3); blot(g, 50.8, -9.8, 2.2, 0x04020a, .3); blot(g, 73.6, 6.2, 2.6, 0x04020a, .3); blot(g, 50.6, 9.6, 2.6, 0x04020a, .3);
}
