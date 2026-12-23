// Dead Ink 3D mockups. Same world, actors and kit as the game will use; each shot only sets a camera, a cast and a HUD.
import { THREE, V3, Stage, Sprites, Build, mat, tex, rect, shade, blot, words, css, group, mood, lampsNear, flashLight, lampGlow,
  drawRadar, makeTitle, fitText, lerp, clamp, smooth, hash } from '../kit/ps2.js';
import { buildWorld, bloodField, coinField, blobShadows, decal } from './world.js';
import { makeHero, equip, poseShoot, poseRun, makeZombie, poseZombie, lieDead, makeGun, GUNS, ZOMBIES } from './actors.js';

const $ = (id) => document.getElementById(id), shot = (location.hash || '#play').slice(1);
await Promise.all([document.fonts.load('400 40px "Archivo Black"'), document.fonts.load('500 40px Newsreader')]);

const stage = new Stage($('c'), { W: 1600, H: 900, w: 640, h: 360, look: { ghost: .12, glow: .34 } });
mood({ fogRange: [30, 100] });
const world = buildWorld(stage), scene = stage.scene, LAMPS = world.LAMPS;
const blood = bloodField(stage, 70), coins = coinField(scene, 60), shadows = blobShadows(stage, 90), air = new Sprites(3000, scene);
let ls = 4242; const R = () => { ls = (ls * 16807) % 2147483647; return ls / 2147483647; }, RR = (a, b) => a + R() * (b - a);

// ---------------------------------------------------------------- casts: build a few frozen poses once, clone them everywhere
const protos = {};
function proto(kind, v, phase) { const z = makeZombie(kind, scene, v); poseZombie(z, phase, phase * 1.7); z.g.visible = false; return z; }
for (const [kind, vs] of [['shambler', [0, 1, 2, 3]], ['runner', [0, 1]], ['brute', [0]], ['pressman', [0]]]) protos[kind] = vs.map((v, i) => proto(kind, v, i * 1.3 + .4));
const zs = [];
function zombie(kind, x, z, look, o = {}) {
  const P = protos[kind], src = P[Math.floor(R() * P.length)], g = src.g.clone(true); g.visible = true; scene.add(g);
  g.position.set(x, 0, z); g.rotation.y = look === undefined ? 0 : look; if (o.scale) g.scale.multiplyScalar(o.scale);
  if (o.dead) { g.rotation.set(-Math.PI / 2, look || 0, 0, 'YXZ'); g.position.y = .16; } else shadows.add(x, z, kind === 'brute' ? 1.2 : kind === 'pressman' ? 1.7 : .72);
  zs.push({ g, kind, x, z, dead: !!o.dead }); return g;
}
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// ---------------------------------------------------------------- hero
const hero = makeHero(scene);
function placeHero(x, z, look, gun = 'smg', pose = 'shoot') { equip(hero, gun); (pose === 'run' ? poseRun : poseShoot)(hero, 2.2 + x, 0); hero.g.position.set(x, 0, z); hero.g.rotation.y = look; shadows.add(x, z, .85); }

