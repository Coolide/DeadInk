// Zone 5 (the freight yard) and zone 6 (the foundry): ground, walls, gates, lights, props and effects.
// The numbers (where the props stand, how big their colliders are) come from zonemap.js; the sim reads the same list. The art builders are in zoneart.js.
import { THREE, V3, Build, mat, tex, rect, speckle, grime, shade, blot, words, css, rnd, rr, hex, group, wetMat, building, wallTex, shopTex, neon, BAKED_PLAIN } from '../kit/ps2.js';
import { ZONE5, ZONE6, GATE_X, WIN_X5, WIN_X6 } from './zonemap.js';
import { H } from './layout.js';
import * as A from './zoneart.js';
import * as F from './foundry.js';

const { Stat, bmat, cbox, panel, pipe, worldTex, poly, hazardRect, signPanel, signMat } = A;

// ---------------------------------------------------------------- ground of zone 5: asphalt ring road round the warehouse, a concrete plaza, a ballast bed with the siding
function yardGround(stage, LAMPS, scene) {
  const map = worldTex(512, 512, 25, 50, 0, {
    pre: (g, W, Hh) => { rect(g, 0, 0, W, Hh, '#4e4c5c'); speckle(g, 0, 0, W, Hh, 12000, .3, .18, 2); },
    world: (g) => {
      // the concrete plaza west of the warehouse, with expansion joints every four metres
      rect(g, 50, -10.4, 9.6, 20.8, '#7e7c8e'); g.strokeStyle = 'rgba(18,14,30,.55)'; g.lineWidth = .06;
      for (let x = 50; x <= 60; x += 4) { g.beginPath(); g.moveTo(x, -10.4); g.lineTo(x, 10.4); g.stroke(); } for (let z = -10; z <= 10; z += 4) { g.beginPath(); g.moveTo(50, z); g.lineTo(59.6, z); g.stroke(); }
      // the apron round the warehouse
      rect(g, 58.3, -6.2, 11.4, 9.0, '#7a7889'); g.strokeStyle = 'rgba(18,14,30,.5)'; for (let x = 58.3; x < 69.7; x += 3.8) { g.beginPath(); g.moveTo(x, -6.2); g.lineTo(x, 2.8); g.stroke(); }
      // the ballast bed of the siding along the south wall, and the end of the line
      rect(g, 50, 7.2, 24.2, 3.4, '#6e6860'); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '40,36,34' : '170,160,150'},${.2 + rnd() * .4})`; g.fillRect(50 + rnd() * 24, 7.2 + rnd() * 3.2, .07 + rnd() * .1, .06 + rnd() * .08); }
      // the ring road: a dashed yellow centre line round the warehouse, white edge lines, arrows that show the way round
      g.setLineDash([.7, .55]); g.strokeStyle = 'rgba(232,184,46,.82)'; g.lineWidth = .16; g.beginPath(); g.moveTo(57.0, -7.7); g.lineTo(71.0, -7.7); g.lineTo(71.0, 5.0); g.lineTo(57.0, 5.0); g.stroke(); g.setLineDash([]);
      g.strokeStyle = 'rgba(224,220,232,.7)'; g.lineWidth = .14; g.beginPath(); g.moveTo(58.0, -5.6); g.lineTo(70.2, -5.6); g.lineTo(70.2, 3.4); g.lineTo(58.0, 3.4); g.stroke();
      const arrow = (x, z, a, c = 'rgba(232,228,238,.8)') => { g.save(); g.translate(x, z); g.rotate(a); poly(g, [[-.9, -.22], [.3, -.22], [.3, -.55], [1.1, 0], [.3, .55], [.3, .22], [-.9, .22]], c); g.restore(); };
      arrow(62, -8.6, 0); arrow(66, -8.6, 0); arrow(72.2, -2.0, Math.PI / 2); arrow(72.2, 2.0, Math.PI / 2); arrow(64, 5.9, Math.PI); arrow(60.5, 5.9, Math.PI); arrow(54.6, -7.4, 0);
      // loading bays in front of the warehouse doors, the forklift lane, hazard blocks at the doorways, STOP lines
      g.strokeStyle = 'rgba(226,222,234,.75)'; g.lineWidth = .12; for (const x of [-2.8, 0, 2.8]) { g.strokeRect(64 + x - 1.5, 2.9, 3.0, 2.2); } A.ground(g, 'BAY 1', 64 - 2.8, 4.0, .7, 'rgba(226,222,234,.7)'); A.ground(g, 'BAY 2', 64, 4.0, .7, 'rgba(226,222,234,.7)'); A.ground(g, 'BAY 3', 64 + 2.8, 4.0, .7, 'rgba(226,222,234,.7)');
      hazardRect(g, 50.4, -3.6, 51.2, 3.6, .3, .85); rect(g, 52.3, -3.6, .45, 7.2, 'rgba(232,228,238,.8)'); A.ground(g, 'STOP', 53.3, 0, .8, 'rgba(232,228,238,.75)', -Math.PI / 2);
      hazardRect(g, 71.8, -3.6, 72.8, 3.6, .3, .85); rect(g, 70.3, -3.6, .45, 7.2, 'rgba(232,228,238,.8)'); A.ground(g, 'STOP', 69.5, 0, .8, 'rgba(232,228,238,.75)', Math.PI / 2);
      A.ground(g, 'YARD 5', 54.0, -4.4, 1.5, 'rgba(232,184,46,.5)', 0); hazardRect(g, 59.8, -5.55, 68.2, -5.2, .3, .8);
      // wear: oil, tyre marks, patches, cracks, drains
      for (let i = 0; i < 26; i++) blot(g, 50 + rnd() * 24, -10 + rnd() * 20, .5 + rnd() * 1.4, 0x0a0812, .3 + rnd() * .3);
      g.strokeStyle = 'rgba(8,6,16,.4)'; g.lineWidth = .2; for (let i = 0; i < 9; i++) { let x = 51 + rnd() * 22, z = -9 + rnd() * 14; g.beginPath(); g.moveTo(x, z); g.quadraticCurveTo(x + 4 + rnd() * 3, z + rr(-1, 1), x + 8 + rnd() * 4, z + rr(-1.5, 1.5)); g.stroke(); }
      for (let i = 0; i < 6; i++) rect(g, 51 + rnd() * 21, -9 + rnd() * 16, 1.2 + rnd() * 2.4, .9 + rnd() * 1.6, `rgba(20,18,30,${.12 + rnd() * .12})`);
      g.strokeStyle = 'rgba(8,6,16,.55)'; g.lineWidth = .05; for (let i = 0; i < 16; i++) { let x = 50 + rnd() * 24, z = -10 + rnd() * 20; g.beginPath(); g.moveTo(x, z); for (let k = 0; k < 6; k++) g.lineTo(x += rr(-.7, .7), z += rr(-.7, .7)); g.stroke(); }
      for (const [x, z] of [[60.5, -8.8], [67.0, 6.3], [53.2, 1.5], [72.4, 0.4]]) { rect(g, x - .45, z - .3, .9, .6, '#2a2832'); g.strokeStyle = '#6a6876'; g.lineWidth = .04; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x - .4 + k * .2, z - .26); g.lineTo(x - .4 + k * .2, z + .26); g.stroke(); } }
    },
    post: (g, W, Hh) => { grime(g, 0, 0, W, Hh, 130, .16); speckle(g, 0, 0, W, Hh, 3000, .25, .1, 1); },
  });
  const g = new Build(); const x0 = 50, x1 = 75, z0 = -12, z1 = 12.4;
  g.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], Math.ceil((x1 - x0) / 1.4), Math.ceil((z1 - z0) / 1.4));
  const m = g.mesh(wetMat(stage, map, { metres: 25, wet: .78 }), scene, { lamps: LAMPS, amb: .95 }); stage.dry.push(m); return m;
}

// ---------------------------------------------------------------- the walls of the gates, painted concrete with stripes and numbers
function wallMat(label, tone) {
  const t = tex(128, 160, (g) => {
    rect(g, 0, 0, 128, 160, tone); for (let y = 0; y < 100; y += 25) { rect(g, 0, y, 128, 2, 'rgba(10,8,20,.5)'); rect(g, 0, y + 2, 128, 1, 'rgba(255,255,255,.12)'); } for (let x = 0; x < 128; x += 64) rect(g, x, 0, 2, 100, 'rgba(10,8,20,.4)');
    for (let i = 0; i < 16; i++) { shade(g, rnd() * 128, 0, 3 + rnd() * 5, 30 + rnd() * 90, 'rgba(20,14,30,.4)', 'rgba(20,14,30,0)'); } rect(g, 0, 100, 128, 28, '#1c1a24'); hazardRect(g, 0, 100, 128, 128, 14, .95);
    words(g, label, 64, 54, 50, 'rgba(236,230,214,.85)', { max: 80 }); speckle(g, 0, 0, 128, 128, 300, .3, .12, 2); grime(g, 0, 0, 128, 128, 30, .3);
    rect(g, 0, 128, 128, 32, tone); rect(g, 0, 128, 128, 3, 'rgba(10,8,20,.5)'); speckle(g, 0, 128, 128, 32, 200, .3, .12, 2);   // a plain strip for the tops
  }, { cap: 160 });
  return bmat(t);
}
const WALL_TOP = [.02, .02, .98, .17], WALL_FACE = [0, .2, 1, 1];
function corrT(base, rib) {
  return tex(64, 64, (g) => { rect(g, 0, 0, 64, 64, base); for (let k = 0; k < 16; k++) { rect(g, k * 4, 0, 1, 64, 'rgba(255,255,255,.25)'); rect(g, k * 4 + 2, 0, 2, 64, 'rgba(0,0,0,.25)'); } rect(g, 0, 50, 64, 14, '#1c1a24'); hazardRect(g, 0, 50, 64, 64, 8, .95); for (let i = 0; i < 10; i++) shade(g, rnd() * 64, 0, 2, 20 + rnd() * 30, 'rgba(120,70,30,.4)', 'rgba(120,70,30,0)'); rect(g, 0, 0, 64, 4, rib); speckle(g, 0, 0, 64, 64, 120, .3, .12, 1); }, { cap: 64 });
}

// ---------------------------------------------------------------- a chain-link fence: posts, a top rail, barbed wire and a diamond mesh that is see-through
let fenceMat = null;
function fence(S, x0, x1, z, h = 2.4, at = null) {
  fenceMat ||= bmat(tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(176,184,204,.95)'; g.lineWidth = 3; for (let k = -64; k < 128; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); } }, { cap: 64 }), { alpha: 'cut' });
  if (at) S.at(at.x, 0, at.z, at.rot); else S.at(0, 0, z, 0); const b = S.b(fenceMat); b.ink('#ffffff'); const L = x1 - x0;
  b.quad([x0, .15, 0], [x1, .15, 0], [x1, h, 0], [x0, h, 0], Math.ceil(L / 2), 1, [0, 0, L / 1.2, (h - .15) / 1.2]);
  const pl = S.b(bmat(null)), st = S.b(bmat(null), 50); pl.ink('#5a5e6c');
  for (let x = x0; x <= x1 + .01; x += 3) pipe(st.ink('#6a6e7c'), [x, 0, 0], [x, h + .3, 0], .06, 6);
  pl.box(L, .06, .06, (x0 + x1) / 2, h, 0); pl.box(L, .05, .05, (x0 + x1) / 2, .2, 0); pl.ink('#3a3640'); for (let x = x0; x < x1; x += .9) { pl.box(.04, .04, .22, x, h + .3 + (Math.sin(x * 7) > 0 ? .06 : -.02), 0); } pl.box(L, .03, .03, (x0 + x1) / 2, h + .32, 0);
  S.at();
}
/** a lamp on a wall: an arm, a hood and the lamp itself. dir: 1 = reaches toward +z */
/** a siding: ballast, sleepers, two rails, a buffer stop at the end. x0 to x1 along z. */
function siding(S, x0, x1, z) {
  S.at(0, 0, z, 0); const pl = S.b(bmat(null)), rl = S.b(bmat(null, { env: .35 })); pl.ink('#4a4038');
  for (let x = x0; x <= x1; x += .62) cbox(pl, .26, .14, 2.3, x, .09, 0, { c: .03 });
  rl.ink('#9a98a8'); for (const dz of [-.72, .72]) { rl.box(x1 - x0, .16, .09, (x0 + x1) / 2, .22, dz); rl.box(x1 - x0, .06, .2, (x0 + x1) / 2, .14, dz); }
  cbox(pl.ink('#c8302a'), .3, .6, 2.0, x1 + .3, .5, 0, { c: .04 }); cbox(pl.ink('#d8d2c0'), .32, .14, 2.0, x1 + .3, .85, 0, { c: .03 }); for (const dz of [-.9, .9]) pl.ink('#2a2830').box(.5, .5, .12, x1 + .05, .3, dz);
  S.at();
}
function wallLamp(S, x, y, z, dir, hot = '#ffe0a0') {
  S.at(x, y, z, 0); const pl = S.b(bmat(null)); pl.ink('#2e2a34'); pl.box(.08, .08, .5, 0, 0, dir * .25); cbox(pl, .5, .12, .34, 0, -.04, dir * .55, { c: .03 }); const g = S.b(bmat(null, { glow: 1.8 })); g.ink(hot); g.box(.38, .04, .24, 0, -.12, dir * .55); S.at();
}
function floodPole(S, x, z, h = 7.2) {
  S.at(x, 0, z, 0); const st = S.b(bmat(null), 50), pl = S.b(bmat(null)); pipe(st.ink('#4a4854'), [0, 0, 0], [0, h, 0], .1, 8, .07); cbox(pl.ink('#2a2830'), 1.3, .16, .5, 0, h + .1, -.4, { c: .03 }); const g = S.b(bmat(null, { glow: 1.8 })); g.ink('#f0f4ff'); for (const k of [-.4, 0, .4]) g.box(.3, .08, .3, k, h - .0, -.5); S.at();
}

// ---------------------------------------------------------------- the gates (4 and 5): walls with a door that opens. The doors are the only moving parts; the walls are baked with the rest.
function shutterT() { return tex(64, 96, (g) => { rect(g, 0, 0, 64, 96, '#8a8e9c'); for (let k = 0; k < 24; k++) { rect(g, 0, k * 4, 64, 1, 'rgba(255,255,255,.28)'); rect(g, 0, k * 4 + 2, 64, 2, 'rgba(0,0,0,.28)'); } rect(g, 0, 78, 64, 18, '#1c1a24'); hazardRect(g, 0, 78, 64, 96, 9, 1); rect(g, 0, 0, 64, 6, 'rgba(0,0,0,.4)'); for (let i = 0; i < 10; i++) shade(g, rnd() * 64, 6, 3, 20 + rnd() * 40, 'rgba(120,70,30,.45)', 'rgba(120,70,30,0)'); words(g, 'FREIGHT', 32, 40, 12, 'rgba(240,236,224,.6)', { max: 52 }); speckle(g, 0, 0, 64, 96, 120, .3, .1, 1); }, { cap: 96 }); }
function blastT() { return tex(64, 96, (g) => { rect(g, 0, 0, 64, 96, '#4c4a58'); for (let y = 0; y < 96; y += 24) rect(g, 0, y, 64, 2, 'rgba(0,0,0,.6)'); for (const [a, b] of [[3, 3], [58, 3], [3, 90], [58, 90], [3, 45], [58, 45]]) rect(g, a, b, 3, 3, 'rgba(200,196,214,.6)'); g.save(); g.translate(40, 0); hazardRect(g, 0, 0, 24, 96, 10, .95); g.restore(); words(g, '5', 18, 48, 44, 'rgba(232,184,46,.8)', { max: 30 }); for (let i = 0; i < 12; i++) shade(g, rnd() * 64, 0, 3, 20 + rnd() * 50, 'rgba(120,60,30,.4)', 'rgba(120,60,30,0)'); speckle(g, 0, 0, 64, 96, 200, .3, .1, 1); grime(g, 0, 0, 64, 96, 16, .3); }, { cap: 96 }); }
function gate(S, o, k, out) {
  const gx = GATE_X[k - 1], yard = k === 4, tone = yard ? '#6c6c84' : '#6a5654', wm = wallMat(String(k), tone);
  S.at(gx, 0, 0, 0); const pl = S.b(bmat(null));   // RENDER r5: pl was made before S.at, so every cap, pillar and lamp box of gates 4 and 5 stood at x = 0 (dark roof slabs in zone 2), not at the gate
  for (const s of [-1, 1]) { cbox(S.b(wm).ink('#ffffff'), 1.6, 3.4, 6.6, 0, 1.7, s * 6.9, { c: .06, all: WALL_FACE, reg: { py: WALL_TOP }, nu: 1, nv: 2, edge: WALL_TOP, edgeInk: '#4a4658' }); cbox(pl.ink('#3a3844'), 1.9, .22, 6.9, 0, 3.5, s * 6.9, { c: .04 }); }
  cbox(S.b(wm).ink('#d8d4e0'), 1.8, 1.0, 8.2, 0, 3.5, 0, { c: .06, all: WALL_FACE, reg: { py: WALL_TOP }, nu: 1, nv: 1, edge: WALL_TOP, edgeInk: '#4a4658' });
  pl.ink('#46404c'); for (const s of [-1, 1]) cbox(pl, .5, 3.0, .4, 0, 1.5, s * 3.7, { c: .04 });
  for (const s of [-1, 1]) { pl.ink('#d8a020'); pl.box(.3, .12, .3, s * 0 - .0, .06 + 0, s * 3.7 + 0); }
  // signs on both faces of the lintel, lamps and cameras
  signPanel(S, 'GATE ' + k, -.92, 3.5, 0, 3.4, .8, 'nx', '#1c1a24', '#ffd23a', yard ? 'FREIGHT YARD' : 'THE FOUNDRY'); signPanel(S, 'GATE ' + k, .92, 3.5, 0, 3.4, .8, 'px', '#1c1a24', '#ffd23a', yard ? 'FREIGHT YARD' : 'THE FOUNDRY');
  const lg = S.b(bmat(null, { glow: 1.6 })); lg.ink('#fff0c0'); for (const s of [-1, 1]) for (const x of [-1.0, 1.0]) cbox(lg, .3, .1, .3, x, 2.85, s * 3.4, { c: .02 });
  for (const s of [-1, 1]) { pl.ink('#2a2830'); cbox(pl, .3, .26, .3, -.9, 4.15, s * 3.0, { c: .03 }); pl.box(.06, .3, .06, -.9, 4.0, s * 3.0); }
  // the moving parts
  const g = new THREE.Group(); g.position.set(gx, 0, 0); o.city.add(g);
  let door;
  if (yard) {
    const m = mat({ map: shutterT(), glow: .22 }); door = new THREE.Mesh(new Build().ink('#ffffff').quad([-.3, 0, -3.65], [-.3, 0, 3.65], [-.3, 3.1, 3.65], [-.3, 3.1, -3.65], 4, 3).geo(), m); g.add(door);
    const dr = new Build().ink('#46404c'); dr.box(.5, .4, 7.5, 0, 3.2, 0).mesh(mat({ env: .3 }), g);
  } else {
    const m = mat({ map: blastT(), glow: .18, env: .15 }), leafs = [];
    for (const s of [-1, 1]) { const lf = new THREE.Group(); const body = new Build().ink('#ffffff'); cbox(body, .7, 3.1, 3.7, 0, 1.55, s * 1.85, { c: .05, all: [0, 0, 1, 1], edge: [0, 0, 1, 1], edgeInk: '#2a262e' }); lf.add(body.mesh(m, lf)); g.add(lf); leafs.push([lf, s]); }
    door = leafs;
  }
  const bm = [mat({ tint: '#ff3a2a', glow: 1.7 }), mat({ tint: '#ff3a2a', glow: 1.7 })], bs = new Build().ink('#ffffff').ball(.2, .2, .2, 8, 5);
  const beacons = [-1, 1].map((s, i) => { const m = bs.mesh(bm[i], g); m.position.set(-.9, 4.35, s * 3.0); return m; });
  S.at();
  const G = { k, x: gx, open: 0, door, yard, beacons, bm };
  out.gates.push(G); return G;
}

export function buildZones(stage, o) {
  const { scene, LAMPS, city, SH, decal } = o, sc = scene;
  const out = { colliders: [], interactables: [], gates: [], glows: [] };
  const lamp = (x, y, z, c, r, k = 1) => LAMPS.push({ p: [x, y, z], r, c: c.map((v) => v * k) });

  // ---- lights first: everything static bakes them in
  const SOD = [2.1, 1.22, .48], COOL = [1.55, 1.7, 2.2], RED = [2.4, .72, .3];
  const NORTH_LAMPS = [[53.5, SOD], [60.5, SOD], [67.5, COOL], [72.0, COOL]], FLOODS = [52, 60, 68], DOORS = [-2.8, 0, 2.8];
  for (const [x, c] of NORTH_LAMPS) { lamp(x, 5.6, -10.4, c, 12, 1.1); out.glows.push([x, 5.4, -10.3, 1.9, c === SOD ? [1, .62, .26] : [.8, .9, 1]]); }
  for (const x of FLOODS) { lamp(x, 7.0, 10.0, COOL, 15, 1.2); out.glows.push([x, 7.2, 10.7, 2.3, [.8, .9, 1]]); }
  for (const x of DOORS) { lamp(64 + x, 3.5, 3.7, SOD, 7, .9); out.glows.push([64 + x, 4.0, 3.85, 1.2, [1, .8, .45]]); }
  lamp(50.6, 3.6, 0, RED, 8, .8); lamp(73.2, 3.6, 0, RED, 8, .8); lamp(51.4, 2.7, 5.2, [2, 1.4, .8], 6, .8);
  F.lights(lamp, RED);

  // ---- the ground
  yardGround(stage, LAMPS, sc); F.ground(stage, LAMPS, sc);

  // ---- the north row: freight offices, customs and the gate house; then the foundry hall
  const wallA = wallTex('panel', '#566078', '#9aa0b8'), wallB = wallTex('panel', '#4e5a6e', '#8c98b0'), wallC = wallTex('brick', '#6e4038', '#b08a7a'), wallD = wallTex('brick', '#5a3430', '#a07868');
  const shops = {
    fr: shopTex('FREIGHT', 'glass', '#566078', '#ffcf80', '#ffd23a'), cu: shopTex('CUSTOMS', 'glass', '#4e5a6e', '#a8d8ff', '#7fe8ff'), di: shopTex('DISPATCH', 'glass', '#5a5868', '#ffb870', '#ff9a4a'),
    gh: shopTex('GATE 5', 'shutter', '#4a5266', '#000000'), fo: shopTex('FOUNDRY', 'glass', '#5a3a38', '#ff9a4a', '#ff6a3a'), ca: shopTex('CASTING', 'glass', '#4a3434', '#ff7a30', '#ff5a20'),
    as: shopTex('ASSAY', 'glass', '#483838', '#ffb060', '#ffd23a'), sh: shopTex('', 'shutter', '#4a3a3a', '#000000'),
  };
  building(city, LAMPS, 57, -17.5, 14, 13, 10, wallA, { s: [shops.fr, shops.cu] }, { faces: 's', uo: .5, trim: '#4a5068' });
  building(city, LAMPS, 71, -17.5, 14, 13, 13, wallB, { s: [shops.di, shops.gh] }, { faces: 's', uo: .25, trim: '#4a5068' });
  building(city, LAMPS, 85, -17.5, 14, 13, 11, wallC, { s: [shops.fo, shops.ca] }, { faces: 's', uo: .75, trim: '#5a3a38' });
  building(city, LAMPS, 99, -17.5, 14, 13, 14, wallD, { s: [shops.as, shops.sh] }, { faces: 's', uo: 0, trim: '#5a3a38' });
  building(city, LAMPS, 109.3, 0, 14, 26, 16, wallD, {}, { faces: 'w', uo: .5, trim: '#5a3a38' });                       // behind the arena's end wall
  building(city, LAMPS, 78, 12.1, 56, 1.2, 1.1, wallTex('panel', '#5a5c82', '#8c90ac'), {}, { faces: 'n', trim: '#4a4460' });   // the south edge, a low wall like the other zones have

  // ---- the static props, merged into a few lit meshes
  const S = new Stat(city, LAMPS);
  for (const p of ZONE5) {
    if (p.type === 'warehouse') A.warehouse(S, p); else if (p.type === 'booth') A.booth(S, p); else if (p.type === 'forklift') A.forklift(S, p); else if (p.type === 'pallets') A.pallets(S, p);
    else if (p.type === 'cranebase') A.crane(S, p); else if (p.type === 'wagon') (p.kind === 'tank' ? A.tankWagon : A.flatWagon)(S, p); else if (p.type === 'container') A.container(S, p.x, 0, p.z, p.rot, 0);
  }
  gate(S, { city }, 4, out); gate(S, { city }, 5, out);
  for (const [x] of NORTH_LAMPS) wallLamp(S, x, 5.5, -10.95, 1); for (const x of FLOODS) floodPole(S, x, 11.0);
  for (const p of ZONE5) if (p.type === 'fence') fence(S, -p.hx, p.hx, 0, 2.0, p);
  siding(S, 50.6, 72.4, 8.9); fence(S, 49.9, 73.6, 10.5); fence(S, 75.2, 101.2, 10.5);
  const fx = F.build(S, ZONE6, { stage, LAMPS, city });
  S.flush();

  // ---- per frame
  const SPR = { t: 0 };
  out.update = (f, dt, t) => {
    const zones = f[H.ZONES];
    for (const G of out.gates) {
      const target = zones > G.k - 1 ? 1 : 0; G.open += (target - G.open) * Math.min(1, dt * (G.yard ? 2.2 : 1.6)); const e = G.open;
      if (G.yard) { G.door.position.y = e * 3.3; G.door.visible = e < .985; } else for (const [lf, s] of G.door) { lf.position.z = s * e * 3.75; lf.visible = e < .985 || true; }
      const flash = Math.floor(t * 2.6) % 2, closed = e < .5;
      for (const m of G.bm) { m.uniforms.uGlow.value = closed ? (flash ? 1.8 : .15) : 1.4; m.uniforms.uTint.value.set(...(closed ? [1, .22, .15] : [.2, 1, .35])); }
    }
    F.update(f, dt, t);
  };
  out.sprites = (S2, t, f) => {
    for (const [x, y, z, size, c] of out.glows) { S2.put(1, x, y, z, size, c[0], c[1], c[2], .5, { add: 1 }); S2.put(1, x, y, z, size * .3, 1, .95, .8, .8, { add: 1 }); }
    for (const G of out.gates) for (const s of [-1, 1]) { const closed = G.open < .5, fl = Math.floor(t * 2.6) % 2; S2.put(1, G.x - .9, 4.35, s * 3.0, closed ? (fl ? 1.6 : .4) : 1.1, closed ? 1 : .3, closed ? .2 : 1, closed ? .15 : .4, closed ? (fl ? .7 : .15) : .5, { add: 1 }); }
    S2.put(1, 51.4, 15.2, -9.0, .8 + .5 * (Math.sin(t * 3) > 0 ? 1 : 0), 1, .15, .1, .9, { add: 1 });                    // the crane's aircraft light
    S2.put(1, 52.1, 2.78, 5.9, 1.0, 1, .2, .15, .5 + .4 * Math.sin(t * 6), { add: 1 });                                  // the beacon on the booth
    F.sprites(S2, t, f);
  };
  out.reset = () => { for (const G of out.gates) G.open = 0; };
  void signMat; void panel; void poly; void hazardRect; void corrT; void SPR; void fx; void cbox;
  return out;
}
