// Zone 6, the foundry: soot floor with slag channels, twin furnace blocks (a figure of eight to run), conveyors and pipes overhead, steam, sparks and the last-stand arena with its ladle.
// Static pieces go into the merged, baked meshes of zones.js (the Stat collector). Everything that glows or moves is kept here and animated in update() and sprites().
import { THREE, Build, mat, tex, rect, speckle, grime, shade, blot, words, css, rnd, rr, hex, wetMat } from '../kit/ps2.js';
import * as A from './zoneart.js';
const { bmat, cbox, panel, pipe, worldTex, poly, hazardRect, signPanel, packAtlas } = A;

const FURN = [[-3.8, 0, 3.8]], MOUTH_X = [81.7, 85.5, 89.3];            // furnace mouths: x of each, on the faces toward the middle lane
export const CH = { z: 0, x0: 75.6, x1: 96.5 };                           // the slag channel along the middle lane to the casting pit
const anim = { glows: [], belts: [], beams: [], vents: [], lamps: [], pit: null };

// ---------------------------------------------------------------- lights: red and orange, low, from the furnace mouths and the work lamps
export function lights(lamp, RED) {
  for (const x of MOUTH_X) { lamp(x, 1.5, -1.8, [2.8, 1.0, .3], 9, 1.2); lamp(x, 1.5, 1.8, [2.8, 1.0, .3], 9, 1.2); }
  for (const x of [80, 88, 96]) lamp(x, 5.8, -10.2, RED, 13, 1.0);
  for (const x of [78, 90]) lamp(x, 5.6, 10.0, RED, 12, .8);
  lamp(76.4, 3.6, -3.0, RED, 9, .9); lamp(76.4, 3.6, 3.0, RED, 9, .9);
  lamp(96.5, 2.4, 0, [3.0, 1.1, .3], 13, 1.5); lamp(100.6, 4.5, -4, RED, 12, 1.0); lamp(100.6, 4.5, 4, RED, 12, 1.0);                  // the pit and the end wall
  for (let x = 78; x <= 94; x += 4) lamp(x, .5, 0, [2.6, .9, .25], 6, .9);                                                            // the slag channel
}