// ---------------------------------------------------------------- blood and loot
function splat(x, z, s, dark = 1) { blood.add(x, z, s, R() * 6.283, dark); }
function carnage(x, z, n, spread, s0 = 1.6) { for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * spread; splat(x + Math.cos(a) * d, z + Math.sin(a) * d, RR(s0 * .55, s0 * 1.5), RR(.7, 1)); } }
function drag(x0, z0, x1, z1) { for (let i = 0; i <= 7; i++) { const u = i / 7; splat(lerp(x0, x1, u) + RR(-.2, .2), lerp(z0, z1, u) + RR(-.2, .2), RR(.7, 1.2) * (1 - u * .4), .8); } }
const coinList = [];
function coinPile(x, z, n = 4) { for (let i = 0; i < n; i++) { const a = R() * 6.283, d = RR(.1, .9); coinList.push([x + Math.cos(a) * d, z + Math.sin(a) * d, R() * 6]); } }
function padTex(label, col, sub) {
  return tex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); const q = g.createRadialGradient(128, 128, 20, 128, 128, 126); q.addColorStop(0, css(col, 1, .0)); q.addColorStop(.62, css(col, 1, .18)); q.addColorStop(.86, css(col, 1, .85)); q.addColorStop(1, css(col, 1, 0)); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = css(col, 1.1, .95); g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 96, 0, 6.3); g.stroke(); g.lineWidth = 3; g.setLineDash([10, 9]); g.beginPath(); g.arc(128, 128, 78, 0, 6.3); g.stroke(); g.setLineDash([]);
    words(g, label, 128, 122, 74, '#fff6dc', { glow: css(col), max: 130 }); if (sub) words(g, sub, 128, 176, 22, css(col, 1.25), { max: 120 }); });
}
const pickups = group(scene);
function pickupAmmo(x, z) { const g = group(pickups, x, .55, z); g.rotation.y = .6; new Build().ink('#3a8a4a').box(.9, .55, .6, 0, 0, 0).ink('#d8f0c8').box(.7, .1, .62, 0, .1, 0).ink('#ffd23a').box(.26, .16, .64, 0, 0, 0).mesh(mat({ glow: .35, env: .3 }), g); return g; }
function pickupPower(x, z, c = '#ff2a3c') { const g = group(pickups, x, 1.0, z); new Build().ink(c).ball(.42, .42, .42, 12, 8).mesh(mat({ glow: 1.1, env: .6 }), g); new Build().ink('#fff4d0').ball(.62, .12, .62, 14, 4).mesh(mat({ glow: .9 }), g); return g; }
function pickupHeart(x, z) { const g = group(pickups, x, .8, z); g.rotation.y = .4; new Build().ink('#ffffff').box(.82, .56, .5, 0, 0, 0).ink('#e02a38').box(.24, .46, .52, 0, 0, 0).box(.62, .17, .52, 0, 0, 0).mesh(mat({ glow: .55 }), g); return g; }

