// The Dead Ink arena: a wet night plaza (zone 1), a printworks yard (zone 2) behind a shutter gate. All in the ps2 kit.
import { THREE, V3, Build, mat, tex, rect, speckle, grime, shade, blot, words, css, rnd, rr, hex, group, mood, nightSky,
  streetLamp, neon, building, wallTex, shopTex, wetMat, car, BAKED_PLAIN, HIDE } from '../kit/ps2.js';
import { makeGun } from './actors.js';

export const ZONE = { plaza: { x0: -20, x1: 20, z0: -11, z1: 11 }, yard: { x0: 21, x1: 49, z0: -11, z1: 11 }, gateX: 20.6 };

// ---------------------------------------------------------------- decals: flat painted quads on the ground (blood, paint, price pad)
export function decalGeo(w, h) { return new Build().ink('#ffffff').quad([-w / 2, 0, h / 2], [w / 2, 0, h / 2], [w / 2, 0, -h / 2], [-w / 2, 0, -h / 2]).geo(); }
export function decal(stage, map, x, z, w, h, rot = 0, o = {}) {
  const m = new THREE.Mesh(decalGeo(w, h), mat({ map, alpha: 'blend', opacity: o.opacity ?? 1, glow: o.glow ?? .15, tint: o.tint }));
  m.position.set(x, o.y ?? .03, z); m.rotation.y = rot; m.renderOrder = 2; stage.scene.add(m); stage.dry.push(m); return m;
}

