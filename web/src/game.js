// Dead Ink: the browser shell. Blood (wasm) owns the simulation and all sound; this file draws what Blood says and feeds it input.
import { THREE, V3, Stage, Sprites, Build, mat, tex, words, css, group, lampsNear, flashLight, lampGlow, hex, lerp, clamp } from '../kit/ps2.js';
import { buildWorld, bloodField, dropFields, blobShadows, decal } from './world.js';
import { flickerOverlay } from './flickerdbg.js';
import { gameClock, softBlink } from './clock.js';
import { makePickupItem } from './items.js';
import { roadblock as makeRoadblock } from './props.js';
import { makeHero, equip, poseShoot, poseRun, makeZombie, poseZombie, makeGun } from './actors.js';
import { loadBlood } from './sim.js';
import { Sound, TRACK_NAMES } from './audio.js';
import { perkBadge, gunIcon, lockIcon, skull, heartIcon } from './hud.js';
import { poseFists, addWraps, addBandolier } from './arsenal_art.js';
import { createCombatFx } from './combatfx.js';
import { createBaseFx } from './basefx.js';
import { createR6Fx } from './r6fx.js';
import { createGunFx } from './gunfx.js';   // TYPESETTER, LONGSHOT, THUMPER: tracers, grenades, scorch marks, the sniper's laser line
import { B2, BOSS_TAGS } from './layout.js';
import { makeSaboteur } from './base_art.js';
import { bigKind, ZK_PTS, ZK_LIFT, ZK_SHADOW } from './zkinds.js';
import { createCorpseLayer } from './corpses.js';
import { createCrowd } from './crowd.js';
import { batchStatic, sinkFloorBottoms } from './batch.js';
import { lego } from './lego.js';
import { voice } from './voice.js';
import { chars } from './chars.js';
import { heroTick } from './heroes.js';
import { createCharCard } from './charcard.js';
import { LEARN_PAGES, LEARN_TITLES, learnPage as renderLearn, sketchify, chevron } from './learn.js';
import { H, HR5, XAR, PERK_MAX, perkLvl, ZB, ZN, ZS, BB, BN, BS, PB, PN, PS, EB, ES, EV, GUN_NAMES, GUN_LABEL, PERKS, BOSSES, CB, CN, CS, IB, IN, IS, WIN_X, WEST_Z, HOLE_X, GATE_X, GATE_PRICE, ZONE_NAMES, ZONE_SUB, ZONE_COUNT, zoneAt } from './layout.js';