// ---------------------------------------------------------------- HUD pieces
const hud = $('hud');
const pad = (n, w = 6) => String(n).padStart(w, '0');
function hudRadar(me, blips) {
  hud.insertAdjacentHTML('beforeend', '<canvas id="radar" width="270" height="270" style="left:34px;top:34px;width:230px;height:230px"></canvas>');
  drawRadar($('radar'), { me: { x: me.x, z: me.z, yaw: Math.PI }, metres: 30, roads: [[-20, 0, 20, 0, 22], [21, 0, 49, 0, 22], [19, 0, 22, 0, 7]], blips });
}
function hudTop({ score, coins, zone, wave, hi = 241900 }) {
  hud.insertAdjacentHTML('beforeend', `
   <div class="ab gold" style="right:44px;top:30px;font-size:56px;letter-spacing:.02em;text-align:right">${String(score).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}</div>
   <div class="ab white" style="right:46px;top:96px;font-size:20px;opacity:.85">HI ${hi.toLocaleString('en')}</div>
   <div class="ab" style="right:44px;top:132px;font-size:40px;color:#ffd23a;text-shadow:0 3px 0 #000,3px 3px 0 rgba(0,0,0,.7),-2px 0 0 #000"><span style="display:inline-block;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 36% 32%,#fff6b0,#ffd23a 55%,#b5780c);border:3px solid #2a1604;vertical-align:-5px;margin-right:12px"></span>${coins.toLocaleString('en')}</div>`);
}
function hudBottom({ hp, gun, ammo, reserve, zone }) {
  hud.insertAdjacentHTML('beforeend', `
   <div style="left:44px;bottom:48px;width:360px"><div class="ab white" style="font-size:17px;margin-bottom:6px;letter-spacing:.06em">Health</div><div class="bar"><i style="width:${hp}%;background:linear-gradient(#ff5a5a,#b01a28 60%,#7a0e1a)"></i></div></div>
   <div style="left:44px;bottom:112px" class="ab white"><span style="font-size:15px;opacity:.8">ZONE ${zone[0]}/4</span><span class="ab gold" style="font-size:26px;margin-left:12px">${zone[1]}</span></div>
   <div class="panel" style="right:44px;bottom:44px;width:320px;height:128px;padding:14px 18px">
     <div class="ab gold" style="font-size:30px">${gun}</div>
     <div class="ab white" style="font-size:52px;line-height:1;margin-top:8px">${ammo}<span style="font-size:26px;opacity:.6"> / ${reserve}</span></div>
   </div>`);
}
const keyGroup = () => `<div style="left:50%;bottom:34px;transform:translateX(-50%);text-align:center"><div><span class="key">W</span></div><div><span class="key">A</span><span class="key">S</span><span class="key">D</span></div></div>`;
function project(x, y, z) { const v = new V3(x, y, z).project(stage.cam); return [(v.x * .5 + .5) * 1600, (-v.y * .5 + .5) * 900]; }
function tagAt(x, y, z, title, sub, cls = 'gold') { const [px, py] = project(x, y, z); hud.insertAdjacentHTML('beforeend', `<div class="tag" style="left:${px}px;top:${py}px"><div class="t ${cls}">${title}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`); }
function popAt(x, y, z, text, col = '#ffd23a', size = 30) { const [px, py] = project(x, y, z); hud.insertAdjacentHTML('beforeend', `<div class="pop" style="left:${px}px;top:${py}px;color:${col};font-size:${size}px;text-shadow:0 3px 0 #000,2px 2px 0 #000,-2px 0 0 #000,0 -2px 0 #000">${text}</div>`); }
function vignette(a = .5) { hud.insertAdjacentHTML('afterbegin', `<div style="inset:0;background:radial-gradient(ellipse at 50% 50%,rgba(120,0,10,0) 52%,rgba(150,6,14,${a}) 100%)"></div>`); }
const waveBadge = (wave, left) => hud.insertAdjacentHTML('beforeend', `<div class="panel" style="left:50%;top:18px;transform:translateX(-50%);padding:6px 32px 9px;text-align:center"><div class="serif" style="font-size:40px">WAVE ${wave}</div>${left ? `<div class="ab white" style="font-size:17px;opacity:.85;margin-top:5px">${left} LEFT</div>` : ''}</div>`);
const topShade = (a = .72) => hud.insertAdjacentHTML('afterbegin', `<div style="left:0;top:0;width:1600px;height:270px;background:linear-gradient(rgba(8,5,24,.94),rgba(8,5,24,${a}) 60%,rgba(8,5,24,0))"></div>`);
function ringTex(col) { return tex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); const q = g.createRadialGradient(64, 64, 10, 64, 64, 62); q.addColorStop(0, css(col, 1, .0)); q.addColorStop(.7, css(col, 1, .22)); q.addColorStop(1, css(col, 1, 0)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); g.strokeStyle = css(col, 1.2, .95); g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 46, 0, 6.3); g.stroke(); }); }
function marker(x, y, z, text = 'P1') { const [px, py] = project(x, y, z); hud.insertAdjacentHTML('beforeend', `<div class="ab gold" style="left:${px}px;top:${py}px;transform:translate(-50%,-100%);text-align:center;line-height:.95;font-size:19px">${text}<div style="font-size:22px">&#9660;</div></div>`); }
const caption = (t) => hud.insertAdjacentHTML('beforeend', `<div class="cap">${t}</div>`);

// ---------------------------------------------------------------- SHOTS
const S = {};
const CAM = { pos: new V3(), look: new V3(), fov: 44 };
let focus = { x: 0, z: 0 }, fl = [], sprites = () => {};