// ---------------------------------------------------------------- the floor
export function ground(stage, LAMPS, scene) {
  const U = 37.5;
  const map = worldTex(768, 768, U, 75, 0, {
    pre: (g, W, Hh) => { rect(g, 0, 0, W, Hh, '#403c48'); speckle(g, 0, 0, W, Hh, 20000, .32, .16, 2); },
    world: (g) => {
      // steel plates in the lanes: 2 x 1.2 m, each a little different, with rivets and seams
      for (const [x0, z0, x1, z1] of [[75, -10.4, 101.6, -6.0], [75, -2.4, 92, 2.4], [75, 6.0, 101.6, 10.4], [75, -10.4, 79.6, 10.4], [91.4, -10.4, 101.6, 10.4]]) {
        for (let x = x0; x < x1; x += 2) for (let z = z0; z < z1; z += 1.2) { const w = Math.min(2, x1 - x), h = Math.min(1.2, z1 - z); rect(g, x, z, w, h, `rgb(${70 + (rnd() * 14 | 0)},${66 + (rnd() * 12 | 0)},${78 + (rnd() * 14 | 0)})`); g.strokeStyle = 'rgba(8,6,14,.7)'; g.lineWidth = .05; g.strokeRect(x, z, w, h); g.fillStyle = 'rgba(180,176,196,.5)'; for (const [a, b] of [[.12, .12], [w - .12, .12], [.12, h - .12], [w - .12, h - .12]]) g.fillRect(x + a - .03, z + b - .03, .07, .07); }
      }
      // heat stains in front of the furnace mouths and the pit
      for (const x of MOUTH_X) { blot(g, x, -1.2, 2.0, 0xff7a1a, .22); blot(g, x, 1.2, 2.0, 0xff7a1a, .22); }
      blot(g, 96.5, 0, 6, 0xff6a10, .18);
      // yellow safety lines round the furnace bases and the walking lanes
      hazardRect(g, 79.0, -6.45, 92.0, -6.0, .3, .9); hazardRect(g, 79.0, -2.5, 92.0, -2.05, .3, .9); hazardRect(g, 79.0, 2.05, 92.0, 2.5, .3, .9); hazardRect(g, 79.0, 6.0, 92.0, 6.45, .3, .9);
      g.strokeStyle = 'rgba(232,184,46,.75)'; g.lineWidth = .14; g.setLineDash([]); for (const z of [-9.4, 9.4]) { g.beginPath(); g.moveTo(75.4, z); g.lineTo(101.2, z); g.stroke(); }
      g.beginPath(); g.moveTo(75.6, -9.4); g.lineTo(75.6, 9.4); g.stroke();
      // the slag channel: a dark trough with a stone rim, running east along the middle lane, and short branches from each furnace mouth
      const trough = (x0, z0, x1, z1, w) => { g.lineCap = 'butt'; g.strokeStyle = '#17121a'; g.lineWidth = w + .36; g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); g.strokeStyle = '#7a6a60'; g.lineWidth = w + .16; g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); g.strokeStyle = '#0c0810'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); };
      trough(CH.x0, CH.z, CH.x1, CH.z, .7); for (const x of MOUTH_X) { trough(x, -2.2, x, -.3, .4); trough(x, 2.2, x, .3, .4); }
      // the casting pit: rings, the target of paint round the ladle, a chequered apron
      g.fillStyle = '#17121a'; g.beginPath(); g.arc(96.5, 0, 2.5, 0, 6.3); g.fill(); g.strokeStyle = '#7a6a60'; g.lineWidth = .25; g.beginPath(); g.arc(96.5, 0, 2.6, 0, 6.3); g.stroke();
      g.strokeStyle = 'rgba(232,184,46,.8)'; g.lineWidth = .16; for (const r of [3.8, 5.6]) { g.beginPath(); g.arc(96.5, 0, r, 0, 6.3); g.stroke(); }
      g.save(); g.beginPath(); g.arc(96.5, 0, 4.4, 0, 6.3); g.arc(96.5, 0, 3.9, 0, 6.3, true); g.clip(); hazardRect(g, 91, -5, 102, 5, .35, .9); g.restore();
      for (let a = 0; a < 6.3; a += Math.PI / 4) { g.strokeStyle = 'rgba(232,228,238,.35)'; g.lineWidth = .08; g.beginPath(); g.moveTo(96.5 + Math.cos(a) * 5.6, Math.sin(a) * 5.6); g.lineTo(96.5 + Math.cos(a) * 7.4, Math.sin(a) * 7.4); g.stroke(); }
      A.ground(g, 'DANGER  MOLTEN METAL', 85.5, 0, .55, 'rgba(232,184,46,.55)'); A.ground(g, '6', 77.6, 0, 3.4, 'rgba(232,184,46,.28)', Math.PI / 2);
      A.ground(g, 'LAST STAND', 99.5, -8.4, .6, 'rgba(232,228,238,.35)');
      // soot, scorch marks, cracks, drains, cable runs
      for (let i = 0; i < 40; i++) blot(g, 75 + rnd() * 27, -10 + rnd() * 20, .5 + rnd() * 1.4, 0x040208, .3 + rnd() * .3);
      g.strokeStyle = 'rgba(4,2,8,.6)'; g.lineWidth = .05; for (let i = 0; i < 20; i++) { let x = 75 + rnd() * 27, z = -10 + rnd() * 20; g.beginPath(); g.moveTo(x, z); for (let k = 0; k < 6; k++) g.lineTo(x += rr(-.7, .7), z += rr(-.7, .7)); g.stroke(); }
      g.strokeStyle = 'rgba(8,6,12,.8)'; g.lineWidth = .16; for (const [x0, z0, x1, z1] of [[76, -7.4, 88, -7.4], [88, -7.4, 88, -9.4], [78, 7.6, 94, 7.6], [94, 7.6, 94, 3]]) { g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); }
      for (const [x, z] of VENTS) { rect(g, x - .6, z - .6, 1.2, 1.2, '#14101a'); g.strokeStyle = '#6a6470'; g.lineWidth = .06; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x - .5 + k * .2, z - .55); g.lineTo(x - .5 + k * .2, z + .55); g.stroke(); } }
    },
    post: (g, W, Hh) => { grime(g, 0, 0, W, Hh, 160, .2); speckle(g, 0, 0, W, Hh, 4000, .3, .1, 1); },
  });
  const g = new Build(); const x0 = 75, x1 = 106, z0 = -12, z1 = 12.4;
  g.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], Math.ceil((x1 - x0) / 1.4), Math.ceil((z1 - z0) / 1.4));
  const m = g.mesh(wetMat(stage, map, { metres: U, wet: .55 }), scene, { lamps: LAMPS, amb: .95 }); stage.dry.push(m);
  glowMeshes(stage, scene);
}
const VENTS = [[77.6, -5.8], [90.8, -8.6], [84.0, 7.8], [94.0, 8.8], [79.0, 4.6]];

