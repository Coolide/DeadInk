// Round 6, the radio package's shell side: the AM tower and its cabin, a relay box with a wire pole in each zone, the radio parts on the ground, the radio on the hero's belt, the prompts, the radio chip
// in the top-left column, the transmission caption and the transmissions log on the Tab screen. The rules are in blood/radio.blood (this file only draws the state Blood writes and shows the events).
// ctx is the same context createCombatFx and createBaseFx get ({ THREE, scene, stage, world, hero, el, hud, f, emit, toast, banner, pop, burst, sound, clock, ... }).
import { V3, Sprites, group, clamp } from '../kit/ps2.js';
import { decal } from './world.js';
import { H, XRI, RD, EV_R, PB, PN, PS } from './layout.js';
import { makeTower, makeRelay, makePole, makeRadio, radioPartModel, wireBetween, padTexture, ringTexture, PART_NAMES, PART_COLORS, SPEAKERS } from './radio_art.js';
import { normalise, pieces, hintFor, gapsFor } from './radio_text.js';
import { batchStatic } from './batch.js';
import { voice } from './voice.js';
const TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a);
const POLES = RD.POLES;   // a wire pole beside each relay (decoration, not solid)
const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const COL = { cyan: [.45, .9, 1], green: [.3, 1, .5], amber: [1, .7, .22], red: [1, .2, .18] };
const CSS = `
#rchip{display:none;align-items:center;gap:10px;padding:6px 14px 6px 10px;min-width:330px;background:linear-gradient(rgba(22,16,44,.82),rgba(8,6,20,.74));border:3px solid #05040c;box-shadow:0 0 0 2px #6d7290 inset,0 6px 0 rgba(0,0,0,.35);border-radius:8px}
#rchip canvas{width:52px;height:42px;flex:none;image-rendering:pixelated}
#rchip .rt{display:flex;flex-direction:column;gap:3px;min-width:0}
#rchip .rk{display:flex;align-items:center;gap:8px;font:700 13px/1 'Inter',sans-serif;letter-spacing:.16em;color:#9fa4c8;white-space:nowrap}
#rchip .rv{font:400 21px/1 'Archivo Black',sans-serif;letter-spacing:.04em;color:#f4f1ff;text-shadow:0 2px 0 #000;white-space:nowrap}
#rchip .rv.on{color:#9fffb8}#rchip .rv.air{color:#ffd9a0}#rchip .rv.bad{color:#ff9a8a}
#rchip .pips{display:flex;gap:5px;margin-left:2px}#rchip .pips i{display:block;width:13px;height:13px;border-radius:3px;background:#241c38;box-shadow:0 0 0 2px #05040c}
#rchip .led{flex:none;width:9px;height:9px;border-radius:50%;background:#2a2638;box-shadow:0 0 0 2px #05040c;margin-left:auto}
#rchip{position:relative}
#rcap{display:none;left:480px;width:640px;bottom:30px;padding:9px 20px 12px;text-align:center;pointer-events:none;background:linear-gradient(rgba(10,18,16,.9),rgba(4,8,8,.86));border:3px solid #05040c;box-shadow:0 0 0 2px var(--rc,#5dffa0) inset,0 6px 0 rgba(0,0,0,.4),0 0 24px color-mix(in srgb,var(--rc,#5dffa0) 30%,transparent);border-radius:8px;overflow:hidden}
#rcap:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.28) 0 2px,rgba(255,255,255,0) 2px 4px);pointer-events:none}
#rcap .rw{display:flex;align-items:center;justify-content:center;gap:12px;font:700 15px/1 'Inter',sans-serif;letter-spacing:.24em;color:var(--rc,#5dffa0);margin-bottom:6px}
#rcap .rw b{font:400 17px/1 'Archivo Black',sans-serif;letter-spacing:.1em;text-shadow:0 2px 0 #000}
#rcap .rw .vu{display:flex;gap:2px;align-items:flex-end;height:14px}#rcap .rw .vu i{display:block;width:4px;background:var(--rc,#5dffa0);height:3px;opacity:.85}
#rcap .rx{font:500 29px/1.16 'Newsreader',Georgia,serif;color:#fff8e6;min-height:68px;text-shadow:-2px -2px 0 #000,2px -2px 0 #000,-2px 2px 0 #000,2px 2px 0 #000,0 3px 0 #000;transition:opacity .08s}
#rcap .rx.gap{opacity:.28;filter:blur(.6px)}
#rcap .rx s{text-decoration:none;opacity:.55}
#rcap.sol .rx{color:#efe6ff;text-shadow:-2px 0 0 rgba(120,80,255,.8),2px 0 0 rgba(80,230,255,.7),-2px -2px 0 #000,2px 2px 0 #000,0 3px 0 #000}
#rcap .rbar{position:absolute;left:0;bottom:0;height:3px;background:var(--rc,#5dffa0);opacity:.7}
#rlog{display:none;left:208px;width:1184px;top:452px;padding:12px 16px 14px;pointer-events:none;background:linear-gradient(rgba(14,18,22,.94),rgba(6,8,12,.92));border:3px solid #05040c;box-shadow:0 0 0 2px #5d7468 inset,0 8px 0 rgba(0,0,0,.45);border-radius:10px}
#rlog.on{display:block}
#rlog .rh{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px}
#rlog .rh b{font:400 25px/1 'Archivo Black',sans-serif;letter-spacing:.14em;color:#9fffb8;text-shadow:0 2px 0 #000}
#rlog .rh span{font:700 15px/1 'Inter',sans-serif;letter-spacing:.2em;color:#9fb4a8}
#rlog .rg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 12px}
#rlog .rc{position:relative;display:flex;align-items:center;gap:10px;height:62px;padding:0 12px 0 8px;background:linear-gradient(rgba(34,40,48,.9),rgba(14,18,22,.9));border:2px solid #05040c;box-shadow:0 0 0 2px #38453f inset;border-radius:6px}
#rlog .rc .n{flex:none;width:34px;height:34px;border-radius:50%;font:400 16px/34px 'Archivo Black',sans-serif;text-align:center;color:#05040c;background:#7c8a82;box-shadow:0 0 0 2px #05040c}
#rlog .rc .tt{display:flex;flex-direction:column;gap:5px;min-width:0;flex:1}
#rlog .rc .t1{font:400 17px/1 'Archivo Black',sans-serif;letter-spacing:.04em;color:#f4f1ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rlog .rc .t2{font:700 12px/1 'Inter',sans-serif;letter-spacing:.14em;color:#9fb4a8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rlog .rc canvas{flex:none;width:96px;height:30px;image-rendering:pixelated}
#rlog .rc.locked{opacity:.62}#rlog .rc.locked .t1{color:#8a948e;letter-spacing:.2em}
#rlog .rc.ready .t1{color:#ffd9a0}#rlog .rc.ready{box-shadow:0 0 0 2px #7a5a22 inset}
#rlog .rc.air{box-shadow:0 0 0 2px #5dffa0 inset}
#rarrow{position:absolute;left:0;top:0;pointer-events:none;display:none;will-change:transform}
#rarrow svg{display:block;filter:drop-shadow(0 4px 0 rgba(0,0,0,.6))}
#rarrow .bl{position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:2px;white-space:nowrap}
.prompt .pp.rd{color:#7fe8ff;gap:10px}.prompt .pp.rd.broke{color:#ff7a6a}.prompt .pp.rd .rd-pct{min-width:62px;text-align:right}
.prompt .pp.rd svg{width:34px;height:34px}
`;
const iconCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** The little radio of the chip: a body, a grille, a dial, a whip; `on` lights the LED, `k` (0 to 3) how many parts are lit as three small boards. */
function drawChip(g, w, h, st) {
  g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = false;
  g.fillStyle = '#05040c'; g.fillRect(6, 12, 40, 28); g.fillStyle = st.built ? '#5a6a3c' : '#2e3446'; g.fillRect(8, 14, 36, 24); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(8, 14, 36, 3);
  g.fillStyle = '#1c2014'; g.fillRect(11, 19, 13, 12); for (let i = 0; i < 4; i++) { g.fillStyle = st.built ? '#4a5438' : '#3a4256'; g.fillRect(12, 20 + i * 3, 11, 1); }
  g.fillStyle = '#05040c'; g.fillRect(28, 20, 13, 6); g.fillStyle = st.built ? '#6dff9a' : '#30463a'; g.fillRect(29, 21, 11, 4); g.fillStyle = '#c8282c'; g.fillRect(34, 21, 1, 4);
  g.fillStyle = '#c8c0a0'; g.fillRect(29, 29, 5, 5); g.fillRect(36, 29, 5, 5);
  g.fillStyle = '#c8d0dc'; g.fillRect(40, 2, 2, 11); g.fillRect(39, 1, 4, 2);
  if (st.led) { g.fillStyle = st.led; g.fillRect(9, 11, 4, 3); }
}
export function createRadioFx(ctx) {
  let root = null, air2 = null, lastBegin = -1, built = false, ck = 0, t = 0;
  const S = () => air2 ||= new Sprites(900, ctx.scene);
  const begin = () => { const c = ctx.clock(); if (c !== lastBegin) { lastBegin = c; S().begin(); } return air2; };
  const R = () => { if (!root) { root = group(ctx.scene); root.userData.radio = true; } return root; };
  const snd = (name, o) => { try { const s = ctx.sound; if (s && s.ready && s.bufs && s.bufs[name]) s.play(name, o); } catch (e) { } };   // a name the sound package has not added is silent
  let tw = null, pad = null, ring = null, belt = null; const relays = [], poles = [], wires = [], partMeshes = [null, null, null];
  let script = normalise(null), scriptLoaded = false;
  const loadScript = () => { if (scriptLoaded) return; scriptLoaded = true; fetch(new URL('../voice/index.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.radio) script = normalise(j.radio); }).catch(() => { }); };
  // ---- the transmission on the screen
  const cap = { id: -1, t0: 0, dur: 0, pcs: null, gaps: [], endAt: -1, cut: false, last: -1, who: '' };
  const state = { tune: 0, tuneId: -1, playing: -1, playT: 0, lastShown: '' };
  let HUD = null, rcap = null, rlog = null, arrow = null, logSig = '';
  const build = () => {
    if (built) return; built = true;
    const parent = R();
    const tag = (n0) => { for (let i = n0; i < ctx.scene.children.length; i++) ctx.scene.children[i].userData.radio = true; };   // the merged meshes (tools/radio.mjs counts them)
    let n0 = ctx.scene.children.length;
    tw = makeTower(parent); tw.g.position.set(RD.CABIN[0], 0, RD.CABIN[1]); tw.g.updateMatrixWorld(true); batchStatic([tw.st], ctx.scene); tag(n0);   // the cabin, the console box, the mast and the platform never move: a handful of meshes instead of two dozen
    pad = decal(ctx.stage, padTexture(), RD.TOWER[0], RD.TOWER[1] + .1, 3.0, 2.3, 0, { glow: .22, opacity: .95, y: .034 }); pad.renderOrder = 2.4;
    ring = decal(ctx.stage, ringTexture(), RD.TOWER[0], RD.TOWER[1] + .1, 2.2, 2.2, 0, { glow: 1.2, opacity: .0, tint: '#7fe8ff', y: .037 }); ring.renderOrder = 2.5;
    for (let k = 0; k < 6; k++) {
      const r = makeRelay(parent, k + 1); r.g.position.set(RD.RELAYS[k][0], 0, RD.RELAYS[k][1]); relays.push(r);
      const p = makePole(parent); p.g.position.set(POLES[k][0], 0, POLES[k][1]); poles.push(p); wires.push(null); r.g.updateMatrixWorld(true); p.g.updateMatrixWorld(true); n0 = ctx.scene.children.length; batchStatic([r.st, p.g], ctx.scene); tag(n0);
    }
    belt = makeRadio(null);
  };
  const wireOf = (k) => {   // the cable of a wired relay: from the side of its cabinet up to the cross-arm of its pole, and a second span from the pole away to the east (off to the next pole)
    if (wires[k]) return wires[k];
    const [rx, rz] = RD.RELAYS[k], [px, pz] = POLES[k], gg = group(R());
    const dir = rx < px ? 1 : -1, a = [rx + .43 * dir, .7, rz - .1], top = poles[k].top - .18;   // from the side of the box up to the near insulator of the pole, then on from the far one to the next pole
    const m = wireBetween(gg, [[a, [px - .42 * dir, top, pz], .55, .05], [[px + .42 * dir, top, pz], [px + 7 * dir, top - 1.0, pz - 1.4], .5, .035]]);
    wires[k] = { g: gg, pts: m.userData.pts }; return wires[k];
  };
  // ---- little effects
  const sparks = (x, y, z, n, c = [1, .8, .3], spd = 4, up = 3) => { for (let k = 0; k < n; k++) ctx.emit(3, x, y, z, rr(-spd, spd), rr(1, up + 3), rr(-spd, spd), rr(.25, .6), rr(.05, .1), c[0], c[1], c[2], 1, 14); };
  const dust = (x, z, n = 14) => { for (let k = 0; k < n; k++) { const a = rr(0, TAU), v = rr(1, 3); ctx.emit(0, x + Math.sin(a) * .5, .15, z + Math.cos(a) * .5, Math.sin(a) * v, rr(.2, 1), Math.cos(a) * v, rr(.4, .8), rr(.5, .9), .62, .58, .56, 0, 1); } };
  const toScreen = (x, y, z) => { const v = new V3(x, y, z).project(ctx.stage.cam); return [(v.x * .5 + .5) * 1600, (-v.y * .5 + .5) * 900]; };
  const wired = (f, k) => f[XRI.RELAY + k] > .5;
  const nextUnwired = (f) => { for (let k = 0; k < 6; k++) if (!wired(f, k)) return k; return -1; };
  // ---------------------------------------------------------------- events
  const REFUSE = { 1: ['NEEDS A RADIO', 'find 3 radio parts, then build it at the workbench'], 2: ['NEEDS POWER', 'the generator must be running'], 3: ['NEEDS THE TOWER', 'install the radio at the tower first'], 4: ['NEEDS 2 SCRAP', 'the dead leave scrap'] };
  const startCaption = (id, dur) => {
    const tx = script[id] || script[0]; cap.id = id; cap.t0 = ctx.clock(); cap.dur = dur || tx.dur || 16; cap.pcs = pieces(tx, cap.dur); cap.gaps = gapsFor(id, cap.dur); cap.endAt = -1; cap.cut = false; cap.last = -1; state.playing = id;
  };
  const event = (tt, x, z, a, b, c) => {
    if (tt < 96 || tt > 103) return false;
    build(); const f = ctx.f, px = f[H.PX], pz = f[H.PZ];
    if (tt === EV_R.RPART) {
      const id = clamp(a | 0, 0, 2), n = b | 0; ctx.pop(PART_NAMES[id], px, 3, pz, PART_COLORS[id], 32); ctx.burst(px, pz, hexRGB(PART_COLORS[id])); ctx.toast('RADIO PARTS', n + ' / 3');
      if (n >= 3) ctx.banner('Radio parts found', 'build the radio at the workbench');
    } else if (tt === EV_R.RBUILT) {
      ctx.banner('Radio built', 'take it to the tower on the loading dock'); sparks(x, 1.4, z, 40, [.5, .9, 1], 5, 4); ctx.burst(x, z, [.5, .9, 1]);
    } else if (tt === EV_R.TOWER) {
      const T = RD.CABIN;
      if (a === 0) { sparks(RD.TOWER[0] + .6, 1.2, RD.TOWER[1] - .7, 50, [.6, .9, 1], 6, 5); dust(RD.TOWER[0], RD.TOWER[1] - .4, 12); ctx.toast('RADIO INSTALLED', 'the tower is powering up'); }
      else if (a === 1) { ctx.banner('Tower online', 'wire a relay in each zone: 2 scrap, hold E'); sparks(T[0], 3.2, T[1] - 2.1, 30, [1, .35, .3], 3, 4); tower.flare = 1; }
      else if (a === 2) { ctx.toast('TOWER QUIET', 'the generator is down'); }
      else if (a === 3) { ctx.toast('TOWER BACK ON', 'the generator is running'); }
    } else if (tt === EV_R.RELAY) {
      const k = clamp((a | 0) - 1, 0, 5), [rx, rz] = RD.RELAYS[k]; sparks(rx, 1.3, rz, 36, [.45, 1, .6], 5, 4); ctx.burst(rx, rz, [.4, 1, .6]); ctx.pop('RELAY WIRED', rx, 2.8, rz, '#9fffb8', 30); ctx.toast('RELAYS', (b | 0) + ' / 6 WIRED');
      relayFlash[k] = 1;
    } else if (tt === EV_R.RTX) {
      if (b === 0) { startCaption(a | 0, c); tower.pulse = 1; } else if (b === 1) { if (cap.id >= 0) { cap.endAt = ctx.clock(); cap.cut = c > .5; } state.playing = -1; }
    } else if (tt === EV_R.RTUNE) {
      state.tune = 2; state.tuneId = a | 0; tower.pulse = 1;
    } else if (tt === EV_R.RDROP) {
      ctx.pop('RADIO PART', x, 2.6, z, PART_COLORS[clamp(a | 0, 0, 2)], 30); ctx.burst(x, z, hexRGB(PART_COLORS[clamp(a | 0, 0, 2)])); snd('part', { pan: clamp((x - px - 3) / 16, -1, 1), gain: .7 });
    } else if (tt === EV_R.RHOLD) {
      const ph = b | 0, tgt = a | 0;
      let hx = RD.TOWER[0], hz = RD.TOWER[1]; if (tgt >= 2) { hx = RD.RELAYS[tgt - 2][0]; hz = RD.RELAYS[tgt - 2][1]; }
      if (ph === 1) { sparks(hx + rr(-.6, .6), 1.2, hz + rr(-.4, .4), 6, tgt === 1 ? [.6, .9, 1] : [.5, 1, .6], 3, 2); snd('ping', { pan: clamp((hx - px - 3) / 16, -1, 1), gain: .5, rate: 1 + c * .6 }); }
      else if (ph === 3) { ctx.toast('INTERRUPTED', 'let go of E, then hold it again'); sparks(px, 1, pz, 8, [1, .4, .3], 3, 2); }
      else if (ph === 4) { const r = REFUSE[c | 0]; if (r) ctx.toast(r[0], r[1]); snd('empty', { gain: .5 }); }
    }
    return true;
  };
  const tower = { flare: 0, pulse: 0, yaw: 0, aim: 0, jit: 0, lastOn: false, ringT: 0, ringK: [0, 0, 0] }, relayFlash = [0, 0, 0, 0, 0, 0];
  // ---------------------------------------------------------------- per frame
  const frame = (dt, f) => {
    build(); loadScript(); ck = ctx.clock(); t += dt; const air = begin();
    const hx = f[H.PX], hz = f[H.PZ];
    const radio = f[XRI.RADIO], tow = f[XRI.TOWER], quiet = f[XRI.QUIET] > .5, on = tow > 1.5 && !quiet, installed = radio > 1.5, powering = tow > .5 && tow < 1.5;
    const playId = (f[XRI.PLAY] | 0) - 1, tuneId = (f[XRI.TUNEID] | 0) - 1;
    state.tune = Math.max(0, state.tune - dt);
    // ---- the tower
    const near = Math.abs(hx - RD.CABIN[0]) < 46;
    tw.g.visible = near; if (near) {
      const lampOn = installed && !quiet, breath = .5 + .5 * Math.sin(ck * 2.1);
      tower.flare = Math.max(0, tower.flare - dt * .6); tower.pulse = Math.max(0, tower.pulse - dt * 1.4);
      // the voice level of the transmission: from the audio side when it says, else a slow wobble; the beacon follows it (and dims in the gaps the radio cuts)
      let lvl = 0, gate = false;
      if (playId >= 0) { const rs = voice.radioState && voice.radioState(); const el = ck - cap.t0; gate = rs && rs.id === playId ? !!rs.gate : cap.gaps.some(([a, b]) => el >= a && el <= b); lvl = gate ? .05 : .55 + .45 * Math.abs(Math.sin(ck * 9.3) * Math.sin(ck * 3.7 + 1)); }
      const fast = tuneId >= 0 || state.tune > 0;
      let bk = !lampOn ? (powering ? .5 + .5 * Math.sin(ck * 18) : 0) : playId >= 0 ? .3 + .7 * lvl : fast ? .5 + .5 * Math.sin(ck * 14) : .15 + .85 * breath * breath;
      bk = clamp(bk + tower.flare * .6, 0, 1.4);
      tw.beacon.uniforms.uGlow.value = .25 + bk * 1.6; tw.beacon.uniforms.uTint.value.set(1, .15 + bk * .12, .12); tw.beacon2.uniforms.uGlow.value = .2 + bk * 1.3; tw.beacon2.uniforms.uTint.value.set(1, .15 + bk * .1, .12);
      const wpos = (o) => [RD.CABIN[0] + o[0], o[1], RD.CABIN[1] + o[2]];
      if (bk > .08) for (const [key, sz] of [['top', 2.6], ['mid', 2.0]]) { const p = wpos(tw.tops[key]); air.put(1, p[0], p[1], p[2], sz * (.6 + bk * .6), 1, .2, .15, .55 * Math.min(1, bk), { add: 1 }); air.put(1, p[0], p[1], p[2], sz * .3, 1, .6, .5, .6 * Math.min(1, bk), { add: 1 }); }
      // the console: lamp 0 (green) power, lamp 1 (amber) on air, lamp 2 (red) fault; the screen and the window glow with the power; the sign too
      const lu = tw.lamps.map((m) => m.uniforms.uGlow); lu[0].value = on ? 1.6 : powering ? .5 + .5 * Math.sin(ck * 16) : .12; lu[1].value = playId >= 0 && !gate ? 1.2 + .5 * lvl : tuneId >= 0 ? .6 + .6 * Math.sin(ck * 22) : .12; lu[2].value = quiet ? 1.4 + .4 * Math.sin(ck * 8) : (!installed && radio >= 1 && f[XRI.TPROG] < .01) ? .12 : .12;
      tw.screen.uniforms.uGlow.value = on ? .9 + .35 * lvl : powering ? .35 : 0; tw.screen.uniforms.uTint.value.set(...(playId >= 0 ? [.75, 1, .85] : [.5, 1, .7]));
      tw.win.uniforms.uGlow.value = on ? 1.1 + .1 * Math.sin(ck * 30 + 1) * (playId >= 0 ? 1 : 0) : powering ? .3 : 0;
      tw.sign.uniforms.uOp.value = on ? .5 + .12 * Math.sin(ck * 3) : powering ? .2 : 0;
      tw.radioSet.g.visible = installed; if (installed) tw.radioSet.led.uniforms.uGlow.value = on ? 1.2 + .7 * breath : .1;
      // the dish: parked looking south when the tower is dead; once on it sweeps slowly and settles on the zone of the next relay to wire (west to east: the first one still open); a dish that is tuning shivers
      let want = 0;   // yaw 0 looks along +z (south, to the camera)
      if (on) { const k = nextUnwired(f); if (k >= 0) { const dx = RD.RELAYS[k][0] - RD.CABIN[0], dz = RD.RELAYS[k][1] - RD.CABIN[1] + 2.1; want = Math.atan2(dx, dz); want = clamp(want, -1.45, 1.45); } else want = Math.sin(ck * .35) * .9; if (playId >= 0 || fast) want += Math.sin(ck * 1.1) * .08; }
      else if (powering) want = Math.sin(ck * 3) * .6;
      let d = want - tower.yaw; tower.yaw += d * Math.min(1, dt * (on ? 1.3 : powering ? 4 : .8)); tower.jit = fast ? Math.sin(ck * 38) * .012 : 0;
      tw.dish.rotation.y = tower.yaw + tower.jit; tw.pivot.rotation.x = Math.PI / 2 - (on ? .12 : .02) + tower.jit * .5;
      // the ground: the pad glows while there is something to do here, and rings spread out of the tower while a transmission plays
      const pm = ring.material.uniforms, ready = radio >= .5 && radio < 1.5;
      if (playId >= 0 && !gate) { tower.ringT += dt; }
      let ro = 0; if (ready) { pm.uTint.value.set(...(f[H.GEN] > 1.5 && f[H.GEN] < 2.5 ? COL.cyan : COL.amber)); ro = .35 + .35 * Math.sin(ck * 5); } else if (on) { pm.uTint.value.set(...COL.cyan); ro = .12 + .08 * breath + (playId >= 0 ? .2 * lvl : 0); } else ro = 0;
      pm.uOp.value = ro; const rs = 2.0 + (playId >= 0 ? .25 * Math.sin(ck * 4) : 0); ring.scale.set(rs / 2.2, 1, rs / 2.2);
      if (playId >= 0 || state.tune > 0) {   // broadcast rings in the air around the dish: three arcs of glow dots that grow and fade
        const dp = wpos(tw.tops.dish), base = playId >= 0 ? 1 : .5;
        for (let r = 0; r < 3; r++) { const u = ((ck * .5 + r / 3) % 1), rad = 1 + u * 7, a0 = (1 - u) * (1 - u) * base * (gate ? .25 : 1); for (let k = 0; k < 22; k++) { const an = tower.yaw + (k / 21 - .5) * 1.7; air.put(1, dp[0] + Math.sin(an) * rad, dp[1] + .05, dp[2] + Math.cos(an) * rad * .8, .3, .5, .9, 1, .5 * a0, { add: 1 }); } }
      }
      // the hold: a ring of dots on the pad that fills as the bar does
      holdRing(air, f, 1, RD.TOWER[0], RD.TOWER[1], f[XRI.TPROG]);
    }
    // ---- the relays
    const wireSet = nextUnwired(f);
    for (let k = 0; k < 6; k++) {
      const r = relays[k], [rx, rz] = RD.RELAYS[k], near2 = Math.abs(hx - rx) < 46; r.g.visible = near2; if (wires[k]) wires[k].g.visible = near2 && wired(f, k); if (!near2) continue;
      const w = wired(f, k); relayFlash[k] = Math.max(0, relayFlash[k] - dt * 1.4);
      const lu = r.lamp.uniforms, br = .5 + .5 * Math.sin(ck * 2.6 + k);
      if (w) { lu.uTint.value.set(.3, 1, .5); lu.uGlow.value = .5 + 1.3 * br; }
      else if (installed) { const open = (f[H.ZONES] | 0) > k; lu.uTint.value.set(1, .65, .18); lu.uGlow.value = open ? .4 + 1.5 * br * br : .1; }
      else { lu.uTint.value.set(.8, .3, .2); lu.uGlow.value = .12; }
      lu.uGlow.value += relayFlash[k] * 2;
      if (w) { const wr = wireOf(k); wr.g.visible = true; const pts = wr.pts; if (on) for (let q = 0; q < 3; q++) { const u = (ck * .7 + q / 3 + k * .21) % 1, p = pts[Math.min(pts.length - 1, Math.floor(u * (pts.length - 1)))]; air.put(1, p[0], p[1] + .05, p[2], .26, .35, .9, 1, .9, { add: 1 }); } if (on && Math.random() < dt * 1.2) sparks(POLES[k][0] + .4, poles[k].top - .2, POLES[k][1], 1, [.5, .9, 1], 1.2, 1); }
      if (w) { air.put(1, rx + .28, 1.42, rz + .14, .5 + .3 * br, .3, 1, .5, .4 * (.5 + br), { add: 1 }); air.put(1, rx, 2.4, rz, .36 + .2 * br * (on ? 1 : .2), .45, .9, 1, .5 + .4 * br * (on ? 1 : .2), { add: 1 }); } else if (installed && (f[H.ZONES] | 0) > k) air.put(1, rx + .28, 1.42, rz + .14, .55 + .3 * br, 1, .65, .2, .35 * br, { add: 1 });
      if (w && relayFlash[k] > 0) air.put(1, rx, 1.2, rz, 3.2 * relayFlash[k], .4, 1, .6, .5 * relayFlash[k], { add: 1 });
      holdRing(air, f, 2 + k, rx, rz, f[XRI.RPROG + k]);
    }
    // ---- radio parts lying on the ground: a circuit board with a coloured tag that hovers and turns, a ring on the ground and a column of light
    const seen = [false, false, false];
    for (let i = 0; i < PN; i++) {
      const o = PB + i * PS; if (f[o] < .5 || (f[o + 1] | 0) !== 9) continue;
      const id = clamp(f[o + 4] | 0, 0, 2), life = f[o + 5], x = f[o + 2], z = f[o + 3]; seen[id] = true;
      if (!partMeshes[id]) partMeshes[id] = radioPartModel(id, R()); const g = partMeshes[id], blinkOff = life < 4 && Math.floor(ck * 9) % 2 === 0; g.visible = !blinkOff;
      g.position.set(x, .95 + Math.sin(ck * 2.2 + id) * .12, z); g.userData.inner.rotation.y = ck * 1.5 + id; g.scale.setScalar(1.8);
      const c = hexRGB(PART_COLORS[id]), p = .7 + .3 * Math.sin(ck * 4 + id);
      for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + ck * 1.3; air.put(1, x + Math.cos(a) * .95, .08, z + Math.sin(a) * .95, .22, c[0], c[1], c[2], .75 * p, { add: 1 }); }
      air.put(1, x, 1.1, z, 1.8, c[0], c[1], c[2], .4, { add: 1 }); air.put(3, x, 2.5, z, .5, c[0], c[1], c[2], .2 * p, { add: 1, sy: 5.2 });
      if (Math.random() < .25) air.put(1, x + rr(-.5, .5), .3, z + rr(-.5, .5), .2, c[0], c[1], c[2], .9, { add: 1, vel: [0, 2.6, 0] });
      // a little crackle of static: a short spark now and then
      if (Math.random() < dt * 1.5) sparks(x, 1.1, z, 2, [c[0], c[1], c[2]], 1.5, 1.5);
    }
    for (let i = 0; i < 3; i++) if (!seen[i] && partMeshes[i]) partMeshes[i].visible = false;
    // ---- the radio on the belt
    const hh = ctx.hero; if (hh && hh.hips) {
      if (belt.g.parent !== hh.hips) { hh.hips.add(belt.g); belt.g.position.set(-.2, -.15, -.03); belt.g.rotation.set(0, -.25, .06); belt.g.scale.setScalar(1.05); }
      belt.g.visible = radio > .5 && radio < 1.5;
      if (belt.g.visible) { const br = .5 + .5 * Math.sin(ck * 3); belt.led.uniforms.uGlow.value = .6 + 1.2 * br; belt.led.uniforms.uTint.value.set(.3, 1, .5); }
    }
    air.end();
  };
  /** The ring of dots that fills while a target is held (and shows how far the saved progress is while the hero stands by it). */
  function holdRing(air, f, target, x, z, prog) {
    const nearK = f[XRI.NEARK] | 0, held = (f[XRI.HOLD] | 0) === target; if (!(nearK === target || held) || prog < .002) { if (!(nearK === target && (f[H.NEAR] | 0) >= 60 && ((f[H.NEARFLAG] | 0) & 1))) return; }
    const N = 28, lit = Math.floor(prog * N + 1e-6), c = held ? [1, .9, .45] : [.45, .9, 1];
    for (let k = 0; k < N; k++) { const a = k / N * TAU - Math.PI / 2, on = k < lit; air.put(1, x + Math.cos(a) * 1.15, .12, z + Math.sin(a) * 1.15 * .95, on ? .3 : .17, c[0], c[1], c[2], on ? (held ? .95 : .7) : .32, { add: 1 }); }
    if (held) air.put(1, x, .2, z, 2.6, c[0], c[1], c[2], .22 + .1 * Math.sin(ck * 12), { add: 1 });
  }
  // ---------------------------------------------------------------- the prompts
  const nearLabel = (kind, id, f, fl) => {
    if (kind === 60) return { name: ['TOWER: BUILD A RADIO FIRST', 'INSTALL RADIO', 'TOWER NEEDS THE GENERATOR RUNNING', 'TOWER IS QUIET: THE GENERATOR IS DOWN'][id] || 'RADIO TOWER' };
    if (kind === 61) return { name: fl & 8 ? 'RELAY ' + (id + 1) + ': INSTALL THE RADIO FIRST' : fl & 64 ? 'RELAY ' + (id + 1) + ' NEEDS 2 SCRAP' : 'WIRE RELAY ' + (id + 1) };
    if (kind === 62) return { name: 'BUILD RADIO' };
    return null;
  };
  /** The prompt pill of kinds 60 to 62: the ring and the percentage of a hold where there is one, the scrap price of a relay, nothing where nothing is paid. */
  function patchPrompt(f) {
    const near = f[H.NEAR] | 0, msg = ctx.el && ctx.el.msg; if (!msg || near < 60 || near > 62) return;
    const pp = msg.querySelector('.pp'), pn = msg.querySelector('.pn'); if (!pp) return;
    const id = f[H.NEARID] | 0, fl = f[H.NEARFLAG] | 0, ready = !!(fl & 1), tgt = near === 60 ? 1 : 2 + id;
    if (near === 62 || !ready) {
      const html = near === 61 && !(fl & 8) ? '<svg width="28" height="28" viewBox="0 0 32 32"><rect x="3" y="9" width="26" height="14" rx="3" fill="#7a7e8a" stroke="#05040c" stroke-width="3"/><rect x="8" y="13" width="16" height="6" fill="#c8d0dc"/></svg>2' : '';
      if (pp.dataset.rd !== 'p' + html.length) { pp.dataset.rd = 'p' + html.length; pp.className = 'pp'; pp.innerHTML = html; delete pp._arc; }
      return;
    }
    const p = f[XRI.HOLDP] > 0 && (f[XRI.HOLD] | 0) === tgt ? f[XRI.HOLDP] : near === 60 ? f[XRI.TPROG] : f[XRI.RPROG + id], holding = (f[XRI.HOLD] | 0) === tgt, broke = !!(fl & 16);
    if (pp.dataset.rd !== 'ring') { pp.dataset.rd = 'ring'; pp.className = 'pp rd'; pp.innerHTML = '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="12.5" fill="none" stroke="#05040c" stroke-width="8"/><circle cx="17" cy="17" r="12.5" fill="none" stroke="#2a2638" stroke-width="5"/><circle class="rd-arc" cx="17" cy="17" r="12.5" fill="none" stroke="#7fe8ff" stroke-width="5" stroke-dasharray="78.54" stroke-dashoffset="78.54" transform="rotate(-90 17 17)"/></svg><span class="rd-pct">0%</span>'; pp._arc = pp.querySelector('.rd-arc'); pp._pct = pp.querySelector('.rd-pct'); }
    const off = (78.54 * (1 - clamp(p, 0, 1))).toFixed(1), col = broke ? '#ff7a6a' : holding ? '#ffe58a' : '#7fe8ff';
    if (pp._arc.getAttribute('stroke-dashoffset') !== off) pp._arc.setAttribute('stroke-dashoffset', off); if (pp._arc.getAttribute('stroke') !== col) pp._arc.setAttribute('stroke', col);
    const txt = broke ? 'HIT!' : Math.floor(p * 100 + 1e-6) + '%'; if (pp._pct.textContent !== txt) pp._pct.textContent = txt; pp.classList.toggle('broke', broke);
    if (pn) { const nm = broke ? 'LET GO, THEN HOLD E AGAIN' : near === 60 ? 'HOLD E: INSTALL RADIO' : 'HOLD E: WIRE RELAY ' + (id + 1); if (pn.textContent !== nm) pn.textContent = nm; }
  }
  // ---------------------------------------------------------------- the HUD: the radio chip, the caption, the log and the arrow to the tower
  function hudInit() {
    const host = ctx.hud && ctx.hud.querySelector('#tl'); if (!host) return null;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const chip = document.createElement('div'); chip.id = 'rchip';
    chip.innerHTML = `<canvas width="52" height="42"></canvas><div class="rt"><div class="rk"><span class="rkt">RADIO</span><i class="led"></i></div><div class="rv">NO RADIO</div></div><div class="pips"><i></i><i></i><i></i></div>`;
    const toast = host.querySelector('#toast'); toast ? host.insertBefore(chip, toast) : host.appendChild(chip);
    rcap = document.createElement('div'); rcap.id = 'rcap'; rcap.innerHTML = `<div class="rw"><span class="vu">${'<i></i>'.repeat(9)}</span><b class="rn">DISPATCH</b><span class="rm">1180 AM</span></div><div class="rx"></div><div class="rbar"></div>`; ctx.hud.appendChild(rcap);
    rlog = document.createElement('div'); rlog.id = 'rlog'; ctx.hud.appendChild(rlog);
    const gh = ctx.hud.querySelector('#gh') || ctx.hud; arrow = document.createElement('div'); arrow.id = 'rarrow';
    arrow.innerHTML = `<svg width="84" height="84" viewBox="-42 -42 84 84"><g id="rar-g"><path d="M0-34L26 6H10V30H-10V6H-26z" fill="#7fe8ff" stroke="#05040c" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/></g></svg><div class="bl cap sm">INSTALL RADIO</div>`; gh.appendChild(arrow);
    return { chip, cv: chip.querySelector('canvas'), rk: chip.querySelector('.rkt'), rv: chip.querySelector('.rv'), pips: [...chip.querySelectorAll('.pips i')], pipBox: chip.querySelector('.pips'), led: chip.querySelector('.led'), arrowG: arrow.querySelector('#rar-g'), sig: '' };
  }
  const gateNow = () => { const rs = voice.radioState && cap.id >= 0 ? voice.radioState() : null; const el = ctx.clock() - cap.t0; return rs && rs.id === cap.id ? !!rs.gate : cap.gaps.some(([a, b]) => el >= a && el <= b); };
  const waveCanvas = (id, dur) => { const c = iconCanvas(96, 30), g = c.getContext('2d'); let s = (id + 3) * 7919; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; g.fillStyle = 'rgba(159,255,184,.85)'; let env = .5; for (let x = 0; x < 48; x++) { env += (R() - .5) * .5; env = clamp(env, .15, 1); const hgt = Math.max(2, Math.round(env * 26 * (.6 + .4 * Math.sin(x * .3 + id)))); g.fillRect(x * 2, 15 - hgt / 2, 1, hgt); } return c; };
  const waves = [];
  function hudUpdate(f) {
    HUD ||= hudInit(); if (!HUD) return; const h = HUD, ck2 = ctx.clock();
    // the title demo, the game-over screen and the pause screen have no radio on top of them: the caption, the arrow and the log step aside (the transmission itself is the sim's, it goes on when play does)
    const D = window.DEADINK; if ((f[H.STATE] | 0) !== 1 || (D && D.mode !== 'play')) {
      if (rcap.style.display !== 'none') { rcap.style.display = 'none'; rcap.dataset.tune = ''; if (ctx.el && ctx.el.keys) ctx.el.keys.style.visibility = ''; } if (arrow.style.display !== 'none') arrow.style.display = 'none'; rlog.classList.remove('on'); cap.id = -1; return;
    }
    const radio = f[XRI.RADIO], tow = f[XRI.TOWER], parts = f[XRI.PARTS] | 0, n = (parts & 1) + ((parts >> 1) & 1) + ((parts >> 2) & 1), quiet = f[XRI.QUIET] > .5, playId = (f[XRI.PLAY] | 0) - 1, tuneId = (f[XRI.TUNEID] | 0) - 1;
    const heard = f[XRI.HEARD] | 0; let nh = 0; for (let i = 0; i < 12; i++) if ((heard >> i) & 1) nh++;
    // ---- the chip: the parts while you collect them, then what to do next, then the state of the tower
    const show = n > 0 || radio > .5, tab = ctx.hud.classList.contains('tabon');
    if (h.chip.style.display !== (show ? 'flex' : 'none')) h.chip.style.display = show ? 'flex' : 'none';
    if (show) {
      let k1 = 'RADIO', v = '', cls = '', led = null, builtLook = radio > .5;
      if (radio < .5) { v = n + ' / 3 PARTS'; k1 = 'BUILD AT THE WORKBENCH'; if (n < 3) k1 = 'RADIO PARTS'; }
      else if (radio < 1.5) { v = 'RADIO READY'; k1 = 'TAKE IT TO THE TOWER'; cls = 'on'; led = '#ffd23a'; }
      else if (tow < 1.5) { v = 'POWERING UP'; k1 = 'TOWER'; led = '#ffd23a'; }
      else if (quiet) { v = 'TOWER QUIET'; k1 = 'GENERATOR DOWN'; cls = 'bad'; led = Math.floor(ck2 * 4) % 2 ? '#ff4a3a' : '#5a1a14'; }
      else if (tuneId >= 0) { const u = clamp(f[XRI.TUNE] / 2, 0, 1); v = 'TUNING ' + (1180 - Math.round(u * u * 360 * (.55 + .45 * Math.sin(ck2 * 31)))) + ' AM'; k1 = 'INCOMING'; cls = 'air'; led = '#ffd23a'; }
      else if (playId >= 0) { v = 'ON AIR'; k1 = 'TRANSMISSION ' + (playId + 1); cls = 'air'; led = '#5dffa0'; }
      else { v = nh + ' / 12'; k1 = 'TRANSMISSIONS'; cls = 'on'; const b = .5 + .5 * Math.sin(ck2 * 2.2); led = `rgb(${(60 + 90 * b) | 0},${(160 + 95 * b) | 0},${(100 + 60 * b) | 0})`; }
      if (h.rk.textContent !== k1) h.rk.textContent = k1; if (h.rv.textContent !== v) h.rv.textContent = v; h.rv.className = 'rv ' + cls;
      const sig = [radio > .5, led, n].join('|'); if (sig !== h.sig) { h.sig = sig; drawChip(h.cv.getContext('2d'), 52, 42, { built: radio > .5, led }); }
      const showPips = radio < .5; if (h.pipBox.style.display !== (showPips ? 'flex' : 'none')) h.pipBox.style.display = showPips ? 'flex' : 'none';
      if (showPips) h.pips.forEach((p, i) => { const on = (parts >> i) & 1, bg = on ? PART_COLORS[i] : '#241c38'; if (p.style.background !== bg) p.style.background = bg; });
      const lc = led || '#2a2638'; if (h.led.style.background !== lc) { h.led.style.background = lc; h.led.style.boxShadow = led ? `0 0 0 2px #05040c,0 0 8px ${lc}` : '0 0 0 2px #05040c'; }
    }
    // ---- the arrow to the tower while the radio is carried
    if (radio > .5 && radio < 1.5 && Math.hypot(f[H.PX] - RD.TOWER[0], f[H.PZ] - RD.TOWER[1]) > 4.5) {
      const [sx, sy] = toScreen(RD.TOWER[0], 2.4, RD.TOWER[1] + .4), L = 120, Rr = 1480, T = 150, B = 780, inside = sx > L && sx < Rr && sy > T && sy < B; let x = sx, y = sy, ang = 180;
      if (inside) y = sy - 60 + Math.sin(ck2 * 6) * 8; else { const cx = 800, cy = 450, dx = sx - cx, dy = sy - cy, k = Math.min((dx > 0 ? Rr - cx : cx - L) / Math.abs(dx || 1e-3), (dy > 0 ? B - cy : cy - T) / Math.abs(dy || 1e-3)); x = cx + dx * k; y = cy + dy * k; ang = Math.atan2(dy, dx) * 180 / Math.PI + 90; }
      arrow.style.display = 'block'; arrow.style.transform = `translate(${(x - 42).toFixed(1)}px,${(y - 42).toFixed(1)}px)`; h.arrowG.setAttribute('transform', `rotate(${ang.toFixed(1)})`);
    } else if (arrow.style.display !== 'none') arrow.style.display = 'none';
    // ---- the caption of the transmission that plays
    if (playId >= 0) { if (cap.id !== playId || cap.endAt >= 0) startCaption(playId, f[XRI.PLAYD]); cap.t0 = ck2 - (f[XRI.PLAYD] - f[XRI.PLAYT]); }   // the sim's own clock of the clip, so the words follow it even through a freeze frame
    const tuning = tuneId >= 0 && playId < 0, tuned = tuning && (cap.id < 0 || cap.endAt >= 0);
    if (tuned && rcap.dataset.tune !== '1') { rcap.dataset.tune = '1'; cap.id = -1; }
    const active = cap.id >= 0 && (playId === cap.id || (cap.endAt >= 0 && ck2 - cap.endAt < (cap.cut ? .9 : 1.1)));
    if (!active && cap.id >= 0 && cap.endAt >= 0) { cap.id = -1; }
    if (tuning && !active) {   // the two seconds of tuning: the caption box shows the dial settling, no words yet
      if (rcap.style.display !== 'block') { rcap.style.display = 'block'; if (ctx.el && ctx.el.keys) ctx.el.keys.style.visibility = 'hidden'; }
      const u = clamp(f[XRI.TUNE] / 2, 0, 1), fr = 1180 - Math.round(u * u * 360 * (.55 + .45 * Math.sin(ck2 * 31))), t1 = '~ ~ ~  ' + fr + ' AM  ~ ~ ~'; const rx = rcap.querySelector('.rx'); if (rx.textContent !== t1) rx.textContent = t1; rx.classList.add('gap'); rcap.style.setProperty('--rc', '#ffd23a'); rcap.querySelector('.rn').textContent = 'TUNING'; rcap.querySelector('.rm').textContent = 'INCOMING'; rcap.classList.remove('sol'); rcap.style.opacity = '1'; state.lastShown = ''; rcap.querySelector('.rbar').style.width = ((1 - u) * 100).toFixed(1) + '%';
      for (const b of rcap.querySelectorAll('.vu i')) b.style.height = (2 + Math.random() * 12).toFixed(1) + 'px';
    } else if (rcap.dataset.tune === '1' && !tuning) { rcap.dataset.tune = ''; if (!active) rcap.style.display = 'none'; }
    const ls = !active && !tuning && playId < 0 && voice.loopState ? voice.loopState() : null, loopOn = !!(ls && ls.on && !ctx.el.over.classList.contains('on'));   // the recording on the cruiser's radio (not a transmission): it gets subtitles too
    if (!tuning && rcap.style.display !== (active || loopOn ? 'block' : 'none')) { rcap.style.display = active || loopOn ? 'block' : 'none'; if (ctx.el && ctx.el.keys) ctx.el.keys.style.visibility = active ? 'hidden' : ''; }   // the key hints stay for the recording (the box sits above them)
    rcap.style.bottom = loopOn && !active ? '152px' : '';
    if (active) {
      const el = ck2 - cap.t0, i = Math.max(0, cap.pcs.findIndex((p) => el < p.end)), p = cap.pcs[cap.endAt >= 0 && !cap.cut ? cap.pcs.length - 1 : i < 0 ? cap.pcs.length - 1 : i], who = SPEAKERS[p.who] || SPEAKERS.DISPATCH, gate = gateNow() && !(cap.endAt >= 0 && !cap.cut);
      const cut = cap.endAt >= 0 && cap.cut, shown = cut ? p.text.slice(0, Math.max(3, Math.floor(p.text.length * .55))) + ' ...kzzt...' : p.text, sol = p.who === 'SOLACE';
      const key = (cap.id + ':' + cap.pcs.indexOf(p) + ':' + shown); const rx = rcap.querySelector('.rx');
      if (key !== state.lastShown) { state.lastShown = key; rx.textContent = shown; rx.style.fontSize = shown.length > 84 ? '24px' : ''; const rn = rcap.querySelector('.rn'); rn.textContent = who.name; rcap.style.setProperty('--rc', who.color); rcap.classList.toggle('sol', sol); const ti = script[cap.id]; rcap.querySelector('.rm').textContent = ti ? ti.title : ''; }
      rx.classList.toggle('gap', gate); { const rm = rcap.querySelector('.rm'), want = gate ? '...kzzt...' : (script[cap.id] ? script[cap.id].title : ''); if (rm.textContent !== want) rm.textContent = want; }
      if (sol && !gate) rx.style.transform = Math.floor(ck2 * 14) % 7 === 0 ? `translateX(${(Math.sin(ck2 * 90) * 3).toFixed(1)}px)` : ''; else if (rx.style.transform) rx.style.transform = '';
      const tick = Math.floor(ck2 * 20); if (tick !== state.barT) { state.barT = tick; const bars = rcap.querySelectorAll('.vu i'); for (let b = 0; b < bars.length; b++) bars[b].style.height = (gate || cut ? 2 : 3 + Math.abs(Math.sin(ck2 * 11 + b * 1.7) * Math.sin(ck2 * 4.3 + b)) * 11).toFixed(1) + 'px'; }
      rcap.querySelector('.rbar').style.width = (clamp(el / cap.dur, 0, 1) * 100).toFixed(1) + '%'; rcap.style.opacity = cap.endAt >= 0 ? (1 - clamp((ck2 - cap.endAt) / (cut ? .9 : 1.1), 0, 1)).toFixed(2) : '1';
    }
    if (loopOn && !active && !tuning) {   // the subtitles of the recording: the sentence being said, dim in the static cut-ins, DISPATCH green
      const chs = ls.chunks || []; let k = 0; for (let i = 0; i < chs.length; i++) if (ls.t >= chs[i][0] - .05) k = i; const shown = chs.length ? chs[k][2] : ls.text, who = SPEAKERS.DISPATCH, rx = rcap.querySelector('.rx'), rn = rcap.querySelector('.rn'), rm = rcap.querySelector('.rm');
      if (rx.textContent !== shown) { rx.textContent = shown; rx.style.fontSize = ''; } if (rn.textContent !== who.name) rn.textContent = who.name; rcap.style.setProperty('--rc', who.color); rcap.classList.remove('sol'); rx.style.transform = '';
      rx.classList.toggle('gap', !!ls.gate); const want = ls.gate ? '...kzzt...' : 'POLICE CRUISER'; if (rm.textContent !== want) rm.textContent = want;
      const tick = Math.floor(ck2 * 20); if (tick !== state.barT) { state.barT = tick; const bars = rcap.querySelectorAll('.vu i'); for (let b = 0; b < bars.length; b++) bars[b].style.height = (ls.gate ? 2 : 3 + Math.abs(Math.sin(ck2 * 11 + b * 1.7) * Math.sin(ck2 * 4.3 + b)) * 11).toFixed(1) + 'px'; }
      rcap.querySelector('.rbar').style.width = (clamp(ls.t / ls.d, 0, 1) * 100).toFixed(1) + '%'; rcap.style.opacity = (1 - clamp((ls.t - ls.d) / .5, 0, 1)).toFixed(2); state.lastShown = '';
    }
    // ---- the log on the Tab screen
    rlog.classList.toggle('on', tab && (radio > .5 || nh > 0));
    if (tab && (radio > .5 || nh > 0)) {
      const status = []; for (let i = 0; i < 12; i++) status.push(f[XRI.STATUS + i] | 0);
      const sig = status.join('') + ':' + (tow > 1.5 ? 1 : 0) + ':' + script.map((s) => s.real ? 1 : 0).join('');
      if (sig !== logSig) {
        logSig = sig; let html = `<div class="rh"><b>TRANSMISSIONS</b><span>${nh} OF 12 HEARD</span></div><div class="rg">`;
        for (let i = 0; i < 12; i++) {
          const st = status[i], tx = script[i], first = tx.segs[0].who, sp = SPEAKERS[first] || SPEAKERS.DISPATCH, tb = XRI.TABLE + i * 3, hint = hintFor(f[tb] | 0, f[tb + 1] | 0, f[tb + 2] | 0, tow > 1.5);
          if (st === 3 || st === 2) html += `<div class="rc${st === 2 ? ' air' : ''}"><div class="n" style="background:${sp.color}">${i + 1}</div><div class="tt"><div class="t1">${tx.title}</div><div class="t2" style="color:${sp.color}">${tx.segs.length > 1 ? tx.segs.map((s) => (SPEAKERS[s.who] || sp).name).join(' + ') : sp.name}${st === 2 ? ' · ON AIR' : ''}</div></div><canvas data-w="${i}" width="96" height="30"></canvas></div>`;
          else if (st === 1) html += `<div class="rc ready"><div class="n" style="background:#ffd23a">${i + 1}</div><div class="tt"><div class="t1">INCOMING...</div><div class="t2">WAITING FOR A QUIET MOMENT</div></div></div>`;
          else html += `<div class="rc locked"><div class="n">${i + 1}</div><div class="tt"><div class="t1">???</div><div class="t2">${hint}</div></div></div>`;
        }
        rlog.innerHTML = html + '</div>'; rlog.querySelectorAll('canvas[data-w]').forEach((c) => { const i = +c.dataset.w; (waves[i] ||= waveCanvas(i)); c.getContext('2d').drawImage(waves[i], 0, 0); });
      }
    }
    patchPrompt(f);
  }
  return {
    // The tower's cabin and mast (one block along the north wall); the relays and their poles are not solid.
    colliders: [[RD.CABIN[0], RD.CABIN[1] - .95, 1.25, 1.85, 0]], interactables: [],
    event, frame, nearLabel, hud: hudUpdate,
    key() { return false; },
    zombie() { },
    reset() {
      cap.id = -1; state.playing = -1; state.tune = 0; state.lastShown = ''; logSig = ''; if (HUD) { HUD.sig = ''; } if (rcap) rcap.style.display = 'none'; if (rlog) rlog.classList.remove('on'); if (arrow) arrow.style.display = 'none';
      if (ctx.el && ctx.el.keys) ctx.el.keys.style.visibility = ''; for (const p of partMeshes) if (p) p.visible = false; tower.yaw = 0; for (let k = 0; k < 6; k++) { relayFlash[k] = 0; if (wires[k]) wires[k].g.visible = false; }
    },
    debug() { return { cap: { ...cap, pcs: cap.pcs && cap.pcs.length }, state: { ...state }, script: script.map((s) => s.real) }; },
  };
}