// ===== title: over the shoulder, a horde coming up the plaza
S.title = () => {
  placeHero(2.6, 5.6, Math.PI + .2, 'shotgun', 'shoot');
  const rows = [[-8, -6, 'shambler'], [-4, -7.5, 'shambler'], [0.6, -5.4, 'brute'], [4.4, -7, 'shambler'], [8.2, -5.6, 'runner'], [-6, -2.6, 'runner'], [-2.6, -3.2, 'shambler'], [3, -2.2, 'shambler'], [6.5, -3.4, 'shambler'], [-10, -9, 'shambler'], [11, -9, 'shambler'], [-1, -9.2, 'shambler'], [9, 0.2, 'runner'], [-9.2, 0, 'shambler'], [2, -0.8, 'shambler']];
  rows.forEach(([x, z, k]) => zombie(k, x, z, face(x, z, 2.6, 5.6) + RR(-.2, .2)));
  carnage(-1, 0, 8, 5, 2.4); drag(-3, -2, 1.2, 4.2); splat(1.2, 3.8, 2.6);
  focus = { x: 0, z: 2 }; CAM.pos.set(-.6, 2.6, 10.6); CAM.look.set(-.2, 1.8, -5); CAM.fov = 46;
  sprites = (t) => { for (const z of zs) if (!z.dead) { const h = z.kind === 'brute' ? 2.6 : 1.85; for (const s of [-1, 1]) air.put(1, z.x + Math.cos(z.g.rotation.y) * s * .13 + Math.sin(z.g.rotation.y) * .22, h, z.z - Math.sin(z.g.rotation.y) * s * .13 + Math.cos(z.g.rotation.y) * .22, .26, 1, .12, .1, .9, { add: 1 }); } };
  const rise = () => {
    hud.insertAdjacentHTML('beforeend', `<div id="ttl" style="left:300px;top:70px;width:1000px;height:200px"></div>`);
    const el = $('ttl'); el.innerHTML = ''; makeTitle(el, 'DEAD INK', 760); el.firstElementChild.setAttribute('width', 1000); el.firstElementChild.setAttribute('viewBox', '0 0 1080 190'); el.firstElementChild.style.cssText = 'width:1000px;height:176px;margin-left:0';
    hud.insertAdjacentHTML('beforeend', `<div class="serif" style="left:0;width:1600px;top:268px;text-align:center;font-size:40px">night shift at the printworks</div>
     <div style="left:120px;top:560px" class="ab"><div class="gold" style="font-size:46px;letter-spacing:.04em">&#9658; START GAME</div><div class="white" style="font-size:30px;margin:18px 0 0 46px;opacity:.92">HIGH SCORES</div><div class="white" style="font-size:30px;margin:12px 0 0 46px;opacity:.92">OPTIONS</div></div>
     <div style="left:120px;bottom:40px" class="ab white"><span style="font-size:20px;opacity:.7">PRESS</span> <span class="key">ENTER</span></div>
     <div class="ab white" style="left:40px;top:34px;font-size:22px;opacity:.7">1UP 000000</div><div class="ab white" style="right:40px;top:34px;font-size:22px;opacity:.7">HI 241900</div>`);
  };
  return { hud: rise, t: 2.0, cap: 'Mockup · title screen' };
};