// ---------------------------------------------------------------- glowing things that flicker: the channel, the mouths, the pit
function glowMeshes(stage, scene) {
  const slag = tex(128, 64, (g) => {
    g.clearRect(0, 0, 128, 64); const q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(120,20,6,.0)'); q.addColorStop(.18, 'rgba(255,90,10,.95)'); q.addColorStop(.5, 'rgba(255,210,70,1)'); q.addColorStop(.82, 'rgba(255,90,10,.95)'); q.addColorStop(1, 'rgba(120,20,6,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,250,190' : '170,30,8'},${.25 + rnd() * .5})`; g.fillRect(rnd() * 128, 14 + rnd() * 36, 3 + rnd() * 12, 2 + rnd() * 5); }
    g.fillStyle = 'rgba(20,10,10,.55)'; for (let x = 6; x < 128; x += 32) g.fillRect(x, 0, 5, 64);                                // the grating bars across
  }, { cap: 128, mip: false });
  const m = mat({ map: slag, alpha: 'blend', glow: 1.1, unlit: true }); anim.glows.push([m, 1.1, .35, 2.6, 0]);
  const b = new Build().ink('#ffffff'); const y = .045, L = CH.x1 - CH.x0;
  b.quad([CH.x0, y, CH.z + .35], [CH.x1, y, CH.z + .35], [CH.x1, y, CH.z - .35], [CH.x0, y, CH.z - .35], Math.ceil(L / 2), 1, [0, 0, L / 2.2, 1]);
  for (const x of MOUTH_X) for (const s of [-1, 1]) b.quad([x - .2, y, s * 2.2], [x + .2, y, s * 2.2], [x + .2, y, s * .35], [x - .2, y, s * .35], 1, 2, [0, 0, 1, 2]);   // the branches
  const ch = b.mesh(m, scene); ch.renderOrder = 3; stage.dry.push(ch);
  // the pit: a disc of molten metal, brighter in the middle
  const pit = tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,250,200,1)'); q.addColorStop(.35, 'rgba(255,190,50,1)'); q.addColorStop(.75, 'rgba(255,80,10,.95)'); q.addColorStop(1, 'rgba(120,20,6,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(255,${200 + (rnd() * 55 | 0)},120,${.2 + rnd() * .4})`; g.fillRect(8 + rnd() * 48, 8 + rnd() * 48, 2 + rnd() * 6, 2 + rnd() * 4); } }, { cap: 64 });
  const pm = mat({ map: pit, alpha: 'blend', glow: 1.2, unlit: true }); anim.glows.push([pm, 1.2, .3, 3.4, 1.3]);
  const pg = new Build().ink('#ffffff'); pg.quad([94.2, .05, 2.3], [98.8, .05, 2.3], [98.8, .05, -2.3], [94.2, .05, -2.3], 2, 2); const pitm = pg.mesh(pm, scene); pitm.renderOrder = 3; stage.dry.push(pitm); anim.pit = pitm;
  // the furnace mouths: an arch of white-hot metal, seen head on from the middle lane
  const mouth = tex(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64); g.beginPath(); g.moveTo(4, 64); g.lineTo(4, 26); g.arc(32, 26, 28, Math.PI, 0); g.lineTo(60, 64); g.closePath(); g.fillStyle = '#14080a'; g.fill();
    g.save(); g.beginPath(); g.moveTo(9, 64); g.lineTo(9, 28); g.arc(32, 28, 23, Math.PI, 0); g.lineTo(55, 64); g.closePath(); g.clip(); const q = g.createRadialGradient(32, 56, 2, 32, 40, 40); q.addColorStop(0, 'rgba(255,252,210,1)'); q.addColorStop(.3, 'rgba(255,205,70,1)'); q.addColorStop(.7, 'rgba(255,100,16,1)'); q.addColorStop(1, 'rgba(160,26,8,1)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(255,${230 + (rnd() * 25 | 0)},170,${.2 + rnd() * .3})`; g.fillRect(10 + rnd() * 44, 20 + rnd() * 40, 2 + rnd() * 7, 1 + rnd() * 3); } g.restore();
  }, { cap: 64 });
  const mm = mat({ map: mouth, alpha: 'blend', glow: 1.0, unlit: true }); anim.glows.push([mm, 1.0, .25, 5.1, 2.1]);
  const mb = new Build().ink('#ffffff');
  for (const x of MOUTH_X) { mb.quad([x - .8, .85, -2.45], [x + .8, .85, -2.45], [x + .8, 2.5, -2.45], [x - .8, 2.5, -2.45]); mb.quad([x + .8, .85, 2.45], [x - .8, .85, 2.45], [x - .8, 2.5, 2.45], [x + .8, 2.5, 2.45]); }
  const mo = mb.mesh(mm, scene); mo.renderOrder = 4;
  // the three great doors in the end wall
  const door = new Build().ink('#ffffff'); for (const z of [-6.6, 0, 6.6]) door.quad([101.56, 0, z - 1.5], [101.56, 0, z + 1.5], [101.56, 3.4, z + 1.5], [101.56, 3.4, z - 1.5]);
  const dm = mat({ map: mouth, alpha: 'blend', glow: 1.0, unlit: true }); anim.glows.push([dm, 1.0, .2, 4.2, .7]); const dmm = door.mesh(dm, scene); dmm.renderOrder = 4;
  // the red beacons on the lane ends
  for (const [x, z] of [[76.4, -9.6], [76.4, 9.6], [100.4, -9.6], [100.4, 9.6]]) { const bm = mat({ tint: '#ff3a1a', glow: 1.6 }); const bb = new Build().ink('#ffffff').ball(.2, .2, .2, 8, 5).mesh(bm, scene); bb.position.set(x, 3.4, z); anim.beams.push({ m: bm, x, z, ph: x * .3 }); }
}