const $ = (id) => document.getElementById(id), root = $('root'), hud = $('hud');
const rr = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
// The 3D view is a small, sharp render (700 to 900 px wide) scaled up by a whole number with nearest-neighbour filtering: chunky low-poly pixels.
// `?px=3` picks the pixel size yourself (device pixels per game pixel). If the frame rate drops, the pixels get one step bigger.
const QP = new URLSearchParams(location.search), PX = +QP.get('px') || 0; let coarse = 0, stage = null, uiScale = 1;
function sizeStage() {
  const k = Math.min(innerWidth / 1600, innerHeight / 900); root.style.transform = `scale(${k})`; uiScale = k;
  if (!stage) return; const dpr = Math.min(devicePixelRatio || 1, 3), dev = 1600 * k * dpr, s = PX || Math.max(2, Math.floor(dev / 680)) + coarse, w = Math.round(dev / s / 2) * 2, h = Math.round(w * 9 / 16);
  stage.resize(w, h, w, h); window.__res = [w, h, s];
}
// Adaptive size. Round 4 stepped when the average frame took over 25 ms for 150 frames, up to twice, and never came back. That fires when the machine is held up by something a bigger pixel cannot fix:
// the CPU (draw calls, posing the crowd; measured with tools/soak.mjs: 3 steps' worth of lag with the pixels already at their coarsest), a 30 Hz display or a power saver (a slow frame that is mostly waiting),
// or a hitch. So now: (1) the window is a trimmed mean over 120 frames (the slowest 5 % dropped); when it is slow the next window also times the GPU (a timer query, where the browser has one): if the GPU takes
// less than half of the frame, the CPU is the limit and the size is left alone; (2) a step is a TRIAL (also where there is no timer):
// the next window must be at least 10 % faster, or the step is undone and the size is left alone for a minute (then two, four, up to ten); (3) with sustained headroom it steps back to the finer size, also as a trial
// (undone if the frames get slow again, and then left alone for a while); (4) the render target is not blanked: the first frames after a resize draw without the ghost of the previous frame, which is empty.
// `?px=` pins the size.
const AD = { n: 0, raw: new Float32Array(120), work: 0, gpuOn: false, gms: 0, gn: 0, lastGpu: -1, state: 0, dir: 0, base: 0, skip: 0, calm: 0, lockDown: 0, lockUp: 0, backDown: 60, backUp: 60, t0: 0, ghost: 0, steps: 0, reverts: 0, ups: 0, lastMean: 0, lastBusy: 0, why: '' };
function adStep(d, now) { coarse += d; AD.dir = d; AD.state = 1; AD.skip = 36; AD.n = 0; AD.work = 0; AD.ghost = 2; sizeStage(); AD.why = (d > 0 ? 'coarser' : 'finer') + ' at ' + now.toFixed(0) + ' s'; }
function adaptive(raw, work, now) {
  if (PX) return; if (mode !== 'play' || raw > 120 || document.hidden) { if (mode !== 'play') { AD.n = 0; AD.work = 0; AD.t0 = now; } return; }
  if (AD.skip > 0) { AD.skip--; return; } AD.raw[AD.n++] = raw; AD.work += work; if (AD.n < 120) return;
  AD.raw.sort(); let sum = 0, all = 0; for (let i = 0; i < 120; i++) { all += AD.raw[i]; if (i < 114) sum += AD.raw[i]; } const mean = sum / 114, wmean = AD.work / AD.n; AD.n = 0; AD.work = 0; AD.lastMean = mean; AD.lastBusy = wmean / (all / 120);
  if (now - AD.t0 < 6) return;   // the first seconds of a run: shaders, rigs and the first corpses are made
  if (AD.state === 1) {   // a trial: did the step help?
    AD.state = 0;
    if (AD.dir > 0) { if ((AD.base - mean) / AD.base < .10) { coarse--; AD.reverts++; AD.lockDown = now + AD.backDown; AD.why = 'undone: ' + AD.base.toFixed(1) + ' -> ' + mean.toFixed(1) + ' ms, bigger pixels do not help, left alone for ' + AD.backDown + ' s'; AD.backDown = Math.min(600, AD.backDown * 2); AD.ghost = 2; sizeStage(); } else { AD.steps++; AD.calm = 0; AD.lockUp = now + 20; AD.why = 'kept: ' + AD.base.toFixed(1) + ' -> ' + mean.toFixed(1) + ' ms'; } }
    else { if (mean > 22) { coarse++; AD.reverts++; AD.lockUp = now + AD.backUp; AD.backUp = Math.min(600, AD.backUp * 2); AD.ghost = 2; sizeStage(); AD.why = 'undone: ' + mean.toFixed(1) + ' ms at the finer size, kept the coarser'; } else { AD.ups++; AD.calm = 0; AD.lockDown = now + 20; AD.why = 'finer kept: ' + mean.toFixed(1) + ' ms'; } }
    return;
  }
  if (mean > 25 && coarse < 2 && now > AD.lockDown) {
    if (PF.hasTimer && !AD.gpuOn) { AD.gpuOn = true; AD.gms = AD.gn = 0; return; }   // slow: time the GPU for one window before deciding
    const g = AD.gn ? AD.gms / AD.gn : -1; AD.gpuOn = false; AD.lastGpu = g;
    if (g >= 0 && g < .5 * mean) { AD.lockDown = now + 60; AD.why = 'cpu-bound, left alone: the GPU needs ' + g.toFixed(1) + ' of ' + mean.toFixed(1) + ' ms'; return; }
    AD.base = mean; adStep(1, now); return;
  }
  AD.gpuOn = false;
  if (coarse > 0 && mean < 18.5 && wmean < 9 && now > AD.lockUp) { if (++AD.calm >= 5) { AD.base = mean; adStep(-1, now); } } else AD.calm = 0;
}
root.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`;
await Promise.all([document.fonts.load('400 40px "Archivo Black"'), document.fonts.load('500 40px Newsreader'), document.fonts.load('700 26px Inter')]);
// ---------------------------------------------------------------- Blood + stage + world
const blood = await loadBlood('./wasm/deadink.wasm');
const sound = new Sound(blood);
stage = new Stage($('c'), { W: 800, H: 450, w: 800, h: 450, pixel: true, bw: 640, samples: 0, comb: 0, grain: 0, bleed: 0, levels: 31, look: { ghost: .05, glow: .26, sat: 1.18, exposure: 1.22 } }); sizeStage(); addEventListener('resize', sizeStage);
const world = buildWorld(stage), scene = stage.scene, LAMPS = world.LAMPS;
const batched = batchStatic([world.props, world.wreck.g, world.cop.g].filter(Boolean), scene); sinkFloorBottoms(scene);   // props and the two cars never move: one mesh per look instead of a mesh per part (batch.js); the other static meshes (the yard, the foundry) get their floor-level box bottoms sunk too
// Blood owns the sim; the props it must keep us out of come from the world and are written into its state after every init.
// the two feature modules (combat, base defense) get a context whose helpers are filled in lazily, because most of them are defined further down
const ctx = { THREE, scene, stage, world, get hero() { return hero; }, get el() { return el; }, hud, blood, get sound() { return sound; }, get f() { return blood.view(); }, emit: (...a) => emit(...a), spray: (...a) => spray(...a), mist: (...a) => mist(...a), burst: (...a) => burst(...a), pan: (x) => pan(x), toast: (...a) => toast(...a), banner: (...a) => banner(...a), say: (...a) => say(...a), pop: (...a) => pop(...a), fmt: (v) => fmt(v), clock: () => clockT, shake: (k) => { shake += k; }, freeze: (t) => { freeze = Math.max(freeze, t); }, mode: () => mode };
const cfx = createCombatFx(ctx), bfx = createBaseFx(ctx), r6 = createR6Fx(ctx), gfx = createGunFx(ctx);
chars.load(); lego.init(ctx); voice.init(ctx);
const reinit = (seed) => { blood.init(seed); const f = blood.view(); [...world.colliders, ...cfx.colliders, ...bfx.colliders, ...r6.colliders].slice(0, CN).forEach((c, i) => f.set(c, CB + i * CS)); [...world.interactables, ...cfx.interactables, ...bfx.interactables, ...r6.interactables].slice(0, IN).forEach((c, i) => f.set(c, IB + i * IS)); f[HR5.CHAR] = chars.selected; };
reinit(1);
const flk = QP.has('flicker') ? flickerOverlay($('c')) : null;   // ?flicker paints the pixels that flicker magenta (web/src/flickerdbg.js)
const bloodDecals = bloodField(stage), shadows = blobShadows(stage, 520), air = new Sprites(3600, scene), drops = dropFields(scene, 120);
let hero = makeHero(scene, chars.selected), heroGun = ''; const heroes = new Map([[chars.selected, hero]]);   // one rig per survivor, built the first time it is shown
function useHero(i) { const next = heroes.get(i) || (heroes.set(i, makeHero(scene, i)), heroes.get(i)); if (next !== hero) { hero.g.visible = false; hero = next; hero.g.visible = true; heroGun = ''; } blood.view()[HR5.CHAR] = i; }
const _ndc = new THREE.Vector2(), aimPlane = new THREE.Plane(new V3(0, 1, 0), -1.0), ray = new THREE.Raycaster(), _hit = new V3();

// ---------------------------------------------------------------- zombie, pickup and corpse pools
const KINDS = ['shambler', 'runner', 'brute', 'pressman', 'saboteur', 'crawler', 'hound', 'burner'], pool = { shambler: [], runner: [], brute: [], pressman: [], saboteur: [], crawler: [], hound: [], burner: [] }; let variant = 0;
const takeZ = (kind) => { const z = pool[kind].pop() || (kind === 'saboteur' ? makeSaboteur(scene, variant++) : makeZombie(kind, scene, variant++)); z.g.visible = true; return z; };
const freeZ = (z) => { if (z.hullOn) setOutline(z, false); z.g.visible = false; z.g.rotation.set(0, 0, 0); z.g.scale.set(1, 1, 1); z.g.position.y = 0; pool[z.kind].push(z); };
for (const [k, n] of [['shambler', 22], ['runner', 10], ['brute', 5], ['pressman', 1], ['crawler', 6], ['hound', 12], ['burner', 3]]) for (let i = 0; i < n; i++) freeZ(makeZombie(k, scene, variant++));
// round 6 bosses: zombie kind 3 is drawn with the rig of its H_BKIND (the Pressman rig serves the Foreman and the Binder at other sizes); the Warden swaps to a bare-headed rig when his helmet breaks (bossfx.js)
const BOSS_RIG = ['pressman', 'pressman', 'pressman', 'warden', 'houndmaster'], BOSS_SCALE = [1.6, 1.5, 1.75, 1.85, 1.72], isBossRig = (k) => k === 'pressman' || k === 'warden' || k === 'wardenbare' || k === 'houndmaster', kindIdx = (k) => isBossRig(k) ? 3 : KINDS.indexOf(k);
for (const k of ['warden', 'wardenbare', 'houndmaster']) { pool[k] = []; freeZ(makeZombie(k, scene, variant++)); }
const rigOf = (f, o) => { const k = KINDS[f[o + 1] | 0]; if (k !== 'pressman') return k; const b = f[H.BKIND] | 0; return b === 3 && f[B2.HSTATE] > 1.5 ? 'wardenbare' : BOSS_RIG[b] || 'pressman'; };
freeZ(makeSaboteur(scene, variant++));
const slotZ = new Array(ZN).fill(null), bornZ = new Float32Array(ZN), yawZ = new Float32Array(ZN), siteZ = new Uint8Array(ZN), corpses = [];
const siteOf = (x, z) => z < -9 ? 1 : x < -18 ? 2 : z > 6.8 ? 3 : 0;   // where it came in: 1 north window, 2 west window, 3 manhole, 0 anywhere else
// the red outline on the zombie under your aim: each part gets a slightly fattened, back-faced copy that is only shown on the one you are aiming at
const hulls = new WeakMap(), OUTM = (() => { const m = mat({ unlit: true, tint: '#ff1a2a', glow: 1.5 }); m.side = THREE.BackSide; return m; })();
const HULL = { made: 0, ms: 0 };   // outline shells built so far and the time they took (tools/soak.mjs logs it: the shells are built behind the title screen now, not when you first aim at a look)
function hullOf(geo) {
  let h = hulls.get(geo); if (h) return h; const t0 = performance.now(), g0 = geo.index ? geo.toNonIndexed() : geo, P = g0.attributes.position, N = g0.attributes.normal, n = P.count, acc = new Map(), key = (i) => Math.round(P.getX(i) * 300) + ',' + Math.round(P.getY(i) * 300) + ',' + Math.round(P.getZ(i) * 300);
  for (let i = 0; i < n; i++) { const k = key(i); let a = acc.get(k); if (!a) acc.set(k, a = [0, 0, 0]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); }
  const pos = new Float32Array(n * 3), K = .04; for (let i = 0; i < n; i++) { const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; pos[i * 3] = P.getX(i) + a[0] / l * K; pos[i * 3 + 1] = P.getY(i) + a[1] / l * K; pos[i * 3 + 2] = P.getZ(i) + a[2] / l * K; }
  h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(pos, 3)); h.setAttribute('normal', N.clone()); h.setAttribute('uv', g0.attributes.uv.clone()); h.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); hulls.set(geo, h); HULL.made++; HULL.ms += performance.now() - t0; return h;
}
function setOutline(z, on) {
  if (!z.hulls) { if (!on) return; z.hulls = []; const ms = []; z.g.traverse((o) => { if (o.isMesh && !o.userData.hull && o.geometry.attributes.position.count > 30) ms.push(o); }); for (const m of ms) { const h = new THREE.Mesh(hullOf(m.geometry), OUTM); h.userData.hull = true; h.visible = false; h.renderOrder = 1; m.add(h); z.hulls.push(h); } }
  if (z.hullOn === on) return; z.hullOn = on; for (const h of z.hulls) h.visible = on; crowd.classic(z, on);
}
const PK = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, slotP = new Array(PN).fill(null), pickups = group(scene);
function makePickup(kind) { const g = makePickupItem(kind, GUN_NAMES[kind - 1]); pickups.add(g); g.visible = false; return g; }
const takeP = (kind) => { const g = (PK[kind] ||= []).pop() || makePickup(kind); g.visible = true; return g; };
const freeP = (g) => { g.visible = false; (PK[g.userData.kind] ||= []).push(g); };

// ---------------------------------------------------------------- gates: roadblocks across the street, the shutter, price pads
const blocks = [makeRoadblock(scene, -2.0), null, makeRoadblock(scene, 36.0)], blockOpen = [0, 0, 0]; let shutOpen = 0;
function padTex(label, col, sub) {
  return tex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); const q = g.createRadialGradient(128, 128, 20, 128, 128, 126); q.addColorStop(0, css(col, 1, .0)); q.addColorStop(.62, css(col, 1, .18)); q.addColorStop(.86, css(col, 1, .85)); q.addColorStop(1, css(col, 1, 0)); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = css(col, 1.1, .95); g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 96, 0, 6.3); g.stroke(); g.lineWidth = 3; g.setLineDash([10, 9]); g.beginPath(); g.arc(128, 128, 78, 0, 6.3); g.stroke(); g.setLineDash([]);
    words(g, label, 128, 122, 74, '#fff6dc', { glow: css(col), max: 130 }); if (sub) words(g, sub, 128, 176, 22, css(col, 1.25), { max: 120 }); }, { cap: 192 });
}
const gateX = GATE_X, padX = [-4.6, 17.7, 33.6, 47.3, 71.9], gatePads = [];   // gates 4 and 5 (freight yard, foundry) are built and animated by world.zones
function makePads(x, z, label, sub, size) { const mk = (c) => decal(stage, padTex(label, c, sub), x, z, size, size, 0, { glow: .5, opacity: 1 }); const r = mk('#98a0c8'), gr = mk('#ffd800'); const show = (m, on) => { m.position.y = on ? .03 : -60; }; return { r, g: gr, set(open, afford) { show(r, !open && !afford); show(gr, !open && afford); } }; }
const fmt = (n) => Math.floor(n).toLocaleString('en');
const f0 = blood.view();
for (let k = 0; k < GATE_X.length; k++) gatePads.push(makePads(padX[k], 0, fmt(f0[H.PRICE0 + k]), 'ZONE ' + (k + 2), 5.6));

const hexRGB = (h, k = 1) => hex(h).map((v) => v * k);
let perkFlash = 0;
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
  bloodDecals.flush(dt, blood.view()[H.PX], blood.view()[H.PZ]);   // blood ages, the far blood goes, what is new goes to the GPU
}
// Sprites.put without its options object (the kit's put makes one per call; the loops below call it hundreds of times a frame). Same slots, same result.
function fput(S, kind, x, y, z, size, r, g, b, a, add, sy, vx, vy, vz) { const i = S.k; if (i >= S.n || a <= .003) return; S.p.setXYZ(i, x, y, z); S.s.setXYZW(i, size, sy || size, 0, kind + (add ? 10 : 0)); S.c.setXYZW(i, r, g, b, a); S.vel.setXYZ(i, vx || 0, vy || 0, vz || 0); S.k++; }
function drawParticles() {
  for (let i = 0; i < NP; i++) if (P.life[i] > 0) { const k = P.life[i] / P.max[i], a = Math.min(1, k * 1.6), k3 = P.kind[i];
    if (k3 === 3) fput(air, 3, P.x[i], P.y[i], P.z[i], P.size[i], P.r[i], P.g[i], P.b[i], a, P.add[i], 0, P.vx[i] * .035, P.vy[i] * .035, P.vz[i] * .035);
    else fput(air, k3, P.x[i], P.y[i], P.z[i], P.size[i] * (k3 === 0 ? 1.6 - k * .7 : 1), P.r[i], P.g[i], P.b[i], a * (k3 === 0 ? .85 : 1), P.add[i]); }
}
function spray(x, z, dx, dz, n, spd, y = 1.1) { for (let i = 0; i < n; i++) { const a = rr(-.75, .75), c = Math.cos(a), s = Math.sin(a), v = spd * rr(.35, 1.15); emit(3, x, y + rr(-.4, .5), z, (dx * c - dz * s) * v, rr(.5, 5), (dx * s + dz * c) * v, rr(.4, .9), rr(.05, .11), rr(.7, .95), .03, .05, 0, 17, Math.random() < .4 ? rr(.3, .75) : 0); } }
function mist(x, z, n, size = .7) { for (let i = 0; i < n; i++) emit(0, x + rr(-.3, .3), rr(.5, 1.5), z + rr(-.3, .3), rr(-1.2, 1.2), rr(.4, 1.6), rr(-1.2, 1.2), rr(.35, .6), size * rr(.6, 1.1), .5, .03, .06, 0, -1.5); }
function chunks(x, z, dx, dz, n) { for (let i = 0; i < n; i++) emit(0, x, rr(.6, 1.4), z, dx * rr(1, 7) + rr(-3, 3), rr(2, 8), dz * rr(1, 7) + rr(-3, 3), rr(.7, 1.1), rr(.16, .3), .42, .02, .05, 0, 20, rr(.8, 1.7)); }

// ---------------------------------------------------------------- HUD: the /ps2 game HUD (radar, stars, gold title, round buttons) and /low-poly yellow captions
const BTN_KEYS = (label) => { const wide = label.length > 1, w = wide ? 150 : 92; return `<svg class="btn${wide ? ' wide' : ''}" viewBox="0 0 ${w} 92"><${wide ? `rect x="3" y="6" width="${w - 6}" height="84" rx="40"` : 'circle cx="46" cy="50" r="43"'} fill="#05040c" opacity=".7"/><${wide ? `rect x="4" y="3" width="${w - 8}" height="80" rx="40"` : 'circle cx="46" cy="46" r="42"'} fill="#23233c" stroke="#8d90b4" stroke-width="4"/><path d="M${wide ? 24 : 14} 34a${wide ? 50 : 34} 30 0 0 1 ${wide ? 100 : 64} 0" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="5" stroke-linecap="round"/><text x="${w / 2}" y="${wide ? 62 : 64}" text-anchor="middle" font-family="Archivo Black" font-size="${wide ? 40 : 52}" fill="#f4f1ff">${label}</text></svg>`; };
const heart = `<svg width="44" height="40" viewBox="0 0 44 40" style="flex:none;filter:drop-shadow(0 3px 0 #05040c)"><path d="M22 37C8 26 2 19 2 11 2 5 6 2 11 2c4 0 8 2 11 7 3-5 7-7 11-7 5 0 9 3 9 9 0 8-6 15-20 26z" fill="#e8303e" stroke="#05040c" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/><path d="M10 9c2-2 5-2 7 1" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/></svg>`;
hud.innerHTML = `
 <div id="gh" style="inset:0"><div id="rage"></div><div id="vig"></div>
 <div id="ps2">
  <div id="tl" style="left:44px;top:26px;width:520px;display:flex;flex-direction:column;align-items:flex-start;gap:14px">
   <div id="zonecard"><div class="zk">ZONE <b id="zn">1</b> OF 6</div><div class="zv serif" id="zname">the plaza</div><div class="zdots"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
   <div id="perks" style="display:flex;gap:8px"></div>
   <div id="toast" style="position:relative;min-height:38px"></div>
  </div>
  <div id="tr" style="right:44px;top:22px;width:520px;display:flex;flex-direction:column;align-items:flex-end;gap:10px">
   <div id="vitals">${heartIcon()}<div id="vbar"><i id="vfill"></i><svg class="ecg" viewBox="0 0 600 34" preserveAspectRatio="none"><path d="${'M0 17H40L46 17L52 7L58 27L64 17H76L82 13L90 17H150'.repeat(1)}" transform="translate(0 0)" fill="none" stroke="#ffd9d9" stroke-width="2" stroke-linejoin="round"/><path d="M150 17H190L196 17L202 7L208 27L214 17H226L232 13L240 17H300" fill="none" stroke="#ffd9d9" stroke-width="2" stroke-linejoin="round"/><path d="M300 17H340L346 17L352 7L358 27L364 17H376L382 13L390 17H450" fill="none" stroke="#ffd9d9" stroke-width="2" stroke-linejoin="round"/><path d="M450 17H490L496 17L502 7L508 27L514 17H526L532 13L540 17H600" fill="none" stroke="#ffd9d9" stroke-width="2" stroke-linejoin="round"/></svg><span class="tk"></span></div><div class="num" id="hp">100</div><i class="drip" style="left:70px;animation-delay:.2s"></i><i class="drip" style="left:190px;animation-delay:1.6s"></i><i class="drip" style="left:280px;animation-delay:2.7s"></i></div>
   <div class="plate">
    <div class="coinrow"><svg width="46" height="46" viewBox="0 0 46 46" style="flex:none;filter:drop-shadow(0 3px 0 #05040c)"><circle cx="23" cy="23" r="20" fill="#f1c232" stroke="#05040c" stroke-width="4"/><circle cx="23" cy="23" r="13" fill="none" stroke="#a8761a" stroke-width="3"/><path d="M23 12l3.3 7 7.4 1-5.4 5.2 1.3 7.4L23 29l-6.6 3.6 1.3-7.4-5.4-5.2 7.4-1z" fill="#fff0a0" stroke="#8a5c12" stroke-width="1.5" stroke-linejoin="round"/></svg><div class="num gold" id="coins" style="font-size:50px">$000000</div></div>
    <div class="num" id="scoreRow" style="font-size:24px;text-align:right;margin-top:6px">SCORE <span id="score">0</span></div>
   </div>
   <div id="threat"><span class="zk">THREAT</span><div id="skulls"></div></div>
   <div class="serif" id="combo" style="font-size:38px;display:none"></div>
  </div>
  <div id="wavebox" style="left:36px;bottom:62px;width:520px">
   <div id="waveN" class="wn">1</div>
   <div id="waveLeft" class="cap sm" style="position:absolute;left:8px;bottom:0"></div>
  </div>
  <div id="gunbox" style="right:40px;bottom:30px;width:470px;text-align:right">
   <div id="slots" style="display:flex;gap:10px;justify-content:flex-end;margin-bottom:10px"></div>
   <div style="display:flex;align-items:baseline;justify-content:flex-end;gap:14px"><span class="serif" id="gunName" style="font-size:38px">PISTOL</span><span class="num" id="ammo" style="font-size:78px">12</span><span class="num" id="res" style="font-size:30px;opacity:.85"></span></div>
  </div>
  <div id="bossbar" style="left:50%;top:26px;margin-left:-330px;width:660px;display:none"><div class="serif" id="bossname" style="font-size:34px;text-align:center;margin-bottom:6px;color:#ff6a50">THE PRESSMAN</div><div class="bar" style="height:36px"><i id="bossfill" style="width:100%;background:linear-gradient(#ff8a4a,#c02a18 60%,#7a0e1a)"></i></div></div>
  <div id="keys" class="serif" style="left:290px;width:790px;bottom:24px;text-align:center;font-size:24px;line-height:2.3">${BTN_KEYS('W')}${BTN_KEYS('A')}${BTN_KEYS('S')}${BTN_KEYS('D')} Move &nbsp; ${BTN_KEYS('CLICK')} Fire &nbsp; ${BTN_KEYS('E')} Buy<br>${BTN_KEYS('R')} Reload &nbsp; ${BTN_KEYS('1')}${BTN_KEYS('2')}${BTN_KEYS('3')} Guns &nbsp; ${BTN_KEYS('Q')} Next &nbsp; ${BTN_KEYS('M')} Music</div>
  <div id="banner"></div>
 </div>
 <div id="cap" style="inset:0"><div id="msg" style="left:0;width:1600px;bottom:226px;text-align:center"></div><div id="pops" style="inset:0;overflow:hidden"></div></div>
 <svg id="aim" viewBox="0 0 1600 900"><line id="aimline" x1="0" y1="0" x2="0" y2="0" stroke="#000" stroke-opacity=".5" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/><line id="aimline2" x1="0" y1="0" x2="0" y2="0" stroke="#fff21a" stroke-opacity=".85" stroke-width="2" stroke-dasharray="2 10" stroke-linecap="round"/></svg>
 <div id="cross"><svg viewBox="-21 -21 42 42"><circle r="14" fill="none" stroke="#000" stroke-width="5" stroke-opacity=".7"/><circle class="r" r="14" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M0-21V-9M0 9V21M-21 0H-9M9 0H21" stroke="#000" stroke-width="5" stroke-opacity=".7"/><path class="r" d="M0-21V-9M0 9V21M-21 0H-9M9 0H21" stroke="#fff" stroke-width="2.4"/><rect x="-2" y="-2" width="4" height="4" fill="#fff21a" stroke="#000" stroke-width="1.5"/></svg></div></div>
 <div id="tab" class="screen"></div><div id="title" class="screen"></div><div id="over" class="screen"></div><div id="pausescr" class="screen"></div><div id="learn" class="screen"></div>`;
const el = Object.fromEntries(['waveN', 'waveLeft', 'bossbar', 'bossname', 'bossfill', 'score', 'scoreRow', 'coins', 'combo', 'vfill', 'vitals', 'skulls', 'gunName', 'ammo', 'res', 'slots', 'perks', 'keys', 'msg', 'banner', 'cross', 'aim', 'aimline', 'aimline2', 'pops', 'title', 'over', 'pausescr', 'vig', 'rage', 'gh', 'zn', 'zname', 'zonecard', 'toast', 'hp', 'tab', 'learn'].map((k) => [k, $(k)]));
const put = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };
const sty = (e, k, v) => { const c = e._s || (e._s = {}); if (c[k] !== v) { c[k] = v; e.style[k] = v; } };   // style write only when the value changed (the browser re-styles on every write, even of the same value)
const ZNAMES = ZONE_NAMES, GNAMES = GUN_LABEL;   // was a copy of GUN_LABEL (layout.js)
let hi = +localStorage.getItem('deadink.hi') || 0;
el.skulls.innerHTML = skull().repeat(5); const SKULLS = [...el.skulls.children]; let starsLit = 0;
// the big gold title with a dark edge; `c` is the four gradient stops
let titleN = 0;
function bigTitle(el, text, o = {}) {
  const id = 'tg' + titleN++, c = o.c || ['#fff6c0', '#ffd23a', '#f09a18', '#ffcf4a'], edge = o.edge || '#3a1606', W = o.width || 760;
  el.innerHTML = `<svg width="1600" height="200" viewBox="0 0 1600 200" style="overflow:visible;display:block"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset=".55" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient></defs><g class="tw"><text x="0" y="7" text-anchor="middle" font-family="Archivo Black" font-size="100" fill="#12081e" stroke="#12081e" stroke-width="24" stroke-linejoin="round"></text><text x="0" y="0" text-anchor="middle" font-family="Archivo Black" font-size="100" fill="url(#${id})" stroke="${edge}" stroke-width="5" paint-order="stroke"></text></g></svg>`;
  const T = el.querySelectorAll('text'); T.forEach((x) => { x.textContent = text; }); const fitT = () => { const L = T[1].getComputedTextLength() || 900; el.querySelector('.tw').setAttribute('transform', `translate(800,140) scale(${Math.min(1.25, W / L).toFixed(4)},1.45)`); }; fitT(); return el;
}
const RED = { c: ['#ffd8c8', '#ff6a50', '#c01a1a', '#ff7a5a'], edge: '#2a0606' };
let bannerTone = '';
const fmtTime = (t) => { t = Math.max(0, Math.floor(t)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), sec = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0'); };
const statsStrip = (f, big) => `<div class="stats${big ? ' big' : ''}">${[['ZOMBIES KILLED', fmt(f[H.KILLS])], ['TIME', fmtTime(f[H.T])], ['WAVE', f[H.WAVE] | 0], ['SCORE', fmt(f[H.SCORE])]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
let tabHeld = false, tabSig = '';
function banner(text, sub = '', tone = 'gold') { if (mode === 'title') return; const b = el.banner; bigTitle(b, text.toUpperCase(), { ...(tone === 'red' ? RED : {}), width: 620 }); if (sub) b.insertAdjacentHTML('beforeend', `<div class="sub">${sub}</div>`); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
let msgLock = 0, lastTrack = -1;
function toast(label, v) { const t = el.toast; t.innerHTML = `<div class="tst">${label}<b>${v}</b></div>`; const d = t.firstChild; d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; }
function say(t, html) { const k = t + '|' + (html || ''); if (el.msg._t !== k) { el.msg._t = k; if (html) el.msg.innerHTML = html; else el.msg.innerHTML = t ? `<span class="cap">${t}</span>` : ''; } }
const proj = new V3();
function project(x, y, z) { proj.set(x, y, z).project(stage.cam); return [(proj.x * .5 + .5) * 1600, (-proj.y * .5 + .5) * 900]; }

// ---- score pops: a low-poly caption springs out of the kill, drifts with the knock-back, holds for a beat, then flies to the score,
// which ticks up and bumps when it lands. Coin and pickup captions are the same thing without the flight.
const popLive = [], popPool = []; let shownScore = 0, scoreXY = [1500, 120], scoreXYT = 0;
const easeOut = (k) => 1 - (1 - k) * (1 - k), easeBack = (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
function popEl() { let d = popPool.pop(); if (!d) { d = document.createElement('div'); d.className = 'pop cap'; el.pops.appendChild(d); } d.style.display = 'block'; return d; }
function scorePop(pts, x, y, z, combo, kind, dx, dz) {
  if (mode === 'title') return; if (popLive.length >= 40) landPop(popLive.shift());
  const [sx, sy] = project(x, y, z), boss = kind === 3, big = bigKind(kind), e = popEl(), size = boss ? 80 : big ? 54 : 30 + Math.min(combo, 8) * 2.4;
  e.style.fontSize = size + 'px'; e.style.color = boss ? '#ffd23a' : combo >= 5 ? '#ff8a3a' : combo >= 3 ? '#ffc21a' : '#fff21a';
  e.innerHTML = '+' + fmt(pts) + (combo > 1 ? `<span class="x">x${combo}</span>` : '');
  popLive.push({ e, pts, t: 0, x0: sx, y0: sy - 8, vx: clamp(dx, -1, 1) * 34 + rr(-16, 16), rot: rr(-.12, .12), hold: boss ? .9 : .2, life: boss ? 1.9 : 1.15, fly: true, wob: rr(0, 6) });
}
function floatText(text, x, y, z, color = '#fff21a', size = 26) {
  if (mode === 'title' || popLive.length >= 40) return; const [sx, sy] = project(x, y, z), e = popEl(); e.style.fontSize = size + 'px'; e.style.color = color; e.textContent = text;
  popLive.push({ e, pts: 0, t: 0, x0: sx, y0: sy, vx: rr(-14, 14), rot: rr(-.06, .06), hold: .25, life: .95, fly: false, wob: 0 });
}
function landPop(p) { p.e.style.display = 'none'; p.e.style.transform = 'translate3d(-999px,0,0)'; popPool.push(p.e); if (p.fly) { shownScore += p.pts; scoreBump(); } }
function scoreBump() { const r = el.scoreRow; r.classList.remove('bump'); void r.offsetWidth; r.classList.add('bump'); }
function updatePops(dt) {
  if (clockT - scoreXYT > .5) { scoreXYT = clockT; const a = el.scoreRow.getBoundingClientRect(), b = root.getBoundingClientRect(); scoreXY = [(a.left + a.width * .72 - b.left) / uiScale, (a.top + a.height * .5 - b.top) / uiScale]; }
  for (let i = popLive.length - 1; i >= 0; i--) {
    const p = popLive[i]; p.t += dt; const t = p.t; let x, y, s, o = 1, r = p.rot;
    const rise = (u) => easeOut(Math.min(1, u)), tIn = .14, tSet = tIn + .22, tFly = tSet + p.hold;
    const base = (u) => [p.x0 + p.vx * rise(u / .5) + Math.sin(t * 9 + p.wob) * 2 * (1 - rise(u / .5)), p.y0 - (p.fly ? 70 : 64) * rise(u / .5)];
    if (t < tIn) { s = Math.max(.2, easeBack(t / tIn) * 1.3); [x, y] = base(t); r = p.rot * (1 - t / tIn) * 2; }
    else if (t < tFly) { const k = Math.min(1, (t - tIn) / .22); s = 1.3 - .3 * easeOut(k); [x, y] = base(t); r = p.rot * (1 - rise((t - tIn) / .3)); }
    else if (p.fly) { const k = Math.min(1, (t - tFly) / (p.life - tFly)), [bx, by] = base(tFly), f = k * k * (3 - 2 * k) * (.5 + .5 * k); x = bx + (scoreXY[0] - bx) * f; y = by + (scoreXY[1] - by) * f - Math.sin(k * Math.PI) * 40; s = 1 - .45 * k; o = k > .85 ? 1 - (k - .85) / .15 : 1; r = 0; }
    else { const k = Math.min(1, (t - tFly) / (p.life - tFly)); [x, y] = base(tFly); y -= 24 * k; s = 1; o = 1 - k; r = 0; }
    p.e.style.opacity = o; p.e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${r.toFixed(3)}rad) scale(${s.toFixed(3)})`;
    if (t >= p.life) { popLive.splice(i, 1); landPop(p); }
  }
}
function clearPops() { for (const p of popLive) { p.e.style.display = 'none'; popPool.push(p.e); } popLive.length = 0; shownScore = 0; }
let crossT = 0; const crossFx = (k) => { el.cross.className = k; crossT = k === 'kill' ? .18 : .09; };

const pop = floatText;
// ---- title: the gold title over the live attract mode
const VOLS = [['master', 'VOLUME'], ['music', 'MUSIC'], ['sfx', 'EFFECTS'], ['voice', 'DIALOGUE']];
const volPanel = (style) => `<div class="vol" style="${style}"><div class="vh">AUDIO</div>${VOLS.map(([k, n]) => `<div class="vrow"><span>${n}</span><input type="range" min="0" max="100" step="1" data-k="${k}" tabindex="-1"><b></b></div>`).join('')}<div class="vrow tgrow"><span class="tgl">HINTS + RADIO ONLY</span><button class="tg" type="button" tabindex="-1" title="On: the heroes skip the chatter (kills, hurt, perks, bosses) and only say the start line and the hints. The radio always plays.">OFF</button></div></div>`;
function syncVols() { for (const inp of document.querySelectorAll('.vol input')) { const v = Math.round(sound.vol[inp.dataset.k] * 100); if (+inp.value !== v) inp.value = v; inp.style.setProperty('--p', v + '%'); inp.nextElementSibling.textContent = v; } for (const b of document.querySelectorAll('.vol .tg')) { b.classList.toggle('on', !!sound.important); b.textContent = sound.important ? 'ON' : 'OFF'; } }
const TITLE_ART = `<div style="inset:0;background:radial-gradient(ellipse at 50% 46%,rgba(6,4,18,.15),rgba(6,4,18,.62) 70%,rgba(6,4,18,.85))"></div><div id="ttl" style="left:0;top:178px;width:1600px;height:200px"></div>
 <div class="serif" style="left:0;width:1600px;top:386px;text-align:center;font-size:46px">night shift at the printworks</div>
 <div class="serif blink" style="left:0;width:1600px;top:520px;text-align:center;font-size:40px">${BTN_KEYS('CLICK')} to start</div>${volPanel('left:540px;width:520px;top:588px')}
 <div class="cap w sm" id="titlehi" style="right:44px;top:30px"></div>
 <div class="cap sm" style="left:44px;top:30px">a game by <span style="color:#fff">@khalidontech</span></div>
 <div class="lbtn" data-learn style="left:1096px;top:664px">${BTN_KEYS('L')}<span>how it's built</span></div>
 <div class="cap sm" style="left:0;width:1600px;bottom:30px;text-align:center">wasd to move &nbsp;·&nbsp; mouse or touchpad to aim &nbsp;·&nbsp; click or space to punch or fire &nbsp;·&nbsp; e to buy &nbsp;·&nbsp; 1 2 3 q guns &nbsp;·&nbsp; - = volume &nbsp;·&nbsp; m music &nbsp;·&nbsp; esc pause</div>`;
el.title.innerHTML = TITLE_ART; bigTitle($('ttl'), 'DEAD INK', { width: 980 });
// the survivor card (charcard.js): A / D or the arrows pick, a click on the survivor pokes them; the choice is saved by chars.select and reaches Blood as H.CHAR
const card = createCharCard(el.title, { chars, active: () => mode === 'title' && !learnOpen, onChange: (i, user, poke) => { if (!poke) { if (user) chars.select(i); useHero(i); } if (user) try { if (typeof voice.preview === 'function') voice.preview(i); } catch (e) { console.warn('voice preview failed', e); } } });
card.show(chars.selected);
// ---- "how it's built": five short pages, with calm music (Blood's track 7) while they are open
const navBtn = (d) => `<span class="sbtn skb" data-nav="${d}" data-skb="#f1eddf">${chevron(d)}</span>`;
el.learn.innerHTML = `<div style="inset:0;background:radial-gradient(ellipse at 50% 40%,#150d11,#06030a)"></div>
 <div class="lcard skb" data-skb="#7a5a46"><div class="lk">HOW IT'S BUILT · <b id="lp">1</b> OF ${LEARN_PAGES.length}</div><div class="lt" id="lt"></div><div class="zdots" id="ld">${LEARN_PAGES.map(() => '<i></i>').join('')}</div></div>
 <div class="lnote skb" data-skb="#8d90b4">♪ <b>${TRACK_NAMES[7]}</b></div>
 <div id="lbody" style="left:0;top:174px;width:1600px;height:620px"></div>
 <div id="lnav" style="left:0;width:1600px;bottom:26px;text-align:center">${navBtn(-1)}${navBtn(1)}<span class="sbtn skb lback" data-back data-skb="#ffd23a"><b>ESC</b> back</span></div>`;
document.fonts.load("26px 'Jersey 10'");
let learnOpen = false, learnPage = 0;
function showLearnPage(i) { learnPage = (i + LEARN_PAGES.length) % LEARN_PAGES.length; $('lbody').innerHTML = `<div class="lpg">${renderLearn(learnPage)}</div>`; $('lp').textContent = learnPage + 1; $('lt').textContent = LEARN_TITLES[learnPage]; [...$('ld').children].forEach((d, k) => d.classList.toggle('on', k <= learnPage)); sketchify(el.learn, 1 + learnPage); }
async function openLearn() { if (mode !== 'title' || learnOpen) return; learnOpen = true; el.learn.classList.add('on'); await document.fonts.ready; showLearnPage(0); try { await sound.start(); } catch (e) { console.warn('audio unavailable', e); } if (learnOpen) sound.calm(true); }
function closeLearn() { if (!learnOpen) return; learnOpen = false; el.learn.classList.remove('on'); }   // the calm track belongs to the main menu now: it goes on playing under the title, and the game starting hands over to the game music (sound.music)
// ---------------------------------------------------------------- input
const pend = { sw: 0, rl: 0 }, keys = {}, mouse = { x: 800, y: 450, down: false, moved: false }; let autoFire = false, mode = 'title';
const MK = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', Space: 'fire' };
addEventListener('keydown', (e) => {
  if (MK[e.code]) { keys[MK[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Tab') { e.preventDefault(); if (mode === 'play') tabHeld = true; }
  if (mode === 'play' && !learnOpen && (cfx.key(e, blood.view()) || bfx.key(e, blood.view()) || r6.key(e, blood.view()))) return;
  if (e.repeat) return;
  if (learnOpen) { if (e.code === 'ArrowRight' || e.code === 'KeyD') showLearnPage(learnPage + 1); else if (e.code === 'ArrowLeft' || e.code === 'KeyA') showLearnPage(learnPage - 1); else if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyL' || e.code === 'Enter') closeLearn(); if (e.code !== 'KeyM' && e.code !== 'Minus' && e.code !== 'Equal') return; }
  else if (e.code === 'KeyL' && mode === 'title') { openLearn(); return; }
  if (mode === 'title' && !learnOpen) { if (e.code === 'ArrowLeft' || e.code === 'KeyA') card.step(-1); else if (e.code === 'ArrowRight' || e.code === 'KeyD') card.step(1); }
  if (e.code === 'Enter') { if (mode === 'title') startGame(); else if (mode === 'over' && overReady) startGame(); else if (mode === 'pause') setPause(false); }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') setPause(true); else if (mode === 'pause') setPause(false); }
  if (e.code === 'KeyF' && mode === 'play') { autoFire = !autoFire; msgLock = performance.now() + 1100; say(autoFire ? 'auto-fire on' : 'auto-fire off'); }
  if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') pend.sw = +e.code.slice(5);
  if (e.code === 'KeyQ') pend.sw = 4;
  if (e.code === 'KeyR') pend.rl = 1;
  if (e.code === 'KeyE') keys.use = true;
  if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.code === 'Equal' || e.code === 'NumpadAdd') { const v = clamp(sound.vol.master + (e.code === 'Minus' || e.code === 'NumpadSubtract' ? -.1 : .1), 0, 1); sound.setVol('master', v); syncVols(); toast('VOLUME', Math.round(v * 100) + '%'); }
  if (e.code === 'KeyM') { const on = sound.toggleMusic(); if (mode === 'play') { msgLock = performance.now() + 1100; say(on ? 'music on' : 'music off'); } }
});
addEventListener('keyup', (e) => { if (MK[e.code]) keys[MK[e.code]] = false; if (e.code === 'Tab') tabHeld = false; if (e.code === 'KeyE') keys.use = false; });
addEventListener('wheel', (e) => { if (mode === 'play') pend.sw = e.deltaY > 0 ? 4 : 5; }, { passive: true });
const toRoot = (e) => { const r = root.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width * 1600; mouse.y = (e.clientY - r.top) / r.height * 900; mouse.moved = true; el.cross.style.left = mouse.x + 'px'; el.cross.style.top = mouse.y + 'px'; };
addEventListener('pointermove', toRoot);
addEventListener('pointerdown', (e) => { toRoot(e); const hit = e.target.closest && e.target.closest('[data-nav],[data-back],[data-learn],[data-cstep],[data-cpick],[data-cpoke],a'); if (hit) { if (hit.dataset.nav) showLearnPage(learnPage + +hit.dataset.nav); else if ('back' in hit.dataset) closeLearn(); else if ('learn' in hit.dataset) openLearn(); else if (mode === 'title' && !learnOpen) card.click(hit.dataset); return; } if (learnOpen) return; if (e.target.closest && e.target.closest('.vol,.chcard')) return; if (e.button === 0) { mouse.down = true; if (mode === 'title') startGame(); else if (mode === 'over' && overReady) startGame(); else if (mode === 'pause') setPause(false); } });
addEventListener('pointerup', () => { mouse.down = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { mouse.down = false; tabHeld = false; for (const k in keys) keys[k] = false; if (mode === 'play') setPause(true); });
const showGame = (on) => { el.gh.style.display = on ? 'block' : 'none'; };
showGame(false);
function setPause(p) { if (p && mode !== 'play') return; if (p) $('pstats').innerHTML = statsStrip(blood.view(), true); mode = p ? 'pause' : 'play'; el.pausescr.classList.toggle('on', p); el.cross.style.display = p ? 'none' : 'block'; root.style.cursor = p ? 'default' : 'none'; sound.pause(p); lastTs = performance.now(); }
el.pausescr.innerHTML = `<div style="inset:0;background:rgba(6,4,18,.7)"></div><div id="pt" style="left:0;top:170px;width:1600px;height:200px"></div>
 <div class="serif" style="left:0;width:1600px;top:352px;text-align:center;font-size:40px">${BTN_KEYS('CLICK')} to continue</div><div id="pstats" style="left:0;width:1600px;top:414px;text-align:center"></div>${volPanel('left:540px;width:520px;top:530px')}
 <div class="cap sm" style="left:0;width:1600px;top:792px;text-align:center">tab stats &nbsp;·&nbsp; wasd move &nbsp;·&nbsp; mouse aim &nbsp;·&nbsp; click punch / fire &nbsp;·&nbsp; e buy &nbsp;·&nbsp; r reload &nbsp;·&nbsp; 1 2 3 q guns &nbsp;·&nbsp; f auto-fire &nbsp;·&nbsp; m music</div>`; bigTitle($('pt'), 'PAUSED', { width: 560 });
el.pausescr.style.position = 'absolute';
for (const sc of [el.title, el.pausescr]) { sc.addEventListener('input', (e) => { const i = e.target; if (i.dataset && i.dataset.k) { sound.setVol(i.dataset.k, i.value / 100); syncVols(); } }); sc.addEventListener('pointerup', (e) => { if (e.target.dataset && e.target.dataset.k) { if (e.target.dataset.k === 'voice') voice.preview(chars.selected).catch(() => { }); e.target.blur(); } }); sc.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.tg'); if (b) { sound.setImportant(!sound.important); syncVols(); b.blur(); } }); }
syncVols();

// ---------------------------------------------------------------- game flow
let overReady = false, overAt = 0, shake = 0, freeze = 0, muzzleT = 0, hurtFx = 0, killFlash = 0, killX = 0, killZ = 0, boomT = 0, boomX = 0, boomZ = 0, boomCol = [1, .9, .4], clockT = 0, lastTs = performance.now(), acc = 0;
Object.assign(ctx, { shake: (v) => { shake = Math.min(1.4, shake + v); }, boom: (x, z, col, t) => { boomT = t; boomX = x; boomZ = z; boomCol = col; } });   // for zfx.js: a jolt of the camera, a flash of light
let coinChain = 0, coinChainT = 0, coinAcc = 0, coinPopT = 0, camX = -12, camZ = 0, rageOn = false, bossOn = false, fovK = 0, lastGroan = 0, lastHeart = 0, hint = 0;
function resetWorld() {
  cfx.reset(); bfx.reset(); r6.reset(); lego.reset(); voice.reset();
  for (const z of corpses) freeZ(z.z); corpses.length = 0; corpseLayer.clear(); for (let i = 0; i < ZN; i++) if (slotZ[i]) { freeZ(slotZ[i]); slotZ[i] = null; }
  for (let i = 0; i < PN; i++) if (slotP[i]) { freeP(slotP[i]); slotP[i] = null; }
  P.life.fill(0); bloodDecals.clear(); blockOpen.fill(0); shutOpen = 0; for (const b of blocks) if (b) { b.visible = true; b.position.y = 0; } world.shut.position.y = 0; world.zones.reset();
  for (const w of world.windows) { w.pane.visible = false; w.shards.visible = false; } for (const h of world.holes) { h.cover.visible = true; h.hole.visible = false; } air_ring.length = 0;
  gfx.reset(); shake = freeze = muzzleT = hurtFx = killFlash = boomT = 0; rageOn = bossOn = false; camX = -12; camZ = 0; hint = 0; overReady = false; el.keys.style.display = 'block';
}
let starting = false;
async function startGame() {
  if ((mode !== 'title' && mode !== 'over') || starting || learnOpen) return; starting = true;
  try { await sound.start(); } catch (e) { console.warn('audio unavailable', e); } starting = false; if (mode !== 'title' && mode !== 'over') return; resetWorld(); reinit((Math.random() * 1e9) | 0); mode = 'play'; acc = 0; lastTs = performance.now();
  clearPops(); starsLit = 0; showGame(true); el.title.classList.remove('on'); el.over.classList.remove('on'); el.cross.style.display = 'block'; root.style.cursor = 'none'; sound.music(true, 1);
}
function gameOver(score) {
  mode = 'over'; overAt = clockT; overReady = false; sound.music(false); el.cross.style.display = 'none'; root.style.cursor = 'default';
  const f = blood.view(), newHi = score > hi; if (newHi) { hi = score; localStorage.setItem('deadink.hi', hi); }
  el.over.innerHTML = `<div style="inset:0;background:radial-gradient(ellipse at 50% 46%,rgba(40,0,8,.55),rgba(14,0,6,.92))"></div><div id="ot" style="left:0;top:170px;width:1600px;height:200px"></div>
   <div class="serif" style="left:0;width:1600px;top:376px;text-align:center;font-size:52px">${fmt(score)} points</div>
   <div style="left:0;width:1600px;top:466px;text-align:center">${statsStrip(f, true)}</div>
   <div class="cap w" style="left:0;width:1600px;top:600px;text-align:center">${newHi ? 'new best score' : 'best ' + fmt(hi)}</div>
   <div class="serif blink" id="retry" style="left:0;width:1600px;top:700px;text-align:center;font-size:40px;visibility:hidden">${BTN_KEYS('CLICK')} to try again</div>`; bigTitle($('ot'), "YOU'RE DEAD", { ...RED, width: 900 });
  el.over.style.position = 'absolute'; el.over.classList.add('on');
}
function nearestZombie(f) { let best = 1e9, bx = 0, bz = 0; for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o]) { const d = (f[o + 2] - f[H.PX]) ** 2 + (f[o + 3] - f[H.PZ]) ** 2; if (d < best) { best = d; bx = f[o + 2]; bz = f[o + 3]; } } } return best < 1e9 ? [bx, bz] : null; }

// ---------------------------------------------------------------- events from Blood
function handleEvents(f) {
  const n = f[H.EVN] | 0, px = f[H.PX], pz = f[H.PZ]; f[H.EVN] = 0;
  const pan = (x) => clamp((x - camX) / 16, -1, 1);
  for (let i = 0; i < n; i++) {
    const o = EB + i * ES, t = f[o], x = f[o + 1], z = f[o + 2], a = f[o + 3], b = f[o + 4], c = f[o + 5];
    lego.event(t, x, z, a, b, c);
    if (t >= 70 && voice.event(t, x, z, a, b, c) && t < 80) continue;   // the voice may look at every event from 70 up (E_RTX 100 and E_RTUNE 101 start the radio clips) but only 70 to 79 are its own: the rest go on to the feature modules below
    if ((t >= 24 || t === EV.HIT) && (cfx.event(t, x, z, a, b, c) || bfx.event(t, x, z, a, b, c) || r6.event(t, x, z, a, b, c))) continue;   // E_HIT too: bossfx.js turns hits on the Warden's helmet into sparks
    if (t === EV.SHOT) {
      const g = a | 0, face = b, fx = Math.sin(face), fz = Math.cos(face); muzzleT = g === 4 || g === 9 ? .12 : .07; shake += [.07, .06, .12, .42, .03, .07, .22, .12, .05, .55, .5][g];
      sound.play(GUN_NAMES[g] === 'flamer' ? 'flame' : GUN_NAMES[g], { pan: 0 });
      if (g >= 8) gfx.shot(g, x, z, face, f);
      if (g !== 3 && g !== 4 && g !== 7 && g !== 6 && g < 8) emit(3, px + fx * .5, 1.2, pz + fz * .5, fz * rr(2, 3.6) + fx * -.6, rr(3, 5.5), -fx * rr(2, 3.6) - fz * .6, .8, .05, 1, .85, .35, 0, 24);
      if (g === 3) { for (let k = 0; k < 8; k++) emit(0, x, 1.3, z, fx * rr(2, 9) + rr(-1, 1), rr(-.2, 1), fz * rr(2, 9) + rr(-1, 1), rr(.25, .5), rr(.3, .6), .5, .45, .4, 0, -.5); }
      if (g === 6) emit(3, px + fx * .5, 1.2, pz + fz * .5, fz * rr(2, 3) , rr(3, 5), -fx * rr(2, 3), .8, .05, 1, .85, .35, 0, 24);
    } else if (t === EV.SPLASH) {
      const r = a || 2.6; shake += .35; boomT = .35; boomX = x; boomZ = z; boomCol = [.4, 1.6, .8]; sound.play('zap', { pan: pan(x) });
      for (let k = 0; k < 34; k++) { const an = rr(0, TAU), v = rr(3, 9); emit(1, x + Math.sin(an) * .3, rr(.3, 1.6), z + Math.cos(an) * .3, Math.sin(an) * v, rr(0, 3), Math.cos(an) * v, rr(.3, .65), rr(.16, .34), .35, 1, .6, 1, 3); }
      for (let k = 0; k < 18; k++) { const an = k / 18 * TAU; air_ring.push({ x, z, a: an, t: 0, r }); }
    } else if (t === EV.IMPACT) {
      const shut = a === 1, dxn = -b, dzn = -c; sound.play(shut ? 'ping' : 'chip', { pan: pan(x), gain: .85, rate: 1 + rr(-.1, .12) });
      for (let k = 0; k < 7; k++) emit(1, x, 1.25 + rr(-.2, .2), z, dxn * rr(1, 5) + rr(-2, 2), rr(.5, 3), dzn * rr(1, 5) + rr(-2, 2), rr(.15, .35), rr(.07, .13), 1, .85, .4, 1, 14);
      for (let k = 0; k < 2; k++) emit(0, x, 1.25, z, dxn * rr(.3, 1.2) + rr(-.4, .4), rr(.2, .8), dzn * rr(.3, 1.2) + rr(-.4, .4), rr(.3, .5), rr(.3, .5), .62, .58, .56, 0, -.6);
    } else if (t === EV.HIT) {
      const kind = a | 0; spray(x, z, b, c, bigKind(kind) ? 3 : 5, 6, 1.1); mist(x, z, 1, .45); sound.play('hit', { pan: pan(x), gain: kind === 3 ? 1.2 : 1 }); crossFx('hit');
      if (Math.random() < .5) bloodDecals.add(x + b * rr(.6, 2), z + c * rr(.6, 2), rr(.5, 1.1), rr(0, TAU), rr(.6, 1));
    } else if (t === EV.KILL) {
      const kind = (a % 10) | 0, combo = Math.max(1, (a / 10) | 0), big = bigKind(kind); spray(x, z, b, c, big ? 46 : 30, big ? 10 : 8.5); chunks(x, z, b, c, big ? 14 : 7); mist(x, z, big ? 9 : 5, big ? 1.1 : .8);
      bloodDecals.add(x, z, rr(1.7, 2.5) * (big ? 1.6 : 1), rr(0, TAU), 1); for (let k = 0; k < (big ? 6 : 3); k++) bloodDecals.add(x + b * rr(.5, 3) + rr(-.8, .8), z + c * rr(.5, 3) + rr(-.8, .8), rr(.9, 1.9), rr(0, TAU), rr(.65, 1));
      killFlash = .16; killX = x; killZ = z; freeze = Math.max(freeze, kind === 3 ? .22 : big ? .07 : .028); shake += kind === 3 ? 1.1 : big ? .35 : .09;
      sound.play('kill', { pan: pan(x), gain: big ? 1.25 : 1, rate: big ? .8 : 1 }); crossFx('kill'); sound.play('splat', { pan: pan(x) });
      scorePop(ZK_PTS[kind] * combo, x, 2.2, z, combo, kind, b, c);
      for (let k = 0; k < (big ? 16 : 6); k++) emit(1, x + rr(-.3, .3), rr(1.2, 2), z + rr(-.3, .3), rr(-2.6, 2.6) + b * 2, rr(3.5, 7.5), rr(-2.6, 2.6) + c * 2, rr(.45, .85), rr(.14, .26), 1, .85, .28, 1, 11);
    } else if (t === EV.PICKUP) {
      const kind = a | 0;
      if (kind === 0) { coinAcc += b; coinChain++; coinChainT = .45; sound.play('coin', { rate: 1 + Math.min(coinChain, 9) * .05, jitter: .01 }); }
      else { sound.play('pickup'); pop(['', b > 1 ? 'MAX AMMO!' : 'AMMO', 'HEALTH +' + b, 'RAGE!', 'SHOTGUN!', 'FLAMETHROWER!', 'MINIGUN!'][kind], px, 3, pz, kind === 2 ? '#7aff9a' : '#ffffff', 32); boomT = .14; boomX = px; boomZ = pz; boomCol = kind === 2 ? [.4, 1.4, .6] : [1.2, 1.2, 1.4]; }
    } else if (t === EV.HURT && mode !== 'title') { hurtFx = .5; shake += .4; sound.play('hurt'); spray(px, pz, b === 0 ? 0 : (px - b) * .3, (pz - c) * .3, 8, 5, 1.2); bloodDecals.add(px + rr(-.5, .5), pz + rr(-.5, .5), rr(.8, 1.4), rr(0, TAU), .9); }
    else if (t === EV.GATE) { banner('Zone ' + (a | 0) + ' open', ZONE_SUB[(a | 0) - 1] || ''); sound.play('gate'); shake += 1; boomT = .5; boomX = x; boomZ = 0; boomCol = [1.6, 1.2, .5]; for (let k = 0; k < 40; k++) emit(0, x + rr(-1, 1), rr(.2, 2.5), rr(-9, 9), rr(-2, 2), rr(.5, 3), rr(-2, 2), rr(.8, 1.6), rr(.9, 1.7), .55, .5, .5, 0, -.5); pop('-' + fmt(b), px, 3, pz, '#ff7a6a', 28); }
    else if (t === EV.WAVE) { const w = a | 0; banner(w % 5 === 0 ? 'Boss wave ' + w : 'Wave ' + w, fmt(b) + ' of the dead', w % 5 === 0 ? 'red' : 'gold'); sound.play('wave'); }
    else if (t === EV.BOSS) { sound.play('boss'); shake += .8; bossOn = true; banner(BOSSES[a | 0], 'boss wave ' + (f[H.WAVE] | 0) + ' · ' + BOSS_TAGS[a | 0], 'red'); }
    else if (t === EV.OVER) { sound.play('over'); gameOverPending = a; }
    else if (t === EV.PERK) { const id = a | 0, lv = b | 0; banner(PERKS[id].name + ' ' + ['', 'I', 'II', 'III', 'IV'][lv], 'bought for ' + fmt(c) + ' coins'); sound.play('upgrade'); boomT = .5; boomX = px; boomZ = pz; boomCol = hexRGB(PERKS[id].color, 1.6); burst(px, pz, hexRGB(PERKS[id].color, 1)); perkFlash = 1; }
    else if (t === EV.WALL) { const g = a | 0; banner(GUN_LABEL[g], c ? 'ammo refilled' : 'bought for ' + fmt(b) + ' coins'); sound.play(c ? 'reload' : 'pickup'); boomT = .3; boomX = px; boomZ = pz; boomCol = [1.4, 1.3, .6]; }
    else if (t === EV.PAP) { const lv = a | 0; banner('PACK-A-PUNCHED', GUN_LABEL[c | 0] + ' ' + ['', 'I', 'II', 'III'][lv] + ' · ' + fmt(b) + ' coins'); sound.play('upgrade'); sound.play('rage', { gain: .6 }); shake += .7; boomT = .8; boomX = px; boomZ = pz; boomCol = [1.2, .6, 2]; burst(px, pz, [.7, .4, 1]); burst(px, pz, [1, .8, .3]); }
    else if (t === EV.SWITCH) { sound.play('reload', { gain: .5, rate: 1.25 }); }
    else if (t === EV.DENY) { sound.play('empty'); msgLock = performance.now() + 900; say('not enough coins'); }
    else if (t === EV.BOSSATK) { bossAttack(a | 0, x, z, b, c); }
    else if (t === EV.EMPTY) sound.play('empty'); else if (t === EV.RELOAD) sound.play('reload');
    else if (t === EV.RAGE) { sound.play('rage'); banner('Rage', 'double damage, double speed', 'red'); }
    else if (t === EV.CLEAR) { pop('WAVE CLEAR', px, 3.2, pz, '#9fe8ff', 34); }
    else if (t === EV.SPAWN) { spawnFx(x, z, pan(x)); if (clockT - lastGroan > .7 && Math.random() < .3) { lastGroan = clockT; sound.play('groan', { pan: pan(x), gain: .8, rate: a === 2 || a === 3 ? .7 : 1 }); } }
  }
}
let gameOverPending = -1;
const air_ring = [];   // expanding rings of light for the ray gun blast
// the dead breaking in: glass out of a shop window (and the pane stays broken), or up through a manhole
function nearestOf(list, x, z) { let b = null, bd = 1e9; for (const w of list) { const d = (w.x - x) ** 2 + (w.z - z) ** 2; if (d < bd) { bd = d; b = w; } } return b; }
function glassBurst(x, y, z, dx, dz, n) { for (let k = 0; k < n; k++) emit(3, x + (dz ? rr(-1, 1) : 0) + rr(-.2, .2), y + rr(-.8, .8), z + (dx ? rr(-1, 1) : 0) + rr(-.2, .2), dx * rr(1, 6) + rr(-1.2, 1.2), rr(.5, 4), dz * rr(1, 6) + rr(-1.2, 1.2), rr(.5, 1.1), rr(.05, .12), .75, .92, 1, 1, 16); }
function spawnFx(x, z, pn) {
  const site = siteOf(x, z);
  if (site === 1 || site === 2) {
    const w = nearestOf(world.windows.filter((q) => (site === 1) === (q.face === 'n')), x, z); if (w) { w.pane.visible = true; w.shards.visible = true; }
    if (world.bar && world.bar.spawn(x, z)) { /* boards in front of the glass: barfx.js draws the muffled version */ } else if (site === 1) { glassBurst(x, 1.4, -10.5, 0, 1, 34); mist(x, -10.2, 4, 1.1); } else { glassBurst(-19.3, 1.4, z, 1, 0, 34); mist(-19, z, 4, 1.1); }
    shake += .16; sound.play('glass', { pan: pn, gain: .9 }); sound.play('spawn', { pan: pn, gain: .6 });
  } else if (site === 3) {
    const h = nearestOf(world.holes, x, z); if (h) { h.cover.visible = false; h.hole.visible = true; }
    for (let k = 0; k < 16; k++) emit(0, x + rr(-.5, .5), .1, 7.4 + rr(-.5, .5), rr(-1.6, 1.6), rr(1, 3.4), rr(-1.6, 1.6), rr(.5, .9), rr(.5, .9), .6, .58, .6, 0, 3);
    mist(x, 7.4, 3, .9); sound.play('spawn', { pan: pn, gain: .8 });
  } else mist(x, z, 2, .9);
}
function burst(x, z, c) { for (let k = 0; k < 34; k++) emit(1, x + rr(-.4, .4), rr(.3, 1.8), z + rr(-.4, .4), rr(-3.4, 3.4), rr(2, 7), rr(-3.4, 3.4), rr(.6, 1.1), rr(.16, .34), c[0], c[1], c[2], 1, 8); }
// boss attacks: a ring that warns, a shock wave, a line before a charge, a purple glow before it calls for help
const bossFx = [];
Object.assign(ctx, { shake: (v) => { shake += v; }, boom: (x, z, col, d = .4) => { boomT = Math.max(boomT, d); boomX = x; boomZ = z; boomCol = col; }, freeze: (d) => { freeze = Math.max(freeze, d); }, yaw: (i) => yawZ[i], cross: () => crossFx('hit') });   // for bossfx.js (it keeps ctx and reads these when it needs them)
function bossAttack(code, x, z, b, c) {
  if (code === 1) { bossFx.push({ k: 'warn', x, z, t: 0, d: b || .9, r: 7 }); sound.play('rage', { gain: .55, rate: .7 }); }
  else if (code === 2) { bossFx.push({ k: 'shock', x, z, t: 0, d: .55, r: b || 7 }); shake += 1.3; boomT = .45; boomX = x; boomZ = z; boomCol = [1.7, 1, .5]; sound.play('gate', { gain: .8, rate: 1.3 }); sound.play('boss', { gain: .6, rate: 1.5 }); for (let k = 0; k < 40; k++) { const a = rr(0, TAU), v = rr(3, 9); emit(0, x + Math.sin(a), rr(.1, .8), z + Math.cos(a), Math.sin(a) * v, rr(.5, 2), Math.cos(a) * v, rr(.5, 1), rr(.8, 1.5), .55, .5, .5, 0, -1); } }
  else if (code === 3) { bossFx.push({ k: 'aim', x, z, t: 0, d: b || .8 }); sound.play('rage', { gain: .6, rate: .85 }); }
  else if (code === 6) { bossFx.push({ k: 'dash', x, z, t: 0, d: 1.3, dx: b, dz: c }); sound.play('boss', { gain: .7, rate: 1.2 }); shake += .5; }
  else if (code === 4) { bossFx.push({ k: 'summon', x, z, t: 0, d: 1 }); sound.play('wave', { gain: .5, rate: .6 }); }
  else if (code === 5) { burst(x, z, [.7, .3, 1]); for (let k = 0; k < 6; k++) { const a = k * 1.05; burst(x + Math.sin(a) * 4, z + Math.cos(a) * 4, [.6, .25, .9]); } sound.play('boss', { gain: .5, rate: .9 }); shake += .6; }
}
function drawBossFx(f, dt) {
  for (let i = bossFx.length - 1; i >= 0; i--) {
    const q = bossFx[i]; q.t += dt; const u = q.t / q.d; if (u >= 1) { bossFx.splice(i, 1); continue; }
    const bo = f[H.BIDX] | 0, bz = ZB + bo * ZS, bx = f[bz + 2], bzz = f[bz + 3]; const cx = f[bz] ? bx : q.x, cz = f[bz] ? bzz : q.z;
    if (q.k === 'warn') { for (let k = 0; k < 28; k++) { const a = k / 28 * TAU; air.put(1, cx + Math.sin(a) * q.r * (.4 + .6 * u), .15, cz + Math.cos(a) * q.r * (.4 + .6 * u), .55, 1, .22 + .3 * u, .1, .35 + .5 * u, { add: 1 }); } air.put(1, cx, .2, cz, 4 + 3 * u, 1, .2, .1, .25 * u, { add: 1 }); }
    else if (q.k === 'shock') { const r = q.r * Math.min(1, u * 1.6); for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; air.put(1, q.x + Math.sin(a) * r, .3, q.z + Math.cos(a) * r, 1.1 * (1 - u * .5), 1, .7, .35, .9 * (1 - u), { add: 1 }); } }
    else if (q.k === 'aim') { const dx = f[H.PX] - cx, dz = f[H.PZ] - cz, d = Math.hypot(dx, dz) || 1; for (let k = 1; k < 18; k++) air.put(1, cx + dx / d * k * 1.1, .15, cz + dz / d * k * 1.1, .4, 1, .3, .15, .5 * u + .15, { add: 1 }); }
    else if (q.k === 'dash') { if (Math.random() < .8) emit(0, cx, rr(.3, 1.2), cz, -q.dx * rr(1, 4) + rr(-1, 1), rr(.3, 1.5), -q.dz * rr(1, 4) + rr(-1, 1), rr(.4, .8), rr(.8, 1.6), .55, .5, .5, 0, -1); air.put(1, cx, 1.5, cz, 3, 1, .5, .2, .35, { add: 1 }); }
    else if (q.k === 'summon') { for (let k = 0; k < 10; k++) air.put(1, cx + Math.sin(k + q.t * 6) * 2 * (1 - u), .4 + k * .5 * u, cz + Math.cos(k + q.t * 6) * 2 * (1 - u), .6, .65, .3, 1, .6, { add: 1 }); air.put(1, cx, 2.5, cz, 3 + 2 * u, .6, .25, 1, .4, { add: 1 }); }
  }
  const bm = r6.mods[4]; if (bm && bm.sprites) bm.sprites(air, f, dt);   // the two round 6 bosses draw their warnings, rings and bars here (bossfx.js)
}

// ---------------------------------------------------------------- per-frame visuals
const smooth01 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const _m = new THREE.Matrix4(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _p = new V3(), _sc = new V3(1, 1, 1), _X = new V3(1, 0, 0), _Y = new V3(0, 1, 0);
// the dead: instances of baked meshes (corpses.js). A rig that cannot be baked (not built from plain kit meshes) falls back to the old way: a rig that lies down, at most 20.
const crowd = createCrowd({ scene, stage });
const corpseLayer = createCorpseLayer({ scene, stage, crowd, shadows, state: () => blood.view(), decals: (x, z, s, r, d, k) => bloodDecals.add(x, z, s, r, d, k), freeRig: (z) => freeZ(z), rr,
  land: (x, z, sp, kind) => { const k = Math.min(1.5, sp / 5); for (let i = 0, n = 2 + (k * 3 | 0); i < n; i++) emit(0, x + rr(-.3, .3), .1, z + rr(-.3, .3), rr(-1.2, 1.2), rr(.2, .7), rr(-1.2, 1.2), rr(.25, .45), rr(.18, .34) * (1 + k * .4), .48, .45, .47, 0, -.8); if (sp > 3) bloodDecals.add(x + rr(-.3, .3), z + rr(-.3, .3), rr(.5, 1) * (.7 + k * .4), rr(0, TAU), .8); if (kind >= 2) shake += .22 * k; } });   // a body thrown by a hit lands: dust, a stain, and for the heavy ones a thud
{ const rigs = []; for (const k of KINDS) for (let v = 0; v < 6; v++) { if (k === 'saboteur') continue; try { rigs.push(makeZombie(k, null, v)); } catch (e) { console.warn('no crowd look for', k, e); } } crowd.prewarm(rigs); corpseLayer.prewarm(rigs); for (const z of rigs) z.g.traverse((o) => { if (o.isMesh && !o.userData.hull && o.geometry.attributes.position.count > 30) hullOf(o.geometry); }); }   // and the red outline shells of every look: they were built the first time each look was aimed at, ~185 of them in the first minute of a run   // every look is built and drawn once while the title is up
{ const rigs = ['warden', 'wardenbare', 'houndmaster'].map((k) => makeZombie(k, null, 0)); crowd.prewarm(rigs); corpseLayer.prewarm(rigs); for (const z of rigs) z.g.traverse((o) => { if (o.isMesh && !o.userData.hull && o.geometry.attributes.position.count > 30) hullOf(o.geometry); }); }   // round 6: the Warden (with and without his helmet) and the Houndmaster
// how hard each gun throws the dead (0 to 1: a minigun bullet drops them, a shotgun blast or the ray gun throws them across the street); a kill by a blast is 1.25 and flies away from the centre
const THROW = [.30, .26, .45, 1.0, .15, .22, .65, .8, .2, .85, .9];
function hitOf(f, x, z, dx, dz, kind) {
  const bullet = dx * dx + dz * dz > .01;   // a kill with no direction (fire, ice) was not a hit: the body only slumps
  let F = bullet ? (f[XAR.UNARMED] > .5 ? (f[XAR.SWK] === 2 ? .62 : .34) : THROW[f[H.TLEFT] > 0 ? f[H.TGUN] | 0 : f[H.GUN] | 0] ?? .3) : .12, ux = dx, uz = dz;
  for (let e = 0; e < blastLog.length; e++) { const b = blastLog[e], d = Math.hypot(x - b.x, z - b.z); if (d < b.r + 1.2) { F = 1.25; if (d > .05) { ux = (x - b.x) / d; uz = (z - b.z) / d; } break; } }
  const last = mode === 'play' && f[H.LEFT] < .5 && f[H.WAVE] > 0;   // the last of a wave: it flies further, in slow motion
  return { f: last ? Math.max(F, .95) : F, slow: last ? .4 : 1, ux, uz, last };
}
function makeCorpse(zomb, x, z, kind, dx, dz, yaw, hit) {
  const sp = bigKind(kind) ? 1.6 : rr(2.2, 4.4); if (hit) { dx = hit.ux; dz = hit.uz; if (dx * dx + dz * dz < .01) { dx = -Math.sin(yaw); dz = -Math.cos(yaw); } if (hit.last) freeze = Math.max(freeze, .1); } if (corpseLayer.add(zomb, x, z, kind, dx, dz, sp, hit)) return;
  poseZombie(zomb, 1.3, 2, .35); corpses.push({ z: zomb, x, zz: z, vx: dx * sp, vz: dz * sp, t: 0, yaw: Math.atan2(dx, dz) + rr(-.5, .5) + Math.PI, kind, drag: 0 });
  if (corpses.length > 20) { const old = corpses.shift(); freeZ(old.z); }
}
function updateCorpses(dt) {
  corpseLayer.update(dt);
  for (const c of corpses) { c.t += dt; const k = smooth01(c.t / .28); c.vx *= 1 - dt * 5; c.vz *= 1 - dt * 5; c.x += c.vx * dt; c.zz += c.vz * dt; c.drag += dt;
    if (c.t < .6 && c.drag > .07) { c.drag = 0; bloodDecals.add(c.x, c.zz, rr(.5, 1), rr(0, TAU), .8); }
    c.z.g.position.set(c.x, lerp(0, ZK_LIFT[c.kind], k), c.zz); c.z.g.rotation.set(-Math.PI / 2 * k, c.yaw, 0, 'YXZ'); shadows.add(c.x, c.zz, bigKind(c.kind) ? 1.3 : .8); }
}
const ZRAD = [.62, .55, 1.0, 2.1, .66, .5, .62, .68]; let camOv = null, aimTarget = -1;
function updateZombies(f, dt) {
  aimTarget = -1; if (mode === 'play' && mouse.moved) { let bd = 1e9; const ax = f[H.IN_AX], az = f[H.IN_AZ]; for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (!f[o]) continue; const r = ZRAD[f[o + 1] | 0] + .4, d = (f[o + 2] - ax) ** 2 + (f[o + 3] - az) ** 2; if (d < r * r && d < bd) { bd = d; aimTarget = i; } } }
  OUTM.uniforms.uGlow.value = 1.3 + .5 * Math.sin(clockT * 13); { const c = aimTarget >= 0 ? '#ff3a2e' : '#fff'; if (el.cross._c !== c) { el.cross._c = c; el.cross.style.setProperty('--c', c); } }
  for (let i = 0; i < ZN; i++) {
    const o = ZB + i * ZS; let z = slotZ[i];
    if (f[o]) {
      const kind = rigOf(f, o);
      if (!z || z.kind !== kind) { const keep = z && isBossRig(z.kind) && isBossRig(kind), b0 = bornZ[i], y0 = yawZ[i], s0 = siteZ[i]; if (z) freeZ(z); z = slotZ[i] = takeZ(kind); bornZ[i] = keep ? b0 : clockT; yawZ[i] = keep ? y0 : f[o + 11]; siteZ[i] = keep ? s0 : siteOf(f[o + 2], f[o + 3]); }
      yawZ[i] += angDiff(yawZ[i], f[o + 11]) * Math.min(1, dt * 10);
      const su = clamp((clockT - bornZ[i]) / (siteZ[i] === 3 ? .9 : .62), 0, 1), e = su * su * (3 - 2 * su), site = su < 1 ? siteZ[i] : 0, born = site ? 1 : smooth01((clockT - bornZ[i]) / .4), fl = f[o + 7], isBoss = isBossRig(kind), bs = isBoss ? BOSS_SCALE[f[H.BKIND] | 0] * (1 + .04 * Math.min(5, f[H.BTIER] | 0)) : 1, bst = isBoss ? f[H.BSTATE] : 0, wind = bst === 1 || bst === 2 || bst === 5 ? 1 + .07 * Math.sin(clockT * 34) : 1, sc = (.4 + .6 * born) * (1 + fl * 1.1) * bs * wind;
      let X = f[o + 2], Y = -(1 - born) * .6, Zp = f[o + 3], pitch = 0;
      if (site === 1) { Zp -= (1 - e) * 1.35; Y = (1 - e) * .85 + Math.sin(su * Math.PI) * .75; pitch = (1 - e) * .95; } else if (site === 2) { X -= (1 - e) * 1.35; Y = (1 - e) * .85 + Math.sin(su * Math.PI) * .75; pitch = (1 - e) * .95; } else if (site === 3) { Y = -(1 - e) * 1.8; pitch = (1 - e) * .35; }
      z.g.position.set(X, Y, Zp); z.g.rotation.set(pitch, yawZ[i], 0, 'YXZ'); setOutline(z, i === aimTarget); z.g.scale.set(sc * (1 - fl * .8), sc, sc * (1 - fl * .8)); poseZombie(z, f[o + 8] / (kind === 'runner' ? 7.4 : 3.6), i); cfx.zombie(i, z, f); bfx.zombie(i, z, f); r6.zombie(i, z, f);
      shadows.add(f[o + 2], f[o + 3], kind === 'brute' ? 1.2 : isBossRig(kind) ? 1.7 * bs * 1.3 : ZK_SHADOW[f[o + 1] | 0]);
    } else if (z) {
      const x = z.g.position.x, zz = z.g.position.z, kind = kindIdx(z.kind); let dx = Math.sin(yawZ[i]) * -1, dz = Math.cos(yawZ[i]) * -1;
      // knock direction: the kill event for this body, found by position
      for (let e = 0; e < killLog.length; e++) { const k = killLog[e]; if ((k.x - x) ** 2 + (k.z - zz) ** 2 < .6) { dx = k.dx; dz = k.dz; break; } }
      setOutline(z, false); z.g.scale.set(1, 1, 1); slotZ[i] = null; makeCorpse(z, x, zz, kind, dx, dz, yawZ[i], hitOf(f, x, zz, dx, dz, kind));
    }
  }
}
let killLog = [], blastLog = [];
const PCOL = [null, [1, .85, .3], [.4, 1, .55], [1, .25, .25], [1, .7, .3], [1, .5, .2], [.6, .8, 1]];
function updatePickups(f, dt) {
  let nc = 0, ns = 0, nk = 0; const t = clockT, M = drops;
  for (let i = 0; i < PN; i++) {
    const o = PB + i * PS; let g = slotP[i];
    if (f[o] && (f[o + 1] === 8 || f[o + 1] === 9 || f[o + 1] === 10)) { if (g) { freeP(g); slotP[i] = null; } continue; }   // generator parts: basefx.js draws them; the gun that flew out of the trunk (kind 10): arsenalfx.js
    if (f[o]) {
      const kind = f[o + 1] | 0, x = f[o + 2], z = f[o + 3], ph = f[o + 6], val = f[o + 4], life = f[o + 5], age = (kind === 0 ? 40 : 16) - life;
      const u = Math.min(1, age / .5), b2 = Math.max(0, age - .5) / .22, rise = Math.sin(u * Math.PI) * (1 - u * .35) * 1.5 + (b2 < 1 ? Math.sin(b2 * Math.PI) * .3 : 0), blink = life > 4 || Math.floor(t * 9) % 2 === 0;
      if (kind === 0) {
        if (g) { freeP(g); slotP[i] = null; }
        if (blink && nc + ns + nk < 118) {
          const spin = ph * 1.7 + i;
          if (val >= 300) { _qa.setFromAxisAngle(_Y, spin * .5); _m.compose(_p.set(x, .12 + rise + Math.sin(ph) * .04, z), _qa, _sc.set(1.5, 1.5, 1.5)); M.cash.setMatrixAt(nk, _m); M.note.setMatrixAt(nk++, _m); air.put(1, x, .55, z, 1.1, .5, 1, .4, .35, { add: 1 }); }
          else if (val >= 60) { _qa.setFromAxisAngle(_Y, spin * .8); _m.compose(_p.set(x, .08 + rise + Math.sin(ph) * .04, z), _qa, _sc.set(1.25, 1.25, 1.25)); M.stack.setMatrixAt(ns++, _m); air.put(1, x, .5, z, .8, 1, .8, .25, .34, { add: 1 }); }
          else { _qa.setFromAxisAngle(_Y, spin); _qb.setFromAxisAngle(_X, Math.PI / 2 - .6); _qa.multiply(_qb); const big = val >= 30 ? 1.7 : 1.4; _m.compose(_p.set(x, .55 + rise + Math.sin(ph) * .07, z), _qa, _sc.set(big, big, big)); M.coin.setMatrixAt(nc++, _m); air.put(1, x, .6, z, .5 * big, 1, .8, .25, .32, { add: 1 }); }
          if (Math.sin(t * 3 + i * 2.1) > .93) air.put(1, x + Math.sin(i + t) * .25, .75 + Math.sin(t * 7 + i) * .2, z + Math.cos(i * 3 + t) * .2, .26, 1, .98, .75, .95, { add: 1 });   // a glint
        }
      } else {
        if (!g) { g = slotP[i] = takeP(kind); } g.visible = blink;
        const maxAmmo = kind === 1 && val >= 2;   // MAX AMMO (the last hound of a dog round): the ammo box, bigger, gold, with a tall beam
        g.position.set(x, .95 + Math.sin(ph) * .16 + rise, z); g.userData.inner.rotation.y = ph * .7; g.scale.setScalar(maxAmmo ? 1.75 : 1); shadows.add(x, z, .6);
        const c = maxAmmo ? [1, .82, .3] : PCOL[kind] || [1, 1, 1], pu = .7 + .3 * Math.sin(t * 4 + i);
        if (maxAmmo) { air.put(1, x, 1.2, z, 3.2, 1, .8, .25, .3 * pu, { add: 1 }); air.put(3, x, 3.4, z, .5, 1, .85, .3, .3 * pu, { add: 1, sy: 8 }); }
        for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + t * 1.3; air.put(1, x + Math.cos(a) * .95, .08, z + Math.sin(a) * .95, .22, c[0], c[1], c[2], .75 * pu, { add: 1 }); }   // a ring on the ground
        air.put(1, x, 1.1, z, 1.6, c[0], c[1], c[2], .42, { add: 1 }); air.put(3, x, 2.3, z, .26, c[0], c[1], c[2], .16 * pu, { add: 1, sy: 4.4 });   // glow and a column of light
        if (Math.random() < .25) air.put(1, x + rr(-.5, .5), .3, z + rr(-.5, .5), .2, c[0], c[1], c[2], .9, { add: 1, vel: [0, 2.6, 0] });
      }
    } else if (g) { freeP(g); slotP[i] = null; }
  }
  for (const [im, n] of [[M.coin, nc], [M.stack, ns], [M.cash, nk], [M.note, nk]]) { im.count = n; im.instanceMatrix.needsUpdate = true; }
}
function drawBullets(f) {
  const pt = f[H.TLEFT] > 0 ? 0 : f[H.LEVEL] | 0, tc = pt === 2 ? [.55, .9, 1] : pt === 1 ? [.8, .5, 1] : [1, .9, .55], tg = pt === 2 ? [.4, .8, 1] : pt === 1 ? [.7, .35, 1] : [1, .75, .35];
  for (let i = 0; i < BN; i++) { const o = BB + i * BS; if (!f[o] || f[o + 9] >= 2) continue; const x = f[o + 1], z = f[o + 2], vx = f[o + 3], vz = f[o + 4];   // owner 2 and up: a bullet of the round 6 guns, drawn by gunfx.js
    if (f[o + 7] >= 150) { const w = .9 + .16 * Math.sin(clockT * 34 + i); air.put(1, x, 1.25, z, w, .3, 1, .55, .9, { add: 1 }); air.put(1, x, 1.25, z, .5, .85, 1, .92, 1, { add: 1 }); air.put(2, x, 1.25, z, .2, .9, 1, .95, 1, { add: 1, vel: [vx * .06, 0, vz * .06] }); if (Math.random() < .6) emit(1, x + rr(-.25, .25), 1.25 + rr(-.25, .25), z + rr(-.25, .25), rr(-1, 1), rr(-1, 1), rr(-1, 1), .35, .2, .3, 1, .5, 1, 0); }
    else if (f[o + 7] >= 50) { const age = 1 - f[o + 5] / .42; air.put(0, x, 1.1, z, .35 + age * 1.3, 1, .5 + .35 * (1 - age), .12, .75 * (1 - age * .8), { add: 1 }); air.put(1, x, 1.1, z, .8, 1, .6, .15, .25, { add: 1 }); }
    else { air.put(2, x, 1.25, z, .07 + pt * .02, tc[0], tc[1], tc[2], .95, { add: 1, vel: [vx * .05, 0, vz * .05] }); air.put(1, x, 1.25, z, .24 + pt * .08, tg[0], tg[1], tg[2], .8, { add: 1 }); } }
}
function updateGates(f, dt) {
  const zones = f[H.ZONES], target = [zones >= 2 ? 1 : 0, zones >= 3 ? 1 : 0, zones >= 4 ? 1 : 0];
  for (const k of [0, 2]) { blockOpen[k] += (target[k] - blockOpen[k]) * Math.min(1, dt * 2.2); const b = blocks[k]; b.position.y = -blockOpen[k] * 2.6; b.visible = blockOpen[k] < .98; if (target[k] && blockOpen[k] < .9 && Math.random() < .5) emit(0, gateX[k] + rr(-.6, .6), rr(.1, 1), rr(-10, 10), rr(-1, 1), rr(.3, 1.2), rr(-1, 1), rr(.6, 1), rr(.8, 1.4), .5, .48, .5, 0, -.5); }
  const bflash = 1 - softBlink(clockT * 2.6 * Math.PI); for (const b of blocks) if (b && b.visible) for (const bm of b.userData.beacons) bm.uniforms.uGlow.value = .15 + 1.55 * bflash;   // (fades in and out, it does not snap)
  shutOpen += (target[1] - shutOpen) * Math.min(1, dt * 2.4); world.shut.position.y = shutOpen * 4.1; world.shut.visible = shutOpen < .97;
  for (let k = 0; k < gatePads.length; k++) { const open = zones > k + 1, afford = f[H.COINS] >= f[H.PRICE0 + k], pulse = 1 + Math.sin(clockT * 4) * .04; gatePads[k].set(zones !== k + 1, afford); gatePads[k].r.scale.set(pulse, 1, pulse); gatePads[k].g.scale.set(pulse, 1, pulse); }
  if (zones < 4) for (let z = -9; z <= 9; z += 6) if (zones <= 3 && (zones === 1 || zones === 3)) air.put(1, gateX[zones - 1], 3.5, z, 1.1, 1, .15, .15, .5 + .35 * Math.sin(clockT * 5 + z), { add: 1 });
  world.zones.update(f, dt, clockT);
}
let stepT = 0;
function heroFx(f, dt) {
  if (mode !== 'play') return; const vx = f[H.PVX], vz = f[H.PVZ], sp = Math.hypot(vx, vz), lvl = f[H.PERK + 2] | 0; if (sp < 1.4) return; const dx = vx / sp, dz = vz / sp, X = f[H.PX], Z = f[H.PZ]; stepT -= dt;
  if (stepT <= 0) { stepT = .14 - Math.min(sp, 9) * .004; for (const q of [-1, 1]) emit(0, X - dx * .3 + dz * q * .18, .1, Z - dz * .3 - dx * q * .18, -dx * rr(.2, 1) + rr(-.3, .3), rr(.25, .7), -dz * rr(.2, 1) + rr(-.3, .3), rr(.35, .55), rr(.22, .4) * (1 + lvl * .18), .56, .52, .5, 0, -.8); }
  for (let k = 0; k < lvl; k++) if (Math.random() < .75) emit(3, X - dx * .5 - dz * rr(-.45, .45), rr(.2, 1.5), Z - dz * .5 + dx * rr(-.45, .45), -dx * rr(8, 13), 0, -dz * rr(8, 13), rr(.16, .26), rr(.05, .09), .35, 1, .55, 1, 0);   // green speed lines
}
function updateHero(f, dt) {
  heroFx(f, dt);
  const fists = f[XAR.UNARMED] > .5, kind = fists ? 'fists' : GUN_NAMES[f[H.TLEFT] > 0 ? f[H.TGUN] | 0 : f[H.GUN] | 0];
  if (kind !== heroGun) { heroGun = kind; if (fists) { if (hero.gun) { hero.torso.remove(hero.gun); hero.gun = null; hero.gunKind = ''; } } else equip(hero, kind); }   // empty hands: no gun in the rig
  if (!hero.wraps) { addWraps(hero); addBandolier(hero); } hero.wraps.set(fists); hero.sling.set(f[XAR.BAND] | 0);
  const moving = Math.hypot(f[H.PVX], f[H.PVZ]) > .8;
  if (fists) poseFists(hero, clockT * 2.4, { swt: f[XAR.SWT], swk: f[XAR.SWK], moving }); else (moving ? poseRun : poseShoot)(hero, clockT * 2.4, 0);
  heroTick(hero, clockT * 2.4, Math.hypot(f[H.PVX], f[H.PVZ]));
  hero.torso.rotation.x += f[H.RECOIL] * .12; hero.g.position.set(f[H.PX], 0, f[H.PZ]); hero.g.rotation.y = f[H.FACE]; hero.g.visible = !(f[H.HURT] > 0 && Math.floor(clockT * 22) % 2 === 0); shadows.add(f[H.PX], f[H.PZ], .85);
}
let ammoMax = 1, lastGunId = -1, lastCombo = 1, lastHp = -1, lastWaveShown = -1, lastSlots = '', lastPerks = '', lastOpen = 1;
const ROMAN = ['', 'I', 'II', 'III', 'IV'];
function updateHud(f, dt) {
  const wv = f[H.WAVE] | 0;
  if (wv !== lastWaveShown) { lastWaveShown = wv; put(el.waveN, wv); el.waveN.classList.remove('wavepulse'); void el.waveN.offsetWidth; el.waveN.classList.add('wavepulse'); }
  const showTab = tabHeld && mode === 'play'; if (showTab !== el.tab._on) { el.tab._on = showTab; el.tab.classList.toggle('on', showTab); hud.classList.toggle('tabon', showTab); } if (showTab) { const sg = statsStrip(f, true); if (sg !== tabSig) { tabSig = sg; el.tab.innerHTML = `<div class="tabbox"><div class="serif" style="font-size:44px;text-align:center;margin-bottom:18px">still breathing</div>${sg}</div>`; } }
  put(el.waveLeft, f[H.BREAK] > 0 ? 'next wave in ' + Math.ceil(f[H.BREAK]) : (f[H.LEFT] | 0) + ' left');
  const heat = clamp(Math.ceil(wv / 2), 1, 5); if (heat !== starsLit) { if (heat > starsLit && starsLit) { const g = SKULLS[heat - 1]; g.classList.remove('skpop'); void g.getBoundingClientRect(); g.classList.add('skpop'); } starsLit = heat; SKULLS.forEach((q, i) => q.classList.toggle('on', i < heat)); }
  put(el.coins, '$' + String(Math.floor(f[H.COINS])).padStart(6, '0'));
  if (!popLive.length || shownScore > f[H.SCORE]) shownScore = f[H.SCORE]; put(el.score, fmt(shownScore));
  put(el.hp, Math.ceil(f[H.HP])); const hpf = clamp(f[H.HP] / Math.max(1, f[H.MAXHP]), 0, 1); if (hpf !== lastHp) { lastHp = hpf; el.vfill.style.width = (hpf * 100).toFixed(1) + '%'; el.vitals.classList.toggle('low', hpf <= .3); el.vitals.style.setProperty('--beat', (0.45 + hpf * 0.75).toFixed(2) + 's'); }
  const cb = f[H.COMBO], ct = cb > 1 && f[H.COMBOT] > 0 ? 'COMBO x' + cb : ''; if (el.combo._t !== ct) { if (ct && cb > lastCombo) { el.combo.classList.remove('bump'); void el.combo.offsetWidth; el.combo.classList.add('bump'); } el.combo._t = ct; el.combo.textContent = ct; el.combo.style.display = ct ? 'block' : 'none'; } lastCombo = cb;
  const z = zoneAt(f[H.PX]); put(el.zn, z + 1); put(el.zname, ZNAMES[z]); if (el._zk !== z) { el._zk = z; [...el.zonecard.querySelectorAll('.zdots i')].forEach((d, k) => d.classList.toggle('on', k <= z)); if (z > 0) { el.zonecard.classList.remove('flash'); void el.zonecard.offsetWidth; el.zonecard.classList.add('flash'); } }
  // guns: three slots, the one in your hands lit
  const timed = f[H.TLEFT] > 0, cur = f[H.SLOT] | 0, g = timed ? f[H.TGUN] | 0 : f[H.GUN] | 0, pap = timed ? 0 : f[H.LEVEL] | 0;
  const open = 1 + (f[XAR.MULE] | 0), fists = f[XAR.UNARMED] > .5;
  const sig = [0, 1, 2].map((i) => (f[H.SLOTG + i] | 0) + ':' + (i === cur ? pap : f[H.SLOTP + i] | 0)).join(',') + '|' + cur + '|' + timed + '|' + open + '|' + fists; if (sig !== lastSlots) { lastSlots = sig; const fresh = open > lastOpen && lastOpen > 0; lastOpen = open; el.slots.innerHTML = [0, 1, 2].map((i) => { const gi = f[H.SLOTG + i] | 0, has = f[H.SLOTG + i] >= 0, p = i === cur ? pap : f[H.SLOTP + i] | 0;
    if (i >= open) return `<div class="slot locked"><b>${i + 1}</b>${lockIcon()}</div>`;   // Mule Kick has not opened it yet
    if (fists && i === 0) return `<div class="slot cur fists"><b>1</b>${gunIcon('fist')}</div>`;   // empty hands: the fist is slot 1
    return `<div class="slot ${i === cur && !timed ? 'cur' : ''} ${has ? '' : 'empty'}${fresh && i === open - 1 ? ' fresh' : ''}"><b>${i + 1}</b>${has ? gunIcon(GUN_NAMES[gi]) : '<em></em>'}${p ? `<span class="pap">${'★'.repeat(p)}</span>` : ''}</div>`; }).join(''); }
  put(el.gunName, fists ? 'PUNCH' : GNAMES[g] + (pap ? ' ' + ROMAN[pap] : '') + (pap ? ' PAP' : ''));
  if (g !== lastGunId) { lastGunId = g; ammoMax = 1; }
  if (fists) { put(el.ammo, ''); put(el.res, ''); }
  else if (timed) { put(el.ammo, '∞'); put(el.res, Math.ceil(f[H.TLEFT]) + 's'); }
  else { const rl = f[H.RELOAD] > 0, am = Math.floor(f[H.AMMO]); ammoMax = Math.max(ammoMax, am); put(el.ammo, rl ? '...' : am); put(el.res, '/ ' + (f[H.RES] > 9000 ? '∞' : Math.floor(f[H.RES]))); }
  // perks you own, with their level
  const psig = PERKS.map((_, i) => perkLvl(f, i)).join(','); if (psig !== lastPerks) { const grew = lastPerks && psig !== lastPerks; lastPerks = psig; el.perks.innerHTML = PERKS.map((_, i) => perkLvl(f, i) ? perkBadge(i, perkLvl(f, i), ROMAN, grew) : '').join(''); }
  const bossHp = f[H.BOSSHP]; sty(el.bossbar, 'display', bossHp > 0 ? 'block' : 'none'); sty(el.bossfill, 'width', clamp(bossHp / Math.max(1, f[H.BOSSMAX]) * 100, 0, 100).toFixed(1) + '%'); put(el.bossname, BOSSES[f[H.BKIND] | 0] + ((f[H.BTIER] | 0) > 3 ? ' · TIER ' + (f[H.BTIER] | 0) : ''));
  sty(el.vig, 'opacity', Math.max(hurtFx * 1.4, f[H.HP] < f[H.MAXHP] * .3 ? .35 + .25 * Math.sin(clockT * 7) : 0).toFixed(2)); sty(el.rage, 'opacity', (f[H.RAGE] > 0 ? .6 + .3 * Math.sin(clockT * 10) : 0).toFixed(2));
  // what the use key would do here, then the gates
  const px = f[H.PX], zn = f[H.ZONES] | 0, near = f[H.NEAR] | 0; let msg = '', buy = '';
  if (near) {
    const id = f[H.NEARID] | 0, price = f[H.NEARPRICE], fl = f[H.NEARFLAG] | 0, afford = fl & 1, ammo = fl & 2, maxed = fl & 4;
    const nl = near > 3 ? (cfx.nearLabel(near, id, f, fl) || bfx.nearLabel(near, id, f, fl) || r6.nearLabel(near, id, f, fl)) : null;
    const name = nl ? nl.name : near === 1 ? PERKS[id].name + ' ' + ROMAN[Math.min(PERK_MAX[id], perkLvl(f, id) + 1)] : near === 2 ? GUN_LABEL[id] + (ammo ? ' AMMO' : '') : 'PACK-A-PUNCH ' + (f[XAR.UNARMED] > .5 ? 'NEEDS A GUN' : GUN_LABEL[f[H.GUN] | 0]);
    if (maxed) msg = f[XAR.UNARMED] > .5 && near === 3 ? 'pack-a-punch needs a gun' : name.replace(/ I+V?$| IV$/, '') + ' is maxed out'; else if (nl && nl.html) buy = nl.html; else buy = `<div class="prompt${afford ? '' : ' poor'}">${BTN_KEYS('E')}<span class="pn">${name}</span><span class="pp"><svg width="26" height="26" viewBox="0 0 46 46"><circle cx="23" cy="23" r="20" fill="#f1c232" stroke="#05040c" stroke-width="5"/><circle cx="23" cy="23" r="12" fill="none" stroke="#a8761a" stroke-width="4"/></svg>${fmt(price)}</span></div>`;
  } else if (zn < ZONE_COUNT) { const gx = gateX[zn - 1], pr = f[H.PRICE0 + zn - 1]; if (Math.abs(px - gx) < 9) msg = f[H.COINS] >= pr ? 'walk into the gate' : 'zone ' + (zn + 1) + ' gate costs ' + fmt(pr) + ' coins'; }
  if (performance.now() > msgLock) say(msg, buy);
}
// ---------------------------------------------------------------- the frame
const lampAt = [1e9, 1e9], CAM = { pos: new V3(), look: new V3(), fov: 42 }; let focus = { x: 0, z: 0 }, fl = [];
function pose(t) {
  if (Math.abs(focus.x - lampAt[0]) + Math.abs(focus.z - lampAt[1]) > .25) { lampsNear(LAMPS, focus.x, focus.z); lampAt[0] = focus.x; lampAt[1] = focus.z; }   // the eight nearest lamps only change when the view has moved a little (the kit's lampsNear sorts a new array)
  for (let i = 0; i < 6; i++) flashLight(i, 0, -99, 0, 1, 0, 0, 0); for (const l of fl) flashLight(...l);
  air.begin(); lampGlow(LAMPS, air); sprites(); air.end();
  const C = stage.cam; C.position.copy(CAM.pos); C.up.set(0, 1, 0); C.lookAt(CAM.look); C.fov = CAM.fov; C.updateProjectionMatrix();
}
let sprites = () => { };
let fpsN = 0, fpsT = 0, fps = 0;
function frame(ts) {
  requestAnimationFrame(frame); const w0 = performance.now();
  const raw = ts - lastTs; let dt = Math.min(.05, raw / 1000); lastTs = ts; if (mode === 'pause') return; clockT += dt; gameClock.t = clockT; fpsN++; fpsT += dt; if (fpsT > 1) { fps = fpsN / fpsT; fpsN = 0; fpsT = 0; window.__fps = fps; }
  const f = blood.view(); sound.quiet = mode === 'title'; const attract = mode === 'title' && !learnOpen;   // the demo game behind the menu is silent, and it stands still while the About pages are open
  // input
  if (mode === 'play' || attract) {
    let mx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), mz = (keys.s ? 1 : 0) - (keys.w ? 1 : 0); f[H.IN_MX] = attract ? 0 : mx; f[H.IN_MZ] = attract ? 0 : mz;
    ray.setFromCamera(_ndc.set(mouse.x / 800 - 1, 1 - mouse.y / 450), stage.cam); const hit = ray.ray.intersectPlane(aimPlane, _hit);
    if (!attract) { f[H.IN_USE] = keys.use ? 1 : 0; if (pend.sw) { f[H.IN_SWITCH] = pend.sw; pend.sw = 0; } if (pend.rl) { f[H.IN_RELOAD] = 1; pend.rl = 0; } }
    if (attract) { const nz = nearestZombie(f); if (nz) { f[H.IN_AX] = nz[0]; f[H.IN_AZ] = nz[1]; } f[H.IN_FIRE] = nz ? 1 : 0; f[H.HP] = f[H.MAXHP]; }
    else { if (hit && mouse.moved) { f[H.IN_AX] = hit.x; f[H.IN_AZ] = hit.z; } else { f[H.IN_AX] = f[H.PX] + 5; f[H.IN_AZ] = f[H.PZ]; } f[H.IN_FIRE] = (mouse.down || keys.fire || autoFire) ? 1 : 0; }
  }
  // simulate (fixed 60 Hz). A short freeze on kills gives them weight.
  if (mode === 'play' || attract) {
    if (freeze > 0) freeze -= dt; else { acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 4) { blood.step(1 / 60); acc -= 1 / 60; } if (n >= 4) acc = 0; }
  }
  killLog = []; blastLog = []; const nEv = f[H.EVN] | 0; for (let i = 0; i < nEv; i++) { const o = EB + i * ES; if (f[o] === EV.KILL) killLog.push({ x: f[o + 1], z: f[o + 2], dx: f[o + 4], dz: f[o + 5] }); else if (f[o] === EV.SPLASH || f[o] === 32) { blastLog.push({ x: f[o + 1], z: f[o + 2], r: f[o + 3] || 2.6 }); if (f[o] === 32) shake += gfx.blast(f[o + 1], f[o + 2], f[o + 3], f[o + 5]); } }   // 32: a blast bullet (combat.blood)
  handleEvents(f);
  if (gameOverPending >= 0) { const s = gameOverPending; gameOverPending = -1; gameOver(s); }
  if (mode === 'over' && !overReady && clockT - overAt > 1.6) { overReady = true; const r = $('retry'); if (r) r.style.visibility = 'visible'; }
  // timers
  shake = Math.max(0, shake - dt * 3.2); muzzleT = Math.max(0, muzzleT - dt); hurtFx = Math.max(0, hurtFx - dt); killFlash = Math.max(0, killFlash - dt); boomT = Math.max(0, boomT - dt);
  if (coinChainT > 0) { coinChainT -= dt; if (coinChainT <= 0) coinChain = 0; } coinPopT -= dt; if (coinAcc > 0 && coinPopT <= 0) { pop('+' + fmt(coinAcc), f[H.PX], 2.7, f[H.PZ] + .4, '#ffd23a', 24); coinAcc = 0; coinPopT = .3; }
  if (f[H.HP] < 30 && f[H.STATE] === 1 && mode === 'play' && clockT - lastHeart > .95) { lastHeart = clockT; sound.play('heart', { jitter: .01 }); }
  if (f[H.RAGE] > 0 !== rageOn) rageOn = f[H.RAGE] > 0;
  if (sound.cur && sound.cur.track !== lastTrack) { lastTrack = sound.cur.track; if (mode === 'play') toast('♪', TRACK_NAMES[lastTrack] || ''); }
  if (mode === 'play') { hint += dt; if (hint > 14) el.keys.style.display = 'none'; sound.music(true, 1 + Math.min(f[H.WAVE] - 1, 16) * .004, f[H.BOSSHP] > 0, dt); }
  // visuals
  shadows.reset(); updateHero(f, dt); updateZombies(f, dt); updateCorpses(dt); updatePickups(f, dt); updateGates(f, dt); updateParticles(dt); cfx.frame(dt, f); bfx.frame(dt, f); r6.frame(dt, f); updateHud(f, dt); cfx.hud(f); bfx.hud(f); r6.hud(f);
  // camera: follow, lead toward the aim a little
  const aimLead = mode === 'play' ? gfx.lead(f, 1.6) : 0, lx = f[H.IN_AX] - f[H.PX], lz = f[H.IN_AZ] - f[H.PZ], ll = Math.hypot(lx, lz) || 1, k = Math.min(1, dt * 4.5);
  const tx = clamp(f[H.PX] + lx / ll * aimLead + 3.2, -13, 44 + Math.max(0, f[H.ZONES] - 4) * 25), tz = clamp(f[H.PZ] + lz / ll * aimLead * .6, -5.2, 5.2); camX += (tx - camX) * k; camZ += (tz - camZ) * k;
  const sh = shake * shake * .25, jx = (Math.random() - .5) * sh, jz = (Math.random() - .5) * sh; fovK += ((f[H.BOSSHP] > 0 ? 3 : 0) - fovK) * dt;
  CAM.pos.set(camX + jx, 20.5 + fovK * .5, camZ + 13.4 + jz); CAM.look.set(camX + jx, 0, camZ - .8 + jz); CAM.fov = 42 + fovK + gfx.fov(f, dt); focus = { x: camX, z: camZ };
  if (camOv) { CAM.pos.set(...camOv.pos); CAM.look.set(...camOv.look); CAM.fov = camOv.fov || 42; focus = { x: camOv.look[0], z: camOv.look[2] }; }   // tools/zones.mjs: a fixed camera for overview shots
  const fx = Math.sin(f[H.FACE]), fz = Math.cos(f[H.FACE]), tipX = f[H.PX] + fx * 1.55, tipZ = f[H.PZ] + fz * 1.55, m = muzzleT / .07;
  fl = [[0, tipX, 1.5, tipZ, 11, 2.3 * Math.min(1, m), 1.45 * Math.min(1, m), .55 * Math.min(1, m)], [1, killX, 1.4, killZ, 9, 2.2 * killFlash * 6, .25 * killFlash * 6, .3 * killFlash * 6], [2, boomX, 1.6, boomZ, 14, boomCol[0] * boomT * 3, boomCol[1] * boomT * 3, boomCol[2] * boomT * 3]];
  if (f[H.RAGE] > 0) fl.push([3, f[H.PX], 1.2, f[H.PZ], 9, 1.3, .2, .1]);
  const gun = f[H.TLEFT] > 0 ? f[H.TGUN] | 0 : f[H.GUN] | 0;
  sprites = () => {
    drawBullets(f); gfx.draw(f, air, dt); drawParticles();
    if (muzzleT > 0 && f[H.STATE] === 1) { const a = muzzleT / .07, mz9 = gfx.muzzle(gun), s = mz9 ? mz9[0] : gun === 3 ? 2.2 : gun === 4 ? 1.8 : gun === 2 ? 1.4 : 1.1; const mc = mz9 ? mz9[1] : gun === 7 ? [.4, 1, .6] : [1, .72, .3]; air.put(1, tipX, 1.38, tipZ, s * a + .3, mc[0], mc[1], mc[2], 1, { add: 1 }); air.put(1, tipX, 1.38, tipZ, s * .45 * a + .1, gun === 7 ? .85 : 1, 1, gun === 7 ? .92 : .82, 1, { add: 1 }); air.put(2, tipX + fx * .5, 1.38, tipZ + fz * .5, .12 * s, 1, .85, .45, a, { add: 1, vel: [fx * .5, 0, fz * .5] }); }
    for (let i = 0; i < ZN; i++) { const o = ZB + i * ZS; if (f[o] && (f[o + 1] < 2 || f[o + 1] === 4)) { const y = 1.85, yw = yawZ[i]; for (const s of [-1, 1]) air.put(1, f[o + 2] + Math.cos(yw) * s * .13 + Math.sin(yw) * .22, y, f[o + 3] - Math.sin(yw) * s * .13 + Math.cos(yw) * .22, .2, 1, .12, .1, .8, { add: 1 }); } }   // red eyes
    air.put(1, f[H.PX], .05, f[H.PZ], 1.4, .6, .9, 1, .0, { add: 1 });
    // a health bar over every zombie that has been hurt, and always over the big ones
    for (let i = 0; i < ZN; i++) {
      const o = ZB + i * ZS; if (!f[o]) continue; const hp = f[o + 6], mx = f[o + 12], k = f[o + 1] | 0; if (mx <= 0 || (hp >= mx - .001 && (k < 2 || k === 5 || k === 6)) || k === 3) continue;
      const fr = clamp(hp / mx, 0, 1), w = k === 2 ? 1.7 : 1.0, h = k === 2 ? .16 : .11, y = [2.5, 2.25, 3.3, 0, 2.6, 1.25, 1.75, 3.1][k], x = f[o + 2], zz = f[o + 3] + .05;
      air.put(3, x, y, zz, w * 2 + .16, 0, 0, 0, .85, { sy: h * 2 + .09 });
      air.put(3, x, y, zz + .02, w * 2, .16, .05, .06, 1, { sy: h * 2 });
      if (fr > .01) air.put(3, x - w / 2 * (1 - fr), y, zz + .04, w * 2 * fr, 1, .2 + .62 * fr * fr, .16 + .2 * fr, 1, { sy: h * 2 });
    }
    // the boss has its own wide bar; it floats over it
    if (f[H.BOSSHP] > 0) { const bo = ZB + (f[H.BIDX] | 0) * ZS; if (f[bo]) { const fr = clamp(f[bo + 6] / Math.max(1, f[bo + 12]), 0, 1), bx = f[bo + 2], bz = f[bo + 3] + .05, y = 6.4, w = 4.6, enr = fr < .33; air.put(3, bx, y, bz, w * 2 + .24, 0, 0, 0, .9, { sy: .64 }); air.put(3, bx, y, bz + .02, w * 2, .2, .03, .05, 1, { sy: .5 }); if (fr > .01) air.put(3, bx - w / 2 * (1 - fr), y, bz + .04, w * 2 * fr, 1, enr ? .15 : .35, .1, 1, { sy: .5 }); } }
    // the shops glow so you can find them
    for (const q of world.shop) { const c = hexRGB(q.color, 1), p = .75 + .25 * Math.sin(clockT * 3 + q.x); air.put(1, q.mx, q.y, q.mz, (q.kind === 3 ? 3.4 : 2.4) * p, c[0], c[1], c[2], .5, { add: 1 }); air.put(1, q.x, .08, q.z, 1.3, c[0], c[1], c[2], .3 * p, { add: 1 }); }
    drawBossFx(f, dt);
    world.zones.sprites(air, clockT, f); r6.sprites(air, clockT, f);
    for (let i = air_ring.length - 1; i >= 0; i--) { const q = air_ring[i]; q.t += dt; if (q.t > .45) { air_ring.splice(i, 1); continue; } const u = q.t / .45, rr2 = q.r * (.3 + .8 * u); air.put(1, q.x + Math.sin(q.a) * rr2, .5, q.z + Math.cos(q.a) * rr2, .5 * (1 - u * .6), .35, 1, .65, (1 - u) * .9, { add: 1 }); }
    if (f[H.PERK + 2] > 0 && mode === 'play' && Math.hypot(f[H.PVX], f[H.PVZ]) > 2) air.put(1, f[H.PX], .07, f[H.PZ], 1.2 + .22 * (f[H.PERK + 2] | 0), .3, 1, .5, .2 + .06 * (f[H.PERK + 2] | 0), { add: 1 });
  };
  crowd.end();   // the crowd's matrices and tints go to the GPU (crowd.js)
  // render
  const t0 = performance.now(); stage.live(clockT, pose, { ghost: AD.ghost > 0 ? (AD.ghost--, 0) : .1 }); if (flk) flk.frame(); window.__ms = (window.__ms || 0) * .95 + (performance.now() - t0) * .05;
  if (mode === 'title') { const mute = !sound.ready || sound.ctx.state !== 'running'; if (mute !== el.title._nosound) { el.title._nosound = mute; el.title.classList.toggle('nosound', mute); } card.frame(clockT, dt); }   // the survivor card has a small stage of its own (drawn after the game's, shares its lights)
  // aim line from the muzzle to the cursor, the title tree, hit marker timing
  const showAim = mode === 'play' && mouse.moved && f[XAR.UNARMED] < .5; el.aim.style.display = showAim ? 'block' : 'none';
  if (showAim && !gfx.aim(f, el, project, mouse, fx, fz)) { const [ax, ay] = project(f[H.PX] + fx * 1.3, 1.3, f[H.PZ] + fz * 1.3); for (const L of [el.aimline, el.aimline2]) { L.setAttribute('x1', ax.toFixed(1)); L.setAttribute('y1', ay.toFixed(1)); L.setAttribute('x2', mouse.x.toFixed(1)); L.setAttribute('y2', mouse.y.toFixed(1)); } }
  if (crossT > 0 && (crossT -= dt) <= 0) el.cross.className = '';
  updatePops(dt);
  if (attract) { const th = $('titlehi'); if (th._h !== hi) { th._h = hi; th.textContent = hi ? 'best ' + fmt(hi) : ''; } }
  adaptive(raw, performance.now() - w0, clockT);   // see AD above
}
// ---------------------------------------------------------------- perf counters: `DEADINK.perf()` reports frame times and where the milliseconds go (tools/stress.mjs reads it)
// Every section is wrapped from outside, so the frame code itself stays as it is. `perfReset()` starts a new window. `perfSync(true)` waits for the GPU after every frame, to split CPU from GPU.
const PF_SEC = ['sim', 'events', 'hero', 'zombies', 'corpses', 'pickups', 'particles', 'fx', 'hud', 'pose', 'render', 'gpu', 'js', 'crowd'], PF = { sec: new Float64Array(PF_SEC.length), ft: new Float32Array(16384), n: 0, frames: 0, steps: 0, calls: 0, tris: 0, ts: 0, sync: false, mem: false, alloc: 0, gcs: 0, lastHeap: 0 };
const pfAdd = (i, t0) => { PF.sec[i] += performance.now() - t0; };
const pfWrap = (i, fn) => (...a) => { const t0 = performance.now(); const r = fn(...a); PF.sec[i] += performance.now() - t0; return r; };
const _bstep = blood.step; blood.step = (dt) => { const t0 = performance.now(); _bstep(dt); PF.sec[0] += performance.now() - t0; PF.steps++; };
handleEvents = pfWrap(1, handleEvents); updateHero = pfWrap(2, updateHero); updateZombies = pfWrap(3, updateZombies); updateCorpses = pfWrap(4, updateCorpses); updatePickups = pfWrap(5, updatePickups); updateParticles = pfWrap(6, updateParticles);
{ const cf = cfx.frame, bf = bfx.frame, ch = cfx.hud, bh = bfx.hud; cfx.frame = pfWrap(7, cf); bfx.frame = pfWrap(7, bf); cfx.hud = pfWrap(8, ch); bfx.hud = pfWrap(8, bh); }
updateHud = pfWrap(8, updateHud); pose = pfWrap(9, pose);
// the crowd (crowd.js): adopt a rig before the other packages' hooks see it, and add it to the draw after they have run
{ const cz = cfx.zombie, bz = bfx.zombie; cfx.zombie = (i, z, f) => { if (z.crowd === undefined) crowd.adopt(z); cz(i, z, f); }; bfx.zombie = (i, z, f) => { bz(i, z, f); crowd.add(z); }; }
crowd.end = pfWrap(13, crowd.end);
{ const live = stage.live.bind(stage), gl = stage.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), pending = []; PF.gpuMs = 0; PF.gpuN = 0; PF.hasTimer = !!ext;
  stage.live = (t, p, o) => {
    const t0 = performance.now(), p0 = PF.sec[9], q = (PF.sync || AD.gpuOn) && ext && pending.length < 8 ? gl.createQuery() : null; if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    live(t, p, o); if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(q); } PF.sec[10] += performance.now() - t0 - (PF.sec[9] - p0);
    while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) { const r = pending.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(r, gl.QUERY_RESULT) / 1e6; if (PF.sync) { PF.gpuMs += ms; PF.gpuN++; } if (AD.gpuOn) { AD.gms += ms; AD.gn++; } } gl.deleteQuery(r); }
  }; }
stage.r.info.autoReset = false;
{ const fr = frame; frame = (ts) => {
  if (PF.mem) { const u = performance.memory.usedJSHeapSize; if (PF.lastHeap) { if (u >= PF.lastHeap) PF.alloc += u - PF.lastHeap; else PF.gcs++; } PF.lastHeap = u; }   // allocation between frames; a drop means the collector ran
  const t0 = performance.now(); stage.r.info.reset(); fr(ts); const inf = stage.r.info.render; PF.sec[12] += performance.now() - t0; PF.calls += inf.calls; PF.tris += inf.triangles;
  if (mode === 'play' && PF.ts && ts - PF.ts < 400) { PF.ft[PF.n++ & 16383] = ts - PF.ts; PF.frames++; } PF.ts = ts; }; }
function perfCounts() {
  const f = blood.view(); let live = 0, parts = 0, vis = 0, mats = new Set(); for (let i = 0; i < ZN; i++) if (f[ZB + i * ZS]) live++; for (let i = 0; i < NP; i++) if (P.life[i] > 0) parts++;
  const walk = (o, v) => { if (!o.visible) return; if (o.isMesh) { vis++; mats.add(o.material); } for (const c of o.children) walk(c, v); }; walk(scene);
  return { zombies: live, corpses: corpseLayer.count() + corpses.length, decals: bloodDecals.count(), particles: parts, sprites: air.k, shadows: shadows.used ? shadows.used() : -1, visibleMeshes: vis, materials: mats.size, pooled: Object.fromEntries(KINDS.map((k) => [k, pool[k].length])) };
}
function perf(raw) {
  const n = Math.min(PF.n, PF.ft.length), a = Array.from(PF.ft.subarray(0, n)).sort((x, y) => x - y), q = (p) => n ? a[Math.min(n - 1, Math.floor(p * n))] : 0, fr = Math.max(1, PF.frames), r = stage.r.info, sec = {}, secs = Math.max(.001, a.reduce((t, v) => t + v, 0) / 1000);
  PF_SEC.forEach((k, i) => { sec[k] = +(PF.sec[i] / fr).toFixed(3); }); const mean = n ? a.reduce((s, v) => s + v, 0) / n : 0;
  return { ...(raw ? { series: Array.from(PF.ft.subarray(0, n)).map((v) => +v.toFixed(1)) } : {}), frames: n, fps: +(1000 / (mean || 1)).toFixed(1), p50: +q(.5).toFixed(2), p95: +q(.95).toFixed(2), p99: +q(.99).toFixed(2), max: +(a[n - 1] || 0).toFixed(2), over33: a.filter((v) => v > 25).length, over50: a.filter((v) => v > 50).length, mean: +mean.toFixed(2), msPerSimStep: +(PF.steps ? PF.sec[0] / PF.steps : 0).toFixed(4), stepsPerFrame: +(PF.steps / fr).toFixed(2),
    sectionsMs: sec, heapKBPerFrame: PF.mem ? +(PF.alloc / 1024 / fr).toFixed(1) : null, gcPerSecond: PF.mem ? +(PF.gcs / secs).toFixed(2) : null, gpuMsPerFrame: PF.gpuN ? +(PF.gpuMs / PF.gpuN).toFixed(2) : null, drawCallsPerFrame: Math.round(PF.calls / fr), trianglesPerFrame: Math.round(PF.tris / fr), geometries: r.memory.geometries, textures: r.memory.textures, programs: r.programs ? r.programs.length : 0, res: window.__res, crowd: { ...crowd.stats }, counts: perfCounts(),
    perSecond: { decalAdds: +((bloodDecals.stats.adds - (PF.d0 ? PF.d0.adds : 0)) / secs).toFixed(1), decalsRecycled: +((bloodDecals.stats.recycled - (PF.d0 ? PF.d0.recycled : 0)) / secs).toFixed(1), shadowsWanted: +((shadows.stats.wanted - (PF.s0 ? PF.s0.wanted : 0)) / fr).toFixed(1), corpsesMade: +((corpseLayer.stats.made - (PF.c0 ? PF.c0.made : 0)) / secs).toFixed(1), corpsesFaded: +((corpseLayer.stats.faded - (PF.c0 ? PF.c0.faded : 0)) / secs).toFixed(1), shadowsDroppedPerFrame: +((shadows.stats.dropped - (PF.s0 ? PF.s0.dropped : 0)) / fr).toFixed(1) } };
}
function perfReset() { PF.alloc = PF.gcs = PF.lastHeap = 0; PF.gpuMs = PF.gpuN = 0; PF.sec.fill(0); PF.n = PF.frames = PF.steps = PF.calls = PF.tris = 0; PF.ts = 0; PF.d0 = { ...bloodDecals.stats }; PF.s0 = { ...shadows.stats }; PF.c0 = { ...corpseLayer.stats }; }
// how many resting corpses overlap each other at the same height (they z-fight), lie inside a prop or poke through the arena wall: counted from each body's axis, feet to head (1.8 m)
function artefacts() {
  const segs = [...corpseLayer.list.filter((c) => c.fade < 0).map((c) => ({ x: c.fx, z: c.fz, dx: Math.sin(c.phi), dz: Math.cos(c.phi), y: c.y0 })), ...corpses.map((c) => ({ x: c.x, z: c.zz, dx: -Math.sin(c.yaw), dz: -Math.cos(c.yaw), y: c.z.g.position.y }))], cols = world.colliders;
  const inside = (px, pz) => { for (const [x, z, hx, hz, rot] of cols) { const dx = px - x, dz = pz - z; if (hz < 0) { if (dx * dx + dz * dz < hx * hx) return true; } else { const c = Math.cos(rot), s = Math.sin(rot), u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) < hx && Math.abs(v) < hz) return true; } } return false; };
  const segDist = (a, b) => { let best = 1e9; for (let i = 0; i <= 6; i++) { const ax = a.x + a.dx * 1.8 * i / 6, az = a.z + a.dz * 1.8 * i / 6; for (let j = 0; j <= 6; j++) { const d = Math.hypot(ax - b.x - b.dx * 1.8 * j / 6, az - b.z - b.dz * 1.8 * j / 6); if (d < best) best = d; } } return best; };
  let overlap = 0, sameY = 0, inProp = 0, inWall = 0; const ys = new Set();
  for (let i = 0; i < segs.length; i++) { const a = segs[i]; let hit = false, wall = false;
    for (let k = 0; k <= 6; k++) { const px = a.x + a.dx * 1.8 * k / 6, pz = a.z + a.dz * 1.8 * k / 6; if (inside(px, pz)) hit = true; if (Math.abs(pz) > 10.7 || px < -19.7) wall = true; }
    if (hit) inProp++; if (wall) inWall++; ys.add(a.y.toFixed(3));
    for (let j = i + 1; j < segs.length; j++) { const b = segs[j]; if (segDist(a, b) < .32) { overlap++; if (Math.abs(a.y - b.y) < .02) sameY++; } } }
  return { corpses: segs.length, overlappingPairs: overlap, overlapSameHeight: sameY, distinctHeights: ys.size, inProp, pokeThroughWall: inWall, layer: { ...corpseLayer.stats } };
}

// attract mode: the title screen sits on a live game
// the main menu has music: the calm track "Still Water". A browser keeps a page silent until a key press or a click, so it starts at once where the browser allows it and otherwise on the first key or click (the audio panel says so meanwhile).
const titleMusic = () => { if (mode !== 'title') return; sound.start().then(() => { if (mode === 'title') sound.calm(true); }).catch(() => { }); };
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { if (mode === 'title') titleMusic(); }, { capture: true, passive: true });
mode = 'title'; el.title.classList.add('on'); $('boot').remove(); reinit(7); blood.view()[XAR.ARM] = 1; blood.step(1e-4); window.__ms = 0;   // the attract demo behind the title plays with the pistol; a real run starts with fists
titleMusic();   // the main menu music (see above)
window.DEADINK = { cfx, bfx, r6, fx: { spawnFx }, project, pops: () => popLive.length, blood, sound, get mode() { return mode; }, get fps() { return fps; }, state: () => blood.view(), keys, mouse };
Object.assign(window.DEADINK, { camera: (o) => { camOv = o; }, rinfo: () => { const r = stage.r; r.info.reset(); r.setRenderTarget(stage.A); r.render(scene, stage.cam); r.setRenderTarget(null); return { calls: r.info.render.calls, tris: r.info.render.triangles, geos: r.info.memory.geometries, texs: r.info.memory.textures }; } });   // draw calls and triangles of one main pass (the mirror pass adds about as many again)   // o = { pos: [x, y, z], look: [x, y, z], fov } or null
Object.assign(window.DEADINK, { batched, perf, perfReset, artefacts, crowd, rigs: () => slotZ, corpseLayer, artefacts, perfSync: (on) => { PF.sync = !!on; }, perfMem: (on) => { PF.mem = !!on; }, scene, stage });
// tools and tests start with the pistol: the round 6 hero starts with fists, so `DEADINK.arm(gun = 0)` puts a gun in slot 1 at once. The rule is Blood's (arsenal.blood reads the request on its next step); this only asks.
window.DEADINK.arm = (g = 0) => { const f = blood.view(); f[XAR.ARM] = g + 1; blood.step(1e-4); return f[H.GUN]; };
Object.assign(window.DEADINK, { gfx });   // tools/guns.mjs reads gfx.debug (tracers, grenades in the air, scorch marks, the last blast)
Object.assign(window.DEADINK, { chars, card, heroes }); Object.defineProperty(window.DEADINK, 'hero', { get: () => hero });   // tools/chars.mjs
// tools/adaptive.mjs: a stand-in for a machine that is limited by pixels. `fillHog(iterations, layers)` draws full-screen quads with a loop of `iterations` sine evaluations per pixel (0 removes them): the cost grows with the render size, so it is what the stepper exists for.
{ let hog = null; window.DEADINK.fillHog = (n, layers = 6) => {
  if (!hog) { const m = new THREE.ShaderMaterial({ uniforms: { n: { value: 0 } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float n; void main(){ float a = 0.; for (int i = 0; i < 800; i++) { if (float(i) >= n) break; a += sin(a + float(i) + gl_FragCoord.x * .013) * .5; } gl_FragColor = vec4(0., 0., 0., .0002 + abs(a) * 1e-12); }', transparent: true, depthTest: false, depthWrite: false });
    hog = []; for (let i = 0; i < 12; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = 99; q.visible = false; scene.add(q); stage.dry.push(q); hog.push(q); } hog.m = m; }
  hog.m.uniforms.n.value = n; hog.forEach((q, i) => { q.visible = n > 0 && i < layers; }); }; }
// what tools/soak.mjs logs on top of perf(): the adaptive-resolution step, the pools and the blood field
Object.assign(window.DEADINK, { bloodDecals, shadows, air, soak: () => { let meshes = 0, hidden = 0; scene.traverse((o) => { if (o.isMesh) { meshes++; if (!o.visible) hidden++; } });
  return { hulls: { ...HULL }, adaptive: { ...AD, raw: undefined }, ragdolls: corpseLayer.ragdolls(), culled: corpseLayer.stats.culled, bloodLive: bloodDecals.stats.live, coarse, res: window.__res, scene: { children: scene.children.length, meshes, hidden }, corpseList: corpseLayer.list.length, corpseFading: corpseLayer.list.filter((c) => c.fade >= 0).length, rigCorpses: corpses.length, decalAdds: bloodDecals.stats.adds, bloodRuns: bloodDecals.stats.uploads, bloodLive: bloodDecals.stats.live, sprites: air.k, shadows: shadows.used(), shadowsWanted: shadows.stats.wanted, shadowsDropped: shadows.stats.dropped, pooled: Object.fromEntries(KINDS.map((k) => [k, pool[k].length])) }; } });
requestAnimationFrame(frame);
setTimeout(() => { try { sound.prepare(); } catch (e) { console.warn('sound prepare failed', e); } }, 400);   // render the music behind the title screen