// ===== gameplay: top-down, locked zone 2 gate, a wall of the dead
S.play = () => {
  const H = { x: 5.4, z: 1.2 }, tgt = { x: 13.6, z: -1.4 };
  placeHero(H.x, H.z, face(H.x, H.z, tgt.x, tgt.z), 'smg', 'shoot');
  const live = [['shambler', 13.6, -1.4], ['shambler', 16.4, 1.2], ['runner', 11.4, 3.4], ['runner', 10.2, -3.8], ['shambler', 15.2, -4.6], ['shambler', 18, -1.6], ['brute', 17.4, 3.8], ['shambler', 12.4, 6.4], ['shambler', 8.4, -7.2], ['runner', 2.8, -6.4], ['shambler', -2, -8.2], ['shambler', -4.8, -4.6], ['shambler', -6.8, 2.4], ['shambler', -3, 6.8], ['runner', -8.4, -1.4], ['shambler', 0, 8.4], ['shambler', 4.4, 8.6], ['shambler', 9.4, 8.8], ['shambler', -11, -6.4], ['shambler', -10.4, 5.2], ['shambler', 17, -8], ['shambler', 15.6, 8.2], ['runner', 6.4, -3.2], ['shambler', 7.4, -9.2], ['shambler', 11.6, -7.6], ['shambler', -1.6, 3.8], ['shambler', 2.6, 4.6], ['shambler', 10.4, 0.2]];
  live.forEach(([k, x, z]) => zombie(k, x, z, face(x, z, H.x, H.z) + RR(-.25, .25)));
  const dead = [[9.2, -1.8], [10.6, 1.6], [7.8, 2.8], [12.4, -3.0], [8.6, -4.6], [14.6, 3.4], [4.0, -2.2], [2.4, 3.0]];
  dead.forEach(([x, z], i) => zombie(i % 3 ? 'shambler' : 'runner', x, z, RR(-3, 3), { dead: true }));
  dead.forEach(([x, z]) => { carnage(x, z, 3, 1.3, 1.9); coinPile(x + RR(-.5, .5), z + RR(-.5, .5), 3); });
  carnage(10, 0, 10, 4, 2.2); carnage(5, -3, 6, 3, 1.8); drag(11.6, 0.2, 7, 0.4); drag(5.4, -3.4, 3, -5.2); carnage(14, 1, 6, 2, 2.4);
  pickupAmmo(2.2, -3.2); pickupPower(8.6, 5.2); pickupHeart(-1.6, 1.0);
  // the locked gate: red pad and shutter
  const lock = padTex('750', '#ff3a4a', 'ZONE 2'); decal(stage, lock, 17.7, 0, 5.4, 5.4, 0, { glow: 1.0, opacity: 1 });
  decal(stage, ringTex('#9fe8ff'), H.x, H.z, 2.6, 2.6, 0, { glow: 1, opacity: 1 });
  focus = H; CAM.pos.set(H.x + 3.4, 20.5, H.z + 13.4); CAM.look.set(H.x + 3.4, 0, H.z - .8); CAM.fov = 42;
  const mdir = new V3(Math.sin(hero.g.rotation.y), 0, Math.cos(hero.g.rotation.y));
  fl = [[0, H.x + mdir.x * 1.2, 1.5, H.z + mdir.z * 1.2, 11, 2.3, 1.45, .55], [1, 11, 1.4, 0, 11, 1.1, .6, .25], [2, 17.7, 1.2, 0, 8, 1.6, .15, .2], [3, 8.6, 1.4, 5.2, 8, 1.4, .1, .12]];
  sprites = (t) => {
    const m = [H.x + mdir.x * 1.55, 1.38, H.z + mdir.z * 1.55];
    air.put(1, ...m, 1.7, 1, .72, .3, 1.0, { add: 1 }); air.put(1, ...m, .6, 1, .96, .8, 1, { add: 1 });
    for (let i = 0; i < 6; i++) { const d = 3.2 + i * 1.9; air.put(1, H.x + mdir.x * (d + 1.4), 1.3, H.z + mdir.z * (d + 1.4) + (i % 2 ? .05 : -.05), .06, 1, .86, .5, .95, { add: 1, vel: [mdir.x * 1.3, 0, mdir.z * 1.3] }); }
    for (let i = 0; i < 5; i++) air.put(3, H.x - mdir.z * .5 + RR(-.3, .3), 1.0 + RR(0, .7), H.z + mdir.x * .5 + RR(-.3, .3), .05, 1, .8, .3, .95, { add: 1 });
    for (const z of zs) if (!z.dead && z.kind !== 'brute' && R() < .5) air.put(1, z.x, 1.5 + RR(0, .3), z.z, .22, 1, .1, .1, .5, { add: 1 });
    for (const [x, z] of [[13.6, -1.4], [12.9, -1.2], [11.6, 3.4], [10.6, -3.6]]) for (let k = 0; k < 7; k++) air.put(0, x + RR(-.7, .7), 1.0 + RR(0, .9), z + RR(-.7, .7), RR(.3, .7), .62, .03, .05, .5);
    for (let k = 0; k < 16; k++) air.put(3, 13.6 + RR(-1.5, 1.5), RR(.4, 2.6), -1.4 + RR(-1.5, 1.5), .07, .85, .05, .08, .95);
    for (const [x, z] of [[2.2, -3.2], [8.6, 5.2], [-1.6, 1.0]]) { air.put(1, x, 1.3, z, 2.2, .5, 1, .6, .9, { add: 1 }); air.put(1, x, 3.2, z, .5, .8, 1, .85, .6, { add: 1, vel: [0, 3.8, 0] }); }
    air.put(1, 8.6, 1.3, 5.2, 2.4, 1, .25, .2, .85, { add: 1 });
    air.put(1, 17.7, .6, 0, 3.8, 1, .15, .2, .35, { add: 1 });
  };
  const draw = () => {
    hudRadar(H, [...zs.filter((z) => !z.dead).map((z) => ({ x: z.x, z: z.z, c: '#ff2a3c', r: 6 })), ...coinList.map(([x, z]) => ({ x, z, c: '#ffd23a', r: 4 })), { x: 20.5, z: 0, c: '#ff7a3a', r: 9 }]);
    hudTop({ score: 128450, coins: 412 }); hudBottom({ hp: 64, gun: 'SMG  Lv 2', ammo: 24, reserve: 120, zone: [1, 'THE PLAZA'] }); hud.insertAdjacentHTML('beforeend', keyGroup()); vignette(.38); waveBadge(7, 28); marker(H.x, 2.9, H.z);
    tagAt(17.7, 3.4, 0, 'ZONE 2', 'walk here with 750 coins'); tagAt(2.2, 2.1, -3.2, 'AMMO', ''); tagAt(8.6, 2.6, 5.2, 'RAGE', '15 sec', 'white');
    popAt(13.6, 3.4, -1.4, '+100', '#ffd23a', 34); popAt(11.4, 3.2, 3.4, 'x6', '#ff6a5a', 30); popAt(10.2, 3.0, -3.8, '+150', '#ffd23a', 28);
  };
  return { hud: draw, t: 1.4, cap: 'Mockup · gameplay · numbers are placeholders' };
};

