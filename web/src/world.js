// The Dead Ink arena: a wet night plaza (zone 1), a printworks yard (zone 2) behind a shutter gate. All in the ps2 kit.
import { THREE, V3, Build, mat, tex, rect, speckle, grime, shade, blot, words, css, rnd, rr, hex, group, mood, nightSky,
  streetLamp, neon, building, wallTex, shopTex, wetMat, car, BAKED_PLAIN, HIDE } from '../kit/ps2.js';
import { crate, barrel, barrier, press, roll, dumpster, cone, woodT } from './props.js';
import { machine as makeMachine, wallBoard, coinGeo, coinMat, stackGeo, cashGeo, cashMat, noteMat } from './items.js';
import { WIN_X, WEST_Z, HOLE_X } from './layout.js';
import { zoneColliders } from './zonemap.js';
import { buildZones } from './zones.js';
import { groundKit, dressGround } from './ground.js';
import { makeDress } from './dress.js';
import { dressZones } from './zonedress.js';
import { makeScraps } from './scraps.js';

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
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new V3(), _s = new V3(), _c = new THREE.Color();
// The blood is painted into one texture that covers the ground (PAINT), not drawn as hundreds of loose quads. A splat is stamped once, in a batch with the others of the frame, and stays: nothing is recycled,
// so no splat ever pops out, two splats can never z-fight (there is one layer), and the cost does not grow with the amount of blood. Old blood dries: every half second the texture is dimmed a little
// (HALF seconds to lose half). Change PAINT if the map grows: x0 to x1 and z0 to z1 are the metres covered, ppm the texels per metre (the texture stays under 4096 across).
export const PAINT = { x0: -24, x1: 120, z0: -14, z1: 14, ppm: 22, half: 90 };
export function bloodField(stage, perFrame = 256) {
  const R = stage.r, wm = PAINT.x1 - PAINT.x0, hm = PAINT.z1 - PAINT.z0, ppm = Math.min(PAINT.ppm, (Math.min(4096, R.capabilities.maxTextureSize) - 8) / wm), W = Math.round(wm * ppm), H = Math.round(hm * ppm), cx = (PAINT.x0 + PAINT.x1) / 2, cz = (PAINT.z0 + PAINT.z1) / 2;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
  const cam = new THREE.OrthographicCamera(-wm / 2, wm / 2, hm / 2, -hm / 2, .1, 60); cam.position.set(cx, 20, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld(true);   // from above, screen-up is world -z
  // the stamps: four splat textures, instanced; each frame's new splats are drawn into the paint texture in four calls
  const stampScene = new THREE.Scene(), stamps = [];
  for (let k = 0; k < 4; k++) {
    const m = new THREE.MeshBasicMaterial({ map: splatTex(77 + k * 31), transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    const im = new THREE.InstancedMesh(decalGeo(1, 1), m, perFrame); im.frustumCulled = false; im.count = 0; im.setColorAt(0, _c.setRGB(1, 1, 1)); stampScene.add(im); stamps.push(im);
  }
  // drying: a quad over the whole texture that keeps (1 - k) of what is there
  const dry = new THREE.Mesh(new THREE.PlaneGeometry(wm, hm).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  dry.position.set(cx, 0, cz); dry.frustumCulled = false; const dryScene = new THREE.Scene(); dryScene.add(dry);
  // what you see: one big quad on the ground, lit per vertex like the rest of the street, premultiplied alpha (the texture holds colour already multiplied by coverage)
  const nx = Math.round(wm / 2), nz = Math.round(hm / 2), P = [], U = [], C = [], I = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = PAINT.x0 + wm * i / nx, z = PAINT.z0 + hm * j / nz; P.push(x, 0, z); U.push(i / nx, 1 - j / nz); C.push(1, 1, 1); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
  const dm = mat({ map: rt.texture, alpha: 'blend', glow: .30 }); dm.blending = THREE.CustomBlending; dm.blendEquation = THREE.AddEquation; dm.blendSrc = THREE.OneFactor; dm.blendDst = THREE.OneMinusSrcAlphaFactor;
  const show = new THREE.Mesh(g, dm); show.position.y = .026; show.renderOrder = 2; show.frustumCulled = false; stage.scene.add(show); stage.dry.push(show);
  const stats = { adds: 0, recycled: 0, dropped: 0 }; let n = 0, dryT = 0, dirty = 0;
  const run = (scene) => { const keep = R.getRenderTarget(), ac = R.autoClear; R.autoClear = false; R.setRenderTarget(rt); R.render(scene, cam); R.setRenderTarget(keep); R.autoClear = ac; };
  // compile the shaders now, not at the first kill
  for (const im of stamps) { im.setMatrixAt(0, _m4.makeScale(0, 0, 0)); im.count = 1; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } run(stampScene); for (const im of stamps) im.count = 0; run(dryScene);
  return {
    stats, meshes: [show], texture: rt.texture, count: () => stats.adds,
    // wipe everything (a new run)
    clear() { dry.material.opacity = 1; run(dryScene); dry.material.opacity = 0; for (const im of stamps) im.count = 0; dirty = 0; },
    // put a splat on the ground: size in metres, rot in radians, dark 0.5 to 1 darkens it
    add(x, z, size, rot, dark = 1) {
      if (x < PAINT.x0 || x > PAINT.x1 || z < PAINT.z0 || z > PAINT.z1) return; const im = stamps[n++ & 3], i = im.count; stats.adds++; if (i >= perFrame) { stats.dropped++; return; }
      im.setMatrixAt(i, _m4.compose(_v.set(x, 0, z), _q.setFromEuler(_e.set(0, rot, 0)), _s.set(size, 1, size))); im.setColorAt(i, _c.setRGB(dark, dark * .85, dark * .85)); im.count = i + 1; dirty++;
    },
    // once a frame, after everything that can add: stamp this frame's splats, dry the old ones now and then
    flush(dt) {
      if (dirty) { for (const im of stamps) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } run(stampScene); for (const im of stamps) im.count = 0; dirty = 0; }
      dryT += dt; if (dryT > .5) { dry.material.opacity = 1 - Math.pow(.5, dryT / PAINT.half); dryT = 0; run(dryScene); }
    },
  };
}
// ---------------------------------------------------------------- drops: gold coins, coin stacks and cash bundles, instanced
export function dropFields(scene, max = 120) {
  const mk = (geo, m) => { const im = new THREE.InstancedMesh(geo, m, max); im.frustumCulled = false; im.count = 0; scene.add(im); return im; };
  const cash = cashGeo();
  return { coin: mk(coinGeo(), coinMat()), stack: mk(stackGeo(), coinMat()), cash: mk(cash.body, cashMat()), note: mk(cash.top, noteMat()) };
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
  let i = 0; for (let x = -34; x < 50; x += 14, i++) building(city, LAMPS, x + 7, -17.5, 14, 13, 11 + [4, 12, 7, 2, 9][i % 5], WL[i % 4], { s: shopSets[i % 4] }, { faces: 's', uo: i * .25 });
  building(city, LAMPS, -27, 0, 14, 24, 14, WL[2], { e: [SH.shoe, SH.wash] }, { faces: 'e' });
  for (const zc of [-7.5, 7.5]) building(city, LAMPS, 20.6, zc, 1.4, 7, 6.5, WL[0], {}, { faces: 'we' });
  new Build().ink('#5a5070').box(1.5, 2.9, 8.2, 20.6, 5.05, 0).ink('#8c90ac').box(1.7, .3, 8.4, 20.6, 3.62, 0).mesh(BAKED_PLAIN, city, { lamps: LAMPS });   // lintel over the gate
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
  // parking bays, centre dashes, stains, cracks, puddles, litter and the story pieces of zones 1 to 4: one merged mesh (ground.js)
  const gk = groundKit({ scene, stage, LAMPS }); dressGround(gk, { WIN_X, HOLE_X });   // (gk.finish() runs after the 3D dressing below, which lays its contact shadows into the same mesh)
  const hazard = tex(128, 128, (g) => { rect(g, 0, 0, 128, 128, 'rgba(0,0,0,0)'); g.clearRect(0, 0, 128, 128); g.save(); g.beginPath(); g.rect(0, 0, 128, 128); g.clip(); for (let k = -4; k < 12; k++) { g.fillStyle = k % 2 ? 'rgba(20,16,30,.92)' : 'rgba(236,190,40,.92)'; g.beginPath(); g.moveTo(k * 22, 0); g.lineTo(k * 22 + 22, 0); g.lineTo(k * 22 - 40, 128); g.lineTo(k * 22 - 62, 128); g.fill(); } g.restore(); });
  decal(stage, hazard, 20.6, 0, 1.6, 8.4, 0, { glow: .12, opacity: .95 });                                                   // threshold
  decal(stage, hazard, 36, 0, 2.2, 9, 0, { glow: .08, opacity: .8 });

  // ---- the gate: a shutter that rises. Not baked, so it can move.
  const shut = new THREE.Mesh(new Build().ink('#ffffff').quad([20.1, 0, -4], [20.1, 0, 4], [20.1, 3.9, 4], [20.1, 3.9, -4], 4, 3).geo(), mat({ map: SH.shut[0], glowMap: SH.shut[1], glow: .25 }));
  scene.add(shut);

  // ---- props: the same recipe as the police car (see props.js)
  const props = group(scene), colliders = [];   // [x, z, half width, half depth (-1 = circle), turn]: the sim keeps the hero and the dead out of these
  const col = (x, z, hx, hz, rot = 0) => colliders.push([x, z, hx, hz, rot]);
  const put = (o, x, z, rot = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = rot; return o; };
  const crates = (x, z, s = 1, r = 0, v = 0, y = 0) => { put(crate(props, s, v), x, z, r, y); if (!y) col(x, z, .6 * s, .6 * s, r); };
  let nd = 0; const drum = (x, z, c = 'blue') => { const v = nd++; put(barrel(props, c, v), x, z, v * 2.1 + x); col(x, z, .43, -1); };   // the dents and which way the label faces differ per drum
  let nj = 0; const jersey = (x, z, r = 0) => { put(barrier(props, 2.6, '#a09cb0', nj++), x, z, r); col(x, z, 1.3, .42, r); };
  crates(-14, -7, 1, 0, 0); crates(-14, -7, .8, .6, 1, 1.1); crates(-12.6, -7.6, .8, .5, 2); crates(-13.4, -6, .7, .2, 3); drum(-15.6, -7.4); drum(-16.4, -6.4, 'red');
  jersey(-9, 2.4, .2); jersey(9.5, -3.4, -.3); jersey(14, 4, 1.3); crates(17.6, -8, 1, 0, 1); crates(18.3, -7, .8, .3, 0); drum(17, 8.2, 'green');
  crates(26, -8.4, 1.3, 0, 2); crates(27.4, -8.2, 1, .1, 3); crates(26, -8.4, 1, .4, 1, 1.43); drum(45, -8, 'red'); drum(45.9, -7.2, 'blue'); drum(45.4, 8.4, 'yellow');
  const wreck = car({ paint: '#6a8a5a', plate: 'DEAD 01', dirt: true, shine: .4 }, scene); wreck.g.position.set(-10, 0, -7.2); wreck.g.rotation.y = 1.25; wreck.lean(.03, -.06, 0); col(-10, -7.2, .95, 2.2, 1.25);
  const cop = car({ police: true, plate: 'UNIT 07', dirt: true }, scene); cop.g.position.set(10.6, 0, 7.2); cop.g.rotation.y = -.55; cop.lean(-.02, .05, 0); col(10.6, 7.2, .95, 2.2, -.55);
  put(dumpster(props), -17.6, 8.6, .1); col(-17.6, 8.6, 1.2, .6, .1); put(dumpster(props), 29.5, 9.1, -.05); col(29.5, 9.1, 1.2, .6, -.05);
  [[-8.4, 3.6], [-9.7, 1.1], [14.6, -2.8], [8.6, -2.6], [36.8, -8.6], [37.6, 8.6], [-12.6, -3.0], [0.4, 8.4]].forEach(([x, z], k) => put(cone(props, k % 4 === 3), x, z, k * 2.3));   // cones: no collider, they get knocked about by the eye only
  // presses and paper rolls in the yard
  put(press(props), 30, -6, 0); col(30, -6, 2.2, 1.1, 0); put(press(props), 41, 5.4, .2); col(41, 5.4, 2.2, 1.1, .2); put(press(props), 31, 6.6, -.15); col(31, 6.6, 2.2, 1.1, -.15);
  [[44, -3], [44, -1.2], [44, 0.6]].forEach(([x, z], k) => { put(roll(props, .9, 1.6, k), x, z, .5); col(x, z, .9, .85, .5); });
  for (const [x, z] of [[27, 9.6], [38, 9.6], [27, -9.6], [38, -9.6]]) col(x, z, .25, -1);

  // ---- low 3D dressing of zones 1 to 4 (dress.js, zonedress.js): no colliders, nothing above the shin inside the playfield; and the ground decals it shares a mesh with
  const dress = makeDress(props, gk); dressZones(dress, gk, { WIN_X, HOLE_X }); dress.finish(); gk.finish(); const scraps = makeScraps(scene);   // loose newsprint that lifts when the hero runs by (scraps.js)

  // ---- things you buy with the use key. interactables: [kind, x, z, id, price, 0] for the sim; shop: what to draw glows for.
  // Everything stands on the north wall facing the camera, in front of a shop door or shutter (between the window panes the dead break out of).
  const interactables = [], shop = [], machines = [], stations = [], live = group(scene);   // live: the parts of the machines that change with their power (not batched, see items.js machine())
  function machine(name, color, x, z, rot, id, ic, sub, o = {}) {
    const g = makeMachine(props, name, color, ic, sub, { ...o, live }); put(g, x, z, rot); const L = g.userData.live; put(L.g, x, z, rot); const k = o.big || 1;
    col(x, z, .88 * k, .56 * k, rot); const px = x + Math.sin(rot) * 1.5, pz = z + Math.cos(rot) * 1.5;
    interactables.push([o.kind || 1, px, pz, id, o.price || 0, 0]); const sh = { x: px, z: pz, mx: x, mz: z, color, y: 1.9 * k, kind: o.kind || 1 }; shop.push(sh); machines.push(g);
    const sid = (o.kind || 1) === 3 ? 4 : id; stations[sid] = { id: sid, name, color, x, z, rot, k, px, pz, g, live: L, shop: sh, base: color }; return g;   // station ids: 0 fire rate, 1 juggernog, 2 stamina up, 3 quick reload, 4 pack-a-punch (5, the workbench, is in basefx.js)
  }
  machine('JUGGERNOG', '#e0302e', -17.6, -10.4, 0, 1, 'heart', 'MORE HEALTH');
  machine('STAMINA UP', '#3ab45a', -15.2, -10.4, 0, 2, 'bolt', 'RUN FASTER');
  machine('FIRE RATE', '#ffb020', 18.4, -10.4, 0, 0, 'fire', 'SHOOT FASTER');
  machine('QUICK RELOAD', '#3a86f0', 32.65, -10.4, 0, 3, 'mag', 'FAST HANDS');
  machine('PACK-A-PUNCH', '#8a4aff', 39.6, -10.25, 0, 0, 'pap', 'UPGRADE YOUR GUN', { kind: 3, big: 1.35, pap: true });
  function wallGun(gunName, label, id, price, x, z, rot) {
    const g = wallBoard(props, gunName, label, price); put(g, x, z, rot); const px = x + Math.sin(rot) * 1.5, pz = z + Math.cos(rot) * 1.5;
    interactables.push([2, px, pz, id, price, 0]); shop.push({ x: px, z: pz, mx: x, mz: z, color: '#ffe8a0', y: 2.2, kind: 2 }); return g;
  }
  wallGun('smg', 'SMG', 1, 500, -9.35, -10.88, 0);
  wallGun('shotgun', 'SHOTGUN', 3, 900, 4.65, -10.88, 0);
  wallGun('revolver', 'REVOLVER', 6, 1200, 11.65, -10.88, 0);
  wallGun('rifle', 'RIFLE', 2, 1500, 25.65, -10.88, 0);
  wallGun('raygun', 'RAY GUN', 7, 3500, 95.65, -10.88, 0);   // in the last-stand arena of zone 6

  // ---- where the dead break in: broken-glass overlays on the shop windows (hidden until used), shard decals under them, and manholes
  const brokenT = [0, 1].map((v) => tex(128, 112, (g) => {
    g.clearRect(0, 0, 128, 112); let S = 11 + v * 7; const R = () => { S = (S * 16807) % 2147483647; return S / 2147483647; };
    g.fillStyle = 'rgba(8,4,14,.94)'; g.beginPath(); const pts = []; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, r = .62 + R() * .34; pts.push([64 + Math.cos(a) * 58 * r, 56 + Math.sin(a) * 50 * r]); } pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();   // the hole
    g.fillStyle = 'rgba(255,170,90,.18)'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(64 + (x - 64) * .7, 56 + (y - 56) * .7) : g.moveTo(64 + (x - 64) * .7, 56 + (y - 56) * .7)); g.closePath(); g.fill();   // warm room light
    for (let i = 0; i < 16; i++) { const a = R() * 6.2832, r0 = 34 + R() * 20, L = 10 + R() * 14, x = 64 + Math.cos(a) * r0 * 1.0, y = 56 + Math.sin(a) * r0 * .86; g.fillStyle = i % 3 ? 'rgba(170,215,240,.6)' : 'rgba(236,246,255,.78)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a + .3) * L, y + Math.sin(a + .3) * L * .86); g.lineTo(x + Math.cos(a - .35) * L * .5, y + Math.sin(a - .35) * L * .4); g.closePath(); g.fill(); }   // glass teeth around the edge
    g.strokeStyle = 'rgba(210,235,250,.55)'; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const a = R() * 6.2832; g.beginPath(); g.moveTo(64 + Math.cos(a) * 40, 56 + Math.sin(a) * 36); g.lineTo(64 + Math.cos(a) * 62, 56 + Math.sin(a) * 54); g.stroke(); }
  }, { cap: 128 }));
  const shardT = tex(128, 64, (g) => { g.clearRect(0, 0, 128, 64); let S = 99; const R = () => { S = (S * 16807) % 2147483647; return S / 2147483647; }; for (let i = 0; i < 70; i++) { const x = 8 + R() * 112, y = 6 + R() * 52, L = 2 + R() * 5; g.fillStyle = R() < .4 ? 'rgba(236,246,255,.85)' : 'rgba(150,200,232,.7)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + R() * 3); g.lineTo(x + R() * 3, y + L); g.closePath(); g.fill(); } }, { cap: 128 });
  const windows = [];
  const paneQuad = (x, z, face) => { const b = new Build().ink('#ffffff'); face === 'n' ? b.quad([x - 1.2, .41, z], [x + 1.2, .41, z], [x + 1.2, 2.57, z], [x - 1.2, 2.57, z]) : b.quad([x, .41, z + 1.2], [x, .41, z - 1.2], [x, 2.57, z - 1.2], [x, 2.57, z + 1.2]); return b; };
  const mkWin = (x, z, face, i) => {
    const m = paneQuad(x, face === 'n' ? -10.94 : -19.94, face).mesh(mat({ map: brokenT[i % 2], alpha: 'blend', glow: .55 }), scene);
    if (face === 'w') { m.geometry.dispose(); m.geometry = paneQuad(-19.94, z, 'w').geo(); }
    m.visible = false; m.renderOrder = 3; const sh = decal(stage, shardT, face === 'n' ? x : -19.0, face === 'n' ? -10.1 : z, face === 'n' ? 3.2 : 1.6, face === 'n' ? 1.6 : 3.2, 0, { glow: .5, opacity: 1, y: .045 }); sh.visible = false;
    windows.push({ face, x: face === 'n' ? x : -19.0, z: face === 'n' ? -10.4 : z, pane: m, shards: sh });
  };
  WIN_X.forEach((x, i) => mkWin(x, 0, 'n', i)); WEST_Z.forEach((z, i) => mkWin(0, z, 'w', i + 1));
  const coverT = tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#3a3846'; g.beginPath(); g.arc(32, 32, 30, 0, 6.3); g.fill(); g.fillStyle = '#8a8898'; g.beginPath(); g.arc(32, 32, 27, 0, 6.3); g.fill(); g.strokeStyle = '#55536a'; g.lineWidth = 2.5; for (const r of [22, 14]) { g.beginPath(); g.arc(32, 32, r, 0, 6.3); g.stroke(); } for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; g.beginPath(); g.moveTo(32 + Math.cos(a) * 6, 32 + Math.sin(a) * 6); g.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26); g.stroke(); } g.fillStyle = '#b8b6c8'; g.beginPath(); g.arc(32, 32, 7, 0, 6.3); g.fill(); words(g, 'INK', 32, 32, 8, '#3a3848'); g.strokeStyle = '#25232e'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 30, 0, 6.3); g.stroke(); speckle(g, 0, 0, 64, 64, 80, .25, .12, 1); }, { cap: 64 });
  const holeT = tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); const q = g.createRadialGradient(32, 32, 6, 32, 32, 30); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(.8, 'rgba(6,4,10,.95)'); q.addColorStop(1, 'rgba(6,4,10,0)'); g.fillStyle = q; g.beginPath(); g.arc(32, 32, 30, 0, 6.3); g.fill(); g.strokeStyle = '#6a6878'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 26, 0, 6.3); g.stroke(); }, { cap: 64 });
  const holes = HOLE_X.map((x) => { const cover = decal(stage, coverT, x, 7.4, 1.5, 1.5, rnd() * 6, { glow: .1, y: .035 }), hole = decal(stage, holeT, x, 7.4, 1.9, 1.9, 0, { glow: .05, y: .036 }); hole.visible = false; return { x, z: 7.4, cover, hole }; });
  // ---- zones 5 and 6 (web/src/zones.js): their props are solid too, the same list the sim tests walk
  colliders.push(...zoneColliders());
  const zones = buildZones(stage, { scene, LAMPS, city, SH, decal });
  return { scene, LAMPS, SH, shut, props, wreck, cop, colliders, interactables, shop, machines, stations, live, windows, holes, zones, scraps, assets: { crateT: woodT(), asphalt, concrete }, ZONE };
}