// ---------------------------------------------------------------- blood: four splat textures, many instances
function splatTex(seed0) {
  return tex(256, 256, (g) => {
    let s = seed0; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    g.clearRect(0, 0, 256, 256);
    const cx = 128, cy = 128;
    const body = (r, a, c) => { const q = g.createRadialGradient(cx, cy, 0, cx, cy, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.7, `rgba(${c},${a * .95})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, r, 0, 6.3); g.fill(); };
    body(46, .96, '92,6,10');
    for (let i = 0; i < 16; i++) {                                   // streaks thrown outwards, thick at the root
      const a = R() * 6.283, L = 40 + R() * 78, w = 3 + R() * 9; g.strokeStyle = `rgba(${R() < .3 ? '58,2,6' : '104,8,12'},${.75 + R() * .25})`; g.lineCap = 'round'; g.lineWidth = w;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20); g.quadraticCurveTo(cx + Math.cos(a + .2) * L * .6, cy + Math.sin(a + .2) * L * .6, cx + Math.cos(a) * L, cy + Math.sin(a) * L); g.stroke();
      g.fillStyle = `rgba(110,8,14,.9)`; g.beginPath(); g.arc(cx + Math.cos(a) * (L + 6 + R() * 10), cy + Math.sin(a) * (L + 6 + R() * 10), 2 + R() * 4, 0, 6.3); g.fill();
    }
    for (let i = 0; i < 26; i++) { const a = R() * 6.283, d = 30 + R() * 96; g.fillStyle = `rgba(${R() < .5 ? '120,10,16' : '70,4,8'},${.55 + R() * .45})`; g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + R() * 3.4, 0, 6.3); g.fill(); }
    body(22, .5, '40,0,4');                                          // dark clotted middle
    const gl = g.createRadialGradient(cx - 14, cy - 14, 2, cx - 14, cy - 14, 26); gl.addColorStop(0, 'rgba(255,170,170,.35)'); gl.addColorStop(1, 'rgba(255,170,170,0)'); g.fillStyle = gl; g.beginPath(); g.arc(cx - 14, cy - 14, 26, 0, 6.3); g.fill();  // wet shine
  });
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new V3(), _s = new V3();
export function bloodField(stage, perSplat = 60) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    const im = new THREE.InstancedMesh(decalGeo(1, 1), mat({ map: splatTex(77 + k * 31), alpha: 'blend', opacity: .94, glow: .30 }), perSplat);
    im.frustumCulled = false; im.renderOrder = 2 + k * .1; im.count = 0; stage.scene.add(im); stage.dry.push(im); out.push(im);
  }
  let n = 0;
  return {
    meshes: out, clear() { n = 0; for (const im of out) im.count = 0; },
    add(x, z, size, rot, dark = 1) {
      const k = n++ % (4 * perSplat), im = out[k % 4], i = Math.floor(k / 4);   // DEADINK: ring buffer, oldest splat is reused
      im.setMatrixAt(i, _m4.compose(_v.set(x, .028 + (n % 7) * .0007, z), _q.setFromEuler(_e.set(0, rot, 0)), _s.set(size, 1, size)));
      im.setColorAt(i, new THREE.Color(dark, dark * .85, dark * .85)); im.count = Math.max(im.count, i + 1); im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- coins: gold discs, instanced
export function coinField(scene, max = 60) {
  const geo = new Build().ink('#ffd23a').ball(.34, .06, .34, 14, 4).geo();
  const im = new THREE.InstancedMesh(geo, mat({ glow: .75, env: .9 }), max); im.frustumCulled = false; im.count = 0; scene.add(im);
  let n = 0;
  return { mesh: im, add(x, y, z, rot = 0, tilt = 0) { if (n >= max) return; im.setMatrixAt(n++, _m4.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(tilt, rot, 0)), _s.set(1, 1, 1))); im.count = n; im.instanceMatrix.needsUpdate = true; } };
}

// ---------------------------------------------------------------- the world
export function buildWorld(stage) {
  const scene = stage.scene, LAMPS = [], city = group(scene);
  // a warm dusk, lit from the camera side so every face you look at has light on it; thin fog so the whole arena reads
  mood({ sky: [.62, .56, .70], ground: [.40, .33, .40], key: [.78, .58, .40], keyDir: [-.40, .78, .50], fog: [.30, .21, .30], fogRange: [46, 130], fill: [.42, .38, .38] }); nightSky(scene);
  const SH = {
    ink: shopTex('INK & CO', 'glass', '#5a3a4a', '#ffb070', '#ff7a6a'), diner: shopTex('DINER', 'glass', '#7a3848', '#ffb45a', '#ff6a8a'), shut: shopTex('', 'shutter', '#584a68', '#000000'),
    tv: shopTex('VIDEO', 'glass', '#3a3f70', '#b58cff', '#ffe24a'), hw: shopTex('HARDWARE', 'glass', '#6a5040', '#ffcf80', '#ffd9a0'), wash: shopTex('LAUNDRY', 'glass', '#4a5878', '#9fe0ff', '#7fe8ff'),
    shoe: shopTex('SHOES', 'glass', '#44606a', '#ffd9a0', '#ff9a5a'), bar: shopTex('BAR', 'glass', '#3a2a50', '#ff8ab0', '#ff4a8a'),
  };
  const WL = [wallTex('brick', '#7a4248', '#a89a98'), wallTex('panel', '#5a5c82', '#8c90ac'), wallTex('brick', '#8a6a52', '#c0a890'), wallTex('panel', '#6e5674', '#a08ca8')];
  const shopSets = [[SH.ink, SH.diner], [SH.shut, SH.wash], [SH.tv, SH.bar], [SH.hw, SH.shoe]];

  // ---- lights first: everything static bakes them in
  for (const x of [-16, -6, 6, 16]) { streetLamp(city, LAMPS, x, 10.4, Math.PI / 2); streetLamp(city, LAMPS, x, -10.4, -Math.PI / 2); }
  for (const [x, z] of [[27, 9.6], [38, 9.6], [27, -9.6], [38, -9.6]]) streetLamp(city, LAMPS, x, z, z > 0 ? Math.PI / 2 : -Math.PI / 2, { c: [1.55, 1.7, 2.2], range: 14 });   // cool factory light
  neon(city, LAMPS, 'NIGHT PRESS', -11.4, 6.4, -10.85, 7.2, 1.5, 0xff3d6e, { face: 'z', range: 18, power: 1.7 });
  neon(city, LAMPS, 'BAR', -18, 6.2, -10.85, 2.4, 1.2, 0x39e6ff, { face: 'z', range: 13, power: 1.3 });
  neon(city, LAMPS, 'OPEN 24H', 10, 5.8, -10.85, 3.6, 1.1, 0xffa23a, { face: 'z', range: 13, power: 1.3 });
  neon(city, LAMPS, 'PRESSWORKS', 34, 7.4, -10.85, 7.2, 1.5, 0x7a5cff, { face: 'z', range: 16, power: 1.5 });
  neon(city, LAMPS, 'ZONE 3', 20.2, 5.6, 0, 3.4, 1.3, 0xffd23a, { face: 'x', range: 12, power: 1.4 });

  // ---- buildings: north row, west end, thin dividing wall with the gate, east end, low wall to the south
  let i = 0; for (let x = -34; x < 56; x += 14, i++) building(city, LAMPS, x + 7, -17.5, 14, 13, 11 + [4, 12, 7, 2, 9][i % 5], WL[i % 4], { s: shopSets[i % 4] }, { faces: 's', uo: i * .25 });
  building(city, LAMPS, -27, 0, 14, 24, 14, WL[2], { e: [SH.shoe, SH.wash] }, { faces: 'e' });
  for (const zc of [-7.5, 7.5]) building(city, LAMPS, 20.6, zc, 1.4, 7, 6.5, WL[0], {}, { faces: 'we' });
  new Build().ink('#5a5070').box(1.5, 2.9, 8.2, 20.6, 5.05, 0).ink('#8c90ac').box(1.7, .3, 8.4, 20.6, 3.62, 0).mesh(BAKED_PLAIN, city, { lamps: LAMPS });   // lintel over the gate
  building(city, LAMPS, 56, 0, 14, 24, 14, WL[3], { w: [SH.shut, SH.hw] }, { faces: 'w' });
  building(city, LAMPS, 15, 12.1, 70, 1.2, 1.1, WL[1], {}, { faces: 'n', trim: '#4a4460' });
  stage.dry.push(new Build().ink('#262238').quad([-140, -.04, 90], [160, -.04, 90], [160, -.04, -90], [-140, -.04, -90]).mesh(mat({}), scene));   // dry: the wet ground must not mirror it

  // ---- ground
  const asphalt = tex(512, 512, (g) => { rect(g, 0, 0, 512, 512, '#8a8499'); speckle(g, 0, 0, 512, 512, 14000, .26, .20, 2); for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(30,24,44,${.08 + rnd() * .16})`; g.fillRect(rnd() * 480, rnd() * 480, 30 + rnd() * 110, 20 + rnd() * 80); } g.strokeStyle = 'rgba(14,10,24,.65)'; for (let k = 0; k < 15; k++) { g.lineWidth = 1 + rnd() * 2; g.beginPath(); let x = rnd() * 512, y = rnd() * 512; g.moveTo(x, y); for (let q = 0; q < 7; q++) g.lineTo(x += rr(-32, 32), y += rr(-32, 32)); g.stroke(); } }, { aniso: 8 });
  const concrete = tex(512, 512, (g) => { rect(g, 0, 0, 512, 512, '#9a98a8'); speckle(g, 0, 0, 512, 512, 9000, .22, .22, 2); for (let k = 0; k < 8; k++) { rect(g, k * 64, 0, 3, 512, 'rgba(20,14,34,.55)'); rect(g, 0, k * 64, 512, 3, 'rgba(20,14,34,.55)'); } for (let k = 0; k < 14; k++) blot(g, rnd() * 512, rnd() * 512, 14 + rnd() * 30, 0x1a1428, .35); grime(g, 0, 0, 512, 512, 100, .2); }, { aniso: 8 });
  const flat = (b, x0, z0, x1, z1, y, s = 1.4) => b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], Math.ceil((x1 - x0) / s), Math.ceil((z1 - z0) / s));
  const g1 = flat(new Build(), -30, -12, 20.2, 12.4, 0).mesh(wetMat(stage, asphalt, { metres: 8, wet: .82 }), scene, { lamps: LAMPS, amb: .95 }); stage.dry.push(g1);
  const g2 = flat(new Build(), 21, -12, 50, 12.4, 0).mesh(wetMat(stage, concrete, { metres: 8, wet: .55 }), scene, { lamps: LAMPS, amb: .95 }); stage.dry.push(g2);
  const gate0 = flat(new Build(), 20.2, -4, 21, 4, 0).mesh(wetMat(stage, concrete, { metres: 8, wet: .55 }), scene, { lamps: LAMPS, amb: .95 }); stage.dry.push(gate0);

  // ---- paint on the ground
  const stripe = tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = 'rgba(232,184,60,.9)'; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 220; k++) { g.fillStyle = `rgba(0,0,0,${rnd() * .85})`; g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 4, 1 + rnd() * 3); } });
  const white = tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = 'rgba(218,212,226,.82)'; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 220; k++) { g.fillStyle = `rgba(0,0,0,${rnd() * .85})`; g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 4, 1 + rnd() * 3); } });
  for (let k = -3; k <= 3; k++) decal(stage, white, k * 5.2, 6.4, .18, 4.2, 0, { glow: .05, opacity: .8 });                    // parking bays
  for (let z = -9; z <= 9; z += 3.2) decal(stage, stripe, 0, z, .22, 1.6, 0, { glow: .05, opacity: .9 });                     // centre line
  const hazard = tex(128, 128, (g) => { rect(g, 0, 0, 128, 128, 'rgba(0,0,0,0)'); g.clearRect(0, 0, 128, 128); g.save(); g.beginPath(); g.rect(0, 0, 128, 128); g.clip(); for (let k = -4; k < 12; k++) { g.fillStyle = k % 2 ? 'rgba(20,16,30,.92)' : 'rgba(236,190,40,.92)'; g.beginPath(); g.moveTo(k * 22, 0); g.lineTo(k * 22 + 22, 0); g.lineTo(k * 22 - 40, 128); g.lineTo(k * 22 - 62, 128); g.fill(); } g.restore(); });
  decal(stage, hazard, 20.6, 0, 1.6, 8.4, 0, { glow: .12, opacity: .95 });                                                   // threshold
  decal(stage, hazard, 36, 0, 2.2, 9, 0, { glow: .08, opacity: .8 });

  // ---- the gate: a shutter that rises. Not baked, so it can move.
  const shut = new THREE.Mesh(new Build().ink('#ffffff').quad([20.1, 0, -4], [20.1, 0, 4], [20.1, 3.9, 4], [20.1, 3.9, -4], 4, 3).geo(), mat({ map: SH.shut[0], glowMap: SH.shut[1], glow: .25 }));
  scene.add(shut);

  // ---- props: barrels, crates, barriers, wrecks
  const props = group(scene), colliders = [];   // [x, z, half width, half depth (-1 = circle), turn]: the sim keeps the hero and the dead out of these
  const col = (x, z, hx, hz, rot = 0) => colliders.push([x, z, hx, hz, rot]);
  const crateT = tex(64, 64, (g) => { rect(g, 0, 0, 64, 64, '#8a6a44'); for (let k = 0; k < 4; k++) rect(g, 0, k * 16 + 2, 64, 3, 'rgba(40,20,10,.5)'); rect(g, 0, 0, 5, 64, '#5a4028'); rect(g, 59, 0, 5, 64, '#5a4028'); rect(g, 0, 0, 64, 5, '#5a4028'); rect(g, 0, 59, 64, 5, '#5a4028'); speckle(g, 0, 0, 64, 64, 200, .3, .1, 2); });
  const crate = (x, z, s = 1, r = 0) => { const b = new Build().ink('#ffffff').box(1.1 * s, 1.1 * s, 1.1 * s, 0, .55 * s, 0); const m = b.mesh(mat({ map: crateT }), props); m.position.set(x, 0, z); m.rotation.y = r; col(x, z, .55 * s, .55 * s, r); return m; };
  const barrel = (x, z, c = '#2e4a8a') => { const m = new Build().ink(c).tube(.42, .42, 1.05, 12).ink('#1a1a24').at(0, .96, 0).tube(.43, .43, .1, 12).mesh(mat({ env: .35 }), props, { crease: 40 }); m.position.set(x, 0, z); col(x, z, .43, -1); return m; };
  const barrier = (x, z, r = 0) => { const m = new Build().ink('#8a8498').box(2.6, .9, .8, 0, .45, 0).ink('#c8c0d4').box(2.6, .1, .84, 0, .92, 0).mesh(mat({}), props); m.position.set(x, 0, z); m.rotation.y = r; col(x, z, 1.3, .4, r); return m; };
  crate(-14, -7); crate(-12.6, -7.6, .8, .5); crate(-13.4, -6, .7, .2); barrel(-15.6, -7.4); barrel(-16.4, -6.4, '#8a3a2e');
  barrier(-9, 2.4, .2); barrier(9.5, -3.4, -.3); barrier(14, 4, 1.3); crate(17.6, -8); crate(18.3, -7, .8, .3); barrel(17, 8.2, '#3a7a4a');
  crate(26, -8.4, 1.3); crate(27.4, -8.2, 1); barrel(45, -8, '#8a3a2e'); barrel(45.9, -7.2); barrel(45.4, 8.4, '#2e4a8a');
  const wreck = car({ paint: '#6a8a5a', plate: 'DEAD 01', dirt: true, shine: .4 }, scene); wreck.g.position.set(-10, 0, -7.2); wreck.g.rotation.y = 1.25; wreck.lean(.03, -.06, 0); col(-10, -7.2, .95, 2.2, 1.25);
  const cop = car({ police: true, plate: 'UNIT 07', dirt: true }, scene); cop.g.position.set(10.6, 0, 7.2); cop.g.rotation.y = -.55; cop.lean(-.02, .05, 0); col(10.6, 7.2, .95, 2.2, -.55);
  // presses and paper rolls in the yard
  const press = (x, z, r = 0) => { const g = group(props, x, 0, z); g.rotation.y = r; new Build().ink('#3a4a6a').box(4.4, 1.6, 2.2, 0, .8, 0).ink('#8a2a2e').box(4.6, .35, 2.4, 0, 1.78, 0).ink('#c8c0d4').tube(.5, .5, 2.1, 12).mesh(mat({ env: .25 }), g, { crease: 40 }); col(x, z, 2.2, 1.1, r); return g; };
  press(30, -6, 0); press(41, 5.4, .2); press(31, 6.6, -.15);
  const rollT = tex(64, 64, (g) => { rect(g, 0, 0, 64, 64, '#d8d0c0'); for (let k = 0; k < 6; k++) rect(g, 0, k * 10 + 2, 64, 1, 'rgba(60,40,30,.35)'); speckle(g, 0, 0, 64, 64, 90, .2, .1, 2); });
  for (const [x, z] of [[44, -3], [44, -1.2], [44, 0.6]]) { const m = new Build().ink('#ffffff').at(0, .55, 0, Math.PI / 2, 0, 0).tube(.9, .9, 1.6, 16).mesh(mat({ map: rollT }), props, { crease: 40 }); m.position.set(x, 0, z); m.rotation.y = .5; col(x, z, .9, .8, .5); }
  for (const [x, z] of [[27, 9.6], [38, 9.6], [27, -9.6], [38, -9.6]]) col(x, z, .25, -1);

  // ---- things you buy with the use key. interactables: [kind, x, z, id, price, 0] for the sim; shop: what to draw glows for.
  const interactables = [], shop = [];
  const label = (txt, col, sub) => tex(256, 128, (g) => { rect(g, 0, 0, 256, 128, '#0c0a14'); shade(g, 8, 8, 240, 112, css(col, 1.05), css(col, .5)); words(g, txt, 128, sub ? 56 : 68, txt.length > 9 ? 30 : 38, '#fff8e0', { max: 220 }); if (sub) words(g, sub, 128, 100, 20, '#fff4d0', { max: 200 }); }, { cap: 192 });
  const dark = (h, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  function machine(name, color, x, z, rot, id, o = {}) {
    const k = o.big || 1, g = group(props, x, 0, z); g.rotation.y = rot;
    new Build().ink(dark(color, .5)).box(1.6 * k, 2.7 * k, 1.0 * k, 0, 1.35 * k, 0).ink('#1a1622').box(1.75 * k, .22, 1.15 * k, 0, .11, 0).ink(color).box(1.75 * k, .34 * k, 1.15 * k, 0, 2.87 * k, 0).ink('#ffffff').box(.5 * k, .5 * k, .12, -.45 * k, .62 * k, .54 * k)
      .mesh(mat({ env: .3, glow: .25 }), g, { crease: 40 });
    new Build().ink('#ffffff').quad([-.72 * k, .95 * k, .52 * k], [.72 * k, .95 * k, .52 * k], [.72 * k, 2.55 * k, .52 * k], [-.72 * k, 2.55 * k, .52 * k]).mesh(mat({ map: label(name, color, o.sub), glow: .9 }), g);
    new Build().ink('#ffffff').quad([.72 * k, .95 * k, -.52 * k], [-.72 * k, .95 * k, -.52 * k], [-.72 * k, 2.55 * k, -.52 * k], [.72 * k, 2.55 * k, -.52 * k]).mesh(mat({ map: label(name, color, o.sub), glow: .9 }), g);   // the same sign on the back, so the camera sees it whichever wall the machine stands on
    col(x, z, .85 * k, .55 * k, rot); const fx = -Math.sin(rot) * -1, fz = Math.cos(rot);   // the way the front faces
    const px = x + Math.sin(rot) * 1.5, pz = z + Math.cos(rot) * 1.5;
    interactables.push([o.kind || 1, px, pz, id, o.price || 0, 0]); shop.push({ x: px, z: pz, mx: x, mz: z, color, y: 1.9 * k, kind: o.kind || 1 });
    return g;
  }
  machine('FIRE RATE', '#ffb020', 13, 10.45, Math.PI, 0, { sub: 'DOUBLE FIRE' });
  machine('JUGGERNOG', '#e0302e', -17.2, 10.45, Math.PI, 1, { sub: 'MORE HEALTH' });
  machine('STAMINA UP', '#3ab45a', 0.5, -10.4, 0, 2, { sub: 'RUN FASTER' });
  machine('QUICK RELOAD', '#3a86f0', 33, -10.4, 0, 3, { sub: 'FAST HANDS' });
  machine('PACK-A-PUNCH', '#8a4aff', 47.7, 0, -Math.PI / 2, 0, { kind: 3, big: 1.35, sub: 'UPGRADE YOUR GUN' });
  function wallGun(gunName, id, price, x, z, rot) {
    const g = group(props, x, 0, z); g.rotation.y = rot;
    const bd = group(g, 0, 2.2, .62); bd.rotation.x = -.72;   // a display board that leans out of the wall so the overhead camera sees its face
    new Build().ink('#17121f').box(3.6, 1.9, .14, 0, 0, 0).ink('#ffd23a').box(3.7, .1, .18, 0, .98, 0).box(3.7, .1, .18, 0, -.98, 0).box(.1, 2.0, .18, -1.85, 0, 0).box(.1, 2.0, .18, 1.85, 0, 0).mesh(mat({ glow: .55 }), bd);
    new Build().ink('#3a3448').box(.14, 1.6, .14, -1.4, -1.3, -.3).box(.14, 1.6, .14, 1.4, -1.3, -.3).mesh(mat({}), g);
    const gm = makeGun(gunName, bd); gm.scale.setScalar(2.6); gm.position.set(0, 0, .2); gm.rotation.y = Math.PI / 2;
    const px = x + Math.sin(rot) * 1.5, pz = z + Math.cos(rot) * 1.5;
    interactables.push([2, px, pz, id, price, 0]); shop.push({ x: px, z: pz, mx: x, mz: z, color: '#ffe8a0', y: 2.2, kind: 2 }); return g;
  }
  wallGun('smg', 1, 500, -6, -10.88, 0);
  wallGun('shotgun', 3, 900, 6.5, -10.88, 0);
  wallGun('rifle', 2, 1500, 22.5, -10.88, 0);
  return { scene, LAMPS, SH, shut, props, wreck, cop, colliders, interactables, shop, assets: { crateT, asphalt, concrete }, ZONE };
}

// soft round contact shadows under things, instanced
export function blobShadows(stage, max = 80) {
  const t = tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); const q = g.createRadialGradient(32, 32, 2, 32, 32, 30); q.addColorStop(0, 'rgba(4,2,12,.85)'); q.addColorStop(.6, 'rgba(4,2,12,.45)'); q.addColorStop(1, 'rgba(4,2,12,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, { mip: false });
  const im = new THREE.InstancedMesh(decalGeo(1, 1), mat({ map: t, alpha: 'blend', opacity: 1 }), max); im.frustumCulled = false; im.count = 0; im.renderOrder = 3; stage.scene.add(im); stage.dry.push(im);
  let n = 0; return { reset() { n = 0; im.count = 0; }, add(x, z, r = .8) { if (n >= max) return; im.setMatrixAt(n++, _m4.compose(_v.set(x, .04, z), _q.identity(), _s.set(r * 2, 1, r * 2))); im.count = n; im.instanceMatrix.needsUpdate = true; } };
}