// ===== zone unlock: the shutter rises, light spills out, the title slams
S.gate = () => {
  placeHero(15.4, 0.4, Math.PI / 2 - .1, 'shotgun', 'run');
  world.shut.position.y = 2.55; world.shut.position.x = .0;
  const ch = [['shambler', 7.6, -1.6], ['runner', 9.8, 1.8], ['shambler', 6.2, 2.4], ['shambler', 8.8, -4.0], ['brute', 4.4, -.4], ['shambler', 10.8, -2.4], ['runner', 11.6, 3.8], ['shambler', 2.4, 3.4], ['shambler', 3.6, -4.4], ['shambler', 12.8, -6.2]];
  ch.forEach(([k, x, z]) => zombie(k, x, z, face(x, z, 15.4, .4) + RR(-.2, .2)));
  carnage(11, 0, 9, 4, 2.3); drag(12, .6, 14.6, .4); coinPile(17, -1.4, 6); coinPile(18.2, 1.2, 4);
  decal(stage, padTex('OPEN', '#5aff8a', 'ZONE 2'), 17.7, 0, 5.4, 5.4, 0, { glow: 1.1, opacity: 1 });
  zombie('shambler', 25, -2.4, -1.57); zombie('shambler', 28, 2.0, -1.4); zombie('runner', 31.4, -.6, -1.6); zombie('shambler', 34, 4, -1.9);
  pickupAmmo(24, 5.4); pickupPower(30, -5.6, '#3aa0ff');
  focus = { x: 20, z: 0 }; CAM.pos.set(13.5, 19, 13.2); CAM.look.set(22, 0, -.5); CAM.fov = 50;
  fl = [[0, 21.8, 1.6, 0, 14, 1.5, 1.7, 2.2], [1, 23.4, 3, 0, 14, 1.0, 1.2, 1.7], [2, 17.7, 1.2, 0, 8, .3, 1.4, .6]];
  sprites = () => {
    air.put(1, 20.8, 1.2, 0, 7.5, .75, .95, 1, .8, { add: 1 }); air.put(1, 21.0, .6, 0, 4, 1, 1, 1, .7, { add: 1 });
    for (let k = 0; k < 18; k++) air.put(0, 21.4 + RR(0, 4), RR(.1, 1.4), RR(-3.6, 3.6), RR(.5, 1.1), .62, .72, .9, .16);
    air.put(1, 17.7, .6, 0, 4, .3, 1, .5, .4, { add: 1 });
    for (let k = 0; k < 40; k++) air.put(3, 20.6 + RR(-.8, 3.2), RR(.1, 1.6), RR(-3.8, 3.8), .05, 1, 1, .9, .85, { add: 1 });
  };
  const draw = () => {
    hudRadar({ x: 15.4, z: .4 }, [...zs.filter((z) => !z.dead).map((z) => ({ x: z.x, z: z.z, c: '#ff2a3c', r: 6 })), { x: 49, z: 0, c: '#ff7a3a', r: 9 }]);
    hudTop({ score: 131200, coins: 4 }); hudBottom({ hp: 64, gun: 'SHOTGUN', ammo: 6, reserve: 32, zone: [2, 'PRESSWORKS'] }); hud.insertAdjacentHTML('beforeend', keyGroup()); waveBadge(8, 34);
    hud.insertAdjacentHTML('beforeend', `<div id="ttl" style="left:300px;top:128px;width:1000px;height:200px"></div><div class="serif" style="left:0;width:1600px;top:318px;text-align:center;font-size:44px">the dead are in the yard now</div>`);
    const el = $('ttl'); makeTitle(el, 'ZONE 2 OPEN', 820); el.firstElementChild.setAttribute('width', 1000); el.firstElementChild.style.cssText = 'width:1000px;height:176px';
    popAt(18, 2.8, -1.4, '+25', '#ffd23a', 28); popAt(17, 2.6, 1.4, '+25', '#ffd23a', 28);
  };
  return { hud: draw, t: 1.4, cap: 'Mockup · zone unlock' };
};