// soft round contact shadows under things, instanced
export function blobShadows(stage, max = 80) {
  const t = tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); const q = g.createRadialGradient(32, 32, 2, 32, 32, 30); q.addColorStop(0, 'rgba(4,2,12,.85)'); q.addColorStop(.6, 'rgba(4,2,12,.45)'); q.addColorStop(1, 'rgba(4,2,12,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, { mip: false });
  const im = new THREE.InstancedMesh(decalGeo(1, 1), mat({ map: t, alpha: 'blend', opacity: 1 }), max); im.frustumCulled = false; im.count = 0; im.renderOrder = 3; stage.scene.add(im); stage.dry.push(im);
  let n = 0; const stats = { wanted: 0, dropped: 0 }; return { stats, used: () => n, reset() { n = 0; im.count = 0; }, body(x, z, rot, len, wid) { stats.wanted++; if (n >= max) { stats.dropped++; return; } im.setMatrixAt(n++, _m4.compose(_v.set(x, .04, z), _q.setFromEuler(_e.set(0, rot, 0)), _s.set(wid, 1, len))); im.count = n; im.instanceMatrix.needsUpdate = true; }, add(x, z, r = .8) { stats.wanted++; if (n >= max) { stats.dropped++; return; } im.setMatrixAt(n++, _m4.compose(_v.set(x, .04, z), _q.identity(), _s.set(r * 2, 1, r * 2))); im.count = n; im.instanceMatrix.needsUpdate = true; } };
}
