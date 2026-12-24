// The character card on the title screen: a small PS2 stage of its own (the kit's Stage, same look and post-processing as the game) with a turntable, a painted
// backdrop and the chosen survivor playing a short idle show, plus the name, tagline, six sticker badges and arrows. Owner: the chars work package.
// It only draws and reports a choice: game.js owns the hero in the world, localStorage lives in chars.js and Blood only ever sees the index.
import { THREE, V3, Stage, Sprites, Build, mat, tex, rect, shade, blot, css, group, flashLight, G, lerp, clamp } from '../kit/ps2.js';
import { PRESETS } from './chars.js';
import { makeHero } from './actors.js';
import { menuPose } from './heroes.js';

const CW = 176, CH = 208, PX = 2;   // render size of the portrait; it is shown at 2x like the game (800 x 450 shown at 1600 x 900)
const INK = '#05040c', BONE = '#f1eddf';
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const memo = (fn) => { const c = new Map(); return (k) => c.has(k) ? c.get(k) : (c.set(k, fn(k)), c.get(k)); };

// ---- painted backdrops: a sunburst in the survivor's colour, halftone dots, a huge faint initial
const bgTex = memo((i) => tex(96, 120, (g) => {
  const P = PRESETS[i], a = P.look.accent, W = 96, Hh = 120, cx = 48, cy = 62;
  shade(g, 0, 0, W, Hh, '#0a0720', css(a, .34)); g.save(); g.translate(cx, cy); for (let k = 0; k < 16; k++) { g.rotate(Math.PI * 2 / 16); g.fillStyle = css(a, 1, k % 2 ? .30 : .08); g.beginPath(); g.moveTo(0, 0); g.lineTo(-9, -120); g.lineTo(9, -120); g.fill(); } g.restore();
  blot(g, cx, cy - 8, 40, parseInt(a.slice(1), 16), .38); g.fillStyle = css(a, 1.2, .16); g.font = '900 120px "Archivo Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(cx + 2, cy + 6); g.rotate(-.12); g.fillText(P.name.replace('PROF. ', '')[0], 0, 0); g.restore();
  for (let y = 4; y < 34; y += 5) for (let x = (y / 5 | 0) % 2 ? 2 : 4; x < W; x += 6) { const r = 1.5 * (1 - y / 40); if (r > .3) { g.fillStyle = css(a, 1.3, .35); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); } }
  shade(g, 0, 88, W, 32, 'rgba(5,4,12,0)', 'rgba(5,4,12,.7)');
}, { cap: 120 }));
const floorTex = memo((i) => tex(64, 64, (g) => {   // a neon grid on a dark floor, in the survivor's colour
  const a = PRESETS[i].look.accent; rect(g, 0, 0, 64, 64, '#0b0820'); g.strokeStyle = css(a, 1, .55); g.lineWidth = 1.2; for (let k = 0; k <= 64; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 64); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(64, k); g.stroke(); }
}, { cap: 64 }));
const padTex = memo((i) => tex(128, 128, (g) => {   // the turntable seen from above: a metal plate, a ring of big chevrons and thin rings in the survivor's colour
  const a = PRESETS[i].look.accent, c = 64; rect(g, 0, 0, 128, 128, '#14102a'); g.fillStyle = '#05040c'; g.beginPath(); g.arc(c, c, 63, 0, 6.3); g.fill(); g.fillStyle = '#2e2950'; g.beginPath(); g.arc(c, c, 60, 0, 6.3); g.fill();
  for (let k = 0; k < 12; k++) { g.fillStyle = k % 2 ? css(a, 1) : '#0c0a18'; g.beginPath(); g.moveTo(c, c); g.arc(c, c, 60, k / 12 * 6.2832, (k + 1) / 12 * 6.2832); g.closePath(); g.fill(); } g.fillStyle = '#2e2950'; g.beginPath(); g.arc(c, c, 49, 0, 6.3); g.fill();
  g.strokeStyle = css(a, 1.2); g.lineWidth = 3; g.beginPath(); g.arc(c, c, 45, 0, 6.3); g.stroke(); g.strokeStyle = css(a, 1, .5); g.lineWidth = 1.5; g.beginPath(); g.arc(c, c, 30, 0, 6.3); g.stroke(); g.fillStyle = css(a, 1, .35); g.beginPath(); g.arc(c, c, 14, 0, 6.3); g.fill();
  shade(g, 0, 0, 128, 128, 'rgba(255,255,255,.08)', 'rgba(255,255,255,0)');
}, { cap: 128 }));
const softTex = memo(() => tex(32, 32, (g) => { g.clearRect(0, 0, 32, 32); const q = g.createRadialGradient(16, 16, 1, 16, 16, 15); q.addColorStop(0, 'rgba(2,1,8,.85)'); q.addColorStop(.6, 'rgba(2,1,8,.4)'); q.addColorStop(1, 'rgba(2,1,8,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); }, { mip: false, soft: true }));

// ---- the sticker badges (die-cut: white edge, dark outline, a flat colour, a bold glyph)
const SKIN = ['#d9a07c', '#cf9670', '#f1cdbb', '#ecc3aa', '#c98f66', '#e8bfa4'];
const GLYPH = [
  () => `<path d="M14 40Q12 15 33 15Q50 15 52 38Z" fill="#a8202a"/><path d="M38 36H60Q60 43 52 43H38Z" fill="#6a1018"/><rect x="17" y="43" width="28" height="8" rx="2" fill="#05040c"/><rect x="29" y="22" width="9" height="9" fill="#f4c84a"/>`,
  () => `<path d="M12 40Q14 12 34 12Q54 12 54 40Z" fill="#ff8f1e"/><rect x="29" y="9" width="10" height="30" fill="#e07410"/><rect x="8" y="39" width="52" height="7" rx="3" fill="#d96a0c"/><path d="M16 53Q25 44 34 53Q43 44 52 53Q43 58 34 55Q25 58 16 53Z" fill="#43291a"/>`,
  () => `<path d="M17 45L20 14L28 38L33 6L39 38L47 14L50 45Z" fill="#2fe85c"/><circle cx="33" cy="47" r="13" fill="#f1cdbb"/><circle cx="25" cy="33" r="7" fill="#7ae8ff" stroke="#d0a050" stroke-width="3"/><circle cx="41" cy="33" r="7" fill="#7ae8ff" stroke="#d0a050" stroke-width="3"/><circle cx="33" cy="58" r="5" fill="#ff8fc8"/>`,
  () => `<path d="M10 30L18 10L25 22L33 4L41 22L49 10L56 30L50 38H16Z" fill="#f6f6fa"/><circle cx="33" cy="42" r="13" fill="#ecc3aa"/><circle cx="27" cy="40" r="6" fill="none" stroke="#14121c" stroke-width="3"/><circle cx="39" cy="40" r="6" fill="none" stroke="#14121c" stroke-width="3"/><path d="M27 54L33 51L39 54L33 57Z" fill="#e0243a"/>`,
  () => `<path d="M12 36Q14 8 40 10Q52 12 54 30Q44 18 30 22Q18 26 12 36Z" fill="#2a1a1c"/><circle cx="33" cy="42" r="14" fill="#c98f66"/><ellipse cx="26" cy="41" rx="7" ry="5" fill="#1a1622" stroke="#d8b24a" stroke-width="2.5"/><ellipse cx="41" cy="41" rx="7" ry="5" fill="#1a1622" stroke="#d8b24a" stroke-width="2.5"/><circle cx="33" cy="58" r="3" fill="#ffd23a"/>`,
  () => `<path d="M12 40Q10 14 33 14Q56 14 54 40Z" fill="#cfd2dc"/><rect x="13" y="18" width="14" height="9" rx="4" fill="#ff8fc0" stroke="#05040c" stroke-width="2"/><rect x="26" y="12" width="14" height="9" rx="4" fill="#8fe8ff" stroke="#05040c" stroke-width="2"/><rect x="39" y="18" width="14" height="9" rx="4" fill="#ffe48a" stroke="#05040c" stroke-width="2"/><circle cx="33" cy="44" r="13" fill="#e8bfa4"/><path d="M23 56Q33 62 43 56" fill="none" stroke="#fff6ea" stroke-width="3" stroke-dasharray="1 4" stroke-linecap="round"/>`,
];
export const badge = (i, size = 56) => { const P = PRESETS[i]; return `<svg viewBox="0 0 66 66" width="${size}" height="${size}"><circle cx="33" cy="35" r="30" fill="${INK}" opacity=".5"/><circle cx="33" cy="33" r="30" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="33" cy="33" r="26.5" fill="${P.look.accent}" stroke="${INK}" stroke-width="2.5"/><clipPath id="cl${i}"><circle cx="33" cy="33" r="26"/></clipPath><g clip-path="url(#cl${i})" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round">${GLYPH[i]()}</g></svg>`; };

export function createCharCard(host, { chars, onChange = () => { }, active = () => true }) {
  host.insertAdjacentHTML('beforeend', `<div class="chcard" id="chcard"><div class="chhd"><span>CHOOSE YOUR SURVIVOR</span><b id="chn"></b></div>
    <div class="chview"><canvas id="chc" width="${CW}" height="${CH}" data-cpoke></canvas><div class="charr l" data-cstep="-1"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M15 3L6 12L15 21" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><em>A</em></div><div class="charr r" data-cstep="1"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M9 3L18 12L9 21" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><em>D</em></div></div>
    <div class="chname" id="chname"></div><div class="chtag" id="chtag"></div><div class="chq" id="chq"></div>
    <div class="chdots">${PRESETS.map((p, i) => `<div class="chdot" data-cpick="${i}" title="${p.name}">${badge(i, 50)}</div>`).join('')}</div></div>`);
  const $ = (id) => host.querySelector('#' + id), root = $('chcard'), cv = $('chc');
  const stage = new Stage(cv, { W: CW, H: CH, w: CW, h: CH, pixel: true, bw: 640 * CW / 800, samples: 0, comb: 0, grain: 0, bleed: 0, levels: 31, look: { ghost: .05, glow: .26, sat: 1.18, exposure: 1.0 } }), scene = stage.scene;
  const cam = stage.cam; cam.aspect = CW / CH; cam.fov = 31; cam.updateProjectionMatrix(); cam.position.set(0, 1.28, 5.0); cam.lookAt(0, .99, 0);
  // ---- the set: backdrop, floor, turntable, a soft shadow, the survivor
  const set = group(scene), bgM = mat({ map: bgTex(0), unlit: true, glow: 1, nofog: true }), floorM = mat({ map: floorTex(0), glow: .55, nofog: true }), padM = mat({ map: padTex(0), glow: .7, env: .25, nofog: true });
  new Build().ink('#ffffff').quad([-1.9, -.4, -1.5], [1.9, -.4, -1.5], [1.9, 3.6, -1.5], [-1.9, 3.6, -1.5]).mesh(bgM, set);
  const fl = new Build().ink('#ffffff'); fl.quad([-3.2, 0, 4], [3.2, 0, 4], [3.2, 0, -1.5], [-3.2, 0, -1.5], 1, 1, [-1.2, 0, 1.2, 1.5]); fl.mesh(floorM, set).position.y = -.002;
  const disc = new Build().ink('#ffffff'), R = 1.0, Y = .1; for (let j = 0; j < 28; j++) { const a0 = j / 28 * Math.PI * 2, a1 = (j + 1) / 28 * Math.PI * 2; disc.tri([0, Y, 0], [R * Math.cos(a0), Y, -R * Math.sin(a0)], [R * Math.cos(a1), Y, -R * Math.sin(a1)], [.5, .5], [.5 + .5 * Math.cos(a0), .5 + .5 * Math.sin(a0)], [.5 + .5 * Math.cos(a1), .5 + .5 * Math.sin(a1)]); }
  const pad = group(set); disc.mesh(padM, pad); new Build().ink('#2a2548').tube(R, R * 1.02, Y, 28, 0).mesh(mat({ env: .5, glow: .3 }), pad);
  const rimM = mat({ glow: 1.4, nofog: true }), rim = new Build().ink('#ffffff').tube(R * 1.03, R * 1.03, .02, 28, .02).mesh(rimM, pad);
  const shadow = new THREE.Mesh(new Build().ink('#ffffff').quad([-.6, 0, .55], [.6, 0, .55], [.6, 0, -.55], [-.6, 0, -.55]).geo(), mat({ map: softTex(), alpha: 'blend', opacity: .9 })); shadow.position.set(0, Y + .004, .02); shadow.renderOrder = 3; scene.add(shadow);
  const air = new Sprites(80, scene), heroes = new Map(); let cur = -1, t0 = 0, dir = 1, pokeT = -9, clock = 0, shown = false;
  const hero = (i) => { let h = heroes.get(i); if (!h) { h = makeHero(scene, i, .011); h.g.position.y = Y; h.g.visible = false; heroes.set(i, h); } return h; };
  // ---- the DOM side
  const fit = (s) => s.length > 12 ? 36 : s.length > 8 ? 44 : 54;
  function paint(i) {
    const P = PRESETS[i], a = P.look.accent; root.style.setProperty('--acc', a); $('chn').textContent = (i + 1) + ' / ' + PRESETS.length; const n = $('chname'); n.textContent = P.name; n.style.fontSize = fit(P.name) + 'px'; $('chtag').textContent = P.tag; $('chq').textContent = P.look.quirk;
    host.querySelectorAll('.chdot').forEach((d, k) => d.classList.toggle('on', k === i)); bgM.uniforms.map.value = bgTex(i); floorM.uniforms.map.value = floorTex(i); padM.uniforms.map.value = padTex(i); const c = rgb(a); rimM.uniforms.uTint.value.set(c[0], c[1], c[2]);
  }
  function show(i, user = false, d = 1) {
    i = ((i % PRESETS.length) + PRESETS.length) % PRESETS.length; if (i === cur) return; if (cur >= 0) hero(cur).g.visible = false; cur = i; dir = d; t0 = clock; pokeT = -9; const h = hero(i); h.g.visible = true; paint(i); onChange(i, user);
  }
  function setLights(i) {
    const a = rgb(PRESETS[i].look.accent); for (let k = 0; k < 6; k++) flashLight(k, 0, -99, 0, 1, 0, 0, 0);
    flashLight(0, 2.4, 3.4, 3.2, 10, 1.05, .86, .6); flashLight(1, -2.6, 2.4, -1.4, 9, a[0] * 1.5 + .15, a[1] * 1.5 + .15, a[2] * 1.5 + .15); flashLight(2, -2.2, .7, 3.0, 9, .25, .35, .65); flashLight(3, 2.6, 1.9, -1.6, 8, .7, .22, .6);
  }
  const lp = G.uLP.value.map((v) => v.clone()), lc = G.uLC.value.map((v) => v.clone()), snap = G.uSnap.value.clone(), fill = new V3();
  let dbg = null;
  const api = {
    root, canvas: cv, stage, get index() { return cur; }, hero, show,
    step(d) { show(cur + d, true, d); }, pick(i) { if (i !== cur) show(i, true, i > cur ? 1 : -1); }, poke() { pokeT = clock; t0 = clock - .9; onChange(cur, true, true); },   // a hop, and the show starts over
    click(ds) { if (ds.cstep !== undefined) this.step(+ds.cstep); else if (ds.cpick !== undefined) this.pick(+ds.cpick); else if (ds.cpoke !== undefined) this.poke(); },
    at(t) { dbg = t; },                                  // tools: freeze the idle clock at t seconds after the pick (null to run)
    frame(now, dt) {
      const on = active(); if (on !== shown) { shown = on; root.style.display = on ? 'block' : 'none'; } if (!on) return; clock = now; if (cur < 0) return;
      const h = hero(cur), tt = dbg ?? (clock - t0), spin = 1 - clamp(tt / .75), ease = spin * spin * (3 - 2 * spin), yaw = .14 + .5 * Math.sin(clock * .6) + dir * ease * Math.PI * 2;   // a slow turntable swing, and a full spin when a new survivor steps on
      menuPose(h, tt, clock - pokeT < .9 ? (clock - pokeT) / .9 : 0); h.g.rotation.y = yaw;
      pad.rotation.y = -clock * .35;
      // sparks drifting up round the survivor, and a halo
      const a = rgb(PRESETS[cur].look.accent); air.begin(); air.put(1, 0, 1.1, -.9, 1.7, a[0], a[1], a[2], .34, { add: 1 }); air.put(1, 0, .12, .1, 1.1, a[0], a[1], a[2], .35, { add: 1 });
      for (let k = 0; k < 30; k++) { const ph = (clock * (.12 + (k % 5) * .03) + k * .137) % 1, ang = k * 2.4 + clock * .2; air.put(3, Math.cos(ang) * (.9 + (k % 4) * .2), .1 + ph * 2.6, Math.sin(ang) * .8 - .1, .035 + (k % 3) * .012, a[0] * .6 + .4, a[1] * .6 + .4, a[2] * .6 + .4, Math.sin(ph * Math.PI) * .8, { add: 1 }); } air.end();
      // the lights and the snap grid are shared with the game's stage: take the game's, light the set our own way, render, put the game's back
      for (let k = 0; k < lp.length; k++) { lp[k].copy(G.uLP.value[k]); lc[k].copy(G.uLC.value[k]); } snap.copy(G.uSnap.value); fill.copy(G.uFill.value);
      setLights(cur); for (const v of G.uLC.value) v.set(0, 0, 0); G.uSnap.value.set(CW / 2, CH / 2); G.uFill.value.set(.14, .13, .16);
      stage.live(clock, () => { }, { ghost: .1 });
      for (let k = 0; k < lp.length; k++) { G.uLP.value[k].copy(lp[k]); G.uLC.value[k].copy(lc[k]); } G.uSnap.value.copy(snap); G.uFill.value.copy(fill);
    },
  };
  return api;
}