// ===== cast: the dead, lined up in the plaza
S.cast = () => {
  hero.g.visible = false;
  const slots = [[-5.7, 'shambler'], [-1.9, 'runner'], [1.9, 'brute'], [5.7, 'pressman']];
  slots.forEach(([x, k]) => zombie(k, x, 1.0, RR(-.3, .3), {}));
  carnage(-5, 1.6, 6, 4, 2.4); carnage(0, 1.6, 6, 4, 2.4); carnage(5, 1.6, 6, 4, 2.4); carnage(-2, 3.2, 4, 5, 2.0);
  focus = { x: 0, z: 1 }; CAM.pos.set(0, 4.4, 17.2); CAM.look.set(0, 1.9, 1.0); CAM.fov = 36;
  fl = [[0, -2, 5, 8, 14, .9, .9, 1.2], [1, 9, 5, 8, 14, .9, .6, .5]];
  sprites = () => { for (const z of zs) { const h = z.kind === 'brute' ? 2.6 : z.kind === 'pressman' ? 3.5 : 1.85; if (z.dead) continue; air.put(1, z.x - .1, h, z.z + .35, .25, 1, .12, .1, .9, { add: 1 }); air.put(1, z.x + .1, h, z.z + .35, .25, 1, .12, .1, .9, { add: 1 }); } };
  const draw = () => {
    topShade(.93); hud.insertAdjacentHTML('beforeend', `<div class="serif" style="left:70px;top:44px;font-size:76px">The dead</div><div class="ab white" style="left:76px;top:136px;font-size:20px;opacity:.85">4 types at launch · stats are placeholders</div>`);
    const info = { shambler: ['3 HP', 'SLOW', '100'], runner: ['1 HP', 'FAST', '150'], brute: ['14 HP', 'SLOW', '600'], pressman: ['120 HP', 'BOSS', '5,000'] };
    slots.forEach(([x, k]) => { const [px, py] = project(x, 0, 2.2); const [hp, sp, pts] = info[k]; hud.insertAdjacentHTML('beforeend', `<div class="tag" style="left:${px}px;top:${py + 6}px;transform:translateX(-50%)"><div class="t gold" style="font-size:30px">${ZOMBIES[k].name}</div><div class="s" style="font-size:23px;margin-top:6px">${hp} · ${sp} · ${pts} pts</div>${k === 'pressman' ? '<div class="s" style="font-size:20px;margin-top:4px;color:#ffb0a0">waves 10, 20, 30</div>' : ''}</div>`); });
  };
  return { hud: draw, t: 1.4, cap: 'Mockup · cast' };
};