// ---------------------------------------------------------------- textures for the foundry atlas
function paintBrick(g, x, y, w, h, hot, xs) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#2a1a18');
  for (let r = 0; r < h / 6; r++) for (let c = -1; c < w / 12 + 1; c++) { const ox = (r % 2) * 6, t = 70 + rnd() * 40; rect(g, c * 12 + ox + 1, r * 6 + 1, 10, 4, `rgb(${t + 40},${t * .48},${t * .4})`); }
  shade(g, 0, 0, w, h * .5, 'rgba(0,0,0,.55)', 'rgba(0,0,0,0)'); shade(g, 0, h * .6, w, h * .4, 'rgba(0,0,0,0)', 'rgba(0,0,0,.4)');
  if (hot) for (const px of xs) blot(g, px, h * .62, 22, 0xff6a14, .55);
  for (let i = 0; i < 16; i++) shade(g, rnd() * w, 0, 2 + rnd() * 4, h * (.2 + rnd() * .5), 'rgba(0,0,0,.5)', 'rgba(0,0,0,0)'); speckle(g, 0, 0, w, h, 260, .3, .12, 2); g.restore();
}
function paintPlate(g, x, y, w, h) { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); rect(g, 0, 0, w, h, '#4c4a58'); for (let i = 0; i < w; i += 6) for (let j = 0; j < h; j += 6) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(i + (j % 12 ? 3 : 0), j, 3, 1); } rect(g, 0, 0, w, 2, 'rgba(0,0,0,.4)'); rect(g, 0, 0, 2, h, 'rgba(0,0,0,.4)'); for (const [a, b] of [[4, 4], [w - 6, 4], [4, h - 6], [w - 6, h - 6]]) rect(g, a, b, 2, 2, 'rgba(210,206,222,.5)'); speckle(g, 0, 0, w, h, 90, .3, .1, 1); grime(g, 0, 0, w, h, 10, .3); g.restore(); }
function paintGrate(g, x, y, w, h) { g.save(); g.translate(x, y); rect(g, 0, 0, w, h, '#1a1620'); for (let i = 0; i < w; i += 5) rect(g, i, 0, 2, h, '#6a6676'); for (let j = 0; j < h; j += 20) rect(g, 0, j, w, 2, '#4a4654'); speckle(g, 0, 0, w, h, 60, .3, .1, 1); g.restore(); }
function paintLag(g, x, y, w, h) { g.save(); g.translate(x, y); rect(g, 0, 0, w, h, '#c8c2b4'); for (let i = 0; i < w; i += 14) { rect(g, i, 0, 2, h, 'rgba(60,50,40,.5)'); } shade(g, 0, 0, w, h, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.3)'); for (let i = 0; i < 8; i++) blot(g, rnd() * w, rnd() * h, 6 + rnd() * 8, 0x3a2a1a, .4); speckle(g, 0, 0, w, h, 60, .3, .1, 1); g.restore(); }
function paintCab(g, x, y, w, h) { g.save(); g.translate(x, y); rect(g, 0, 0, w, h, '#6a707e'); rect(g, 3, 3, w - 6, h - 6, '#5a6070'); rect(g, w / 2 - 1, 3, 2, h - 6, 'rgba(0,0,0,.4)'); for (let i = 0; i < 6; i++) { g.fillStyle = ['#ff3a2a', '#3aff6a', '#ffcf2a', '#3aa8ff'][i % 4]; g.fillRect(8 + i * 8, 10, 4, 4); } rect(g, 8, 24, 20, 14, '#101820'); words(g, '415V', w * .7, h * .6, 9, '#ffd23a', { max: 24 }); rect(g, 8, h - 16, w - 16, 5, '#c8282c'); speckle(g, 0, 0, w, h, 50, .3, .1, 1); g.restore(); }
let fAtlas = null;
export function foundryAtlas() {
  if (fAtlas) return fAtlas;
  const cells = [{ id: 'brick', w: 256, h: 100, paint: (g, x, y, w, h) => paintBrick(g, x, y, w, h, false, []) }, { id: 'brickhot', w: 256, h: 100, paint: (g, x, y, w, h) => paintBrick(g, x, y, w, h, true, [256 * (81.7 - 79.6) / 11.8, 256 * (85.5 - 79.6) / 11.8, 256 * (89.3 - 79.6) / 11.8]) },
    { id: 'brickend', w: 100, h: 100, paint: (g, x, y, w, h) => paintBrick(g, x, y, w, h, false, []) }, { id: 'plate', w: 64, h: 64, paint: paintPlate }, { id: 'grate', w: 64, h: 64, paint: paintGrate }, { id: 'lag', w: 96, h: 40, paint: paintLag },
    { id: 'cab', w: 64, h: 64, paint: paintCab }, { id: 'hazard', w: 64, h: 30, paint: (g, x, y, w, h) => { rect(g, x, y, w, h, '#1c1a24'); g.save(); g.translate(x, y); hazardRect(g, 0, 0, w, h, 9, 1); g.restore(); } }, { id: 'white', w: 24, h: 24, paint: (g, x, y, w, h) => rect(g, x, y, w, h, '#fff') },
    { id: 'steel', w: 70, h: 36, paint: (g, x, y, w, h) => { g.save(); g.translate(x, y); rect(g, 0, 0, w, h, '#8a8e9c'); shade(g, 0, 0, w, h, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.25)'); for (let i = 0; i < 10; i++) shade(g, rnd() * w, 0, 3, h * (.3 + rnd() * .6), 'rgba(110,56,26,.45)', 'rgba(110,56,26,0)'); speckle(g, 0, 0, w, h, 100, .3, .12, 1); g.restore(); } }];
  const A2 = packAtlas(512, cells, { squeeze: .6 }); return fAtlas = { map: A2.map, R: A2.R, mat: bmat(A2.map), matEnv: bmat(A2.map, { env: .3 }) };
}

// ---------------------------------------------------------------- models
function furnace(S, p, fx) {
  const F = foundryAtlas(), R = F.R, hx = p.hx, hz = p.hz, sg = p.n === 0 ? 1 : -1, Hb = 4.6, Y0 = .6;       // sg: +1 when the hot face is the +z one
  S.at(p.x, 0, p.z, p.rot); const b = S.b(F.mat).ink('#ffffff'), pl = S.b(bmat(null)), st = S.b(bmat(null), 50);
  cbox(b, hx * 2 + .3, Y0, hz * 2 + .3, 0, Y0 / 2, 0, { c: .06, all: R.steel, inks: { pz: '#4a4652', nz: '#4a4652', px: '#4a4652', nx: '#4a4652', py: '#4a4652' } });
  const reg = sg > 0 ? { pz: R.brickhot, nz: R.brick } : { pz: R.brick, nz: R.brickhot };
  cbox(b, hx * 2, Hb, hz * 2, 0, Y0 + Hb / 2, 0, { c: .06, faces: 'pz nz px nx', reg: { ...reg, px: R.brickend, nx: R.brickend }, inks: { pz: '#e8d8d0', nz: '#e8d8d0', px: '#d8c8c0', nx: '#d8c8c0' }, edge: R.steel, edgeInk: '#3a3640', nu: 4, nv: 2 });
  const top = Y0 + Hb; cbox(b, hx * 2 + .3, .4, hz * 2 + .3, 0, top + .2, 0, { c: .06, reg: { py: R.plate, pz: R.steel, nz: R.steel, px: R.steel, nx: R.steel }, inks: { py: '#8a8696', pz: '#5a5662', nz: '#5a5662', px: '#5a5662', nx: '#5a5662' }, edge: R.steel, edgeInk: '#3a3640', nu: 6, nv: 2 });
  const roof = top + .4;
  // buckstays and tie bands: the steel that holds the brick together
  pl.ink('#37323c'); for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) cbox(pl, .26, Hb - .1, .2, k * 2.4, Y0 + Hb / 2, s * (hz + .1), { c: .03 });
  for (const y of [Y0 + 1.1, Y0 + 3.2]) for (const s of [-1, 1]) pl.box(hx * 2 + .1, .16, .1, 0, y, s * (hz + .05));
  // the mouths on the hot face: frames, a lintel with a hanging door, and a spout down to the channel
  const hz0 = sg * hz;
  for (const mx of MOUTH_X) { const lx = mx - p.x; pl.ink('#2a262e'); for (const s of [-1, 1]) cbox(pl, .22, 1.9, .26, lx + s * .95, Y0 + 1.1, hz0 + sg * .1, { c: .03 }); cbox(pl, 2.2, .3, .3, lx, Y0 + 2.15, hz0 + sg * .1, { c: .04 }); cbox(pl.ink('#5a5662'), 1.7, .5, .12, lx, Y0 + 2.55, hz0 + sg * .08, { c: .03 }); pl.ink('#17141c'); pl.box(.5, .3, .8, lx, .3, hz0 + sg * .5); pl.box(.4, .22, 1.4, lx, .17, hz0 + sg * 1.3);
    for (let k = 0; k < 4; k++) pl.box(.05, .14, .05, lx + .6, Y0 + 2.4 - k * .16, hz0 + sg * .3); }
  // the other face: slit windows aglow, gauges and valve wheels, two ladders
  const g = S.b(bmat(null, { glow: 1.6 })); g.ink('#ff6a2a'); for (const lx of [-4.4, -1.6, 1.6, 4.4]) g.box(.9, .14, .06, lx, Y0 + 2.6, -hz0 - sg * .03);
  for (const lx of [-3.4, 0, 3.4]) { pipe(st.ink('#cfc6b0'), [lx, Y0 + 1.8, -hz0 - sg * .05], [lx, Y0 + 1.8, -hz0 - sg * .12], .2, 12); pipe(st.ink('#c4302a'), [lx + 1.0, Y0 + 1.1, -hz0 - sg * .1], [lx + 1.0, Y0 + 1.1, -hz0 - sg * .2], .22, 10); }
  for (const lx of [-5.5, 5.5]) { pl.ink('#7a7e8c'); for (const s of [-1, 1]) pl.box(.05, Hb, .05, lx + s * .2, Y0 + Hb / 2, -hz0 - sg * (.12)); for (let k = 0; k < 12; k++) pl.box(.4, .04, .04, lx, Y0 + .3 + k * .36, -hz0 - sg * .12); }
  // the roof: a gantry with rails, hoppers, pipe runs, chimneys
  pl.ink('#8a8696'); for (const lx of [-5.6, -2.8, 0, 2.8, 5.6]) for (const s of [-1, 1]) pl.box(.06, 1.0, .06, lx, roof + .5, s * (hz - .1)); for (const s of [-1, 1]) { pl.box(hx * 2 - .2, .06, .06, 0, roof + 1.0, s * (hz - .1)); pl.box(hx * 2 - .2, .06, .06, 0, roof + .55, s * (hz - .1)); }
  for (const [lx, w] of [[-4.2, 1.5], [1.8, 1.8]]) { cbox(pl.ink('#5a5662'), w, 1.0, 1.1, lx, roof + .5, 0, { c: .05 }); cbox(pl.ink('#3a3640'), w * .5, .7, w * .5, lx, roof + 1.3, 0, { c: .04 }); }
  const nch = p.n === 0 ? 3 : 2;
  for (let k = 0; k < nch; k++) { const lx = p.n === 0 ? MOUTH_X[k] - p.x : [-3.8, 3.8][k], h = p.n === 0 ? 7.0 : 3.4, z = -sg * .45; pipe(st.ink('#6a5654'), [lx, roof, z], [lx, roof + h, z], .62, 14, .5); for (const y of [.35, h * .5, h - .4]) pipe(st.ink('#2a262e'), [lx, roof + y, z], [lx, roof + y + .14, z], .66 - y / h * .1, 14); pipe(st.ink('#4a3a3a'), [lx, roof + h, z], [lx, roof + h + .12, z], .7, 14); fx.steam.push([p.x + lx, roof + h + .1, p.z + z, 1]); }
  pl.ink('#d8d2c0'); for (const s of [-1, 1]) { const q = S.b(F.mat); q.ink('#ffffff'); q.region(...R.lag); pipe(st.ink('#7a746c'), [-hx + .4, roof + 1.7, s * .4], [hx - .4, roof + 1.7, s * .4], .2, 10); } for (const lx of [-3, 3]) { pl.ink('#7a7e8c'); pl.box(.06, 1.6, .06, lx, roof + .9, .4); pl.box(.06, 1.6, .06, lx, roof + .9, -.4); }
  S.at();
}
function ladle(S, p, fx) {
  const F = foundryAtlas(), R = F.R; S.at(p.x, 0, p.z, 0); const st = S.b(bmat(null), 50), hz = S.b(F.mat, 50).ink('#ffffff'), pl = S.b(bmat(null));
  hz.region(...R.hazard); pipe(hz, [0, 0, 0], [0, .45, 0], 1.4, 24); hz.region(0, 0, 1, 1);
  pipe(st.ink('#2e2a34'), [0, .45, 0], [0, 1.0, 0], 1.05, 20); pipe(st.ink('#46404a'), [0, 1.0, 0], [0, 1.1, 0], 1.15, 20);
  // the ladle: a tapered pot with a lip, a spout and a lagged band
  pipe(st.ink('#3a3640'), [0, 1.1, 0], [0, 2.3, 0], .85, 20, 1.15); pipe(st.ink('#22202a'), [0, 2.3, 0], [0, 2.42, 0], 1.22, 20); pipe(st.ink('#7a2418'), [0, 1.5, 0], [0, 1.62, 0], 1.0, 20);
  cbox(pl.ink('#2e2a34'), .7, .25, .5, 1.25, 2.35, 0, { c: .04 });
  for (const s of [-1, 1]) { pipe(st.ink('#6a6674'), [0, 1.8, s * 1.0], [0, 1.8, s * 1.4], .14, 8); pl.ink('#8a8696'); pl.beam([0, 1.8, s * 1.35], [0, 4.1, s * .2], .1, .1); }
  cbox(pl.ink('#d8a020'), .5, .5, .5, 0, 4.2, 0, { c: .05 }); pipe(st.ink('#2a2830'), [0, 4.45, 0], [0, 7.4, 0], .04, 5);
  // the bridge crane over the pit: a beam from wall to wall with a trolley
  cbox(pl.ink('#7a5a30'), .4, .55, 21.4, 0, 7.6, 0, { c: .05 }); cbox(pl.ink('#2a2830'), 1.0, .5, 1.1, 0, 7.2, 0, { c: .05 }); for (const s of [-1, 1]) { cbox(pl.ink('#4a4654'), .7, 8.0, .7, 0, 4, s * 10.5, { c: .04 }); }
  fx.embers.push([p.x, 2.3, p.z]); S.at();
}
function slagpot(S, p, fx) {
  S.at(p.x, 0, p.z, 0); const st = S.b(bmat(null), 50), pl = S.b(bmat(null));
  cbox(pl.ink('#2e2a34'), 1.7, .3, 1.4, 0, .4, 0, { c: .05 }); for (const sx of [-.6, .6]) for (const sz of [-.55, .55]) pipe(st.ink('#17141c'), [sx, .22, sz - .06], [sx, .22, sz + .06], .22, 8);
  pipe(st.ink('#4a444c'), [0, .5, 0], [0, 1.0, 0], .6, 14, .85); pipe(st.ink('#22202a'), [0, 1.0, 0], [0, 1.1, 0], .9, 14); pipe(st.ink('#8a3a20'), [0, .7, 0], [0, .78, 0], .72, 14);
  fx.embers.push([p.x, 1.12, p.z]); S.at();
}
function conveyor(S, x0, y, z0, x1, z1, beltMat, fx) {   // a belt bridge between two points at height y: the frame is built along local x, turned to point from (x0, z0) to (x1, z1)
  const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
  S.at(x0, y, z0, ry); const pl = S.b(bmat(null));
  pl.ink('#d8a020'); for (const s of [-1, 1]) cbox(pl, L, .3, .12, L / 2, 0, s * .6, { c: .02 }); pl.ink('#3a3640'); for (let k = 0; k <= L; k += 1.1) pl.box(.1, .12, 1.3, k, -.1, 0);
  pl.ink('#7a7e8c'); for (const s of [-1, 1]) { pl.box(L, .05, .05, L / 2, .75, s * .62); for (let k = 0; k <= L; k += 1.6) pl.box(.05, .75, .05, k, .38, s * .62); }
  cbox(pl.ink('#46404a'), .9, .7, 1.1, L - .45, .2, 0, { c: .05 });
  const belt = new Build().ink('#ffffff'); belt.at(x0, y + .17, z0, 0, ry, 0); belt.quad([0, 0, .5], [L, 0, .5], [L, 0, -.5], [0, 0, -.5], Math.ceil(L / 1.4), 1, [0, 0, L / .6, 1]);
  const bm = belt.mesh(beltMat, S.parent); bm.renderOrder = 1; fx.belts = (fx.belts || []); fx.belts.push(bm); S.at();
}

export function build(S, props, ctx) {
  const fx = anim.fx = { steam: [], embers: [], sparks: [] };
  const F = foundryAtlas(), R = F.R;
  for (const p of props) { if (p.type === 'furnace') furnace(S, p, fx); else if (p.type === 'ladle') ladle(S, p, fx); else if (p.type === 'slagpot') slagpot(S, p, fx); }
  const beltT = tex(32, 32, (g) => { rect(g, 0, 0, 32, 32, '#1e1c24'); for (let k = 0; k < 4; k++) { rect(g, k * 8 + 1, 0, 3, 32, '#3a3844'); rect(g, k * 8 + 4, 0, 1, 32, '#0a0810'); } rect(g, 0, 0, 32, 3, '#c8a020'); rect(g, 0, 29, 32, 3, '#c8a020'); speckle(g, 0, 0, 32, 32, 40, .3, .1, 1); }, { cap: 32 });
  const beltMat = mat({ map: beltT, baked: false }); anim.belt = beltMat;
  // conveyors: one over the middle lane between the two furnace roofs, one from each roof to the walls
  conveyor(S, 83.4, 5.65, -2.5, 83.4, 2.5, beltMat, fx); conveyor(S, 79.9, 5.65, -6.0, 79.9, -10.4, beltMat, fx); conveyor(S, 88.7, 5.65, 6.0, 88.7, 10.4, beltMat, fx);
  // the pipes along the north wall: two lagged runs on brackets, valve wheels, elbows
  const st = S.b(F.mat, 50).ink('#ffffff'); S.at(); st.ink('#8a847a'); st.region(...R.lag); pipe(st, [75.4, 3.0, -10.5], [101.2, 3.0, -10.5], .3, 12); pipe(st, [75.4, 3.9, -10.55], [101.2, 3.9, -10.55], .22, 12); st.region(0, 0, 1, 1);
  const pl = S.b(bmat(null)), sp = S.b(bmat(null), 50); S.at();
  for (let x = 77; x < 101; x += 3) { pl.ink('#37323c'); pl.box(.12, 1.2, .4, x, 3.4, -10.75); } for (const x of [82, 92, 98]) { pipe(sp.ink('#c4302a'), [x, 3.0, -10.1], [x, 3.0, -10.18], .26, 10); pipe(sp.ink('#7a7e8c'), [x, 3.0, -10.5], [x, 3.0, -10.1], .05, 5); fx.steam.push([x, 3.35, -10.2, 0]); }
  // the shadows of the catwalks, conveyors and pipes on the floor: dark bars laid over the lanes they cross
  const shT = tex(32, 32, (g) => { g.clearRect(0, 0, 32, 32); g.fillStyle = 'rgba(0,0,0,.5)'; for (let k = 0; k < 4; k++) g.fillRect(0, k * 8 + 1, 32, 3); g.fillRect(0, 0, 32, 32 * 0); }, { cap: 32, mip: false });
  const shM = bmat(shT, { alpha: 'blend', opacity: .6 }), sh = new Build().ink('#ffffff');
  for (const [x0, z0, x1, z1] of [[82.6, -2.5, 84.2, 2.5], [79.1, -10.2, 80.7, -6.0], [87.9, 6.0, 89.5, 10.2]]) sh.quad([x0, .04, z1], [x1, .04, z1], [x1, .04, z0], [x0, .04, z0], 1, Math.ceil((z1 - z0) / 1.2), [0, 0, 1, (z1 - z0) / 1.2]);
  sh.quad([75.4, .04, -9.9], [101.2, .04, -9.9], [101.2, .04, -10.2], [75.4, .04, -10.2], 12, 1);
  const shm = sh.mesh(shM, S.parent, { lamps: ctx.LAMPS, amb: .95 }); shm.renderOrder = 2; ctx.stage.dry.push(shm);
  // control cabinets and hazard bollards along the west lane and the arena wall, a fire point
  for (const [x, z, r] of [[75.7, -9.4, 0], [75.7, 9.4, 0], [101.0, -9.0, Math.PI / 2], [101.0, 9.0, Math.PI / 2]]) { S.at(x, 0, z, r); const b = S.b(F.mat).ink('#ffffff'); cbox(b, .9, 1.9, .6, 0, .95, 0, { c: .05, all: R.cab, reg: { pz: R.cab }, edge: R.steel, edgeInk: '#4a4854' }); cbox(S.b(bmat(null)).ink('#3a3640'), 1.0, .12, .7, 0, 1.95, 0, { c: .03 }); S.at(); }
  // the end wall of the arena: a hall of brick with three great doors (the glow is in foundry.ground) and hazard feet
  const wall = tex(256, 128, (g) => {
    paintBrick(g, 0, 0, 256, 128, false, []); for (let k = 0; k < 4; k++) rect(g, k * 64 - 2, 0, 4, 128, 'rgba(30,26,34,.7)'); rect(g, 0, 0, 256, 6, '#2e2a34'); rect(g, 0, 120, 256, 8, '#1c1a24'); hazardRect(g, 0, 120, 256, 128, 8, 1);
    for (const x of [26, 128, 230]) { words(g, 'FURNACE ' + (x < 100 ? '1' : x < 150 ? '2' : '3'), x, 12, 11, '#ffd23a', { max: 70 }); rect(g, x - 38, 18, 76, 4, '#3a3640'); }
    speckle(g, 0, 0, 256, 128, 400, .3, .1, 2);
  }, { cap: 256 });
  const eb = new Build().ink('#ffffff'); eb.quad([101.62, 0, -10.5], [101.62, 0, 10.5], [101.62, 9.5, 10.5], [101.62, 9.5, -10.5], 8, 6); const em = eb.mesh(bmat(wall), S.parent, { lamps: ctx.LAMPS, amb: .95 }); void em;
  return fx;
}

// ---------------------------------------------------------------- per frame
export function update(f, dt, t) {
  for (const [m, base, amp, spd, ph] of anim.glows) m.uniforms.uGlow.value = base + amp * (.5 + .5 * Math.sin(t * spd + ph)) * (.7 + .3 * Math.sin(t * spd * 2.7 + ph * 3));
  for (const b of anim.beams) b.m.uniforms.uGlow.value = Math.sin(t * 5 + b.ph) > .1 ? 1.9 : .2;
  if (anim.belt) anim.belt.uniforms.uUvO.value.x = -(t * .7 % 1);
}
export function sprites(S, t, f) {
  const fx = anim.fx, px = f[1]; if (px < 62) return;
  // the mouths and the pit breathe light; sparks leap from the mouths; embers drift up from the ladle and pots; steam leaks from pipes, stacks and floor vents
  for (const x of MOUTH_X) for (const z of [-2.3, 2.3]) { const p = .8 + .2 * Math.sin(t * 5 + x * 3 + z); S.put(1, x, 1.5, z, 2.6 * p, 1, .5, .14, .55, { add: 1 }); S.put(1, x, 1.5, z, .9, 1, .85, .45, .6, { add: 1 }); }
  const pulse = .8 + .2 * Math.sin(t * 4); S.put(1, 96.5, .9, 0, 5.5 * pulse, 1, .45, .1, .55, { add: 1 }); S.put(1, 96.5, 2.2, 0, 2.2, 1, .8, .35, .6, { add: 1 });
  for (let x = CH.x0 + 1; x < CH.x1; x += 2.6) S.put(1, x, .35, 0, 1.5, 1, .5, .12, .3 + .1 * Math.sin(t * 3 + x), { add: 1 });
  for (let i = 0; i < 18; i++) { const mx = MOUTH_X[i % 3], sd = i % 2 ? 1 : -1, life = 1.1 + (i % 5) * .15, u = ((t * .9 + i * .37) % life) / life, ang = (i * 2.4) % 6.28; const x = mx + Math.cos(ang) * u * 1.6, y = 1.4 + 2.4 * u - 3.6 * u * u + .3 * Math.sin(i), z = sd * (2.3 + Math.sin(ang) * u * 1.8); S.put(3, x, y, z, .09, 1, .8 - u * .5, .3, 1 - u, { add: 1 }); }
  for (const [x, y, z] of fx?.embers || []) for (let i = 0; i < 5; i++) { const u = ((t * .5 + i * .2 + x * .1) % 1); S.put(3, x + Math.sin(i * 2 + t) * .5 * u, y + u * 3.2, z + Math.cos(i * 3 + t) * .5 * u, .07, 1, .6, .2, (1 - u) * .9, { add: 1 }); }
  const steam = (x, y, z, k) => { for (let i = 0; i < 4; i++) { const u = ((t * .35 + i * .25 + x * .13) % 1); S.put(0, x + Math.sin(i * 2.3 + x) * .3 * u, y + u * 3.4 * k, z + (i % 2 ? .25 : -.2) * u, (.5 + u * 1.4) * k, .9, .62, .56, .5 * (1 - u), {}); } };
  for (const [x, z] of VENTS) steam(x, .3, z, 1.1); for (const s of fx?.steam || []) steam(s[0], s[1], s[2], s[3] ? 1.5 : .8);
}
