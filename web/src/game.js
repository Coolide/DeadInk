// Dead Ink: the browser shell. Blood (wasm) owns the simulation and all sound; this file draws what Blood says and feeds it input.
import { THREE, V3, Stage, Sprites, Build, mat, tex, words, css, group, mood, lampsNear, flashLight, lampGlow, lerp, clamp } from '../kit/ps2.js';
import { buildWorld, bloodField, coinField, blobShadows, decal } from './world.js';
import { makeHero, equip, poseShoot, poseRun, makeZombie, poseZombie, makeGun } from './actors.js';
import { loadBlood } from './sim.js';
import { Sound } from './audio.js';
import { H, ZB, ZN, ZS, BB, BN, BS, PB, PN, PS, EB, ES, EV, GUN_NAMES } from './layout.js';

const $ = (id) => document.getElementById(id), root = $('root'), hud = $('hud');
const rr = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
// The 3D view renders at the real pixel size of the screen (capped), with 4x multisampling. `?q=1` pins the quality, `?q=0.75` renders smaller.
const QP = new URLSearchParams(location.search), LOCKQ = QP.has('q') ? clamp(+QP.get('q') || 1, .4, 1) : 0; let qual = LOCKQ || 1, stage = null, uiScale = 1;
const MAXW = +QP.get('maxw') || 2048;
function sizeStage() {
  const k = Math.min(innerWidth / 1600, innerHeight / 900); root.style.transform = `scale(${k})`; uiScale = k;
  if (!stage) return; const dpr = Math.min(devicePixelRatio || 1, 2), W = clamp(Math.round(1600 * k * dpr), 800, MAXW), H = Math.round(W * 9 / 16), w = Math.round(W * qual), h = Math.round(w * 9 / 16);
  stage.resize(W, H, w, h); window.__res = [W, H, w, h];
}
root.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`;
await Promise.all([document.fonts.load('400 40px "Archivo Black"'), document.fonts.load('500 40px Newsreader'), document.fonts.load('400 16px Poppins'), document.fonts.load('500 16px Poppins')]);

// ---------------------------------------------------------------- Blood + stage + world
const blood = await loadBlood('./wasm/deadink.wasm'); blood.init(1);
const sound = new Sound(blood);
stage = new Stage($('c'), { W: 1600, H: 900, w: 1600, h: 900, bw: 640, samples: 4, comb: 0, grain: .012, look: { ghost: .08, glow: .30 } }); sizeStage(); addEventListener('resize', sizeStage);
mood({ fogRange: [30, 100] });
const world = buildWorld(stage), scene = stage.scene, LAMPS = world.LAMPS;
const bloodDecals = bloodField(stage, 130), shadows = blobShadows(stage, 170), air = new Sprites(3600, scene), coinMesh = coinField(scene, 160).mesh;
const hero = makeHero(scene); let heroGun = '';
const aimPlane = new THREE.Plane(new V3(0, 1, 0), -1.0), ray = new THREE.Raycaster(), _hit = new V3();

// ---------------------------------------------------------------- zombie, pickup and corpse pools
const KINDS = ['shambler', 'runner', 'brute', 'pressman'], pool = { shambler: [], runner: [], brute: [], pressman: [] }; let variant = 0;
const takeZ = (kind) => { const z = pool[kind].pop() || makeZombie(kind, scene, variant++); z.g.visible = true; return z; };
const freeZ = (z) => { z.g.visible = false; z.g.rotation.set(0, 0, 0); z.g.scale.set(1, 1, 1); z.g.position.y = 0; pool[z.kind].push(z); };
for (const [k, n] of [['shambler', 22], ['runner', 10], ['brute', 5], ['pressman', 1]]) for (let i = 0; i < n; i++) freeZ(makeZombie(k, scene, variant++));
const slotZ = new Array(ZN).fill(null), bornZ = new Float32Array(ZN), yawZ = new Float32Array(ZN), corpses = [];
const PK = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, slotP = new Array(PN).fill(null), pickups = group(scene);
function makePickup(kind) {
  const g = group(pickups, 0, 0, 0), inner = group(g);
  if (kind === 1) new Build().ink('#3a8a4a').box(.9, .55, .6, 0, 0, 0).ink('#d8f0c8').box(.7, .1, .62, 0, .1, 0).ink('#ffd23a').box(.26, .16, .64, 0, 0, 0).mesh(mat({ glow: .35, env: .3 }), inner);
  else if (kind === 2) new Build().ink('#ffffff').box(.82, .56, .5, 0, 0, 0).ink('#e02a38').box(.24, .46, .52, 0, 0, 0).box(.62, .17, .52, 0, 0, 0).mesh(mat({ glow: .55 }), inner);
  else if (kind === 3) { new Build().ink('#ff2a3c').ball(.42, .42, .42, 12, 8).mesh(mat({ glow: 1.1, env: .6 }), inner); new Build().ink('#fff4d0').ball(.62, .12, .62, 14, 4).mesh(mat({ glow: .9 }), inner); }
  else { const gun = makeGun(GUN_NAMES[kind - 1], inner); gun.scale.setScalar(1.7); gun.position.z = -.1; new Build().ink('#2a2638').box(1.4, .08, 1.4, 0, -.25, 0).ink('#ffd23a').box(1.5, .04, 1.5, 0, -.3, 0).mesh(mat({ glow: .5 }), inner); }
  g.userData.inner = inner; g.userData.kind = kind; g.visible = false; return g;
}
const takeP = (kind) => { const g = PK[kind].pop() || makePickup(kind); g.visible = true; return g; };
const freeP = (g) => { g.visible = false; PK[g.userData.kind].push(g); };

// ---------------------------------------------------------------- gates: roadblocks across the street, the shutter, price pads
function roadblock(x) {
  const g = group(scene, x, 0, 0), b = new Build();
  for (let r = 0; r < 2; r++) for (let i = 0; i < 11; i++) { const z = -10.6 + i * 2.1 + r * .5; b.ink(i % 2 ? '#8a8498' : '#6e6a82').box(.9, .9, 2.0, 0, .45 + r * .9, z).ink((i + r) % 2 ? '#e8b82a' : '#2a2630').box(.94, .1, 2.04, 0, .92 + r * .9, z); }
  for (let i = 0; i < 4; i++) b.ink('#3a3a4a').box(.2, 3.4, .2, 0, 1.7, -9 + i * 6).ink('#ff3a3a').box(.3, .3, .3, 0, 3.5, -9 + i * 6);
  b.mesh(mat({ env: .2 }), g, { lamps: LAMPS }); return g;
}
const blocks = [roadblock(-2.0), null, roadblock(36.0)], blockOpen = [0, 0, 0]; let shutOpen = 0;
function padTex(label, col, sub) {
  return tex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); const q = g.createRadialGradient(128, 128, 20, 128, 128, 126); q.addColorStop(0, css(col, 1, .0)); q.addColorStop(.62, css(col, 1, .18)); q.addColorStop(.86, css(col, 1, .85)); q.addColorStop(1, css(col, 1, 0)); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = css(col, 1.1, .95); g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 96, 0, 6.3); g.stroke(); g.lineWidth = 3; g.setLineDash([10, 9]); g.beginPath(); g.arc(128, 128, 78, 0, 6.3); g.stroke(); g.setLineDash([]);
    words(g, label, 128, 122, 74, '#fff6dc', { glow: css(col), max: 130 }); if (sub) words(g, sub, 128, 176, 22, css(col, 1.25), { max: 120 }); });
}
const gateX = [-2.0, 20.6, 36.0], padX = [-4.6, 17.7, 33.6], gatePads = [];
function makePads(x, z, label, sub, size) { const mk = (c) => decal(stage, padTex(label, c, sub), x, z, size, size, 0, { glow: 1, opacity: 1 }); const r = mk('#98a0c8'), gr = mk('#ffd800'); const show = (m, on) => { m.position.y = on ? .03 : -60; }; return { r, g: gr, set(open, afford) { show(r, !open && !afford); show(gr, !open && afford); } }; }
const fmt = (n) => Math.floor(n).toLocaleString('en');
const f0 = blood.view();
for (let k = 0; k < 3; k++) gatePads.push(makePads(padX[k], 0, fmt(f0[H.PRICE0 + k]), 'ZONE ' + (k + 2), 5.6));
let bench = { level: 0, pads: null, gun: null };
function setBench(level, f) {
  if (bench.level === level) return; bench.level = level; if (bench.pads) { scene.remove(bench.pads.r); scene.remove(bench.pads.g); bench.pads = null; } if (bench.gun) { scene.remove(bench.gun); bench.gun = null; }
  if (level >= 3) { bench.pads = null; return; }
  bench.pads = makePads(f[H.UPX], f[H.UPZ], fmt(f[H.GUNUP0 + level - 1]), GUN_NAMES[level].toUpperCase(), 4.4);
  const g = group(scene, f[H.UPX], 1.5, f[H.UPZ]), inner = group(g); const gun = makeGun(GUN_NAMES[level], inner); gun.scale.setScalar(2.1); gun.position.z = -.3; g.userData.inner = inner; bench.gun = g;
}

// ---------------------------------------------------------------- particles
const NP = 2400, P = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), life: new Float32Array(NP), max: new Float32Array(NP),
  size: new Float32Array(NP), r: new Float32Array(NP), g: new Float32Array(NP), b: new Float32Array(NP), grav: new Float32Array(NP), land: new Float32Array(NP), kind: new Uint8Array(NP), add: new Uint8Array(NP), i: 0 };
function emit(kind, x, y, z, vx, vy, vz, life, size, r, g, b, add = 0, grav = 14, land = 0) { const i = P.i = (P.i + 1) % NP; P.kind[i] = kind; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.life[i] = P.max[i] = life; P.size[i] = size; P.r[i] = r; P.g[i] = g; P.b[i] = b; P.add[i] = add; P.grav[i] = grav; P.land[i] = land; }
function updateParticles(dt) {
  for (let i = 0; i < NP; i++) if (P.life[i] > 0) {
    P.life[i] -= dt; P.vy[i] -= P.grav[i] * dt; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
    if (P.grav[i] > 0 && P.y[i] < .06) { if (P.land[i] > 0) bloodDecals.add(P.x[i], P.z[i], P.land[i], rr(0, TAU), rr(.55, 1)); P.life[i] = 0; }
    if (P.kind[i] === 0) { P.vx[i] *= 1 - dt * 2.4; P.vz[i] *= 1 - dt * 2.4; }
  }
}
function drawParticles() {
  for (let i = 0; i < NP; i++) if (P.life[i] > 0) { const k = P.life[i] / P.max[i], a = Math.min(1, k * 1.6), k3 = P.kind[i];
    if (k3 === 3) air.put(3, P.x[i], P.y[i], P.z[i], P.size[i], P.r[i], P.g[i], P.b[i], a, { add: P.add[i], vel: [P.vx[i] * .035, P.vy[i] * .035, P.vz[i] * .035] });
    else air.put(k3, P.x[i], P.y[i], P.z[i], P.size[i] * (k3 === 0 ? 1.6 - k * .7 : 1), P.r[i], P.g[i], P.b[i], a * (k3 === 0 ? .85 : 1), { add: P.add[i] }); }
}
function spray(x, z, dx, dz, n, spd, y = 1.1) { for (let i = 0; i < n; i++) { const a = rr(-.75, .75), c = Math.cos(a), s = Math.sin(a), v = spd * rr(.35, 1.15); emit(3, x, y + rr(-.4, .5), z, (dx * c - dz * s) * v, rr(.5, 5), (dx * s + dz * c) * v, rr(.4, .9), rr(.05, .11), rr(.7, .95), .03, .05, 0, 17, Math.random() < .4 ? rr(.3, .75) : 0); } }
function mist(x, z, n, size = .7) { for (let i = 0; i < n; i++) emit(0, x + rr(-.3, .3), rr(.5, 1.5), z + rr(-.3, .3), rr(-1.2, 1.2), rr(.4, 1.6), rr(-1.2, 1.2), rr(.35, .6), size * rr(.6, 1.1), .5, .03, .06, 0, -1.5); }
function chunks(x, z, dx, dz, n) { for (let i = 0; i < n; i++) emit(0, x, rr(.6, 1.4), z, dx * rr(1, 7) + rr(-3, 3), rr(2, 8), dz * rr(1, 7) + rr(-3, 3), rr(.7, 1.1), rr(.16, .3), .42, .02, .05, 0, 20, rr(.8, 1.7)); }

// ---------------------------------------------------------------- HUD: Vox paper cards while you play, Dan Koe hairlines in the menus
hud.innerHTML = `
 <div id="gh" style="inset:0"><div id="rage"></div><div id="vig"></div>
 <svg id="aim" viewBox="0 0 1600 900"><line id="aimline" x1="0" y1="0" x2="0" y2="0" stroke="#fff" stroke-opacity=".38" stroke-width="1.5" stroke-dasharray="2 9" stroke-linecap="round"/></svg>
 <canvas id="radar" width="440" height="440" style="left:34px;top:34px;width:220px;height:220px"></canvas>
 <div class="paper" id="wavecard" style="left:50%;top:22px;margin-left:-125px;width:250px;padding:10px 0 12px;text-align:center;transform:rotate(-1.2deg)"><div class="sf" style="font-size:46px"><span>Wave </span><span class="hl" id="waveNum">1</span></div><div class="lab" id="waveLeft" style="margin-top:9px;font-size:14px"></div></div>
 <div id="bossbar" style="left:50%;top:132px;margin-left:-270px;width:540px;display:none"><div class="dk m" style="text-align:center;font-size:17px;margin-bottom:7px;letter-spacing:.02em">the pressman</div><div class="track"><i id="bossfill" class="yarn" style="width:100%"></i></div></div>
 <div class="paper" style="right:34px;top:30px;width:290px;padding:12px 18px 14px;transform:rotate(.9deg)">
   <div style="display:flex;justify-content:space-between;align-items:baseline"><span class="lab">score</span><span class="lab" id="hi">best 0</span></div>
   <div class="sf" id="score" style="font-size:60px;margin-top:4px">0</div>
   <div style="display:flex;align-items:center;gap:10px;margin-top:8px"><span class="dot y" style="width:16px;height:16px;border:2px solid var(--ink)"></span><span class="sf" id="coins" style="font-size:30px">0</span><span class="lab" style="margin-left:auto">coins</span></div></div>
 <div id="combo" class="strip" style="right:46px;top:238px;transform:rotate(-2.2deg);display:none"></div>
 <div style="left:44px;bottom:44px;width:380px"><div style="display:flex;align-items:baseline;gap:12px;margin-bottom:14px"><span class="dk dim" id="zoneN" style="font-size:14px">zone 1 / 4</span><span class="sf" id="zoneName" style="font-size:36px;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.9),0 0 3px rgba(0,0,0,.8)">The Plaza</span></div>
   <div class="dk m" style="font-size:13px;margin-bottom:7px;opacity:.78">health</div><div class="track"><i id="hp" class="yarn" style="width:100%"></i></div></div>
 <div class="paper" style="right:34px;bottom:34px;width:310px;padding:12px 18px 16px;transform:rotate(-.8deg)">
   <div style="display:flex;justify-content:space-between;align-items:center"><span class="sf" id="gunName" style="font-size:38px">Pistol</span><span class="strip" id="lvl" style="font-size:15px;padding:6px 10px 5px;box-shadow:none">lv 1</span></div>
   <div style="margin-top:6px;display:flex;align-items:baseline;height:76px"><span class="sf" id="ammo" style="font-size:70px">12</span><span class="lab" id="res" style="margin-left:10px;font-size:17px"></span></div>
   <div style="height:3px;background:rgba(14,14,14,.18);margin-top:10px"><i id="ammobar" style="display:block;height:100%;width:100%;background:var(--ink)"></i></div></div>
 <div id="keys" class="dk" style="left:50%;bottom:36px;transform:translateX(-50%);text-align:center;font-size:15px"><span class="kc">w</span><span class="kc">a</span><span class="kc">s</span><span class="kc">d</span> move &nbsp;·&nbsp; mouse aim &nbsp;·&nbsp; click or <span class="kc">space</span> fire &nbsp;·&nbsp; <span class="kc">f</span> auto-fire &nbsp;·&nbsp; <span class="kc">m</span> music</div>
 <div id="msg" class="strip"></div>
 <div id="banner" class="paper"></div>
 <div id="cross"></div></div>
 <div id="title" class="screen"></div><div id="over" class="screen"></div><div id="pausescr" class="screen"></div>`;
const el = Object.fromEntries(['waveNum', 'waveLeft', 'bossbar', 'bossfill', 'score', 'hi', 'coins', 'combo', 'hp', 'zoneN', 'zoneName', 'gunName', 'lvl', 'ammo', 'ammobar', 'res', 'keys', 'msg', 'banner', 'cross', 'aim', 'aimline', 'title', 'over', 'pausescr', 'vig', 'rage', 'radar', 'gh'].map((k) => [k, $(k)]));
const put = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };
const ZNAMES = ['The Plaza', 'Main Street', 'Pressworks', 'Loading Dock'], GNAMES = ['Pistol', 'SMG', 'Rifle', 'Shotgun', 'Flamethrower', 'Minigun'];
let hi = +localStorage.getItem('deadink.hi') || 0; put(el.hi, 'best ' + fmt(hi));
const hl = (s) => `<span class="hl">${s}</span>`;
function banner(title, sub = '', tone = 'y') { if (mode === 'title') return; const b = el.banner; b.className = 'paper' + (tone === 'red' ? ' red' : ''); b.innerHTML = `<div class="sf">${title}</div>` + (sub ? `<div class="sub">${sub}</div>` : ''); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
let msgLock = 0;
function say(t) { if (el.msg._t !== t) { el.msg._t = t; el.msg.textContent = t; el.msg.style.display = t ? 'inline-block' : 'none'; } }
const proj = new V3();
function project(x, y, z) { proj.set(x, y, z).project(stage.cam); return [(proj.x * .5 + .5) * 1600, (-proj.y * .5 + .5) * 900]; }
let popN = 0;
function pop(text, x, y, z, col = '#ffd23a', size = 30) { if (popN > 26 || mode === 'title') return; const [px, py] = project(x, y, z); const d = document.createElement('div'), yellow = col === '#ffd23a' || col === '#ff9a3a'; d.className = 'pop' + (yellow ? '' : ' w'); d.style.cssText = `left:${px}px;top:${py}px;font-size:${Math.round(size * .78)}px`; d.textContent = text; popN++; hud.appendChild(d); d.addEventListener('animationend', () => { d.remove(); popN--; }); }
let crossT = 0; const crossFx = (k) => { el.cross.className = k; crossT = k === 'kill' ? .18 : .09; };

// Dan Koe title: one dot grows into a hairline tree that splits in two at every step, the tips light up, and one red thread follows a single route.
const TREE = (() => {
  let sd = 5; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }, br = [], DEPTH = 9, RX = 800, RY = 484;
  (function grow(x, y, a, len, d, parent) { const x1 = x + Math.sin(a) * len, y1 = y - Math.cos(a) * len, id = br.length; br.push({ x, y, x1, y1, d, parent }); if (d < DEPTH - 1) for (const s of [-1, 1]) grow(x1, y1, a + s * (.27 + rnd() * .2), len * (.79 + rnd() * .05), d + 1, id); })(RX, RY, 0, 84, 0, -1);
  const tips = br.filter((b) => b.d === DEPTH - 1), path = []; for (let id = br.indexOf(tips[Math.floor(tips.length * .64)]); id >= 0; id = br[id].parent) path.unshift(id);
  return { br, tips, path, DEPTH, RX, RY };
})();
function drawTree(t) {
  const c = $('tree'); if (!c) return; const g = c.getContext('2d'), { br, tips, path, DEPTH, RX, RY } = TREE, lt = t * 2.1; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 1600, 900); g.lineCap = 'round';
  g.strokeStyle = 'rgba(245,245,245,.92)'; g.lineWidth = 1; g.beginPath(); for (const b of br) { const u = clamp(lt - b.d, 0, 1); if (u > 0) { g.moveTo(b.x, b.y); g.lineTo(b.x + (b.x1 - b.x) * u, b.y + (b.y1 - b.y) * u); } } g.stroke();
  g.strokeStyle = '#e0261c'; g.lineWidth = 2; g.beginPath(); for (const id of path) { const b = br[id], u = clamp(lt - b.d - 1.4, 0, 1); if (u > 0) { g.moveTo(b.x, b.y); g.lineTo(b.x + (b.x1 - b.x) * u, b.y + (b.y1 - b.y) * u); } } g.stroke();
  const lit = clamp(lt - DEPTH, 0, 1); g.fillStyle = '#fff'; if (lit > 0) for (let i = 0; i < tips.length; i++) { const b = tips[i]; g.globalAlpha = lit * (.55 + .45 * Math.sin(t * 2.2 + i * 1.7)); g.beginPath(); g.arc(b.x1, b.y1, 2.1, 0, TAU); g.fill(); } g.globalAlpha = 1;
  const q = (t - DEPTH / 2.1 - .6) / 4.2; if (q > 0) { const p = q % 1; g.strokeStyle = `rgba(255,255,255,${(1 - p) * .55})`; g.lineWidth = 1; g.beginPath(); g.arc(RX, RY, 14 + p * 330, 0, TAU); g.stroke(); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(RX, RY, 4.5, 0, TAU); g.fill();
}
el.title.innerHTML = `<div style="inset:0;background:rgba(0,0,0,.91)"></div>
 <canvas id="tree" width="3200" height="1800" style="left:0;top:0;width:1600px;height:900px"></canvas>
 <div class="paper" style="left:50%;top:528px;margin-left:-330px;width:660px;padding:18px 0 26px;text-align:center;transform:rotate(-1.6deg)"><div class="sf" style="font-size:118px;letter-spacing:-.03em">Dead ${hl('Ink')}</div></div>
 <div class="dk" style="left:0;width:1600px;top:722px;text-align:center;font-size:20px;opacity:.68">night shift at the printworks.</div>
 <div class="dk m blink" style="left:0;width:1600px;top:772px;text-align:center;font-size:26px"><span class="dot y" style="vertical-align:1px;margin-right:12px"></span>click to start</div>
 <div class="dk" style="left:0;width:1600px;bottom:34px;text-align:center;font-size:15px;opacity:.92"><span class="kc">w</span><span class="kc">a</span><span class="kc">s</span><span class="kc">d</span> move &nbsp;·&nbsp; mouse or touchpad aim &nbsp;·&nbsp; click or <span class="kc">space</span> fire &nbsp;·&nbsp; <span class="kc">f</span> auto-fire &nbsp;·&nbsp; <span class="kc">m</span> music &nbsp;·&nbsp; <span class="kc">esc</span> pause</div>
 <div class="dk" id="titlehi" style="right:44px;top:36px;font-size:16px;opacity:.7"></div>`;
// ---------------------------------------------------------------- input
const keys = {}, mouse = { x: 800, y: 450, down: false, moved: false }; let autoFire = false, mode = 'title';
const MK = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', Space: 'fire' };
addEventListener('keydown', (e) => {
  if (MK[e.code]) { keys[MK[e.code]] = true; e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'Enter') { if (mode === 'title') startGame(); else if (mode === 'over' && overReady) startGame(); else if (mode === 'pause') setPause(false); }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') setPause(true); else if (mode === 'pause') setPause(false); }
  if (e.code === 'KeyF' && mode === 'play') { autoFire = !autoFire; msgLock = performance.now() + 1100; say(autoFire ? 'auto-fire on' : 'auto-fire off'); }
  if (e.code === 'KeyM') { const on = sound.toggleMusic(); if (mode === 'play') { msgLock = performance.now() + 1100; say(on ? 'music on' : 'music off'); } }
});
addEventListener('keyup', (e) => { if (MK[e.code]) keys[MK[e.code]] = false; });
const toRoot = (e) => { const r = root.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width * 1600; mouse.y = (e.clientY - r.top) / r.height * 900; mouse.moved = true; el.cross.style.left = mouse.x + 'px'; el.cross.style.top = mouse.y + 'px'; };
addEventListener('pointermove', toRoot);
addEventListener('pointerdown', (e) => { toRoot(e); if (e.button === 0) { mouse.down = true; if (mode === 'title') startGame(); else if (mode === 'over' && overReady) startGame(); else if (mode === 'pause') setPause(false); } });
addEventListener('pointerup', () => { mouse.down = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { mouse.down = false; for (const k in keys) keys[k] = false; if (mode === 'play') setPause(true); });
const showGame = (on) => { el.gh.style.display = on ? 'block' : 'none'; };
showGame(false);
function setPause(p) { if (p && mode !== 'play') return; mode = p ? 'pause' : 'play'; el.pausescr.classList.toggle('on', p); el.cross.style.display = p ? 'none' : 'block'; root.style.cursor = p ? 'default' : 'none'; sound.pause(p); lastTs = performance.now(); }
el.pausescr.innerHTML = `<div style="inset:0;background:rgba(0,0,0,.78)"></div><div class="dk" style="left:0;width:1600px;top:350px;text-align:center;font-size:68px;letter-spacing:-.02em">paused.</div><div class="dk m" style="left:0;width:1600px;top:462px;text-align:center;font-size:22px"><span class="dot y" style="vertical-align:1px;margin-right:12px"></span>click or press <span class="kc">esc</span> to continue</div>
 <div class="dk" style="left:0;width:1600px;top:536px;text-align:center;font-size:15px;opacity:.7"><span class="kc">w</span><span class="kc">a</span><span class="kc">s</span><span class="kc">d</span> move &nbsp;·&nbsp; mouse aim &nbsp;·&nbsp; click fire &nbsp;·&nbsp; <span class="kc">f</span> auto-fire &nbsp;·&nbsp; <span class="kc">m</span> music</div>`;
el.pausescr.style.position = 'absolute';

// ---------------------------------------------------------------- game flow
let overReady = false, overAt = 0, shake = 0, freeze = 0, muzzleT = 0, hurtFx = 0, killFlash = 0, killX = 0, killZ = 0, boomT = 0, boomX = 0, boomZ = 0, boomCol = [1, .9, .4], clockT = 0, lastTs = performance.now(), acc = 0;
let coinChain = 0, coinChainT = 0, coinAcc = 0, coinPopT = 0, camX = -12, camZ = 0, rageOn = false, bossOn = false, fovK = 0, lastGroan = 0, lastHeart = 0, hint = 0;
function resetWorld() {
  for (const z of corpses) freeZ(z.z); corpses.length = 0; for (let i = 0; i < ZN; i++) if (slotZ[i]) { freeZ(slotZ[i]); slotZ[i] = null; }
  for (let i = 0; i < PN; i++) if (slotP[i]) { freeP(slotP[i]); slotP[i] = null; }
  P.life.fill(0); bloodDecals.clear(); blockOpen.fill(0); shutOpen = 0; for (const b of blocks) if (b) { b.visible = true; b.position.y = 0; } world.shut.position.y = 0;
  shake = freeze = muzzleT = hurtFx = killFlash = boomT = 0; rageOn = bossOn = false; camX = -12; camZ = 0; hint = 0; overReady = false; el.keys.style.display = 'block';
}
let starting = false;
async function startGame() {
  if ((mode !== 'title' && mode !== 'over') || starting) return; starting = true;
  try { await sound.start(); } catch (e) { console.warn('audio unavailable', e); } starting = false; if (mode !== 'title' && mode !== 'over') return; resetWorld(); blood.init((Math.random() * 1e9) | 0); mode = 'play'; acc = 0; lastTs = performance.now();
  showGame(true); el.title.classList.remove('on'); el.over.classList.remove('on'); el.cross.style.display = 'block'; root.style.cursor = 'none'; sound.music(true, 1);
}
function gameOver(score) {
  mode = 'over'; overAt = clockT; overReady = false; sound.music(false); el.cross.style.display = 'none'; root.style.cursor = 'default';
  const f = blood.view(), newHi = score > hi; if (newHi) { hi = score; localStorage.setItem('deadink.hi', hi); put(el.hi, 'best ' + fmt(hi)); }
  el.over.innerHTML = `<div style="inset:0;background:rgba(0,0,0,.88)"></div>
   <div class="dk" style="left:0;width:1600px;top:222px;text-align:center;font-size:24px;opacity:.75">you died.</div>
   <div class="paper" style="left:50%;top:282px;margin-left:-400px;width:800px;padding:26px 0 30px;text-align:center;transform:rotate(-1.2deg)"><div class="sf" style="font-size:84px;white-space:nowrap">You reached ${hl('Wave ' + f[H.WAVE])}</div></div>
   <div class="dk" style="left:0;width:1600px;top:520px;text-align:center;font-size:26px">${fmt(score)} points &nbsp;·&nbsp; ${fmt(f[H.KILLS])} kills</div>
   ${newHi ? '<div style="left:50%;top:572px;margin-left:-86px;transform:rotate(-2deg)" class="strip">new best</div>' : `<div class="dk dim" style="left:0;width:1600px;top:572px;text-align:center;font-size:17px">best ${fmt(hi)}</div>`}
   <div class="dk m blink" id="retry" style="left:0;width:1600px;top:690px;text-align:center;font-size:26px;visibility:hidden"><span class="dot y" style="vertical-align:1px;margin-right:12px"></span>click to try again</div>`;
  el.over.style.position = 'absolute'; el.over.classList.add('on');
}
function nearestZombie(f) { let best = 1e9, bx = 0, bz = 0; for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o]) { const d = (f[o + 2] - f[H.PX]) ** 2 + (f[o + 3] - f[H.PZ]) ** 2; if (d < best) { best = d; bx = f[o + 2]; bz = f[o + 3]; } } } return best < 1e9 ? [bx, bz] : null; }

// ---------------------------------------------------------------- events from Blood
function handleEvents(f) {
  const n = f[H.EVN] | 0, px = f[H.PX], pz = f[H.PZ]; f[H.EVN] = 0;
  const pan = (x) => clamp((x - camX) / 16, -1, 1);
  for (let i = 0; i < n; i++) {
    const o = EB + i * ES, t = f[o], x = f[o + 1], z = f[o + 2], a = f[o + 3], b = f[o + 4], c = f[o + 5];
    if (t === EV.SHOT) {
      const g = a | 0, face = b, fx = Math.sin(face), fz = Math.cos(face); muzzleT = g === 4 ? .12 : .07; shake += [.07, .06, .12, .42, .03, .07][g];
      sound.play(GUN_NAMES[g] === 'flamer' ? 'flame' : GUN_NAMES[g], { pan: 0 });
      if (g !== 3 && g !== 4) emit(3, px + fx * .5, 1.2, pz + fz * .5, fz * rr(2, 3.6) + fx * -.6, rr(3, 5.5), -fx * rr(2, 3.6) - fz * .6, .8, .05, 1, .85, .35, 0, 24);
      if (g === 3) { for (let k = 0; k < 8; k++) emit(0, x, 1.3, z, fx * rr(2, 9) + rr(-1, 1), rr(-.2, 1), fz * rr(2, 9) + rr(-1, 1), rr(.25, .5), rr(.3, .6), .5, .45, .4, 0, -.5); }
    } else if (t === EV.HIT) {
      const kind = a | 0; spray(x, z, b, c, kind >= 2 ? 3 : 5, 6, 1.1); mist(x, z, 1, .45); sound.play('hit', { pan: pan(x), gain: kind === 3 ? 1.2 : 1 }); crossFx('hit');
      if (Math.random() < .5) bloodDecals.add(x + b * rr(.6, 2), z + c * rr(.6, 2), rr(.5, 1.1), rr(0, TAU), rr(.6, 1));
    } else if (t === EV.KILL) {
      const kind = a | 0, big = kind >= 2; spray(x, z, b, c, big ? 46 : 30, big ? 10 : 8.5); chunks(x, z, b, c, big ? 14 : 7); mist(x, z, big ? 9 : 5, big ? 1.1 : .8);
      bloodDecals.add(x, z, rr(1.7, 2.5) * (big ? 1.6 : 1), rr(0, TAU), 1); for (let k = 0; k < (big ? 6 : 3); k++) bloodDecals.add(x + b * rr(.5, 3) + rr(-.8, .8), z + c * rr(.5, 3) + rr(-.8, .8), rr(.9, 1.9), rr(0, TAU), rr(.65, 1));
      killFlash = .16; killX = x; killZ = z; freeze = Math.max(freeze, kind === 3 ? .22 : big ? .07 : .028); shake += kind === 3 ? 1.1 : big ? .35 : .09;
      sound.play('kill', { pan: pan(x), gain: big ? 1.25 : 1, rate: big ? .8 : 1 }); crossFx('kill'); sound.play('splat', { pan: pan(x) });
      const pts = [100, 150, 600, 5000][kind] * Math.max(1, f[H.COMBO]); pop('+' + fmt(pts), x, 2.4, z, f[H.COMBO] > 3 ? '#ff9a3a' : '#ffd23a', 26 + Math.min(14, f[H.COMBO] * 2 + (big ? 8 : 0)));
    } else if (t === EV.PICKUP) {
      const kind = a | 0;
      if (kind === 0) { coinAcc += b; coinChain++; coinChainT = .45; sound.play('coin', { rate: 1 + Math.min(coinChain, 9) * .05, jitter: .01 }); }
      else { sound.play('pickup'); pop(['', 'AMMO', 'HEALTH +' + b, 'RAGE!', 'SHOTGUN!', 'FLAMETHROWER!', 'MINIGUN!'][kind], px, 3, pz, kind === 2 ? '#7aff9a' : '#ffffff', 32); boomT = .14; boomX = px; boomZ = pz; boomCol = kind === 2 ? [.4, 1.4, .6] : [1.2, 1.2, 1.4]; }
    } else if (t === EV.HURT && mode !== 'title') { hurtFx = .5; shake += .4; sound.play('hurt'); spray(px, pz, b === 0 ? 0 : (px - b) * .3, (pz - c) * .3, 8, 5, 1.2); bloodDecals.add(px + rr(-.5, .5), pz + rr(-.5, .5), rr(.8, 1.4), rr(0, TAU), .9); }
    else if (t === EV.GATE) { banner('Zone ' + hl(a | 0) + ' open', ['', '', 'the street is open', 'the dead are in the yard now', 'the loading dock'][a | 0] || ''); sound.play('gate'); shake += 1; boomT = .5; boomX = x; boomZ = 0; boomCol = [1.6, 1.2, .5]; for (let k = 0; k < 40; k++) emit(0, x + rr(-1, 1), rr(.2, 2.5), rr(-9, 9), rr(-2, 2), rr(.5, 3), rr(-2, 2), rr(.8, 1.6), rr(.9, 1.7), .55, .5, .5, 0, -.5); pop('-' + fmt(b), px, 3, pz, '#ff7a6a', 28); }
    else if (t === EV.WAVE) { const w = a | 0; banner(w % 10 === 0 ? 'Boss wave ' + hl(w) : 'Wave ' + hl(w), fmt(b) + ' of the dead', w % 10 === 0 ? 'red' : 'y'); sound.play('wave'); }
    else if (t === EV.BOSS) { sound.play('boss'); shake += .8; bossOn = true; }
    else if (t === EV.OVER) { sound.play('over'); gameOverPending = a; }
    else if (t === EV.UPGRADE) { const lv = a | 0; banner(GNAMES[lv - 1] + ' ' + hl('level ' + lv), 'bought for ' + fmt(b) + ' coins'); sound.play('upgrade'); boomT = .4; boomX = px; boomZ = pz; boomCol = [1.4, 1.3, .5]; for (let k = 0; k < 30; k++) emit(1, px + rr(-.6, .6), rr(.3, 1.5), pz + rr(-.6, .6), rr(-1.5, 1.5), rr(2, 6), rr(-1.5, 1.5), rr(.6, 1.1), rr(.14, .3), 1, .85, .4, 1, 6); }
    else if (t === EV.EMPTY) sound.play('empty'); else if (t === EV.RELOAD) sound.play('reload');
    else if (t === EV.RAGE) { sound.play('rage'); banner(hl('Rage'), 'double damage, double speed', 'red'); }
    else if (t === EV.CLEAR) { pop('WAVE CLEAR', px, 3.2, pz, '#9fe8ff', 34); }
    else if (t === EV.SPAWN) { mist(x, z, 2, .9); if (clockT - lastGroan > .7 && Math.random() < .3) { lastGroan = clockT; sound.play('groan', { pan: pan(x), gain: .8, rate: a === 2 || a === 3 ? .7 : 1 }); } }
  }
}
let gameOverPending = -1;

// ---------------------------------------------------------------- per-frame visuals
const smooth01 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const _m = new THREE.Matrix4(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _p = new V3(), _sc = new V3(1, 1, 1), _X = new V3(1, 0, 0), _Y = new V3(0, 1, 0);
function makeCorpse(zomb, x, z, kind, dx, dz, yaw) {
  poseZombie(zomb, 1.3, 2, .35); const sp = kind >= 2 ? 1.6 : rr(2.2, 4.4); corpses.push({ z: zomb, x, zz: z, vx: dx * sp, vz: dz * sp, t: 0, yaw: Math.atan2(dx, dz) + rr(-.5, .5) + Math.PI, kind, drag: 0 });
  if (corpses.length > 44) { const old = corpses.shift(); freeZ(old.z); }
}
function updateCorpses(dt) {
  for (const c of corpses) { c.t += dt; const k = smooth01(c.t / .28); c.vx *= 1 - dt * 5; c.vz *= 1 - dt * 5; c.x += c.vx * dt; c.zz += c.vz * dt; c.drag += dt;
    if (c.t < .6 && c.drag > .07) { c.drag = 0; bloodDecals.add(c.x, c.zz, rr(.5, 1), rr(0, TAU), .8); }
    c.z.g.position.set(c.x, lerp(0, c.kind >= 2 ? .3 : .16, k), c.zz); c.z.g.rotation.set(-Math.PI / 2 * k, c.yaw, 0, 'YXZ'); shadows.add(c.x, c.zz, c.kind >= 2 ? 1.3 : .8); }
}
function updateZombies(f, dt) {
  for (let i = 0; i < ZN; i++) {
    const o = ZB + i * ZS; let z = slotZ[i];
    if (f[o]) {
      const kind = KINDS[f[o + 1] | 0];
      if (!z || z.kind !== kind) { if (z) freeZ(z); z = slotZ[i] = takeZ(kind); bornZ[i] = clockT; yawZ[i] = f[o + 11]; }
      yawZ[i] += angDiff(yawZ[i], f[o + 11]) * Math.min(1, dt * 10);
      const born = smooth01((clockT - bornZ[i]) / .4), fl = f[o + 7], sc = (.4 + .6 * born) * (1 + fl * 1.1);
      z.g.position.set(f[o + 2], -(1 - born) * .6, f[o + 3]); z.g.rotation.y = yawZ[i]; z.g.scale.set(sc * (1 - fl * .8), sc, sc * (1 - fl * .8)); poseZombie(z, f[o + 8] / (kind === 'runner' ? 7.4 : 3.6), i);
      shadows.add(f[o + 2], f[o + 3], kind === 'brute' ? 1.2 : kind === 'pressman' ? 1.7 : .72);
    } else if (z) {
      const x = z.g.position.x, zz = z.g.position.z, kind = KINDS.indexOf(z.kind); let dx = Math.sin(yawZ[i]) * -1, dz = Math.cos(yawZ[i]) * -1;
      // knock direction: the kill event for this body, found by position
      for (let e = 0; e < killLog.length; e++) { const k = killLog[e]; if ((k.x - x) ** 2 + (k.z - zz) ** 2 < .6) { dx = k.dx; dz = k.dz; break; } }
      z.g.scale.set(1, 1, 1); slotZ[i] = null; makeCorpse(z, x, zz, kind, dx, dz, yawZ[i]);
    }
  }
}
let killLog = [];
function updatePickups(f, dt) {
  let nc = 0; const t = clockT;
  for (let i = 0; i < PN; i++) {
    const o = PB + i * PS; let g = slotP[i];
    if (f[o]) {
      const kind = f[o + 1] | 0, x = f[o + 2], z = f[o + 3], ph = f[o + 6];
      if (kind === 0) {
        if (g) { freeP(g); slotP[i] = null; } if (nc < 160) { const spin = ph * 1.7; _qa.setFromAxisAngle(_Y, spin); _qb.setFromAxisAngle(_X, Math.PI / 2); _qa.multiply(_qb); const big = f[o + 4] >= 50 ? 2.4 : f[o + 4] >= 15 ? 1.2 : 1; _m.compose(_p.set(x, .55 + Math.sin(ph) * .08, z), _qa, _sc.set(big, big, big)); coinMesh.setMatrixAt(nc++, _m);
          air.put(1, x, .6, z, .5 * big, 1, .8, .25, .32, { add: 1 }); }
      } else {
        if (!g) { g = slotP[i] = takeP(kind); } const life = f[o + 5]; g.visible = life > 3 || Math.floor(t * 8) % 2 === 0;
        g.position.set(x, 1.0 + Math.sin(ph) * .18, z); g.userData.inner.rotation.y = ph * .6; shadows.add(x, z, .6);
        const c = [0, [.5, 1, .6], [.5, 1, .6], [1, .2, .2], [1, .7, .3], [1, .5, .2], [1, .6, .2]][kind]; air.put(1, x, 1.2, z, 1.6, c[0], c[1], c[2], .5, { add: 1 }); air.put(1, x, 3.2, z, .35, c[0], c[1], c[2], .5, { add: 1, vel: [0, 3, 0] });
      }
    } else if (g) { freeP(g); slotP[i] = null; }
  }
  coinMesh.count = nc; coinMesh.instanceMatrix.needsUpdate = true;
}
function drawBullets(f) {
  for (let i = 0; i < BN; i++) { const o = BB + i * BS; if (!f[o]) continue; const x = f[o + 1], z = f[o + 2], vx = f[o + 3], vz = f[o + 4];
    if (f[o + 7] >= 50) { const age = 1 - f[o + 5] / .42; air.put(0, x, 1.1, z, .35 + age * 1.3, 1, .5 + .35 * (1 - age), .12, .75 * (1 - age * .8), { add: 1 }); air.put(1, x, 1.1, z, .8, 1, .6, .15, .25, { add: 1 }); }
    else { air.put(2, x, 1.25, z, .07, 1, .9, .55, .95, { add: 1, vel: [vx * .05, 0, vz * .05] }); air.put(1, x, 1.25, z, .24, 1, .75, .35, .8, { add: 1 }); } }
}
function updateGates(f, dt) {
  const zones = f[H.ZONES], target = [zones >= 2 ? 1 : 0, zones >= 3 ? 1 : 0, zones >= 4 ? 1 : 0];
  for (const k of [0, 2]) { blockOpen[k] += (target[k] - blockOpen[k]) * Math.min(1, dt * 2.2); const b = blocks[k]; b.position.y = -blockOpen[k] * 2.6; b.visible = blockOpen[k] < .98; if (target[k] && blockOpen[k] < .9 && Math.random() < .5) emit(0, gateX[k] + rr(-.6, .6), rr(.1, 1), rr(-10, 10), rr(-1, 1), rr(.3, 1.2), rr(-1, 1), rr(.6, 1), rr(.8, 1.4), .5, .48, .5, 0, -.5); }
  shutOpen += (target[1] - shutOpen) * Math.min(1, dt * 2.4); world.shut.position.y = shutOpen * 4.1; world.shut.visible = shutOpen < .97;
  for (let k = 0; k < 3; k++) { const open = zones > k + 1, afford = f[H.COINS] >= f[H.PRICE0 + k], pulse = 1 + Math.sin(clockT * 4) * .04; gatePads[k].set(zones !== k + 1, afford); gatePads[k].r.scale.set(pulse, 1, pulse); gatePads[k].g.scale.set(pulse, 1, pulse); }
  const lv = f[H.LEVEL] | 0; setBench(lv, f); if (bench.pads) { const afford = f[H.COINS] >= f[H.GUNUP0 + lv - 1], pulse = 1 + Math.sin(clockT * 4) * .05; bench.pads.set(false, afford); bench.pads.r.scale.set(pulse, 1, pulse); bench.pads.g.scale.set(pulse, 1, pulse); bench.gun.userData.inner.rotation.y = clockT * 1.4; bench.gun.position.y = 1.5 + Math.sin(clockT * 2.2) * .12; air.put(1, f[H.UPX], 1.5, f[H.UPZ], 2.2, afford ? .4 : 1, afford ? 1 : .7, afford ? .5 : .3, .45, { add: 1 }); }
  if (zones < 4) for (let z = -9; z <= 9; z += 6) if (zones <= 3 && (zones === 1 || zones === 3)) air.put(1, gateX[zones - 1], 3.5, z, 1.1, 1, .15, .15, .5 + .35 * Math.sin(clockT * 5 + z), { add: 1 });
}
function updateHero(f, dt) {
  const kind = GUN_NAMES[f[H.TLEFT] > 0 ? f[H.TGUN] | 0 : f[H.GUN] | 0]; if (kind !== heroGun) { heroGun = kind; equip(hero, kind); }
  const moving = Math.hypot(f[H.PVX], f[H.PVZ]) > .8; (moving ? poseRun : poseShoot)(hero, clockT * 2.4, 0);
  hero.torso.rotation.x += f[H.RECOIL] * .12; hero.g.position.set(f[H.PX], 0, f[H.PZ]); hero.g.rotation.y = f[H.FACE]; hero.g.visible = !(f[H.HURT] > 0 && Math.floor(clockT * 22) % 2 === 0); shadows.add(f[H.PX], f[H.PZ], .85);
}
let lastWave = 0, swipeK = 1, ammoMax = 1, lastGunId = -1;
function updateHud(f, dt) {
  const wv = f[H.WAVE] | 0; if (wv !== lastWave) { lastWave = wv; el.waveNum.textContent = wv; swipeK ^= 1; el.waveNum.classList.toggle('k2', !!swipeK); }
  put(el.waveLeft, f[H.BREAK] > 0 ? 'get ready' : (f[H.LEFT] | 0) + ' left');
  const sc = fmt(f[H.SCORE]); put(el.score, sc); el.score.style.fontSize = sc.length > 9 ? '38px' : sc.length > 7 ? '46px' : '60px'; put(el.coins, fmt(f[H.COINS]));
  const cb = f[H.COMBO], ct = cb > 1 && f[H.COMBOT] > 0 ? 'x' + cb + ' combo' : ''; if (el.combo._t !== ct) { el.combo._t = ct; el.combo.textContent = ct; el.combo.style.display = ct ? 'inline-block' : 'none'; }
  el.hp.style.width = clamp(f[H.HP], 0, 100) + '%'; const z = clamp(((f[H.PX] > gateX[2] ? 3 : f[H.PX] > gateX[1] + .8 ? 2 : f[H.PX] > gateX[0] ? 1 : 0)), 0, 3); put(el.zoneN, 'zone ' + (z + 1) + ' / 4'); put(el.zoneName, ZNAMES[z]);
  const timed = f[H.TLEFT] > 0, g = timed ? f[H.TGUN] | 0 : f[H.GUN] | 0; put(el.gunName, GNAMES[g]); put(el.lvl, timed ? Math.ceil(f[H.TLEFT]) + 's' : 'lv ' + (f[H.LEVEL] | 0));
  if (g !== lastGunId) { lastGunId = g; ammoMax = 1; }
  if (timed) { put(el.ammo, '∞'); put(el.res, ''); el.ammobar.style.width = clamp(f[H.TLEFT] / 30 * 100, 0, 100) + '%'; el.ammo.style.fontSize = '70px'; }
  else { const rl = f[H.RELOAD] > 0, am = Math.floor(f[H.AMMO]); ammoMax = Math.max(ammoMax, am); put(el.ammo, rl ? 'reload' : am); el.ammo.style.fontSize = rl ? '44px' : '70px'; put(el.res, '/ ' + (f[H.RES] > 9000 ? '∞' : Math.floor(f[H.RES]))); el.ammobar.style.width = (rl ? 0 : clamp(am / ammoMax * 100, 0, 100)) + '%'; }
  const bossHp = f[H.BOSSHP]; el.bossbar.style.display = bossHp > 0 ? 'block' : 'none'; el.bossfill.style.width = clamp(bossHp / Math.max(1, f[H.BOSSMAX]) * 100, 0, 100) + '%';
  el.vig.style.opacity = Math.max(hurtFx * 1.4, f[H.HP] < 30 ? .35 + .25 * Math.sin(clockT * 7) : 0); el.rage.style.opacity = f[H.RAGE] > 0 ? .6 + .3 * Math.sin(clockT * 10) : 0;
  const lv = f[H.LEVEL] | 0; const px = f[H.PX], pz = f[H.PZ], zn = f[H.ZONES] | 0; let msg = '';
  if (zn < 4) { const gx = gateX[zn - 1], pr = f[H.PRICE0 + zn - 1]; if (Math.abs(px - gx) < 9) msg = f[H.COINS] >= pr ? 'walk to the gate' : 'zone ' + (zn + 1) + ' gate needs ' + fmt(pr) + ' coins'; }
  if (lv < 3 && Math.hypot(px - f[H.UPX], pz - f[H.UPZ]) < 7 && !msg) msg = GNAMES[lv] + ' upgrade ' + fmt(f[H.GUNUP0 + lv - 1]) + ' coins';
  if (performance.now() > msgLock) say(msg);
}
// radar: hairline circle, solid white dots for the dead, yellow for gates and pickups
let radarT = 0; const rg = el.radar.getContext('2d');
function updateRadar(f) {
  if (++radarT % 2) return; const S = 440, R = 207, k = R / 25, px = f[H.PX], pz = f[H.PZ], at = (x, z) => [(x - px) * k, (z - pz) * k]; const g = rg;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.save(); g.translate(S / 2, S / 2); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = 'rgba(0,0,0,.6)'; g.fill(); g.clip();
  const [x0, z0] = at(-19.3, -10.2), [x1, z1] = at(48.4, 10.2); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.strokeRect(x0, z0, x1 - x0, z1 - z0);
  const zn = f[H.ZONES] | 0; g.strokeStyle = '#ffd800'; g.lineWidth = 3; for (let i = Math.max(0, zn - 1); i < 3; i++) { const [gx, a] = at(gateX[i], -10.2), [, b] = at(gateX[i], 10.2); g.beginPath(); g.moveTo(gx, a); g.lineTo(gx, b); g.stroke(); }
  g.fillStyle = '#ffd800'; for (let i = 0; i < PN; i++) { const o = PB + i * PS; if (f[o] && f[o + 1] > 0) { const [x, z] = at(f[o + 2], f[o + 3]); g.beginPath(); g.arc(x, z, 6, 0, TAU); g.fill(); } }
  if ((f[H.LEVEL] | 0) < 3) { const [x, z] = at(f[H.UPX], f[H.UPZ]); g.save(); g.translate(x, z); g.rotate(Math.PI / 4); g.strokeStyle = '#ffd800'; g.lineWidth = 2.5; g.strokeRect(-6, -6, 12, 12); g.restore(); }
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (!f[o]) continue; const [x, z] = at(f[o + 2], f[o + 3]), t = f[o + 1] | 0; g.beginPath(); g.arc(x, z, t === 3 ? 11 : t === 2 ? 8.5 : 6, 0, TAU); g.fill(); if (t === 3) { g.lineWidth = 2.5; g.beginPath(); g.arc(x, z, 20, 0, TAU); g.stroke(); } }
  g.restore(); g.save(); g.translate(S / 2, S / 2); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
  g.rotate(-f[H.FACE] + Math.PI); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(0, 5); g.lineTo(-8, 9); g.closePath(); g.fill(); g.restore();
}
// ---------------------------------------------------------------- the frame
const CAM = { pos: new V3(), look: new V3(), fov: 42 }; let focus = { x: 0, z: 0 }, fl = [];
function pose(t) {
  lampsNear(LAMPS, focus.x, focus.z); for (let i = 0; i < 6; i++) flashLight(i, 0, -99, 0, 1, 0, 0, 0); for (const l of fl) flashLight(...l);
  air.begin(); lampGlow(LAMPS, air); sprites(); air.end();
  const C = stage.cam; C.position.copy(CAM.pos); C.up.set(0, 1, 0); C.lookAt(CAM.look); C.fov = CAM.fov; C.updateProjectionMatrix();
}
let sprites = () => { };
let fpsN = 0, fpsT = 0, fps = 0, perfN = 0, perfT = 0, lastQ = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const raw = ts - lastTs; let dt = Math.min(.05, raw / 1000); lastTs = ts; if (mode === 'pause') return; clockT += dt; fpsN++; fpsT += dt; if (fpsT > 1) { fps = fpsN / fpsT; fpsN = 0; fpsT = 0; window.__fps = fps; }
  const f = blood.view(); const attract = mode === 'title';
  // input
  if (mode === 'play' || attract) {
    let mx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), mz = (keys.s ? 1 : 0) - (keys.w ? 1 : 0); f[H.IN_MX] = attract ? 0 : mx; f[H.IN_MZ] = attract ? 0 : mz;
    ray.setFromCamera(new THREE.Vector2(mouse.x / 800 - 1, 1 - mouse.y / 450), stage.cam); const hit = ray.ray.intersectPlane(aimPlane, _hit);
    if (attract) { const nz = nearestZombie(f); if (nz) { f[H.IN_AX] = nz[0]; f[H.IN_AZ] = nz[1]; } f[H.IN_FIRE] = nz ? 1 : 0; f[H.HP] = 100; }
    else { if (hit && mouse.moved) { f[H.IN_AX] = hit.x; f[H.IN_AZ] = hit.z; } else { f[H.IN_AX] = f[H.PX] + 5; f[H.IN_AZ] = f[H.PZ]; } f[H.IN_FIRE] = (mouse.down || keys.fire || autoFire) ? 1 : 0; }
  }
  // simulate (fixed 60 Hz). A short freeze on kills gives them weight.
  if (mode === 'play' || attract) {
    if (freeze > 0) freeze -= dt; else { acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 4) { blood.step(1 / 60); acc -= 1 / 60; } if (n >= 4) acc = 0; }
  }
  killLog = []; const nEv = f[H.EVN] | 0; for (let i = 0; i < nEv; i++) { const o = EB + i * ES; if (f[o] === EV.KILL) killLog.push({ x: f[o + 1], z: f[o + 2], dx: f[o + 4], dz: f[o + 5] }); }
  handleEvents(f);
  if (gameOverPending >= 0) { const s = gameOverPending; gameOverPending = -1; gameOver(s); }
  if (mode === 'over' && !overReady && clockT - overAt > 1.6) { overReady = true; const r = $('retry'); if (r) r.style.visibility = 'visible'; }
  // timers
  shake = Math.max(0, shake - dt * 3.2); muzzleT = Math.max(0, muzzleT - dt); hurtFx = Math.max(0, hurtFx - dt); killFlash = Math.max(0, killFlash - dt); boomT = Math.max(0, boomT - dt);
  if (coinChainT > 0) { coinChainT -= dt; if (coinChainT <= 0) coinChain = 0; } coinPopT -= dt; if (coinAcc > 0 && coinPopT <= 0) { pop('+' + fmt(coinAcc), f[H.PX], 2.7, f[H.PZ] + .4, '#ffd23a', 24); coinAcc = 0; coinPopT = .3; }
  if (f[H.HP] < 30 && f[H.STATE] === 1 && mode === 'play' && clockT - lastHeart > .95) { lastHeart = clockT; sound.play('heart', { jitter: .01 }); }
  if (f[H.RAGE] > 0 !== rageOn) rageOn = f[H.RAGE] > 0;
  if (mode === 'play') { hint += dt; if (hint > 14) el.keys.style.display = 'none'; sound.music(true, 1 + Math.min(f[H.WAVE] - 1, 16) * .006); }
  // visuals
  shadows.reset(); updateHero(f, dt); updateZombies(f, dt); updateCorpses(dt); updatePickups(f, dt); updateGates(f, dt); updateParticles(dt); updateHud(f, dt); updateRadar(f);
  // camera: follow, lead toward the aim a little
  const aimLead = mode === 'play' ? 1.6 : 0, lx = f[H.IN_AX] - f[H.PX], lz = f[H.IN_AZ] - f[H.PZ], ll = Math.hypot(lx, lz) || 1, k = Math.min(1, dt * 4.5);
  const tx = clamp(f[H.PX] + lx / ll * aimLead + 3.2, -13, 44), tz = clamp(f[H.PZ] + lz / ll * aimLead * .6, -3.2, 3.2); camX += (tx - camX) * k; camZ += (tz - camZ) * k;
  const sh = shake * shake * .25, jx = (Math.random() - .5) * sh, jz = (Math.random() - .5) * sh; fovK += ((f[H.BOSSHP] > 0 ? 3 : 0) - fovK) * dt;
  CAM.pos.set(camX + jx, 20.5 + fovK * .5, camZ + 13.4 + jz); CAM.look.set(camX + jx, 0, camZ - .8 + jz); CAM.fov = 42 + fovK; focus = { x: camX, z: camZ };
  const fx = Math.sin(f[H.FACE]), fz = Math.cos(f[H.FACE]), tipX = f[H.PX] + fx * 1.55, tipZ = f[H.PZ] + fz * 1.55, m = muzzleT / .07;
  fl = [[0, tipX, 1.5, tipZ, 11, 2.3 * Math.min(1, m), 1.45 * Math.min(1, m), .55 * Math.min(1, m)], [1, killX, 1.4, killZ, 9, 2.2 * killFlash * 6, .25 * killFlash * 6, .3 * killFlash * 6], [2, boomX, 1.6, boomZ, 14, boomCol[0] * boomT * 3, boomCol[1] * boomT * 3, boomCol[2] * boomT * 3]];
  if (f[H.RAGE] > 0) fl.push([3, f[H.PX], 1.2, f[H.PZ], 9, 1.3, .2, .1]);
  const gun = f[H.TLEFT] > 0 ? f[H.TGUN] | 0 : f[H.GUN] | 0;
  sprites = () => {
    drawBullets(f); drawParticles();
    if (muzzleT > 0 && f[H.STATE] === 1) { const a = muzzleT / .07, s = gun === 3 ? 2.2 : gun === 4 ? 1.8 : gun === 2 ? 1.4 : 1.1; air.put(1, tipX, 1.38, tipZ, s * a + .3, 1, .72, .3, 1, { add: 1 }); air.put(1, tipX, 1.38, tipZ, s * .45 * a + .1, 1, .97, .82, 1, { add: 1 }); air.put(2, tipX + fx * .5, 1.38, tipZ + fz * .5, .12 * s, 1, .85, .45, a, { add: 1, vel: [fx * .5, 0, fz * .5] }); }
    for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o] && f[o + 1] !== 2 && f[o + 1] !== 3) { const y = 1.85, yw = yawZ[i]; for (const s of [-1, 1]) air.put(1, f[o + 2] + Math.cos(yw) * s * .13 + Math.sin(yw) * .22, y, f[o + 3] - Math.sin(yw) * s * .13 + Math.cos(yw) * .22, .2, 1, .12, .1, .8, { add: 1 }); } }   // red eyes
    air.put(1, f[H.PX], .05, f[H.PZ], 1.4, .6, .9, 1, .0, { add: 1 });
  };
  // render
  const t0 = performance.now(); stage.live(clockT, pose, { ghost: .1 }); window.__ms = (window.__ms || 0) * .95 + (performance.now() - t0) * .05;
  // aim line from the muzzle to the cursor, the title tree, hit marker timing
  const showAim = mode === 'play' && mouse.moved; el.aim.style.display = showAim ? 'block' : 'none';
  if (showAim) { const [ax, ay] = project(f[H.PX] + fx * 1.3, 1.3, f[H.PZ] + fz * 1.3), L = el.aimline; L.setAttribute('x1', ax.toFixed(1)); L.setAttribute('y1', ay.toFixed(1)); L.setAttribute('x2', mouse.x.toFixed(1)); L.setAttribute('y2', mouse.y.toFixed(1)); }
  if (crossT > 0 && (crossT -= dt) <= 0) el.cross.className = '';
  if (attract) { drawTree(clockT); const th = $('titlehi'); if (th._h !== hi) { th._h = hi; th.textContent = hi ? 'best ' + fmt(hi) : ''; } }
  // adaptive quality: if the machine cannot hold about 40 fps, render a little smaller (never below 55%). `?q=` pins it.
  if (!LOCKQ && mode === 'play' && raw < 120) { perfN++; perfT += raw; if (perfN >= 150) { const avg = perfT / perfN; perfN = 0; perfT = 0; if (avg > 25 && qual > .56 && clockT - lastQ > 3) { qual = Math.max(.55, qual * .8); lastQ = clockT; sizeStage(); } } }
}
// attract mode: the title screen sits on a live game
mode = 'title'; el.title.classList.add('on'); $('boot').remove(); blood.init(7); window.__ms = 0;
window.DEADINK = { blood, sound, get mode() { return mode; }, get fps() { return fps; }, state: () => blood.view(), keys, mouse };
requestAnimationFrame(frame);