// ===== arsenal: guns on the workbench, three across, two rows
S.arsenal = () => {
  hero.g.visible = false; world.wreck.g.visible = false; world.cop.g.visible = false;
  const bench = group(scene, 0, 0, 0), top = new Build().ink('#b08a5c').box(16.6, .24, 9.4, 0, .86, 0).ink('#6a4a30').box(17, .12, 9.8, 0, .72, 0).ink('#3a2a1c');
  for (const x of [-7.8, 7.8]) for (const z of [-4.3, 4.3]) top.box(.5, .8, .5, x, .4, z);
  top.mesh(mat({ map: world.assets.crateT }), bench);
  const COL = [-4.9, 0, 4.9], ROW = [-2.3, 2.3];
  const defs = [['pistol', 'PISTOL', 'start', 2.3], ['smg', 'SMG', 'Lv 2 · 450 coins', 4.2], ['rifle', 'RIFLE', 'Lv 3 · 1,200 coins', 4.4], ['shotgun', 'SHOTGUN', 'crate drop', 4.4], ['flamer', 'FLAMETHROWER', 'rare drop · 30 sec', 4.2], ['minigun', 'MINIGUN', 'boss drop · 20 sec', 3.8]];
  const spot = defs.map(([k, , , len], i) => {
    const x = COL[i % 3], z = ROW[Math.floor(i / 3)], g = makeGun(k, scene), box = new THREE.Box3().setFromObject(g), sc = len / (box.max.z - box.min.z), cz = (box.max.z + box.min.z) / 2;
    const p = group(scene, x, .98 - box.min.y * sc, z); scene.remove(g); p.add(g); g.scale.setScalar(sc); g.position.z = -cz * sc; p.rotation.y = Math.PI / 2 + (i % 2 ? .07 : -.06); return [x, z];
  });
  focus = { x: 0, z: 0 }; CAM.pos.set(0, 14.2, 9.4); CAM.look.set(0, .9, -.9); CAM.fov = 38;
  fl = [[0, 0, 5, 1, 22, 2.6, 2.2, 1.7], [1, -6, 3, 4, 14, 1.2, 1.0, .8], [2, 6, 3, 4, 14, 1.2, 1.0, .8]];
  sprites = () => { for (const [x, z] of spot) air.put(1, x, 1.3, z, 4.6, 1, .8, .5, .26, { add: 1 }); };
  const draw = () => {
    topShade(); hud.insertAdjacentHTML('beforeend', `<div class="serif" style="left:70px;top:44px;font-size:76px">The arsenal</div><div class="ab white" style="left:76px;top:136px;font-size:20px;opacity:.85">your gun levels up with coins. crates drop the loud ones. prices are placeholders</div>`);
    defs.forEach(([k, name, sub], i) => { const [x, z] = spot[i], [px, py] = project(x, .9, z + 1.55); hud.insertAdjacentHTML('beforeend', `<div class="tag" style="left:${px}px;top:${py}px;transform:translateX(-50%)"><div class="t gold" style="font-size:28px">${name}</div><div class="s" style="font-size:21px;margin-top:6px">${sub}</div></div>`); });
  };
  return { hud: draw, t: 1.4, cap: 'Mockup · arsenal' };
};

// ---------------------------------------------------------------- run
const cfg = S[shot]();
for (const [x, z, r] of coinList) coins.add(x, .09, z, r, -Math.PI / 2 + .25 + hash(x, z) * .5);
function pose(t) {
  lampsNear(LAMPS, focus.x, focus.z); for (let i = 0; i < 6; i++) flashLight(i, 0, -99, 0, 1, 0, 0, 0); for (const f of fl) flashLight(...f);
  air.begin(); lampGlow(LAMPS, air); sprites(t); air.end();
  const C = stage.cam; C.position.copy(CAM.pos); C.up.set(0, 1, 0); C.lookAt(CAM.look); C.fov = CAM.fov; C.updateProjectionMatrix();
}
stage.render(cfg.t, pose, { ghost: .1, back: 1 / 90 });
cfg.hud(); caption(cfg.cap);
document.body.dataset.ready = '1';
